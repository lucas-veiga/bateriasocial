// The drawings of the meters: the social battery can also be someone wrapping up in a
// blanket; patience is a fuse, a thermometer or a pressure cooker; charisma is a face or
// a theater mask. Used by the page (src/assets/app.js)
// and by the share images (scripts/og.js), so both always match.
//
// Each drawing is a function of the level (any number from 0 to 100, so the page can
// animate between levels) and of the theme's colors: `ink` (lines), `fill` (the
// level's color), `hot` (what 0% burns with) and `paper` (the card behind).
// The box is 480×240. Where it moves sideways, 0% is on the left and 100% on the right,
// so dragging follows the pointer (see LOOK_DRAG).

const n = (v) => Math.round(v * 10) / 10;
const mix = (a, b, k) => a + (b - a) * k;
const clamp = (v) => Math.min(1, Math.max(0, v));
const line = (d, c, w = 8, extra = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const burst = (cx, cy, r1, r2, points, attrs) => {
  const pts = Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? r2 : r1, a = (Math.PI * i) / points - Math.PI / 2;
    return `${n(cx + r * Math.cos(a))},${n(cy + r * Math.sin(a))}`;
  });
  return `<polygon points="${pts.join(" ")}" ${attrs}/>`;
};

// ---------- social battery ----------
// The blanket's outline, from the hem at `top` down: a round head end and a fuller bottom.
const BLANKET_TOP = 14, BLANKET_BOTTOM = 232;
function blanketHalf(y) {
  const t = Math.min(1, Math.abs((2 * (y - BLANKET_TOP)) / (BLANKET_BOTTOM - BLANKET_TOP) - 1));
  const round = y < (BLANKET_TOP + BLANKET_BOTTOM) / 2 ? 2.1 : 4;
  return 112 * (1 - t ** round) ** (1 / round);
}
function blanket(top, attrs) {
  const right = [], left = [];
  for (let i = 0; i <= 24; i++) {
    const y = mix(top, BLANKET_BOTTOM, (1 - Math.cos((Math.PI * i) / 24)) / 2), w = blanketHalf(y);
    right.push(`${n(240 + w)} ${n(y)}`);
    left.unshift(`${n(240 - w)} ${n(y)}`);
  }
  // The hem sags a little in the middle.
  return `<path d="M${right.join("L")}L${left.join("L")}Q240 ${n(top + 20 * clamp((top - BLANKET_TOP) / 60))} ${right[0]}z" ${attrs}/>`;
}
// Out of the blanket at 100%, up to the chin at 50%, only the eyes at 5%, a cocoon at 0%.
const HEM_ZERO = 96, HEM_FULL = 206;
function cocoon(level, { ink, fill, paper }) {
  const cloth = `fill="${fill}" stroke="${ink}" stroke-width="9" stroke-linejoin="round"`;
  const folds = line("M146 154Q236 194 332 142M154 190Q246 222 330 170", paper, 7, 'opacity=".7"');
  if (level < 15) {
    const open = clamp(level / 5);
    return blanket(BLANKET_TOP, cloth) + folds
      + (level < 1
        ? line("M204 72Q240 104 278 64M220 106Q246 116 268 96", paper, 7) + line("M374 84h24l-24 28h24M414 30h32l-32 36h32", ink, 8)
        : `<ellipse cx="240" cy="92" rx="56" ry="${n(28 * open)}" fill="${ink}"/>`
          + `<ellipse cx="218" cy="92" rx="10" ry="${n(12 * open)}" fill="${paper}"/><ellipse cx="262" cy="92" rx="10" ry="${n(12 * open)}" fill="${paper}"/>`);
  }
  const p = level / 100;
  const hood = clamp((45 - level) / 20); // the blanket goes over the head
  const cheer = clamp((level - 80) / 20); // arms up
  const lids = clamp((60 - level) / 35); // sleepy eyes
  const smile = mix(-4, 26, clamp((level - 40) / 60));
  const eye = (x) => `<ellipse cx="${x}" cy="82" rx="8" ry="${n(mix(11, 4, lids))}" fill="${ink}"/>` + (lids > 0.2 ? line(`M${x - 13} ${n(mix(70, 77, lids))}h26`, ink, 6) : "");
  const arm = (s) => line(`M${240 + s * 62} 168Q${240 + s * 112} 150 ${240 + s * 126} ${n(mix(150, 66, cheer))}`, ink, 34)
    + line(`M${240 + s * 62} 168Q${240 + s * 112} 150 ${240 + s * 126} ${n(mix(150, 66, cheer))}`, paper, 17);
  // With the arms down, both hands hold the hem, pulling the blanket up.
  const hem = mix(HEM_ZERO, HEM_FULL, p);
  const fist = (s) => `<g transform="translate(${240 + s * 62} ${n(hem + 6)})"><rect x="-20" y="-15" width="40" height="31" rx="14" fill="${paper}" stroke="${ink}" stroke-width="7"/>${line("M-6 2v10M6 2v10", ink, 5)}</g>`;
  return (hood > 0 ? blanket(mix(HEM_FULL, BLANKET_TOP, hood), cloth) : "")
    + (cheer > 0 ? arm(-1) + arm(1) : "")
    + `<path d="M162 220V190q0-46 50-46h56q50 0 50 46v30z" fill="${paper}" stroke="${ink}" stroke-width="9" stroke-linejoin="round"/>`
    + `<circle cx="240" cy="86" r="56" fill="${paper}" stroke="${ink}" stroke-width="9"/>`
    + (hood < 0.5 ? line("M240 30q-4-16 12-20M240 30q-14-10-24-6", ink, 7) : "")
    + eye(219) + eye(261)
    + (level > 90
      ? `<path d="M214 100H266Q262 128 240 128T214 100z" fill="${ink}" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/>`
      : line(mouth(240, 108, 18, smile), ink, 7))
    + (cheer > 0.5 ? line("M76 60L56 50M88 30L76 12M404 60l20-10M392 30l12-18", ink, 8) : "")
    + blanket(hem, cloth) + (level < 45 ? folds : "")
    + (cheer > 0 ? "" : fist(-1) + fist(1));
}

