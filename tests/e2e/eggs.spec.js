// End-to-end tests of the easter eggs (src/assets/eggs.js). Run: npm run e2e
import { expect, test } from "@playwright/test";
import { buildCopy, cleanup, serve } from "../helpers.js";

let dist, server;
test.beforeAll(async () => { dist = await buildCopy(); server = await serve(dist); });
test.afterAll(async () => { await server?.stop(); await cleanup(); });
test.use({ timezoneId: "UTC", serviceWorkers: "block" });

const html = (page) => page.locator("html");
const open = (page, path) => page.goto(server.url + path);

test("pushing past 100% three times overloads the battery", async ({ page }) => {
  await open(page, "/pt/100/");
  const full = page.locator('.step[data-level="100"]');
  await full.click(); await full.click(); await full.click();
  await expect(html(page)).toHaveClass(/egg-overcharge/);
  await expect(page.locator("#toast")).toHaveText(/Sobrecarga social/);
});

test("0% switches off like a TV; dropping from 100% that fast panics", async ({ page }) => {
  await open(page, "/pt/75/");
  await page.locator('.step[data-level="100"]').click();
  await page.locator('.step[data-level="0"]').click();
  await expect(html(page)).toHaveClass(/egg-off/);
  await expect(page.locator("#phrase")).toHaveText("Isso foi rápido demais. Quem foi?");
});

test("holding the battery for 3 s charges it by 1%, then gives up", async ({ page }) => {
  await open(page, "/pt/50/");
  const box = await page.locator(".battery").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(3300);
  await expect(page.locator("#readout")).toHaveText("51%");
  await expect(page.locator("#phrase")).toHaveText(/carga emocional insuficiente/);
  await page.mouse.up();
  await expect(page.locator("#readout")).toHaveText("50%", { timeout: 5000 });
});

test("Dragon Ball at 100% is over 8000", async ({ page }) => {
  await open(page, "/pt/75/?t=power");
  await page.locator("#more").click();
  await expect(page.locator("#readout")).toHaveText("MAIS DE 8000!");
  await expect(html(page)).toHaveClass(/egg-aura/);
});

test("Windows XP at 0% shows a low battery balloon", async ({ page }) => {
  await open(page, "/en/5/?t=desktop");
  await page.locator("#less").click();
  await expect(page.locator("#egg-balloon")).toContainText("Social battery low");
});

test("typing sudo in the terminal theme is denied", async ({ page }) => {
  await open(page, "/en/50/?t=terminal");
  await page.keyboard.type("sudo");
  await expect(page.locator("#phrase")).toHaveText(/Permission denied/);
});

test("Stranger Things at 0% turns the page upside down", async ({ page }) => {
  await open(page, "/pt/5/?t=spooky");
  await page.locator("#less").click();
  await expect(html(page)).toHaveClass(/egg-upside/);
});

test("picking Pokemão: a wild introvert appears; the receipt at 0% gives no change", async ({ page }) => {
  await open(page, "/pt/0/?t=receipt");
  await expect(page.locator(".egg-line")).toHaveText("TROCO: 0 de paciência");
  await page.locator("#theme-btn").click();
  await page.locator('[data-theme-id="pocket"]').click();
  await expect(page.locator("#toast")).toHaveText("Um INTROVERTIDO selvagem apareceu!");
});

test("the Konami code turns on airplane mode; tapping ✈️ turns it off", async ({ page }) => {
  await open(page, "/pt/50/");
  for (const k of ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"]) await page.keyboard.press(k);
  await expect(html(page)).toHaveClass(/egg-airplane/);
  await expect(page.locator("#readout")).toHaveText("✈️");
  await expect(page.locator("#phrase")).toContainText("Não estou disponível em nenhuma frequência.");
  await page.locator("#readout").click();
  await expect(html(page)).not.toHaveClass(/egg-airplane/);
  await expect(page.locator("#readout")).toHaveText("50%");
});

test("tapping the title 7 times opens developer mode", async ({ page }) => {
  await open(page, "/pt/50/");
  for (let i = 0; i < 7; i++) await page.locator("#card-title").click();
  await expect(page.locator("#egg-dev li")).toHaveCount(4);
  await expect(page.locator("#egg-dev")).toContainText("Recomendado: 0.");
  await page.locator("#egg-dev button").click();
  await expect(page.locator("#egg-dev")).toHaveCount(0);
});

test("shaking the phone picks a random level", async ({ page }) => {
  await open(page, "/pt/50/");
  await page.evaluate(() => {
    const shake = () => window.dispatchEvent(new DeviceMotionEvent("devicemotion", { accelerationIncludingGravity: { x: 30, y: 5, z: 9 } }));
    shake(); shake();
  });
  await expect(page.locator("#readout")).not.toHaveText("50%");
});

test("on World Introvert Day the meter starts at 5% with a banner", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-02T10:00:00Z"));
  await open(page, "/pt/");
  await expect(page.locator(".egg-banner")).toContainText("Dia Mundial do Introvertido");
  await expect(page.locator("#readout")).toHaveText("5%");
});

test("100% at 3 a.m. says go to sleep", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-03-10T03:12:00Z"));
  await open(page, "/pt/100/");
  await expect(page.locator("#phrase")).toHaveText("100% às 03:12? Vai dormir.");
});

test("the mute button is remembered", async ({ page }) => {
  await open(page, "/en/50/");
  await page.locator("#sound-btn").click();
  await expect(page.locator("#sound-btn")).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.locator("#sound-btn")).toHaveText("🔇");
});

test("nothing happens while the meter is being shown", async ({ page }) => {
  await open(page, "/pt/50/");
  await page.locator("#show-btn").click();
  for (const k of ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"]) await page.keyboard.press(k);
  await expect(html(page)).not.toHaveClass(/egg-airplane/);
  await expect(page.locator("#sound-btn")).toBeHidden();
});
