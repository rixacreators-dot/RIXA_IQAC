/* ==========================================================
   IQAC & NAAC Accreditation Portal — Application
   ========================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const D = () => Store.data;

const state = {
  sopCat: 'iqac', sopSearch: '', sopStatus: 'All', selected: new Set(),
  deptFilter: 'All', versionSop: null, versionSearch: '',
  recSearch: '', nfSearch: '', schoolSearch: '', schoolView: 'grid', iqacSchool: null, navCollapsed: {}, repoFolder: 'All', repoSearch: '', userSearch: '',
  modalSave: null, pendingFile: null,
};

/* ---------------- Helpers ---------------- */
function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtDate(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr + 'T00:00:00');
  if (isNaN(d)) return esc(isoStr);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function initials(name) { return (name || '?').replace(/^(Dr|Prof|Mr|Ms|Mrs)\.\s*/i, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase(); }
function avg(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0; }
function slug(s) { return String(s).replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, ''); }
function catName(id) { return (SOP_CATEGORIES.find(c => c.id === id) || {}).name || id; }
function bumpVersion(v, kind) {
  const m = /v?(\d+)\.(\d+)/.exec(v || '') || [0, 1, 0];
  let a = +m[1], b = +m[2];
  if (kind === 'major') { a++; b = 0; } else b++;
  return `v${a}.${b}`;
}
const BADGE = {
  'Active': 'b-green', 'Completed': 'b-green', 'Approved': 'b-green', 'Accredited': 'b-green', 'Submitted': 'b-green', 'Published': 'b-green', 'Analysed': 'b-green', 'ATR Published': 'b-green', 'Final': 'b-green', 'Documented': 'b-blue',
  'Under Review': 'b-amber', 'In Progress': 'b-amber', 'SAR In Progress': 'b-amber', 'Scheduled': 'b-blue', 'Collecting': 'b-amber', 'Report Pending': 'b-amber', 'Planned': 'b-blue', 'Open': 'b-blue',
  'Draft': 'b-gray', 'Archived': 'b-gray', 'Inactive': 'b-gray', 'Postponed': 'b-red', 'Pending': 'b-red', 'Rejected': 'b-red',
};
function badge(s) { return `<span class="badge ${BADGE[s] || 'b-gray'}">${esc(s)}</span>`; }
function metricStatus(p) { return p >= 100 ? 'Completed' : p > 0 ? 'In Progress' : 'Pending'; }
function criterionProgress(cid) { return Math.round(avg(D().metrics[cid].map(m => m.progress))); }
function overallReadiness() { return Math.round(avg(CRITERIA.map(c => criterionProgress(c.id)))); }

function toast(msg, type = 'ok') {
  let box = $('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
  if ([...box.children].some(x => x.dataset.msg === msg)) return;
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.dataset.msg = msg;
  t.innerHTML = `${icon(type === 'ok' ? 'checkCircle' : 'info')}<span>${esc(msg)}</span>`;
  box.appendChild(t);
  setTimeout(() => { t.style.transition = '.3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, type === 'err' ? Math.max(5000, msg.length * 60) : 2800);
}

function downloadBlob(content, filename, type = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
}
function downloadDataURL(url, filename) {
  const a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
}
function readFile(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
}
function fmtSize(b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
const MAX_STORED = 1.5 * 1024 * 1024;

/* ---------------- Modal ---------------- */
function openModal({ title, body, footer = '', size = '', onSave = null }) {
  closeModal();
  state.modalSave = onSave;
  const bg = document.createElement('div');
  bg.className = 'modal-bg'; bg.id = 'modal';
  bg.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true">
    <div class="modal-h"><h3>${title}</h3><button class="act" data-action="modal-close" aria-label="Close">${icon('x')}</button></div>
    <div class="modal-b">${body}</div>
    ${footer ? `<div class="modal-f">${footer}</div>` : ''}</div>`;
  bg.addEventListener('mousedown', e => { if (e.target === bg) closeModal(); });
  document.body.appendChild(bg);
  const first = $('input:not([type=hidden]):not([type=checkbox]),select,textarea', bg);
  if (first) setTimeout(() => first.focus(), 50);
  return bg;
}
function closeModal() { const m = $('#modal'); if (m) m.remove(); state.modalSave = null; state.pendingFile = null; }
function saveFooter(label = 'Save') {
  return `<button class="btn" data-action="modal-close">Cancel</button><button class="btn primary" data-action="modal-save">${icon('check')} ${label}</button>`;
}
function confirmDialog(message, onYes, label = 'Delete') {
  openModal({
    title: 'Please confirm', body: `<p style="margin:0">${message}</p>`,
    footer: `<button class="btn" data-action="modal-close">Cancel</button><button class="btn danger" data-action="modal-save">${icon('trash')} ${label}</button>`,
    onSave: () => { onYes(); closeModal(); },
  });
}
function formValues(root) {
  const o = {};
  $$('[name]', root).forEach(el => { o[el.name] = el.type === 'checkbox' ? el.checked : el.value.trim(); });
  return o;
}
function options(list, sel) { return list.map(v => `<option ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join(''); }

/* ==========================================================
   Login
   ========================================================== */
function campusSVG() {
  let win = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) win += `<rect x="${118 + c * 22}" y="${62 + r * 24}" width="14" height="14" rx="1.5" fill="${(r + c) % 5 === 0 ? '#bcd3f5' : '#7fa6dc'}" opacity=".9"/>`;
  let win2 = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) win2 += `<rect x="${24 + c * 18}" y="${92 + r * 22}" width="11" height="13" rx="1.5" fill="#8fb2e2"/>`;
  return `<svg class="campus" viewBox="0 0 520 210" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="bld" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f4f7fc"/><stop offset="1" stop-color="#d9e3f2"/></linearGradient>
    <linearGradient id="glass" x1="0" x2="1"><stop offset="0" stop-color="#2d5fb0"/><stop offset="1" stop-color="#5b8fdb"/></linearGradient></defs>
    <rect x="0" y="176" width="520" height="34" fill="#9cc58a"/>
    <rect x="0" y="186" width="520" height="24" fill="#c9ccd3"/>
    <rect x="12" y="80" width="90" height="98" fill="url(#bld)" stroke="#c6d2e6"/>${win2}
    <rect x="106" y="44" width="320" height="134" fill="url(#bld)" stroke="#c6d2e6"/>
    <rect x="106" y="38" width="320" height="10" fill="#e8eef8" stroke="#c6d2e6"/>
    ${win}
    <rect x="236" y="150" width="60" height="28" fill="url(#glass)"/>
    <rect x="232" y="146" width="68" height="5" fill="#e8eef8"/>
    <rect x="430" y="96" width="78" height="82" fill="url(#bld)" stroke="#c6d2e6"/>
    <rect x="440" y="108" width="58" height="56" fill="url(#glass)" opacity=".85"/>
    ${[30, 96, 470, 505].map((x, i) => `<rect x="${x - 2}" y="${150 - i % 2 * 10}" width="4" height="30" fill="#7a5a3c"/><circle cx="${x}" cy="${142 - i % 2 * 10}" r="${14 + i % 2 * 4}" fill="${i % 2 ? '#5f9e4f' : '#76b25f'}"/>`).join('')}
    <path d="M0 176 Q 30 160 60 176 Z" fill="#6aa457"/><path d="M180 178 q 20 -12 40 0 z" fill="#6aa457"/>
  </svg>`;
}

function renderLogin(error = '', email = '') {
  document.body.innerHTML = `
  <div class="login-page">
    <section class="login-left">
      <div class="login-brand">${logoSVG(120)}</div>
      <div class="login-title">
        <h1>IQAC &amp; NAAC</h1><h2>Accreditation Portal</h2>
        <p>Internal Quality Assurance Cell (IQAC)<br>NAAC | NBA | Accreditation Management</p>
      </div>
      <form class="login-card" id="loginForm" novalidate>
        <h3>Sign In to Continue</h3>
        <p class="muted">Access the IQAC – NAAC Accreditation Portal</p>
        ${error ? `<div class="login-error">${esc(error)}</div>` : ''}
        <div class="input-icon">${icon('mail')}<input id="email" type="email" placeholder="Institutional Email ID" autocomplete="username" value="${esc(email)}" required></div>
        <div class="input-icon">${icon('lock')}<input id="password" type="password" placeholder="Password" autocomplete="current-password" required>
          <button type="button" class="toggle-pw" data-action="toggle-pw" aria-label="Show password">${icon('eyeOff')}</button></div>
        <div class="login-row">
          <label><input type="checkbox" id="remember"> Remember Me</label>
          <a href="#" data-action="forgot">Forgot Password?</a>
        </div>
        <button class="btn-login" type="submit">Login ${icon('arrowRight')}</button>
        <div class="divider">or Sign in with</div>
        <button type="button" class="btn-sso" data-action="sso"><span class="ms-logo"><span style="background:#f25022"></span><span style="background:#7fba00"></span><span style="background:#00a4ef"></span><span style="background:#ffb900"></span></span>Institutional SSO</button>
        <div class="login-hint">Admin: vignesh.viscom@rathinam.in · any password (4+ characters).</div>
      </form>
      ${campusSVG()}
    </section>
    <section class="login-right">
      <div class="ring" style="width:520px;height:520px;right:-160px;top:-160px"></div>
      <div class="ring" style="width:340px;height:340px;right:-70px;top:-70px"></div>
      <h2>One portal for quality assurance &amp; accreditation</h2>
      <p class="lead">Plan, monitor and document institutional quality — from IQAC meetings and SOPs to NAAC criteria, AQAR / SSR and NBA readiness.</p>
      <div class="feature-grid">
        <div class="feature">${icon('shield')}<h4>NAAC Criteria I – VII</h4><p>Track metrics, evidence and readiness for every criterion.</p></div>
        <div class="feature">${icon('file')}<h4>SOP Management</h4><p>Create, approve and version-control standard procedures.</p></div>
        <div class="feature">${icon('users')}<h4>IQAC Workflows</h4><p>Meetings, ATRs, audits, feedback and best practices.</p></div>
        <div class="feature">${icon('chart')}<h4>Reports &amp; Analytics</h4><p>Live dashboards for AQAR, SSR and NBA SAR progress.</p></div>
      </div>
    </section>
  </div>`;
  Auth.check().then(req => {
    const h = $('.login-hint'); if (h) h.textContent = req ? 'Use the portal password given by the IQAC administrator.' : 'Admin: vignesh.viscom@rathinam.in · any password (4+ characters).';
    if (req) { const s = $('[data-action="sso"]'), d = $('.login-card .divider'); if (s) s.style.display = 'none'; if (d) d.style.display = 'none'; }
  });
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('#email').value.trim(), pw = $('#password').value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return renderLogin('Please enter a valid institutional email ID.', email);
    if (pw.length < 4) return renderLogin('Password must be at least 4 characters.', email);
    const u = D().users.find(x => x.email.toLowerCase() === email.toLowerCase());
    if (u && u.status === 'Inactive') return renderLogin('This account is inactive. Contact the administrator.', email);
    if (await Auth.check()) {
      const btn = $('.btn-login'); if (btn) { btn.disabled = true; btn.firstChild.textContent = 'Checking… '; }
      const r = await Auth.login(email, pw);
      if (!r.ok) return renderLogin(r.error, email);
    }
    const name = u ? u.name : email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    login({ id: u ? u.id : null, name, email, role: u ? u.role : 'IQAC Coordinator' }, $('#remember').checked);
  });
}

function login(user, remember) {
  Session.set(user, remember);
  location.hash = '#/dashboard';
  shellMounted = false;
  route();
  Cloud.pull().then(changed => { if (changed) rerender(); });
  toast(`Welcome, ${user.name}`);
}

/* ==========================================================
   Shell
   ========================================================== */
let shellMounted = false;
const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: 'home', href: '#/dashboard' },
  { id: 'iqac', label: 'IQAC', icon: 'iqac', children: [
    { id: 'select', label: 'Select School', href: '#/iqac' }, { id: 'school', label: 'School Dashboard', href: '#/iqac/school' },
    { id: 'dashboard', label: 'IQAC Dashboard', href: '#/iqac/dashboard' }, { id: 'reports', label: 'Reports', href: '#/iqac/reports' },
    { id: 'settings', label: 'Settings', href: '#/settings' }] },
  { id: 'mom', label: 'MoM Generator', icon: 'message', href: '#/mom' },
  { id: 'event', label: 'Event Report', icon: 'calendar', href: '#/event' },
  { id: 'naac', label: 'NAAC', icon: 'shield', href: '#/naac' },
  { id: 'nba', label: 'NBA', icon: 'nba', href: '#/nba' },
  { id: 'aqar', label: 'AQAR / SSR', icon: 'file', href: '#/aqar' },
  { id: 'repo', label: 'Data Repository', icon: 'archive', href: '#/repo' },
  { id: 'sop', label: 'SOP Management', icon: 'clipboard', children: [
    { id: 'formats', label: 'SOP Format (Admin)' }, { id: 'documents', label: 'SOP Documents' },
    { id: 'approval', label: 'SOP Approval' }, { id: 'versions', label: 'SOP Version History' }] },
  { id: 'reports', label: 'Reports & Analytics', icon: 'chart', href: '#/reports' },
  { id: 'users', label: 'Users & Roles', icon: 'users', href: '#/users' },
  { id: 'settings', label: 'Settings', icon: 'settings', href: '#/settings' },
];

function mountShell() {
  const u = Session.get();
  const unread = D().notifications.filter(n => !n.read).length;
  document.body.innerHTML = `
  <div class="app">
    <header class="topbar">
      <div class="brand">
        <button class="icon-btn menu-btn" data-action="toggle-sidebar" aria-label="Menu">${icon('menu')}</button>
        ${logoSVG(34, true)}
      </div>
      <div class="ptitle">${INSTITUTION.portal}</div>
      <div class="spacer"></div>
      <div class="gsearch">${icon('search')}<input id="gsearch" placeholder="Search SOP, Metric, Document..." autocomplete="off"><div class="search-results hidden" id="sresults"></div></div>
      <div class="dropdown">
        <button class="icon-btn" data-action="toggle-dd" data-target="dd-notif" aria-label="Notifications">${icon('bell')}<span class="dot ${unread ? '' : 'hidden'}" id="notifDot">${unread}</span></button>
        <div class="dd-menu hidden" id="dd-notif" style="width:340px"></div>
      </div>
      <button class="icon-btn" data-action="help" aria-label="Help">${icon('help')}</button>
      <div class="dropdown">
        <button class="user-chip" data-action="toggle-dd" data-target="dd-user">
          <span class="avatar">${initials(u.name)}</span>
          <span class="uinfo"><div class="uname">${esc(u.name)}</div><div class="urole">${esc(u.role)}</div></span>${icon('chevronDown')}
        </button>
        <div class="dd-menu hidden" id="dd-user">
          <a href="#/settings">${icon('user')} My Profile</a>
          <a href="#/settings">${icon('settings')} Settings</a>
          <hr><button data-action="logout">${icon('logout')} Logout</button>
        </div>
      </div>
    </header>
    <nav class="sidebar" id="sidebar"></nav>
    <main class="main" id="main"></main>
  </div>`;
  shellMounted = true;
  renderNotifs();
  const gs = $('#gsearch');
  gs.addEventListener('input', () => globalSearch(gs.value));
  gs.addEventListener('focus', () => gs.value && globalSearch(gs.value));
  gs.addEventListener('keydown', e => { if (e.key === 'Escape') { gs.value = ''; $('#sresults').classList.add('hidden'); gs.blur(); } });
}

function renderSidebar(section, sub) {
  const iqacSub = !sub ? 'select' : ['school', 'dashboard', 'reports'].includes(sub) ? sub : 'dashboard';
  $('#sidebar').innerHTML = NAV.map(n => {
    if (n.children) {
      const open = section === n.id && !state.navCollapsed[n.id], cur = n.id === 'iqac' ? iqacSub : sub;
      return `<button class="nav-item ${section === n.id ? 'active' : ''} ${open ? 'open' : ''}" data-action="toggle-menu" data-id="${n.id}">${icon(n.icon)} ${n.label} ${icon('chevronDown', 'chev')}</button>
        <div class="subnav ${open ? '' : 'hidden'}" data-menu="${n.id}">${n.children.map(c => `<a href="${c.href || `#/${n.id}/${c.id}`}" class="${section === n.id && cur === c.id ? 'active' : ''}">${c.label}</a>`).join('')}</div>`;
    }
    return `<a class="nav-item ${section === n.id ? 'active' : ''}" href="${n.href}">${icon(n.icon)} ${n.label}</a>`;
  }).join('') + `<div class="grow"></div><button class="nav-item" data-action="logout">${icon('logout')} Logout</button>`;
}

