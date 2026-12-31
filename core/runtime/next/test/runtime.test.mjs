// The Next.js runtime: look folders, the brand schema validator, theme CSS and
// the brand loader. Builds the runtime into a temporary folder first, as the codemod does.
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { buildRuntime, readLooks } from "../build.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = mkdtempSync(path.join(tmpdir(), "rb-runtime-"));
cpSync(path.join(here, "../src/rb"), path.join(src, "rb"), { recursive: true });
const ids = buildRuntime(src);
const brandDir = mkdtempSync(path.join(tmpdir(), "rb-brand-"));
process.env.RB_BRAND_DIR = brandDir;
const { brandProblem, cleanBrand } = await import(path.join(src, "rb/schema.ts"));
const { themeCss } = await import(path.join(src, "rb/theme.ts"));
const { readableOn } = await import(path.join(src, "rb/color.ts"));
const { forgetBrand, loadBrand } = await import(path.join(src, "rb/brand.server.ts"));
const { arrangeNav, isHiddenPath } = await import(path.join(src, "rb/pages.ts"));

const OK = { name: "Lumen Calls", primary_color: "#67d08c", look: "material", highlights: ["Fast"], theme: { radius: 0.5, density: "compact", light: { background: "#ffffff" } } };

test("every look folder builds, with tokens for both modes", () => {
  assert.ok(ids.includes("glass") && ids.length >= 3);
  const css = readFileSync(path.join(src, "rb/looks.css"), "utf8");
  for (const l of readLooks()) {
    assert.ok(l.tokens.background && l.tokens.foreground && l.tokens.radius, `${l.id} sets background, foreground and radius`);
    assert.ok(l.dark.foreground, `${l.id} sets the dark text color`);
    assert.ok(css.includes(`html[data-rb-look="${l.id}"] {`) && css.includes(`html[data-rb-look="${l.id}"].dark {`));
  }
  assert.match(readFileSync(path.join(src, "rb/looks.gen.ts"), "utf8"), /"id": "glass"/);
  assert.match(readFileSync(path.join(src, "rb/elements.css"), "utf8"), /data-slot="button"/);
});

test("look folders are checked", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "rb-looks-"));
  writeFileSync(path.join(dir, "shell.css"), "");
  writeFileSync(path.join(dir, "parts.css"), "");
  mkdirSync(path.join(dir, "ocean"));
  const look = { name: "Ocean", summary: "Blue", icons: "phosphor", shell: { nav: "sidebar", sidebarVariant: "floating", sidebarOpen: true, defaultDark: true }, tokens: { radius: "1rem" }, dark: {} };
  writeFileSync(path.join(dir, "ocean/look.json"), JSON.stringify(look));
  assert.equal(readLooks(dir)[0].id, "ocean");
  writeFileSync(path.join(dir, "ocean/look.json"), JSON.stringify({ ...look, tokens: { radius: "1rem; } body { x: y" } }));
  assert.throws(() => readLooks(dir), /token radius: a CSS value without/);
  writeFileSync(path.join(dir, "ocean/look.json"), JSON.stringify({ ...look, icons: "emoji" }));
  assert.throws(() => readLooks(dir), /icons is one of/);
});

test("schema: a full record is valid", () => assert.equal(brandProblem(OK), null));

test("schema: only name and color are required, so brand records saved by older versions stay valid", () => {
  const schema = JSON.parse(readFileSync(path.join(here, "../../../brand/schema.json"), "utf8"));
  assert.deepEqual([...schema.required].sort(), ["name", "primary_color"], "a new brand field must be optional with a default");
});

test("schema: messages come from the schema", () => {
  const bad = (patch) => brandProblem({ ...OK, ...patch });
  assert.equal(bad({ name: "" }), "Enter a platform name, up to 60 characters.");
  assert.equal(bad({ name: "x".repeat(61) }), "Enter a platform name, up to 60 characters.");
  assert.equal(bad({ primary_color: "red" }), "The brand color must look like #4f46e5.");
  assert.equal(bad({ docs_url: "javascript:alert(1)" }), "The documentation link must start with http:// or https://.");
  assert.equal(bad({ support_email: "nope" }), "The support email is not valid.");
  assert.equal(bad({ highlights: ["a", "b", "c", "d"] }), "Up to three highlights, 32 characters each.");
  assert.equal(bad({ widget_global: "1x" }), "The widget name must be a JavaScript identifier, like AcmeWidget.");
  assert.equal(bad({ theme: { radius: 4 } }), "Corner radius is between 0 and 1.5.");
  assert.equal(bad({ theme: { radius: "1" } }), "Corner radius is between 0 and 1.5.");
  assert.equal(bad({ theme: { dark: { background: "#fff; color: red" } } }), "Colors must look like #4f46e5.");
  assert.equal(bad({ theme: { light: { "box-shadow": "#ffffff" } } }), "Unknown field: box-shadow.");
  assert.equal(bad({ owner: "x" }), "Unknown field: owner.");
  assert.equal(brandProblem({ primary_color: "#000000" }), "Enter a platform name, up to 60 characters.");
});

test("schema: a stored record keeps its valid fields", () => {
  const b = cleanBrand({ ...OK, primary_color: "blue", docs_url: "ftp://x", extra: 1, theme: { radius: 9, font: "serif", light: { background: "#000000", card: "x" } } });
  assert.equal(b.primary_color, undefined);
  assert.equal(b.docs_url, undefined);
  assert.equal(b.extra, undefined);
  assert.deepEqual(b.theme, { font: "serif", light: { background: "#000000" } });
  assert.equal(b.name, "Lumen Calls");
  assert.deepEqual(cleanBrand("nonsense"), {});
});

