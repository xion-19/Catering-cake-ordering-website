/* ============================================================
   Tima's BAKES - shared module (Phase 1: browser localStorage)
   Phase 2: replace Auth / Cart / Orders internals with Supabase.
   Everything the pages need lives on the globals below.
   ============================================================ */

tailwind.config = {
  theme: { extend: { colors: { patisserie: {
    50: '#fdf8f6', 100: '#fbe8e3', 200: '#f5d3cc', 300: '#ecb0a3', 600: '#d97757',
    700: '#b85d3f', 800: '#944b34', 900: '#7a3e2c', 950: '#411e14' } } } }
};

/* ---------- Business settings: edit these ---------- */
const CONFIG = {
  brand: "Tima's BAKES",
  whatsapp: '255000000000',                 // digits only, with country code (no +)
  phone: '+255 000 000 000',
  email: 'orders@timasbakes.com',
  address: 'Your bakery street address, City',
  hours: ['Monday - Saturday: 7:00 AM - 7:00 PM', 'Sunday: 8:00 AM - 4:00 PM'],
  deliveryFee: 35000,                       // TZS
  freeDeliveryOver: 400000,                 // TZS
  demoStepSeconds: 40,                      // tracking auto-advances every N seconds (demo mode)
  bank: { name: 'Your Bank Name', account: "Tima's BAKES", number: '0000000000' },
  networks: ['M-Pesa (Vodacom)', 'Mixx by Yas (Tigo Pesa)', 'Airtel Money', 'HaloPesa']
};

/* ---------- Catalogue (prices in TZS) ---------- */
const PRODUCTS = [
  { id: 1, name: 'Raspberry Opera Ganache Cake', category: 'cakes', price: 195000, rating: 4.9, reviews: 42, servings: 'Serves 8-10',
    image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&q=80&w=600',
    description: 'Layers of almond sponge soaked in coffee syrup, French buttercream, dark chocolate ganache, and fresh raspberry puree.' },
  { id: 2, name: 'Golden Vanilla Bean Wedding Tier', category: 'cakes', price: 410000, rating: 5.0, reviews: 88, servings: 'Serves 20-25',
    image: 'https://images.unsplash.com/photo-1535141192574-5d4897c13136?auto=format&fit=crop&q=80&w=600',
    description: 'Signature Madagascar vanilla bean chiffon cake with silky Swiss meringue buttercream and edible 24k gold leaf details.' },
  { id: 3, name: 'Artisan French Macaron Tower', category: 'pastries', price: 240000, rating: 4.8, reviews: 64, servings: '36 pieces',
    image: 'https://images.unsplash.com/photo-1569864358642-9d1684040f43?auto=format&fit=crop&q=80&w=600',
    description: 'Assorted gourmet macarons including Pistachio, Salted Caramel, Passionfruit, Dark Chocolate, and Rose Petal.' },
  { id: 4, name: 'Belgian Chocolate Truffle Tarts', category: 'pastries', price: 135000, rating: 4.9, reviews: 31, servings: 'Box of 12 mini tarts',
    image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&q=80&w=600',
    description: 'Buttery sweet pastry crust filled with silky single-origin dark chocolate ganache and sea salt flakes.' },
  { id: 5, name: 'Corporate Catering Dessert Platter', category: 'platters', price: 325000, rating: 4.9, reviews: 57, servings: 'Serves 15-20 guests',
    image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&q=80&w=600',
    description: 'An exquisite assortment of mini fruit tarts, eclairs, opera slices, lemon meringue bites, and chocolate truffles.' },
  { id: 6, name: 'Matcha Yuzu Chiffon Gateau', category: 'cakes', price: 180000, rating: 4.7, reviews: 29, servings: 'Serves 8-10',
    image: 'https://images.unsplash.com/photo-1588195538326-c5b1e9f80a1b?auto=format&fit=crop&q=80&w=600',
    description: 'Uji ceremonial grade matcha sponge infused with bright citrus yuzu cream and white chocolate pearls.' }
];
const CUSTOM_SIZES = [
  { label: 'Small gathering (10-15 guests)', price: 215000 },
  { label: 'Medium celebration (20-30 guests)', price: 350000 },
  { label: 'Large party (40-60 guests)', price: 625000 },
  { label: 'Grand event / wedding (75+ guests)', price: 950000 },
  { label: 'Assorted pastry catering platter', price: 300000 }
];
const TIME_SLOTS = ['Morning (9:00 AM - 12:00 PM)', 'Early Afternoon (12:00 PM - 3:00 PM)', 'Late Afternoon (3:00 PM - 6:00 PM)'];

