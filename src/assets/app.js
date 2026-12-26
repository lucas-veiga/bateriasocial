import { BATTERY, DEFAULT_THEME, LEVELS, LOOKS, SOS, THEMES, THEME_IDS, TIER_COLORS, phraseIndex, tier } from "./shared.js";
import { LOOK_DRAG, lookSvg } from "./looks.js";
import { initEggs, isIntrovertDay } from "./eggs.js";

const app = window.__APP__;
const { lang, ui, base } = app;
const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};

const params = new URLSearchParams(location.search);
const isShared = params.has("s");
const levelInPath = /\/\d+\/?$/.test(location.pathname);
// Each meter remembers its own level; the social battery keeps the original key.
const levelKey = app.meterId === "social" ? "level" : `level:${app.meterId}`;

let theme = THEMES[params.get("t")] ? params.get("t") : THEMES[store.get("theme")] ? store.get("theme") : DEFAULT_THEME;
let level = app.level;
if (!levelInPath && !isShared) {
  const saved = Number(store.get(levelKey));
  if (LEVELS.includes(saved) && store.get(levelKey) !== null) level = saved;
  else if (app.meterId === "social" && isIntrovertDay(new Date())) level = 5; // World Introvert Day starts low
}
// How the meter is drawn: the sender's choice in a shared link, else your own.
const looks = LOOKS[app.meterId];
const lookKey = `look:${app.meterId}`;
let look = [params.get("d"), store.get(lookKey)].find((l) => looks.includes(l)) ?? looks[0];

// Which of the level's phrases is showing: a shared link pins it (?p=), otherwise one
// is drawn on every arrival at a level and by the shuffle button. All of them show up
// before any comes back, and never the same twice in a row.
const seen = {}; // level → phrases shown, the current one last
function drawPhrase() {
  const all = app.levels[level].map((_, i) => i);
  let past = seen[level] ?? [];
  if (past.length >= all.length) past = past.slice(-1);
  const options = all.filter((i) => !past.includes(i));
  const next = options[Math.floor(Math.random() * options.length)];
  seen[level] = [...past, next];
  return next;
}
let phrase;
if (isShared) seen[level] = [phrase = phraseIndex(app, level, params.get("p"))];
else phrase = drawPhrase();
let shuffled = false; // asked for another phrase: it wins over the ones for special occasions
const phraseText = () => app.levels[level][phrase];
let eggs = null;
store.set("lang", lang);

// ---------- the drawing (anything but the battery) ----------
// It slides from the level on screen to the new one, unless motion is reduced.
const LOOK_COLORS = { ink: "var(--ink)", fill: "var(--fill)", hot: "var(--c-critical)", paper: "var(--paper)" };
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let drawn = null; // { look, level } on screen
let frame = 0;
function draw() {
  if (look === BATTERY || (drawn?.look === look && drawn.target === level)) return;
  cancelAnimationFrame(frame);
  const from = drawn?.look === look && !calm.matches ? drawn.level : level;
  const start = performance.now();
  drawn = { look, target: level, level: from };
  const paint = (now) => {
    const k = from === level ? 1 : Math.min(1, Math.max(0, now - start) / 350);
    drawn.level = from + (level - from) * (1 - (1 - k) ** 3);
    $("drawing").innerHTML = lookSvg(look, drawn.level, LOOK_COLORS);
    if (k < 1) frame = requestAnimationFrame(paint);
  };
  paint(start);
}

// ---------- render ----------
function render() {
  const th = THEMES[theme];
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", th.og.bg);
  root.dataset.level = level;
  root.dataset.tier = tier(level);
  root.style.setProperty("--level", level);

  $("card-title").textContent = theme === DEFAULT_THEME ? app.h1 : th.header(app, level, lang, th);
  $("readout").textContent = th.readout(level, lang, th);
  $("phrase").textContent = phraseText();
  draw();

  const meter = $("meter");
  meter.setAttribute("aria-valuenow", level);
  meter.setAttribute("aria-valuetext", `${level}% — ${phraseText()}`);
  $("less").disabled = level === LEVELS.at(-1);
  $("more").disabled = level === LEVELS[0];
  for (const a of document.querySelectorAll(".step")) {
    a.setAttribute("aria-current", String(Number(a.dataset.level) === level));
  }
  for (const b of document.querySelectorAll(".theme-chip")) {
    b.setAttribute("aria-pressed", String(b.dataset.themeId === theme));
  }
  // The battery is CSS, so only drawings are marked.
  if (look === BATTERY) delete root.dataset.look;
  else root.dataset.look = look;
  meter.setAttribute("aria-orientation", LOOK_DRAG[look].axis === "y" ? "vertical" : "horizontal");
  for (const b of document.querySelectorAll(".looks button")) {
    b.setAttribute("aria-pressed", String(b.dataset.look === look));
  }
  for (const a of document.querySelectorAll(".lang nav a")) {
    a.href = `${app.bases[a.hreflang]}${level}/`;
  }
  eggs?.onRender();
}