const NAV = [
  { id: "home", label: "Home", locked: true, items: [{ id: "home", title: "Home", url: "/", locked: true }] },
  { id: "build", label: "Build", items: [
    { id: "agents", title: "Agents", url: "/agents" },
    { id: "tools", title: "Tools", url: "/tools" },
    { id: "files", title: "Files", url: "/files" },
  ] },
  { id: "settings", label: "Settings", locked: true, items: [
    { id: "pages", title: "Pages", url: "/settings/pages", locked: true },
    { id: "platform", title: "Platform", url: "/settings" },
  ] },
];
const titles = (groups) => groups.map((g) => `${g.label}: ${g.items.map((i) => i.title).join(", ")}`);

test("pages: no settings keeps the default navigation", () => {
  assert.deepEqual(titles(arrangeNav(NAV)), ["Home: Home", "Build: Agents, Tools, Files", "Settings: Pages, Platform"]);
});

test("pages: the owner orders, renames and hides; new pages go last", () => {
  const nav = {
    groups: [{ id: "settings" }, { id: "build", title: "Make" }],
    pages: [{ id: "files", title: "Knowledge" }, { id: "agents" }, { id: "platform", hidden: true }],
  };
  // tools is not listed (as when upstream adds a page): it keeps its name and goes last.
  assert.deepEqual(titles(arrangeNav(NAV, nav)), ["Settings: Pages", "Make: Knowledge, Agents, Tools", "Home: Home"]);
  const all = arrangeNav(NAV, nav, true);
  assert.equal(all[0].items.find((i) => i.id === "platform").hidden, true, "kept, marked hidden, for the settings page");
});

test("pages: locked pages and groups never hide; an emptied group goes away", () => {
  const nav = { groups: [{ id: "home", hidden: true }, { id: "settings", hidden: true }], pages: ["agents", "tools", "files", "pages"].map((id) => ({ id, hidden: true })) };
  assert.deepEqual(titles(arrangeNav(NAV, nav)), ["Home: Home", "Settings: Pages, Platform"]);
  const blank = { pages: [{ id: "agents", title: "   " }] };
  assert.equal(arrangeNav(NAV, blank)[1].items[0].title, "Agents", "a blank name keeps the default");
});

test("pages: hidden paths, and the closest page decides", () => {
  const nav = { groups: [{ id: "build", hidden: true }], pages: [{ id: "platform", hidden: true }] };
  assert.equal(isHiddenPath("/agents", NAV, nav), true);
  assert.equal(isHiddenPath("/agents/42/edit", NAV, nav), true);
  assert.equal(isHiddenPath("/settings", NAV, nav), true);
  assert.equal(isHiddenPath("/settings/pages", NAV, nav), false, "a locked page under a hidden one stays open");
  assert.equal(isHiddenPath("/agentsx", NAV, nav), false);
  assert.equal(isHiddenPath("/", NAV, nav), false);
});

test("schema: page settings", () => {
  assert.equal(brandProblem({ ...OK, nav: { groups: [{ id: "build", title: "Make", hidden: true }], pages: [] } }), null);
  assert.equal(brandProblem({ ...OK, nav: { pages: [{ id: "Agents!" }] } }), "Each page needs a short id.");
  assert.equal(brandProblem({ ...OK, nav: { pages: [{ id: "agents", title: "x".repeat(33) }] } }), "Page and group names are 1 to 32 characters.");
  assert.equal(brandProblem({ ...OK, nav: { pages: [{ id: "agents", color: "red" }] } }), "Unknown field: color.");
  assert.equal(brandProblem({ ...OK, nav: { pages: [{ title: "No id" }] } }), "Each page needs a short id.");
});

test("theme CSS: overrides beat the look, and nothing else gets in", () => {
  assert.equal(themeCss(undefined), "");
  assert.equal(themeCss({}), "");
  const css = themeCss({ radius: 0.5, density: "spacious", font: "mono", light: { foreground: "#111111", border: "#dddddd" }, dark: { background: "#000000" } });
  assert.match(css, /^html\[data-rb-look\]:root \{ --radius: 0.5rem; --spacing: 0.28rem; --rb-font: ui-monospace/);
  assert.match(css, /html\[data-rb-look\]:root:not\(\.dark\) \{ --foreground: #111111; --card-foreground: #111111;/);
  assert.match(css, /--border: #dddddd; --input: #dddddd; --sidebar-border: #dddddd;/);
  assert.match(css, /html\[data-rb-look\]\.dark:root \{ --background: #000000; \}/);
  assert.equal(themeCss({ radius: 9, light: { background: "red}body{x:y" } }), "");
});

test("readable text on the brand color", () => {
  assert.equal(readableOn("#ffffff"), "#0a0a0a");
  assert.equal(readableOn("#4f46e5"), "#fafafa");
});

test("brand loader: defaults, then the stored brand with files", () => {
  const empty = loadBrand();
  assert.equal(empty.name, "Voice Platform");
  assert.equal(empty.look, ids[0]);
  writeFileSync(path.join(brandDir, "brand.json"), JSON.stringify({ ...OK, look: "retro", name: "  Lumen  " }));
  writeFileSync(path.join(brandDir, "custom.css"), "body{}");
  writeFileSync(path.join(brandDir, "logo"), "x");
  forgetBrand(); // what a save does
  const b = loadBrand();
  assert.equal(b.name, "Lumen");
  assert.equal(b.look, ids[0], "an unknown look falls back to the first");
  assert.equal(b.has_custom_css, true);
  assert.equal(b.has_logo, true);
  assert.equal(b.has_favicon, false);
  assert.deepEqual(b.theme, OK.theme);
});
