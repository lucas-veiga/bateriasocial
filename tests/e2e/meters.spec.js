// End-to-end tests of the meters (social battery, patience, charisma). Run: npm run e2e
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { buildCopy, cleanup, serve } from "../helpers.js";

let dist, server;
test.beforeAll(async () => { dist = await buildCopy(); server = await serve(dist); });
test.afterAll(async () => { await server?.stop(); await cleanup(); });
test.use({ timezoneId: "UTC", serviceWorkers: "block" });

const texts = (lang) => JSON.parse(readFileSync(new URL(`../../src/i18n/${lang}.json`, import.meta.url), "utf8"));
const open = (page, path) => page.goto(server.url + path);

test("the meter menu leads to each meter, with its own texts", async ({ page }) => {
  await open(page, "/pt/");
  await expect(page.locator('.meters a[aria-current="page"]')).toHaveAttribute("data-meter", "social");
  await page.locator('.meters a[data-meter="patience"]').click();
  await expect(page).toHaveURL(/\/pt\/paciencia\/$/);
  await expect(page.locator("#card-title")).toHaveText("Minha paciência");
  expect(texts("pt").meters.patience.levels[75]).toContain(await page.locator("#phrase").textContent());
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
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/en\/charisma\/50\/\?s=1&t=classic(&p=[1-3])?$/);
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

test("patience and charisma have drawings to choose from, remembered per meter", async ({ page }) => {
  await open(page, "/pt/paciencia/");
  await expect(page.locator(".battery")).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-look", "fuse");
  await expect(page.locator(".looks button")).toHaveText(["Pavio", "Termômetro", "Panela de pressão"]);
  const fuse = await page.locator("#drawing").innerHTML();
  await page.locator('.looks button[data-look="cooker"]').click();
  expect(await page.locator("#drawing").innerHTML()).not.toBe(fuse);
  await page.reload();
  await expect(page.locator('.looks button[aria-pressed="true"]')).toHaveText("Panela de pressão");
  await open(page, "/pt/carisma/");
  await expect(page.locator('.looks button[aria-pressed="true"]')).toHaveText("Rostinho");
  await open(page, "/pt/");
  await expect(page.locator('.looks button[aria-pressed="true"]')).toHaveText("Bateria");
  await expect(page.locator(".battery")).toBeVisible();
  await expect(page.locator("#drawing")).toBeHidden();
});

test("tapping along the fuse sets the level where the finger is", async ({ page }) => {
  await open(page, "/pt/paciencia/75/");
  const box = await page.locator("#drawing").boundingBox();
  const at = (level) => page.mouse.click(box.x + box.width * (136 + (452 - 136) * level / 100) / 480, box.y + box.height / 2);
  await at(25);
  await expect(page.locator("#readout")).toHaveText("25%");
  await at(100);
  await expect(page.locator("#readout")).toHaveText("100%");
});

test("the cooker is dragged up and down, even on a shared link; the mask falls with the finger", async ({ page }) => {
  const drag = async (path, from, to) => {
    await open(page, path);
    const box = await page.locator("#drawing").boundingBox();
    const at = ([x, y]) => [box.x + box.width * x, box.y + box.height * y];
    await page.mouse.move(...at(from));
    await page.mouse.down();
    const seen = [await page.locator("#readout").textContent()];
    for (let i = 1; i <= 20; i++) {
      await page.mouse.move(...at([0, 1].map((k) => from[k] + ((to[k] - from[k]) * i) / 20)));
      seen.push(await page.locator("#readout").textContent());
    }
    await page.mouse.up();
    return [...new Set(seen)];
  };
  const down = ["100%", "75%", "50%", "25%", "5%", "0%"];
  // Up is more pressure, so less patience. The banner of a shared link goes away mid-drag.
  expect(await drag("/pt/paciencia/50/?s=1&d=cooker", [0.5, 0.86], [0.5, 0.45])).toEqual(down);
  await expect(page.locator("#meter")).toHaveAttribute("aria-orientation", "vertical");
  expect(await drag("/pt/carisma/50/?s=1&d=mask", [0.6, 0.5], [0.2, 0.5])).toEqual(down);
});

test("show mode on a phone on its side keeps the title and the phrase on screen", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  for (const path of ["/pt/25/?t=newspaper", "/pt/paciencia/25/?t=desktop", "/pt/carisma/25/?t=receipt"]) {
    await open(page, path);
    await page.locator("#show-btn").click();
    await expect(page.locator("#card-title")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#phrase")).toBeInViewport({ ratio: 1 });
  }
});

test("a level never shows the same phrase twice in a row", async ({ page }) => {
  await open(page, "/pt/50/");
  const options = texts("pt").levels[50];
  let last = await page.locator("#phrase").textContent();
  for (let i = 0; i < 6; i++) {
    expect(options).toContain(last);
    await page.locator('.step[data-level="25"]').click();
    await page.locator('.step[data-level="50"]').click();
    const now = await page.locator("#phrase").textContent();
    expect(now).not.toBe(last);
    last = now;
  }
});

test("a shared link pins the phrase and the drawing without changing the receiver's", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, "/pt/paciencia/25/?s=1&t=classic&d=thermometer&p=2");
  await expect(page.locator("#phrase")).toHaveText(texts("pt").meters.patience.levels[25][2]);
  await expect(page.locator("html")).toHaveAttribute("data-look", "thermometer");
  await page.locator("#share-btn").click();
  await expect(page.locator("#toast")).toHaveText("Link copiado!");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\?s=1&t=classic&d=thermometer&p=2$/);
  await open(page, "/pt/paciencia/");
  await expect(page.locator("html")).toHaveAttribute("data-look", "fuse");
  // Links from before there were several phrases, and nonsense numbers, get the first one.
  for (const q of ["", "&p=9", "&p=x"]) {
    await open(page, `/pt/paciencia/25/?s=1&t=classic${q}`);
    await expect(page.locator("#phrase")).toHaveText(texts("pt").meters.patience.levels[25][0]);
  }
});