// ---------- patience ----------
// The rope runs from the bomb (left) to the right: what is left of it is the level.
const FUSE_START = 136, FUSE_END = 452;
const fuseY = (x) => 96 + 30 * Math.sin((x - FUSE_START) / 32) * Math.min(1, (x - FUSE_START) / 60);
function fusePath(from, to) {
  const pts = [];
  for (let x = from; x < to; x += 6) pts.push(`${n(x)} ${n(fuseY(x))}`);
  pts.push(`${n(to)} ${n(fuseY(to))}`);
  return `M${pts.join("L")}`;
}
function fuse(level, { ink, fill, hot, paper }) {
  if (level < 1) {
    return burst(240, 120, 116, 66, 13, `fill="${hot}" stroke="${ink}" stroke-width="8" stroke-linejoin="round"`)
      + burst(240, 120, 66, 36, 11, `fill="${paper}"`)
      + line("M62 60l26 16M50 124h30M66 186l24-14M418 60l-26 16M430 124h-30M414 186l-24-14", ink, 9);
  }
  const tip = mix(FUSE_START + 6, FUSE_END, level / 100);
  return (level < 99 ? line(fusePath(tip, FUSE_END), ink, 5, 'stroke-dasharray="1 15" opacity=".45"') : "")
    + line(fusePath(FUSE_START, tip), ink, 13) + line(fusePath(FUSE_START, tip), paper, 4, 'stroke-dasharray="7 11"')
    + `<circle cx="84" cy="150" r="72" fill="${ink}"/><rect x="104" y="72" width="40" height="34" rx="6" transform="rotate(36 124 89)" fill="${ink}"/>`
    + line("M42 146a43 43 0 0 1 30-37", paper, 9, 'opacity=".75"')
    + `<g class="spark">${burst(tip, fuseY(tip), 27, 11, 8, `fill="${fill}" stroke="${ink}" stroke-width="4" stroke-linejoin="round"`)}</g>`;
}

