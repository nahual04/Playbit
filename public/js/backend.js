// Conexión con otros jugadores. La misma interfaz sobre tres medios:
//  - 'server'   el servidor de este proyecto (server.js en Node, worker.js en Cloudflare)
//  - 'artifact' la base compartida de claude.ai, cuando la app se publica allí
//  - 'local'    sin conexión: se juega igual y las rondas quedan en cola
import { weekKey, levelOf, newSeed } from './core.js';
import * as match from './match.js';

const KEY = 'playbit:auth';
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
const CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function serverBackend() {
  let auth = read(KEY);
  const call = async (method, path, body) => {
    const r = await fetch('api/' + path, { method, headers: { 'content-type': 'application/json', ...(auth && { authorization: 'Bearer ' + auth.token }) }, body: body && JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || 'No se pudo conectar'), { status: r.status });
    return data;
  };
  const keep = a => { auth = a; write(KEY, a); };
  /** Comprueba quién es este dispositivo. Si se borró la llave, la cookie del mismo navegador abre el mismo perfil. */
  const session = async () => { const s = await call('POST', 'session', {}); keep(s.id ? { id: s.id, token: s.token || auth.token } : null); };
  const ensure = async p => { if (!auth) await session(); if (!auth) keep(await call('POST', 'players', { name: p.name, avatar: p.avatar })); };
  const act = what => async (p, code, body = {}) => { await ensure(p); return call('POST', `challenges/${code}/${what}`, body); };
  return {
    kind: 'server', session,
    get id() { return auth?.id; },
    /** Abre aquí el perfil de otro dispositivo. Si este ya tenía uno, el servidor los une. */
    async join(code, save) { const r = await call('POST', 'join', { code, save }); keep({ id: r.id, token: r.token || auth.token }); return r; },
    link: app => call('POST', 'link', { app }),
    pull: () => call('GET', 'save'), push: (v, save) => call('POST', 'save', { v, save }),
    pushKey: async () => (await call('GET', 'push')).key, pushOn: sub => call('POST', 'push', sub), pushOff: endpoint => call('POST', 'push/off', { endpoint }),
    async sync(state) {
      await ensure(state);
      const rounds = state.queue.slice(0, 200);
      try { await call('POST', 'sync', { name: state.name, avatar: state.avatar, rounds }); }
      catch (e) { if (e.status === 401) keep(null); throw e; }
      return rounds.map(r => r.id);
    },
    ranking: period => call('GET', 'ranking?period=' + period),
    async create(p, c) { await ensure(p); return call('POST', 'challenges', c); },
    get: code => call('GET', 'challenges/' + encodeURIComponent(code)),
    async mine() { return auth ? call('GET', 'challenges') : []; },
    result: act('result'), decline: act('decline'), enter: act('join'), roll: act('roll'), answer: act('answer'), leave: act('leave'),
  };
}

function artifactBackend(db, id) {
  const player = db.doc('players/' + id), save = db.doc(`data/users/${id}/save`);
  const hide = c => {
    const rs = Object.values(c.results || {}).sort((a, b) => b.score - a.score || a.ms - b.ms);
    const played = rs.some(r => r.id === id);
    const { match: m, faces, ...o } = c; // la partida por turnos se guarda como texto para cambiarla entera
    return { ...o, results: played ? rs : rs.map(({ score, correct, total, ms, ...r }) => r), ...(m && { match: match.show(JSON.parse(m), id, faces) }) };
  };
  const act = change => async (p, code, body = {}) => {
    const c = await get(code), M = JSON.parse(c.match); change(M, c, body);
    const faces = { [id]: { name: p.name, avatar: p.avatar } }, results = M.over && M.players.length > 1 ? Object.fromEntries(match.marks(M).map(r => [r.id, { ...r, ...{ ...c.faces, ...faces }[r.id], at: Date.now() }])) : {};
    await db.doc('challenges/' + c.code).update({ match: JSON.stringify(M), faces, results }); return hide(await get(code));
  };
  const get = async code => {
    if (!/^[A-Z0-9]{6}$/i.test(code)) throw new Error('Ese reto no existe');
    const s = await db.doc('challenges/' + code.toUpperCase()).get();
    if (!s.exists) throw new Error('Ese reto no existe');
    return s.data();
  };
  return {
    kind: 'artifact', id,
    async load() { const s = await save.get(); return s.exists ? s.data().state : null; },
    async sync(state) {
      const ids = state.queue.map(r => r.id);
      const week = weekKey(), pts = Object.entries(state.weeks || {}).find(([k]) => k === week)?.[1] || 0;
      await player.set({ name: state.name, avatar: state.avatar, points: state.points, weekKey: week, week: pts, at: Date.now() });
      await save.set({ state: { ...state, queue: [] } });
      return ids;
    },
    async ranking(period) {
      const col = db.collection('players');
      const s = await (period === 'week' ? col.where('weekKey', '==', weekKey()).orderBy('week', 'desc') : col.orderBy('points', 'desc')).limit(100).get();
      return s.docs.map(d => ({ id: d.id, ...d.data() })).map(p => ({ id: p.id, name: p.name, avatar: p.avatar, points: period === 'week' ? p.week : p.points, level: levelOf(p.points) })).filter(p => p.points > 0);
    },
    async create(p, { game, cfg, target }) {
      const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => CODE[b % CODE.length]).join('');
      const c = { code, game, cfg, seed: newSeed(), at: Date.now(), target: target || null, from: { id, name: p.name, avatar: p.avatar }, results: {}, ...(game === 'board' && { match: JSON.stringify(match.newMatch(id)), faces: { [id]: { name: p.name, avatar: p.avatar } } }) };
      await db.doc('challenges/' + code).set(c);
      return hide(c);
    },
    get: async code => hide(await get(code)),
    async mine() {
      const s = await db.collection('challenges').orderBy('at', 'desc').limit(300).get();
      return s.docs.map(d => d.data()).filter(c => c.from?.id === id || c.target === id || c.results?.[id] || c.faces?.[id]).slice(0, 40).map(hide);
    },
    enter: act(M => match.join(M, id)), leave: act(M => match.leave(M, id)),
    roll: act((M, c) => match.roll(M, c.cfg, c.seed, id)), answer: act((M, c, b) => match.reply(M, id, b.n, b.pick, b.ms)),
    async decline(p, code) { await db.doc('challenges/' + code).update({ declined: { at: Date.now(), name: p.name, avatar: p.avatar } }); return hide(await get(code)); },
    async result(p, code, r) {
      const c = await get(code);
      if (!c.results?.[id]) await db.doc('challenges/' + c.code).update({ results: { [id]: { ...r, id, name: p.name, avatar: p.avatar, at: Date.now() } } });
      return hide(await get(code));
    },
  };
}

const offline = () => { throw new Error('Sin conexión con el servidor de playbit'); };
const localBackend = { kind: 'local', id: null, sync: offline, ranking: offline, create: offline, get: offline, mine: offline, result: offline };

export async function connect() {
  if (window.claude?.use) {
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      const id = await user?.id();
      if (db && id) return artifactBackend(db, id);
    } catch { /* seguimos en local */ }
    return localBackend;
  }
  try {
    const r = await fetch('api/health');
    if (r.ok && (await r.json()).app === 'playbit') return serverBackend();
    if (r.status === 404) return { ...localBackend, alone: true }; // alojamiento estático, como GitHub Pages: no hay servidor
  } catch { /* sin red */ }
  return localBackend;
}
