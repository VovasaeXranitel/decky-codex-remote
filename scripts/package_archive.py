"""Package canonical LF text and verify release sources without running the plugin."""

import argparse
from pathlib import Path, PurePosixPath
import subprocess
import zipfile


TEXT_SUFFIXES = {".py", ".json", ".md", ".js"}
GENERATED_FILES = {"dist/index.js"}


def is_text(path):
    return path.suffix in TEXT_SUFFIXES or path.name == "LICENSE"


def canonical_bytes(path):
    data = path.read_bytes()
    if is_text(path):
        data.decode("utf-8")
        data = data.replace(b"\r\n", b"\n")
        if b"\r" in data:
            raise ValueError(f"Bare CR in release text: {path}")
    return data


def create_archive(package_root, output):
    paths = sorted(path for path in package_root.rglob("*") if path.is_file())
    output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
        for path in paths:
            name = path.relative_to(package_root.parent).as_posix()
            info = zipfile.ZipInfo.from_file(path, arcname=name)
            archive.writestr(info, canonical_bytes(path), compress_type=zipfile.ZIP_DEFLATED)
    check_archive(output)


def check_archive(archive_path, source_root=None, source_ref=None):
    checked = 0
    with zipfile.ZipFile(archive_path) as archive:
        names = archive.namelist()
        if len(names) != len(set(names)):
            raise ValueError("Duplicate release archive paths")
        for entry in archive.infolist():
            path = PurePosixPath(entry.filename)
            if (path.is_absolute() or ".." in path.parts or "\\" in entry.filename
                    or len(path.parts) < 2 or path.parts[0] != "CodexRemote"):
                raise ValueError(f"Unexpected release archive path: {entry.filename}")
            if entry.is_dir():
                continue
            data = archive.read(entry)
            if is_text(path):
                data.decode("utf-8")
                if b"\r" in data:
                    raise ValueError(f"Non-LF release text: {entry.filename}")
            relative = path.relative_to("CodexRemote").as_posix()
            if source_ref is not None and relative not in GENERATED_FILES:
                expected = subprocess.check_output(
                    ["git", "show", f"{source_ref}:{relative}"], cwd=source_root,
                )
                if data != expected:
                    raise ValueError(f"Release source differs from {source_ref}: {relative}")
                checked += 1
        for required in ("dist/index.js", "main.py", "LICENSE", "THIRD_PARTY_NOTICES.md"):
            if f"CodexRemote/{required}" not in names:
                raise ValueError(f"Release archive is missing required file: {required}")
    return checked


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    create = commands.add_parser("create")
    create.add_argument("--package-root", type=Path, required=True)
    create.add_argument("--output", type=Path, required=True)
    check = commands.add_parser("check")
    check.add_argument("--archive", type=Path, required=True)
    check.add_argument("--source-root", type=Path, default=Path(__file__).resolve().parent.parent)
    check.add_argument("--source-ref")
    args = parser.parse_args()
    if args.command == "create":
        create_archive(args.package_root, args.output)
        print(f"Created LF-only release archive: {args.output}")
    else:
        count = check_archive(args.archive, args.source_root, args.source_ref)
        detail = f"; {count} source files match {args.source_ref}" if args.source_ref else ""
        print(f"Release archive checked: LF text{detail}")


if __name__ == "__main__":
    main()
