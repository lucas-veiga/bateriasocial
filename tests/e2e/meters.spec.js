// End-to-end tests of the meters (social battery, patience, charisma). Run: npm run e2e
import { expect, test } from "@playwright/test";
import { buildCopy, cleanup, serve } from "../helpers.js";

let dist, server;
test.beforeAll(async () => { dist = await buildCopy(); server = await serve(dist); });
test.afterAll(async () => { await server?.stop(); await cleanup(); });
test.use({ timezoneId: "UTC", serviceWorkers: "block" });

const open = (page, path) => page.goto(server.url + path);

test("the meter menu leads to each meter, with its own texts", async ({ page }) => {
  await open(page, "/pt/");
  await expect(page.locator('.meters a[aria-current="page"]')).toHaveAttribute("data-meter", "social");
  await page.locator('.meters a[data-meter="patience"]').click();
  await expect(page).toHaveURL(/\/pt\/paciencia\/$/);
  await expect(page.locator("#card-title")).toHaveText("Minha paciência");
  await expect(page.locator("#phrase")).toHaveText("Tranquilo. Ainda aguento umas perguntas.");
  await expect(page.locator("h2")).toHaveText("O que é o medidor de paciência?");
  await page.locator('.meters a[data-meter="charisma"]').click();
  await expect(page).toHaveURL(/\/pt\/carisma\/$/);
  await expect(page).toHaveTitle(/Medidor de Carisma/);
});

test("each meter keeps its own level, and links keep the meter", async ({ page }) => {
  await open(page, "/pt/paciencia/");
  await page.locator('.step[data-level="25"]').click();
  await expect(page).toHaveURL(/\/pt\/paciencia\/25\/$/);
  await expect(page.locator('.lang nav a[hreflang="en"]')).toHaveAttribute("href", "/en/patience/25/");
  await open(page, "/pt/");
  await expect(page.locator("#readout")).toHaveText("75%");
  await open(page, "/pt/paciencia/");
  await expect(page.locator("#readout")).toHaveText("25%");
});

test("sharing a meter shares its own page", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, "/en/charisma/50/");
  await page.locator("#share-btn").click();
  await expect(page.locator("#toast")).toHaveText("Link copied!");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/en\/charisma\/50\/\?s=1&t=classic$/);
});

test("themes follow the meter", async ({ page }) => {
  await open(page, "/pt/paciencia/");
  await page.evaluate(() => localStorage.setItem("theme", "terminal"));
  await page.reload();
  await expect(page.locator("#card-title")).toHaveText("user@social:~$ patience --status");
});

test("patience at 0% blows up; charisma at 100% switches the friendly mode on", async ({ page }) => {
  await open(page, "/pt/paciencia/50/");
  await page.locator('.step[data-level="0"]').click();
  await expect(page.locator("html")).toHaveClass(/egg-fuse/);
  await expect(page.locator("#toast")).toHaveText(/Paciência esgotada/);
  await open(page, "/pt/carisma/50/");
  await page.locator('.step[data-level="100"]').click();
  await expect(page.locator("#toast")).toHaveText("✨ Modo simpatia ativado!");
});

test("unknown meter slugs are not found", async ({ page }) => {
  const res = await open(page, "/pt/patience/");
  expect(res.status()).toBe(404);
});

test("easter eggs speak the meter's language", async ({ page }) => {
  await open(page, "/pt/paciencia/100/");
  const full = page.locator('.step[data-level="100"]');
  await full.click(); await full.click(); await full.click();
  await expect(page.locator("#toast")).toHaveText("⚠️ Paciência infinita não existe.");
  await open(page, "/en/charisma/50/");
  await page.evaluate(() => localStorage.setItem("theme", "newspaper"));
  await page.reload();
  await page.locator('.step[data-level="0"]').click();
  await expect(page.locator("#phrase")).toHaveText(/BREAKING: person seen with a straight face/);
});

test("World Introvert Day starts low only on the social battery", async ({ page }) => {
  await page.clock.install({ time: new Date("2027-01-02T12:00:00Z") });
  await open(page, "/pt/");
  await expect(page.locator("#readout")).toHaveText("5%");
  await open(page, "/pt/paciencia/");
  await expect(page.locator("#readout")).toHaveText("75%");
});

test("101% doesn't exist on the other meters either", async ({ page }) => {
  const res = await open(page, "/pt/paciencia/150/");
  expect(res.status()).toBe(404);
  await expect(page.locator(".readout")).toHaveText("150%");
  await expect(page.locator(".phrase").first()).toHaveText("150% não existe. Ninguém tem tanta paciência assim.");
});

test("app shortcuts include the other meters", async ({ request }) => {
  const m = await (await request.get(server.url + "/pt/manifest.webmanifest")).json();
  expect(m.shortcuts.map((s) => s.url)).toEqual(["/pt/0/?show=1", "/pt/25/?show=1", "/pt/paciencia/0/?show=1", "/pt/carisma/0/?show=1", "/pt/100/?show=1"]);
  expect(m.shortcuts[2].name).toBe("Paciência 0%");
});

test("on a phone, the six levels fit on one line", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await open(page, "/pt/");
  const tops = await page.locator(".step").evaluateAll((els) => new Set(els.map((e) => e.offsetTop)).size);
  expect(tops).toBe(1);
});

test("the meter menu names the social battery in full and fits one line on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, "/de/");
  await expect(page.locator('.meters a[data-meter="social"]')).toHaveText("🔋 Soziale Batterie");
  const tops = await page.locator(".meters a").evaluateAll((els) => new Set(els.map((e) => e.offsetTop)).size);
  expect(tops).toBe(1);
});

test("the footer invites translation fixes", async ({ page }) => {
  await open(page, "/de/");
  await expect(page.locator(".about footer a")).toHaveAttribute("href", /CONTRIBUTING\.md#translations$/);
});
