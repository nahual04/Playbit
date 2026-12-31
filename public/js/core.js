// Lógica del juego sin DOM: azar con semilla, puntos, niveles y generadores de preguntas.
import { COUNTRIES } from './countries.js';
import { TRIVIA } from './trivia.js';

/* ---------- azar reproducible: la misma semilla da la misma partida a los dos rivales ---------- */
export function rng(seed) {
  let h = 1779033703 ^ String(seed).length;
  for (const c of String(seed)) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.int = (min, max) => min + Math.floor(f() * (max - min + 1));
  f.pick = l => l[Math.floor(f() * l.length)];
  f.shuffle = l => {
    const o = [...l];
    for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    return o;
  };
  return f;
}
export const newSeed = () => Math.random().toString(36).slice(2, 10);

/* ---------- niveles y puntos ---------- */
export const levelStart = n => 50 * (n - 1) * n; // 0, 100, 300, 600, 1000...
export const levelOf = pts => Math.floor((1 + Math.sqrt(1 + (4 * Math.max(0, pts)) / 50)) / 2 + 1e-9);
export function levelInfo(pts) {
  const level = levelOf(pts), from = levelStart(level), to = levelStart(level + 1);
  return { level, from, to, into: pts - from, need: to - from, pct: (pts - from) / (to - from) };
}
export const DIFF = { 1: 'Fácil', 2: 'Medio', 3: 'Difícil' };
const BASE = { 1: 10, 2: 20, 3: 30 };
const MULT = { swipe: 0.5, choice: 1, voice: 1.5, write: 1.5 };
export const pointsFor = (diff, mode = 'choice') => BASE[diff] * (MULT[mode] ?? 1);
export const ROUND_LEN = 10;
export const VERSUS_BONUS = 50;

/** Dificultad de cada pregunta: fija, o creciente si se elige "mixta" (0). */
export const ladder = (diff, n = ROUND_LEN) => Array.from({ length: n }, (_, i) => diff || (i < n * 0.4 ? 1 : i < n * 0.7 ? 2 : 3));

/* ---------- texto ---------- */
export const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export function lev(a, b) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = c;
  }
  return p[b.length];
}

/* ---------- banderas ---------- */
// Banderas iguales o casi: nunca se usan una como respuesta falsa de la otra.
const TWINS = [['TD', 'RO'], ['ID', 'MC'], ['NL', 'LU'], ['AD', 'RO'], ['AD', 'MD'], ['AD', 'TD'], ['MD', 'RO'], ['MD', 'TD']];
const twins = (a, b) => TWINS.some(t => t.includes(a) && t.includes(b));
export const byCode = Object.fromEntries(COUNTRIES.map(c => [c.code, c]));
export const REGIONS = ['Europa', 'América', 'Asia', 'África', 'Oceanía'];
const spoken = COUNTRIES.flatMap(c => [c.name, ...c.alias].map(n => ({ c, n: norm(n) })));

/** Países que encajan con lo dicho. Gana el nombre más largo: "Guinea Ecuatorial" no cuenta como "Guinea". */
export function heardCountries(text) {
  const t = ' ' + norm(text) + ' ';
  const exact = spoken.filter(s => t.includes(' ' + s.n + ' '));
  if (exact.length) {
    const max = Math.max(...exact.map(s => s.n.length));
    return exact.filter(s => s.n.length === max).map(s => s.c.code);
  }
  const q = t.trim().replace(/^(es |la bandera de |bandera de |el |la |los |las )+/, '');
  const near = spoken.map(s => ({ ...s, d: lev(q, s.n) })).filter(s => s.d <= (s.n.length >= 9 ? 2 : s.n.length >= 5 ? 1 : 0));
  const min = Math.min(...near.map(s => s.d));
  return near.filter(s => s.d === min).map(s => s.c.code);
}
export const saidCountry = (texts, code) => texts.some(t => heardCountries(t).some(c => c === code || (twins(c, code))));

