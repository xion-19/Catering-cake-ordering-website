/* ============================================================
   Tima's BAKES - shared module
   Phase 2: Auth and Orders now run on Supabase; the cart stays in the browser.
   Everything the pages need lives on the globals below.
   ============================================================ */

tailwind.config = {
  theme: { extend: { colors: { patisserie: {
    50: '#fdf8f6', 100: '#fbe8e3', 200: '#f5d3cc', 300: '#ecb0a3', 600: '#d97757',
    700: '#b85d3f', 800: '#944b34', 900: '#7a3e2c', 950: '#411e14' } } } }
};

/* ---------- Supabase client (settings live in js/supabase-config.js) ---------- */
const SB_READY = typeof SUPABASE_URL !== 'undefined' && typeof SUPABASE_ANON_KEY !== 'undefined' && !/YOUR_/.test(SUPABASE_URL) && typeof window.supabase !== 'undefined';
const sb = SB_READY ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

/* ---------- Business settings: edit these ---------- */
const CONFIG = {
  brand: "Tima's BAKES",
  whatsapp: '255696700272',                 // digits only, with country code (no +)
  phone: '+255 696 700 272',
  email: 'frayaan2019@gmail.com',
  address: 'Your bakery street address, City',
  hours: ['Monday - Saturday: 7:00 AM - 7:00 PM', 'Sunday: 8:00 AM - 4:00 PM'],
  deliveryFee: 35000,                       // TZS (the live value comes from the server's settings table)
  freeDeliveryOver: 400000,                 // TZS
  bank: { name: 'Your Bank Name', account: "Tima's BAKES", number: '0000000000' },
  customLeadDays: 3, normalLeadDays: 1,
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
  { id: 1, label: 'Small gathering (10-15 guests)', price: 215000 },
  { id: 2, label: 'Medium celebration (20-30 guests)', price: 350000 },
  { id: 3, label: 'Large party (40-60 guests)', price: 625000 },
  { id: 4, label: 'Grand event / wedding (75+ guests)', price: 950000 },
  { id: 5, label: 'Assorted pastry catering platter', price: 300000 }
];
const TIME_SLOTS = ['Morning (9:00 AM - 12:00 PM)', 'Early Afternoon (12:00 PM - 3:00 PM)', 'Late Afternoon (3:00 PM - 6:00 PM)'];

/* ---------- Live menu & prices from the server (falls back to the built-in menu above if unreachable) ---------- */
const Catalog = {
  _p: null,
  load() {
    return this._p || (this._p = (async () => {
      if (!sb) return false;
      try {
        const [p, c, st] = await Promise.all([
          sb.from('products').select('*').eq('active', true).order('sort').order('id'),
          sb.from('custom_sizes').select('*').eq('active', true).order('sort').order('id'),
          sb.from('settings').select('*')]);
        const err = p.error || c.error || st.error; if (err) throw err;
        if (p.data.length) { PRODUCTS.length = 0; PRODUCTS.push(...p.data.map(r => ({ id: r.id, name: r.name, category: r.category, price: r.price, servings: r.servings, image: r.image, description: r.description }))); }
        if (c.data.length) { CUSTOM_SIZES.length = 0; CUSTOM_SIZES.push(...c.data.map(r => ({ id: r.id, label: r.label, price: r.price }))); }
        const set = Object.fromEntries(st.data.map(r => [r.key, r.value]));
        if (set.delivery_fee != null) CONFIG.deliveryFee = set.delivery_fee;
        if (set.free_delivery_over != null) CONFIG.freeDeliveryOver = set.free_delivery_over;
        if (set.custom_lead_days != null) CONFIG.customLeadDays = set.custom_lead_days;
        if (set.normal_lead_days != null) CONFIG.normalLeadDays = set.normal_lead_days;
        return true;
      } catch (e) { console.warn('Using the built-in menu (could not load it from the server):', e); return false; }
    })());
  },
  reload() { this._p = null; return this.load(); }
};

