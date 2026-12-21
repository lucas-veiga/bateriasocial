// Every font the themes use, from @fontsource (OFL). The build copies the woff2
// files and writes /assets/fonts.css; the share images load the woff files.
// To add a font: `npm i -D @fontsource/<pkg>` and add a line here.
export const FONTS = [
  { pkg: "nunito", family: "Nunito", weights: [400, 800, 900] },
  { pkg: "fredoka", family: "Fredoka", weights: [500, 700] },
  { pkg: "press-start-2p", family: "Press Start 2P", weights: [400] },
  { pkg: "vt323", family: "VT323", weights: [400] },
  { pkg: "bangers", family: "Bangers", weights: [400] },
  { pkg: "anton", family: "Anton", weights: [400] },
  { pkg: "pirata-one", family: "Pirata One", weights: [400] },
  { pkg: "audiowide", family: "Audiowide", weights: [400] },
  { pkg: "orbitron", family: "Orbitron", weights: [900] },
  { pkg: "cinzel", family: "Cinzel", weights: [700] },
  { pkg: "playfair-display", family: "Playfair Display", weights: [900] },
  { pkg: "libre-baskerville", family: "Libre Baskerville", weights: [400, 700] },
  { pkg: "unifrakturmaguntia", family: "UnifrakturMaguntia", weights: [400] },
  { pkg: "comic-neue", family: "Comic Neue", weights: [700] },
  { pkg: "courier-prime", family: "Courier Prime", weights: [400, 700] },
];

export const fontFile = (pkg, weight, ext) => `node_modules/@fontsource/${pkg}/files/${pkg}-latin-${weight}-normal.${ext}`;

// urlFor(pkg, weight) → the served URL of that woff2 file.
export const fontsCss = (urlFor) =>
  FONTS.flatMap(({ pkg, family, weights }) =>
    weights.map((w) => `@font-face { font-family: "${family}"; src: url(${urlFor(pkg, w)}) format("woff2"); font-weight: ${w}; font-display: swap; }`),
  ).join("\n") + "\n";
