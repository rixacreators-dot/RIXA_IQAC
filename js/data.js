/* ==========================================================
   Data layer — empty initial data + localStorage persistence
   ========================================================== */
const STORE_KEY = 'iqac_portal_v2';
const SESSION_KEY = 'iqac_portal_session_v2';

const INSTITUTION = {
  name: 'RATHINAM GLOBAL',
  sub: '(DEEMED TO BE UNIVERSITY)',
  portal: 'IQAC & NAAC Accreditation Portal',
};

const DEFAULTS = {
  institution: 'Rathinam Global (Deemed to be University)',
  school: 'School of Fashion Design, Media and Performing Arts',
  department: 'Department of Visual Communication',
  departments: ['Department of Visual Communication', 'IQAC Cell'],
  signatories: ['HOD', 'Dean', 'REGISTRAR'],
  admin: { name: 'Vignesh M', email: 'vignesh.viscom@rathinam.in', role: 'Administrator', designation: 'IQAC Coordinator' },
};

const ACADEMIC_YEARS = ['AY 2026 – 2027', 'AY 2025 – 2026', 'AY 2024 – 2025', 'AY 2023 – 2024'];

/* Departments list is editable in Settings; populated from the store on load */
let DEPARTMENTS = [...DEFAULTS.departments];

const SOP_CATEGORIES = [
  { id: 'iqac', name: 'IQAC – SOPs' },
  { id: 'naac', name: 'NAAC – SOPs' },
  { id: 'nba', name: 'NBA – SOPs' },
  { id: 'academic', name: 'Academic Processes' },
  { id: 'admin', name: 'Administrative Processes' },
  { id: 'dept', name: 'Departmental SOPs' },
  { id: 'other', name: 'Other SOPs' },
];

const SOP_STATUSES = ['Draft', 'Under Review', 'Active', 'Archived'];
const APPROVAL_STAGES = ['Prepared', 'HoD Review', 'IQAC Review', 'Approved'];

const CRITERIA = [
  { id: 1, roman: 'I', name: 'Curricular Aspects', icon: 'book' },
  { id: 2, roman: 'II', name: 'Teaching-Learning & Evaluation', icon: 'graduation' },
  { id: 3, roman: 'III', name: 'Research, Innovations & Extension', icon: 'flask' },
  { id: 4, roman: 'IV', name: 'Infrastructure & Learning Resources', icon: 'landmark' },
  { id: 5, roman: 'V', name: 'Student Support & Progression', icon: 'users' },
  { id: 6, roman: 'VI', name: 'Governance, Leadership & Management', icon: 'settings' },
  { id: 7, roman: 'VII', name: 'Institutional Values & Best Practices', icon: 'leaf' },
];

/* NAAC metric framework (definitions only — progress starts at 0) */
const METRIC_DEFS = {
  1: [['1.1.1', 'Curriculum design & relevance to local, national, global needs'], ['1.2.1', 'Programmes with CBCS / elective course system'], ['1.2.2', 'Add-on / certificate programmes offered'], ['1.3.1', 'Integration of cross-cutting issues in curriculum'], ['1.3.2', 'Experiential learning through projects / internships'], ['1.4.1', 'Structured feedback on curriculum from stakeholders']],
  2: [['2.1.1', 'Enrolment percentage'], ['2.1.2', 'Seats filled against reserved categories'], ['2.2.1', 'Assessment of learning levels; programmes for slow & advanced learners'], ['2.3.1', 'Student-centric methods & experiential learning'], ['2.4.1', 'Full-time teachers against sanctioned posts'], ['2.5.1', 'Transparent & robust internal assessment'], ['2.6.1', 'Programme & course outcomes stated and communicated']],
  3: [['3.1.1', 'Grants received for research projects'], ['3.2.1', 'Ecosystem for innovation & incubation'], ['3.3.1', 'Research papers in UGC-CARE journals'], ['3.3.2', 'Books & chapters in edited volumes'], ['3.4.1', 'Extension activities in neighbourhood community'], ['3.5.1', 'Collaborations / MoUs for faculty & student exchange']],
  4: [['4.1.1', 'Adequate infrastructure for teaching-learning'], ['4.1.2', 'Expenditure on infrastructure augmentation'], ['4.2.1', 'Library automated with ILMS'], ['4.3.1', 'IT facilities including Wi-Fi updated'], ['4.4.1', 'Expenditure on maintenance of physical facilities']],
  5: [['5.1.1', 'Scholarships & freeships provided'], ['5.1.3', 'Capacity building & skills enhancement initiatives'], ['5.2.1', 'Placement of outgoing students'], ['5.2.2', 'Students progressing to higher education'], ['5.3.1', 'Awards / medals for sports & cultural activities'], ['5.4.1', 'Alumni association contribution']],
  6: [['6.1.1', 'Governance reflective of vision & mission'], ['6.2.1', 'Institutional perspective plan deployed'], ['6.3.1', 'Welfare measures for teaching & non-teaching staff'], ['6.3.3', 'Professional development programmes for staff'], ['6.4.1', 'Strategies for mobilisation & optimal use of funds'], ['6.5.1', 'IQAC contribution to institutionalising quality assurance']],
  7: [['7.1.1', 'Measures for promotion of gender equity'], ['7.1.2', 'Facilities for alternate sources of energy'], ['7.1.3', 'Waste management facilities'], ['7.1.4', 'Water conservation facilities'], ['7.2.1', 'Two best practices successfully implemented'], ['7.3.1', 'Institutional distinctiveness']],
};

