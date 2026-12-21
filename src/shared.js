// Shared by the build (Node) and the browser (served as /assets/shared.js).

export const LEVELS = [100, 75, 50, 25, 5, 0];
export const DEFAULT_LEVEL = 75;
export const LANGS = ["pt", "en", "es", "fr", "de", "it"];
export const DEFAULT_LANG = "en";
export const DEFAULT_THEME = "classic";

// Tier of a level, used for colors: full, good, mid, low, critical, empty.
export const tier = (level) =>
  ({ 100: "full", 75: "good", 50: "mid", 25: "low", 5: "critical", 0: "empty" })[level];

const POWER = { 100: 9001, 75: 5000, 50: 1200, 25: 300, 5: 8, 0: 0 };

const fmt = (lang, n) => new Intl.NumberFormat(lang).format(n);

// Readouts and headers use only plain glyphs, so the share-image fonts can draw them;
// decorative symbols live in CSS.
// Each theme: localized name (falls back to en), font for the share image,
// palette for the share image, and how the big readout and header look.
// Every theme is an original parody of a genre or era: no logos, characters or
// names that belong to someone else.
export const THEMES = {
  classic: {
    name: { pt: "Clássico", en: "Classic", es: "Clásico", fr: "Classique", de: "Klassisch", it: "Classico" },
    font: "Nunito",
    og: { bg: "#f4f1ea", card: "#ffffff", ink: "#1d1d1f", border: "#1d1d1f", accent: "#1d1d1f", radius: 36 },
    readout: (level) => `${level}%`,
    header: (t) => t.siteName,
  },
  cherry: {
    name: { pt: "Cereja", en: "Cherry", es: "Cereza", fr: "Cerise", de: "Kirsche", it: "Ciliegia" },
    font: "Fredoka",
    og: { bg: "#ffd6e0", card: "#fff5f7", ink: "#8a0f2e", border: "#d7194a", accent: "#d7194a", radius: 48 },
    readout: (level) => `${level}%`,
    header: (t) => t.siteName,
  },
  pocket: {
    name: { pt: "Batalha de Bolso", en: "Pocket Battle", es: "Batalla de Bolsillo", fr: "Combat de Poche", de: "Taschenkampf", it: "Battaglia Tascabile" },
    font: "Press Start 2P",
    og: { bg: "#e8f0d8", card: "#f8f8f0", ink: "#303030", border: "#303030", accent: "#303030", radius: 18 },
    readout: (level) => `HP ${level}/100`,
    header: (t, level) => `${t.siteName.toUpperCase()} Lv${level}`,
  },
  desktop: {
    name: { en: "Desktop 2001" },
    font: "Nunito",
    og: { bg: "#3a6ea5", card: "#ece9d8", ink: "#000000", border: "#0a246a", accent: "#0a58ca", radius: 10, titlebar: true },
    readout: (level) => `${level}%`,
    header: (t) => `${t.fileName}.exe`,
  },
  power: {
    name: { pt: "Nível de Poder", en: "Power Level", es: "Nivel de Poder", fr: "Niveau de Puissance", de: "Kampfkraft", it: "Livello di Potenza" },
    font: "Anton",
    og: { bg: "#06130a", card: "#0b2a12", ink: "#7dff8a", border: "#36ff5a", accent: "#36ff5a", radius: 120 },
    readout: (level, lang) => fmt(lang, POWER[level]),
    header: (t, level, lang, theme) => theme.name[lang] ?? theme.name.en,
  },
  ninja: {
    name: { en: "Ninja" },
    font: "Bangers",
    og: { bg: "#1b1f3a", card: "#2a2f55", ink: "#ffffff", border: "#ff7a1a", accent: "#ff7a1a", radius: 14 },
    readout: (level) => `${level}% CHAKRA`,
    header: (t) => t.siteName,
  },
  magical: {
    name: { pt: "Garota Mágica", en: "Magical Girl", es: "Chica Mágica", it: "Maghetta" },
    font: "Fredoka",
    og: { bg: "#c9b6ff", card: "#fff0fb", ink: "#6a2c91", border: "#ff7ac8", accent: "#ff4fb4", radius: 60 },
    readout: (level) => `${level}%`,
    header: (t) => t.siteName,
  },
  mecha: {
    name: { en: "Mecha" },
    font: "Anton",
    og: { bg: "#120d0d", card: "#1d1414", ink: "#ff8c1a", border: "#ff3b1a", accent: "#ff8c1a", radius: 0 },
    readout: (level) => `SYNC ${level}%`,
    header: (t) => `${t.siteName.toUpperCase()} // STATUS`,
  },
  pirate: {
    name: { pt: "Procurado", en: "Wanted", es: "Se Busca", fr: "Avis de Recherche", de: "Gesucht", it: "Ricercato" },
    font: "Pirata One",
    og: { bg: "#3b2414", card: "#e9d3a6", ink: "#3b2414", border: "#3b2414", accent: "#7a1f12", radius: 4 },
    readout: (level, lang) => `$ ${fmt(lang, level * 10_000_000)}`,
    header: (t, level, lang, theme) => (theme.name[lang] ?? theme.name.en).toUpperCase(),
  },
  terminal: {
    name: { en: "Terminal" },
    font: "VT323",
    og: { bg: "#000000", card: "#030803", ink: "#33ff66", border: "#33ff66", accent: "#33ff66", radius: 6 },
    readout: (level) => `[${"#".repeat(level / 10 | 0).padEnd(10, ".")}] ${level}%`,
    header: () => "user@social:~$ battery --status",
  },
};

export const THEME_IDS = Object.keys(THEMES);

export const themeName = (id, lang) => THEMES[id].name[lang] ?? THEMES[id].name.en;

// Tier colors for the bar; themes may override in CSS (web) — the share image uses these.
export const TIER_COLORS = {
  full: "#2fbf4a", good: "#7ccf3a", mid: "#f2c230", low: "#f28a30", critical: "#e5383b", empty: "#9a9a9a",
};
