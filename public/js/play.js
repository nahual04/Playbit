// Pantallas de juego: ronda de 10 preguntas y sudoku.
// Ambas reciben { el, cfg, seed, onScore, onEnd, onQuit } y devuelven una función de limpieza.
import { makeRound, pointsFor, saidCountry, makeSudoku, SIZES, sudokuScore, LIVES, cfgLevel, secondsFor, starsFor, heardCountries, hasLonger, memoryDeck, questionId } from './core.js';
import { seenIn, markSeen } from './store.js';
import { itemOf, memoryScore, memoryStars, memoryCosts } from './kids.js';
import { TRIVIA_CATS } from './trivia.js';
import { $, $$, esc, icon, clock, mount, sound, calm, burst, countUp, img, speak, hush, listening } from './ui.js';
import { live, paint } from './stage.js';
import { waving } from './models.js';
import './pics.js';

/** Juegos de fondo claro, con el texto oscuro. */
export const LIGHT = new Set(['math', 'count', 'shadow', 'soup', 'cross']);
const shell = g => `game g-${g}${LIGHT.has(g) ? ' g-light' : ''}`;
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
let closing = null; // sesión de voz que aún se está cerrando
const micState = async () => { try { return (await navigator.permissions.query({ name: 'microphone' })).state; } catch { return ''; } };
const IPHONE_APP = navigator.standalone === true;
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
// En claude.ai las banderas van juntas en flags.json (scripts/build-demo.js); en el servidor propio, cada una en su archivo
let pack;
export const loadFlag = async code => {
  const k = code.toLowerCase();
  if (!window.claude?.use) return load(`flags/${k}.svg`);
  pack ||= fetch('flags.json').then(r => r.json()).catch(e => { pack = null; throw e; });
  return load(URL.createObjectURL(new Blob([(await pack)[k]], { type: 'image/svg+xml' })));
};

/* Reloj de cuenta atrás: se detiene mientras haya una pausa y avisa en los últimos 5 segundos. */
export function countdown({ paused, onTick, onEnd }) {
  let total = 1, left = 0, on = false, last = performance.now(), warned = 0;
  const step = () => {
    const t = performance.now(), d = t - last; last = t; if (!on || paused()) return 0;
    left = Math.max(0, left - d); api.spent += d; onTick(left, total);
    const s = Math.ceil(left / 1000); if (s <= 5 && s > 0 && s !== warned) { warned = s; sound('tick'); }
    if (!left) { on = false; onEnd(); }
  };
  const id = setInterval(step, 100), api = { spent: 0, start(sec, leftMs = sec * 1000) { last = performance.now(); total = sec * 1000; left = leftMs; warned = 0; on = true; onTick(left, total); }, stop() { step(); on = false; }, end() { on = false; clearInterval(id); } };
  return api;
}
export const heartsHtml = n => `<span class="hearts" role="img" aria-label="${n} ${n === 1 ? 'oportunidad' : 'oportunidades'}">${Array.from({ length: LIVES }, (_, i) => `<i class="${i < n ? '' : 'off'}">${icon(i < n ? 'heart' : 'heart-break')}</i>`).join('')}</span>`;
export const timeHtml = '<div class="clockbar"><div class="tb"><i></i></div><b class="secs" role="timer" aria-label="Tiempo restante"></b></div>';
export const paintTime = (el, left, total, fmt) => { $('.tb i', el).style.transform = `scaleX(${left / total})`; const b = $('.secs', el), t = fmt(left); if (b.textContent !== t) b.textContent = t; $('.clockbar', el).classList.toggle('hot', left <= 5000); };

