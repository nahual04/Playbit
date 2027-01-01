import { levelInfo, levelOf, sudokuLevel, TOP, LIVES, cfgLevel, newSeed, pointsFor, VERSUS_BONUS, compareResults } from './core.js';
import { memoryLevel } from './kids.js';
import { state, save, adopt, record, settle, checkAchievements, earnedTrophies, ACHIEVEMENTS, dayKey, dayStreak, weekDays } from './store.js';
import { AVATARS, TROPHIES } from './models.js';
import { $, $$, esc, icon, img, canvas, num, clock, mount, toast, sheet, sound, copy, calm, burst, countUp, hush } from './ui.js';
import { paint, live, lightMode, setLight } from './stage.js';
import { playRound, playSudoku, playMemory, LIGHT } from './play.js';
import { playDrive } from './drive.js';
import { playAir } from './air.js';
import { playHang } from './hang.js';
import { lobby, playBoard, sketch } from './express.js';
import { LENGTHS, LEVELS, THEMES, MAPS, mapsFor, themesOf, DUEL_TURNS, DUEL_SECS, makeDuel, duelText, duelName } from './board.js';
import { HANG_LEN } from './frases.js';
import { GAS, LOSS } from './road.js';
import './avatares.js';
import './toys.js';
import { levelUp, achieve, nextItem, paintOf, afterParty, dropParty, flush, setBlocked } from './party.js';
import { connect } from './backend.js';
import { openSplash } from './splash.js';

const view = $('#view'), nav = $('#nav'), layer = $('#layer');
const inClaude = !!window.claude?.use;
let net = { kind: 'local', id: null }, inbox = [], cleanup = null, installEvt = null, current = '';

/* ---------- catálogo ---------- */
const GAMES = {
  math: { name: 'Mates', card: 'card-math', cap: 'Suma, resta, × y ÷' },
  flags: { name: 'Banderas', card: 'card-flags', cap: '197 países del mundo' },
  trivia: { name: 'Trivia', card: 'card-trivia', cap: 'Todos los temas' },
  sudoku: { name: 'Sudoku', card: 'card-sudoku', cap: 'De 4 × 4 a 9 × 9' },
  memory: { name: 'Parejas', card: 'card-memory', cap: 'Encuentra los iguales' },
  count: { name: 'Contar', card: 'card-count', cap: '¿Cuántos hay?' },
  shadow: { name: 'Sombras', card: 'card-shadow', cap: '¿De quién es?' },
  series: { name: 'Series', card: 'card-series', cap: '¿Qué sigue?' },
  words: { name: 'Ahorcado', card: 'card-words', cap: 'Palabras y frases' },
  drive: { name: 'Volantazo', card: 'card-drive', cap: 'Esquiva y acelera' },
  air: { name: 'Escuadrón', card: 'card-air', cap: 'Combate en el aire' },
  board: { name: 'Sabelotodo', card: 'card-board', cap: 'Tablero, dado y preguntas' },
};
const ORDER = ['math', 'flags', 'board', 'drive', 'air', 'words', 'trivia', 'sudoku', 'memory', 'count', 'shadow', 'series', 'versus'];
const WHOLE = { sudoku: 'sudoku', memory: 'memory', drive: 'gas', air: 'kills' }; // juegos de una sola partida entera, sin preguntas: contador de completados
const shade = g => (LIGHT.has(g) ? ' k-light' : '');
const endless = g => g === 'drive' || g === 'air'; // sin niveles: dura lo que aguantes
/** Marca de un reto: puntos, salvo en Escuadrón, que es tiempo (en décimas de segundo), y en Sabelotodo, que es la casilla o los turnos. */
const lasted = d => `${Math.floor(d / 600)}:${String(Math.floor(d / 10) % 60).padStart(2, '0')}.${d % 10}`, markOf = (c, n) => (c.game === 'air' ? lasted(n) : c.game === 'board' ? duelText(c.cfg, n) : num(n));
const describe = (g, c) => (endless(g) ? GAMES[g].name : g === 'board' ? `Sabelotodo, ${duelName(c)}` : `${GAMES[g].name}, nivel ${cfgLevel(c)}`);

/* ---------- red ---------- */
let syncing = null, dirty = false;
function sync() {
  if (net.kind === 'local') return Promise.resolve();
  if (syncing) { dirty = true; return syncing; }
  syncing = net.sync(state).then(ids => { const s = new Set(ids); state.queue = state.queue.filter(r => !s.has(r.id)); save(); }).catch(() => {}).finally(() => { syncing = null; if (dirty) { dirty = false; sync(); } });
  return syncing;
}
async function refreshInbox() {
  if (net.kind === 'local') return;
  try { inbox = await net.mine(); } catch { return; }
  for (const d of settle(inbox, net.id)) {
    toast(d.won ? `Ganaste a ${d.rival.name}: +${VERSUS_BONUS} puntos` : d.tie ? `Empate con ${d.rival.name}` : `${d.rival.name} te ganó el reto`, d.won ? 'cup' : 'avatar:' + d.rival.avatar);
    if (d.up) { if (d.up.after > d.up.before) levelUp(d.up); checkAchievements().forEach(celebrate); sync(); }
  }
  badge();
}
const myTurn = c => !c.results.some(r => r.id === net.id);
const pending = () => inbox.filter(c => c.target === net.id && myTurn(c));
const badge = () => $$('.bell').forEach(b => b.classList.toggle('new', pending().length > 0));
const celebrate = a => achieve(a);
let playing = false; setBlocked(() => playing); // nada interrumpe una partida

