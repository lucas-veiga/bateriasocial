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

// ---------- second batch ----------
const hide = (page, hidden) => page.evaluate((h) => {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") });
  document.dispatchEvent(new Event("visibilitychange"));
}, hidden);

test("2 minutes idle at 5% turns on battery saver", async ({ page }) => {
  await page.clock.install({ time: new Date("2027-03-10T15:00:00Z") });
  await open(page, "/pt/5/");
  await page.clock.runFor(121000);
  await expect(html(page)).toHaveClass(/egg-saver/);
  await expect(page.locator("#toast")).toHaveText(/Modo economia/);
  await page.mouse.click(5, 300);
  await expect(html(page)).not.toHaveClass(/egg-saver/);
});

test("20 fast taps burst the battery", async ({ page }) => {
  await open(page, "/pt/50/");
  const box = await page.locator(".battery").boundingBox();
  for (let i = 0; i < 20; i++) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator("#toast")).toHaveText(/A bateria estourou/);
});

test("Friday night at 100% and Monday morning at 0% have their own lines", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-03-12T20:00:00Z")); // Friday
  await open(page, "/pt/100/");
  await expect(page.locator("#phrase")).toHaveText("100% numa sexta à noite? Quem é você?");
  await page.clock.setFixedTime(new Date("2027-03-15T09:00:00Z")); // Monday
  await open(page, "/pt/0/");
  await expect(page.locator("#phrase")).toHaveText("Normal. É segunda-feira.");
});

test("leaving the tab at 0% sneaks out; coming back hours later asks if you recharged", async ({ page }) => {
  await page.clock.install({ time: new Date("2027-03-10T15:00:00Z") });
  await open(page, "/pt/0/");
  const title = await page.title();
  await hide(page, true);
  await expect(page).toHaveTitle("👋 Saí de fininho");
  await page.clock.fastForward("03:00:00");
  await hide(page, false);
  await expect(page).toHaveTitle(title);
  await expect(page.locator("#toast")).toHaveText("Você ficou fora por 3 horas. Recarregou?");
});

test("on the site's birthday there is a banner", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2028-12-21T12:00:00Z"));
  await open(page, "/pt/");
  await expect(page.locator(".egg-banner")).toHaveText(/faz 2 anos/);
});

test("copying the phrase signs it", async ({ page }) => {
  await open(page, "/pt/50/?s=1");
  const copied = await page.evaluate(() => {
    getSelection().selectAllChildren(document.getElementById("phrase"));
    const ev = new ClipboardEvent("copy", { clipboardData: new DataTransfer(), cancelable: true, bubbles: true });
    document.getElementById("phrase").dispatchEvent(ev);
    return ev.clipboardData.getData("text/plain");
  });
  expect(copied).toBe("Só com gente que eu já conheço.\n— enviado da minha bateria social");
});

test("the favicon shows the level, and the console greets the curious", async ({ page }) => {
  const logs = [];
  page.on("console", (m) => logs.push(m.text()));
  await open(page, "/pt/25/");
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", /^data:image\/svg\+xml,.*f28a30/);
  expect(logs.join("\n")).toContain("github.com/lucas-veiga/bateriasocial");
});

test("themed lines at 0% and 100%: Stardew, Orkut, newspaper", async ({ page }) => {
  await open(page, "/pt/0/?t=farm");
  await expect(page.locator("#phrase")).toHaveText(/Você desmaiou/);
  await open(page, "/pt/0/?t=newspaper");
  await expect(page.locator("#phrase")).toHaveText("URGENTE: pessoa cancela todos os compromissos");
  await open(page, "/pt/0/?t=social2005");
  await expect(page.locator(".egg-line")).toHaveText("Você tem 0 fãs.");
  await open(page, "/pt/100/?t=social2005");
  await expect(page.locator(".egg-line")).toHaveText(/depoimento/);
});

test("the pill box has a leaflet", async ({ page }) => {
  await open(page, "/pt/50/?t=medicine");
  await page.locator(".egg-leaflet-btn").click();
  await expect(page.locator("#egg-leaflet li")).toHaveCount(4);
  await expect(page.locator("#egg-leaflet")).toContainText("Contraindicações");
  await open(page, "/pt/50/?t=classic");
  await expect(page.locator(".egg-leaflet-btn")).toBeHidden();
});

test("aquarium: a tapped fish flees; at 0% the fish are gone", async ({ page }) => {
  await open(page, "/pt/50/?t=aquarium");
  await page.locator(".egg-fish.a").evaluate((f) => f.click());
  await expect(page.locator(".egg-fish.a")).toHaveClass(/flee/);
  await open(page, "/pt/0/?t=aquarium");
  await expect(page.locator(".egg-fish.a")).toBeHidden();
});

test("Harry Potter: lumos lights up, nox puts it out", async ({ page }) => {
  await open(page, "/pt/50/?t=wizard");
  await page.keyboard.type("lumos");
  await expect(html(page)).toHaveClass(/egg-lumos/);
  await page.keyboard.type("nox");
  await expect(html(page)).toHaveClass(/egg-nox/);
  await expect(html(page)).not.toHaveClass(/egg-lumos/);
});

test("a shared SOS shows the joke", async ({ page }) => {
  await open(page, "/pt/0/?s=1&t=classic&m=socorro");
  await expect(page.locator(".egg-sos")).toHaveText(/Pedido de socorro social recebido/);
});

test("101% does not exist", async ({ page }) => {
  const res = await page.goto(server.url + "/pt/101/");
  expect(res.status()).toBe(404);
  await expect(page.locator(".readout")).toHaveText("101%");
  await expect(page.locator(".phrase").first()).toHaveText("101% não existe. Ninguém tem tanta energia assim.");
});

test("iPhone: the install line opens a sheet with the steps of the browser in use", async ({ browser }) => {
  const kit = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
  const cases = [
    ["safari26", `${kit} Version/26.1 Mobile/15E148 Safari/604.1`, /na barra do Safari e depois em Compartilhar/],
    ["safari", `${kit} Version/18.6 Mobile/15E148 Safari/604.1`, /^Toque em Compartilhar\s+na barra do Safari/],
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
