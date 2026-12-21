# Bateria Social

A useless-web style site: a social battery meter you set, flip your phone around to show, or share as a link with a preview image.

## How it works

- **Static** pages per language and level: `/{lang}/` and `/{lang}/{level}/` (levels 100, 75, 50, 25, 5, 0).
- **Share images** (1200×630 PNG) are pre-rendered for each language × theme × level: `/og/{lang}/{theme}/{level}.png`.
- **Shared links** look like `/{lang}/{level}/?s=1&t={theme}&m={message}`. Link-preview crawlers don't run JavaScript, so a Pages Function (`functions/_middleware.js`, routed only for `/{lang}/*`) rewrites `og:image` to the theme's image and puts the message in front of the description.
- **i18n / SEO**: each language has its own URLs with `hreflang` alternates, `x-default`, a canonical URL, and a sitemap with alternates. `/` sends visitors to their browser's language.
- **Themes** are tributes and parodies: some are named after the franchise or brand they nod to, but every look is drawn in CSS — no official logos or images. Add one in `src/shared.js` (`THEMES`) and style it in `src/assets/app.css` under `html[data-theme="…"]`.

## Commands

```sh
npm install
npm run build    # → dist/ (SITE_URL=… sets the absolute URLs; SKIP_OG=1 skips images)
npm run serve    # wrangler pages dev on :8788, Function included
npm run dev      # build + serve
```

Contributions welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Code under the [MIT license](LICENSE).

Deploy: `npx wrangler pages deploy dist --project-name bateriasocial` (the `functions/` folder is picked up automatically).

## Layout

```
src/shared.js        levels, languages, themes (used by the build, the browser and the Function)
src/i18n/*.json      translations
src/assets/          app.js, app.css, favicon
scripts/build.js     pages, sitemap, robots, _routes.json, _headers, 404
scripts/og.js        share images (satori + resvg)
functions/           Pages Function for shared links
```

## Disclaimer

This is a fan project with no affiliation with, endorsement by or sponsorship from any of the companies or brands mentioned, including Microsoft, Nintendo, The Pokémon Company, Warner Bros., Netflix, Google, Toei Animation, Shueisha, Kodansha, Studio Pierrot, Khara and their licensors. All names, trademarks and images belong to their respective owners.

Rights holders who want something removed can [open an issue](https://github.com/lucas-veiga/bateriasocial/issues); requests are handled promptly.