/* ---------- navegación ---------- */
const TABS = [['inicio', 'house', 'Inicio'], ['retos', 'sword', 'Retos'], ['ranking', 'ranking', 'Ranking'], ['perfil', 'user', 'Perfil']];
nav.innerHTML = TABS.map(([h, i, t]) => `<a href="#${h}">${icon(i)}<span>${t}</span></a>`).join('');
let stale = false; // se instaló una versión nueva mientras la app estaba abierta
const go = h => { if (location.hash.slice(1) === h) route(); else location.hash = h; };
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'inicio', m = h.match(/^reto-([a-z0-9]{6})$/i);
  if (h === 'jugar' && current === 'jugar') return;
  if (stale) return location.reload(); // hay versión nueva: se carga entera antes de seguir
  cleanup?.(); cleanup = null; layer.replaceChildren(); playing = false; dropParty(); hush();
  const lv = GAMES[h.match(/^niveles-([a-z]+)$/)?.[1]] && h.slice(8);
  const s = m ? 'reto' : lv ? 'niveles' : ['retos', 'ranking', 'perfil', 'estadisticas', 'logros'].includes(h) ? h : 'inicio';
  current = s; document.body.dataset.s = s; nav.hidden = s === 'niveles';
  const tab = { reto: 'retos', estadisticas: 'perfil', logros: 'perfil' }[s] || s;
  $$('a', nav).forEach(a => { a.hash === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  document.title = { inicio: 'playbit', niveles: lv && `${GAMES[lv].name} | playbit`, retos: 'Retos | playbit', reto: 'Reto | playbit', ranking: 'Ranking | playbit', perfil: 'Perfil | playbit', estadisticas: 'Estadísticas | playbit', logros: 'Logros | playbit' }[s];
  scrollTo(0, 0); ({ inicio: home, niveles: () => levels(lv), retos: duels, reto: () => duel(m[1].toUpperCase()), ranking, perfil: profile, estadisticas: stats, logros: awards })[s](); flush();
}
addEventListener('hashchange', route);

/* ---------- inicio ---------- */
const FLOATS = [['pencil', 'c', 0.95], ['die', 'd', 0.72], ['gem', 'e', 0.9], ['pad', 'f', 0.95]];
let homeAt = 1, shown = null; // puntos que ya se animaron en el marcador
function home() {
  const L = levelInfo(state.points), h = new Date().getHours(), today = state.days[dayKey()] || 0;
  mount(view, `<section class="home${state.points > 999 ? ' wide' : ''}">
    ${FLOATS.map(([m, c, z]) => canvas(m, { zoom: z, sway: 0.5, rot: m === 'pencil' ? [0.1, -0.3, -0.5] : m === 'die' ? [0.5, -0.6, 0.15] : [0.2, -0.3, 0.1] }, 'float f-' + c)).join('')}
    <header class="pill"><a class="who" href="#perfil"><span class="face">${img('avatar:' + state.avatar, 128)}</span><span><small>${h < 6 || h >= 20 ? 'Buenas noches' : h < 13 ? 'Buenos días' : 'Buenas tardes'}</small><b>${esc(state.name)}</b></span></a>
      <a class="ico bell" href="#retos" aria-label="Retos pendientes">${icon('bell')}</a><a class="lvl" href="#perfil" aria-label="Nivel ${L.level}" style="--p:${L.pct}"><b>${L.level}</b></a></header>
    <div class="score"><p>Tus puntos</p><h1 class="${state.points > 99999 ? 'long' : ''}">${num(state.points)}</h1><p><b>+${num(today)}</b> hoy, faltan <b>${num(L.to - state.points)}</b> para el nivel ${L.level + 1}</p></div>
    <div class="decks"><button class="round go-l" data-do="turn" data-v="-1" aria-label="Juego anterior">${icon('arrow-left')}</button><div class="deck" tabindex="0" role="group" aria-label="Juegos">${ORDER.map((g, i) => { const G = GAMES[g] || { name: 'Versus', card: 'card-versus', cap: 'Reta a tus amigos' }; return `<div class="slot" style="--i:${i}"><button class="card k-${g}" data-do="card" data-v="${i}" aria-label="${g === 'versus' ? 'Retar a otro jugador' : 'Jugar a ' + G.name}"><span class="face3"><b>${G.name}</b>${canvas(G.card, { zoom: g === 'versus' ? 1.12 : g === 'sudoku' ? 0.98 : g === 'flags' ? 1.2 : 1.08, sway: 0.28, bob: 0.06 })}</span><em>${G.cap}</em></button></div>`; }).join('')}</div>
<button class="round go-r" data-do="turn" data-v="1" aria-label="Juego siguiente">${icon('arrow-right')}</button></div></section>`,
  { card: (v, b) => { homeAt = +v; b.classList.add('go'); sound('go'); setTimeout(() => start(ORDER[v]), calm() ? 0 : 200); }, turn: v => slide(homeAt + +v) });
  countUp($('.score h1', view), state.points, { from: shown ?? Math.max(0, state.points - 200), fmt: num }); shown = state.points;
  const deck = $('.deck', view), slots = $$('.slot', deck), cards = slots.map(s => s.firstElementChild);
  const slide = (i, smooth = true) => { i = Math.max(0, Math.min(ORDER.length - 1, i)); deck.scrollTo({ left: slots[i].offsetLeft + slots[i].offsetWidth / 2 - deck.clientWidth / 2, behavior: smooth && !calm() ? 'smooth' : 'instant' }); };
  let q = 0;
  const fan = () => {
    q = 0; if (!deck.isConnected) return; const mid = deck.scrollLeft + deck.clientWidth / 2, step = slots[1].offsetLeft - slots[0].offsetLeft; let best = 9;
    slots.forEach((s, i) => { const d = (s.offsetLeft + s.offsetWidth / 2 - mid) / step, a = Math.abs(d); if (a < best) { best = a; homeAt = i; } cards[i].style.transform = `translateY(${Math.min(a, 2.6) ** 1.6 * 7}%) rotate(${Math.max(-2.6, Math.min(2.6, d)) * 13}deg)`; });
    cards.forEach((c, i) => { c.classList.toggle('on', i === homeAt); c.tabIndex = i === homeAt ? 0 : -1; }); $('.go-l', view).disabled = !homeAt; $('.go-r', view).disabled = homeAt === ORDER.length - 1;
  };
  deck.addEventListener('scroll', () => { q ||= requestAnimationFrame(fan); }, { passive: true });
  deck.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); slide(homeAt + d); } };
  const ro = new ResizeObserver(() => { const H = Math.max(150, Math.min(560, deck.clientHeight - 172)), W = Math.min(H * (H < 280 ? 0.8 : 0.66), deck.clientWidth * 0.59); deck.style.setProperty('--h', H + 'px'); deck.classList.toggle('tiny', H < 280); deck.style.setProperty('--w', W + 'px'); slide(homeAt, false); fan(); }); ro.observe(deck);
  cleanup = () => { ro.disconnect(); cancelAnimationFrame(q); }; badge();
}

