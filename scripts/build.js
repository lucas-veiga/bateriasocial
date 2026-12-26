// Builds the static site into dist/: one page per language, meter and level, share
// images per language × meter × drawing × theme × level, sitemap, robots and Pages config.
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import { BATTERY, DEFAULT_LANG, DEFAULT_LEVEL, DEFAULT_METER, DEFAULT_THEME, LANGS, LEVELS, LOOKS, METER_INFO, METERS, THEMES, THEME_IDS, meterSlug, meterText, ogName, themeName, tier } from "../src/shared.js";
import { FONTS, fontFile, fontsCss } from "./fonts.js";
import { appIcons, shortcutIcon } from "./icons.js";
import { lookSvg } from "../src/assets/looks.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const SITE = (process.env.SITE_URL ?? "https://bateriasocial.lucasveiga.dev").replace(/\/$/, "");
const SKIP_OG = process.env.SKIP_OG === "1";
const REPO = "https://github.com/lucas-veiga/bateriasocial";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const jsonForScript = (v) => JSON.stringify(v).replace(/</g, "\\u003c");

const i18n = Object.fromEntries(
  await Promise.all(LANGS.map(async (l) => [l, JSON.parse(await readFile(join(ROOT, "src/i18n", `${l}.json`), "utf8"))])),
);

// /pt/ and /pt/40/ for the social battery, /pt/paciencia/ and /pt/paciencia/40/ for the others.
const meterBase = (lang, meter = DEFAULT_METER) => {
  const slug = meterSlug(i18n[lang], meter);
  return slug ? `/${lang}/${slug}/` : `/${lang}/`;
};
const pagePath = (lang, level, meter = DEFAULT_METER) => (level == null ? meterBase(lang, meter) : `${meterBase(lang, meter)}${level}/`);
// The theme stays the third segment: the Worker swaps it for the one in a shared link.
const ogPath = (lang, theme, level, meter, look) => `/og/${lang}/${theme}/${ogName(level, meter, look)}`;
const ogUrl = (lang, theme, level, meter) => `${ogPath(lang, theme, level, meter)}?v=${OG_VERSION}`;

// ---------- hashed assets ----------
// Every file under /assets/ gets a content hash in its name (app.3f9a1c2b.js), so it
// can be cached forever: a new version is a new URL. Pages refer to them via asset().
const hash = (data) => createHash("sha256").update(data).digest("hex").slice(0, 8);
const ASSETS = {};
const asset = (name) => ASSETS[name] ?? (() => { throw new Error(`unknown asset ${name}`); })();
async function emitAsset(name, data) {
  const ext = extname(name);
  const url = `/assets/${dirname(name) === "." ? "" : `${dirname(name)}/`}${basename(name, ext)}.${hash(data)}${ext}`;
  await out(url.slice(1), data);
  ASSETS[name] = url;
  return url;
}

// Share images are cached by link-preview services per URL. Their ?v= changes
// whenever anything that draws them changes, so new links get the new design.
const OG_VERSION = hash(
  (await Promise.all(
    ["scripts/og.js", "scripts/fonts.js", "src/shared.js", "src/assets/looks.js", ...LANGS.map((l) => `src/i18n/${l}.json`)].map((f) => readFile(join(ROOT, f))),
  )).join("\n"),
);

const xDefault = (level, meter = DEFAULT_METER) => (level == null && meter === DEFAULT_METER ? "/" : pagePath(DEFAULT_LANG, level, meter));
const alternates = (level, meter) =>
  [
    ...LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${SITE}${pagePath(l, level, meter)}">`),
    `<link rel="alternate" hreflang="x-default" href="${SITE}${xDefault(level, meter)}">`,
  ].join("\n    ");

// Open Graph wants language_TERRITORY.
const OG_LOCALE = { pt: "pt_BR", en: "en_US", es: "es_ES", fr: "fr_FR", de: "de_DE", it: "it_IT" };

// How to add the site to an iPhone's Home Screen, where no site can open the prompt
// itself. The page shows the first step of the browser in use (data-on, see app.js).
const GLYPHS = {
  share: '<path d="M8 10H6v11h12V10h-2M12 15V3M8.5 6.5 12 3l3.5 3.5"/>',
  plus: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
  dots: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.6"/>',
};
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
  .replace(/( ?)\{(share|plus|dots)\}/g, (_, space, g) => `${space && "&nbsp;"}<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true">${GLYPHS[g]}</svg>`);
