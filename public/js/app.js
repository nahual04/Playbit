import { levelInfo, levelOf, sudokuLevel, SUDOKU_TIERS, newSeed, pointsFor, DIFF, REGIONS, VERSUS_BONUS, compareResults } from './core.js';
import { TRIVIA_CATS } from './trivia.js';
import { state, save, adopt, record, settle, checkAchievements, earnedTrophies, ACHIEVEMENTS, dayKey, dayStreak, lastDays } from './store.js';
import { AVATARS, TROPHIES } from './models.js';
import { $, $$, esc, icon, img, canvas, num, clock, mount, toast, sheet, sound, copy, calm } from './ui.js';
import { paint, live } from './stage.js';
import { playRound, playSudoku } from './play.js';
import { connect } from './backend.js';

const view = $('#view'), nav = $('#nav'), layer = $('#layer');
const inClaude = !!window.claude?.use;
let net = { kind: 'local', id: null }, inbox = [], cleanup = null, installEvt = null, current = '';

/* ---------- catálogo ---------- */
const any = l => ({ v: '', t: l });
const DIFFS = [{ v: 0, t: 'Mixta' }, ...[1, 2, 3].map(v => ({ v, t: DIFF[v] }))];
const GAMES = {
  math: { name: 'Mates', card: 'card-math', cap: 'Suma, resta, × y ÷', cfg: { mode: 'choice', op: '', diff: 0 }, opts: [
    { k: 'mode', t: 'Cómo respondes', rows: [['choice', 'list-checks', 'Elegir', 'Cuatro resultados posibles'], ['write', 'keyboard', 'Escribir', 'Con teclado numérico, da más puntos']] },
    { k: 'op', t: 'Operación', chips: [any('Todas'), { v: 'suma', t: 'Suma' }, { v: 'resta', t: 'Resta' }, { v: 'multi', t: 'Multiplicación' }, { v: 'divi', t: 'División' }] }, { k: 'diff', t: 'Dificultad', chips: DIFFS }] },
  flags: { name: 'Banderas', card: 'card-flags', cap: '197 países, 3 modos', cfg: { mode: 'choice', region: '', diff: 0 }, opts: [
    { k: 'mode', t: 'Modo', rows: [['swipe', 'hand-swipe-right', 'Verdadero o falso', 'Desliza la tarjeta a un lado'], ['choice', 'list-checks', 'Tres opciones', 'Elige el país correcto'], ['voice', 'microphone', 'Con la voz', 'Di el nombre en voz alta']] },
    { k: 'region', t: 'Región', chips: [any('Todo el mundo'), ...REGIONS.map(r => ({ v: r, t: r }))] }, { k: 'diff', t: 'Dificultad', chips: DIFFS }] },
  trivia: { name: 'Trivia', card: 'card-trivia', cap: '6 temas distintos', cfg: { cat: '', diff: 0 }, opts: [
    { k: 'cat', t: 'Tema', chips: [any('Todos'), ...Object.entries(TRIVIA_CATS).map(([v, t]) => ({ v, t }))] }, { k: 'diff', t: 'Dificultad', chips: DIFFS }] },
  sudoku: { name: 'Sudoku', card: 'card-sudoku', cap: 'De 4 × 4 a 9 × 9', cfg: { level: 1 } },
};
const ORDER = ['math', 'flags', 'trivia', 'sudoku', 'versus'];
const describe = (g, c) => {
  if (g === 'sudoku') { const l = sudokuLevel(c.level); return `Sudoku ${l.size} × ${l.size}, nivel ${l.level}`; }
  const m = { swipe: 'verdadero o falso', voice: 'con la voz', write: 'escribiendo' }[c.mode], t = c.region || TRIVIA_CATS[c.cat] || { suma: 'sumas', resta: 'restas', multi: 'multiplicaciones', divi: 'divisiones' }[c.op];
  return [GAMES[g].name, t, m, c.diff ? DIFF[c.diff].toLowerCase() : 'dificultad mixta'].filter(Boolean).join(', ');
};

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
    if (d.up) { checkAchievements().forEach(celebrate); sync(); }
  }
  badge();
}
const myTurn = c => !c.results.some(r => r.id === net.id);
const pending = () => inbox.filter(c => c.target === net.id && myTurn(c));
const badge = () => $$('.bell').forEach(b => b.classList.toggle('new', pending().length > 0));
const celebrate = a => toast(`Logro: ${a.name}`, 'logro:' + a.id);

