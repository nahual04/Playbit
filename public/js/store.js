// Progreso del jugador: se guarda en el dispositivo y se sincroniza cuando hay conexión.
import { levelOf, weekKey, newSeed, compareResults, VERSUS_BONUS, SUDOKU_TIERS } from './core.js';
import { TROPHIES, AVATARS } from './models.js';

const KEY = 'playbit:v1';
const game = () => ({ rounds: 0, answered: 0, correct: 0, points: 0 });
const fresh = () => ({
  name: 'Jugador ' + (100 + Math.floor(Math.random() * 900)), named: false, avatar: ['zorro', 'robot', 'dino', 'pan', 'gato', 'hongo'][Math.floor(Math.random() * 6)], points: 0,
  games: { flags: game(), trivia: game(), math: game(), sudoku: game() },
  count: { hardFlags: 0, voice: 0, swipePerfect: 0, triviaPerfect: 0, hardMath: 0, sudoku: 0, sudoku9: 0, sent: 0, wins: 0, losses: 0 },
  streak: 0, bestStreak: 0, days: {}, weeks: {}, ms: 0,
  sudokuLevel: 1, sudokuSave: null, ach: {}, shelf: Array(6).fill(null), last: {}, vs: {}, seenVs: {}, sound: true, queue: [],
});
const merge = (a, b) => { // completa partidas guardadas con versiones anteriores
  const o = { ...a };
  for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' ? merge(a[k], b[k]) : b[k];
  return o;
};
let saved = null;
try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* sin almacenamiento */ }
export const state = merge(fresh(), saved || {});
export function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* sin almacenamiento */ } }
export function adopt(remote) { if (remote && remote.points > state.points) { const q = state.queue; Object.assign(state, merge(fresh(), remote)); state.queue = q; save(); return true; } return false; }

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function dayStreak() {
  let n = 0; const d = new Date();
  if (!(dayKey(d) in state.days)) d.setDate(d.getDate() - 1);
  while (dayKey(d) in state.days) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export const lastDays = n => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (n - 1 - i)); return { d, pts: state.days[dayKey(d)] || 0 }; });

const G = k => state.games[k], C = () => state.count;
// [id, título, qué hay que hacer, progreso actual, meta]
export const ACHIEVEMENTS = [
  ['primera', 'Primer bit', 'Completa tu primera partida', () => Object.values(state.games).reduce((s, g) => s + g.rounds, 0), 1],
  ['todos', 'Multijuego', 'Prueba los cuatro juegos', () => Object.values(state.games).filter(g => g.rounds).length, 4],
  ['banderas50', 'Trotamundos', 'Acierta 50 banderas', () => G('flags').correct, 50],
  ['banderasDificil', 'Cartógrafo', 'Acierta 10 banderas difíciles', () => C().hardFlags, 10],
  ['voz', 'Buena voz', 'Acierta 10 banderas en el modo de voz', () => C().voice, 10],
  ['swipe', 'Pulso firme', 'Ronda perfecta de verdadero o falso', () => C().swipePerfect, 1],
  ['trivia50', 'Curioso', 'Acierta 50 preguntas de trivia', () => G('trivia').correct, 50],
  ['triviaPerfecta', 'Enciclopedia', 'Ronda perfecta de trivia', () => C().triviaPerfect, 1],
  ['mates100', 'Calculadora', 'Resuelve 100 operaciones', () => G('math').correct, 100],
  ['matesDificil', 'Mente rápida', 'Ronda perfecta de mates en difícil', () => C().hardMath, 1],
  ['sudoku1', 'Primera cuadrícula', 'Completa un sudoku', () => C().sudoku, 1],
  ['sudoku9', 'Nueve por nueve', 'Completa un sudoku de 9 × 9', () => C().sudoku9, 1],
  ['sudoku10', 'Maestro sudoku', 'Completa 10 sudokus', () => C().sudoku, 10],
  ['racha', 'En racha', 'Encadena 15 aciertos seguidos', () => state.bestStreak, 15],
  ['dias', 'Constante', 'Juega 3 días seguidos', () => dayStreak(), 3],
  ['reto', 'Retador', 'Envía tu primer reto', () => C().sent, 1],
  ['victoria', 'Victoria', 'Gana un reto', () => C().wins, 1],
  ['repisa', 'Coleccionista', 'Coloca 3 trofeos en tu repisa', () => state.shelf.filter(Boolean).length, 3],
].map(([id, name, desc, now, goal]) => ({ id, name, desc, now, goal }));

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

/** Anota una partida terminada. log = [{ diff, ok, points }] (una entrada por pregunta). */
export function record({ game: id, cfg, points, correct, total, ms, log = [], sudoku }) {
  const g = G(id), c = C(), perfect = correct === total && total >= 10;
  g.rounds++; g.answered += total; g.correct += correct; g.points += points; state.ms += ms;
  for (const a of log) { state.streak = a.ok ? state.streak + 1 : 0; state.bestStreak = Math.max(state.bestStreak, state.streak); }
  if (id === 'flags') {
    c.hardFlags += log.filter(a => a.ok && a.diff === 3).length;
    if (cfg.mode === 'voice') c.voice += correct;
    if (cfg.mode === 'swipe' && perfect) c.swipePerfect++;
  }
  if (id === 'trivia' && perfect) c.triviaPerfect++;
  if (id === 'math' && perfect && cfg.diff === 3) c.hardMath++;
  if (id === 'sudoku' && correct) { c.sudoku++; if (sudoku.size === 9) c.sudoku9++; if (sudoku.level === state.sudokuLevel) state.sudokuLevel = Math.min(SUDOKU_TIERS, sudoku.level + 1); }
  const up = addPoints(id, points);
  save();
  return { ...up, achievements: checkAchievements() };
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
