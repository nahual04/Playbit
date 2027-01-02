import { levelInfo, levelOf, sudokuLevel, TOP, LIVES, cfgLevel, newSeed, pointsFor, VERSUS_BONUS, compareResults } from './core.js';
import { memoryLevel } from './kids.js';
import './medallas.js';
import { state, save, adopt, record, settle, share, portable, takeOver, pack, unpack, checkAchievements, earnedTrophies, ACHIEVEMENTS, dayKey, dayStreak, weekDays } from './store.js';
import { AVATARS, TROPHIES } from './models.js';
import { $, $$, esc, icon, img, canvas, num, clock, mount, toast, sheet, sound, copy, calm, burst, countUp, hush } from './ui.js';
import { paint, live, lightMode, setLight } from './stage.js';
import { playRound, playSudoku, playMemory, LIGHT } from './play.js';
import { playDrive } from './drive.js';
import { playAir } from './air.js';
import { playSoccer } from './golazo.js';
import { playGolf } from './golf.js';
import { playPool } from './taco.js';
import { FOES, ballsAt } from './billar.js';
import { playPinball } from './pinball.js';
import { PLAN } from './flipper.js';
import { RIVALS, GOALS, TIME } from './futbol.js';
import { HOLES } from './hoyos.js';
import { playHang } from './hang.js';
import { playSoup, playCross } from './letras.js';
import { soupLevel, crossLevel } from './palabras.js';
import { lobby, playBoard, sketch, rewind } from './express.js';
import { SECS, WON, seatOf } from './match.js';
import { LENGTHS, LEVELS, THEMES, MAPS, mapsFor, themesOf, duelText, duelName } from './board.js';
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
  count: { name: 'Contar', card: 'card-count', cap: 'Mira y recuerda' },
  shadow: { name: 'Sombras', card: 'card-shadow', cap: '¿Qué objetos la forman?' },
  series: { name: 'Series', card: 'card-series', cap: '¿Qué sigue?' },
  words: { name: 'Ahorcado', card: 'card-words', cap: 'Palabras y frases' },
  soup: { name: 'Sopa de letras', card: 'card-soup', cap: 'Busca las palabras' },
  cross: { name: 'Crucigrama', card: 'card-cross', cap: 'Lee la pista y escribe' },
  drive: { name: 'Volantazo', card: 'card-drive', cap: 'Esquiva y acelera' },
  air: { name: 'Escuadrón', card: 'card-air', cap: 'Combate en el aire' },
  soccer: { name: 'Golazo', card: 'card-soccer', cap: 'Fútbol de mesa en 3D' },
  golf: { name: 'Minigolf', card: 'card-golf', cap: 'Tres hoyos por nivel' },
  pool: { name: 'Billar', card: 'card-pool', cap: 'Mesa en 3D contra un rival' },
  pinball: { name: 'Pinball', card: 'card-pinball', cap: 'Tu avatar es la bola' },
  board: { name: 'Sabelotodo', card: 'card-board', cap: 'Tablero, dado y preguntas' },
};
const ORDER = ['math', 'flags', 'board', 'pool', 'pinball', 'soccer', 'golf', 'drive', 'air', 'words', 'soup', 'cross', 'trivia', 'sudoku', 'memory', 'count', 'shadow', 'series', 'versus'];
const TABLES = { soup: soupLevel, cross: crossLevel }; // tableros de palabras
const WHOLE = { sudoku: 'sudoku', soup: 'soup', cross: 'cross', memory: 'memory', drive: 'gas', air: 'kills', soccer: 'soccer', golf: 'golf', pool: 'pool', pinball: 'pinball' };
const SPORT = { soccer: playSoccer, golf: playGolf, pool: playPool, pinball: playPinball }; // en estos el personaje es tu avatar // juegos de una sola partida entera, sin preguntas: contador de completados
/** Cuánto hay que hacer para completar un nivel de los juegos de deporte. */
const goalOf = (g, n) => ({ soccer: GOALS, golf: HOLES, pool: ballsAt(n), pinball: PLAN[n - 1].n })[g];
const UNIT = { soccer: ['gol', 'goles'], golf: ['hoyo', 'hoyos'], pool: ['bola', 'bolas'], pinball: ['limo', 'limos'] }, units = (g, n) => `${num(n)} ${UNIT[g][n === 1 ? 0 : 1]}`;
const duelist = g => g === 'soccer' || g === 'pool'; // se juegan contra un rival
const shade = g => (LIGHT.has(g) ? ' k-light' : '');
const endless = g => g === 'drive' || g === 'air'; // sin niveles: dura lo que aguantes
/** Marca de un reto: puntos, salvo en Escuadrón, que es tiempo (en décimas de segundo), y en Sabelotodo, que es la casilla o los turnos. */
const lasted = d => `${Math.floor(d / 600)}:${String(Math.floor(d / 10) % 60).padStart(2, '0')}.${d % 10}`, markOf = (c, n) => (c.game === 'air' ? lasted(n) : c.game === 'board' ? (c.match ? (n === WON ? 'Ganó' : n ? `Casilla ${n}` : 'Salida') : duelText(c.cfg, n)) : num(n));
const describe = (g, c) => (endless(g) ? GAMES[g].name : g === 'board' ? `Sabelotodo, ${duelName(c)}` : `${GAMES[g].name}, nivel ${cfgLevel(c)}`);