/* ---------- navegación ---------- */
const TABS = [['inicio', 'house', 'Inicio'], ['retos', 'sword', 'Retos'], ['ranking', 'ranking', 'Ranking'], ['perfil', 'user', 'Perfil']];
nav.innerHTML = TABS.map(([h, i, t]) => `<a href="#${h}">${icon(i)}<span>${t}</span></a>`).join('');
const go = h => { if (location.hash.slice(1) === h) route(); else location.hash = h; };
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'inicio', m = h.match(/^reto-([a-z0-9]{6})$/i);
  if (h === 'jugar' && current === 'jugar') return;
  cleanup?.(); cleanup = null; layer.replaceChildren();
  const s = m ? 'reto' : ['retos', 'ranking', 'perfil'].includes(h) ? h : 'inicio';
  current = s; document.body.dataset.s = s; nav.hidden = false;
  $$('a', nav).forEach(a => { const on = a.hash === '#' + (s === 'reto' ? 'retos' : s); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  document.title = { inicio: 'playbit', retos: 'Retos | playbit', reto: 'Reto | playbit', ranking: 'Ranking | playbit', perfil: 'Perfil | playbit' }[s];
  scrollTo(0, 0); ({ inicio: home, retos: duels, reto: () => duel(m[1].toUpperCase()), ranking, perfil: profile })[s]();
}
addEventListener('hashchange', route);

/* ---------- inicio ---------- */
const FLOATS = [['globe', 'a', 0.92], ['rocket', 'b', 0.95], ['pencil', 'c', 0.95], ['die', 'd', 0.72], ['gem', 'e', 0.9], ['pad', 'f', 0.95]];
let homeAt = 1;
function home() {
  const L = levelInfo(state.points), h = new Date().getHours(), today = state.days[dayKey()] || 0;
  mount(view, `<section class="home">
    ${FLOATS.map(([m, c, z]) => canvas(m, { zoom: z, sway: 0.5, rot: m === 'pencil' ? [0.1, -0.3, -0.5] : m === 'rocket' ? [0.1, -0.3, -0.45] : m === 'die' ? [0.5, -0.6, 0.15] : [0.2, -0.3, 0.1] }, 'float f-' + c)).join('')}
    <header class="pill"><a class="who" href="#perfil"><span class="face">${img('avatar:' + state.avatar, 128)}</span><span><small>${h < 6 || h >= 20 ? 'Buenas noches' : h < 13 ? 'Buenos días' : 'Buenas tardes'}</small><b>${esc(state.name)}</b></span></a>
      <a class="ico bell" href="#retos" aria-label="Retos pendientes">${icon('bell')}</a><a class="lvl" href="#perfil" aria-label="Nivel ${L.level}" style="--p:${L.pct}"><b>${L.level}</b></a></header>
    <div class="score"><p>Tus puntos</p><h1 class="${state.points > 99999 ? 'long' : ''}">${num(state.points)}</h1><p><b>+${num(today)}</b> hoy, faltan <b>${num(L.to - state.points)}</b> para el nivel ${L.level + 1}</p></div>
    <div class="deck" tabindex="0" role="group" aria-label="Juegos">${ORDER.map((g, i) => { const G = GAMES[g] || { name: 'Versus', card: 'card-versus', cap: 'Reta a tus amigos' }; return `<div class="slot"><button class="card k-${g}" data-do="card" data-v="${i}"><span class="face3"><b>${G.name}</b>${canvas(G.card, { zoom: g === 'versus' ? 1.12 : g === 'sudoku' ? 0.98 : g === 'flags' ? 1.2 : 1.08, sway: 0.28, bob: 0.06 })}</span><em>${G.cap}</em></button></div>`; }).join('')}</div>
    <div class="dots">${ORDER.map((g, i) => `<button data-do="dot" data-v="${i}" aria-label="Ver ${GAMES[g]?.name || 'Versus'}"></button>`).join('')}</div>
    <button class="btn big" data-do="play"><span>Jugar</span>${icon('arrow-up-right')}</button></section>`,
  { card: v => (+v === homeAt ? start(ORDER[v]) : slide(+v)), dot: v => slide(+v), play: () => start(ORDER[homeAt]) });
  const deck = $('.deck', view), slots = $$('.slot', deck), cards = slots.map(s => s.firstElementChild);
  const slide = (i, smooth = true) => { i = Math.max(0, Math.min(ORDER.length - 1, i)); deck.scrollTo({ left: slots[i].offsetLeft + slots[i].offsetWidth / 2 - deck.clientWidth / 2, behavior: smooth && !calm() ? 'smooth' : 'instant' }); };
  let q = 0;
  const fan = () => {
    q = 0; if (!deck.isConnected) return; const mid = deck.scrollLeft + deck.clientWidth / 2, step = slots[1].offsetLeft - slots[0].offsetLeft; let best = 9;
    slots.forEach((s, i) => { const d = (s.offsetLeft + s.offsetWidth / 2 - mid) / step, a = Math.abs(d); if (a < best) { best = a; homeAt = i; } cards[i].style.transform = `translateY(${Math.min(a, 2.6) ** 1.6 * 7}%) rotate(${Math.max(-2.6, Math.min(2.6, d)) * 13}deg)`; });
    cards.forEach((c, i) => { c.classList.toggle('on', i === homeAt); c.tabIndex = i === homeAt ? 0 : -1; }); $$('.dots button', view).forEach((b, i) => b.classList.toggle('on', i === homeAt));
    $('.big span', view).textContent = homeAt === 4 ? 'Retar' : `Jugar ${GAMES[ORDER[homeAt]].name.toLowerCase()}`;
  };
  deck.addEventListener('scroll', () => { q ||= requestAnimationFrame(fan); }, { passive: true });
  deck.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); slide(homeAt + d); } };
  const ro = new ResizeObserver(() => { const H = Math.max(150, Math.min(560, deck.clientHeight - 162)), W = Math.min(H * (H < 280 ? 0.8 : 0.66), innerWidth * 0.59); deck.style.setProperty('--h', H + 'px'); deck.classList.toggle('tiny', H < 280); deck.style.setProperty('--w', W + 'px'); slide(homeAt, false); fan(); }); ro.observe(deck);
  cleanup = () => { ro.disconnect(); cancelAnimationFrame(q); }; badge();
}

