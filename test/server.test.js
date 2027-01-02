// Las mismas pruebas sobre Node + SQLite y, con PLAYBIT_URL, sobre otro servidor (npm run test:cloudflare)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.js';

let base = process.env.PLAYBIT_URL;
if (!base) {
  const srv = createApp({ rateLimit: 1e6 });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}`;
  test.after(() => srv.close());
}
const call = async (method, path, { token, body } = {}) => {
  const r = await fetch(base + path, { method, headers: { ...(token && { authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
  return { status: r.status, data: await r.json() };
};
const player = async (name, avatar = 'gato') => (await call('POST', '/api/players', { body: { name, avatar } })).data;

test('sincroniza rondas sin sumar dos veces y ordena el ranking', async () => {
  const a = await player('Ana'), b = await player('Beto');
  const round = { id: 'r1', game: 'math', points: 150, at: Date.now() };
  const s = await call('POST', '/api/sync', { token: a.token, body: { name: 'Ana', avatar: 'gato', rounds: [round, round] } });
  assert.equal(s.data.points, 150);
  assert.equal((await call('POST', '/api/sync', { token: a.token, body: { name: 'Ana', avatar: 'gato', rounds: [round] } })).data.points, 150);
  await call('POST', '/api/sync', { token: b.token, body: { name: 'Beto', avatar: 'buho', rounds: [{ ...round, points: 600 }] } });
  for (const p of ['all', 'week']) assert.deepEqual((await call('GET', '/api/ranking?period=' + p)).data.map(r => [r.name, r.points, r.level]), [['Beto', 600, 2], ['Ana', 150, 1]]);
});
test('reto: el rival no ve la marca hasta jugar y cada uno juega una vez', async () => {
  const a = await player('Ana'), b = await player('Beto');
  const c = (await call('POST', '/api/challenges', { token: a.token, body: { game: 'flags', cfg: { level: 3, x: 1 }, target: b.id } })).data;
  assert.match(c.code, /^[A-Z0-9]{6}$/); assert.equal(c.cfg.x, undefined);
  const res = (t, score) => call('POST', `/api/challenges/${c.code}/result`, { token: t, body: { score, correct: 5, total: 10, ms: 9000 } });
  await res(a.token, 100); await res(a.token, 200);
  const seen = (await call('GET', '/api/challenges', { token: b.token })).data[0];
  assert.equal(seen.code, c.code); assert.equal(seen.results.length, 1); assert.equal(seen.results[0].score, undefined);
  const after = (await res(b.token, 120)).data;
  assert.deepEqual(after.results.map(r => [r.name, r.score]), [['Beto', 120], ['Ana', 100]]);
});
test('rechaza lo que no debe', async () => {
  const a = await player('<b>x</b>');
  assert.equal((await call('POST', '/api/sync', { body: {} })).status, 401);
  assert.equal((await call('POST', '/api/sync', { token: a.token, body: { name: 'x', avatar: 'gato', rounds: [{ id: 'z', game: 'math', points: 99999, at: 1 }] } })).status, 400);
  assert.equal((await call('GET', '/api/challenges/ZZZZZZ')).status, 404);
  assert.equal((await call('POST', '/api/challenges', { token: a.token, body: { game: 'poker', cfg: {} } })).status, 400);
  assert.equal((await call('POST', '/api/challenges', { token: a.token, body: { game: 'math', cfg: { level: 11 } } })).status, 400);
  for (const p of ['/..%2fserver.js', '/%2e%2e/package.json', '/%']) assert.ok((await fetch(base + p)).status >= 400, p);
});
test('envía muchas rondas a la vez, separa semanas y lista muchos retos', async () => {
  const a = await player('Caro'), b = await player('Dani'), now = Date.now();
  const rounds = Array.from({ length: 200 }, (_, i) => ({ id: 'm' + i, game: 'flags', points: 10, at: now - (i % 2) * 30 * 864e5 }));
  const sync = () => call('POST', '/api/sync', { token: a.token, body: { name: 'Caro', avatar: 'pulpo', rounds } });
  assert.deepEqual((await Promise.all([sync(), sync()])).map(r => r.data.points), [2000, 2000]);
  const mine = async p => (await call('GET', '/api/ranking?period=' + p)).data.find(r => r.id === a.id);
  assert.deepEqual([(await mine('all')).points, (await mine('week')).points, (await mine('all')).avatar], [2000, 1000, 'pulpo']);
  const codes = [];
  for (let i = 0; i < 30; i++) codes.push((await call('POST', '/api/challenges', { token: a.token, body: { game: 'math', cfg: { level: 1 }, target: b.id } })).data.code);
  await call('POST', `/api/challenges/${codes[3].toLowerCase()}/result`, { token: b.token, body: { score: 50, correct: 5, total: 10, ms: 1000 } });
  const list = (await call('GET', '/api/challenges', { token: b.token })).data;
  assert.equal(list.length, 30);
  assert.deepEqual(list.filter(c => c.results.length).map(c => [c.code, c.results[0].score]), [[codes[3], 50]]);
});
test('sirve la app con cabeceras de seguridad y limita el tamaño', async () => {
  const r = await fetch(base + '/');
  assert.match(await r.text(), /<title>playbit/);
  assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match((await fetch(base + '/manifest.webmanifest')).headers.get('content-type'), /manifest\+json/);
  assert.equal((await call('POST', '/api/players', { body: { name: 'x'.repeat(70000) } })).status, 413);
});

test('retos de Escuadrón: la marca es el tiempo y admite más que los puntos de una ronda', async () => {
  const a = await player('Eva'), c = (await call('POST', '/api/challenges', { token: a.token, body: { game: 'air', cfg: { level: 1 } } })).data;
  const send = score => call('POST', `/api/challenges/${c.code}/result`, { token: a.token, body: { score, correct: 0, total: 1, ms: 1000 } });
  assert.equal((await send(40000)).status, 400); assert.equal((await send(2345)).data.results[0].score, 2345);
  const sync = points => call('POST', '/api/sync', { token: a.token, body: { name: 'Eva', avatar: 'gato', rounds: [{ id: 'a' + points, game: 'air', points, at: Date.now() }] } });
  assert.equal((await sync(1001)).status, 400); assert.equal((await sync(234)).data.points, 234);
});

test('retos de Golazo, Minigolf, Billar y Pinball: los dos mandan su resultado y queda ordenado', async () => {
  const a = await player('Gala'), b = await player('Hugo');
  for (const [game, total] of [['soccer', 5], ['golf', 3], ['pool', 7], ['pinball', 10]]) {
    const c = (await call('POST', '/api/challenges', { token: a.token, body: { game, cfg: { level: 3 }, target: b.id } })).data, send = (p, score) => call('POST', `/api/challenges/${c.code}/result`, { token: p.token, body: { score, correct: 2, total, ms: 1000 } });
    assert.equal((await send(a, game === 'golf' ? 1801 : 901)).status, 400); await send(a, 120); assert.deepEqual((await send(b, 200)).data.results.map(r => r.score).sort(), [120, 200]);
    assert.equal((await call('POST', '/api/sync', { token: a.token, body: { name: 'Gala', avatar: 'gato', rounds: [{ id: 'z' + game, game, points: 120, at: Date.now() }] } })).status, 200);
  }
});

test('retos de Sabelotodo: guarda tablero, temas y dificultad', async () => {
  const a = await player('Ada'), make = cfg => call('POST', '/api/challenges', { token: a.token, body: { game: 'board', cfg } }), cfg = { level: 6, length: 'larga', map: 'selva', cats: ['arte', 'ciencia'] };
  const c = await make(cfg); assert.deepEqual(c.data.cfg, cfg);
  for (const bad of [{ level: 7 }, { length: 'x' }, { cats: [] }, { cats: ['<b>'] }, { map: '' }]) assert.equal((await make({ ...cfg, ...bad })).status, 400);
});

/* ---------- partidas por turnos, avisos y perfiles ---------- */
const cfg = { level: 1, length: 'corta', map: 'mundo', cats: ['ciencia', 'historia'] };
const act = (code, what, p, body = {}) => call('POST', `/api/challenges/${code}/${what}`, { token: p.token, body });
test('Sabelotodo por turnos: cada quien en su turno, se puede salir y volver, y alguien gana', async () => {
  const a = await player('Ana'), b = await player('Beto'), c = (await call('POST', '/api/challenges', { token: a.token, body: { game: 'board', cfg, target: b.id } })).data, code = c.code;
  assert.deepEqual([c.match.turn, c.match.players.length, c.results.length], [0, 1, 0]);
  assert.equal((await act(code, 'roll', b)).status, 409);
  assert.equal((await act(code, 'result', a, { score: 99, correct: 1, total: 1, ms: 1 })).status, 409);
  const turn = async (p, rival) => {
    let v = (await act(code, 'roll', p)).data; const n = v.match.pend ? v.match.n : null;
    if (n === null) return v;
    assert.equal(v.match.pend.q.answer, undefined); assert.equal(v.match.pend.q.options.length, 4);
    const back = (await call('GET', '/api/challenges/' + code, { token: p.token })).data; // salir y volver: la misma pregunta
    assert.deepEqual([back.match.pend.q, back.match.pend.die], [v.match.pend.q, v.match.pend.die]);
    assert.equal((await call('GET', '/api/challenges/' + code, { token: rival.token })).data.match.pend, null);
    v = (await act(code, 'answer', p, { n, pick: 0, ms: 2000 })).data;
    const again = (await act(code, 'answer', p, { n, pick: 1, ms: 2000 })).data; assert.deepEqual(again.match.log, v.match.log);
    const e = v.match.log.at(-1); assert.equal(e.ok, e.good === 0); return v;
  };
  let v = await turn(a, b); assert.equal(v.match.turn, 1); assert.equal((await act(code, 'roll', a)).status, 409);
  assert.equal((await act(code, 'join', b)).data.match.players.length, 2);
  const most = process.env.PLAYBIT_URL ? 8 : 600; // contra otro servidor, pocas jugadas: limita las peticiones por minuto
  for (let i = 1; i < most && !v.match.over; i++) v = await turn(i % 2 ? b : a, i % 2 ? a : b);
  if (!v.match.over && most === 8) v = (await act(code, 'leave', a)).data;
  assert.ok(v.match.over); const win = v.results.find(r => r.score === 100); assert.equal(win.id, v.match.winner); assert.equal(v.results.length, 2);
  assert.ok((await call('GET', '/api/challenges', { token: b.token })).data[0].match.over); assert.equal((await act(code, 'roll', a)).status, 409);
});
test('Sabelotodo por turnos: abandonar da la victoria al otro y un reto se puede rechazar', async () => {
  const a = await player('Ana'), b = await player('Beto'), make = async () => (await call('POST', '/api/challenges', { token: a.token, body: { game: 'board', cfg, target: b.id } })).data.code;
  const one = await make(); await act(one, 'join', b); const v = (await act(one, 'leave', a)).data; assert.equal(v.match.winner, b.id); assert.equal(v.results.find(r => r.id === b.id).score, 100);
  const two = await make(); assert.equal((await act(two, 'decline', a)).status, 409); assert.equal((await act(two, 'decline', b)).data.declined.name, 'Beto');
});
test('une dos perfiles: puntos, semanas, retos, progreso y llaves', async () => {
  const a = await player('Web'), b = await player('App'), x = await player('Otro'), at = Date.now();
  const sync = (p, name, id, points) => call('POST', '/api/sync', { token: p.token, body: { name, avatar: 'gato', rounds: [{ id, game: 'math', points, at }] } });
  await sync(a, 'Web', 'a1', 300); await sync(b, 'App', 'b1', 450);
  const own = (await call('POST', '/api/challenges', { token: b.token, body: { game: 'math', cfg: { level: 1 }, target: x.id } })).data.code, dup = (await call('POST', '/api/challenges', { token: a.token, body: { game: 'board', cfg, target: b.id } })).data.code; await act(dup, 'join', b);
  const save = (points, more) => ({ name: 'Web', named: true, points, games: { math: { rounds: 1, points } }, levels: { math: 1 }, ach: {}, weeks: {}, days: { '2026-12-01': points }, ...more });
  assert.deepEqual((await call('POST', '/api/save', { token: a.token, body: { v: 0, save: save(300, { levels: { math: 4 }, ach: { primera: 5 } }) } })).data, { ok: true, v: 1 });
  const { code } = (await call('POST', '/api/link', { token: a.token, body: {} })).data; assert.match(code, /^[A-Z0-9]{8}$/);
  const j = (await call('POST', '/api/join', { token: b.token, body: { code: code.toLowerCase(), save: save(450, { levels: { math: 2, flags: 6 } }) } })).data;
  assert.deepEqual([j.id, j.points, j.save.points, j.save.levels, j.save.games.math, j.save.days['2026-12-01'], j.save.ach], [a.id, 750, 750, { math: 4, flags: 6 }, { rounds: 2, points: 750 }, 750, { primera: 5 }]);
  for (const t of [a.token, b.token]) assert.equal((await call('POST', '/api/session', { token: t, body: {} })).data.id, a.id);
  const rank = (await call('GET', '/api/ranking?period=week')).data; assert.equal(rank.find(r => r.id === a.id).points, 750); assert.ok(!rank.some(r => r.id === b.id));
  assert.equal((await call('GET', '/api/challenges/' + own, { token: x.token })).data.from.id, a.id); assert.equal((await call('GET', '/api/challenges/' + dup, { token: a.token })).data.match.over, true);
  assert.equal((await call('POST', '/api/join', { token: x.token, body: { code } })).status, 404); // un solo uso
  assert.equal((await sync(b, 'Web', 'b1', 450)).data.points, 750);
  assert.equal((await call('POST', '/api/save', { token: b.token, body: { v: 1, save: save(1) } })).data.ok, false);
});
test('la app instalada y una sesión borrada abren el mismo perfil', async () => {
  const r = await fetch(base + '/api/players', { method: 'POST', body: JSON.stringify({ name: 'Ina', avatar: 'gato' }) }), a = await r.json(), ck = r.headers.get('set-cookie'); assert.match(ck, /HttpOnly; Secure/);
  const s = await (await fetch(base + '/api/session', { method: 'POST', headers: { cookie: ck.split(';')[0] }, body: '{}' })).json(); assert.deepEqual([s.id, s.token], [a.id, a.token]);
  const { code } = (await call('POST', '/api/link', { token: a.token, body: { app: true } })).data, man = await (await fetch(base + '/api/app.webmanifest?k=' + code)).json(); assert.equal(man.start_url, '/?cuenta=' + code);
  for (let i = 0; i < 2; i++) { const j = (await call('POST', '/api/join', { body: { code } })).data; assert.equal(j.id, a.id); assert.equal((await call('POST', '/api/session', { token: j.token, body: {} })).data.id, a.id); }
  assert.equal((await call('POST', '/api/session', { body: {} })).data.id, null);
});
test('avisos: solo a servicios de push conocidos', async () => {
  const a = await player('Ana'), keys = { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' };
  const k = (await call('GET', '/api/push')).data.key; assert.equal(k.length, 87); assert.equal((await call('GET', '/api/push')).data.key, k);
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://localhost/x', 'https://fcm.googleapis.com.evil.com/x', 'https://127.0.0.1/']) assert.equal((await call('POST', '/api/push', { token: a.token, body: { endpoint, keys } })).status, 400);
  assert.equal((await call('POST', '/api/push', { token: a.token, body: { endpoint: 'https://fcm.googleapis.com/fcm/send/prueba-' + a.id, keys } })).status, 200);
  assert.equal((await call('POST', '/api/push/off', { token: a.token, body: { endpoint: 'https://fcm.googleapis.com/fcm/send/prueba-' + a.id } })).status, 200);
});
test('avisos: quién recibe qué', { skip: !!process.env.PLAYBIT_URL }, async () => {
  const sent = [], srv = createApp({ rateLimit: 1e6, deliver: async (s, m) => { sent.push([s.player, m.title]); return s.endpoint.includes('viejo') ? false : true; } }); await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b0 = base; base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const a = await player('Ana'), b = await player('Beto'), keys = { p256dh: 'BCVx', auth: 'BTBZ' }, names = { [a.id]: 'a', [b.id]: 'b' };
    for (const [p, e] of [[a, 'a'], [b, 'b'], [b, 'viejo']]) await call('POST', '/api/push', { token: p.token, body: { endpoint: 'https://fcm.googleapis.com/' + e, keys } });
    const got = async () => { await new Promise(r => setTimeout(r, 30)); return sent.splice(0).map(([p, t]) => names[p] + ': ' + t); };
    const c = (await call('POST', '/api/challenges', { token: a.token, body: { game: 'board', cfg, target: b.id } })).data; assert.deepEqual(await got(), ['b: Ana te retó', 'b: Ana te retó']);
    await act(c.code, 'join', b); assert.deepEqual(await got(), ['a: Te toca en Sabelotodo']);
    const v = (await act(c.code, 'roll', a)).data; if (v.match.pend) await act(c.code, 'answer', a, { n: v.match.n, pick: 0, ms: 1 }); assert.deepEqual(await got(), ['b: Te toca en Sabelotodo']);
    await act(c.code, 'leave', b); assert.deepEqual(await got(), ['a: ¡Ganaste en Sabelotodo!']);
  } finally { base = b0; srv.close(); }
});
test('une perfiles repetidos sin contar dos veces, los abra quien los abra primero', { skip: !!process.env.PLAYBIT_URL }, async () => {
  const { SCHEMA, createApi } = await import('../api.js'), { DatabaseSync } = await import('node:sqlite'), { join } = await import('../public/js/progress.js');
  for (const shared of [false, true]) for (const order of ['ab', 'ba']) {
    const d = new DatabaseSync(':memory:'), db = { get: (q, ...v) => d.prepare(q).get(...v), all: (q, ...v) => d.prepare(q).all(...v), run: (q, ...v) => d.prepare(q).run(...v), init: l => l.forEach(q => d.exec(q)), tx: l => { d.exec('BEGIN'); try { l.forEach(([q, ...v]) => d.prepare(q).run(...v)); d.exec('COMMIT'); } catch (e) { d.exec('ROLLBACK'); throw e; } } };
    const ask = api => async (path, token, body) => (await api(new Request('http://x/api/' + path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + token }, body: body && JSON.stringify(body) }), db, 'ip')).json();
    const before = ask(createApi({ repeated: [] })), dev = {};
    for (const [k, name, points] of [['a', 'Rol', 580], ['b', 'Rol dos', 1063]]) {
      const p = await before('players', '', { name, avatar: 'pan' }), s = { name, avatar: 'pan', named: k === 'b', points, games: { math: { rounds: points } }, levels: { [k]: 4 }, ach: {} }; dev[k] = { ...p, s, base: null };
      await before('sync', p.token, { name, avatar: 'pan', rounds: [{ id: 'r' + k, game: 'drive', points: Math.min(points, 1000), at: Date.now() }, ...(k === 'b' ? [{ id: 'q', game: 'math', points: 63, at: Date.now() }] : [])] });
      if (shared) { const r = await before('save', p.token, { v: 0, save: s }); dev[k].base = { id: p.id, v: r.v, save: s }; }
    }
    const api = ask(createApi({ repeated: [[dev.a.id, dev.b.id]] }));
    await Promise.all([api('ranking', ''), api('ranking', ''), ask(createApi({ repeated: [[dev.a.id, dev.b.id]] }))('ranking', '')]);
    assert.deepEqual((await api('ranking', '')).map(r => [r.id, r.name, r.points]), [[dev.b.id, 'Rol dos', 1643]]);
    const open = async x => { // lo que hace la app al abrirse y sincronizar (store.js)
      const id = (await api('session', x.token, {})).id; assert.equal(id, dev.b.id); await api('sync', x.token, { name: x.s.name, avatar: 'pan', rounds: [] });
      let b = x.base?.id === id ? x.base : { id, v: 0, save: null };
      for (let i = 0; i < 5; i++) {
        let r; if (b.save && JSON.stringify(b.save) === JSON.stringify(x.s)) { r = await api('save', x.token); if (r.v === b.v) break; } else { r = await api('save', x.token, { v: b.v, save: x.s }); if (r.ok) { b = { id, v: r.v, save: x.s }; break; } }
        x.s = join(b.save, x.s, r.save); b = { id, v: r.v, save: r.save };
      }
      x.base = b;
    };
    for (let i = 0; i < 3; i++) for (const k of order) await open(dev[k]);
    for (const k of 'ab') assert.deepEqual([dev[k].s.points, dev[k].s.games.math.rounds, dev[k].s.levels.a, dev[k].s.levels.b, dev[k].s.name], [1643, 1643, 4, 4, 'Rol dos'], `${k} ${shared} ${order}`);
    dev.a.s = { ...dev.a.s, points: 1700 }; await open(dev.a); await open(dev.b); assert.equal(dev.b.s.points, 1700); // y lo nuevo se sigue sumando
    assert.equal((await api('ranking', ''))[0].name, 'Rol dos');
  }
});
