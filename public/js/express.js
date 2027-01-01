// Sabelotodo: juego de mesa con tablero 3D, dado y preguntas para 2 a 6 jugadores en el mismo dispositivo, o en solitario para un reto.
import * as T from '../vendor/three-2.js';
import { guard, rest } from './stage.js';
import { rng, levelOf, newSeed } from './core.js';
import { THEMES, MAPS, mapsFor, makeTrack, themesOf, LENGTHS, LEVELS, MAX_PLAYERS, PRIZE, WIN, makeSquares, makeGame, move, close, standings, question, botHits, skin, tints, DUEL_SECS, duelDie, duelMark } from './board.js';
import { LANDS, makeScene, makeDie, makeToken, FACE, COLORS, HALF } from './boardscene.js';
import { makeSparks, rand } from './sparks.js';
import { loadFlag, countdown, timeHtml, paintTime } from './play.js';
import { state, seenIn, markSeen } from './store.js';
import { AVATARS } from './models.js';
import { $, $$, esc, icon, img, mount, sheet, toast, sound, calm, burst } from './ui.js';

/* ---------- mesa guardada en el dispositivo (los nombres de los invitados no salen de aquí) ---------- */
const KEY = 'playbit:mesa'; let table = {};
try { table = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* sin almacenamiento */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(table)); } catch { /* sin almacenamiento */ } };
const NAMES = ['Robi', 'Tuerca', 'Chispa', 'Pixel', 'Bitia'];
const open = () => AVATARS.filter(a => a.level <= levelOf(state.points)).map(a => a.id);

/** Dibujo pequeño del recorrido de un mapa. */
const sketches = {}; export const sketch = k => (sketches[k] ||= (() => { const t = makeTrack(k), p = Array.from({ length: 90 }, (_, i) => { const a = t.at((t.L * i) / 89); return `${a.x.toFixed(1)},${a.z.toFixed(1)}`; }), [ax, ay] = p[0].split(','), [bx, by] = p[89].split(','); return `<svg viewBox="-21 -14.5 42 29" aria-hidden="true"><rect x="-21" y="-14.5" width="42" height="29" fill="${LANDS[k].base}"/><polyline points="${p.join(' ')}" fill="none" stroke="#1b2745" stroke-width="3.4" stroke-linejoin="round"/><polyline points="${p.join(' ')}" fill="none" stroke="#fff8e6" stroke-width="2" stroke-linejoin="round"/><circle cx="${ax}" cy="${ay}" r="2.3" fill="#17914d" stroke="#fff" stroke-width=".7"/><circle cx="${bx}" cy="${by}" r="2.3" fill="#ffb514" stroke="#1b2745" stroke-width=".7"/></svg>`; })());