/* ---------- Helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmt = n => 'TZS ' + Math.round(n).toLocaleString('en-US');
/* Shown instead of a broken picture whenever a photo is missing or fails to load */
const PLACEHOLDER_IMG = 'data:image/svg+xml;utf8,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 400'><rect width='600' height='400' fill='#fbe8e3'/><g fill='#ecb0a3'><rect x='225' y='195' width='150' height='85' rx='12'/><rect x='258' y='142' width='84' height='58' rx='12'/></g><circle cx='300' cy='124' r='10' fill='#d97757'/><text x='300' y='330' font-family='sans-serif' font-size='22' fill='#b85d3f' text-anchor='middle'>Photo coming soon</text></svg>");
/* The bakery's own photos, shown in the homepage gallery until some are uploaded in the admin page */
const GALLERY_FALLBACK = ['IMG_20261224_020604_940.jpg', 'IMG_20261224_020542_832.jpg', 'IMG_20261224_020600_649.jpg', 'IMG_20261224_020545_024.jpg', 'IMG_20261224_020618_860.jpg', 'IMG_20261224_020536_074.jpg'].map(f => 'images/slideshow/' + f);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const Store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { UI.toast('Your browser blocked saving data.', 'error'); } }
};
const waPhone = p => { const d = String(p || '').replace(/\D/g, ''); return d.startsWith('0') ? '255' + d.slice(1) : d; };   // Tanzania numbers
const waLink = msg => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`;
/* The message a customer sends the bakery to arrange payment (opens her WhatsApp chat with this text ready to send) */
const waOrder = o => waLink([
  "Hello Tima's BAKES! I'd like to pay for my order.", '',
  `Order: ${o.id}`, 'Items:',
  ...o.items.map(i => `- ${i.qty} x ${i.name}${i.type === 'custom' && i.note ? ' (' + i.note + ')' : ''}`),
  o.fulfilment === 'delivery' ? `Delivery to: ${o.address}` : 'Pickup at the bakery',
  `Date: ${o.date}, ${o.time}`, `Total: ${fmt(o.total)}`, '',
  'Please send me your payment details. Thank you!'].join('\n'));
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

/* ---------- Auth (Supabase) ---------- */
const Auth = {
  _user: null, _ready: null,
  ready() { return this._ready || (this._ready = this._load()); },
  async _load() {
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    await this._hydrate(data.session);
    sb.auth.onAuthStateChange((ev, session) => {
      if (ev === 'SIGNED_OUT') this._user = null;
      if (ev === 'PASSWORD_RECOVERY') document.dispatchEvent(new Event('auth:recovery'));
    });
    return this._user;
  },
  async _hydrate(session) {
    if (!session) { this._user = null; return; }
    const u = session.user;
    const { data: p } = await sb.from('profiles').select('full_name,phone,role').eq('id', u.id).maybeSingle();
    const meta = u.user_metadata || {};
    this._user = { id: u.id, email: u.email, name: (p && p.full_name) || meta.full_name || u.email, phone: (p && p.phone) || meta.phone || '', role: (p && p.role) || 'customer' };
  },
  current() { return this._user; },
  redirectUrl(path) { return new URL(path, location.href).href; },
  friendly(err) {
    const m = (err && err.message) || 'Something went wrong. Please try again.';
    if (/invalid login/i.test(m)) return 'Incorrect email or password.';
    if (/not confirmed/i.test(m)) return 'Please confirm your email first. Check your inbox for the confirmation link.';
    if (/rate limit|too many|security purposes/i.test(m)) return 'Too many attempts. Please wait a minute and try again.';
    if (/already registered/i.test(m)) return 'An account with this email already exists. Try signing in.';
    if (/password/i.test(m) && /weak|short|least/i.test(m)) return 'Please choose a stronger password (at least 8 characters).';
    return m;
  },
  async signUp({ name, email, phone, password }) {
    const { data, error } = await sb.auth.signUp({ email: email.trim().toLowerCase(), password,
      options: { data: { full_name: name.trim(), phone: phone.trim() }, emailRedirectTo: this.redirectUrl('auth.html?mode=signin&confirmed=1') } });
    if (error) throw new Error(this.friendly(error));
    // Supabase hides duplicates when confirmation is on: the user comes back with no identities
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error('An account with this email already exists. Try signing in.');
    if (data.session) { await this._hydrate(data.session); return { confirmed: true }; }
    return { confirmed: false };
  },
  async signIn(email, password) {
    const { data, error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) { const e = new Error(this.friendly(error)); e.unconfirmed = /not confirmed/i.test(error.message); throw e; }
    await this._hydrate(data.session);
    return this._user;
  },
  async resend(email) {
    const { error } = await sb.auth.resend({ type: 'signup', email: email.trim().toLowerCase(), options: { emailRedirectTo: this.redirectUrl('auth.html?mode=signin&confirmed=1') } });
    if (error) throw new Error(this.friendly(error));
  },
  async forgot(email) {
    const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: this.redirectUrl('auth.html?mode=reset') });
    if (error) throw new Error(this.friendly(error));
  },
  async updatePassword(password) {
    const { error } = await sb.auth.updateUser({ password });
    if (error) throw new Error(this.friendly(error));
  },
  async signOut() { try { if (sb) await sb.auth.signOut(); } catch {} this._user = null; Nav.go('index.html'); },
  async requireLogin() {
    await this.ready();
    if (!sb) { UI.configError(); return null; }
    if (!this._user) {
      const here = location.pathname.split('/').pop() || 'index.html';
      location.replace('auth.html?mode=signin&next=' + encodeURIComponent(here + location.search + location.hash));
      return null;
    }
    return this._user;
  },
  async requireAdmin() {
    const u = await this.requireLogin(); if (!u) return null;
    if (u.role !== 'admin') { location.replace('dashboard.html'); return null; }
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
  addCustom({ occasion, size, sizeId, price, description }) {
    const items = this.items();
    items.push({ key: 'c' + uid(), type: 'custom', name: `Custom order: ${occasion}`, occasion, sizeId, price, qty: 1, note: size, description });
    this.save(items); UI.toast('Custom order added to cart', 'success');
  },
  setQty(key, q) { const items = this.items(); const l = items.find(i => i.key === key); if (!l) return; if (q <= 0) return this.remove(key); l.qty = Math.min(q, 99); this.save(items); },
  remove(key) { this.save(this.items().filter(i => i.key !== key)); },
  clear() { this.save([]); },
  /* Make cart lines match the current server prices (display only: the server re-prices the order itself) */
  reprice() {
    const before = this.items(), after = before.map(i => {
      if (i.type === 'product') { const p = PRODUCTS.find(x => x.id === i.id); return p ? { ...i, name: p.name, price: p.price, image: p.image, note: p.servings } : null; }
      const sz = CUSTOM_SIZES.find(x => x.id === i.sizeId) || CUSTOM_SIZES.find(x => x.label === i.note);
      return sz ? { ...i, sizeId: sz.id, note: sz.label, price: sz.price } : null;
    }).filter(Boolean);
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      this.save(after);
      if (after.length < before.length) UI.toast('Some items are no longer available and were removed from your cart.', 'info');
    }
  },
  count() { return this.items().reduce((n, i) => n + i.qty, 0); },
  subtotal() { return this.items().reduce((s, i) => s + i.price * i.qty, 0); },
  fee(subtotal, fulfilment) { return fulfilment === 'delivery' && subtotal > 0 && subtotal < CONFIG.freeDeliveryOver ? CONFIG.deliveryFee : 0; },
  hasCustom() { return this.items().some(i => i.type === 'custom'); },
  updateBadge() { const n = this.count(); $$('[data-cart-badge]').forEach(b => { b.textContent = n; b.classList.toggle('hidden', n === 0); }); }
};

/* ---------- Orders & delivery tracking (Supabase) ---------- */
const Orders = {
  norm(r) {
    return { id: r.code, uuid: r.id, userId: r.user_id, items: r.items, subtotal: r.subtotal, fee: r.fee, total: r.total,
      fulfilment: r.fulfilment, address: r.address || '', date: r.delivery_date, time: r.time_window, notes: r.notes || '',
      contact: r.contact || {}, payment: { label: r.payment_method, status: r.payment_status }, status: r.status, createdAt: new Date(r.created_at).getTime() };
  },
  async mine() {
    const u = Auth.current();
    const { data, error } = await sb.from('orders').select('*').eq('user_id', u.id).order('created_at', { ascending: false });
    if (error) throw error; return data.map(r => this.norm(r));
  },
  async everyone() {
    const { data, error } = await sb.from('orders').select('*').order('created_at', { ascending: false }).limit(300);
    if (error) throw error; return data.map(r => this.norm(r));
  },
  async create(o) {
    const items = o.items.map(i => i.type === 'custom'
      ? { type: 'custom', sizeId: i.sizeId ?? (CUSTOM_SIZES.find(x => x.label === i.note) || {}).id, occasion: i.occasion || 'Custom', description: i.description }
      : { type: 'product', id: i.id, qty: i.qty });
    const { data, error } = await sb.rpc('place_order', { p_items: items, p_fulfilment: o.fulfilment, p_address: o.address || null,
      p_date: o.date, p_time: o.time, p_notes: o.notes || null, p_contact: o.contact });
    if (error) throw new Error(error.message || 'Could not place your order.');
    return this.norm(data);
  },
  async byCode(code) { const { data, error } = await sb.from('orders').select('*').eq('code', code).maybeSingle(); if (error) throw error; return data ? this.norm(data) : null; },
  /* The bakery confirms (outside the site, on WhatsApp) that the money arrived: marks it paid and starts tracking at "Confirmed" */
  async approve(uuid) { const { error } = await sb.from('orders').update({ payment_status: 'paid', status: 1, paid_at: new Date().toISOString() }).eq('id', uuid); if (error) throw error; },
  async cancel(uuid) { const { error } = await sb.from('orders').update({ payment_status: 'cancelled' }).eq('id', uuid); if (error) throw error; },
  async setStatus(uuid, status) { const { error } = await sb.from('orders').update({ status }).eq('id', uuid); if (error) throw error; },
  async setPayment(uuid, payment_status) { const { error } = await sb.from('orders').update({ payment_status }).eq('id', uuid); if (error) throw error; },
  /* live updates: pass a userId for a customer's own orders, or nothing for admin (all orders) */
  subscribe(cb, userId) {
    if (!sb) return () => {};
    const cfg = { event: '*', schema: 'public', table: 'orders' }; if (userId) cfg.filter = 'user_id=eq.' + userId;
    const ch = sb.channel('orders-' + (userId || 'all') + '-' + Math.random().toString(36).slice(2)).on('postgres_changes', cfg, cb).subscribe();
    return () => sb.removeChannel(ch);
  },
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
  stage(o) { return Math.max(0, Math.min(4, o.status || 0)); },
  started(o) { return !['awaiting_payment', 'awaiting_transfer', 'pending_payment', 'cancelled'].includes(o.payment.status); },
  statusLabel(o) { return o.payment.status === 'cancelled' ? 'Cancelled' : this.started(o) ? this.steps(o)[this.stage(o)].label : 'Awaiting payment confirmation'; },
  payLabel(o) {
    return { paid: 'Paid', awaiting_payment: 'Awaiting payment confirmation', cancelled: 'Cancelled', pending_payment: 'Payment pending', awaiting_transfer: 'Awaiting bank transfer', transfer_reported: 'Transfer reported (bakery verifying)',
      pay_on_delivery: 'Pay on delivery', pay_on_pickup: 'Pay on pickup' }[o.payment.status] || o.payment.status;
  }
};

/* ---------- Reviews ---------- */
const Reviews = {
  async approved(limit = 6) {
    if (!sb) return [];
    const { data, error } = await sb.from('reviews').select('display_name,rating,comment,created_at').eq('approved', true).order('created_at', { ascending: false }).limit(limit);
    return error ? [] : data;
  },
  async mine() { const { data, error } = await sb.from('reviews').select('*').eq('user_id', Auth.current().id); if (error) throw error; return data; },
  async add(orderUuid, rating, comment) {
    const parts = Auth.current().name.trim().split(/\s+/), name = parts.length > 1 ? parts[0] + ' ' + parts[parts.length - 1][0] + '.' : parts[0];
    const { error } = await sb.from('reviews').insert({ order_id: orderUuid, display_name: name.slice(0, 40), rating, comment });
    if (error) throw new Error(/duplicate|unique/i.test(error.message) ? 'You have already reviewed this order.' : 'Could not save your review. Please try again.');
  },
  async all() { const { data, error } = await sb.from('reviews').select('*').order('created_at', { ascending: false }); if (error) throw error; return data; },
  async setApproved(id, approved) { const { error } = await sb.from('reviews').update({ approved }).eq('id', id); if (error) throw error; },
  async remove(id) { const { error } = await sb.from('reviews').delete().eq('id', id); if (error) throw error; }
};

/* ---------- Photos: shrunk in the browser, stored in Supabase Storage (bucket "site-photos") ---------- */
const Photos = {
  bucket: 'site-photos',
  /* Shrink a phone photo. ratio = crop to width/height (e.g. 3/2 for menu tiles); focus = which part to keep when cropping
     a tall photo (0 = top, 0.5 = middle, 1 = bottom); max = longest side in pixels. Returns a small JPEG. */
  async prepare(file, { ratio = null, focus = 0.5, max = 1400 } = {}) {
    if (!/^image\//.test(file.type)) throw new Error('Please choose a photo (JPG, PNG or WebP).');
    let img = null;
    try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch {}
    if (!img) img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not read that photo.')); i.src = URL.createObjectURL(file); });
    const iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
    let sx = 0, sy = 0, sw = iw, sh = ih;
    if (ratio) { if (iw / ih > ratio) { sw = ih * ratio; sx = (iw - sw) / 2; } else { sh = iw / ratio; sy = (ih - sh) * focus; } }
    const scale = Math.min(1, max / Math.max(sw, sh));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * scale)); c.height = Math.max(1, Math.round(sh * scale));
    c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('Could not process that photo.')), 'image/jpeg', 0.82));
  },
  async upload(blob, folder) {
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const { error } = await sb.storage.from(this.bucket).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
    if (error) {
      const m = error.message || '';
      throw new Error(/row-level|policy|permission|unauthori/i.test(m) ? 'Only a bakery admin can upload photos.'
        : /bucket|not found/i.test(m) ? 'Photo storage is not set up yet. Run supabase/003_photo_uploads.sql in Supabase first.' : 'Upload failed: ' + m);
    }
    return sb.storage.from(this.bucket).getPublicUrl(path).data.publicUrl;
  }
};

/* ---------- Homepage gallery ---------- */
const Gallery = {
  async list() { if (!sb) return []; const { data, error } = await sb.from('gallery_photos').select('*').order('sort').order('created_at'); return error ? [] : data; },
  async add(url) { const { error } = await sb.from('gallery_photos').insert({ url }); if (error) throw error; },
  async remove(id) { const { error } = await sb.from('gallery_photos').delete().eq('id', id); if (error) throw error; }
};

/* Admin shortcut: change a menu item's photo right on its tile. The button is only shown to admins, and the database
   refuses the change for anyone else, so hiding it is a convenience, not the security. */
async function adminTilePhoto(id, input) {
  const f = input.files[0]; if (!f) return;
  const txt = input.closest('label').querySelector('span'), before = txt.textContent;
  txt.textContent = 'Uploading...';
  try {
    const blob = await Photos.prepare(f, { ratio: 3 / 2, focus: 0.5, max: 1200 });      // same shape as the tile
    const url = await Photos.upload(blob, 'menu');
    const { data, error } = await sb.from('products').update({ image: url }).eq('id', id).select('id');
    if (error || !data || !data.length) throw new Error('The photo uploaded but could not be saved. Are you signed in as an admin?');
    const p = PRODUCTS.find(x => x.id === id); if (p) p.image = url;
    const img = input.closest('article').querySelector('img'); if (img) img.src = url;
    UI.toast('Photo updated. Everyone sees it now.', 'success');
  } catch (err) { console.error(err); UI.toast(err.message, 'error'); }
  txt.textContent = before; input.value = '';
}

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
    const st = Orders.stage(o), steps = Orders.steps(o), last = steps.length - 1, started = Orders.started(o);
    return `<ol class="tl">${steps.map((s, i) => {
      const done = started ? (i < st || st === last) : i < 0, cur = started ? (i === st && st !== last) : i === 0;
      const sub = done ? 'Done' : cur ? (started ? 'In progress' : 'Waiting for payment confirmation') : s.sub;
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
        <img loading="lazy" src="${esc(p.image) || PLACEHOLDER_IMG}" alt="${esc(p.name)}" onerror="this.onerror=null;this.src=PLACEHOLDER_IMG" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
        <div class="absolute top-4 right-4 bg-white/90 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold text-patisserie-900 shadow-sm">${fmt(p.price)}</div>
        ${(Auth.current() && Auth.current().role === 'admin') ? `<label class="absolute bottom-3 left-3 cursor-pointer bg-white/95 hover:bg-white text-patisserie-900 px-3 py-1.5 rounded-full text-xs font-semibold shadow flex items-center gap-1.5" title="Change this photo (admin only)"><i class="fa-solid fa-camera"></i> <span>Change photo</span><input type="file" accept="image/*" class="hidden" onchange="adminTilePhoto(${p.id}, this)"></label>` : ''}
      </div>
      <div class="p-6 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div class="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span class="uppercase tracking-wider font-semibold text-patisserie-700">${p.category}</span>
          </div>
          <h3 class="font-serif text-xl font-bold text-slate-900">${esc(p.name)}</h3>
          <p class="text-xs text-patisserie-600 font-medium mt-0.5">${esc(p.servings)}</p>
          <p class="text-slate-600 text-sm mt-2 line-clamp-2">${esc(p.description)}</p>
        </div>
        <div class="pt-4 border-t border-slate-100 flex items-center justify-between">${detail || '<span></span>'}${action}</div>
      </div></article>`;
  },
  configError() {
    document.body.classList.remove('auth-pending');
    document.body.innerHTML = `<div class="min-h-screen grid place-items-center p-6 bg-patisserie-50"><div class="max-w-md bg-white rounded-3xl border border-patisserie-200 shadow-xl p-8 text-center">
      <i class="fa-solid fa-plug-circle-exclamation text-4xl text-patisserie-600 mb-4"></i><h1 class="font-serif text-2xl font-bold mb-2">Backend not connected yet</h1>
      <p class="text-sm text-slate-600">Add your Supabase Project URL and anon key to <code class="bg-slate-100 px-1 rounded">js/supabase-config.js</code> (see SUPABASE_SETUP.md), then reload this page.</p>
      <a href="index.html" class="inline-block mt-6 bg-patisserie-800 text-white px-6 py-3 rounded-full text-sm font-semibold">Back to home</a></div></div>`;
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
