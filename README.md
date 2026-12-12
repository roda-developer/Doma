# DOMA — Shopify theme

Custom Online Store 2.0 theme for DOMA (Styling Hair Wax, Styling Brush and the DOMA Kit). Copy in English, prices in AUD.

- `theme/` — the Shopify theme (layout, sections, snippets, templates, assets).
- `tools/render.mjs` — local preview: renders the templates with sample products into `preview/`.
- `preview/` — rendered pages for review.

## Preview locally

```
cd tools && npm install && node render.mjs
cd .. && python -m http.server 8642
```

Open http://127.0.0.1:8642/preview/index.html
