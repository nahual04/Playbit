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
export const MAX_PLAYERS = 6, PRIZE = 20, WIN = 50; // cada acierto vale lo mismo en cualquier dificultad

/* ---------- la vía ---------- */
/** Mapas: nombre, duración en la que salen (null = todas) y recorrido de la vía. Cada duración tiene tres. */
export const MAPS = {
  mundo: ['Vuelta al mundo', null, [[-15.4, 10], [-9, 10.2], [-2, 10], [5, 10.2], [11.5, 9.6], [15.6, 6.2], [15.2, 1.2], [11, -1.6], [6.6, 0.6], [2.6, 4.2], [-2, 6.6], [-8, 6.7], [-13.6, 5.6], [-15.8, 1.6], [-15.6, -3.4], [-12.6, -7], [-8.8, -4.6], [-6.6, -0.4], [-2.4, 2.4], [2.6, 3.6], [8, 5.6], [11.3, 3.2], [10.6, -1.6], [8.6, -5.4], [3.6, -7.6], [-1.2, -9.9], [-5.6, -8], [-3.6, -4.4], [1.2, -4.4], [5, -6.9], [9.2, -9.8], [14.6, -9.4]]],
  playa: ['Playa', 'corta', [[-15.4,10],[-8,10.3],[0,10],[7,10.2],[12.6,9.2],[15.8,5.4],[14.4,1.2],[9,0],[2,0.6],[-5,0.2],[-11.5,-0.8],[-15,-4.4],[-12.6,-8.6],[-8,-8.6],[-5.2,-4.8],[-4.4,0.4],[-2,4.6],[3,5.6],[7,3.6],[8.6,0],[9.6,-4.6],[14.6,-8.6]]],
  desierto: ['Desierto', 'corta', [[-15.4,-9.6],[-9.6,-8.4],[-6,-3.6],[-5.2,2],[-7,7.4],[-11.6,9],[-15.2,5.6],[-13.4,1],[-8.6,-0.6],[-3,-0.4],[2.4,0],[5.2,-4],[6.6,-8.6],[11,-10.2],[15,-7.2],[14,-2],[9.4,1.4],[5,4.8],[4.8,9],[9,10.6],[14.6,9.6]]],
  nieve: ['Montaña nevada', 'media', [[-11.2,8.8],[-10.9,1.9],[-11,-5.7],[-7.1,-8.3],[-3.4,-6.2],[-3.5,0.6],[-4.3,6.5],[0.2,9],[2.3,7.7],[4.4,0.2],[4.4,-7.1],[7.3,-9.7],[11.8,-8.1],[15.5,-2.4],[16.6,3.5],[12.8,8.3],[7.8,5.5],[7.5,3.1],[2.2,-0.1],[-4.8,1],[-10.9,1.6],[-14.6,0.9]]],
  ciudad: ['Ciudad', 'media', [[15.4,10],[9.5,10.3],[1.9,10.4],[-4.4,9.8],[-11.5,9.6],[-15.8,5.5],[-15.5,1.1],[-10,0],[-4,0.8],[1.3,-0.7],[5.2,-3.8],[3,-8.8],[-2.4,-9.7],[-6.8,-7.7],[-7.5,-1.6],[-5.8,3.7],[-1.7,5.5],[4,5.6],[10,4.4],[13,-0.3],[11.5,-6],[14.8,-9.8]]],
  espacio: ['Espacio', 'larga', [[-15,10.9],[-5.3,11.1],[4,10.6],[12,10],[16,5.6],[16.1,-1.8],[13,-8.4],[7,-10.4],[-0.6,-10.1],[-9,-10.2],[-15,-7.4],[-16.2,-1.4],[-13.6,3.9],[-7,6.5],[1,6],[7.5,5.3],[11.5,0.7],[9.9,-4.2],[3,-5.8],[-4,-5.6],[-9.6,-3.6],[-10.2,0.3],[-6.9,2],[-2.5,0.9]]],
  selva: ['Selva', 'larga', [[-14.9,-10.8],[-8.2,-10.6],[-1.2,-10.7],[6.6,-11.3],[12.4,-9.9],[15.6,-6.5],[14.2,-2.5],[6.9,-1.6],[-0.3,-2.1],[-5.1,-2.7],[-13.2,-3.3],[-16,0.7],[-13,4.6],[-8.2,3.5],[-6.2,-1.8],[-2.6,-5.6],[1.7,-3.4],[2.3,1.8],[7.1,5.2],[12.1,3.2],[16.2,6.2],[13.9,11.1],[7,10],[1.4,9.6],[-5,10.2],[-9,10.9],[-14.2,9.3]]],
};
export const mapsFor = length => Object.keys(MAPS).filter(k => !MAPS[k][1] || MAPS[k][1] === length);
export const BRIDGE = 1.95;
/** Recorrido suave: at(s) da el punto y la dirección a s metros de la salida. */
export function makeTrack(map = 'mundo') {
  const P = (MAPS[map] || MAPS.mundo)[2], fine = [], end = (i, j) => [2 * P[i][0] - P[j][0], 2 * P[i][1] - P[j][1]], K = [end(0, 1), ...P, end(P.length - 1, P.length - 2)];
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
export const makeGame = (players, length, cats, map = 'mundo') => { const t = tints(players.map(p => p.avatar)); return { length, map, cats: themesOf(cats), turn: 0, round: 1, used: [], players: players.map((p, i) => ({ ...p, tint: t[i], pos: 0, ok: 0, asked: 0 })) }; };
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
/* ---------- retos ---------- */
/** En un reto cada quien juega solo, en el mismo tablero y con los mismos dados, con estos turnos como máximo. */
export const DUEL_TURNS = { corta: 10, media: 15, larga: 20 };
export const DUEL_SECS = 30; // segundos para contestar cada pregunta
const clean = c => ({ length: LENGTHS[c?.length] ? c.length : 'corta', cats: themesOf(c?.cats), map: mapsFor(LENGTHS[c?.length] ? c.length : 'corta').includes(c?.map) ? c.map : 'mundo', level: LEVELS[c?.level - 1] ? c.level : 1 });
/** Partida de un reto a partir de su configuración. */
export const makeDuel = (cfg, seed, me) => { const c = clean(cfg); return { ...makeGame([{ name: me.name, avatar: me.avatar, me: true, level: c.level }], c.length, c.cats, c.map), duel: { seed, turns: DUEL_TURNS[c.length] } }; };
export const duelDie = (seed, turn) => rng(`${seed}:dado:${turn}`).int(1, 6);
/** Marca: la casilla alcanzada o, si llegó a la meta, una más por cada turno que le sobró. Más es mejor. */
export const duelMark = (length, pos, used) => { const goal = LENGTHS[length][1] + 1; return pos < goal ? pos : goal + DUEL_TURNS[length] - used; };
export const duelText = (cfg, mark) => { const { length } = clean(cfg), goal = LENGTHS[length][1] + 1; if (mark < goal) return mark ? `Casilla ${mark}` : 'Salida'; const n = goal + DUEL_TURNS[length] - mark; return `Meta en ${n} turno${n === 1 ? '' : 's'}`; };
export const duelName = cfg => { const c = clean(cfg); return `${LEVELS[c.level - 1]}, ${MAPS[c.map][0]}`; };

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
