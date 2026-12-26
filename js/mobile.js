// Registers the offline worker and adds a menu button on small screens.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
document.addEventListener('DOMContentLoaded', () => {
  const nav = document.querySelector('header nav.hidden');
  if (!nav) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'md:hidden w-11 h-11 rounded-full text-patisserie-900 text-xl';
  btn.setAttribute('aria-label', 'Menu');
  btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<i class="fa-solid fa-bars"></i>';
  nav.nextElementSibling.appendChild(btn);
  const toggle = open => { nav.classList.toggle('mobile-open', open); btn.setAttribute('aria-expanded', open); };
  btn.onclick = () => toggle(!nav.classList.contains('mobile-open'));
  nav.addEventListener('click', () => toggle(false));
});
