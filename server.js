// Servidor de playbit para Node: archivos estáticos + API (api.js) sobre SQLite. Sin dependencias.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Bad, SCHEMA, createApi, json } from './api.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
// Cabeceras de seguridad: las mismas que usa Cloudflare
const SAFE = Object.fromEntries((await readFile(path.join(ROOT, '_headers'), 'utf8')).split('\n').filter(l => /^\s+\S/.test(l)).map(l => { const i = l.indexOf(':'); return [l.slice(0, i).trim().toLowerCase(), l.slice(i + 1).trim()]; }));

function sqlite(file) {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file), cache = new Map();
  const q = sql => { if (!cache.has(sql)) cache.set(sql, db.prepare(sql)); return cache.get(sql); };
  db.exec('PRAGMA journal_mode = WAL');
  for (const sql of SCHEMA) db.exec(sql);
  return { get: (sql, ...v) => q(sql).get(...v), all: (sql, ...v) => q(sql).all(...v), run: (sql, ...v) => q(sql).run(...v), 
    tx: list => { db.exec('BEGIN'); try { for (const [sql, ...v] of list) q(sql).run(...v); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } }, init() {}, close: () => db.close() };
}

export function createApp({ dbFile = ':memory:', rateLimit = 240, deliver } = {}) {
  const db = sqlite(dbFile), api = createApi({ rateLimit, deliver });

  async function callApi(req, url) {
    let body;
    if (req.method === 'POST') {
      body = '';
      for await (const c of req.setEncoding('utf8')) { body += c; if (body.length > 65536) throw new Bad(413, 'Petición demasiado grande'); }
    }
    return api(new Request(url, { method: req.method, headers: { authorization: req.headers.authorization || '', cookie: req.headers.cookie || '' }, body }), db, req.socket.remoteAddress);
  }

  async function file(req, res, url) {
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new Bad(405, 'Método no permitido');
    let p; try { p = decodeURIComponent(url.pathname); } catch { throw new Bad(400, 'Ruta no válida'); }
    const f = path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p);
    if (!f.startsWith(ROOT + path.sep)) throw new Bad(404, 'No encontrado');
    const st = await stat(f).catch(() => null);
    if (!st?.isFile()) throw new Bad(404, 'No encontrado');
    const etag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
    const head = { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', etag, 'cache-control': 'no-cache', ...SAFE };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, head); return res.end(); }
    res.writeHead(200, head);
    res.end(req.method === 'HEAD' ? undefined : await readFile(f));
  }

  const send = async (res, r) => { res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(await r.text()); };
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://' + (req.headers.host || 'x'));
      if (url.pathname.startsWith('/api/')) await send(res, await callApi(req, url)); else await file(req, res, url);
    } catch (e) {
      if (!(e instanceof Bad)) console.error(e);
      if (!res.headersSent) await send(res, json(e.status || 500, { error: e instanceof Bad ? e.message : 'Error interno' }));
    }
  });
  server.on('close', () => db.close());
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3000;
  createApp({ dbFile: process.env.DB_FILE || 'data/playbit.db' }).listen(port, () => console.log(`playbit en http://localhost:${port}`));
}
