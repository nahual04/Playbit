// Progreso del jugador: se guarda en el dispositivo y se sincroniza cuando hay conexión.
import { levelOf, weekKey, newSeed, compareResults, VERSUS_BONUS, TOP } from './core.js';
import { TROPHIES, AVATARS } from './models.js';

const KEY = 'playbit:v1';
const game = () => ({ rounds: 0, answered: 0, correct: 0, points: 0 });
const IDS = ['flags', 'trivia', 'math', 'sudoku', 'memory', 'count', 'shadow', 'series', 'words', 'drive', 'air', 'board'];
const each = f => Object.fromEntries(IDS.map(k => [k, f()]));
const fresh = () => ({
  name: 'Jugador ' + (100 + Math.floor(Math.random() * 900)), named: false, avatar: ['zorro', 'robot', 'dino', 'pan', 'gato', 'hongo'][Math.floor(Math.random() * 6)], points: 0,
  games: each(game),
  count: { hardFlags: 0, voice: 0, swipePerfect: 0, triviaPerfect: 0, hardMath: 0, sudoku: 0, sudoku9: 0, memory: 0, gas: 0, kills: 0, board: 0, sent: 0, wins: 0, losses: 0 },
  streak: 0, bestStreak: 0, days: {}, weeks: {}, ms: 0,
  v: 2, levels: each(() => 1), stars: each(() => ({})), sudokuSave: null, best: { drive: 0, half: true, air: 0 }, ach: {}, shelf: Array(6).fill(null), vs: {}, seenVs: {}, sound: true, queue: [],
});
const merge = (a, b) => { // completa partidas guardadas con versiones anteriores
  const o = { ...a };
  for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' ? merge(a[k], b[k]) : b[k];
  return o;
};
/** Pasa a 10 niveles por juego las partidas guardadas con la primera versión. */
const upgrade = s => { if (s && !s.v) { s.v = 2; s.levels = { flags: 1, trivia: 1, math: 1, sudoku: Math.min(TOP, s.sudokuLevel || 1) }; s.sudokuSave = null; }
  if (s?.best && !s.best.half) s.best = { drive: Math.round(s.best.drive / 2), half: true }; // Volantazo pasó a dar la mitad de puntos: el récord se ajusta para poder superarlo
  return s; };
let saved = null;
try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* sin almacenamiento */ }
export const state = merge(fresh(), upgrade(saved) || {});
export function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* sin almacenamiento */ } }
export function adopt(remote) { if (remote && remote.points > state.points) { const q = state.queue; Object.assign(state, merge(fresh(), upgrade(remote))); state.queue = q; save(); return true; } return false; }

/* Preguntas ya vistas en este dispositivo, para no repetirlas en las rondas siguientes */
const SEEN = 'playbit:vistas'; let seen = {};
try { seen = JSON.parse(localStorage.getItem(SEEN)) || {}; } catch { /* sin almacenamiento */ }
export const seenIn = g => seen[g] || [];
export function markSeen(g, ids) { const s = new Set(ids); seen[g] = [...seenIn(g).filter(x => !s.has(x)), ...s].slice(-500); try { localStorage.setItem(SEEN, JSON.stringify(seen)); } catch { /* sin almacenamiento */ } }

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function dayStreak() {
  let n = 0; const d = new Date();
  if (!(dayKey(d) in state.days)) d.setDate(d.getDate() - 1);
  while (dayKey(d) in state.days) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
/** Los 7 días (lunes a domingo) de la semana actual, o de una anterior con back = 1, 2... */
export const weekDays = (back = 0) => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + i - back * 7); return { d, pts: state.days[dayKey(d)] || 0 }; });

const G = k => state.games[k], C = () => state.count;
// [id, título, qué hay que hacer, progreso actual, meta]
export const ACHIEVEMENTS = [
  ['primera', 'Primer bit', 'Completa tu primera partida', () => Object.values(state.games).reduce((s, g) => s + g.rounds, 0), 1],
  ['todos', 'Multijuego', 'Prueba cuatro juegos distintos', () => Object.values(state.games).filter(g => g.rounds).length, 4],
  ['banderas50', 'Trotamundos', 'Acierta 50 banderas', () => G('flags').correct, 50],
  ['banderasDificil', 'Cartógrafo', 'Acierta 10 banderas difíciles', () => C().hardFlags, 10],
  ['voz', 'Buena voz', 'Acierta 10 banderas diciendo o escribiendo el país', () => C().voice, 10],
  ['swipe', 'Pulso firme', 'Termina una ronda de banderas sin fallos', () => C().swipePerfect, 1],
  ['trivia50', 'Curioso', 'Acierta 50 preguntas de trivia', () => G('trivia').correct, 50],
  ['triviaPerfecta', 'Enciclopedia', 'Termina una ronda de trivia sin fallos', () => C().triviaPerfect, 1],
  ['mates100', 'Calculadora', 'Resuelve 100 operaciones', () => G('math').correct, 100],
  ['matesDificil', 'Mente rápida', 'Ronda de mates sin fallos en el nivel 7 o más', () => C().hardMath, 1],
  ['sudoku1', 'Primera cuadrícula', 'Completa un sudoku', () => C().sudoku, 1],
  ['sudoku9', 'Nueve por nueve', 'Completa un sudoku de 9 × 9', () => C().sudoku9, 1],
  ['sudoku10', 'Maestro sudoku', 'Completa 10 sudokus', () => C().sudoku, 10],
  ['memoria', 'Memoria de elefante', 'Completa 5 tableros de parejas', () => C().memory, 5],
  ['contar', 'Contable', 'Acierta 30 veces contando dibujos', () => G('count').correct, 30],
  ['sombra', 'Cazasombras', 'Acierta 30 sombras', () => G('shadow').correct, 30],
  ['serie', 'En orden', 'Completa 30 series', () => G('series').correct, 30],
  ['letras', 'Buena letra', 'Adivina 30 palabras o frases', () => G('words').correct, 30],
  ['gasolina', 'Depósito lleno', 'Recoge 100 botes de gasolina', () => C().gas, 100],
  ['volante', 'As del volante', 'Consigue 100 puntos en una carrera', () => state.best.drive, 100],
  ['piloto', 'As del cielo', 'Aguanta 2 minutos en Escuadrón', () => Math.floor(state.best.air / 10), 120],
  ['derribos', 'Cielo despejado', 'Derriba 200 enemigos en Escuadrón', () => C().kills, 200],
  ['expreso', 'Primera clase', 'Gana una partida de Sabelotodo', () => C().board, 1],
  ['viajero', 'Viajero sabio', 'Acierta 50 preguntas en Sabelotodo', () => G('board').correct, 50],
  ['racha', 'En racha', 'Encadena 15 aciertos seguidos', () => state.bestStreak, 15],
  ['dias', 'Constante', 'Juega 3 días seguidos', () => dayStreak(), 3],
  ['reto', 'Retador', 'Envía tu primer reto', () => C().sent, 1],
  ['victoria', 'Victoria', 'Gana un reto', () => C().wins, 1],
  ['repisa', 'Coleccionista', 'Coloca 3 trofeos en tu repisa', () => state.shelf.filter(Boolean).length, 3],
].map(([id, name, desc, now, goal], i) => ({ i, id, name, desc, now, goal }));