function flagQuestions(r, { mode = 'choice', diff = 0, region = '' }) {
  const pool = COUNTRIES.filter(c => !region || c.region === region);
  const used = new Set();
  return ladder(diff).map(d => {
    // Si la región no tiene suficientes de ese nivel, se toma el nivel más cercano
    const free = pool.filter(c => !used.has(c.code));
    const near = Math.min(...free.map(c => Math.abs(c.tier - d)));
    const c = r.pick(free.filter(c => Math.abs(c.tier - d) === near));
    used.add(c.code);
    const others = COUNTRIES.filter(o => o.code !== c.code && !twins(o.code, c.code));
    const close = others.filter(o => o.region === c.region && (d === 3 || o.tier <= Math.max(d, c.tier)));
    const wrong = r.shuffle(close.length >= 2 ? close : others);
    const q = { kind: 'flag', mode, diff: c.tier, code: c.code, answer: c.name };
    if (mode === 'swipe') { q.truth = r() < 0.5; q.shown = q.truth ? c.name : wrong[0].name; }
    if (mode === 'choice') q.options = r.shuffle([c.name, wrong[0].name, wrong[1].name]);
    return q;
  });
}

/* ---------- trivia ---------- */
function triviaQuestions(r, { diff = 0, cat = '' }) {
  const pool = r.shuffle(TRIVIA.filter(q => !cat || q.cat === cat));
  return ladder(diff).map(d => {
    pool.sort((a, b) => Math.abs(a.diff - d) - Math.abs(b.diff - d)); // orden estable: conserva la mezcla
    const q = pool.shift();
    return { kind: 'trivia', mode: 'choice', diff: q.diff, cat: q.cat, q: q.q, answer: q.answer, options: r.shuffle(q.options) };
  });
}

/* ---------- mates ---------- */
export const OPS = { suma: '+', resta: '−', multi: '×', divi: '÷' };
export function mathProblem(r, d, op) {
  op = op || r.pick(Object.keys(OPS));
  let a, b, c, text, ans;
  if (op === 'suma') {
    if (d === 1) { a = r.int(3, 30); b = r.int(2, 30); text = `${a} + ${b}`; ans = a + b; }
    else if (d === 2) { a = r.int(25, 180); b = r.int(18, 150); text = `${a} + ${b}`; ans = a + b; }
    else { a = r.int(120, 800); b = r.int(110, 700); c = r.int(12, 90); text = `${a} + ${b} + ${c}`; ans = a + b + c; }
  } else if (op === 'resta') {
    if (d === 1) { a = r.int(10, 40); b = r.int(2, a - 1); text = `${a} − ${b}`; ans = a - b; }
    else if (d === 2) { a = r.int(80, 250); b = r.int(18, a - 10); text = `${a} − ${b}`; ans = a - b; }
    else { a = r.int(480, 990); b = r.int(110, 380); c = r.int(12, 90); text = `${a} − ${b} − ${c}`; ans = a - b - c; }
  } else if (op === 'multi') {
    if (d === 1) { a = r.int(2, 10); b = r.int(2, 9); text = `${a} × ${b}`; ans = a * b; }
    else if (d === 2) { a = r.int(11, 35); b = r.int(3, 9); text = `${a} × ${b}`; ans = a * b; }
    else { a = r.int(12, 29); b = r.int(11, 19); c = r.int(5, 60); text = `${a} × ${b} + ${c}`; ans = a * b + c; }
  } else {
    if (d === 1) { b = r.int(2, 9); ans = r.int(2, 9); text = `${b * ans} ÷ ${b}`; }
    else if (d === 2) { b = r.int(3, 12); ans = r.int(11, 25); text = `${b * ans} ÷ ${b}`; }
    else { b = r.int(6, 15); a = r.int(12, 40); c = r.int(3, 30); ans = a + c; text = `${a * b} ÷ ${b} + ${c}`; }
  }
  return { op, text, answer: ans };
}
function mathQuestions(r, { mode = 'choice', diff = 0, op = '' }) {
  const seen = new Set();
  return ladder(diff).map(d => {
    let p; do p = mathProblem(r, d, op); while (seen.has(p.text));
    seen.add(p.text);
    const q = { kind: 'math', mode, diff: d, op: p.op, q: p.text, answer: String(p.answer) };
    if (mode === 'choice') {
      const o = new Set([p.answer]);
      const steps = p.answer > 40 ? [10, -10, 1, -1, 2, -2, 20, -20, 11, -9] : [1, -1, 2, -2, 3, -3, 4, 5, 10];
      while (o.size < 4) { const v = p.answer + r.pick(steps); if (v >= 0) o.add(v); }
      q.options = r.shuffle([...o]).map(String);
    }
    return q;
  });
}