function installSheet(t) {
  const s = t.installSheet;
  const first = ["safari26", "safari", "chrome", "other"].map((on) =>
    `<li data-on="${on}" hidden>${rich(s[on])}${on === "safari26" ? `<small>${rich(s.noDots)}</small>` : ""}</li>`).join("");
  return `<dialog class="sheet" id="install-sheet" aria-labelledby="sheet-title">
      <div class="sheet-head"><img src="${asset("icons/apple-touch-icon-180.png")}" alt="" width="56" height="56" loading="lazy"><div><p class="sheet-title" id="sheet-title">${esc(s.title.replace("{name}", t.siteName))}</p><p>${esc(s.why)}</p></div></div>
      <ol>${first}<li>${rich(s.add)}<small>${rich(s.more)}</small></li><li>${rich(s.confirm)}</li></ol>
      <p class="sheet-in-app">${rich(s.inApp)}</p>
      <form method="dialog"><button class="sheet-ok">${esc(s.ok)}</button></form>
    </dialog>`;
}

// The page's drawings take their colors from the theme.
const LOOK_COLORS = { ink: "var(--ink)", fill: "var(--fill)", hot: "var(--c-critical)", paper: "var(--paper)" };

const ldScript = (data) => `<script type="application/ld+json">${jsonForScript(data)}</script>`;

// Structured data for a language's home page: the site (its name in results), the
// app, and the questions shown on the page.
function homeLd(lang, meter) {
  const brand = i18n[lang];
  const t = meterText(brand, meter);
  const url = `${SITE}${pagePath(lang, null, meter)}`;
  return ldScript({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", name: brand.siteName, alternateName: LANGS.filter((l) => l !== lang).map((l) => i18n[l].siteName).filter((n, i, a) => n !== brand.siteName && a.indexOf(n) === i), url: `${SITE}/`, inLanguage: LANGS },
      { "@type": "WebApplication", name: t.title.split(" — ")[0], url, description: t.description, inLanguage: lang, applicationCategory: "EntertainmentApplication", operatingSystem: "Any", browserRequirements: "Requires JavaScript", isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } },
      { "@type": "FAQPage", url, inLanguage: lang, mainEntity: t.faq.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  });
}

