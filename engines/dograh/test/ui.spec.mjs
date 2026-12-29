// Browser tests for the rebranded Dograh UI: every look's shell and main pages, the
// Branding page (theme, live preview, export and import, custom CSS, validation), the
// Pages page (order, rename, hide, redirect), the Design page and dark mode. The brand is saved before and restored after.
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const LOOKS = readdirSync(path.join(repo, "core/runtime/next/looks"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const SHELL = { glass: "sidebar", material: "rail", swiss: "top" };
const PAGES = ["/overview", "/workflow", "/usage", "/settings/branding", "/settings/design"];
const UPSTREAM = /\bDograh\b/;
const EMAIL = process.env.RB_UI_EMAIL;
const PASSWORD = process.env.RB_UI_PASSWORD;
const FIELDS = ["name", "primary_color", "look", "tagline", "support_email", "website_url", "docs_url", "terms_url", "privacy_url", "widget_global"];

test.describe.configure({ mode: "serial" });
test.skip(!EMAIL || !PASSWORD, "set RB_UI_EMAIL and RB_UI_PASSWORD to the test admin");

let page;
let saved;
const errors = [];

/** Saves a brand through the same API the Branding page uses. */
async function putBrand(brand) {
  const multipart = { highlights: (brand.highlights ?? []).join("\n"), custom_css: brand.custom_css ?? "" };
  for (const k of FIELDS) if (brand[k]) multipart[k] = brand[k];
  if (brand.theme && Object.keys(brand.theme).length) multipart.theme = JSON.stringify(brand.theme);
  const res = await page.request.put("/rb-api/brand", { multipart });
  expect(res.status(), await res.text()).toBe(200);
  // The brand save keeps page settings; they have their own endpoint.
  const nav = await page.request.put("/rb-api/brand/nav", { data: { nav: brand.nav ?? {} } });
  expect(nav.status(), await nav.text()).toBe(200);
}

const getBrand = async () => (await page.request.get("/rb-api/brand")).json();
const visibleText = () => page.evaluate(() => document.body.innerText);
const cssVar = (name) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/auth/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByPlaceholder("Enter your password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/auth"));
  saved = await getBrand();
  expect(saved.can_edit, "the test account is the brand admin").toBe(true);
});

test.afterAll(async () => {
  if (saved) await putBrand(saved);
  await page?.close();
});

test.afterEach(() => {
  expect(errors.splice(0), "no script errors on the page").toEqual([]);
});

test("sign-in page and robots.txt, signed out", async ({ browser }) => {
  const anon = await browser.newPage();
  await anon.goto("/auth/login");
  // The name shows as text, or as the logo's label when the look draws it as an image.
  await expect(anon.getByText(saved.name, { exact: true }).or(anon.getByRole("img", { name: saved.name })).first()).toBeVisible();
  expect(await anon.evaluate(() => document.body.innerText)).not.toMatch(UPSTREAM);
  // Public sign-up is off once the admin exists: no link, the page goes to sign-in,
  // and the API refuses (the request is refused before any account is made).
  await expect(anon.getByRole("link", { name: /sign up/i })).toHaveCount(0);
  await anon.goto("/auth/signup");
  await anon.waitForURL("**/auth/login");
  const signup = await anon.request.post("/api/v1/auth/signup", { data: { email: "nobody@example.com", password: "not-used-12345" } });
  expect(signup.status()).toBe(403);
  const robots = await anon.request.get("/robots.txt");
  expect(await robots.text()).toBe("User-agent: *\nDisallow: /\n");
  await anon.close();
});

for (const look of LOOKS) {
  test(`${look}: shell and main pages`, async () => {
    await putBrand({ ...saved, look, theme: {}, custom_css: "" });
    for (const url of PAGES) {
      await page.goto(url);
      await expect(page.locator("html")).toHaveAttribute("data-rb-look", look);
      await expect(page.locator("main").first()).toBeVisible();
      const shell = SHELL[look];
      if (shell === "rail") await expect(page.locator(".rb-rail")).toBeVisible();
      if (shell === "top") await expect(page.locator('header nav[aria-label="Main"]')).toBeVisible();
      if (shell === "sidebar") await expect(page.locator('[data-slot="sidebar-inner"]')).toBeVisible();
      expect(await visibleText(), `${url} in ${look}`).not.toMatch(UPSTREAM);
    }
  });
}

