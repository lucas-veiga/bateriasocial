// Cloudflare Worker in front of the static site (dist/). It only runs for the
// language pages (run_worker_first in wrangler.jsonc); everything else is served
// straight from the static assets.
// Shared links carry the theme (?t=) and an optional message (?m=). Link-preview
// crawlers don't run JavaScript, so the preview tags are rewritten here: the
// image follows the theme and the description leads with the message.
import { DEFAULT_LEVEL, LANGS, LEVELS, THEMES } from "../shared.js";

const PATH = new RegExp(`^/(${LANGS.join("|")})/(?:(\\d+)/?)?$`);

const setContent = (value) => ({ element: (el) => el.setAttribute("content", value) });
const prefixContent = (prefix) => ({
  element: (el) => el.setAttribute("content", `${prefix} ${el.getAttribute("content") ?? ""}`.trim()),
});

// The Worker's own workers.dev address serves the same site; send it to the real
// domain so search engines see one copy. Branch previews (<branch>-bateriasocial.…)
// and local dev are left alone.
const CANONICAL_HOST = "bateriasocial.lucasveiga.dev";
const isWorkersDevAlias = (host) => host.startsWith("bateriasocial.") && host.endsWith(".workers.dev");

export default {
  fetch: (request, env) => {
    const url = new URL(request.url);
    if (isWorkersDevAlias(url.hostname)) {
      url.hostname = CANONICAL_HOST;
      url.protocol = "https:";
      url.port = "";
      return Response.redirect(url.href, 301);
    }
    return handle(request, () => env.ASSETS.fetch(request));
  },
};

async function handle(request, next) {
  const url = new URL(request.url);
  const match = url.pathname.match(PATH);
  const theme = url.searchParams.get("t");
  const msg = (url.searchParams.get("m") ?? "").trim().slice(0, 80);
  if (!match || (!THEMES[theme] && !msg)) return next();

  const res = await next();
  if (!res.ok || !(res.headers.get("content-type") ?? "").includes("text/html")) return res;

  const [, lang, levelStr] = match;
  const level = levelStr == null ? DEFAULT_LEVEL : Number(levelStr);
  if (!LEVELS.includes(level)) return res;

  let rw = new HTMLRewriter().on('meta[property="og:url"]', setContent(url.href));
  if (THEMES[theme]) {
    // Keep the page's image URL (host, level and ?v= version); swap only the theme.
    rw = rw.on('meta[property="og:image"]', {
      element: (el) => el.setAttribute("content", (el.getAttribute("content") ?? "").replace(/\/og\/([a-z]{2})\/[a-z0-9]+\//, `/og/$1/${theme}/`)),
    });
  }
  if (msg) {
    rw = rw
      .on('meta[property="og:description"]', prefixContent(`“${msg}” —`))
      .on('meta[name="description"]', prefixContent(`“${msg}” —`));
  }
  const out = rw.transform(res);
  const headers = new Headers(out.headers);
  headers.set("Cache-Control", "public, max-age=300");
  return new Response(out.body, { status: out.status, headers });
}