/* ---------- niveles de un juego ---------- */
const start = g => (g === 'versus' ? newDuel() : go('niveles-' + g));
const starsHtml = (n, cls = '') => `<span class="stars ${cls}" role="img" aria-label="${n} de 3 estrellas">${[1, 2, 3].map(k => `<i class="${k <= n ? 'on' : ''}">${icon('star')}</i>`).join('')}</span>`;
/* Volantazo y Escuadrón no tienen niveles: su portada enseña el récord y qué te espera */
function garage(g) {
  const air = g === 'air', best = state.best[g], item = (m, t, d) => `<li>${img(m, 224)}<b>${t}</b><small>${d}</small></li>`;
  mount(view, `<section class="page levels garage k-${g}"><header><a class="round" href="#inicio" aria-label="Volver al inicio">${icon('arrow-left')}</a><div><h1>${GAMES[g].name}</h1><p>${best ? `Tu récord: ${air ? lasted(best) : `${num(best)} puntos`}` : air ? 'Gana quien aguante más tiempo' : 'Cuanto más aguantes, más rápido irás'}</p></div></header>
    <div class="show">${canvas(air ? 'aire:jugador' : 'coche:jugador', { zoom: 1.25, sway: 0.7, rot: [0.42, 0.75, 0] })}</div>
    <ul class="signs">${air ? item('aire:caza', 'Aviones', 'Vienen en grupo') + item('aire:heli', 'Helicópteros', 'Disparan ráfagas') + item('aire:bombardero', 'Bombarderos', 'Abren fuego') + item('premio:mejora', 'Mejora', 'Más disparos') + item('premio:vida', 'Reparación', '+1 corazón') + item('premio:escudo', 'Escudo', 'Para un golpe') : `${item('gasolina', `+${GAS} puntos`, 'Recoge gasolina')}${item('barricada', `−${LOSS.fence} puntos`, 'Evita barricadas')}${item('bache', `−${LOSS.hole} puntos`, 'Rodea los baches')}${item('aceite', `−${LOSS.oil} puntos`, 'El aceite patina')}${item('coche:sedan', '−1 corazón', 'No choques')}${item('coche:policia', '−1 corazón', 'Huye de él')}`}</ul>
    <button class="btn wide" data-do="play">${icon('play')}${air ? 'Despegar' : 'Arrancar'}</button>
    <p class="rule"><span>${icon('hand-swipe-right')}${air ? 'Mueve el avión con el dedo' : 'Arrastra el auto con el dedo'}</span><span>${icon('keyboard')}${air ? 'Ratón, flechas o WASD' : 'Flechas o A y D'}</span></p></section>`, { play: () => { sound('go'); play(g, { level: 1 }); } });
}
function levels(g) {
  if (endless(g)) return garage(g);
  if (g === 'board') return lobby(view, { back: () => go('inicio'), play: party });
  const at = state.levels[g], sv = g === 'sudoku' ? state.sudokuSave : null;
  const tile = (_, i) => {
    const n = i + 1, open = n <= at, st = state.stars[g][n] || 0, l = g === 'sudoku' && sudokuLevel(n);
    const sub = l ? `${l.size} × ${l.size}` : g === 'memory' ? `${memoryLevel(n).pairs} parejas` : g === 'words' ? (n < 6 ? 'Palabras' : 'Frases') : `+${pointsFor(n)} por acierto`;
    return `<button class="lvc l${n}${open ? '' : ' locked'}${n === at && !st ? ' now' : ''}" style="--i:${i}" data-do="${open ? 'lv' : 'no'}" data-v="${n}" ${open ? '' : 'aria-disabled="true"'} aria-label="Nivel ${n}${open ? (st ? `, ${st} de 3 estrellas` : '') : ', bloqueado'}"><b>${n}</b>${open ? starsHtml(st) : `<span class="lk">${icon('lock')}</span>`}<small>${n === 1 ? 'Fácil' : n === TOP ? 'El más difícil' : sub}</small></button>`;
  };
  mount(view, `<section class="page levels k-${g}${shade(g)}"><header><a class="round" href="#inicio" aria-label="Volver al inicio">${icon('arrow-left')}</a><div><h1>${GAMES[g].name}</h1><p>${at === TOP && state.stars[g][TOP] ? '¡Todos los niveles completados!' : `Vas por el nivel ${at} de ${TOP}`}</p></div>${canvas(GAMES[g].card, { zoom: 1.12, sway: 0.4 }, 'hd3')}</header>
    ${sv ? `<button class="resume" data-do="resume">${icon('play')}<span><b>Continuar nivel ${sv.level}</b><small>Llevas ${clock(sv.s.ms)}</small></span></button>` : ''}
    <div class="lvgrid">${Array.from({ length: TOP }, tile).join('')}</div>
    <p class="rule"><span>${icon('heart')}${LIVES} oportunidades</span><span>${icon('timer')}Contra el reloj</span></p></section>`,
  { lv: (v, b) => { b.classList.add('go'); sound('go'); setTimeout(() => current === 'niveles' && play(g, { level: +v }), calm() ? 0 : 260); },
    no: (v, b) => { sound('no'); if (!calm()) b.animate([{ transform: 'none' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'none' }], 260); toast(`Completa el nivel ${v - 1} para abrirlo`); },
    resume: () => play('sudoku', { level: sv.level }, { resume: sv }) });
}

/* ---------- jugar ---------- */
function play(g, cfg, { seed = newSeed(), code, resume } = {}) {
  if (g === 'board') return party(makeDuel(cfg, seed, state), code);
  cleanup?.(); cleanup = null; layer.replaceChildren(); playing = true;
  if (location.hash !== '#jugar') { current = 'jugar'; location.hash = 'jugar'; }
  current = 'jugar'; document.body.dataset.s = 'jugar'; nav.hidden = true; scrollTo(0, 0); document.title = 'playbit';
  const exit = code ? 'reto-' + code : 'niveles-' + g;
  const quit = () => {
    if (g === 'sudoku' && !code) return go(exit);
    const s = sheet(`<div class="pad20 ask2"><h2>¿Salir de la partida?</h2><p>${code ? 'Se enviará la marca que llevas y no podrás repetir este reto.' : 'Perderás los puntos de esta ronda.'}</p><button class="btn wide" data-do="stay">Seguir jugando</button><button class="btn ghost wide" data-do="leave">Salir</button></div>`,
      { stay: () => s.close(), leave: () => { s.close(); go(exit); } }, { label: 'Salir de la partida' });
  };
  const common = { el: view, seed, versus: !!code, onQuit: quit, onScore: code ? p => { state.vs[code] = p; save(); } : null };
  if (code) common.onScore({ score: 0, correct: 0, total: g === 'sudoku' || endless(g) ? 1 : g === 'words' ? HANG_LEN : g === 'memory' ? memoryLevel(cfgLevel(cfg)).pairs : 10, ms: 0 });
  const end = r => { playing = false; r.record = endless(g) && (r.mark ?? r.points) > state.best[g]; const out = record({ game: g, level: cfgLevel(cfg), versus: !!code, ...r }); if (g === 'sudoku' && !code) { state.sudokuSave = null; save(); } finish(g, cfg, r, out, code); sync(); };
  if (g === 'sudoku') {
    const l = sudokuLevel(cfg.level);
    cleanup = playSudoku({ ...common, cfg: l, seed: resume?.seed || seed, resume: resume?.s, onSave: code ? null : s => { state.sudokuSave = { level: cfg.level, seed: resume?.seed || seed, s }; save(); }, onEnd: end });
  } else if (g === 'memory') cleanup = playMemory({ ...common, cfg: memoryLevel(cfgLevel(cfg)), onEnd: end });
  else if (g === 'words') cleanup = playHang({ ...common, cfg, onEnd: end });
  else if (endless(g)) { try { cleanup = (g === 'air' ? playAir : playDrive)({ ...common, onEnd: end }); } catch (e) { console.error(e); if (code) { delete state.vs[code]; save(); } broken(exit); } }
  else cleanup = playRound({ ...common, game: g, cfg, onEnd: end });
}

/** Sabelotodo: varios jugadores en el mismo dispositivo o, con code, el turno de un reto. Solo suma puntos el dueño del perfil. */
function party(game, code) {
  const exit = code ? 'reto-' + code : 'niveles-board', keepMark = p => { state.vs[code] = p; save(); };
  cleanup?.(); cleanup = null; layer.replaceChildren(); playing = true;
  if (location.hash !== '#jugar') { current = 'jugar'; location.hash = 'jugar'; }
  current = 'jugar'; document.body.dataset.s = 'jugar'; nav.hidden = true; scrollTo(0, 0); document.title = 'Sabelotodo | playbit';
  let over = false; // los logros esperan a que se deje el tablero, para no tapar la celebración
  const quit = () => { if (over) return go(exit); const s = sheet(`<div class="pad20 ask2"><h2>¿Salir de la partida?</h2><p>${code ? 'Se enviará la marca que llevas y no podrás repetir este reto.' : 'Queda guardada y podrás continuarla desde este turno.'}</p><button class="btn wide" data-do="stay">Seguir jugando</button><button class="btn ghost wide" data-do="leave">Salir</button></div>`, { stay: () => s.close(), leave: () => { s.close(); go(exit); } }, { label: 'Salir de la partida' }); };
  const end = r => { over = true; const out = record({ game: 'board', level: 1, versus: !!code, ...r }); if (out.after > out.before) levelUp(out); out.achievements.forEach(celebrate); sync(); return num(r.points); };
  if (code) keepMark({ score: 0, correct: 0, total: 1, ms: 0 });
  try { cleanup = playBoard({ el: view, game, onQuit: quit, onEnd: end, onScore: keepMark, again: () => go(exit), home: () => go('inicio') }); } catch (e) { console.error(e); if (code) { delete state.vs[code]; save(); } broken(exit); }
}

