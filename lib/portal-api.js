/* Server-side API shared by the local server (server.js) and Vercel functions (api/).
   - /api/auth/info, /api/auth/login : portal password check (PORTAL_PASSWORD)
   - /api/db/status, /api/db/data    : Supabase storage (SUPABASE_URL, SUPABASE_KEY)
   - /api/openai/chat                : forwards AI requests to OpenAI
   Settings come from environment variables (Vercel dashboard) or the .env file. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/* ---------- .env ---------- */
(function loadEnv() {
  try {
    for (const line of fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && !line.trim().startsWith('#') && !(m[1] in process.env)) process.env[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, '');
    }
  } catch { /* no .env file (normal on Vercel) */ }
})();

const ON_VERCEL = !!process.env.VERCEL;
const SB_TABLE = process.env.SUPABASE_TABLE || 'portal_data';
const SB_URL = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
const SB_KEY = (process.env.SUPABASE_KEY || '').trim();
const PASSWORD = process.env.PORTAL_PASSWORD || '';
/* the one account that may change the department's master time table (everyone else only reads and selects from it) */
const MASTER_EMAIL = (process.env.MASTER_TT_EMAIL || 'rixa@rathinam.in').trim().toLowerCase();
/* TEST MODE: PORTAL_AUTH_OFF=1 lets any password log in and skips the token check. Never leave it on for real data. */
const AUTH_OFF = /^(1|true|yes|on)$/i.test((process.env.PORTAL_AUTH_OFF || '').trim());
/* Shared ChatGPT key: when set, everyone logged in to the portal can use AI without their own key */
const OPENAI_KEY = (process.env.OPENAI_API_KEY || '').trim();
const OPENAI_MODEL = (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
const sbReady = () => !!(SB_URL && SB_KEY);

/* ---------- helpers ---------- */
function sendJSON(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
async function readBody(req) {
  if (req.body !== undefined && req.body !== null) return typeof req.body === 'string' ? req.body : Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8');
}

/* ---------- portal password + signed token ---------- */
const TOKEN_DAYS = 7;
const secret = () => crypto.createHash('sha256').update('iqac-portal|' + PASSWORD + '|' + SB_KEY).digest();
function makeToken(email) {
  const payload = Buffer.from(JSON.stringify({ e: email, x: Date.now() + TOKEN_DAYS * 864e5 })).toString('base64url');
  return payload + '.' + crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
}
function tokenEmail(tok) { try { return tokenOK(tok) ? String(JSON.parse(Buffer.from(tok.split('.')[0], 'base64url').toString()).e || '').trim().toLowerCase() : ''; } catch { return ''; } }
function tokenOK(tok) {
  if (!tok || !tok.includes('.')) return false;
  const [payload, sig] = tok.split('.');
  const good = crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return false;
  try { return JSON.parse(Buffer.from(payload, 'base64url').toString()).x > Date.now(); } catch { return false; }
}
/* Password required when PORTAL_PASSWORD is set. On Vercel (public internet)
   data access is refused until it is set. */
function authState(req) {
  if (AUTH_OFF) return { ok: true };
  if (!PASSWORD) return ON_VERCEL ? { ok: false, code: 503, error: 'PORTAL_PASSWORD is not set in Vercel → Settings → Environment Variables.' } : { ok: true };
  return tokenOK(req.headers['x-portal-token']) ? { ok: true } : { ok: false, code: 401, error: 'Please log in again.' };
}

async function handleAuth(req, res, urlPath) {
  if (urlPath === '/api/auth/info') return sendJSON(res, 200, { required: !!PASSWORD || ON_VERCEL || AUTH_OFF, configured: !!PASSWORD || AUTH_OFF, testMode: AUTH_OFF });
  if (urlPath === '/api/auth/login' && req.method === 'POST') {
    if (AUTH_OFF) return sendJSON(res, 200, { ok: true, token: makeToken(String(JSON.parse(await readBody(req).catch(() => '{}') || '{}').email || '')) });
    if (!PASSWORD) return ON_VERCEL ? sendJSON(res, 503, { ok: false, error: 'Portal password not set up. Add PORTAL_PASSWORD in Vercel → Settings → Environment Variables, then redeploy.' }) : sendJSON(res, 200, { ok: true, token: '' });
    let b = {}; try { b = JSON.parse(await readBody(req) || '{}'); } catch { /* bad body */ }
    const given = Buffer.from(String(b.password || '')), want = Buffer.from(PASSWORD);
    const ok = given.length === want.length && crypto.timingSafeEqual(given, want);
    if (!ok) { await new Promise(r => setTimeout(r, 600)); return sendJSON(res, 401, { ok: false, error: 'Wrong password.' }); }
    return sendJSON(res, 200, { ok: true, token: makeToken(String(b.email || '')) });
  }
  return sendJSON(res, 404, { error: 'Not found' });
}

/* ---------- Supabase ---------- */
async function sb(method, query, body, prefer) {
  const headers = { apikey: SB_KEY, 'Content-Type': 'application/json' };
  if (SB_KEY.startsWith('eyJ')) headers.Authorization = 'Bearer ' + SB_KEY;   // legacy JWT keys
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(`${SB_URL}/rest/v1/${SB_TABLE}${query}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!r.ok) { const e = new Error((data && (data.message || data.msg || data.hint)) || ('HTTP ' + r.status)); e.status = r.status; e.code = data && data.code; throw e; }
  return data;
}
function sbHint(e) {
  if (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|schema cache/i.test(e.message)) return 'Table "' + SB_TABLE + '" not found. Run supabase/schema.sql in the Supabase SQL Editor.';
  if (e.status === 401 || e.status === 403) return 'Supabase rejected the key. Use the secret (service_role) key as SUPABASE_KEY.';
  return e.message;
}

async function handleDB(req, res, urlPath) {
  if (!sbReady()) return sendJSON(res, 200, { configured: false });
  const auth = authState(req);
  if (!auth.ok) return sendJSON(res, auth.code, { configured: true, ok: false, auth: true, error: auth.error });
  try {
    if (req.method === 'GET' && urlPath === '/api/db/status') { await sb('GET', '?select=key&limit=1'); return sendJSON(res, 200, { configured: true, ok: true }); }
    if (req.method === 'GET' && urlPath === '/api/db/data') {
      const q = new URL(req.url || '/', 'http://x').searchParams;
      /* ?meta=1 → only each row's last-changed time; ?keys=a,b → only those rows (keeps every response small) */
      if (q.get('meta')) { const rows = await sb('GET', '?select=key,updated_at'), meta = {}; rows.forEach(r => { meta[r.key] = r.updated_at; }); return sendJSON(res, 200, { configured: true, ok: true, meta }); }
      const want = (q.get('keys') || '').split(',').filter(k => /^[A-Za-z0-9_]{1,80}$/.test(k));
      if (want.length) {
        const rows = await sb('GET', '?select=key,value,updated_at&key=in.(' + want.join(',') + ')'), data = {};
        rows.forEach(r => { data[r.key] = r.value; });
        return sendJSON(res, 200, { configured: true, ok: true, data, updated: null });
      }
      const rows = await sb('GET', '?select=key,value,updated_at');
      const data = {}; let updated = null;
      for (const r of rows) { data[r.key] = r.value; if (!updated || r.updated_at > updated) updated = r.updated_at; }
      return sendJSON(res, 200, { configured: true, ok: true, data: rows.length ? data : null, updated });
    }
    if (req.method === 'PUT' && urlPath === '/api/db/data') {
      const parts = JSON.parse(await readBody(req) || '{}');
      if (Object.prototype.hasOwnProperty.call(parts, 'masterTT') && tokenEmail(req.headers['x-portal-token']) !== MASTER_EMAIL) return sendJSON(res, 403, { configured: true, ok: false, error: 'Only ' + MASTER_EMAIL + ' can change the master time table.' });
      const now = new Date().toISOString();
      const rows = Object.keys(parts).filter(key => parts[key] !== null && parts[key] !== undefined).map(key => ({ key, value: parts[key], updated_at: now }));
      const gone = Object.keys(parts).filter(key => (parts[key] === null || parts[key] === undefined) && /^[A-Za-z0-9_]{1,80}$/.test(key));   /* deleted sections (e.g. the files of a deleted course file) */
      if (rows.length) await sb('POST', '?on_conflict=key', rows, 'resolution=merge-duplicates,return=minimal');
      if (gone.length) await sb('DELETE', '?key=in.(' + gone.join(',') + ')');
      return sendJSON(res, 200, { configured: true, ok: true, saved: rows.length, updated: now });
    }
    return sendJSON(res, 404, { error: 'Not found' });
  } catch (e) { return sendJSON(res, 502, { configured: true, ok: false, error: sbHint(e) }); }
}

/* ---------- Files (Supabase Storage): big uploads go browser → Supabase directly with a signed URL ---------- */
const BUCKET = 'course-files';
let bucketReady = false;
async function sbStore(method, p, body) {
  const headers = { apikey: SB_KEY, 'Content-Type': 'application/json' };
  if (SB_KEY.startsWith('eyJ')) headers.Authorization = 'Bearer ' + SB_KEY;
  const r = await fetch(SB_URL + '/storage/v1' + p, { method, headers, body: body ? JSON.stringify(body) : method === 'POST' ? '{}' : undefined });
  const text = await r.text(); let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!r.ok) { const e = new Error((data && (data.message || data.error)) || ('HTTP ' + r.status)); e.status = r.status; throw e; }
  return data;
}
const storeUrl = u => /^https?:/.test(u) ? u : SB_URL + (u.startsWith('/storage/v1') ? '' : '/storage/v1') + u;
async function handleFiles(req, res) {
  if (!sbReady()) return sendJSON(res, 200, { configured: false });
  if (req.method !== 'POST') return sendJSON(res, 405, { error: 'POST only' });
  const auth = authState(req);
  if (!auth.ok) return sendJSON(res, auth.code, { configured: true, ok: false, auth: true, error: auth.error });
  let b = {}; try { b = JSON.parse(await readBody(req) || '{}'); } catch { /* bad body */ }
  const okPath = p => typeof p === 'string' && /^[A-Za-z0-9_.-]{1,200}$/.test(p) && !p.includes('..');
  try {
    if (b.op === 'sign') {
      if (!bucketReady) {
        try { await sbStore('POST', '/bucket', { id: BUCKET, name: BUCKET, public: false, file_size_limit: 52428800 }); } catch (e) { if (!/exist|duplicate/i.test(e.message) && e.status !== 409) throw e; }
        bucketReady = true;
      }
      const name = String(b.name || 'file').replace(/[^A-Za-z0-9.]+/g, '_').replace(/^_+|_+$/g, '').slice(-80) || 'file';
      const path = Date.now().toString(36) + crypto.randomBytes(3).toString('hex') + '_' + name;
      const j = await sbStore('POST', '/object/upload/sign/' + BUCKET + '/' + path);
      return sendJSON(res, 200, { configured: true, ok: true, path, url: storeUrl(j.url) });
    }
    if (b.op === 'get' && okPath(b.path)) {
      const j = await sbStore('POST', '/object/sign/' + BUCKET + '/' + b.path, { expiresIn: 3600 });
      return sendJSON(res, 200, { configured: true, ok: true, url: storeUrl(j.signedURL || j.signedUrl) });
    }
    if (b.op === 'del' && Array.isArray(b.paths)) {
      const paths = b.paths.filter(okPath);
      if (paths.length) await sbStore('DELETE', '/object/' + BUCKET, { prefixes: paths });
      return sendJSON(res, 200, { configured: true, ok: true, deleted: paths.length });
    }
    return sendJSON(res, 400, { ok: false, error: 'Bad request' });
  } catch (e) { return sendJSON(res, 502, { configured: true, ok: false, error: sbHint(e) }); }
}

/* ---------- OpenAI proxy ---------- */
function handleAIInfo(req, res) { return Promise.resolve(sendJSON(res, 200, { server: !!OPENAI_KEY, model: OPENAI_KEY ? OPENAI_MODEL : '' })); }

async function handleOpenAI(req, res) {
  if (req.method !== 'POST') return sendJSON(res, 405, { error: { message: 'POST only' } });
  const auth = authState(req);
  if (!auth.ok) return sendJSON(res, auth.code, { error: { code: 'portal_auth', message: auth.error } });
  // A personal key from the browser wins; otherwise use the shared server key with the server's model.
  const own = /^Bearer\s+sk-/.test(req.headers.authorization || '');
  if (!own && !OPENAI_KEY) return sendJSON(res, 400, { error: { code: 'no_key', message: 'ChatGPT is not set up. Add OPENAI_API_KEY on the server, or your own key in Settings → AI Assistant.' } });
  let body = await readBody(req);
  if (!own) { try { const b = JSON.parse(body || '{}'); b.model = OPENAI_MODEL; body = JSON.stringify(b); } catch { return sendJSON(res, 400, { error: { message: 'Bad request' } }); } }
  try {
    const up = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: own ? req.headers.authorization : 'Bearer ' + OPENAI_KEY },
      body,
    });
    res.statusCode = up.status;
    for (const h of ['retry-after', 'retry-after-ms', 'x-ratelimit-reset-requests', 'x-ratelimit-reset-tokens']) { const v = up.headers.get(h); if (v) res.setHeader(h, v); }
    res.setHeader('Content-Type', up.headers.get('content-type') || 'application/json');
    res.end(Buffer.from(await up.arrayBuffer()));
  } catch {
    sendJSON(res, 502, { error: { code: 'proxy_unreachable', message: 'Could not reach api.openai.com' } });
  }
}

/* Route an /api/* request. Returns the handler's promise, or null if the path is not an API path. */
function handleApi(req, res, urlPath) {
  const p = urlPath.startsWith('/api/auth/') ? handleAuth(req, res, urlPath)
    : urlPath.startsWith('/api/db/') ? handleDB(req, res, urlPath)
    : urlPath === '/api/files' ? handleFiles(req, res)
    : urlPath === '/api/openai/chat' ? handleOpenAI(req, res)
    : urlPath === '/api/ai/info' ? handleAIInfo(req, res) : null;
  return p && p.catch(e => { console.error(e); if (!res.headersSent) sendJSON(res, 500, { error: 'Server error' }); });
}
/* Vercel function for one fixed path */
const vercelRoute = urlPath => (req, res) => handleApi(req, res, urlPath);

function startupReport() {
  const lines = [];
  if (!sbReady()) lines.push('Database: Supabase not set up (add SUPABASE_URL and SUPABASE_KEY to .env). Data stays in this browser only.');
  lines.push(OPENAI_KEY ? 'AI: ChatGPT is ON for everyone (OPENAI_API_KEY, model ' + OPENAI_MODEL + ').' : 'AI: no shared ChatGPT key (add OPENAI_API_KEY to .env to turn it on for everyone).');
  lines.push(PASSWORD ? 'Login: portal password is ON (PORTAL_PASSWORD).' : 'Login: no portal password set (fine on this computer; required on Vercel).');
  return { lines, check: sbReady() ? sb('GET', '?select=key&limit=1').then(() => 'Database: connected to Supabase (' + SB_URL + ', table ' + SB_TABLE + ')', e => 'Database ERROR: ' + sbHint(e)) : null };
}

module.exports = { handleApi, vercelRoute, startupReport };