/* IQAC modules — a generic record engine drives all of them */
const IQAC_MODULES = [
  { id: 'meetings', name: 'IQAC Meetings', icon: 'users', color: 'var(--blue)', desc: 'Schedule meetings, agenda & minutes',
    fields: [['title', 'Meeting Title', 'text'], ['date', 'Date', 'date'], ['venue', 'Venue', 'text'], ['agenda', 'Agenda', 'textarea'], ['minutes', 'Minutes / Resolutions', 'textarea'], ['status', 'Status', 'select:Scheduled,Completed,Postponed']],
    columns: ['title', 'date', 'venue', 'status'] },
  { id: 'atr', name: 'Action Taken Report (ATR)', icon: 'clipboardCheck', color: 'var(--green)', desc: 'Track resolutions and actions taken',
    fields: [['title', 'Action Item', 'text'], ['owner', 'Responsible', 'text'], ['due', 'Due Date', 'date'], ['remarks', 'Action Taken / Remarks', 'textarea'], ['status', 'Status', 'select:Open,In Progress,Completed']],
    columns: ['title', 'owner', 'due', 'status'] },
  { id: 'initiatives', name: 'Quality Initiatives', icon: 'lightbulb', color: 'var(--amber)', desc: 'Quality improvement initiatives',
    fields: [['title', 'Initiative', 'text'], ['dept', 'Department', 'dept'], ['date', 'Start Date', 'date'], ['outcome', 'Expected Outcome', 'textarea'], ['status', 'Status', 'select:Planned,In Progress,Completed']],
    columns: ['title', 'dept', 'date', 'status'] },
  { id: 'audit', name: 'Academic Audit', icon: 'barChart', color: 'var(--blue)', desc: 'Internal & external academic audits',
    fields: [['title', 'Audit', 'text'], ['dept', 'Department', 'dept'], ['date', 'Audit Date', 'date'], ['score', 'Score (%)', 'number'], ['findings', 'Key Findings', 'textarea'], ['status', 'Status', 'select:Scheduled,Completed,Report Pending']],
    columns: ['title', 'dept', 'date', 'score', 'status'] },
  { id: 'feedback', name: 'Feedback & Analysis', icon: 'message', color: 'var(--blue)', desc: 'Stakeholder feedback & ATR',
    fields: [['title', 'Feedback Survey', 'text'], ['stakeholder', 'Stakeholder', 'select:Students,Teachers,Alumni,Employers,Parents'], ['date', 'Collected On', 'date'], ['responses', 'Responses', 'number'], ['analysis', 'Analysis Summary', 'textarea'], ['status', 'Status', 'select:Collecting,Analysed,ATR Published']],
    columns: ['title', 'stakeholder', 'responses', 'status'] },
  { id: 'practices', name: 'Best Practices', icon: 'star', color: 'var(--amber)', desc: 'Document institutional best practices',
    fields: [['title', 'Practice Title', 'text'], ['objective', 'Objectives', 'textarea'], ['evidence', 'Evidence of Success', 'textarea'], ['year', 'Year', 'text'], ['status', 'Status', 'select:Draft,Documented,Published']],
    columns: ['title', 'year', 'status'] },
  { id: 'distinct', name: 'Institutional Distinctiveness', icon: 'trophy', color: 'var(--text-2)', desc: 'Area distinctive to institution',
    fields: [['title', 'Area of Distinctiveness', 'text'], ['description', 'Description', 'textarea'], ['year', 'Year', 'text'], ['status', 'Status', 'select:Draft,Final']],
    columns: ['title', 'year', 'status'] },
  { id: 'annual', name: 'Annual Report', icon: 'file', color: 'var(--blue)', desc: 'IQAC annual reports',
    fields: [['title', 'Report Title', 'text'], ['year', 'Academic Year', 'text'], ['date', 'Submitted On', 'date'], ['summary', 'Summary', 'textarea'], ['status', 'Status', 'select:Draft,Submitted,Approved']],
    columns: ['title', 'year', 'date', 'status'] },
];