function setLevel(next, { user = true } = {}) {
  if (!LEVELS.includes(next) || next === level) return;
  const from = level;
  level = next;
  phrase = drawPhrase();
  shuffled = false;
  $("phrase").removeAttribute("aria-live"); // the slider already reads it out
  if (user) {
    store.set(levelKey, level);
    if (isShared) hideShared();
    history.replaceState(null, "", `${base}${level}/${sharedQuery()}`);
    navigator.vibrate?.(8);
  }
  render();
  if (user) eggs?.onLevel(from, level);
}

const step = (dir) => {
  const i = LEVELS.indexOf(level) + dir; // LEVELS is ordered high → low
  if (i >= 0 && i < LEVELS.length) setLevel(LEVELS[i]);
  else if (dir < 0) eggs?.onEdge();
};

// ---------- shared link view ----------
let sharedVisible = isShared;
function sharedQuery() { return sharedVisible ? location.search : ""; }
function hideShared() { sharedVisible = false; $("shared-banner").hidden = true; }
if (isShared) {
  $("shared-banner").hidden = false;
  const msg = (params.get("m") ?? "").trim().slice(0, 80);
  if (msg) { $("shared-msg").textContent = msg; $("shared-msg").hidden = false; }
  $("mine-link").addEventListener("click", () => {
    store.set("theme", theme);
    store.set(lookKey, look);
  });
}

// ---------- controls ----------
$("less").addEventListener("click", () => step(1));
$("more").addEventListener("click", () => step(-1));
$("meter").addEventListener("keydown", (e) => {
  const map = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1 };
  if (e.key in map) { e.preventDefault(); step(map[e.key]); }
  if (e.key === "Home") setLevel(LEVELS.at(-1));
  if (e.key === "End") setLevel(LEVELS[0]);
});
// Tap or drag on the battery or drawing: pick the level nearest to the pointer.
const meter = $("meter");
const meterBox = () => meter.querySelector(look === BATTERY ? ".battery" : ".drawing").getBoundingClientRect();
const pick = (e, r) => {
  const { axis, zero, full } = LOOK_DRAG[look];
  const at = axis === "y" ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
  const pct = Math.min(100, Math.max(0, ((at - zero) / (full - zero)) * 100));
  const near = LEVELS.reduce((a, b) => (Math.abs(b - pct) < Math.abs(a - pct) ? b : a));
  setLevel(near);
  return near;
};
meter.addEventListener("pointerdown", (e) => {
  if (root.classList.contains("showing")) return;
  const before = level;
  // One box for the whole drag: the first touch may hide the "shared with you" banner,
  // which moves the meter under the finger.
  const box = meterBox();
  if (pick(e, box) === before && before === LEVELS[0]) eggs?.onEdge();
  const move = (ev) => pick(ev, box);
  meter.addEventListener("pointermove", move);
  // Keep following outside the meter; stop on release or when the touch turns into a scroll.
  meter.setPointerCapture?.(e.pointerId);
  const stop = () => {
    meter.removeEventListener("pointermove", move);
    for (const ev of ["pointerup", "pointercancel"]) window.removeEventListener(ev, stop);
  };
  for (const ev of ["pointerup", "pointercancel"]) window.addEventListener(ev, stop);
});
for (const a of document.querySelectorAll(".step")) {
  a.addEventListener("click", (e) => {
    e.preventDefault();
    if (Number(a.dataset.level) === level && level === LEVELS[0]) eggs?.onEdge();
    setLevel(Number(a.dataset.level));
  });
}

// ---------- themes ----------
const panel = $("theme-panel");
const langMenu = document.querySelector(".lang");
const closeMenus = ({ except } = {}) => {
  if (except !== panel) { panel.hidden = true; $("theme-btn").setAttribute("aria-expanded", "false"); }
  if (except !== langMenu) langMenu.open = false;
};
$("theme-btn").addEventListener("click", () => {
  closeMenus({ except: panel });
  panel.hidden = !panel.hidden;
  $("theme-btn").setAttribute("aria-expanded", String(!panel.hidden));
});
langMenu.addEventListener("toggle", () => { if (langMenu.open) closeMenus({ except: langMenu }); });
// Close the menus on a click outside them or on Escape.
document.addEventListener("click", (e) => {
  if (!e.target.closest(".lang, #theme-panel, #theme-btn")) closeMenus();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenus(); });
