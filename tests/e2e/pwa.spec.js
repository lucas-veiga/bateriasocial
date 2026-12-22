// End-to-end tests of the service worker in a real Chromium: offline use and
// every way a new version reaches someone with the site open. Run: npm run e2e
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { appendTo, buildCopy, cleanup, serve, swVersion } from "../helpers.js";

let v1, v2, v2Css;
test.beforeAll(async () => {
  v1 = await buildCopy();
  v2 = await buildCopy({ mutate: (dir) => appendTo(join(dir, "src/assets/app.css"), "\n/* v2 */\n") });
  v2Css = (await readFile(join(v2, "pt/index.html"), "utf8")).match(/\/assets\/app\.[0-9a-f]+\.css/)[0];
});
test.afterAll(cleanup);

let server;
test.afterEach(async () => { await server?.stop(); server = null; });

const css = (page) => page.locator('link[rel="stylesheet"][href^="/assets/app."]').getAttribute("href");
const controlled = (page) => page.waitForFunction(() => navigator.serviceWorker.controller !== null);
const checkForUpdate = (page) => page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
const updateWaiting = (page) => page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);

async function openV1(page, path = "/pt/") {
  server = await serve(v1);
  await page.goto(server.url + path);
  await controlled(page);
}

test("works offline, on pages never visited, in any theme", async ({ page }) => {
  await openV1(page);
  await server.stop();

  await page.reload();
  await expect(page.locator("#card-title")).toBeVisible();
  await page.locator("#more").click();
  await expect(page.locator("#readout")).toHaveText("100%");

  await page.locator("#theme-btn").click();
  await page.locator('[data-theme-id="cdrom"]').click();
  await expect(page.locator("#readout")).toContainText("Instalando");
  expect(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px "Comic Neue"'); })).toBe(true);

  await page.goto(server.url + "/en/50/?s=1");
  await expect(page.locator("#phrase")).toHaveText("Only with people I already know.");

  await page.goto(server.url + "/pt/25/?s=1&t=pirate");
  await expect(page.locator("#shared-banner")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "pirate");
});

test("a new version shows the Update button, and the button applies it", async ({ page }) => {
  await openV1(page);
  server.deploy(v2);
  await checkForUpdate(page);

  await expect(page.locator("#update-banner")).toBeVisible();
  await Promise.all([page.waitForEvent("load"), page.locator("#update-btn").click()]);
  expect(await css(page)).toBe(v2Css);
  expect(await page.evaluate(() => caches.keys())).toEqual([`bs-${await swVersion(v2)}`]);
});

test("never interrupts show mode: the button waits until it ends", async ({ page }) => {
  await openV1(page);
  await page.locator("#show-btn").click();
  await expect(page.locator("html")).toHaveClass(/showing/);

  server.deploy(v2);
  await checkForUpdate(page);
  await updateWaiting(page);
  await page.waitForTimeout(300);
  await expect(page.locator("#update-banner")).toBeHidden();
  expect(await css(page)).not.toBe(v2Css);

  await page.keyboard.press("Escape");
  await expect(page.locator("#update-banner")).toBeVisible();
});

test("applies the update on its own when the app goes to the background", async ({ page }) => {
  await openV1(page);
  server.deploy(v2);
  await checkForUpdate(page);
  await expect(page.locator("#update-banner")).toBeVisible();

  await Promise.all([
    page.waitForEvent("load"),
    page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }),
  ]);
  expect(await css(page)).toBe(v2Css);
});

test("online, pages always come from the network, even with the old version installed", async ({ page }) => {
  await openV1(page);
  server.deploy(v2);
  await page.goto(server.url + "/pt/");
  expect(await css(page)).toBe(v2Css);
  await expect(page.locator("#card-title")).toBeVisible();
});

test("the emergency service worker clears everything and steps aside", async ({ page }) => {
  const kill = await buildCopy({ env: { SW_KILL: "1" } });
  await openV1(page);
  expect((await page.evaluate(() => caches.keys())).length).toBe(1);

  server.deploy(kill);
  await Promise.all([page.waitForEvent("load"), checkForUpdate(page)]);
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
  expect(await page.evaluate(() => caches.keys())).toEqual([]);
  await expect(page.locator("#card-title")).toBeVisible();
});
