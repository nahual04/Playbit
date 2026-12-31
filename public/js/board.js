// Sabelotodo: el tablero (vía con puentes, casillas y señales) y las reglas de la partida. Sin interfaz, con pruebas.
import { rng, twins } from './core.js';
import { COUNTRIES } from './countries.js';
import { TRIVIA } from './trivia.js';
import { INVENTOS } from './inventos.js';
import { EXPERTOS } from './expertos.js';

/** Temas: nombre, icono y color de sus casillas. */
export const THEMES = {
  ciencia: ['Ciencia', 'flask', '#2f7cf6'], historia: ['Historia', 'scroll', '#b8692a'], geografia: ['Geografía', 'globe-hemisphere-west', '#0c9d8a'], arte: ['Arte y cultura', 'palette', '#e0428f'],
  deporte: ['Deporte', 'soccer-ball', '#f07a13'], naturaleza: ['Naturaleza', 'leaf', '#4a9e2f'], inventos: ['Inventos', 'gear-six', '#7a4fe0'], banderas: ['Banderas', 'flag', '#d6322f'],
};
export const LENGTHS = { corta: ['Corta', 24], media: ['Media', 38], larga: ['Larga', 54] };
/** Dificultad de las preguntas de cada jugador: los tres primeros, para toda la familia; los tres últimos, para adultos. */
export const LEVELS = ['Fácil', 'Medio', 'Difícil', 'Experto', 'Maestro', 'Genio'];
export const MAX_PLAYERS = 6, PRIZE = [0, 10, 20, 30, 40, 50, 60], WIN = 50;

