// Lógica del juego sin DOM: azar con semilla, puntos, niveles y generadores de preguntas.
import { COUNTRIES } from './countries.js';
import { TRIVIA } from './trivia.js';
import { countQuestions, shadowQuestions, seriesQuestions, kidSeconds, makeMemory } from './kids.js';
import { hangQuestions, hangSeconds } from './frases.js';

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
const STEP = 250;
export const levelStart = n => STEP * (n - 1) * n; // 0, 500, 1500, 3000, 5000...
export const levelOf = pts => Math.floor((1 + Math.sqrt(1 + (4 * Math.max(0, pts)) / STEP)) / 2 + 1e-9);
export function levelInfo(pts) {
  const level = levelOf(pts), from = levelStart(level), to = levelStart(level + 1);
  return { level, from, to, into: pts - from, need: to - from, pct: (pts - from) / (to - from) };
}

/* ---------- niveles de cada juego: 1 (fácil) a 10 (difícil) ---------- */
export const TOP = 10, LIVES = 3, ROUND_LEN = 10, VERSUS_BONUS = 50;
const MULT = { swipe: 0.6, choice: 1, voice: 1.6, write: 1.4, spell: 1.4, inverse: 1.2, mix: 1.2 };
export const pointsFor = (level, mode = 'choice') => Math.round((10 + (level - 1) * 5) * (MULT[mode] ?? 1));
/** Reparto de preguntas fáciles, medias y difíciles (1-3) de un nivel, de menos a más. */
export function ladder(level, n = ROUND_LEN) {
  const t = 1 + (2 * (level - 1)) / (TOP - 1), low = Math.floor(t), hi = Math.round((t - low) * n);
  return Array.from({ length: n }, (_, i) => (i < n - hi ? low : low + 1));
}
/** Segundos para responder: aprietan al subir de nivel; hablar y escribir llevan más. */
export function secondsFor(q, level) {
  const k = level - 1;
  if (q.kind === 'hang') return hangSeconds(q, level);
  if (['count', 'shadow', 'series'].includes(q.kind)) return kidSeconds(q, level);
  if (q.kind === 'flag') return Math.round(16 - k * 0.8 + (q.mode === 'voice' ? 12 : 0));
  if (q.kind === 'trivia') return 22 - k;
  return Math.round({ 1: 15, 2: 24, 3: 38 }[q.diff] - k * 0.5 + (q.mode === 'write' ? 5 : 0));
}
/** Los retos creados con la primera versión guardaban dificultad en lugar de nivel. */
export const cfgLevel = c => Math.min(TOP, Math.max(1, c?.level ?? { 1: 2, 2: 5, 3: 9 }[c?.diff] ?? 5));
export const starsFor = lost => Math.max(1, 3 - lost);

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
export const twins = (a, b) => TWINS.some(t => t.includes(a) && t.includes(b));
export const byCode = Object.fromEntries(COUNTRIES.map(c => [c.code, c]));
export const REGIONS = ['Europa', 'América', 'Asia', 'África', 'Oceanía'];
const spoken = COUNTRIES.flatMap(c => [c.name, ...c.alias].map(n => ({ c, n: norm(n) })));

/** Cómo suena en español: iguala b/v, s/c/z, ll/y, g/j, qu/k y quita la h, que el reconocedor escribe de varias formas. */
export const phon = s => norm(s).replace(/ch/g, '8').replace(/qu(?=[ei])|q|c(?![ei])/g, 'k').replace(/[cz]/g, 's').replace(/gu(?=[ei])/g, '6').replace(/g(?=[ei])/g, 'j').replace(/6/g, 'g').replace(/v/g, 'b').replace(/ll|y/g, 'i').replace(/u?w/g, 'u').replace(/h/g, '').replace(/(.)\1+/g, '$1');
const sounds = spoken.map(s => ({ c: s.c, w: s.n.split(' ').length, p: phon(s.n).replace(/ /g, '') }));
/** Parecido (0 a 1) de cada país con el trozo de la frase que mejor le encaja. */
function likeness(text) {
  const words = phon(text).split(' ').filter(Boolean), out = {};
  for (const s of sounds) for (let n = Math.max(1, s.w - 1); n <= s.w + 1; n++) for (let i = 0; i + n <= words.length; i++) {
    const t = words.slice(i, i + n).join(''), m = Math.max(t.length, s.p.length); if (Math.abs(t.length - s.p.length) > m * 0.3) continue;
    const k = 1 - lev(t, s.p) / m; if (k > (out[s.c.code] || 0)) out[s.c.code] = k;
  }
  return out;
}
const LIKE = 0.74;
const exactly = text => { // gana el nombre más largo: "Guinea Ecuatorial" no cuenta como "Guinea"
  const t = ' ' + norm(text) + ' ', hit = spoken.filter(s => t.includes(' ' + s.n + ' ')), max = Math.max(...hit.map(s => s.n.length));
  return hit.filter(s => s.n.length === max).map(s => s.c.code);
};
/** Países que encajan con lo dicho; vacío si no se entiende ninguno. */
export function heardCountries(text) {
  const exact = exactly(text); if (exact.length) return exact;
  const l = Object.entries(likeness(text)), max = Math.max(...l.map(([, k]) => k));
  return max < LIKE ? [] : l.filter(([, k]) => k === max).map(([c]) => c);
}
/** ¿Alguna de las transcripciones dice este país? Con `strict`, solo si el nombre está completo. Se da por bueno un sonido muy parecido si no coincide mejor con otro. */
export const saidCountry = (texts, code, strict) => texts.some(t => {
  const exact = exactly(t); if (exact.length || strict) return exact.some(c => c === code || twins(c, code));
  const l = likeness(t), mine = l[code] || 0; return mine >= LIKE && mine >= Math.max(...Object.values(l)) - 0.06;
});
/** Hay otro país cuyo nombre empieza igual (Níger y Nigeria): conviene esperar a oír la frase entera. */
export const hasLonger = code => { const mine = spoken.filter(s => s.c.code === code); return spoken.some(o => o.c.code !== code && mine.some(m => o.n !== m.n && o.n.startsWith(m.n))); };

