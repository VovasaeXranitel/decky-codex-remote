import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class DeckyLayoutTest(unittest.TestCase):
    def test_backend_loads_with_only_decky_python_files(self):
        root = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory() as work:
            dest = Path(work) / "Codex Remote"
            shutil.copytree(root / "py_modules", dest / "py_modules",
                            ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
            shutil.copyfile(root / "main.py", dest / "main.py")
            # Do not let the source checkout or an installed module mask a missing file.
            subprocess.run([sys.executable, "-IS", "-c", """
import runpy, sys, types
sys.modules["decky_plugin"] = types.ModuleType("decky_plugin")
plugin = runpy.run_path("main.py")["Plugin"]
assert plugin._client._thread is None
"""], cwd=dest, check=True, timeout=15)