function sopContent(title) {
  const subject = title.replace(/\s*–\s*SOP$/i, '');
  return {
    purpose: `To establish a standard, documented procedure for ${subject.toLowerCase()} ensuring consistency, transparency and continuous quality improvement in line with IQAC / NAAC guidelines.`,
    scope: `Applicable to all departments, teaching and non-teaching staff, and stakeholders involved in ${subject.toLowerCase()} across the university.`,
    responsibilities: 'IQAC Coordinator – overall monitoring\nHeads of Department – implementation at department level\nCriterion Coordinators – data & evidence collection\nFaculty Members – execution and reporting',
    procedure: `Initiate the process and circulate the plan to all stakeholders\nCollect required inputs / data in prescribed formats\nReview inputs at department level and consolidate\nSubmit consolidated report to IQAC for verification\nIQAC reviews, records observations and recommends actions\nDocument outcomes and upload evidence to the Data Repository\nReview effectiveness annually and update this SOP`,
    records: 'Minutes, attendance sheets, reports, evidence files, and approval records.',
  };
}

/* Fresh, empty data set — only the administrator account exists */
function buildSeed() {
  const metrics = {};
  for (const c of CRITERIA) metrics[c.id] = METRIC_DEFS[c.id].map(([code, name]) => ({ code, name, progress: 0, owner: '', evidence: [] }));
  const records = {};
  IQAC_MODULES.forEach(m => { records[m.id] = []; });
  return {
    sops: [], metrics, records, moms: [],
    users: [{ id: 'u1', ...DEFAULTS.admin, dept: DEFAULTS.department, status: 'Active' }],
    repo: [], nba: [], aqar: [], notifications: [],
    settings: {
      ay: 'AY 2025 – 2026', institution: DEFAULTS.institution, school: DEFAULTS.school, department: DEFAULTS.department,
      departments: [...DEFAULTS.departments], signatories: [...DEFAULTS.signatories], letterhead: null,
    },
  };
}

function iso(d) { return d.toISOString().slice(0, 10); }

const Store = {
  data: null,
  load() {
    try { this.data = JSON.parse(localStorage.getItem(STORE_KEY)); } catch { this.data = null; }
    if (!this.data || !this.data.sops) { this.data = buildSeed(); this.save(); }
    return this.normalize();
  },
  normalize() {
    // forward-compatible defaults
    const seed = buildSeed();
    for (const k of Object.keys(seed)) if (this.data[k] == null) this.data[k] = seed[k];
    const s = this.data.settings;
    for (const k of ['school', 'department', 'institution']) if (!s[k]) s[k] = DEFAULTS[k];
    if (!s.departments || !s.departments.length) s.departments = [...DEFAULTS.departments];
    if (!s.signatories) s.signatories = [...DEFAULTS.signatories];
    if (!this.data.moms) this.data.moms = [];
    DEPARTMENTS = s.departments;
    return this.data;
  },
  save(local = false) {
    if (!local) Cloud.schedule();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(this.data)); return true; }
    catch (e) { console.error(e); if (Cloud.status === 'ok') return true; toast('Storage is full — large files could not be saved', 'err'); return false; }
  },
  reset() { this.data = buildSeed(); this.save(); DEPARTMENTS = this.data.settings.departments; },
  uid(prefix = 'x') { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); },
};

/* ---------- Portal password (checked by the server when PORTAL_PASSWORD is set) ---------- */
const TOKEN_KEY = 'iqac_portal_token';
const Auth = {
  required: false,
  token() { return localStorage.getItem(TOKEN_KEY) || ''; },
  headers() { const t = this.token(); return t ? { 'X-Portal-Token': t } : {}; },
  /* Ask the server whether a password is needed (false when opened as file://) */
  async check() {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return (this.required = false);
    try { const j = await (await fetch('/api/auth/info')).json(); this.required = !!j.required; } catch { this.required = false; }
    return this.required;
  },
  async login(email, password) {
    let r, j = null;
    try { r = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }); j = await r.json(); }
    catch { return { ok: false, error: 'Cannot reach the server. Check your internet and try again.' }; }
    if (!j || !j.ok) return { ok: false, error: (j && j.error) || 'Login failed.' };
    if (j.token) localStorage.setItem(TOKEN_KEY, j.token);
    return { ok: true };
  },
  clear() { localStorage.removeItem(TOKEN_KEY); },
};

