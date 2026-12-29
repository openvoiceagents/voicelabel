"""The setup wizard: form validation (from core/brand/schema.json), the look list,
and the HTTP rules that keep the setup link a secret."""

import importlib.util
import json
import os
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

os.environ["RB_SETUP_TOKEN"] = "t" * 32
os.environ["RB_STATE_DIR"] = tempfile.mkdtemp()
os.environ["RB_PUBLIC_URL"] = "http://setup.test"
_spec = importlib.util.spec_from_file_location("wizard", Path(__file__).resolve().parents[1] / "server.py")
wizard = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(wizard)

FORM = {"name": "Lumen Calls", "primary_color": "#67d08c", "look": "material", "tagline": "Phone agents",
        "email": "Owner@Example.com", "password": "a-long-password", "domain": "Voice.Example.com."}
PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg=="


class Validate(unittest.TestCase):
    def check(self, **patch):
        return wizard.validate({**FORM, **patch})

    def error(self, **patch) -> str:
        with self.assertRaises(ValueError) as cm:
            self.check(**patch)
        return str(cm.exception)

    def test_valid_form(self):
        setup, admin = self.check(logo=PNG)
        self.assertEqual(setup["brand"], {"name": "Lumen Calls", "primary_color": "#67d08c", "look": "material", "tagline": "Phone agents"})
        self.assertEqual(setup["domain"], "voice.example.com")
        self.assertEqual(admin["email"], "owner@example.com")
        self.assertIn("logo", setup["assets"])

    def test_brand_messages_come_from_the_schema(self):
        self.assertEqual(self.error(name=""), "Enter a platform name, up to 60 characters.")
        self.assertEqual(self.error(name="x" * 61), "Enter a platform name, up to 60 characters.")
        self.assertEqual(self.error(primary_color="#12345"), "The brand color must look like #4f46e5.")
        self.assertEqual(self.error(tagline="x" * 121), "The tagline is up to 120 characters.")
        self.assertEqual(self.error(support_email="nope"), "The support email is not valid.")
        self.assertEqual(self.error(look="retro"), "Pick a look.")

    def test_account_and_domain(self):
        self.assertEqual(self.error(email="x"), "Enter a valid admin email.")
        self.assertEqual(self.error(password="short"), "Use an admin password of at least 10 characters.")
        self.assertIn("domain looks wrong", self.error(domain="not a domain"))
        self.assertEqual(self.check(domain="")[0]["domain"], "")

    def test_images(self):
        self.assertIn("must be a PNG", self.error(logo="data:text/html;base64,PGI+"))
        self.assertIn("could not be read", self.error(logo="data:image/png;base64,***"))

    def test_same_rules_as_the_runtime(self):
        p = wizard.problem
        self.assertIsNone(p(wizard.SCHEMA, {"name": "X", "primary_color": "#000000", "theme": {"radius": 1, "dark": {"card": "#111111"}}}))
        self.assertEqual(p(wizard.SCHEMA, {"name": "X", "primary_color": "#000000", "theme": {"radius": True}}), "Corner radius is between 0 and 1.5.")
        self.assertEqual(p(wizard.SCHEMA, {"name": "X", "primary_color": "#000000", "x": 1}), "Unknown field: x.")
        self.assertEqual(p(wizard.SCHEMA, {"name": "X", "primary_color": "#000000", "highlights": ["a" * 33]}), "Up to three highlights, 32 characters each.")
        self.assertIsNone(p(wizard.SCHEMA, {"name": "X", "primary_color": "#000000", "nav": {"pages": [{"id": "tools", "title": "Integrations", "hidden": True}]}}))
        self.assertEqual(p(wizard.SCHEMA, {"name": "X", "primary_color": "#000000", "nav": {"pages": [{"id": "Tools!"}]}}), "Each page needs a short id.")


class Looks(unittest.TestCase):
    def test_lists_every_folder_in_order(self):
        ids = [l["id"] for l in wizard.looks()]
        self.assertEqual(ids[:3], ["glass", "material", "swiss"])
        html = wizard.looks_html()
        self.assertEqual(html.count('type="radio"'), len(ids))
        self.assertEqual(html.count(" checked"), 1)


class Http(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = ThreadingHTTPServer(("127.0.0.1", 0), wizard.Handler)
        cls.base = f"http://127.0.0.1:{cls.srv.server_port}"
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def req(self, path, data=None, headers=None):
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *a, **k):
                return None
        r = urllib.request.Request(self.base + path, data=data, headers=headers or {})
        try:
            res = urllib.request.build_opener(NoRedirect).open(r)
        except urllib.error.HTTPError as e:
            res = e
        return res.status, dict(res.headers), res.read().decode()

    def test_locked_without_the_link(self):
        status, _, body = self.req("/")
        self.assertEqual(status, 200)
        self.assertNotIn("<!--LOOKS-->", body)
        self.assertNotIn('name="look"', body)
        self.assertEqual(self.req("/setup/status")[0], 401)
        self.assertEqual(self.req("/setup/submit", b"{}", {"Content-Type": "application/json"})[0], 401)

    def test_robots_stay_out(self):
        self.assertEqual(self.req("/robots.txt")[2], "User-agent: *\nDisallow: /\n")

    def test_link_becomes_a_cookie(self):
        status, headers, _ = self.req("/?t=" + "t" * 32)
        self.assertEqual(status, 303)
        self.assertEqual(headers["Location"], "/")
        self.assertIn("HttpOnly", headers["Set-Cookie"])
        self.assertEqual(self.req("/?t=wrong")[1].get("Set-Cookie"), None)
        cookie = {"Cookie": "rb_setup=" + "t" * 32}
        status, headers, body = self.req("/", headers=cookie)
        self.assertIn('value="glass" checked', body)
        self.assertIn("frame-ancestors 'none'", headers["Content-Security-Policy"])

    def test_submit_checks_origin_and_form(self):
        cookie = {"Cookie": "rb_setup=" + "t" * 32, "Content-Type": "application/json"}
        status, _, body = self.req("/setup/submit", json.dumps(FORM).encode(), {**cookie, "Origin": "http://evil.example"})
        self.assertEqual(status, 403)
        status, _, body = self.req("/setup/submit", json.dumps({**FORM, "name": ""}).encode(), {**cookie, "Origin": "http://setup.test"})
        self.assertEqual(status, 400)
        self.assertEqual(json.loads(body)["detail"], "Enter a platform name, up to 60 characters.")


if __name__ == "__main__":
    unittest.main()
