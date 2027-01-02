// Progreso del jugador: se guarda en el dispositivo y se sincroniza cuando hay conexión.
import { levelOf, weekKey, newSeed, compareResults, VERSUS_BONUS, TOP } from './core.js';
import { TROPHIES, AVATARS } from './models.js';
import { join } from './progress.js';
import { PRIZE, WIN } from './board.js';

const KEY = 'playbit:v1';
const game = () => ({ rounds: 0, answered: 0, correct: 0, points: 0 });
const IDS = ['flags', 'trivia', 'math', 'sudoku', 'memory', 'count', 'shadow', 'series', 'words', 'soup', 'cross', 'drive', 'air', 'board', 'soccer', 'golf', 'pool', 'pinball'];
const each = f => Object.fromEntries(IDS.map(k => [k, f()]));
const fresh = () => ({
  name: 'Jugador ' + (100 + Math.floor(Math.random() * 900)), named: false, avatar: ['zorro', 'robot', 'dino', 'pan', 'gato', 'hongo'][Math.floor(Math.random() * 6)], points: 0,
  games: each(game),
  count: { hardFlags: 0, voice: 0, swipePerfect: 0, triviaPerfect: 0, hardMath: 0, sudoku: 0, sudoku9: 0, memory: 0, soup: 0, cross: 0, gas: 0, kills: 0, board: 0, soccer: 0, shut: 0, golf: 0, aces: 0, pool: 0, sweep: 0, pinball: 0, intact: 0, sent: 0, wins: 0, losses: 0 },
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

/* ---------- el mismo perfil en varios dispositivos ---------- */
const BASE = 'playbit:base', BROUGHT = 'playbit:traido', get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
/** Lo que se comparte: todo menos la cola de envíos y los ajustes del dispositivo. */
export const portable = () => { const { queue, sound, ...o } = JSON.parse(JSON.stringify(state)); return o; };
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const become = s => { const { queue, sound } = state; Object.assign(state, merge(fresh(), s), { queue, sound }); save(); };
/** Pone el perfil recibido al abrir o unir una cuenta. */
export function takeOver(r) { become({ ...(r.save || portable()), points: Math.max(r.points, r.save?.points || 0), ...(!r.save && { name: r.name, avatar: r.avatar, named: true }) }); put(BASE, { id: r.id, v: r.v, save: r.save }); }
/** Iguala el progreso con el guardado en el servidor; si otro dispositivo avanzó, une lo nuevo de los dos. Devuelve si aquí cambió algo. */
export async function share(net) {
  let b = get(BASE), changed = false; if (b?.id !== net.id) b = { id: net.id, v: 0, save: null };
  for (let i = 0; i < 5; i++) {
    const mine = portable(); let r;
    if (b.save && equal(mine, b.save)) { r = await net.pull(); if (r.v === b.v) return changed; } else { put(BASE, { ...b, sent: mine }); r = await net.push(b.v, mine); if (r.ok) { put(BASE, { id: net.id, v: r.v, save: mine }); return changed; } }
    if (!r.save) { b = { id: net.id, v: 0, save: null }; continue; }
    const from = b.sent && equal(b.sent, r.save) ? b.sent : b.save; // un envío anterior llegó aunque no lo supiéramos
    become(join(from, portable(), r.save)); b = { id: net.id, v: r.v, save: r.save }; put(BASE, b); changed = true;
  }
  return changed;
}
/* De la versión sin servidor (GitHub Pages) a esta: el progreso viaja en el enlace. Repetirlo solo añade lo nuevo. */
export const pack = () => { const { sudokuSave, vs, seenVs, ...o } = portable(); return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({ save: o, queue: state.queue })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export function unpack(text) {
  const { save: s, queue } = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))), last = get(BROUGHT), { points = 0 } = join(last, { points: 0 }, s);
  return { points, take: () => { // solo lo nuevo desde la última vez
    const { shelf, name, avatar, named, sudokuSave } = state; become({ ...join(last || {}, portable(), { ...s, sudokuSave: null }), shelf: shelf.some(Boolean) ? shelf : s.shelf, ...(named || !s.named ? { name, avatar, named } : {}), sudokuSave });
    const have = new Set([...state.queue.map(r => r.id)]); state.queue.push(...(Array.isArray(queue) ? queue : []).filter(r => Number.isInteger(r?.points) && r.points >= 0 && r.points <= 900 && /^[\w-]{1,40}$/.test(r.id) && Number.isInteger(r.at) && !have.has(r.id)).map(({ id, game, points, at }) => ({ id, game, points, at }))); put(BROUGHT, s); save();
  } };
}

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
const TEN = k => (state.stars[k]?.[TOP] ? 1 : 0), STARS = () => Object.entries(state.stars).reduce((s, [k, l]) => s + (k === 'drive' || k === 'air' || k === 'board' ? 0 : Object.values(l).reduce((a, b) => a + b, 0)), 0); // ¿nivel 10 completado?; estrellas de los juegos con niveles
// [id, título, qué hay que hacer, progreso actual, meta]
export const ACHIEVEMENTS = [
  ['primera', 'Primer bit', 'Completa tu primera partida', () => Object.values(state.games).reduce((s, g) => s + g.rounds, 0), 1],
  ['todos', 'Multijuego', 'Prueba cuatro juegos distintos', () => Object.values(state.games).filter(g => g.rounds).length, 4],
  ['banderas50', 'Trotamundos', 'Acierta 50 banderas', () => G('flags').correct, 50],
  ['banderasDificil', 'Cartógrafo', 'Acierta 10 banderas difíciles', () => C().hardFlags, 10],
  ['voz', 'Buena voz', 'Acierta 10 banderas diciendo o escribiendo el país', () => C().voice, 10],
  ['swipe', 'Pulso firme', 'Termina una ronda de banderas sin fallos', () => C().swipePerfect, 1],
  ['banderas200', 'Vuelta al mundo', 'Acierta 200 banderas', () => G('flags').correct, 200],
  ['banderasPerfecta5', 'Sin fronteras', 'Termina 5 rondas de banderas sin fallos', () => C().swipePerfect, 5],
  ['banderas10', 'Embajador', 'Completa el nivel 10 de Banderas', () => TEN('flags'), 1],
  ['trivia50', 'Curioso', 'Acierta 50 preguntas de trivia', () => G('trivia').correct, 50],
  ['triviaPerfecta', 'Enciclopedia', 'Termina una ronda de trivia sin fallos', () => C().triviaPerfect, 1],
  ['trivia200', 'Búho sabio', 'Acierta 200 preguntas de trivia', () => G('trivia').correct, 200],
  ['trivia10', 'Mente brillante', 'Completa el nivel 10 de Trivia', () => TEN('trivia'), 1],
  ['mates100', 'Calculadora', 'Resuelve 100 operaciones', () => G('math').correct, 100],
  ['matesDificil', 'Mente rápida', 'Ronda de mates sin fallos en el nivel 7 o más', () => C().hardMath, 1],
  ['mates500', 'Máquina de sumar', 'Resuelve 500 operaciones', () => G('math').correct, 500],
  ['mates10', 'Genio de los números', 'Completa el nivel 10 de Mates', () => TEN('math'), 1],
  ['sudoku1', 'Primera cuadrícula', 'Completa un sudoku', () => C().sudoku, 1],
  ['sudoku9', 'Nueve por nueve', 'Completa un sudoku de 9 × 9', () => C().sudoku9, 1],
  ['sudoku10', 'Maestro sudoku', 'Completa 10 sudokus', () => C().sudoku, 10],
  ['sudoku9x5', 'Lápiz afilado', 'Completa 5 sudokus de 9 × 9', () => C().sudoku9, 5],
  ['sudokuTop', 'Gran maestro', 'Completa el nivel 10 de Sudoku', () => TEN('sudoku'), 1],
  ['memoria', 'Memoria de elefante', 'Completa 5 tableros de parejas', () => C().memory, 5],
  ['memoria20', 'Almas gemelas', 'Completa 20 tableros de parejas', () => C().memory, 20],
  ['memoria10', 'Nunca olvida', 'Completa el nivel 10 de Parejas', () => TEN('memory'), 1],
  ['contar', 'Contable', 'Acierta 30 veces contando dibujos', () => G('count').correct, 30],
  ['contar100', 'Cosecha completa', 'Acierta 100 veces en Contar', () => G('count').correct, 100],
  ['contar10', 'Ojo rápido', 'Completa el nivel 10 de Contar', () => TEN('count'), 1],
  ['sombra', 'Cazasombras', 'Acierta 30 sombras', () => G('shadow').correct, 30],
  ['sombra100', 'Detective', 'Acierta 100 sombras', () => G('shadow').correct, 100],
  ['sombra10', 'Señor de las sombras', 'Completa el nivel 10 de Sombras', () => TEN('shadow'), 1],
  ['serie', 'En orden', 'Completa 30 series', () => G('series').correct, 30],
  ['serie100', 'Descifrador', 'Completa 100 series', () => G('series').correct, 100],
  ['serie10', 'Código maestro', 'Completa el nivel 10 de Series', () => TEN('series'), 1],
  ['letras', 'Buena letra', 'Adivina 30 palabras o frases', () => G('words').correct, 30],
  ['letras100', 'Diccionario andante', 'Adivina 100 palabras o frases', () => G('words').correct, 100],
  ['letras10', 'Última palabra', 'Completa el nivel 10 de Ahorcado', () => TEN('words'), 1],
  ['sopa', 'Ojo de lince', 'Completa 5 sopas de letras', () => C().soup, 5],
  ['sopa20', 'Sopero mayor', 'Completa 20 sopas de letras', () => C().soup, 20],
  ['sopa10', 'Vista de águila', 'Completa el nivel 10 de Sopa de letras', () => TEN('soup'), 1],
  ['cruci', 'Cruzapalabras', 'Completa 5 crucigramas', () => C().cross, 5],
  ['cruci20', 'Pluma de oro', 'Completa 20 crucigramas', () => C().cross, 20],
  ['cruci10', 'Crucigramista', 'Completa el nivel 10 de Crucigrama', () => TEN('cross'), 1],
  ['gasolina', 'Depósito lleno', 'Recoge 100 botes de gasolina', () => C().gas, 100],
  ['volante', 'As del volante', 'Consigue 100 puntos en una carrera', () => state.best.drive, 100],
  ['volante300', 'Sin frenos', 'Consigue 300 puntos en una carrera', () => state.best.drive, 300],
  ['gasolina500', 'Tanque infinito', 'Recoge 500 botes de gasolina', () => C().gas, 500],
  ['carreras', 'Kilómetros y kilómetros', 'Corre 25 carreras de Volantazo', () => G('drive').rounds, 25],
  ['piloto', 'As del cielo', 'Aguanta 2 minutos en Escuadrón', () => Math.floor(state.best.air / 10), 120],
  ['derribos', 'Cielo despejado', 'Derriba 200 enemigos en Escuadrón', () => C().kills, 200],
  ['piloto4', 'Intocable', 'Aguanta 4 minutos en Escuadrón', () => Math.floor(state.best.air / 10), 240],
  ['derribos1000', 'Leyenda del aire', 'Derriba 1,000 enemigos en Escuadrón', () => C().kills, 1000],
  ['expreso', 'Primera clase', 'Gana una partida de Sabelotodo', () => C().board, 1],
  ['viajero', 'Viajero sabio', 'Acierta 50 preguntas en Sabelotodo', () => G('board').correct, 50],
  ['expreso5', 'Gran maquinista', 'Gana 5 partidas de Sabelotodo', () => C().board, 5],
  ['viajero200', 'Mapa completo', 'Acierta 200 preguntas en Sabelotodo', () => G('board').correct, 200],
  ['gol25', 'Goleador', 'Mete 25 goles en Golazo', () => G('soccer').correct, 25],
  ['gol200', 'Bota de oro', 'Mete 200 goles en Golazo', () => G('soccer').correct, 200],
  ['valla', 'Portería a cero', 'Gana un partido sin recibir goles', () => C().shut, 1],
  ['soccer10', 'Campeón de la liga', 'Completa el nivel 10 de Golazo', () => TEN('soccer'), 1],
  ['hoyos30', 'Buen golpe', 'Mete la bola en 30 hoyos', () => G('golf').correct, 30],
  ['hoyoUno', 'Hoyo en uno', 'Mete la bola con un solo golpe', () => C().aces, 1],
  ['hoyoUno10', 'Puntería fina', 'Consigue 10 hoyos en uno', () => C().aces, 10],
  ['golf10', 'Chaqueta verde', 'Completa el nivel 10 de Minigolf', () => TEN('golf'), 1],
  ['bolas30', 'Buen pulso', 'Mete 30 bolas en Billar', () => G('pool').correct, 30],
  ['billar1', 'Bola negra', 'Gana tu primera partida de Billar', () => C().pool, 1],
  ['limpia', 'Mesa limpia', 'Gana en Billar sin que el rival meta ni una', () => C().sweep, 1],
  ['pool10', 'Rey del taco', 'Completa el nivel 10 de Billar', () => TEN('pool'), 1],
  ['limos50', 'Cazalimos', 'Derriba 50 limos en Pinball', () => G('pinball').correct, 50],
  ['limos300', 'Gelatina para todos', 'Derriba 300 limos en Pinball', () => G('pinball').correct, 300],
  ['intacto', 'Ni un rasguño', 'Limpia una arena de Pinball sin perder vidas', () => C().intact, 1],
  ['pinball10', 'Señor de la mazmorra', 'Completa el nivel 10 de Pinball', () => TEN('pinball'), 1],
  ['racha', 'En racha', 'Encadena 15 aciertos seguidos', () => state.bestStreak, 15],
  ['racha30', 'Imparable', 'Encadena 30 aciertos seguidos', () => state.bestStreak, 30],
  ['dias', 'Constante', 'Juega 3 días seguidos', () => dayStreak(), 3],
  ['dias7', 'Semana redonda', 'Juega 7 días seguidos', () => dayStreak(), 7],
  ['reto', 'Retador', 'Envía tu primer reto', () => C().sent, 1],
  ['victoria', 'Victoria', 'Gana un reto', () => C().wins, 1],
  ['reto10', 'Siempre listo', 'Envía 10 retos', () => C().sent, 10],
  ['victoria5', 'Rival temible', 'Gana 5 retos', () => C().wins, 5],
  ['repisa', 'Coleccionista', 'Coloca 3 trofeos en tu repisa', () => state.shelf.filter(Boolean).length, 3],
  ['repisa6', 'Vitrina llena', 'Coloca 6 trofeos en tu repisa', () => state.shelf.filter(Boolean).length, 6],
  ['todosJuegos', 'Probador oficial', `Juega a los ${IDS.length} juegos`, () => IDS.filter(k => G(k).rounds).length, IDS.length],
  ['estrellas50', 'Cielo estrellado', 'Junta 50 estrellas en los niveles', () => STARS(), 50],
  ['estrellas150', 'Constelación', 'Junta 150 estrellas en los niveles', () => STARS(), 150],
  ['puntos5000', 'Tesoro', 'Llega a 5,000 puntos', () => state.points, 5000],
  ['puntos20000', 'En la cima', 'Llega a 20,000 puntos', () => state.points, 20000],
].map(([id, name, desc, now, goal], i) => ({ i, id, name, desc, now, goal }));

