// Share images (1200×630 PNG) rendered with satori (layout → SVG) and resvg (SVG → PNG).
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";
import { lookSvg } from "../src/assets/looks.js";
import { BATTERY, THEMES, TIER_COLORS, tier } from "../src/shared.js";
import { FONTS, fontFile } from "./fonts.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FONT_DATA = await Promise.all(
  FONTS.flatMap(({ pkg, family, weights }) =>
    weights.map(async (weight) => ({ name: family, weight, style: "normal", data: await readFile(join(ROOT, fontFile(pkg, weight, "woff"))) })),
  ),
);

const h = (type, style, ...children) => ({ type, props: { style: { display: "flex", ...style }, children: children.flat().filter((c) => c != null) } });

// Themes whose bar is a single color instead of the green→red scale.
const MONO = new Set(["power", "mecha", "terminal", "pocket"]);
const pocketColor = (level) => (level > 50 ? "#30c048" : level > 20 ? "#f8b800" : "#f83800");

// No phrase in the image: a level has several, and the link's title shows the one shared.
export async function renderOg({ lang, theme, level, look, t }) {
  const th = THEMES[theme];
  const o = th.og;
  const fill = o.fill ?? (theme === "pocket" ? pocketColor(level) : MONO.has(theme) ? o.accent : TIER_COLORS[tier(level)]);
  const pixel = theme === "pocket";
  const big = theme === "cdrom" ? 76 : { "Press Start 2P": 56, VT323: 120, Anton: 110, Bangers: 110, "Pirata One": 92, Orbitron: 92, Audiowide: 96 }[th.font] ?? 104;
  const headSize = pixel ? 26 : th.font === "VT323" ? 52 : theme === "pirate" ? 84 : theme === "wizard" || theme === "newspaper" ? 64 : 42;
  const header = th.header(t, level, lang, th);

  const drawing = look !== BATTERY
    ? { type: "img", props: { width: 560, height: 280, src: `data:image/svg+xml;base64,${Buffer.from(lookSvg(look, level, { ink: o.ink, fill, hot: o.fill ?? TIER_COLORS.critical, paper: o.card })).toString("base64")}` } }
    : null;
  const battery = drawing ?? h("div", { alignItems: "center" },
    h("div", {
      width: 760, height: 210, border: `${pixel ? 8 : 10}px ${theme === "receipt" ? "dashed" : "solid"} ${o.frame ?? o.border}`, borderRadius: Math.min(o.radius, 28),
      padding: 10, backgroundColor: theme === "terminal" ? "#000" : "transparent",
    },
      h("div", { width: `${Math.max(level, 2)}%`, height: "100%", backgroundColor: fill, borderRadius: Math.min(o.radius, 16) }),
    ),
    h("div", { width: 28, height: 84, backgroundColor: o.frame ?? o.border, borderRadius: "0 10px 10px 0" }),
  );

  const win95 = o.titlebar === "95";
  const titlebar = o.titlebar
    ? [h("div", {
        width: "100%", height: 64, padding: "0 20px", alignItems: "center", justifyContent: "space-between",
        backgroundImage: win95 ? "linear-gradient(90deg, #000080 0%, #1084d0 100%)" : "linear-gradient(180deg, #3d95ff 0%, #0a58ca 45%, #0842a8 100%)", color: "#fff",
        fontSize: 30, fontWeight: 800, fontFamily: "Nunito", borderRadius: win95 ? 0 : "8px 8px 0 0",
      }, header, h("div", {
        width: 44, height: 44, alignItems: "center", justifyContent: "center", fontSize: 30,
        ...(win95 ? { backgroundColor: "#c0c0c0", color: "#000", border: "3px solid", borderColor: "#fff #404040 #404040 #fff" }
          : { backgroundColor: "#e0522a", color: "#fff", border: "3px solid #fff", borderRadius: 8 }),
      }, "×"))]
    : [];
  // Pill box: a colored band on top; red stripe when low, black when empty.
  const band = (color, height) => h("div", { width: "100%", height, flexShrink: 0, backgroundColor: color });
  const stripeTop = o.stripe ? [band(o.accent, 36)] : [];
  const stripeBottom = o.stripe && level <= 25 ? [band(level === 0 ? "#111" : o.accent, 44)] : [];

  const card = h("div", {
    flexDirection: "column", alignItems: "center", justifyContent: "center", width: 1080, height: 540,
    backgroundColor: o.card, border: `${theme === "pirate" ? 14 : 6}px solid ${o.border}`, borderRadius: o.radius > 100 ? 60 : o.radius,
    color: o.ink, fontFamily: th.font, overflow: "hidden",
    boxShadow: theme === "mecha" ? `0 0 0 6px ${o.accent}` : ["power", "terminal", "spooky", "synth"].includes(theme) ? `0 0 60px ${o.border}` : "none",
  },
    ...titlebar, ...stripeTop,
    h("div", { flexDirection: "column", alignItems: "center", justifyContent: "center", flexGrow: 1, gap: 22, padding: "10px 40px" },
      o.titlebar ? null : h("div", { fontSize: headSize, fontWeight: 800, color: o.accent, letterSpacing: theme === "mecha" ? 6 : 0, textShadow: theme === "spooky" || theme === "synth" ? `0 0 24px ${o.accent}` : "none" }, header),
      battery,
      h("div", { fontSize: big, fontWeight: 900, lineHeight: 1, fontFamily: theme === "wizard" ? "Playfair Display" : th.font, color: theme === "pirate" ? o.accent : o.ink }, th.readout(level, lang, th)),
    ),
    ...stripeBottom,
  );

  const root = h("div", {
    width: 1200, height: 630, alignItems: "center", justifyContent: "center", backgroundColor: o.bg,
    backgroundImage: o.bgImage ? o.bgImage : theme === "desktop" ? "linear-gradient(180deg, #4f8fd6 0%, #9cc7f0 55%, #5aa832 56%, #3d8a22 100%)"
      : theme === "magical" ? "linear-gradient(135deg, #ffb3e6 0%, #c9b6ff 50%, #9ee7ff 100%)"
      : theme === "mecha" ? "repeating-linear-gradient(45deg, #120d0d 0px, #120d0d 40px, #2a1a10 40px, #2a1a10 80px)"
      : "none",
  }, card);

  const svg = await satori(root, { width: 1200, height: 630, fonts: FONT_DATA });
  return new Resvg(svg, { fitTo: { mode: "width", value: 1200 } }).render().asPng();
}
