// Easter eggs: small surprises with sound, motion and vibration.
// None of them start while the meter is being shown to someone (show mode).
// Sounds are synthesized here (no audio files) and browsers only play them
// after a tap; the 🔊 button mutes them. Vibration works where the browser
// supports it (not on iPhone). Reduced-motion users get the text, not the motion.

const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
const SWIPES = KONAMI.slice(0, 8);

// World Introvert Day.
export const isIntrovertDay = (d) => d.getMonth() === 0 && d.getDate() === 2;
const isLateNight = (d) => d.getHours() < 5;
const isFridayNight = (d) => d.getDay() === 5 && d.getHours() >= 18;
const isMondayMorning = (d) => d.getDay() === 1 && d.getHours() < 12;
// The site went live on 2026-12-21.
const BIRTH_YEAR = 2026;
const birthdayAge = (d) => (d.getMonth() === 11 && d.getDate() === 21 ? d.getFullYear() - BIRTH_YEAR : 0);
const REPO = "https://github.com/lucas-veiga/bateriasocial";

export function initEggs(ctx) {
  const { app, root, $, store, toast, THEMES, LEVELS, SOS, getLevel, getTheme, setLevel, rerender, tierColor, lookIcon, isShuffled } = ctx;
  const E = app.eggs;
  const now = () => new Date();
  const showing = () => root.classList.contains("showing");
  const vibe = (pattern) => { try { navigator.vibrate?.(pattern); } catch {} };
  const flash = (cls, ms) => {
    root.classList.remove(cls);
    void root.offsetWidth; // restart the animation if it is already running
    root.classList.add(cls);
    setTimeout(() => root.classList.remove(cls), ms);
  };

  // ---------- sound ----------
  let ac = null;
  const muted = () => store.get("muted") === "1";
  function audio() {
    if (muted()) return null;
    try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
    if (ac.state === "suspended") ac.resume().catch(() => {});
    return ac;
  }
  function tone(freq, dur, { type = "square", at = 0, gain = 0.06, to } = {}) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + at;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function noise(dur, { at = 0, gain = 0.05, freq = 2000 } = {}) {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + at;
    const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource();
    const f = a.createBiquadFilter();
    const g = a.createGain();
    src.buffer = buf;
    f.type = "bandpass";
    f.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(a.destination);
    src.start(t);
  }
  const SOUNDS = {
    powerOff: () => { tone(880, 0.6, { type: "sine", to: 40, gain: 0.12 }); noise(0.08, { at: 0.55, gain: 0.08, freq: 300 }); },
    alert: () => { tone(988, 0.12, { type: "sine", gain: 0.1 }); tone(1319, 0.3, { type: "sine", at: 0.12, gain: 0.1 }); },
    charge: () => {
      [0, 1, 2, 3].forEach((i) => tone(440 * 2 ** (i / 4), 0.1, { at: i * 0.12 }));
      tone(330, 0.45, { at: 0.6, to: 110, type: "sawtooth", gain: 0.05 });
    },
    fuse: () => { noise(0.7, { gain: 0.04, freq: 5000 }); noise(0.4, { at: 0.7, gain: 0.14, freq: 150 }); tone(80, 0.4, { at: 0.7, type: "sine", to: 30, gain: 0.15 }); },
    buzz: () => { tone(110, 0.4, { type: "sawtooth" }); tone(117, 0.4, { type: "sawtooth" }); },
    power: () => { tone(110, 1.3, { type: "sawtooth", to: 880, gain: 0.05 }); tone(55, 1.3, { type: "square", to: 440, gain: 0.03 }); },
    wild: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.09, { at: i * 0.08 })),
    cd: () => { tone(60, 1.4, { type: "sine", gain: 0.08 }); for (let i = 0; i < 6; i++) noise(0.07, { at: 0.15 + i * 0.18, gain: 0.06, freq: 3500 }); },
    receipt: () => { for (let i = 0; i < 10; i++) noise(0.04, { at: i * 0.06, gain: 0.07, freq: 4000 }); },
    spooky: () => { tone(55, 1.8, { type: "sine", gain: 0.15 }); tone(58, 1.8, { type: "sine", gain: 0.1 }); },
    chime: () => { tone(1046, 0.7, { type: "sine", gain: 0.09 }); tone(784, 1, { type: "sine", at: 0.4, gain: 0.09 }); },
    error: () => { tone(220, 0.15); tone(150, 0.3, { at: 0.15 }); },
    blip: () => [880, 1320].forEach((f, i) => tone(f, 0.06, { at: i * 0.07 })),
    shake: () => { for (let i = 0; i < 4; i++) noise(0.05, { at: i * 0.07, gain: 0.08, freq: 1200 }); },
    pop: () => { noise(0.25, { gain: 0.2, freq: 800 }); tone(1200, 0.2, { type: "sine", to: 300, gain: 0.08 }); },
    lumos: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.25, { type: "sine", at: i * 0.07, gain: 0.06 })),
    nox: () => tone(392, 0.6, { type: "sine", to: 98, gain: 0.1 }),
    paper: () => { for (let i = 0; i < 3; i++) noise(0.09, { at: i * 0.08, gain: 0.05, freq: 5000 }); },
    splash: () => { noise(0.3, { gain: 0.08, freq: 700 }); tone(600, 0.15, { type: "sine", to: 1400, gain: 0.05 }); },
  };
  const play = (name) => { try { SOUNDS[name](); } catch {} };

  const soundBtn = $("sound-btn");
  const syncSound = () => {
    soundBtn.textContent = muted() ? "🔇" : "🔊";
    soundBtn.setAttribute("aria-label", muted() ? E.unmute : E.mute);
    soundBtn.title = soundBtn.getAttribute("aria-label");
    soundBtn.setAttribute("aria-pressed", String(muted()));
  };
  soundBtn.addEventListener("click", () => {
    store.set("muted", muted() ? "0" : "1");
    syncSound();
    play("blip");
  });
  syncSound();

  // ---------- state shown through render ----------
  let airplane = false;
  let panicUntil = 0;
  let sudoUntil = 0;
  let chargingUntil = 0;
  let at100 = 0;
  const later = (ms) => setTimeout(rerender, ms + 20);

  function onRender() {
    const level = getLevel();
    const theme = getTheme();
    const th = THEMES[theme];
    const t = Date.now();
    if (airplane) {
      $("card-title").textContent = `✈️ ${E.airplaneTitle}`;
      $("readout").textContent = "✈️";
      $("phrase").textContent = E.airplane;
      const hint = document.createElement("span");
      hint.className = "egg-hint";
      hint.textContent = E.airplaneHint;
      $("phrase").append(hint);
      return;
    }
    if (t < chargingUntil && level < 100) {
      root.style.setProperty("--level", level + 1);
      $("readout").textContent = th.readout(level + 1, app.lang, th);
      $("phrase").textContent = E.charging;
      return;
    }
    if (theme === "power" && level === 100) $("readout").textContent = E.over9000;
    const d = now();
    const phrase = (text) => { $("phrase").textContent = text; };
    if (isShuffled()) { /* they asked for one of the level's own phrases */ }
    else if (t < sudoUntil && theme === "terminal") phrase(E.sudo);
    else if (t < panicUntil && level === 0) phrase(E.panic);
    else if (theme === "farm" && level === 0) phrase(E.farm0);
    else if (theme === "newspaper" && level === 0) phrase(E.news0);
    else if (!showing() && level === 0 && isMondayMorning(d)) phrase(E.monday);
    else if (!showing() && level === 100 && isLateNight(d)) {
      phrase(E.lateNight.replace("{time}", d.toLocaleTimeString(app.lang, { hour: "2-digit", minute: "2-digit" })));
    } else if (!showing() && level === 100 && isFridayNight(d)) phrase(E.friday);
    const line = (text) => {
      const span = document.createElement("span");
      span.className = "egg-line";
      span.textContent = text;
      $("phrase").append(span);
    };
    if (theme === "receipt" && level === 0) line(E.change);
    if (theme === "social2005" && level === 100) line(E.orkut100);
    if (theme === "social2005" && level === 0) line(E.orkut0);
    leafletButton(theme === "medicine");
    favicon(level);
    saverTimer(level);
  }

  // ---------- favicon shows the current level ----------
  const icon = document.querySelector('link[rel="icon"]');
  let iconLevel = null;
  function favicon(level) {
    const drawing = lookIcon(level);
    const key = `${drawing?.key ?? ""}${level}`;
    if (!icon || key === iconLevel) return;
    iconLevel = key;
    const w = Math.max(1, Math.round((level / 100) * 40));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="4" y="16" width="50" height="32" rx="6" fill="#fff" stroke="#1d1d1f" stroke-width="5"/><rect x="56" y="25" width="6" height="14" rx="2" fill="#1d1d1f"/><rect x="9" y="21" width="${w}" height="22" rx="3" fill="${tierColor(level)}"/></svg>`;
    icon.href = `data:image/svg+xml,${encodeURIComponent(drawing?.svg ?? svg)}`;
  }

  // ---------- battery saver: 2 minutes idle at 5% ----------
  let saverTimeout = null;
  function saverTimer(level) {
    clearTimeout(saverTimeout);
    if (level !== 5 || showing() || airplane) { root.classList.remove("egg-saver"); return; }
    saverTimeout = setTimeout(() => {
      if (getLevel() !== 5 || showing()) return;
      root.classList.add("egg-saver");
      toast(E.saver);
      vibe(60);
    }, 120000);
  }
  const wake = () => {
    if (!root.classList.contains("egg-saver")) return;
    root.classList.remove("egg-saver");
    saverTimer(getLevel());
  };
  document.addEventListener("pointerdown", wake);
  document.addEventListener("keydown", wake);

  // ---------- pill box: the patient leaflet ----------
  let leafletBtn = null;
  function leafletButton(show) {
    if (!show && !leafletBtn) return;
    if (!leafletBtn) {
      leafletBtn = document.createElement("button");
      leafletBtn.type = "button";
      leafletBtn.className = "btn small egg-leaflet-btn";
      leafletBtn.textContent = E.leafletBtn;
      leafletBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        play("paper");
        dialog("egg-leaflet", `📄 ${E.leafletTitle}`, E.leaflet);
      });
      document.querySelector(".card").append(leafletBtn);
    }
    leafletBtn.hidden = !show;
  }

  // ---------- level changes ----------
  function onLevel(from, to) {
    if (showing() || airplane) return;
    const theme = getTheme();
    if (to === 100) {
      at100 = Date.now();
      // Charisma maxed out: the friendly self is fully on.
      if (app.meterId === "charisma") {
        confetti(["#ffd700", "#fff3b0", "#ffb3e6", "#ffffff"]);
        toast(E.cha);
        play("chime");
        vibe([20, 40, 20]);
      }
      if (theme === "power") {
        flash("egg-aura", 1800);
        play("power");
        vibe([30, 40, 60, 40, 120, 40, 240]);
      }
    }
    if (to === 0) {
      if (from !== 0 && Date.now() - at100 < 1500) {
        panicUntil = Date.now() + 4000;
        later(4000);
      }
      // Patience doesn't switch off: it blows up.
      if (app.meterId === "patience") {
        flash("egg-fuse", 900);
        toast(E.fuse);
        play("fuse");
        vibe([30, 30, 30, 30, 300]);
      } else {
        flash("egg-off", 800);
        play("powerOff");
        vibe(400);
      }
      atZero(theme);
      rerender();
    }
  }
  function atZero(theme) {
    if (theme === "desktop") xpBalloon();
    if (theme === "spooky") { flash("egg-upside", 2400); play("spooky"); }
    if (theme === "receipt") play("receipt");
  }

  // Pushing past 100% three times in a row.
  let edgeHits = [];
  function onEdge() {
    if (showing() || airplane || getLevel() !== 100) return;
    const t = Date.now();
    edgeHits = edgeHits.filter((x) => t - x < 2000);
    edgeHits.push(t);
    if (edgeHits.length >= 3) {
      edgeHits = [];
      flash("egg-overcharge", 1600);
      toast(E.overcharge);
      play("buzz");
      vibe([60, 40, 60, 40, 60]);
    }
  }

  function onTheme(from, to) {
    if (to !== "wizard") root.classList.remove("egg-lumos", "egg-nox");
    if (showing() || from === to) return;
    if (to === "pocket") { toast(E.wild); play("wild"); vibe([40, 60, 40]); }
    if (to === "cdrom") play("cd");
    if (getLevel() === 0 && (to === "desktop" || to === "spooky")) atZero(to);
  }

  // ---------- Windows XP balloon ----------
  let balloonTimer;
  function xpBalloon() {
    $("egg-balloon")?.remove();
    const b = document.createElement("div");
    b.id = "egg-balloon";
    b.className = "egg-balloon";
    b.setAttribute("role", "status");
    const close = document.createElement("button");
    close.type = "button";
    close.className = "egg-balloon-x";
    close.setAttribute("aria-label", app.ui.close);
    close.textContent = "×";
    close.addEventListener("click", (e) => { e.stopPropagation(); b.remove(); });
    const title = document.createElement("strong");
    title.textContent = `⚠️ ${E.xpTitle}`;
    const text = document.createElement("span");
    text.textContent = E.xpText;
    b.append(close, title, text);
    document.body.append(b);
    play("alert");
    clearTimeout(balloonTimer);
    balloonTimer = setTimeout(() => b.remove(), 7000);
  }

  // ---------- hidden recharge: hold the battery for 3 s ----------
  const meter = $("meter");
  let holdTimer = null;
  let holdStart = null;
  const cancelHold = () => { clearTimeout(holdTimer); holdTimer = null; };
  let taps = [];
  meter.addEventListener("pointerdown", (e) => {
    if (showing() || airplane) return;
    const t = Date.now();
    taps = [...taps.filter((x) => t - x < 5000), t];
    if (taps.length >= 20) { taps = []; burst(); }
    holdStart = { x: e.clientX, y: e.clientY };
    cancelHold();
    holdTimer = setTimeout(() => {
      holdTimer = null;
      if (getLevel() >= 100) return;
      chargingUntil = Date.now() + 2600;
      flash("egg-charging", 2600);
      play("charge");
      vibe([20, 80, 20, 80, 20, 300]);
      rerender();
      later(2600);
    }, 3000);
  });
  meter.addEventListener("pointermove", (e) => {
    if (holdTimer && holdStart && Math.hypot(e.clientX - holdStart.x, e.clientY - holdStart.y) > 12) cancelHold();
  });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) meter.addEventListener(ev, cancelHold);
  meter.addEventListener("contextmenu", (e) => e.preventDefault());

  // ---------- airplane mode: Konami code (keys or swipes) ----------
  function toggleAirplane() {
    airplane = !airplane;
    root.classList.toggle("egg-airplane", airplane);
    play("chime");
    vibe(airplane ? [30, 60, 30] : 30);
    rerender();
  }
  let keys = [];
  let typed = "";
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    // sudo, in the terminal theme (also typed in the message field)
    if (key.length === 1) {
      typed = (typed + key).slice(-5);
      if (getTheme() === "wizard" && !showing() && (typed.endsWith("lumos") || typed.endsWith("nox"))) {
        const lumos = typed.endsWith("lumos");
        typed = "";
        root.classList.toggle("egg-lumos", lumos);
        root.classList.toggle("egg-nox", !lumos);
        play(lumos ? "lumos" : "nox");
        vibe(40);
      }
      if (typed.endsWith("sudo") && getTheme() === "terminal" && !showing()) {
        typed = "";
        sudoUntil = Date.now() + 4000;
        play("error");
        vibe(120);
        rerender();
        later(4000);
      }
    }
    if (e.target.closest?.("input")) return;
    if (key === "Escape" && airplane) { toggleAirplane(); return; }
    keys = [...keys, key].slice(-KONAMI.length);
    if (!showing() && keys.join() === KONAMI.join()) { keys = []; toggleAirplane(); }
  });
  let swipes = [];
  let touch = null;
  document.addEventListener("touchstart", (e) => {
    touch = e.touches.length === 1 && !e.target.closest("#meter") ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null;
  }, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (!touch || showing()) return;
    const dx = e.changedTouches[0].clientX - touch.x;
    const dy = e.changedTouches[0].clientY - touch.y;
    if (Date.now() - touch.t > 700 || Math.max(Math.abs(dx), Math.abs(dy)) < 40) return;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : (dy > 0 ? "ArrowDown" : "ArrowUp");
    swipes = [...swipes, dir].slice(-SWIPES.length);
    if (swipes.join() === SWIPES.join()) { swipes = []; toggleAirplane(); }
  }, { passive: true });
  $("readout").addEventListener("click", (e) => {
    if (!airplane || showing()) return;
    e.stopPropagation();
    toggleAirplane();
  });

  // ---------- developer mode: 7 taps on the title ----------
  let titleTaps = [];
  $("card-title").addEventListener("click", () => {
    if (showing()) return;
    const t = Date.now();
    titleTaps = [...titleTaps.filter((x) => t - x < 3000), t];
    if (titleTaps.length >= 7) { titleTaps = []; devMode(); }
  });
  function devMode() {
    const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    const values = { n: rnd(1, 6), e: rnd(12, 60), p: rnd(1, 4), m: rnd(18, 55) };
    dialog("egg-dev", `🛠️ ${E.devTitle}`, E.dev.map((line) => line.replace(/\{(\w)\}/g, (_, k) => values[k])));
    toast(E.devToast);
    play("blip");
    vibe([20, 40, 20]);
  }
  function dialog(id, title, lines) {
    $("egg-dev")?.remove();
    $("egg-leaflet")?.remove();
    const box = document.createElement("div");
    box.id = id;
    box.className = `egg-dev ${id}`;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", title);
    const h = document.createElement("strong");
    h.textContent = title;
    const ul = document.createElement("ul");
    for (const line of lines) {
      const li = document.createElement("li");
      li.textContent = line;
      ul.append(li);
    }
    const close = document.createElement("button");
    close.type = "button";
    close.className = "btn small";
    close.textContent = app.ui.close;
    const dismiss = () => { box.remove(); document.removeEventListener("keydown", onEsc); };
    const onEsc = (e) => { if (e.key === "Escape") dismiss(); };
    close.addEventListener("click", (e) => { e.stopPropagation(); dismiss(); });
    document.addEventListener("keydown", onEsc);
    box.append(h, ul, close);
    document.body.append(box);
    close.focus();
  }

  // ---------- shake the phone: random level ----------
  // Not on iPhone/iPad: Safari would ask for motion permission first, and a
  // prompt out of nowhere would give the secret away.
  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (typeof DeviceMotionEvent !== "undefined" && !isIos) {
    let spikes = [];
    let lastShake = 0;
    window.addEventListener("devicemotion", (e) => {
      const a = e.accelerationIncludingGravity;
      if (!a || showing() || airplane) return;
      if (Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0) < 25) return;
      const t = Date.now();
      spikes = [...spikes.filter((x) => t - x < 700), t];
      if (spikes.length < 2 || t - lastShake < 1500) return;
      spikes = [];
      lastShake = t;
      const options = LEVELS.filter((l) => l !== getLevel());
      flash("egg-shake", 600);
      play("shake");
      vibe(80);
      setLevel(options[Math.floor(Math.random() * options.length)]);
    });
  }

  // ---------- 20 fast taps: the battery bursts into confetti ----------
  function burst() {
    confetti(["#e5383b", "#f2c230", "#2fbf4a", "#3a86ff", "#ff6fb5", "#ffffff"]);
    toast(E.pop);
    play("pop");
    vibe([80, 30, 30]);
  }
  function confetti(colors) {
    const r = meter.querySelector(root.dataset.look ? ".drawing" : ".battery").getBoundingClientRect();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still) {
      for (let i = 0; i < 40; i++) {
        const c = document.createElement("i");
        c.className = "egg-confetti";
        c.style.left = `${r.left + r.width / 2}px`;
        c.style.top = `${r.top + r.height / 2}px`;
        c.style.background = colors[i % colors.length];
        document.body.append(c);
        const a = Math.random() * Math.PI * 2;
        const d = 80 + Math.random() * 180;
        c.animate([
          { transform: "translate(0, 0) rotate(0)", opacity: 1 },
          { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 120}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
        ], { duration: 1100 + Math.random() * 500, easing: "cubic-bezier(.2,.7,.4,1)" }).onfinish = () => c.remove();
      }
      flash("egg-burst", 500);
    }
  }

  // ---------- aquarium: fish you can scare away; at 0% only a bubble ----------
  const tank = document.createElement("div");
  tank.className = "egg-tank";
  tank.setAttribute("aria-hidden", "true");
  for (const [cls, emoji] of [["egg-fish a", "🐟"], ["egg-fish b", "🐠"]]) {
    const f = document.createElement("span");
    f.className = cls;
    f.textContent = emoji;
    f.addEventListener("click", (e) => {
      e.stopPropagation();
      if (f.classList.contains("flee")) return;
      f.classList.add("flee");
      play("splash");
      setTimeout(() => f.classList.remove("flee"), 2500);
    });
    tank.append(f);
  }
  document.body.prepend(tank);

  // ---------- leaving the tab at 0% ----------
  let hiddenAt = 0;
  let title = document.title;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      hiddenAt = Date.now();
      title = document.title;
      if (getLevel() === 0 && !showing()) document.title = E.sneakOut;
      return;
    }
    document.title = title;
    const hours = Math.floor((Date.now() - hiddenAt) / 3600000);
    if (hiddenAt && hours >= 1 && !showing()) {
      const t = new Intl.NumberFormat(app.lang, { style: "unit", unit: "hour", unitDisplay: "long" }).format(hours);
      toast(E.away.replace("{t}", t));
    }
  });

  // ---------- copying the phrase signs it ----------
  document.addEventListener("copy", (e) => {
    const sel = getSelection();
    const text = sel?.toString().trim();
    if (!text || !sel.anchorNode || !$("phrase").contains(sel.anchorNode)) return;
    e.clipboardData.setData("text/plain", `${text}\n${E.signature}`);
    e.preventDefault();
  });

  // ---------- a word for whoever opens the developer tools ----------
  console.log(`%c${E.console.replace("{repo}", REPO)}`, "font: 700 14px/1.5 sans-serif; color: #2fbf4a;");

  // ---------- a shared "help" gets a joke ----------
  const shared = new URLSearchParams(location.search);
  if (shared.has("s") && SOS.test(shared.get("m") ?? "")) {
    const joke = document.createElement("span");
    joke.className = "egg-sos";
    joke.textContent = E.sos;
    $("shared-banner").append(joke);
  }

  // ---------- banners: World Introvert Day, the site's birthday ----------
  const age = birthdayAge(now());
  const bannerText = isIntrovertDay(now()) ? E.introvertDay
    : age > 0 ? E.birthday[new Intl.PluralRules(app.lang).select(age) === "one" ? "one" : "other"].replace("{n}", age) : null;
  if (bannerText) {
    const banner = document.createElement("p");
    banner.className = "egg-banner";
    banner.textContent = bannerText;
    document.querySelector(".stage").prepend(banner);
  }

  return { onRender, onLevel, onEdge, onTheme };
}
