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

### Rules for themes

Themes are **tributes and parodies**. A theme may carry the name of the franchise, game, show or brand it nods to (e.g. "Windows XP", "Naruto"), but:

- **No official assets**: no logos, sprites, screenshots, character art, ripped fonts, sounds or any file taken from the original. Recreate the *feel* with CSS, gradients, free fonts and emoji.
- **No implied endorsement**: nothing that looks like the site is made, sponsored or approved by the rights holder.
- **Some names stay parodies on purpose** — e.g. "Pokemão". Keep existing theme names unless the maintainer asks otherwise.
- **Removal requests win**: if a rights holder asks for a theme to be changed or removed, it will be, without debate.

All names and trademarks belong to their owners; see the disclaimer in the README.

## Translations

The site speaks six languages (pt, en, es, fr, de, it), and most of it was written by people who are not native speakers of all of them. **Fixes and improvements to any translation are very welcome**: a wrong word, a stiff sentence, a joke that doesn't land, a missing accent.

- Every text lives in `src/i18n/<lang>.json`: the social battery at the top level, the other meters under `meters` (`patience`, `charisma`), and the easter eggs under `eggs` (each meter can override some of them in its own `eggs`).
- Keep the meaning and the tone (short, funny, a bit dry) rather than translating word for word. Placeholders like `{level}`, `{n}` or `{time}` must stay as they are.
- Each level has four phrases, picked at random. Links refer to them by position, so edit them in place instead of reordering; the first one is also the page's title. Keep them short: they are shown big.
- A small PR is perfect, even for one line. If you'd rather not touch the code, open an issue with the page, the current text and your suggestion.

## Adding a language

1. Copy `src/i18n/en.json` to `src/i18n/<code>.json` and translate it (keep it funny rather than literal).
2. Add the code to `LANGS` in `src/shared.js` and, if a theme name should change, to that theme's `name`.
3. Languages that need a non-Latin font (Japanese, Korean, Chinese, Arabic…) also need a font for the share images in `scripts/og.js` — open an issue first so we can plan it.

## Pull requests

- Keep each PR to one theme, one language or one fix.
- `npm run build`, `npm test` and `npm run e2e` must pass — CI runs them on every PR.
- Don't hand-edit anything about the service worker's version or cache names: the build derives them.
