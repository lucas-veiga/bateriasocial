# Contributing

Thanks for wanting to make the internet a little more useless. PRs with new themes, new languages and fixes are welcome.

## Run it locally

```sh
npm install
npm run dev        # builds and serves on http://localhost:8788
```

`SKIP_OG=1 npm run build` skips the share images if you are only touching the page.

## Adding a theme

1. **`src/shared.js`** — add an entry to `THEMES`:
   - `name`: per language (falls back to `en`, so `{ en: "…" }` is enough for a name that doesn't translate);
   - `font`: a family listed in `scripts/fonts.js` (to add one: `npm i -D @fontsource/<name>` and add a line there — the build serves it to the page and loads it for the share images);
   - optional: `bodyFont` (share image text under the header), `words` (localized strings for header/readout), `og.fill`, `og.frame`, `og.bgImage`;
   - `og`: colors and radius for the share image;
   - `readout(level, lang)` and `header(t, level, lang, theme)`: the big number and the card title. Use plain characters only (no emoji or symbols): the share images can only draw what the font has. Put decorative symbols in CSS instead.
2. **`src/assets/app.css`** — add a block under `THEMES`, scoped with `html[data-theme="your-id"]`. Start from the CSS variables (`--bg`, `--card`, `--ink`, `--border`, `--accent`, `--font`, `--c-full` … `--c-empty`) and add decorations after.
3. Check it on a phone-sized screen, in show mode, and look at a few of its images in `dist/og/*/your-id/`.
4. Put a screenshot in the PR.

### The one rule for themes

Themes are **original parodies of a genre, an era or a vibe** — never a copy of a specific franchise. No logos, characters, official names, screenshots or ripped assets. "Pocket Battle" is fine; a certain yellow electric mouse is not. PRs that use someone else's trademarks or art will be closed, however good they look.

## Adding a language

1. Copy `src/i18n/en.json` to `src/i18n/<code>.json` and translate it (keep it funny rather than literal).
2. Add the code to `LANGS` in `src/shared.js` and, if a theme name should change, to that theme's `name`.
3. Languages that need a non-Latin font (Japanese, Korean, Chinese, Arabic…) also need a font for the share images in `scripts/og.js` — open an issue first so we can plan it.

## Pull requests

- Keep each PR to one theme, one language or one fix.
- `npm run build` must pass — CI runs it on every PR.
