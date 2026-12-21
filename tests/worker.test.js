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