const head = ({ lang, title, description, path, image, level, meter }) => `<meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}">
    <link rel="canonical" href="${SITE}${path}">
    ${alternates(level, meter)}
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${esc(i18n[lang].siteName)}">
    <meta property="og:locale" content="${OG_LOCALE[lang]}">
    ${LANGS.filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${OG_LOCALE[l]}">`).join("\n    ")}
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(description)}">
    <meta property="og:url" content="${SITE}${path}">
    <meta property="og:image" content="${SITE}${image}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="theme-color" content="${THEMES[DEFAULT_THEME].og.bg}">
    <link rel="icon" href="${asset("favicon.svg")}" type="image/svg+xml">
    <link rel="manifest" href="/${lang}/manifest.webmanifest">
    <link rel="apple-touch-icon" href="${asset("icons/apple-touch-icon-180.png")}">`;

function appPage(lang, level, meter = DEFAULT_METER) {
  const t = meterText(i18n[lang], meter);
  const shown = level ?? DEFAULT_LEVEL;
  const title = level == null ? t.title : `${t.levelTitle.replace("{level}", level)} — ${t.levels[level][0]}`;
  const description = level == null ? t.description : `${t.levels[level][0]} ${t.description}`;
  const path = pagePath(lang, level, meter);
  const langLinks = LANGS.map(
    (l) => `<a href="${pagePath(l, level, meter)}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="true"' : ""}>${esc(i18n[l].langName)}</a>`,
  ).join("");
  const themeButtons = THEME_IDS.map(
    (id) => `<button type="button" class="theme-chip" data-theme-id="${id}"><span class="swatch" style="--sw-bg:${THEMES[id].og.bg};--sw-accent:${THEMES[id].og.accent}"></span>${esc(themeName(id, lang))}</button>`,
  ).join("");
  // Low → high, like the arrows: left lowers, right raises.
  const steps = [...LEVELS].reverse().map(
    (l) => `<a class="step" href="${pagePath(lang, l, meter)}" data-level="${l}" aria-label="${l}%">${l}</a>`,
  ).join("");
  const meterLinks = METERS.map(
    (m) => `<a href="${pagePath(lang, null, m)}" data-meter="${m}"${m === meter ? ' aria-current="page"' : ""}>${METER_INFO[m].emoji} ${esc(t.meterMenu[m])}</a>`,
  ).join("");

  // The battery is CSS and the rest are drawings; the social battery has both, one hidden.
  const looks = LOOKS[meter];
  const drawn = looks[0] !== BATTERY;
  const drawing = drawn
    ? `<div class="drawing" id="drawing" aria-hidden="true">${lookSvg(looks[0], shown, LOOK_COLORS)}</div>`
    : `<div class="battery"><div class="fill"></div><div class="segments" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div></div>
            <div class="cap" aria-hidden="true"></div>
            <div class="drawing" id="drawing" aria-hidden="true"></div>`;
  const lookButtons = `<div class="looks" role="group" aria-label="${esc(t.looks.label)}">${looks.map((id, i) => `<button type="button" data-look="${id}" aria-pressed="${i === 0}">${esc(t.looks[id])}</button>`).join("")}</div>`;

  return `<!DOCTYPE html>
<html lang="${lang}" data-theme="${DEFAULT_THEME}"${drawn ? ` data-look="${looks[0]}"` : ""} data-level="${shown}" data-tier="${tier(shown)}" style="--level:${shown}">
  <head>
    ${head({ lang, title, description, path, image: ogUrl(lang, DEFAULT_THEME, shown, meter), level, meter })}
    <link rel="stylesheet" href="${asset("fonts.css")}">
    <link rel="stylesheet" href="${asset("app.css")}">
    <script>try{var t=new URLSearchParams(location.search).get("t")||localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
    <script type="module" src="${asset("app.js")}"></script>
    ${level == null ? homeLd(lang, meter) : ""}
  </head>
  <body>
    <div class="backdrop" aria-hidden="true"></div>
    <header class="topbar">
      <button type="button" class="btn" id="theme-btn" aria-haspopup="true" aria-expanded="false">🎨 <span>${esc(t.ui.theme)}</span></button>
      <button type="button" class="btn icon" id="sound-btn" aria-pressed="false" aria-label="${esc(t.eggs.mute)}">🔊</button>
      <span class="offline-pill" id="offline-pill" role="status" hidden>📴 ${esc(t.ui.offline)}</span>
      <details class="lang">
        <summary class="btn">🌐 <span>${esc(t.langName)}</span></summary>
        <nav aria-label="${esc(t.ui.language)}">${langLinks}</nav>
      </details>
    </header>

    <div class="theme-panel" id="theme-panel" hidden>${themeButtons}</div>

    <main class="stage">
      <nav class="meters" aria-label="${esc(t.meterMenu.label)}">${meterLinks}</nav>
      <p class="shared-banner" id="shared-banner" hidden>
        <span>${esc(t.ui.sharedWithYou)}</span>
        <q id="shared-msg" hidden></q>
        <a class="btn small" id="mine-link" href="${pagePath(lang, null, meter)}">${esc(t.ui.mine)}</a>
      </p>

      <section class="card" aria-labelledby="card-title">
        <div class="card-head"><h1 id="card-title" class="card-title">${esc(t.h1)}</h1><span class="win-btns" aria-hidden="true"><i>_</i><i>□</i><i>×</i></span></div>
        <div class="meter-row">
          <button type="button" class="arrow" id="less" aria-label="${esc(t.ui.less)}">‹</button>
          <div class="meter" id="meter" role="slider" tabindex="0" aria-label="${esc(t.ui.meter)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${shown}" aria-valuetext="${shown}% — ${esc(t.levels[shown][0])}">
            ${drawing}
          </div>
          <button type="button" class="arrow" id="more" aria-label="${esc(t.ui.more)}">›</button>
        </div>
        <p class="readout" id="readout">${shown}%</p>
        <p class="phrase" id="phrase">${esc(t.levels[shown][0])}</p>
        <button type="button" class="shuffle" id="shuffle-btn" aria-label="${esc(t.ui.shuffle)}" title="${esc(t.ui.shuffle)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3.5c2 0 3.2 1 4.3 2.6l2.4 4.8c1.1 1.6 2.3 2.6 4.3 2.6H21M3 17h3.5c2 0 3.2-1 4.3-2.6l2.4-4.8C14.3 8 15.5 7 17.5 7H21M18 4l3 3-3 3M18 14l3 3-3 3"/></svg></button>
      </section>

      <nav class="steps" aria-label="${esc(t.ui.meter)}">${steps}</nav>
      ${lookButtons}

      <div class="actions">
        <button type="button" class="btn big" id="show-btn">📱 ${esc(t.ui.show)}</button>
        <button type="button" class="btn big primary" id="share-btn">🔗 ${esc(t.ui.share)}</button>
      </div>
      <button type="button" class="install-link" id="install-btn" hidden>📲 <span>${esc(t.ui.install)}</span></button>
      <label class="msg">
        <span>${esc(t.ui.message)}</span>
        <input id="msg" type="text" maxlength="80" placeholder="${esc(t.ui.messagePlaceholder)}" autocomplete="off">
      </label>
      <p class="toast" id="toast" role="status" aria-live="polite"></p>
    </main>

    <article class="about">
      <h2>${esc(t.about.h2)}</h2>
      <p>${esc(t.about.p1)}</p>
      <p>${esc(t.about.p2)}</p>
      ${t.faq.map(({ q, a }) => `<h3>${esc(q)}</h3>\n      <p>${esc(a)}</p>`).join("\n      ")}
      <footer>
        <p>${esc(t.footer)}</p>
        <p>${esc(t.translateNote)} <a href="${REPO}/blob/main/CONTRIBUTING.md#translations" rel="noopener">${esc(t.translateLink)}</a>.</p>
        <p class="disclaimer">${esc(t.disclaimer)}</p>
      </footer>
    </article>

    <p class="show-hint" aria-hidden="true">${esc(t.ui.showHint)}</p>
    <div class="update-banner" id="update-banner" role="status" hidden><span>✨ ${esc(t.ui.updateAvailable)}</span><button type="button" class="btn small" id="update-btn">${esc(t.ui.update)}</button></div>
    ${installSheet(t)}
    <script>window.__APP__=${jsonForScript({ lang, meterId: meter, base: pagePath(lang, null, meter), bases: Object.fromEntries(LANGS.map((l) => [l, pagePath(l, null, meter)])), level: shown, levels: t.levels, siteName: t.siteName, fileName: t.fileName, h1: t.h1, ui: { ...t.ui, installPhone: t.installSheet.open }, eggs: t.eggs, site: SITE })}</script>
  </body>
</html>
`;
}