/** Si una partida no puede empezar (por ejemplo, con archivos de dos versiones mezclados), se descarga la app de nuevo. */
function broken(exit) {
  playing = false;
  mount(view, `<section class="page"><div class="empty">${img('avatar:robot', 256)}<h2>El juego no pudo empezar</h2><p>Actualiza la app para descargar la última versión. No perderás tu progreso.</p><button class="btn" data-do="fix">Actualizar</button><button class="btn ghost dark" data-do="back">Volver</button></div></section>`,
    { back: () => go(exit), fix: async () => { try { for (const k of await caches.keys()) await caches.delete(k); for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch { /* sin caché */ } history.replaceState(null, '', '#' + exit); location.reload(); } });
}
const progress = (p, cls = '') => { const L = levelInfo(p); return `<div class="xp ${cls}">${img('nivel:' + L.level, 160)}<div class="rail"><i style="width:${Math.max(4, L.pct * 100)}%"></i><span>${num(L.into)} / ${num(L.need)}</span></div>${img('nivel:' + (L.level + 1), 160)}</div>`; };
function finish(g, cfg, r, out, code) {
  cleanup?.(); cleanup = null; if (code) { state.vs[code] = { score: r.mark ?? r.points, correct: r.correct, total: r.total, ms: r.ms }; save(); }
  const lv = cfgLevel(cfg), run = endless(g), air = g === 'air', title = run ? (r.record ? '¡Nuevo récord!' : air ? '¡Buen vuelo!' : '¡Qué carrera!') : !r.done ? '¡Casi!' : r.stars === 3 ? '¡Perfecto!' : r.stars === 2 ? '¡Muy bien!' : '¡Superado!';
  const sub = air ? `Aguantaste ${lasted(r.mark)}, récord ${lasted(state.best.air)}` : run ? `${r.km.toFixed(1)} km, récord ${num(state.best.drive)}` : !r.done ? (WHOLE[g] && !r.out ? 'El tablero se quedó a medias' : 'Te quedaste sin oportunidades') : out.opened ? `Nivel ${out.opened} desbloqueado` : `${GAMES[g].name}, nivel ${lv} completado`;
  const detail = air ? [['timer', 'Tiempo', clock(r.ms)], ['target', 'Derribos', r.kills], ['trophy', 'Récord', lasted(state.best.air)]] : run ? [['timer', 'Tiempo', clock(r.ms)], ['fire', 'Gasolina', r.cans], ['trend-up', 'Rebasados', r.passed]] : g === 'sudoku' ? [['timer', 'Tiempo', clock(r.ms)], ['x', 'Errores', r.errors], ['lightbulb', 'Pistas', r.hints]] : g === 'memory' ? [['cards', 'Parejas', `${r.correct}/${r.total}`], ['timer', 'Tiempo', clock(r.ms)], ['x', 'Fallos', r.misses]] : [['target', 'Aciertos', `${r.correct}/${r.total}`], ['timer', 'Tiempo', clock(r.ms)], ['fire', 'Racha', state.streak]];
  const L = levelInfo(state.points), more = !run && !code && r.done && lv < TOP;
  mount(view, `<section class="end ${r.done ? 'won' : 'lost'} e-${g} wait"><div class="rays" aria-hidden="true"></div>
    <div class="ea"><h1>${title}</h1><p class="lime">${sub}</p>
    <div class="hero"><canvas class="hero3" aria-hidden="true"></canvas>${starsHtml(r.stars, 'big')}</div></div>
    <div class="eb"><p class="gain"><b>+${num(r.points)}</b> puntos</p>
    <dl class="tri">${detail.map(([i, a, b]) => `<div><span>${icon(i)}</span><dd>${b}</dd><dt>${a}</dt></div>`).join('')}</dl>
    <div class="nextlv"><p><b>Nivel ${L.level}</b><span>${num(L.to - state.points)} para el ${L.level + 1}</span></p><div class="slide"><i style="--p:${L.pct}"></i></div></div>
    <div class="acts">${code ? `<button class="btn" data-do="duel">Ver el reto</button>` : `${more ? `<button class="btn" data-do="next">Jugar nivel ${lv + 1}</button>` : ''}<button class="btn ${more ? 'soft' : ''}" data-do="again">${icon('arrow-counter-clockwise')}Repetir</button>`}<button class="btn soft" data-do="home">${icon('house')}Inicio</button></div></div></section>`,
  { next: () => play(g, { level: lv + 1 }), again: () => play(g, { level: lv }), home: () => go('inicio'), duel: () => go('reto-' + code) });
  const box = $('.end', view), hero = live($('.hero3', view), { key: 'avatar:' + state.avatar, sway: 0.7, bob: 0.14, zoom: 0.95 });
  if (out.after > out.before) levelUp(out);
  out.achievements.forEach(celebrate);
  afterParty(() => { // el resultado se anima cuando terminan las celebraciones
    if (!box.isConnected) return; box.classList.remove('wait'); sound(r.done ? 'win' : 'lose'); countUp($('.gain b', box), r.points, { ms: 1100, fmt: n => '+' + num(n) });
    if (r.done) { burst(box, { n: 60, y: 0.35, power: 1.2 }); burst(box, { n: 30, x: 0.15, y: 0.5, delay: 500 }); burst(box, { n: 30, x: 0.85, y: 0.5, delay: 750 }); }
    for (let k = 0; k < r.stars; k++) setTimeout(() => box.isConnected && (sound('star'), hero.pop?.()), 500 + k * 260);
    $('.acts .btn', box).focus({ preventScroll: true });
  });
}
const nextPrize = lv => { const n = nextItem(lv); return n ? `En el nivel ${n.level} te espera ${n.k === 'Trofeo' ? 'el trofeo' : 'el avatar'} ${n.name}.` : 'Ya lo tienes todo desbloqueado.'; };

/* ---------- retos ---------- */
const offHtml = () => (net.alone ? `<div class="empty">${img('avatar:robot', 256)}<h2>Aquí se juega en solitario</h2><p>Esta versión no tiene servidor, así que no hay ranking ni retos. Tus puntos, niveles y logros se guardan en este dispositivo.</p></div>`
  : `<div class="empty">${img('avatar:robot', 256)}<h2>Sin conexión con otros jugadores</h2><p>Puedes seguir jugando: tus puntos se guardan aquí y se enviarán al recuperar la conexión.</p><button class="btn" data-do="retry">Reintentar</button></div>`);
const retry = async () => { net = await connect(); if (net.kind !== 'local') sync().then(refreshInbox); route(); };
const skeleton = n => `<div class="skel" aria-label="Cargando">${'<i></i>'.repeat(n)}</div>`;
const failed = e => `<div class="empty">${img('avatar:robot', 256)}<h2>No se pudo cargar</h2><p>${esc(e.message)}</p><button class="btn" data-do="retry">Reintentar</button></div>`;

/** Lugar de cada jugador según sus puntos (a igualdad, el más rápido); los empates comparten lugar. */
const places = rs => rs.filter(r => r.score !== undefined).sort((a, b) => compareResults(b, a)).map((r, _, l) => ({ ...r, place: 1 + l.filter(o => compareResults(o, r) > 0).length }));
const medalOf = n => `<i class="pos n${Math.min(n, 4)}">${n}.º</i>`;
function status(c) {
  const mine = c.results.find(r => r.id === net.id), rivals = c.results.filter(r => r.id !== net.id);
  if (!mine) return ['Te toca', 'turn']; if (!rivals.length) return ['Esperando', 'wait'];
  const best = rivals.reduce((a, b) => (compareResults(b, a) > 0 ? b : a)), k = compareResults(mine, best);
  return k > 0 ? ['Ganado', 'win'] : k < 0 ? ['Perdido', 'loss'] : ['Empate', 'wait'];
}
async function duels() {
  const acts = { new: () => newDuel(), open: v => go('reto-' + v), retry };
  const page = body => mount(view, `<section class="page duels"><header class="hd"><h1>Retos</h1>${canvas('card-versus', { zoom: 1.1 }, 'hd3')}</header><div class="body">${net.alone ? '' : `<div class="act2"><button class="btn wide" data-do="new">${icon('sword')}Crear un reto</button>
    <form class="code"><label for="code">¿Te han pasado un código?</label><div><input id="code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC123"><button class="btn dark">Abrir</button></div></form></div>`}${body}</div></section>`, acts);
  const bind = () => { const f = $('.code', view); if (f) f.onsubmit = e => { e.preventDefault(); const v = $('#code', view).value.trim().toUpperCase(); if (/^[A-Z0-9]{6}$/.test(v)) go('reto-' + v); else toast('El código tiene 6 letras o números'); }; };
  if (net.kind === 'local') { page(offHtml()); return bind(); }
  page(skeleton(3)); bind();
  try { await sync(); inbox = await net.mine(); } catch (e) { if (current === 'retos') { page(failed(e)); bind(); } return; }
  if (current !== 'retos') return;
  const row = c => { const [t, k] = status(c), ps = places(c.results), me = ps.find(r => r.id === net.id), pl = me && ps.length > 1 ? `${me.place}.º de ${ps.length}` : '', rival = c.from.id === net.id ? c.results.find(r => r.id !== net.id) : c.from; return `<li><button data-do="open" data-v="${c.code}"><span class="th k-${c.game}">${img(GAMES[c.game]?.card || 'bolt', 160)}</span><span><b>${rival ? esc(rival.name) : 'Reto ' + esc(c.code)}</b><small>${esc(describe(c.game, c.cfg))}${pl ? `, ${pl}` : ''}</small></span><em class="${k}">${t}</em></button></li>`; };
  const box = $('.body', view), hold = document.createElement('div');
  mount(hold, inbox.length ? `<ul class="list">${[...inbox].sort((a, b) => myTurn(b) - myTurn(a)).map(row).join('')}</ul>` : `<div class="empty">${img('card-versus', 320)}<h2>Aún no tienes retos</h2><p>Elige un juego y un nivel, manda el enlace y jugad las mismas preguntas. Quien gane se lleva ${VERSUS_BONUS} puntos extra.</p></div>`);
  $('.skel', box)?.replaceWith(hold); refreshInbox();
}

function newDuel(target) {
  let g = 'flags', lv = 1; const B = { level: 1, length: 'corta', map: 'mundo', cats: themesOf() };
  if (net.kind === 'local') { const s = sheet(`<div class="pad20">${offHtml()}</div>`, { retry: () => { s.close(); retry(); } }); return; }
  const pick = (a, v, on, html, cls = '') => `<button data-do="${a}" data-v="${v}" aria-pressed="${on}"${cls}>${html}</button>`, boardHtml = () => `<fieldset><legend>Dificultad de las preguntas</legend><div class="lvg">${LEVELS.map((n, i) => pick('blv', i + 1, B.level === i + 1, `<b>${n}</b><small>${i < 3 ? 'Familia' : 'Adultos'}</small>`)).join('')}</div></fieldset>
    <fieldset><legend>Duración</legend><div class="lvg">${Object.entries(LENGTHS).map(([k, [n, c]]) => pick('blen', k, B.length === k, `<b>${n}</b><small>${c} casillas</small><small>${DUEL_TURNS[k]} turnos</small>`)).join('')}</div></fieldset>
    <fieldset><legend>Mapa</legend><div class="maps">${mapsFor(B.length).map(k => pick('bmap', k, B.map === k, `${sketch(k)}<b>${MAPS[k][0]}</b>`)).join('')}</div></fieldset>
    <fieldset><legend>Temas</legend><div class="cats">${Object.entries(THEMES).map(([k, [n, i, c]]) => { const on = B.cats.includes(k); return pick('bcat', k, on, `<i style="--k:${c}">${icon(i)}${on ? `<u>${icon('check')}</u>` : ''}</i>${n}`); }).join('')}</div></fieldset>
    <p class="info">Cada quien juega en su dispositivo, con el mismo tablero y los mismos dados. Gana quien llegue más lejos o alcance la meta en menos turnos; si empatan, quien conteste más rápido. Hay ${DUEL_SECS} segundos por pregunta.</p></div>`;
  const html = () => `<header class="sh k-versus">${img('card-versus', 320)}<h2>${target ? `Retar a ${esc(target.name)}` : 'Nuevo reto'}</h2></header><div class="pad20 dset"><fieldset><legend>Juego</legend><div class="four">${Object.entries(GAMES).map(([k, G]) => `<button data-do="game" data-v="${k}" aria-pressed="${k === g}" class="k-${k}">${img(G.card, 200)}<b>${G.name}</b></button>`).join('')}</div></fieldset>
    ${g === 'board' ? boardHtml() : endless(g) ? `<p class="info">${g === 'air' ? 'Todos os enfrentáis a las mismas oleadas. Gana quien aguante más tiempo.' : 'Los dos recorréis la misma carretera. Gana quien consiga más puntos.'}</p></div>` : `<fieldset><legend>Nivel</legend><div class="path">${Array.from({ length: TOP }, (_, i) => { const n = i + 1, o = n <= state.levels[g]; return `<button data-do="lv" data-v="${n}" ${o ? '' : 'disabled'} aria-pressed="${n === lv}" aria-label="Nivel ${n}${o ? '' : ', bloqueado'}">${o ? n : icon('lock')}</button>`; }).join('')}</div><p class="info">Puedes retar con los niveles que ya has abierto.</p></fieldset></div>`}
    <footer><p class="err" role="alert"></p><button class="btn wide" data-do="go">${target ? 'Enviar reto' : 'Crear invitación'}</button></footer>`;
  lv = state.levels[g];
  const redraw = (a, v) => { const y = s.el.parentElement.scrollTop; s.set(html()); s.el.parentElement.scrollTop = y; $(`[data-do=${a}][data-v="${v}"]`, s.el)?.focus({ preventScroll: true }); };
  const s = sheet(html(), {
    game: v => { g = v; lv = state.levels[g]; redraw('game', v); }, blv: v => { B.level = +v; redraw('blv', v); }, blen: v => { B.length = v; if (!mapsFor(v).includes(B.map)) B.map = 'mundo'; redraw('blen', v); }, bmap: v => { B.map = v; redraw('bmap', v); },
    bcat: v => { const on = B.cats.includes(v); if (on && B.cats.length < 2) return toast('Deja al menos un tema activo'); B.cats = themesOf(on ? B.cats.filter(c => c !== v) : [...B.cats, v]); redraw('bcat', v); },
    lv: v => { lv = +v; $$('[data-do=lv]', s.el).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); },
    go: async (_, b) => { b.disabled = true; try { const c = await net.create(state, { game: g, cfg: g === 'board' ? { ...B } : { level: lv }, target: target?.id }); state.count.sent++; save(); checkAchievements().forEach(celebrate); s.close(); go('reto-' + c.code); } catch (e) { b.disabled = false; $('.err', s.el).textContent = e.message; } },
  }, { label: 'Nuevo reto' });
}