panel.addEventListener("click", (e) => {
  const b = e.target.closest(".theme-chip");
  if (!b) return;
  setTheme(b.dataset.themeId);
});
function setTheme(id) {
  const from = theme;
  theme = id;
  store.set("theme", theme);
  // A shared link pins the sender's theme in ?t=; once you pick your own, drop it.
  if (sharedVisible) { hideShared(); history.replaceState(null, "", `${base}${level}/`); }
  render();
  eggs?.onTheme(from, theme);
}
// ---------- another phrase ----------
$("shuffle-btn").addEventListener("click", () => {
  phrase = drawPhrase();
  shuffled = true;
  $("phrase").setAttribute("aria-live", "polite");
  // Like the theme: a shared link pins the sender's phrase until you ask for another.
  if (sharedVisible) { hideShared(); history.replaceState(null, "", `${base}${level}/`); }
  render();
});
// ---------- drawings ----------
document.querySelector(".looks").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  look = b.dataset.look;
  store.set(lookKey, look);
  // Like the theme: a shared link pins the sender's drawing until you pick your own.
  if (sharedVisible) { hideShared(); history.replaceState(null, "", `${base}${level}/`); }
  render();
});
// Shortcut for the curious: T cycles themes.
document.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() !== "t" || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input")) return;
  setTheme(THEME_IDS[(THEME_IDS.indexOf(theme) + 1) % THEME_IDS.length]);
});
document.querySelector(".lang nav").addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (a) store.set("lang", a.hreflang);
});

// ---------- show mode: full screen, screen kept awake ----------
let wakeLock = null;
// Themes add their own frames and labels, so a card can be taller than a phone on its
// side: shrink it just enough for the phrase to stay on screen.
function fitShow() {
  const card = document.querySelector(".card");
  card.style.zoom = "";
  if (!root.classList.contains("showing")) return;
  // What the page keeps for itself: the stage's padding and, on Windows XP, the taskbar.
  const px = (el, side) => parseFloat(getComputedStyle(el)[side]);
  const stage = card.parentElement;
  const room = innerHeight - px(stage, "paddingTop") - px(stage, "paddingBottom") - px(document.body, "paddingBottom");
  for (let zoom = 1; zoom > 0.4 && card.getBoundingClientRect().height > room;) {
    zoom -= 0.05;
    card.style.zoom = zoom;
  }
}
window.addEventListener("resize", fitShow);
document.fonts?.ready.then(fitShow);
async function enterShow() {
  root.classList.add("showing");
  fitShow();
  $("theme-btn").setAttribute("aria-expanded", "false");
  panel.hidden = true;
  try { await document.documentElement.requestFullscreen?.({ navigationUI: "hide" }); } catch {}
  try { wakeLock = await navigator.wakeLock?.request("screen"); } catch {}
}
function exitShow() {
  root.classList.remove("showing");
  fitShow();
  maybeShowUpdate();
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  wakeLock?.release?.().catch(() => {});
  wakeLock = null;
}
$("show-btn").addEventListener("click", (e) => { e.stopPropagation(); enterShow(); });
document.addEventListener("click", () => { if (root.classList.contains("showing")) exitShow(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && root.classList.contains("showing")) exitShow(); });
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && root.classList.contains("showing")) exitShow(); });
document.addEventListener("visibilitychange", async () => {
  if (document.visibilityState === "visible" && root.classList.contains("showing") && !wakeLock) {
    try { wakeLock = await navigator.wakeLock?.request("screen"); } catch {}
  }
});

