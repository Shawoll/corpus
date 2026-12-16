# Plain pages for search

The app is a single page, and its addresses live in the URL hash (`#/r/knee`), which search engines don't index. So `tools/pages.mjs` also writes every body area, structure and group as a plain HTML page, in every finished language, plus a list of them all and a `sitemap.xml`:

```
en/index.html               every area and structure, linked (sk/index.html in Slovak…)
en/pain/<region>.html       a "Where does it hurt?" area
en/anatomy/<id>.html        a structure or joint: both sides on one page
en/group/<id>.html          a group
en/exercise/<id>.html       an exercise (its text; the animation plays only in the app)
sitemap.xml                 every page, for search engines
```

A page's text is the app's own panel (`js/panel.js`), rendered in Node. Its buttons become links between the pages, a range chip ("Ribs 1–12") shows its chips, the side switch is left out, and the same structure on both sides becomes one link. The page links to the same place on the interactive map (`../../?lang=en#/r/knee`) and to its other languages (`hreflang`). It uses `css/base.css`, `css/app.css` and the small `css/page.css`, and has no JavaScript.

A structure that exists only for one biological sex comes from that sex's data; the breast, which has a female and a male version under one id, shows both. Everything else is the "Not set" version, so sex-specific text carries its "female" / "male" tag, as in the app.

## When to run it

The pages are committed, and they are generated files: don't edit them by hand. After a change to `data/`, `locales/` or `js/panel.js`, run

```sh
node tools/pages.mjs           # write the pages that changed and remove the ones that no longer exist
node tools/pages.mjs --check   # exit 1 if the pages on disk are out of date (CI runs this)
```

The site's address comes from `"site"` in `data/manifest.json`. A language marked `"draft": true` gets no pages. Page titles and descriptions are the `page.*` strings in `locales/<lang>/ui.json`.

## Telling search engines

A project site on GitHub Pages can't use `robots.txt` (it would have to sit at the root of the domain), so submit `sitemap.xml` in Google Search Console (and Bing Webmaster Tools) once. The app's home page also links to the list of pages, so crawlers find them from there too.
