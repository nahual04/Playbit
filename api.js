// API de ranking y retos. La comparten server.js (Node + SQLite) y worker.js (Cloudflare + D1).
// `db` ofrece get(sql, ...valores), all(...), run(...) e init(SCHEMA); todo puede ser asíncrono.
import { levelOf, weekKey } from './public/js/core.js';

// Los disparadores suman cada ronda una sola vez, en la misma operación que la guarda.
export const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS players(id TEXT PRIMARY KEY, token TEXT NOT NULL, name TEXT NOT NULL, avatar TEXT NOT NULL, points INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)',
  'CREATE UNIQUE INDEX IF NOT EXISTS players_token ON players(token)',
  'CREATE INDEX IF NOT EXISTS players_points ON players(points DESC, created)',
  'CREATE TABLE IF NOT EXISTS rounds(player TEXT NOT NULL, id TEXT NOT NULL, game TEXT NOT NULL, points INTEGER NOT NULL, week TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(player, id)) WITHOUT ROWID',
  'DROP INDEX IF EXISTS rounds_week',
  'CREATE TABLE IF NOT EXISTS weeks(week TEXT NOT NULL, player TEXT NOT NULL, points INTEGER NOT NULL, PRIMARY KEY(week, player)) WITHOUT ROWID',
  'CREATE INDEX IF NOT EXISTS weeks_points ON weeks(week, points DESC)',
  'INSERT INTO weeks SELECT week, player, SUM(points) FROM rounds WHERE NOT EXISTS (SELECT 1 FROM weeks) GROUP BY week, player', // bases anteriores a esta tabla
  `CREATE TRIGGER IF NOT EXISTS round_added AFTER INSERT ON rounds BEGIN
    UPDATE players SET points = points + NEW.points WHERE id = NEW.player;
    INSERT INTO weeks VALUES(NEW.week, NEW.player, NEW.points) ON CONFLICT(week, player) DO UPDATE SET points = points + excluded.points;
  END`,
  'CREATE TABLE IF NOT EXISTS challenges(code TEXT PRIMARY KEY, game TEXT NOT NULL, cfg TEXT NOT NULL, seed TEXT NOT NULL, owner TEXT NOT NULL, target TEXT, at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS challenges_owner ON challenges(owner)',
  'CREATE INDEX IF NOT EXISTS challenges_target ON challenges(target)',
  'CREATE TABLE IF NOT EXISTS results(code TEXT NOT NULL, player TEXT NOT NULL, score INTEGER NOT NULL, correct INTEGER NOT NULL, total INTEGER NOT NULL, ms INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(code, player)) WITHOUT ROWID',
  'CREATE INDEX IF NOT EXISTS results_player ON results(player)',
];