/* ---------- red ---------- */
let syncing = null, dirty = false;
function sync() {
  if (net.kind === 'local') return Promise.resolve();
  if (syncing) { dirty = true; return syncing; }
  syncing = net.sync(state).then(async ids => {
    const s = new Set(ids); state.queue = state.queue.filter(r => !s.has(r.id)); save(); if (state.queue.length) dirty = true;
    if (net.push && await share(net) && !playing && current === 'inicio') route(); appKey();
  }).catch(() => {}).finally(() => { syncing = null; if (dirty) { dirty = false; sync(); } });
  return syncing;
}
async function refreshInbox() {
  if (net.kind === 'local') return;
  try { inbox = await net.mine(); } catch { return; }
  for (const d of settle(inbox, net.id)) {
    d.achievements.forEach(celebrate);
    toast(d.won ? `Ganaste a ${d.rival.name}: +${d.points} puntos` : d.tie ? `Empate con ${d.rival.name}` : `${d.rival.name} te ganó el reto`, d.won ? 'cup' : 'avatar:' + d.rival.avatar);
    if (d.up) { if (d.up.after > d.up.before) levelUp(d.up); checkAchievements().forEach(celebrate); sync(); }
  }
  badge(); if (current === 'notificaciones') notices(true);
}
const seated = c => c.match && seatOf(c.match, net.id) >= 0;
const myTurn = c => (c.match ? !c.match.over && (seated(c) ? c.match.players[c.match.turn]?.id === net.id : c.match.open && !c.declined) : !c.results.some(r => r.id === net.id) && !(c.declined && c.target === net.id));
/** Retos que te han mandado y aún no aceptas ni rechazas. */
const pending = () => inbox.filter(c => c.target === net.id && !c.declined && (c.match ? !c.match.over && !seated(c) : myTurn(c)));
const turns = () => inbox.filter(c => seated(c) && myTurn(c));
/** Novedades: rivales que ya jugaron, partidas terminadas y retos rechazados. */
const news = () => inbox.flatMap(c => {
  const mine = c.results.find(r => r.id === net.id), out = [];
  if (c.declined && c.from.id === net.id) out.push({ at: c.declined.at, who: c.declined, text: 'rechazó tu reto', c });
  if (c.match) { if (c.match.over && mine) { const w = c.match.players.find(p => p.id === c.match.winner); if (w) out.push({ at: mine.at, who: w, text: w.id === net.id ? 'ganaste la partida' : 'ganó la partida', me: w.id === net.id, c }); } return out; }
  for (const r of c.results) if (r.id !== net.id && (mine ? r.at > mine.at : c.from.id === net.id)) out.push({ at: r.at, who: r, text: mine ? { Ganado: 'jugó tu reto y le ganaste', Perdido: 'jugó tu reto y te ganó', Empate: 'jugó tu reto y empataron' }[status(c)[0]] : 'ya jugó, te toca a ti', c });
  return out;
}).sort((a, b) => b.at - a.at).slice(0, 30);
const badge = () => { const n = net.id ? pending().length + turns().length + news().filter(x => x.at > (state.noticed || 0)).length : 0; $$('.bell').forEach(b => { b.classList.toggle('new', n > 0); b.setAttribute('aria-label', n ? `Notificaciones, ${n} sin ver` : 'Notificaciones'); }); try { n ? navigator.setAppBadge?.(n).catch(() => {}) : navigator.clearAppBadge?.().catch(() => {}); } catch { /* sin insignia */ } };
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
  const s = m ? 'reto' : lv ? 'niveles' : ['retos', 'ranking', 'perfil', 'estadisticas', 'logros', 'notificaciones'].includes(h) ? h : 'inicio';
  current = s; document.body.dataset.s = s; nav.hidden = s === 'niveles';
  const tab = { notificaciones: 'inicio', reto: 'retos', estadisticas: 'perfil', logros: 'perfil' }[s] || s;
  $$('a', nav).forEach(a => { a.hash === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  document.title = { inicio: 'playbit', niveles: lv && `${GAMES[lv].name} | playbit`, retos: 'Retos | playbit', reto: 'Reto | playbit', ranking: 'Ranking | playbit', perfil: 'Perfil | playbit', estadisticas: 'Estadísticas | playbit', logros: 'Logros | playbit', notificaciones: 'Notificaciones | playbit' }[s];
  scrollTo(0, 0); ({ inicio: home, niveles: () => levels(lv), retos: duels, reto: () => duel(m[1].toUpperCase()), ranking, perfil: profile, estadisticas: stats, logros: awards, notificaciones: notices })[s](); flush();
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
      <a class="ico bell" href="#notificaciones" aria-label="Notificaciones">${icon('bell')}</a><a class="lvl" href="#perfil" aria-label="Nivel ${L.level}" style="--p:${L.pct}"><b>${L.level}</b></a></header>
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
    const sub = l ? `${l.size} × ${l.size}` : g === 'memory' ? `${memoryLevel(n).pairs} parejas` : g === 'words' ? (n < 6 ? 'Palabras' : 'Frases') : g === 'soccer' ? RIVALS[i].name : g === 'pool' ? FOES[i].name : SPORT[g] ? units(g, goalOf(g, n)) : TABLES[g] ? `${TABLES[g](n).words} palabras` : `+${pointsFor(n)} por acierto`;
    return `<button class="lvc l${n}${open ? '' : ' locked'}${n === at && !st ? ' now' : ''}" style="--i:${i}" data-do="${open ? 'lv' : 'no'}" data-v="${n}" ${open ? '' : 'aria-disabled="true"'} aria-label="Nivel ${n}${open ? (st ? `, ${st} de 3 estrellas` : '') : ', bloqueado'}"><b>${n}</b>${open ? starsHtml(st) : `<span class="lk">${icon('lock')}</span>`}<small>${n === 1 ? 'Fácil' : n === TOP ? 'El más difícil' : sub}</small></button>`;
  };
  mount(view, `<section class="page levels k-${g}${shade(g)}"><header><a class="round" href="#inicio" aria-label="Volver al inicio">${icon('arrow-left')}</a><div><h1>${GAMES[g].name}</h1><p>${at === TOP && state.stars[g][TOP] ? '¡Todos los niveles completados!' : `Vas por el nivel ${at} de ${TOP}`}</p></div>${canvas(GAMES[g].card, { zoom: 1.12, sway: 0.4 }, 'hd3')}</header>
    ${sv ? `<button class="resume" data-do="resume">${icon('play')}<span><b>Continuar nivel ${sv.level}</b><small>Llevas ${clock(sv.s.ms)}</small></span></button>` : ''}
    <div class="lvgrid">${Array.from({ length: TOP }, tile).join('')}</div>
    <p class="rule">${g === 'soccer' ? `<span>${icon('soccer-ball')}Gana quien meta ${GOALS} goles</span><span>${icon('timer')}${TIME} segundos</span><span>${icon('fire')}Gana habilidades con el balón</span>` : g === 'golf' ? `<span>${icon('flag')}${HOLES} hoyos</span><span>${icon('target')}Hoyo en uno: puntos extra</span>` : g === 'pool' ? `<span>${icon('target')}Mete las lisas y al final la negra</span><span>${icon('arrow-counter-clockwise')}Si metes una, repites</span>` : g === 'pinball' ? `<span>${icon('ghost')}Derriba a todos los limos</span><span>${icon('target')}Cuida todas las salidas</span>` : `<span>${g === 'sudoku' || TABLES[g] ? `${icon('check')}Intentos sin límite` : `${icon('heart')}${LIVES} oportunidades`}</span><span>${icon('timer')}Contra el reloj</span>`}</p></section>`,
  { lv: (v, b) => { b.classList.add('go'); sound('go'); setTimeout(() => current === 'niveles' && play(g, { level: +v }), calm() ? 0 : 260); },
    no: (v, b) => { sound('no'); if (!calm()) b.animate([{ transform: 'none' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'none' }], 260); toast(`Completa el nivel ${v - 1} para abrirlo`); },
    resume: () => play('sudoku', { level: sv.level }, { resume: sv }) });
}