function renderNotifs() {
  const list = D().notifications;
  const unread = list.filter(n => !n.read).length;
  const dot = $('#notifDot');
  if (dot) { dot.textContent = unread; dot.classList.toggle('hidden', !unread); }
  const box = $('#dd-notif');
  if (!box) return;
  box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px 8px"><b>Notifications</b>
    ${unread ? `<a href="#" data-action="notif-read-all" class="small">Mark all as read</a>` : ''}</div>
    ${list.length ? list.map(n => `<div class="notif ${n.read ? 'read' : ''}" data-action="notif-open" data-id="${n.id}" style="cursor:pointer"><span class="ndot"></span><div>${esc(n.text)}<br><small>${esc(n.time)}</small></div></div>`).join('') : '<div class="sr-empty">No notifications</div>'}`;
}

function notify(text, link) {
  D().notifications.unshift({ id: Store.uid('nt'), text, time: 'Just now', read: false, link });
  D().notifications = D().notifications.slice(0, 20);
}

function globalSearch(q) {
  const box = $('#sresults');
  q = q.trim().toLowerCase();
  if (!q) { box.classList.add('hidden'); return; }
  const res = [];
  D().sops.filter(s => s.title.toLowerCase().includes(q)).slice(0, 6).forEach(s => res.push(`<div class="sr" data-action="sop-view" data-id="${s.id}">${icon('clipboard')}<div>${esc(s.title)}<small>SOP · ${esc(catName(s.category))} · ${esc(s.version)}</small></div></div>`));
  CRITERIA.forEach(c => D().metrics[c.id].forEach(m => {
    if (res.length < 14 && (m.code.includes(q) || m.name.toLowerCase().includes(q))) res.push(`<div class="sr" data-action="go" data-href="#/naac/${c.id}">${icon('shield')}<div>${esc(m.code)} – ${esc(m.name)}<small>NAAC Metric · Criterion ${c.roman} · ${m.progress}%</small></div></div>`);
  }));
  D().moms.filter(m => m.nature.toLowerCase().includes(q) || m.agenda.some(a => a.title.toLowerCase().includes(q))).slice(0, 4).forEach(m => res.push(`<div class="sr" data-action="mom-open" data-id="${m.id}">${icon('message')}<div>${esc(m.nature)}<small>MoM · ${dmy(m.date)}</small></div></div>`));
  D().repo.filter(f => f.name.toLowerCase().includes(q)).slice(0, 4).forEach(f => res.push(`<div class="sr" data-action="go" data-href="#/repo">${icon('file')}<div>${esc(f.name)}<small>Document · ${esc(f.folder)}</small></div></div>`));
  IQAC_MODULES.forEach(mod => (D().records[mod.id] || []).forEach(r => {
    if (res.length < 20 && String(r.title).toLowerCase().includes(q)) res.push(`<div class="sr" data-action="go" data-href="#/iqac/${mod.id}">${icon(mod.icon)}<div>${esc(r.title)}<small>${esc(mod.name)}</small></div></div>`);
  }));
  box.innerHTML = res.length ? res.join('') : `<div class="sr-empty">No results for “${esc(q)}”</div>`;
  box.classList.remove('hidden');
}

/* ==========================================================
   Router
   ========================================================== */
function route() {
  const session = Session.get();
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (!session) { shellMounted = false; renderLogin(); return; }
  if (!parts.length || parts[0] === 'login') { location.replace('#/dashboard'); return; }
  if (!shellMounted || !$('#main')) mountShell();
  const [section, sub] = parts;
  renderSidebar(section, sub || (section === 'sop' ? 'formats' : ''));
  $('#sidebar').classList.remove('open');
  closeMenus();
  const main = $('#main');
  const pages = {
    dashboard: pageDashboard, iqac: pageIQAC, naac: pageNAAC, nba: pageNBA, aqar: pageAQAR,
    repo: pageRepo, mom: pageMoM, event: pageEvent, coursefile: pageCourseFile, sop: pageSOP, reports: pageReports, users: pageUsers, settings: pageSettings,
  };
  const fn = pages[section];
  main.innerHTML = fn ? fn(sub) : `<div class="card empty">${icon('info')}<h3>Page not found</h3><a class="btn" href="#/dashboard">Back to Dashboard</a></div>`;
  main.scrollTop = 0;
  document.title = `${INSTITUTION.portal}`;
}
function rerender() { const y = $('#main') ? $('#main').scrollTop : 0; route(); if ($('#main')) $('#main').scrollTop = y; }

function welcomeHead(sub) {
  const u = Session.get();
  return `<div class="page-head">
    <div><h1>Welcome, ${esc(u.name.split(' ').slice(0, 2).join(' '))} 👋</h1><p>${sub}</p></div>
    ${aySelect()}
  </div>`;
}
function aySelect() {
  return `<div class="ay-select">${icon('calendar', 'l')}<select data-change="ay" aria-label="Academic Year">${options(ACADEMIC_YEARS, D().settings.ay)}</select>${icon('chevronDown', 'r')}</div>`;
}
function pageHead(title, desc, right = '', crumbs = '') {
  return `<div class="page-head"><div>${crumbs ? `<div class="crumbs">${crumbs}</div>` : ''}<h1>${title}</h1><p>${desc}</p></div><div class="btn-group">${right}</div></div>`;
}
function statCard(tone, ic, val, lbl, href) {
  return `<div class="stat t-${tone}" ${href ? `data-action="go" data-href="${href}" style="cursor:pointer"` : ''}><div class="ic">${icon(ic)}</div><div><div class="val">${val}</div><div class="lbl">${lbl}</div></div></div>`;
}

/* ==========================================================
   Dashboard
   ========================================================== */
function gauge(p, size = 200) {
  const r = 70, C = 2 * Math.PI * r, arc = 0.75 * C;
  const font = Math.round(size * 0.17), top = Math.round(size * 0.475 - font * 0.62);
  return `<div class="gauge"><svg width="${size}" height="${size * 0.82}" viewBox="0 0 200 164">
    <defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0" stop-color="#1f5fd6"/><stop offset="1" stop-color="#4b91f7"/></linearGradient></defs>
    <circle cx="100" cy="95" r="${r}" fill="none" stroke="#e7edf7" stroke-width="16" stroke-linecap="round" stroke-dasharray="${arc} ${C}" transform="rotate(135 100 95)"/>
    ${p > 0 ? `<circle cx="100" cy="95" r="${r}" fill="none" stroke="url(#gg)" stroke-width="16" stroke-linecap="round" stroke-dasharray="${arc * p / 100} ${C}" transform="rotate(135 100 95)"/>` : ""}
  </svg><div class="gval" style="top:${top}px;font-size:${font}px">${p}%</div><div class="glbl">Overall Progress</div></div>`;
}

function dashStats() {
  const allMetrics = CRITERIA.flatMap(c => D().metrics[c.id]);
  const submitted = Math.round(100 * allMetrics.filter(m => m.evidence.length).length / allMetrics.length);
  const actions = D().records.atr.filter(r => r.status !== 'Completed').length;
  const reviews = D().records.meetings.filter(r => r.status === 'Scheduled').length + D().records.audit.filter(r => r.status === 'Scheduled').length + D().aqar.filter(a => a.status === 'In Progress').length;
  return { submitted, actions, reviews };
}

function keyActivities() {
  const out = [];
  D().records.meetings.filter(m => m.status === 'Scheduled').forEach(m => out.push({ title: m.title, icon: 'users', date: fmtDate(m.date), link: '#/iqac/meetings' }));
  D().moms.slice(0, 3).forEach(m => out.push({ title: `MoM – ${m.nature}`, icon: 'message', date: dmy(m.date), link: '#/mom' }));
  D().aqar.filter(a => a.status !== 'Submitted').forEach(a => out.push({ title: a.title, icon: 'file', status: a.status, link: '#/aqar' }));
  D().records.atr.filter(r => r.status !== 'Completed').forEach(r => out.push({ title: r.title, icon: 'clipboardCheck', status: r.status, link: '#/iqac/atr' }));
  D().records.audit.filter(r => r.status === 'Scheduled').forEach(r => out.push({ title: `${r.title} – ${r.dept}`, icon: 'barChart', date: fmtDate(r.date), link: '#/iqac/audit' }));
  return out;
}

function pageDashboard() {
  const u = Session.get();
  const s = dashStats();
  const overall = overallReadiness();
  return `${welcomeHead(`${esc(u.role)} | ${esc(D().settings.department)} · ${esc(D().settings.school)}`)}
  <div class="stats">
    ${statCard('blue', 'layers', 7, 'Criteria (NAAC)', '#/naac')}
    ${statCard('green', 'clipboard', s.submitted + '%', 'Data Submission', '#/naac')}
    ${statCard('amber', 'check', s.actions, 'Actions in Progress', '#/iqac/atr')}
    ${statCard('purple', 'users', s.reviews, 'Upcoming Reviews', '#/iqac/meetings')}
  </div>
  <div class="grid-2">
    <div class="card">
      <div class="card-head"><h3>NAAC Readiness Status</h3><a href="#/naac" class="small">Open NAAC</a></div>
      <div class="readiness">${gauge(overall)}
        <div>${CRITERIA.map(c => { const p = criterionProgress(c.id); return `<div class="bar-row" data-action="go" data-href="#/naac/${c.id}" title="${esc(c.name)}"><span>Criteria ${c.roman}</span><div class="bar"><span style="width:${p}%"></span></div><b>${p}%</b></div>`; }).join('')}</div>
      </div>
    </div>
    <div class="card">
      <div class="card-head"><h3>Key Activities</h3><a href="#" data-action="activities-all">View All</a></div>
      ${keyActivities().slice(0, 5).map(a => `<div class="activity" data-action="go" data-href="${a.link}" style="cursor:pointer">${icon(a.icon)}<span class="t">${esc(a.title)}</span>${a.status ? badge(a.status) : `<span class="badge b-blue">${esc(a.date)}</span>`}</div>`).join('') || `<div class="empty" style="padding:24px">${icon('calendar')}<p>No activities yet.</p><a class="btn sm primary" href="#/mom">${icon('message')} Generate a MoM</a></div>`}
    </div>
  </div>
  <div class="card">
    <div class="card-head"><h3>Quick Access</h3></div>
    <div class="quick">
      ${[['AQAR', 'file', '#/aqar', 'var(--purple)', '#f4f0fd'], ['SSR', 'file', '#/aqar', 'var(--blue)', '#eef4fe'], ['Metrics / Data', 'barChart', '#/naac', 'var(--green)', '#ecf8f1'],
        ['IQAC Meetings', 'clipboard', '#/iqac/meetings', 'var(--amber)', '#fff6e8'], ['Action Plan', 'target', '#/iqac/atr', 'var(--pink)', '#fdeff4'], ['Reports', 'award', '#/reports', 'var(--purple)', '#f4f0fd']]
        .map(([l, ic, h, col, bg]) => `<a class="qa" href="${h}" style="background:${bg}"><span style="color:${col}">${icon(ic)}</span>${l}</a>`).join('')}
    </div>
  </div>`;
}

/* ==========================================================
   IQAC
   ========================================================== */
function pageIQAC(sub) {
  if (!sub) return pageSelectSchool();
  if (sub === 'school') return pageSchoolDash();
  if (sub === 'reports') return pageIQACReports();
  if (sub !== 'dashboard') return pageIQACModule(sub);
  return `${pageHead('IQAC – Quality Assurance', 'Plan, Monitor and Enhance Institutional Quality.', `<a class="btn" href="#/iqac/meetings">${icon('plus')} Schedule Meeting</a><a class="btn primary" href="#/mom">${icon('message')} Generate MoM</a>`)}
  <div class="card" style="margin-bottom:18px"><div class="card-head"><h3>${icon('file')} Department Reports</h3><a href="#/iqac/reports" class="small">Select School → Department → Report</a></div><div class="tiles">${D().settings.schools.map(s => pickTile('#/iqac/reports/' + s.id, 'building', s.name, s.departments.length + ' department' + (s.departments.length === 1 ? '' : 's'))).join('')}</div></div>
  <div class="stats">
    ${statCard('blue', 'users', D().records.meetings.length, 'IQAC Meetings', '#/iqac/meetings')}
    ${statCard('amber', 'clipboardCheck', D().records.atr.filter(r => r.status !== 'Completed').length, 'Open Action Items', '#/iqac/atr')}
    ${statCard('green', 'lightbulb', D().records.initiatives.length, 'Quality Initiatives', '#/iqac/initiatives')}
    ${statCard('purple', 'star', D().records.practices.length, 'Best Practices', '#/iqac/practices')}
  </div>
  <div class="card"><div class="card-head"><h3>IQAC Modules</h3></div><div class="tiles">
    ${IQAC_MODULES.map(m => `<div class="tile" data-action="go" data-href="#/iqac/${m.id}"><span class="count badge b-gray">${(D().records[m.id] || []).length}</span><span style="color:${m.color}">${icon(m.icon)}</span><h4>${m.name}</h4><p>${m.desc}</p></div>`).join('')}
  </div></div>`;
}

/* ---------- IQAC → Select School (cards, search, grid / list) ---------- */
const SCHOOL_KEY = 'iqac_selected_school';
function selectedSchool() { const id = state.iqacSchool || localStorage.getItem(SCHOOL_KEY); return D().settings.schools.find(s => s.id === id) || null; }
function pageSelectSchool() {
  const sel = selectedSchool(), q = (state.schoolSearch || '').toLowerCase(), view = state.schoolView || 'grid';
  const list = D().settings.schools.filter(s => !q || s.name.toLowerCase().includes(q));
  return `<div class="page-head"><div><div class="crumbs"><a href="#/dashboard">Home</a>${icon('chevronRight')}<a href="#/iqac/dashboard">IQAC</a>${icon('chevronRight')}<span>Select School</span></div>
    <div class="sel-head"><span class="sel-head-ic">${icon('graduation')}</span><div><h1>Select School</h1><p>Choose a School to view and manage IQAC data, activities, and reports.</p></div></div></div></div>
  <div class="sel-bar"><div class="sel-search">${icon('search')}<input placeholder="Search School..." value="${esc(state.schoolSearch || '')}" data-input="school-search"></div>
    <button class="view-btn ${view === 'grid' ? 'on' : ''}" data-action="school-view" data-v="grid" title="Grid view" aria-label="Grid view">${icon('grid')}</button>
    <button class="view-btn ${view === 'list' ? 'on' : ''}" data-action="school-view" data-v="list" title="List view" aria-label="List view">${icon('list')}</button></div>
  <div class="school-${view}">${list.map(s => { const st = schoolStyle(s.name), on = sel && sel.id === s.id;
    return `<div class="school-card ${on ? 'on' : ''}" data-action="school-pick" data-id="${s.id}" role="button" tabindex="0">
      <span class="school-ic" style="color:${st.color};background:${st.bg}">${icon(st.icon)}</span>
      <span class="school-nm">${esc(s.name)}${view === 'list' ? `<small>${s.departments.length} department${s.departments.length === 1 ? '' : 's'}</small>` : ''}</span>
      ${on ? `<span class="school-tick">${icon('check')}</span>` : ''}${icon('chevronRight', 'school-chev')}</div>`; }).join('') || `<p class="muted">No school matches “${esc(state.schoolSearch)}”.</p>`}</div>
  <div class="sel-foot"><button class="btn primary sel-go" data-action="school-continue" ${sel ? '' : 'disabled'}>Continue ${icon('arrowRight')}</button></div>`;
}
function pageSchoolDash() {
  const school = selectedSchool();
  if (!school) return `<div class="card empty">${icon('building')}<h3>No school selected</h3><p class="muted">Select a school first.</p><a class="btn primary" href="#/iqac">${icon('graduation')} Select School</a></div>`;
  const st = schoolStyle(school.name), moms = school.departments.reduce((n, d) => n + momsFor(school, d).length, 0);
  const files = school.departments.reduce((n, d) => n + ((D().naacFiles || {})[naacKey(school.name, d.name)] || { items: [] }).items.length, 0);
  return `${pageHead(esc(school.name), 'School Dashboard — departments, reports and NAAC files.', `<a class="btn" href="#/iqac">${icon('refresh')} Change School</a><a class="btn primary" href="#/iqac/reports/${school.id}">${icon('file')} Department Reports</a>`, `<a href="#/iqac">IQAC</a>${icon('chevronRight')}<span>School Dashboard</span>`)}
  <div class="stats">
    ${statCard('blue', 'building', school.departments.length, 'Departments', '#/iqac/reports/' + school.id)}
    ${statCard('green', 'message', moms, 'MoM Reports', '#/iqac/reports/' + school.id)}
    ${statCard('amber', 'archive', files, 'NAAC Files Allotted', '#/iqac/reports/' + school.id)}
    ${statCard('purple', 'users', D().users.filter(u => school.departments.some(d => d.name === u.dept)).length, 'Staff Accounts', '#/users')}
  </div>
  <div class="card"><div class="card-head"><h3><span style="color:${st.color}">${icon(st.icon)}</span> Departments</h3>${Session.get().role === 'Administrator' ? `<a href="#/settings" class="small">Add / edit departments</a>` : ''}</div>
    <div class="tiles">${school.departments.map(d => pickTile(`#/iqac/reports/${school.id}/${d.id}`, 'users', d.name, `${momsFor(school, d).length} MoM report(s)`)).join('') || '<p class="muted">No departments in this school yet. Add them in Settings → Schools & Departments.</p>'}</div></div>`;
}

/* ---------- IQAC → School → Department → Report ---------- */
function orgFind(sid, did) {
  const school = D().settings.schools.find(s => s.id === sid) || null;
  const dept = school && did ? school.departments.find(d => d.id === did) || null : null;
  return { school, dept };
}
function momsFor(school, dept) {
  const s = D().settings;
  return D().moms.filter(m => (m.school || s.school) === school.name && (m.department || s.department) === dept.name);
}
function reportCount(rt, school, dept) { if (rt.id === 'naacfiles') { const k = naacKey(school.name, dept.name), x = (D().naacFiles || {})[k]; return x ? x.items.length : 0; } return rt.id === 'mom' ? momsFor(school, dept).length : rt.id === 'event' ? eventsFor(school, dept).length : rt.id === 'coursefile' ? cfFor(school, dept).length : 0; }
function userName(id) { const u = D().users.find(x => x.id === id); return u ? u.name : 'Not assigned'; }
function canCreateReport(rt) {
  const me = Session.get(); if (!me) return false;
  if (me.role === 'Administrator') return true;
  const a = D().users.find(x => x.id === rt.assignee);
  return !!a && (a.id === me.id || a.email.toLowerCase() === (me.email || '').toLowerCase());
}
function iqacCrumbs(school, dept, rt) {
  const c = [`<a href="#/iqac">IQAC</a>`, `<a href="#/iqac/reports">Reports</a>`];
  if (school) c.push(dept ? `<a href="#/iqac/reports/${school.id}">${esc(school.name)}</a>` : esc(school.name));
  if (dept) c.push(rt ? `<a href="#/iqac/reports/${school.id}/${dept.id}">${esc(dept.name)}</a>` : esc(dept.name));
  if (rt) c.push(esc(rt.name));
  return c.join(' <span>›</span> ');
}
const pickTile = (href, ic, title, sub, count) => `<div class="tile" data-action="go" data-href="${href}">${count != null ? `<span class="count badge b-gray">${count}</span>` : ''}<span style="color:var(--primary)">${icon(ic)}</span><h4>${esc(title)}</h4><p>${sub}</p></div>`;

function pageIQACReports() {
  const [sid, did, rid] = location.hash.replace(/^#\/?/, '').split('/').slice(2);
  const { school, dept } = orgFind(sid, did);
  const types = D().settings.reportTypes;
  const admin = Session.get().role === 'Administrator';
  const manage = admin ? `<a class="btn" href="#/settings">${icon('settings')} Schools & Assignments</a>` : '';

  if (!school) {
    const schools = D().settings.schools;
    return `${pageHead('Department Reports', 'Step 1 of 3 — Select the School.', manage, iqacCrumbs())}
    <div class="card"><div class="tiles">${schools.map(s => pickTile(`#/iqac/reports/${s.id}`, 'building', s.name, `${s.departments.length} department${s.departments.length === 1 ? '' : 's'}`)).join('') || '<p class="muted">No schools yet. Add them in Settings → Schools & Departments.</p>'}</div></div>`;
  }
  if (!dept) {
    return `${pageHead(esc(school.name), 'Step 2 of 3 — Select the Department.', manage, iqacCrumbs(school))}
    <div class="card"><div class="tiles">${school.departments.map(d => pickTile(`#/iqac/reports/${school.id}/${d.id}`, 'users', d.name, `${momsFor(school, d).length} MoM report(s)`)).join('') || '<p class="muted">No departments in this school yet. Add them in Settings → Schools & Departments.</p>'}</div></div>`;
  }
  const rt = rid ? types.find(t => t.id === rid) : null;
  if (!rt) {
    return `${pageHead(esc(dept.name), `${esc(school.name)} · Step 3 of 3 — Select the Report.`, manage, iqacCrumbs(school, dept))}
    <div class="card"><div class="tiles">${types.map(t => pickTile(`#/iqac/reports/${school.id}/${dept.id}/${t.id}`, t.icon || 'file', t.name, `${esc(t.desc || '')}<br><span class="badge ${t.assignee ? 'b-blue' : 'b-amber'}" style="margin-top:8px;display:inline-block">${icon('user')} ${esc(userName(t.assignee))}</span>`, reportCount(t, school, dept))).join('')}</div></div>`;
  }
  /* report list for this department */
  const can = canCreateReport(rt);
  const assign = admin ? `<select class="btn" data-change="rt-assign" data-id="${rt.id}" title="Assigned to">${D().users.filter(u => u.status !== 'Inactive').map(u => `<option value="${u.id}" ${u.id === rt.assignee ? 'selected' : ''}>Assigned: ${esc(u.name)}</option>`).join('')}</select>` : '';
  const newBtn = rt.id === 'mom' ? (can ? `<button class="btn primary" data-action="iqac-new-mom" data-s="${school.id}" data-d="${dept.id}">${icon('plus')} New MoM</button>` : `<span class="badge b-amber">Only ${esc(userName(rt.assignee))} can create this report</span>`) : '';
  const head = pageHead(esc(rt.name), `${esc(dept.name)} · ${esc(school.name)} · Assigned to <b>${esc(userName(rt.assignee))}</b>`, assign + newBtn, iqacCrumbs(school, dept, rt));
  if (rt.id === 'naacfiles') return naacFilesView(school, dept, rt, pageHead(esc(rt.name), `${esc(dept.name)} · ${esc(school.name)} · Managed by <b>${esc(userName(rt.assignee))}</b>`, assign, iqacCrumbs(school, dept, rt)));
  if (rt.id === 'event') return evListHTML(school, dept, head, can);
  if (rt.id === 'coursefile') return cfListHTML(school, dept, head, can);
  if (rt.id !== 'mom') return `${head}<div class="card empty">${icon('file')}<h3>No generator for “${esc(rt.name)}” yet</h3><p class="muted">Upload these reports in the Data Repository for now.</p><a class="btn" href="#/repo">${icon('upload')} Open Data Repository</a></div>`;
  const list = momsFor(school, dept);
  return `${head}
  <div class="card">${list.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Meeting</th><th>Date</th><th>Venue</th><th>Agenda items</th><th>Updated</th><th></th></tr></thead><tbody>
    ${list.map(m => `<tr><td><div class="title-cell" data-action="iqac-open-mom" data-id="${m.id}" style="cursor:pointer">${icon('message')} ${esc(m.nature || 'Meeting')}</div></td><td>${esc(dmy(m.date))}</td><td>${esc(m.venue || '—')}</td><td>${m.agenda.filter(a => a.title).length}</td><td>${esc(fmtDate(m.updated || m.date))}</td>
      <td><div class="actions"><button class="act" title="Open / edit" data-action="iqac-open-mom" data-id="${m.id}">${icon('edit')}</button><button class="act" title="Word" data-action="iqac-word-mom" data-id="${m.id}">${icon('download')}</button><button class="act" title="Print / PDF" data-action="iqac-print-mom" data-id="${m.id}">${icon('printer')}</button>${can ? `<button class="act del" title="Delete" data-action="mom-del" data-id="${m.id}">${icon('trash')}</button>` : ''}</div></td></tr>`).join('')}
  </tbody></table></div>` : `<div class="empty">${icon('message')}<h3>No MoM reports yet for ${esc(dept.name)}</h3><p class="muted">${can ? 'Click “New MoM”, paste the meeting description and let ChatGPT write the minutes.' : `${esc(userName(rt.assignee))} will add the MoM reports here.`}</p>${can ? `<button class="btn primary" data-action="iqac-new-mom" data-s="${school.id}" data-d="${dept.id}">${icon('plus')} New MoM</button>` : ''}</div>`}</div>`;
}

/* ---------- NAAC File Allotment (per department) ---------- */
function naacSet(school, dept, create = false) {
  const all = D().naacFiles || (D().naacFiles = {}), k = naacKey(school.name, dept.name);
  if (!all[k] && create) all[k] = naacFileSet('', [], '');
  return all[k] || null;
}
function naacRenumber(set) { set.items.forEach((x, i) => { x.no = i + 1; if (set.prefix && (!x.code || x.code.startsWith(set.prefix))) x.code = set.prefix + String(i + 1).padStart(3, '0'); }); }
function naacFilesView(school, dept, rt, head) {
  const set = naacSet(school, dept), can = canCreateReport(rt), items = set ? set.items : [];
  const q = (state.nfSearch || '').toLowerCase();
  const rows = items.filter(x => !q || [x.name, x.code, x.remarks, x.faculty].join(' ').toLowerCase().includes(q));
  const ids = `data-s="${school.id}" data-d="${dept.id}"`;
  const faculty = [...new Set(items.map(x => x.faculty).filter(Boolean))];
  const tools = `${items.length ? `<button class="btn" data-action="nf-word" ${ids}>${icon('download')} Word</button><button class="btn" data-action="nf-print" ${ids}>${icon('printer')} Print / PDF</button>` : ''}${can ? `<button class="btn" data-action="nf-meta" ${ids}>${icon('settings')} Coordinator &amp; File No.</button><button class="btn primary" data-action="nf-add" ${ids}>${icon('plus')} Add File</button>` : ''}`;
  return `${head}
  <div class="card" style="margin-bottom:18px"><div class="card-head"><h3>${icon('archive')} List of NAAC Files</h3><div class="btn-group">${tools}</div></div>
    <p class="muted small" style="margin:0">NAAC Files Co-ordinator: <b>${esc((set && set.coordinator) || '—')}</b> · File number prefix: <b>${esc((set && set.prefix) || '—')}</b> · ${items.length} file(s) · ${faculty.length} faculty in charge</p></div>
  <div class="card">
    <div class="card-head"><h3>${rows.length} file${rows.length === 1 ? '' : 's'}</h3>
      <div class="search-box">${icon('search')}<input placeholder="Search file, number or faculty..." value="${esc(state.nfSearch || '')}" data-input="nf-search"></div></div>
    ${rows.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>S.No</th><th>Name of the File</th><th>File Number</th><th>Remarks</th><th>Faculty</th>${can ? '<th></th>' : ''}</tr></thead><tbody>
      ${rows.map(x => `<tr><td>${x.no}</td><td style="width:24%;min-width:180px"><b>${esc(x.name)}</b></td><td style="white-space:nowrap">${esc(x.code)}</td><td class="small" style="white-space:pre-line;width:44%;min-width:260px">${esc(x.remarks)}</td><td style="width:16%;min-width:120px"><span class="badge b-blue" style="white-space:normal;line-height:1.4">${esc(x.faculty || '—')}</span></td>
        ${can ? `<td style="white-space:nowrap;width:110px;padding-right:18px"><div class="actions"><button class="act" title="Edit" data-action="nf-edit" ${ids} data-id="${x.id}">${icon('edit')}</button><button class="act del" title="Delete" data-action="nf-del" ${ids} data-id="${x.id}">${icon('trash')}</button></div></td>` : ''}</tr>`).join('')}
    </tbody></table></div>` : `<div class="empty">${icon('archive')}<h3>${items.length ? 'No files match your search' : `No NAAC files allotted yet for ${esc(dept.name)}`}</h3>${!items.length && can ? `<p class="muted">Set the coordinator and file number prefix, then add each file with the faculty in charge.</p><button class="btn primary" data-action="nf-add" ${ids}>${icon('plus')} Add File</button>` : ''}</div>`}
  </div>`;
}
function naacFileForm(school, dept, id) {
  const set = naacSet(school, dept, true), x = id ? set.items.find(r => r.id === id) : null;
  const next = set.items.length + 1;
  openModal({
    title: `${x ? 'Edit' : 'Add'} NAAC File – ${esc(dept.name)}`, size: 'lg',
    body: `<div class="form-grid">
      <div class="field" style="grid-column:1/-1"><label>Name of the File</label><input name="name" value="${esc(x ? x.name : '')}" required></div>
      <div class="field"><label>File Number</label><input name="code" value="${esc(x ? x.code : set.prefix + String(next).padStart(3, '0'))}"></div>
      <div class="field"><label>Faculty in charge</label><input name="faculty" list="nfFaculty" value="${esc(x ? x.faculty : '')}"><datalist id="nfFaculty">${[...new Set(set.items.map(r => r.faculty).filter(Boolean))].map(f => `<option value="${esc(f)}">`).join('')}</datalist></div>
      <div class="field" style="grid-column:1/-1"><label>Remarks – what the file should contain (one point per line)</label><textarea name="remarks" rows="8">${esc(x ? x.remarks : '')}</textarea></div></div>`,
    footer: saveFooter(x ? 'Save Changes' : 'Add File'),
    onSave: () => {
      const v = formValues($('#modal'));
      if (!v.name) return toast('Please enter the name of the file', 'err');
      if (x) Object.assign(x, v); else set.items.push({ id: Store.uid('nf'), no: next, ...v });
      Store.save(); closeModal(); rerender(); toast(x ? 'File updated' : 'File added');
    },
  });
}
function naacMetaForm(school, dept) {
  const set = naacSet(school, dept, true);
  openModal({
    title: `NAAC Files – ${esc(dept.name)}`,
    body: `<div class="form-grid">
      <div class="field"><label>NAAC Files Co-ordinator</label><input name="coordinator" value="${esc(set.coordinator || '')}"></div>
      <div class="field"><label>File number prefix</label><input name="prefix" value="${esc(set.prefix || '')}" placeholder="RCAS/BVC/STU/"></div>
      <div class="field" style="grid-column:1/-1"><label>Signatories (comma separated)</label><input name="signatories" value="${esc((set.signatories || []).join(', '))}"></div>
      <label class="small" style="grid-column:1/-1"><input type="checkbox" name="renumber"> Renumber all files with this prefix (001, 002, …)</label></div>`,
    footer: saveFooter(),
    onSave: () => {
      const v = formValues($('#modal'));
      set.coordinator = v.coordinator; set.signatories = v.signatories.split(',').map(s => s.trim()).filter(Boolean);
      if (v.renumber) { set.prefix = v.prefix; set.items.forEach((x, i) => { x.no = i + 1; x.code = v.prefix + String(i + 1).padStart(3, '0'); }); }
      else set.prefix = v.prefix;
      Store.save(); closeModal(); rerender(); toast('Saved');
    },
  });
}
const NF_DOC_CSS = `.nf-page{font-family:"Times New Roman",Times,serif;font-size:10.5pt;color:#000}
.nf-page .lh{text-align:center;margin:0 0 10px}.nf-page .lh img{width:72%;max-width:520px;height:auto}.nf-page .lh-text{font-weight:bold;font-size:14pt}
.nf-page .hd{font-weight:bold;margin:2px 0}.nf-page .c{text-align:center}
.nf-page table{width:100%;border-collapse:collapse;margin-top:6px}.nf-page th,.nf-page td{border:1px solid #000;padding:4px 5px;vertical-align:top;text-align:left}
.nf-page th{font-weight:bold}.nf-page td.r{white-space:pre-line}.nf-page tr{page-break-inside:avoid}
.nf-page table.sign td{border:0;font-weight:bold;padding-top:50px}`;
function naacDocHTML(school, dept, mode) {
  const set = naacSet(school, dept), tb = mode === 'word' ? ' border="1" cellspacing="0" cellpadding="5"' : '';
  const sig = set.signatories && set.signatories.length ? set.signatories : ['ASSOCIATE DEAN', 'DEAN'];
  return `<div class="nf-page">${mode === 'word' ? `<div class="lh"><div class="lh-text">${esc(D().settings.institution)}</div></div>` : letterheadHTML(mode)}
    <p class="hd c">${esc(school.name.toUpperCase())}</p>
    <p class="hd">${esc(dept.name.toUpperCase())}</p><p class="hd">LIST OF NAAC FILES</p>
    <p class="hd">NAAC FILES CO-ORDINATOR: ${esc(set.coordinator || '')}</p>
    <table${tb}><thead><tr><th style="width:6%">S. No</th><th style="width:20%">Name of the File</th><th style="width:13%">File Number</th><th>Remarks</th><th style="width:13%">Name of the Faculty</th><th style="width:11%">Signature of the Faculty</th></tr></thead>
    <tbody>${set.items.map(x => `<tr><td>${x.no}</td><td>${esc(x.name)}</td><td>${esc(x.code)}</td><td class="r">${esc(x.remarks).replace(/\n/g, '<br>')}</td><td>${esc(x.faculty)}</td><td>&nbsp;</td></tr>`).join('')}</tbody></table>
    <table class="sign"><tr>${sig.map((s, i) => `<td style="text-align:${i === 0 ? 'left' : i === sig.length - 1 ? 'right' : 'center'}">${esc(s)}</td>`).join('')}</tr></table></div>`;
}
function naacFileName(dept) { return 'NAAC_Files_' + slug(dept.name); }
function naacPrint(school, dept) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const d = f.contentDocument; d.open();
  d.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(naacFileName(dept))}</title><style>@page{size:A4;margin:12mm 12mm}body{margin:0}${NF_DOC_CSS}thead{display:table-header-group}</style></head><body>${naacDocHTML(school, dept, 'print')}</body></html>`);
  d.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 3000); }, 500);
}
function naacWord(school, dept) {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>@page{size:21cm 29.7cm;margin:1.5cm}${NF_DOC_CSS}</style></head><body>${naacDocHTML(school, dept, 'word')}</body></html>`;
  downloadBlob(html, naacFileName(dept) + '.doc', 'application/msword'); toast('Word document downloaded');
}

function staffCard() {
  const depts = allDepartmentNames(D().settings).filter(d => d !== 'IQAC Cell');
  const dept = depts.includes(state.staffDept) ? state.staffDept : (depts.includes(D().settings.department) ? D().settings.department : depts[0] || '');
  return `<div class="card"><div class="card-head"><h3>${icon('users')} Default MoM Staff</h3><span class="muted small">${deptStaff(dept).length} staff</span></div>
    <p class="muted" style="margin-top:0">Filled in as “Members Present” when a new MoM is made for this department. One person per line: <b>Name - Designation</b>.</p>
    <div class="field"><label>Department</label><select id="staffDept" data-change="staff-dept">${options(depts, dept)}</select></div>
    <div class="field"><textarea id="staffText" rows="12" style="font-family:inherit" placeholder="Dr. Raju T J - Associate Dean / HoD&#10;Mrs. Gayathiri G - Assistant Professor">${esc(staffText(deptStaff(dept)))}</textarea></div>
    <button class="btn primary" data-action="staff-save">${icon('check')} Save Staff List</button></div>`;
}
function pageIQACModule(id) {
  const mod = IQAC_MODULES.find(m => m.id === id);
  if (!mod) return `<div class="card empty">Module not found</div>`;
  const q = state.recSearch.toLowerCase();
  const rows = (D().records[id] || []).filter(r => !q || Object.values(r).join(' ').toLowerCase().includes(q));
  const label = k => (mod.fields.find(f => f[0] === k) || [k, k])[1];
  const cell = (k, v) => k === 'status' ? badge(v) : /date|due/.test(k) ? fmtDate(v) : k === 'score' && v !== '' ? v + '%' : esc(v || '—');
  return `${pageHead(mod.name, mod.desc, `${id === 'meetings' ? `<a class="btn" href="#/mom">${icon('message')} Generate MoM</a>` : ''}<button class="btn primary" data-action="rec-add" data-mod="${id}">${icon('plus')} Add New</button>`, `<a href="#/iqac/dashboard">IQAC</a>${icon('chevronRight')}<span>${mod.name}</span>`)}
  <div class="card">
    <div class="card-head"><h3>${rows.length} record${rows.length === 1 ? '' : 's'}</h3>
      <div class="search-box">${icon('search')}<input placeholder="Search records..." value="${esc(state.recSearch)}" data-input="rec-search"></div></div>
    ${rows.length ? `<div class="table-wrap"><table class="tbl"><thead><tr>${mod.columns.map(c => `<th>${label(c)}</th>`).join('')}<th>Actions</th></tr></thead><tbody>
      ${rows.map(r => `<tr>${mod.columns.map((c, i) => `<td>${i === 0 ? `<div class="title-cell">${icon(mod.icon)} ${esc(r[c])}</div>` : cell(c, r[c])}</td>`).join('')}
        <td><div class="actions"><button class="act" title="View" data-action="rec-view" data-mod="${id}" data-id="${r.id}">${icon('eye')}</button><button class="act" title="Edit" data-action="rec-edit" data-mod="${id}" data-id="${r.id}">${icon('edit')}</button><button class="act del" title="Delete" data-action="rec-del" data-mod="${id}" data-id="${r.id}">${icon('trash')}</button></div></td></tr>`).join('')}
    </tbody></table></div>` : `<div class="empty">${icon(mod.icon)}<p>No records yet.</p><button class="btn primary" data-action="rec-add" data-mod="${id}">${icon('plus')} Add the first record</button></div>`}
  </div>`;
}

function fieldInput([key, label, type], val = '') {
  let input;
  if (type === 'textarea') input = `<textarea name="${key}">${esc(val)}</textarea>`;
  else if (type === 'dept') input = `<select name="${key}">${options(DEPARTMENTS, val)}</select>`;
  else if (type.startsWith('select:')) input = `<select name="${key}">${options(type.slice(7).split(','), val)}</select>`;
  else input = `<input name="${key}" type="${type}" value="${esc(val)}" ${key === 'title' ? 'required' : ''}>`;
  return `<div class="field ${type === 'textarea' || key === 'title' ? 'full' : ''}"><label>${label}</label>${input}</div>`;
}

function recordForm(modId, recId) {
  const mod = IQAC_MODULES.find(m => m.id === modId);
  const rec = recId ? D().records[modId].find(r => r.id === recId) : {};
  openModal({
    title: `${recId ? 'Edit' : 'Add'} – ${mod.name}`, size: 'lg',
    body: `<div class="form-grid">${mod.fields.map(f => fieldInput(f, rec[f[0]] ?? (f[2] === 'date' ? today() : ''))).join('')}</div>`,
    footer: saveFooter(recId ? 'Save Changes' : 'Add Record'),
    onSave: () => {
      const v = formValues($('#modal'));
      if (!v.title) return toast('Please enter a title', 'err');
      if (recId) Object.assign(rec, v);
      else {
        D().records[modId].unshift({ id: Store.uid('r'), ...v });
        if (modId === 'meetings') notify(`${v.title} scheduled for ${fmtDate(v.date)}`, '#/iqac/meetings');
      }
      Store.save(); closeModal(); rerender(); renderNotifs();
      toast(recId ? 'Record updated' : 'Record added');
    },
  });
}

/* ==========================================================
   NAAC
   ========================================================== */
function pageNAAC(sub) {
  if (sub) return pageCriterion(+sub);
  const all = CRITERIA.flatMap(c => D().metrics[c.id]);
  return `${pageHead('NAAC – Criteria Management', 'Manage evidence, metrics and documentation for all 7 Criteria.', `<button class="btn" data-action="export-metrics">${icon('download')} Export Metrics (CSV)</button>`)}
  <div class="stats">
    ${statCard('blue', 'target', overallReadiness() + '%', 'Overall Readiness')}
    ${statCard('purple', 'layers', all.length, 'Metrics Tracked')}
    ${statCard('green', 'checkCircle', all.filter(m => m.progress >= 100).length, 'Metrics Completed')}
    ${statCard('amber', 'file', all.reduce((a, m) => a + m.evidence.length, 0), 'Evidence Files')}
  </div>
  <div class="card"><div class="card-head"><h3>Criteria Overview</h3><span class="muted small">Click a criterion to manage its metrics</span></div>
    <div class="crit-grid">${CRITERIA.map(c => { const p = criterionProgress(c.id); return `<div class="crit" data-action="go" data-href="#/naac/${c.id}">${icon(c.icon)}<h4>Criteria ${c.roman}</h4><div class="cname">${esc(c.name)}</div><div class="pct">${p}%</div><div class="bar green"><span style="width:${p}%"></span></div></div>`; }).join('')}
    </div></div>`;
}

function pageCriterion(cid) {
  const c = CRITERIA.find(x => x.id === cid);
  if (!c) return `<div class="card empty">Criterion not found</div>`;
  const ms = D().metrics[cid];
  const p = criterionProgress(cid);
  return `${pageHead(`Criterion ${c.roman} – ${esc(c.name)}`, `${ms.length} metrics · ${ms.filter(m => m.progress >= 100).length} completed`, `<button class="btn" data-action="go" data-href="#/naac/${cid > 1 ? cid - 1 : 7}">${icon('chevronLeft')} Prev</button><button class="btn" data-action="go" data-href="#/naac/${cid < 7 ? cid + 1 : 1}">Next ${icon('chevronRight')}</button>`, `<a href="#/naac">NAAC</a>${icon('chevronRight')}<span>Criterion ${c.roman}</span>`)}
  <div class="grid-2 crit-layout">
    <div class="card" style="text-align:center">${gauge(p, 220).replace('Overall Progress', 'Criterion Progress')}
      <div class="muted small" style="margin-top:10px">${ms.reduce((a, m) => a + m.evidence.length, 0)} evidence files uploaded</div></div>
    <div class="card"><div class="card-head"><h3>Metrics</h3></div>
      <div class="table-wrap"><table class="tbl"><thead><tr><th>Metric</th><th>Description</th><th>Owner</th><th>Evidence</th><th style="width:150px">Progress</th><th>Status</th><th></th></tr></thead><tbody>
      ${ms.map((m, i) => `<tr><td><b>${esc(m.code)}</b></td><td>${esc(m.name)}</td><td>${esc(m.owner || '—')}</td><td>${m.evidence.length ? `<span class="badge b-blue">${icon('file')} ${m.evidence.length}</span>` : '<span class="badge b-red">None</span>'}</td>
        <td><div class="bar"><span style="width:${m.progress}%"></span></div><small class="muted">${m.progress}%</small></td><td>${badge(metricStatus(m.progress))}</td>
        <td><button class="btn sm" data-action="metric-edit" data-c="${cid}" data-i="${i}">${icon('edit')} Update</button></td></tr>`).join('')}
      </tbody></table></div></div>
  </div>`;
}

function metricForm(cid, i) {
  const m = D().metrics[cid][i];
  const ev = [...m.evidence];
  const evList = () => ev.length ? ev.map((f, k) => `<div class="activity">${icon('file')}<span class="t">${esc(f)}</span><button class="act del" data-action="ev-remove" data-k="${k}">${icon('trash')}</button></div>`).join('') : '<p class="muted small">No evidence uploaded yet.</p>';
  openModal({
    title: `Update Metric ${esc(m.code)}`,
    body: `<p class="muted" style="margin-top:0">${esc(m.name)}</p>
      <div class="field"><label>Progress: <b id="pval">${m.progress}%</b></label><input type="range" min="0" max="100" step="5" name="progress" value="${m.progress}" oninput="document.getElementById('pval').textContent=this.value+'%'"></div>
      <div class="field"><label>Owner</label><input name="owner" value="${esc(m.owner)}"></div>
      <div class="field"><label>Evidence Files</label><div id="evlist">${evList()}</div></div>
      <label class="dropzone" style="display:block">${icon('upload')}<div><b>Click to upload evidence</b><br><small>PDF, DOCX, XLSX, images</small></div><input type="file" multiple hidden id="evfile"></label>`,
    footer: saveFooter(),
    onSave: () => {
      const v = formValues($('#modal'));
      m.progress = +v.progress; m.owner = v.owner; m.evidence = ev;
      Store.save(); closeModal(); rerender(); toast(`Metric ${m.code} updated`);
    },
  });
  $('#evfile').addEventListener('change', e => { [...e.target.files].forEach(f => ev.push(f.name)); $('#evlist').innerHTML = evList(); e.target.value = ''; });
  $('#evlist').addEventListener('click', e => { const b = e.target.closest('[data-action="ev-remove"]'); if (b) { e.stopPropagation(); ev.splice(+b.dataset.k, 1); $('#evlist').innerHTML = evList(); } });
}

/* ==========================================================
   NBA
   ========================================================== */
function pageNBA() {
  const list = D().nba;
  return `${pageHead('NBA – Programme Accreditation', 'Track Self Assessment Reports (SAR) and accreditation status for each programme.', `<button class="btn primary" data-action="nba-add">${icon('plus')} Add Programme</button>`)}
  <div class="stats">
    ${statCard('blue', 'graduation', list.length, 'Programmes')}
    ${statCard('green', 'award', list.filter(p => p.status === 'Accredited').length, 'Accredited')}
    ${statCard('amber', 'file', list.filter(p => p.status !== 'Accredited').length, 'SAR In Progress')}
    ${statCard('purple', 'clipboard', D().sops.filter(s => s.category === 'nba').length, 'NBA SOPs', '#/sop/formats')}
  </div>
  <div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Programme</th><th>Status</th><th>Valid Until</th><th style="width:200px">SAR Progress</th><th>Next Milestone</th><th>Actions</th></tr></thead><tbody>
    ${list.map(p => `<tr><td><div class="title-cell">${icon('graduation')} ${esc(p.program)}</div></td><td>${badge(p.status)}</td><td>${esc(p.validity)}</td>
      <td><div class="bar"><span style="width:${p.sar}%"></span></div><small class="muted">${p.sar}%</small></td><td>${esc(p.next)}</td>
      <td><div class="actions"><button class="act" data-action="nba-edit" data-id="${p.id}" title="Edit">${icon('edit')}</button><button class="act del" data-action="nba-del" data-id="${p.id}" title="Delete">${icon('trash')}</button></div></td></tr>`).join('')}
  </tbody></table></div></div>`;
}
function nbaForm(id) {
  const p = id ? D().nba.find(x => x.id === id) : { program: '', status: 'SAR In Progress', validity: '—', sar: 0, next: '' };
  openModal({
    title: id ? 'Edit Programme' : 'Add Programme',
    body: `<div class="form-grid"><div class="field full"><label>Programme</label><input name="program" value="${esc(p.program)}"></div>
      <div class="field"><label>Status</label><select name="status">${options(['SAR In Progress', 'Applied', 'Accredited', 'Not Applied'], p.status)}</select></div>
      <div class="field"><label>Valid Until</label><input name="validity" value="${esc(p.validity)}"></div>
      <div class="field"><label>SAR Progress (%)</label><input type="number" min="0" max="100" name="sar" value="${p.sar}"></div>
      <div class="field"><label>Next Milestone</label><input name="next" value="${esc(p.next)}"></div></div>`,
    footer: saveFooter(),
    onSave: () => {
      const v = formValues($('#modal'));
      if (!v.program) return toast('Programme name is required', 'err');
      v.sar = Math.min(100, Math.max(0, +v.sar || 0));
      if (id) Object.assign(p, v); else D().nba.push({ id: Store.uid('n'), ...v });
      Store.save(); closeModal(); rerender(); toast('Programme saved');
    },
  });
}

/* ==========================================================
   AQAR / SSR
   ========================================================== */
function pageAQAR() {
  return `${pageHead('AQAR / SSR', 'Annual Quality Assurance Reports and Self Study Report preparation.', `<button class="btn primary" data-action="aqar-add">${icon('plus')} New Report</button>`)}
  <div class="grid-3">
    ${D().aqar.map(a => `<div class="card">
      <div class="card-head"><h3>${esc(a.title)}</h3>${badge(a.status)}</div>
      <div class="progress-ring-sm">${gauge(a.progress, 120).replace('Overall Progress', '')}
        <div><div class="muted small">Type</div><b>${esc(a.type)}</b><div class="muted small" style="margin-top:8px">Due date</div><b>${fmtDate(a.due)}</b></div></div>
      <div class="btn-group" style="margin-top:12px"><button class="btn sm" data-action="aqar-open" data-id="${a.id}">${icon('eye')} Open</button><button class="btn sm" data-action="aqar-edit" data-id="${a.id}">${icon('edit')} Update</button><button class="btn sm" data-action="aqar-dl" data-id="${a.id}">${icon('download')} Export</button></div>
    </div>`).join('')}
  </div>
  <div class="card"><div class="card-head"><h3>Criterion-wise Data Readiness</h3><span class="muted small">Pulled live from NAAC metrics</span></div>
    ${CRITERIA.map(c => { const p = criterionProgress(c.id); return `<div class="bar-row" style="grid-template-columns:minmax(120px,300px) 1fr 50px" data-action="go" data-href="#/naac/${c.id}"><span>Criterion ${c.roman} – ${esc(c.name)}</span><div class="bar"><span style="width:${p}%"></span></div><b>${p}%</b></div>`; }).join('')}
  </div>`;
}
function aqarForm(id) {
  const a = id ? D().aqar.find(x => x.id === id) : { title: '', type: 'AQAR', progress: 0, status: 'In Progress', due: today() };
  openModal({
    title: id ? 'Update Report' : 'New Report',
    body: `<div class="form-grid"><div class="field full"><label>Title</label><input name="title" value="${esc(a.title)}" placeholder="e.g. AQAR 2025 – 26"></div>
      <div class="field"><label>Type</label><select name="type">${options(['AQAR', 'SSR'], a.type)}</select></div>
      <div class="field"><label>Status</label><select name="status">${options(['Not Started', 'In Progress', 'Submitted'], a.status)}</select></div>
      <div class="field"><label>Progress (%)</label><input type="number" min="0" max="100" name="progress" value="${a.progress}"></div>
      <div class="field"><label>Due Date</label><input type="date" name="due" value="${esc(a.due)}"></div></div>`,
    footer: saveFooter(),
    onSave: () => {
      const v = formValues($('#modal'));
      if (!v.title) return toast('Title is required', 'err');
      v.progress = Math.min(100, Math.max(0, +v.progress || 0));
      if (id) Object.assign(a, v); else D().aqar.unshift({ id: Store.uid('q'), ...v });
      Store.save(); closeModal(); rerender(); toast('Report saved');
    },
  });
}
function aqarReportHTML(a) {
  return `<h2>${esc(a.title)}</h2><p>${esc(D().settings.institution)} · ${esc(D().settings.ay)}</p>
    <table border="1" cellpadding="6" style="border-collapse:collapse;width:100%"><tr><th align="left">Criterion</th><th>Progress</th><th>Metrics</th><th>Evidence files</th></tr>
    ${CRITERIA.map(c => `<tr><td>Criterion ${c.roman} – ${esc(c.name)}</td><td align="center">${criterionProgress(c.id)}%</td><td align="center">${D().metrics[c.id].length}</td><td align="center">${D().metrics[c.id].reduce((s, m) => s + m.evidence.length, 0)}</td></tr>`).join('')}</table>`;
}

/* ==========================================================
   Data Repository
   ========================================================== */
function pageRepo() {
  const folders = ['All', ...new Set(D().repo.map(f => f.folder))];
  const q = state.repoSearch.toLowerCase();
  const files = D().repo.filter(f => (state.repoFolder === 'All' || f.folder === state.repoFolder) && (!q || f.name.toLowerCase().includes(q)));
  return `${pageHead('Data Repository', 'Central store for evidence, reports and supporting documents.', `<button class="btn primary" data-action="repo-upload">${icon('upload')} Upload Files</button>`)}
  <div class="card">
    <div class="card-head" style="flex-wrap:wrap">
      <div class="tabs" style="margin:0">${folders.map(f => `<button class="tab ${state.repoFolder === f ? 'active' : ''}" data-action="repo-folder" data-id="${esc(f)}">${icon('folder')} ${esc(f)}</button>`).join('')}</div>
      <div class="search-box">${icon('search')}<input placeholder="Search files..." value="${esc(state.repoSearch)}" data-input="repo-search"></div>
    </div>
    ${files.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>File Name</th><th>Folder</th><th>Size</th><th>Uploaded</th><th>By</th><th>Actions</th></tr></thead><tbody>
      ${files.map(f => `<tr><td><div class="title-cell">${icon('file')} ${esc(f.name)}</div></td><td><span class="badge b-blue">${esc(f.folder)}</span></td><td>${esc(f.size)}</td><td>${fmtDate(f.date)}</td><td>${esc(f.by)}</td>
        <td><div class="actions"><button class="act" data-action="repo-dl" data-id="${f.id}" title="Download">${icon('download')}</button><button class="act del" data-action="repo-del" data-id="${f.id}" title="Delete">${icon('trash')}</button></div></td></tr>`).join('')}
    </tbody></table></div>` : `<div class="empty">${icon('folder')}<p>No files found.</p></div>`}
  </div>`;
}
function repoUpload() {
  const folders = [...new Set([...D().repo.map(f => f.folder), 'AQAR', 'SSR', 'Criterion I', 'Criterion II', 'Criterion III', 'Criterion IV', 'Criterion V', 'Criterion VI', 'Criterion VII'])];
  openModal({
    title: 'Upload Files',
    body: `<div class="field"><label>Folder</label><select name="folder">${options(folders, state.repoFolder !== 'All' ? state.repoFolder : 'AQAR')}</select></div>
      <label class="dropzone" style="display:block" id="dz">${icon('upload')}<div><b>Click or drop files here</b><br><small id="dzinfo">Files up to 1.5 MB are stored for download in this browser</small></div><input type="file" multiple hidden id="rfile"></label>`,
    footer: saveFooter('Upload'),
    onSave: async () => {
      const files = state.pendingFile || [];
      if (!files.length) return toast('Choose at least one file', 'err');
      const folder = $('[name=folder]', $('#modal')).value;
      const u = Session.get();
      for (const f of files) {
        D().repo.unshift({ id: Store.uid('f'), name: f.name, folder, size: fmtSize(f.size), date: today(), by: u.name, data: f.size <= MAX_STORED ? await readFile(f) : null });
      }
      if (!Store.save()) { D().repo.forEach(r => { if (files.some(f => f.name === r.name)) r.data = null; }); Store.save(); }
      closeModal(); rerender(); toast(`${files.length} file(s) uploaded`);
    },
  });
  bindDropzone('#dz', '#rfile', files => { state.pendingFile = files; $('#dzinfo').textContent = files.map(f => f.name).join(', '); });
}
function bindDropzone(zoneSel, inputSel, onFiles) {
  const z = $(zoneSel), inp = $(inputSel);
  inp.addEventListener('change', () => onFiles([...inp.files]));
  z.addEventListener('dragover', e => { e.preventDefault(); z.classList.add('over'); });
  z.addEventListener('dragleave', () => z.classList.remove('over'));
  z.addEventListener('drop', e => { e.preventDefault(); z.classList.remove('over'); onFiles([...e.dataTransfer.files]); });
}

/* ==========================================================
   SOP Management
   ========================================================== */
const SOP_TABS = [['formats', 'SOP Formats', 'file'], ['documents', 'Department SOPs', 'file'], ['approval', 'Approval Workflow', 'userCheck'], ['versions', 'Version Control', 'clipboard']];
const TEMPLATES = [
  { cat: 'iqac', name: 'IQAC SOP Template', color: 'var(--blue)' },
  { cat: 'naac', name: 'NAAC Criteria SOP Template', color: 'var(--purple)' },
  { cat: 'nba', name: 'NBA SOP Template', color: 'var(--green)' },
  { cat: 'academic', name: 'Academic Process SOP Template', color: 'var(--amber)' },
];
const LIBRARY = [
  ['Student Induction Programme – SOP', 'academic'], ['Alumni Engagement – SOP', 'iqac'], ['MoU Execution & Monitoring – SOP', 'admin'],
  ['Research Grant Application – SOP', 'naac'], ['Library Book Procurement – SOP', 'admin'], ['Internship Management – SOP', 'academic'],
  ['Programme Outcome Assessment – SOP', 'nba'], ['Anti-Ragging Committee – SOP', 'other'], ['Student Feedback on Teachers – SOP', 'iqac'],
  ['Value-Added Course Approval – SOP', 'academic'], ['Gender Sensitisation Programme – SOP', 'other'], ['Departmental Newsletter – SOP', 'dept'],
];

function pageSOP(sub = 'formats') {
  if (!SOP_TABS.some(t => t[0] === sub)) sub = 'formats';
  const sops = D().sops;
  const depts = new Set(sops.map(s => s.department));
  const u = Session.get();
  const body = { formats: sopFormatsView, documents: sopDeptView, approval: sopApprovalView, versions: sopVersionView }[sub]();
  return `${welcomeHead(`${esc(u.role)} | ${esc(D().settings.department)}`)}
  <div class="stats">
    ${statCard('blue', 'layers', 7, 'NAAC Criteria', '#/naac')}
    ${statCard('green', 'clipboard', sops.length, 'SOPs (Total)')}
    ${statCard('amber', 'check', sops.filter(s => s.status === 'Active').length, 'Active SOPs')}
    ${statCard('pink', 'refresh', sops.filter(s => s.status === 'Under Review').length, 'Under Review', '#/sop/approval')}
    ${statCard('purple', 'users', depts.size, 'Departments', '#/sop/documents')}
  </div>
  <div class="card">
    <div class="sop-head">
      <div class="ttl"><div class="big-ic">${icon('file')}</div><div><h2>SOP Management (Admin)</h2><p class="muted" style="margin:2px 0 0">Create, upload, manage and share Standard Operating Procedures (SOPs) for IQAC / NAAC / NBA.</p></div></div>
      <div class="dropdown">
        <button class="btn primary" data-action="toggle-dd" data-target="dd-addsop" style="height:44px">${icon('plus')} Add SOP Format ${icon('chevronDown')}</button>
        <div class="dd-menu hidden" id="dd-addsop">
          <button data-action="sop-create">${icon('file')} Create New SOP</button>
          <button data-action="sop-upload">${icon('upload')} Upload SOP (PDF/DOCX)</button>
          <button data-action="sop-template">${icon('clipboard')} Use SOP Template</button>
          <button data-action="sop-import">${icon('external')} Import from Library</button>
        </div>
      </div>
    </div>
    <div class="tabs">${SOP_TABS.map(([id, l, ic]) => `<a class="tab ${sub === id ? 'active' : ''}" href="#/sop/${id}">${icon(ic)} ${l}</a>`).join('')}</div>
    ${body}
  </div>
  ${sub === 'formats' ? templateLibrary() : ''}`;
}

function filteredSops() {
  const q = state.sopSearch.toLowerCase();
  return D().sops.filter(s => s.category === state.sopCat && (state.sopStatus === 'All' || s.status === state.sopStatus) && (!q || s.title.toLowerCase().includes(q) || s.department.toLowerCase().includes(q)))
    .sort((a, b) => b.updated.localeCompare(a.updated));
}

function sopFormatsView() {
  const rows = filteredSops();
  const sel = state.selected;
  const allSel = rows.length && rows.every(r => sel.has(r.id));
  return `<div class="sop-layout">
    <div class="card" style="box-shadow:none;padding:16px 12px">
      <h3 style="margin:0 6px 12px;font-size:17px">SOP Categories</h3>
      <div class="cat-list">${SOP_CATEGORIES.map(c => `<div class="cat ${state.sopCat === c.id ? 'active' : ''}" data-action="sop-cat" data-id="${c.id}">${icon('folder')} ${c.name}<span class="n">${D().sops.filter(s => s.category === c.id).length}</span></div>`).join('')}</div>
    </div>
    <div class="card" style="box-shadow:none;padding:16px">
      <div class="card-head" style="flex-wrap:wrap">
        <h3>SOP Formats – ${esc(catName(state.sopCat).replace(/\s*–\s*SOPs$/, ''))}</h3>
        <div class="btn-group">
          <select class="btn" data-change="sop-status" aria-label="Filter status" style="font-weight:500">${options(['All', ...SOP_STATUSES], state.sopStatus)}</select>
          <div class="search-box">${icon('search')}<input placeholder="Search SOP by title..." value="${esc(state.sopSearch)}" data-input="sop-search" id="sopSearch"></div>
        </div>
      </div>
      ${sel.size ? `<div class="bulk-bar"><b>${sel.size} selected</b><span style="flex:1"></span><button class="btn sm" data-action="bulk-dl">${icon('download')} Download</button><button class="btn sm" data-action="bulk-archive">${icon('archive')} Archive</button><button class="btn sm danger" data-action="bulk-del">${icon('trash')} Delete</button><button class="btn sm ghost" data-action="bulk-clear">Clear</button></div>` : ''}
      ${rows.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th style="width:36px"><input type="checkbox" data-change="sel-all" ${allSel ? 'checked' : ''} aria-label="Select all"></th><th>SOP Title</th><th>Version</th><th>Last Updated</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        ${rows.map(s => `<tr><td><input type="checkbox" data-change="sel-row" data-id="${s.id}" ${sel.has(s.id) ? 'checked' : ''} aria-label="Select"></td>
          <td><div class="title-cell" data-action="sop-view" data-id="${s.id}" style="cursor:pointer">${icon('file')} ${esc(s.title)}${s.file ? ` <span class="badge b-purple">${esc(s.file.name.split('.').pop().toUpperCase())}</span>` : ''}</div></td>
          <td><span class="ver">${esc(s.version)}</span></td><td>${fmtDate(s.updated)}</td><td>${badge(s.status)}</td>
          <td>${sopActions(s)}</td></tr>`).join('')}
      </tbody></table></div>` : `<div class="empty">${icon('folder')}<p>No SOPs match your filters.</p><button class="btn primary" data-action="sop-create">${icon('plus')} Create New SOP</button></div>`}
    </div>
  </div>`;
}
function sopActions(s) {
  return `<div class="actions">
    <button class="act" title="View" data-action="sop-view" data-id="${s.id}">${icon('eye')}</button>
    <button class="act" title="Edit" data-action="sop-edit" data-id="${s.id}">${icon('edit')}</button>
    <button class="act" title="Duplicate" data-action="sop-dup" data-id="${s.id}">${icon('copy')}</button>
    <button class="act" title="Download" data-action="sop-dl" data-id="${s.id}">${icon('download')}</button>
    <button class="act del" title="Delete" data-action="sop-del" data-id="${s.id}">${icon('trash')}</button></div>`;
}
function templateLibrary() {
  return `<div class="card" style="margin-top:18px"><div class="tpl-lib">
    <div class="tpl-intro"><div class="big">${icon('file')}</div><div><h3>SOP Template Library</h3><p class="muted" style="margin:0">Ready-to-use, university-level SOP templates for IQAC, NAAC and NBA.</p></div></div>
    ${TEMPLATES.map(t => `<div class="tpl" data-action="tpl-dl" data-id="${t.cat}" title="Download template"><span style="color:${t.color}">${icon('file', 'f')}</span><span>${t.name}</span><span class="dl">${icon('download')}</span></div>`).join('')}
  </div></div>`;
}

function sopDeptView() {
  const byDept = {};
  D().sops.forEach(s => (byDept[s.department] = byDept[s.department] || []).push(s));
  const depts = Object.keys(byDept).sort();
  const shown = state.deptFilter === 'All' ? depts : depts.filter(d => d === state.deptFilter);
  return `<div class="card-head"><h3>SOP Documents by Department</h3>
      <select class="btn" data-change="dept-filter" style="font-weight:500">${options(['All', ...depts], state.deptFilter)}</select></div>
    <div class="dept-grid">${shown.map(d => `<div class="dept-card"><h4>${icon('building')} ${esc(d)}</h4><span class="muted small">${byDept[d].length} SOPs · ${byDept[d].filter(s => s.status === 'Active').length} active</span>
      <ul>${byDept[d].map(s => `<li data-action="sop-view" data-id="${s.id}"><span>${esc(s.title)}</span>${badge(s.status)}</li>`).join('')}</ul></div>`).join('')}</div>`;
}

function stepper(s) {
  const st = s.status === 'Active' ? 4 : s.stage;
  return `<div class="stepper">${APPROVAL_STAGES.map((n, i) => `${i ? `<div class="step-line ${i <= st ? 'done' : ''}"></div>` : ''}<div class="step ${i < st ? 'done' : i === st ? 'current' : ''}"><span class="dotc">${i < st ? '✓' : i + 1}</span>${n}</div>`).join('')}</div>`;
}

function sopApprovalView() {
  const pending = D().sops.filter(s => s.status === 'Under Review' || s.status === 'Draft').sort((a, b) => (a.status === 'Under Review' ? -1 : 1) - (b.status === 'Under Review' ? -1 : 1));
  const recent = D().sops.filter(s => s.status === 'Active').sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 5);
  return `<div class="card-head"><h3>Pending Approvals (${pending.length})</h3><span class="muted small">Workflow: Prepared → HoD Review → IQAC Review → Approved</span></div>
    ${pending.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>SOP</th><th>Department</th><th>Version</th><th>Workflow Stage</th><th>Actions</th></tr></thead><tbody>
    ${pending.map(s => `<tr><td><div class="title-cell" data-action="sop-view" data-id="${s.id}" style="cursor:pointer">${icon('file')} ${esc(s.title)}</div><small class="muted">${badge(s.status)} · by ${esc(s.owner)}</small></td>
      <td>${esc(s.department)}</td><td><span class="ver">${esc(s.version)}</span></td><td>${stepper(s)}</td>
      <td><div class="btn-group">${s.status === 'Draft'
        ? `<button class="btn sm primary" data-action="sop-submit" data-id="${s.id}">${icon('send')} Submit</button>`
        : `<button class="btn sm success" data-action="sop-approve" data-id="${s.id}">${icon('check')} ${s.stage >= 2 ? 'Approve' : 'Forward'}</button><button class="btn sm" data-action="sop-reject" data-id="${s.id}">${icon('xCircle')} Return</button>`}</div></td></tr>`).join('')}
    </tbody></table></div>` : `<div class="empty">${icon('checkCircle')}<p>All caught up — no SOPs awaiting approval.</p></div>`}
    <div class="card-head" style="margin-top:22px"><h3>Recently Approved</h3></div>
    <div class="table-wrap"><table class="tbl"><tbody>${recent.map(s => `<tr><td><div class="title-cell">${icon('checkCircle')} ${esc(s.title)}</div></td><td><span class="ver">${esc(s.version)}</span></td><td>${fmtDate(s.updated)}</td><td>${badge(s.status)}</td></tr>`).join('')}</tbody></table></div>`;
}

function sopVersionView() {
  const q = state.versionSearch.toLowerCase();
  const list = D().sops.filter(s => !q || s.title.toLowerCase().includes(q)).sort((a, b) => b.updated.localeCompare(a.updated));
  const cur = D().sops.find(s => s.id === state.versionSop) || list[0];
  return `<div class="sop-layout">
    <div class="card" style="box-shadow:none;padding:14px 10px;max-height:560px;overflow:auto">
      <div class="search-box" style="margin:0 4px 10px">${icon('search')}<input style="width:100%" placeholder="Find SOP..." value="${esc(state.versionSearch)}" data-input="version-search"></div>
      <div class="cat-list">${list.map(s => `<div class="cat ${cur && cur.id === s.id ? 'active' : ''}" data-action="version-pick" data-id="${s.id}"><span style="flex:1">${esc(s.title)}</span><span class="n">${esc(s.version)}</span></div>`).join('')}</div>
    </div>
    <div class="card" style="box-shadow:none">${cur ? `
      <div class="card-head"><div><h3>${esc(cur.title)}</h3><span class="muted small">${esc(catName(cur.category))} · ${esc(cur.department)} · Current ${esc(cur.version)}</span></div>
        <div class="btn-group"><button class="btn sm" data-action="sop-view" data-id="${cur.id}">${icon('eye')} View</button><button class="btn sm primary" data-action="sop-edit" data-id="${cur.id}">${icon('branch')} New Version</button></div></div>
      <div class="timeline">${[...cur.history].reverse().map((h, i) => `<div class="tl-item"><h5>${esc(h.version)} ${i === 0 ? '<span class="badge b-green">Current</span>' : ''}</h5><p>${esc(h.note)}</p><p class="small">${fmtDate(h.date)} · ${esc(h.by)}</p></div>`).join('')}</div>`
      : '<div class="empty">No SOPs</div>'}</div>
  </div>`;
}

/* ---------- SOP document rendering ---------- */
function sopNo(s) { return `SOP/${s.category.toUpperCase()}/${String(s.id).replace(/\D/g, '').slice(-4).padStart(3, '0')}`; }
function sopDocHTML(s) {
  const c = s.content || {};
  const list = t => (t || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('');
  return `<div class="doc-view">
    <div class="doc-hdr"><div style="display:flex;gap:12px;align-items:center">${logoSVG(42)}<div><b>${esc(D().settings.institution)}</b><br><small class="muted">Internal Quality Assurance Cell</small></div></div><div style="text-align:right"><b>${sopNo(s)}</b><br>${badge(s.status)}</div></div>
    <h2>${esc(s.title)}</h2>
    <table class="meta" style="margin-top:12px"><tr><td>Version</td><td>${esc(s.version)}</td><td>Effective Date</td><td>${fmtDate(s.updated)}</td></tr>
      <tr><td>Category</td><td>${esc(catName(s.category))}</td><td>Department</td><td>${esc(s.department)}</td></tr>
      <tr><td>Prepared By</td><td>${esc(s.owner)}</td><td>Approved By</td><td>${s.status === 'Active' ? 'IQAC Coordinator' : '— (pending)'}</td></tr></table>
    ${s.file ? `<h4>Attached Document</h4><p>${icon('file')} ${esc(s.file.name)} (${esc(s.file.size)})</p>${s.file.data && s.file.type === 'application/pdf' ? `<iframe src="${s.file.data}" style="width:100%;height:480px;border:1px solid var(--border);border-radius:8px"></iframe>` : ''}` : ''}
    ${c.purpose ? `<h4>1. Purpose</h4><p>${esc(c.purpose)}</p>` : ''}
    ${c.scope ? `<h4>2. Scope</h4><p>${esc(c.scope)}</p>` : ''}
    ${c.responsibilities ? `<h4>3. Responsibilities</h4><ol>${list(c.responsibilities)}</ol>` : ''}
    ${c.procedure ? `<h4>4. Procedure</h4><ol>${list(c.procedure)}</ol>` : ''}
    ${c.records ? `<h4>5. Records</h4><p>${esc(c.records)}</p>` : ''}
    <h4>Revision History</h4>
    <table class="meta"><tr><td>Version</td><td style="background:#f6f8fc;font-weight:600">Date</td><td>By</td><td style="background:#f6f8fc;font-weight:600">Change</td></tr>
      ${[...s.history].reverse().map(h => `<tr><td style="font-weight:400;background:#fff">${esc(h.version)}</td><td>${fmtDate(h.date)}</td><td style="font-weight:400;background:#fff">${esc(h.by)}</td><td>${esc(h.note)}</td></tr>`).join('')}</table>
  </div>`;
}
function sopWordFile(s) {
  const css = `body{font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#111}h2{color:#10306b}h4{color:#10306b;text-transform:uppercase;font-size:10pt;margin:16px 0 4px}table{border-collapse:collapse;width:100%}td{border:1px solid #ccd;padding:4px 8px}.badge{font-weight:bold}.muted{color:#666}.doc-hdr{border-bottom:2px solid #10306b;padding-bottom:8px;margin-bottom:12px}svg{display:none}iframe{display:none}`;
  return `<html><head><meta charset="utf-8"><title>${esc(s.title)}</title><style>${css}</style></head><body>${sopDocHTML(s)}</body></html>`;
}
function downloadSop(s) {
  if (s.file && s.file.data) { downloadDataURL(s.file.data, s.file.name); return; }
  downloadBlob(sopWordFile(s), `${slug(s.title)}_${s.version}.doc`, 'application/msword');
}

function sopView(id) {
  const s = D().sops.find(x => x.id === id);
  if (!s) return;
  $('#sresults') && $('#sresults').classList.add('hidden');
  openModal({
    title: esc(s.title), size: 'lg', body: sopDocHTML(s),
    footer: `<button class="btn" data-action="sop-print" data-id="${s.id}">${icon('printer')} Print</button><button class="btn" data-action="sop-dl" data-id="${s.id}">${icon('download')} Download</button><button class="btn primary" data-action="sop-edit" data-id="${s.id}">${icon('edit')} Edit</button>`,
  });
}

function sopForm({ id = null, preset = {} } = {}) {
  const s = id ? D().sops.find(x => x.id === id) : null;
  const v = s ? { ...s, ...s.content } : { title: '', category: state.sopCat, department: DEPARTMENTS[0], version: 'v1.0', status: 'Draft', owner: Session.get().name, description: '', ...sopContent(preset.title || 'the process'), ...preset };
  if (!s && !preset.keepContent) ['purpose', 'scope', 'responsibilities', 'procedure', 'records'].forEach(k => { v[k] = ''; });
  openModal({
    title: s ? `Edit SOP – ${esc(s.title)}` : 'Create New SOP', size: 'lg',
    body: `<div class="form-grid">
      <div class="field full"><label>SOP Title *</label><input name="title" value="${esc(v.title)}" placeholder="e.g. Internal Assessment – SOP"></div>
      <div class="field"><label>Category</label><select name="category">${SOP_CATEGORIES.map(c => `<option value="${c.id}" ${c.id === v.category ? 'selected' : ''}>${c.name}</option>`).join('')}</select></div>
      <div class="field"><label>Department</label><select name="department">${options(DEPARTMENTS.includes(v.department) ? DEPARTMENTS : [v.department, ...DEPARTMENTS], v.department)}</select></div>
      <div class="field"><label>Prepared By</label><input name="owner" value="${esc(v.owner)}"></div>
      <div class="field"><label>Status</label><select name="status">${options(SOP_STATUSES, v.status)}</select></div>
      ${s ? `<div class="field"><label>Versioning</label><select name="bump"><option value="minor">Save as minor revision (${bumpVersion(s.version, 'minor')})</option><option value="major">Save as major revision (${bumpVersion(s.version, 'major')})</option><option value="none">Keep current version (${esc(s.version)})</option></select></div>
        <div class="field"><label>Change Note</label><input name="note" placeholder="What changed?"></div>` : `<div class="field"><label>Version</label><input name="version" value="${esc(v.version)}"></div><div class="field"><label>Effective Date</label><input type="date" name="updated" value="${today()}"></div>`}
      <div class="field full"><label>1. Purpose</label><textarea name="purpose">${esc(v.purpose)}</textarea></div>
      <div class="field full"><label>2. Scope</label><textarea name="scope">${esc(v.scope)}</textarea></div>
      <div class="field full"><label>3. Responsibilities <small class="muted">(one per line)</small></label><textarea name="responsibilities">${esc(v.responsibilities)}</textarea></div>
      <div class="field full"><label>4. Procedure Steps <small class="muted">(one per line)</small></label><textarea name="procedure" style="min-height:140px">${esc(v.procedure)}</textarea></div>
      <div class="field full"><label>5. Records</label><textarea name="records">${esc(v.records)}</textarea></div>
    </div>`,
    footer: saveFooter(s ? 'Save Changes' : 'Create SOP'),
    onSave: () => {
      const f = formValues($('#modal'));
      if (!f.title) return toast('SOP title is required', 'err');
      const content = { purpose: f.purpose, scope: f.scope, responsibilities: f.responsibilities, procedure: f.procedure, records: f.records };
      const u = Session.get();
      if (s) {
        const newV = f.bump === 'none' ? s.version : bumpVersion(s.version, f.bump);
        Object.assign(s, { title: f.title, category: f.category, department: f.department, owner: f.owner, status: f.status, content, updated: today() });
        if (f.status === 'Active') s.stage = 3; else if (f.status === 'Draft') s.stage = 0;
        if (newV !== s.version) { s.version = newV; s.history.push({ version: newV, date: today(), by: u.name, note: f.note || (f.bump === 'major' ? 'Major revision' : 'Minor revision') }); }
        toast(`SOP updated (${s.version})`);
      } else {
        const ns = { id: Store.uid('sop'), title: f.title, category: f.category, department: f.department, version: f.version || 'v1.0', updated: f.updated || today(), status: f.status, stage: f.status === 'Active' ? 3 : f.status === 'Under Review' ? 1 : 0, owner: f.owner, description: '', content, history: [{ version: f.version || 'v1.0', date: f.updated || today(), by: u.name, note: 'Initial release' }], file: null };
        D().sops.unshift(ns);
        state.sopCat = f.category;
        if (ns.status === 'Under Review') notify(`${ns.title} submitted for review`, '#/sop/approval');
        toast('SOP created');
      }
      Store.save(); closeModal(); rerender(); renderNotifs();
    },
  });
}

function sopUpload() {
  openModal({
    title: 'Upload SOP (PDF / DOCX)', size: 'lg',
    body: `<label class="dropzone" style="display:block;margin-bottom:16px" id="sdz">${icon('upload')}<div><b>Click or drag a PDF / DOC / DOCX file here</b><br><small id="sdzinfo">Files up to 1.5 MB are stored for viewing and download</small></div><input type="file" accept=".pdf,.doc,.docx" hidden id="sfile"></label>
      <div class="form-grid">
        <div class="field full"><label>SOP Title *</label><input name="title" placeholder="Taken from file name if empty"></div>
        <div class="field"><label>Category</label><select name="category">${SOP_CATEGORIES.map(c => `<option value="${c.id}" ${c.id === state.sopCat ? 'selected' : ''}>${c.name}</option>`).join('')}</select></div>
        <div class="field"><label>Department</label><select name="department">${options(DEPARTMENTS, DEPARTMENTS[0])}</select></div>
        <div class="field"><label>Version</label><input name="version" value="v1.0"></div>
        <div class="field"><label>Status</label><select name="status">${options(SOP_STATUSES, 'Under Review')}</select></div>
      </div>`,
    footer: saveFooter('Upload SOP'),
    onSave: async () => {
      const file = (state.pendingFile || [])[0];
      if (!file) return toast('Please choose a PDF or DOCX file', 'err');
      if (!/\.(pdf|docx?)$/i.test(file.name)) return toast('Only PDF, DOC or DOCX files are allowed', 'err');
      const f = formValues($('#modal'));
      const title = f.title || file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ') + ' – SOP';
      const data = file.size <= MAX_STORED ? await readFile(file) : null;
      const u = Session.get();
      const ns = { id: Store.uid('sop'), title, category: f.category, department: f.department, version: f.version || 'v1.0', updated: today(), status: f.status, stage: f.status === 'Active' ? 3 : f.status === 'Under Review' ? 1 : 0, owner: u.name, description: '', content: {}, history: [{ version: f.version || 'v1.0', date: today(), by: u.name, note: `Uploaded ${file.name}` }], file: { name: file.name, size: fmtSize(file.size), type: file.type, data } };
      D().sops.unshift(ns);
      if (!Store.save()) { ns.file.data = null; Store.save(); }
      state.sopCat = f.category;
      if (ns.status === 'Under Review') notify(`${title} uploaded and awaiting review`, '#/sop/approval');
      closeModal(); rerender(); renderNotifs();
      toast(data ? 'SOP uploaded' : 'SOP saved (file too large to store; metadata only)');
    },
  });
  bindDropzone('#sdz', '#sfile', files => { state.pendingFile = files; $('#sdzinfo').textContent = files[0] ? `${files[0].name} (${fmtSize(files[0].size)})` : ''; });
}

function sopTemplatePicker() {
  openModal({
    title: 'Use SOP Template',
    body: `<p class="muted" style="margin-top:0">Choose a template — a new SOP will be pre-filled with its standard structure.</p>
      <div style="display:grid;gap:10px">${TEMPLATES.map(t => `<div class="tpl" data-action="tpl-use" data-id="${t.cat}"><span style="color:${t.color}">${icon('file', 'f')}</span><span>${t.name}<br><small class="muted" style="font-weight:400">${catName(t.cat)}</small></span>${icon('chevronRight')}</div>`).join('')}</div>`,
  });
}

function sopImport() {
  const existing = new Set(D().sops.map(s => s.title));
  const items = LIBRARY.filter(([t]) => !existing.has(t));
  openModal({
    title: 'Import from SOP Library',
    body: items.length ? `<p class="muted" style="margin-top:0">Standard SOPs from the university library. Imported SOPs are added as drafts.</p>
      <div class="table-wrap"><table class="tbl"><tbody>${items.map(([t, c]) => `<tr><td><div class="title-cell">${icon('file')} ${esc(t)}</div><small class="muted">${catName(c)}</small></td><td style="text-align:right"><button class="btn sm primary" data-action="lib-import" data-title="${esc(t)}" data-cat="${c}">${icon('download')} Import</button></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="empty">${icon('checkCircle')}<p>All library SOPs have been imported.</p></div>`,
  });
}

/* ==========================================================
   Reports & Analytics
   ========================================================== */
function donut(segments, size = 170) {
  const sum = segments.reduce((a, s) => a + s.v, 0), total = sum || 1;
  const r = 60, C = 2 * Math.PI * r;
  let off = 0;
  const arcs = segments.map(s => { const len = C * s.v / total; const el = `<circle cx="85" cy="85" r="${r}" fill="none" stroke="${s.c}" stroke-width="22" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 85 85)"><title>${s.l}: ${s.v}</title></circle>`; off += len; return el; }).join('');
  return `<div style="display:flex;align-items:center;gap:20px;flex-wrap:wrap"><svg width="${size}" height="${size}" viewBox="0 0 170 170"><circle cx="85" cy="85" r="${r}" fill="none" stroke="#eef2f8" stroke-width="22"/>${arcs}<text x="85" y="82" text-anchor="middle" font-size="26" font-weight="800" fill="#0f1f3d">${sum}</text><text x="85" y="102" text-anchor="middle" font-size="12" fill="#7a879f">Total</text></svg>
    <div class="chart-legend" style="flex-direction:column;gap:8px">${segments.map(s => `<span><i style="background:${s.c}"></i>${s.l} — <b>${s.v}</b> (${Math.round(100 * s.v / total)}%)</span>`).join('')}</div></div>`;
}
function pageReports() {
  const sops = D().sops;
  const statusSeg = [['Active', '#1f9d55'], ['Under Review', '#f59e0b'], ['Draft', '#94a3b8'], ['Archived', '#cbd5e1']].map(([l, c]) => ({ l, c, v: sops.filter(s => s.status === l).length }));
  const atr = D().records.atr;
  const atrSeg = [['Completed', '#1f9d55'], ['In Progress', '#f59e0b'], ['Open', '#3b6fd8']].map(([l, c]) => ({ l, c, v: atr.filter(r => r.status === l).length }));
  const catMax = Math.max(...SOP_CATEGORIES.map(c => sops.filter(s => s.category === c.id).length), 1);
  return `${pageHead('Reports & Analytics', `Live analytics for ${esc(D().settings.ay)}.`, `<button class="btn" data-action="export-metrics">${icon('download')} Metrics CSV</button><button class="btn" data-action="export-sops">${icon('download')} SOP Register CSV</button><button class="btn primary" data-action="print">${icon('printer')} Print Report</button>`)}
  <div class="stats">
    ${statCard('blue', 'target', overallReadiness() + '%', 'NAAC Readiness')}
    ${statCard('green', 'clipboard', sops.length, 'SOPs Documented')}
    ${statCard('amber', 'clipboardCheck', atr.filter(r => r.status === 'Completed').length + '/' + atr.length, 'Actions Completed')}
    ${statCard('purple', 'archive', D().repo.length, 'Repository Files')}
  </div>
  <div class="grid-2e">
    <div class="card"><div class="card-head"><h3>Criterion-wise Readiness</h3></div>
      <div class="vbars">${CRITERIA.map(c => { const p = criterionProgress(c.id); return `<div class="vbar"><small><b>${p}%</b></small><div class="col" style="height:${p * 1.6}px" data-v="${esc(c.name)}"></div></div>`; }).join('')}</div>
      <div class="vlabels">${CRITERIA.map(c => `<small>C-${c.roman}</small>`).join('')}</div></div>
    <div class="card"><div class="card-head"><h3>SOP Status Distribution</h3></div>${donut(statusSeg)}</div>
  </div>
  <div class="grid-2e">
    <div class="card"><div class="card-head"><h3>SOPs by Category</h3></div>
      ${SOP_CATEGORIES.map(c => { const n = sops.filter(s => s.category === c.id).length; return `<div class="bar-row" style="grid-template-columns:190px 1fr 40px"><span>${c.name}</span><div class="bar"><span style="width:${100 * n / catMax}%"></span></div><b>${n}</b></div>`; }).join('')}</div>
    <div class="card"><div class="card-head"><h3>Action Taken Report Status</h3></div>${donut(atrSeg)}</div>
  </div>
  <div class="card"><div class="card-head"><h3>Metrics Needing Attention</h3><span class="muted small">Progress below 90%</span></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Metric</th><th>Description</th><th>Owner</th><th>Progress</th></tr></thead><tbody>
    ${CRITERIA.flatMap(c => D().metrics[c.id].map(m => ({ ...m, c }))).filter(m => m.progress < 90).sort((a, b) => a.progress - b.progress).map(m => `<tr data-action="go" data-href="#/naac/${m.c.id}" style="cursor:pointer"><td><b>${esc(m.code)}</b></td><td>${esc(m.name)}</td><td>${esc(m.owner)}</td><td>${badge(m.progress + '%')}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">All metrics are at 90% or above 🎉</td></tr>'}
    </tbody></table></div></div>`;
}
function toCSV(rows) { return rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n'); }

/* ==========================================================
   Users & Roles
   ========================================================== */
const ROLES = ['Administrator', 'IQAC Coordinator', 'Criterion Coordinator', 'Head of Department', 'Faculty', 'Viewer'];
const PERMS = [
  ['Manage users & roles', [1, 0, 0, 0, 0, 0]], ['Create / edit SOPs', [1, 1, 1, 1, 0, 0]], ['Approve SOPs', [1, 1, 0, 1, 0, 0]],
  ['Update NAAC metrics', [1, 1, 1, 0, 0, 0]], ['Upload evidence', [1, 1, 1, 1, 1, 0]], ['View reports', [1, 1, 1, 1, 1, 1]],
];
function pageUsers() {
  const q = state.userSearch.toLowerCase();
  const users = D().users.filter(u => !q || `${u.name} ${u.email} ${u.role} ${u.dept} ${u.designation || ''}`.toLowerCase().includes(q));
  return `${pageHead('Users & Roles', 'Manage portal users, roles and permissions.', `<button class="btn primary" data-action="user-add">${icon('plus')} Add User</button>`)}
  <div class="stats">${ROLES.slice(0, 5).map((r, i) => statCard(['blue', 'green', 'amber', 'pink', 'purple'][i], ['shield', 'userCheck', 'layers', 'building', 'user'][i], D().users.filter(u => u.role === r).length, r)).join('')}</div>
  <div class="card" style="margin-bottom:18px">
    <div class="card-head"><h3>Users (${users.length})</h3><div class="search-box">${icon('search')}<input placeholder="Search users..." value="${esc(state.userSearch)}" data-input="user-search"></div></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Name</th><th>Email</th><th>Designation</th><th>Role</th><th>Department</th><th>Status</th><th>Actions</th></tr></thead><tbody>
    ${users.map(u => `<tr><td><div class="title-cell"><span class="avatar sm" style="background:var(--primary-50);color:var(--primary)">${initials(u.name)}</span>${esc(u.name)}</div></td><td>${esc(u.email)}</td><td>${esc(u.designation || '—')}</td><td><span class="badge b-blue">${esc(u.role)}</span></td><td>${esc(u.dept)}</td><td>${badge(u.status)}</td>
      <td><div class="actions"><button class="act" data-action="user-edit" data-id="${u.id}" title="Edit">${icon('edit')}</button><button class="act del" data-action="user-del" data-id="${u.id}" title="Delete">${icon('trash')}</button></div></td></tr>`).join('')}
    </tbody></table></div></div>
  <div class="card"><div class="card-head"><h3>Role Permissions</h3></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Permission</th>${ROLES.map(r => `<th style="text-align:center">${r}</th>`).join('')}</tr></thead><tbody>
    ${PERMS.map(([p, a]) => `<tr><td>${p}</td>${a.map(x => `<td style="text-align:center;color:${x ? 'var(--green)' : '#cbd5e1'}">${icon(x ? 'checkCircle' : 'xCircle')}</td>`).join('')}</tr>`).join('')}
    </tbody></table></div></div>`;
}
function userForm(id) {
  const u = id ? D().users.find(x => x.id === id) : { name: '', email: '', designation: 'Assistant Professor', role: 'Faculty', dept: D().settings.department, status: 'Active' };
  openModal({
    title: id ? 'Edit User' : 'Add User',
    body: `<div class="form-grid"><div class="field"><label>Full Name</label><input name="name" value="${esc(u.name)}"></div><div class="field"><label>Email</label><input name="email" type="email" value="${esc(u.email)}"></div>
      <div class="field"><label>Designation <small class="muted">(used in MoM attendance)</small></label><input name="designation" value="${esc(u.designation || '')}" placeholder="e.g. Assistant Professor"></div>
      <div class="field"><label>Role</label><select name="role">${options(ROLES, u.role)}</select></div><div class="field"><label>Department</label><select name="dept">${options(DEPARTMENTS, u.dept)}</select></div>
      <div class="field"><label>Status</label><select name="status">${options(['Active', 'Inactive'], u.status)}</select></div></div>`,
    footer: saveFooter(),
    onSave: () => {
      const v = formValues($('#modal'));
      if (!v.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return toast('Enter a name and a valid email', 'err');
      if (D().users.some(x => x.email.toLowerCase() === v.email.toLowerCase() && x.id !== id)) return toast('A user with this email already exists', 'err');
      if (id) Object.assign(u, v); else D().users.push({ id: Store.uid('u'), ...v });
      Store.save(); closeModal(); rerender(); toast('User saved');
    },
  });
}

/* ==========================================================
   Settings
   ========================================================== */
function pageSettings() {
  const u = Session.get();
  return `${pageHead('Settings', 'Profile, institution and application preferences.')}
  <div class="grid-2e">
    <div class="card"><div class="card-head"><h3>My Profile</h3></div>
      <div style="display:flex;gap:16px;align-items:center;margin-bottom:16px"><span class="avatar" style="width:64px;height:64px;font-size:22px;background:var(--primary-50);color:var(--primary)">${initials(u.name)}</span><div><b style="font-size:17px">${esc(u.name)}</b><br><span class="muted">${esc(u.role)}</span></div></div>
      <div id="profileForm"><div class="field"><label>Display Name</label><input name="name" value="${esc(u.name)}"></div>
      <div class="field"><label>Email</label><input name="email" value="${esc(u.email)}"></div>
      <button class="btn primary" data-action="profile-save">${icon('check')} Save Profile</button></div></div>
    <div class="card"><div class="card-head"><h3>Institution &amp; Department</h3></div>
      <div id="instForm"><div class="field"><label>Institution Name</label><input name="institution" value="${esc(D().settings.institution)}"></div>
      <div class="field"><label>School</label><input name="school" value="${esc(D().settings.school)}"></div>
      <div class="field"><label>Department</label><input name="department" value="${esc(D().settings.department)}"></div>
      <div class="field"><label>All Departments <small class="muted">(one per line — used in dropdowns)</small></label><textarea name="departments">${esc(D().settings.departments.join('\n'))}</textarea></div>
      <div class="field"><label>MoM Signatories <small class="muted">(comma separated)</small></label><input name="signatories" value="${esc(D().settings.signatories.join(', '))}"></div>
      <div class="field"><label>Default Academic Year</label><select name="ay">${options(ACADEMIC_YEARS, D().settings.ay)}</select></div>
      <button class="btn primary" data-action="inst-save">${icon('check')} Save</button></div></div>
  </div>
  ${Session.get().role === 'Administrator' ? `<div class="grid-2" style="margin-bottom:18px">
    <div class="card"><div class="card-head"><h3>${icon('building')} Schools &amp; Departments</h3><span class="muted small">${D().settings.schools.length} school(s)</span></div>
      <p class="muted" style="margin-top:0">Shown in IQAC → Department Reports. Write each school on its own line, with its departments under it starting with “-”.</p>
      <div class="field"><textarea id="schoolsText" rows="10" style="font-family:inherit" placeholder="Design, Media and Communication&#10;- Department of Visual Communication&#10;- Department of Fashion Design">${esc(schoolsText(D().settings.schools))}</textarea></div>
      <button class="btn primary" data-action="schools-save">${icon('check')} Save Schools</button></div>
    ${staffCard()}
    ${classesCard()}
    <div class="card"><div class="card-head"><h3>${icon('file')} Report Types &amp; Assignment</h3></div>
      <p class="muted" style="margin-top:0">Who prepares each report. Only the assigned person (and administrators) can create it.</p>
      ${D().settings.reportTypes.map(t => `<div class="form-grid" style="align-items:end;margin-bottom:8px"><div class="field"><label>${esc(t.name)}</label><select data-change="rt-assign" data-id="${t.id}">${D().users.filter(u => u.status !== 'Inactive').map(u => `<option value="${u.id}" ${u.id === t.assignee ? 'selected' : ''}>${esc(u.name)}${u.designation ? ' – ' + esc(u.designation) : ''}</option>`).join('')}</select></div>
        <div class="field">${t.id === 'mom' ? '<span class="muted small">Built-in (MoM Generator)</span>' : `<button class="btn" data-action="rt-del" data-id="${t.id}">${icon('trash')} Remove</button>`}</div></div>`).join('')}
      <div class="form-grid" id="rtForm" style="align-items:end;margin-top:12px"><div class="field"><label>New report type</label><input name="name" placeholder="e.g. Event Report"></div><div class="field"><button class="btn" data-action="rt-add">${icon('plus')} Add</button></div></div>
      <p class="small muted" style="margin-bottom:0">Add staff in <a href="#/users">Users &amp; Roles</a> to assign reports to them.</p></div>
  </div>` : ''}
  <div class="card" style="margin-bottom:18px"><div class="card-head"><h3>${icon('sparkle')} AI Assistant (MoM writing)</h3>${aiEnabled() ? `<span class="badge b-green">Connected · ${esc(aiProviderLabel())}</span>` : '<span class="badge b-amber">Not connected</span>'}</div>
    ${AI_SERVER.available ? `<p style="margin-top:0"><span class="badge b-green">ChatGPT is set up for everyone</span> No key needed — the portal's shared key (${esc(AI_SERVER.model)}) is used. A personal key below is optional.</p>` : ''}
    <p class="muted" style="margin-top:0">Lets the MoM Generator rewrite descriptions and regenerate discussions with AI. Paste a <b>Google Gemini key</b> — free from <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> (starts with AIza) — or an <b>OpenAI (ChatGPT) key</b> (sk-proj- / sk-) or an <b>Anthropic (Claude) key</b> (sk-ant-). The provider is detected automatically; OpenAI and Anthropic usage is billed to that account. The key is saved only in this browser and is not included in backups. Meeting text is sent to the chosen AI provider for processing.</p>
    <div class="form-grid" id="aiForm" style="align-items:end"><div class="field"><label>API Key (Gemini, OpenAI or Anthropic)</label><input name="key" type="password" autocomplete="off" placeholder="${aiKey() ? '•••••••• (saved — enter a new key to replace)' : 'AIza...  or  sk-proj-...  or  sk-ant-...'}"></div>
      <div class="field"><div class="btn-group"><button class="btn primary" data-action="ai-key-save">${icon('check')} Save Key</button>${aiKey() ? `<button class="btn" data-action="ai-key-test">${icon('refresh')} Test</button><button class="btn" data-action="ai-key-remove">${icon('trash')} Remove</button>` : ''}</div></div>
      ${aiKey() && aiProvider() === 'openai' ? `<div class="field"><label>OpenAI Model</label><input name="model" value="${esc(aiOpenAIModel())}" placeholder="${OPENAI_DEFAULT_MODEL}"></div><div class="field"><button class="btn" data-action="ai-model-save">${icon('check')} Save Model</button></div>` : ''}</div></div>
  <div class="card" style="margin-bottom:18px"><div class="card-head"><h3>${icon('folder')} Cloud Database (Supabase)</h3><span data-cloud-status class="badge ${Cloud.status === 'ok' ? 'b-green' : Cloud.status === 'error' ? 'b-red' : 'b-amber'}">${esc(Cloud.label() + (Cloud.error ? ' — ' + Cloud.error : ''))}</span></div>
    <p class="muted" style="margin-top:0">${!Cloud.available() ? 'Open the portal with <b>npm start</b> (or Start Portal.bat) to use the cloud database. Right now data is saved only in this browser.' : Cloud.status === 'off' ? 'Not set up yet. Add <b>SUPABASE_URL</b> and <b>SUPABASE_KEY</b> to the <b>.env</b> file in the portal folder, run <b>supabase/schema.sql</b> once in the Supabase SQL Editor, then restart <b>npm start</b>.' : 'Every change is saved automatically to Supabase (table <b>portal_data</b>) and to this browser.' + (Cloud.lastSync ? ' Last saved: ' + esc(new Date(Cloud.lastSync).toLocaleString()) + '.' : '')}</p>
    ${Cloud.available() && Cloud.status !== 'off' ? `<div class="btn-group"><button class="btn primary" data-action="cloud-push">${icon('upload')} Save to Cloud Now</button><button class="btn" data-action="cloud-pull">${icon('download')} Reload from Cloud</button></div>` : Cloud.available() ? `<button class="btn" data-action="cloud-retry">${icon('refresh')} Check Again</button>` : ''}</div>
  <div class="card" style="margin-bottom:18px"><div class="card-head"><h3>MoM Letterhead</h3><span class="muted small">${D().settings.letterhead ? 'Custom letterhead' : 'Default institution letterhead'}</span></div>
    <div style="background:#fff;border:1px dashed var(--border);border-radius:10px;padding:16px;text-align:center;margin-bottom:12px">${letterheadSrc() ? `<img src="${letterheadSrc()}" alt="Letterhead" style="max-width:100%;max-height:120px">` : '<span class="muted">No letterhead</span>'}</div>
    <div class="btn-group"><label class="btn" style="cursor:pointer">${icon('upload')} Upload Letterhead Image<input type="file" accept="image/png,image/jpeg" hidden data-change="letterhead"></label>
      ${D().settings.letterhead ? `<button class="btn" data-action="letterhead-reset">${icon('refresh')} Use Default</button>` : ''}</div></div>
  <div class="card"><div class="card-head"><h3>Data Management</h3></div>
    <p class="muted" style="margin-top:0">Data is saved in this browser${Cloud.status === 'ok' ? ' and in the Supabase cloud database' : ''}. Export a backup regularly, or clear everything to start fresh.</p>
    <div class="btn-group"><button class="btn" data-action="backup">${icon('download')} Export Backup (JSON)</button>
      <label class="btn" style="cursor:pointer">${icon('upload')} Restore Backup<input type="file" accept=".json" hidden data-change="restore"></label>
      <button class="btn danger" data-action="reset-data">${icon('refresh')} Clear All Data</button></div></div>`;
}

/* ==========================================================
   Actions (event delegation)
   ========================================================== */
function closeMenus(except) { $$('.dd-menu').forEach(m => { if (m.id !== except) m.classList.add('hidden'); }); }
function findSop(el) { return D().sops.find(s => s.id === el.dataset.id); }

const Actions = {
  'iqac-new-mom': el => {
    const { school, dept } = orgFind(el.dataset.s, el.dataset.d); if (!school || !dept) return;
    state.momCtx = { school: school.name, department: dept.name, back: `#/iqac/reports/${school.id}/${dept.id}/mom` };
    state.mom = momBlank(); state.momAIRuns = 0; location.hash = '#/mom';
  },
  'iqac-open-mom': el => {
    const x = D().moms.find(r => r.id === el.dataset.id); if (!x) return;
    const s = D().settings, sc = s.schools.find(q => q.name === (x.school || s.school)), dp = sc && sc.departments.find(q => q.name === (x.department || s.department));
    state.momCtx = { school: x.school || s.school, department: x.department || s.department, back: sc && dp ? `#/iqac/reports/${sc.id}/${dp.id}/mom` : '#/iqac/reports' };
    state.mom = JSON.parse(JSON.stringify(x)); state.momAIRuns = 0; location.hash = '#/mom';
  },
  'iqac-word-mom': el => { const x = D().moms.find(r => r.id === el.dataset.id); if (x) momDownloadWord(x); },
  'iqac-print-mom': el => { const x = D().moms.find(r => r.id === el.dataset.id); if (x) momPrint(x); },
  'nf-add': el => { const { school, dept } = orgFind(el.dataset.s, el.dataset.d); if (dept) naacFileForm(school, dept); },
  'nf-edit': el => { const { school, dept } = orgFind(el.dataset.s, el.dataset.d); if (dept) naacFileForm(school, dept, el.dataset.id); },
  'nf-meta': el => { const { school, dept } = orgFind(el.dataset.s, el.dataset.d); if (dept) naacMetaForm(school, dept); },
  'nf-print': el => { const { school, dept } = orgFind(el.dataset.s, el.dataset.d); if (dept) naacPrint(school, dept); },
  'nf-word': el => { const { school, dept } = orgFind(el.dataset.s, el.dataset.d); if (dept) naacWord(school, dept); },
  'nf-del': el => { const { school, dept } = orgFind(el.dataset.s, el.dataset.d); const set = dept && naacSet(school, dept); const x = set && set.items.find(r => r.id === el.dataset.id); if (!x) return;
    confirmDialog(`Delete the file “${esc(x.name)}”?`, () => { set.items = set.items.filter(r => r !== x); naacRenumber(set); Store.save(); rerender(); toast('File deleted'); }); },
  'go': el => { closeModal(); location.hash = el.dataset.href; },
  'modal-close': () => closeModal(),
  'modal-save': () => state.modalSave && state.modalSave(),
  'toggle-pw': el => { const p = $('#password'); const show = p.type === 'password'; p.type = show ? 'text' : 'password'; el.innerHTML = icon(show ? 'eye' : 'eyeOff'); },
  'forgot': () => toast('A password reset link has been sent to your institutional email (demo).'),
  'sso': async () => { if (await Auth.check()) return toast('Please log in with your email and the portal password', 'err'); const u = D().users[0]; login({ id: u.id, name: u.name, email: u.email, role: u.role }, false); },
  'logout': () => { Session.clear(); shellMounted = false; location.hash = '#/login'; route(); },
  'toggle-sidebar': () => $('#sidebar').classList.toggle('open'),
  'toggle-menu': el => {
    const id = el.dataset.id, n = NAV.find(x => x.id === id);
    if (!location.hash.startsWith('#/' + id)) { state.navCollapsed[id] = false; location.hash = n.children[0].href || `#/${id}/${n.children[0].id}`; return; }
    state.navCollapsed[id] = !state.navCollapsed[id];
    const sub = $(`.subnav[data-menu="${id}"]`); sub.classList.toggle('hidden', state.navCollapsed[id]); el.classList.toggle('open', !state.navCollapsed[id]);
  },
  'school-pick': el => { state.iqacSchool = el.dataset.id; localStorage.setItem(SCHOOL_KEY, el.dataset.id); rerender(); },
  'school-view': el => { state.schoolView = el.dataset.v; rerender(); },
  'school-continue': () => { const s = selectedSchool(); if (!s) return toast('Please select a school', 'err'); location.hash = '#/iqac/school'; },
  'toggle-dd': el => { const m = $('#' + el.dataset.target); const willOpen = m.classList.contains('hidden'); closeMenus(); m.classList.toggle('hidden', !willOpen); },
  'help': () => openModal({
    title: 'Help & Support',
    body: `<h4 style="margin-top:0">Getting around</h4><ul><li><b>Dashboard</b> – NAAC readiness, key activities and quick links.</li><li><b>IQAC</b> – meetings, ATR, audits, feedback, best practices.</li><li><b>NAAC</b> – update metric progress and upload evidence for Criteria I–VII.</li><li><b>SOP Management</b> – create, upload, approve and version SOPs.</li></ul>
      <h4>Tips</h4><ul><li>Use the search bar at the top to find any SOP, metric or document.</li><li>Click a criterion bar on the dashboard to jump straight to it.</li><li>Data is saved automatically in this browser; export a backup from Settings.</li></ul>
      <p class="muted">For assistance contact the IQAC office.</p>`,
  }),
  'notif-open': el => { const n = D().notifications.find(x => x.id === el.dataset.id); if (n) { n.read = true; Store.save(); renderNotifs(); closeMenus(); if (n.link) location.hash = n.link; } },
  'notif-read-all': () => { D().notifications.forEach(n => n.read = true); Store.save(); renderNotifs(); },
  'activities-all': () => openModal({
    title: 'All Activities',
    body: keyActivities().map(a => ({ t: a.title, s: a.status || a.date, ic: a.icon, l: a.link }))
      .map(a => `<div class="activity" data-action="go" data-href="${a.l}" style="cursor:pointer">${icon(a.ic)}<span class="t">${esc(a.t)}</span>${badge(a.s)}</div>`).join(''),
  }),

  /* IQAC records */
  'rec-add': el => recordForm(el.dataset.mod),
  'rec-edit': el => recordForm(el.dataset.mod, el.dataset.id),
  'rec-view': el => {
    const mod = IQAC_MODULES.find(m => m.id === el.dataset.mod); const r = D().records[mod.id].find(x => x.id === el.dataset.id);
    openModal({ title: esc(r.title), body: mod.fields.map(([k, l, t]) => `<div class="field"><label>${l}</label><div style="white-space:pre-wrap">${k === 'status' ? badge(r[k]) : t === 'date' ? fmtDate(r[k]) : esc(r[k] || '—')}</div></div>`).join(''),
      footer: `<button class="btn primary" data-action="rec-edit" data-mod="${mod.id}" data-id="${r.id}">${icon('edit')} Edit</button>` });
  },
  'rec-del': el => confirmDialog('Delete this record? This cannot be undone.', () => { const list = D().records[el.dataset.mod]; list.splice(list.findIndex(r => r.id === el.dataset.id), 1); Store.save(); rerender(); toast('Record deleted'); }),

  /* NAAC */
  'metric-edit': el => metricForm(+el.dataset.c, +el.dataset.i),
  'export-metrics': () => {
    const rows = [['Criterion', 'Metric', 'Description', 'Owner', 'Progress %', 'Status', 'Evidence Files']];
    CRITERIA.forEach(c => D().metrics[c.id].forEach(m => rows.push([`Criterion ${c.roman}`, m.code, m.name, m.owner, m.progress, metricStatus(m.progress), m.evidence.join('; ')])));
    downloadBlob('﻿' + toCSV(rows), 'NAAC_Metrics.csv', 'text/csv'); toast('Metrics exported');
  },
  'export-sops': () => {
    const rows = [['SOP No', 'Title', 'Category', 'Department', 'Version', 'Last Updated', 'Status', 'Prepared By']];
    D().sops.forEach(s => rows.push([sopNo(s), s.title, catName(s.category), s.department, s.version, s.updated, s.status, s.owner]));
    downloadBlob('﻿' + toCSV(rows), 'SOP_Register.csv', 'text/csv'); toast('SOP register exported');
  },
  'print': () => window.print(),

  /* NBA / AQAR */
  'nba-add': () => nbaForm(), 'nba-edit': el => nbaForm(el.dataset.id),
  'nba-del': el => confirmDialog('Delete this programme?', () => { D().nba = D().nba.filter(p => p.id !== el.dataset.id); Store.save(); rerender(); toast('Programme deleted'); }),
  'aqar-add': () => aqarForm(), 'aqar-edit': el => aqarForm(el.dataset.id),
  'aqar-open': el => { const a = D().aqar.find(x => x.id === el.dataset.id); openModal({ title: esc(a.title), size: 'lg', body: `<div class="doc-view">${aqarReportHTML(a)}</div>`, footer: `<button class="btn primary" data-action="aqar-dl" data-id="${a.id}">${icon('download')} Export</button>` }); },
  'aqar-dl': el => { const a = D().aqar.find(x => x.id === el.dataset.id); downloadBlob(`<html><head><meta charset="utf-8"></head><body style="font-family:Calibri,Arial">${aqarReportHTML(a)}</body></html>`, `${slug(a.title)}.doc`, 'application/msword'); toast('Report exported'); },

  /* Repository */
  'repo-folder': el => { state.repoFolder = el.dataset.id; rerender(); },
  'repo-upload': () => repoUpload(),
  'repo-dl': el => { const f = D().repo.find(x => x.id === el.dataset.id); if (f.data) downloadDataURL(f.data, f.name); else toast('This sample file has no stored content (demo record).', 'err'); },
  'repo-del': el => confirmDialog('Delete this file from the repository?', () => { D().repo = D().repo.filter(f => f.id !== el.dataset.id); Store.save(); rerender(); toast('File deleted'); }),

  /* SOP */
  'sop-cat': el => { state.sopCat = el.dataset.id; state.selected.clear(); rerender(); },
  'sop-create': () => { closeMenus(); sopForm(); },
  'sop-upload': () => { closeMenus(); sopUpload(); },
  'sop-template': () => { closeMenus(); sopTemplatePicker(); },
  'sop-import': () => { closeMenus(); sopImport(); },
  'sop-view': el => sopView(el.dataset.id),
  'sop-edit': el => sopForm({ id: el.dataset.id }),
  'sop-print': el => {
    const s = D().sops.find(x => x.id === el.dataset.id);
    const w = window.open('', '_blank');
    if (!w) return toast('Allow pop-ups to print', 'err');
    w.document.write(sopWordFile(s).replace('</body>', '<script>window.onload=()=>{window.print()}<\/script></body>')); w.document.close();
  },
  'sop-dup': el => {
    const s = findSop(el); const u = Session.get();
    const copy = JSON.parse(JSON.stringify(s));
    Object.assign(copy, { id: Store.uid('sop'), title: s.title.replace(/( – SOP)?$/, ' (Copy)$1'), version: 'v1.0', status: 'Draft', stage: 0, updated: today(), owner: u.name, history: [{ version: 'v1.0', date: today(), by: u.name, note: `Duplicated from ${s.title} ${s.version}` }] });
    D().sops.unshift(copy); Store.save(); rerender(); toast('SOP duplicated as draft');
  },
  'sop-dl': el => { downloadSop(findSop(el)); toast('Download started'); },
  'sop-del': el => { const s = findSop(el); confirmDialog(`Delete <b>${esc(s.title)}</b>? This cannot be undone.`, () => { D().sops = D().sops.filter(x => x.id !== s.id); state.selected.delete(s.id); Store.save(); closeModal(); rerender(); toast('SOP deleted'); }); },
  'sop-submit': el => { const s = findSop(el); s.status = 'Under Review'; s.stage = 1; s.updated = today(); notify(`${s.title} submitted for HoD review`, '#/sop/approval'); Store.save(); rerender(); renderNotifs(); toast('Submitted for review'); },
  'sop-approve': el => {
    const s = findSop(el); s.stage++;
    if (s.stage >= 3) { s.stage = 3; s.status = 'Active'; s.updated = today(); s.history.push({ version: s.version, date: today(), by: Session.get().name, note: 'Approved by IQAC' }); toast(`${s.title} approved and active`); }
    else toast(`Forwarded to ${APPROVAL_STAGES[s.stage]}`);
    Store.save(); rerender();
  },
  'sop-reject': el => {
    const s = findSop(el);
    openModal({ title: 'Return SOP for Revision', body: `<p class="muted" style="margin-top:0">${esc(s.title)}</p><div class="field"><label>Reviewer Remarks</label><textarea name="remarks" placeholder="Explain what needs to change"></textarea></div>`,
      footer: saveFooter('Return to Author'),
      onSave: () => { const v = formValues($('#modal')); s.status = 'Draft'; s.stage = 0; s.history.push({ version: s.version, date: today(), by: Session.get().name, note: 'Returned: ' + (v.remarks || 'revision required') }); notify(`${s.title} was returned for revision`, '#/sop/approval'); Store.save(); closeModal(); rerender(); renderNotifs(); toast('SOP returned to author'); } });
  },
  'tpl-dl': el => {
    const t = TEMPLATES.find(x => x.cat === el.dataset.id);
    const blank = { id: 'tpl000', title: t.name.replace(' Template', '') + ' – [Process Name]', category: t.cat, department: '[Department]', version: 'v1.0', updated: today(), status: 'Draft', owner: '[Prepared By]', history: [{ version: 'v1.0', date: today(), by: '[Name]', note: 'Initial release' }],
      content: { purpose: '[State the purpose of this SOP]', scope: '[Define who and what this SOP applies to]', responsibilities: '[Role] – [Responsibility]\n[Role] – [Responsibility]', procedure: '[Step 1]\n[Step 2]\n[Step 3]', records: '[List records / evidence to be maintained]' } };
    downloadBlob(sopWordFile(blank), `${slug(t.name)}.doc`, 'application/msword'); toast(`${t.name} downloaded`);
  },
  'tpl-use': el => { const t = TEMPLATES.find(x => x.cat === el.dataset.id); closeModal(); sopForm({ preset: { category: t.cat, title: '', ...sopContent('the process'), keepContent: true } }); },
  'lib-import': el => {
    const u = Session.get();
    D().sops.unshift({ id: Store.uid('sop'), title: el.dataset.title, category: el.dataset.cat, department: 'IQAC Cell', version: 'v1.0', updated: today(), status: 'Draft', stage: 0, owner: u.name, description: '', content: sopContent(el.dataset.title), history: [{ version: 'v1.0', date: today(), by: u.name, note: 'Imported from SOP library' }], file: null });
    Store.save(); el.closest('tr').remove(); rerender(); toast(`Imported “${el.dataset.title}”`);
  },
  'bulk-clear': () => { state.selected.clear(); rerender(); },
  'bulk-dl': () => { D().sops.filter(s => state.selected.has(s.id)).forEach((s, i) => setTimeout(() => downloadSop(s), i * 300)); toast(`Downloading ${state.selected.size} SOP(s)`); },
  'bulk-archive': () => { D().sops.forEach(s => { if (state.selected.has(s.id)) s.status = 'Archived'; }); const n = state.selected.size; state.selected.clear(); Store.save(); rerender(); toast(`${n} SOP(s) archived`); },
  'bulk-del': () => confirmDialog(`Delete ${state.selected.size} selected SOP(s)?`, () => { D().sops = D().sops.filter(s => !state.selected.has(s.id)); state.selected.clear(); Store.save(); rerender(); toast('Selected SOPs deleted'); }),
  'version-pick': el => { state.versionSop = el.dataset.id; rerender(); },

  /* Users */
  'user-add': () => userForm(), 'user-edit': el => userForm(el.dataset.id),
  'user-del': el => { const u = D().users.find(x => x.id === el.dataset.id); if (u.id === Session.get().id) return toast('You cannot delete your own account', 'err'); confirmDialog(`Delete user <b>${esc(u.name)}</b>?`, () => { D().users = D().users.filter(x => x.id !== u.id); Store.save(); rerender(); toast('User deleted'); }); },

  /* Settings */
  'profile-save': () => {
    const v = formValues($('#profileForm')); const s = Session.get();
    if (!v.name) return toast('Name is required', 'err');
    Object.assign(s, v);
    const remember = !!localStorage.getItem(SESSION_KEY); Session.set(s, remember);
    const u = D().users.find(x => x.id === s.id); if (u) { u.name = v.name; u.email = v.email; Store.save(); }
    shellMounted = false; route(); toast('Profile updated');
  },
  'inst-save': () => {
    const v = formValues($('#instForm')); const st = D().settings;
    if (!v.department) return toast('Department is required', 'err');
    const depts = v.departments.split('\n').map(x => x.trim()).filter(Boolean);
    if (!depts.includes(v.department)) depts.unshift(v.department);
    Object.assign(st, { institution: v.institution, school: v.school, department: v.department, ay: v.ay, departments: depts, signatories: v.signatories.split(',').map(x => x.trim()).filter(Boolean) });
    DEPARTMENTS = st.departments;
    Store.save(); rerender(); toast('Settings saved');
  },
  'staff-save': () => { const dept = $('#staffDept').value, list = parseStaffText($('#staffText').value); D().settings.deptStaff = D().settings.deptStaff || {}; D().settings.deptStaff[dept] = list; Store.save(); toast(`${list.length} staff saved for ${dept}`); },
  'schools-save': () => {
    const st = D().settings, list = parseSchoolsText($('#schoolsText').value, st.schools);
    if (!list.length) return toast('Add at least one school', 'err');
    st.schools = list;
    allDepartmentNames(st).forEach(n => { if (!st.departments.includes(n)) st.departments.push(n); });
    DEPARTMENTS = st.departments;
    Store.save(); rerender(); toast(`${list.length} school(s), ${list.reduce((n, s) => n + s.departments.length, 0)} department(s) saved`);
  },
  'rt-add': () => {
    const name = formValues($('#rtForm')).name.trim(); if (!name) return toast('Type the report name', 'err');
    const st = D().settings; if (st.reportTypes.some(t => t.name.toLowerCase() === name.toLowerCase())) return toast('That report type already exists', 'err');
    st.reportTypes.push({ id: Store.uid('rt'), name, desc: '', icon: 'file', assignee: Session.get().id || 'u1' });
    Store.save(); rerender(); toast(`“${name}” added`);
  },
  'rt-del': el => { const st = D().settings, t = st.reportTypes.find(r => r.id === el.dataset.id); if (!t) return; confirmDialog(`Remove the report type “${esc(t.name)}”?`, () => { st.reportTypes = st.reportTypes.filter(r => r.id !== t.id); Store.save(); rerender(); toast('Report type removed'); }); },
  'cloud-push': async el => { el.disabled = true; const ok = await Cloud.push(true); el.disabled = false; if (ok) { toast('All data saved to Supabase'); rerender(); } },
  'cloud-pull': () => confirmDialog('Replace the data in this browser with the data saved in Supabase?', async () => { const ch = await Cloud.pull({ force: true }); toast(ch ? 'Loaded data from Supabase' : (Cloud.error || 'Nothing to load'), ch ? 'ok' : 'err'); rerender(); }),
  'cloud-refresh': async () => { const ch = await Cloud.refresh(true); rerender(); toast(Cloud.status === 'ok' ? (ch ? 'Updated — new data from other users loaded' : 'Already up to date') : 'Could not reach Supabase: ' + (Cloud.error || 'not connected'), Cloud.status === 'ok' ? undefined : 'err'); },
  'cloud-retry': async () => { await Cloud.pull(); rerender(); toast(Cloud.status === 'ok' ? 'Connected to Supabase' : Cloud.status === 'off' ? 'Supabase is not set up in .env yet' : Cloud.error, Cloud.status === 'ok' ? 'ok' : 'err'); },
  'ai-key-save': () => {
    const k = formValues($('#aiForm')).key.replace(/\s+/g, '');
    if (!/^sk-[A-Za-z0-9_-]{20,}$/.test(k) && !/^AIza[A-Za-z0-9_-]{30,}$/.test(k)) return toast('Enter a valid API key (Gemini keys start with AIza, OpenAI keys with sk-proj- or sk-, Anthropic keys with sk-ant-)', 'err');
    localStorage.removeItem(GEMINI_MODEL_STORE); state.aiNoCredit = false;
    aiSetKey(k); rerender(); toast(`${{ openai: 'OpenAI (ChatGPT)', anthropic: 'Anthropic (Claude)', gemini: 'Google Gemini' }[aiProvider()]} key saved — click Test to check it`);
  },
  'ai-model-save': () => { const m = formValues($('#aiForm')).model; aiSetOpenAIModel(m); rerender(); toast(`OpenAI model set to ${aiOpenAIModel()}`); },
  'ai-key-remove': () => confirmDialog('Remove the saved API key from this browser?', () => { aiSetKey(''); aiSetOpenAIModel(''); localStorage.removeItem(GEMINI_MODEL_STORE); rerender(); toast('API key removed'); }, 'Remove'),
  'ai-key-test': el => { const old = el.innerHTML; el.disabled = true; el.innerHTML = '<span class="spin"></span> Testing…'; aiTestKey().then(() => toast('AI connected successfully')).catch(e => toast(e.message, 'err')).finally(() => { el.disabled = false; el.innerHTML = old; }); },
  'letterhead-reset': () => { D().settings.letterhead = null; D().settings.letterheadRatio = null; Store.save(); rerender(); toast('Default letterhead restored'); },
  'backup': () => { downloadBlob(JSON.stringify(D(), null, 2), `iqac_portal_backup_${today()}.json`, 'application/json'); toast('Backup exported'); },
  'reset-data': () => confirmDialog('Clear ALL portal data and start empty? This cannot be undone — export a backup first.', () => { Store.reset(); state.selected.clear(); state.mom = null; shellMounted = false; route(); toast('All data cleared'); }, 'Clear'),
};
Object.assign(Actions, MomActions, EventActions, CourseFileActions);

const InputHandlers = {
  'sop-search': v => { state.sopSearch = v; },
  'rec-search': v => { state.recSearch = v; },
  'school-search': v => { state.schoolSearch = v; },
  'nf-search': v => { state.nfSearch = v; },
  'repo-search': v => { state.repoSearch = v; },
  'user-search': v => { state.userSearch = v; },
  'version-search': v => { state.versionSearch = v; },
};
const ChangeHandlers = {
  'staff-dept': el => { state.staffDept = el.value; rerender(); },
  'rt-assign': el => { const t = D().settings.reportTypes.find(r => r.id === el.dataset.id); if (!t) return; t.assignee = el.value; Store.save(); toast(`${t.name} assigned to ${userName(el.value)}`); rerender(); },
  'ay': el => { D().settings.ay = el.value; Store.save(); toast(`Academic year set to ${el.value}`); },
  'sop-status': el => { state.sopStatus = el.value; rerender(); },
  'dept-filter': el => { state.deptFilter = el.value; rerender(); },
  'sel-all': el => { filteredSops().forEach(s => el.checked ? state.selected.add(s.id) : state.selected.delete(s.id)); rerender(); },
  'sel-row': el => { el.checked ? state.selected.add(el.dataset.id) : state.selected.delete(el.dataset.id); rerender(); },
  'letterhead': async el => {
    const f = el.files[0]; if (!f) return;
    if (!/^image\/(png|jpe?g)$/.test(f.type)) return toast('Please choose a PNG or JPG image', 'err');
    if (f.size > 1024 * 1024) return toast('Image must be under 1 MB', 'err');
    const data = await readFile(f);
    const img = new Image();
    img.onload = () => { D().settings.letterhead = data; D().settings.letterheadRatio = img.width / img.height; if (Store.save()) { rerender(); toast('Letterhead updated'); } };
    img.src = data;
  },
  'restore': async el => {
    const f = el.files[0]; if (!f) return;
    try { const data = JSON.parse(await f.text()); if (!data.sops || !data.metrics) throw 0; Store.data = data; Store.save(); Store.load(); shellMounted = false; route(); toast('Backup restored'); }
    catch { toast('Invalid backup file', 'err'); }
  },
};

/* Debounced re-render for search boxes that keeps focus & caret */
let searchTimer;
document.addEventListener('input', e => {
  const key = e.target.dataset && e.target.dataset.input;
  if (!key || !InputHandlers[key]) return;
  InputHandlers[key](e.target.value);
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    const pos = e.target.selectionStart;
    rerender();
    const again = $(`[data-input="${key}"]`);
    if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch { } }
  }, 220);
});
document.addEventListener('change', e => {
  const key = e.target.dataset && e.target.dataset.change;
  if (key && ChangeHandlers[key]) ChangeHandlers[key](e.target);
});
document.addEventListener('click', e => {
  if (!e.target.closest('.dropdown')) closeMenus();
  if (!e.target.closest('.gsearch')) { const r = $('#sresults'); if (r) r.classList.add('hidden'); }
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const fn = Actions[el.dataset.action];
  if (!fn) return;
  if (el.tagName === 'A' || el.tagName === 'BUTTON') e.preventDefault();
  fn(el, e);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); closeMenus(); } });
window.addEventListener('hashchange', route);

/* Boot */
Store.load();
route();
/* data other people saved arrives while this page is open: redraw — unless the user is typing or editing a document */
Cloud.onRemote = () => {
  if (!Session.get() || typeof rerender !== 'function') return;
  const ae = document.activeElement, typing = ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName);
  if (!typing && !/^#\/(coursefile|event|mom)/.test(location.hash)) rerender();
};
if (Session.get()) Cloud.pull().then(changed => { if (changed) rerender(); });
aiCheckServer().then(ok => { if (ok && Session.get() && /^#\/(mom|event|settings)/.test(location.hash)) rerender(); });
