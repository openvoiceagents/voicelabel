// Browser tests of a running branded platform: npm run test:ui.
// Each engine keeps its own in engines/<id>/test/*.spec.mjs. They sign in as the
// admin, change the brand and put it back at the end, so point them only at a test
// install, never at a platform people use.
//   RB_UI_URL       the platform, default http://localhost
//   RB_UI_EMAIL     admin email
//   RB_UI_PASSWORD  admin password (read from the environment, never from a file here)
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "engines",
  testMatch: "**/test/*.spec.mjs",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]] : "list",
  outputDir: ".work/playwright",
  use: {
    baseURL: process.env.RB_UI_URL || "http://localhost",
    headless: true,
    viewport: { width: 1280, height: 860 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
});