const linkFor = code => { const b = $('meta[name=playbit-url]').content || location.origin + location.pathname; return `${b}#reto-${code}`; };
async function duel(code) {
  const still = () => current === 'reto' && location.hash.toUpperCase().endsWith(code);
  const page = h => mount(view, `<section class="page duel"><header class="hd slim"><a class="round" href="#retos" aria-label="Volver a retos">${icon('arrow-left')}</a><h1>Reto ${esc(code)}</h1></header>${h}</section>`, acts);
  let c; const acts = {
    retry, play: () => play(c.game, c.cfg, { seed: c.seed, code }), rematch: () => { const r = c.from.id === net.id ? c.results.find(x => x.id !== net.id) : c.from; newDuel(r); },
    copy: async () => toast((await copy(linkFor(code))) ? 'Enlace copiado' : 'No se pudo copiar, comparte el código ' + code),
    share: async () => { try { await navigator.share({ title: 'playbit', text: `${state.name} te reta en playbit. ${describe(c.game, c.cfg)}. Código: ${code}`, url: linkFor(code) }); } catch (e) { if (e.name !== 'AbortError') acts.copy(); } },
  };
  if (net.kind === 'local') { page(booted ? `<div class="body">${offHtml()}</div>` : `<div class="body">${skeleton(2)}</div>`); return; }
  page(`<div class="body">${skeleton(2)}</div>`);
  try {
    c = await net.get(code);
    const p = state.vs[code]; // marca guardada: se envía al terminar o si se abandonó a medias
    if (p && !c.results.some(r => r.id === net.id)) c = await net.result(state, code, p);
  } catch (e) { if (still()) page(`<div class="body">${failed(e)}</div>`); return; }
  if (!still()) return;
  const mine = c.results.find(r => r.id === net.id), rivals = c.results.filter(r => r.id !== net.id), owner = c.from.id === net.id;
  const table = places(c.results), placeOf = r => table.length > 1 && table.find(x => x.id === r?.id)?.place;
  const best = mine && table.find(r => r.id !== net.id), other = best || (owner ? rivals[0] : c.from), [, k] = status(c);
  const side = (p, r) => `<div class="side">${p ? canvas('avatar:' + p.avatar, { sway: 0.5 }) : `<span class="who0">?</span>`}${placeOf(r) ? medalOf(placeOf(r)) : ''}<b>${p ? esc(p.name) : 'Tu rival'}</b><strong>${r?.score !== undefined ? markOf(c, r.score) : r ? 'Ya jugó' : p ? 'Por jugar' : 'Invítalo'}</strong>${r?.score !== undefined && c.game !== 'air' ? `<small>${c.game === 'drive' ? 'Aguantó' : c.game === 'sudoku' ? (r.correct ? 'Resuelto' : 'Sin resolver') : `${r.correct} de ${r.total}`} en ${clock(r.ms)}</small>` : ''}</div>`;
  const head = mine ? (rivals.length ? { win: `¡Ganaste! +${VERSUS_BONUS}`, loss: 'Esta vez ganó tu rival', wait: 'Empate' }[k] : 'Esperando a tu rival') : owner ? 'Te toca jugar' : `${esc(c.from.name)} te reta`;
  page(`<div class="vs k-${c.game}"><p class="what">${esc(describe(c.game, c.cfg))}</p><div class="sides">${side({ avatar: state.avatar, name: state.name }, mine)}<i class="bolt">${icon('lightning')}</i>${side(other, c.results.find(r => r.id === other?.id))}</div><h2>${head}</h2>
    ${mine ? (rivals.length ? `<button class="btn white" data-do="rematch">Pedir revancha</button>` : '') : `<button class="btn white" data-do="play">Jugar mi turno</button>`}</div>
    <div class="body">${table.length > 1 ? `<section class="places"><h2 class="t">Posiciones</h2><ol class="table">${table.map(r => `<li class="${r.id === net.id ? 'me' : ''}">${medalOf(r.place)}${img('avatar:' + r.avatar, 96)}<span><b>${esc(r.name)}</b>${c.game === 'air' ? '' : `<small>${clock(r.ms)}</small>`}</span><strong>${markOf(c, r.score)}</strong></li>`).join('')}</ol></section>` : ''}${!rivals.length || owner ? `<div class="invite"><h2>${rivals.length ? 'Invita a alguien más' : 'Invita con este enlace'}</h2><p>${c.game === 'board' ? 'Mismo tablero y mismos dados para todos.' : 'Jugaréis exactamente las mismas preguntas.'} También sirve el código en la sección Retos.</p><output>${esc(code)}</output><div class="two">${navigator.share && !inClaude ? `<button class="btn" data-do="share">${icon('share-network')}Compartir</button>` : ''}<button class="btn dark" data-do="copy">${icon('copy')}Copiar enlace</button></div></div>` : ''}
    </div>`);
  inbox = [c, ...inbox.filter(x => x.code !== code)];
  for (const d of settle([c], net.id)) if (d.won) { sound('win'); burst($('.vs', view)); if (d.up.after > d.up.before) levelUp(d.up); checkAchievements().forEach(celebrate); sync(); }
  if (!rivals.length && mine) { const t = setInterval(async () => { try { const n = await net.get(code); if (still() && n.results.length > 1) { clearInterval(t); duel(code); } } catch { /* se reintenta */ } }, 15000); cleanup = () => clearInterval(t); }
}

