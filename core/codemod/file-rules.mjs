// File-level rules from an engine's rules.json: whole-file overlays, plain-text rewrites,
// deletions, exact code swaps, import rewrites and the navigation drift check.
// Each returns the problems it found; the caller fails the run when there are any.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Applies the rules to the copied upstream UI at outUi. Overlay paths are relative to here. */
export function applyFileRules(outUi, here, rules) {
  const problems = [];
  const warnings = [];

  for (const [target, from] of Object.entries(rules.replace_files ?? {})) {
    if (!existsSync(path.join(outUi, target))) problems.push(`replace_files: upstream no longer has ${target}`);
    mkdirSync(path.dirname(path.join(outUi, target)), { recursive: true });
    cpSync(path.join(here, from), path.join(outUi, target), { recursive: true });
  }
  for (const [target, from] of Object.entries(rules.add_files ?? {})) {
    mkdirSync(path.dirname(path.join(outUi, target)), { recursive: true });
    cpSync(path.join(here, from), path.join(outUi, target), { recursive: true });
  }
  for (const tf of rules.text_files ?? []) {
    const fromPath = path.join(outUi, tf.from);
    if (!existsSync(fromPath)) {
      problems.push(`text_files: upstream no longer has ${tf.from}`);
      continue;
    }
    let text = readFileSync(fromPath, "utf8");
    for (const [a, b] of tf.replace ?? []) {
      if (!text.includes(a)) warnings.push(`text_files: "${a}" not found in ${tf.from}`);
      text = text.split(a).join(b);
    }
    for (const [re, b] of tf.regex ?? []) text = text.replace(new RegExp(re, "g"), b);
    writeFileSync(path.join(outUi, tf.to), text);
    if (tf.to !== tf.from) rmSync(fromPath);
  }
  for (const f of rules.delete_files ?? []) {
    if (!existsSync(path.join(outUi, f))) warnings.push(`delete_files: ${f} already absent upstream`);
    rmSync(path.join(outUi, f), { force: true });
  }

  // Exact code replacements: fail loudly when upstream changed the snippet.
  for (const rc of rules.replace_code ?? []) {
    const f = path.join(outUi, rc.file);
    const text = existsSync(f) ? readFileSync(f, "utf8") : "";
    if (!text.includes(rc.find)) {
      problems.push(`replace_code: snippet not found in ${rc.file}: ${rc.find.slice(0, 120)}`);
      continue;
    }
    writeFileSync(f, addImports(text.split(rc.find).join(rc.replace), rc.imports ?? []));
  }

  // Module swaps: point every import of a package at our module (lucide-react -> the
  // look-aware icons). The target module itself keeps the real import.
  for (const [from, to] of Object.entries(rules.import_rewrites ?? {})) {
    const target = to.replace(/^@\//, "src/");
    const re = new RegExp(`(from\\s*)(["'])${escapeRe(from)}\\2`, "g");
    for (const p of sourceFiles(path.join(outUi, "src"))) {
      if (path.relative(outUi, p).replace(/\\/g, "/").replace(/\.(tsx?|jsx?)$/, "") === target) continue;
      const text = readFileSync(p, "utf8");
      const next = text.replace(re, `$1$2${to}$2`);
      if (next !== text) writeFileSync(p, next);
    }
  }
  return { problems, warnings };
}

/** Adds import lines after the last import statement (single- or multi-line), once each. */
export function addImports(text, imports) {
  let next = text;
  for (const imp of imports) {
    if (next.includes(imp)) continue;
    const lines = next.split("\n");
    let at = -1;
    lines.forEach((l, i) => { if (/^import\s/.test(l) || /^\}\s*from\s/.test(l)) at = i; });
    lines.splice(at + 1, 0, imp);
    next = lines.join("\n");
  }
  return next;
}

function* sourceFiles(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== "node_modules") yield* sourceFiles(p); }
    else if (/\.(tsx?|jsx?)$/.test(e.name)) yield p;
  }
}

/**
 * Navigation drift: every page upstream's own navigation links to must be in ours, or be
 * skipped with a reason, so new upstream features never end up reachable only by URL.
 */
export function navCheck(srcUi, here, { upstream, ours, skip = {} }) {
  const links = (file, re) => new Set([...readFileSync(file, "utf8").matchAll(re)].map((m) => m[1]));
  const theirs = links(path.join(srcUi, upstream), /(?:url:\s*|href=)"(\/[^"]*)"/g);
  const mine = links(path.join(here, ours), /url:\s*"(\/[^"]*)"/g);
  const problems = [];
  for (const url of theirs) {
    if (url !== "/" && !mine.has(url) && !(url in skip)) problems.push(`nav_check: upstream navigation links to ${url}, which ${ours} does not list`);
  }
  for (const url of Object.keys(skip)) {
    if (!theirs.has(url)) problems.push(`nav_check: skip entry ${url} no longer appears upstream; remove it`);
  }
  return problems;
}