/* ---------- preparar partida ---------- */
function start(g) { if (g === 'versus') return newDuel(); g === 'sudoku' ? setupSudoku() : setup(g); }
const optionsHtml = (g, c) => GAMES[g].opts.map(o => `<fieldset><legend>${o.t}</legend>${o.rows
  ? `<div class="rows">${o.rows.map(([v, i, t, d]) => `<button data-do="set" data-k="${o.k}" data-v="${v}" aria-pressed="${c[o.k] === v}">${icon(i)}<span><b>${t}</b><small>${d}</small></span></button>`).join('')}</div>`
  : `<div class="chips">${o.chips.map(x => `<button data-do="set" data-k="${o.k}" data-v="${x.v}" aria-pressed="${String(c[o.k]) === String(x.v)}">${x.t}</button>`).join('')}</div>`}</fieldset>`).join('');
const setter = (c, el) => (v, b) => { const k = b.dataset.k; c[k] = k === 'diff' ? +v : v; $$(`[data-k=${k}]`, el()).forEach(x => x.setAttribute('aria-pressed', x === b)); worth(c, el()); };
const worth = (c, el) => { const p = $('.worth', el); if (p) { const m = c.mode || 'choice', a = pointsFor(c.diff || 1, m), z = pointsFor(c.diff || 3, m); p.textContent = `10 preguntas, ${a === z ? a : `de ${a} a ${z}`} puntos por acierto`; } };

function setup(g) {
  const c = { ...GAMES[g].cfg, ...state.last[g] };
  const s = sheet(`<header class="sh k-${g}">${img(GAMES[g].card, 320)}<h2>${GAMES[g].name}</h2></header><div class="pad20">${optionsHtml(g, c)}</div><footer><p class="worth"></p><button class="btn wide" data-do="go">Empezar</button></footer>`,
    { set: (v, b) => setter(c, () => s.el)(v, b), go: () => { state.last[g] = c; save(); s.close(); play(g, c); } }, { label: 'Preparar ' + GAMES[g].name });
  worth(c, s.el);
}
function setupSudoku() {
  let lv = Math.min(state.sudokuLevel, SUDOKU_TIERS); const sv = state.sudokuSave;
  const html = () => { const l = sudokuLevel(lv); return `<header class="sh k-sudoku">${img('card-sudoku', 320)}<h2>Sudoku</h2></header><div class="pad20">
    ${sv ? `<button class="resume" data-do="resume">${icon('play')}<span><b>Continuar nivel ${sv.level}</b><small>Llevas ${clock(sv.s.ms)}</small></span></button>` : ''}
    <fieldset><legend>Nivel</legend><div class="path">${Array.from({ length: SUDOKU_TIERS }, (_, i) => { const n = i + 1, o = n <= state.sudokuLevel; return `<button data-do="lv" data-v="${n}" ${o ? '' : 'disabled'} aria-pressed="${n === lv}" aria-label="Nivel ${n}${o ? '' : ', bloqueado'}" class="${n < state.sudokuLevel ? 'past' : ''}">${o ? n : icon('lock')}</button>`; }).join('')}</div></fieldset>
    <p class="info">Tablero de ${l.size} × ${l.size}. Completa un nivel para abrir el siguiente.</p></div><footer><p class="worth">Hasta ${l.points} puntos</p><button class="btn wide" data-do="go">Empezar nivel ${lv}</button></footer>`; };
  const acts = { lv: v => { lv = +v; s.set(html()); }, go: () => { s.close(); play('sudoku', { level: lv }); }, resume: () => { s.close(); play('sudoku', { level: sv.level }, { resume: sv }); } };
  const s = sheet(html(), acts, { label: 'Preparar sudoku' });
}

/* ---------- jugar ---------- */
function play(g, cfg, { seed = newSeed(), code, resume } = {}) {
  cleanup?.(); cleanup = null; layer.replaceChildren();
  if (location.hash !== '#jugar') { current = 'jugar'; location.hash = 'jugar'; }
  current = 'jugar'; document.body.dataset.s = 'jugar'; nav.hidden = true; scrollTo(0, 0); document.title = 'playbit';
  const exit = code ? 'reto-' + code : 'inicio';
  const quit = () => {
    if (g === 'sudoku' && !code) return go(exit);
    const s = sheet(`<div class="pad20 ask2"><h2>¿Salir de la partida?</h2><p>${code ? 'Se enviará la marca que llevas y no podrás repetir este reto.' : 'Perderás los puntos de esta ronda.'}</p><button class="btn wide" data-do="stay">Seguir jugando</button><button class="btn ghost wide" data-do="leave">Salir</button></div>`,
      { stay: () => s.close(), leave: () => { s.close(); go(exit); } }, { label: 'Salir de la partida' });
  };
  const common = { el: view, seed, versus: !!code, onQuit: quit, onScore: code ? p => { state.vs[code] = p; save(); } : null };
  if (code) common.onScore({ score: 0, correct: 0, total: g === 'sudoku' ? 1 : 10, ms: 0 });
  const end = r => { const out = record({ game: g, cfg, ...r }); if (g === 'sudoku' && !code) { state.sudokuSave = null; save(); } finish(g, cfg, r, out, code); sync(); };
  if (g === 'sudoku') {
    const l = sudokuLevel(cfg.level);
    cleanup = playSudoku({ ...common, cfg: l, seed: resume?.seed || seed, resume: resume?.s, onSave: code ? null : s => { state.sudokuSave = { level: cfg.level, seed: resume?.seed || seed, s }; save(); }, onEnd: end });
  } else cleanup = playRound({ ...common, game: g, cfg, onEnd: end });
}

