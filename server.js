/* Local web server for the IQAC & NAAC Portal.
   Serves this folder at http://localhost:8080 (next free port if busy),
   opens the browser, and runs the same /api routes as the Vercel deployment
   (lib/portal-api.js): Supabase storage, portal password, OpenAI proxy. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { handleApi, startupReport } = require('./lib/portal-api');

const ROOT = __dirname;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
};
const PRIVATE = /^\/(node_modules|lib|api|scripts|supabase)\/|^\/(package(-lock)?\.json|server\.js)$/;

const server = http.createServer((req, res) => {
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { res.writeHead(400); return res.end('Bad request'); }
  if (urlPath.startsWith('/api/')) {
    if (handleApi(req, res, urlPath)) return;
    res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end('{"error":"Not found"}');
  }
  if (urlPath === '/') urlPath = '/index.html';
  const file = path.normalize(path.join(ROOT, urlPath));
  if (PRIVATE.test(urlPath) || !file.startsWith(ROOT + path.sep) || path.basename(file).startsWith('.')) { res.writeHead(403); return res.end('Forbidden'); }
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
    const rep = startupReport();
    rep.lines.forEach(l => console.log(l));
    if (rep.check) rep.check.then(l => console.log(l));
    if (!process.argv.includes('--no-open')) {
      const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
      exec(cmd);
    }
  });
}
listen(Number(process.env.PORT) || 8080, 10);
