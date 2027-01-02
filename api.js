// API de ranking y retos. La comparten server.js (Node + SQLite) y worker.js (Cloudflare + D1).
// `db` ofrece get(sql, ...valores), all(...), run(...), tx([[sql, ...valores], ...]) (todo o nada) e init(SCHEMA); todo puede ser asíncrono.
import { levelOf, weekKey } from './public/js/core.js';
import * as match from './public/js/match.js';
import { join as joinSaves } from './public/js/progress.js';
import { goodEndpoint, newKeys, send } from './push.js';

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
  // Un jugador puede entrar desde varios dispositivos: players.token es su primera llave y aquí van las demás
  'CREATE TABLE IF NOT EXISTS tokens(token TEXT PRIMARY KEY, player TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID',
  'CREATE INDEX IF NOT EXISTS tokens_player ON tokens(player)',
  'CREATE TABLE IF NOT EXISTS links(hash TEXT PRIMARY KEY, player TEXT NOT NULL, until INTEGER NOT NULL, once INTEGER NOT NULL) WITHOUT ROWID',
  'CREATE TABLE IF NOT EXISTS saves(player TEXT PRIMARY KEY, data TEXT NOT NULL, v INTEGER NOT NULL)',
  // Al unir dos perfiles, lo que tenía cada dispositivo: así su próxima sincronización suma solo lo nuevo. fresh: aún no ha recibido el perfil unido
  'CREATE TABLE IF NOT EXISTS merged(token TEXT PRIMARY KEY, data TEXT NOT NULL, fresh INTEGER NOT NULL DEFAULT 1) WITHOUT ROWID',
  'CREATE TABLE IF NOT EXISTS subs(endpoint TEXT PRIMARY KEY, player TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS subs_player ON subs(player)',
  'CREATE TABLE IF NOT EXISTS keys(name TEXT PRIMARY KEY, value TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS declines(code TEXT NOT NULL, player TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(code, player)) WITHOUT ROWID',
  'CREATE TABLE IF NOT EXISTS matches(code TEXT PRIMARY KEY, data TEXT NOT NULL, v INTEGER NOT NULL)',
  // Los retos de Sabelotodo anteriores a los turnos que quedaron a medias pasan a jugarse por turnos
  `INSERT INTO matches SELECT c.code, json_object('n', 0, 'round', 1, 'turn', 0, 'players', json_array(json_object('id', c.owner, 'pos', 0, 'ok', 0, 'asked', 0, 'ms', 0)), 'used', json_array(), 'log', json_array(), 'pend', NULL, 'over', json('false'), 'winner', NULL), 0
    FROM challenges c WHERE c.game = 'board' AND (SELECT COUNT(*) FROM results r WHERE r.code = c.code) < 2 ON CONFLICT DO NOTHING`,
  "DELETE FROM results WHERE code IN (SELECT c.code FROM challenges c WHERE c.game = 'board' AND (SELECT COUNT(*) FROM results r WHERE r.code = c.code) < 2)",
];

const GAMES = ['flags', 'trivia', 'math', 'sudoku', 'memory', 'count', 'shadow', 'series', 'words', 'soup', 'cross', 'drive', 'air', 'board', 'soccer', 'golf', 'pool', 'pinball'];
const MAX_ROUND = 900; // techo de una ronda perfecta del nivel 10
const MAX_GOLF = 1800; // tres hoyos en uno del nivel 10
const MAX_ENDLESS = 1000; // Volantazo y Escuadrón no tienen fin: tope de una partida (MAX en road.js, MAX_AIR en squad.js)
const MAX_MARK = 36000; // en los retos de Escuadrón la marca es el tiempo, en décimas de segundo
const roundCap = g => (g === 'drive' || g === 'air' ? MAX_ENDLESS : g === 'golf' ? MAX_GOLF : MAX_ROUND), markCap = g => (g === 'air' ? MAX_MARK : g === 'board' ? 100 : roundCap(g)); // en Sabelotodo la marca es la casilla
const askCap = g => (g === 'board' ? 30 : g === 'soup' || g === 'cross' ? 20 : 10);
const MAX_BODY = 65536;
const MAX_SAVE = 48000, MAX_SUBS = 10;
const NAMES = { flags: 'Banderas', trivia: 'Trivia', math: 'Mates', sudoku: 'Sudoku', memory: 'Parejas', count: 'Contar', shadow: 'Sombras', series: 'Series', words: 'Ahorcado', soup: 'Sopa de letras', cross: 'Crucigrama', drive: 'Volantazo', air: 'Escuadrón', board: 'Sabelotodo', soccer: 'Golazo', golf: 'Minigolf', pool: 'Billar', pinball: 'Pinball' };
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