/* ---------- ranking ---------- */
let period = 'week';
async function ranking() {
  const tabs = () => `<div class="tabs" role="group" aria-label="Periodo"><button data-do="tab" data-v="week" aria-pressed="${period === 'week'}">Esta semana</button><button data-do="tab" data-v="all" aria-pressed="${period === 'all'}">Siempre</button></div>`;
  const acts = { tab: v => { period = v; ranking(); }, retry, invite: () => newDuel(), duel: (v, b) => newDuel({ id: v, name: b.dataset.n }), name: () => editMe(ranking) };
  const page = (top, body) => mount(view, `<section class="page rank"><header class="hd"><h1>Ranking</h1>${tabs()}</header>${top}<div class="body">${body}</div></section>`, acts);
  if (net.kind === 'local') return page('', booted ? offHtml() : skeleton(5));
  page('', skeleton(5)); const want = period; let rows;
  try { await sync(); rows = await net.ranking(period); } catch (e) { if (current === 'ranking') page('', failed(e)); return; }
  if (current !== 'ranking' || want !== period) return;
  const pod = [rows[1], rows[0], rows[2]], me = rows.findIndex(r => r.id === net.id);
  const line = (r, i) => `<li class="${r.id === net.id ? 'me' : ''}"><i>${i + 1}</i>${img('avatar:' + r.avatar, 112)}<span><b>${esc(r.name)}</b><small>Nivel ${r.level}</small></span><strong>${num(r.points)}</strong>${r.id === net.id ? '' : `<button class="round" data-do="duel" data-v="${esc(r.id)}" data-n="${esc(r.name)}" aria-label="Retar a ${esc(r.name)}">${icon('sword')}</button>`}</li>`;
  page(`<div class="podium">${pod.map((r, i) => { const n = [2, 1, 3][i]; return `<div class="p${n}">${r ? canvas('avatar:' + r.avatar, { sway: 0.4, bob: 0.04 }) : `<span class="who0">?</span>`}<b>${r ? esc(r.name) : 'Libre'}</b><small>${r ? num(r.points) : ''}</small><i>${n}</i></div>`; }).join('')}</div>`,
    `${state.named ? '' : `<button class="nudge" data-do="name">${icon('pencil-simple')}<span>Apareces como <b>${esc(state.name)}</b>. Elige tu nombre y avatar.</span></button>`}
    ${rows.length ? `<ol class="table">${rows.map(line).join('')}</ol>` : ''}${me < 0 ? `<p class="info">Juega una partida ${period === 'week' ? 'esta semana ' : ''}para entrar en la tabla.</p>` : ''}
    ${rows.length < 4 ? `<div class="empty small"><h2>Hay sitio en el podio</h2><p>Invita a alguien y compite por el primer puesto.</p><button class="btn" data-do="invite">Retar a alguien</button></div>` : ''}`);
}

