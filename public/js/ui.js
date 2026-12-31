// Piezas de interfaz compartidas
import { ICONS } from './icons.js';
import { state } from './store.js';
import { paint, animate } from './stage.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${ICONS[n]}</svg>`;
export const img = (m, px = 192, cls = '') => `<img class="m ${cls}" data-m="${esc(m)}" data-px="${px}" alt="" draggable="false">`;
export const canvas = (m, o, cls = '') => `<canvas class="${cls}" data-live="${esc(m)}" data-o='${JSON.stringify(o || {})}' aria-hidden="true"></canvas>`;
export const num = n => Number(n || 0).toLocaleString('es', { useGrouping: 'always' });
export const clock = ms => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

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

/* ---------- sonido ---------- */
let ac;
const NOTES = { ok: [[660, 0, 0.09], [990, 0.08, 0.14]], no: [[220, 0, 0.16], [165, 0.1, 0.2]], tap: [[520, 0, 0.04]], win: [[523, 0, 0.12], [659, 0.1, 0.12], [784, 0.2, 0.12], [1047, 0.3, 0.3]] };
export function sound(n) {
  if (!state.sound) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    for (const [f, at, len] of NOTES[n]) {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
      o.type = n === 'no' ? 'triangle' : 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.02);
    }
  } catch { /* sin audio */ }
  if (n === 'no') navigator.vibrate?.(60);
}

export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* plan B */ }
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* no disponible */ }
  t.remove(); return ok;
}
