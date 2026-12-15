/* Local web server for the IQAC & NAAC Portal.
   Serves this folder at http://localhost:8080 (next free port if busy)
   and opens the browser. Needed for AI features: OpenAI does not accept
   requests from pages opened directly as file:// */
const http = require('http');
const fs = require('fs');
const path = require('path');
const https = require('https');
const { exec } = require('child_process');

/* ---------- .env (SUPABASE_URL, SUPABASE_KEY) ---------- */
function loadEnv() {
  try {
    for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && !line.trim().startsWith('#') && !(m[1] in process.env)) process.env[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, '');
    }
  } catch { /* no .env file */ }
}
loadEnv();

/* ---------- Supabase (REST) ---------- */
const SB_TABLE = process.env.SUPABASE_TABLE || 'portal_data';
const SB_URL = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
const SB_KEY = (process.env.SUPABASE_KEY || '').trim();
const sbReady = () => !!(SB_URL && SB_KEY);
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
  if (e.status === 401 || e.status === 403) return 'Supabase rejected the key. Put the secret (service_role) key in .env as SUPABASE_KEY.';
  return e.message;
}
function sendJSON(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); }
function readBody(req) { return new Promise((ok, bad) => { const c = []; req.on('data', d => c.push(d)); req.on('end', () => ok(Buffer.concat(c).toString('utf8'))); req.on('error', bad); }); }

async function handleDB(req, res, urlPath) {
  if (!sbReady()) return sendJSON(res, 200, { configured: false });
  try {
    if (req.method === 'GET' && urlPath === '/api/db/status') { await sb('GET', '?select=key&limit=1'); return sendJSON(res, 200, { configured: true, ok: true }); }
    if (req.method === 'GET' && urlPath === '/api/db/data') {
      const rows = await sb('GET', '?select=key,value,updated_at');
      const data = {}; let updated = null;
      for (const r of rows) { data[r.key] = r.value; if (!updated || r.updated_at > updated) updated = r.updated_at; }
      return sendJSON(res, 200, { configured: true, ok: true, data: rows.length ? data : null, updated });
    }
    if (req.method === 'PUT' && urlPath === '/api/db/data') {
      const parts = JSON.parse(await readBody(req) || '{}');
      const now = new Date().toISOString();
      const rows = Object.keys(parts).map(key => ({ key, value: parts[key], updated_at: now }));
      if (rows.length) await sb('POST', '?on_conflict=key', rows, 'resolution=merge-duplicates,return=minimal');
      return sendJSON(res, 200, { configured: true, ok: true, saved: rows.length, updated: now });
    }
    if (req.method === 'DELETE' && urlPath === '/api/db/data') { await sb('DELETE', '?key=neq.__none__', null, 'return=minimal'); return sendJSON(res, 200, { configured: true, ok: true }); }
    return sendJSON(res, 404, { error: 'Not found' });
  } catch (e) { return sendJSON(res, 502, { configured: true, ok: false, error: sbHint(e) }); }
}

const ROOT = __dirname;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
};

/* Forward AI requests to OpenAI (browsers block direct calls from local pages) */
function proxyOpenAI(req, res) {
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    const body = Buffer.concat(chunks);
    const up = https.request({
      hostname: 'api.openai.com', path: '/v1/chat/completions', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': body.length, Authorization: req.headers.authorization || '' },
    }, upRes => {
      res.writeHead(upRes.statusCode, { 'Content-Type': upRes.headers['content-type'] || 'application/json' });
      upRes.pipe(res);
    });
    up.on('error', () => { res.writeHead(502, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: { code: 'proxy_unreachable', message: 'Could not reach api.openai.com' } })); });
    up.end(body);
  });
}

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/openai/chat') return proxyOpenAI(req, res);
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { res.writeHead(400); return res.end('Bad request'); }
  if (urlPath.startsWith('/api/db/')) return handleDB(req, res, urlPath);
  if (urlPath.startsWith('/node_modules/') || urlPath.startsWith('/supabase/') || /^\/package(-lock)?\.json$/.test(urlPath) || urlPath === '/server.js') { res.writeHead(403); return res.end('Forbidden'); }
  if (urlPath === '/') urlPath = '/index.html';
  const file = path.normalize(path.join(ROOT, urlPath));
  if (!file.startsWith(ROOT + path.sep) || path.basename(file).startsWith('.')) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

function listen(port, triesLeft) {
  server.once('error', err => {
    if (err.code === 'EADDRINUSE' && triesLeft > 0) return listen(port + 1, triesLeft - 1);
    console.error('Could not start the server:', err.message); process.exit(1);
  });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://localhost:${port}/`;
    console.log(`IQAC & NAAC Portal is running at ${url}`);
    console.log('Keep this window open while using the portal. Close it to stop.');
    if (!sbReady()) console.log('Database: Supabase not set up (add SUPABASE_URL and SUPABASE_KEY to .env). Data stays in this browser only.');
    else sb('GET', '?select=key&limit=1').then(() => console.log('Database: connected to Supabase (' + SB_URL + ', table ' + SB_TABLE + ')'), e => console.log('Database ERROR: ' + sbHint(e)));
    if (!process.argv.includes('--no-open')) {
      const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
      exec(cmd);
    }
  });
}
listen(Number(process.env.PORT) || 8080, 10);