/* ---------- perfil ---------- */
/** Nombre y avatar se editan juntos. */
function editMe(then) {
  let av = state.avatar; const L = levelOf(state.points);
  const s = sheet(`<form class="pad20 ask2 edit"><h2>Edita tu perfil</h2><canvas class="pre" aria-hidden="true"></canvas><label for="nm">Tu nombre, lo verán los demás jugadores</label><input id="nm" maxlength="18" autocomplete="nickname" value="${esc(state.name)}">
    <fieldset><legend>Tu avatar</legend><div class="avs">${AVATARS.map(a => { const ok = a.level <= L || a.id === av; return `<button type="button" data-do="av" data-v="${a.id}" ${ok ? '' : 'disabled'} aria-pressed="${a.id === av}" aria-label="${a.name}${ok ? '' : `, se abre en el nivel ${a.level}`}">${img('avatar:' + a.id, 192)}${ok ? '' : `<small>${icon('lock')}${a.level}</small>`}</button>`; }).join('')}</div></fieldset>
    <div class="save"><button class="btn wide">Guardar</button></div></form>`, { av: v => { av = v; $$('.avs button', s.el).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); pre(); } }, { label: 'Editar perfil' });
  let v3; const pre = () => { v3?.stop(); v3 = live($('.pre', s.el), { key: 'avatar:' + av, sway: 0.5 }); v3.pop?.(); }; pre();
  $('form', s.el).onsubmit = e => { e.preventDefault(); const v = $('#nm', s.el).value.replace(/\s+/g, ' ').trim(); if (!v) return $('#nm', s.el).focus(); if (v !== state.name) state.named = true; state.name = v; state.avatar = av; save(); sync(); s.close(); then(); };
}
function pickTrophy(i) {
  const own = earnedTrophies();
  const s = sheet(`<div class="pad20"><h2>Elige un trofeo</h2><div class="grid3">${TROPHIES.map(t => { const ok = own.includes(t); return `<button data-do="put" data-v="${t.id}" ${ok ? '' : 'disabled'} aria-pressed="${state.shelf[i] === t.id}">${img('trofeo:' + t.id, 192)}<b>${t.name}</b><small>${ok ? (state.shelf.includes(t.id) ? 'En la repisa' : 'Disponible') : 'Nivel ' + t.level}</small></button>`; }).join('')}</div>${state.shelf[i] ? `<button class="btn ghost dark wide" data-do="clear">Quitar de la repisa</button>` : ''}</div>`,
    { put: v => { const j = state.shelf.indexOf(v); if (j >= 0) state.shelf[j] = state.shelf[i]; state.shelf[i] = v; done(); }, clear: () => { state.shelf[i] = null; done(); } }, { label: 'Elegir trofeo' });
  const done = () => { save(); sync(); s.close(); checkAchievements().forEach(celebrate); profile(true); };
}
function profile(keep) {
  const y = keep === true ? scrollY : 0, L = levelInfo(state.points), own = earnedTrophies(), next = TROPHIES.find(t => !own.includes(t)), got = ACHIEVEMENTS.filter(a => state.ach[a.id]).length;
  const shelf = k0 => `<div class="plank">${[0, 1, 2].map(k => { const i = k0 * 3 + k, t = TROPHIES.find(t => t.id === state.shelf[i]); return `<button data-do="slot" data-v="${i}" aria-label="${t ? t.name : 'Hueco vacío, colocar trofeo'}">${t ? img('trofeo:' + t.id, 256) : `<span>${icon('plus')}</span>`}</button>`; }).join('')}</div>`;
  mount(view, `<section class="page prof"><header class="me0">${canvas('avatar:' + state.avatar, { sway: 0.45, bob: 0.06, zoom: 0.98 }, 'big3')}<h1><button data-do="edit" aria-label="Editar nombre y avatar">${esc(state.name)}${icon('pencil-simple')}</button></h1>${progress(state.points, 'light')}<p>${nextPrize(L.level)}</p>
      <dl class="facts"><div><dd>${num(state.points)}</dd><dt>Puntos</dt></div><div><dd>${dayStreak()}</dd><dt>Días seguidos</dt></div><div><dd>${state.count.wins}</dd><dt>Retos ganados</dt></div></dl></header>
    <div class="body cols"><div class="goto"><button class="gs" data-do="stats">${icon('chart-bar')}<b>Estadísticas</b><small>Tu progreso</small></button><button class="ga" data-do="awards">${icon('medal')}<b>Logros</b><small>${got} de ${ACHIEVEMENTS.length}</small></button></div>
    <section class="b-sh"><h2>Mi repisa</h2><div class="shelf">${shelf(0)}${shelf(1)}</div><p class="info">${next ? `Próximo trofeo: ${next.name}, en el nivel ${next.level}.` : 'Tienes todos los trofeos.'}</p></section>
    <section class="b-set"><button class="set" data-do="snd" aria-pressed="${state.sound}">${icon(state.sound ? 'speaker-high' : 'speaker-slash')}Sonido ${state.sound ? 'activado' : 'desactivado'}</button><button class="set" data-do="gfx" aria-pressed="${lightMode()}">${icon('lightning')}Gráficos ligeros ${lightMode() ? 'activados' : 'desactivados'}</button>${inClaude || matchMedia('(display-mode: standalone)').matches ? '' : `<button class="set" data-do="install">${icon('download-simple')}Instalar la app</button>`}</section></div></section>`,
  { edit: () => editMe(() => profile(true)), slot: v => pickTrophy(+v), stats: () => go('estadisticas'), awards: () => go('logros'), snd: () => { state.sound = !state.sound; save(); sound('tap'); profile(true); }, gfx: () => { setLight(!lightMode()); profile(true); toast(lightMode() ? 'Gráficos ligeros activados' : 'Gráficos normales activados'); }, install });
  if (y) { $('.page', view).classList.add('still'); scrollTo(0, y); }
}