/* ---------- Helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmt = n => 'TZS ' + Math.round(n).toLocaleString('en-US');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const Store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { UI.toast('Your browser blocked saving data.', 'error'); } }
};
const waLink = msg => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`;
const safeNext = n => (n && /^[a-z]+\.html(\?[\w=&%.-]*)?(#[\w-]*)?$/i.test(n) ? n : 'dashboard.html');
const minDate = days => { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().split('T')[0]; };

/* ---------- Page navigation (smooth fade between pages) ---------- */
const Nav = {
  go(url) { document.body.classList.add('page-leave'); setTimeout(() => { location.href = url; }, 220); },
  replace(url) { document.body.classList.add('page-leave'); setTimeout(() => { location.replace(url); }, 220); }
};
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const h = a.getAttribute('href');
  if (!h || h.startsWith('#') || /^(https?:|mailto:|tel:|javascript:)/i.test(h)) return;
  e.preventDefault(); Nav.go(h);
});
window.addEventListener('pageshow', () => document.body.classList.remove('page-leave'));

/* ---------- Auth (Phase 1: local only; passwords are salted + hashed, but this is NOT real security) ---------- */
const Auth = {
  users() { return Store.get('tb_users', []); },
  current() { const s = Store.get('tb_session', null); return s ? (this.users().find(u => u.id === s.userId) || null) : null; },
  async hash(pw, salt) {
    if (window.crypto && crypto.subtle) {
      const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + pw));
      return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('');
    }
    let h = 5381; for (const c of salt + pw) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return 'f' + h;
  },
  async signUp({ name, email, phone, password }) {
    email = email.trim().toLowerCase();
    const users = this.users();
    if (users.some(u => u.email === email)) throw new Error('An account with this email already exists. Try signing in.');
    const salt = uid();
    const u = { id: 'u_' + uid(), name: name.trim(), email, phone: phone.trim(), salt, passHash: await this.hash(password, salt), createdAt: Date.now() };
    users.push(u); Store.set('tb_users', users); Store.set('tb_session', { userId: u.id });
    return u;
  },
  async signIn(email, password) {
    email = email.trim().toLowerCase();
    const u = this.users().find(x => x.email === email);
    if (!u || u.passHash !== await this.hash(password, u.salt)) throw new Error('Incorrect email or password.');
    Store.set('tb_session', { userId: u.id });
    return u;
  },
  signOut() { localStorage.removeItem('tb_session'); Nav.go('index.html'); },
  requireLogin() {
    const u = this.current();
    if (!u) {
      const here = location.pathname.split('/').pop() || 'index.html';
      location.replace('auth.html?mode=signin&next=' + encodeURIComponent(here + location.search + location.hash));
      return null;
    }
    return u;
  }
};

/* ---------- Cart (per signed-in user) ---------- */
const Cart = {
  key() { const u = Auth.current(); return 'tb_cart_' + (u ? u.id : 'guest'); },
  items() { return Store.get(this.key(), []); },
  save(items) { Store.set(this.key(), items); this.updateBadge(); document.dispatchEvent(new Event('cart:changed')); },
  addProduct(id, qty = 1) {
    const p = PRODUCTS.find(x => x.id === id); if (!p) return;
    const items = this.items(), line = items.find(i => i.type === 'product' && i.id === id);
    if (line) line.qty += qty;
    else items.push({ key: 'p' + id, type: 'product', id, name: p.name, price: p.price, image: p.image, note: p.servings, qty });
    this.save(items); UI.toast(`${p.name} added to cart`, 'success');
  },
  addCustom({ occasion, size, price, description }) {
    const items = this.items();
    items.push({ key: 'c' + uid(), type: 'custom', name: `Custom order: ${occasion}`, price, qty: 1, note: size, description });
    this.save(items); UI.toast('Custom order added to cart', 'success');
  },
  setQty(key, q) { const items = this.items(); const l = items.find(i => i.key === key); if (!l) return; if (q <= 0) return this.remove(key); l.qty = Math.min(q, 99); this.save(items); },
  remove(key) { this.save(this.items().filter(i => i.key !== key)); },
  clear() { this.save([]); },
  count() { return this.items().reduce((n, i) => n + i.qty, 0); },
  subtotal() { return this.items().reduce((s, i) => s + i.price * i.qty, 0); },
  fee(subtotal, fulfilment) { return fulfilment === 'delivery' && subtotal > 0 && subtotal < CONFIG.freeDeliveryOver ? CONFIG.deliveryFee : 0; },
  hasCustom() { return this.items().some(i => i.type === 'custom'); },
  updateBadge() { const n = this.count(); $$('[data-cart-badge]').forEach(b => { b.textContent = n; b.classList.toggle('hidden', n === 0); }); }
};