export function checkAchievements() {
  const got = ACHIEVEMENTS.filter(a => !state.ach[a.id] && a.now() >= a.goal);
  got.forEach(a => (state.ach[a.id] = Date.now()));
  if (got.length) save();
  return got;
}
export const earnedTrophies = () => TROPHIES.filter(t => t.level <= levelOf(state.points));

function addPoints(gameId, points) {
  const now = new Date(), before = levelOf(state.points);
  state.points += points;
  state.days[dayKey(now)] = (state.days[dayKey(now)] || 0) + points;
  const w = weekKey(now); state.weeks = { [w]: (state.weeks[w] || 0) + points };
  state.queue.push({ id: newSeed() + newSeed(), game: gameId, points, at: now.getTime() });
  const after = levelOf(state.points);
  return {
    before, after,
    trophies: TROPHIES.filter(t => t.level > before && t.level <= after),
    avatars: AVATARS.filter(a => a.level > before && a.level <= after),
  };
}

/** Anota una partida terminada. log = [{ diff, ok, points, mode }] (una entrada por pregunta). Completarla abre el nivel siguiente. */
export function record({ game: id, level, versus, points, correct, total, ms, log = [], sudoku, cans = 0, kills = 0, mark = 0, won, done, stars = 0 }) {
  const g = G(id), c = C(), perfect = correct === total && total >= 10;
  let opened = 0;
  if (done && !versus) {
    state.stars[id][level] = Math.max(stars, state.stars[id][level] || 0);
    if (id !== 'drive' && id !== 'air' && level === state.levels[id] && level < TOP) opened = state.levels[id] = level + 1;
  }
  g.rounds++; g.answered += log.length; g.correct += correct; g.points += points; state.ms += ms;
  for (const a of log) { state.streak = a.ok ? state.streak + 1 : 0; state.bestStreak = Math.max(state.bestStreak, state.streak); }
  if (id === 'flags') {
    c.hardFlags += log.filter(a => a.ok && a.diff === 3).length;
    c.voice += log.filter(a => a.ok && a.mode === 'voice').length;
    if (perfect) c.swipePerfect++;
  }
  if (id === 'trivia' && perfect) c.triviaPerfect++;
  if (id === 'math' && perfect && level >= 7) c.hardMath++;
  if (id === 'sudoku' && correct) { c.sudoku++; if (sudoku.size === 9) c.sudoku9++; }
  if (id === 'memory' && done) c.memory++;
  if (id === 'board' && won) c.board++;
  if (id === 'drive') { c.gas += cans; state.best.drive = Math.max(state.best.drive, points); }
  if (id === 'air') { c.kills += kills; state.best.air = Math.max(state.best.air, mark); } // décimas de segundo
  const up = addPoints(id, points);
  save();
  return { ...up, opened, achievements: checkAchievements() };
}

/** Resuelve los retos en los que ya jugaste tú y al menos un rival. Devuelve los recién decididos. */
export function settle(list, myId) {
  const done = [];
  for (const c of list) {
    const mine = c.results.find(r => r.id === myId), rivals = c.results.filter(r => r.id !== myId);
    if (!mine || !rivals.length || state.seenVs[c.code]) continue;
    const best = rivals.reduce((a, b) => (compareResults(b, a) > 0 ? b : a)), cmp = compareResults(mine, best);
    const won = cmp > 0; state.seenVs[c.code] = won ? 'win' : cmp < 0 ? 'loss' : 'tie';
    let up = null; if (won) { state.count.wins++; up = addPoints('versus', VERSUS_BONUS); } else if (cmp < 0) state.count.losses++;
    done.push({ c, won, tie: !cmp, rival: best, up });
  }
  if (done.length) save();
  return done;
}
