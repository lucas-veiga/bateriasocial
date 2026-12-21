// The bug this guards against: a service worker whose version doesn't change when
// the site does, so the browser never installs the new one. Run: npm test
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, test } from "node:test";
import { appendTo, buildCopy, cleanup, swVersion } from "./helpers.js";

after(cleanup);

const base = await buildCopy();
const baseVersion = await swVersion(base);

test("the same sources give the same version", async () => {
  assert.equal(await swVersion(await buildCopy()), baseVersion);
});

test("one byte more in the CSS gives a new version", async () => {
  const dist = await buildCopy({ mutate: (dir) => appendTo(join(dir, "src/assets/app.css"), " ") });
  assert.notEqual(await swVersion(dist), baseVersion);
});

test("a changed translation gives a new version", async () => {
  const dist = await buildCopy({
    mutate: async (dir) => {
      const file = join(dir, "src/i18n/pt.json");
      const { writeFile } = await import("node:fs/promises");
      await writeFile(file, (await readFile(file, "utf8")).replace("Desligado.", "Desligada."));
    },
  });
  assert.notEqual(await swVersion(dist), baseVersion);
});

test("a change in the service worker code gives a new version", async () => {
  const dist = await buildCopy({ mutate: (dir) => appendTo(join(dir, "src/sw/sw.js"), "\n// changed\n") });
  assert.notEqual(await swVersion(dist), baseVersion);
});

test("every precached URL exists in the build", async () => {
  const sw = await readFile(join(base, "sw.js"), "utf8");
  const precache = JSON.parse(sw.match(/const PRECACHE = (\[[\s\S]*?\]);/)[1]);
  assert.ok(precache.length > 40);
  for (const url of precache) {
    const file = join(base, url.endsWith("/") ? `${url}index.html` : url);
    await assert.doesNotReject(readFile(file), `missing ${url}`);
  }
});

test("sw.js is never cached by the browser", async () => {
  const headers = await readFile(join(base, "_headers"), "utf8");
  assert.match(headers, /^\/sw\.js\n {2}Cache-Control: no-cache$/m);
});
