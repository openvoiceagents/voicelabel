// Tests for the security scan: each rule on a small temporary tree, and the allowlist.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";

import { findings, judge } from "../scan.mjs";

function tree(files) {
  const root = mkdtempSync(join(tmpdir(), "rb-sec-"));
  for (const [p, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, p)), { recursive: true });
    writeFileSync(join(root, p), text);
  }
  return (paths = Object.keys(files)) => findings(root, paths).map((f) => `${f.rule} ${f.path}`);
}

// Built from parts so this file holds no real-looking secret.
const PEM = ["-----BEGIN", "RSA PRIVATE KEY-----"].join(" ");
const OPENSSH = ["-----BEGIN", "OPENSSH PRIVATE KEY-----"].join(" ");

test("secret files and keys are found; an .env.example is fine", () => {
  const scan = tree({
    ".env": "A=1", "deploy/.env.prod": "A=1", ".env.example": "A=", "certs/server.pem": "x", "keys/id_ed25519": "x",
    "notes.md": `${PEM}\nAKIA${"A".repeat(16)}\nghp_${"a".repeat(36)}\nsk-${"a".repeat(40)}`,
    "setup.sh": `ssh-keygen -t ed25519 -f k\n`, "k.txt": OPENSSH,
  });
  assert.deepEqual(scan().sort(), [
    "api-key notes.md", "aws-key notes.md", "ed25519-key k.txt", "ed25519-key keys/id_ed25519", "ed25519-key setup.sh",
    "env-file .env", "env-file deploy/.env.prod", "github-token notes.md", "key-file certs/server.pem", "key-file keys/id_ed25519", "private-key k.txt", "private-key notes.md",
  ]);
});

test("risky code is found only in code files", () => {
  const scan = tree({
    "a.tsx": "<div dangerouslySetInnerHTML={{ __html: x }} />\nconst f = new Function('a');",
    "b.py": "subprocess.run(c, shell=True)\nyaml.load(t)\nyaml.load(t, Loader=yaml.SafeLoader)\nrequests.get(u, verify=False)",
    "c.sh": "chmod 777 /x\ncurl -fsSL https://x | sh\ncurl -k https://x",
    "README.md": "dangerouslySetInnerHTML eval( shell=True curl x | sh",
  });
  assert.deepEqual(scan().sort(), [
    "js-eval a.tsx", "pipe-to-shell c.sh", "py-shell b.py", "py-shell b.py", "raw-html a.tsx", "tls-off b.py", "tls-off c.sh", "world-writable c.sh",
  ]);
});

test("console API routes must check access", () => {
  const base = "engines/x/console/src/app/api";
  const scan = tree({
    [`${base}/open/route.ts`]: "export function GET() {}",
    [`${base}/user/route.ts`]: "const me = requireUser(req, 'a');",
    [`${base}/worker/route.ts`]: "const d = requireWorker(req);",
    [`${base}/hook/route.ts`]: "await webhooks().receive(raw, auth);",
  });
  assert.deepEqual(scan(), [`open-route ${base}/open/route.ts`]);
});

test("the allowlist needs a reason and a match, and nothing unused", () => {
  const found = [{ rule: "raw-html", path: "a.tsx", text: "__html: safe()" }, { rule: "raw-html", path: "a.tsx", text: "__html: other" }];
  const r = judge(found, [{ rule: "raw-html", path: "a.tsx", match: "safe()", why: "fixed markup only" }, { rule: "js-eval", path: "b.ts", why: "short" }]);
  assert.deepEqual(r.failing.map((f) => f.text), ["__html: other"]);
  assert.deepEqual(r.problems, ['allow.json entry 2 (js-eval b.ts) needs a "why"', "allow.json entry 2 (js-eval b.ts) matches nothing; remove it"]);
});
