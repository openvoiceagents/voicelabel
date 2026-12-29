// Engine-agnostic codemod for Next.js (App Router) UIs.
// Rewrites an upstream UI so its brand comes from core/runtime/next at runtime.
// All edits are collected as text ranges per file and applied once, end to start.

import { Project, SyntaxKind, Node } from "ts-morph";
import path from "node:path";

import { removeArrayItems, removeElements, renderNothing } from "./next-structure.mjs";

const IMPORT_KINDS = new Set([SyntaxKind.ImportDeclaration, SyntaxKind.ExportDeclaration, SyntaxKind.ExternalModuleReference, SyntaxKind.ImportType]);

function escapeTemplate(s) {
  return s.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
}

function isInImport(node) {
  return node.getAncestors().some((a) => IMPORT_KINDS.has(a.getKind()));
}

function isPropertyName(node) {
  const p = node.getParent();
  return (Node.isPropertyAssignment(p) || Node.isPropertySignature(p) || Node.isMethodDeclaration(p)) && p.getNameNode() === node;
}

/** Turns a string value into template-literal source, replacing the name and URLs. */
function applyTokens(value, ctx, exprWrap) {
  // Text tokens are plain replacements; expr tokens become a sentinel replaced after escaping.
  let v = value;
  const exprs = [];
  for (const t of ctx.tokens) {
    if (!v.includes(t.find)) continue;
    if (t.text !== undefined) v = v.split(t.find).join(t.text);
    else {
      exprs.push(t);
      v = v.split(t.find).join(`\u0000${exprs.length - 1}\u0000`);
      for (const n of t.uses ?? []) ctx.used.add(n);
    }
  }
  return { v, finish: (s) => s.replace(/\u0000(\d+)\u0000/g, (_, i) => exprWrap(exprs[Number(i)].expr)) };
}

