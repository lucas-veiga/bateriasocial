# Bateria Social

A useless-web style site: a social battery meter you set, flip your phone around to show, or share as a link with a preview image.

## How it works

- **Static** pages per language, meter and level: `/{lang}/` and `/{lang}/{level}/` (levels 100, 75, 50, 25, 5, 0) for the social battery, and `/{lang}/{slug}/{level}/` for the other meters, under a localized slug (`/pt/paciencia/`, `/en/charisma/`). Meter texts live in `meters` in each language file; `meterText()` in `src/shared.js` merges them over the social battery's.
- **Share images** (1200×630 PNG) are pre-rendered for each language × meter × theme × level: `/og/{lang}/{theme}/{level}.png`, `{meter}-{level}.png` for the other meters and `{meter}-{look}-{level}.png` for their other drawings. They carry no phrase: the link's title does.
- **Drawings**: the social battery is a battery (CSS) or someone wrapping up in a blanket, patience is a fuse, a thermometer or a pressure cooker, and charisma a face or a mask (`LOOKS` in `src/shared.js`). `src/assets/looks.js` draws them as SVG for both the page and the share images.
- **Phrases**: each level has four, picked at random on arrival.
- **Shared links** look like `/{lang}/{level}/?s=1&t={theme}&d={look}&p={phrase}&m={message}` (`d` and `p` only when they aren't the first). Link-preview crawlers don't run JavaScript, so a small Cloudflare Worker (`src/worker/index.js`, run only for `/{lang}/*` — see `run_worker_first` in `wrangler.jsonc`) rewrites `og:image` to the theme's and drawing's image, puts the shared phrase in the title and puts the message in front of the description. Everything else is static assets.
- **i18n / SEO**: each language has its own URLs with `hreflang` alternates, `x-default`, a canonical URL, and a sitemap with alternates. `/` sends visitors to their browser's language.
- **Installable** (PWA): a manifest per language (`/{lang}/manifest.webmanifest`) with icons generated at build time (`scripts/icons.js`) and shortcuts that open a level in show mode (`/{lang}/25/?show=1`). iPhones have no install prompt for sites, so there a sheet shows the steps for the browser in use (`installSheet` in each language file).
- **Offline and updates** (service worker, `src/sw/sw.js`): the build generates `/sw.js` with a version hashed from every file it precaches, so any change ships a new one — nobody bumps a version by hand. Pages come from the network first (the cache only offline or after 3 s); hashed assets come from the cache. A new version waits for the "Update" button, or applies itself when the app goes to the background — never during show mode.
- **Themes** are tributes and parodies: some are named after the franchise or brand they nod to, but every look is drawn in CSS — no official logos or images. Add one in `src/shared.js` (`THEMES`) and style it in `src/assets/app.css` under `html[data-theme="…"]`.

## Commands

```sh
npm install
npm run build    # → dist/ (SITE_URL=… sets the absolute URLs; SKIP_OG=1 skips images)
npm run serve    # wrangler dev on :8788 (Worker + static assets)
npm run check    # checks dist/: asset references, hashes, preview versions, Worker routes
npm test         # service worker version tests (builds temporary copies)
npm run e2e      # Playwright: offline and update flows in Chromium (CHROMIUM_PATH=… to use your own)
npm run dev      # build + serve
```

Contributions welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Code under the [MIT license](LICENSE).

Deploy: Cloudflare Workers Builds is connected to this repo — every merge to `main` runs `npm run build` and `npx wrangler deploy`. Pull requests from forks are never built or deployed.

## If a service worker ever goes wrong

Ship the emergency one: `SW_KILL=1 npm run build`, deploy, and every browser that
had the site drops its caches, unregisters the service worker and reloads from the
network. A normal build afterwards brings the real service worker back. (With
Workers Builds, set `SW_KILL=1` as a build variable for one deploy, then remove it.)

## Layout

```
src/shared.js        levels, languages, meters, themes (used by the build, the browser and the Function)
src/i18n/*.json      translations
src/assets/          app.js, app.css, eggs.js (easter eggs: sounds synthesized, no audio files), favicon
scripts/build.js     pages, sitemap, robots, _headers, 404
scripts/check.js     sanity checks on dist/ (run in CI)
scripts/og.js        share images (satori + resvg)
scripts/icons.js     app and shortcut icons
src/worker/index.js  Worker that rewrites the preview of shared links
src/sw/              service worker (sw.js) and the emergency one (sw-kill.js)
tests/               sw version tests and Playwright e2e
wrangler.jsonc       Worker + static assets config
```

## Disclaimer

This is a fan project with no affiliation with, endorsement by or sponsorship from any of the companies or brands mentioned, including Microsoft, Nintendo, The Pokémon Company, Warner Bros., Netflix, Google, Toei Animation, Shueisha, Kodansha, Studio Pierrot, Khara, ConcernedApe and their licensors. All names, trademarks and images belong to their respective owners.

Rights holders who want something removed can [open an issue](https://github.com/lucas-veiga/bateriasocial/issues); requests are handled promptly.