test("the social battery can be someone wrapping up in a blanket", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, "/pt/100/");
  await page.locator('.looks button[data-look="cocoon"]').click();
  await expect(page.locator(".battery")).toBeHidden();
  // Pulling the blanket up runs the battery down.
  const box = await page.locator("#drawing").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.86);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.4, { steps: 10 });
  await page.mouse.up();
  await expect(page.locator("#readout")).toHaveText("0%");
  await page.locator("#share-btn").click();
  await expect(page.locator("#toast")).toHaveText("Link copiado!");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/pt\/0\/\?s=1&t=classic&d=cocoon/);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-look", "cocoon");
  await page.locator('.looks button[data-look="battery"]').click();
  await expect(page.locator(".battery")).toBeVisible();
  await expect(page.locator("#drawing")).toBeHidden();
});

test("the shuffle button goes through every phrase of the level", async ({ page }) => {
  for (const [path, options] of [["/pt/50/", texts("pt").levels[50]], ["/pt/paciencia/25/?s=1&p=2", texts("pt").meters.patience.levels[25]]]) {
    await open(page, path);
    const seen = [await page.locator("#phrase").textContent()];
    for (let i = 0; i < 3; i++) {
      await page.getByRole("button", { name: "Outra frase" }).click();
      seen.push(await page.locator("#phrase").textContent());
    }
    expect([...seen].sort()).toEqual([...options].sort());
    await page.locator("#shuffle-btn").click();
    await expect(page.locator("#phrase")).not.toHaveText(seen.at(-1));
  }
  // It also replaces the phrase of a special occasion.
  await page.evaluate(() => localStorage.setItem("theme", "newspaper"));
  await open(page, "/pt/0/");
  expect(texts("pt").levels[0]).not.toContain(await page.locator("#phrase").textContent());
  await page.locator("#shuffle-btn").click();
  expect(texts("pt").levels[0]).toContain(await page.locator("#phrase").textContent());
  await page.locator("#show-btn").click();
  await expect(page.locator("#shuffle-btn")).toBeHidden();
});

test("the footer invites translation fixes", async ({ page }) => {
  await open(page, "/de/");
  await expect(page.locator(".about footer a")).toHaveAttribute("href", /CONTRIBUTING\.md#translations$/);
});