/* ---------- jugar ---------- */
function play(g, cfg, { seed = newSeed(), code, resume } = {}) {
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
  if (code) common.onScore({ score: 0, correct: 0, total: g === 'sudoku' || endless(g) ? 1 : SPORT[g] ? goalOf(g, cfgLevel(cfg)) : g === 'words' ? HANG_LEN : TABLES[g] ? TABLES[g](cfgLevel(cfg)).words : g === 'memory' ? memoryLevel(cfgLevel(cfg)).pairs : 10, ms: 0 });
  const end = r => { playing = false; r.record = endless(g) && (r.mark ?? r.points) > state.best[g]; const out = record({ game: g, level: cfgLevel(cfg), versus: !!code, ...r }); if (g === 'sudoku' && !code) { state.sudokuSave = null; save(); } finish(g, cfg, r, out, code); sync(); };
  if (g === 'sudoku') {
    const l = sudokuLevel(cfg.level);
    cleanup = playSudoku({ ...common, cfg: l, seed: resume?.seed || seed, resume: resume?.s, onSave: code ? null : s => { state.sudokuSave = { level: cfg.level, seed: resume?.seed || seed, s }; save(); }, onEnd: end });
  } else if (g === 'memory') cleanup = playMemory({ ...common, cfg: memoryLevel(cfgLevel(cfg)), onEnd: end });
  else if (g === 'words') cleanup = playHang({ ...common, cfg, onEnd: end });
  else if (TABLES[g]) cleanup = (g === 'soup' ? playSoup : playCross)({ ...common, cfg: TABLES[g](cfgLevel(cfg)), onEnd: end });
  else if (endless(g)) { try { cleanup = (g === 'air' ? playAir : playDrive)({ ...common, onEnd: end }); } catch (e) { console.error(e); if (code) { delete state.vs[code]; save(); } broken(exit); } }
  else if (SPORT[g]) { try { cleanup = SPORT[g]({ ...common, level: cfgLevel(cfg), avatar: state.avatar, onEnd: end }); } catch (e) { console.error(e); if (code) { delete state.vs[code]; save(); } broken(exit); } }
  else cleanup = playRound({ ...common, game: g, cfg, onEnd: end });
}

const SEEN = 'playbit:jugadas', seenTurns = () => { try { return JSON.parse(localStorage.getItem(SEEN)) || {}; } catch { return {}; } };
/** Abre la partida por turnos de un reto. Se puede salir y volver cuando se quiera: todo está en el servidor. */
function online(c) {
  const code = c.code, since = seenTurns()[code] ?? 0;
  party(rewind(c.match, c.cfg, net.id, since), code, {
    me: net.id, view: c.match, since, saw: n => { const s = seenTurns(); delete s[code]; s[code] = n; try { localStorage.setItem(SEEN, JSON.stringify(Object.fromEntries(Object.entries(s).slice(-60)))); } catch { /* sin almacenamiento */ } },
    load: async () => (c = await net.get(code)).match, roll: async () => (c = await net.roll(state, code)).match, answer: async (n, pick, ms) => (c = await net.answer(state, code, { n, pick, ms })).match,
    reload: () => online(c),
    over: () => { const [d] = settle([c], net.id); if (!d) return num(0); if (d.up && d.up.after > d.up.before) levelUp(d.up); d.achievements.forEach(celebrate); checkAchievements().forEach(celebrate); sync(); return num(d.points); },
  });
}

