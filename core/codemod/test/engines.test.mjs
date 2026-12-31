// Every engine's manifest and rules are complete: overlay files exist, hooks are
// executable, and every rule that changes or allows something says why.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const engines = readdirSync(path.join(repo, "engines")).filter((e) => existsSync(path.join(repo, "engines", e, "engine.json")));
const HOOKS = ["prepare", "apply-brand", "create-admin", "close-signup", "upgrade"];

test("there is at least one engine", () => assert.ok(engines.length > 0));

for (const id of engines) {
  const dir = path.join(repo, "engines", id);
  const manifest = JSON.parse(readFileSync(path.join(dir, "engine.json"), "utf8"));
  const rules = JSON.parse(readFileSync(path.join(dir, "codemod/rules.json"), "utf8"));
  const ui = rules.ui ?? {};

  test(`${id}: manifest`, () => {
    assert.equal(manifest.id, id);
    assert.match(manifest.upstream.repo, /^https:\/\//);
    assert.ok(manifest.upstream.pinned_tag);
    assert.ok(Number.isInteger(manifest.release) && manifest.release > 0, "release is a positive integer");
    for (const k of ["services", "health_service", "domain_restart", "login_path"]) assert.ok(manifest.install[k], `install.${k}`);
  });

  test(`${id}: upgrade check exists and is executable`, () => {
    const p = path.join(dir, "test/upgrade_data.py");
    assert.ok(existsSync(p) && statSync(p).mode & 0o111, "test/upgrade_data.py (seed and check owner data across an update)");
    const compose = manifest.upstream.compose_file;
    assert.ok(compose === undefined || typeof compose === "string", "upstream.compose_file is a path");
  });

  test(`${id}: hooks exist and are executable`, () => {
    for (const h of HOOKS) {
      const p = path.join(dir, "hooks", h);
      assert.ok(existsSync(p), `hooks/${h}`);
      assert.ok(statSync(p).mode & 0o111, `hooks/${h} is executable`);
    }
  });

  test(`${id}: overlay files exist`, () => {
    const here = path.join(dir, "codemod");
    const api = rules.api ?? {};
    for (const from of [ui, api].flatMap((r) => [...Object.values(r.replace_files ?? {}), ...Object.values(r.add_files ?? {})])) {
      assert.ok(existsSync(path.join(here, from)), from);
    }
    if (ui.nav_check) assert.ok(existsSync(path.join(here, ui.nav_check.ours)), ui.nav_check.ours);
    if (ui.source === "engine") assert.ok(existsSync(path.join(dir, ui.root, "package.json")), `${ui.root}/package.json (the engine's own UI)`);
    else assert.ok(ui.source === undefined || ui.source === "upstream", `ui.source is "upstream" or "engine", not ${ui.source}`);
  });

  test(`${id}: every rule says why`, () => {
    const lists = [ui.replace_code, rules.api?.replace_code, ui.render_nothing, ui.remove_elements, ui.remove_array_items, rules.api?.literal_replacements, rules.api?.function_prelude, rules.guard?.allow];
    for (const r of lists.flat().filter(Boolean)) assert.ok(typeof r.why === "string" && r.why.trim().length > 3, `missing why: ${JSON.stringify(r).slice(0, 120)}`);
    for (const [url, why] of Object.entries(ui.nav_check?.skip ?? {})) assert.ok(why.trim(), `nav_check.skip ${url}`);
  });
}
