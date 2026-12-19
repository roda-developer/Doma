# DOMA — Shopify theme

Custom Online Store 2.0 theme for DOMA. It works with any number of products. Copy in English, prices in AUD.

The theme sits at the root of this repo, so the branch can be connected straight from **Online Store → Themes → Add theme → Connect from GitHub**.

- `assets/ config/ layout/ locales/ sections/ snippets/ templates/` — the Shopify theme.
- `tools/render.mjs` — local preview: renders the templates with sample products into `preview/` (Shopify ignores these two folders).

## Before going live

Everything is managed from Shopify: product content lives on each product, the rest in the theme editor. No product is named in the code.

### 1. Product metafields (Settings → Custom data → Products → Add definition)

Namespace and key exactly as below. Every one is optional: when a product leaves one empty, that part of its page is hidden.

| Name | Namespace and key | Type | Where it shows |
|---|---|---|---|
| Cut-out | `doma.cutout` | File (image) | Coloured panel on cards and the product page |
| Tagline | `doma.tagline` | Single line text | Line under the product name (takes [percent], [saving], [amount]) |
| Size or format | `doma.size` | Single line text | Next to the price (takes [percent], [saving], [amount]) |
| Highlights | `doma.highlights` | Single line text, **list** | "Why you'll love it" |
| How to use | `doma.how_to` | Multi-line text | One step per line, numbered |
| How to use video | `doma.how_to_video` | File (video) | Next to the steps |
| Show how-to video | `doma.how_to_video_on` | True or false | False hides the video without deleting it |
| Ingredients | `doma.ingredients` | Multi-line text | Fold-out "Ingredients" |
| Care | `doma.care` | Multi-line text | Fold-out "Care" |
| Pairs well with | `doma.upsell` | Product | Offer under the Add to bag button |
| Offer title | `doma.upsell_title` | Single line text | Title of that offer |
| Panel colour | `doma.panel_color` | Color | Background of the product panel |
| Star colour | `doma.star_color` | Color | Star drawn on that panel |

Then open each product and fill them in at the bottom of the page (Metafields).

### 2. Products

- One template for every product (`product`). Remove any old `product.brush` / `product.kit` assignment.
- Tag the kit with `kit` (or pick it in Home → Kit offer) and give it a compare-at price (wax + brush) so the saving shows.
- The kit's offer is set by its price only. Texts that say how much it saves use `[percent]` and `[saving]`, worked out from that price, so changing the price updates every text. There is no automatic discount to keep in step.

### 3. Theme settings → Shipping and returns

Free shipping amount (in dollars, for example 60), shipping text and returns text.

Placeholders work in the announcement, benefits, FAQ, shop text, kit offer, offer titles, trust line and shipping text:

| Write | Shows |
|---|---|
| `[amount]` | The free shipping amount |
| `[percent]` | What the kit saves, as a percent |
| `[saving]` | What the kit saves, in dollars |

The theme can't read Shopify's shipping rates: set the same amount in **Settings → Shipping and delivery** (a free rate with a minimum order price).

### Discount codes

Codes are created in **Discounts → Create discount** (amount off products or order, or free shipping). Customers type them in the bag or on the cart page; the bag shows the saving and the total. Shopify's checkout only shows its own code field once the shop has at least one active code. For a code to stack with another discount, turn on its **Combinations**.

### Texts

Buttons, bag and form messages live in `locales/en.default.json`, so they can be changed from **Online Store → Themes → … → Edit default theme content**.

### 4. Home → Videos: real people

One block per influencer video: upload the vertical video, write who made it (@name) and their link, and pick the product in it. They play silently while on screen; the button turns the sound on. Blocks without a video stay hidden, and the whole section stays hidden until at least one video is uploaded.

### Footer

Pick a menu for each column (from Online Store → Navigation). Empty Instagram or TikTok links are hidden.

### 5. Pages

How to use (`page.how-to`), About (`page.about`) and Contact (`page.contact`) with handles `how-to`, `about`, `contact`. About can show the founder (photo, name, one line); Contact can show how fast you reply; the footer can show what people get for signing up. Fill them only with real information: empty fields stay hidden.

### 6. Trust

- Payment icons come from Shopify Payments by themselves. If Afterpay or Shop Pay Installments are on, the instalments line shows under the button by itself.
- Reviews: install a reviews app (for example Judge.me) and add its block in Product → Product section.

### 7. Shop page as the catalogue grows

- Sort and filters show by themselves once the shop has 6 or more products (Theme → Shop page → "Show sort and filters from"). Products per page: 12 by default.
- Filters come from the free Search & Discovery app by Shopify: install it and choose the filters there (type, availability, price…).
- Sold-out products stay in the grid with a "Sold out" label; their buy buttons turn off by themselves.

### 8. Sharing and Google

- Share cards (title, description, image) come from each product's or page's SEO fields and main image. Set the home image in Online Store → Preferences → Social sharing image.
- Product data for Google (price, stock) is added by Shopify's own structured data; a reviews app adds the stars.

## Preview locally

```
cd tools && npm install && node render.mjs
cd .. && python -m http.server 8642
```

Open http://127.0.0.1:8642/preview/index.html

Test samples (not part of the theme): `collection-many.html` (9 products, filters, a sold-out one, 2 pages), `product-variants.html` (sizes, one sold out), `cart-full.html`, `cart-discount.html` (a 10% code; in the preview bag, `DOMA10` works and any other code fails), `search.html` (no results) and `404.html`.