const CHALLENGE = 'SELECT c.*, p.name AS oname, p.avatar AS oavatar, t.name AS tname, t.avatar AS tavatar, d.at AS declined FROM challenges c JOIN players p ON p.id = c.owner LEFT JOIN players t ON t.id = c.target LEFT JOIN declines d ON d.code = c.code AND d.player = c.target';
const RESULTS = 'SELECT r.*, p.name, p.avatar FROM results r JOIN players p ON p.id = r.player';
const makeCode = n => Array.from(random(n), b => ABC[b % ABC.length]).join('');
/** Nombre y avatar de cada jugador de estas partidas. */
async function faces(db, list) {
  const ids = [...new Set(list.flatMap(M => M.players.map(p => p.id)))];
  return ids.length ? Object.fromEntries((await db.all('SELECT id, name, avatar FROM players WHERE id IN (SELECT value FROM json_each(?))', JSON.stringify(ids))).map(p => [p.id, { name: p.name, avatar: p.avatar }])) : {};
}
function view(c, all, me, extra = {}) {
  const played = all.some(r => r.player === me), rows = all.filter((r, i) => i < 50 || r.player === me);
  // Hasta que no juegas, no ves la marca de tu rival
  const results = rows.map(r => ({ id: r.player, name: r.name, avatar: r.avatar, at: r.at, ...(played ? { score: r.score, correct: r.correct, total: r.total, ms: r.ms } : {}) }));
  return { code: c.code, game: c.game, cfg: JSON.parse(c.cfg), seed: c.seed, at: c.at, target: c.target, from: { id: c.owner, name: c.oname, avatar: c.oavatar }, results, ...(c.declined && { declined: { at: c.declined, name: c.tname, avatar: c.tavatar } }), ...extra };
}
async function challenge(db, code, me) {
  const c = await db.get(`${CHALLENGE} WHERE c.code = ?`, code.toUpperCase());
  if (!c) throw new Bad(404, 'Ese reto no existe');
  const m = c.game === 'board' && await db.get('SELECT data FROM matches WHERE code = ?', c.code), M = m && JSON.parse(m.data);
  return view(c, await db.all(`${RESULTS} WHERE r.code = ? ORDER BY r.score DESC, r.ms`, c.code), me, M ? { match: match.show(M, me, await faces(db, [M])) } : {});
}
/** Cambia una partida por turnos sin pisar lo que otro haya hecho a la vez. Guarda las marcas cuando termina. */
async function play(ctx, change) {
  const { db, me, tell } = ctx, code = ctx.code.toUpperCase(), c = await db.get(`${CHALLENGE} WHERE c.code = ?`, code);
  if (!c) throw new Bad(404, 'Ese reto no existe');
  for (let i = 0; i < 6; i++) {
    const row = await db.get('SELECT data, v FROM matches WHERE code = ?', code);
    if (!row) throw new Bad(409, 'Este reto no se juega por turnos');
    const M = JSON.parse(row.data), was = match.turnOf(M), over = M.over, n = M.players.length;
    try { change(M, JSON.parse(c.cfg), c.seed); } catch (e) { if (e instanceof match.Wrong) throw new Bad(e.status, e.message); throw e; }
    const data = JSON.stringify(M);
    if (data !== row.data && !(await db.get('UPDATE matches SET data = ?, v = v + 1 WHERE code = ? AND v = ? RETURNING v', data, code, row.v))) continue;
    if (M.over && M.players.length > 1) await db.tx(match.marks(M).map(r => ['INSERT INTO results VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING', code, r.id, r.score, r.correct, r.total, r.ms, Date.now()]));
    const now = match.turnOf(M), url = `./#reto-${code}`;
    if (M.over && !over) { const win = M.winner && (await faces(db, [M]))[M.winner]; for (const p of M.players) if (p.id !== me.id) tell(p.id, { title: p.id === M.winner ? '¡Ganaste en Sabelotodo!' : 'Terminó la partida de Sabelotodo', body: p.id === M.winner ? `${me.name} dejó la partida` : win ? `Ganó ${win.name}` : 'Mira cómo quedó', tag: code, url }); }
    else if (now && now !== me.id && (now !== was || M.players.length !== n)) tell(now, { title: 'Te toca en Sabelotodo', body: M.players.length !== n ? `${me.name} aceptó el reto. Tira el dado` : `${me.name} ya jugó. Tira el dado`, tag: code, url });
    return challenge(db, code, me.id);
  }
  throw new Bad(409, 'Otro jugador se movió a la vez, inténtalo de nuevo');
}