/** Sabelotodo: varios jugadores en el mismo dispositivo o, con code, un reto por turnos. Solo suma puntos el dueño del perfil. */
function party(game, code, online) {
  const exit = code ? 'reto-' + code : 'niveles-board';
  cleanup?.(); cleanup = null; layer.replaceChildren(); playing = true;
  if (location.hash !== '#jugar') { current = 'jugar'; location.hash = 'jugar'; }
  current = 'jugar'; document.body.dataset.s = 'jugar'; nav.hidden = true; scrollTo(0, 0); document.title = 'Sabelotodo | playbit';
  let over = false; // los logros esperan a que se deje el tablero, para no tapar la celebración
  const quit = () => { if (over || code) return go(exit); const s = sheet(`<div class="pad20 ask2"><h2>¿Salir de la partida?</h2><p>Queda guardada y podrás continuarla desde este turno.</p><button class="btn wide" data-do="stay">Seguir jugando</button><button class="btn ghost wide" data-do="leave">Salir</button></div>`, { stay: () => s.close(), leave: () => { s.close(); go(exit); } }, { label: 'Salir de la partida' }); };
  const end = r => { over = true; const out = record({ game: 'board', level: 1, ...r }); if (out.after > out.before) levelUp(out); out.achievements.forEach(celebrate); sync(); return num(r.points); };
  try { cleanup = playBoard({ el: view, game, online, onQuit: quit, onEnd: end, again: () => go(exit), home: () => go('inicio') }); } catch (e) { console.error(e); broken(exit); }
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
  const lv = cfgLevel(cfg), run = endless(g), air = g === 'air', title = run ? (r.record ? '¡Nuevo récord!' : air ? '¡Buen vuelo!' : '¡Qué carrera!') : duelist(g) ? (r.done ? '¡Ganaste!' : g === 'soccer' && r.correct === r.against ? '¡Empate!' : '¡Casi!') : !r.done ? '¡Casi!' : r.stars === 3 ? '¡Perfecto!' : r.stars === 2 ? '¡Muy bien!' : '¡Superado!';
  const sub = air ? `Aguantaste ${lasted(r.mark)}, récord ${lasted(state.best.air)}` : run ? `${r.km.toFixed(1)} km, récord ${num(state.best.drive)}` : duelist(g) && (!r.done || !out.opened) ? `${r.correct} a ${r.against} contra ${r.rival}` : g === 'golf' && !r.done ? 'Te quedó un hoyo sin terminar' : g === 'pinball' && !r.done ? `Derribaste ${r.correct} de ${r.total} limos` : !r.done ? (WHOLE[g] && !r.out ? 'El tablero se quedó a medias' : 'Te quedaste sin oportunidades') : out.opened ? `Nivel ${out.opened} desbloqueado` : `${GAMES[g].name}, nivel ${lv} completado`;
  const detail = air ? [['timer', 'Tiempo', clock(r.ms)], ['target', 'Derribos', r.kills], ['trophy', 'Récord', lasted(state.best.air)]] : run ? [['timer', 'Tiempo', clock(r.ms)], ['fire', 'Gasolina', r.cans], ['trend-up', 'Rebasados', r.passed], ['gauge', 'Velocidad máxima', `${r.top} km/h`]] : g === 'soccer' ? [['soccer-ball', 'Tus goles', r.correct], ['x', 'En contra', r.against], ['timer', 'Tiempo', clock(r.ms)]] : g === 'pool' ? [['target', 'Tus bolas', r.correct], ['x', 'Del rival', r.against], ['timer', 'Tiempo', clock(r.ms)]] : g === 'pinball' ? [['ghost', 'Limos', `${r.correct}/${r.total}`], ['diamond', 'Gemas', r.gems], ['heart', 'Vidas', r.lives]] : g === 'golf' ? [['target', 'Golpes', r.hits], ['flag', 'Par', r.par], ['star', 'Hoyos en uno', r.aces]] : g === 'sudoku' ? [['timer', 'Tiempo', clock(r.ms)], ['x', 'Errores', r.errors], ['lightbulb', 'Pistas', r.hints]] : TABLES[g] ? [['list-checks', 'Palabras', `${r.correct}/${r.total}`], ['timer', 'Tiempo', clock(r.ms)], ['lightbulb', g === 'soup' ? 'Pistas' : 'Letras pedidas', r.hints]] : g === 'memory' ? [['cards', 'Parejas', `${r.correct}/${r.total}`], ['timer', 'Tiempo', clock(r.ms)], ['x', 'Fallos', r.misses]] : [['target', 'Aciertos', `${r.correct}/${r.total}`], ['timer', 'Tiempo', clock(r.ms)], ['fire', 'Racha', state.streak]];
  const L = levelInfo(state.points), more = !run && !code && r.done && lv < TOP;
  mount(view, `<section class="end ${r.done ? 'won' : 'lost'} e-${g} wait"><div class="rays" aria-hidden="true"></div>
    <div class="ea"><h1>${title}</h1><p class="lime">${sub}</p>
    <div class="hero"><canvas class="hero3" aria-hidden="true"></canvas>${starsHtml(r.stars, 'big')}</div></div>
    <div class="eb"><p class="gain"><b>+${num(r.points)}</b> puntos</p>
    <dl class="tri n${detail.length}">${detail.map(([i, a, b]) => `<div><span>${icon(i)}</span><dd>${b}</dd><dt>${a}</dt></div>`).join('')}</dl>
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
  if (c.match && !c.match.over) return seated(c) ? (myTurn(c) ? ['Te toca', 'turn'] : ['Esperando', 'wait']) : c.declined ? ['Rechazado', 'loss'] : c.match.open ? ['Aceptar', 'turn'] : ['En juego', 'wait'];
  if (c.match && !c.results.length) return ['Cancelado', 'wait'];
  if (c.declined && !c.results.some(r => r.id === c.target)) return ['Rechazado', 'loss'];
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
  const row = c => { const [t, k] = status(c), ps = places(c.results), me = ps.find(r => r.id === net.id), pl = me && ps.length > 1 ? `${me.place}.º de ${ps.length}` : '', rival = c.from.id === net.id ? c.match?.players.find(r => r.id !== net.id) || c.results.find(r => r.id !== net.id) || c.declined : c.from; return `<li><button data-do="open" data-v="${c.code}"><span class="th k-${c.game}">${img(GAMES[c.game]?.card || 'bolt', 160)}</span><span><b>${rival ? esc(rival.name) : 'Reto ' + esc(c.code)}</b><small>${esc(describe(c.game, c.cfg))}${pl ? `, ${pl}` : ''}</small></span><em class="${k}">${t}</em></button></li>`; };
  const box = $('.body', view), hold = document.createElement('div');
  mount(hold, inbox.length ? `<ul class="list">${[...inbox].sort((a, b) => myTurn(b) - myTurn(a)).map(row).join('')}</ul>` : `<div class="empty">${img('card-versus', 320)}<h2>Aún no tienes retos</h2><p>Elige un juego y un nivel, manda el enlace y jugad las mismas preguntas. Quien gane se lleva ${VERSUS_BONUS} puntos extra.</p></div>`);
  $('.skel', box)?.replaceWith(hold); refreshInbox();
}

function newDuel(target) {
  let g = 'flags', lv = 1; const B = { level: 1, length: 'corta', map: 'mundo', cats: themesOf() };
  if (net.kind === 'local') { const s = sheet(`<div class="pad20">${offHtml()}</div>`, { retry: () => { s.close(); retry(); } }); return; }
  const pick = (a, v, on, html, cls = '') => `<button data-do="${a}" data-v="${v}" aria-pressed="${on}"${cls}>${html}</button>`, boardHtml = () => `<fieldset><legend>Dificultad de las preguntas</legend><div class="lvg">${LEVELS.map((n, i) => pick('blv', i + 1, B.level === i + 1, `<b>${n}</b><small>${i < 3 ? 'Familia' : 'Adultos'}</small>`)).join('')}</div></fieldset>
    <fieldset><legend>Duración</legend><div class="lvg">${Object.entries(LENGTHS).map(([k, [n, c]]) => pick('blen', k, B.length === k, `<b>${n}</b><small>${c} casillas</small>`)).join('')}</div></fieldset>
    <fieldset><legend>Mapa</legend><div class="maps">${mapsFor(B.length).map(k => pick('bmap', k, B.map === k, `${sketch(k)}<b>${MAPS[k][0]}</b>`)).join('')}</div></fieldset>
    <fieldset><legend>Temas</legend><div class="cats">${Object.entries(THEMES).map(([k, [n, i, c]]) => { const on = B.cats.includes(k); return pick('bcat', k, on, `<i style="--k:${c}">${icon(i)}${on ? `<u>${icon('check')}</u>` : ''}</i>${n}`); }).join('')}</div></fieldset>
    <p class="info">Se juega por turnos, cada quien en su dispositivo: tiras, contestas y le toca al otro. Pueden salir y volver cuando quieran. Gana quien llegue primero a la meta. Hay ${SECS} segundos por pregunta.</p></div>`;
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
  const then = async (b, f) => { b.disabled = true; try { c = await f(); return c; } catch (e) { b.disabled = false; toast(e.message); } };
  let c; const acts = {
    enter: async (_, b) => { if (await then(b, () => net.enter(state, code))) { askPush(); online(c); } }, resume: () => online(c),
    decline: async (_, b) => { if (await then(b, () => net.decline(state, code))) { toast('Reto rechazado'); duel(code); } },
    leave: () => { const s = sheet(`<div class="pad20 ask2"><h2>¿Abandonar la partida?</h2><p>${c.match.players.length > 1 ? 'Contará como perdida.' : 'El reto se cancelará.'}</p><button class="btn wide" data-do="stay">Seguir jugando</button><button class="btn ghost wide" data-do="out">Abandonar</button></div>`, { stay: () => s.close(), out: async (_, b) => { if (await then(b, () => net.leave(state, code))) { s.close(); duel(code); } } }, { label: 'Abandonar la partida' }); },
    retry, play: () => play(c.game, c.cfg, { seed: c.seed, code }), rematch: () => { const r = c.from.id === net.id ? c.results.find(x => x.id !== net.id) : c.from; newDuel(r); },
    copy: async () => toast((await copy(linkFor(code))) ? 'Enlace copiado' : 'No se pudo copiar, comparte el código ' + code),
    share: async () => { try { await navigator.share({ title: 'playbit', text: `${state.name} te reta en playbit. ${describe(c.game, c.cfg)}. Código: ${code}`, url: linkFor(code) }); } catch (e) { if (e.name !== 'AbortError') acts.copy(); } },
  };
  if (net.kind === 'local') { page(booted ? `<div class="body">${offHtml()}</div>` : `<div class="body">${skeleton(2)}</div>`); return; }
  page(`<div class="body">${skeleton(2)}</div>`);
  try {
    c = await net.get(code);
    const p = state.vs[code]; // marca guardada: se envía al terminar o si se abandonó a medias
    if (p && !c.match && !c.results.some(r => r.id === net.id)) c = await net.result(state, code, p);
  } catch (e) { if (still()) page(`<div class="body">${failed(e)}</div>`); return; }
  if (!still()) return;
  if (c.match && !c.match.over) return match(c, page, still);
  const mine = c.results.find(r => r.id === net.id), rivals = c.results.filter(r => r.id !== net.id), owner = c.from.id === net.id;
  const table = places(c.results), placeOf = r => table.length > 1 && table.find(x => x.id === r?.id)?.place;
  const best = mine && table.find(r => r.id !== net.id), other = best || (owner ? rivals[0] : c.from), [, k] = status(c);
  const side = (p, r) => `<div class="side">${p ? canvas('avatar:' + p.avatar, { sway: 0.5 }) : `<span class="who0">?</span>`}${placeOf(r) ? medalOf(placeOf(r)) : ''}<b>${p ? esc(p.name) : 'Tu rival'}</b><strong>${r?.score !== undefined ? markOf(c, r.score) : r ? 'Ya jugó' : p ? 'Por jugar' : 'Invítalo'}</strong>${r?.score !== undefined && c.game !== 'air' ? `<small>${c.game === 'drive' ? 'Aguantó' : c.game === 'soccer' ? `${r.correct} ${r.correct === 1 ? 'gol' : 'goles'}` : SPORT[c.game] ? `${r.correct} de ${units(c.game, r.total)}` : c.game === 'sudoku' ? (r.correct ? 'Resuelto' : 'Sin resolver') : `${r.correct} de ${r.total}`} en ${clock(r.ms)}</small>` : ''}</div>`;
  const head = c.match && !c.results.length ? 'Partida cancelada' : c.declined && !mine ? 'Reto rechazado' : mine ? (rivals.length ? { win: `¡Ganaste! +${VERSUS_BONUS}`, loss: c.match ? `Ganó ${esc(places(c.results)[0].name)}` : 'Esta vez ganó tu rival', wait: 'Empate' }[k] : 'Esperando a tu rival') : owner ? 'Te toca jugar' : `${esc(c.from.name)} te reta`;
  page(`<div class="vs k-${c.game}"><p class="what">${esc(describe(c.game, c.cfg))}</p><div class="sides">${side({ avatar: state.avatar, name: state.name }, mine)}<i class="bolt">${icon('lightning')}</i>${side(other, c.results.find(r => r.id === other?.id))}</div><h2>${head}</h2>
    ${mine ? (rivals.length ? `<button class="btn white" data-do="rematch">Pedir revancha</button>` : '') : c.match || (c.declined && !owner) ? '' : `<button class="btn white" data-do="play">${c.target === net.id ? 'Aceptar y jugar' : 'Jugar mi turno'}</button>${c.target === net.id ? '<button class="btn ghost" data-do="decline">Rechazar</button>' : ''}`}</div>
    <div class="body">${table.length > 1 ? `<section class="places"><h2 class="t">Posiciones</h2><ol class="table">${table.map(r => `<li class="${r.id === net.id ? 'me' : ''}">${medalOf(r.place)}${img('avatar:' + r.avatar, 96)}<span><b>${esc(r.name)}</b>${c.game === 'air' ? '' : `<small>${clock(r.ms)}</small>`}</span><strong>${markOf(c, r.score)}</strong></li>`).join('')}</ol></section>` : ''}${!c.match && (!rivals.length || owner) ? inviteHtml(code, rivals.length ? 'Invita a alguien más' : 'Invita con este enlace', endless(c.game) || SPORT[c.game] ? 'Jugarán exactamente la misma partida.' : 'Jugarán exactamente las mismas preguntas.') : ''}
    </div>`);
  inbox = [c, ...inbox.filter(x => x.code !== code)];
  for (const d of settle([c], net.id)) if (d.up) { d.achievements.forEach(celebrate); if (!d.won) { sync(); continue; } sound('win'); burst($('.vs', view)); if (d.up.after > d.up.before) levelUp(d.up); checkAchievements().forEach(celebrate); sync(); }
  if (!rivals.length && mine) { const t = setInterval(async () => { try { const n = await net.get(code); if (still() && n.results.length > 1) { clearInterval(t); duel(code); } } catch { /* se reintenta */ } }, 15000); cleanup = () => clearInterval(t); }
}

const inviteHtml = (code, title, text) => `<div class="invite"><h2>${title}</h2><p>${text} También sirve el código en la sección Retos.</p><output>${esc(code)}</output><div class="two">${navigator.share && !inClaude ? `<button class="btn" data-do="share">${icon('share-network')}Compartir</button>` : ''}<button class="btn dark" data-do="copy">${icon('copy')}Copiar enlace</button></div></div>`;
/** Reto por turnos en marcha: quién va dónde, de quién es el turno y el botón para entrar. */
function match(c, page, still) {
  const M = c.match, here = seated(c), owner = c.from.id === net.id, mine = myTurn(c), now = M.players[M.turn], rivals = M.players.filter(p => p.id !== net.id), to = c.target && c.target !== net.id && !M.players.some(p => p.id === c.target);
  const head = !here ? (c.declined && c.target === net.id ? 'Reto rechazado' : M.open ? `${esc(c.from.name)} te reta` : 'Esta partida ya empezó') : mine ? '¡Te toca!' : now ? `Le toca a ${esc(now.name)}` : c.declined ? 'Rechazaron tu reto' : to ? 'Esperando a que acepten' : 'Esperando a que alguien entre';
  const btn = !here ? (M.open && !(c.declined && c.target === net.id) ? `<button class="btn white" data-do="enter">Aceptar el reto</button>${c.target === net.id ? '<button class="btn ghost" data-do="decline">Rechazar</button>' : ''}` : '') : `<button class="btn white" data-do="resume">${mine ? 'Jugar mi turno' : 'Ver el tablero'}</button>`;
  page(`<div class="vs k-board"><p class="what">${esc(describe('board', c.cfg))}, por turnos</p><ol class="seats">${M.players.map((p, i) => `<li class="${i === M.turn ? 'on' : ''}">${img('avatar:' + p.avatar, 256)}<b>${esc(p.id === net.id ? 'Tú' : p.name)}</b><small>${p.out ? 'Abandonó' : p.pos ? `Casilla ${p.pos}` : 'Salida'}</small></li>`).join('')}${rivals.length || !here ? '' : `<li class="ghosty"><span>?</span><b>Tu rival</b><small>${c.declined ? 'Rechazó' : to ? 'Invitado' : 'Invítalo'}</small></li>`}</ol><h2>${head}</h2>${btn}</div>
    <div class="body">${here ? pushCard() : ''}${here && owner && M.open && (!c.target || c.declined) ? inviteHtml(c.code, 'Invita con este enlace', 'La partida avanza por turnos y se puede entrar hasta la tercera ronda.') : ''}${here ? '<button class="link" data-do="leave">Abandonar la partida</button>' : ''}</div>`);
  inbox = [c, ...inbox.filter(x => x.code !== c.code)]; badge();
  const t = setInterval(async () => { if (document.hidden) return; try { const n = await net.get(c.code); if (still() && (n.match.n !== M.n || n.match.over || n.match.players.length !== M.players.length || !!n.declined !== !!c.declined)) { clearInterval(t); duel(c.code); } } catch { /* se reintenta */ } }, 8000); cleanup = () => clearInterval(t);
}

/* ---------- notificaciones ---------- */
const ago = at => { const m = Math.max(0, Math.round((Date.now() - at) / 6e4)); return m < 1 ? 'Ahora' : m < 60 ? `Hace ${m} min` : m < 1440 ? `Hace ${Math.round(m / 60)} h` : m < 2880 ? 'Ayer' : `Hace ${Math.round(m / 1440)} días`; };
async function notices(quiet) {
  const answer = async (b, f) => { $$('button', b.closest('li')).forEach(x => { x.disabled = true; }); try { return await f(); } catch (e) { toast(e.message); $$('button', b.closest('li')).forEach(x => { x.disabled = false; }); } };
  const acts = { retry, open: v => go('reto-' + v), push: pushOn, yes: async (v, b) => { const c = inbox.find(x => x.code === v); askPush(); if (!c.match) return play(c.game, c.cfg, { seed: c.seed, code: v }); const n = await answer(b, () => net.enter(state, v)); if (n) online(n); },
    no: async (v, b) => { if (await answer(b, () => net.decline(state, v))) { toast('Reto rechazado'); refreshInbox(); } } };
  const page = body => mount(view, `<section class="page notis"><header class="hd slim"><a class="round" href="#inicio" aria-label="Volver al inicio">${icon('arrow-left')}</a><h1>Notificaciones</h1></header><div class="body">${body}</div></section>`, acts);
  if (net.kind === 'local') return page(booted ? offHtml() : skeleton(3));
  if (!quiet) { page(skeleton(3)); await sync(); try { inbox = await net.mine(); } catch (e) { if (current === 'notificaciones') page(failed(e)); return; } if (current !== 'notificaciones') return; }
  const last = quiet ? notices.last : (notices.last = state.noticed || 0), what = c => esc(describe(c.game, c.cfg));
  const ask = pending().map(c => `<li class="nt"><img class="m" data-m="avatar:${esc(c.from.avatar)}" data-px="128" alt=""><span><b>${esc(c.from.name)} te reta</b><small>${what(c)}</small><small>${ago(c.at)}</small></span><div class="two"><button class="btn" data-do="yes" data-v="${c.code}">Aceptar</button><button class="btn soft" data-do="no" data-v="${c.code}">Rechazar</button></div></li>`);
  const mine = turns().map(c => { const r = c.match.players.find(p => p.id !== net.id); return `<li><button data-do="open" data-v="${c.code}"><span class="th k-board">${img('card-board', 160)}</span><span><b>Te toca${r ? ` contra ${esc(r.name)}` : ''}</b><small>${what(c)}</small></span><em class="turn">Jugar</em></button></li>`; });
  const rest = news().map(x => `<li><button data-do="open" data-v="${x.c.code}" class="${x.at > last ? 'unread' : ''}">${img('avatar:' + x.who.avatar, 128)}<span><b>${x.me ? '¡Ganaste la partida!' : `${esc(x.who.name)} ${x.text}`}</b><small>${what(x.c)}</small><small>${ago(x.at)}</small></span></button></li>`);
  const box = (t, l) => (l.length ? `<section><h2 class="t">${t}</h2><ul class="list">${l.join('')}</ul></section>` : '');
  page(pushCard() + (ask.length + mine.length + rest.length ? box('Retos por aceptar', ask) + box('Es tu turno', mine) + box('Novedades', rest) : `<div class="empty">${img('avatar:robot', 256)}<h2>No hay nada nuevo</h2><p>Aquí verás los retos que te manden, cuándo te toca y quién ganó.</p></div>`));
  if (rest.length) { const top = news()[0].at; if (top > (state.noticed || 0)) { state.noticed = top; save(); sync(); } } badge();
}

/* ---------- avisos en el dispositivo ---------- */
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1), installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushState = () => (net.kind !== 'server' ? 'none' : ios && !installed ? 'install' : !('PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator) ? 'none' : Notification.permission === 'denied' ? 'denied' : Notification.permission === 'granted' && !localStorage.getItem('playbit:sinavisos') ? 'on' : 'ask');
const pushCard = () => ({ ask: `<button class="resume" data-do="push">${icon('bell')}<span><b>Activar avisos</b><small>Te avisamos de los retos y cuando te toque, aunque la app esté cerrada</small></span></button>`, install: `<p class="tip">${icon('bell')}<span>Para recibir avisos en iPhone o iPad, abre playbit desde la pantalla de inicio. Si aún no está ahí: Compartir y luego “Añadir a pantalla de inicio”.</span></p>`, denied: `<p class="tip">${icon('bell')}<span>Los avisos están bloqueados. Actívalos para playbit en los ajustes del navegador o del teléfono.</span></p>` }[pushState()] || '');
/** Registra este dispositivo para recibir avisos del perfil actual. */
async function subscribe() {
  const reg = await navigator.serviceWorker.ready, key = Uint8Array.from(atob((await net.pushKey()).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  let sub = await reg.pushManager.getSubscription(); const k = sub?.options.applicationServerKey;
  if (k && new Uint8Array(k).join() !== key.join()) { await sub.unsubscribe(); sub = null; }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); await net.pushOn(sub.toJSON());
}
const redrawPush = () => (current === 'perfil' ? profile(true) : current === 'notificaciones' ? notices(true) : current === 'reto' && $('[data-do=push]', view)?.remove());
async function pushOn() {
  try {
    if (await Notification.requestPermission() !== 'granted') { toast('No diste permiso para los avisos'); return redrawPush(); }
    localStorage.removeItem('playbit:sinavisos'); if (!net.id) await sync(); await subscribe(); toast('Avisos activados');
  } catch (e) { console.error(e); localStorage.setItem('playbit:sinavisos', 1); toast('No se pudieron activar los avisos en este navegador'); }
  redrawPush();
}
async function pushOff() {
  localStorage.setItem('playbit:sinavisos', 1); profile(true); toast('Avisos desactivados');
  try { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (s) { await net.pushOff(s.endpoint); await s.unsubscribe(); } } catch { /* ya no estaba */ }
}
/** Al aceptar el primer reto se pregunta por los avisos, una sola vez. */
function askPush() { if (pushState() === 'ask' && Notification.permission === 'default' && !localStorage.getItem('playbit:preguntado')) { localStorage.setItem('playbit:preguntado', 1); pushOn(); } }

/* ---------- el mismo perfil en todos los dispositivos ---------- */
/** En iPhone la app de la pantalla de inicio no comparte datos con Safari: se instala con una llave que abre este mismo perfil. */
async function appKey() {
  if (!ios || installed || net.kind !== 'server' || !net.id || appKey.on) return; appKey.on = true;
  try { let k = JSON.parse(localStorage.getItem('playbit:app')); if (k?.id !== net.id || k.until < Date.now() + 30 * 864e5) { k = { ...(await net.link(true)), id: net.id }; localStorage.setItem('playbit:app', JSON.stringify(k)); } $('link[rel=manifest]').href = 'api/app.webmanifest?k=' + k.code; } catch { appKey.on = false; }
}
/** Abre aquí el perfil de un código; si este dispositivo ya tenía uno, se juntan los dos. */
async function joinWith(code) {
  if (net.id || state.queue.length || state.points) for (let i = 0; i < 30; i++) { await sync(); if (!state.queue.length) break; if (i === 29 || net.kind === 'local') throw new Error('No se pudieron enviar tus puntos. Revisa la conexión'); }
  const had = state.points, r = await net.join(code, net.id ? portable() : undefined); takeOver(r); shown = null; refreshInbox(); sync(); if (pushState() === 'on') subscribe().catch(() => {}); return had;
}
function account() {
  const s = sheet(`<div class="pad20 ask2 acct"><h2>Usar el mismo perfil</h2><p>Abre tu perfil en otro dispositivo o en la app instalada. Si allí ya tienes otro, se juntan los puntos, niveles, logros y retos de los dos.</p>
    <section><h3>1. En el dispositivo con el perfil que quieres conservar</h3><button class="btn wide" data-do="give">Ver mi código</button></section>
    <form><h3>2. En el otro dispositivo</h3><label for="jc">Escribe aquí el código</label><div><input id="jc" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD EFGH"><button class="btn dark">Unir</button></div><p class="err" role="alert"></p></form></div>`,
  { give: async (_, b) => { b.disabled = true; try { await sync(); const { code } = await net.link(false); b.outerHTML = `<output>${code.slice(0, 4)} ${code.slice(4)}</output><p>Vale una vez y dura 15 minutos. No lo compartas: quien lo use entrará en tu perfil.</p>`; } catch (e) { b.disabled = false; $('.err', s.el).textContent = e.message; } } }, { label: 'Usar el mismo perfil' });
  $('form', s.el).onsubmit = async e => {
    e.preventDefault(); const code = $('#jc', s.el).value.replace(/[\s-]/g, ''), b = $('form button', s.el), err = $('.err', s.el); err.textContent = '';
    if (code.length !== 8) { err.textContent = 'El código tiene 8 letras o números'; return; }
    b.disabled = true; try { await joinWith(code); s.close(); sound('win'); toast(`Listo. Tu perfil es ${state.name}, con ${num(state.points)} puntos`, 'avatar:' + state.avatar); route(); } catch (x) { b.disabled = false; err.textContent = x.message; }
  };
  return s;
}
/** Primera vez en la app instalada: quizá ya jugaba en el navegador. */
function welcome() {
  if (!installed || net.kind !== 'server' || net.id || state.named || state.points || localStorage.getItem('playbit:bienvenida')) return; localStorage.setItem('playbit:bienvenida', 1);
  const s = sheet(`<div class="pad20 ask2"><h2>¿Ya jugabas a playbit?</h2><p>Si tienes un perfil en el navegador o en otro dispositivo, ábrelo aquí para seguir con tus puntos.</p><button class="btn wide" data-do="yes">Usar mi perfil</button><button class="btn ghost wide" data-do="no">Soy nuevo</button></div>`, { yes: () => { s.close(); account(); }, no: () => s.close() }, { label: 'Bienvenida' });
}
/** Progreso que llega de la versión de GitHub Pages en el propio enlace. */
function bring(text) {
  let b; try { b = unpack(text); } catch { return toast('Ese enlace no está completo'); }
  const s = sheet(`<div class="pad20 ask2"><h2>Traer tu progreso</h2><p>${b.points > 0 ? `Se sumarán <b>${num(b.points)}</b> puntos, con sus niveles y logros, a tu perfil de aquí.` : 'Ese progreso ya está en tu perfil.'}</p>${b.points > 0 ? '<button class="btn wide" data-do="yes">Sumar a mi perfil</button>' : ''}<button class="btn ghost wide" data-do="no">Cerrar</button></div>`, { yes: async () => { b.take(); s.close(); toast('Progreso añadido', 'cup'); route(); for (let i = 0; i < 30 && state.queue.length && net.kind !== 'local'; i++) await sync(); }, no: () => s.close() }, { label: 'Traer tu progreso' });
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
    <section class="b-set"><button class="set" data-do="snd" aria-pressed="${state.sound}">${icon(state.sound ? 'speaker-high' : 'speaker-slash')}Sonido ${state.sound ? 'activado' : 'desactivado'}</button><button class="set" data-do="gfx" aria-pressed="${lightMode()}">${icon('lightning')}Gráficos ligeros ${lightMode() ? 'activados' : 'desactivados'}</button>${['on', 'ask'].includes(pushState()) ? `<button class="set" data-do="push" aria-pressed="${pushState() === 'on'}">${icon('bell')}Avisos ${pushState() === 'on' ? 'activados' : 'desactivados'}</button>` : ''}${net.kind === 'server' ? `<button class="set" data-do="account">${icon('users-three')}Unir o pasar mi perfil</button>` : net.alone ? `<button class="set" data-do="move">${icon('users-three')}Pasar mi progreso a la versión con retos</button>` : ''}${inClaude || installed ? '' : `<button class="set" data-do="install">${icon('download-simple')}Instalar la app</button>`}</section></div></section>`,
  { edit: () => editMe(() => profile(true)), slot: v => pickTrophy(+v), stats: () => go('estadisticas'), awards: () => go('logros'), snd: () => { state.sound = !state.sound; save(); sound('tap'); profile(true); }, gfx: () => { setLight(!lightMode()); profile(true); toast(lightMode() ? 'Gráficos ligeros activados' : 'Gráficos normales activados'); }, install,
    push: () => (pushState() === 'on' ? pushOff() : pushOn()), account, move: () => { location.href = $('meta[name=playbit-home]').content + '#traer-' + pack(); } });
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
    <section class="box"><header><span class="lil">${icon('game-controller')}</span><div><h2>Por juego</h2><p>${time} jugando</p></div></header><ul class="per">${gs.map(([k, g]) => { const w = WHOLE[k] && state.count[WHOLE[k]], p = WHOLE[k] ? null : g.answered ? g.correct / g.answered : 0; return `<li>${img(GAMES[k].card, 128)}<div><p><b>${GAMES[k].name}</b><span>${WHOLE[k] ? (g.rounds ? endless(k) ? `${num(w)} ${k === 'air' ? 'derribos' : 'botes'}` : SPORT[k] ? units(k, g.correct) : `${w} ${w === 1 ? 'completado' : 'completados'}` : 'Sin jugar') : g.answered ? `${Math.round(p * 100)} % de aciertos` : 'Sin jugar'}</span></p>${slide(p ?? (endless(k) ? Math.min(1, state.best[k] / (k === 'air' ? 1500 : 160)) : g.rounds ? w / g.rounds : 0))}<small>${endless(k) ? `Récord ${markOf(k, state.best[k])}` : k === 'board' ? `${num(state.count.board)} ${state.count.board === 1 ? 'partida ganada' : 'partidas ganadas'}` : `Nivel ${state.levels[k]} de ${TOP}`}</small></div></li>`; }).join('')}</ul></section></div></section>`,
  { day: v => $$('.bars button', view).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)) });
}

