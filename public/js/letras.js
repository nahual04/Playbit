// Sopa de letras y crucigrama: las dos pantallas. No hay oportunidades: se intenta cuanto haga falta mientras quede tiempo.
import { starsFor } from './core.js';
import { plain } from './frases.js';
import { makeSoup, makeCross, lettersScore, ray } from './palabras.js';
import { seenIn, markSeen } from './store.js';
import { countdown, timeHtml, paintTime } from './play.js';
import { $, $$, esc, icon, clock, mount, sound, calm, burst } from './ui.js';

const INKS = ['#ff8fa3', '#ffc53d', '#7ad0ff', '#c9a2ff', '#ffa657', '#63dcb8', '#f49ae0', '#a9c0ff'];
const shell = (g, title, level, body) => `<section class="game g-${g} g-light"><header class="bar"><button class="round" data-do="quit" aria-label="Salir del juego">${icon('x')}</button><h1>${title}<small>Nivel ${level}</small></h1><span class="tag left2">${icon('list-checks')}<b></b></span><span class="tag pts"><b>0</b> pts</span></header>${timeHtml}${body}</section>`;
/** Lo común a los dos: reloj, puntos por palabra, pistas y final. */
function board({ el, cfg, total, cost, versus, onScore, onEnd, reveal, stars }) {
  const api = { found: 0, hints: 0, dead: false, points: () => lettersScore(cfg.points, api.found, total, api.hints, cost) };
  const paused = () => !versus && (document.hidden || $('#layer').childElementCount > 0);
  const clk = countdown({ paused, onTick: (l, t) => paintTime(el, l, t, x => clock(Math.ceil(x / 1000) * 1000)), onEnd: () => finish(false) });
  let timer = 0;
  api.paint = () => { $('.left2 b', el).textContent = `${api.found}/${total}`; $('.pts b', el).textContent = api.points(); };
  api.report = () => { api.paint(); onScore?.({ score: api.points(), correct: api.found, total, ms: Math.round(clk.spent) }); };
  api.word = () => { api.found++; sound('ok'); api.report(); if (api.found === total) finish(true); };
  function finish(won) {
    if (api.dead) return; api.dead = true; clk.end(); api.report(); if (won) burst($('.game', el), { n: 40, y: 0.4 }); else { sound('no'); $('.tip', el).textContent = '¡Se acabó el tiempo!'; } reveal(won);
    const points = api.points(), log = Array.from({ length: api.found + (won ? 0 : 1) }, (_, i) => ({ ok: i < api.found, diff: 1, points: 0 }));
    timer = setTimeout(() => onEnd({ points, correct: api.found, total, ms: Math.round(clk.spent), log, done: won, stars: won ? stars(api.hints) : 0, hints: api.hints }), won ? (calm() ? 300 : 1300) : 3200);
  }
  api.start = () => { clk.start(cfg.secs); api.paint(); };
  api.stop = () => { api.dead = true; clk.end(); clearTimeout(timer); };
  return api;
}