/** Pasa todo lo del jugador `from` al jugador `to` y borra el perfil sobrante. Las llaves de `from` abren desde entonces a `to`. */
async function absorb(db, from, to, had, keep) {
  const now = Date.now(), data = joinSaves(null, had, keep), mark = 'INSERT OR REPLACE INTO merged SELECT token, ?, 1 FROM (SELECT token FROM players WHERE id = ? UNION SELECT token FROM tokens WHERE player = ?)';
  const list = [
    [mark, JSON.stringify(had), from, from], [mark, JSON.stringify(keep), to, to],
    ['UPDATE OR IGNORE rounds SET player = ? WHERE player = ?', to, from], ['DELETE FROM rounds WHERE player = ?', from],
    ['INSERT INTO weeks SELECT week, ?, points FROM weeks WHERE player = ? ON CONFLICT(week, player) DO UPDATE SET points = points + excluded.points', to, from], ['DELETE FROM weeks WHERE player = ?', from],
    ['UPDATE players SET points = points + (SELECT points FROM players WHERE id = ?) WHERE id = ?', from, to],
    ['INSERT INTO tokens SELECT token, ?, ? FROM players WHERE id = ?', to, now, from], ['UPDATE tokens SET player = ? WHERE player = ?', to, from],
    ['UPDATE OR IGNORE results SET player = ? WHERE player = ?', to, from], ['DELETE FROM results WHERE player = ?', from],
    ['UPDATE OR IGNORE declines SET player = ? WHERE player = ?', to, from], ['DELETE FROM declines WHERE player = ?', from],
    ['UPDATE challenges SET owner = ? WHERE owner = ?', to, from], ['UPDATE challenges SET target = ? WHERE target = ?', to, from], ['UPDATE challenges SET target = NULL WHERE owner = ? AND target = owner', to],
    ['UPDATE subs SET player = ? WHERE player = ?', to, from], ['DELETE FROM links WHERE player = ?', from], ['DELETE FROM saves WHERE player = ?', from],
    ['INSERT INTO saves VALUES(?, ?, 1000) ON CONFLICT(player) DO UPDATE SET data = excluded.data, v = v + 1000', to, JSON.stringify(data)],
    ['DELETE FROM players WHERE id = ?', from],
  ];
  for (const { code, data: raw } of await db.all('SELECT code, data FROM matches WHERE instr(data, ?) > 0', from)) {
    const M = JSON.parse(raw);
    if (match.seatOf(M, to) >= 0) match.leave(M, from); // jugaba contra su otro perfil
    else { M.players[match.seatOf(M, from)].id = to; if (M.winner === from) M.winner = to; }
    list.push(['UPDATE matches SET data = ?, v = v + 1 WHERE code = ?', JSON.stringify(M), code]);
  }
  await db.tx(list);
}
/** Progreso guardado de un jugador o, si nunca lo envió, lo que se sabe de él. */
const saveOf = async (db, p) => { const row = await db.get('SELECT data FROM saves WHERE player = ?', p.id); return row ? JSON.parse(row.data) : { points: p.points }; };
/** Perfiles repetidos de una misma persona que su dueño pidió unir: [el que sobra, el que se queda]. Solo actúa mientras exista el que sobra. */
const REPEATED = [['0d558f2b70aacd63', '73077d1756d65700'], ['10aa869caf530c37', '46977f95f0c882c2']];
async function unite(db, pairs) {
  for (const [a, b] of pairs) {
    const from = await db.get('SELECT * FROM players WHERE id = ?', a), to = from && await db.get('SELECT * FROM players WHERE id = ?', b); if (!to) continue;
    try { await absorb(db, a, b, await saveOf(db, from), { name: to.name, avatar: to.avatar, named: true, ...(await saveOf(db, to)) }); }
    catch (e) { if (await db.get('SELECT 1 AS ok FROM players WHERE id = ?', a)) throw e; } // otra petición lo hizo a la vez
  }
}
const cleanSave = d => { if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Bad(400, 'Progreso no válido'); const { queue, ...o } = d; if (JSON.stringify(o).length > MAX_SAVE) throw new Bad(413, 'Progreso demasiado grande'); return o; };
const newToken = async (db, id) => { const token = hex(random(24)); await db.run('INSERT INTO tokens VALUES(?,?,?)', await hash(token), id, Date.now()); return token; };
/** Claves con las que el servidor firma los avisos: se crean una vez y viven solo en la base. */
async function pushKeys(db) {
  const get = async () => { const r = await db.get("SELECT value FROM keys WHERE name = 'push'"); return r && JSON.parse(r.value); };
  const k = await get(); if (k) return k;
  await db.run("INSERT INTO keys VALUES('push', ?) ON CONFLICT DO NOTHING", JSON.stringify(await newKeys())); return get();
}
async function notify(db, site, deliver, to, msg) {
  const subs = await db.all('SELECT * FROM subs WHERE player = ?', to); if (!subs.length) return;
  const keys = await pushKeys(db);
  await Promise.allSettled(subs.map(async s => { if (await deliver(s, msg, keys, site) === false) await db.run('DELETE FROM subs WHERE endpoint = ?', s.endpoint); }));
}
// La llave va también en una cookie que la página no puede leer: si el navegador borra el resto, la sesión sigue siendo la misma
const cookie = token => ({ 'set-cookie': `playbit=${token}; Path=/; Max-Age=34560000; HttpOnly; Secure; SameSite=Lax` });
const cookieOf = req => (req.headers.get('cookie') || '').match(/(?:^|;\s*)playbit=([0-9a-f]{48})(?:;|$)/)?.[1];
const owner = async (db, token) => { if (!token) return null; const h = await hash(token); return (await db.get('SELECT p.* FROM tokens t JOIN players p ON p.id = t.player WHERE t.token = ?', h)) || (await db.get('SELECT * FROM players WHERE token = ?', h)) || null; };