const progress = (p, cls = '') => { const L = levelInfo(p); return `<div class="xp ${cls}">${img('nivel:' + L.level, 160)}<div class="rail"><i style="width:${Math.max(4, L.pct * 100)}%"></i><span>${num(L.into)} / ${num(L.need)}</span></div>${img('nivel:' + (L.level + 1), 160)}</div>`; };
async function finish(g, cfg, r, out, code) {
  cleanup?.(); cleanup = null; if (code) { state.vs[code] = { score: r.points, correct: r.correct, total: r.total, ms: r.ms }; save(); }
  const pct = r.correct / r.total, title = g === 'sudoku' ? '¡Resuelto!' : pct === 1 ? '¡Ronda perfecta!' : pct >= 0.7 ? '¡Muy bien!' : pct >= 0.4 ? 'Buen intento' : 'A por otra';
  const detail = g === 'sudoku' ? [['Tiempo', clock(r.ms)], ['Errores', r.errors], ['Pistas', r.hints]] : [['Aciertos', `${r.correct} de ${r.total}`], ['Tiempo', clock(r.ms)], ['Mejor racha', state.bestStreak]];
  mount(view, `<section class="game end g-${g}"><canvas class="hero3" aria-hidden="true"></canvas><h1>${title}</h1><p class="won">+${num(r.points)}<small>puntos</small></p>
    <dl class="trio">${detail.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>${progress(state.points, 'light')}
    ${out.achievements.length ? `<ul class="got">${out.achievements.map(a => `<li>${img('logro:' + a.id, 128)}<span><b>${a.name}</b><small>${a.desc}</small></span></li>`).join('')}</ul>` : ''}
    <div class="acts">${code ? `<button class="btn wide" data-do="duel">Ver el reto</button>` : `<button class="btn wide" data-do="again">${g === 'sudoku' ? 'Otro sudoku' : 'Jugar otra ronda'}</button>`}<button class="btn ghost wide" data-do="home">Volver al inicio</button></div></section>`,
  { again: () => (g === 'sudoku' ? play(g, { level: Math.min(cfg.level + 1, state.sudokuLevel, SUDOKU_TIERS) }) : play(g, cfg)), home: () => go('inicio'), duel: () => go('reto-' + code) });
  live($('.hero3', view), { key: 'avatar:' + state.avatar, sway: 0.7, bob: 0.12, zoom: 0.95 }); if (g !== 'sudoku') sound('win');
  if (out.after > out.before) setTimeout(() => levelUp(out), calm() ? 0 : 700);
}

function levelUp({ after, trophies, avatars }) {
  const items = [...trophies.map(t => ['trofeo:' + t.id, t.name, 'Trofeo']), ...avatars.map(a => ['avatar:' + a.id, a.name, 'Avatar'])];
  const w = document.createElement('div'); w.className = 'lup'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', `Subiste al nivel ${after}`);
  const close = () => { document.removeEventListener('keydown', key); w.remove(); }, key = e => { if (e.key === 'Escape') close(); };
  mount(w, `<div class="rays"></div><h1>¡Subes de nivel!</h1><canvas class="lb" aria-hidden="true"></canvas>
    ${items.length ? `<h2>Desbloqueas</h2><ul>${items.map(([m, n, k]) => `<li>${img(m, 224)}<b>${n}</b><small>${k}</small></li>`).join('')}</ul>` : `<h2>Nivel ${after}</h2><p class="nx">${nextPrize(after)}</p>`}
    <div class="acts">${trophies.length ? `<button class="btn white wide" data-do="shelf">Poner en mi repisa</button>` : ''}<button class="btn ${trophies.length ? 'ghost' : 'white'} wide" data-do="ok">Continuar</button></div>`,
  { ok: close, shelf: () => { for (const t of trophies) { const i = state.shelf.indexOf(null); if (i >= 0 && !state.shelf.includes(t.id)) state.shelf[i] = t.id; } save(); checkAchievements().forEach(celebrate); close(); toast('Trofeo colocado en tu repisa', 'trofeo:' + trophies[0].id); } });
  layer.append(w); paint(w); live($('.lb', w), { key: 'nivel:' + after, sway: 0.6, rot: [0, 0, 0] }); sound('win'); document.addEventListener('keydown', key); $('.btn', w).focus();
}
const nextPrize = lv => { const n = [...TROPHIES.map(t => ({ ...t, k: 'el trofeo' })), ...AVATARS.map(a => ({ ...a, k: 'el avatar' }))].filter(x => x.level > lv).sort((a, b) => a.level - b.level)[0]; return n ? `En el nivel ${n.level} te espera ${n.k} ${n.name}.` : 'Ya lo tienes todo desbloqueado.'; };

