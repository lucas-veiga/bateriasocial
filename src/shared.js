// Shared by the build (Node) and the browser (served as /assets/shared.js).

export const LEVELS = [100, 75, 50, 25, 5, 0];
export const DEFAULT_LEVEL = 75;
export const LANGS = ["pt", "en", "es", "fr", "de", "it"];
export const DEFAULT_LANG = "en";
export const DEFAULT_THEME = "classic";

// What is being measured. The social battery is the original: its texts are the
// top level of each language file and its pages have no slug (/pt/40/). The others
// live under a localized slug (/pt/paciencia/40/) with texts in t.meters[id].
export const METERS = ["social", "patience", "charisma"];
export const DEFAULT_METER = "social";
export const METER_INFO = {
  social: { emoji: "🔋", cli: "battery" },
  patience: { emoji: "⏳", cli: "patience" },
  charisma: { emoji: "✨", cli: "charisma" },
};
// How a meter is drawn, the first being the default. The battery is styled by each theme
// in CSS; every other one is a drawing in src/assets/looks.js.
export const BATTERY = "battery";
export const LOOKS = { social: [BATTERY, "cocoon"], patience: ["fuse", "thermometer", "cooker"], charisma: ["face", "mask"] };
// File name of a share image: 25.png, cocoon-25.png, patience-25.png, patience-cooker-25.png.
export const ogName = (level, meter = DEFAULT_METER, look = LOOKS[meter][0]) =>
  `${[...(meter === DEFAULT_METER ? [] : [meter]), ...(look === LOOKS[meter][0] ? [] : [look]), level].join("-")}.png`;
export const meterSlug = (t, meter) => (meter === DEFAULT_METER ? null : t.meters[meter].slug);
// Each level has a few phrases; the first is the one in the page's title and in links
// without ?p=. The page draws one at random and shared links carry its number.
export const phraseIndex = (t, level, p) => (/^\d$/.test(p ?? "") && Number(p) < t.levels[level].length ? Number(p) : 0);
// A language's texts for one meter, in the shape of the social battery's (siteName
// becomes the meter's name). meterId says which meter it is.
export function meterText(t, meter = DEFAULT_METER) {
  if (meter === DEFAULT_METER) return { ...t, meterId: meter };
  const m = t.meters[meter];
  return {
    ...t, siteName: m.name, fileName: m.fileName, h1: m.h1, title: m.title, description: m.description,
    levelTitle: m.levelTitle, levels: m.levels, about: m.about, faq: m.faq,
    ui: { ...t.ui, meter: m.meter, sharedWithYou: m.sharedWithYou }, eggs: { ...t.eggs, ...m.eggs }, meterId: meter,
  };
}
const isSocial = (t) => (t.meterId ?? DEFAULT_METER) === DEFAULT_METER;

// Tier of a level, used for colors: full, good, mid, low, critical, empty.
export const tier = (level) =>
  ({ 100: "full", 75: "good", 50: "mid", 25: "low", 5: "critical", 0: "empty" })[level];

const POWER = { 100: 9001, 75: 5000, 50: 1200, 25: 300, 5: 8, 0: 0 };

const fmt = (lang, n) => new Intl.NumberFormat(lang).format(n);
const word = (theme, lang) => theme.words[lang] ?? theme.words.en;

