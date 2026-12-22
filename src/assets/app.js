import { DEFAULT_THEME, LEVELS, SOS, THEMES, THEME_IDS, TIER_COLORS, tier } from "./shared.js";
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
let eggs = null;
store.set("lang", lang);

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
  $("phrase").textContent = app.levels[level];

  const meter = $("meter");
  meter.setAttribute("aria-valuenow", level);
  meter.setAttribute("aria-valuetext", `${level}% — ${app.levels[level]}`);
  $("less").disabled = level === LEVELS.at(-1);
  $("more").disabled = level === LEVELS[0];
  for (const a of document.querySelectorAll(".step")) {
    a.setAttribute("aria-current", String(Number(a.dataset.level) === level));
  }
  for (const b of document.querySelectorAll(".theme-chip")) {
    b.setAttribute("aria-pressed", String(b.dataset.themeId === theme));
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
  $("mine-link").addEventListener("click", () => store.set("theme", theme));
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
// Tap or drag on the battery: pick the level nearest to the pointer.
const meter = $("meter");
const pick = (e) => {
  const r = meter.querySelector(".battery").getBoundingClientRect();
  const pct = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100));
  const near = LEVELS.reduce((a, b) => (Math.abs(b - pct) < Math.abs(a - pct) ? b : a));
  setLevel(near);
  return near;
};
meter.addEventListener("pointerdown", (e) => {
  if (root.classList.contains("showing")) return;
  const before = level;
  if (pick(e) === before && before === LEVELS[0]) eggs?.onEdge();
  const move = (ev) => pick(ev);
  meter.addEventListener("pointermove", move);
  window.addEventListener("pointerup", () => meter.removeEventListener("pointermove", move), { once: true });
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
async function enterShow() {
  root.classList.add("showing");
  $("theme-btn").setAttribute("aria-expanded", "false");
  panel.hidden = true;
  try { await document.documentElement.requestFullscreen?.({ navigationUI: "hide" }); } catch {}
  try { wakeLock = await navigator.wakeLock?.request("screen"); } catch {}
}
function exitShow() {
  root.classList.remove("showing");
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
  if (msg) q.set("m", msg);
  const url = `${location.origin}${base}${level}/?${q}`;
  const text = `${app.siteName}: ${level}% — ${app.levels[level]}${msg ? `\n“${msg}”` : ""}`;
  const mobile = matchMedia("(pointer: coarse)").matches;
  if (navigator.share && mobile) {
    try { await navigator.share({ title: app.siteName, text, url }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(url); toast(ui.copied); }
  catch { prompt(ui.share, url); }
});

// ---------- install as an app ----------
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
let installPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
  $("install-btn").hidden = false;
});
$("install-btn").addEventListener("click", async (e) => {
  // iPhone/iPad: no prompt to show, so explain how to add it to the Home Screen.
  if (!installPrompt) { e.stopPropagation(); $("ios-hint").hidden = false; return; }
  installPrompt.prompt();
  await installPrompt.userChoice.catch(() => {});
  installPrompt = null;
  $("install-btn").hidden = true;
});
window.addEventListener("appinstalled", () => { $("install-btn").hidden = true; });

// iPhone/iPad Safari has no install prompt: from the second visit on, show how
// to add it to the Home Screen, until dismissed.
const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const visits = Number(store.get("visits") ?? 0) + 1;
store.set("visits", visits);
if (isIos && !standalone && visits >= 2 && !store.get("iosHintClosed")) $("ios-hint").hidden = false;
if (isIos && !standalone) $("install-btn").hidden = false;
$("ios-hint-close").addEventListener("click", (e) => {
  e.stopPropagation();
  $("ios-hint").hidden = true;
  store.set("iosHintClosed", "1");
});

eggs = initEggs({
  app, root, $, store, toast, THEMES, LEVELS, SOS,
  getLevel: () => level, getTheme: () => theme, setLevel, rerender: () => render(),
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
