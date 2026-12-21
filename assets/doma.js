/* DOMA · Shopify theme · interaction and motion */
(() => {
  const D = window.DOMA || { routes: {} };
  // Texts from the theme's locale file (Edit theme content), with an English fallback; {{ name }} is filled in
  const T0 = { empty: 'Your hair is waiting. Start with a favourite.', shop: 'Shop DOMA', subtotal: 'Subtotal', total: 'Total',
    freeLeft: "You're {{ amount }} away from free shipping", freeDone: 'Free shipping unlocked', addError: "We couldn't add that. Try again.", updateError: "We couldn't update your bag. Try again.",
    codeRemove: 'Remove code', codeEmpty: 'Type your code first.', codeAlready: 'That code is already on.', codeOn: 'Code on. You save {{ amount }}.',
    codeOnCheckout: 'Code on. The saving shows at checkout.', codeBad: "That code doesn't work with what's in your bag.", codeError: "We couldn't check that code. Try again.",
    codeRemoved: '{{ code }} removed.', codeRemoveError: "We couldn't remove that code. Try again.", add: 'Add to bag', added: 'Added!', soldOut: 'Sold out', unavailable: 'Unavailable',
    emptyTitle: 'Your bag is empty', freeOver: 'Free shipping on orders over {{ amount }}', each: '{{ amount }} each', quantityOf: 'Quantity of {{ name }}',
    oneLess: 'One less', oneMore: 'One more', remove: 'Remove', suggestions: 'Complete the look', favourites: 'Our favourites', addNamed: 'Add {{ name }} to bag', addShort: 'Add' };
  const trHtml = (k, vars = {}) => esc(tr(k, Object.fromEntries(Object.keys(vars).map(n => [n, '@@' + n + '@@']))))
    .replace(/@@(\w+)@@/g, (m, n) => vars[n]);
  // Liquid's t filter already escapes the text (' → &#39;): decode it once so esc() doesn't escape it twice
  const unesc = s => { const ta = document.createElement('textarea'); ta.innerHTML = s; return ta.value; };
  const tr = (k, vars = {}) => String((D.t && D.t[k] && unesc(D.t[k])) || T0[k]).replace(/{{\s*(\w+)\s*}}/g, (m, n) => n in vars ? vars[n] : m);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');

  const money = cents => {
    const v = Math.round(cents) / 100;
    return 'A$' + (Number.isInteger(v) ? v.toLocaleString('en-AU') : v.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  };

  /* ---------- Entrances ---------- */
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -10% 0px' });
  $$('.rise').forEach(el => io.observe(el));

  /* ---------- Kit offer: play the sum once, then count the price down ---------- */
  const comboIO = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    comboIO.unobserve(e.target); e.target.classList.add('is-in');
    const el = $('[data-combo-price]', e.target); if (!el) return;
    const from = +el.dataset.from, to = +el.dataset.to, txt = el.textContent;
    if (reduce || !(from > to)) return;
    const cur = txt.replace(/[\d.,\s]/g, ''), t0 = performance.now() + 900, dur = 1100;
    const fmt = c => cur + (c / 100).toFixed(2);
    el.textContent = fmt(from);
    const step = now => {
      const k = Math.min(1, Math.max(0, (now - t0) / dur)), ease = 1 - Math.pow(1 - k, 3);
      el.textContent = k < 1 ? fmt(Math.round(from + (to - from) * ease)) : txt;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }), { threshold: .3 });
  $$('[data-combo]').forEach(el => comboIO.observe(el));

  /* ---------- Header: always visible, solid once it leaves the hero ---------- */
  const header = $('[data-header]');
  const hero = $('.hero');
  let lastY = scrollY;
  function headerTick() {
    if (!header) return;
    const y = scrollY;
    const solidAt = hero ? hero.offsetTop + hero.offsetHeight - header.offsetHeight : 0;
    header.classList.toggle('is-solid', y > Math.max(8, solidAt));
    lastY = y;
  }

  /* ---------- Mobile menu ---------- */
  const menuBtn = $('[data-menu-toggle]');
  const setMenu = open => {
    document.body.classList.toggle('nav-open', open);
    if (menuBtn) { menuBtn.setAttribute('aria-expanded', open); menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); }
  };
  menuBtn && menuBtn.addEventListener('click', () => setMenu(!document.body.classList.contains('nav-open')));
  $$('.nav a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  $$('[data-menu-close]').forEach(el => el.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('nav-open')) { setMenu(false); menuBtn && menuBtn.focus(); } });

  /* ---------- Ritual: active word and photo follow the scroll ---------- */
  const ritual = $('[data-ritual]');
  let ritualIdx = 0;
  function ritualTick() {
    if (!ritual) return;
    const steps = $$('.ritual__step', ritual);
    let idx = 0;
    steps.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.5) idx = i; });
    if (idx === ritualIdx) return;
    ritualIdx = idx;
    $$('.ritual__list li', ritual).forEach((li, i) => li.classList.toggle('is-on', i === idx));
    $$('.ritual__text p', ritual).forEach((p, i) => p.classList.toggle('is-on', i === idx));
    $$('.ritual__frame img', ritual).forEach((im, i) => im.classList.toggle('is-on', i === idx));
  }

  let ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => { headerTick(); ritualTick(); ticking = false; });
  }, { passive: true });
  headerTick(); ritualTick();

  /* ---------- Bag ---------- */
  const drawer = $('[data-drawer]');
  const toastEl = $('[data-toast]');
  let cart = { items: [], total_price: 0, item_count: 0 };
  const LS = 'doma-preview-cart-au';
  let BAG = [];
  try { BAG = JSON.parse(($('[data-bag-products]') || {}).textContent || '[]'); } catch (e) {}

  function toast(msg) { if (!toastEl) return; toastEl.textContent = msg; toastEl.classList.add('is-on'); clearTimeout(toast.t); toast.t = setTimeout(() => toastEl.classList.remove('is-on'), 2600); }

  async function fetchCart() {
    if (D.preview) { try { cart = JSON.parse(localStorage.getItem(LS)) || cart; } catch (e) {} return cart; }
    const r = await fetch((D.routes.cart || '/cart') + '.js', { headers: { Accept: 'application/json' } });
    cart = await r.json(); return cart;
  }
  // Preview only (no store): DOMA10 takes 10% off so the discount states can be seen. Any other code fails.
  const PREVIEW_CODES = { DOMA10: 10 };
  function saveLocal() {
    cart.item_count = cart.items.reduce((a, i) => a + i.quantity, 0);
    const sub = cart.items.reduce((a, i) => a + i.quantity * i.price, 0);
    cart.discount_codes = (cart.discount_codes || []).map(d => ({ code: d.code, applicable: !!PREVIEW_CODES[d.code.toUpperCase()] && sub > 0 }));
    cart.cart_level_discount_applications = cart.discount_codes.filter(d => d.applicable)
      .map(d => ({ title: d.code.toUpperCase(), total_allocated_amount: Math.round(sub * PREVIEW_CODES[d.code.toUpperCase()] / 100) }));
    cart.original_total_price = sub;
    cart.total_discount = cart.cart_level_discount_applications.reduce((a, d) => a + d.total_allocated_amount, 0);
    cart.total_price = sub - cart.total_discount;
    localStorage.setItem(LS, JSON.stringify(cart));
  }
  async function addItems(list) {
    if (D.preview || list.some(i => !i.id)) {
      if (!D.preview) { toast('Connect the products in the theme editor'); return false; }
      list.forEach(it => {
        const key = it.id || it.name;
        const ex = cart.items.find(i => i.key === key);
        ex ? ex.quantity += it.quantity : cart.items.push({ key, title: it.name, price: +it.price, quantity: it.quantity, image: it.img });
      });
      saveLocal(); return true;
    }
    const r = await fetch((D.routes.cartAdd || '/cart/add') + '.js', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ items: list.map(i => ({ id: +i.id, quantity: i.quantity })) }) });
    if (!r.ok) { const e = await r.json().catch(() => ({})); toast(e.description || tr('addError')); return false; }
    await fetchCart(); return true;
  }
  async function changeLine(key, quantity) {
    if (D.preview) { const it = cart.items.find(i => i.key === key); if (it) it.quantity = quantity; cart.items = cart.items.filter(i => i.quantity > 0); saveLocal(); }
    else {
      const r = await fetch((D.routes.cartChange || '/cart/change') + '.js', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ id: key, quantity }) }).catch(() => null);
      if (r && r.ok) cart = await r.json();
      else { const e = r ? await r.json().catch(() => ({})) : {}; toast(e.description || e.message || tr('updateError')); await fetchCart().catch(() => {}); }
    }
    render();
  }

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function render() {
    $$('[data-cart-count]').forEach(el => el.textContent = cart.item_count);
    $$('[data-quick]').forEach(q => {
      const it = cart.items.find(i => String(i.variant_id || i.key) === String(q.dataset.id));
      const n = it ? it.quantity : 0;
      const out = $('[data-quick-n]', q);
      if (out.textContent !== String(n) && n > 0) { out.textContent = n; out.classList.remove('is-tick'); void out.offsetWidth; out.classList.add('is-tick'); }
      q.classList.toggle('is-open', n > 0);
    });
    $$('.bag-btn').forEach(b => { b.classList.toggle('is-empty', !cart.item_count); b.setAttribute('aria-label', `Open cart, ${cart.item_count} items`); });
    const box = $('[data-cart-items]'); if (!box) return;
    const panel = $('.drawer__panel');
    if (panel) panel.classList.toggle('is-empty', !cart.items.length);
    const info = id => BAG.find(p => String(p.id) === String(id)) || {};
    if (!cart.items.length) {
      box.innerHTML = `<div class="drawer__empty"><span class="drawer__empty-star" aria-hidden="true"></span><p class="drawer__empty-title">${esc(tr('emptyTitle'))}</p><p>${esc(tr('empty'))}</p></div>`;
    } else {
      box.innerHTML = cart.items.map((i, n) => {
        const p = info(i.variant_id || i.key);
        const unit = i.final_price || i.price;
        const meta = [p.size, i.quantity > 1 ? tr('each', { amount: money(unit) }) : ''].filter(Boolean).join(' · ');
        return `
        <div class="line" style="--panel: ${esc(p.panel || '#ffe3f0')}; --i: ${n}">
          <a class="line__pic" href="${esc(i.url || p.url || '#')}" tabindex="-1" aria-hidden="true"><img src="${esc(p.img || i.image || (i.featured_image && i.featured_image.url) || '')}" alt=""></a>
          <div class="line__body">
            <div class="line__top">
              <a class="line__name" href="${esc(i.url || p.url || '#')}">${esc(i.product_title || i.title)}</a>
              <span class="line__price">${i.original_line_price > i.final_line_price ? `<s>${money(i.original_line_price)}</s> ` : ''}${money(i.final_line_price || i.price * i.quantity)}</span>
            </div>
            ${meta ? `<p class="line__meta">${esc(meta)}</p>` : ''}
            <div class="line__bottom">
              <div class="stepper stepper--pill" role="group" aria-label="${esc(tr('quantityOf', { name: i.product_title || i.title }))}">
                <button type="button" data-line="${esc(i.key)}" data-q="${i.quantity - 1}" aria-label="${esc(tr('oneLess'))}">&minus;</button>
                <output>${i.quantity}</output>
                <button type="button" data-line="${esc(i.key)}" data-q="${i.quantity + 1}" aria-label="${esc(tr('oneMore'))}">+</button>
              </div>
              <button type="button" class="line__remove" data-line="${esc(i.key)}" data-q="0">${esc(tr('remove'))}</button>
            </div>
          </div>
        </div>`;
      }).join('');
    }
    // Suggestions: products not in the bag yet, two at most
    const more = $('[data-bag-more]'), list = $('[data-bag-more-list]');
    if (more && list) {
      const inBag = new Set(cart.items.map(i => String(i.variant_id || i.key)));
      const picks = BAG.filter(p => p.available && !inBag.has(String(p.id))).slice(0, cart.items.length ? 2 : 3);
      more.hidden = !picks.length;
      $('.drawer__more-title', more).textContent = cart.items.length ? tr('suggestions') : tr('favourites');
      list.innerHTML = picks.map(p => `
        <div class="pick" style="--panel: ${esc(p.panel)}">
          <a class="pick__pic" href="${esc(p.url)}" tabindex="-1" aria-hidden="true"><img src="${esc(p.img)}" alt="" loading="lazy"></a>
          <div class="pick__body"><a class="pick__name" href="${esc(p.url)}">${esc(p.title)}</a><span class="pick__price">${money(p.price)}</span></div>
          <button type="button" class="pick__add" data-bag-add="${esc(p.id)}" aria-label="${esc(tr('addNamed', { name: p.title }))}">${esc(tr('addShort'))}</button>
        </div>`).join('');
    }
    const foot = $('[data-bag-foot]'); if (foot) foot.hidden = !cart.items.length;
    renderSum();
    $$('[data-cart-total]', drawer || document).forEach(el => el.textContent = money(cart.total_price));
    const fr = $('[data-free]');
    if (fr) {
      const goal = +fr.dataset.free, left = Math.max(0, goal - cart.total_price);
      fr.classList.toggle('is-done', !left && cart.total_price > 0);
      $('[data-free-text]').innerHTML = !cart.total_price ? trHtml('freeOver', { amount: `<b>${money(goal)}</b>` }) : left ? trHtml('freeLeft', { amount: `<b>${money(left)}</b>` }) : `<b>${esc(tr('freeDone'))}</b>`;
      $('[data-free-bar]').style.width = Math.min(100, cart.total_price / goal * 100) + '%';
    }
  }

  /* ---------- Bag summary and discount codes ---------- */
  // Every discount in the cart (kit offer, codes), added up by name: line-level and cart-level
  function discountLines() {
    const by = new Map();
    const add = (t, a) => { if (a > 0) by.set(t, (by.get(t) || 0) + a); };
    cart.items.forEach(i => (i.line_level_discount_allocations || []).forEach(d => add(d.discount_application.title, d.amount)));
    // /cart.js lists the applications themselves; /cart/update.js lists allocations ({ amount, discount_application })
    (cart.cart_level_discount_applications || []).forEach(d => d.discount_application
      ? add(d.discount_application.title, d.amount)
      : add(d.title, d.total_allocated_amount));
    return [...by];
  }
  function renderSum() {
    if (D.preview && onCartPage()) return; // preview: the cart page is a fixed sample, not the stored bag
    const off = discountLines();
    const sub = cart.original_total_price || cart.items.reduce((a, i) => a + (i.original_line_price || i.price * i.quantity), 0);
    const rows = (off.length ? `<div class="sum__row"><dt>${esc(tr('subtotal'))}</dt><dd>${money(sub)}</dd></div>` +
      off.map(([t, a]) => `<div class="sum__row sum__row--off"><dt>${esc(t)}</dt><dd>&minus;${money(a)}</dd></div>`).join('') : '') +
      `<div class="sum__row sum__row--total"><dt>${esc(tr('total'))}</dt><dd data-cart-total>${money(cart.total_price)}</dd></div>`;
    $$('[data-cart-sum]').forEach(el => { if (el.innerHTML !== rows) el.innerHTML = rows; });
    const codes = appliedCodes();
    $$('[data-code-chips]').forEach(ul => {
      ul.innerHTML = codes.map(c => `<li class="chip"><span>${esc(c)}</span><button type="button" data-code-remove="${esc(c)}" aria-label="${esc(tr('codeRemove'))} ${esc(c)}"><i></i><i></i></button></li>`).join('');
    });
    $$('[data-code]').forEach(box => box.classList.toggle('is-empty', !cart.items.length));
  }
  const appliedCodes = () => (cart.discount_codes || []).filter(d => d.applicable !== false).map(d => d.code);
  const sameCode = (a, b) => a.toUpperCase() === b.toUpperCase();
  async function setCodes(list) {
    if (D.preview) { cart.discount_codes = list.map(code => ({ code })); saveLocal(); return true; }
    const r = await fetch((D.routes.cartUpdate || '/cart/update') + '.js', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ discount: list.join(',') }) }).catch(() => null);
    if (!r || !r.ok) return false;
    cart = await r.json(); return true;
  }
  function codeMsg(box, text, bad) {
    const m = $('[data-code-msg]', box); m.textContent = text; m.classList.toggle('is-bad', !!bad);
    $('[data-code-input]', box).setAttribute('aria-invalid', bad ? 'true' : 'false');
    m.classList.remove('is-in'); void m.offsetWidth; if (text) m.classList.add('is-in');
    // good news clears itself: the chip and the discount line stay as proof
    clearTimeout(m.t); if (text && !bad) m.t = setTimeout(() => { m.textContent = ''; }, 3200);
  }
  // On the cart page the lines are drawn by Shopify: reload them after a code changes the prices
  const onCartPage = () => !!$('.cartpage');
  async function applyCode(box) {
    const inp = $('[data-code-input]', box), btn = $('[data-code-apply]', box);
    const code = inp.value.trim();
    if (!code) { codeMsg(box, tr('codeEmpty'), true); inp.focus(); return; }
    if (appliedCodes().some(c => sameCode(c, code))) { codeMsg(box, tr('codeAlready')); inp.value = ''; return; }
    if (btn.getAttribute('aria-busy') === 'true') return;
    btn.setAttribute('aria-busy', 'true'); box.classList.add('is-busy'); codeMsg(box, '');
    const before = cart.total_discount || 0, keep = appliedCodes();
    let ok = await setCodes([...keep, code]);
    const hit = ok && (cart.discount_codes || []).find(d => sameCode(d.code, code));
    // Shopify marks each code applicable true/false; if that flag is missing, a lower total means it worked
    const works = hit && ('applicable' in hit ? hit.applicable : (cart.total_discount || 0) > before);
    if (ok && works) {
      const saved = (cart.total_discount || 0) - before;
      inp.value = '';
      const tg = $('[data-code-toggle]', box); // in the bag the field folds away; the chip shows the code
      if (tg) { box.classList.remove('is-open', 'is-opening'); tg.setAttribute('aria-expanded', 'false'); tg.focus(); }
      codeMsg(box, saved > 0 ? tr('codeOn', { amount: money(saved) }) : tr('codeOnCheckout'));
      if (onCartPage()) { location.reload(); return; }
    } else {
      if (ok && hit) await setCodes(keep); // leave the cart as it was
      codeMsg(box, ok ? tr('codeBad') : tr('codeError'), true);
      inp.focus(); inp.select();
    }
    btn.removeAttribute('aria-busy'); box.classList.remove('is-busy');
    render();
  }
  async function removeCode(box, code) {
    box.classList.add('is-busy');
    const ok = await setCodes(appliedCodes().filter(c => !sameCode(c, code)));
    box.classList.remove('is-busy');
    if (!ok) { codeMsg(box, tr('codeRemoveError'), true); return; }
    if (onCartPage()) { location.reload(); return; }
    codeMsg(box, tr('codeRemoved', { code: code.toUpperCase() }));
    render(); $('[data-code-input]', box).focus();
  }
  document.addEventListener('keydown', e => {
    const inp = e.target.closest && e.target.closest('[data-code-input]');
    if (inp && e.key === 'Enter') { e.preventDefault(); applyCode(inp.closest('[data-code]')); }
  });

  let lastFocus;
  function openCart() { if (!drawer) return; lastFocus = document.activeElement; render(); drawer.classList.add('is-open', 'is-entering'); document.documentElement.classList.add('bag-open'); clearTimeout(openCart.t); openCart.t = setTimeout(() => drawer.classList.remove('is-entering'), 1200); drawer.setAttribute('aria-hidden', 'false'); setTimeout(() => $('.drawer__close', drawer).focus(), 60); }
  function closeCart() { if (!drawer) return; drawer.classList.remove('is-open'); document.documentElement.classList.remove('bag-open'); drawer.setAttribute('aria-hidden', 'true'); lastFocus && lastFocus.focus && lastFocus.focus(); }

  /* Instant feedback: show the new count before the store answers; render() puts the real numbers back */
  function preCount(delta) { $$('[data-cart-count]').forEach(el => el.textContent = (cart.item_count || 0) + delta); $$('.bag-btn').forEach(b => b.classList.remove('is-empty')); }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function flyFrom(btn, img) {
    const target = $('.bag-btn'); if (!target) return;
    const bump = () => { target.classList.remove('is-bump'); void target.offsetWidth; target.classList.add('is-bump'); };
    if (reduce || !img) { bump(); return; }
    const a = btn.getBoundingClientRect(), b = target.getBoundingClientRect();
    const f = document.createElement('img'); f.src = img; f.className = 'fly'; f.alt = '';
    f.style.left = a.left + a.width / 2 - 32 + 'px'; f.style.top = a.top + a.height / 2 - 32 + 'px';
    document.body.appendChild(f);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    f.animate([
      { transform: 'translate(0,0) scale(.6)', opacity: 0 },
      { transform: `translate(${dx * .45}px, ${dy * .45 - 90}px) scale(1)`, opacity: 1, offset: .45 },
      { transform: `translate(${dx}px, ${dy}px) scale(.3)`, opacity: .5 }
    ], { duration: 750, easing: 'cubic-bezier(.5,0,.2,1)' }).onfinish = () => { f.remove(); bump(); };
  }

  document.addEventListener('click', async e => {
    const qa = e.target.closest('[data-quick-add], [data-quick-step]');
    if (qa) {
      e.preventDefault();
      const q = qa.closest('[data-quick]'), step = qa.dataset.quickStep ? +qa.dataset.quickStep : 1;
      const it = cart.items.find(i => String(i.variant_id || i.key) === String(q.dataset.id));
      const n = it ? it.quantity : 0;
      if (step > 0) {
        const out = $('[data-quick-n]', q);
        out.textContent = n + 1; out.classList.remove('is-tick'); void out.offsetWidth; out.classList.add('is-tick');
        q.classList.add('is-open'); preCount(1);
        if (!n) flyFrom(qa, q.dataset.img); else { const bag = $('.bag-btn'); if (bag) { bag.classList.remove('is-bump'); void bag.offsetWidth; bag.classList.add('is-bump'); } }
        await addItems([{ id: q.dataset.id, quantity: 1, name: q.dataset.name, price: q.dataset.price, img: q.dataset.img }]);
        render();
      } else if (it) {
        await changeLine(D.preview ? it.key : (it.key || q.dataset.id), n - 1);
      }
      return;
    }
    const ba = e.target.closest('[data-bag-add]');
    if (ba) {
      e.preventDefault();
      if (ba.classList.contains('is-busy')) return;
      ba.classList.add('is-busy');
      const p = BAG.find(x => String(x.id) === ba.dataset.bagAdd) || {};
      const ok = await addItems([{ id: ba.dataset.bagAdd, quantity: 1, name: p.title, price: p.price, img: p.img }]);
      ba.classList.remove('is-busy');
      if (ok) { render(); const bag = $('.bag-btn'); if (bag) { bag.classList.remove('is-bump'); void bag.offsetWidth; bag.classList.add('is-bump'); } }
      return;
    }
    const add = e.target.closest('[data-add]');
    if (add) {
      e.preventDefault();
      if (add.disabled || add.getAttribute('aria-busy') === 'true') return;
      add.setAttribute('aria-busy', 'true');
      const qty = +add.dataset.qty || 1, lab = $('.buy__label', add), old = lab.textContent;
      flyFrom(add, add.dataset.img); preCount(qty);
      add.classList.add('is-added'); lab.textContent = tr('added');
      const [ok] = await Promise.all([addItems([{ id: add.dataset.add, quantity: qty, name: add.dataset.name, price: add.dataset.price, img: add.dataset.img }]), wait(450)]);
      add.removeAttribute('aria-busy');
      setTimeout(() => { add.classList.remove('is-added'); lab.textContent = old; }, 1200);
      render(); if (ok) openCart(); else { add.classList.remove('is-added'); lab.textContent = old; }
      return;
    }
    const tg = e.target.closest('[data-code-toggle]');
    if (tg) {
      const box = tg.closest('[data-code]'), open = !box.classList.contains('is-open');
      box.classList.toggle('is-open', open); box.classList.toggle('is-opening', open); tg.setAttribute('aria-expanded', open);
      if (open) $('[data-code-input]', box).focus();
      return;
    }
    const ap = e.target.closest('[data-code-apply]');
    if (ap) { applyCode(ap.closest('[data-code]')); return; }
    const rm = e.target.closest('[data-code-remove]');
    if (rm) { removeCode(rm.closest('[data-code]'), rm.dataset.codeRemove); return; }
    if (e.target.closest('[data-cart-open]')) { openCart(); return; }
    if (e.target.closest('[data-cart-close]')) { closeCart(); return; }
    const ln = e.target.closest('[data-line]');
    if (ln && !ln.closest('.line').classList.contains('is-busy')) { ln.closest('.line').classList.add('is-busy'); changeLine(ln.dataset.line, +ln.dataset.q); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeCart(); setMenu(false); } });
  // Keep Tab inside the open bag, or inside the open mobile menu (its button plus its links)
  document.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    let box = null;
    if (drawer && drawer.classList.contains('is-open')) box = [...$$('a[href], button:not([disabled]), input, [tabindex="0"]', drawer)];
    else if (document.body.classList.contains('nav-open') && menuBtn && getComputedStyle(menuBtn).display !== 'none') box = [menuBtn, ...$$('#site-nav a[href]')];
    if (!box || !box.length) return;
    box = box.filter(el => el.offsetParent !== null || el === menuBtn);
    const first = box[0], last = box[box.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    else if (!box.includes(document.activeElement)) { e.preventDefault(); first.focus(); }
  });
  fetchCart().then(render);

  /* ---------- Product page ---------- */
  $$('.pdp').forEach(pdp => {
    const add = $('[data-pdp-add]', pdp), qtyOut = $('[data-pdp-qty]', pdp);
    const prices = $$('[data-pdp-price]');
    const bar = $('[data-pdp-bar]');
    let qty = 1;
    const paint = () => {
      qtyOut.textContent = qty; add.dataset.qty = qty;
      prices.forEach(p => { p.textContent = money(+add.dataset.price * qty); });
    };
    $$('[data-pdp-step]', pdp).forEach(b => b.addEventListener('click', () => { qty = Math.max(1, Math.min(9, qty + +b.dataset.pdpStep)); paint(); }));
    const vjson = $('[data-pdp-variants]', pdp);
    if (vjson) {
      const variants = JSON.parse(vjson.textContent);
      const first = $('.buy__label', add).textContent.trim();
      const label = first === tr('soldOut') ? tr('add') : first;
      // a value is crossed out when no in-stock variant has it together with the other picked values
      const markOut = picked => $$('.pdp__opt', pdp).forEach((f, oi) => $$('input', f).forEach(inp => {
        const out = !variants.some(x => x.available && x.options[oi] === inp.value && x.options.every((o, j) => j === oi || !picked[j] || o === picked[j]));
        inp.parentElement.classList.toggle('is-out', out);
      }));
      markOut($$('.pdp__opt', pdp).map(f => ($('input:checked', f) || {}).value));
      pdp.addEventListener('change', () => {
        const picked = $$('.pdp__opt', pdp).map(f => ($('input:checked', f) || {}).value);
        const v = variants.find(x => x.options.every((o, i) => o === picked[i]));
        const lab = $('.buy__label', add), proxy = bar && $('[data-pdp-proxy]', bar);
        markOut(picked);
        if (!v) { add.disabled = true; lab.textContent = tr('unavailable'); if (proxy) { proxy.disabled = true; $('.buy__label', proxy).textContent = tr('unavailable'); } return; }
        add.dataset.add = v.id; add.dataset.price = v.price; add.disabled = !v.available;
        lab.textContent = v.available ? label : tr('soldOut');
        if (proxy) { proxy.disabled = !v.available; $('.buy__label', proxy).textContent = lab.textContent; }
        const u = new URL(location.href); u.searchParams.set('variant', v.id); history.replaceState(null, '', u);
        paint();
      });
    }
    if (bar && 'IntersectionObserver' in window) {
      // Shown only while the product section is on screen and its own button has scrolled away,
      // so it never sits over the sections that follow.
      let btnAbove = false, inPdp = true;
      const set = () => { const on = btnAbove && inPdp; bar.classList.toggle('is-on', on); bar.setAttribute('aria-hidden', !on); $('[data-pdp-proxy]', bar).tabIndex = on ? 0 : -1; };
      new IntersectionObserver(([en]) => { btnAbove = !en.isIntersecting && en.boundingClientRect.top < 0; set(); }).observe(add);
      new IntersectionObserver(([en]) => { inPdp = en.isIntersecting; set(); }, { rootMargin: '0px 0px -120px 0px' }).observe(pdp);
      $('[data-pdp-proxy]', bar).addEventListener('click', () => add.click());
    }
  });

  /* ---------- Carousels (product photos, featured products) ---------- */
  $$('[data-carousel]').forEach(c => {
    const track = $('[data-track]', c), slides = [...track.children];
    if (!slides.length) return;
    const prev = $('[data-prev]', c), next = $('[data-next]', c), idx = $('[data-pdp-index]', c);
    const thumbs = $$('[data-go]', c);
    let cur = -1;
    const step = () => slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : track.clientWidth;
    const go = i => { i = Math.max(0, Math.min(slides.length - 1, i)); track.scrollTo({ left: slides[i].offsetLeft - slides[0].offsetLeft, behavior: reduce ? 'auto' : 'smooth' }); };
    const update = () => {
      const i = Math.min(slides.length - 1, Math.round(track.scrollLeft / step()));
      const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
      if (prev) prev.disabled = track.scrollLeft <= 4;
      if (next) next.disabled = atEnd;
      if (i === cur) return; cur = i;
      if (idx) idx.textContent = i + 1;
      thumbs.forEach(t => t.setAttribute('aria-current', +t.dataset.go === i ? 'true' : 'false'));
      const t = thumbs.find(x => +x.dataset.go === i && x.classList.contains('pdp__thumb'));
      if (t) { const box = t.parentElement; box.scrollTo({ top: t.offsetTop - box.clientHeight / 2 + t.clientHeight / 2, left: t.offsetLeft - box.clientWidth / 2 + t.clientWidth / 2, behavior: 'smooth' }); }
    };
    let raf;
    track.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); }, { passive: true });
    addEventListener('resize', update);
    prev && prev.addEventListener('click', () => go(cur - 1));
    next && next.addEventListener('click', () => go(cur + 1));
    thumbs.forEach(t => t.addEventListener('click', () => go(+t.dataset.go)));
    track.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); } });
    update();
  });

  /* ---------- How to use carousel: one step at a time, videos play in turn, tabs fill like story bars ---------- */
  $$('[data-reel]').forEach(sec => {
    const track = $('[data-reel-track]', sec), cards = $$('.reel__card', sec), tabs = $$('[data-reel-go]', sec);
    if (!track || !cards.length) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const IMAGE_MS = 6000;
    let cur = 0, inView = false, t0 = 0, raf = 0;
    const vid = i => $('video', cards[i]);
    const goTo = (i, smooth = true) => {
      i = (i + cards.length) % cards.length;
      const c = cards[i];
      track.scrollTo({ left: c.offsetLeft - (track.clientWidth - c.offsetWidth) / 2, behavior: smooth && !still ? 'smooth' : 'auto' });
      setActive(i);
    };
    const setActive = i => {
      if (i === cur && cards[i].classList.contains('is-on') && t0) return;
      cur = i; t0 = performance.now();
      cards.forEach((c, k) => c.classList.toggle('is-on', k === i));
      tabs.forEach((t, k) => { t.classList.toggle('is-on', k === i); t.classList.toggle('is-done', k < i); $('.reel__bar i', t).style.removeProperty('--p'); });
      cards.forEach((c, k) => { const v = vid(k); if (!v) return; if (k === i && inView && !still) { v.currentTime = 0; v.play().catch(() => {}); } else v.pause(); });
    };
    const loop = now => {
      raf = requestAnimationFrame(loop);
      if (!inView || still) return;
      const v = vid(cur);
      const p = v && v.duration ? v.currentTime / v.duration : Math.min(1, (now - t0) / IMAGE_MS);
      $('.reel__bar i', tabs[cur]).style.setProperty('--p', p.toFixed(3));
      if (!v && p >= 1) goTo(cur + 1);
    };
    cards.forEach((c, k) => { const v = vid(k); if (v) { v.muted = true; v.loop = false; v.addEventListener('ended', () => { if (k === cur) goTo(cur + 1); }); } });
    // follow the swipe: the card nearest the middle becomes the active one
    let st;
    track.addEventListener('scroll', () => {
      clearTimeout(st);
      st = setTimeout(() => {
        const mid = track.scrollLeft + track.clientWidth / 2;
        let best = 0, d = Infinity;
        cards.forEach((c, k) => { const dd = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (dd < d) { d = dd; best = k; } });
        if (best !== cur) setActive(best);
      }, 90);
    }, { passive: true });
    tabs.forEach((t, k) => t.addEventListener('click', () => goTo(k)));
    $('[data-reel-prev]', sec)?.addEventListener('click', () => goTo(cur - 1));
    $('[data-reel-next]', sec)?.addEventListener('click', () => goTo(cur + 1));
    cards.forEach((c, k) => c.addEventListener('click', () => { if (k !== cur) goTo(k); }));
    sec.addEventListener('keydown', e => { if (e.key === 'ArrowRight') goTo(cur + 1); if (e.key === 'ArrowLeft') goTo(cur - 1); });
    // drag with a mouse
    let sx = 0, sl = 0, down = false, moved = false;
    track.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; sl = track.scrollLeft; });
    addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 4) { moved = true; track.classList.add('is-drag'); } track.scrollLeft = sl - dx; });
    addEventListener('pointerup', e => {
      if (!down) return; down = false; track.classList.remove('is-drag');
      if (moved) { const dx = e.clientX - sx; goTo(Math.abs(dx) > 60 ? cur + (dx < 0 ? 1 : -1) : cur); }
    });
    new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      const v = vid(cur);
      if (inView) { t0 = performance.now(); if (v && !still) v.play().catch(() => {}); } else if (v) v.pause();
    }, { threshold: .4 }).observe(track);
    raf = requestAnimationFrame(loop);
    addEventListener('resize', () => goTo(cur, false));
    goTo(0, false);
  });

  /* ---------- Videos (snippets/vid.liquid): play only on screen, one with sound at a time ---------- */
  const vidStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vids = $$('[data-vid]');
  // a video someone paused stays paused; one the phone refused to autoplay shows the play button
  const tryPlay = (box, v) => v.play().then(() => box.classList.remove('is-paused')).catch(() => box.classList.add('is-paused'));
  const vidIO = new IntersectionObserver(entries => entries.forEach(e => {
    const box = e.target, v = $('video', box); if (!v) return;
    if (e.isIntersecting && !vidStill && !box.dataset.userPaused) tryPlay(box, v); else if (!e.isIntersecting) v.pause();
  }), { threshold: .5 });
  vids.forEach(box => {
    const v = $('video', box), btn = $('[data-vid-sound]', box); if (!v) return;
    v.muted = true; v.removeAttribute('controls');
    if (vidStill) box.classList.add('is-paused');
    vidIO.observe(box);
    const toggle = () => {
      if (v.paused) { delete box.dataset.userPaused; tryPlay(box, v); }
      else { v.pause(); box.dataset.userPaused = '1'; box.classList.add('is-paused'); }
    };
    $('[data-vid-play]', box)?.addEventListener('click', toggle);
    v.addEventListener('click', toggle);
    btn && btn.addEventListener('click', () => {
      const on = v.muted;
      vids.forEach(o => { if (o === box) return; const ov = $('video', o); if (ov) ov.muted = true; o.classList.remove('is-sound'); $('[data-vid-sound]', o)?.setAttribute('aria-pressed', 'false'); });
      v.muted = !on; box.classList.toggle('is-sound', on); btn.setAttribute('aria-pressed', on);
      if (on && v.paused) v.play().catch(() => {});
    });
  });

  /* ---------- Cart page: own − / + around the quantity, then the bag updates ---------- */
  $$('[data-cart-step]').forEach(g => {
    const inp = $('input', g);
    $$('[data-step]', g).forEach(b => b.addEventListener('click', () => {
      inp.value = Math.max(0, (+inp.value || 0) + +b.dataset.step);
      const f = g.closest('form'), up = f && f.querySelector('[name="update"]');
      g.classList.add('is-busy');
      up ? f.requestSubmit(up) : f && f.submit();
    }));
  });

  /* ---------- Shop: sort menu (own listbox, no native select) ---------- */
  $$('[data-sort]').forEach(box => {
    const btn = $('[data-sort-btn]', box), links = $$('a', box);
    const set = open => { box.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', open); };
    btn.addEventListener('click', () => { const open = !box.classList.contains('is-open'); set(open); if (open) (box.querySelector('[aria-selected="true"] a') || links[0])?.focus(); });
    box.addEventListener('keydown', e => {
      const i = links.indexOf(document.activeElement);
      if (e.key === 'Escape') { set(false); btn.focus(); }
      if (e.key === 'ArrowDown' && i > -1) { e.preventDefault(); links[Math.min(links.length - 1, i + 1)].focus(); }
      if (e.key === 'ArrowUp' && i > -1) { e.preventDefault(); links[Math.max(0, i - 1)].focus(); }
    });
    document.addEventListener('click', e => { if (!box.contains(e.target)) set(false); });
    box.addEventListener('focusout', e => { if (!box.contains(e.relatedTarget)) set(false); });
  });

  /* ---------- Photo viewer: tap a product photo to see it whole ---------- */
  $$('[data-zoom]').forEach(gal => {
    const imgs = $$('img', gal);
    let lb, track, prev, next, count, opener;
    const build = () => {
      lb = document.createElement('dialog'); lb.className = 'lb'; lb.setAttribute('aria-label', 'Photos');
      lb.innerHTML = `<div class="lb__track">${imgs.map((im, i) => `<figure class="lb__slide${im.closest('.pdp__slide--panel') ? ' lb__slide--panel' : ''}"><img src="${esc(im.dataset.full || im.currentSrc || im.src)}" alt="${esc(im.alt)}" loading="${i ? 'lazy' : 'eager'}"></figure>`).join('')}</div>
        <button type="button" class="lb__close" aria-label="Close">&times;</button>
        <button type="button" class="lb__nav lb__nav--prev" aria-label="Previous photo">&lsaquo;</button>
        <button type="button" class="lb__nav lb__nav--next" aria-label="Next photo">&rsaquo;</button>
        <p class="lb__count" aria-live="polite"></p>`;
      document.body.appendChild(lb);
      track = $('.lb__track', lb); prev = $('.lb__nav--prev', lb); next = $('.lb__nav--next', lb); count = $('.lb__count', lb);
      const at = () => Math.round(track.scrollLeft / track.clientWidth);
      const sync = () => { const i = at(); count.textContent = `${i + 1} / ${imgs.length}`; prev.disabled = i === 0; next.disabled = i === imgs.length - 1; };
      track.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
      prev.onclick = () => track.scrollBy({ left: -track.clientWidth, behavior: reduce ? 'auto' : 'smooth' });
      next.onclick = () => track.scrollBy({ left: track.clientWidth, behavior: reduce ? 'auto' : 'smooth' });
      $('.lb__close', lb).onclick = () => lb.close();
      lb.addEventListener('click', e => { if (e.target.classList.contains('lb__slide')) lb.close(); });
      lb.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') prev.click(); if (e.key === 'ArrowRight') next.click(); });
      lb.addEventListener('close', () => { document.documentElement.style.overflow = ''; opener && opener.focus({ preventScroll: true }); });
      lb.sync = sync;
    };
    gal.addEventListener('click', e => {
      const fig = e.target.closest('.pdp__slide'); if (!fig) return;
      if (!lb) build();
      const i = imgs.indexOf($('img', fig));
      opener = gal; document.documentElement.style.overflow = 'hidden';
      lb.showModal(); track.scrollLeft = i * track.clientWidth; lb.sync(); $('.lb__close', lb).focus();
    });
  });

  /* ---------- Product details: open side by side on desktop, folded on phones ---------- */
  if (matchMedia('(max-width: 759px)').matches) $$('[data-fold]').forEach((d, i) => { if (i) d.open = false; });

  /* ---------- Remembered email: every sign-up form saves it so checkout can start with it ---------- */
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
  };
  const savedEmail = () => store.get('doma:email');
  $$('form').forEach(f => {
    const inp = $('input[name="contact[email]"]', f); if (!inp) return;
    f.addEventListener('submit', () => { const v = inp.value.trim(); if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) store.set('doma:email', v); });
  });
  // Bag: the checkout link carries the email (Shopify fills the contact field with checkout[email])
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[data-checkout]'); const m = savedEmail();
    if (!a || !m) return;
    const u = new URL(a.getAttribute('href'), location.href); u.searchParams.set('checkout[email]', m); a.href = u.href;
  }, true);
  // Cart page: save the quantities first, then go to checkout with the email
  const cartForm = $('form.cartpage');
  if (cartForm) cartForm.addEventListener('submit', async e => {
    const m = savedEmail();
    if (!m || !e.submitter || e.submitter.name !== 'checkout' || D.preview) return;
    e.preventDefault(); e.submitter.setAttribute('aria-busy', 'true');
    const fd = new FormData(cartForm);
    await fetch((D.routes.cartUpdate || '/cart/update') + '.js', { method: 'POST', headers: { Accept: 'application/json' }, body: fd }).catch(() => null);
    location.href = '/checkout?checkout%5Bemail%5D=' + encodeURIComponent(m);
  });

  /* ---------- Email pop-up: once per visitor, after a few seconds or halfway down the page ---------- */
  const pop = $('[data-pop]');
  if (pop) {
    const DAY = 864e5, state = ($('[data-pop-state]', pop) || {}).dataset?.popState || '';
    const posted = /[?&]customer_posted=true/.test(location.search) || location.hash === '#news-pop';
    const fine = $('[data-pop-fine]', pop);
    const show = () => {
      if (!pop.hidden) return;
      pop.hidden = false; void pop.offsetWidth; pop.classList.add('is-on');
    };
    const hide = (remember = true) => {
      if (remember) store.set('doma:pop', String(Date.now()));
      pop.classList.remove('is-on');
      setTimeout(() => { if (!pop.classList.contains('is-on')) pop.hidden = true; }, 320);
    };
    const done = (titleKey = 'done', text) => {
      pop.classList.add('is-done');
      $('[data-pop-title]', pop).textContent = $('[data-pop-title]', pop).dataset[titleKey] || '';
      $('[data-pop-text]', pop).textContent = text || $('[data-pop-text]', pop).dataset.done || '';
      store.set('doma:pop', 'in');
    };
    $('[data-pop-close]', pop).addEventListener('click', () => hide());
    pop.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
    if (D.preview) $('form', pop).addEventListener('submit', e => { e.preventDefault(); done(); setTimeout(() => hide(false), 6000); });

    if (location.hash === '#news-pop' && state) {
      // Shopify reloads the page after the pop-up form: stay where they were and answer in the card
      history.replaceState(null, '', location.pathname + location.search.replace(/[?&]customer_posted=true/, '').replace(/^&/, '?'));
      if (state === 'ok') { done(); show(); setTimeout(() => hide(false), 6000); }
      else if (state === 'dup') { done('done', fine.dataset.dup); show(); setTimeout(() => hide(false), 6000); }
      else { fine.textContent = fine.dataset.bad; fine.classList.add('is-alert'); fine.setAttribute('role', 'alert'); show(); $('#pop-email', pop).focus({ preventScroll: true }); }
    } else {
      const last = store.get('doma:pop');
      const away = last === 'in' || savedEmail() || posted || (last && Date.now() - +last < 30 * DAY);
      if (!away || D.preview) {
        const delay = Math.max(3, +pop.dataset.delay || 12) * 1000;
        let t = setTimeout(go, delay);
        function go() {
          clearTimeout(t); removeEventListener('scroll', onScroll);
          // never on top of the open bag: wait until it closes
          if (document.documentElement.classList.contains('bag-open')) { t = setTimeout(go, 1500); return; }
          show();
        }
        const onScroll = () => { const max = document.documentElement.scrollHeight - innerHeight; if (max > 0 && scrollY / max > .5) go(); };
        addEventListener('scroll', onScroll, { passive: true });
      }
    }
  }

  /* ---------- Newsletter in preview ---------- */
  if (D.preview) $$('form.news-form, form.contact__form').forEach(f => f.addEventListener('submit', e => { e.preventDefault(); toast("You're in (the preview doesn't send anything)"); f.reset(); }));
})();