// Lying down with the bulb on the right: the less patience, the further the heat climbs left.
function thermometer(level, { ink, fill, hot, paper }) {
  const heat = level < 1 ? hot : fill;
  const x = mix(34, 346, level / 100);
  const ticks = [0, 25, 50, 75, 100].map((l) => { const t = n(mix(34, 346, l / 100)); return `M${t} 176v${l % 50 ? 12 : 22}`; }).join("");
  const boil = clamp((25 - level) / 25);
  return `<rect x="16" y="92" width="380" height="64" rx="32" fill="${paper}" stroke="${ink}" stroke-width="9"/>`
    + `<circle cx="402" cy="124" r="60" fill="${paper}" stroke="${ink}" stroke-width="9"/>`
    + line(`M${n(x)} 124H400`, heat, 28) + `<circle cx="402" cy="124" r="43" fill="${heat}"/>`
    + line("M384 104a28 28 0 0 1 16-8", paper, 8, 'opacity=".8"') + line(ticks, ink, 7)
    + (boil > 0 ? `<g class="steam" opacity="${n(boil)}">${line("M56 66c-14-14 14-22 0-40M108 66c-14-14 14-22 0-40M160 66c-14-14 14-22 0-40", ink, 8)}</g>` : "");
}

// Steam and the needle show the pressure; at 0% the lid is gone.
function cooker(level, { ink, fill, hot, paper }) {
  const k = 1 - level / 100, blown = level < 1, heat = blown ? hot : fill;
  const angle = mix(-70, 70, level / 100);
  const lid = `<path d="M128 100q6-42 112-42t112 42z" fill="${paper}" stroke="${ink}" stroke-width="9" stroke-linejoin="round"/>`
    + `<rect x="222" y="36" width="36" height="22" rx="6" fill="${ink}"/>`;
  const puff = clamp((k - 0.2) / 0.7);
  return `<rect x="70" y="124" width="60" height="20" rx="10" fill="${ink}"/><rect x="350" y="124" width="60" height="20" rx="10" fill="${ink}"/>`
    + `<path d="M126 104h228v92q0 28-28 28H154q-28 0-28-28z" fill="${paper}" stroke="${ink}" stroke-width="9" stroke-linejoin="round"/>`
    + `<path d="M132 ${n(mix(206, 110, k))}H348V196q0 22-22 22H154q-22 0-22-22z" fill="${heat}"/>`
    + (blown
      ? burst(240, 96, 62, 30, 11, `fill="${hot}" stroke="${ink}" stroke-width="6" stroke-linejoin="round"`)
        + `<g transform="translate(374 58) rotate(24) scale(.6) translate(-240 -80)">${lid}</g>` + line("M150 82l-26-26M196 62l-12-34", ink, 9)
      : `<g class="lid" transform="rotate(${n(-5 * clamp((k - 0.6) / 0.4))} 128 100)">${lid}</g>`)
    + `<circle cx="240" cy="164" r="38" fill="${paper}" stroke="${ink}" stroke-width="7"/>`
    + line("M240 140v-4M216 164h-2M264 164h2", ink, 5)
    + `<g transform="rotate(${n(angle)} 240 168)">${line("M240 170V144", ink, 7)}</g><circle cx="240" cy="169" r="6" fill="${ink}"/>`
    + (!blown && puff > 0 ? `<g class="steam" opacity="${n(mix(0.35, 1, puff))}">${line("M206 40c-14-12 12-20-2-34M274 40c14-12-12-20 2-34", ink, 8)}${puff > 0.6 ? line("M110 84c-16-6-8-24-26-28M370 84c16-6 8-24 26-28", ink, 8) : ""}</g>` : "");
}

// ---------- charisma ----------
const mouth = (cx, y, half, bend) => `M${cx - half} ${n(y - bend / 2)}Q${cx} ${n(y + bend)} ${cx + half} ${n(y - bend / 2)}`;