/* ---------- la vía ---------- */
const POINTS = [[-15.4, 10], [-9, 10.2], [-2, 10], [5, 10.2], [11.5, 9.6], [15.6, 6.2], [15.2, 1.2], [11, -1.6], [6.6, 0.6], [2.6, 4.2], [-2, 6.6], [-8, 6.7], [-13.6, 5.6], [-15.8, 1.6], [-15.6, -3.4], [-12.6, -7], [-8.8, -4.6], [-6.6, -0.4], [-2.4, 2.4], [2.6, 3.6], [8, 5.6], [11.3, 3.2], [10.6, -1.6], [8.6, -5.4], [3.6, -7.6], [-1.2, -9.9], [-5.6, -8], [-3.6, -4.4], [1.2, -4.4], [5, -6.9], [9.2, -9.8], [14.6, -9.4]];
export const BRIDGE = 1.95;
/** Recorrido suave: at(s) da el punto y la dirección a s metros de la salida. */
export function makeTrack() {
  const P = POINTS, fine = [], end = (i, j) => [2 * P[i][0] - P[j][0], 2 * P[i][1] - P[j][1]], K = [end(0, 1), ...P, end(P.length - 1, P.length - 2)];
  for (let i = 1; i < K.length - 2; i++) { // Catmull-Rom centrípeta
    const [a, b, c, d] = K.slice(i - 1, i + 3), g = (p, q) => Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1])), t1 = g(a, b), t2 = t1 + g(b, c), t3 = t2 + g(c, d);
    for (let k = 0; k < 24; k++) {
      const t = t1 + (k / 24) * (t2 - t1), mix = (p, q, x, y) => [0, 1].map(n => (p[n] * (y - t) + q[n] * (t - x)) / (y - x));
      const A = mix(a, b, 0, t1), B = mix(b, c, t1, t2), C = mix(c, d, t2, t3); fine.push(mix(mix(A, B, 0, t2), mix(B, C, t1, t3), t1, t2));
    }
  }
  fine.push(P[P.length - 1]);
  const S = [0]; for (let i = 1; i < fine.length; i++) S.push(S[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const L = S[S.length - 1], cross = [];
  for (let i = 0; i < fine.length - 1; i++) for (let j = i + 12; j < fine.length - 1; j++) {
    const [a, b, c, d] = [fine[i], fine[i + 1], fine[j], fine[j + 1]], o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) cross.push([S[i], S[j]]);
  }
  const over = cross.map((c, i) => c[i % 2 ? 0 : 1]), under = cross.map((c, i) => c[i % 2 ? 1 : 0]); // unas veces pasa por encima el tramo de ida y otras el de vuelta
  const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const at = s => {
    s = Math.max(0, Math.min(L, s)); let i = 1; while (i < S.length - 1 && S[i] < s) i++;
    const k = (s - S[i - 1]) / (S[i] - S[i - 1] || 1), a = fine[i - 1], b = fine[i], p = fine[Math.max(0, i - 2)], q = fine[Math.min(fine.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, y: Math.max(0, ...over.map(o => BRIDGE * ease((5.2 - Math.abs(s - o)) / 3.4))), dx: (q[0] - p[0]) / l, dz: (q[1] - p[1]) / l };
  };
  return { L, at, over, under };
}
/** Sitio de cada casilla (0 = salida, n + 1 = meta). Ninguna cae debajo de un puente, donde no se vería. */
export function places(track, n) {
  const HID = 1.75, from = 2.6, to = track.L - 1.6, gaps = track.under.map(u => [u - HID, u + HID]).sort((a, b) => a[0] - b[0]);
  const free = to - from - gaps.length * HID * 2, step = free / n, real = s => { for (const [a, b] of gaps) if (s > a) s += b - a; return s; };
  const list = Array.from({ length: n }, (_, i) => { const a = real(from + i * step + 0.001), b = real(from + (i + 1) * step - 0.001), cut = gaps.find(g => a < g[0] && b > g[1]); return cut ? (cut[0] - a > b - cut[1] ? [a, cut[0]] : [cut[1], b]) : [a, b]; });
  return [[0, 2.3], ...list, [to + 0.3, track.L + 1.6]].map(([a, b], i) => ({ a, b, s: i ? Math.min(track.L, (a + b) / 2) : 1 }));
}

/* ---------- casillas ---------- */
/** Temas elegidos, siempre en el mismo orden; si no hay ninguno, todos. */
export const themesOf = cats => { const all = Object.keys(THEMES), l = all.filter(k => cats?.includes(k)); return l.length ? l : all; };
/** Casillas de un tablero de n: preguntas de colores por tema y señales que adelantan (verdes) o atrasan (rojas). */
export function makeSquares(n, cats) {
  const r = rng('expreso' + n), T = themesOf(cats), sq = [{ type: 'start' }], sign = i => i > 2 && i < n - 1 && i % 5 === 4;
  const go = [2, 4, 1, 3, 5], back = [3, 1, 4, 2, 5]; let bag = [], last = '', k = 0;
  for (let i = 1; i <= n; i++) {
    if (sign(i)) { const up = k % 2 === 0, l = up ? go : back; let j = k++ >> 1, m = l[j % 5]; while (sign(i + (up ? m : -m)) || i + (up ? m : -m) > n || i - m < 0) m = l[++j % 5]; sq.push({ type: up ? 'go' : 'back', n: m }); continue; }
    if (!bag.length) { bag = r.shuffle(T); if (bag[0] === last) bag.push(bag.shift()); }
    sq.push({ type: 'ask', cat: (last = bag.shift()) });
  }
  return [...sq, { type: 'goal' }];
}

/* ---------- partida ---------- */
/** Avatares repetidos: cada copia lleva otro color (0 = el original). */
export const tints = list => list.map((a, i) => list.slice(0, i).filter(b => b === a).length);
export const makeGame = (players, length, cats) => { const t = tints(players.map(p => p.avatar)); return { length, cats: themesOf(cats), turn: 0, round: 1, used: [], players: players.map((p, i) => ({ ...p, tint: t[i], pos: 0, ok: 0, asked: 0 })) }; };
export const skin = p => 'avatar:' + p.avatar + (p.tint ? ':' + p.tint : '');
/** Mueve la ficha del turno: a dónde llega con el dado y, si hay señal, a dónde la manda. */
export function move(G, squares, die) {
  const p = G.players[G.turn], to = Math.min(squares.length - 1, p.pos + die), q = squares[to];
  return { from: p.pos, to, square: q, then: q.type === 'go' ? to + q.n : q.type === 'back' ? to - q.n : null };
}
/** Cierra el turno. Con pregunta: si acierta se queda, y si falla vuelve a donde estaba. */
export function close(G, mv, ok) {
  const p = G.players[G.turn];
  if (mv.then !== null) p.pos = mv.then; else { p.asked++; if (ok) { p.ok++; p.pos = mv.to; } }
  const won = ok && mv.square.type === 'goal';
  if (!won) { G.turn = (G.turn + 1) % G.players.length; if (!G.turn) G.round++; }
  return { won };
}
/** Clasificación: por casilla y, a igualdad, por aciertos. Los empates comparten lugar. */
export const standings = G => { const v = p => p.pos * 1000 + p.ok, l = [...G.players].sort((a, b) => v(b) - v(a)); return l.map(p => ({ ...p, place: 1 + l.filter(o => v(o) > v(p)).length })); };

/** Pregunta del tema y dificultad pedidos que no haya salido hace poco. seen = claves ya vistas, de más antigua a más reciente. */
export function question(cat, diff, seen, r) {
  const fresh = (l, key) => { const age = new Map(seen.map((k, i) => [k, i + 1])), min = Math.min(...l.map(x => age.get(key(x)) || 0)); return r.pick(l.filter(x => (age.get(key(x)) || 0) === min)); };
  if (cat === 'banderas' && diff < 6) { // en Experto y Maestro es al revés: se da el país y se elige entre cuatro banderas
    const flip = diff > 3, tier = flip ? diff - 2 : diff, id = x => (flip ? 'r:' : 'b:') + x.code, c = fresh(COUNTRIES.filter(x => x.tier === tier), id), other = COUNTRIES.filter(o => o.code !== c.code && !twins(o.code, c.code)), near = other.filter(o => o.region === c.region && o.tier <= Math.max(2, tier));
    const wrong = r.shuffle(near.length > 2 ? near : other).slice(0, 3);
    if (flip) return { key: id(c), cat, flags: true, q: `¿Cuál es la bandera de ${c.name}?`, answer: c.code, options: r.shuffle([c, ...wrong]).map(o => o.code) };
    return { key: id(c), cat, flag: c.code, q: '¿De qué país es esta bandera?', answer: c.name, options: r.shuffle([c, ...wrong]).map(o => o.name) };
  }
  const q = fresh((diff > 3 ? EXPERTOS : cat === 'inventos' ? INVENTOS : TRIVIA).filter(x => (x.cat || 'inventos') === cat && x.diff === diff), x => x.q);
  return { key: q.q, cat, q: q.q, answer: q.answer, options: r.shuffle(q.options) };
}
/** Probabilidad de que la app acierte según su nivel. */
export const botHits = (diff, r) => r() < [0, 0.5, 0.68, 0.84, 0.87, 0.9, 0.93][diff];
