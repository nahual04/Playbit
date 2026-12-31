// Pantallas de juego: ronda de 10 preguntas y sudoku.
// Ambas reciben { el, cfg, seed, onScore, onEnd, onQuit } y devuelven una función de limpieza.
import { makeRound, pointsFor, saidCountry, DIFF, makeSudoku, SIZES, sudokuScore, OPS } from './core.js';
import { TRIVIA_CATS } from './trivia.js';
import { $, $$, esc, icon, clock, mount, sound, calm } from './ui.js';
import { live, ok3d } from './stage.js';
import { waving } from './models.js';

const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
// En claude.ai las banderas van juntas en flags.json (scripts/build-demo.js); en el servidor propio, cada una en su archivo
let pack;
const loadFlag = async code => {
  const k = code.toLowerCase();
  if (!window.claude?.use) return load(`flags/${k}.svg`);
  pack ||= fetch('flags.json').then(r => r.json()).catch(e => { pack = null; throw e; });
  return load(URL.createObjectURL(new Blob([(await pack)[k]], { type: 'image/svg+xml' })));
};

export function playRound({ el, game, cfg, seed, versus, onScore, onEnd, onQuit }) {
  const qs = makeRound(game, cfg, seed), log = [];
  let n = -1, points = 0, ms = 0, t0 = 0, open = false, dead = false, stop = () => {}, advance = null, tick;
  const correct = () => log.filter(a => a.ok).length;
  mount(el, `<section class="game g-${game}">
    <header class="bar"><button class="round" data-do="quit" aria-label="Salir del juego">${icon('x')}</button>
      <div class="segs" role="img" aria-label="Progreso">${qs.map(() => '<i></i>').join('')}</div>
      ${versus ? `<span class="tag time">0:00</span>` : ''}<span class="tag pts" aria-live="off"><b>0</b> pts</span></header>
    <div class="stage"></div><footer class="fb" aria-live="assertive"></footer></section>`, { quit: () => onQuit(), next: () => next() });
  const root = $('.game', el), stage = $('.stage', el), fb = $('.fb', el);
  const spent = () => ms + (open ? performance.now() - t0 : 0);
  if (versus) tick = setInterval(() => { $('.time', el).textContent = clock(spent()); }, 500);
  if (game === 'flags') qs.forEach(q => loadFlag(q.code).catch(() => {})); // precarga

  function answer(ok, extra = {}) {
    if (!open || dead) return; ms += performance.now() - t0; open = false; stop();
    const q = qs[n], p = ok ? pointsFor(q.diff, q.mode) : 0;
    points += p; log.push({ ok, diff: q.diff, points: p });
    onScore?.({ score: points, correct: correct(), total: qs.length, ms: Math.round(ms) });
    $$('.segs i', el)[n].className = ok ? 'ok' : 'no';
    $('.pts b', el).textContent = points; sound(ok ? 'ok' : 'no');
    root.classList.add(ok ? 'right' : 'wrong');
    const told = q.kind === 'flag' ? `Es la bandera de ${q.answer}` : `La respuesta es ${q.answer}`;
    fb.innerHTML = `<div class="res ${ok ? 'ok' : 'no'}">${icon(ok ? 'check' : 'x')}<p><b>${ok ? `Correcto, +${p}` : extra.title || 'Casi'}</b><span>${ok && q.kind !== 'flag' ? '' : esc(told)}</span></p><button class="btn" data-do="next">Seguir</button></div>`;
    $('.res .btn', fb).focus({ preventScroll: true });
    if (ok) advance = setTimeout(next, q.kind === 'flag' ? 1300 : 850);
  }
  function next() {
    clearTimeout(advance); if (dead || open) return;
    root.classList.remove('right', 'wrong'); fb.innerHTML = '';
    if (++n >= qs.length) { dead = true; clearInterval(tick); return onEnd({ points, correct: correct(), total: qs.length, ms: Math.round(ms), log }); }
    const q = qs[n];
    $$('.segs i', el).forEach((s, i) => { if (i === n) s.className = 'now'; });
    const show = { flag: { swipe, choice: flagChoice, voice }[q.mode], trivia: choice, math: q.mode === 'write' ? write : choice }[q.kind];
    stop = show(q) || (() => {});
    if (!calm()) stage.animate([{ opacity: 0, transform: 'translateX(28px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    t0 = performance.now(); open = true;
  }
  const level = q => `<p class="lv">${esc([q.kind === 'trivia' ? TRIVIA_CATS[q.cat] : null, DIFF[q.diff], `+${pointsFor(q.diff, q.mode)}`].filter(Boolean).join(', '))}</p>`;

  /* bandera 3D ondeando; si no hay WebGL o falla la carga, imagen normal */
  function flag(host, q) {
    host.innerHTML = '<canvas role="img" aria-label="Bandera por adivinar"></canvas>';
    let view, gone = false;
    loadFlag(q.code).then(im => {
      if (gone) return;
      if (!ok3d) { host.innerHTML = ''; im.alt = 'Bandera por adivinar'; im.className = 'flat'; host.append(im); return; }
      const w = waving(im); view = live($('canvas', host), { object: w.group, rot: [0.02, -0.1, 0], sway: 0.12, bob: 0.02, zoom: 1.28, tick: (o, t) => w.wave(t), dispose: () => w.dispose() });
    }).catch(() => { if (!gone) host.innerHTML = '<p class="oops">No se pudo cargar la bandera. Revisa tu conexión.</p>'; });
    return () => { gone = true; };
  }

  function options(q, keys = true) {
    const pick = b => {
      if (!open) return; const ok = b.dataset.v === q.answer;
      b.classList.add(ok ? 'ok' : 'no'); $$('.opt', stage).forEach(o => { o.disabled = true; if (o.dataset.v === q.answer) o.classList.add('ok'); }); answer(ok);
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
    stage.innerHTML = `<div class="top">${level(q)}</div><div class="ask">${math ? `<canvas class="deco"></canvas><h1 class="sum">${esc(q.q)}</h1>` : `<canvas class="deco"></canvas><h1>${esc(q.q)}</h1>`}</div>${optHtml(q)}`;
    deco(q); return options(q);
  }
  const CAT3D = { ciencia: 'bulb', historia: 'trofeo:castillo', geografia: 'globe', arte: 'pencil', deporte: 'cup', naturaleza: 'avatar:cactus' };
  const OPC = { suma: '#ff4d3d', resta: '#ffffff', multi: '#1a3bff', divi: '#16805f' };
  function deco(q) { live($('.deco', stage), q.kind === 'math' ? { key: `op:${OPS[q.op]}:${OPC[q.op]}`, sway: 0.6, zoom: 0.85 } : { key: q.kind === 'trivia' ? CAT3D[q.cat] : 'bulb', sway: 0.5, zoom: 0.9 }); }

  function write(q) {
    let v = '';
    stage.innerHTML = `<div class="top">${level(q)}</div><div class="ask"><canvas class="deco"></canvas><h1 class="sum">${esc(q.q)}</h1><output class="typed" aria-label="Tu respuesta"></output></div>
      <div class="pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].map(k => `<button data-k="${k}" class="${k === 'ok' ? 'go' : ''}" ${k === 'del' ? 'aria-label="Borrar"' : k === 'ok' ? 'aria-label="Comprobar"' : ''}>${k === 'del' ? icon('backspace') : k === 'ok' ? icon('check') : k}</button>`).join('')}</div>`;
    deco(q);
    const out = $('.typed', stage), show = () => { out.textContent = v; };
    const press = k => { if (!open) return; if (k === 'del') v = v.slice(0, -1); else if (k === 'ok') { if (v) { const ok = v === q.answer; out.classList.add(ok ? 'ok' : 'no'); answer(ok); } return; } else if (v.length < 6) v = v === '0' ? k : v + k; show(); };
    $('.pad', stage).onclick = e => { const b = e.target.closest('button'); if (b) press(b.dataset.k); };
    const key = e => { if (!open) return; const k = /^\d$/.test(e.key) ? e.key : { Backspace: 'del', Enter: 'ok' }[e.key]; if (k) { e.preventDefault(); press(k); } };
    document.addEventListener('keydown', key); show();
    return () => document.removeEventListener('keydown', key);
  }

  function swipe(q) {
    stage.innerHTML = `<div class="top">${level(q)}</div><div class="deckbox"><article class="swipe"><b class="stamp t">Verdadero</b><b class="stamp f">Falso</b><div class="flag"></div><h1>¿Es la bandera de <strong>${esc(q.shown)}?</strong></h1></article></div>
      <div class="tf"><button class="f" data-a="0">${icon('arrow-left')}<span>Falso</span></button><button class="t" data-a="1"><span>Verdadero</span>${icon('arrow-right')}</button></div>`;
    const card = $('.swipe', stage); flag($('.flag', card), q);
    let x0 = null, dx = 0;
    const set = (x, tr) => { card.style.transition = tr || 'none'; card.style.transform = `translateX(${x}px) rotate(${x / 18}deg)`; $('.t', card).style.opacity = Math.max(0, Math.min(1, x / 90)); $('.f', card).style.opacity = Math.max(0, Math.min(1, -x / 90)); };
    const send = v => { if (!open) return; set(v ? 130 : -130, 'transform .25s cubic-bezier(.2,.8,.2,1)'); const ok = v === q.truth; answer(ok, { title: q.truth ? 'Era verdadero' : 'Era falso' }); setTimeout(() => card.isConnected && set(0, 'transform .35s cubic-bezier(.2,.8,.2,1)'), 260); };
    card.onpointerdown = e => { if (open && e.button === 0) { x0 = e.clientX; dx = 0; card.setPointerCapture(e.pointerId); } };
    card.onpointermove = e => { if (x0 !== null) { dx = e.clientX - x0; set(dx); } };
    card.onpointerup = () => { if (x0 === null) return; x0 = null; Math.abs(dx) > 80 ? send(dx > 0) : set(0, 'transform .3s'); };
    card.onpointercancel = () => { x0 = null; set(0, 'transform .3s'); };
    $('.tf', stage).onclick = e => { const b = e.target.closest('button'); if (b) send(b.dataset.a === '1'); };
    const key = e => { if (e.key === 'ArrowLeft') send(false); if (e.key === 'ArrowRight') send(true); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }

  let typing = !Speech; // si la voz falla o se rechaza el permiso, se sigue escribiendo
  function voice(q) {
    let rec, tries = 0, done = false;
    stage.innerHTML = `<div class="top">${level(q)}<h1>Di el nombre del país</h1></div><div class="flag"></div><div class="say"></div>`;
    flag($('.flag', stage), q);
    const say = $('.say', stage), finish = ok => { done = true; try { rec?.abort(); } catch { /* ya parado */ } answer(ok, { title: 'No era ese' }); };
    function typed(note) {
      typing = true;
      say.innerHTML = `${note ? `<p class="heard">${esc(note)}</p>` : ''}<form class="type"><label for="ans">Escribe el nombre del país</label><div><input id="ans" autocomplete="off" autocapitalize="words" enterkeyhint="send" spellcheck="false"><button class="btn" aria-label="Comprobar">${icon('check')}</button></div></form>
        <p class="alt">${Speech ? `<button data-a="mic">${icon('microphone')} Usar la voz</button>` : ''}<button data-a="skip">No lo sé</button></p>`;
      $('form', say).onsubmit = e => { e.preventDefault(); const v = $('#ans', say).value.trim(); if (v) finish(saidCountry([v], q.code)); };
      if (matchMedia('(hover: hover)').matches) $('#ans', say).focus({ preventScroll: true });
    }
    function mic() {
      typing = false;
      say.innerHTML = `<button class="mic" data-a="rec" aria-label="Hablar">${icon('microphone')}</button><p class="heard" aria-live="polite">Toca y di el país en voz alta</p><p class="alt"><button data-a="type">${icon('keyboard')} Escribirlo</button><button data-a="skip">No lo sé</button></p>`;
    }
    const heard = t => { const h = $('.heard', say); if (h) h.textContent = t; };
    function listen() {
      if (rec) { try { rec.stop(); } catch { /* nada */ } return; }
      rec = new Speech(); rec.lang = /^es/.test(navigator.language) ? navigator.language : 'es-ES'; rec.interimResults = true; rec.maxAlternatives = 5;
      const btn = $('.mic', say); btn.classList.add('on'); heard('Te escucho');
      let final = false;
      rec.onresult = e => {
        const r = e.results[e.results.length - 1], alts = Array.from(r, a => a.transcript);
        heard(`“${alts[0]}”`);
        if (r.isFinal) { final = true; if (saidCountry(alts, q.code)) finish(true); else if (++tries >= 2) finish(false); else heard(`He oído “${alts[0]}”. Tienes otro intento.`); }
      };
      rec.onerror = e => { if (done) return; if (['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported', 'network'].includes(e.error)) { rec = null; done || typed('La voz no está disponible aquí, puedes escribir la respuesta.'); } else if (e.error === 'no-speech') { final = true; heard('No te he oído. Toca y prueba otra vez.'); } };
      rec.onend = () => { rec = null; $('.mic', say)?.classList.remove('on'); if (!done && !final && $('.mic', say)) heard('No te he oído. Toca y prueba otra vez.'); };
      try { rec.start(); } catch { rec = null; typed('La voz no está disponible aquí, puedes escribir la respuesta.'); }
    }
    say.onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (!open) return; if (a === 'rec') listen(); if (a === 'type') { try { rec?.abort(); } catch { /* nada */ } typed(); } if (a === 'mic') mic(); if (a === 'skip') finish(false); };
    typing ? typed(Speech ? '' : 'Tu navegador no reconoce la voz, así que aquí se escribe.') : mic();
    return () => { done = true; try { rec?.abort(); } catch { /* nada */ } $$('button,input', say).forEach(b => (b.disabled = true)); };
  }

  next();
  return () => { dead = true; clearTimeout(advance); clearInterval(tick); stop(); };
}

/* ================= sudoku ================= */
export function playSudoku({ el, cfg, seed, resume, versus, onSave, onScore, onEnd, onQuit }) {
  const g = makeSudoku(cfg, seed), { n, bh, bw } = SIZES[cfg.size], N = n * n;
  const s = resume || { vals: [...g.puzzle], notes: Array(N).fill(0), errors: 0, hints: 0, ms: 0 };
  let sel = g.puzzle.indexOf(0), noting = false, undo = [], dead = false, t0 = performance.now();
  const spent = () => s.ms + (t0 === Infinity ? 0 : performance.now() - t0), worth = () => sudokuScore(cfg.points, s.errors, s.hints);
  mount(el, `<section class="game g-sudoku"><header class="bar"><button class="round" data-do="quit" aria-label="Salir del juego">${icon('x')}</button>
      <h1>Sudoku ${n} × ${n}<small>Nivel ${cfg.level}</small></h1><span class="tag time">0:00</span><span class="tag pts"><b></b> pts</span></header>
    <div class="sdk"><div class="board" style="--n:${n}" role="grid" aria-label="Tablero de sudoku">${g.puzzle.map((v, i) => {
      const x = i % n, y = (i / n) | 0; return `<button class="c${v ? ' fix' : ''}${x % bw === bw - 1 && x < n - 1 ? ' br' : ''}${y % bh === bh - 1 && y < n - 1 ? ' bb' : ''}" data-i="${i}" tabindex="-1"></button>`; }).join('')}</div>
    <div class="ctl"><div class="tools"><button data-do="undo">${icon('arrow-counter-clockwise')}<span>Deshacer</span></button><button data-do="erase">${icon('eraser')}<span>Borrar</span></button><button data-do="notes" aria-pressed="false">${icon('pencil-simple')}<span>Notas</span></button><button data-do="hint">${icon('lightbulb')}<span>Pista</span></button></div>
      <div class="keys" style="--k:${n === 9 ? 5 : n === 6 ? 3 : 4}">${Array.from({ length: n }, (_, i) => `<button data-do="put" data-v="${i + 1}">${i + 1}<small></small></button>`).join('')}</div>
      <p class="tip" aria-live="polite"></p></div></div></section>`,
    { quit: () => onQuit(), undo: back, erase: () => put(0), notes: () => { noting = !noting; draw(); }, hint, put: v => put(+v) });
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
    $('[data-do=notes]', el).setAttribute('aria-pressed', noting); $('.pts b', el).textContent = worth();
  }
  const persist = () => { onSave?.({ ...s, ms: Math.round(spent()) }); onScore?.({ score: 0, correct: 0, total: 1, ms: Math.round(spent()) }); };
  function put(v) {
    if (dead || g.puzzle[sel] || (s.vals[sel] && s.vals[sel] === g.solution[sel])) return;
    undo.push([sel, s.vals[sel], [...s.notes]]);
    if (noting && v) { if (!s.vals[sel]) s.notes[sel] ^= 1 << v; }
    else {
      s.vals[sel] = v; if (!v) s.notes[sel] = 0;
      if (v && v !== g.solution[sel]) { s.errors++; sound('no'); tip.textContent = `Ese no va ahí. ${s.errors === 1 ? 'Llevas 1 error' : `Llevas ${s.errors} errores`}, cada uno resta un 5 %.`; }
      else if (v) { sound('tap'); tip.textContent = ''; s.notes = s.notes.map((m, i) => (peers(i, sel) ? m & ~(1 << v) : m)); }
    }
    draw(); persist(); check();
  }
  function back() { const u = undo.pop(); if (!u || dead) return; [sel, s.vals[u[0]], s.notes] = [u[0], u[1], u[2]]; draw(); persist(); }
  function hint() {
    if (dead) return; if (s.vals[sel] === g.solution[sel]) sel = s.vals.findIndex((v, i) => v !== g.solution[i]);
    s.hints++; s.vals[sel] = g.solution[sel]; s.notes = s.notes.map((m, i) => (peers(i, sel) ? m & ~(1 << s.vals[sel]) : m)); undo = [];
    tip.textContent = 'Cada pista resta un 15 % de los puntos.'; draw(); cells[sel].classList.add('hinted'); persist(); check();
  }
  function check() {
    if (s.vals.some((v, i) => v !== g.solution[i])) return;
    dead = true; clearInterval(tick); const ms = Math.round(spent()); sound('win');
    cells.forEach((c, i) => { c.style.animationDelay = `${(((i / n) | 0) + (i % n)) * 45}ms`; c.classList.add('done'); });
    setTimeout(() => onEnd({ points: worth(), correct: 1, total: 1, ms, log: [{ ok: true, diff: 1, points: worth() }], sudoku: { size: n, level: cfg.level }, errors: s.errors, hints: s.hints }), calm() ? 200 : 1300);
  }
  const key = e => {
    if (dead || $('#layer').childElementCount) return;
    const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[e.key];
    if (mv) { const t = sel + mv; if (t >= 0 && t < N && (Math.abs(mv) > 1 || ((t / n) | 0) === ((sel / n) | 0))) sel = t; draw(); }
    else if (+e.key >= 1 && +e.key <= n) put(+e.key); else if (['Backspace', 'Delete', '0'].includes(e.key)) put(0); else if (e.key === 'n') { noting = !noting; draw(); } else return;
    e.preventDefault();
  };
  document.addEventListener('keydown', key);
  const pause = () => { if (document.hidden) { s.ms = spent(); t0 = Infinity; } else if (t0 === Infinity) t0 = performance.now(); };
  if (!versus) document.addEventListener('visibilitychange', pause);
  const tick = setInterval(() => { if (t0 !== Infinity) $('.time', el).textContent = clock(spent()); }, 500);
  draw(); persist();
  return () => { if (!dead) { persist(); } dead = true; clearInterval(tick); document.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', pause); };
}
