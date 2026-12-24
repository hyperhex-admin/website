# Shree Achyutam website

Static site (GitHub Pages, `shreeachyutam.in`). No build step.

## Run locally

Serve the folder over HTTP (ES modules do not work from `file://`):

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000`.

Pages use clean URLs (no `.html` in the address bar):

- `/` → `http://localhost:8000/`
- `/products/` → `http://localhost:8000/products/`
- `/partnership/` → `http://localhost:8000/partnership/`
- `/business-card/` → `http://localhost:8000/business-card/`

## Structure

Pages:

- `index.html`, `products/index.html`, `partnership/index.html` — public pages
- `business-card/index.html` — printable card (not indexed, self-contained)
- `404.html` — not-found page

Each page loads `base.css` plus its own stylesheet and script:

| Page | CSS | JS |
| --- | --- | --- |
| Home (and 404) | `src/css/home.css`, `widgets.css` | `src/js/home.js`, `widgets.js`, `products-carousel.js`; `hero-scene.js` (loaded by home.js) |
| Products | `src/css/products.css` | `src/js/products.js`; `product-scenes.js` (loaded by products.js) |
| Request a Website | `src/css/partnership.css` | `src/js/partnership.js` |

Shared files:

- `src/css/base.css` — colours, reset, intro loader, scroll reveal, form fields, shared animations, reduced-motion rules
- `src/css/footer.css` — footer (all public pages)
- `src/js/site.js` — small helpers the page scripts import: scroll reveal, scroll progress bar, magnetic buttons, back-to-top
- `src/css/effects.css` + `src/js/effects.js` — site-wide motion effects (home, products, partnership): hex-grid spotlight, page-wipe transitions, label scramble, word-by-word headings, scroll-boosted strips, the interactive dot field (technology stack). All of it is switched off for "reduce motion", and the mouse-only parts are skipped on touch screens
- `src/js/hero-scene.js` — the homepage's 3D factory scene (three.js). home.js loads it after the page has loaded, only where WebGL works and "reduce motion" is off; otherwise the SVG `assets/hero-scene.svg` stays
- `src/js/product-scenes.js` — a 3D model in each product panel on the Products page (ERP, Ghost Jobs, CBM, Sign), loaded the same way
- `src/js/three-kit.js` — what both 3D files share: the site's materials, building helpers, lights and the render loop
- `src/vendor/three.module.min.js` — three.js r188 (MIT licence), bundled into one minified file with `npx esbuild node_modules/three/build/three.module.js --bundle --minify --format=esm`
- `src/js/product-status.js` — product availability toggle (see below)
- `assets/` — images, favicon, cursor (`cursor-link.svg`, used on every page); `robots.txt`, `sitemap.xml` — site metadata

Page scripts are ES modules (`<script type="module">`) and import from `site.js` and `effects.js`.

When you change a CSS or JS file, bump its `?v=` number in the pages that load it so browsers fetch the new copy.

## Contact forms → email

Both forms (homepage "Send Message" and the "Request a Website" form) POST to [Web3Forms](https://web3forms.com), which delivers every submission to `support@shreeachyutam.in`. No backend is needed.

The Web3Forms access key is in `src/js/home.js`, `src/js/partnership.js` and the hidden `access_key` input of each form. It is safe to be public: it can only send to `support@shreeachyutam.in`. Web3Forms rejects server-side requests (curl etc.) on the free plan, so test from a browser.

If the email service does not answer within 15 seconds, the form shows an error asking the visitor to email support directly.

The forms also have a native `action` fallback, so they still work if JavaScript fails (the visitor is taken to Web3Forms' thank-you page instead of seeing the on-page success modal).

## Product availability toggle

All four product launch links (ERP, Ghost Jobs, CBM Calculator, Sign) are controlled by one flag in [`src/js/product-status.js`](src/js/product-status.js):

```js
const PRODUCTS_ONLINE = false;
```

- `false` (current): launch links are disabled, cards show "Temporarily offline", status pills show "Offline", and the hero copy no longer claims the products are live. Visitors are never sent to a down server.
- `true`: the original URLs, "Launch" labels, "Live" pills and live copy are restored automatically.

The HTML itself defaults to the offline state, so it stays safe even if JavaScript fails to load. Commit the changed flag to deploy the update.
