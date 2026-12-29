"""The backend codemod, the backend guard and the runtime helper they install."""

import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

CORE = Path(__file__).resolve().parents[2]
SAMPLE = '''"""Acme constants."""
import logging
SERVICES_URL = "https://services.acme.com"
TELEMETRY = "true"
OTHER = "true"
HEADER = "X-Acme-Key"
def hello(name):
    logging.info("Acme started")
    msg = f"Welcome to Acme, {name}"
    d = {"Acme": 1}
    return {"detail": "Acme could not find it", "js": "acme-widget.js", "docs": "https://docs.acme.com/x"}
'''
RULES = {"api": {
    "root": ".", "upstream_name": "Acme", "name_pattern": r"\bAcme\b", "skip_regex": ["^X-Acme-"],
    "docs_prefix": "https://docs.acme.com",
    "token_rewrites": [{"find": "acme-widget.js", "text": "widget.js"}],
    "literal_replacements": [
        {"file": "constants.py", "assign": "SERVICES_URL", "from": "https://services.acme.com", "to": "http://vendor-services.invalid", "why": "x"},
        {"file": "constants.py", "assign": "TELEMETRY", "from": "true", "to": "false", "why": "x", "first_only": True},
    ],
    "function_prelude": [{"file": "constants.py", "function": "hello", "code": "if _rb_vendor_off():\n    return None", "why": "x"}],
}}


def run(script: str, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run([sys.executable, "-I", str(CORE / script), *args], capture_output=True, text=True)


class PythonTransform(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name, "api")
        self.root.mkdir()
        (self.root / "constants.py").write_text(SAMPLE)
        self.rules = Path(self.tmp.name, "rules.json")
        self.rules.write_text(json.dumps(RULES))

    def tearDown(self):
        self.tmp.cleanup()

    def transform(self) -> dict:
        res = run("codemod/python-transform.py", str(self.root), str(self.rules), str(CORE / "runtime/python"))
        return json.loads(res.stdout)

    def test_rewrites_user_facing_text_only(self):
        report = self.transform()
        self.assertEqual(report["problems"], [])
        out = (self.root / "constants.py").read_text()
        self.assertIn('msg = _rb(f"Welcome to Acme, {name}")', out)
        self.assertIn('"detail": _rb("Acme could not find it")', out)
        self.assertIn('logging.info("Acme started")', out, "log lines are not user-facing")
        self.assertIn('{"Acme": 1}', out, "dict keys are data")
        self.assertIn('HEADER = "X-Acme-Key"', out, "skip_regex")
        self.assertTrue(out.startswith('"""Acme constants."""\nfrom api.rb_brand import'), "import goes after the docstring")
        self.assertIn('"js": "widget.js"', out)
        self.assertIn('SERVICES_URL = "http://vendor-services.invalid"', out)
        self.assertIn('TELEMETRY = "false"\nOTHER = "true"', out, "first_only")
        self.assertIn("def hello(name):\n    if _rb_vendor_off():\n        return None\n", out)
        compile(out, "constants.py", "exec")

    def test_installs_the_runtime_helper(self):
        self.transform()
        helper = (self.root / "rb_brand.py").read_text()
        self.assertIn(r'UPSTREAM_NAME = re.compile(r"\bAcme\b")', helper)
        self.assertIn('UPSTREAM_DOCS = "https://docs.acme.com"', helper)

    def test_missing_rule_target_is_a_problem(self):
        (self.root / "constants.py").rename(self.root / "other.py")
        report = self.transform()
        self.assertTrue(any("missing file constants.py" in p for p in report["problems"]))

    def test_guard_sees_nothing_left_after_the_codemod(self):
        before = json.loads(run("guard/py_strings.py", str(self.root), r"\bAcme\b").stdout)
        self.assertTrue(any(h["text"].startswith("Welcome to Acme") for h in before))
        self.transform()
        after = json.loads(run("guard/py_strings.py", str(self.root), r"\bAcme\b").stdout)
        # Only the string kept on purpose (skip_regex) is left; the engine allowlists it with a reason.
        self.assertEqual([h["text"] for h in after], ["X-Acme-Key"])


class RuntimeHelper(unittest.TestCase):
    def load(self, brand: dict | None):
        tmp = tempfile.mkdtemp()
        if brand is not None:
            Path(tmp, "brand.json").write_text(json.dumps(brand))
        os.environ["RB_BRAND_DIR"] = tmp
        src = (CORE / "runtime/python/rb_brand.py").read_text()
        src = src.replace("__RB_UPSTREAM_NAME__", "Acme").replace("__RB_UPSTREAM_DOCS__", "https://docs.acme.com")
        path = Path(tmp, "rb_brand_under_test.py")
        path.write_text(src)
        spec = importlib.util.spec_from_file_location("rb_brand_under_test", path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return mod

    def test_brand_name_and_docs(self):
        m = self.load({"name": "  Lumen Calls ", "docs_url": "https://help.lumen.example/"})
        self.assertEqual(m.rb_text("Acme says hi to Acmeville"), "Lumen Calls says hi to Acmeville")
        self.assertEqual(m.rb_url("https://docs.acme.com/a/b"), "https://help.lumen.example/a/b")
        self.assertEqual(m.rb_url("https://other.example/a"), "https://other.example/a")

    def test_defaults_without_a_brand(self):
        m = self.load(None)
        self.assertEqual(m.rb_text("Acme"), "Voice Platform")
        self.assertEqual(m.rb_url("https://docs.acme.com/a"), "https://docs.acme.com/a")
        self.assertTrue(m.vendor_services_disabled())

    def test_rejects_non_http_docs(self):
        m = self.load({"name": "X", "docs_url": "javascript:alert(1)"})
        self.assertEqual(m.rb_url("https://docs.acme.com/a"), "https://docs.acme.com/a")


if __name__ == "__main__":
    unittest.main()
