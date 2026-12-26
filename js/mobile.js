// Offline worker plus the phone interface. It only presents: cart, orders and sign-in stay in app.js.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
document.addEventListener('DOMContentLoaded', () => {
  const page = location.pathname.split('/').pop() || 'index.html';
  if (page === 'admin.html') return;
  const mq = matchMedia('(max-width: 767.98px)');
  const make = (tag, cls, html) => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html || ''; return e; };
  const byId = id => document.getElementById(id);
  const icon = n => `<i class="fa-solid ${n}" aria-hidden="true"></i>`;
  const to = (file, hash) => (page === file ? '' : file) + hash;   // same-page links must stay pure hashes

  /* bottom navigation (hidden during checkout) */
  let nav;
  if (page !== 'checkout.html') {
    document.body.classList.add('has-mnav');
    nav = make('nav', 'mnav m-only', `
      <a data-k="home" href="${page === 'index.html' ? '#top' : 'index.html'}">${icon('fa-house')}Home</a>
      <a data-k="menu" href="${to('index.html', '#menu')}">${icon('fa-magnifying-glass')}Explore</a>
      <a data-k="custom" href="${to('dashboard.html', '#custom')}">${icon('fa-pen-ruler')}Custom Order</a>
      <a data-k="orders" href="${to('dashboard.html', '#orders')}">${icon('fa-receipt')}My Orders<b></b></a>
      <button data-k="account" type="button">${icon('fa-user')}Account</button>`);
    nav.setAttribute('aria-label', 'Main');
    document.body.appendChild(nav);
    const mark = () => {
      const h = location.hash.slice(1);
      const k = page === 'auth.html' ? 'account' : page === 'dashboard.html' ? (['custom', 'orders'].includes(h) ? h : 'menu') : h === 'menu' ? 'menu' : 'home';
      nav.querySelectorAll('[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === k));
    };
    addEventListener('hashchange', mark); mark();
    nav.querySelector('button').onclick = account;
    const count = byId('active-count');
    if (count) new MutationObserver(() => nav.querySelector('b').textContent = count.classList.contains('hidden') ? '' : count.textContent)
      .observe(count, { childList: true, attributes: true, characterData: true, subtree: true });
  }

  function account() {
    const u = Auth.current();
    if (!u) return Nav.go('auth.html?mode=signin');
    const s = make('div', 'msheet m-only', `<div role="dialog" aria-label="Account">
      <p class="font-serif text-xl font-bold">${esc(u.name)}</p><p class="text-sm text-slate-500 mb-3">${esc(u.email)}<br>${esc(u.phone)}</p>
      <a href="${to('dashboard.html', '#orders')}">${icon('fa-receipt')}My orders</a>
      <a href="${waLink("Hello Tima's BAKES!")}" target="_blank" rel="noopener">${icon('fa-comment')}Message the bakery</a>
      ${u.role === 'admin' ? `<a href="admin.html">${icon('fa-screwdriver-wrench')}Admin</a>` : ''}
      <button type="button" data-out>${icon('fa-right-from-bracket')}Sign out</button></div>`);
    s.onclick = e => { if (e.target === s || e.target.closest('a')) s.remove(); if (e.target.closest('[data-out]')) Auth.signOut(); };
    document.body.appendChild(s);
  }

  /* search (and, on the home page, category shortcuts) over the product cards already on screen */
  const grid = byId('product-grid');
  if (grid) {
    const home = page === 'index.html';
    let cat = '';
    const box = make('div', 'm-only', `<input type="search" class="field msearch" placeholder="Search cakes and pastries" aria-label="Search the menu">
      ${home ? `<div class="mchips">${[['', 'All'], ['cakes', 'Cakes'], ['pastries', 'Pastries'], ['platters', 'Platters']].map(([k, l]) => `<button type="button" data-c="${k}" class="${k ? '' : 'on'}">${l}</button>`).join('')}</div>` : ''}`);
    grid.before(box);
    const empty = make('p', 'mempty m-only', 'Nothing matches. Try another word, or describe it as a custom order.');
    grid.after(empty);
    const input = box.querySelector('input');
    const apply = () => {
      const q = mq.matches ? input.value.trim().toLowerCase() : '';
      const cards = [...grid.querySelectorAll('article')];
      cards.forEach(c => c.hidden = !(c.textContent.toLowerCase().includes(q) && (!mq.matches || !cat || c.querySelector('span.uppercase')?.textContent.trim() === cat)));
      empty.hidden = !cards.length || cards.some(c => !c.hidden);
    };
    input.oninput = apply;
    box.onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; cat = b.dataset.c; box.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === b)); apply(); };
    new MutationObserver(apply).observe(grid, { childList: true });
    mq.addEventListener('change', apply); apply();

    /* tapping a card opens the product page */
    grid.addEventListener('click', e => {
      const card = e.target.closest('article');
      if (!mq.matches || !card || e.target.closest('a,button,label,input')) return;
      const name = card.querySelector('h3').textContent, p = PRODUCTS.find(x => x.name === name);
      if (!p) return;
      if (window.openItemModal) return openItemModal(p.id);
      const d = make('div', 'mdetail m-only', `<div role="dialog" aria-label="${esc(p.name)}"><img src="${esc(p.image) || PLACEHOLDER_IMG}" alt="">
        <button type="button" class="micon" style="position:fixed;top:.75rem;right:.75rem;background:#fff" aria-label="Close">${icon('fa-xmark')}</button>
        <h2 class="font-serif text-2xl font-bold">${esc(p.name)}</h2><p class="font-bold text-patisserie-900 mt-1">${fmt(p.price)}</p>
        <p class="text-xs text-patisserie-700 font-semibold mt-1">${esc(p.servings)}</p><p class="text-sm text-slate-600 mt-3">${esc(p.description)}</p>
        <div class="mbar"><a href="${Auth.current() ? 'dashboard.html' : 'auth.html?mode=signup'}">${Auth.current() ? 'Order from my menu' : 'Create an account to order'}</a></div></div>`);
      d.querySelector('button').onclick = () => d.remove();
      document.body.appendChild(d);
    });
  }

  /* home header: search and cart */
  if (page === 'index.html') {
    document.body.classList.add('mhome');
    document.querySelector('section').classList.add('mhero');
    const icons = make('div', 'm-only', `<div style="display:flex"><button type="button" class="micon" aria-label="Search">${icon('fa-magnifying-glass')}</button>
      <a class="micon" href="dashboard.html?cart=1#menu" aria-label="Cart">${icon('fa-bag-shopping')}</a></div>`);
    document.querySelector('header [data-cta]').parentElement.appendChild(icons);
    icons.querySelector('button').onclick = () => { byId('menu').scrollIntoView(); document.querySelector('.msearch').focus({ preventScroll: true }); };
  }

  /* product page: the phone's Back button closes it */
  if (window.openItemModal) {
    const open = openItemModal, close = closeItemModal;
    window.openItemModal = id => { open(id); if (mq.matches && !history.state?.item) history.pushState({ item: id }, ''); };
    window.closeItemModal = () => { close(); if (history.state?.item) history.back(); };
    addEventListener('popstate', close);
  }
  if (page === 'dashboard.html' && new URLSearchParams(location.search).has('cart'))
    Auth.ready().then(u => { if (!u) return; history.replaceState(null, '', 'dashboard.html' + location.hash); openCart(); });

  /* custom order: two steps on phones, same form and same submit */
  const form = byId('custom-form');
  if (form) {
    const [desc, selects, price, submit, note] = form.children;
    desc.classList.add('s1'); [selects, price, submit, note].forEach(e => e.classList.add('s2'));
    form.prepend(make('div', 'msteps m-only', '<span>1. Describe it</span><span>2. Occasion and size</span>'));
    const next = make('button', 'mbtn s1 m-only', 'Choose occasion and size'), back = make('button', 'mbtn mback s2 m-only', 'Edit description');
    next.type = back.type = 'button';
    const step = n => form.dataset.step = n;
    next.onclick = () => byId('c-desc').value.trim().length < 15 ? UI.toast('Please describe your creation in a little more detail (at least 15 characters).', 'error') : step(2);
    back.onclick = () => step(1);
    form.append(next, back); step(1);
    form.addEventListener('reset', () => step(1));
  }

  /* checkout: keep the total on the fixed order button */
  const total = byId('sum-total');
  if (total) {
    const show = () => byId('pay-btn').dataset.total = total.textContent ? 'Total ' + total.textContent : '';
    new MutationObserver(show).observe(total, { childList: true }); show();
  }
});