/* ---------- Cloud sync (Supabase, through the local server's /api/db) ----------
   Each top-level section (sops, moms, users, settings ...) is one row.
   Only sections that changed are uploaded. Works only when the portal is
   opened through the server (npm start / Start Portal.bat), not file://. */
const DIRTY_KEY = 'iqac_portal_dirty';
const Cloud = {
  status: 'off',            // off | connecting | ok | error
  error: '', lastSync: null, synced: {}, timer: null, busy: false, again: false,
  available() { return location.protocol === 'http:' || location.protocol === 'https:'; },
  label() {
    return { off: 'Not connected', connecting: 'Connecting…', ok: 'Connected', error: 'Error' }[this.status];
  },
  async api(method, body) {
    const r = await fetch('/api/db/data', { method, headers: { 'Content-Type': 'application/json', ...Auth.headers() }, body: body ? JSON.stringify(body) : undefined });
    let j = null; try { j = await r.json(); } catch { /* not JSON */ }
    if (!j) throw new Error('Server did not answer (HTTP ' + r.status + '). Start the portal with npm start.');
    if (j.auth && r.status === 401) { Auth.clear(); Session.clear(); if (typeof route === 'function') { location.hash = '#/login'; route(); } }
    return j;
  },
  setStatus(st, err = '') {
    this.status = st; this.error = err;
    document.querySelectorAll('[data-cloud-status]').forEach(el => { el.textContent = this.label() + (err ? ' — ' + err : ''); el.className = 'badge ' + (st === 'ok' ? 'b-green' : st === 'error' ? 'b-red' : 'b-amber'); });
  },
  snapshot() { const o = {}; for (const k of Object.keys(Store.data)) o[k] = JSON.stringify(Store.data[k]); return o; },
  /* Load from Supabase. Returns true if local data was replaced. */
  async pull({ force = false } = {}) {
    if (!this.available()) return false;
    this.setStatus('connecting');
    try {
      const j = await this.api('GET');
      if (!j.configured) { this.setStatus('off'); return false; }
      if (!j.ok) throw new Error(j.error);
      const dirty = localStorage.getItem(DIRTY_KEY) === '1';
      if (!j.data || (dirty && !force)) {          // empty cloud, or unsent local edits: upload local
        this.setStatus('ok'); await this.push(true); return false;
      }
      Store.data = j.data; Store.normalize(); Store.save(true);
      this.synced = this.snapshot(); this.lastSync = j.updated; localStorage.removeItem(DIRTY_KEY);
      this.setStatus('ok'); return true;
    } catch (e) { this.setStatus('error', e.message); return false; }
  },
  schedule() {
    if (!this.available() || this.status === 'off') return;
    localStorage.setItem(DIRTY_KEY, '1');
    clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 700);
  },
  async push(all = false) {
    if (!this.available() || !Store.data) return false;
    if (this.busy) { this.again = true; return false; }
    clearTimeout(this.timer); this.timer = null;
    const snap = this.snapshot(), parts = {};
    for (const k of Object.keys(snap)) if (all || snap[k] !== this.synced[k]) parts[k] = Store.data[k];
    if (!Object.keys(parts).length) { localStorage.removeItem(DIRTY_KEY); return true; }
    this.busy = true;
    try {
      const j = await this.api('PUT', parts);
      if (!j.configured) { this.setStatus('off'); return false; }
      if (!j.ok) throw new Error(j.error);
      for (const k of Object.keys(parts)) this.synced[k] = snap[k];
      this.lastSync = j.updated; localStorage.removeItem(DIRTY_KEY); this.setStatus('ok');
      return true;
    } catch (e) {
      const first = this.status !== 'error'; this.setStatus('error', e.message);
      if (first && typeof toast === 'function') toast('Cloud save failed: ' + e.message, 'err');
      return false;
    } finally {
      this.busy = false;
      if (this.again) { this.again = false; this.push(); }
    }
  },
};
window.addEventListener('beforeunload', e => { if (Cloud.timer || Cloud.busy) { Cloud.push(); e.preventDefault(); e.returnValue = ''; } });

const Session = {
  get() { try { return JSON.parse(localStorage.getItem(SESSION_KEY)) || JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch { return null; } },
  set(user, remember) {
    const s = JSON.stringify(user);
    if (remember) localStorage.setItem(SESSION_KEY, s); else sessionStorage.setItem(SESSION_KEY, s);
  },
  clear() { localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY); Auth.clear(); },
};