const routes = {
  'GET /api/health': () => ({ ok: true, app: 'playbit' }),
  'POST /api/players': async ({ db, body }) => {
    const id = hex(random(8)), token = hex(random(24));
    await db.run('INSERT INTO players(id, token, name, avatar, created) VALUES(?,?,?,?,?)', id, await hash(token), cleanName(body.name), cleanId(body.avatar ?? 'zorro'), Date.now());
    return json(200, { id, token }, cookie(token));
  },
  // ¿Quién soy? Vale la llave del dispositivo o, si se perdió, la cookie
  'POST /api/session': async ({ db, req, me, token }) => {
    if (me) return json(200, { id: me.id }, cookie(token));
    const t = cookieOf(req), p = await owner(db, t);
    return p ? json(200, { id: p.id, token: t, name: p.name, avatar: p.avatar }, cookie(t)) : { id: null };
  },
  // Código para abrir este perfil en otro dispositivo. `app`: llave larga para la app que se instala desde este navegador
  'POST /api/link': async ({ db, body, me }) => {
    const code = body.app ? hex(random(20)) : makeCode(8), until = Date.now() + (body.app ? 400 * 864e5 : 15 * 60e3);
    await db.tx([['DELETE FROM links WHERE until < ? OR (player = ? AND once = ?)', Date.now(), me.id, body.app ? 0 : 1], ['INSERT INTO links VALUES(?,?,?,?)', await hash(code), me.id, until, body.app ? 0 : 1]]);
    return { code, until };
  },
  'POST /api/join': async ({ db, body, me }) => {
    const h = await hash(String(body.code ?? '').replace(/[\s-]/g, '').replace(/^.{8}$/, c => c.toUpperCase())), l = await db.get('SELECT * FROM links WHERE hash = ? AND until > ?', h, Date.now()), to = l && await db.get('SELECT * FROM players WHERE id = ?', l.player);
    if (!to || (l.once && !(await db.get('DELETE FROM links WHERE hash = ? RETURNING hash', h)))) throw new Bad(404, 'Ese código no existe o ya caducó. Pide uno nuevo');
    const mine = body.save ? cleanSave(body.save) : null;
    if (me && me.id !== to.id) {
      await absorb(db, me.id, to.id, mine || await saveOf(db, me), { name: to.name, avatar: to.avatar, named: true, ...(await saveOf(db, to)) });
    }
    const token = me ? undefined : await newToken(db, to.id), now = await db.get('SELECT data, v FROM saves WHERE player = ?', to.id);
    return json(200, { id: to.id, token, name: to.name, avatar: to.avatar, points: (await db.get('SELECT points FROM players WHERE id = ?', to.id)).points, v: now?.v || 0, save: now ? JSON.parse(now.data) : null }, token ? cookie(token) : {});
  },
  'GET /api/save': async ({ db, me, token }) => {
    const r = await db.get('SELECT data, v FROM saves WHERE player = ?', me.id); if (r) await db.run('UPDATE merged SET data = ?, fresh = 0 WHERE token = ?', r.data, await hash(token));
    return { v: r?.v || 0, save: r ? JSON.parse(r.data) : null };
  },
  // Solo guarda si nadie lo cambió desde la versión v; si no, devuelve lo que hay para que el dispositivo lo una
  'POST /api/save': async ({ db, body, me, token }) => {
    const save = cleanSave(body.save), v = int(body.v, 0, 1e9), h = await hash(token), had = await db.get('SELECT data FROM merged WHERE token = ?', h), base = had && JSON.parse(had.data);
    if (base && v === 0 && save.points >= base.points) { // el perfil de este dispositivo se unió a otro y él aún no lo sabe: se suma solo lo que tenga de nuevo
      for (const k of ['name', 'avatar', 'named', 'shelf', 'sudokuSave']) if (!(k in base)) base[k] = save[k];
      for (let i = 0; i < 6; i++) {
        const now = await db.get('SELECT data, v FROM saves WHERE player = ?', me.id); if (!now) break;
        if (!(await db.get('UPDATE saves SET data = ?, v = v + 1 WHERE player = ? AND v = ? RETURNING v', JSON.stringify(joinSaves(base, save, JSON.parse(now.data))), me.id, now.v))) continue;
        await db.run('UPDATE merged SET data = ? WHERE token = ?', JSON.stringify(save), h); return { ok: true, v: now.v }; // una versión menos que la actual: en la próxima sincronización recibe el perfil unido
      }
    }
    const r = await db.get('INSERT INTO saves VALUES(?, ?, 1) ON CONFLICT(player) DO UPDATE SET data = excluded.data, v = v + 1 WHERE v = ? RETURNING v', me.id, JSON.stringify(save), v), now = r ? null : await db.get('SELECT data, v FROM saves WHERE player = ?', me.id);
    if (had) await db.run('UPDATE merged SET data = ?, fresh = 0 WHERE token = ?', now ? now.data : JSON.stringify(save), h);
    return r ? { ok: true, v: r.v } : { ok: false, v: now.v, save: JSON.parse(now.data) };
  },
  'GET /api/push': async ({ db }) => ({ key: (await pushKeys(db)).pub }),
  'POST /api/push': async ({ db, body, me }) => {
    const { endpoint, keys = {} } = body, b64 = /^[\w-]+=*$/;
    if (!goodEndpoint(endpoint) || !b64.test(keys.p256dh) || keys.p256dh.length > 100 || !b64.test(keys.auth) || keys.auth.length > 40) throw new Bad(400, 'Este navegador no permite recibir avisos');
    await db.tx([['INSERT INTO subs VALUES(?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET player = excluded.player, p256dh = excluded.p256dh, auth = excluded.auth, at = excluded.at', endpoint, me.id, keys.p256dh, keys.auth, Date.now()],
      ['DELETE FROM subs WHERE player = ? AND endpoint NOT IN (SELECT endpoint FROM subs WHERE player = ? ORDER BY at DESC LIMIT ?)', me.id, me.id, MAX_SUBS]]);
    return { ok: true };
  },
  'POST /api/push/off': async ({ db, body, me }) => { await db.run('DELETE FROM subs WHERE endpoint = ? AND player = ?', String(body.endpoint), me.id); return { ok: true }; },
  // Manifiesto de la app que se instala desde este navegador: al abrirla entra en el mismo perfil
  'GET /api/app.webmanifest': ({ url }) => {
    const k = url.searchParams.get('k') || '', ic = (src, size, purpose) => ({ src: `/icons/${src}-${size}.png`, sizes: `${size}x${size}`, type: 'image/png', ...(purpose && { purpose }) });
    return json(200, { name: 'playbit', short_name: 'playbit', lang: 'es', id: '/', start_url: /^[0-9a-f]{40}$/.test(k) ? `/?cuenta=${k}` : '/', scope: '/', display: 'standalone', background_color: '#1788e0', theme_color: '#4f9ae8', icons: [ic('icon', 192), ic('icon', 512), ic('maskable', 512, 'maskable')] }, { 'content-type': 'application/manifest+json' });
  },
  'POST /api/sync': async ({ db, body, me, token }) => {
    const name = cleanName(body.name), avatar = cleanId(body.avatar), now = Date.now();
    const rounds = (Array.isArray(body.rounds) ? body.rounds.slice(0, 200) : []).map(r => {
      const at = Math.min(now, int(r?.at, 0, 8.64e15));
      return { id: cleanId(r.id), game: String(r.game).slice(0, 10), points: int(r.points, 0, roundCap(r.game)), week: weekKey(new Date(at)), at };
    });
    if ((name !== me.name || avatar !== me.avatar) && !(await db.get('SELECT 1 AS ok FROM merged WHERE token = ? AND fresh = 1', await hash(token)))) await db.run('UPDATE players SET name = ?, avatar = ? WHERE id = ?', name, avatar, me.id);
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
  'POST /api/challenges': async ({ db, body, me, tell }) => {
    const cfg = cleanCfg(body.game, body.cfg), target = body.target ? cleanId(body.target) : null;
    if (target && !(await db.get('SELECT 1 AS ok FROM players WHERE id = ?', target))) throw new Bad(404, 'Ese jugador no existe');
    if (target === me.id) throw new Bad(400, 'No puedes retarte a ti');
    const code = makeCode(6);
    await db.run('INSERT INTO challenges VALUES(?,?,?,?,?,?,?)', code, body.game, JSON.stringify(cfg), hex(random(5)), me.id, target, Date.now());
    if (body.game === 'board') await db.run('INSERT INTO matches VALUES(?,?,0)', code, JSON.stringify(match.newMatch(me.id)));
    if (target) tell(target, { title: `${me.name} te retó`, body: `${NAMES[body.game]}. Toca para aceptar el reto`, tag: code, url: `./#reto-${code}` });
    return challenge(db, code, me.id);
  },
  'GET /api/challenges': async ({ db, me }) => {
    const list = await db.all(`${CHALLENGE} WHERE c.owner = ? OR c.target = ? OR c.code IN (SELECT code FROM results WHERE player = ?) OR c.code IN (SELECT m.code FROM matches m WHERE instr(m.data, ?) > 0) ORDER BY c.at DESC LIMIT 60`, me.id, me.id, me.id, `"id":"${me.id}"`);
    if (!list.length) return [];
    const codes = JSON.stringify(list.map(c => c.code)), rows = await db.all(`${RESULTS} WHERE r.code IN (SELECT value FROM json_each(?)) ORDER BY r.score DESC, r.ms`, codes);
    const games = Object.fromEntries((await db.all('SELECT code, data FROM matches WHERE code IN (SELECT value FROM json_each(?))', codes)).map(m => [m.code, JSON.parse(m.data)])), names = await faces(db, Object.values(games));
    return list.map(c => view(c, rows.filter(r => r.code === c.code), me.id, games[c.code] && { match: match.show(games[c.code], me.id, names, { brief: true }) }));
  },
  'GET /api/challenges/:code': ({ db, code, me }) => challenge(db, code, me?.id),
  'POST /api/challenges/:code/result': async ({ db, code, body, me, tell }) => {
    const c = await challenge(db, code, me.id), first = !c.results.some(r => r.id === me.id);
    if (c.match) throw new Bad(409, 'Este reto se juega por turnos');
    await db.run('INSERT INTO results VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING', c.code, me.id, int(body.score, 0, markCap(c.game)), int(body.correct, 0, askCap(c.game)), int(body.total, 1, askCap(c.game)), int(Math.round(body.ms), 0, 864e5), Date.now());
    if (first) for (const id of new Set([c.from.id, ...c.results.map(r => r.id)])) if (id !== me.id) tell(id, { title: `${me.name} ya jugó el reto`, body: c.results.some(r => r.id === id) ? `${NAMES[c.game]}. Mira quién ganó` : `${NAMES[c.game]}. Ahora te toca a ti`, tag: c.code, url: `./#reto-${c.code}` });
    return challenge(db, code, me.id);
  },
  'POST /api/challenges/:code/decline': async ({ db, code, me, tell }) => {
    const c = await challenge(db, code, me.id);
    if (c.target !== me.id || c.results.some(r => r.id === me.id) || c.match?.players.some(p => p.id === me.id)) throw new Bad(409, 'Ese reto ya no se puede rechazar');
    if (!c.declined) { await db.run('INSERT INTO declines VALUES(?,?,?) ON CONFLICT DO NOTHING', c.code, me.id, Date.now()); tell(c.from.id, { title: `${me.name} rechazó tu reto`, body: NAMES[c.game], tag: c.code, url: './#notificaciones' }); }
    return challenge(db, code, me.id);
  },
  // Partida por turnos (Sabelotodo)
  'POST /api/challenges/:code/join': ctx => play(ctx, M => match.join(M, ctx.me.id)),
  'POST /api/challenges/:code/roll': ctx => play(ctx, (M, cfg, seed) => match.roll(M, cfg, seed, ctx.me.id)),
  'POST /api/challenges/:code/answer': ctx => play(ctx, M => match.reply(M, ctx.me.id, int(ctx.body.n, 0, 1e6), int(ctx.body.pick, -1, 3), int(Math.round(ctx.body.ms), 0, 864e5))),
  'POST /api/challenges/:code/leave': ctx => play(ctx, M => match.leave(M, ctx.me.id)),
};
const OPEN = new Set(['GET /api/health', 'POST /api/players', 'GET /api/ranking', 'GET /api/challenges/:code', 'POST /api/session', 'POST /api/join', 'GET /api/push', 'GET /api/app.webmanifest']);

export const json = (status, data, more) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...more } });