const GAMES = ['flags', 'trivia', 'math', 'sudoku', 'memory', 'count', 'shadow', 'series', 'words', 'drive', 'air', 'board'];
const MAX_ROUND = 900; // techo de una ronda perfecta del nivel 10
const MAX_ENDLESS = 1000; // Volantazo y Escuadrón no tienen fin: tope de una partida (MAX en road.js, MAX_AIR en squad.js)
const MAX_MARK = 36000; // en los retos de Escuadrón la marca es el tiempo, en décimas de segundo
const roundCap = g => (g === 'drive' || g === 'air' ? MAX_ENDLESS : MAX_ROUND), markCap = g => (g === 'air' ? MAX_MARK : g === 'board' ? 100 : roundCap(g)); // en Sabelotodo la marca es la casilla
const askCap = g => (g === 'board' ? 30 : 10);
const MAX_BODY = 65536;
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export class Bad extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const random = n => crypto.getRandomValues(new Uint8Array(n));
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const hash = async s => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
const int = (v, min, max) => { if (!Number.isInteger(v) || v < min || v > max) throw new Bad(400, 'Número fuera de rango'); return v; };
const cleanName = s => String(s ?? '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 18) || 'Jugador';
const cleanId = s => { if (typeof s !== 'string' || !/^[\w-]{1,40}$/.test(s)) throw new Bad(400, 'Identificador no válido'); return s; };
const cleanCfg = (game, cfg) => {
  if (!GAMES.includes(game) || typeof cfg !== 'object' || !cfg) throw new Bad(400, 'Reto no válido');
  if (game === 'board') {
    if (!['corta', 'media', 'larga'].includes(cfg.length) || !Array.isArray(cfg.cats) || !cfg.cats.length || cfg.cats.length > 8) throw new Bad(400, 'Reto no válido');
    return { level: int(cfg.level, 1, 6), length: cfg.length, map: cleanId(cfg.map), cats: cfg.cats.map(cleanId) };
  }
  return { level: int(cfg.level, 1, 10) };
};

const CHALLENGE = 'SELECT c.*, p.name AS oname, p.avatar AS oavatar FROM challenges c JOIN players p ON p.id = c.owner';
const RESULTS = 'SELECT r.*, p.name, p.avatar FROM results r JOIN players p ON p.id = r.player';
function view(c, all, me) {
  const played = all.some(r => r.player === me), rows = all.filter((r, i) => i < 50 || r.player === me);
  // Hasta que no juegas, no ves la marca de tu rival
  const results = rows.map(r => ({ id: r.player, name: r.name, avatar: r.avatar, at: r.at, ...(played ? { score: r.score, correct: r.correct, total: r.total, ms: r.ms } : {}) }));
  return { code: c.code, game: c.game, cfg: JSON.parse(c.cfg), seed: c.seed, at: c.at, target: c.target, from: { id: c.owner, name: c.oname, avatar: c.oavatar }, results };
}
async function challenge(db, code, me) {
  const c = await db.get(`${CHALLENGE} WHERE c.code = ?`, code.toUpperCase());
  if (!c) throw new Bad(404, 'Ese reto no existe');
  return view(c, await db.all(`${RESULTS} WHERE r.code = ? ORDER BY r.score DESC, r.ms`, c.code), me);
}

const routes = {
  'GET /api/health': () => ({ ok: true, app: 'playbit' }),
  'POST /api/players': async ({ db, body }) => {
    const id = hex(random(8)), token = hex(random(24));
    await db.run('INSERT INTO players(id, token, name, avatar, created) VALUES(?,?,?,?,?)', id, await hash(token), cleanName(body.name), cleanId(body.avatar ?? 'zorro'), Date.now());
    return { id, token };
  },
  'POST /api/sync': async ({ db, body, me }) => {
    const name = cleanName(body.name), avatar = cleanId(body.avatar), now = Date.now();
    const rounds = (Array.isArray(body.rounds) ? body.rounds.slice(0, 200) : []).map(r => {
      const at = Math.min(now, int(r?.at, 0, 8.64e15));
      return { id: cleanId(r.id), game: String(r.game).slice(0, 10), points: int(r.points, 0, roundCap(r.game)), week: weekKey(new Date(at)), at };
    });
    if (name !== me.name || avatar !== me.avatar) await db.run('UPDATE players SET name = ?, avatar = ? WHERE id = ?', name, avatar, me.id);
    if (!rounds.length) return { points: me.points };
    // Cada ronda lleva su id: reenviarla no suma dos veces
    await db.run(`INSERT INTO rounds SELECT ?, value->>'id', value->>'game', value->>'points', value->>'week', value->>'at' FROM json_each(?) WHERE true ON CONFLICT DO NOTHING`, me.id, JSON.stringify(rounds));
    return { points: (await db.get('SELECT points FROM players WHERE id = ?', me.id)).points };
  },
  'GET /api/ranking': async ({ db, url }) => {
    const rows = url.searchParams.get('period') === 'week'
      ? await db.all('SELECT p.id, p.name, p.avatar, w.points, p.points AS total FROM weeks w JOIN players p ON p.id = w.player WHERE w.week = ? AND w.points > 0 ORDER BY w.points DESC LIMIT 100', weekKey())
      : await db.all('SELECT id, name, avatar, points, points AS total FROM players WHERE points > 0 ORDER BY points DESC, created LIMIT 100');
    return rows.map(r => ({ id: r.id, name: r.name, avatar: r.avatar, points: r.points, level: levelOf(r.total) }));
  },
  'POST /api/challenges': async ({ db, body, me }) => {
    const cfg = cleanCfg(body.game, body.cfg), target = body.target ? cleanId(body.target) : null;
    if (target && !(await db.get('SELECT 1 AS ok FROM players WHERE id = ?', target))) throw new Bad(404, 'Ese jugador no existe');
    const code = Array.from(random(6), b => ABC[b % ABC.length]).join('');
    await db.run('INSERT INTO challenges VALUES(?,?,?,?,?,?,?)', code, body.game, JSON.stringify(cfg), hex(random(5)), me.id, target, Date.now());
    return challenge(db, code, me.id);
  },
  'GET /api/challenges': async ({ db, me }) => {
    const list = await db.all(`${CHALLENGE} WHERE c.owner = ? OR c.target = ? OR c.code IN (SELECT code FROM results WHERE player = ?) ORDER BY c.at DESC LIMIT 40`, me.id, me.id, me.id);
    if (!list.length) return [];
    const rows = await db.all(`${RESULTS} WHERE r.code IN (SELECT value FROM json_each(?)) ORDER BY r.score DESC, r.ms`, JSON.stringify(list.map(c => c.code)));
    return list.map(c => view(c, rows.filter(r => r.code === c.code), me.id));
  },
  'GET /api/challenges/:code': ({ db, code, me }) => challenge(db, code, me?.id),
  'POST /api/challenges/:code/result': async ({ db, code, body, me }) => {
    const c = await challenge(db, code, me.id);
    await db.run('INSERT INTO results VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING', c.code, me.id, int(body.score, 0, markCap(c.game)), int(body.correct, 0, askCap(c.game)), int(body.total, 1, askCap(c.game)), int(Math.round(body.ms), 0, 864e5), Date.now());
    return challenge(db, code, me.id);
  },
};
const OPEN = new Set(['GET /api/health', 'POST /api/players', 'GET /api/ranking', 'GET /api/challenges/:code']);

export const json = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

async function answer(req, db) {
  const url = new URL(req.url), m = url.pathname.match(/^\/api\/challenges\/([A-Za-z0-9]{6})(\/result)?$/);
  const key = m ? `${req.method} /api/challenges/:code${m[2] || ''}` : `${req.method} ${url.pathname}`, fn = Object.hasOwn(routes, key) && routes[key];
  if (!fn) throw new Bad(404, 'No encontrado');
  let body = {};
  if (req.method === 'POST') {
    if (Number(req.headers.get('content-length')) > MAX_BODY) throw new Bad(413, 'Petición demasiado grande');
    const raw = await req.text();
    if (raw.length > MAX_BODY) throw new Bad(413, 'Petición demasiado grande');
    try { body = JSON.parse(raw || '{}'); } catch { throw new Bad(400, 'JSON no válido'); }
    if (!body || typeof body !== 'object') throw new Bad(400, 'JSON no válido');
  }
  const run = async () => {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
    const me = token ? await db.get('SELECT * FROM players WHERE token = ?', await hash(token)) : null;
    if (!me && !OPEN.has(key)) throw new Bad(401, 'Sesión no válida');
    return json(200, await fn({ db, url, body, me, code: m?.[1] }));
  };
  try { return await run(); } catch (e) {
    if (!/no such table/.test(e.message)) throw e;
    await db.init(SCHEMA); return run(); // base recién creada: se preparan las tablas y se repite
  }
}

/** Crea la función que responde a /api/. `rateLimit`: peticiones por minuto e IP. */
export function createApi({ rateLimit = 240 } = {}) {
  const hits = new Map(); let minute = 0;
  return async (req, db, ip) => {
    try {
      const now = Math.floor(Date.now() / 60_000), n = now === minute ? (hits.get(ip) || 0) + 1 : 1;
      if (now !== minute) { minute = now; hits.clear(); }
      hits.set(ip, n);
      if (n > rateLimit) throw new Bad(429, 'Demasiadas peticiones, espera un momento');
      return await answer(req, db);
    } catch (e) {
      if (!(e instanceof Bad)) console.error(e);
      return json(e instanceof Bad ? e.status : 500, { error: e instanceof Bad ? e.message : 'Error interno' });
    }
  };
}
