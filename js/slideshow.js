/* Sign-in page slideshow
   Crossfades the bakery's own cake photos behind the left panel. The logo and write-ups on top are unchanged.

   The photos live in the folder  images/slideshow/ . They are listed below in the order they appear.
   To ADD a photo later: upload it to that folder and either add a line to PHOTOS, or simply name it
   slide-1.jpg, slide-2.jpg ... (jpg, jpeg, webp or png, up to 10) and it is added after the listed ones automatically.
   Missing files are skipped. With no photos at all, the panel simply shows the brown gradient. */
(function () {
  const box = document.getElementById('slides');
  if (!box) return;
  const dotsBox = document.getElementById('slide-dots');
  const DIR = 'images/slideshow/', MAX = 10, HOLD = 6000, EXT = ['jpg', 'jpeg', 'webp', 'png'];

  /* focus = which part of the photo stays in view when it is cropped to fit the panel ("x% y%"; 0% = top/left, 100% = bottom/right) */
  const PHOTOS = [
    { file: 'IMG_20261224_020604_940.jpg', focus: '50% 40%' },   // white "She said yes" bridal cake
    { file: 'IMG_20261224_020542_832.jpg', focus: '50% 85%' },   // white cake with red cherries
    { file: 'IMG_20261224_020600_649.jpg', focus: '50% 12%' },   // chocolate "Happy Birthday" cake
    { file: 'IMG_20261224_020545_024.jpg', focus: '50% 38%' },   // chocolate graduation cake
    { file: 'IMG_20261224_020618_860.jpg', focus: '50% 73%' },   // yellow ribbon cake
    { file: 'IMG_20261224_020536_074.jpg', focus: '50% 40%' },   // dessert box
  ];

  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const slides = [], dots = [], used = new Set();
  let current = -1, timer = null;

  const canLoad = src => new Promise(done => { const im = new Image(); im.onload = () => done(true); im.onerror = () => done(false); im.src = src; });
  async function findNumbered(n) {
    for (const ext of EXT) { const src = `${DIR}slide-${n}.${ext}`; if (await canLoad(src)) return src; }
    return null;
  }

  function show(i) {
    if (i === current || !slides[i]) return;
    if (slides[current]) slides[current].classList.remove('active');
    if (dots[current]) dots[current].classList.remove('active');
    slides[i].classList.add('active'); if (dots[i]) dots[i].classList.add('active');
    current = i;
  }
  const next = () => show((current + 1) % slides.length);
  function restart() {
    clearInterval(timer);
    if (slides.length > 1 && !reduce) timer = setInterval(() => { if (!document.hidden) next(); }, HOLD);
  }

  function add(src, focus) {
    if (used.has(src)) return;
    used.add(src);
    const el = document.createElement('div');
    el.className = 'slide';
    el.style.backgroundImage = `url("${src}")`;
    el.style.backgroundPosition = focus || 'center';
    box.appendChild(el); slides.push(el);
    if (dotsBox) {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', 'Show photo ' + slides.length);
      const idx = slides.length - 1;
      b.addEventListener('click', () => { show(idx); restart(); });
      dotsBox.appendChild(b); dots.push(b);
    }
    if (slides.length === 1) show(0);        // the first photo appears as soon as it has loaded
    restart();
  }

  (async () => {
    for (const p of PHOTOS) { const src = DIR + p.file; if (await canLoad(src)) add(src, p.focus); }
    for (let n = 1; n <= MAX; n++) { const src = await findNumbered(n); if (!src) break; add(src, 'center'); }
    if (dotsBox && slides.length < 2) dotsBox.style.display = 'none';
  })();
})();