/** Portada: quién juega, con qué avatar y dificultad, y cuánto dura. */
export function lobby(el, { back, play }) {
  const list = (table.players ||= [{ me: true, level: 1 }, { name: 'Robi', avatar: 'robot', bot: true, level: 1 }]); table.length = LENGTHS[table.length] ? table.length : 'corta'; table.cats = themesOf(table.cats); table.maps ||= {};
  const mapOf = () => { const l = mapsFor(table.length), m = table.maps[table.length]; return l.includes(m) ? m : l[0]; };
  const me = list.find(p => p.me); me.name = state.name; me.avatar = state.avatar;
  const save = table.save, draw = () => {
    const t = tints(list.map(p => p.avatar)); keep();
    mount(el, `<section class="page levels lobby k-board"><header><button class="round" data-do="back" aria-label="Volver al inicio">${icon('arrow-left')}</button><div><h1>Sabelotodo</h1><p>Tira el dado, responde y llega a la meta</p></div><canvas class="hd3" data-live="card-board" data-o='{"zoom":1.1,"sway":0.4}' aria-hidden="true"></canvas></header>
      ${save ? `<button class="resume" data-do="resume">${icon('play')}<span><b>Continuar la partida</b><small>${save.players.map(p => esc(p.name)).join(', ')}</small></span></button>` : ''}
      <div class="pickh"><h2>Jugadores</h2><button data-do="every">Dificultad para todos</button></div><ul class="crew">${list.map((p, i) => `<li style="--p:${COLORS[i]}"><button class="face" data-do="face" data-v="${i}" ${p.me ? 'disabled' : ''} aria-label="${p.me ? 'Tu avatar' : 'Cambiar avatar'}">${img(skin({ avatar: p.avatar, tint: t[i] }), 160)}</button>
        <div>${p.me ? `<b>${esc(p.name)}</b><small>Tú</small>` : `<input data-i="${i}" maxlength="12" value="${esc(p.name)}" aria-label="Nombre del jugador ${i + 1}" autocomplete="off">${p.bot ? '<small>Juega la app</small>' : ''}`}</div>
        <button class="lvp" data-do="level" data-v="${i}" aria-label="Preguntas: ${LEVELS[p.level - 1]}. Cambiar">${LEVELS[p.level - 1]}${icon('caret-right')}</button>${p.me ? '' : `<button class="round" data-do="drop" data-v="${i}" aria-label="Quitar a ${esc(p.name)}" ${list.length < 3 ? 'disabled' : ''}>${icon('x')}</button>`}</li>`).join('')}</ul>
      ${list.length < MAX_PLAYERS ? `<div class="add"><button data-do="add">${icon('user-plus')}Jugador</button><button data-do="bot">${icon('robot')}Robot</button></div>` : ''}
      <h2>Duración</h2><div class="seg" role="group" aria-label="Duración">${Object.entries(LENGTHS).map(([k, [n, c]]) => `<button data-do="len" data-v="${k}" aria-pressed="${k === table.length}"><b>${n}</b><small>${c} casillas</small></button>`).join('')}</div>
      <h2>Mapa</h2><div class="maps" role="group" aria-label="Mapa">${mapsFor(table.length).map(k => `<button data-do="map" data-v="${k}" aria-pressed="${k === mapOf()}">${sketch(k)}<b>${MAPS[k][0]}</b></button>`).join('')}</div>
      <div class="pickh"><h2>Temas</h2>${table.cats.length < 8 ? '<button data-do="all">Activar todos</button>' : '<small>Toca uno para quitarlo</small>'}</div><div class="cats" role="group" aria-label="Temas">${Object.entries(THEMES).map(([k, [n, i, c]]) => `<button data-do="cat" data-v="${k}" aria-pressed="${table.cats.includes(k)}"><i style="--k:${c}">${icon(i)}${table.cats.includes(k) ? `<u>${icon('check')}</u>` : ''}</i>${n}</button>`).join('')}</div>
      <button class="btn wide" data-do="play">${icon('dice-five')}Empezar</button></section>`, acts);
    $$('.crew input', el).forEach(f => { f.oninput = () => { list[+f.dataset.i].name = f.value.replace(/\s+/g, ' ').trimStart(); keep(); }; f.onkeydown = e => { if (e.key === 'Enter') f.blur(); }; });
  };
  const add = bot => { const free = open().filter(a => !list.some(p => p.avatar === a)); list.push({ name: bot ? NAMES.find(n => !list.some(p => p.name === n)) || 'Robot' : `Jugador ${list.length + 1}`, avatar: free[0] || 'zorro', bot, level: 1 }); sound('go'); draw(); };
  /** Dificultad: se marca para quién (todos o algunos) y, al tocar un nivel, se aplica a los marcados. */
  const levels = (start, from) => {
    const t = tints(list.map(p => p.avatar)), on = new Set(start), nm = (p, i) => esc(p.name.trim() || `Jugador ${i + 1}`);
    const html = () => {
      const all = on.size === list.length, now = [...new Set([...on].map(i => list[i].level))];
      const row = (a, b) => LEVELS.slice(a, b).map((n, i) => `<button data-do="lv" data-v="${a + i + 1}" aria-pressed="${now.length === 1 && now[0] === a + i + 1}"><b>${n}</b></button>`).join('');
      return `<div class="pad20 lvs"><h2>Dificultad</h2><div class="whoh"><h3>¿Para quién?</h3><button data-do="wall" aria-pressed="${all}">${all ? icon('check') : ''}Todos</button></div>
        <div class="who" role="group" aria-label="Para quién">${list.map((p, i) => `<button data-do="who" data-v="${i}" aria-pressed="${on.has(i)}">${img(skin({ avatar: p.avatar, tint: t[i] }), 96)}<span><b>${nm(p, i)}</b><small>${LEVELS[p.level - 1]}</small></span>${on.has(i) ? `<u>${icon('check')}</u>` : ''}</button>`).join('')}</div>
        <h3>Para toda la familia</h3><div class="lvg">${row(0, 3)}</div><h3>Para adultos</h3><div class="lvg">${row(3, 6)}</div><p class="info">Cada acierto vale ${PRIZE} puntos en cualquier nivel.</p></div>`;
    };
    const again = q => { s.set(html()); $(q, s.el).focus({ preventScroll: true }); };
    const s = sheet(html(), {
      who: i => { if (on.has(+i) && on.size < 2) { sound('no'); return toast('Deja al menos un jugador'); } on.has(+i) ? on.delete(+i) : on.add(+i); again(`[data-do=who][data-v="${i}"]`); },
      wall: () => { list.forEach((_, i) => on.add(i)); again('[data-do=wall]'); },
      lv: n => { on.forEach(i => { list[i].level = +n; }); s.close(); draw(); $(from, el).focus({ preventScroll: true }); toast(`${LEVELS[n - 1]} para ${on.size === list.length ? 'todos' : on.size > 1 ? `${on.size} jugadores` : nm(list[[...on][0]], [...on][0])}`); },
    }, { label: 'Dificultad de las preguntas' });
  };
  const acts = {
    back, add: () => add(false), bot: () => add(true), drop: v => { list.splice(+v, 1); draw(); }, level: v => levels([+v], `[data-do=level][data-v="${v}"]`), every: () => levels(list.map((_, i) => i), '[data-do=every]'),
    all: () => { table.cats = themesOf(); draw(); },
    cat: k => { const on = table.cats.includes(k); if (on && table.cats.length < 2) { sound('no'); return toast('Deja al menos un tema activo'); } table.cats = themesOf(on ? table.cats.filter(c => c !== k) : [...table.cats, k]); draw(); $(`[data-do=cat][data-v="${k}"]`, el).focus({ preventScroll: true }); },
    len: v => { table.length = v; draw(); }, map: v => { table.maps[table.length] = v; draw(); $(`[data-do=map][data-v="${v}"]`, el).focus({ preventScroll: true }); },
    face: v => { const p = list[+v], ok = open(); const s = sheet(`<div class="pad20"><h2>Avatar de ${esc(p.name)}</h2><div class="avs">${AVATARS.filter(a => ok.includes(a.id)).map(a => `<button data-do="av" data-v="${a.id}" aria-pressed="${a.id === p.avatar}" aria-label="${a.name}">${img('avatar:' + a.id, 192)}</button>`).join('')}</div><p class="info">Si dos jugadores eligen el mismo, uno sale de otro color.</p></div>`, { av: a => { p.avatar = a; s.close(); draw(); } }, { label: 'Elegir avatar' }); },
    resume: () => { sound('go'); play(save); },
    play: () => { list.forEach((p, i) => { p.name = p.name.trim() || `Jugador ${i + 1}`; }); keep(); sound('go'); play(makeGame(list.map(({ name, avatar, bot, me: mine, level }) => ({ name, avatar, bot: !!bot, me: !!mine, level })), table.length, table.cats, mapOf())); },
  };
  draw();
}