/* ---------- logros ---------- */
function awards() {
  const got = ACHIEVEMENTS.filter(a => state.ach[a.id]).length;
  mount(view, `<section class="page awards"><header><a class="round" href="#perfil" aria-label="Volver al perfil">${icon('arrow-left')}</a><h1>Logros</h1><p class="lime">${got} de ${ACHIEVEMENTS.length}</p></header>
    <div class="seg afilt" role="group" aria-label="Filtrar logros">${[['all', 'Todos', ACHIEVEMENTS.length], ['ok', 'Ganados', got], ['no', 'No ganados', ACHIEVEMENTS.length - got]].map(([k, t, n]) => `<button data-do="filt" data-v="${k}" aria-pressed="${k === 'all'}"><b>${t}</b><small>${n}</small></button>`).join('')}</div>
    <ul class="achs">${ACHIEVEMENTS.map((a, i) => { const ok = state.ach[a.id], n = Math.min(a.goal, a.now()), [c1, c2] = paintOf(i); return `<li data-k="${ok ? 'ok' : 'no'}" style="--i:${i}"><button class="${ok ? 'ok' : ''}" style="--c1:${c1};--c2:${c2}" data-do="see" data-v="${i}" aria-label="${a.name}. ${a.desc}. ${ok ? 'Conseguido, ver la animación' : `Llevas ${n} de ${a.goal}`}">${img('logro:' + a.id, 224)}<b>${a.name}</b>${ok ? `<em class="see">${icon('play')}Ver</em>` : `<span class="goal"><i style="transform:scaleX(${n / a.goal})"></i></span><em>${num(n)} / ${num(a.goal)}</em>`}</button></li>`; }).join('')}</ul><p class="none" aria-live="polite" hidden></p></section>`,
  { see: v => achieve(ACHIEVEMENTS[v]), filt: v => {
    $$('.afilt button', view).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); let n = 0;
    $$('.achs li', view).forEach(l => { l.hidden = v !== 'all' && l.dataset.k !== v; if (!l.hidden) l.style.setProperty('--i', n++); });
    const p = $('.none', view); p.hidden = n > 0; p.textContent = n ? '' : v === 'ok' ? 'Aún no has ganado ningún logro. Juega una partida para conseguir el primero.' : '¡Ya ganaste todos los logros!';
  } });
}
async function install() {
  if (installEvt) { installEvt.prompt(); await installEvt.userChoice; installEvt = null; return; }
  await appKey(); sheet(`<div class="pad20 ask2"><h2>Instalar playbit</h2><p>${ios ? 'En Safari, toca Compartir y luego “Añadir a pantalla de inicio”.' : 'Abre el menú del navegador y elige “Instalar aplicación” o “Añadir a pantalla de inicio”.'}</p></div>`, {}, { label: 'Instalar' });
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });

