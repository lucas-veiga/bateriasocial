// Checks the built site in dist/: every asset URL a page or stylesheet uses exists,
// every asset has a content hash in its name, and share images carry a version.
// Run after the build: `npm run check`.
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const DIST = join(import.meta.dirname, "..", "dist");
const errors = [];

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

const HASHED = /\.[0-9a-f]{8}\.[a-z0-9]+$/;
let pages = 0, refs = 0;
for await (const file of walk(DIST)) {
  const rel = "/" + relative(DIST, file);
  if (rel.startsWith("/assets/") && !HASHED.test(rel)) errors.push(`${rel}: asset without a content hash`);
  if (!/\.(html|css|js|webmanifest)$/.test(rel) || rel.startsWith("/og/")) continue;

  const text = await readFile(file, "utf8");
  if (rel.endsWith(".html")) pages++;
  for (const [, url] of text.matchAll(/["'(](\/assets\/[^"')?#\s]+)/g)) {
    refs++;
    if (!existsSync(join(DIST, url))) errors.push(`${rel}: points at missing ${url}`);
  }
  for (const [, url] of text.matchAll(/property="og:image" content="([^"]+)"/g)) {
    if (!/\/og\/[a-z]{2}\/[a-z0-9]+\/(?:[a-z]+-){0,2}\d+\.png\?v=[0-9a-f]{8}$/.test(url)) errors.push(`${rel}: share image without ?v= version: ${url}`);
  }
}
if (pages === 0) errors.push("no pages found — did the build run?");

// The Worker must run for every language page, or shared links lose their preview.
const { LANGS } = await import("../src/shared.js");
const wrangler = JSON.parse((await readFile(join(import.meta.dirname, "..", "wrangler.jsonc"), "utf8")).replace(/^\s*\/\/.*$/gm, ""));
const routed = wrangler.assets?.run_worker_first ?? [];
for (const l of LANGS) if (!routed.includes(`/${l}/*`)) errors.push(`wrangler.jsonc: run_worker_first is missing "/${l}/*"`);

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`ok: ${pages} pages, ${refs} asset references, all hashed and present`);