/** Reparte los tipos de pregunta en la ronda y los mezcla. */
const deal = (r, kinds) => r.shuffle(Array.from({ length: ROUND_LEN }, (_, i) => kinds[i % kinds.length]));

function flagQuestions(r, level, rec) {
  const pool = COUNTRIES, modes = deal(r, ['choice', 'swipe', 'voice']);
  const used = new Set();
  return ladder(level).map((d, i) => {
    const mode = modes[i];
    const free = pool.filter(c => !used.has(c.code));
    const near = Math.min(...free.map(c => Math.abs(c.tier - d))), same = free.filter(c => Math.abs(c.tier - d) === near);
    const unseen = same.filter(c => !rec(c.code)), c = unseen.length ? r.pick(unseen) : same.reduce((a, b) => (rec(b.code) < rec(a.code) ? b : a));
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
function triviaQuestions(r, level, rec) {
  const pool = r.shuffle(TRIVIA), last = { cat: '' };
  return ladder(level).map(d => {
    // Del nivel pedido, sin repetir lo ya visto y, si se puede, de un tema distinto al anterior
    const cost = q => Math.abs(q.diff - d) * 1e5 + rec(q.q) * 2 + (q.cat === last.cat);
    pool.sort((a, b) => cost(a) - cost(b));
    const q = pool.shift(); last.cat = q.cat;
    return { kind: 'trivia', mode: 'choice', diff: q.diff, cat: q.cat, pic: q.pic, q: q.q, answer: q.answer, options: r.shuffle(q.options) };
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
function mathQuestions(r, level, rec) {
  let tries = 0; const seen = new Set(), modes = deal(r, ['choice', 'write']), ops = deal(r, Object.keys(OPS));
  return ladder(level).map((d, i) => {
    const mode = modes[i], op = ops[i];
    let p; do p = mathProblem(r, d, op); while (seen.has(p.text) || (rec(p.text) && tries++ < 200));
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

/** Lo que identifica una pregunta, para no repetirla en las rondas siguientes. */
export const questionId = q => q.code || q.key || q.id || (q.kind === 'count' ? '' : q.q);
/** `seen` es el historial del jugador (lo último al final). En los retos no se pasa: los dos deben recibir lo mismo. */
export function makeRound(game, cfg, seed, seen = []) {
  const at = new Map(seen.map((id, i) => [id, i + 1])), rec = id => at.get(id) || 0;
  const r = rng(`${game}:${seed}`);
  return { flags: flagQuestions, trivia: triviaQuestions, math: mathQuestions, count: countQuestions, shadow: shadowQuestions, series: seriesQuestions, words: hangQuestions }[game](r, cfgLevel(cfg), rec);
}

export const memoryDeck = (cfg, seed) => makeMemory(cfg, rng(`memory:${seed}`));

/* ---------- sudoku ---------- */
// n = lado, bh × bw = tamaño de cada caja
export const SIZES = { 4: { n: 4, bh: 2, bw: 2 }, 6: { n: 6, bh: 2, bw: 3 }, 9: { n: 9, bh: 3, bw: 3 } };
// [lado, pistas iniciales, puntos, segundos]
const LEVELS = [
  [4, 10, 60, 180], [4, 7, 90, 180], [6, 24, 130, 360], [6, 20, 170, 420], [6, 16, 210, 540],
  [9, 46, 270, 900], [9, 40, 330, 1080], [9, 35, 400, 1320], [9, 31, 480, 1500], [9, 28, 580, 1800],
];
export const sudokuLevel = lv => { const [size, clues, points, secs] = LEVELS[Math.min(lv, TOP) - 1]; return { level: lv, size, clues, points, secs }; };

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

/** Premio de un sudoku: cada error resta 10 % y cada pista 15 %, con un mínimo del 40 %. */
export const sudokuScore = (points, errors, hints) => Math.round(points * Math.max(0.4, 1 - errors * 0.1 - hints * 0.15));

/* ---------- versus ---------- */
/** >0 si a gana: primero puntos, luego tiempo. */
export const compareResults = (a, b) => a.score - b.score || b.ms - a.ms;

export function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y = t.getUTCFullYear();
  return `${y}-S${String(Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0')}`;
}