export function playRound({ el, game, cfg, seed, versus, onScore, onEnd, onQuit }) {
  const qs = makeRound(game, cfg, seed, versus ? [] : seenIn(game)), log = [], lv = cfgLevel(cfg);
  let n = -1, points = 0, lives = LIVES, open = false, dead = false, held = false, stop = () => {}, advance = null, reveal = null, lastSaid = '';
  const correct = () => log.filter(a => a.ok).length;
  mount(el, `<section class="${shell(game)}">
    <header class="bar"><button class="round" data-do="quit" aria-label="Salir del juego">${icon('x')}</button>
      <div class="segs" role="img" aria-label="Progreso">${qs.map(() => '<i></i>').join('')}</div>${heartsHtml(lives)}<span class="tag pts" aria-live="off"><b>0</b> pts</span></header>${timeHtml}
    <div class="stage"></div><div class="fb" aria-live="assertive"></div></section>`, { quit: () => onQuit(), next: () => next() });
  const root = $('.game', el), stage = $('.stage', el), fb = $('.fb', el);
  // En un reto el tiempo no se para nunca (salvo mientras carga la bandera o se pide permiso del micrófono)
  const clk = countdown({ paused: () => held || (!versus && (document.hidden || $('#layer').childElementCount > 0)), onTick: (l, t) => { paintTime(el, l, t, x => String(Math.ceil(x / 1000))); if (api.look) $('.clockbar', el).classList.remove('hot'); }, onEnd: () => { if (api.look) api.look(); else if (open) { api.late?.(); answer(false, { title: '¡Se acabó el tiempo!' }); } } });
  const api = {}; // look: función que termina el rato de mirar, antes de la pregunta
  if (game === 'flags') qs.forEach(q => loadFlag(q.code).catch(() => {})); // precarga

  function answer(ok, extra = {}) {
    if (!open || dead) return; open = false; clk.stop(); stop();
    const q = qs[n], p = ok ? pointsFor(lv, q.mode) : 0;
    points += p; log.push({ ok, diff: q.diff, mode: q.mode, points: p });
    onScore?.({ score: points, correct: correct(), total: qs.length, ms: Math.round(clk.spent) });
    $$('.segs i', el)[n].className = ok ? 'ok' : 'no'; sound(ok ? 'ok' : 'no');
    if (ok) countUp($('.pts b', el), points, { from: points - p, ms: 450 });
    else { lives--; const h = $('.hearts', el); h.outerHTML = heartsHtml(lives); $$('.hearts i', el)[lives].classList.add('gone'); }
    $$('.opt', stage).forEach(o => { o.disabled = true; if ([q.answer].flat().includes(o.dataset.v)) o.classList.add('ok'); });
    root.classList.add(ok ? 'right' : 'wrong');
    const told = q.kind === 'flag' ? `Es la bandera de <b>${esc(q.answer)}</b>` : q.told ? `${q.told} ${q.type === 'forma' ? img(q.answer, 128) : `<b>${esc(q.told2 || q.answer)}</b>`}` : `La respuesta es <b>${esc(q.answer)}</b>`;
    fb.innerHTML = `<button class="card4 ${ok ? 'ok' : 'no'}" data-do="next"><span class="ic">${icon(ok ? 'check' : 'x')}</span><strong>${ok ? ['¡Correcto!', '¡Genial!', '¡Muy bien!'][n % 3] : extra.title || 'Incorrecto'}</strong>
      ${ok ? `<em>+${p}</em>` : ''}${ok && q.kind !== 'flag' ? '' : `<span class="told">${told}</span>`}${!ok && q.why ? `<span class="why">${esc(q.why)}</span>` : ''}${ok ? '' : `<small>${lives ? (lives === 1 ? 'Te queda 1 oportunidad' : `Te quedan ${lives} oportunidades`) : 'Sin oportunidades'}</small>`}<u aria-hidden="true"></u></button>`; paint(fb); reveal?.(); reveal = null;
    const ms = ok ? (q.kind === 'shadow' ? 2000 : 1500) : q.why || q.kind === 'shadow' ? 4200 : 2700; fb.firstElementChild.style.setProperty('--ms', ms + 'ms');
    if (ok) burst(fb, { n: 26, y: 0.5, power: 0.7 });
    advance = setTimeout(next, ms);
  }
  function next() {
    clearTimeout(advance); if (dead || open) return;
    root.classList.remove('right', 'wrong'); fb.innerHTML = ''; reveal = null;
    if (++n >= qs.length || !lives) {
      dead = true; clk.end(); const lost = LIVES - lives, done = lives > 0;
      return onEnd({ points, correct: correct(), total: qs.length, ms: Math.round(clk.spent), log, done, stars: done ? starsFor(lost) : 0 });
    }
    const q = qs[n]; api.drop?.(); if (questionId(q)) markSeen(game, [questionId(q)]);
    $$('.segs i', el).forEach((s, i) => { if (i === n) s.className = 'now'; });
    const show = { flag: { swipe, choice: flagChoice, voice }[q.mode], trivia: choice, math: q.mode === 'write' ? write : choice, count, shadow, series }[q.kind];
    held = false; api.late = api.look = null; open = true;
    stop = show(q) || (() => {});
    if (!calm()) stage.animate([{ opacity: 0, transform: 'translateX(60px) rotate(1.5deg)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1.2,.3,1)' });
    clk.start(q.look || secondsFor(q, lv));
    if (q.told && !q.look) { const t = q.say || q.q; if (t !== lastSaid) speak(lastSaid = t); } // quien aún no lee, lo escucha
  }
  const level = q => `<p class="lv"><span>${esc(q.kind === 'trivia' ? TRIVIA_CATS[q.cat] : { swipe: 'Verdadero o falso', choice: 'Elige la respuesta', voice: 'Con la voz', write: 'Escribe el resultado', mix: 'Mira la sombra' }[q.mode])}</span><span>+${pointsFor(lv, q.mode)}</span></p>`;

  /* bandera 3D ondeando; si no hay WebGL o falla la carga, imagen normal */
  function flag(host, q) {
    host.innerHTML = '<canvas role="img" aria-label="Bandera por adivinar"></canvas>';
    let gone = false; held = true; // el tiempo empieza cuando la bandera se ve
    loadFlag(q.code).then(im => {
      if (gone) return; held = false;
      const w = waving(im); live($('canvas', host), { object: w.group, rot: [0.02, -0.1, 0], sway: 0.12, bob: 0.02, zoom: 1.28, tick: (o, t) => w.wave(t), dispose: () => w.dispose() });
    }).catch(() => { if (gone) return; held = false; host.innerHTML = '<p class="oops">No se pudo cargar la bandera. Revisa tu conexión.</p>'; });
    // si se cambia de pregunta antes de que cargue, no debe tocar la siguiente
    api.drop = () => { gone = true; };
  }

  function options(q, keys = true) {
    const pick = b => {
      if (!open) return; const ok = b.dataset.v === q.answer;
      b.classList.add(ok ? 'ok' : 'no'); answer(ok);
    };
    $$('.opt', stage).forEach(b => (b.onclick = () => pick(b)));
    const key = e => { const b = $$('.opt', stage)[+e.key - 1]; if (b && open) { e.preventDefault(); pick(b); } };
    if (keys) document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }
  const optHtml = q => `<div class="opts">${q.options.map((o, i) => `<button class="opt" data-v="${esc(o)}"><kbd>${i + 1}</kbd><span>${esc(o)}</span></button>`).join('')}</div>`;

  function flagChoice(q) {
    stage.innerHTML = `<div class="top">${level(q)}<h1>¿De qué país es esta bandera?</h1></div><div class="flag"></div>${optHtml(q)}`;
    flag($('.flag', stage), q); return options(q);
  }
  function choice(q) {
    const math = q.kind === 'math';
    stage.innerHTML = `<div class="top">${level(q)}</div><div class="ask"><canvas class="deco" aria-hidden="true"></canvas><h1 class="${math ? 'sum' : ''}">${esc(q.q)}</h1></div>${optHtml(q)}`;
    deco(q); return options(q);
  }
  /* cada pregunta lleva su ilustración: trivia, la suya; mates, la operación contada con objetos */
  const deco = q => live($('.deco', stage), { key: q.kind === 'math' ? 'mate-' + q.op : q.pic, sway: 0.45, bob: 0.07, zoom: 0.98 });

  function write(q) {
    let v = '';
    stage.innerHTML = `<div class="top">${level(q)}</div><div class="ask"><canvas class="deco"></canvas><h1 class="sum">${esc(q.q)}</h1><output class="typed" aria-label="Tu respuesta"></output></div>
      <div class="pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].map(k => `<button data-k="${k}" class="${k === 'ok' ? 'go' : ''}" ${k === 'del' ? 'aria-label="Borrar"' : k === 'ok' ? 'aria-label="Comprobar"' : ''}>${k === 'del' ? icon('backspace') : k === 'ok' ? icon('check') : k}</button>`).join('')}</div>`;
    deco(q);
    const out = $('.typed', stage), show = () => { out.textContent = v; };
    const press = k => { if (!open) return; if (k === 'del') v = v.slice(0, -1); else if (k === 'ok') { if (v) { const ok = v === q.answer; out.classList.add(ok ? 'ok' : 'no'); answer(ok); } return; } else if (v.length < 6) v = v === '0' ? k : v + k; sound('key'); show(); };
    $('.pad', stage).onclick = e => { const b = e.target.closest('button'); if (b) press(b.dataset.k); };
    const key = e => { if (!open) return; const k = /^\d$/.test(e.key) ? e.key : { Backspace: 'del', Enter: 'ok' }[e.key]; if (k) { e.preventDefault(); press(k); } };
    document.addEventListener('keydown', key); show(); api.late = () => out.classList.add('no');
    return () => document.removeEventListener('keydown', key);
  }

  function swipe(q) {
    stage.innerHTML = `<div class="top">${level(q)}</div><div class="deckbox"><article class="swipe"><b class="stamp t">Verdadero</b><b class="stamp f">Falso</b><div class="flag"></div><h1>¿Es la bandera de <strong>${esc(q.shown)}?</strong></h1></article></div>
      <div class="tf"><button class="f" data-a="0">${icon('arrow-left')}<span>Falso</span></button><button class="t" data-a="1"><span>Verdadero</span>${icon('arrow-right')}</button></div>`;
    const card = $('.swipe', stage); flag($('.flag', card), q);
    let x0 = null, dx = 0;
    const set = (x, tr) => { card.style.transition = tr || 'none'; card.style.transform = `translateX(${x}px) rotate(${x / 18}deg)`; $('.t', card).style.opacity = Math.max(0, Math.min(1, x / 90)); $('.f', card).style.opacity = Math.max(0, Math.min(1, -x / 90)); };
    const send = v => { if (!open) return; set(v ? 130 : -130, 'transform .25s cubic-bezier(.2,.8,.2,1)'); const ok = v === q.truth; sound('whoosh'); answer(ok, { title: q.truth ? 'Era verdadero' : 'Era falso' }); setTimeout(() => card.isConnected && set(0, 'transform .35s cubic-bezier(.2,.8,.2,1)'), 260); };
    card.onpointerdown = e => { if (open && e.button === 0) { x0 = e.clientX; dx = 0; card.setPointerCapture(e.pointerId); } };
    card.onpointermove = e => { if (x0 !== null) { dx = e.clientX - x0; set(dx); } };
    card.onpointerup = () => { if (x0 === null) return; x0 = null; Math.abs(dx) > 80 ? send(dx > 0) : set(0, 'transform .3s'); };
    card.onpointercancel = () => { x0 = null; set(0, 'transform .3s'); };
    $('.tf', stage).onclick = e => { const b = e.target.closest('button'); if (b) send(b.dataset.a === '1'); };
    const key = e => { if (e.key === 'ArrowLeft') send(false); if (e.key === 'ArrowRight') send(true); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }

  /* ----- juegos infantiles: pregunta con botón de escuchar, dibujo grande y respuestas grandes ----- */
  const head = q => `<div class="top">${level(q)}<div class="qh"><h1>${esc(q.q)}</h1>${window.speechSynthesis ? `<button class="ear" aria-label="Escuchar la pregunta">${icon('speaker-high')}</button>` : ''}</div></div>`;
  const ear = q => { const b = $('.ear', stage); if (b) b.onclick = () => speak(q.say || q.q, true); paint(stage); };
  const nameOf = k => itemOf(k)?.word || k.replace('pieza-', '').replace('-', ' ');
  const picHtml = q => `<div class="opts pics n${q.options.length}">${q.options.map(o => `<button class="opt" data-v="${esc(o)}" aria-label="${esc(nameOf(o))}">${img(o, 192)}</button>`).join('')}</div>`;
  const bigHtml = q => `<div class="opts nums n${q.options.length}">${q.options.map(o => `<button class="opt" data-v="${esc(o)}"><span>${esc(o)}</span></button>`).join('')}</div>`;

  /* primero se miran los dibujos; al acabar ese tiempo desaparecen y llega la pregunta */
  function count(q) {
    stage.innerHTML = `<div class="top"><p class="lv"><span>Después desaparecen</span><span>+${pointsFor(lv, q.mode)}</span></p><div class="qh"><h1>Míralos y recuerda cuántos hay</h1></div></div>
      <div class="field" style="--c:${q.cols};--r:${q.spots.length / q.cols}">${q.spots.map(s => (s ? `<span data-k="${s[0]}" style="transform:translate(${s[1]}%,${s[2]}%) rotate(${s[3]}deg)">${img(s[0], 128)}</span>` : '<span></span>')).join('')}</div><div class="opts one"><button class="btn done">Ya los conté</button></div>`;
    const field = $('.field', stage), box = stage.lastElementChild, pics = $$('img', field), t0 = performance.now(); let off = () => {}, gone = false; paint(stage);
    if (!n) speak(lastSaid = 'Míralos y recuerda cuántos hay');
    // el tiempo de mirar empieza cuando ya están todos dibujados
    held = true; const wait = setInterval(() => { if (pics.every(i => i.classList.contains('in')) || performance.now() - t0 > 5000) { clearInterval(wait); held = false; } }, 60);
    const ask = api.look = () => {
      if (gone || dead) return; gone = true; api.look = null; clearInterval(wait); held = false; sound('whoosh');
      $('.top', stage).outerHTML = head(q); field.classList.add('hide'); field.insertAdjacentHTML('beforeend', `<div class="asked">${img(q.ask, 256)}</div>`); box.outerHTML = bigHtml(q); ear(q); off = options(q);
      reveal = () => { field.classList.remove('hide'); $('.asked', field).remove(); $$('[data-k]', field).forEach(x => x.classList.toggle('off', x.dataset.k !== q.ask)); };
      clk.start(secondsFor(q, lv)); speak(lastSaid = q.q);
    };
    $('.done', box).onclick = ask; return () => { clearInterval(wait); off(); };
  }
  /* varios objetos pintados de negro, uno sobre otro; se escogen todos y se comprueba */
  function shadow(q) {
    const k = q.answer.length, on = new Set();
    stage.innerHTML = `${head(q)}<div class="panel dark mix"><span>${q.parts.map(([key, x, y, a]) => `<i style="left:${x}%;top:${y}%;width:${q.size}%;rotate:${a}deg">${img(key, 256)}</i>`).join('')}</span></div><div class="choose">${picHtml(q)}<button class="btn wide check" disabled></button></div>`;
    const opts = $$('.opt', stage), go = $('.check', stage);
    const show = () => { opts.forEach(b => { const v = on.has(b.dataset.v); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); }); go.disabled = on.size < k; go.textContent = on.size < k ? `Llevas ${on.size} de ${k}` : 'Comprobar'; };
    const tap = b => { if (!open) return; const v = b.dataset.v; if (on.has(v)) on.delete(v); else if (on.size < k) on.add(v); else return go.animate([{ transform: 'none' }, { transform: 'scale(1.05)' }, { transform: 'none' }], 250); sound('key'); show(); };
    const check = () => { if (!open || on.size < k) return; opts.forEach(b => { if (on.has(b.dataset.v) && !q.answer.includes(b.dataset.v)) b.classList.add('no'); }); answer(q.answer.every(v => on.has(v)), { title: 'No eran esos' }); };
    opts.forEach(b => (b.onclick = () => tap(b))); go.onclick = check; show();
    reveal = () => { go.disabled = true; $('.panel', stage).classList.remove('dark'); };
    const key = e => { const b = opts[+e.key - 1]; if (b) { e.preventDefault(); tap(b); } else if (e.key === 'Enter' && !e.target.closest?.('button')) check(); };
    document.addEventListener('keydown', key); ear(q); return () => document.removeEventListener('keydown', key);
  }
  function series(q) {
    const num = q.type === 'num', cell = v => (num ? `<b>${v}</b>` : img(v, 160));
    stage.innerHTML = `${head(q)}<div class="ask"><ol class="row${num ? ' num' : ''} n${q.seq.length}">${q.seq.map((v, i) => (i === q.at ? '<li class="gap" aria-label="Falta esta">?</li>' : `<li${num ? '' : ` aria-label="${esc(nameOf(v))}"`}>${cell(v)}</li>`)).join('')}</ol></div>${num ? bigHtml(q) : picHtml(q)}`;
    reveal = () => { const g = $('.gap', stage); g.classList.add('full'); g.innerHTML = cell(q.answer); paint(g); };
    ear(q); return options(q);
  }

  /* ----- voz ----- */
  let typing = !Speech; // si el jugador lo elige o la voz no puede funcionar aquí, se sigue escribiendo
  // «es-419» (español de Latinoamérica) es un idioma válido del teléfono, pero los reconocedores de voz no siempre lo aceptan
  const mine = navigator.languages || [navigator.language], own = mine.filter(l => /^es-[a-z]{2}$/i.test(l)), LANGS = [...new Set([...own, ...(mine.includes('es-419') ? ['es-MX'] : []), 'es-ES', 'es-MX', 'es-US'])];
  let langAt = 0, granted = false;
  function voice(q) {
    let rec = null, tries = 0, blanks = 0, resets = 0, quiet = 0, on = false, done = false, timers = [];
    stage.innerHTML = `<div class="top">${level(q)}<h1>Di el nombre del país</h1></div><div class="flag"></div><div class="say"></div>`;
    flag($('.flag', stage), q); micState().then(p => { granted = p === 'granted'; });
    const say = $('.say', stage), later = (f, ms) => { timers.forEach(clearTimeout); timers = [setTimeout(f, ms)]; };
    /* suelta el micrófono: lo que llegue después de esta sesión se ignora. Con `keep` se va a abrir otra enseguida */
    const release = keep => {
      timers.forEach(clearTimeout); const r = rec; rec = null;
      if (r?.running) { closing = r; setTimeout(() => { if (closing === r) closing = null; }, 900); }
      try { r?.abort(); } catch { /* ya parado */ }
      $('.mic', say)?.classList.remove('ready'); if (!keep && on) { on = false; listening(false); held = false; $('.mic', say)?.classList.remove('on'); }
    };
    const finish = ok => { done = true; release(); answer(ok, { title: 'No era ese' }); };
    /* con `once` solo se escribe esta respuesta: en la siguiente se vuelve a ofrecer el micrófono */
    function typed(note, once) {
      release(); typing = !once;
      say.innerHTML = `${note ? `<p class="heard">${esc(note)}</p>` : ''}<form class="type"><label for="ans">Escribe el nombre del país</label><div><input id="ans" autocomplete="off" autocapitalize="words" enterkeyhint="send" spellcheck="false"><button class="btn" aria-label="Comprobar">${icon('check')}</button></div></form>
        <p class="alt">${Speech ? `<button data-a="mic">${icon('microphone')} Usar la voz</button>` : ''}<button data-a="skip">No lo sé</button></p>`;
      $('form', say).onsubmit = e => { e.preventDefault(); const v = $('#ans', say).value.trim(); if (v) finish(saidCountry([v], q.code)); };
      if (matchMedia('(hover: hover)').matches) $('#ans', say).focus({ preventScroll: true });
    }
    function mic() {
      typing = false;
      say.innerHTML = `<button class="mic" data-a="rec" aria-label="Hablar">${icon('microphone')}</button><p class="heard" aria-live="polite">Toca, espera a que se ponga rojo y di el país</p><p class="alt"><button data-a="type">${icon('keyboard')} Escribirlo</button><button data-a="skip">No lo sé</button></p>`;
    }
    const heard = t => { const h = $('.heard', say); if (h) h.textContent = t; };
    function listen() {
      const r = new Speech(); let texts = [], best = '', asked = false;
      rec = r; on = true; listening(true); held = true; heard('Preparando el micrófono'); $('.mic', say).classList.add('on');
      r.lang = LANGS[langAt]; r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
      const again = () => { release(true); later(() => { if (!done && open && $('.mic', say)) listen(); else { listening(false); held = false; } }, 250); };
      const stuck = why => (resets++ < 2 ? again() : typed(why, true));
      /* fin del intento: se decide con todo lo oído, aunque el navegador no lo haya dado por definitivo */
      const conclude = () => {
        if (rec !== r || done) return; const all = texts, said = best;
        if (!said && !r.ready && !asked) return stuck('El micrófono no se encendió. Escribe esta respuesta y prueba la voz en la siguiente.');
        if (!said && !asked && quiet++ < 1) return again(); // silencio: se sigue escuchando sin tener que volver a tocar
        release();
        if (saidCountry(all, q.code)) return finish(true);
        if (!said) return ++blanks >= 3 ? typed('El micrófono no me deja oírte bien. Escribe esta respuesta.', true) : heard('No te he oído. Toca y habla un poco más fuerte.');
        if (!all.some(t => heardCountries(t).length)) return ++blanks >= 4 ? typed(`He oído “${said}”. Prueba a escribirlo.`, true) : heard(`He oído “${said}” y no reconozco el país. Toca y repítelo.`);
        if (++tries >= 2) return finish(false);
        heard(`He oído “${said}”. Te queda otro intento.`);
      };
      const halt = () => { try { r.stop(); } catch { /* ya parado */ } later(conclude, 1200); }; // hay móviles que nunca avisan del final
      r.halt = () => { if (r.ready && performance.now() - r.at > 700) { asked = true; halt(); } }; // un segundo toque mientras se prepara no lo apaga
      /* «start» llega antes de que el micrófono capte sonido: solo se invita a hablar cuando ya capta */
      const ready = () => { if (rec !== r || r.ready) return; r.ready = true; r.at = performance.now(); granted = true; held = !versus; $('.mic', say)?.classList.add('ready'); heard('Te escucho, habla ahora'); later(halt, 9000); };
      r.onstart = () => { if (rec === r) later(ready, 1500); }; // por si el navegador no avisa de la captura
      r.onaudiostart = ready;
      r.onspeechstart = () => { if (rec !== r || texts.length) return; ready(); heard('Te estoy oyendo'); later(halt, 9000); };
      r.onresult = e => {
        if (rec !== r || done) return; ready();
        // Se juntan todos los trozos: según el navegador, la frase llega entera, por partes o repetida
        const parts = Array.from(e.results, x => Array.from(x, a => a.transcript.trim())).filter(p => p[0]), lead = parts.slice(0, -1).map(p => p[0]).join(' ');
        const now = [...(parts.at(-1) || []).map(t => `${lead} ${t}`.trim()), ...parts.flat()]; if (!now.length) return;
        texts = [...new Set([...now, ...texts])].slice(0, 40); best = parts.length > 1 && !parts.at(-1)[0].startsWith(parts[0][0]) ? now[0] : parts.at(-1)[0];
        heard(`“${best}”`);
        const last = e.results[e.results.length - 1];
        if (saidCountry(now, q.code, true) && !hasLonger(q.code)) return finish(true);
        later(halt, last.isFinal ? 700 : 1800);
      };
      r.onerror = e => {
        if (rec !== r || done) return;
        if (e.error === 'language-not-supported' && langAt < LANGS.length - 1) { langAt++; return again(); }
        if (e.error === 'not-allowed') return typed('El micrófono está bloqueado. Actívalo en los permisos del navegador o escribe la respuesta.');
        if (e.error === 'audio-capture') return resets++ < 1 ? again() : typed('No puedo usar el micrófono. Cierra otras apps que lo estén usando o escribe la respuesta.', true);
        if (['service-not-allowed', 'language-not-supported'].includes(e.error) && !texts.length) return typed(IPHONE_APP ? 'El iPhone no deja usar la voz en la app instalada. Ábrela en Safari o escribe la respuesta.' : 'El reconocimiento de voz no está disponible aquí. Puedes escribir la respuesta.');
        if (e.error === 'network' && !texts.length) return stuck('El reconocimiento de voz necesita internet y no responde. Escribe esta respuesta.');
        if (e.error === 'aborted' && !texts.length) return stuck('El micrófono se cortó. Escribe esta respuesta y prueba la voz en la siguiente.');
        conclude();
      };
      r.onend = () => { r.running = false; if (closing === r) closing = null; conclude(); };
      /* el micrófono anterior tiene que haberse cerrado del todo: si no, el nuevo se corta o se queda mudo */
      const start = () => {
        if (rec !== r) return; if (closing) return later(start, 50);
        later(() => stuck('El micrófono no responde. Escribe esta respuesta y prueba la voz en la siguiente.'), granted ? 5000 : 20000); // sin permiso todavía, da tiempo a aceptarlo
        try { r.start(); r.running = true; } catch { stuck('El reconocimiento de voz no está disponible ahora. Escribe esta respuesta.'); }
      };
      start();
    }
    say.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (!open) return; if (a === 'rec') { if (rec) rec.halt(); else if (!$('.mic', say).classList.contains('on')) { resets = quiet = 0; listen(); } } if (a === 'type') typed(); if (a === 'mic') { blanks = 0; mic(); } if (a === 'skip') finish(false); };
    typing ? typed(Speech ? '' : 'Tu navegador no reconoce la voz, así que aquí se escribe.') : mic();
    return () => { done = true; release(); $$('button,input', say).forEach(b => (b.disabled = true)); };
  }

  next();
  return () => { dead = true; clearTimeout(advance); clk.end(); stop(); hush(); api.drop?.(); };
}

