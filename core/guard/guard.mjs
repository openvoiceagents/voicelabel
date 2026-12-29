#!/usr/bin/env node
// Fails when an engine's original brand is still visible after its codemod.
//   node core/guard/guard.mjs --engine dograh [--tree .work/dograh-rb]
//
// Checks every string, template and JSX text in the UI source, plus text files
// in public/, against the engine's guard patterns. Hits must be allowlisted in
// the engine's rules.json with a reason, or the guard exits 1.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Node, Project, SyntaxKind } from "ts-morph";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 ? process.argv[i + 1] : def;
};
const engine = arg("engine");
if (!engine) {
  console.error("usage: guard.mjs --engine <id> [--tree <dir>]");
  process.exit(2);
}
const tree = path.resolve(repo, arg("tree", `.work/${engine}-rb`));
const rules = JSON.parse(readFileSync(path.join(repo, "engines", engine, "codemod/rules.json"), "utf8"));
const ui = rules.ui;
const g = rules.guard;
const patterns = g.patterns.map((p) => ({ ...p, re: new RegExp(p.regex) }));
const uiRoot = path.join(tree, ui.root);

const hits = [];
function check(file, line, text, kind) {
  for (const p of patterns) {
    if (p.re.test(text)) hits.push({ file, line, kind, pattern: p.name, text: text.replace(/\s+/g, " ").trim().slice(0, 160) });
  }
}

// 1. UI source.
const project = new Project({ skipAddingFilesFromTsConfig: true, compilerOptions: { allowJs: true, jsx: 4 } });
project.addSourceFilesAtPaths([...ui.include.map((x) => path.join(uiRoot, x)), ...(g.exclude ?? ui.exclude).map((x) => "!" + path.join(uiRoot, x))]);
const TEXT_KINDS = new Set([SyntaxKind.StringLiteral, SyntaxKind.NoSubstitutionTemplateLiteral, SyntaxKind.TemplateHead, SyntaxKind.TemplateMiddle, SyntaxKind.TemplateTail, SyntaxKind.JsxText]);
for (const sf of project.getSourceFiles()) {
  const file = path.relative(uiRoot, sf.getFilePath());
  sf.forEachDescendant((n) => {
    if (!TEXT_KINDS.has(n.getKind())) return;
    if (n.getAncestors().some((a) => Node.isImportDeclaration(a) || Node.isExportDeclaration(a))) return;
    check(file, n.getStartLineNumber(), n.getText(), n.getKindName());
  });
}

// 2. Static text files the browser can load.
const TEXT_EXT = new Set([".html", ".js", ".css", ".json", ".svg", ".txt", ".webmanifest", ".xml"]);
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (TEXT_EXT.has(path.extname(name))) {
      readFileSync(p, "utf8").split("\n").forEach((l, i) => check(path.relative(uiRoot, p), i + 1, l, "public"));
    }
  }
}
// A UI of our own may have no static files at all.
if (existsSync(path.join(uiRoot, "public"))) walk(path.join(uiRoot, "public"));
for (const css of g.css_files ?? []) {
  readFileSync(path.join(uiRoot, css), "utf8").split("\n").forEach((l, i) => {
    if (!l.trim().startsWith("/*") && !l.trim().startsWith("*")) check(css, i + 1, l, "css");
  });
}

// 3. Backend strings (Python), when the engine has a backend codemod.
if (rules.api) {
  const { execFileSync } = await import("node:child_process");
  const { findPython } = await import("../codemod/python.mjs");
  const python = findPython();
  const apiRoot = path.join(tree, rules.api.root);
  for (const p of patterns) {
    const found = JSON.parse(execFileSync(python, ["-I", path.join(repo, "core/guard/py_strings.py"), apiRoot, p.regex, ...(rules.api.exclude_dirs ?? [])]).toString());
    for (const h of found) hits.push({ file: `api:${h.file}`, line: h.line, kind: "python", pattern: p.name, text: h.text.replace(/\s+/g, " ").trim().slice(0, 160) });
  }
}

// 4. Allowlist.
const allow = g.allow ?? [];
const used = new Set();
const failures = [];
const allowed = [];
for (const h of hits) {
  const a = allow.findIndex((x) => (x.file ? h.file === x.file || h.file.startsWith(x.file.replace(/\*\*$/, "")) : true) && (!x.contains || h.text.includes(x.contains)));
  if (a === -1) failures.push(h);
  else {
    used.add(a);
    allowed.push({ ...h, why: allow[a].why });
  }
}
const stale = allow.filter((_, i) => !used.has(i));

const byWhy = {};
for (const a of allowed) byWhy[a.why] = (byWhy[a.why] ?? 0) + 1;
console.log(`guard ${engine}: ${hits.length} hits, ${allowed.length} allowlisted, ${failures.length} failing`);
for (const [why, n] of Object.entries(byWhy)) console.log(`  allowed ${String(n).padStart(3)}  ${why}`);
for (const s of stale) console.log(`  stale allowlist entry (no longer matches): ${JSON.stringify(s)}`);
for (const f of failures) console.log(`  FAIL ${f.file}:${f.line} [${f.pattern}/${f.kind}] ${f.text}`);
process.exit(failures.length ? 1 : 0);
