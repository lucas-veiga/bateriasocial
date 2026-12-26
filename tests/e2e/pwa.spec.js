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

test("iPhone: the install line opens a sheet with the steps of the browser in use", async ({ browser }) => {
  const kit = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
  const cases = [
    ["safari26", `${kit} Version/26.1 Mobile/15E148 Safari/604.1`, /na barra do Safari e depois em Compartilhar/],
    ["safari", `${kit} Version/18.6 Mobile/15E148 Safari/604.1`, /^Toque em Compartilhar .*na barra do Safari/],
    ["chrome", `${kit} CriOS/141.0.0.0 Mobile/15E148 Safari/604.1`, /barra de endereço/],
    ["other", `${kit} FxiOS/143.0 Mobile/15E148 Safari/605.1.15`, /menu do navegador/],
    ["in-app", `${kit} Mobile/15E148 Instagram 400.0.0.0`, null],
  ];
  await Promise.all(cases.map(async ([id, userAgent, first]) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, userAgent, serviceWorkers: "block" });
    const page = await ctx.newPage();
    const sheet = page.locator("#install-sheet");
    // It never opens on its own, however many visits.
    for (let i = 0; i < 3; i++) await page.goto(server.url + "/pt/");
    await expect(sheet).toBeHidden();
    await page.getByRole("button", { name: "Ter na tela de início" }).click();
    await expect(sheet).toHaveAttribute("data-browser", id);
    if (first) {
      await expect(sheet.locator("li:visible")).toHaveCount(3);
      await expect(sheet.locator("li:visible").first()).toHaveText(first);
    } else {
      await expect(sheet.locator("li:visible")).toHaveCount(0);
      await expect(sheet).toContainText("Abra esta página no Safari");
    }
    if (id === "chrome") await page.mouse.click(195, 10); // outside the sheet
    else await sheet.getByRole("button", { name: "Entendi" }).click();
    await expect(sheet).toBeHidden();
    await ctx.close();
  }));
});

test("where the browser has its own install prompt, the line opens it", async ({ page }) => {
  await page.goto(server.url + "/en/");
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true });
    e.prompt = () => { window.prompted = true; };
    e.userChoice = Promise.resolve({ outcome: "accepted" });
    window.dispatchEvent(e);
  });
  await page.getByRole("button", { name: "Install" }).click();
  expect(await page.evaluate(() => window.prompted)).toBe(true);
  await expect(page.locator("#install-sheet")).toBeHidden();
  await expect(page.locator("#install-btn")).toBeHidden();
});