/* ================= sudoku ================= */
// Sin límite de jugadas: equivocarse solo resta puntos; la partida termina al completar el tablero o al acabarse el tiempo
export function playSudoku({ el, cfg, seed, resume, versus, onSave, onScore, onEnd, onQuit }) {
  const g = makeSudoku(cfg, seed), { n, bh, bw } = SIZES[cfg.size], N = n * n;
  const s = resume || { vals: [...g.puzzle], notes: Array(N).fill(0), errors: 0, hints: 0, ms: 0 };
  let sel = g.puzzle.indexOf(0), noting = false, undo = [], dead = false;
  const HINTS = 3, total = cfg.secs, ms0 = s.ms;
  const spent = () => ms0 + clk.spent, worth = () => sudokuScore(cfg.points, s.errors, s.hints);
  mount(el, `<section class="game g-sudoku"><header class="bar"><button class="round" data-do="quit" aria-label="Salir del juego">${icon('x')}</button>
      <h1>Sudoku ${n} × ${n}<small>Nivel ${cfg.level}</small></h1><span class="tag pts"><b></b> pts</span></header>${timeHtml}
    <div class="sdk"><div class="board" style="--n:${n}" role="grid" aria-label="Tablero de sudoku">${g.puzzle.map((v, i) => {
      const x = i % n, y = (i / n) | 0; return `<button class="c${v ? ' fix' : ''}${x % bw === bw - 1 && x < n - 1 ? ' br' : ''}${y % bh === bh - 1 && y < n - 1 ? ' bb' : ''}" data-i="${i}" tabindex="-1"></button>`; }).join('')}</div>
    <div class="ctl"><div class="tools"><button data-do="undo">${icon('arrow-counter-clockwise')}<span>Deshacer</span></button><button data-do="erase">${icon('eraser')}<span>Borrar</span></button><button data-do="notes" aria-pressed="false">${icon('pencil-simple')}<span>Notas</span></button><button data-do="hint">${icon('lightbulb')}<span>Pista <b class="hn"></b></span></button></div>
      <div class="keys" style="--k:${n === 9 ? 5 : n === 6 ? 3 : 4}">${Array.from({ length: n }, (_, i) => `<button data-do="put" data-v="${i + 1}">${i + 1}<small></small></button>`).join('')}</div>
      <p class="tip" aria-live="polite"></p></div></div></section>`,
    { quit: () => onQuit(), undo: back, erase: () => put(0), notes: () => { noting = !noting; draw(); }, hint, put: v => put(+v) });
  const clk = countdown({ paused: () => !versus && (document.hidden || $('#layer').childElementCount > 0), onTick: (l, t) => paintTime(el, l, t, x => clock(Math.ceil(x / 1000) * 1000)), onEnd: () => fail('¡Se acabó el tiempo!') });
  const cells = $$('.c', el), tip = $('.tip', el);
  $('.board', el).addEventListener('click', e => { const c = e.target.closest('.c'); if (c) { sel = +c.dataset.i; draw(); } });
  const box = i => ((((i / n) | 0) / bh) | 0) * n + (((i % n) / bw) | 0);
  const peers = (a, b) => ((a / n) | 0) === ((b / n) | 0) || a % n === b % n || box(a) === box(b);

  function draw() {
    const v = s.vals[sel];
    cells.forEach((c, i) => {
      const val = s.vals[i], bad = val && val !== g.solution[i];
      c.classList.toggle('sel', i === sel); c.classList.toggle('peer', i !== sel && peers(i, sel)); c.classList.toggle('same', !!v && val === v && i !== sel); c.classList.toggle('bad', !!bad);
      const h = val ? String(val) : s.notes[i] ? `<i style="--c:${bw}">${Array.from({ length: n }, (_, k) => `<u>${s.notes[i] & (1 << (k + 1)) ? k + 1 : ''}</u>`).join('')}</i>` : '';
      if (c._h !== h) c.innerHTML = c._h = h;
      c.setAttribute('aria-label', `Fila ${((i / n) | 0) + 1}, columna ${(i % n) + 1}, ${val || 'vacía'}${bad ? ', incorrecta' : ''}`);
    });
    $$('.keys button', el).forEach((b, i) => { const left = n - s.vals.filter((x, j) => x === i + 1 && x === g.solution[j]).length; $('small', b).textContent = left; b.classList.toggle('used', !left); });
    $('[data-do=notes]', el).setAttribute('aria-pressed', noting); $('.pts b', el).textContent = worth(); $('.hn', el).textContent = HINTS - s.hints; $('[data-do=hint]', el).disabled = s.hints >= HINTS;
  }
  const persist = () => { onSave?.({ ...s, ms: Math.round(spent()) }); onScore?.({ score: 0, correct: 0, total: 1, ms: Math.round(spent()) }); };
  function put(v) {
    if (dead || g.puzzle[sel] || (s.vals[sel] && s.vals[sel] === g.solution[sel])) return;
    undo.push([sel, s.vals[sel], [...s.notes]]);
    if (noting && v) { if (!s.vals[sel]) s.notes[sel] ^= 1 << v; }
    else {
      s.vals[sel] = v; if (!v) s.notes[sel] = 0;
      if (v && v !== g.solution[sel]) { s.errors++; sound('no'); tip.textContent = 'Ese no va ahí. Prueba con otro.'; } 
      else if (v) { sound('key'); tip.textContent = ''; s.notes = s.notes.map((m, i) => (peers(i, sel) ? m & ~(1 << v) : m)); }
    }
    draw(); persist(); check();
  }
  function back() { const u = undo.pop(); if (!u || dead) return; [sel, s.vals[u[0]], s.notes] = [u[0], u[1], u[2]]; draw(); persist(); }
  function hint() {
    if (dead || s.hints >= HINTS) return; sound('star'); if (s.vals[sel] === g.solution[sel]) sel = s.vals.findIndex((v, i) => v !== g.solution[i]);
    s.hints++; s.vals[sel] = g.solution[sel]; s.notes = s.notes.map((m, i) => (peers(i, sel) ? m & ~(1 << s.vals[sel]) : m)); undo = [];
    tip.textContent = 'Cada pista resta un 15 % de los puntos.'; draw(); cells[sel].classList.add('hinted'); persist(); check();
  }
  const finish = (won, ms) => onEnd({ points: won ? worth() : 0, correct: won ? 1 : 0, total: 1, ms, log: [{ ok: won, diff: 1, points: won ? worth() : 0 }], done: won, stars: won ? starsFor(s.errors + s.hints) : 0, sudoku: { size: n, level: cfg.level }, errors: s.errors, hints: s.hints });
  function fail(text) {
    if (dead) return; dead = true; clk.end(); const ms = Math.round(spent()); tip.textContent = text; sound('no'); $('.board', el).classList.add('lost');
    setTimeout(() => finish(false, ms), calm() ? 400 : 1400);
  }
  function check() {
    if (s.vals.some((v, i) => v !== g.solution[i])) return;
    dead = true; clk.end(); const ms = Math.round(spent()); sound('ok');
    cells.forEach((c, i) => { c.style.animationDelay = `${(((i / n) | 0) + (i % n)) * 45}ms`; c.classList.add('done'); });
    setTimeout(() => finish(true, ms), calm() ? 200 : 1300);
  }
  const key = e => {
    if (dead || $('#layer').childElementCount) return;
    const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[e.key];
    if (mv) { const t = sel + mv; if (t >= 0 && t < N && (Math.abs(mv) > 1 || ((t / n) | 0) === ((sel / n) | 0))) sel = t; draw(); }
    else if (+e.key >= 1 && +e.key <= n) put(+e.key); else if (['Backspace', 'Delete', '0'].includes(e.key)) put(0); else if (e.key === 'n') { noting = !noting; draw(); } else return;
    e.preventDefault();
  };
  document.addEventListener('keydown', key);
  clk.start(total, Math.max(1000, total * 1000 - ms0));
  draw(); persist();
  return () => { if (!dead) persist(); dead = true; clk.end(); document.removeEventListener('keydown', key); };
}