/* ---------- Orders & delivery tracking ---------- */
const Orders = {
  all() { return Store.get('tb_orders', []); },
  mine() { const u = Auth.current(); return this.all().filter(o => u && o.userId === u.id).sort((a, b) => b.createdAt - a.createdAt); },
  get(id) { return this.all().find(o => o.id === id); },
  create(o) {
    const all = this.all();
    const order = { ...o, id: 'TB-' + Math.random().toString(36).slice(2, 8).toUpperCase(), createdAt: Date.now() };
    order.startedAt = order.payment.status === 'awaiting_transfer' ? null : Date.now();
    all.push(order); Store.set('tb_orders', all); return order;
  },
  update(id, patch) { const all = this.all(), o = all.find(x => x.id === id); if (o) { Object.assign(o, patch); Store.set('tb_orders', all); } return o; },
  steps(o) {
    const d = o.fulfilment === 'delivery';
    return [
      { label: 'Order placed', icon: 'fa-receipt', sub: 'We have received your order' },
      { label: 'Confirmed', icon: 'fa-circle-check', sub: 'The bakery confirmed your order' },
      { label: 'Baking & decorating', icon: 'fa-cake-candles', sub: 'Your treats are being made fresh' },
      d ? { label: 'Out for delivery', icon: 'fa-truck-fast', sub: 'Your order is on the way' }
        : { label: 'Ready for pickup', icon: 'fa-store', sub: 'Come and collect your order' },
      d ? { label: 'Delivered', icon: 'fa-house', sub: 'Enjoy every bite!' }
        : { label: 'Picked up', icon: 'fa-bag-shopping', sub: 'Enjoy every bite!' }
    ];
  },
  stage(o) { return o.startedAt ? Math.min(4, Math.floor((Date.now() - o.startedAt) / (CONFIG.demoStepSeconds * 1000))) : 0; },
  statusLabel(o) { return o.startedAt ? this.steps(o)[this.stage(o)].label : 'Awaiting payment'; },
  payLabel(o) {
    return { paid: 'Paid', awaiting_transfer: 'Awaiting bank transfer', transfer_reported: 'Transfer reported (bakery verifying)',
      pay_on_delivery: 'Pay on delivery', pay_on_pickup: 'Pay on pickup' }[o.payment.status] || o.payment.status;
  }
};