export function makeRound(game, cfg, seed) {
  const r = rng(`${game}:${seed}`);
  return { flags: flagQuestions, trivia: triviaQuestions, math: mathQuestions }[game](r, cfg);
}

/* ---------- sudoku ---------- */
// n = lado, bh × bw = tamaño de cada caja
export const SIZES = { 4: { n: 4, bh: 2, bw: 2 }, 6: { n: 6, bh: 2, bw: 3 }, 9: { n: 9, bh: 3, bw: 3 } };
const LEVELS = [
  [4, 10, 40], [4, 8, 50], [4, 6, 60], [6, 24, 80], [6, 20, 100], [6, 16, 120],
  [9, 46, 150], [9, 42, 180], [9, 38, 210], [9, 35, 240], [9, 32, 270], [9, 30, 300], [9, 28, 350],
];
export const sudokuLevel = lv => { const [size, clues, points] = LEVELS[Math.min(lv, LEVELS.length) - 1]; return { level: lv, size, clues, points }; };
export const SUDOKU_TIERS = LEVELS.length;

const popcount = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
function solver({ n, bh, bw }) {
  const boxOf = i => Math.floor(Math.floor(i / n) / bh) * bh + Math.floor((i % n) / bw);
  /** Cuenta soluciones hasta `limit`; con `r` rellena al azar. Devuelve la primera en out.grid. */
  return function solve(grid, limit, r, out = {}) {
    const R = Array(n).fill(0), C = Array(n).fill(0), B = Array(n).fill(0), g = [...grid];
    g.forEach((v, i) => { if (v) { const m = 1 << v; R[(i / n) | 0] |= m; C[i % n] |= m; B[boxOf(i)] |= m; } });
    const all = (1 << (n + 1)) - 2;
    let found = 0;
    (function go() {
      let best = -1, mask = 0, min = 99;
      for (let i = 0; i < g.length; i++) if (!g[i]) {
        const m = all & ~(R[(i / n) | 0] | C[i % n] | B[boxOf(i)]), k = popcount(m);
        if (k < min) { min = k; best = i; mask = m; if (k < 2) break; }
      }
      if (best < 0) { if (!found++) out.grid = [...g]; return; }
      if (!min) return;
      let opts = []; for (let v = 1; v <= n; v++) if (mask & (1 << v)) opts.push(v);
      if (r) opts = r.shuffle(opts);
      const y = (best / n) | 0, x = best % n, b = boxOf(best);
      for (const v of opts) {
        const m = 1 << v;
        g[best] = v; R[y] |= m; C[x] |= m; B[b] |= m;
        go();
        g[best] = 0; R[y] &= ~m; C[x] &= ~m; B[b] &= ~m;
        if (found >= limit) return;
      }
    })();
    return found;
  };
}
export const countSolutions = (grid, size) => solver(SIZES[size])(grid, 2);

export function makeSudoku({ size, clues }, seed) {
  const r = rng(`sudoku:${size}:${clues}:${seed}`), solve = solver(SIZES[size]), out = {};
  solve(Array(size * size).fill(0), 1, r, out);
  const solution = out.grid, puzzle = [...solution];
  let left = puzzle.length;
  for (const i of r.shuffle([...puzzle.keys()])) {
    if (left <= clues) break;
    const v = puzzle[i]; puzzle[i] = 0;
    if (solve(puzzle, 2) > 1) puzzle[i] = v; else left--;
  }
  return { size, puzzle, solution };
}

/** Premio de un sudoku: cada error resta 5 % y cada pista 15 %, con un mínimo del 40 %. */
export const sudokuScore = (points, errors, hints) => Math.round(points * Math.max(0.4, 1 - errors * 0.05 - hints * 0.15));

/* ---------- versus ---------- */
/** >0 si a gana: primero puntos, luego tiempo. */
export const compareResults = (a, b) => a.score - b.score || b.ms - a.ms;

export function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y = t.getUTCFullYear();
  return `${y}-S${String(Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0')}`;
}
