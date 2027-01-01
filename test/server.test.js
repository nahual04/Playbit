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

test('retos de Sabelotodo: guarda tablero, temas y dificultad, y acepta más de 10 preguntas', async () => {
  const a = await player('Ada'), make = cfg => call('POST', '/api/challenges', { token: a.token, body: { game: 'board', cfg } }), cfg = { level: 6, length: 'larga', map: 'selva', cats: ['arte', 'ciencia'] };
  const c = await make(cfg); assert.deepEqual(c.data.cfg, cfg);
  for (const bad of [{ level: 7 }, { length: 'x' }, { cats: [] }, { cats: ['<b>'] }, { map: '' }]) assert.equal((await make({ ...cfg, ...bad })).status, 400);
  const send = score => call('POST', `/api/challenges/${c.data.code}/result`, { token: a.token, body: { score, correct: 14, total: 20, ms: 1000 } });
  assert.equal((await send(101)).status, 400); assert.equal((await send(57)).data.results[0].score, 57);
});
