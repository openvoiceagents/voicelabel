// Security scan of the repository's own files (npm test, CI): secrets and key files that
// must never be committed, risky code constructs, and console API routes that check no
// access. A hit passes only with an entry in allow.json that says why. Node only.
//
//   node core/security/scan.mjs          # every file git tracks or would add, except this
//                                        # folder, whose rules and test fixtures match on purpose
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CODE = /\.(m?[jt]sx?|cjs|py|sh)$|(^|\/)(Dockerfile[^/]*|install\.sh|prepare|apply-brand|create-admin|close-signup|upgrade)$/;

/** File names that hold secrets or private keys. */
export const FILE_RULES = [
  { id: "env-file", re: /(^|\/)\.env(\.[^/]*)?$/, unless: /\.env\.example$/, msg: "an .env file holds secrets; commit an .env.example without values instead" },
  { id: "ed25519-key", re: /(^|\/)id_ed25519(\.pub)?$/, msg: "ed25519 keys are not used here: use a post-quantum or RSA key held outside the repository" },
  { id: "key-file", re: /\.(pem|key|p12|pfx|jks)$|(^|\/)id_(rsa|dsa|ecdsa|ed25519)$/, msg: "a private key or certificate store" },
];

/** Text in any file. */
export const SECRET_RULES = [
  { id: "ed25519-key", re: /BEGIN OPENSSH PRIVATE KEY|ssh-keygen[^\n]*-t\s*ed25519|\bid_ed25519\b/, msg: "ed25519 private keys are not used here: do not commit, generate or refer to one" },
  { id: "private-key", re: /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/, msg: "a private key" },
  { id: "aws-key", re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/, msg: "an AWS access key" },
  { id: "github-token", re: /\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{40,})\b/, msg: "a GitHub token" },
  { id: "api-key", re: /\b(?:sk-(?:proj-)?[A-Za-z0-9_-]{32,}|sk_live_[A-Za-z0-9]{20,}|xox[abpr]-[A-Za-z0-9-]{20,}|AIza[0-9A-Za-z_-]{35})\b/, msg: "an API key (OpenAI, Stripe, Slack or Google)" },
];

/** Constructs in code files. */
export const CODE_RULES = [
  { id: "raw-html", re: /dangerouslySetInnerHTML/, ext: /\.[jt]sx?$/, msg: "inserts raw HTML: escape it, or allowlist it with why the content is safe" },
  { id: "js-eval", re: /\beval\s*\(|\bnew Function\s*\(/, ext: /\.(m?[jt]sx?|cjs)$/, msg: "runs text as code" },
  { id: "tls-off", re: /rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED|verify\s*=\s*False|curl\b[^\n]*\s(?:-k|--insecure)\b/, msg: "turns off TLS certificate checks" },
  { id: "py-shell", re: /shell\s*=\s*True|os\.system\s*\(|\beval\s*\(|\bexec\s*\(|pickle\.loads?\s*\(|yaml\.load\s*\((?![^)]*SafeLoader)/, ext: /\.py$|(^|\/)hooks\//, msg: "runs text as code or through a shell" },
  { id: "world-writable", re: /chmod\s+(?:-R\s+)?(?:0?777|a\+w|o\+w)/, msg: "makes files writable by every user" },
  { id: "pipe-to-shell", re: /(?:curl|wget)\s[^\n|]*\|\s*(?:sudo\s+)?(?:ba)?sh\b/, msg: "runs a downloaded script unchecked" },
];

/** Console API routes must check who is calling. */
export const ROUTE_RE = /^engines\/[^/]+\/console\/src\/app\/api\/.*route\.ts$/;
export const ROUTE_GUARD = /requireUser\(|requireWorker\(|\.receive\(/;

/** Every finding in the given files: [{rule, path, line, text, msg}]. */
export function findings(root, files) {
  const out = [];
  for (const path of files) {
    for (const r of FILE_RULES) if (r.re.test(path) && !(r.unless && r.unless.test(path))) out.push({ rule: r.id, path, line: 0, text: path, msg: r.msg });
    let text;
    try {
      if (statSync(join(root, path)).size > 1_000_000) continue;
      text = readFileSync(join(root, path), "utf8");
    } catch {
      continue;
    }
    if (text.includes("\u0000")) continue;
    const isCode = CODE.test(path) || /^#!.*\bsh\b/.test(text);
    const rules = [...SECRET_RULES, ...(isCode ? CODE_RULES.filter((r) => !r.ext || r.ext.test(path)) : [])];
    text.split("\n").forEach((ln, i) => {
      for (const r of rules) if (r.re.test(ln)) out.push({ rule: r.id, path, line: i + 1, text: ln.trim().slice(0, 160), msg: r.msg });
    });
    if (ROUTE_RE.test(path) && !ROUTE_GUARD.test(text)) out.push({ rule: "open-route", path, line: 0, text: path, msg: "this API route checks no access: call requireUser, requireWorker or verify a signature" });
  }
  return out;
}

/** Splits findings into allowed and failing; also returns allowlist entries nothing matched. */
export function judge(found, allow) {
  const used = new Set();
  const failing = found.filter((f) => {
    const i = allow.findIndex((a) => a.rule === f.rule && a.path === f.path && (!a.match || f.text.includes(a.match)));
    if (i < 0) return true;
    used.add(i);
    return false;
  });
  const problems = allow.flatMap((a, i) => [
    ...(typeof a.why === "string" && a.why.trim().length >= 10 ? [] : [`allow.json entry ${i + 1} (${a.rule} ${a.path}) needs a "why"`]),
    ...(used.has(i) ? [] : [`allow.json entry ${i + 1} (${a.rule} ${a.path}) matches nothing; remove it`]),
  ]);
  return { failing, problems };
}

function main() {
  const root = fileURLToPath(new URL("../..", import.meta.url));
  const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { cwd: root, encoding: "utf8" })
    .split("\n")
    .filter((f) => f && !f.startsWith("core/security/") && !/(^|\/)node_modules\/|package-lock\.json$|^\.work\//.test(f));
  const allow = JSON.parse(readFileSync(new URL("allow.json", import.meta.url), "utf8")).allow;
  const found = findings(root, files);
  const { failing, problems } = judge(found, allow);
  for (const f of failing) console.log(`${f.path}${f.line ? `:${f.line}` : ""}  [${f.rule}] ${f.msg}\n    ${f.text}`);
  for (const p of problems) console.log(p);
  console.log(`security: ${files.length} files, ${found.length} hits, ${found.length - failing.length} allowlisted, ${failing.length + problems.length} failing`);
  if (failing.length || problems.length) process.exit(1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