// From a wide smile to neutral (around 35%) to a flat, tired look.
function faceParts(cx, level, { ink, fill, paper }) {
  const p = level / 100;
  const smile = level >= 35 ? (level - 35) / 65 : (level - 35) / 35 * 0.2;
  const open = clamp((p - 0.02) / 0.6);
  const eye = (x) => (open < 0.12
    ? line(`M${x - 15} 104h30`, ink, 9)
    : `<ellipse cx="${x}" cy="104" rx="11" ry="${n(mix(4, 16, open))}" fill="${ink}"/>`
      + (open < 0.95 ? line(`M${x - 17} ${n(mix(100, 84, open))}h34`, ink, 7) : ""));
  const cheeks = clamp((p - 0.55) / 0.45);
  return `<circle cx="${cx}" cy="120" r="104" fill="${paper}"/><circle cx="${cx}" cy="120" r="104" fill="${fill}" fill-opacity=".38" stroke="${ink}" stroke-width="9"/>`
    + eye(cx - 38) + eye(cx + 38)
    + (cheeks > 0 ? `<g opacity="${n(cheeks)}"><circle cx="${cx - 68}" cy="136" r="13" fill="${fill}"/><circle cx="${cx + 68}" cy="136" r="13" fill="${fill}"/></g>` : "")
    + (smile > 0.75
      ? `<path d="M${cx - 50} 146H${cx + 50}Q${cx + 44} ${n(mix(176, 204, smile))} ${cx} ${n(mix(176, 204, smile))}T${cx - 50} 146z" fill="${ink}" stroke="${ink}" stroke-width="8" stroke-linejoin="round"/><path d="M${cx - 42} 149H${cx + 42}V158H${cx - 42}z" fill="${paper}"/>`
      : line(mouth(cx, 164, mix(30, 48, clamp(p * 1.4)), smile * 44), ink, 9));
}
function face(level, c) {
  return faceParts(240, level, c)
    + (level < 1 ? line("M372 92h26l-26 30h26M414 44h34l-34 38h34", c.ink, 8) : "")
    + (level > 90 ? line("M100 62l-22-14M84 116H58M380 62l22-14M396 116h26", c.ink, 9) : "");
}

// The smiling mask slides off the tired face behind it, to the left like every falling level.
function mask(level, c) {
  const { ink, fill, paper } = c;
  const k = 1 - level / 100;
  const dx = mix(0, -180, k), dy = mix(0, 22, k * k), turn = mix(0, -38, k), size = mix(1, 0.78, k);
  const tired = faceParts(210, 0, { ink, fill: paper, paper });
  const smiling = `<path d="M116 34q94-34 188 0v78q0 92-94 122q-94-30-94-122z" fill="${paper}"/><path d="M116 34q94-34 188 0v78q0 92-94 122q-94-30-94-122z" fill="${fill}" fill-opacity=".5" stroke="${ink}" stroke-width="9" stroke-linejoin="round"/>`
    + line("M146 88q22-26 44 0M230 88q22-26 44 0", ink, 9)
    + `<path d="M152 132q58 26 116 0q-6 62-58 62t-58-62z" fill="${ink}" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/>`;
  return `<g transform="translate(${n(mix(30, 100, k))} 0)">${tired}<g transform="translate(${n(dx)} ${n(dy)}) rotate(${n(turn)} 210 130) translate(${n(210 * (1 - size))} ${n(130 * (1 - size))}) scale(${n(size * 100) / 100})">${smiling}</g></g>`;
}

// Dragging follows what moves in the drawing: along which axis, and where 0% and 100%
// fall in the box (fractions of its width or height). In the cooker the pressure rises
// as patience runs out, and the blanket is pulled up, so 0% is at the top.
export const LOOK_DRAG = {
  battery: { axis: "x", zero: 0, full: 1 },
  cocoon: { axis: "y", zero: HEM_ZERO / 240, full: HEM_FULL / 240 },
  fuse: { axis: "x", zero: FUSE_START / 480, full: FUSE_END / 480 },
  thermometer: { axis: "x", zero: 34 / 480, full: 346 / 480 },
  cooker: { axis: "y", zero: 110 / 240, full: 206 / 240 },
  face: { axis: "x", zero: 0.2, full: 0.8 },
  mask: { axis: "x", zero: 0.2, full: 0.6 },
};

const DRAW = { cocoon, fuse, thermometer, cooker, face, mask };
export const lookSvg = (look, level, colors) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" width="480" height="240">${DRAW[look](level, colors)}</svg>`;