test("Branding: theme previews live, saves, and applies after reload", async () => {
  await putBrand({ ...saved, look: LOOKS[0], theme: {}, custom_css: "" });
  await page.goto("/settings/branding");
  await expect(page.getByRole("heading", { name: "Advanced theme" })).toBeVisible();
  await page.getByLabel("Font").selectOption("serif");
  await page.getByLabel("Spacing").selectOption("spacious");
  await expect.poll(() => cssVar("--rb-font")).toContain("ui-serif");
  expect(await cssVar("--spacing")).toBe("0.28rem");

  await page.getByRole("button", { name: "Save branding" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  expect((await getBrand()).theme).toEqual({ font: "serif", density: "spacious" });
  await page.reload();
  expect(await cssVar("--rb-font")).toContain("ui-serif");
});

test("Branding: leaving without saving puts the saved theme back", async () => {
  await putBrand({ ...saved, look: LOOKS[0], theme: {}, custom_css: "" });
  await page.goto("/settings/branding");
  await page.getByLabel("Font").selectOption("mono");
  await expect.poll(() => cssVar("--rb-font")).toContain("ui-monospace");
  await page.getByRole("link", { name: "See every part in this theme" }).click();
  await page.waitForURL("**/settings/design");
  expect(await cssVar("--rb-font")).not.toContain("ui-monospace");
});

test("Branding: export, import, and a bad file is refused", async () => {
  await putBrand({ ...saved, theme: { radius: 0.25, dark: { background: "#101418" } }, custom_css: "" });
  await page.goto("/settings/branding");
  await expect(page.getByText("Corners: 0.25 rem")).toBeVisible(); // the saved theme has loaded
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export theme" }).click();
  const file = await (await download).path();
  const exported = JSON.parse(await (await import("node:fs/promises")).readFile(file, "utf8"));
  expect(exported.theme).toEqual({ radius: 0.25, dark: { background: "#101418" } });

  const chooser = () => page.waitForEvent("filechooser");
  let pick = chooser();
  await page.getByRole("button", { name: "Import theme" }).click();
  await (await pick).setFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from('{"theme":{"radius":9}}') });
  await expect(page.locator("p[role=alert]")).toContainText("Corner radius is between 0 and 1.5.");

  pick = chooser();
  await page.getByRole("button", { name: "Import theme" }).click();
  await (await pick).setFiles({ name: "good.json", mimeType: "application/json", buffer: Buffer.from('{"theme":{"radius":1}}') });
  await expect(page.getByText("Theme imported.")).toBeVisible();
  await expect.poll(() => cssVar("--radius")).toBe("1rem");
});

test("Branding: a wrong color is refused with the schema's message", async () => {
  await page.goto("/settings/branding");
  await page.getByLabel("Brand color hex").fill("green");
  await page.getByRole("button", { name: "Save branding" }).click();
  await expect(page.locator("p[role=alert]")).toHaveText("The brand color must look like #4f46e5.");
});

test("Custom CSS loads after everything else", async () => {
  await putBrand({ ...saved, theme: {}, custom_css: "html body { outline: 3px solid rgb(1, 2, 3); }" });
  await page.goto("/overview");
  await expect(page.locator("#rb-custom-css")).toHaveCount(1);
  expect(await page.evaluate(() => getComputedStyle(document.body).outlineColor)).toBe("rgb(1, 2, 3)");
  await putBrand({ ...saved, theme: {}, custom_css: "" });
  await page.goto("/overview");
  await expect(page.locator("#rb-custom-css")).toHaveCount(0);
});

const sidebarLinks = () => page.locator('[data-slot="sidebar-inner"] a').allInnerTexts();

