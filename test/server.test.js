import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.js';

const srv = createApp({ rateLimit: 1e6 });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}`;
test.after(() => srv.close());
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