function rootPage() {
  const t = i18n[DEFAULT_LANG];
  const links = LANGS.map((l) => `<li><a href="/${l}/" hreflang="${l}" lang="${l}">${esc(i18n[l].siteName)} · ${esc(i18n[l].langName)}</a></li>`).join("\n        ");
  return `<!DOCTYPE html>
<html lang="${DEFAULT_LANG}" data-theme="${DEFAULT_THEME}">
  <head>
    ${head({ lang: DEFAULT_LANG, title: t.title, description: t.description, path: "/", image: ogUrl(DEFAULT_LANG, DEFAULT_THEME, DEFAULT_LEVEL), level: null })}
    <link rel="stylesheet" href="${asset("fonts.css")}">
    <link rel="stylesheet" href="${asset("app.css")}">
    <script>(function(){var L=${jsonForScript(LANGS)};var p;try{p=localStorage.getItem("lang")}catch(e){}if(!p){var n=navigator.languages||[navigator.language||""];for(var i=0;i<n.length&&!p;i++){var c=(n[i]||"").slice(0,2).toLowerCase();if(L.indexOf(c)>=0)p=c}}location.replace("/"+(p||${jsonForScript(DEFAULT_LANG)})+"/"+location.search)})()</script>
  </head>
  <body class="chooser">
    <main class="stage">
      <section class="card">
        <h1 class="card-title">${LANGS.map((l) => esc(i18n[l].chooseLanguage)).join(" · ")}</h1>
        <ul class="lang-list">
        ${links}
        </ul>
      </section>
    </main>
  </body>
</html>
`;
}

