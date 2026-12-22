import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker/index.js";

const env = { ASSETS: { fetch: async () => new Response("asset", { status: 200 }) } };

test("workers.dev alias redirects to the real domain, keeping path and query", async () => {
  const res = await worker.fetch(new Request("https://bateriasocial.lucasveigagarcia.workers.dev/pt/50/?s=1&t=cdrom"), env);
  assert.equal(res.status, 301);
  assert.equal(res.headers.get("location"), "https://bateriasocial.lucasveiga.dev/pt/50/?s=1&t=cdrom");
});

test("branch previews, the real domain and local dev are served as is", async () => {
  for (const url of [
    "https://seo-bateriasocial.lucasveigagarcia.workers.dev/pt/",
    "https://bateriasocial.lucasveiga.dev/pt/",
    "http://localhost:8788/pt/",
  ]) {
    const res = await worker.fetch(new Request(url), env);
    assert.equal(res.status, 200, url);
    assert.equal(await res.text(), "asset", url);
  }
});

test("a shared SOS gets the joke in the preview; other messages are kept", async () => {
  const { sharedDescription } = await import("../src/worker/index.js");
  assert.match(sharedDescription("socorro!", "pt"), /^“socorro!” — 🆘 Pedido de socorro social recebido/);
  assert.match(sharedDescription("HELP", "en"), /Social SOS received/);
  assert.equal(sharedDescription("até as 22h", "pt"), "“até as 22h” —");
});

test("the SOS joke follows the meter", async () => {
  const { sharedDescription } = await import("../src/worker/index.js");
  assert.match(sharedDescription("socorro", "pt", "patience"), /nenhuma pergunta repetida/);
  assert.match(sharedDescription("help", "en", "charisma"), /don't ask for smiles/);
});

test("the preview title carries the phrase that was shared", async () => {
  const { sharedPhrase } = await import("../src/worker/index.js");
  const { default: pt } = await import("../src/i18n/pt.json", { with: { type: "json" } });
  assert.equal(sharedPhrase("pt", "patience", 25, "2").title, `Paciência em 25% — ${pt.meters.patience.levels[25][2]}`);
  assert.equal(sharedPhrase("pt", "social", 50, "99").title, `Bateria social em 50% — ${pt.levels[50][0]}`);
});

test("every level has four different phrases, in every language and meter", async () => {
  const { LANGS, LEVELS, METERS, meterText } = await import("../src/shared.js");
  for (const lang of LANGS) {
    const { default: t } = await import(`../src/i18n/${lang}.json`, { with: { type: "json" } });
    for (const meter of METERS) for (const level of LEVELS) {
      assert.equal(new Set(meterText(t, meter).levels[level]).size, 4, `${lang} ${meter} ${level}`);
    }
  }
});
