import importlib.util
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import zipfile


spec = importlib.util.spec_from_file_location(
    "package_archive", Path(__file__).resolve().parents[1] / "scripts/package_archive.py",
)
packaging = importlib.util.module_from_spec(spec)
spec.loader.exec_module(packaging)


class PackageArchiveTest(unittest.TestCase):
    def setUp(self):
        # Git fixtures must not inherit the runner's repository/config overrides.
        environment = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
        environment_patch = patch.dict(os.environ, environment, clear=True)
        environment_patch.start()
        self.addCleanup(environment_patch.stop)
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.package = self.root / "CodexRemote"
        (self.package / "dist").mkdir(parents=True)
        self.output = self.root / "release.zip"
        for name in ("LICENSE", "THIRD_PARTY_NOTICES.md"):
            self.write(name, b"notice\n")

    def write(self, name, data):
        path = self.package / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)

    def create(self):
        packaging.create_archive(self.package, self.output)

    def test_normalizes_every_packaged_text_type_without_changing_unicode(self):
        text = "# \u041f\u0440\u0438\u0432\u0435\u0442\r\nline\r\n".encode("utf-8")
        names = ["main.py", "py_modules/codex_remote/session.py", "plugin.json", "package.json",
                 "README.md", "LICENSE", "THIRD_PARTY_NOTICES.md", "dist/index.js"]
        for name in names:
            self.write(name, text)
        self.create()
        with zipfile.ZipFile(self.output) as archive:
            for name in names:
                self.assertEqual(archive.read(f"CodexRemote/{name}"), text.replace(b"\r\n", b"\n"))
        self.assertEqual((self.package / "main.py").read_bytes(), text)

    def test_lf_is_unchanged_and_binary_bytes_are_not_normalized(self):
        for name in ("main.py", "dist/index.js"):
            self.write(name, b"line\n")
        self.write("asset.png", b"\x89PNG\r\n\x00")
        self.create()
        with zipfile.ZipFile(self.output) as archive:
            self.assertEqual(archive.read("CodexRemote/main.py"), b"line\n")
            self.assertEqual(archive.read("CodexRemote/asset.png"), b"\x89PNG\r\n\x00")
            expected = zipfile.ZipInfo.from_file(self.package / "main.py")
            self.assertEqual(archive.getinfo("CodexRemote/main.py").external_attr, expected.external_attr)

    def test_rejects_bare_cr_and_invalid_utf8(self):
        for data in (b"line\rnext", b"\xff\n"):
            with self.subTest(data=data):
                self.write("main.py", data)
                with self.assertRaises((ValueError, UnicodeDecodeError)):
                    self.create()

    def test_checker_rejects_crlf_in_an_existing_archive(self):
        with zipfile.ZipFile(self.output, "w") as archive:
            archive.writestr("CodexRemote/main.py", b"line\r\n")
            archive.writestr("CodexRemote/dist/index.js", b"line\n")
        with self.assertRaisesRegex(ValueError, "Non-LF"):
            packaging.check_archive(self.output)

    def test_checker_requires_plugin_files(self):
        self.write("README.md", b"hello\n")
        with self.assertRaisesRegex(ValueError, "missing required"):
            self.create()

    def test_release_requires_both_license_files(self):
        self.write("main.py", b"plugin\n")
        self.write("dist/index.js", b"bundle\n")
        for name in ("LICENSE", "THIRD_PARTY_NOTICES.md"):
            with self.subTest(name=name):
                (self.package / name).unlink()
                with self.assertRaisesRegex(ValueError, name):
                    self.create()
                self.write(name, b"notice\n")

    def test_compares_source_with_git_bytes_not_windows_checkout(self):
        source = self.root / "source"
        source.mkdir()
        subprocess.run(["git", "init", "--quiet", str(source)], check=True)
        (source / "main.py").write_bytes(b"original\n")
        for name in ("LICENSE", "THIRD_PARTY_NOTICES.md"):
            (source / name).write_bytes((self.package / name).read_bytes())
        (source / "view.tsx").write_bytes(b"const view = `line\nnext`;\n")
        subprocess.run(["git", "-c", "core.autocrlf=false", "add", "main.py", "LICENSE", "THIRD_PARTY_NOTICES.md"],
                       cwd=source, check=True)
        subprocess.run(["git", "-c", "core.autocrlf=false", "add", "view.tsx"], cwd=source, check=True)
        subprocess.run(["git", "-c", "user.name=Test", "-c", "user.email=test@example.invalid",
                        "-c", "core.hooksPath=" + str(self.root / "no-hooks"),
                        "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "fixture"],
                       cwd=source, check=True)
        attributes = Path(__file__).resolve().parents[1] / ".gitattributes"
        subprocess.run(["git", "-c", "core.autocrlf=true", "-c", f"core.attributesFile={attributes}",
                        "checkout-index", "--force", "--all"], cwd=source, check=True)
        self.assertEqual((source / "main.py").read_bytes(), b"original\n")
        self.assertEqual((source / "view.tsx").read_bytes(), b"const view = `line\nnext`;\n")
        (source / "main.py").write_bytes(b"checkout changed\r\n")
        self.write("main.py", b"original\r\n")
        self.write("dist/index.js", b"generated\r\n")
        self.create()
        self.assertEqual(packaging.check_archive(self.output, source, "HEAD"), 3)
        self.write("main.py", b"modified\r\n")
        self.create()
        with self.assertRaisesRegex(ValueError, "source differs"):
            packaging.check_archive(self.output, source, "HEAD")


if __name__ == "__main__":
    unittest.main()