// App shortcuts (long-press on the icon): a meter at a level, opened in show mode.
// Android launchers often show only the first 4, so the order matters.
const SHORTCUTS = [["social", 0], ["social", 25], ["patience", 0], ["charisma", 0], ["social", 100]];
const SHORTCUT_LEVELS = [...new Set(SHORTCUTS.map(([, level]) => level))];

function manifest(lang) {
  const t = i18n[lang];
  return JSON.stringify({
    id: "/",
    name: t.siteName,
    short_name: t.siteName,
    description: t.description,
    lang,
    dir: "ltr",
    start_url: `/${lang}/`,
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: THEMES[DEFAULT_THEME].og.bg,
    theme_color: THEMES[DEFAULT_THEME].og.bg,
    icons: [
      { src: asset("icons/icon-192.png"), sizes: "192x192", type: "image/png", purpose: "any" },
      { src: asset("icons/icon-512.png"), sizes: "512x512", type: "image/png", purpose: "any" },
      { src: asset("icons/icon-maskable-512.png"), sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: SHORTCUTS.map(([meter, level]) => ({
      name: meter === DEFAULT_METER ? `${t.ui.show} ${level}%` : `${meterText(t, meter).siteName} ${level}%`,
      short_name: meter === DEFAULT_METER ? `${level}%` : `${METER_INFO[meter].emoji} ${level}%`,
      description: meterText(t, meter).levels[level][0],
      url: `${pagePath(lang, level, meter)}?show=1`,
      icons: [{ src: asset(`icons/shortcut-${level}.png`), sizes: "96x96", type: "image/png" }],
    })),
  }, null, 2);
}

function sitemap() {
  const urls = [];
  for (const meter of METERS) {
    for (const level of [null, ...LEVELS]) {
      for (const lang of LANGS) {
        const alts = LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${SITE}${pagePath(l, level, meter)}"/>`).join("");
        urls.push(`<url><loc>${SITE}${pagePath(lang, level, meter)}</loc>${alts}<xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${xDefault(level, meter)}"/></url>`);
      }
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("\n")}
</urlset>
`;
}

async function out(path, content) {
  const file = join(DIST, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content);
}

const t0 = Date.now();
await rm(DIST, { recursive: true, force: true });
// Fonts first (fonts.css points at them), then shared.js before app.js, which imports it.
const fontUrls = {};
for (const { pkg, weights } of FONTS) {
  for (const w of weights) fontUrls[`${pkg}-${w}`] = await emitAsset(`fonts/${pkg}-${w}.woff2`, await readFile(join(ROOT, fontFile(pkg, w, "woff2"))));
}
await emitAsset("fonts.css", fontsCss((pkg, w) => fontUrls[`${pkg}-${w}`]));
await emitAsset("shared.js", await readFile(join(ROOT, "src/shared.js")));
for (const [name, data] of Object.entries(appIcons())) await emitAsset(`icons/${name}`, data);
for (const level of SHORTCUT_LEVELS) await emitAsset(`icons/shortcut-${level}.png`, shortcutIcon(level));
// app.js last: it imports eggs.js (and shared.js) by their hashed names.
const assetNames = (await readdir(join(ROOT, "src/assets"))).sort((a, b) => (a === "app.js") - (b === "app.js"));
for (const name of assetNames) {
  let data = await readFile(join(ROOT, "src/assets", name));
  if (name === "app.js") {
    let src = data.toString();
    for (const dep of ["shared.js", "looks.js", "eggs.js"]) {
      if (!src.includes(`from "./${dep}"`)) throw new Error(`app.js must import "./${dep}"`);
      src = src.replace(`from "./${dep}"`, `from "${asset(dep)}"`);
    }
    data = src;
  }
  await emitAsset(name, data);
}

await out("index.html", rootPage());
for (const lang of LANGS) {
  await out(`${lang}/manifest.webmanifest`, manifest(lang));
  for (const meter of METERS) {
    for (const level of [null, ...LEVELS]) await out(`${pagePath(lang, level, meter).slice(1)}index.html`, appPage(lang, level, meter));
  }
}
await out("404.html", `<!DOCTYPE html>
<html lang="en" data-theme="terminal"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>404 — 0%</title><link rel="stylesheet" href="${asset("fonts.css")}"><link rel="stylesheet" href="${asset("app.css")}"></head>
<body><main class="stage"><section class="card"><p class="card-title">user@social:~$ cd ???: page not found</p><p class="readout">404</p><p class="phrase">${LANGS.map((l) => `<a href="/${l}/" lang="${l}" style="color:inherit;margin:0 .4em">${esc(i18n[l].siteName)}</a>`).join(" ")}</p></section></main>
<script>(function(){var T=${jsonForScript(Object.fromEntries(LANGS.map((l) => [l, Object.fromEntries(METERS.map((m) => [meterSlug(i18n[l], m) ?? "", meterText(i18n[l], m).eggs.tooMuch]))])))};var s=location.pathname.split("/");if(s[s.length-1]==="")s.pop();var l=s[1],k=s.length===4?s[2]:"",n=Number(s[s.length-1]);if(!T[l]||T[l][k]==null||!(n>100)||s.length<3||s.length>4)return;document.documentElement.lang=l;document.title=n+"%";document.querySelector(".readout").textContent=n+"%";var p=document.createElement("p");p.className="phrase";p.textContent=T[l][k].replace("{n}",n);document.querySelector(".readout").after(p)})()</script></body></html>
`);
await out("sitemap.xml", sitemap());
await out("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
await out("_headers", `/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n/og/*\n  Cache-Control: public, max-age=86400\n/sw.js\n  Cache-Control: no-cache\n/:lang/manifest.webmanifest\n  Cache-Control: public, max-age=0, must-revalidate\n  Content-Type: application/manifest+json\n`);

// ---------- service worker ----------
// Generated last, from what was just built: its VERSION is a hash of every file it
// precaches plus its own code, so any change anywhere ships a new service worker.
async function listFiles(dir) {
  const files = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) files.push(...await listFiles(p));
    else files.push(p);
  }
  return files;
}
if (process.env.SW_KILL === "1") {
  await out("sw.js", await readFile(join(ROOT, "src/sw/sw-kill.js")));
  console.warn("SW_KILL=1: shipping the emergency service worker that unregisters itself");
} else {
  const pageUrls = ["/", ...LANGS.flatMap((l) => METERS.flatMap((m) => [null, ...LEVELS].map((level) => pagePath(l, level, m))))];
  const assetUrls = (await listFiles(join(DIST, "assets"))).map((f) => "/" + f.slice(DIST.length + 1).split("\\").join("/")).sort();
  const precache = [...pageUrls, ...assetUrls];
  const template = await readFile(join(ROOT, "src/sw/sw.js"), "utf8");
  const contents = await Promise.all(precache.map((u) => readFile(join(DIST, u.endsWith("/") ? `${u}index.html` : u))));
  const version = hash(Buffer.concat([Buffer.from(template), ...contents]));
  await out("sw.js", `const VERSION = ${JSON.stringify(version)};\nconst PRECACHE = ${JSON.stringify(precache, null, 1)};\n\n${template}`);
}

// ---------- share images ----------
// Drawn in parallel by a few threads (scripts/og-worker.js).
const jobs = [];
if (!SKIP_OG) {
  for (const lang of LANGS) for (const meter of METERS) for (const look of LOOKS[meter])
    for (const theme of THEME_IDS) for (const level of LEVELS)
      jobs.push({ lang, meter, look, theme, level, file: join(DIST, ogPath(lang, theme, level, meter, look)) });
  const threads = Math.min(4, availableParallelism());
  await Promise.all(Array.from({ length: threads }, (_, i) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./og-worker.js", import.meta.url), { workerData: { i18n, jobs: jobs.filter((_, j) => j % threads === i) } });
    worker.on("error", reject);
    worker.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`share image thread exited with ${code}`))));
  })));
}
console.log(`built ${LANGS.length * METERS.length * (LEVELS.length + 1) + 1} pages, ${jobs.length} share images in ${((Date.now() - t0) / 1000).toFixed(1)}s → ${SITE}`);
