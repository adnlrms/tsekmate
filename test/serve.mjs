// node test/serve.mjs [port] : serves docs/ and a stand-in division server at /gas for tests
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path'; import { makeServer } from './gas-mock.mjs';
const G = makeServer(), T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
http.createServer(async (q, r) => {
  const p = new URL(q.url, 'http://x').pathname; if (p === '/gas-code') return r.end(G.setupCode || '');
  if (p === '/gas') { let b = ''; for await (const c of q) b += c; r.setHeader('Access-Control-Allow-Origin', '*'); r.setHeader('Content-Type', 'application/json'); return r.end(JSON.stringify(G.post(b))); }
  try { const f = join(new URL('../docs', import.meta.url).pathname, normalize(p.endsWith('/') ? p + 'index.html' : p)); r.setHeader('Content-Type', T[extname(f)] || 'application/octet-stream'); r.setHeader('Cache-Control', 'no-store'); r.end(await readFile(f)); } catch { r.statusCode = 404; r.end('not found'); }
}).listen(+process.argv[2] || 8123, '127.0.0.1');
