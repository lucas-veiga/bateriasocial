// Share images (1200×630 PNG) rendered with satori (layout → SVG) and resvg (SVG → PNG).
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";
import { THEMES, TIER_COLORS, tier } from "../src/shared.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const font = async (pkg, name, weight) => ({
  name, weight, style: "normal",
  data: await readFile(join(ROOT, `node_modules/@fontsource/${pkg}/files/${pkg}-latin-${weight}-normal.woff`)),
});
const FONTS = await Promise.all([
  font("nunito", "Nunito", 400), font("nunito", "Nunito", 800), font("nunito", "Nunito", 900),
  font("fredoka", "Fredoka", 600), font("press-start-2p", "Press Start 2P", 400), font("vt323", "VT323", 400),
  font("bangers", "Bangers", 400), font("anton", "Anton", 400), font("pirata-one", "Pirata One", 400),
]);

const h = (type, style, ...children) => ({ type, props: { style: { display: "flex", ...style }, children: children.flat().filter((c) => c != null) } });

// Themes whose bar is a single color instead of the green→red scale.
const MONO = new Set(["power", "mecha", "terminal", "pocket"]);
const pocketColor = (level) => (level > 50 ? "#30c048" : level > 20 ? "#f8b800" : "#f83800");

export async function renderOg({ lang, theme, level, t }) {
  const th = THEMES[theme];
  const o = th.og;
  const fill = theme === "pocket" ? pocketColor(level) : MONO.has(theme) ? o.accent : TIER_COLORS[tier(level)];
  const pixel = theme === "pocket";
  const big = { "Press Start 2P": 56, VT323: 120, Anton: 110, Bangers: 110, "Pirata One": 92 }[th.font] ?? 104;
  const headSize = pixel ? 26 : th.font === "VT323" ? 52 : theme === "pirate" ? 84 : 42;
  const phraseSize = pixel ? 22 : th.font === "VT323" ? 48 : 38;
  const header = th.header(t, level, lang, th);

  const battery = h("div", { alignItems: "center" },
    h("div", {
      width: 700, height: 150, border: `${pixel ? 8 : 10}px solid ${o.border}`, borderRadius: Math.min(o.radius, 28),
      padding: 10, backgroundColor: theme === "terminal" ? "#000" : "transparent",
    },
      h("div", { width: `${Math.max(level, 2)}%`, height: "100%", backgroundColor: fill, borderRadius: Math.min(o.radius, 16) }),
    ),
    h("div", { width: 26, height: 64, backgroundColor: o.border, borderRadius: "0 10px 10px 0" }),
  );

  const titlebar = o.titlebar
    ? [h("div", {
        width: "100%", height: 64, padding: "0 20px", alignItems: "center", justifyContent: "space-between",
        backgroundImage: "linear-gradient(180deg, #3d95ff 0%, #0a58ca 45%, #0842a8 100%)", color: "#fff",
        fontSize: 30, fontWeight: 800, borderRadius: "8px 8px 0 0",
      }, header, h("div", { width: 44, height: 44, backgroundColor: "#e0522a", border: "3px solid #fff", borderRadius: 8, color: "#fff", alignItems: "center", justifyContent: "center", fontSize: 30 }, "×"))]
    : [];

  const card = h("div", {
    flexDirection: "column", alignItems: "center", justifyContent: "center", width: 1080, height: 540,
    backgroundColor: o.card, border: `${theme === "pirate" ? 14 : 6}px solid ${o.border}`, borderRadius: o.radius > 100 ? 60 : o.radius,
    color: o.ink, fontFamily: th.font, overflow: "hidden",
    boxShadow: theme === "mecha" ? `0 0 0 6px ${o.accent}` : theme === "power" || theme === "terminal" ? `0 0 60px ${o.accent}` : "none",
  },
    ...titlebar,
    h("div", { flexDirection: "column", alignItems: "center", justifyContent: "center", flexGrow: 1, gap: 22, padding: "10px 40px" },
      o.titlebar ? null : h("div", { fontSize: headSize, fontWeight: 800, color: o.accent, letterSpacing: theme === "mecha" ? 6 : 0 }, header),
      battery,
      h("div", { fontSize: big, fontWeight: 900, lineHeight: 1, color: theme === "pirate" ? o.accent : o.ink }, th.readout(level, lang)),
      h("div", { fontSize: phraseSize, fontWeight: 800, textAlign: "center", maxWidth: 960, lineHeight: 1.25 }, t.levels[level]),
    ),
  );

  const root = h("div", {
    width: 1200, height: 630, alignItems: "center", justifyContent: "center", backgroundColor: o.bg,
    backgroundImage: theme === "desktop" ? "linear-gradient(180deg, #4f8fd6 0%, #9cc7f0 55%, #5aa832 56%, #3d8a22 100%)"
      : theme === "magical" ? "linear-gradient(135deg, #ffb3e6 0%, #c9b6ff 50%, #9ee7ff 100%)"
      : theme === "mecha" ? "repeating-linear-gradient(45deg, #120d0d 0px, #120d0d 40px, #2a1a10 40px, #2a1a10 80px)"
      : "none",
  }, card);

  const svg = await satori(root, { width: 1200, height: 630, fonts: FONTS });
  return new Resvg(svg, { fitTo: { mode: "width", value: 1200 } }).render().asPng();
}