test("Pages: preview, save, and the arrangement applies in every look", async () => {
  await putBrand({ ...saved, look: "glass", theme: {}, custom_css: "", nav: {} });
  await page.goto("/settings/pages");
  await expect(page.getByLabel("Name for Tools")).toBeEnabled();
  await page.getByLabel("Name for group Agents").fill("Build");
  await page.getByLabel("Name for Tools").fill("Integrations");
  await page.getByLabel("Show Reports").uncheck();
  await page.getByRole("button", { name: "Move Call log up" }).click();

  // Live preview in the real navigation, before saving.
  await expect(page.locator('[data-slot="sidebar-inner"]').getByRole("link", { name: "Integrations" })).toBeVisible();
  await expect.poll(sidebarLinks).not.toContain("Reports");

  await page.getByRole("button", { name: "Save pages" }).click();
  await expect(page.locator("p[role=status]")).toContainText("Saved");
  expect((await getBrand()).nav.pages.find((p) => p.id === "reports")).toEqual({ id: "reports", hidden: true });

  for (const look of LOOKS) {
    await putBrand({ ...(await getBrand()), look, theme: {}, custom_css: "" });
    await page.goto("/overview");
    const nav = SHELL[look] === "rail" ? page.locator(".rb-rail") : SHELL[look] === "top" ? page.locator("header nav[aria-label=Main]") : page.locator('[data-slot="sidebar-inner"]');
    await expect(nav.getByText("Build", { exact: true })).toBeVisible();
    await expect(nav.getByText("Agents", { exact: true })).toHaveCount(SHELL[look] === "sidebar" ? 1 : 0); // the page keeps its name
  }

  await putBrand({ ...(await getBrand()), look: "glass" });
  await page.goto("/overview");
  // Call log moved above Campaigns; Reports hidden.
  await expect.poll(async () => {
    const links = await sidebarLinks();
    return links.includes("Call log") && links.indexOf("Call log") < links.indexOf("Campaigns") && !links.includes("Reports");
  }).toBe(true);

  await page.goto("/reports");
  await page.waitForURL("**/overview", { timeout: 15_000 });
});

test("Pages: locked pages stay, and reset brings the default back", async () => {
  await page.goto("/settings/pages");
  await expect(page.getByLabel("Show Branding")).toBeDisabled();
  await expect(page.getByLabel("Show group Settings")).toBeDisabled();
  await page.getByRole("button", { name: "Reset to default" }).click();
  await expect(page.getByLabel("Show Reports")).toBeChecked();
  await page.getByRole("button", { name: "Save pages" }).click();
  await expect(page.locator("p[role=status]")).toContainText("Saved");
  expect((await getBrand()).nav.pages.every((p) => !p.title && !p.hidden)).toBe(true);
  await page.goto("/reports");
  await expect(page).toHaveURL(/\/reports$/);
});

test("Design page shows every part", async () => {
  await page.goto("/settings/design");
  for (const s of ["Colors", "Type", "Buttons", "Badges", "Fields", "Tabs", "Cards and tables"]) {
    await expect(page.getByRole("heading", { name: s, exact: true })).toBeVisible();
  }
  await expect(page.getByRole("heading", { name: /^Icons/ })).toBeVisible();
  expect(await page.locator("main").first().locator("svg").count()).toBeGreaterThan(10);
  await expect(page.getByRole("link", { name: "Design" }).first()).toBeVisible();
});

test("Dark mode uses the dark theme colors", async () => {
  await putBrand({ ...saved, theme: { dark: { background: "#101418" }, light: { background: "#fafaf0" } }, custom_css: "" });
  await page.goto("/overview");
  await page.evaluate(() => localStorage.setItem("theme", "light"));
  await page.reload();
  expect(await cssVar("--background")).toBe("#fafaf0");
  await page.evaluate(() => localStorage.setItem("theme", "dark"));
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(await cssVar("--background")).toBe("#101418");
  await page.evaluate(() => localStorage.removeItem("theme"));
});