/* ---------- estadísticas ---------- */
function stats() {
  const gs = Object.entries(state.games), sum = k => gs.reduce((s, [, g]) => s + g[k], 0), quiz = gs.filter(([k]) => !WHOLE[k]).map(([, g]) => g);
  const asked = quiz.reduce((s, g) => s + g.answered, 0), hit = quiz.reduce((s, g) => s + g.correct, 0), pct = asked ? Math.round((hit / asked) * 100) : 0;
  const days = weekDays(), today = (new Date().getDay() + 6) % 7, tot = l => l.reduce((s, d) => s + d.pts, 0), week = tot(days), prev = tot(weekDays(1).slice(0, today + 1)), max = Math.max(50, ...days.map(d => d.pts));
  const diff = prev ? Math.round(((week - prev) / prev) * 100) : null, a = days[0].d, b = days[6].d, mon = d => d.toLocaleDateString('es', { month: 'short' }).replace('.', '');
  const range = a.getMonth() === b.getMonth() ? `${a.getDate()} al ${b.getDate()} ${mon(b)}` : `${a.getDate()} ${mon(a)} al ${b.getDate()} ${mon(b)}`;
  const mins = Math.round(state.ms / 60000), time = mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${mins % 60} min`;
  const slide = p => `<div class="slide"><i style="--p:${p}"></i></div>`, long = d => d.toLocaleDateString('es', { weekday: 'long' });
  mount(view, `<section class="page stats"><header class="sthd"><a class="round" href="#perfil" aria-label="Volver al perfil">${icon('arrow-left')}</a><span class="range">${icon('calendar-blank')}${range}</span></header>
    <h1>Tu <mark>progreso</mark></h1>
    <dl class="tiles"><div class="lil"><span>${icon('game-controller')}</span><dd>${num(sum('rounds'))}</dd><dt>Partidas</dt></div><div class="pin"><span>${icon('fire')}</span><dd>${num(state.bestStreak)}</dd><dt>Mejor racha</dt></div><div class="yel"><span>${icon('calendar-blank')}</span><dd>${dayStreak()}</dd><dt>Días seguidos</dt></div></dl>
    <div class="stgrid"><section class="box"><header><span class="gre">${icon('target')}</span><div><h2>Aciertos</h2><p>${asked ? `${num(hit)} de ${num(asked)} preguntas` : 'Aún sin preguntas'}</p></div><strong>${pct} %</strong></header>${slide(pct / 100)}</section>
    <section class="box"><header><span class="yel">${icon('clock')}</span><div><h2>Puntos de la semana</h2><p>${diff === null ? `${num(week)} esta semana` : `${icon(diff < 0 ? 'trend-down' : 'trend-up')}${diff < 0 ? '−' : '+'}${Math.abs(diff)} % frente a la anterior`}</p></div></header>
      <div class="bars" role="group" aria-label="Puntos por día">${days.map((d, i) => `<button data-do="day" data-v="${i}" aria-pressed="${i === today}" aria-label="${long(d.d)}, ${num(d.pts)} puntos"><span class="col"><i style="--h:${d.pts / max};--i:${i}"><em>${num(d.pts)}</em></i></span><small>${d.d.toLocaleDateString('es', { weekday: 'short' }).replace('.', '')}</small></button>`).join('')}</div></section>
    <section class="box"><header><span class="lil">${icon('game-controller')}</span><div><h2>Por juego</h2><p>${time} jugando</p></div></header><ul class="per">${gs.map(([k, g]) => { const w = WHOLE[k] && state.count[WHOLE[k]], p = WHOLE[k] ? null : g.answered ? g.correct / g.answered : 0; return `<li>${img(GAMES[k].card, 128)}<div><p><b>${GAMES[k].name}</b><span>${WHOLE[k] ? (g.rounds ? endless(k) ? `${num(w)} ${k === 'air' ? 'derribos' : 'botes'}` : `${w} ${w === 1 ? 'completado' : 'completados'}` : 'Sin jugar') : g.answered ? `${Math.round(p * 100)} % de aciertos` : 'Sin jugar'}</span></p>${slide(p ?? (endless(k) ? Math.min(1, state.best[k] / (k === 'air' ? 1500 : 160)) : g.rounds ? w / g.rounds : 0))}<small>${endless(k) ? `Récord ${markOf(k, state.best[k])}` : k === 'board' ? `${num(state.count.board)} ${state.count.board === 1 ? 'partida ganada' : 'partidas ganadas'}` : `Nivel ${state.levels[k]} de ${TOP}`}</small></div></li>`; }).join('')}</ul></section></div></section>`,
  { day: v => $$('.bars button', view).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)) });
}

/* ---------- logros ---------- */
function awards() {
  const got = ACHIEVEMENTS.filter(a => state.ach[a.id]).length;
  mount(view, `<section class="page awards"><header><a class="round" href="#perfil" aria-label="Volver al perfil">${icon('arrow-left')}</a><h1>Logros</h1><p class="lime">${got} de ${ACHIEVEMENTS.length}</p></header>
    <ul class="achs">${ACHIEVEMENTS.map((a, i) => { const ok = state.ach[a.id], n = Math.min(a.goal, a.now()), [c1, c2] = paintOf(i); return `<li style="--i:${i}"><button class="${ok ? 'ok' : ''}" style="--c1:${c1};--c2:${c2}" data-do="see" data-v="${i}" aria-label="${a.name}. ${a.desc}. ${ok ? 'Conseguido, ver la animación' : `Llevas ${n} de ${a.goal}`}">${img('logro:' + a.id, 224)}<b>${a.name}</b>${ok ? `<em class="see">${icon('play')}Ver</em>` : `<span class="goal"><i style="transform:scaleX(${n / a.goal})"></i></span><em>${n} / ${a.goal}</em>`}</button></li>`; }).join('')}</ul></section>`,
  { see: v => achieve(ACHIEVEMENTS[v]) });
}
async function install() {
  if (installEvt) { installEvt.prompt(); await installEvt.userChoice; installEvt = null; return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1);
  sheet(`<div class="pad20 ask2"><h2>Instalar playbit</h2><p>${ios ? 'En Safari, toca Compartir y luego “Añadir a pantalla de inicio”.' : 'Abre el menú del navegador y elige “Instalar aplicación” o “Añadir a pantalla de inicio”.'}</p></div>`, {}, { label: 'Instalar' });
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });

/* ---------- arranque ---------- */
let booted = false, splash = null, setLoaded;
const loaded = new Promise(r => { setLoaded = r; }); // en claude.ai, el progreso guardado puede traer otro avatar
if (!inClaude) setLoaded();
const again = async () => { if (net.kind === 'local') { net = await connect(); } if (net.kind !== 'local') { await sync(); refreshInbox(); } };
addEventListener('online', again);
document.addEventListener('visibilitychange', () => { if (!document.hidden && booted) again(); });
Promise.all([document.fonts?.load('800 40px Figtree'), document.fonts?.load('40px Modak')]).catch(() => {}).finally(async () => {
  if (location.hash === '#jugar') history.replaceState(null, '', '#inicio');
  splash = openSplash(state.avatar, loaded); await splash.done; $('meta[name=theme-color]').content = '#4f9ae8'; route();
});
connect().then(async n => {
  net = n; booted = true;
  if (net.load) { try { if (adopt(await net.load())) { splash?.setAvatar(state.avatar); if (current === 'inicio') route(); } } catch { /* se queda lo local */ } }
  setLoaded();
  if (['ranking', 'retos', 'reto'].includes(current)) route();
  if (net.kind !== 'local') { if (state.queue.length || net.kind === 'artifact') await sync(); refreshInbox(); }
});
if ('serviceWorker' in navigator && !inClaude && isSecureContext) {
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { stale = true; if (!playing && !layer.childElementCount && !$('.party')) location.reload(); });
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