/* ---------- partida ---------- */
export function playBoard({ el, game: G, onQuit, onEnd, onScore, again, home }) {
  const D = G.duel, told = []; // reto: turnos contados, mismos dados y preguntas para todos, y reloj en cada pregunta
  const squares = makeSquares(LENGTHS[G.length][1], G.cats), last = squares.length - 1, dice = rng(newSeed()), P = G.players, asked = []; let spent = G.ms || 0;
  mount(el, `<section class="game g-drive g-board"><canvas class="road" role="img" aria-label="Tablero de Sabelotodo"></canvas><div class="tagsx" aria-hidden="true"></div>
    <header class="bar"><button class="round" data-do="quit" aria-label="Salir">${icon('x')}</button><ol class="train">${P.map((p, i) => `<li style="--p:${COLORS[i]}" aria-label="${esc(p.name)}">${img(skin(p), 128)}<b>0</b></li>`).join('')}</ol><button class="round" data-do="map" aria-label="Ver todo el tablero" aria-pressed="false">${icon('map-trifold')}</button></header>
    <div class="pops" aria-live="polite"></div><p class="how out"></p><div class="dock"></div></section>`, { quit: () => onQuit(), map: (_, b) => { wide = !wide; b.setAttribute('aria-pressed', wide); } });
  const cv = $('.road', el), dock = $('.dock', el), pops = $('.pops', el), tagBox = $('.tagsx', el); let wide = false, gl;
  try { gl = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch { $('.how', el).textContent = 'Este juego necesita gráficos 3D y tu navegador no los tiene activados.'; $('.how', el).classList.remove('out'); return () => {}; }
  const gone = guard(cv, $('.how', el), () => { if (!dead) home(); }), touch = matchMedia('(pointer: coarse)').matches; let dpr = Math.min(devicePixelRatio || 1, touch ? 1.75 : 2);
  gl.outputColorSpace = T.SRGBColorSpace; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, 1, 200); scene.background = new T.Color((LANDS[G.map] || LANDS.mundo).sky);
  const sun = new T.DirectionalLight('#fff1d6', 2.7); sun.castShadow = true; sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 21, bottom: -21, near: 1, far: 90 });
  const world = makeScene(squares, G.map), die = makeDie(), fx = makeSparks(scene, { fires: 150, scraps: 70, fumes: 60, floor: 0.1 });
  scene.add(new T.HemisphereLight('#eef7ff', '#8fa37a', 1.75), sun, sun.target, world.all, die);

  /* fichas y nombres */
  const men = P.map((p, i) => { const m = makeToken(skin(p), i); scene.add(m); m.jump = 0; m.spinY = 0; m.lean = 0; m.sq = 1; m.at = p.pos; m.free = true; const t = document.createElement('b'); t.textContent = p.name; t.style.setProperty('--p', COLORS[i]); tagBox.append(t); m.tag = t; return m; });
  const spot = (i, pos) => { // hueco de la ficha i en una casilla que quizá comparte
    const with_ = men.map((m, k) => k).filter(k => men[k].at === pos && (men[k].free || k === i)), n = with_.length, k = with_.indexOf(i), s = world.spots[pos], v = world.mid(pos), len = s.b - s.a, a = world.track.at(s.s);
    if (n > 1) { const q = n === 2 ? [k * 2 - 1, 0] : [((k % 2) * 2 - 1), n < 5 ? (k >> 1) * 1.5 - 0.75 : (k >> 1) - 1], along = Math.min(len * 0.3, 1.15), c = n === 2 && len < 3.4 ? [0, q[0] * 0.75] : [q[0] * along, q[1] * 0.75]; v.x += a.dx * c[0] - a.dz * c[1]; v.z += a.dz * c[0] + a.dx * c[1]; }
    return { v, k: n < 2 ? 1 : n < 3 ? 0.84 : n < 5 ? 0.7 : 0.6 };
  };

  /* cámara: sigue a la ficha del turno o enseña el tablero entero; en vertical el tablero se mira de lado para que quepa */
  let W = 0, H = 0, yaw = 9, D0 = 60, land = false; const eye = { x: 0, z: 0, y: 0, d: 60, tilt: 0.95, sx: 0, sy: 0, spin: 0 };
  function size() {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; W = w; H = h; gl.setPixelRatio(dpr); gl.setSize(w, h, false); cam.aspect = w / h; land = w > h;
    const y = land ? 0 : -Math.PI / 2; if (y !== yaw) { yaw = y; world.face(yaw); sun.position.set(...(land ? [-14, 34, 12] : [-14, 34, -10])); }
    const [a, b] = land ? HALF : [HALF[1], HALF[0]], tan = Math.tan((17 * Math.PI) / 180), room = land ? 1 : 0.8; D0 = Math.max((a * 1.04) / (tan * cam.aspect), (b * 0.98) / (tan * room)) + b * 0.42;
  }
  let tall = 0; const ro = new ResizeObserver(() => { tall = dock.offsetHeight; size(); }); ro.observe(cv); ro.observe(dock); size(); eye.d = D0;
  let focus = 'wide', panel = false; const now = new T.Vector3();
  function look(dt) {
    const big = wide || focus === 'wide', m = focus === 'wide' ? null : men[focus], k = calm() ? 1 : 1 - Math.exp(-dt * 3.2), near = Math.min(D0, land ? (H < 501 ? 22 : 26) : 28) * (won ? 0.8 : 1);
    if (big || !m) now.set(0, 0, 0); else now.copy(m.position); if (won) now.y += 2.1; const d = big ? D0 : near, tilt = big ? 1.12 : won ? 0.6 : 0.92;
    const sy = panel ? (land ? 0 : Math.max(0, tall / 2 / H - 0.045)) : big ? 0.03 : 0.04, sx = panel && land ? 0.22 : 0;
    for (const [q, v] of [['x', now.x], ['y', now.y], ['z', now.z], ['d', d], ['tilt', tilt], ['sx', sx], ['sy', sy]]) eye[q] += (v - eye[q]) * k;
    if (won && !calm()) eye.spin = Math.sin((eye.turn = (eye.turn || 0) + dt) * 0.45) * 0.42; const a = yaw + eye.spin, c = Math.cos(eye.tilt);
    cam.position.set(eye.x + Math.sin(a) * c * eye.d, eye.y + Math.sin(eye.tilt) * eye.d, eye.z + Math.cos(a) * c * eye.d); cam.lookAt(eye.x, eye.y + 0.8, eye.z); cam.setViewOffset(W, H, eye.sx * W, eye.sy * H, W, H); cam.updateMatrixWorld();
  }

  /* animaciones encadenadas: se paran solas si el juego está en pausa */
  const tweens = new Set(), tween = (ms, f) => new Promise(done => tweens.add({ t: 0, ms: Math.max(1, ms), f, done })), wait = ms => tween(ms, () => {}), out = k => 1 - (1 - k) ** 3;
  let dead = false, raf = 0, prev = 0, clock = 0, won = false, busy = null;
  function step(dt) {
    clock += dt; spent += dt * 1000;
    for (const w of [...tweens]) { w.t += dt * 1000; const k = Math.min(1, w.t / w.ms); w.f(k); if (k === 1) { tweens.delete(w); w.done(); } }
    men.forEach((m, i) => {
      if (m.free) { const { v, k } = spot(i, m.at), q = Math.min(1, dt * 9); m.position.lerp(v, q); m.big = (m.big || 1) + ((G.turn === i ? Math.max(k, 0.84) : k) - (m.big || 1)) * q; }
      const on = G.turn === i && !won, quiet = calm() ? 0 : 1, breathe = Math.sin(clock * 3 + i * 1.7) * 0.025 * quiet, cheer = won && m.party && G.turn !== i ? Math.abs(Math.sin(clock * 5 + i)) * 0.5 * quiet : 0;
      m.scale.setScalar((m.big || 1) * (m.grow || 1)); m.body.position.y = m.jump + cheer + (on && m.free ? Math.abs(Math.sin(clock * 3.2)) * 0.16 * quiet : 0); m.body.scale.set(1 / Math.sqrt(m.sq + breathe), m.sq + breathe, 1 / Math.sqrt(m.sq + breathe)); m.body.rotation.set(0, m.spinY, m.lean + Math.sin(clock * 1.6 + i) * 0.03 * quiet);
      m.rotation.y = yaw + eye.spin; m.halo.visible = on; if (on) { const p = (clock * 0.8) % 1; m.halo.scale.setScalar(1 + p * 0.35 * quiet); m.halo.material.opacity = quiet ? 1 - p : 1; }
    });
    world.live(clock); if (Math.random() < dt * 2.2 && !calm()) { const c = world.loco.position, r = world.loco.rotation.y; fx.puff({ x: c.x + Math.cos(r) * 1.1, y: 3.1, z: c.z - Math.sin(r) * 1.1, vy: 1.6, vx: -0.6, life: 1.6, size: 0.45, g: -0.3 }); }
    if (won && !calm() && Math.random() < dt * 5) firework(); fx.step(dt, 0); look(dt); labels();
  }
  const firework = () => { const c = men[G.turn].position, x = c.x + rand(-7, 7), z = c.z + rand(-6, 4), y = rand(3.5, 7), col = ['#ffd23f', '#ff4f7b', '#57e0ff', '#7dff8a', '#c59bff'][Math.floor(rand(0, 5))]; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, s = rand(3, 5); fx.flame({ x, y, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1, vz: rand(-1, 1), life: rand(0.6, 1), size: 0.22, c: col, g: 4 }); } if (Math.random() < 0.4) sound('pew'); };
  const V = new T.Vector3();
  function labels() { // el nombre va siempre encima del avatar; si dos se pisan, uno sube
    const l = men.map((m, i) => { V.set(m.position.x, m.position.y + (2.75 + m.jump * 0.8) * m.scale.x, m.position.z).project(cam); return { m, i, x: (V.x * 0.5 + 0.5) * W, y: (0.5 - V.y * 0.5) * H, w: (m.wide ||= m.tag.offsetWidth) }; }).sort((a, b) => b.y - a.y), put = [];
    for (const o of l) { let moved = true; while (moved) { moved = false; for (const q of put) if (Math.abs(o.x - q.x) < (o.w + q.w) / 2 && Math.abs(o.y - q.y) < 22) { o.y = q.y - 22.5; moved = true; } } put.push(o); o.m.tag.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px) translate(-50%,-100%)`; o.m.tag.classList.toggle('on', o.i === G.turn); }
  }
  const say = (text, cls) => { const b = document.createElement('b'); b.className = cls; b.textContent = text; b.style.left = '50%'; b.style.top = land ? '32%' : '27%'; pops.append(b); setTimeout(() => b.remove(), 1300); };
  const board = () => $$('.train li', el).forEach((li, i) => { li.classList.toggle('on', i === G.turn); li.lastElementChild.innerHTML = P[i].pos >= last ? icon('trophy') : P[i].pos; });

  /* movimiento: salta casilla a casilla siguiendo la vía, también por debajo de los puentes */
  async function walk(i, to) {
    const m = men[i], dir = Math.sign(to - m.at); m.free = false;
    while (m.at !== to) {
      const a = world.spots[m.at].s, b = world.spots[m.at + dir].s, from = m.position.clone(), w0 = m.at, end = spot(i, m.at + dir).v, low = [...world.track.under].some(u => u > Math.min(a, b) && u < Math.max(a, b)); m.at += dir;
      await tween((low ? 420 : 250) + Math.min(120, Math.abs(b - a) * 14), k => {
        const p = world.track.at(a + (b - a) * k), s = world.mid(w0), e0 = Math.max(0, 1 - k * 2), e1 = Math.max(0, k * 2 - 1); // de su hueco al centro de la vía y de ahí al hueco nuevo
        m.position.set(p.x + (from.x - s.x) * e0 + (end.x - world.mid(w0 + dir).x) * e1, p.y + 0.32, p.z + (from.z - s.z) * e0 + (end.z - world.mid(w0 + dir).z) * e1);
        m.jump = Math.sin(k * Math.PI) * (low ? 0.05 : 0.95); m.lean = Math.sin(k * Math.PI) * -0.16 * dir; m.sq = low ? 0.6 + Math.abs(k - 0.5) * 0.8 : 1 + Math.sin(k * Math.PI) * 0.16;
      });
      sound('key'); await tween(70, k => { m.sq = 1 - Math.sin(k * Math.PI) * 0.22; });
      if (!calm()) for (let n = 0; n < 3; n++) fx.puff({ x: m.position.x + rand(-0.6, 0.6), y: m.position.y + 0.1, z: m.position.z + rand(-0.4, 0.4), vy: 0.8, life: 0.4, size: 0.22 });
    }
    m.lean = 0; m.jump = 0; m.sq = 1; m.free = true;
  }
  async function throwDie(v) {
    const m = men[G.turn], [fx0, fz0] = FACE[v], a = yaw, side = land ? 3.6 : 2.1, x = m.position.x + Math.cos(a) * side * (land && m.position.x > 12 ? -1 : 1) + Math.sin(a) * 2.4, z = m.position.z - Math.sin(a) * side * (!land && m.position.z > 7 ? -1 : 1) + Math.cos(a) * 2.4, y0 = m.position.y + 0.85; // cae al lado de la ficha, en primer plano
    die.visible = true; die.rotation.y = a + rand(-0.35, 0.35); die.scale.setScalar(1); const s = [rand(9, 13), rand(-12, 12)].map(q => Math.round(q / 6.283) * 6.283); let hits = 0;
    await tween(calm() ? 250 : 1150, k => {
      const e = 1 - out(Math.min(1, k * 1.08)); die.die.rotation.set(fx0 + e * s[0], 0, fz0 + e * s[1]); const b = k < 0.45 ? 1 - (k / 0.45) ** 2 : k < 0.75 ? 0.32 * (1 - ((k - 0.6) / 0.15) ** 2) : k < 0.92 ? 0.09 * (1 - ((k - 0.835) / 0.085) ** 2) : 0;
      die.position.set(x + e * Math.cos(a) * 5, y0 + b * 7, z - e * Math.sin(a) * 5); const h = k > 0.92 ? 3 : k > 0.75 ? 2 : k > 0.45 ? 1 : 0; if (h > hits) { hits = h; sound('tick'); }
    });
    say(String(v), 'num'); sound('go'); await tween(520, k => die.scale.setScalar(1 + Math.sin(Math.min(1, k * 2) * Math.PI) * 0.16));
  }
  const hideDie = () => tween(220, k => { die.scale.setScalar(Math.max(0.01, 1 - k)); if (k === 1) die.visible = false; });

  /* paneles */
  const clk = D && countdown({ paused: () => false, onTick: (l, t) => $('.clockbar', dock) && paintTime(dock, l, t, x => String(Math.ceil(x / 1000))), onEnd: () => busy?.(-1) });
  const score = (used, pos = P[0].pos) => ({ score: duelMark(G.length, pos, used), correct: P[0].ok, total: Math.max(1, P[0].asked), ms: Math.round(clk.spent) });
  const press = () => new Promise(r => { busy = r; }), acts = { roll: () => busy?.(), pick: v => busy?.(+v), next: () => busy?.(), again: () => again(), home: () => home() };
  function setDock(html, cls = '') { dock.className = 'dock ' + cls; mount(dock, html, acts); panel = cls === 'quiz' || cls === 'fin'; }
  async function ask(p, sq) {
    const goal = sq.type === 'goal', r = D ? rng(`${D.seed}:pregunta:${G.round}:${goal ? 'meta' : sq.cat}`) : dice, cat = goal ? r.pick(themesOf(G.cats)) : sq.cat, [name, ic, color] = THEMES[cat], q = question(cat, p.level, D ? told : seenIn('board'), r), good = q.options.indexOf(q.answer);
    told.push(q.key); markSeen('board', [q.key]); sound('whoosh');
    setDock(`<div class="qcard" style="--q:${color}"><header>${icon(ic)}<div><b>${goal ? 'Pregunta final' : name}</b><small>${goal ? `${name}. Si aciertas, ganas` : `Pregunta para ${esc(p.name)}`}</small></div>${img(skin(p), 128)}</header>${D ? timeHtml : ''}${q.flag ? '<div class="fl"></div>' : ''}<h2>${esc(q.q)}</h2><div class="opts${q.flags ? ' flg' : ''}">${q.options.map((o, i) => `<button class="opt" data-do="pick" data-v="${i}" ${p.bot ? 'disabled' : ''}><kbd>${'ABCD'[i]}</kbd>${q.flags ? '' : esc(o)}</button>`).join('')}</div><footer aria-live="polite">${p.bot ? `<p>${esc(p.name)} está pensando</p>` : ''}</footer></div>`, 'quiz');
    if (q.flags) q.options.forEach((c, i) => loadFlag(c).then(m => { m.alt = ''; $$('.opt', dock)[i]?.append(m); }).catch(() => {}));
    if (q.flag) loadFlag(q.flag).then(i => { i.alt = ''; $('.fl', dock)?.append(i); }).catch(() => {});
    $('.opt:not(:disabled)', dock)?.focus({ preventScroll: true });
    let pick; if (p.bot) { await wait(1700); pick = botHits(p.level, dice) ? good : dice.pick([0, 1, 2, 3].filter(i => i !== good)); } else { clk?.start(DUEL_SECS); pick = await press(); clk?.stop(); }
    if (dead) return; const ok = pick === good, right = q.flags ? `la ${'ABCD'[good]}` : `“${esc(q.answer)}”`, btn = $$('.opt', dock); btn.forEach(b => { b.disabled = true; }); btn[pick]?.classList.add(ok ? 'ok' : 'no'); btn[good].classList.add('ok'); sound(ok ? 'ok' : 'no'); asked.push({ me: p.me, ok, diff: p.level, mode: 'choice' });
    const note = goal ? (ok ? '¡Llegaste a la meta!' : `Era ${right}. Vuelves a la casilla ${p.pos}`) : ok ? '¡Correcto! Te quedas en la casilla' : `Era ${right}. Vuelves ${p.pos ? `a la casilla ${p.pos}` : 'a la salida'}`;
    $('footer', dock).innerHTML = `<p class="${ok ? 'yes' : 'nope'}">${pick < 0 ? 'Se acabó el tiempo. ' : ''}${note}</p>${p.bot ? '' : `<button class="btn wide" data-do="next">${goal && ok ? '¡A celebrar!' : 'Seguir'}</button>`}`; if (ok) burst($('.qcard', dock), { n: 26, y: 0.2 });
    if (p.bot) await wait(1900); else { $('footer .btn', dock).focus({ preventScroll: true }); await press(); }
    return ok;
  }
  async function turn() {
    const i = G.turn, p = P[i], m = men[i]; board(); focus = i; m.wide = 0; if (!D) { table.save = { ...G, ms: spent }; keep(); }
    if (p.bot) { setDock(`<div class="now">${img(skin(p), 128)}<p><b>${esc(p.name)}</b><small>Le toca a la app</small></p></div>`); await wait(1100); }
    else { setDock(`<div class="now">${img(skin(p), 128)}<p><b>${esc(p.name)}</b><small>${D ? `Turno ${G.round} de ${D.turns}` : p.me && P.filter(x => !x.bot).length < 2 ? 'Es tu turno' : 'Te toca tirar'}</small></p></div><button class="btn" data-do="roll">${icon('dice-five')}Tirar el dado</button>`); $('.btn', dock).focus({ preventScroll: true }); await press(); }
    if (dead) return; wide = false; $('[data-do=map]', el).setAttribute('aria-pressed', false); setDock(''); const rolled = D ? duelDie(D.seed, G.round) : dice.int(1, 6), nth = G.round; await throwDie(rolled); if (dead) return;
    const mv = move(G, squares, rolled); hideDie(); await walk(i, mv.to); if (dead) return; let ok = false;
    if (mv.then !== null) {
      const up = mv.then > mv.to, n = Math.abs(mv.then - mv.to); say(up ? `¡Avanzas ${n}!` : `Retrocedes ${n}`, up ? 'good' : 'bad'); sound(up ? 'power' : 'skid'); await tween(600, k => { m.spinY = up ? out(k) * 6.283 : Math.sin(k * 25) * 0.4 * (1 - k); m.jump = up ? Math.sin(k * Math.PI) * 0.8 : 0; }); m.spinY = 0; await walk(i, mv.then);
    } else { ok = await ask(p, mv.square); if (dead) return; }
    const res = close(G, mv, ok); if (D) onScore(score(nth, res.won ? last : p.pos));
    if (res.won) return finale(i, nth);
    if (mv.then === null) {
      setDock(''); if (ok) { sound('star'); await tween(800, k => { m.jump = Math.abs(Math.sin(k * Math.PI * 2)) * 1.3 * (1 - k * 0.4); m.spinY = out(k) * 6.283 * 2; }); } else { await tween(650, k => { m.spinY = Math.sin(k * 22) * 0.6 * (1 - k); m.sq = 1 - Math.sin(k * Math.PI) * 0.25; }); await walk(i, mv.from); }
      m.spinY = 0; m.jump = 0; m.sq = 1;
    }
    board(); await wait(250); if (dead) return; if (D && nth >= D.turns) return stop(nth); turn();
  }
  /** Fin de un reto: guarda la marca y enseña el resumen. */
  function closeDuel(used, hit) {
    const p = P[0], s = score(used), pts = p.ok * PRIZE + (hit ? WIN : 0), gain = onEnd({ points: pts, correct: s.correct, total: s.total, ms: s.ms, log: asked, done: false, won: hit });
    setDock(`<div class="qcard fin"><h1>${hit ? '¡Llegaste a la meta!' : 'Fin de los turnos'}</h1><p class="got">${hit ? `Lo lograste en <b>${used}</b> de ${D.turns} turnos` : p.pos ? `Llegaste a la casilla <b>${p.pos}</b> de ${last - 1}` : 'Te quedaste en la salida'}</p><p class="got">${p.ok} de ${p.asked} aciertos, sumaste <b>+${gain}</b> puntos</p><div class="two"><button class="btn" data-do="again">Ver el reto</button><button class="btn soft" data-do="home">${icon('house')}Inicio</button></div></div>`, 'fin');
    $('.btn', dock).focus({ preventScroll: true });
  }
  async function stop(used) { const m = men[0]; sound('win'); say('¡Fin!', 'good'); await tween(900, k => { m.spinY = out(k) * 6.283; m.jump = Math.sin(k * Math.PI); }); m.spinY = 0; m.jump = 0; if (!dead) closeDuel(used, false); }
  async function finale(i, used) { // el ganador crece, gira y salta bajo los fuegos artificiales mientras los demás lo celebran
    const m = men[i], p = P[i]; won = true; $('.g-board', el).classList.add('party3'); if (!D) { table.save = null; keep(); } board(); setDock(''); m.free = false; sound('level'); say(`¡Gana ${p.name}!`, 'good win'); burst($('.g-board', el), { n: 70, y: 0.35, power: 1.3 }); burst($('.g-board', el), { n: 40, x: 0.2, y: 0.4, delay: 500 }); burst($('.g-board', el), { n: 40, x: 0.8, y: 0.4, delay: 800 });
    const line = (ms, n) => tween(ms, k => { const j = (k * n) % 1; m.jump = Math.sin(j * Math.PI) * 1.2; m.spinY = out(j) * 6.283; m.sq = 1 + Math.sin(j * Math.PI) * 0.2 - (j > 0.9 ? (j - 0.9) * 2 : 0); m.grow = 1 + (m.party ? 1 : Math.min(1, k * 4)) * 0.4; });
    P.forEach((q, k) => { if (k !== i) { const o = men[k]; o.free = false; const from = o.position.clone(), a = world.track.at(world.track.L - 4.2 - (k % 3) * 1.6), n = k % 2 ? 1.9 : -1.9; tween(1100, t => { o.position.set(from.x + (a.x - a.dz * n - from.x) * out(t), Math.max(0.05, from.y * (1 - t)) + Math.sin(t * Math.PI) * 3, from.z + (a.z + a.dx * n - from.z) * out(t)); }).then(() => { o.party = true; }); } });
    await line(calm() ? 200 : 4200, 5); if (dead) return; m.party = true; const loop = async () => { while (!dead) { await line(calm() ? 60000 : 1000, 1); } };
    if (D) { closeDuel(used, true); loop(); return; }
    const mine = P.find(q => q.me), log = asked.filter(a => a.me), pts = log.reduce((s, a) => s + (a.ok ? PRIZE : 0), 0) + (p.me ? WIN : 0), gain = onEnd({ points: Math.min(900, pts), correct: log.filter(a => a.ok).length, total: log.length, ms: Math.round(spent), log, done: false, won: p.me });
    setDock(`<div class="qcard fin"><h1>¡Gana ${esc(p.name)}!</h1><ol>${standings(G).map(q => `<li><i class="pos n${Math.min(4, q.place)}">${q.place}.º</i>${img(skin(q), 128)}<b>${esc(q.name)}</b><small>${q.ok} de ${q.asked} aciertos</small></li>`).join('')}</ol><p class="got">${esc(mine.name)}, sumaste <b>+${gain}</b> puntos</p><div class="two"><button class="btn" data-do="again">${icon('arrow-counter-clockwise')}Otra partida</button><button class="btn soft" data-do="home">${icon('house')}Inicio</button></div></div>`, 'fin');
    loop();
  }

  let frames = 0, sum = 0, cut = 0;
  function tune(ms) { if (ms > 250) return; sum += ms; if (++frames < 45) return; const avg = sum / frames; frames = sum = 0; if (avg < 34 || cut > 2) return; cut++; if (cut === 2) { sun.castShadow = false; gl.shadowMap.enabled = false; scene.traverse(m => { if (m.material) m.material.needsUpdate = true; }); } else { dpr = cut === 1 ? Math.min(dpr, 1) : 0.75; gl.setPixelRatio(dpr); gl.setSize(W, H, false); } }
  function frame(t) {
    if (dead) return; raf = requestAnimationFrame(frame); const ms = t - prev; prev = t; if (document.hidden || gone() || (!won && $('#layer').childElementCount)) return;
    tune(ms); step(Math.min(0.05, ms / 1000)); gl.render(scene, cam);
  }
  const key = e => { if ($('#layer').childElementCount) return; const k = '1234'.indexOf(e.key) >= 0 ? '1234'.indexOf(e.key) : 'abcd'.indexOf(e.key.toLowerCase()), b = e.key.length === 1 && k >= 0 && $$('.opt', dock)[k]; if (b && !b.disabled) b.click(); else if (e.key === 'Escape') { e.stopPropagation(); onQuit(); } };
  document.addEventListener('keydown', key);
  men.forEach((m, i) => { m.position.copy(spot(i, m.at).v); }); board();
  raf = requestAnimationFrame(t => { prev = t; step(0.001); raf = requestAnimationFrame(frame); });
  (async () => { setDock(`<div class="now"><p><b>${G.round > 1 || G.turn ? '¡Seguimos!' : D ? '¡Al tren!' : '¡Todos al tren!'}</b><small>${D ? `Tienes ${D.turns} turnos para llegar a la meta` : 'Gana quien llegue primero a la meta'}</small></p></div>`); await wait(calm() ? 300 : 2000); if (!dead) { rest(); turn(); } })();
  return () => { dead = true; clk?.end(); cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('keydown', key); fx.dispose(); world.dispose(); men.forEach(m => { m.halo.geometry.dispose(); m.halo.material.dispose(); }); sun.shadow.map?.dispose(); gl.dispose(); gl.forceContextLoss(); };
}
