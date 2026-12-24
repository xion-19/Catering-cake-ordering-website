/* Sign-in page slideshow
   Crossfades the bakery's own cake photos behind the left panel. The logo and write-ups on top are unchanged.

   HOW TO ADD PHOTOS: upload them to the folder  images/slideshow/  named  slide-1.jpg, slide-2.jpg, slide-3.jpg ...
   (jpg, jpeg, webp or png all work, up to 10 photos). The slideshow uses them in number order and stops at the first
   missing number. With no photos at all, the panel simply shows the brown gradient. */
(function () {
  const box = document.getElementById('slides');
  if (!box) return;
  const dotsBox = document.getElementById('slide-dots');
  const MAX = 10, HOLD = 6000, EXT = ['jpg', 'jpeg', 'webp', 'png'];

  /* Where to centre each photo when it has to be cropped to fit (x% y%). Square photos are not affected.
     Numbers match the file names: slide-1 ... slide-6. Edit freely. */
  const FOCUS = { 1: '50% 42%', 2: '50% 70%', 3: '50% 30%', 4: '50% 30%', 5: '50% 73%', 6: '50% 40%' };

  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const slides = [], dots = [];
  let current = -1, timer = null;

  const canLoad = src => new Promise(done => { const im = new Image(); im.onload = () => done(true); im.onerror = () => done(false); im.src = src; });
  async function findPhoto(n) {
    for (const ext of EXT) { const src = `images/slideshow/slide-${n}.${ext}`; if (await canLoad(src)) return src; }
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

  function add(n, src) {
    const el = document.createElement('div');
    el.className = 'slide';
    el.style.backgroundImage = `url("${src}")`;
    el.style.backgroundPosition = FOCUS[n] || 'center';
    box.appendChild(el); slides.push(el);
    if (dotsBox) {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', 'Show photo ' + slides.length);
      const idx = slides.length - 1;
      b.addEventListener('click', () => { show(idx); restart(); });
      dotsBox.appendChild(b); dots.push(b);
    }
    if (slides.length === 1) show(0);        // first photo appears as soon as it has loaded
    restart();
  }

  (async () => {
    for (let n = 1; n <= MAX; n++) {
      const src = await findPhoto(n);
      if (!src) break;
      add(n, src);
    }
    if (dotsBox && slides.length < 2) dotsBox.style.display = 'none';
  })();
})();
