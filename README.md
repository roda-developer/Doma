# DOMA — Shopify theme

Custom Online Store 2.0 theme for DOMA (Styling Hair Wax, Styling Brush and the DOMA Kit). Copy in English, prices in AUD.

The theme sits at the root of this repo, so the branch can be connected straight from **Online Store → Themes → Add theme → Connect from GitHub**.

- `assets/ config/ layout/ locales/ sections/ snippets/ templates/` — the Shopify theme.
- `tools/render.mjs` — local preview: renders the templates with sample products into `preview/` (Shopify ignores these two folders).

## Before going live

1. Create the products: Styling Hair Wax, Styling Brush, The DOMA Kit (give the kit a compare-at price so the saving shows).
2. Give the kit and brush products the template `product.kit` / `product.brush`.
3. Create pages How to use (`page.how-to`), About (`page.about`) and Contact (`page.contact`) with handles `how-to`, `about`, `contact`.
4. Optional: product metafield `doma.cutout` (file) for each product's cut-out, `doma.tagline` (text) for the card line.

## Preview locally

```
cd tools && npm install && node render.mjs
cd .. && python -m http.server 8642
```

Open http://127.0.0.1:8642/preview/index.html