async function answer(req, db, later, deliver, first) {
  const url = new URL(req.url), m = url.pathname.match(/^\/api\/challenges\/([A-Za-z0-9]{6})(\/(?:result|decline|join|roll|answer|leave))?$/);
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
    await first(db);
    const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
    const me = await owner(db, token);
    if (!me && !OPEN.has(key)) throw new Bad(401, 'Sesión no válida');
    const site = url.protocol === 'https:' ? url.origin : 'https://' + url.host, tell = (to, msg) => later(notify(db, site, deliver, to, msg).catch(e => console.error(e)));
    const r = await fn({ db, url, req, body, me, token, tell, code: m?.[1] });
    return r instanceof Response ? r : json(200, r);
  };
  try { return await run(); } catch (e) {
    if (!/no such table/.test(e.message)) throw e;
    await db.init(SCHEMA); return run(); // base recién creada: se preparan las tablas y se repite
  }
}

/** Crea la función que responde a /api/. `rateLimit`: peticiones por minuto e IP; `deliver`: cómo se envían los avisos. */
export function createApi({ rateLimit = 240, deliver = send, repeated = REPEATED } = {}) {
  let united = false; const first = async db => { if (united) return; try { await unite(db, repeated); } catch (e) { if (/no such table/.test(e.message)) throw e; console.error(e); } united = true; };
  const hits = new Map(); let minute = 0;
  return async (req, db, ip, later = () => {}) => { // later: lo que puede acabar después de responder
    try {
      const now = Math.floor(Date.now() / 60_000), n = now === minute ? (hits.get(ip) || 0) + 1 : 1;
      if (now !== minute) { minute = now; hits.clear(); }
      hits.set(ip, n);
      if (n > rateLimit) throw new Bad(429, 'Demasiadas peticiones, espera un momento');
      return await answer(req, db, later, deliver, first);
    } catch (e) {
      if (!(e instanceof Bad)) console.error(e);
      return json(e instanceof Bad ? e.status : 500, { error: e instanceof Bad ? e.message : 'Error interno' });
    }
  };
}
