"""Tests for the voicelabel package: cloud arguments and hints, menus, boxes, saved state,
and a whole deploy, status, list and delete against a fake AWS tool. No network."""

from __future__ import annotations

import http.server
import io
import os
import stat
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest import mock

from voicelabel import cli, clouds, ui

FAKE_AWS = """#!/bin/sh
case "$*" in
  *"sts get-caller-identity"*) [ -n "$FAKE_NOAUTH" ] && { echo "Unable to locate credentials" >&2; exit 253; }; echo 123456789012 ;;
  *"configure get region"*) echo us-east-1 ;;
  *describe-stacks*SetupLink*) echo "$FAKE_LINK" ;;
  *describe-stacks*PublicIp*) echo 192.0.2.7 ;;
  *describe-stacks*) [ -f "$FAKE/created" ] || { echo "Stack does not exist" >&2; exit 254; } ;;
  *create-stack*) [ -n "$FAKE_FAIL" ] && { echo "An error occurred (VcpuLimitExceeded)" >&2; exit 254; }; touch "$FAKE/created" ;;
  *stack-create-complete*|*stack-delete-complete*) exit 0 ;;
  *delete-stack*) rm -f "$FAKE/created" ;;
esac
"""


class Quiet(http.server.BaseHTTPRequestHandler):
    def do_GET(self) -> None:  # noqa: N802 - http.server's name
        self.send_response(200)
        self.end_headers()

    def log_message(self, *args) -> None:
        pass


class CloudTests(unittest.TestCase):
    def test_detects_the_cloud_terminal(self) -> None:
        self.assertEqual(clouds.detect({"AWS_EXECUTION_ENV": "CloudShell"}), "aws")
        self.assertEqual(clouds.detect({"ACC_CLOUD": "1"}), "azure")
        self.assertEqual(clouds.detect({"CLOUD_SHELL": "true"}), "gcp")
        self.assertIsNone(clouds.detect({}))

    def test_deploy_arguments_per_cloud(self) -> None:
        self.assertEqual(clouds.deploy_args("aws", "livekit", "large", "eu-west-1", "vp"),
                         ["--engine", "livekit", "--type", "m7i.2xlarge", "--name", "vp", "--region", "eu-west-1"])
        self.assertIn("--location", clouds.deploy_args("azure", "dograh", "standard", "eastus", "vp"))
        self.assertEqual(clouds.deploy_args("gcp", "dograh", "standard", "asia-south1-a", "vp", "proj")[-2:], ["--project", "proj"])

    def test_gcp_delete_derives_the_region_and_tolerates_missing_rules(self) -> None:
        cmds = clouds.delete_commands("gcp", "vp", "asia-south1-a")
        self.assertIn("asia-south1", cmds[1][0])
        self.assertEqual([required for _, required in cmds], [True, True, True, False, False])

    def test_a_cloud_tool_that_asks_a_question_does_not_hang(self) -> None:
        # gcloud asks "enable compute.googleapis.com? (y/N)" on a new project and waits.
        with tempfile.TemporaryDirectory() as t:
            tool = Path(t) / "gcloud"
            tool.write_text('#!/bin/sh\necho "API not enabled. Enable it? (y/N)" >&2\nread answer || exit 1\n[ "$answer" = y ]\n')
            tool.chmod(0o755)
            with mock.patch.dict(os.environ, {"PATH": f"{t}:{os.environ['PATH']}"}):
                started = time.monotonic()
                self.assertFalse(clouds.taken("gcp", "vp", "asia-south1-a", "proj"))
                self.assertLess(time.monotonic() - started, 5)

    def test_hints_name_the_fix(self) -> None:
        self.assertIn("limit", clouds.hint_for("An error occurred (VcpuLimitExceeded)")[0])
        self.assertIn("not allowed", clouds.hint_for("AccessDenied: User is not authorized")[0])
        self.assertIn("stopped", clouds.hint_for("something new")[0])


class UiTests(unittest.TestCase):
    def test_numbered_menu_retries_and_defaults(self) -> None:
        answers = iter(["9", ""])
        with mock.patch.object(ui, "out", io.StringIO()):
            pick = ui.menu("Q?", [("a", "A", ""), ("b", "B", "")], "b", ask=lambda _: next(answers))
        self.assertEqual(pick, "b")
        with mock.patch.object(ui, "out", io.StringIO()):
            self.assertEqual(ui.menu("Q?", [("a", "A", ""), ("b", "B", "")], "b", ask=lambda _: "1"), "a")

    def test_box_rows_line_up(self) -> None:
        buf = io.StringIO()
        with mock.patch.object(ui, "out", buf):
            ui.box(["short", "x " * 80, ("styled and long " * 8, ui.dim)], title="T")
        widths = {ui.visible(line) for line in buf.getvalue().splitlines()}
        self.assertEqual(len(widths), 1, buf.getvalue())


class FlowTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        t = Path(self.tmp.name)
        (t / "bin").mkdir()
        aws = t / "bin" / "aws"
        aws.write_text(FAKE_AWS)
        aws.chmod(0o755)
        self.server = http.server.HTTPServer(("127.0.0.1", 0), Quiet)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        link = f"http://127.0.0.1:{self.server.server_port}/?t=secret"
        env = {"FAKE": str(t), "FAKE_LINK": link, "XDG_CONFIG_HOME": str(t / "cfg"), "PATH": f"{t / 'bin'}:{os.environ['PATH']}"}
        self.env = mock.patch.dict(os.environ, env)
        self.env.start()
        self.link = link

    def tearDown(self) -> None:
        self.env.stop()
        self.server.shutdown()
        self.server.server_close()
        self.tmp.cleanup()

    def run_cli(self, *argv: str) -> "tuple[int, str]":
        buf = io.StringIO()
        with mock.patch.object(ui, "out", buf), mock.patch.object(ui, "INTERACTIVE", False):
            code = cli.main(list(argv))
        return code, buf.getvalue()

    def test_deploy_status_list_delete(self) -> None:
        code, text = self.run_cli("deploy", "aws", "--engine", "dograh", "--size", "standard", "--where", "us-east-1", "--yes")
        self.assertEqual(code, 0, text)
        self.assertIn("Your platform is ready", text)
        self.assertIn(self.link, text)
        saved = Path(os.environ["XDG_CONFIG_HOME"]) / "voicelabel" / "voice-platform.json"
        self.assertEqual(stat.S_IMODE(saved.stat().st_mode), 0o600, "the setup link is a secret")

        code, text = self.run_cli("list")
        self.assertIn("voice-platform", text)
        code, text = self.run_cli("status")
        self.assertIn(self.link, text)
        code, text = self.run_cli("delete", "voice-platform", "--yes")
        self.assertEqual(code, 0, text)
        self.assertFalse(saved.exists())

    def test_quota_error_explains_and_points_to_delete(self) -> None:
        with mock.patch.dict(os.environ, {"FAKE_FAIL": "1"}):
            code, text = self.run_cli("deploy", "aws", "--engine", "livekit", "--size", "large", "--where", "us-east-1", "--yes")
        self.assertEqual(code, 1)
        self.assertIn("reached a limit", text)
        self.assertIn("voicelabel delete voice-platform", text)

    def test_not_signed_in(self) -> None:
        with mock.patch.dict(os.environ, {"FAKE_NOAUTH": "1"}):
            code, text = self.run_cli("deploy", "aws", "--engine", "dograh")
        self.assertEqual(code, 1)
        self.assertIn("not signed in", text)


if __name__ == "__main__":
    unittest.main()
