// Renderiza el tema Liquid de DOMA a HTML estático para verlo sin tienda Shopify.
// Uso: node tools/render.mjs   → escribe preview/*.html
import { Liquid, Tag } from 'liquidjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = p => path.join(ROOT, p);
const OUT = path.join(ROOT, 'preview');
const ASSETS = '/assets/';

const pre = src => src.replace(/posted_successfully\?/g, 'posted_successfully');

const engine = new Liquid({
  root: [T('snippets')], partials: [T('snippets')], extname: '.liquid',
  strictFilters: true, jsTruthy: false, ownPropertyOnly: false,
  fs: { // aplica el preprocesado también a los snippets
    readFileSync: f => pre(fs.readFileSync(f, 'utf8')),
    readFile: async f => pre(fs.readFileSync(f, 'utf8')),
    existsSync: f => fs.existsSync(f), exists: async f => fs.existsSync(f),
    resolve: (root, file, ext) => path.resolve(root, file.endsWith(ext) ? file : file + ext),
    contains: () => true, sep: path.sep, dirname: path.dirname,
  },
});

/* ---- filtros de Shopify ---- */
const fmt = c => { const v = (+c || 0) / 100; return 'A$' + (Number.isInteger(v) ? v.toLocaleString('en-AU') : v.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })); };
const BUST = Date.now().toString(36);
engine.registerFilter('asset_url', f => ASSETS + f + (/\.(css|js)$/.test(f) ? '?v=' + BUST : ''));
engine.registerFilter('stylesheet_tag', u => `<link rel="stylesheet" href="${u}">`);
engine.registerFilter('script_tag', u => `<script src="${u}" defer></script>`);
engine.registerFilter('video_tag', (v, ...a) => `<video class="howto__vid" src="${v}" loop muted playsinline></video>`);
engine.registerFilter('money', fmt);
engine.registerFilter('money_without_trailing_zeros', fmt);
engine.registerFilter('money_with_currency', c => fmt(c) + ' AUD');
const src = img => { if (img && img.value) img = img.value; return (img && (img.src || img.url)) || (typeof img === 'string' ? img : ''); };
engine.registerFilter('image_url', src);
engine.registerFilter('video_tag', (v, ...args) => {
  const o = Object.fromEntries(args.filter(Array.isArray)); const cls = o.class ? ` class="${o.class}"` : '';
  return `<video${cls} src="${v.src}" poster="${v.poster || ''}" muted playsinline loop preload="metadata"></video>`;
});
// Logos oficiales (activemerchant/payment_icons, los mismos que dibuja Shopify), guardados en preview/samples/pay
engine.registerFilter('payment_type_svg_tag', t => { const f = path.join(OUT, 'samples', 'pay', t + '.svg'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; });
engine.registerFilter('payment_terms', () => '');
engine.registerFilter('placeholder_svg_tag', (n, c) => `<svg class="${c || ''}" viewBox="0 0 10 16"><rect width="10" height="16"/></svg>`);
const LOCALE = JSON.parse(fs.readFileSync(T('locales/en.default.json'), 'utf8'));
// Como Shopify: busca la clave en locales/en.default.json y completa {{ nombre }} con los argumentos (amount: …)
engine.registerFilter('t', (k, ...args) => {
  const v = String(k).split('.').reduce((o, p) => (o && o[p] !== undefined ? o[p] : undefined), LOCALE);
  if (typeof v !== 'string') return `translation missing: ${k}`;
  const vars = Object.fromEntries(args.filter(Array.isArray));
  return v.replace(/{{\s*(\w+)\s*}}/g, (m, n) => (n in vars ? vars[n] : m));
});
engine.registerFilter('handleize', s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-'));
engine.registerFilter('json', v => JSON.stringify(v));
engine.registerFilter('structured_data', p => JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: p && p.title }));
engine.registerFilter('money_without_currency', c => (c / 100).toFixed(2));