// Readouts and headers use only plain glyphs, so the share-image fonts can draw them;
// decorative symbols live in CSS.
// Each theme: localized name (falls back to en), font for the share image,
// palette for the share image, and how the big readout and header look.
// Optional: og.frame (battery outline color),
// bodyFont (share image text under the header), words (localized
// strings for header/readout), og.fill (single bar color), og.bgImage, og.titlebar.
// Themes may name the franchise or brand they pay tribute to, but every look is
// made here in CSS: no official logos, images, sprites or ripped assets. Names and
// trademarks belong to their owners (see the disclaimer in the README).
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
    name: { en: "Pokemão" },
    font: "Press Start 2P",
    og: { bg: "#e8f0d8", card: "#f8f8f0", ink: "#303030", border: "#303030", accent: "#303030", radius: 18 },
    readout: (level) => `HP ${level}/100`,
    header: (t, level) => `${t.siteName.toUpperCase()} Lv${level}`,
  },
  desktop: {
    name: { en: "Windows XP" },
    font: "Nunito",
    og: { bg: "#3a6ea5", card: "#ece9d8", ink: "#000000", border: "#0a246a", accent: "#0a58ca", radius: 10, titlebar: true },
    readout: (level) => `${level}%`,
    header: (t) => `${t.fileName}.exe`,
  },
  power: {
    name: { en: "Dragon Ball" },
    words: { pt: "Nível de Poder", en: "Power Level", es: "Nivel de Poder", fr: "Niveau de Puissance", de: "Kampfkraft", it: "Livello di Potenza" },
    font: "Anton",
    og: { bg: "#06130a", card: "#0b2a12", ink: "#7dff8a", border: "#36ff5a", accent: "#36ff5a", radius: 120 },
    readout: (level, lang) => fmt(lang, POWER[level]),
    header: (t, level, lang, theme) => word(theme, lang),
  },
  ninja: {
    name: { en: "Naruto" },
    font: "Bangers",
    og: { bg: "#1b1f3a", card: "#2a2f55", ink: "#ffffff", border: "#ff7a1a", accent: "#ff7a1a", radius: 14 },
    readout: (level) => `${level}% CHAKRA`,
    header: (t) => t.siteName,
  },
  magical: {
    name: { en: "Sailor Moon" },
    font: "Fredoka",
    og: { bg: "#c9b6ff", card: "#fff0fb", ink: "#6a2c91", border: "#ff7ac8", accent: "#ff4fb4", radius: 60 },
    readout: (level) => `${level}%`,
    header: (t) => t.siteName,
  },
  mecha: {
    name: { en: "Evangelion" },
    font: "Anton",
    og: { bg: "#120d0d", card: "#1d1414", ink: "#ff8c1a", border: "#ff3b1a", accent: "#ff8c1a", radius: 0 },
    readout: (level) => `SYNC ${level}%`,
    header: (t) => `${t.siteName.toUpperCase()} // STATUS`,
  },
  pirate: {
    name: { en: "One Piece" },
    words: { pt: "Procurado", en: "Wanted", es: "Se Busca", fr: "Avis de Recherche", de: "Gesucht", it: "Ricercato" },
    font: "Pirata One",
    og: { bg: "#3b2414", card: "#e9d3a6", ink: "#3b2414", border: "#3b2414", accent: "#7a1f12", radius: 4 },
    readout: (level, lang) => `$ ${fmt(lang, level * 10_000_000)}`,
    header: (t, level, lang, theme) => word(theme, lang).toUpperCase(),
  },
  terminal: {
    name: { en: "Terminal" },
    font: "VT323",
    og: { bg: "#000000", card: "#030803", ink: "#33ff66", border: "#33ff66", accent: "#33ff66", radius: 6 },
    readout: (level) => `[${"#".repeat(level / 10 | 0).padEnd(10, ".")}] ${level}%`,
    header: (t) => `user@social:~$ ${METER_INFO[t.meterId ?? DEFAULT_METER].cli} --status`,
  },
  synth: {
    name: { pt: "Retrô Synth", en: "Retro Synth", es: "Retro Synth", fr: "Rétro Synth", de: "Retro-Synth", it: "Retro Synth" },
    font: "Audiowide",
    og: { bg: "#1a0b2e", card: "#2b1055", ink: "#ffe6ff", border: "#ff2fd6", accent: "#29f0ff", radius: 16, fill: "#ff2fd6",
      bgImage: "linear-gradient(180deg, #1a0b2e 0%, #4a1466 40%, #ff2fd6 75%, #ffb84d 100%)" },
    readout: (level) => `${level}%`,
    header: (t) => t.siteName.toUpperCase(),
  },
  cyberpunk: {
    name: { en: "Cyberpunk" },
    font: "Orbitron",
    og: { bg: "#0d0d12", card: "#fcee0a", ink: "#0d0d12", border: "#00f0ff", accent: "#ff003c", radius: 0, fill: "#ff003c",
      bgImage: "repeating-linear-gradient(0deg, #0d0d12 0px, #0d0d12 6px, #00f0ff22 6px, #00f0ff22 7px)" },
    readout: (level) => `${level}%`,
    header: (t) => `SYS://${t.fileName.toUpperCase()}`,
  },
  rpg: {
    name: { pt: "Ficha de RPG", en: "RPG Sheet", es: "Hoja de Personaje", fr: "Fiche de Perso", de: "Charakterbogen", it: "Scheda del Personaggio" },
    font: "Cinzel", bodyFont: "Libre Baskerville",
    words: { pt: "Carisma", en: "Charisma", es: "Carisma", fr: "Charisme", de: "Charisma", it: "Carisma" },
    og: { bg: "#5a3a22", card: "#f1e4c8", ink: "#3a2614", border: "#3a2614", accent: "#8b1a1a", radius: 8, fill: "#8b1a1a" },
    readout: (level) => `${level}/100`,
    header: (t, level, lang, theme) => (isSocial(t) ? `${word(theme, lang)} · ${t.siteName}` : t.siteName),
  },
  newspaper: {
    name: { pt: "Jornal Impresso", en: "Newspaper", es: "Periódico", fr: "Journal", de: "Zeitung", it: "Giornale" },
    font: "Playfair Display", bodyFont: "Libre Baskerville",
    words: { pt: "Diário Social", en: "The Social Times", es: "El Diario Social", fr: "Le Quotidien Social", de: "Soziale Rundschau", it: "Il Corriere Sociale" },
    og: { bg: "#d9d4c7", card: "#f4f1e8", ink: "#111111", border: "#111111", accent: "#111111", radius: 0, fill: "#111111" },
    readout: (level) => `${level}%`,
    header: (t, level, lang, theme) => word(theme, lang),
  },
  wizard: {
    name: { pt: "Harry Potter (Profeta Diário)", en: "Harry Potter (Daily Prophet)", es: "Harry Potter (El Profeta)", fr: "Harry Potter (Gazette du sorcier)", de: "Harry Potter (Tagesprophet)", it: "Harry Potter (La Gazzetta del Profeta)" },
    font: "UnifrakturMaguntia", bodyFont: "Libre Baskerville",
    words: { pt: "O Profeta Diário", en: "The Daily Prophet", es: "El Profeta", fr: "La Gazette du sorcier", de: "Der Tagesprophet", it: "La Gazzetta del Profeta" },
    og: { bg: "#3b2f22", card: "#e8dcc0", ink: "#2b2118", border: "#2b2118", accent: "#2b2118", radius: 2, fill: "#6b4a2b" },
    readout: (level) => `${level}%`,
    header: (t, level, lang, theme) => word(theme, lang),
  },
  spooky: {
    name: { en: "Stranger Things" },
    font: "Libre Baskerville",
    og: { bg: "#050505", card: "#0a0a0a", ink: "#ff2a1a", border: "#ff2a1a", accent: "#ff2a1a", radius: 0, fill: "#ff2a1a" },
    readout: (level) => `${level}%`,
    header: (t) => t.siteName.toUpperCase(),
  },
  social2005: {
    name: { en: "Orkut" },
    font: "Nunito",
    og: { bg: "#d4dded", card: "#ffffff", ink: "#333333", border: "#a5bedb", accent: "#e3007a", radius: 10 },
    readout: (level) => `${level}%`,
    header: (t) => t.siteName.toLowerCase(),
  },
  cdrom: {
    name: { en: "CD-ROM 1997" },
    font: "Comic Neue",
    words: { pt: "Instalando", en: "Installing", es: "Instalando", fr: "Installation", de: "Installiere", it: "Installazione" },
    og: { bg: "#008080", card: "#c0c0c0", ink: "#000000", border: "#000000", accent: "#000080", radius: 0, fill: "#000080", titlebar: "95" },
    readout: (level, lang, theme) => `${word(theme, lang)}... ${level}%`,
    header: () => "SETUP.EXE",
  },
  medicine: {
    name: { pt: "Caixa de Remédio", en: "Pill Box", es: "Caja de Remedio", fr: "Boîte de Médicaments", de: "Medikamentenschachtel", it: "Scatola di Medicine" },
    font: "Nunito",
    og: { bg: "#dfe9ef", card: "#ffffff", ink: "#1b2a4a", border: "#1b2a4a", accent: "#e30613", radius: 6, stripe: true },
    readout: (level) => `${level} mg`,
    header: (t) => t.siteName.toUpperCase(),
  },
  receipt: {
    name: { pt: "Nota Fiscal", en: "Receipt", es: "Ticket", fr: "Ticket de Caisse", de: "Kassenbon", it: "Scontrino" },
    font: "Courier Prime",
    words: { pt: "CUPOM NÃO FISCAL", en: "NOT A REAL RECEIPT", es: "TICKET NO FISCAL", fr: "TICKET NON FISCAL", de: "KEIN ECHTER BELEG", it: "SCONTRINO NON FISCALE" },
    og: { bg: "#8a8a8a", card: "#fbfbf7", ink: "#222222", border: "#fbfbf7", frame: "#222222", accent: "#222222", radius: 0, fill: "#222222" },
    readout: (level) => `TOTAL ${level}%`,
    header: (t, level, lang, theme) => word(theme, lang),
  },
  aquarium: {
    name: { pt: "Aquário", en: "Aquarium", es: "Acuario", fr: "Aquarium", de: "Aquarium", it: "Acquario" },
    font: "Fredoka",
    og: { bg: "#0b5c8a", card: "#d9f4fb", ink: "#063a57", border: "#ffffff", accent: "#ff8c42", radius: 40, fill: "#2aa7e0",
      bgImage: "linear-gradient(180deg, #3bb6e6 0%, #0b5c8a 60%, #063a57 100%)" },
    readout: (level) => `${level}%`,
    header: (t) => t.siteName,
  },
  farm: {
    name: { en: "Stardew Valley" },
    font: "VT323",
    words: { pt: "Energia", en: "Energy", es: "Energía", fr: "Énergie", de: "Energie", it: "Energia" },
    og: { bg: "#5d9a35", card: "#fbe3ad", ink: "#5b2b0a", border: "#8e3f0b", frame: "#5b2b0a", accent: "#8e3f0b", radius: 10,
      bgImage: "linear-gradient(180deg, #8fd3f2 0%, #bfe7f7 38%, #6fb03f 39%, #4f8a2b 100%)" },
    readout: (level) => `${level}/100`,
    header: (t, level, lang, theme) => (isSocial(t) ? `${word(theme, lang)} · ${t.siteName}` : t.siteName),
  },
};

export const THEME_IDS = Object.keys(THEMES);

// A shared message that only asks for help ("socorro", "help"…) gets a joke:
// in the page (src/assets/eggs.js) and in the link preview (src/worker/index.js).
export const SOS = /^\s*(help|socorro|ajuda|ayuda|aide|au secours|hilfe|aiuto|sos)\s*!*\s*$/i;

export const themeName = (id, lang) => THEMES[id].name[lang] ?? THEMES[id].name.en;

// Tier colors for the bar; themes may override in CSS (web) — the share image uses these.
export const TIER_COLORS = {
  full: "#2fbf4a", good: "#7ccf3a", mid: "#f2c230", low: "#f28a30", critical: "#e5383b", empty: "#9a9a9a",
};