// ---------- share ----------
$("msg").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("share-btn").click(); } });
let toastTimer;
function toast(text) {
  $("toast").textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("toast").textContent = ""; }, 2500);
}
$("share-btn").addEventListener("click", async () => {
  const msg = $("msg").value.trim().slice(0, 80);
  const q = new URLSearchParams({ s: "1", t: theme });
  if (look !== looks[0]) q.set("d", look);
  if (phrase) q.set("p", phrase);
  if (msg) q.set("m", msg);
  const url = `${location.origin}${base}${level}/?${q}`;
  const text = `${app.siteName}: ${level}% — ${phraseText()}${msg ? `\n“${msg}”` : ""}`;
  const mobile = matchMedia("(pointer: coarse)").matches;
  if (navigator.share && mobile) {
    try { await navigator.share({ title: app.siteName, text, url }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(url); toast(ui.copied); }
  catch { prompt(ui.share, url); }
});

// ---------- install as an app ----------
// A quiet line under the buttons: it opens the browser's own prompt where there is one,
// and on iPhone and iPad, where there isn't, a sheet with the steps.
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const installBtn = $("install-btn");
const sheet = $("install-sheet");
const ua = navigator.userAgent;
const isIpad = /iPad/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isIos = isIpad || /iPhone|iPod/.test(ua);
// Where the Share button is: since Safari 26 it is usually inside the ⋯ menu (not on iPad).
// Browsers inside other apps (Instagram, Facebook…) don't say "Safari/" and can't add it.
function iosBrowser() {
  if (/CriOS/.test(ua)) return "chrome";
  if (/FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|GSA\//.test(ua)) return "other";
  if (!/Safari\//.test(ua) || /Instagram|FBAN|FBAV|Line\//.test(ua)) return "in-app";
  return !isIpad && Number(ua.match(/Version\/(\d+)/)?.[1]) >= 26 ? "safari26" : "safari";
}
if (isIos || matchMedia("(pointer: coarse)").matches) installBtn.querySelector("span").textContent = ui.installPhone;
let installPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
  installBtn.hidden = false;
});
if (isIos && !standalone) {
  installBtn.hidden = false;
  sheet.dataset.browser = iosBrowser();
  for (const li of sheet.querySelectorAll("[data-on]")) li.hidden = li.dataset.on !== sheet.dataset.browser;
}
installBtn.addEventListener("click", async () => {
  if (!installPrompt) { sheet.showModal(); return; }
  installPrompt.prompt();
  await installPrompt.userChoice.catch(() => {});
  installPrompt = null;
  installBtn.hidden = true;
});
// A tap outside the sheet lands on the dialog's own backdrop.
sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
window.addEventListener("appinstalled", () => { installBtn.hidden = true; });

eggs = initEggs({
  app, root, $, store, toast, THEMES, LEVELS, SOS,
  getLevel: () => level, getTheme: () => theme, setLevel, rerender: () => render(),
  isShuffled: () => shuffled,
  lookIcon: (l) => (look !== BATTERY ? { key: look, svg: lookSvg(look, l, { ink: "#1d1d1f", fill: TIER_COLORS[tier(l)], hot: TIER_COLORS.critical, paper: "#fff" }) } : null),
  tierColor: (l) => TIER_COLORS[tier(l)],
});
render();

// App shortcuts open a level straight in show mode (/pt/25/?show=1).
if (params.has("show")) {
  history.replaceState(null, "", `${base}${level}/`);
  enterShow();
}

// ---------- offline indicator ----------
const syncOnline = () => { $("offline-pill").hidden = navigator.onLine; };
window.addEventListener("online", syncOnline);
window.addEventListener("offline", syncOnline);
syncOnline();

// ---------- service worker: offline support and updates ----------
// A new version waits until it's safe to switch: the "Update" button applies it,
// and so does the app going to the background (outside show mode). The banner is
// never shown, and nothing reloads, while the meter is being shown to someone.
let waitingWorker = null;
let reloading = false;

function maybeShowUpdate() {
  $("update-banner").hidden = !waitingWorker || root.classList.contains("showing");
}
function applyUpdate() {
  if (!waitingWorker) return;
  reloading = true;
  waitingWorker.postMessage({ type: "SKIP_WAITING" });
}
function track(reg) {
  const offer = (worker) => { waitingWorker = worker; maybeShowUpdate(); };
  if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
  reg.addEventListener("updatefound", () => {
    const worker = reg.installing;
    worker?.addEventListener("statechange", () => {
      // "installed" with a controller = an update (the first install has no controller)
      if (worker.state === "installed" && navigator.serviceWorker.controller) offer(worker);
    });
  });
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) location.reload();
  });
  $("update-btn").addEventListener("click", (e) => { e.stopPropagation(); applyUpdate(); });
  window.addEventListener("load", async () => {
    try {
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      track(reg);
      // An installed app can stay open for days: look for a new version whenever it comes back.
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") reg.update().catch(() => {});
      });
    } catch {}
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && waitingWorker && !root.classList.contains("showing")) applyUpdate();
  });
}