/* ---------- retos ---------- */
const OFF = `<div class="empty">${img('avatar:robot', 256)}<h2>Sin conexión con otros jugadores</h2><p>Puedes seguir jugando: tus puntos se guardan aquí y se enviarán al recuperar la conexión.</p><button class="btn" data-do="retry">Reintentar</button></div>`;
const retry = async () => { net = await connect(); if (net.kind !== 'local') sync().then(refreshInbox); route(); };
const skeleton = n => `<div class="skel" aria-label="Cargando">${'<i></i>'.repeat(n)}</div>`;
const failed = e => `<div class="empty">${img('avatar:robot', 256)}<h2>No se pudo cargar</h2><p>${esc(e.message)}</p><button class="btn" data-do="retry">Reintentar</button></div>`;

function status(c) {
  const mine = c.results.find(r => r.id === net.id), rivals = c.results.filter(r => r.id !== net.id);
  if (!mine) return ['Te toca', 'turn']; if (!rivals.length) return ['Esperando', 'wait'];
  const best = rivals.reduce((a, b) => (compareResults(b, a) > 0 ? b : a)), k = compareResults(mine, best);
  return k > 0 ? ['Ganado', 'win'] : k < 0 ? ['Perdido', 'loss'] : ['Empate', 'wait'];
}
async function duels() {
  const acts = { new: () => newDuel(), open: v => go('reto-' + v), retry };
  const page = body => mount(view, `<section class="page duels"><header class="hd"><h1>Retos</h1>${canvas('card-versus', { zoom: 1.1 }, 'hd3')}</header><div class="body"><div class="act2"><button class="btn wide" data-do="new">${icon('sword')}Crear un reto</button>
    <form class="code"><label for="code">¿Te han pasado un código?</label><div><input id="code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC123"><button class="btn dark">Abrir</button></div></form></div>${body}</div></section>`, acts);
  const bind = () => { $('.code', view).onsubmit = e => { e.preventDefault(); const v = $('#code', view).value.trim().toUpperCase(); if (/^[A-Z0-9]{6}$/.test(v)) go('reto-' + v); else toast('El código tiene 6 letras o números'); }; };
  if (net.kind === 'local') { page(OFF); return bind(); }
  page(skeleton(3)); bind();
  try { await sync(); inbox = await net.mine(); } catch (e) { if (current === 'retos') { page(failed(e)); bind(); } return; }
  if (current !== 'retos') return;
  const row = c => { const [t, k] = status(c), rival = c.from.id === net.id ? c.results.find(r => r.id !== net.id) : c.from; return `<li><button data-do="open" data-v="${c.code}"><span class="th k-${c.game}">${img(GAMES[c.game]?.card || 'bolt', 160)}</span><span><b>${rival ? esc(rival.name) : 'Reto ' + esc(c.code)}</b><small>${esc(describe(c.game, c.cfg))}</small></span><em class="${k}">${t}</em></button></li>`; };
  const box = $('.body', view), hold = document.createElement('div');
  mount(hold, inbox.length ? `<ul class="list">${[...inbox].sort((a, b) => myTurn(b) - myTurn(a)).map(row).join('')}</ul>` : `<div class="empty">${img('card-versus', 320)}<h2>Aún no tienes retos</h2><p>Elige un juego y un tema, manda el enlace y jugad las mismas preguntas. Quien gane se lleva ${VERSUS_BONUS} puntos extra.</p></div>`);
  $('.skel', box)?.replaceWith(hold); refreshInbox();
}

