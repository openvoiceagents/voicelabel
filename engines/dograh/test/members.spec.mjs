// Browser and API tests for team members: the admin adds people, sets their roles and
// removes them; the rules the API enforces; and the Team page's Add member form.
// Each run adds members with fresh addresses and removes them again. Their accounts stay
// behind without a workspace, so run this only against a test install.
import { randomBytes } from "node:crypto";

import { expect, test } from "@playwright/test";

const EMAIL = process.env.RB_UI_EMAIL;
const PASSWORD = process.env.RB_UI_PASSWORD;
const MEMBERS = "/api/v1/organizations/members";

test.describe.configure({ mode: "serial" });
test.skip(!EMAIL || !PASSWORD, "set RB_UI_EMAIL and RB_UI_PASSWORD to the test admin");

const fresh = (what) => `${what}-${Date.now()}-${randomBytes(3).toString("hex")}@example.com`;
const password = () => randomBytes(12).toString("base64url");

/** Signs in through the API and returns the token and the user's workspace. */
async function login(request, email, pass) {
  const res = await request.post("/api/v1/auth/login", { data: { email, password: pass } });
  expect(res.status(), await res.text()).toBe(200);
  const body = await res.json();
  return { token: body.token, organization: body.user.organization_id };
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const members = async (request, token) => (await (await request.get(MEMBERS, { headers: auth(token) })).json()).members;

test("API: add, refuse, change role, remove", async ({ request }) => {
  const admin = await login(request, EMAIL, PASSWORD);
  const email = fresh("viewer");
  const pass = password();

  const added = await request.post(MEMBERS, { headers: auth(admin.token), data: { email, role: "viewer", password: pass } });
  expect(added.status(), await added.text()).toBe(201);
  const { user_id: id, created_account } = await added.json();
  expect(created_account).toBe(true);

  // Refused: the same person twice, a short starting password, an unknown role.
  expect((await request.post(MEMBERS, { headers: auth(admin.token), data: { email, role: "viewer" } })).status()).toBe(409);
  expect((await request.post(MEMBERS, { headers: auth(admin.token), data: { email: fresh("short"), role: "viewer", password: "short" } })).status()).toBe(400);
  expect((await request.post(MEMBERS, { headers: auth(admin.token), data: { email: fresh("role"), role: "boss", password: password() } })).status()).toBe(422);
  // Nobody signed in, nobody added.
  expect((await request.post(MEMBERS, { data: { email: fresh("anon"), role: "viewer", password: password() } })).status()).toBe(401);

  // The new member signs in to the admin's workspace, and a viewer may not add people.
  const member = await login(request, email, pass);
  expect(member.organization).toBe(admin.organization);
  expect((await request.post(MEMBERS, { headers: auth(member.token), data: { email: fresh("by-viewer"), role: "viewer", password: password() } })).status()).toBe(403);
  expect((await request.patch(`${MEMBERS}/${id}`, { headers: auth(member.token), data: { role: "admin" } })).status()).toBe(403);

  // The admin changes the role; the only owner cannot be demoted.
  expect((await request.patch(`${MEMBERS}/${id}`, { headers: auth(admin.token), data: { role: "editor" } })).status()).toBe(204);
  expect((await members(request, admin.token)).find((m) => m.user_id === id)?.role).toBe("editor");
  const me = (await members(request, admin.token)).find((m) => m.is_you);
  const owners = (await members(request, admin.token)).filter((m) => m.role === "owner");
  if (owners.length === 1) expect((await request.patch(`${MEMBERS}/${me.user_id}`, { headers: auth(admin.token), data: { role: "admin" } })).status()).toBe(409);

  expect((await request.delete(`${MEMBERS}/${id}`, { headers: auth(admin.token) })).status()).toBe(204);
  expect((await members(request, admin.token)).some((m) => m.user_id === id)).toBe(false);
});

test("Team page: add a member, change the role, remove them", async ({ browser }) => {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/auth/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByPlaceholder("Enter your password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/auth"));

  await page.goto("/workspace");
  await expect(page.getByText("Add someone to this workspace.", { exact: false })).toBeVisible();
  expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/Enterprise/);

  const email = fresh("team-page");
  await page.locator("#rb-member-email").fill(email);
  await page.getByRole("button", { name: "Make one" }).click();
  const pass = await page.locator("#rb-member-password").inputValue();
  expect(pass).toHaveLength(16);
  await page.getByRole("button", { name: "Add member", exact: true }).last().click();
  const row = page.getByRole("row").filter({ hasText: email });
  await expect(row).toBeVisible();

  // The new member can sign in with the starting password.
  const member = await browser.newPage();
  await member.goto("/auth/login");
  await member.getByLabel("Email").fill(email);
  await member.getByPlaceholder("Enter your password").fill(pass);
  await member.getByRole("button", { name: "Sign in" }).click();
  await member.waitForURL((u) => !u.pathname.startsWith("/auth"));
  await member.close();

  await row.getByRole("combobox", { name: `Role for ${email}` }).click();
  await page.getByRole("option", { name: "Analyst" }).click();
  await expect(page.getByText(`${email} is now Analyst`)).toBeVisible();

  await row.getByRole("button", { name: `Remove ${email}` }).click();
  await page.getByRole("button", { name: "Remove member" }).click();
  await expect(page.getByRole("row").filter({ hasText: email })).toHaveCount(0);
  expect(errors, "no script errors on the page").toEqual([]);
  await page.close();
});
