// Reto de Sabelotodo por turnos: una sola partida compartida que avanza cuando cada jugador hace su turno.
// Sin interfaz. Lo usan el servidor (api.js) y la versión de claude.ai (backend.js); el dado y la respuesta correcta los decide quien guarda la partida.
import { rng } from './core.js';
import { LENGTHS, MAX_PLAYERS, THEMES, makeSquares, move, question, themesOf } from './board.js';

export const SECS = 30; // segundos para contestar
export const WON = 100; // marca del ganador; la de los demás es su casilla
const LOG = 60;
export class Wrong extends Error { constructor(msg) { super(msg); this.status = 409; } }
const seat = id => ({ id, pos: 0, ok: 0, asked: 0, ms: 0 });
/** turn puede apuntar a un asiento vacío: quien creó el reto ya jugó y falta que alguien lo acepte. */
export const newMatch = id => ({ n: 0, round: 1, turn: 0, players: [seat(id)], used: [], log: [], pend: null, over: false, winner: null });
export const seatOf = (M, id) => M.players.findIndex(p => p.id === id);
/** Se puede entrar mientras no acabe la primera ronda. */
export const joinable = M => !M.over && M.round === 1 && M.players.length < MAX_PLAYERS;
export const turnOf = M => (M.over ? null : M.players[M.turn]?.id ?? null);

export function join(M, id) {
  if (seatOf(M, id) >= 0) return M;
  if (!joinable(M)) throw new Wrong(M.over ? 'Esta partida ya terminó' : 'Esta partida ya empezó y no admite más jugadores');
  M.players.push(seat(id)); return M;
}
function next(M) {
  M.n++; M.pend = null; if (M.over) return;
  do { M.turn++; if (M.turn >= M.players.length) { if (M.players.length < 2) return; M.turn = 0; M.round++; } } while (M.players[M.turn].out);
}
const write = (M, e) => { M.log = [...M.log, { n: M.n, p: M.turn, ...e }].slice(-LOG); };
/** Tira el dado. En una señal el turno acaba ahí; en las demás casillas queda la pregunta pendiente (la misma aunque se salga y se vuelva). */
export function roll(M, cfg, seed, id, now = Date.now()) {
  if (M.over) throw new Wrong('La partida ya terminó');
  if (turnOf(M) !== id) throw new Wrong('Aún no es tu turno');
  if (M.pend) return M;
  const p = M.players[M.turn], r = rng(`${seed}:turno:${M.n}`), die = r.int(1, 6), mv = move(M, makeSquares(LENGTHS[cfg.length][1], cfg.cats), die);
  if (mv.then !== null) { p.pos = mv.then; write(M, { die, from: mv.from, to: mv.to, then: mv.then }); next(M); return M; }
  const goal = mv.square.type === 'goal', cat = goal ? r.pick(themesOf(cfg.cats)) : mv.square.cat;
  M.pend = { die, from: mv.from, to: mv.to, goal, at: now, q: question(cat, cfg.level, M.used, r) }; return M;
}
/** Contesta la pregunta pendiente del turno n. pick = opción elegida, o -1 si se acabó el tiempo. Repetir el envío no cuenta dos veces. */
export function reply(M, id, n, pick, ms) {
  if (n < M.n && M.log.some(e => e.n === n && M.players[e.p].id === id)) return M;
  if (turnOf(M) !== id || n !== M.n || !M.pend) throw new Wrong('Ese turno ya pasó');
  const { die, from, to, goal, q } = M.pend, p = M.players[M.turn], good = q.options.indexOf(q.answer), ok = pick === good;
  p.asked++; p.ms += Math.max(0, Math.min(SECS * 1000, Math.round(ms) || 0)); if (ok) { p.ok++; p.pos = to; }
  M.used = [...M.used, q.key].slice(-200); write(M, { die, from, to, then: null, ok, good }); if (ok && goal) { M.over = true; M.winner = id; } next(M); return M;
}
/** Abandona. Si solo queda un jugador, gana. */
export function leave(M, id) {
  const i = seatOf(M, id); if (i < 0 || M.over || M.players[i].out) return M;
  M.players[i].out = true; const left = M.players.filter(p => !p.out);
  if (left.length < 2) { M.over = true; M.pend = null; M.winner = M.players.length > 1 && left[0] ? left[0].id : null; } else if (M.turn === i) next(M);
  return M;
}
/** Marcas finales, en el mismo formato que los demás retos. */
export const marks = M => M.players.map(p => ({ id: p.id, score: p.id === M.winner ? WON : p.pos, correct: p.ok, total: Math.max(1, p.asked), ms: p.ms }));
/** Lo que se enseña a `me`: la pregunta solo a quien le toca y nunca con la respuesta. names = { id: { name, avatar } }. */
export function show(M, me, names, { brief = false, now = Date.now() } = {}) {
  const mine = M.pend && turnOf(M) === me, { q } = M.pend || {};
  return {
    n: M.n, round: M.round, turn: M.turn, over: M.over, winner: M.winner, open: joinable(M), log: brief ? undefined : M.log,
    players: M.players.map(p => ({ ...p, name: 'Jugador', avatar: 'zorro', ...names[p.id] })),
    pend: mine && !brief ? { die: M.pend.die, from: M.pend.from, to: M.pend.to, goal: M.pend.goal, left: Math.round(Math.max(10, Math.min(SECS, SECS + 8 - (now - M.pend.at) / 1000))), q: { cat: THEMES[q.cat] ? q.cat : 'ciencia', q: q.q, flag: q.flag, flags: q.flags, options: q.options } } : null,
  };
}
