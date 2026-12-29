"""Tests for brand_files.py: the brand volume every engine's hooks write through."""

import base64
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "brand_files.py"


def run(args: list[str], stdin: str, brand_dir: str) -> subprocess.CompletedProcess:
    env = {**os.environ, "RB_BRAND_DIR": brand_dir}
    return subprocess.run([sys.executable, "-I", str(SCRIPT), *args], input=stdin, capture_output=True, text=True, env=env)


class BrandFilesTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()

    def test_apply_brand_merges_and_writes_images(self):
        (Path(self.dir) / "brand.json").write_text(json.dumps({"name": "Old", "nav": {"pages": []}}))
        png = base64.b64encode(b"\x89PNG fake").decode()
        req = {"brand": {"name": "Lumen", "look": "swiss"}, "assets": {"logo": png, "favicon": "", "other": png}}
        out = run(["apply-brand"], json.dumps(req), self.dir)
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertEqual(json.loads(out.stdout), {"ok": True})
        brand = json.loads((Path(self.dir) / "brand.json").read_text())
        self.assertEqual(brand, {"name": "Lumen", "nav": {"pages": []}, "look": "swiss"})
        self.assertEqual((Path(self.dir) / "logo").read_bytes(), b"\x89PNG fake")
        self.assertFalse((Path(self.dir) / "favicon").exists())
        self.assertFalse((Path(self.dir) / "other").exists())
        self.assertEqual(oct((Path(self.dir) / "logo").stat().st_mode & 0o777), "0o644")
        self.assertEqual([p.name for p in Path(self.dir).iterdir() if p.name.endswith(".tmp")], [])

    def test_set_admin(self):
        out = run(["set-admin", "7"], "", self.dir)
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertEqual(json.loads((Path(self.dir) / "brand-admins.json").read_text()), {"user_ids": [7]})

    def test_bad_arguments(self):
        self.assertEqual(run(["set-admin", "seven"], "", self.dir).returncode, 2)
        self.assertEqual(run([], "", self.dir).returncode, 2)


if __name__ == "__main__":
    unittest.main()
