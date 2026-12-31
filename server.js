// Servidor de playbit: archivos estáticos + API de ranking y retos. Sin dependencias.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { randomBytes, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { levelOf, weekKey } from './public/js/core.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const GAMES = ['flags', 'trivia', 'math', 'sudoku'];
const MAX_ROUND = 450; // 10 preguntas difíciles por voz: 10 × 45
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

class Bad extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const hash = s => createHash('sha256').update(s).digest('hex');
const int = (v, min, max) => { if (!Number.isInteger(v) || v < min || v > max) throw new Bad(400, 'Número fuera de rango'); return v; };
const cleanName = s => String(s ?? '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 18) || 'Jugador';
const cleanId = s => { if (typeof s !== 'string' || !/^[\w-]{1,40}$/.test(s)) throw new Bad(400, 'Identificador no válido'); return s; };

export function createApp({ dbFile = ':memory:', rateLimit = 240 } = {}) {
  if (dbFile !== ':memory:') mkdirSync(path.dirname(dbFile), { recursive: true });
  const db = new DatabaseSync(dbFile);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS players(id TEXT PRIMARY KEY, token TEXT NOT NULL, name TEXT NOT NULL, avatar TEXT NOT NULL, points INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS rounds(player TEXT NOT NULL, id TEXT NOT NULL, game TEXT NOT NULL, points INTEGER NOT NULL, week TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(player, id));
    CREATE INDEX IF NOT EXISTS rounds_week ON rounds(week, player);
    CREATE TABLE IF NOT EXISTS challenges(code TEXT PRIMARY KEY, game TEXT NOT NULL, cfg TEXT NOT NULL, seed TEXT NOT NULL, owner TEXT NOT NULL, target TEXT, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS results(code TEXT NOT NULL, player TEXT NOT NULL, score INTEGER NOT NULL, correct INTEGER NOT NULL, total INTEGER NOT NULL, ms INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(code, player));
  `);
  const q = {
    auth: db.prepare('SELECT * FROM players WHERE token = ?'),
    addPlayer: db.prepare('INSERT INTO players(id, token, name, avatar, created) VALUES(?,?,?,?,?)'),
    setPlayer: db.prepare('UPDATE players SET name = ?, avatar = ? WHERE id = ?'),
    addRound: db.prepare('INSERT OR IGNORE INTO rounds VALUES(?,?,?,?,?,?)'),
    addPoints: db.prepare('UPDATE players SET points = points + ? WHERE id = ?'),
    points: db.prepare('SELECT points FROM players WHERE id = ?'),
    all: db.prepare('SELECT id, name, avatar, points, points AS total FROM players WHERE points > 0 ORDER BY points DESC, created LIMIT 100'),
    week: db.prepare('SELECT p.id, p.name, p.avatar, SUM(r.points) AS points, p.points AS total FROM rounds r JOIN players p ON p.id = r.player WHERE r.week = ? GROUP BY p.id ORDER BY points DESC LIMIT 100'),
    addCh: db.prepare('INSERT INTO challenges VALUES(?,?,?,?,?,?,?)'),
    ch: db.prepare('SELECT c.*, p.name AS oname, p.avatar AS oavatar FROM challenges c JOIN players p ON p.id = c.owner WHERE code = ?'),
    mine: db.prepare('SELECT code FROM challenges WHERE owner = :p OR target = :p OR code IN (SELECT code FROM results WHERE player = :p) ORDER BY at DESC LIMIT 40'),
    results: db.prepare('SELECT r.*, p.name, p.avatar FROM results r JOIN players p ON p.id = r.player WHERE code = ? ORDER BY score DESC, ms LIMIT 50'),
    addResult: db.prepare('INSERT OR IGNORE INTO results VALUES(?,?,?,?,?,?,?)'),
    exists: db.prepare('SELECT 1 FROM players WHERE id = ?'),
  };

  const viewChallenge = (code, me) => {
    const c = q.ch.get(String(code).toUpperCase());
    if (!c) throw new Bad(404, 'Ese reto no existe');
    const rows = q.results.all(c.code), played = rows.some(r => r.player === me);
    // Hasta que no juegas, no ves la marca de tu rival
    const results = rows.map(r => ({ id: r.player, name: r.name, avatar: r.avatar, at: r.at, ...(played ? { score: r.score, correct: r.correct, total: r.total, ms: r.ms } : {}) }));
    return { code: c.code, game: c.game, cfg: JSON.parse(c.cfg), seed: c.seed, at: c.at, target: c.target, from: { id: c.owner, name: c.oname, avatar: c.oavatar }, results };
  };
  const cleanCfg = (game, cfg) => {
    if (!GAMES.includes(game) || typeof cfg !== 'object' || !cfg) throw new Bad(400, 'Reto no válido');
    const o = {};
    for (const k of ['mode', 'region', 'cat', 'op']) if (cfg[k] !== undefined) o[k] = String(cfg[k]).slice(0, 12);
    if (cfg.diff !== undefined) o.diff = int(cfg.diff, 0, 3);
    if (cfg.level !== undefined) o.level = int(cfg.level, 1, 13);
    return o;
  };

  const routes = {
    'GET /api/health': () => ({ ok: true, app: 'playbit' }),
    'POST /api/players': ({ body }) => {
      const id = randomBytes(8).toString('hex'), token = randomBytes(24).toString('base64url');
      q.addPlayer.run(id, hash(token), cleanName(body.name), cleanId(body.avatar ?? 'zorro'), Date.now());
      return { id, token };
    },
    'POST /api/sync': ({ body, me }) => {
      q.setPlayer.run(cleanName(body.name), cleanId(body.avatar), me.id);
      const rounds = Array.isArray(body.rounds) ? body.rounds.slice(0, 200) : [];
      const now = Date.now();
      for (const r of rounds) {
        const at = Math.min(now, int(r.at, 0, 9e15)), pts = int(r.points, 0, MAX_ROUND);
        // Cada ronda lleva su id: reenviarla no suma dos veces
        if (q.addRound.run(me.id, cleanId(r.id), String(r.game).slice(0, 10), pts, weekKey(new Date(at)), at).changes) q.addPoints.run(pts, me.id);
      }
      return { points: q.points.get(me.id).points };
    },
    'GET /api/ranking': ({ url }) => {
      const rows = url.searchParams.get('period') === 'week' ? q.week.all(weekKey()) : q.all.all();
      return rows.map(r => ({ id: r.id, name: r.name, avatar: r.avatar, points: r.points, level: levelOf(r.total) }));
    },
    'POST /api/challenges': ({ body, me }) => {
      const cfg = cleanCfg(body.game, body.cfg);
      const target = body.target ? cleanId(body.target) : null;
      if (target && !q.exists.get(target)) throw new Bad(404, 'Ese jugador no existe');
      const code = Array.from(randomBytes(6), b => ABC[b % ABC.length]).join('');
      q.addCh.run(code, body.game, JSON.stringify(cfg), randomBytes(5).toString('hex'), me.id, target, Date.now());
      return viewChallenge(code, me.id);
    },
    'GET /api/challenges': ({ me }) => q.mine.all({ p: me.id }).map(r => viewChallenge(r.code, me.id)),
    'GET /api/challenges/:code': ({ code, me }) => viewChallenge(code, me?.id),
    'POST /api/challenges/:code/result': ({ code, body, me }) => {
      const c = viewChallenge(code, me.id);
      q.addResult.run(c.code, me.id, int(body.score, 0, MAX_ROUND), int(body.correct, 0, 10), int(body.total, 1, 10), int(Math.round(body.ms), 0, 864e5), Date.now());
      return viewChallenge(code, me.id);
    },
  };
  const OPEN = new Set(['GET /api/health', 'POST /api/players', 'GET /api/ranking', 'GET /api/challenges/:code']);

  const hits = new Map();
  const sweep = setInterval(() => hits.clear(), 60_000); sweep.unref();

  async function api(req, res, url) {
    const ip = req.socket.remoteAddress, n = (hits.get(ip) || 0) + 1;
    hits.set(ip, n);
    if (n > rateLimit) throw new Bad(429, 'Demasiadas peticiones, espera un momento');
    let key = `${req.method} ${url.pathname}`, code;
    const m = url.pathname.match(/^\/api\/challenges\/([A-Za-z0-9]{6})(\/result)?$/);
    if (m) { code = m[1]; key = `${req.method} /api/challenges/:code${m[2] || ''}`; }
    const fn = routes[key];
    if (!fn) throw new Bad(404, 'No encontrado');
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    const me = token ? q.auth.get(hash(token)) : null;
    if (!me && !OPEN.has(key)) throw new Bad(401, 'Sesión no válida');
    let body = {};
    if (req.method === 'POST') {
      let raw = '';
      for await (const c of req) { raw += c; if (raw.length > 65536) throw new Bad(413, 'Petición demasiado grande'); }
      try { body = JSON.parse(raw || '{}'); } catch { throw new Bad(400, 'JSON no válido'); }
      if (!body || typeof body !== 'object') throw new Bad(400, 'JSON no válido');
    }
    send(res, 200, fn({ url, body, me, code }));
  }
  const send = (res, status, data) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };

  async function file(req, res, url) {
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new Bad(405, 'Método no permitido');
    let p; try { p = decodeURIComponent(url.pathname); } catch { throw new Bad(400, 'Ruta no válida'); }
    const f = path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p);
    if (!f.startsWith(ROOT + path.sep)) throw new Bad(404, 'No encontrado');
    const st = await stat(f).catch(() => null);
    if (!st?.isFile()) throw new Bad(404, 'No encontrado');
    const etag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
    const head = { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', etag, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin',
      'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'" };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, head); return res.end(); }
    res.writeHead(200, head);
    res.end(req.method === 'HEAD' ? undefined : await readFile(f));
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      await (url.pathname.startsWith('/api/') ? api : file)(req, res, url);
    } catch (e) {
      if (!(e instanceof Bad)) console.error(e);
      if (!res.headersSent) send(res, e.status || 500, { error: e instanceof Bad ? e.message : 'Error interno' });
    }
  });
  server.on('close', () => { clearInterval(sweep); db.close(); });
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3000;
  createApp({ dbFile: process.env.DB_FILE || 'data/playbit.db' }).listen(port, () => console.log(`playbit en http://localhost:${port}`));
}