/* ---------- arranque ---------- */
let booted = false, splash = null, setLoaded;
const loaded = new Promise(r => { setLoaded = r; }); // en claude.ai, el progreso guardado puede traer otro avatar
if (!inClaude) setLoaded();
const again = async () => { if (playing && net.kind !== 'local') return sync(); if (net.kind === 'local') { net = await connect(); } if (net.kind !== 'local') { await sync(); refreshInbox(); } };
addEventListener('online', again);
document.addEventListener('visibilitychange', () => { if (!document.hidden && booted) again(); });
Promise.all([document.fonts?.load('800 40px Figtree'), document.fonts?.load('40px Modak')]).catch(() => {}).finally(async () => {
  if (location.hash === '#jugar') history.replaceState(null, '', '#inicio');
  splash = openSplash(state.avatar, loaded); await splash.done; $('meta[name=theme-color]').content = '#4f9ae8'; route();
});
const params = new URLSearchParams(location.search), appCode = params.get('cuenta'), carried = location.hash.match(/^#traer-([\w-]+)$/)?.[1];
if (appCode || carried) history.replaceState(null, '', location.pathname + (carried ? '#perfil' : location.hash));
connect().then(async n => {
  net = n;
  if (net.session) { try { const old = net.id; await net.session(); if (!net.id && appCode) { await joinWith(appCode); splash?.setAvatar(state.avatar); } else if (net.id && !old) { await share(net); splash?.setAvatar(state.avatar); } } catch { /* se intentará al sincronizar */ } }
  booted = true;
  if (net.load) { try { if (adopt(await net.load())) { splash?.setAvatar(state.avatar); if (current === 'inicio') route(); } } catch { /* se queda lo local */ } }
  setLoaded();
  if (['ranking', 'retos', 'reto', 'notificaciones', 'perfil'].includes(current) || (net.session && current === 'inicio')) route();
  let allSynced; const synced = new Promise(ok => { allSynced = ok; }); if (net.kind === 'local') allSynced();
  const ready = splash ? splash.done : loaded; ready.then(() => { if (carried) bring(carried); else welcome(); });
  const late = () => { const a = checkAchievements(); if (a.length === 1) celebrate(a[0]); else if (a.length) { toast(`Ya tienes ${a.length} logros nuevos. Míralos en tu perfil`, 'logro:' + a[0].id); if (['perfil', 'logros'].includes(current)) route(); } }; // logros añadidos después de haberlos cumplido: se dan juntos
  ready.then(async () => { await synced; if (!playing) late(); });
  if (net.kind !== 'local') { if (state.queue.length || net.id) await sync().catch(() => {}); allSynced(); refreshInbox(); if (pushState() === 'on' && net.id) subscribe().catch(() => {}); }
});
if ('serviceWorker' in navigator && !inClaude && isSecureContext) {
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { stale = true; if (!playing && !layer.childElementCount && !$('.party')) location.reload(); });
  navigator.serviceWorker.addEventListener('message', e => { if (e.data?.type === 'aviso' && !playing) refreshInbox(); if (e.data?.type === 'abrir' && /^#[\w-]+$/.test(e.data.hash) && !playing) go(e.data.hash.slice(1)); });
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