/* ---- etiquetas de Shopify ---- */
function blockTag(name, open, close) {
  engine.registerTag(name, class extends Tag {
    constructor(token, remain, liquid) {
      super(token, remain, liquid);
      this.args = token.args; this.tpls = [];
      const stream = liquid.parser.parseStream(remain);
      stream.on('tag:end' + name, () => stream.stop())
        .on('template', t => this.tpls.push(t))
        .on('end', () => { throw new Error(`tag ${name} not closed`); });
      stream.start();
    }
    * render(ctx, emitter) {
      emitter.write(open(this.args, ctx));
      yield this.liquid.renderer.renderTemplates(this.tpls, ctx, emitter);
      emitter.write(close);
    }
  });
}
engine.registerTag('schema', class extends Tag {
  constructor(token, remain, liquid) { super(token, remain, liquid); while (remain.length) { const t = remain.shift(); if (t.name === 'endschema') break; } }
  render() { return ''; }
});
blockTag('form', args => {
  const attr = {}; for (const m of args.matchAll(/(\w+):\s*'([^']*)'/g)) attr[m[1]] = m[2];
  const action = /'product'/.test(args) ? '/cart/add' : '/contact'; if (/'customer'/.test(args)) attr.id = attr.id || 'waitlist';
  return `<form method="post" action="${action}"${attr.class ? ` class="${attr.class}"` : ''}${attr.id ? ` id="${attr.id}"` : ''}>`;
}, '</form>');
blockTag('paginate', () => '', '');  // la vista previa muestra todo en una página (paginate.pages = 1)
blockTag('style', () => '<style>', '</style>');
blockTag('javascript', () => '<script>', '</script>');
engine.registerTag('section', class extends Tag {
  constructor(token, remain, liquid) { super(token, remain, liquid); this.name = token.args.trim().replace(/['"]/g, ''); }
  * render(ctx) { return yield renderSection(this.name, this.name, {}, ctx.getAll()); }
});

/* ---- datos simulados ---- */
const globals = {
  // Muestra: medios de pago de ejemplo para ver el lugar de los logos (en la tienda salen de Shopify Payments)
  shop: { name: 'DOMA', enabled_payment_types: ['visa', 'master', 'american_express', 'apple_pay', 'google_pay', 'afterpay'] },
  cart: { item_count: 0, total_price: 0, currency: { iso_code: 'AUD' } },
  routes: { root_url: 'index.html', cart_url: '#', cart_add_url: '/cart/add', cart_change_url: '/cart/change', cart_update_url: '/cart/update', all_products_collection_url: 'collection.html', search_url: '#', account_url: '#' },
  settings: { ...JSON.parse(fs.readFileSync(T('config/settings_data.json'), 'utf8')).presets.Default },
  request: { locale: { iso_code: 'en' }, design_mode: false },
  linklists: {}, preview_mode: true,
};

function readSection(type) {
  const src = fs.readFileSync(T(`sections/${type}.liquid`), 'utf8');
  const m = src.match(/{%-?\s*schema\s*-?%}([\s\S]*?){%-?\s*endschema\s*-?%}/);
  const schema = m ? JSON.parse(m[1]) : {};
  return { src: pre(src.replace(m ? m[0] : '', '')), schema };
}
const A = f => ASSETS + f;
const mkProduct = (id, handle, title, price, desc, files) => ({
  id, handle, title, price, url: `product-${handle.split('-').pop()}.html`, description: desc,
  has_only_default_variant: true, available: true, options_with_values: [],
  featured_image: { src: A(files[0][0]) },
  media: files.map(([f, alt]) => ({ media_type: 'image', alt, preview_image: { src: A(f) } })),
  variants: [{ id: id * 10, price, available: true }],
  selected_or_first_available_variant: { id: id * 10, price, available: true, compare_at_price: null },
  metafields: { doma: {} }, tags: [],
});
const PRODUCTS = {
  'styling-hair-wax': mkProduct(1, 'styling-hair-wax', 'Styling Hair Wax', 2495,
    '<p>A 50 g stick that glides straight onto your hair, wet or dry. It smooths frizz and lays baby hairs flat without leaving hair stiff or greasy.</p>',
    [['doma-studio-wax.webp', 'Wax stick and its cap in the studio'], ['doma-hand-wax.jpg', 'Wax stick held in one hand'], ['doma-window-wax.jpg', 'Wax stick and cap on a sunny windowsill'], ['doma-hand-cap.jpg', 'The cap reading Hey! you look really good'], ['doma-window-wax-2.jpg', 'Wax stick by the window']]),
  'styling-brush': mkProduct(2, 'styling-brush', 'Styling Brush', 3495,
    '<p>The brush that finishes what the wax starts. Firm bristles smooth from the root and the curved handle sits comfortably in your hand.</p>',
    [['doma-studio-brush.webp', 'Pink styling brush leaning on its wine box'], ['doma-hand-brush.jpg', 'Styling brush held in one hand'], ['doma-hand-brush-2.jpg', 'Bristles of the styling brush up close'], ['doma-sand-2.jpg', 'Brush and wax stick in the sand']]),
  'doma-kit': mkProduct(3, 'doma-kit', 'The DOMA Kit', 5092,
    '<p>The wax and the brush together: everything you need for a clean look in two minutes, 15% less than buying them separately.</p>',
    [['doma-studio-kit.webp', 'Brush, wax stick and box together'], ['doma-window-trio.jpg', 'Brush, box and wax by the window'], ['doma-beach-hand.jpg', 'The wax cap held up at the beach'], ['doma-sand-1.jpg', 'Wax stick and brush in the sand']]),
};
/* ---- metafields doma.* de cada producto (en la tienda se cargan en el admin; acá, el contenido que tenía cada plantilla) ---- */
const mf = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
const SAMPLE_VIDEO = { src: '/preview/samples/how-to-wax.mp4', poster: A('doma-hand-wax.jpg') };
PRODUCTS['styling-hair-wax'].metafields.doma = mf({
  cutout: { src: A('doma-cut-wax.webp') }, tagline: 'A wax stick for frizz and baby hairs', size: '50 g stick',
  highlights: ['Flexible hold, no wet look', 'Sleek ponytails, buns and slick-backs', 'Fits in any bag'],
  how_to: 'Twist up a little wax.\nGlide it straight onto your hair, along the parting and over the baby hairs.\nBrush it through toward your style.\nCap it and keep it for touch-ups.',
  how_to_video: SAMPLE_VIDEO, upsell: PRODUCTS['doma-kit'], upsell_title: 'Add the brush, save [percent]%',
  panel_color: '#ffb6dc', star_color: '#ffe3f0',
});
PRODUCTS['styling-brush'].metafields.doma = mf({
  cutout: { src: A('doma-cut-brush.webp') }, tagline: 'The brush made to go with the wax', size: 'Firm bristles · curved handle',
  highlights: ['Spreads the wax evenly through your hair', 'Made for polished ponytails', 'Comes boxed, ready to gift'],
  how_to: 'Swipe the wax on first.\nBrush from the root toward your style.\nFor a sleek ponytail, brush back and tie while the hair is still smooth.',
  how_to_video: SAMPLE_VIDEO, how_to_video_on: false, // muestra: video cargado pero apagado
  care: 'Pull loose hairs from the bristles after use and wipe the brush with a damp cloth now and then.',
  upsell: PRODUCTS['doma-kit'], upsell_title: 'Add the wax, save [percent]%', panel_color: '#ffe3f0', star_color: '#ffb6dc',
});
PRODUCTS['doma-kit'].metafields.doma = mf({
  cutout: { src: A('doma-cut-kit.webp') }, tagline: 'Wax stick and brush, [percent]% off together', size: 'Wax + brush · [percent]% off',
  highlights: ['One Styling Hair Wax and one Styling Brush', '15% less than buying them separately', 'Boxed, ready to gift'],
  how_to: 'Swipe the wax along the parting and over the baby hairs.\nBrush it toward your style.\nCap the stick and take it with you.',
  panel_color: '#f6b6d4', star_color: '#ffe3f0',
});
PRODUCTS['doma-kit'].tags = ['kit'];
globals.all_products = PRODUCTS;
globals.collections = { all: { products: Object.values(PRODUCTS) } };
engine.options.globals = globals; // en Shopify los objetos globales (shop, settings…) también se ven dentro de los snippets
globals.pages = { 'how-to': { url: 'how-to.html', title: 'How to use' }, about: { url: 'about.html', title: 'About' }, contact: { url: 'contact.html', title: 'Contact' } };
const resolve = (val, def) => {
  if (def && def.type === 'product' && typeof val === 'string') return PRODUCTS[val] || null;
  if (def && def.type === 'product_list' && Array.isArray(val)) return val.map(h => PRODUCTS[h]).filter(Boolean);
  return val;
};
PRODUCTS['doma-kit'].selected_or_first_available_variant.compare_at_price = 5990;
const withDefaults = (list, given) => Object.fromEntries((list || []).filter(s => s.id).map(s => [s.id, resolve(given && s.id in given ? given[s.id] : (s.default ?? null), s)]));
const defaults = list => Object.fromEntries((list || []).filter(s => s.id).map(s => [s.id, s.default ?? null]));

async function renderSection(id, type, data, scope) {
  const { src, schema } = readSection(type);
  const settings = withDefaults(schema.settings, data.settings);
  const blocks = (data.block_order || Object.keys(data.blocks || {})).map(bid => {
    const b = data.blocks[bid]; const def = (schema.blocks || []).find(x => x.type === b.type) || {};
    return { id: bid, type: b.type, shopify_attributes: '', settings: withDefaults(def.settings, b.settings) };
  });
  const html = await engine.parseAndRender(src, { ...globals, ...scope, section: { id, settings, blocks } });
  return `<div id="shopify-section-${id}" class="shopify-section">${html}</div>`;
}

async function renderTemplate(name, out, extra = {}) {
  const tpl = JSON.parse(fs.readFileSync(T(`templates/${name}.json`), 'utf8'));
  const parts = [];
  const tplObj = { template: { name: name.split('.')[0], suffix: name.split('.')[1] || null } };
  // En Shopify, request, product, page_title y canonical_url se ven también dentro de los snippets
  const pageGlobals = { cart: extra.cart || globals.cart, request: { ...globals.request, page_type: name.split('.')[0], origin: 'https://doma.example' }, product: extra.product, canonical_url: 'https://doma.example/' + out,
    page_title: extra.page_title || 'DOMA · Styling hair wax and brush', page_description: 'A styling wax stick that tames frizz and baby hairs, and the brush made to go with it.' };
  engine.options.globals = { ...globals, ...pageGlobals };
  for (const id of tpl.order) parts.push(await renderSection(id, tpl.sections[id].type, tpl.sections[id], { ...extra, ...tplObj }));
  const layout = pre(fs.readFileSync(T(`layout/${tpl.layout || 'theme'}.liquid`), 'utf8'));
  const html = await engine.parseAndRender(layout, {
    ...globals, ...extra, template: { name: name.split('.')[0], suffix: name.split('.')[1] || null }, content_for_layout: parts.join('\n'), content_for_header: '',
    page_title: extra.page_title || 'DOMA · Styling hair wax and brush',
    page_description: 'A styling wax stick that tames frizz and baby hairs, and the brush made to go with it.',
    canonical_url: 'https://doma.example/' + out, request: { ...globals.request, page_type: name.split('.')[0], origin: 'https://doma.example' },
  });
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, out), html);
  console.log('ok', out, (html.length / 1024).toFixed(1) + ' KB');
}

await renderTemplate('index', 'index.html');
for (const [tpl, handle, out] of [['product', 'styling-hair-wax', 'product-wax.html'], ['product', 'styling-brush', 'product-brush.html'], ['product', 'doma-kit', 'product-kit.html']]) {
  const product = PRODUCTS[handle];
  await renderTemplate(tpl, out, { product, page_title: product.title + ' · DOMA' });
}
await renderTemplate('page.how-to', 'how-to.html', { page: { title: 'How to use' }, page_title: 'How to use · DOMA' });
await renderTemplate('page.about', 'about.html', { page: { title: 'About' }, page_title: 'About · DOMA' });
await renderTemplate('page.contact', 'contact.html', { page: { title: 'Contact' }, page_title: 'Contact · DOMA' });
await renderTemplate('password', 'password.html', { page_title: 'DOMA' });
const SORTS = [['manual', 'Featured'], ['best-selling', 'Best selling'], ['price-ascending', 'Price, low to high'], ['price-descending', 'Price, high to low'], ['created-descending', 'Newest']].map(([value, name]) => ({ value, name }));
const shopCol = (products, extra = {}) => ({ title: 'Shop', url: 'collection.html', products, all_products_count: products.length, filters: [], sort_options: SORTS, default_sort_by: 'manual', sort_by: '', ...extra });
// Muestra de prueba: un producto con variantes (tamaño ficticio, uno agotado) para ver el selector
{
  const base = PRODUCTS['styling-hair-wax'];
  const vs = [['50 g', 2495, true], ['100 g', 3995, true], ['Travel 15 g', 1295, false]].map(([o, price, available], i) => ({ id: 500 + i, price, available, options: [o], title: o }));
  const v = { ...base, id: 5, url: 'product-variants.html', has_only_default_variant: false, variants: vs,
    options_with_values: [{ name: 'Size', position: 1, selected_value: '50 g', values: vs.map(x => x.options[0]) }],
    selected_or_first_available_variant: { ...vs[0], compare_at_price: null } };
  await renderTemplate('product', 'product-variants.html', { product: v, page_title: 'Variants sample · DOMA' });
}
await renderTemplate('404', '404.html', { page_title: 'Page not found · DOMA' });
await renderTemplate('search', 'search.html', { search: { performed: true, results_count: 0, terms: 'shampoo', results: [] }, page_title: 'Search · DOMA' });
// Muestra de prueba: la página del carrito con dos productos
{
  const w = PRODUCTS['styling-hair-wax'], b = PRODUCTS['styling-brush'];
  const line = (p, q, off = 0) => ({ quantity: q, url: p.url, url_to_remove: '#', image: p.featured_image, product: p, variant: { title: 'Default Title' }, original_line_price: p.price * q, final_line_price: p.price * q - off });
  const items = [line(w, 2), line(b, 1)];
  const sum = items.reduce((a, i) => a + i.final_line_price, 0);
  await renderTemplate('cart', 'cart-full.html', { cart: { ...globals.cart, item_count: 3, items, original_total_price: sum, total_discount: 0, discount_applications: [], total_price: sum }, page_title: 'Your bag · DOMA' });
  // Muestra de prueba: la misma bolsa con un código del 10 % (DOMA10 es inventado, solo para ver cómo se ve)
  const off = Math.round(sum / 10);
  const dItems = [line(w, 2, Math.round(w.price * 2 / 10)), line(b, 1, off - Math.round(w.price * 2 / 10))];
  await renderTemplate('cart', 'cart-discount.html', { cart: { ...globals.cart, item_count: 3, items: dItems, original_total_price: sum, total_discount: off,
    discount_applications: [{ title: 'DOMA10', total_allocated_amount: off }], total_price: sum - off }, page_title: 'Your bag · DOMA' });
}
await renderTemplate('collection', 'collection.html', { collection: shopCol(Object.values(PRODUCTS)), paginate: { pages: 1 }, page_title: 'Shop · DOMA' });
// Muestra de prueba: cómo se ve Shop cuando la tienda crece (9 productos repetidos, filtros y 2 páginas de ejemplo)
{
  const soldOut = { ...PRODUCTS['styling-brush'], id: 99, available: false, selected_or_first_available_variant: { ...PRODUCTS['styling-brush'].selected_or_first_available_variant, available: false } };
  const many = [...Object.values(PRODUCTS), soldOut, ...Object.values(PRODUCTS), ...Object.values(PRODUCTS)].slice(0, 9);
  const val = (label, count, active = false) => ({ label, count, active, url_to_add: '#', url_to_remove: '#' });
  const filters = [{ type: 'list', active_values: [{ param_name: 'filter.p.product_type', value: 'Wax' }], values: [val('Wax', 3, true), val('Brushes', 3), val('Kits', 3), val('Travel size', 0)] }];
  await renderTemplate('collection', 'collection-many.html', { collection: shopCol(many, { filters, sort_by: 'best-selling' }),
    paginate: { pages: 2, current_page: 1, next: { url: '#' }, parts: [{ title: 1, is_link: false }, { title: 2, is_link: true, url: '#' }] }, page_title: 'Shop · DOMA' });
}
for (const [name, out, extra] of (globalThis.EXTRA_PAGES || [])) await renderTemplate(name, out, extra);
