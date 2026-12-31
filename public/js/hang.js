// Ahorcado: cinco palabras o frases por ronda. Seis letras falladas completan el muñeco y cuestan una oportunidad.
import { makeRound, pointsFor, secondsFor, cfgLevel, starsFor, LIVES } from './core.js';
import { plain, isLetter, hangPoints, HANG_TRIES } from './frases.js';
import { seenIn, markSeen } from './store.js';
import { countdown, heartsHtml, timeHtml, paintTime } from './play.js';
import { $, $$, esc, icon, mount, sound, calm, burst, countUp } from './ui.js';
import { live } from './stage.js';
import { gallows } from './toys.js';

const ROWS = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'];
export function playHang({ el, cfg, seed, versus, onScore, onEnd, onQuit }) {
  const lv = cfgLevel(cfg), qs = makeRound('words', cfg, seed, versus ? [] : seenIn('words')), log = [], base = pointsFor(lv);
  let n = -1, points = 0, lives = LIVES, open = false, dead = false, tried = new Set(), misses = 0, advance = null, doll = null, joy = 0;
  mount(el, `<section class="game g-words"><header class="bar"><button class="round" data-do="quit" aria-label="Salir del juego">${icon('x')}</button><div class="segs" role="img" aria-label="Progreso">${qs.map(() => '<i></i>').join('')}</div>${heartsHtml(lives)}<span class="tag pts"><b>0</b> pts</span></header>${timeHtml}
    <div class="stage hang"><div class="doll"><canvas role="img"></canvas></div><div class="says"><p class="lv"><span class="hint"></span><span class="worth"></span></p><p class="phrase" aria-live="polite"></p></div>
      <div class="abc" role="group" aria-label="Letras">${ROWS.map(r => `<div>${[...r].map(c => `<button data-c="${c}">${c}</button>`).join('')}</div>`).join('')}</div></div><div class="fb" aria-live="assertive"></div></section>`, { quit: () => onQuit(), next: () => next() });
  const root = $('.game', el), fb = $('.fb', el), phrase = $('.phrase', el), cv = $('.doll canvas', el), keys = $$('.abc button', el);
  const clk = countdown({ paused: () => !versus && (document.hidden || $('#layer').childElementCount > 0), onTick: (l, t) => paintTime(el, l, t, x => String(Math.ceil(x / 1000))), onEnd: () => open && finish(false, '¡Se acabó el tiempo!') });
  const worth = () => hangPoints(base, misses);

  /** Muestra las letras acertadas y ajusta el tamaño para que quepa la frase sin partir palabras. */
  function letters(all) {
    phrase.innerHTML = qs[n].text.split(' ').map(word => `<span>${[...word].map(c => { const l = isLetter(c), on = !l || tried.has(plain(c)); return l ? `<i class="${on ? 'on' : all ? 'late' : ''}">${on || all ? esc(c.toUpperCase()) : ''}</i>` : `<b>${esc(c)}</b>`; }).join('')}</span>`).join('');
    phrase.setAttribute('aria-label', [...qs[n].text].map(c => (!isLetter(c) ? c : tried.has(plain(c)) || all ? c : ' guion ')).join(''));
  }
  function fitText() {
    if (n < 0) return; const box = phrase.parentElement, long = Math.max(...qs[n].text.split(' ').map(x => x.length)); let z = Math.min(54, (box.clientWidth - 8) / long);
    const room = box.clientHeight - $('.lv', box).offsetHeight - 14; for (; z > 13; z--) { phrase.style.setProperty('--z', z + 'px'); if (phrase.scrollHeight <= room && phrase.scrollWidth <= box.clientWidth) break; }
  }
  const show = () => { doll.parts.forEach((p, i) => { p.visible = i < misses; }); doll.mood(misses); cv.setAttribute('aria-label', `Muñeco del ahorcado: ${misses} de ${HANG_TRIES} fallos`); };

  function guess(c) {
    if (!open || tried.has(c)) return; tried.add(c); const ok = [...qs[n].text].some(x => plain(x) === c), b = keys.find(k => k.dataset.c === c); b.disabled = true; b.classList.add(ok ? 'ok' : 'no');
    if (ok) { letters(); sound('star'); joy = 1; if ([...qs[n].text].every(x => !isLetter(x) || tried.has(plain(x)))) finish(true); return; }
    misses++; show(); if (misses < HANG_TRIES) { sound('no'); $('.worth', el).textContent = `+${worth()}`; if (!calm()) cv.animate([{ transform: 'none' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], 260); } else finish(false);
  }
  function finish(ok, title) {
    if (!open || dead) return; open = false; clk.stop(); const p = ok ? worth() : 0; points += p; log.push({ ok, diff: qs[n].diff, mode: 'hang', points: p });
    onScore?.({ score: points, correct: log.filter(a => a.ok).length, total: qs.length, ms: Math.round(clk.spent) });
    $$('.segs i', el)[n].className = ok ? 'ok' : 'no'; sound(ok ? 'ok' : 'no'); letters(true); keys.forEach(k => { k.disabled = true; });
    if (ok) { countUp($('.pts b', el), points, { from: points - p, ms: 450 }); burst(fb, { n: 26, y: 0.5, power: 0.7 }); } else { lives--; $('.hearts', el).outerHTML = heartsHtml(lives); $$('.hearts i', el)[lives].classList.add('gone'); }
    root.classList.add(ok ? 'right' : 'wrong');
    fb.innerHTML = `<button class="card4 ${ok ? 'ok' : 'no'}" data-do="next"><span class="ic">${icon(ok ? 'check' : 'x')}</span><strong>${ok ? ['¡Adivinaste!', '¡Genial!', '¡Muy bien!'][n % 3] : title || '¡Casi!'}</strong>${ok ? `<em>+${p}</em>` : ''}<span class="told">Era <b>${esc(qs[n].text)}</b></span>${ok ? '' : `<small>${lives ? (lives === 1 ? 'Te queda 1 oportunidad' : `Te quedan ${lives} oportunidades`) : 'Sin oportunidades'}</small>`}<u aria-hidden="true"></u></button>`;
    const ms = ok ? 2000 : 3200; fb.firstElementChild.style.setProperty('--ms', ms + 'ms'); advance = setTimeout(next, ms);
  }
  function next() {
    clearTimeout(advance); if (dead || open) return; root.classList.remove('right', 'wrong'); fb.innerHTML = '';
    if (++n >= qs.length || !lives) { dead = true; clk.end(); const done = lives > 0; return onEnd({ points, correct: log.filter(a => a.ok).length, total: qs.length, ms: Math.round(clk.spent), log, done, stars: done ? starsFor(LIVES - lives) : 0 }); }
    const q = qs[n]; markSeen('words', [q.id]); tried = new Set(q.given); misses = 0; show(); $$('.segs i', el)[n].className = 'now';
    $('.hint', el).textContent = q.hint; $('.worth', el).textContent = `+${worth()}`; keys.forEach(k => { const on = tried.has(k.dataset.c); k.disabled = on; k.className = on ? 'ok' : ''; });
    open = true; letters(); fitText(); clk.start(secondsFor(q, lv));
  }
  doll = gallows(); const view = live(cv, { object: doll.group, rot: [0.06, -0.3, 0], sway: 0.16, bob: 0, zoom: 1.02, tick: (_, t) => { joy = Math.max(0, joy - 0.05); doll.swing(t, joy); } });
  $('.abc', el).onclick = e => { const b = e.target.closest('button'); if (b) guess(b.dataset.c); };
  const key = e => { if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || $('#layer').childElementCount) return; const c = plain(e.key); if (isLetter(c)) { e.preventDefault(); guess(c); } };
  document.addEventListener('keydown', key); const ro = new ResizeObserver(fitText); ro.observe(phrase.parentElement);
  next();
  return () => { dead = true; clearTimeout(advance); clk.end(); view.stop(); ro.disconnect(); document.removeEventListener('keydown', key); };
}
