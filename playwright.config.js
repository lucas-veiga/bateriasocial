import { defineConfig } from "@playwright/test";

// CHROMIUM_PATH lets a machine use its own Chromium instead of Playwright's.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  workers: 1,
  reporter: "list",
  use: {
    browserName: "chromium",
    serviceWorkers: "allow",
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
});