/* ================= sopa de letras ================= */
export function playSoup({ el, cfg, seed, versus, onScore, onEnd, onQuit }) {
  const S = makeSoup(cfg.level, seed, versus ? [] : seenIn('soup')), n = S.size, got = new Map(), HINTS = 3; markSeen('soup', [S.theme]);
  let from = -1, to = -1, tapped = -1, cur = -1, drag = false;
  mount(el, shell('soup', 'Sopa de letras', cfg.level, `<div class="duo"><div class="fitbox"><div class="soup" style="--n:${n}" tabindex="0" role="application" aria-label="Sopa de letras de ${n} por ${n}. Muévete con las flechas y marca con Entrar la primera y la última letra"><svg viewBox="0 0 ${n} ${n}" aria-hidden="true"><g class="old"></g><line class="sel"/></svg>${S.grid.map(c => `<span>${c}</span>`).join('')}</div></div>
    <div class="side2"><p class="theme">${esc(S.theme)}</p><ul class="find">${S.words.map(w => `<li>${esc(w.text)}</li>`).join('')}</ul><div class="row2"><p class="tip" aria-live="polite">Desliza el dedo sobre cada palabra</p><button class="aid" data-do="hint">${icon('lightbulb')}Pista <b>${HINTS}</b></button></div></div></div>`), { quit: () => onQuit(), hint });
  const box = $('.soup', el), cells = $$('.soup span', el), items = $$('.find li', el), line = $('.sel', box), tip = $('.tip', el);
  const B = board({ el, cfg, total: S.words.length, cost: 0.15, versus, onScore, onEnd, stars: starsFor, reveal: () => S.words.forEach((w, i) => { if (!got.has(i)) stroke(w.cells, '#ffffff', 'late'); }) });
  const ends = (l, c) => { const a = c[0], b = c.at(-1); l.setAttribute('x1', a % n + 0.5); l.setAttribute('y1', ((a / n) | 0) + 0.5); l.setAttribute('x2', b % n + 0.5001); l.setAttribute('y2', ((b / n) | 0) + 0.5); };
  function stroke(c, color, cls = '') { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); ends(l, c); l.setAttribute('stroke', color); l.setAttribute('class', cls); $('.old', box).append(l); }
  const show = () => { const on = from >= 0 && to >= 0; line.style.opacity = on ? 1 : 0; if (on) ends(line, ray(n, from, to)); cells.forEach((c, i) => c.classList.toggle('cur', i === cur)); };
  const cellAt = e => { const r = box.getBoundingClientRect(), b = box.clientLeft, x = Math.floor(((e.clientX - r.left - b) / (r.width - 2 * b)) * n), y = Math.floor(((e.clientY - r.top - b) / (r.height - 2 * b)) * n), lim = v => Math.max(0, Math.min(n - 1, v)); return lim(y) * n + lim(x); };
  function mark(a, b) {
    const c = ray(n, a, b), w = c.map(i => S.grid[i]).join(''), back = [...w].reverse().join(''), i = S.words.findIndex((x, k) => !got.has(k) && (x.word === w || x.word === back)); if (c.length < 2) return false;
    if (i < 0) { sound('key'); const dup = S.words.find(x => x.word === w || x.word === back); tip.textContent = dup ? `${dup.text} ya está marcada` : 'Ahí no hay ninguna. Sigue buscando'; return false; }
    const color = INKS[got.size % INKS.length]; got.set(i, color); stroke(S.words[i].cells, color); items[i].classList.add('ok'); items[i].style.setProperty('--k', color); items[i].setAttribute('aria-label', `${S.words[i].text}, encontrada`);
    S.words[i].cells.forEach((q, j) => { cells[q].classList.remove('clue'); if (!calm()) cells[q].animate([{ transform: 'none' }, { transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 300, delay: j * 35 }); }); tip.textContent = `¡Bien! ${S.words[i].text}`; B.word(); return true;
  }
  function hint() {
    if (B.dead || B.hints >= HINTS) return; const i = S.words.findIndex((w, k) => !got.has(k) && !w.hinted); if (i < 0) return; S.words[i].hinted = true; B.hints++; sound('star'); cells[S.words[i].cells[0]].classList.add('clue');
    tip.textContent = `${S.words[i].text} empieza en la letra marcada`; $('.aid b', el).textContent = HINTS - B.hints; $('.aid', el).disabled = B.hints >= HINTS; B.report();
  }
  /* se marca deslizando, o tocando la primera y la última letra */
  box.onpointerdown = e => { if (B.dead || e.button) return; e.preventDefault(); box.focus({ preventScroll: true }); cur = -1; try { box.setPointerCapture(e.pointerId); } catch { /* sin captura */ } drag = true; from = to = cellAt(e); show(); };
  box.onpointermove = e => { if (!drag) return; const i = cellAt(e); if (i !== to) { to = i; if (tapped >= 0 && i !== from) tapped = -1; show(); } };
  box.onpointerup = () => {
    if (!drag) return; drag = false; if (B.dead) return;
    if (from === to) { if (tapped >= 0 && tapped !== from) { mark(tapped, from); tapped = from = to = -1; } else if (tapped === from) tapped = from = to = -1; else { tapped = from; sound('key'); tip.textContent = 'Ahora toca la última letra'; } return show(); }
    mark(from, to); tapped = from = to = -1; show();
  };
  box.onpointercancel = () => { drag = false; tapped = from = to = -1; show(); };
  box.onkeydown = e => {
    const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (B.dead || (!mv && e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); if (cur < 0) { cur = 0; return show(); }
    if (mv) { const x = Math.max(0, Math.min(n - 1, cur % n + mv[0])), y = Math.max(0, Math.min(n - 1, ((cur / n) | 0) + mv[1])); cur = y * n + x; if (tapped >= 0) { from = tapped; to = cur; } tip.textContent = `Letra ${S.grid[cur]}`; } else if (tapped < 0) tapped = from = to = cur; else { mark(tapped, cur); tapped = from = to = -1; }
    show();
  };
  B.start(); B.report(); return B.stop;
}

/* ================= crucigrama ================= */
const ROWS = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'];
export function playCross({ el, cfg, seed, versus, onScore, onEnd, onQuit }) {
  const X = makeCross(cfg.level, seed, versus ? [] : seenIn('cross')), { w, h, cells: key, words } = X, vals = Array(key.length).fill(''), solved = new Set(), nums = {}; markSeen('cross', words.map(p => p.text));
  words.forEach(p => { nums[p.cells[0]] = p.n; });
  let at = 0, sel = words[0].cells[0]; // palabra y casilla elegidas
  const list = across => `<h2>${across ? 'Horizontales' : 'Verticales'}</h2><ol>${words.map((p, i) => (p.across === across ? `<li><button data-do="word" data-v="${i}"><b>${p.n}</b><span>${esc(p.clue)}</span></button></li>` : '')).join('')}</ol>`;
  mount(el, shell('cross', 'Crucigrama', cfg.level, `<div class="duo"><div class="fitbox" style="--a:${w};--b:${h}"><div class="xw" style="--a:${w};--b:${h}" role="grid" aria-label="Crucigrama">${key.map((c, i) => (c ? `<button class="xc" data-i="${i}" tabindex="-1">${nums[i] ? `<small>${nums[i]}</small>` : ''}<b></b></button>` : '<i></i>')).join('')}</div></div>
    <div class="side2"><div class="ask3"><button class="round" data-do="go" data-v="-1" aria-label="Pista anterior">${icon('arrow-left')}</button><p aria-live="polite"><small></small><span></span></p><button class="round" data-do="go" data-v="1" aria-label="Pista siguiente">${icon('arrow-right')}</button></div><div class="clues">${list(true)}${list(false)}</div></div>
    <div class="typer"><div class="row2"><p class="tip" aria-live="polite">Toca una casilla y escribe</p><button class="aid" data-do="hint">${icon('lightbulb')}Dame una letra</button></div><div class="abc" role="group" aria-label="Letras">${ROWS.map((r, i) => `<div>${[...r].map(c => `<button data-c="${c}">${c}</button>`).join('')}${i === 2 ? `<button class="del" data-c="del" aria-label="Borrar">${icon('backspace')}</button>` : ''}</div>`).join('')}</div></div></div>`),
  { quit: () => onQuit(), go: v => pick((at + +v + words.length) % words.length), word: v => pick(+v), hint });
  const cell = Object.fromEntries($$('.xc', el).map(b => [b.dataset.i, b])), tip = $('.tip', el), clues = $$('.clues button', el);
  const B = board({ el, cfg, total: words.length, cost: 0.08, versus, onScore, onEnd, stars: k => (k < 2 ? 3 : k < 5 ? 2 : 1), reveal: won => { if (!won) key.forEach((c, i) => { if (c && !fixed(i)) { vals[i] = c; cell[i].classList.add('late'); } }); else Object.values(cell).forEach((b, i) => { b.style.animationDelay = `${i * 18}ms`; b.classList.add('hop'); }); draw(); } });
  const fixed = i => words.some((p, k) => solved.has(k) && p.cells.includes(i));
  const full = p => p.cells.every(i => vals[i]), right = p => p.cells.every(i => vals[i] === key[i]);
  function draw() {
    const p = words[at]; for (const [i, b] of Object.entries(cell)) { const ok = fixed(+i); b.lastElementChild.textContent = vals[i]; b.classList.toggle('in', p.cells.includes(+i)); b.classList.toggle('sel', +i === sel && !B.dead); b.classList.toggle('ok', ok); b.classList.toggle('bad', !!vals[i] && vals[i] !== key[i] && words.some(q => q.cells.includes(+i) && full(q))); b.setAttribute('aria-label', `Fila ${((i / w) | 0) + 1}, columna ${i % w + 1}, ${vals[i] || 'vacía'}`); }
    $('.ask3 small', el).textContent = `${p.n} ${p.across ? 'horizontal' : 'vertical'}, ${p.word.length} letras`; const s = $('.ask3 span', el); if (s.textContent !== p.clue) s.textContent = p.clue;
    const f = $('.fitbox', el); if (f.scrollHeight > f.clientHeight + 1 || f.scrollWidth > f.clientWidth + 1) { const b = cell[sel].getBoundingClientRect(), r = f.getBoundingClientRect(); f.scrollBy({ left: b.left + b.width / 2 - r.left - r.width / 2, top: b.top + b.height / 2 - r.top - r.height / 2, behavior: calm() ? 'instant' : 'smooth' }); }
    clues.forEach(b => { const k = +b.dataset.v; b.classList.toggle('on', k === at); b.classList.toggle('ok', solved.has(k)); });
  }
  const open = p => p.cells.find(i => !vals[i]) ?? p.cells.find(i => !fixed(i)) ?? p.cells[0];
  function pick(k) { at = k; sel = open(words[k]); draw(); const b = clues.find(c => +c.dataset.v === k); if (b.offsetParent) b.scrollIntoView({ block: 'nearest' }); }
  const nextWord = () => { for (let d = 1; d <= words.length; d++) { const k = (at + d) % words.length; if (!solved.has(k)) return pick(k); } draw(); };
  function check() { // una casilla puede cerrar dos palabras a la vez
    let good = null; words.forEach((p, k) => { if (!solved.has(k) && right(p)) { solved.add(k); good = p; p.cells.forEach((i, j) => { if (!calm()) cell[i].animate([{ transform: 'none' }, { transform: 'translateY(-6px)' }, { transform: 'none' }], { duration: 280, delay: j * 40 }); }); B.word(); } });
    if (good) { if (!B.dead) tip.textContent = `¡Bien! ${good.text}`; if (solved.has(at) && !B.dead) nextWord(); else draw(); return true; }
    if (full(words[at])) { sound('no'); tip.textContent = 'Revisa las letras rojas y cámbialas'; } draw(); return false;
  }
  function type(c) {
    if (B.dead) return; const p = words[at], j = p.cells.indexOf(sel);
    if (c === 'del') { if (vals[sel] && !fixed(sel)) vals[sel] = ''; else { let k = j - 1; while (k >= 0 && fixed(p.cells[k])) k--; if (k >= 0) { sel = p.cells[k]; vals[sel] = ''; } } sound('key'); return draw(); }
    if (!fixed(sel)) { vals[sel] = c; sound('key'); }
    const here = sel; for (let k = j + 1; k < p.cells.length; k++) if (!fixed(p.cells[k])) { sel = p.cells[k]; break; }
    if (vals[here] === c) check();
  }
  function hint() {
    if (B.dead) return; const p = words[at], i = vals[sel] !== key[sel] ? sel : p.cells.find(q => vals[q] !== key[q]); if (i === undefined) return nextWord();
    B.hints++; vals[i] = key[i]; sel = i; sound('star'); tip.textContent = 'Cada letra resta un 8 % de los puntos'; const j = p.cells.indexOf(i), after = p.cells.slice(j + 1).find(q => !fixed(q) && !vals[q]); if (after !== undefined) sel = after; B.report(); check();
  }
  $('.xw', el).onclick = e => {
    const b = e.target.closest('.xc'); if (!b || B.dead) return; const i = +b.dataset.i, mine = words.map((p, k) => k).filter(k => words[k].cells.includes(i));
    if (i === sel && mine.length > 1) at = mine.find(k => k !== at); else if (!mine.includes(at)) at = mine.find(k => !solved.has(k)) ?? mine[0]; sel = i; draw();
  };
  $('.abc', el).onclick = e => { const b = e.target.closest('button'); if (b) type(b.dataset.c); };
  const press = e => {
    if (B.dead || e.ctrlKey || e.metaKey || e.altKey || $('#layer').childElementCount) return; const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (mv) { const x = sel % w + mv[0], y = ((sel / w) | 0) + mv[1], i = y * w + x; if (x >= 0 && y >= 0 && x < w && y < h && key[i]) { sel = i; const mine = words.map((p, k) => k).filter(k => words[k].cells.includes(i)); at = mine.find(k => words[k].across === !!mv[0]) ?? mine[0]; draw(); } }
    else if (e.key === 'Backspace' || e.key === 'Delete') type('del'); else if (e.key === 'Tab') pick((at + (e.shiftKey ? -1 : 1) + words.length) % words.length); else if (e.key.length === 1 && /[A-ZÑ]/.test(plain(e.key))) type(plain(e.key)); else return;
    e.preventDefault();
  };
  document.addEventListener('keydown', press); B.start(); B.report(); draw();
  return () => { B.stop(); document.removeEventListener('keydown', press); };
}