/* ---------- UI helpers ---------- */
const UI = {
  toast(msg, type = 'info') {
    let root = $('#toast-root'); if (!root) { root = document.createElement('div'); root.id = 'toast-root'; document.body.appendChild(root); }
    const icon = { success: 'fa-circle-check text-green-600', error: 'fa-circle-exclamation text-red-600', info: 'fa-circle-info text-patisserie-600' }[type];
    const t = document.createElement('div'); t.className = 'toast ' + type; t.setAttribute('role', 'status');
    t.innerHTML = `<i class="fa-solid ${icon}"></i><span>${esc(msg)}</span>`; root.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3200);
  },
  journey(el, current) {
    const steps = ['Browse', 'Checkout', 'Track'];
    el.innerHTML = `<div class="journey" aria-label="Order progress">${steps.map((s, i) => {
      const cls = i < current ? 'done' : i === current ? 'current' : '';
      return `${i ? '<span class="j-line"></span>' : ''}<span class="j-step ${cls}"><span class="j-dot">${i < current ? '<i class="fa-solid fa-check"></i>' : i + 1}</span><span class="hidden sm:inline">${s}</span></span>`;
    }).join('')}</div>`;
  },
  timeline(o) {
    const st = Orders.stage(o), steps = Orders.steps(o), last = steps.length - 1, started = !!o.startedAt;
    return `<ol class="tl">${steps.map((s, i) => {
      const done = started ? (i < st || st === last) : i < 0, cur = started ? (i === st && st !== last) : i === 0;
      const sub = done ? 'Done' : cur ? (started ? 'In progress' : 'Waiting for payment') : s.sub;
      return `<li class="tl-step ${done ? 'done' : cur ? 'current' : ''}"><span class="tl-dot"><i class="fa-solid ${done ? 'fa-check' : s.icon}"></i></span><div><p class="tl-title">${s.label}</p><p class="tl-sub">${sub}</p></div></li>`;
    }).join('')}</ol>`;
  },
  productCard(p, mode) {
    const action = mode === 'landing'
      ? `<a href="auth.html?mode=signup" class="bg-patisserie-800 hover:bg-patisserie-900 text-white px-4 py-2.5 rounded-xl text-xs font-semibold transition flex items-center gap-2"><i class="fa-solid fa-cake-candles"></i> Order now</a>`
      : `<button onclick="addToCartFromCard(${p.id})" class="bg-patisserie-100 hover:bg-patisserie-800 hover:text-white text-patisserie-900 px-4 py-2.5 rounded-xl text-xs font-semibold transition flex items-center gap-2"><i class="fa-solid fa-plus"></i> Add to Cart</button>`;
    const detail = mode === 'landing' ? '' : `<button onclick="openItemModal(${p.id})" class="text-xs font-semibold text-patisserie-800 hover:text-patisserie-900 underline">View details</button>`;
    return `<article class="reveal bg-white rounded-3xl overflow-hidden shadow-md hover:shadow-xl border border-patisserie-200/80 transition-all flex flex-col group">
      <div class="relative overflow-hidden h-60 bg-slate-100">
        <img loading="lazy" src="${p.image}" alt="${esc(p.name)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
        <div class="absolute top-4 right-4 bg-white/90 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold text-patisserie-900 shadow-sm">${fmt(p.price)}</div>
      </div>
      <div class="p-6 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div class="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span class="uppercase tracking-wider font-semibold text-patisserie-700">${p.category}</span>
            <span><i class="fa-solid fa-star text-amber-400"></i> ${p.rating} (${p.reviews})</span>
          </div>
          <h3 class="font-serif text-xl font-bold text-slate-900">${esc(p.name)}</h3>
          <p class="text-xs text-patisserie-600 font-medium mt-0.5">${esc(p.servings)}</p>
          <p class="text-slate-600 text-sm mt-2 line-clamp-2">${esc(p.description)}</p>
        </div>
        <div class="pt-4 border-t border-slate-100 flex items-center justify-between">${detail || '<span></span>'}${action}</div>
      </div></article>`;
  },
  footer(el) {
    el.innerHTML = `<footer class="bg-patisserie-950 text-patisserie-100 py-14"><div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid gap-10 md:grid-cols-3">
      <div><div class="flex items-center gap-3 mb-4"><img src="logo.webp" alt="" class="w-11 h-11 rounded-full object-cover"><span class="font-serif text-xl font-bold text-white">${CONFIG.brand}</span></div>
        <p class="text-sm text-patisserie-200 leading-relaxed">Artisanal cakes and custom pastry catering for weddings, corporate events and intimate celebrations.</p></div>
      <div><h4 class="font-serif text-lg font-bold text-white mb-3">Bakery & kitchen</h4>
        <p class="text-sm text-patisserie-200 leading-relaxed">${esc(CONFIG.address)}<br>Phone: ${esc(CONFIG.phone)}<br>Email: ${esc(CONFIG.email)}<br>
        <a class="underline hover:text-white" href="${waLink('Hello Tima\'s BAKES!')}" target="_blank" rel="noopener">Chat on WhatsApp</a></p></div>
      <div><h4 class="font-serif text-lg font-bold text-white mb-3">Hours</h4><p class="text-sm text-patisserie-200 leading-relaxed">${CONFIG.hours.map(esc).join('<br>')}<br>Catering consultations by appointment</p></div>
    </div><p class="text-center text-xs text-patisserie-300 mt-10">&copy; ${new Date().getFullYear()} ${CONFIG.brand}. All rights reserved.</p></footer>`;
  },
  reveal() {
    const els = $$('.reveal:not(.in)');
    if (!('IntersectionObserver' in window)) return els.forEach(e => e.classList.add('in'));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
    els.forEach(e => io.observe(e));
  }
};

document.addEventListener('DOMContentLoaded', () => { Cart.updateBadge(); UI.reveal(); });
