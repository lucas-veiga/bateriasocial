// App and shortcut icons, drawn as SVG here and rendered to PNG with resvg.
import { Resvg } from "@resvg/resvg-js";
import { TIER_COLORS, tier } from "../src/shared.js";

const BG = "#f4f1ea";
const INK = "#1d1d1f";

// A battery centered in a size×size square. `scale` is the share of the square the
// battery spans; maskable icons keep it inside the central safe zone (~80%).
function battery({ size, level, scale, background = BG, rounded = true }) {
  const w = size * scale, h = w * 0.56, x = (size - w) / 2, y = (size - h) / 2;
  const stroke = w * 0.08, pad = stroke * 0.9, capW = w * 0.07, bodyW = w - capW;
  const innerW = (bodyW - stroke - pad * 2) * Math.max(level, 4) / 100;
  const r = rounded ? size * 0.2 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${r}" fill="${background}"/>
  <rect x="${x + stroke / 2}" y="${y + stroke / 2}" width="${bodyW - stroke}" height="${h - stroke}" rx="${h * 0.18}" fill="#fff" stroke="${INK}" stroke-width="${stroke}"/>
  <rect x="${x + bodyW}" y="${y + h * 0.3}" width="${capW}" height="${h * 0.4}" rx="${capW * 0.35}" fill="${INK}"/>
  ${level > 0 ? `<rect x="${x + stroke / 2 + pad}" y="${y + stroke / 2 + pad}" width="${innerW}" height="${h - stroke - pad * 2}" rx="${h * 0.1}" fill="${TIER_COLORS[tier(level)]}"/>` : ""}
</svg>`;
}

const png = (svg) => new Resvg(svg).render().asPng();

// The app icon shows the brand battery (25%, orange), like the favicon.
export function appIcons() {
  return {
    "icon-192.png": png(battery({ size: 192, level: 25, scale: 0.78 })),
    "icon-512.png": png(battery({ size: 512, level: 25, scale: 0.78 })),
    "icon-maskable-512.png": png(battery({ size: 512, level: 25, scale: 0.6, rounded: false })),
    "apple-touch-icon-180.png": png(battery({ size: 180, level: 25, scale: 0.78, rounded: false })),
  };
}

export const shortcutIcon = (level) => png(battery({ size: 96, level, scale: 0.84 }));
