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
engine.registerFilter('image_url', img => (img && (img.src || img.url)) || (typeof img === 'string' ? img : ''));
engine.registerFilter('t', k => k);
engine.registerFilter('handleize', s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-'));
engine.registerFilter('json', v => JSON.stringify(v));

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
blockTag('style', () => '<style>', '</style>');
blockTag('javascript', () => '<script>', '</script>');
engine.registerTag('section', class extends Tag {
  constructor(token, remain, liquid) { super(token, remain, liquid); this.name = token.args.trim().replace(/['"]/g, ''); }
  * render(ctx) { return yield renderSection(this.name, this.name, {}, ctx.getAll()); }
});

/* ---- datos simulados ---- */
const globals = {
  shop: { name: 'DOMA' },
  cart: { item_count: 0, total_price: 0, currency: { iso_code: 'AUD' } },
  routes: { root_url: 'index.html', cart_url: '#', cart_add_url: '/cart/add', cart_change_url: '/cart/change', all_products_collection_url: 'collection.html', search_url: '#', account_url: '#' },
  settings: { free_shipping_cents: 6000 },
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
  metafields: { doma: {} },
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
for (const [h, f, line] of [['styling-hair-wax', 'doma-cut-wax.webp', 'A wax stick for frizz and baby hairs'], ['styling-brush', 'doma-cut-brush.webp', 'The brush made to go with the wax'], ['doma-kit', 'doma-cut-kit.webp', 'Wax stick and brush, 15% off together']]) PRODUCTS[h].metafields.doma = { cutout: { src: A(f) }, tagline: line };
globals.all_products = PRODUCTS;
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
  for (const id of tpl.order) parts.push(await renderSection(id, tpl.sections[id].type, tpl.sections[id], { ...extra, ...tplObj }));
  const layout = pre(fs.readFileSync(T(`layout/${tpl.layout || 'theme'}.liquid`), 'utf8'));
  const html = await engine.parseAndRender(layout, {
    ...globals, ...extra, template: { name: name.split('.')[0], suffix: name.split('.')[1] || null }, content_for_layout: parts.join('\n'), content_for_header: '',
    page_title: extra.page_title || 'DOMA · Styling hair wax and brush',
    page_description: 'A styling wax stick that tames frizz and baby hairs, and the brush made to go with it.',
  });
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, out), html);
  console.log('ok', out, (html.length / 1024).toFixed(1) + ' KB');
}

await renderTemplate('index', 'index.html');
for (const [tpl, handle, out] of [['product', 'styling-hair-wax', 'product-wax.html'], ['product.brush', 'styling-brush', 'product-brush.html'], ['product.kit', 'doma-kit', 'product-kit.html']]) {
  const product = PRODUCTS[handle];
  await renderTemplate(tpl, out, { product, page_title: product.title + ' · DOMA' });
}
await renderTemplate('page.how-to', 'how-to.html', { page: { title: 'How to use' }, page_title: 'How to use · DOMA' });
await renderTemplate('page.about', 'about.html', { page: { title: 'About' }, page_title: 'About · DOMA' });
await renderTemplate('page.contact', 'contact.html', { page: { title: 'Contact' }, page_title: 'Contact · DOMA' });
await renderTemplate('password', 'password.html', { page_title: 'DOMA' });
await renderTemplate('collection', 'collection.html', { collection: { title: 'Shop', products: Object.values(PRODUCTS) }, page_title: 'Shop · DOMA' });
for (const [name, out, extra] of (globalThis.EXTRA_PAGES || [])) await renderTemplate(name, out, extra);