function newDuel(target) {
  let g = 'flags'; const cfgs = Object.fromEntries(Object.entries(GAMES).map(([k, G]) => [k, { ...G.cfg }])); cfgs.sudoku.level = 2;
  if (net.kind === 'local') { const s = sheet(`<div class="pad20">${OFF}</div>`, { retry: () => { s.close(); retry(); } }); return; }
  const html = () => `<header class="sh k-versus">${img('card-versus', 320)}<h2>${target ? `Retar a ${esc(target.name)}` : 'Nuevo reto'}</h2></header><div class="pad20"><fieldset><legend>Juego</legend><div class="four">${Object.entries(GAMES).map(([k, G]) => `<button data-do="game" data-v="${k}" aria-pressed="${k === g}" class="k-${k}">${img(G.card, 200)}<b>${G.name}</b></button>`).join('')}</div></fieldset>
    ${g === 'sudoku' ? `<fieldset><legend>Tablero</legend><div class="chips">${[[2, '4 × 4'], [5, '6 × 6'], [8, '9 × 9 medio'], [11, '9 × 9 difícil']].map(([v, t]) => `<button data-do="lv" data-v="${v}" aria-pressed="${cfgs.sudoku.level === v}">${t}</button>`).join('')}</div></fieldset>` : optionsHtml(g, cfgs[g])}</div>
    <footer><p class="err" role="alert"></p><button class="btn wide" data-do="go">${target ? 'Enviar reto' : 'Crear invitación'}</button></footer>`;
  const s = sheet(html(), {
    game: v => { g = v; const y = s.el.parentElement.scrollTop; s.set(html()); s.el.parentElement.scrollTop = y; }, lv: v => { cfgs.sudoku.level = +v; $$('[data-do=lv]', s.el).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); },
    set: (v, b) => setter(cfgs[g], () => s.el)(v, b),
    go: async (_, b) => { b.disabled = true; try { const c = await net.create(state, { game: g, cfg: cfgs[g], target: target?.id }); state.count.sent++; save(); checkAchievements().forEach(celebrate); s.close(); go('reto-' + c.code); } catch (e) { b.disabled = false; $('.err', s.el).textContent = e.message; } },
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
  if (net.kind === 'local') { page(booted ? `<div class="body">${OFF}</div>` : `<div class="body">${skeleton(2)}</div>`); return; }
  page(`<div class="body">${skeleton(2)}</div>`);
  try {
    c = await net.get(code);
    const p = state.vs[code]; // marca guardada: se envía al terminar o si se abandonó a medias
    if (p && !c.results.some(r => r.id === net.id)) c = await net.result(state, code, p);
  } catch (e) { if (still()) page(`<div class="body">${failed(e)}</div>`); return; }
  if (!still()) return;
  const mine = c.results.find(r => r.id === net.id), rivals = c.results.filter(r => r.id !== net.id), owner = c.from.id === net.id;
  const other = owner ? rivals[0] : c.from, [st, k] = status(c);
  const side = (p, r) => `<div class="side">${p ? canvas('avatar:' + p.avatar, { sway: 0.5 }) : `<span class="who0">?</span>`}<b>${p ? esc(p.name) : 'Tu rival'}</b><strong>${r?.score !== undefined ? num(r.score) : r ? 'Ya jugó' : p ? 'Por jugar' : 'Invítalo'}</strong>${r?.score !== undefined ? `<small>${c.game === 'sudoku' ? (r.correct ? 'Resuelto' : 'Sin terminar') : `${r.correct} de ${r.total}`} en ${clock(r.ms)}</small>` : ''}</div>`;
  const head = mine ? (rivals.length ? { win: `¡Ganaste! +${VERSUS_BONUS}`, loss: 'Esta vez ganó tu rival', wait: 'Empate' }[k] : 'Esperando a tu rival') : owner ? 'Te toca jugar' : `${esc(c.from.name)} te reta`;
  page(`<div class="vs k-${c.game}"><p class="what">${esc(describe(c.game, c.cfg))}</p><div class="sides">${side({ avatar: state.avatar, name: state.name }, mine)}<i class="bolt">${icon('lightning')}</i>${side(other, c.results.find(r => r.id === other?.id))}</div><h2>${head}</h2>
    ${mine ? (rivals.length ? `<button class="btn white" data-do="rematch">Pedir revancha</button>` : '') : `<button class="btn white" data-do="play">Jugar mi turno</button>`}</div>
    <div class="body">${!rivals.length || owner ? `<div class="invite"><h2>${rivals.length ? 'Invita a alguien más' : 'Invita con este enlace'}</h2><p>Jugaréis exactamente las mismas preguntas. También sirve el código en la sección Retos.</p><output>${esc(code)}</output><div class="two">${navigator.share && !inClaude ? `<button class="btn" data-do="share">${icon('share-network')}Compartir</button>` : ''}<button class="btn dark" data-do="copy">${icon('copy')}Copiar enlace</button></div></div>` : ''}
    ${mine && c.results.length > 2 ? `<h2 class="t">Clasificación</h2><ol class="table">${c.results.map(r => `<li class="${r.id === net.id ? 'me' : ''}">${img('avatar:' + r.avatar, 96)}<b>${esc(r.name)}</b><span>${num(r.score)} en ${clock(r.ms)}</span></li>`).join('')}</ol>` : ''}</div>`);
  inbox = [c, ...inbox.filter(x => x.code !== code)];
  for (const d of settle([c], net.id)) if (d.won) { sound('win'); checkAchievements().forEach(celebrate); sync(); if (d.up.after > d.up.before) levelUp(d.up); }
  if (!rivals.length && mine) { const t = setInterval(async () => { try { const n = await net.get(code); if (still() && n.results.length > 1) { clearInterval(t); duel(code); } } catch { /* se reintenta */ } }, 15000); cleanup = () => clearInterval(t); }
}

/* ---------- ranking ---------- */
let period = 'week';
async function ranking() {
  const tabs = () => `<div class="tabs" role="group" aria-label="Periodo"><button data-do="tab" data-v="week" aria-pressed="${period === 'week'}">Esta semana</button><button data-do="tab" data-v="all" aria-pressed="${period === 'all'}">Siempre</button></div>`;
  const acts = { tab: v => { period = v; ranking(); }, retry, invite: () => newDuel(), duel: (v, b) => newDuel({ id: v, name: b.dataset.n }), name: () => rename(ranking) };
  const page = (top, body) => mount(view, `<section class="page rank"><header class="hd"><h1>Ranking</h1>${tabs()}</header>${top}<div class="body">${body}</div></section>`, acts);
  if (net.kind === 'local') return page('', booted ? OFF : skeleton(5));
  page('', skeleton(5)); const want = period; let rows;
  try { await sync(); rows = await net.ranking(period); } catch (e) { if (current === 'ranking') page('', failed(e)); return; }
  if (current !== 'ranking' || want !== period) return;
  const pod = [rows[1], rows[0], rows[2]], me = rows.findIndex(r => r.id === net.id);
  const line = (r, i) => `<li class="${r.id === net.id ? 'me' : ''}"><i>${i + 1}</i>${img('avatar:' + r.avatar, 112)}<span><b>${esc(r.name)}</b><small>Nivel ${r.level}</small></span><strong>${num(r.points)}</strong>${r.id === net.id ? '' : `<button class="round" data-do="duel" data-v="${esc(r.id)}" data-n="${esc(r.name)}" aria-label="Retar a ${esc(r.name)}">${icon('sword')}</button>`}</li>`;
  page(`<div class="podium">${pod.map((r, i) => { const n = [2, 1, 3][i]; return `<div class="p${n}">${r ? canvas('avatar:' + r.avatar, { sway: 0.4, bob: 0.04 }) : `<span class="who0">?</span>`}<b>${r ? esc(r.name) : 'Libre'}</b><small>${r ? num(r.points) : ''}</small><i>${n}</i></div>`; }).join('')}</div>`,
    `${state.named ? '' : `<button class="nudge" data-do="name">${icon('pencil-simple')}<span>Apareces como <b>${esc(state.name)}</b>. Elige tu nombre.</span></button>`}
    ${rows.length ? `<ol class="table">${rows.map(line).join('')}</ol>` : ''}${me < 0 ? `<p class="info">Juega una partida ${period === 'week' ? 'esta semana ' : ''}para entrar en la tabla.</p>` : ''}
    ${rows.length < 4 ? `<div class="empty small"><h2>Hay sitio en el podio</h2><p>Invita a alguien y compite por el primer puesto.</p><button class="btn" data-do="invite">Retar a alguien</button></div>` : ''}`);
}

/* ---------- perfil ---------- */
function rename(then) {
  const s = sheet(`<form class="pad20 ask2"><h2>Tu nombre de jugador</h2><label for="nm">Lo verán los demás en el ranking y los retos</label><input id="nm" maxlength="18" autocomplete="nickname" value="${esc(state.named ? state.name : '')}"><button class="btn wide">Guardar</button></form>`, {}, { label: 'Cambiar nombre' });
  $('form', s.el).onsubmit = e => { e.preventDefault(); const v = $('#nm', s.el).value.replace(/\s+/g, ' ').trim(); if (!v) return; state.name = v; state.named = true; save(); sync(); s.close(); then(); }; $('#nm', s.el).focus();
}
function pickTrophy(i) {
  const own = earnedTrophies();
  const s = sheet(`<div class="pad20"><h2>Elige un trofeo</h2><div class="grid3">${TROPHIES.map(t => { const ok = own.includes(t); return `<button data-do="put" data-v="${t.id}" ${ok ? '' : 'disabled'} aria-pressed="${state.shelf[i] === t.id}">${img('trofeo:' + t.id, 192)}<b>${t.name}</b><small>${ok ? (state.shelf.includes(t.id) ? 'En la repisa' : 'Disponible') : 'Nivel ' + t.level}</small></button>`; }).join('')}</div>${state.shelf[i] ? `<button class="btn ghost dark wide" data-do="clear">Quitar de la repisa</button>` : ''}</div>`,
    { put: v => { const j = state.shelf.indexOf(v); if (j >= 0) state.shelf[j] = state.shelf[i]; state.shelf[i] = v; done(); }, clear: () => { state.shelf[i] = null; done(); } }, { label: 'Elegir trofeo' });
  const done = () => { save(); sync(); s.close(); checkAchievements().forEach(celebrate); profile(true); };
}
function profile(keep) {
  const y = keep === true ? scrollY : 0, L = levelInfo(state.points), gs = Object.entries(state.games), sum = k => gs.reduce((s, [, g]) => s + g[k], 0), days = lastDays(7), max = Math.max(50, ...days.map(d => d.pts));
  const own = earnedTrophies(), next = TROPHIES.find(t => !own.includes(t)), got = ACHIEVEMENTS.filter(a => state.ach[a.id]).length;
  const shelf = r => `<div class="plank">${[0, 1, 2].map(k => { const i = r * 3 + k, t = TROPHIES.find(t => t.id === state.shelf[i]); return `<button data-do="slot" data-v="${i}" aria-label="${t ? t.name : 'Hueco vacío, colocar trofeo'}">${t ? img('trofeo:' + t.id, 256) : `<span>${icon('plus')}</span>`}</button>`; }).join('')}</div>`;
  mount(view, `<section class="page prof"><header class="me0">${canvas('avatar:' + state.avatar, { sway: 0.45, bob: 0.06, zoom: 0.98 }, 'big3')}<h1><button data-do="name">${esc(state.name)}${icon('pencil-simple')}</button></h1>${progress(state.points, 'light')}<p>${nextPrize(L.level)}</p></header>
    <div class="body cols">
    <section class="b-av"><h2>Avatar</h2><div class="avs">${AVATARS.map(a => { const ok = a.level <= L.level; return `<button data-do="av" data-v="${a.id}" ${ok ? '' : 'disabled'} aria-pressed="${a.id === state.avatar}" aria-label="${a.name}${ok ? '' : `, se abre en el nivel ${a.level}`}">${img('avatar:' + a.id, 192)}${ok ? '' : `<small>${icon('lock')}${a.level}</small>`}</button>`; }).join('')}</div></section>
    <section class="b-sh"><h2>Mi repisa</h2><div class="shelf">${shelf(0)}${shelf(1)}</div><p class="info">${next ? `Próximo trofeo: ${next.name}, en el nivel ${next.level}.` : 'Tienes todos los trofeos.'}</p></section>
    <section class="b-st"><h2>Estadísticas</h2><dl class="nums"><div><dt>Puntos</dt><dd>${num(state.points)}</dd></div><div><dt>Partidas</dt><dd>${num(sum('rounds'))}</dd></div><div><dt>Días seguidos</dt><dd>${dayStreak()}</dd></div><div><dt>Mejor racha</dt><dd>${state.bestStreak}</dd></div><div><dt>Retos ganados</dt><dd>${state.count.wins}</dd></div><div><dt>Tiempo jugado</dt><dd>${Math.round(state.ms / 60000)} min</dd></div></dl>
      <h3>Puntos en los últimos 7 días</h3><div class="week">${days.map((d, i) => `<div class="${i === 6 ? 'on' : ''}"><span>${d.pts || ''}</span><i style="height:${(d.pts / max) * 100}%"></i><small>${i === 6 ? 'Hoy' : d.d.toLocaleDateString('es', { weekday: 'short' })}</small></div>`).join('')}</div>
      <h3>Aciertos por juego</h3><ul class="acc">${gs.map(([k, g]) => { const p = k === 'sudoku' ? null : g.answered ? Math.round((g.correct / g.answered) * 100) : 0; return `<li><b>${GAMES[k].name}</b><span>${k === 'sudoku' ? `${state.count.sudoku} resueltos, nivel ${state.sudokuLevel}` : g.answered ? `${p} % de ${num(g.answered)}` : 'Sin jugar'}</span><i class="k-${k}"><u style="width:${p ?? ((state.sudokuLevel - 1) / (SUDOKU_TIERS - 1)) * 100}%"></u></i></li>`; }).join('')}</ul></section>
    <section class="b-ac"><h2>Logros <small>${got} de ${ACHIEVEMENTS.length}</small></h2><ul class="achs">${ACHIEVEMENTS.map(a => { const ok = state.ach[a.id], n = Math.min(a.goal, a.now()); return `<li class="${ok ? 'ok' : ''}">${img('logro:' + a.id, 192)}<b>${a.name}</b><small>${a.desc}</small>${ok ? '' : `<em>${n} / ${a.goal}</em>`}</li>`; }).join('')}</ul></section>
    <section class="b-set"><button class="set" data-do="snd" aria-pressed="${state.sound}">${icon(state.sound ? 'speaker-high' : 'speaker-slash')}Sonido ${state.sound ? 'activado' : 'desactivado'}</button>${inClaude || matchMedia('(display-mode: standalone)').matches ? '' : `<button class="set" data-do="install">${icon('download-simple')}Instalar la app</button>`}</section></div></section>`,
  { av: v => { state.avatar = v; save(); sync(); sound('tap'); profile(true); }, name: () => rename(() => profile(true)), slot: v => pickTrophy(+v), snd: () => { state.sound = !state.sound; save(); sound('tap'); profile(true); }, install });
  if (y) scrollTo(0, y);
}
async function install() {
  if (installEvt) { installEvt.prompt(); await installEvt.userChoice; installEvt = null; return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1);
  sheet(`<div class="pad20 ask2"><h2>Instalar playbit</h2><p>${ios ? 'En Safari, toca Compartir y luego “Añadir a pantalla de inicio”.' : 'Abre el menú del navegador y elige “Instalar aplicación” o “Añadir a pantalla de inicio”.'}</p></div>`, {}, { label: 'Instalar' });
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });

/* ---------- arranque ---------- */
let booted = false;
const again = async () => { if (net.kind === 'local') { net = await connect(); } if (net.kind !== 'local') { await sync(); refreshInbox(); } };
addEventListener('online', again);
document.addEventListener('visibilitychange', () => { if (!document.hidden && booted) again(); });
document.fonts?.load('800 40px Figtree').catch(() => {}).finally(() => { if (location.hash === '#jugar') history.replaceState(null, '', '#inicio'); route(); });
connect().then(async n => {
  net = n; booted = true;
  if (net.load) { try { if (adopt(await net.load()) && current === 'inicio') route(); } catch { /* se queda lo local */ } }
  if (['ranking', 'retos', 'reto'].includes(current)) route();
  if (net.kind !== 'local') { if (state.queue.length || net.kind === 'artifact') await sync(); refreshInbox(); }
});
if ('serviceWorker' in navigator && !inClaude && isSecureContext) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