function templateFor(rawValue, ctx) {
  const tok = applyTokens(rawValue, ctx, (e) => "${" + e + "}");
  const value = tok.v;
  let out = "";
  let rest = value;
  // URLs first: a URL may contain the name.
  while (rest.length) {
    let best = null;
    for (const rule of ctx.urlRules) {
      const i = rest.indexOf(rule.prefix);
      if (i !== -1 && (best === null || i < best.i)) best = { i, rule };
    }
    if (!best) {
      out += escapeTemplate(rest).replace(ctx.nameRe, "${brandName()}");
      break;
    }
    out += escapeTemplate(rest.slice(0, best.i)).replace(ctx.nameRe, "${brandName()}");
    const after = rest.slice(best.i + best.rule.prefix.length);
    const m = after.match(/^[^\s"'`)<>]*/);
    const urlPath = m ? m[0] : "";
    if (best.rule.to === "none") {
      // Endpoint of the upstream vendor that must not be reached: blank it.
      out += "";
    } else {
      const fallback = best.rule.fallback ? ` || ${JSON.stringify(best.rule.fallback + urlPath)}` : "";
      out += "${" + `brandUrl(${JSON.stringify(best.rule.to)}, ${JSON.stringify(urlPath)})${fallback}` + "}";
      ctx.used.add("brandUrl");
    }
    rest = after.slice(urlPath.length);
  }
  if (out.includes("brandName()")) ctx.used.add("brandName");
  return "`" + tok.finish(out) + "`";
}

function needsRewrite(text, ctx) {
  ctx.nameRe.lastIndex = 0;
  return ctx.nameRe.test(text) || ctx.urlRules.some((r) => text.includes(r.prefix)) || ctx.tokens.some((t) => text.includes(t.find));
}

function textEdits(sf, ctx, edits) {
  sf.forEachDescendant((node) => {
    const k = node.getKind();
    if (k === SyntaxKind.StringLiteral || k === SyntaxKind.NoSubstitutionTemplateLiteral) {
      const value = node.getLiteralValue();
      if (!needsRewrite(value, ctx) || isInImport(node) || isPropertyName(node)) return;
      const parent = node.getParent();
      if (Node.isLiteralTypeNode(parent) || Node.isCaseClause(parent)) return;
      const tpl = templateFor(value, ctx);
      const text = Node.isJsxAttribute(parent) ? `{${tpl}}` : tpl;
      edits.push({ start: node.getStart(), end: node.getEnd(), text });
    } else if (k === SyntaxKind.JsxText) {
      const raw = node.getText();
      if (!needsRewrite(raw, ctx)) return;
      const tok = applyTokens(raw, ctx, (e) => "{" + e + "}");
      ctx.nameRe.lastIndex = 0;
      if (ctx.nameRe.test(tok.v)) ctx.used.add("brandName");
      edits.push({ start: node.getStart(), end: node.getEnd(), text: tok.finish(tok.v.replace(ctx.nameRe, "{brandName()}")) });
    } else if (k === SyntaxKind.TemplateHead || k === SyntaxKind.TemplateMiddle || k === SyntaxKind.TemplateTail) {
      const raw = node.getText();
      ctx.nameRe.lastIndex = 0;
      if (!ctx.nameRe.test(raw)) return;
      // Only the literal part: strip the delimiters, replace, put them back.
      const open = raw.startsWith("`") ? "`" : "}";
      const close = raw.endsWith("${") ? "${" : "`";
      const body = raw.slice(open.length, raw.length - close.length);
      ctx.used.add("brandName");
      edits.push({ start: node.getStart(), end: node.getEnd(), text: open + body.replace(ctx.nameRe, "${brandName()}") + close });
    }
  });
}

/** `export const metadata = {...}` is evaluated once; turn it into generateMetadata so the brand is read per request. */
function metadataEdits(sf, ctx, edits, extraProps) {
  const decl = sf.getVariableDeclaration("metadata");
  if (!decl || !decl.isExported()) return false;
  const init = decl.getInitializer();
  if (!init || !Node.isObjectLiteralExpression(init)) return false;
  const original = init.getText();
  if (!needsRewrite(original, ctx) && !extraProps) return false;

  // Re-run the text rewrite on the initializer in isolation, then wrap it.
  const local = [];
  const sub = ctx;
  init.forEachDescendant((node) => {
    if ((Node.isStringLiteral(node) || Node.isNoSubstitutionTemplateLiteral(node)) && !isPropertyName(node) && needsRewrite(node.getLiteralValue(), sub)) {
      local.push({ start: node.getStart() - init.getStart(), end: node.getEnd() - init.getStart(), text: templateFor(node.getLiteralValue(), sub) });
    }
  });
  let obj = original;
  for (const e of local.sort((a, b) => b.start - a.start)) obj = obj.slice(0, e.start) + e.text + obj.slice(e.end);
  if (extraProps) {
    const body = obj.trimEnd().slice(0, -1).trimEnd();
    obj = `${body}${body.endsWith(",") || body.endsWith("{") ? "" : ","}\n  ${extraProps}\n}`;
  }

  const typeNode = decl.getTypeNode();
  const ret = typeNode ? `: Promise<${typeNode.getText()}>` : "";
  const stmt = decl.getVariableStatement();
  edits.push({
    start: stmt.getStart(),
    end: stmt.getEnd(),
    text: `export async function generateMetadata()${ret} {\n  (await import("@/rb/brand.server")).loadBrand();\n  return ${obj};\n}`,
  });
  // Edits inside the initializer are superseded by this one.
  return { start: stmt.getStart(), end: stmt.getEnd() };
}

function rootLayoutEdits(sf, ctx, edits, problems) {
  ctx.used.add("brandAsset");
  ctx.extraImports.push('import { brandDataAttr } from "@/rb/brand.server";', 'import { RbHead } from "@/rb/RbHead";');

  let html = null;
  let head = null;
  sf.forEachDescendant((n) => {
    if (Node.isJsxOpeningElement(n)) {
      const tag = n.getTagNameNode().getText();
      if (tag === "html" && !html) html = n;
      if (tag === "head" && !head) head = n;
    }
  });
  if (!html) problems.push("root_layout: <html> not found");
  if (!head) problems.push("root_layout: <head> not found");
  if (html) {
    const tagEnd = html.getTagNameNode().getEnd();
    edits.push({ start: tagEnd, end: tagEnd, text: " data-rb-brand={brandDataAttr()}" });
  }
  if (head) edits.push({ start: head.getEnd(), end: head.getEnd(), text: "\n        <RbHead />" });

  const lastImport = sf.getImportDeclarations().at(-1);
  const at = lastImport ? lastImport.getEnd() : 0;
  edits.push({ start: at, end: at, text: '\n\n// Brand is read per request (runtime white-label).\nexport const dynamic = "force-dynamic";' });
}

function addImports(sf, ctx, edits) {
  const lines = [...ctx.extraImports];
  if (ctx.used.size) lines.unshift(`import { ${[...ctx.used].sort().join(", ")} } from "@/rb/brand";`);
  if (!lines.length) return;
  const imports = sf.getImportDeclarations();
  let at = 0;
  if (imports.length) {
    at = imports.at(-1).getEnd();
  } else {
    // After the directive prologue ("use client" etc.).
    for (const s of sf.getStatements()) {
      if (Node.isExpressionStatement(s) && Node.isStringLiteral(s.getExpression())) at = s.getEnd();
      else break;
    }
  }
  edits.push({ start: at, end: at, text: at === 0 ? lines.join("\n") + "\n" : "\n" + lines.join("\n") });
}

function apply(text, edits) {
  // Drop edits that fall inside a wider replacement (e.g. a function body replaced with `return null`).
  const replacements = edits.filter((e) => e.end > e.start);
  const kept = edits.filter(
    (e) => !replacements.some((r) => r !== e && e.start >= r.start && e.end <= r.end && (e.end > e.start ? r.end - r.start > e.end - e.start : e.start > r.start && e.start < r.end)),
  );
  kept.sort((a, b) => b.start - a.start);
  let out = text;
  for (const e of kept) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return out;
}

/**
 * @param {string} uiRoot  absolute path of the upstream UI (contains src/)
 * @param {object} rules   the engine's ui rules
 * @returns {{changed: string[], problems: string[]}}
 */
export function transformNextUi(uiRoot, rules) {
  const project = new Project({ skipAddingFilesFromTsConfig: true, compilerOptions: { allowJs: true, jsx: 4 } });
  project.addSourceFilesAtPaths([...rules.include.map((g) => path.join(uiRoot, g)), ...rules.exclude.map((g) => "!" + path.join(uiRoot, g))]);

  const urlRules = rules.url_rewrites ?? [];
  const nameRe = new RegExp(rules.name_pattern, "g");
  const changed = [];
  const problems = [];
  const rel = (sf) => path.relative(uiRoot, sf.getFilePath());

  for (const sf of project.getSourceFiles()) {
    const file = rel(sf);
    const ctx = { nameRe, urlRules, tokens: rules.token_rewrites ?? [], used: new Set(), extraImports: [] };
    let edits = [];

    const isRoot = file === rules.root_layout;
    const meta = metadataEdits(sf, ctx, edits, isRoot ? 'icons: { icon: brandAsset("favicon") },' : null);
    textEdits(sf, ctx, edits);
    if (meta) edits = edits.filter((e) => e.start === meta.start || e.start >= meta.end || e.end <= meta.start);

    const kill = (rules.render_nothing ?? []).filter((r) => r.file === file).map((r) => r.function);
    if (kill.length) renderNothing(sf, kill, edits, problems);
    const removals = (rules.remove_elements ?? []).filter((r) => r.file === file);
    if (removals.length) removeElements(sf, removals, edits, problems);
    const arrays = (rules.remove_array_items ?? []).filter((r) => r.file === file);
    if (arrays.length) removeArrayItems(sf, arrays, edits, problems);
    if (isRoot) rootLayoutEdits(sf, ctx, edits, problems);

    if (!edits.length) continue;
    addImports(sf, ctx, edits);
    sf.replaceWithText(apply(sf.getFullText(), edits));
    changed.push(file);
  }

  for (const r of [...(rules.render_nothing ?? []), ...(rules.remove_elements ?? []), ...(rules.remove_array_items ?? [])]) {
    if (!project.getSourceFile(path.join(uiRoot, r.file))) problems.push(`rule targets missing file ${r.file}`);
  }
  if (!project.getSourceFile(path.join(uiRoot, rules.root_layout))) problems.push(`root layout ${rules.root_layout} not found`);

  project.saveSync();
  return { changed, problems };
}
