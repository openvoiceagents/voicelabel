import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { addImports, applyFileRules, navCheck } from "../file-rules.mjs";
import { transformNextUi } from "../next-transform.mjs";

function tree(files) {
  const dir = mkdtempSync(path.join(tmpdir(), "rb-codemod-"));
  for (const [p, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
    writeFileSync(path.join(dir, p), text);
  }
  return dir;
}
const read = (dir, p) => readFileSync(path.join(dir, p), "utf8");

test("addImports goes after the last import, once", () => {
  const src = 'import a from "a";\nimport {\n  b,\n} from "b";\n\nconst x = 1;\n';
  const out = addImports(src, ['import c from "c";', 'import a from "a";']);
  assert.equal(out, 'import a from "a";\nimport {\n  b,\n} from "b";\nimport c from "c";\n\nconst x = 1;\n');
});

test("file rules: overlays, text files, deletions, code swaps and import rewrites", () => {
  const ui = tree({
    "src/a.tsx": 'import { X } from "lucide-react";\nexport const t = "old";\n',
    "src/rb/icons.tsx": 'export * from "lucide-react";\n',
    "src/gone.tsx": "x",
    "src/page.tsx": "upstream",
    "public/readme.txt": "Hello Vendor",
  });
  const here = tree({ "overlay/page.tsx": "ours", "overlay/new.ts": "added" });
  const { problems, warnings } = applyFileRules(ui, here, {
    replace_files: { "src/page.tsx": "overlay/page.tsx" },
    add_files: { "src/deep/new.ts": "overlay/new.ts" },
    text_files: [{ from: "public/readme.txt", to: "public/readme.md", replace: [["Vendor", "Brand"], ["absent", "x"]] }],
    delete_files: ["src/gone.tsx", "src/never.tsx"],
    replace_code: [{ file: "src/a.tsx", find: '"old"', replace: "fresh()", imports: ['import { fresh } from "@/rb/fresh";'] }],
    import_rewrites: { "lucide-react": "@/rb/icons" },
  });
  assert.deepEqual(problems, []);
  assert.equal(warnings.length, 2, "missing text and missing deletion are warnings");
  assert.equal(read(ui, "src/page.tsx"), "ours");
  assert.equal(read(ui, "src/deep/new.ts"), "added");
  assert.equal(read(ui, "public/readme.md"), "Hello Brand");
  assert.ok(!existsSync(path.join(ui, "public/readme.txt")));
  assert.ok(!existsSync(path.join(ui, "src/gone.tsx")));
  assert.match(read(ui, "src/a.tsx"), /from "@\/rb\/icons";\nimport \{ fresh \} from "@\/rb\/fresh";\nexport const t = fresh\(\);/);
  assert.equal(read(ui, "src/rb/icons.tsx"), 'export * from "lucide-react";\n', "the target module keeps the real import");
});

test("file rules report upstream drift as problems", () => {
  const ui = tree({ "src/a.tsx": "const a = 1;\n" });
  const here = tree({ "o.tsx": "" });
  const { problems } = applyFileRules(ui, here, {
    replace_files: { "src/missing.tsx": "o.tsx" },
    text_files: [{ from: "nope.txt", to: "nope.md" }],
    replace_code: [{ file: "src/a.tsx", find: "const a = 2;", replace: "" }],
  });
  assert.equal(problems.length, 3);
  assert.match(problems[0], /replace_files: upstream no longer has src\/missing.tsx/);
  assert.match(problems[2], /replace_code: snippet not found/);
});

test("navCheck flags new upstream pages and stale skips", () => {
  const src = tree({ "nav.tsx": 'const items = [{ url: "/agents" }, { url: "/billing" }, { url: "/new-thing" }];\n<a href="/">x</a>' });
  const here = tree({ "ours.ts": 'export const NAV = [{ url: "/agents" }];' });
  const problems = navCheck(src, here, { upstream: "nav.tsx", ours: "ours.ts", skip: { "/billing": "paid only", "/removed": "old" } });
  assert.deepEqual(problems, [
    "nav_check: upstream navigation links to /new-thing, which ours.ts does not list",
    "nav_check: skip entry /removed no longer appears upstream; remove it",
  ]);
});

test("next transform: names, URLs, tokens and the root layout", () => {
  const ui = tree({
    "src/app/layout.tsx": 'import "./x.css";\nexport const metadata = { title: "Acme" };\nexport default function L({ children }) {\n  return <html lang="en"><head></head><body>{children}</body></html>;\n}\n',
    "src/page.tsx": '"use client";\nexport default function P() {\n  const doc = "https://docs.acme.com/guide";\n  return <div title="Acme agents">Welcome to Acme, use AcmeWidget {doc}</div>;\n}\n',
    "src/types.ts": 'export type Kind = "Acme";\n',
    "src/page.test.tsx": 'const s = "Acme";\n',
  });
  const { changed, problems } = transformNextUi(ui, {
    include: ["src/**/*.ts", "src/**/*.tsx"],
    exclude: ["src/**/*.test.tsx"],
    name_pattern: "\\bAcme\\b",
    root_layout: "src/app/layout.tsx",
    url_rewrites: [{ prefix: "https://docs.acme.com", to: "docs", fallback: "https://example.org" }],
    token_rewrites: [{ find: "AcmeWidget", expr: "brandWidgetGlobal()", uses: ["brandWidgetGlobal"] }],
  });
  assert.deepEqual(problems, []);
  assert.deepEqual(changed.sort(), ["src/app/layout.tsx", "src/page.tsx"]);
  const page = read(ui, "src/page.tsx");
  assert.match(page, /^"use client";\nimport \{ brandName, brandUrl, brandWidgetGlobal \} from "@\/rb\/brand";/);
  assert.match(page, /brandUrl\("docs", "\/guide"\) \|\| "https:\/\/example.org\/guide"/);
  assert.match(page, /title=\{`\$\{brandName\(\)\} agents`\}/);
  assert.match(page, /Welcome to \{brandName\(\)\}, use \{brandWidgetGlobal\(\)\}/);
  assert.equal(read(ui, "src/types.ts"), 'export type Kind = "Acme";\n', "literal types are code, not text");
  assert.equal(read(ui, "src/page.test.tsx"), 'const s = "Acme";\n');
  const layout = read(ui, "src/app/layout.tsx");
  assert.match(layout, /export async function generateMetadata\(\)/);
  assert.match(layout, /icons: \{ icon: brandAsset\("favicon"\) \}/);
  assert.match(layout, /<html data-rb-brand=\{brandDataAttr\(\)\} lang="en">/);
  assert.match(layout, /<head>\n\s*<RbHead \/>/);
  assert.match(layout, /export const dynamic = "force-dynamic";/);
});

test("next transform: render_nothing, remove_elements, remove_array_items", () => {
  const ui = tree({
    "src/app/layout.tsx": "export default function L({ children }) {\n  return <html><head></head><body>{children}</body></html>;\n}\n",
    "src/x.tsx": 'export function Star() {\n  return <a href="https://github.com/x">Star</a>;\n}\n' +
      'export const Bar = () => <div><Button>Join the Slack</Button><span>ok</span></div>;\n' +
      'export const modes = [{ id: "own" }, { id: "hosted", text: "We run it for you" }, { id: "last" }];\n',
  });
  const rules = {
    include: ["src/**/*.tsx"], exclude: [], name_pattern: "\\bAcme\\b", root_layout: "src/app/layout.tsx",
    render_nothing: [{ file: "src/x.tsx", function: "Star" }],
    remove_elements: [{ file: "src/x.tsx", containing: "Join the Slack", element: "Button" }],
    remove_array_items: [{ file: "src/x.tsx", containing: "We run it for you" }],
  };
  assert.deepEqual(transformNextUi(ui, rules).problems, []);
  const x = read(ui, "src/x.tsx");
  assert.match(x, /export function Star\(\) \{\n  return null;\n\}/);
  assert.match(x, /<div>\{null\}<span>ok<\/span><\/div>/);
  assert.match(x, /\[\{ id: "own" \}, \{ id: "last" \}\]/);
  const missing = transformNextUi(ui, { ...rules, render_nothing: [{ file: "src/x.tsx", function: "Gone" }], remove_elements: [], remove_array_items: [] });
  assert.deepEqual(missing.problems, ["render_nothing: function Gone not found in x.tsx"]);
});
