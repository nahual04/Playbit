// Piezas de interfaz compartidas
import { ICONS } from './icons.js';
import { calm } from './fx.js';
import { paint, animate } from './stage.js';
export { calm, sound, burst, countUp, speak, hush, listening } from './fx.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${ICONS[n]}</svg>`;
export const img = (m, px = 192, cls = '') => `<img class="m ${cls}" data-m="${esc(m)}" data-px="${px}" alt="" draggable="false">`;
export const canvas = (m, o, cls = '') => `<canvas class="${cls}" data-live="${esc(m)}" data-o='${JSON.stringify(o || {})}' aria-hidden="true"></canvas>`;
/** Miles separados por coma: 12,450 */
export const num = n => Number(n || 0).toLocaleString('en-US');
export const clock = ms => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const wait = ms => new Promise(r => setTimeout(r, ms));

/** Pone HTML en un elemento, pinta sus modelos 3D y conecta los clics de [data-do]. */
export function mount(el, html, acts = {}) {
  el.innerHTML = html; paint(el); animate(el);
  el.onclick = e => { const b = e.target.closest('[data-do]'); if (b && el.contains(b) && !b.disabled) acts[b.dataset.do]?.(b.dataset.v, b, e); };
  return el;
}

export function toast(text, m) {
  const t = document.createElement('div'); t.className = 'toast';
  t.innerHTML = (m ? img(m, 96) : '') + `<span>${esc(text)}</span>`;
  $('#toasts').append(t); paint(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3200);
}

/** Hoja modal inferior (centrada en pantallas anchas). */
export function sheet(html, acts = {}, { cls = '', label = 'Opciones', onclose } = {}) {
  const back = document.activeElement, w = document.createElement('div');
  w.className = 'scrim'; w.innerHTML = `<section class="sheet ${cls}" role="dialog" aria-modal="true" aria-label="${esc(label)}" tabindex="-1"><button class="x" data-do="close" aria-label="Cerrar">${icon('x')}</button><div class="in"></div></section>`;
  const box = $('.sheet', w), inner = $('.in', w);
  let open = true;
  const close = () => { if (!open) return; open = false; w.classList.add('out'); document.removeEventListener('keydown', key, true); setTimeout(() => w.remove(), calm() ? 0 : 220); back?.isConnected && back.focus?.({ preventScroll: true }); onclose?.(); };
  const key = e => {
    if ($('#layer').lastElementChild !== w) return;
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'Tab') { const f = $$('button:not(:disabled),input,a[href]', box); if (!f.length) return; const a = document.activeElement; if (e.shiftKey && (a === f[0] || a === box)) { f.at(-1).focus(); e.preventDefault(); } else if (!e.shiftKey && a === f.at(-1)) { f[0].focus(); e.preventDefault(); } }
  };
  document.addEventListener('keydown', key, true);
  w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-do=close]')) close(); });
  $('#layer').append(w); mount(inner, html, acts); box.focus({ preventScroll: true });
  return { close, el: inner, set: h => mount(inner, h, acts) };
}

export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* plan B */ }
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* no disponible */ }
  t.remove(); return ok;
}
