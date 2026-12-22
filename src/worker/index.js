// Cloudflare Worker in front of the static site (dist/). It only runs for the
// language pages (run_worker_first in wrangler.jsonc); everything else is served
// straight from the static assets.
// Shared links carry the theme (?t=) and an optional message (?m=). Link-preview
// crawlers don't run JavaScript, so the preview tags are rewritten here: the
// image follows the theme and the drawing (?d=), the title shows the phrase that was
// shared (?p=) and the description leads with the message.
import { DEFAULT_LEVEL, DEFAULT_METER, LANGS, LEVELS, LOOKS, SOS, THEMES, meterText, ogName, phraseIndex } from "../shared.js";
import pt from "../i18n/pt.json" with { type: "json" };
import en from "../i18n/en.json" with { type: "json" };
import es from "../i18n/es.json" with { type: "json" };
import fr from "../i18n/fr.json" with { type: "json" };
import de from "../i18n/de.json" with { type: "json" };
import it from "../i18n/it.json" with { type: "json" };

const I18N = { pt, en, es, fr, de, it };

// The preview text for a shared message: an SOS gets the joke.
export const sharedDescription = (msg, lang, meter) => (SOS.test(msg) ? `“${msg}” — ${meterText(I18N[lang], meter).eggs.sos}` : `“${msg}” —`);

// /pt/, /pt/40/, and the other meters under their localized slug: /pt/paciencia/40/.
const PATH = new RegExp(`^/(${LANGS.join("|")})/(?:([a-z]+)/)?(?:(\\d+)/?)?$`);
// Meter by slug, per language: { pt: { paciencia: "patience", … }, … }.
const SLUGS = Object.fromEntries(LANGS.map((l) => [l, Object.fromEntries(Object.entries(I18N[l].meters).map(([id, m]) => [m.slug, id]))]));

// The page's own title and description lead with the level's first phrase; these are
// the same with the phrase that was shared.
export function sharedPhrase(lang, meter, level, p) {
  const t = meterText(I18N[lang], meter);
  const phrase = t.levels[level][phraseIndex(t, level, p)];
  return { title: `${t.levelTitle.replace("{level}", level)} — ${phrase}`, description: `${phrase} ${t.description}` };
}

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
  const p = url.searchParams.get("p");
  const look = url.searchParams.get("d");
  if (!match || (!THEMES[theme] && !msg && !p && !look)) return next();

  const res = await next();
  if (!res.ok || !(res.headers.get("content-type") ?? "").includes("text/html")) return res;

  const [, lang, slug, levelStr] = match;
  if (slug && !SLUGS[lang][slug]) return res;
  const meter = slug ? SLUGS[lang][slug] : DEFAULT_METER;
  const level = levelStr == null ? DEFAULT_LEVEL : Number(levelStr);
  if (!LEVELS.includes(level)) return res;

  let rw = new HTMLRewriter().on('meta[property="og:url"]', setContent(url.href));
  if (levelStr != null && p) {
    const shared = sharedPhrase(lang, meter, level, p);
    rw = rw
      .on('meta[property="og:title"]', setContent(shared.title))
      .on('meta[property="og:description"]', setContent(shared.description))
      .on('meta[name="description"]', setContent(shared.description));
  }
  if (LOOKS[meter].includes(look)) {
    rw = rw.on('meta[property="og:image"]', {
      element: (el) => el.setAttribute("content", (el.getAttribute("content") ?? "").replace(/[^/]+\.png/, ogName(level, meter, look))),
    });
  }
  if (THEMES[theme]) {
    // Keep the page's image URL (host, level and ?v= version); swap only the theme.
    rw = rw.on('meta[property="og:image"]', {
      element: (el) => el.setAttribute("content", (el.getAttribute("content") ?? "").replace(/\/og\/([a-z]{2})\/[a-z0-9]+\//, `/og/$1/${theme}/`)),
    });
  }
  if (msg && SOS.test(msg)) {
    rw = rw
      .on('meta[property="og:description"]', setContent(sharedDescription(msg, lang, meter)))
      .on('meta[name="description"]', setContent(sharedDescription(msg, lang, meter)));
  } else if (msg) {
    rw = rw
      .on('meta[property="og:description"]', prefixContent(sharedDescription(msg, lang, meter)))
      .on('meta[name="description"]', prefixContent(sharedDescription(msg, lang, meter)));
  }
  const out = rw.transform(res);
  const headers = new Headers(out.headers);
  headers.set("Cache-Control", "public, max-age=300");
  return new Response(out.body, { status: out.status, headers });
}