/* ================= parejas ================= */
export function playMemory({ el, cfg, seed, versus, onScore, onEnd, onQuit }) {
  const deck = memoryDeck(cfg, seed), N = deck.length, [a, b] = { 6: [2, 3], 8: [2, 4], 12: [3, 4], 16: [4, 4], 20: [4, 5] }[N];
  let up = [], found = 0, misses = 0, lives = LIVES, dead = false, busy = true; const seen = new Set(), timers = new Set(), wait = (f, ms) => { const t = setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); };
  const worth = () => memoryScore(cfg, misses);
  mount(el, `<section class="${shell('memory')}"><header class="bar"><button class="round" data-do="quit" aria-label="Salir del juego">${icon('x')}</button><h1>Parejas<small>Nivel ${cfg.level}</small></h1><span class="tag got">${icon('cards')}<b>0/${cfg.pairs}</b></span>${heartsHtml(lives)}<span class="tag pts"><b>${worth()}</b> pts</span></header>${timeHtml}
    <div class="memo" style="--a:${a};--b:${b}">${deck.map((c, i) => `<button class="mc up" style="--i:${i}" data-do="flip" data-v="${i}"><span><i class="bk">${icon('star')}</i><i class="fr">${img(c.key, 192)}</i></span></button>`).join('')}</div><p class="tip" aria-live="polite">Fíjate bien en dónde está cada una</p></section>`,
    { quit: () => onQuit(), flip: v => flip(+v) });
  const cards = $$('.mc', el), tip = $('.tip', el);
  const show = (i, on) => { cards[i].classList.toggle('up', on); cards[i].setAttribute('aria-label', `Carta ${i + 1}, ${on ? deck[i].word : 'boca abajo'}`); };
  const clk = countdown({ paused: () => !versus && (document.hidden || $('#layer').childElementCount > 0), onTick: (l, t) => paintTime(el, l, t, x => clock(Math.ceil(x / 1000) * 1000)), onEnd: () => finish(false, '¡Se acabó el tiempo!') });
  paintTime(el, cfg.secs * 1000, cfg.secs * 1000, clock); cards.forEach((_, i) => show(i, true));
  wait(() => { cards.forEach((_, i) => show(i, false)); sound('whoosh'); tip.textContent = 'Busca dos iguales'; busy = false; clk.start(cfg.secs); }, 1200 + cfg.pairs * 260);
  function flip(i) {
    if (dead || busy || up.includes(i) || cards[i].classList.contains('ok')) return;
    show(i, true); up.push(i); sound('key'); if (up.length < 2) return;
    const [x, y] = up, costs = memoryCosts(deck, seen, x, y); seen.add(x).add(y);
    if (deck[x].key === deck[y].key) {
      up = []; found++; [x, y].forEach(k => cards[k].classList.add('ok')); $('.got b', el).textContent = `${found}/${cfg.pairs}`; tip.textContent = `¡Bien! ${deck[x].word[0].toUpperCase()}${deck[x].word.slice(1)}`;
      sound('ok'); onScore?.({ score: 0, correct: found, total: cfg.pairs, ms: Math.round(clk.spent) });
      if (found === cfg.pairs) finish(true);
    } else {
      busy = true; misses++; $('.pts b', el).textContent = worth();
      if (costs) { lives--; $('.hearts', el).outerHTML = heartsHtml(lives); $$('.hearts i', el)[lives].classList.add('gone'); sound('no'); if (!lives) return finish(false, '¡Te quedaste sin oportunidades!'); }
      tip.textContent = costs ? `Esa ya la habías volteado. ${lives === 1 ? 'Te queda 1 oportunidad' : `Te quedan ${lives} oportunidades`}` : 'Era nueva, no pierdes oportunidad';
      wait(() => { [x, y].forEach(k => show(k, false)); up = []; busy = dead; }, 950);
    }
  }
  function finish(won, why) {
    if (dead) return; dead = true; clk.end(); const points = won ? worth() : 0;
    if (!won) { tip.textContent = why; if (lives) sound('no'); cards.forEach((_, i) => show(i, true)); }
    wait(() => onEnd({ points, correct: found, total: cfg.pairs, ms: Math.round(clk.spent), log: [{ ok: won, diff: 1, points }], done: won, stars: won ? memoryStars(cfg, misses) : 0, misses, out: !lives }), won ? 1100 : 1700);
  }
  return () => { dead = true; clk.end(); timers.forEach(clearTimeout); };
}