export function checkAchievements() {
  const got = ACHIEVEMENTS.filter(a => !state.ach[a.id] && a.now() >= a.goal);
  got.forEach(a => (state.ach[a.id] = Date.now()));
  if (got.length) save();
  return got;
}
export const earnedTrophies = () => TROPHIES.filter(t => t.level <= levelOf(state.points));

function addPoints(gameId, points, id = newSeed() + newSeed()) {
  const now = new Date(), before = levelOf(state.points);
  state.points += points;
  state.days[dayKey(now)] = (state.days[dayKey(now)] || 0) + points;
  const w = weekKey(now); state.weeks = { [w]: (state.weeks[w] || 0) + points };
  state.queue.push({ id, game: gameId, points, at: now.getTime() });
  const after = levelOf(state.points);
  return {
    before, after,
    trophies: TROPHIES.filter(t => t.level > before && t.level <= after),
    avatars: AVATARS.filter(a => a.level > before && a.level <= after),
  };
}

/** Anota una partida terminada. log = [{ diff, ok, points, mode }] (una entrada por pregunta). Completarla abre el nivel siguiente. */
export function record({ game: id, level, versus, points, correct, total, ms, log = [], sudoku, cans = 0, kills = 0, mark = 0, aces = 0, against = 1, lives = 0, won, done, stars = 0, round }) {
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
  if (['memory', 'soup', 'cross'].includes(id) && done) c[id]++;
  if (id === 'board' && won) c.board++;
  if (id === 'soccer' && done) { c.soccer++; if (!against) c.shut++; }
  if (id === 'pool' && done) { c.pool++; if (!against) c.sweep++; }
  if (id === 'pinball' && done) { c.pinball++; if (lives === 3) c.intact++; }
  if (id === 'golf') { c.aces += aces; if (done) c.golf++; }
  if (id === 'drive') { c.gas += cans; state.best.drive = Math.max(state.best.drive, points); }
  if (id === 'air') { c.kills += kills; state.best.air = Math.max(state.best.air, mark); } // décimas de segundo
  const up = addPoints(id, points, round);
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
    const p = c.match?.players.find(q => q.id === myId); // en una partida por turnos los puntos de las preguntas llegan al terminar
    const game = p && record({ game: 'board', level: 1, versus: true, points: Math.min(900, p.ok * PRIZE + (won ? WIN : 0)), correct: p.ok, total: p.asked, ms: p.ms, log: Array.from({ length: p.asked }, (_, i) => ({ ok: i < p.ok })), won, round: 'partida-' + c.code });
    let up = null; if (won) { state.count.wins++; up = addPoints('versus', VERSUS_BONUS, 'reto-' + c.code); } else if (cmp < 0) state.count.losses++;
    if (game) up = up ? { ...up, before: game.before, trophies: [...game.trophies, ...up.trophies], avatars: [...game.avatars, ...up.avatars] } : game;
    done.push({ c, won, tie: !cmp, rival: best, up, points: (p ? p.ok * PRIZE + (won ? WIN : 0) : 0) + (won ? VERSUS_BONUS : 0), achievements: game?.achievements || [] });
  }
  if (done.length) save();
  return done;
}
