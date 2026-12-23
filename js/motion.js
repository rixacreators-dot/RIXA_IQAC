/* Motion layer — vanilla (the app is a plain JS single-page app: no React / build step, so Motion-for-React, R3F and Tailwind do not apply).
   Counters, ring/gauge draw, tilt + magnetic hover, scroll progress + parallax, route direction, upload activity bar,
   list-update animation, mobile drawer backdrop + bottom navigation. Presentation only; every effect is skipped for
   "reduce motion", and the decorative ones for low-power devices. */
(function () {
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const conn = navigator.connection || {};
  const lite = !!(conn.saveData || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 3) || (navigator.deviceMemory && navigator.deviceMemory <= 2));
  const root = document.documentElement; if (lite) root.classList.add('lite');
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const ease = t => 1 - Math.pow(1 - t, 3);
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---- route direction (back / forward) for the page transition ---- */
  const stack = [location.hash]; let dir = 'fwd';
  window.addEventListener('hashchange', () => {
    const h = location.hash, n = stack.length;
    if (n >= 2 && stack[n - 2] === h) { stack.pop(); dir = 'back'; } else { stack.push(h); dir = 'fwd'; if (stack.length > 60) stack.shift(); }
    const m = document.getElementById('main'); if (m) m.classList.toggle('dir-back', dir === 'back');
  });

  /* ---- animated counters + gauge / ring draw (only when a page opens) ---- */
  function counters(main) {
    if (reduce() || lite) return;
    $$('.stat .val, .gval, .tile .count, .crit .pct, .qa b, .ev-cnt', main).forEach(el => {
      if (el.dataset.counted || el.children.length) return;
      const m = el.textContent.trim().match(/^(\d{1,7})(%?)$/); if (!m) return;
      const end = +m[1], suf = m[2]; if (!end) return; el.dataset.counted = '1';
      const t0 = performance.now(), dur = Math.min(1100, 450 + end * 6);
      const step = now => { const k = Math.min(1, (now - t0) / dur); el.textContent = Math.round(end * ease(k)) + suf; if (k < 1) requestAnimationFrame(step); else el.textContent = end + suf; };
      el.textContent = '0' + suf; requestAnimationFrame(step);
    });
    $$('.gauge svg circle[stroke-dasharray]', main).forEach((c, i) => {
      if (i % 2 === 0) return;      /* the second circle of a gauge is the progress arc */
      const a = c.getAttribute('stroke-dasharray'), parts = a.split(' '); if (!(+parts[0] > 0)) return;
      c.animate([{ strokeDasharray: '0 ' + parts[1] }, { strokeDasharray: a }], { duration: 1200, easing: 'cubic-bezier(.2,.8,.2,1)', delay: 150, fill: 'backwards' });
    });
    $$('.bar span', main).forEach(s => { if (s.style.width) s.animate([{ width: '0%' }, { width: s.style.width }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)', delay: 200, fill: 'backwards' }); });
  }
  document.addEventListener('iqac:route', () => { const m = $('#main'); if (m) { counters(m); parallax(); } });

  /* ---- hover: card tilt + spotlight, magnetic buttons ---- */
  if (fine) {
    let raf = 0;
    document.addEventListener('pointermove', e => {
      if (reduce() || raf) return; const ev = e;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const card = ev.target.closest && ev.target.closest('.tile,.crit,.qa,.school-card,.dept-card,.stat');
        $$('.tilt-on').forEach(x => { if (x !== card) { x.classList.remove('tilt-on'); x.style.removeProperty('--rx'); x.style.removeProperty('--ry'); } });
        if (card) {
          const r = card.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width, py = (ev.clientY - r.top) / r.height;
          card.classList.add('tilt-on'); card.style.setProperty('--mx', (px * 100).toFixed(1) + '%'); card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
          if (!lite) { card.style.setProperty('--rx', ((.5 - py) * 7).toFixed(2) + 'deg'); card.style.setProperty('--ry', ((px - .5) * 9).toFixed(2) + 'deg'); }
        }
        if (!lite) {
          const mg = ev.target.closest && ev.target.closest('.btn.primary,.btn-login,.icon-btn,.theme-float');
          $$('.mag-on').forEach(x => { if (x !== mg) { x.classList.remove('mag-on'); x.style.removeProperty('--tx'); x.style.removeProperty('--ty'); } });
          if (mg) { const r = mg.getBoundingClientRect(); mg.classList.add('mag-on'); mg.style.setProperty('--tx', ((ev.clientX - (r.left + r.width / 2)) * .14).toFixed(1) + 'px'); mg.style.setProperty('--ty', ((ev.clientY - (r.top + r.height / 2)) * .22).toFixed(1) + 'px'); }
        }
      });
    }, { passive: true });
    document.addEventListener('pointerleave', () => $$('.tilt-on,.mag-on').forEach(x => { x.classList.remove('tilt-on', 'mag-on'); }), true);
  }

  /* ---- scroll progress + subtle parallax + sticky header shadow ---- */
  let bar = null, sRaf = 0;
  function parallax() { const m = $('#main'); if (m) root.style.setProperty('--par', (m.scrollTop * .06).toFixed(1) + 'px'); }
  document.addEventListener('scroll', e => {
    const m = e.target; if (!m || m.id !== 'main' || sRaf) return;
    sRaf = requestAnimationFrame(() => {
      sRaf = 0; const max = m.scrollHeight - m.clientHeight;
      if (!bar || !bar.isConnected) { bar = document.createElement('div'); bar.className = 'scroll-progress'; (document.querySelector('.app') || document.body).appendChild(bar); }
      bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, m.scrollTop / max) : 0) + ')'; bar.style.opacity = max > 40 && m.scrollTop > 4 ? 1 : 0;
      const ph = m.querySelector(':scope > .page-head'); if (ph) ph.classList.toggle('stuck', m.scrollTop > 30);
      if (!lite) parallax();
    });
  }, true);

  /* ---- upload / AI activity bar + success feedback (driven by the toasts the app already shows) ---- */
  let act = null, actT = 0;
  function activity(on) {
    if (!act) { act = document.createElement('div'); act.className = 'activity-bar'; document.body.appendChild(act); }
    act.classList.toggle('on', on); clearTimeout(actT); if (on) actT = setTimeout(() => act.classList.remove('on'), 20000);
  }
  new MutationObserver(ms => {
    ms.forEach(m => m.addedNodes.forEach(n => {
      if (n.nodeType !== 1) return;
      if (n.classList.contains('toast')) { const t = n.textContent; if (/(Reading|Writing|Saving|Uploading|Checking)[^.]*…|\.\.\./i.test(t) && !n.classList.contains('err')) activity(true); else activity(false); }
      /* list updates: rows / files / photos that appear glide in */
      if (!$('#main.route-anim') && n.matches && n.matches('.cf-file,.ev-thumb,.tbl tbody tr,.notif,.ev-arow,.cf-th')) n.classList.add('item-in');
    }));
  }).observe(document.body, { childList: true, subtree: true });

  /* ---- mobile: drawer backdrop + bottom navigation ---- */
  function mobile() {
    const sb = $('#sidebar'), app = $('.app'); if (!sb || !app) return;
    let bg = $('.drawer-bg'); if (!bg) { bg = document.createElement('div'); bg.className = 'drawer-bg'; bg.addEventListener('click', () => sb.classList.remove('open')); app.appendChild(bg); }
    bg.classList.toggle('on', sb.classList.contains('open'));
    let bn = $('.bottom-nav');
    if (!bn) {
      const items = ['Dashboard', 'MoM Generator', 'Event Report', 'NAAC'].map(l => { const a = $$('#sidebar a.nav-item').find(x => x.textContent.trim() === l); return a ? { label: l, href: a.getAttribute('href'), icon: a.querySelector('svg') ? a.querySelector('svg').outerHTML : '' } : null; }).filter(Boolean);
      if (!items.length) return;
      bn = document.createElement('nav'); bn.className = 'bottom-nav'; bn.setAttribute('aria-label', 'Quick navigation');
      bn.innerHTML = items.map(i => `<a href="${i.href}" data-href="${i.href}">${i.icon}<span>${i.label}</span></a>`).join('') + '<span class="bn-ind"></span>';
      app.appendChild(bn);
    }
    const links = $$('a', bn); let on = links.findIndex(a => location.hash.startsWith(a.dataset.href));
    links.forEach((a, i) => a.classList.toggle('on', i === on));
    const ind = $('.bn-ind', bn); if (ind) { ind.style.opacity = on >= 0 ? 1 : 0; ind.style.width = (100 / links.length) + '%'; ind.style.transform = 'translateX(' + Math.max(0, on) * 100 + '%)'; }
  }
  window.addEventListener('hashchange', () => setTimeout(mobile, 30));
  let mq = 0;
  new MutationObserver(() => { if (mq) return; mq = requestAnimationFrame(() => { mq = 0; const sb = $('#sidebar'); if (!sb) return; if (!sb.dataset.mw) { sb.dataset.mw = '1'; new MutationObserver(mobile).observe(sb, { attributes: true, attributeFilter: ['class'] }); mobile(); } else if (!$('.bottom-nav')) mobile(); }); }).observe(document.body, { childList: true, subtree: true });
})();
