// Test helpers: build the site from a temporary copy of the sources (optionally
// changed first), and serve a build with the same cache rules as production.
import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, symlink } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { existsSync, statSync } from "node:fs";

const ROOT = join(import.meta.dirname, "..");
const temps = [];

// Builds a copy of the project (share images skipped) and returns its dist/ path.
// `mutate(dir)` may change files in the copy before building.
export async function buildCopy({ mutate, siteUrl = "http://localhost", env = {} } = {}) {
  const dir = await mkdtemp(join(tmpdir(), "bateriasocial-"));
  temps.push(dir);
  for (const p of ["scripts", "src", "package.json", "wrangler.jsonc"]) await cp(join(ROOT, p), join(dir, p), { recursive: true });
  await symlink(join(ROOT, "node_modules"), join(dir, "node_modules"));
  if (mutate) await mutate(dir);
  execFileSync(process.execPath, ["scripts/build.js"], { cwd: dir, env: { ...process.env, SKIP_OG: "1", SITE_URL: siteUrl, ...env }, stdio: "pipe" });
  return join(dir, "dist");
}

export async function cleanup() {
  await Promise.all(temps.splice(0).map((d) => rm(d, { recursive: true, force: true })));
}

export async function swVersion(dist) {
  return (await readFile(join(dist, "sw.js"), "utf8")).match(/const VERSION = "([0-9a-f]+)"/)[1];
}

export async function appendTo(file, text) {
  const { appendFile } = await import("node:fs/promises");
  await appendFile(file, text);
}

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png",
  ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".xml": "application/xml", ".txt": "text/plain",
};

// A static server for a dist/ folder that can be swapped (a "deploy") or
// stopped (going offline) while pages are open. Cache headers follow _headers.
export async function serve(dist) {
  let root = dist;
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = join(root, path);
    if (path.endsWith("/")) file = join(file, "index.html");
    else if (!extname(path) && existsSync(file) && statSync(file).isDirectory()) {
      res.writeHead(307, { Location: `${path}/` }).end();
      return;
    }
    const headers = { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" };
    if (path.startsWith("/assets/")) headers["Cache-Control"] = "public, max-age=31536000, immutable";
    else if (path === "/sw.js") headers["Cache-Control"] = "no-cache";
    else headers["Cache-Control"] = "public, max-age=0, must-revalidate";
    if (!existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404, { "Content-Type": TYPES[".html"] }).end(await readFile(join(root, "404.html")));
      return;
    }
    res.writeHead(200, headers).end(await readFile(file));
  });
  const sockets = new Set();
  server.on("connection", (s) => { sockets.add(s); s.on("close", () => sockets.delete(s)); });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return {
    url: `http://localhost:${server.address().port}`,
    port: server.address().port,
    deploy: (next) => { root = next; },
    stop: () => new Promise((r) => { for (const s of sockets) s.destroy(); server.close(r); }),
  };
}
