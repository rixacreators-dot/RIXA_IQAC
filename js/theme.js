/* Theme & motion layer — presentation only. Light / Dark / Auto (system) theme with a saved preference,
   page transitions, scroll reveal, button ripple and the first-load skeleton. Touches no content, data or logic. */
(function () {
  const KEY = 'iqac_theme', root = document.documentElement, mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const pref = () => { try { return localStorage.getItem(KEY) || 'auto'; } catch (e) { return 'auto'; } };
  const resolve = p => p === 'auto' ? (mq && mq.matches ? 'dark' : 'light') : p;
  function apply(p, animate) {
    if (animate) { root.classList.add('theme-anim'); clearTimeout(apply.t); apply.t = setTimeout(() => root.classList.remove('theme-anim'), 500); }
    root.setAttribute('data-theme', resolve(p)); root.setAttribute('data-theme-pref', p);
    let m = document.querySelector('meta[name="theme-color"]'); if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
    m.content = resolve(p) === 'dark' ? '#0a111f' : '#10306b';
    document.querySelectorAll('.theme-toggle,.theme-float').forEach(b => { b.dataset.pref = p; b.title = 'Theme: ' + ({ auto: 'Auto (system)', light: 'Light', dark: 'Dark' }[p]) + ' — click to change'; b.setAttribute('aria-label', b.title); });
  }
  apply(pref(), false);
  if (mq) (mq.addEventListener ? mq.addEventListener('change', () => { if (pref() === 'auto') apply('auto', true); }) : mq.addListener(() => { if (pref() === 'auto') apply('auto', true); }));
  window.addEventListener('storage', e => { if (e.key === KEY) apply(pref(), true); });

  const svg = (cls, d) => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICONS = svg('t-sun', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>')
    + svg('t-moon', '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>')
    + svg('t-auto', '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>');
  function mkButton(cls) { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = ICONS; b.dataset.pref = pref(); return b; }
  function inject() {
    const top = document.querySelector('.topbar');
    if (top && !top.querySelector('.theme-toggle')) { const h = top.querySelector('[data-action="help"]'), b = mkButton('icon-btn theme-toggle'); h ? h.parentNode.insertBefore(b, h) : top.appendChild(b); apply(pref(), false); }
    if (!top && document.querySelector('.login-page') && !document.querySelector('.theme-float')) { document.body.appendChild(mkButton('theme-float')); apply(pref(), false); }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.theme-toggle,.theme-float'); if (b) {
      e.stopPropagation(); const next = { auto: 'light', light: 'dark', dark: 'auto' }[pref()] || 'light';
      try { localStorage.setItem(KEY, next); } catch (err) { /* private mode */ } apply(next, true); return;
    }
    const btn = e.target.closest && e.target.closest('.btn');
    if (btn && !btn.disabled && !matchMedia('(prefers-reduced-motion: reduce)').matches) {      /* click ripple */
      const r = btn.getBoundingClientRect(), s = Math.max(r.width, r.height), sp = document.createElement('span');
      sp.className = 'ripple'; sp.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
      btn.appendChild(sp); setTimeout(() => sp.remove(), 650);
    }
  }, true);

  /* page transition + scroll reveal, every time the route changes */
  let io = null, routeT = 0;
  function routeAnim() {
    const main = document.getElementById('main'); if (!main) return;
    main.classList.remove('route-anim'); void main.offsetWidth;
    main.querySelectorAll('.stat,.tile,.crit,.qa,.school-card,.dept-card,.tbl tbody tr').forEach(el => { const i = [...el.parentNode.children].indexOf(el); el.style.setProperty('--k', Math.min(i, 14)); });
    main.classList.add('route-anim'); document.dispatchEvent(new CustomEvent('iqac:route')); clearTimeout(routeT); routeT = setTimeout(() => main.classList.remove('route-anim'), 1500);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    if (io) io.disconnect();
    io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('rv-in'); io.unobserve(en.target); setTimeout(() => en.target.classList.remove('rv-hide', 'rv-in'), 800); } }), { root: main, threshold: .08 });
    const vh = main.clientHeight;
    main.querySelectorAll(':scope > .card, :scope > .stats, :scope > .tiles, :scope > .crit-grid, :scope > div > .card').forEach(el => { if (el.getBoundingClientRect().top - main.getBoundingClientRect().top > vh) { el.classList.add('rv-hide'); io.observe(el); } });
  }
  /* the welcome header gets the campus hero look (a class only — its text is untouched) */
  function heroize() { const m = document.getElementById('main'); if (!m) return; m.querySelectorAll(':scope > .page-head').forEach(h => { const t = h.querySelector('h1'); h.classList.toggle('hero', !!(t && /^Welcome\b/.test(t.textContent.trim()))); }); }
  window.addEventListener('hashchange', () => setTimeout(routeAnim, 0));

  /* first-load skeleton while the cloud data is fetched */
  const t0 = Date.now(); let skel = null;
  function skeleton() {
    const main = document.getElementById('main'), st = window.Cloud && Cloud.status;
    if (main && st === 'connecting' && !skel && !main.dataset.skelDone) {
      skel = document.createElement('div'); skel.className = 'skel-wrap';
      skel.innerHTML = '<div class="skel h1"></div><div class="skel p"></div><div class="skel-grid"><div class="skel row"></div><div class="skel row"></div><div class="skel row"></div><div class="skel row"></div></div><div class="skel big"></div>';
      main.appendChild(skel);
    } else if (skel && st !== 'connecting') { const s = skel; skel = null; if (main) main.dataset.skelDone = '1'; s.classList.add('out'); setTimeout(() => s.remove(), 500); routeAnim(); }
  }
  const sk = setInterval(() => { skeleton(); if (Date.now() - t0 > 9000) { clearInterval(sk); if (skel) { skel.remove(); skel = null; } } }, 120);

  new MutationObserver(() => { inject(); heroize(); const m = document.getElementById('main'); if (m && !m.dataset.themed) { m.dataset.themed = '1'; setTimeout(routeAnim, 0); } }).observe(document.body, { childList: true, subtree: true });
  inject();
})();
