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

- `index.html`, `products/index.html`, `partnership/index.html` — public pages
- `business-card/index.html` — printable card (not indexed)
- `src/css/styles.css` — shared styles for home / 404
- `src/css/footer.css` — professional footer (all public pages)
- `src/js/main.js` — UI behaviour (mobile nav, reveals, contact form → email)
- `src/js/product-status.js` — product availability toggle
- `assets/favicon.svg`, `assets/cursor.png`, `robots.txt`, `sitemap.xml`, `404.html` — site metadata

## Contact forms → email

Both forms (homepage "Send Message" and the "Request a Website" form) POST to FormSubmit, which delivers every submission to `support@shreeachyutam.in`. No backend, API key, or Firebase project is needed.

**One-time setup:** the first time a form is submitted, FormSubmit emails a confirmation link to `support@shreeachyutam.in`. Open that email and click the link to activate the address. After that, all submissions land in the inbox automatically.

The forms also have a native `action` fallback, so they still work if JavaScript fails (the visitor is taken to FormSubmit's thank-you page instead of seeing the on-page success modal).

## Product availability toggle

All four product launch links (ERP, Ghost Jobs, CBM Calculator, Sign) are controlled by one flag in [`src/js/product-status.js`](src/js/product-status.js):

```js
const PRODUCTS_ONLINE = false;
```

- `false` (current): launch links are disabled, cards show "Temporarily offline", status pills show "Offline", and the hero copy no longer claims the products are live. Visitors are never sent to a down server.
- `true`: the original URLs, "Launch" labels, "Live" pills and live copy are restored automatically.

The HTML itself defaults to the offline state, so it stays safe even if JavaScript fails to load. Commit the changed flag to deploy the update.
