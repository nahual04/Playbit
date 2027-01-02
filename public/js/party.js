// Celebraciones a pantalla completa: subida de nivel y logros. Se muestran de una en una y nunca durante una partida.
import { TROPHIES, AVATARS } from './models.js';
import { state, save, checkAchievements } from './store.js';
import { $, $$, esc, icon, img, canvas, mount, sound, burst, calm } from './ui.js';

const queue = [];
let now = null, blocked = () => false, whenDone = null;
export const setBlocked = f => (blocked = f);
export function flush() {
  if (now?.isConnected || blocked()) return;
  const next = queue.shift(); if (next) next(); else { const f = whenDone; whenDone = null; f?.(); }
}
/** Ejecuta f cuando no quede ninguna celebración pendiente. */
export function afterParty(f) { whenDone = f; flush(); }
export const dropParty = () => { whenDone = null; };

const spark = (n = 7) => `<div class="sparks" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="left:${[12, 84, 20, 90, 8, 74, 48][i]}%;top:${[30, 34, 52, 58, 66, 12, 8][i]}%;--s:${[26, 16, 20, 24, 15, 18, 14][i]}px;animation-delay:${i * 0.35}s"></i>`).join('')}</div>`;

function show(cls, label, html, { style = '', onopen, onclose, acts = {} } = {}) {
  const w = document.createElement('div'), back = document.activeElement;
  w.className = 'party ' + cls; w.style.cssText = style; w.tabIndex = -1;
  w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', label);
  const born = performance.now();
  const close = () => {
    if (now !== w) return; now = null; document.removeEventListener('keydown', key, true); w.classList.add('out'); sound('whoosh');
    setTimeout(() => { w.remove(); if (back?.isConnected) back.focus?.({ preventScroll: true }); onclose?.(); flush(); }, calm() ? 0 : 240);
  };
  const key = e => { if (e.key === 'Tab') { const f = $$('button', w), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length]?.focus(); } else if (['Escape', 'Enter', ' '].includes(e.key) && !(e.key !== 'Escape' && document.activeElement?.dataset?.do === 'shelf')) { e.preventDefault(); e.stopPropagation(); if (performance.now() - born > 500) close(); } };
  now = w; document.body.append(w);
  mount(w, `<div class="rays" aria-hidden="true"></div>${spark()}${html}<button class="tapgo" data-do="ok">Toca para continuar</button>`, acts);
  const inner = w.onclick;
  w.onclick = e => { inner(e); if (!e.defaultPrevented && performance.now() - born > 500) close(); }; // toda la pantalla cierra
  document.addEventListener('keydown', key, true); w.focus({ preventScroll: true }); onopen?.(w);
}

/** El siguiente premio que da un nivel. */
export const nextItem = lv => [...TROPHIES.map(t => ({ ...t, m: 'trofeo:' + t.id, k: 'Trofeo' })), ...AVATARS.map(a => ({ ...a, m: 'avatar:' + a.id, k: 'Avatar' }))].filter(x => x.level > lv).sort((a, b) => a.level - b.level)[0];

const HEX = 'M100 14 L178 58 V146 L100 190 L22 146 V58 Z';
export function levelUp({ after, trophies = [], avatars = [] }) {
  queue.push(() => {
    const items = [...trophies.map(t => ({ m: 'trofeo:' + t.id, n: t.name, k: 'Trofeo', t: t.id })), ...avatars.map(a => ({ m: 'avatar:' + a.id, n: a.name, k: 'Avatar' }))], next = nextItem(after);
    const cards = items.length ? items : next ? [{ m: next.m, n: next.name, k: `${next.k} del nivel ${next.level}`, soon: true }] : [];
    show('lup', `Subiste al nivel ${after}`, `<h1>¡Subes de<br>nivel!</h1>
      <div class="hexa"><svg viewBox="0 0 200 204" aria-hidden="true"><defs><linearGradient id="hxa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3df0b4"/><stop offset="1" stop-color="#3aa0f0"/></linearGradient><linearGradient id="hxb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ff0d4"/><stop offset="1" stop-color="#5cbcf8"/></linearGradient></defs>
        <path d="${HEX}" fill="url(#hxa)" stroke="url(#hxa)" stroke-width="22" stroke-linejoin="round"/><path d="${HEX}" fill="url(#hxb)" stroke="#9ff7ee" stroke-width="3" stroke-linejoin="round" transform="translate(5 5.1) scale(.95)"/></svg><b class="${after > 9 ? 'two2' : ''}">${after}</b><span>Nivel</span></div>
      ${cards.length ? `<h2>${items.length ? 'Desbloqueaste' : 'Sigue así'}</h2><p class="lime">${items.length ? (items.length === 1 ? '1 premio nuevo' : `${items.length} premios nuevos`) : 'Tu próximo premio'}</p>
      <ul class="n${Math.min(cards.length, 3)}">${cards.map((c, i) => `<li style="--i:${i}" class="${c.soon ? 'soon' : ''}">${img(c.m, 256)}<b>${esc(c.n)}</b><small>${c.k}</small>${c.t && state.shelf.includes(null) ? `<button data-do="shelf" data-v="${c.t}">Poner en repisa</button>` : ''}</li>`).join('')}</ul>` : '<h2>Lo tienes todo desbloqueado</h2>'}`, {
      onopen: w => { sound('level'); burst(w, { n: 60, y: 0.42, power: 1.2, delay: 350 }); },
      acts: { shelf: (id, b, e) => { e.preventDefault(); const i = state.shelf.indexOf(null); if (i >= 0 && !state.shelf.includes(id)) { state.shelf[i] = id; save(); sound('star'); checkAchievements().forEach(a => achieve(a)); } b.textContent = 'En tu repisa'; b.disabled = true; } },
    });
  });
  flush();
}

// Un color propio para cada logro: [arriba, abajo, rayos]
const PAINT = [['#7b3ff2', '#4a1fc4', '#9d6bff'], ['#e0287d', '#a3125c', '#ff5fa6'], ['#0b8a6b', '#056150', '#1fb18d'], ['#d9480f', '#a62f05', '#ff7a3d'], ['#1769e0', '#0b3fa8', '#4a94ff'], ['#b3261e', '#7d120d', '#e6524a']];
export const paintOf = i => PAINT[i % PAINT.length];
export function achieve(a, i = a.i) {
  queue.push(() => { const got = state.ach[a.id], [c1, c2, c3] = paintOf(i), n = Math.min(a.goal, a.now());
    show('ach' + (got ? '' : ' lock'), got ? `Logro conseguido: ${a.name}` : `Logro pendiente: ${a.name}`, `<p class="lime">${got ? '¡Logro conseguido!' : 'Logro pendiente'}</p>
      ${canvas('logro:' + a.id, { sway: got ? 0.75 : 0.2, bob: 0.08, rot: [0.02, 0.1, 0] }, 'medal3')}<h1>${esc(a.name)}</h1><p class="what">${esc(a.desc)}</p>
      ${got ? `<p class="when">${new Date(got).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })}</p>` : `<div class="goal"><i style="transform:scaleX(${n / a.goal})"></i></div><p class="when">Llevas ${n.toLocaleString('en-US')} de ${a.goal.toLocaleString('en-US')}</p>`}`,
    { style: `--c1:${c1};--c2:${c2};--c3:${c3}`, onopen: w => { if (!got) return sound('tap'); sound('award'); burst(w, { n: 56, y: 0.4, power: 1.15, delay: 300 }); } });
  });
  flush();
}
