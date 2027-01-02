// Sonido sintetizado (sin archivos) y efectos visuales reutilizables.
import { state } from './store.js';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- sonido: [frecuencia, inicio, duración, onda, volumen, frecuencia final] ---------- */
let ac, mute = false, stale = false, beat = -1, beatAt = 0;
const fresh = () => { try { ac?.close(); } catch { /* ya cerrado */ } ac = new (window.AudioContext || window.webkitAudioContext)(); stale = false; beatAt = 0; ac.onstatechange = () => { beatAt = 0; }; };
/** Deja el sonido listo. El teléfono lo apaga con una llamada, otra app, el micrófono o al ir a segundo plano, y no siempre lo
    devuelve: si está parado se reanuda, y si dice estar en marcha pero su reloj no avanza, se crea de nuevo. */
function wake() {
  if (!ac || ac.state === 'closed') fresh();
  else if (ac.state === 'running') { const now = performance.now(); if (!beatAt) { beat = ac.currentTime; beatAt = now; } else if (now - beatAt > 400) { if (ac.currentTime === beat) fresh(); else { beat = ac.currentTime; beatAt = now; } } }
  return ac.state === 'running' ? Promise.resolve() : ac.resume();
}
/** Con cada toque se intenta recuperar: sin un toque, el navegador puede negarse. Si ni así vuelve, el siguiente toque lo crea de nuevo. */
function revive() {
  if (!state.sound || !ac || silent()) return;
  try { if (stale) fresh(); wake().catch(() => {}); const was = ac; if (ac.state !== 'running') setTimeout(() => { if (ac === was && ac.state !== 'running' && !mute) stale = true; }, 600); } catch { /* sin audio */ }
}
for (const e of ['pointerdown', 'pointerup', 'keydown']) document.addEventListener(e, revive, true);
document.addEventListener('visibilitychange', () => { beatAt = 0; if (!document.hidden) revive(); });
/** La app solo calla mientras el micrófono está encendido en pantalla. */
const silent = () => { if (mute && !document.querySelector('.mic.on')) listening(false); return mute; };
const arp = (fs, step, len, w = 'triangle', v = 0.13) => fs.map((f, i) => [f, i * step, len, w, v]);
const NOTES = {
  tap: [[620, 0, 0.06, 'sine', 0.09, 880]],
  key: [[440, 0, 0.05, 'triangle', 0.1, 520]],
  go: [[330, 0, 0.16, 'triangle', 0.11, 880], [990, 0.12, 0.12, 'sine', 0.07]],
  whoosh: [[260, 0, 0.18, 'sine', 0.08, 760]],
  ok: [[660, 0, 0.1, 'triangle', 0.13], [990, 0.08, 0.16, 'triangle', 0.13], [1320, 0.16, 0.2, 'sine', 0.08]],
  no: [[240, 0, 0.18, 'sawtooth', 0.06, 170], [170, 0.13, 0.24, 'triangle', 0.13, 110]],
  kick: [[330, 0, 0.08, 'triangle', 0.16, 150], [1400, 0, 0.02, 'square', 0.02]],
  wall: [[210, 0, 0.05, 'triangle', 0.08, 140]],
  post: [[720, 0, 0.12, 'triangle', 0.09, 560], [1480, 0, 0.1, 'sine', 0.05]],
  blast: [[180, 0, 0.3, 'sawtooth', 0.06, 900], [90, 0.04, 0.3, 'triangle', 0.18, 45]],
  brick: [[140, 0, 0.12, 'triangle', 0.18, 60], [95, 0.09, 0.2, 'sawtooth', 0.06, 45], [420, 0.02, 0.06, 'square', 0.02]],
  freeze: arp([1976, 1568, 1319, 1047], 0.05, 0.16, 'sine', 0.09),
  grow: [[160, 0, 0.35, 'triangle', 0.14, 520]],
  whistle: [[2250, 0, 0.16, 'square', 0.02, 2350], [2250, 0.22, 0.38, 'square', 0.02, 2330]],
  putt: [[950, 0, 0.05, 'triangle', 0.14, 420]],
  cup: [[620, 0, 0.07, 'triangle', 0.13, 400], [430, 0.09, 0.07, 'triangle', 0.12, 300], [320, 0.17, 0.12, 'sine', 0.14, 210]],
  sand: [[240, 0, 0.16, 'sawtooth', 0.03, 90], [520, 0.02, 0.12, 'triangle', 0.05, 160]],
  splash: [[620, 0, 0.28, 'sine', 0.12, 130], [300, 0.1, 0.3, 'triangle', 0.08, 90]],
  skid: [[900, 0, 0.32, 'sawtooth', 0.035, 420], [640, 0.08, 0.4, 'triangle', 0.08, 210]],
  siren: [[640, 0, 0.4, 'triangle', 0.045, 980], [980, 0.42, 0.4, 'triangle', 0.045, 640]],
  pew: [[1250, 0, 0.05, 'square', 0.008, 520]],
  power: [...arp([660, 880, 1175], 0.06, 0.14, 'triangle', 0.12)],
  tick: [[1150, 0, 0.04, 'square', 0.035]],
  clack: [[1700, 0, 0.035, 'triangle', 0.13, 1150], [820, 0, 0.03, 'square', 0.015]],
  crack: [[2100, 0, 0.05, 'triangle', 0.17, 900], [620, 0, 0.06, 'square', 0.03, 300], [1500, 0.05, 0.03, 'triangle', 0.09]],
  flip: [[210, 0, 0.05, 'square', 0.035, 330]],
  keg: [[260, 0, 0.1, 'triangle', 0.17, 520], [1040, 0.02, 0.06, 'square', 0.015]],
  boing: [[190, 0, 0.16, 'sine', 0.15, 620]],
  splat: [[520, 0, 0.14, 'sine', 0.13, 120], [180, 0.03, 0.14, 'sawtooth', 0.035, 70]],
  gem: [[1320, 0, 0.07, 'triangle', 0.1], [1980, 0.06, 0.16, 'sine', 0.08]],
  star: [[880, 0, 0.12, 'triangle', 0.12, 1320], [1760, 0.07, 0.2, 'sine', 0.06]],
  win: [...arp([523, 659, 784, 1047], 0.1, 0.2), [1319, 0.42, 0.5, 'triangle', 0.12], [659, 0.42, 0.5, 'sine', 0.08]],
  lose: [[440, 0, 0.2, 'triangle', 0.12], [370, 0.18, 0.2, 'triangle', 0.12], [294, 0.36, 0.45, 'triangle', 0.12, 262]],
  level: [...arp([392, 523, 659, 784], 0.09, 0.14, 'square', 0.045), ...arp([392, 523, 659, 784], 0.09, 0.18), [1047, 0.42, 0.7, 'triangle', 0.14], [1319, 0.42, 0.7, 'triangle', 0.09], [1568, 0.55, 0.8, 'sine', 0.09], [131, 0.42, 0.6, 'sine', 0.16]],
  award: [...arp([784, 988, 1175, 1568], 0.08, 0.22, 'sine', 0.12), [2093, 0.36, 0.6, 'sine', 0.07], [1568, 0.36, 0.6, 'triangle', 0.08]],
};
export function sound(n) {
  if (!state.sound || silent()) return;
  if (n === 'no') navigator.vibrate?.(60);
  play(() => {
    for (const [f, at, len, wave, vol, to] of NOTES[n]) {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
      o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.02);
    }
  });
}
/** Suena ya o, si había que reanudar el audio, en cuanto vuelva (pero no con retraso). */
function play(notes) {
  const at = performance.now(), go = () => { try { if (!mute && performance.now() - at < 400) notes(); } catch { /* sin audio */ } };
  try { const p = wake(); ac.state === 'running' ? go() : p.then(go, () => {}); } catch { /* sin audio */ }
}
/** Explosión: ruido filtrado que cae y un golpe grave. */
export function boom(big = 1) {
  if (!state.sound || silent()) return;
  play(() => {
    const t = ac.currentTime, len = 0.7 * big, b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(), h = ac.createGain(); n.buffer = b; f.type = 'lowpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(120, t + len); g.gain.value = 0.4;
    n.connect(f).connect(g).connect(ac.destination); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.4); h.gain.setValueAtTime(0.35, t); h.gain.exponentialRampToValueAtTime(0.001, t + 0.45); o.connect(h).connect(ac.destination); n.start(t); o.start(t); o.stop(t + 0.5);
  });
}
/** Motor: start(), set(0 a 1, o -1 en pausa) y stop(). */
export function motor() {
  let o, g, f, from, on = false;
  const build = () => { try { wake().catch(() => {}); from = ac; o = ac.createOscillator(); g = ac.createGain(); f = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 50; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 0; o.connect(f).connect(g).connect(ac.destination); o.start(); } catch { o = null; } };
  return {
    start() { if (on || !state.sound) return; on = true; build(); },
    set(v) { if (on && from !== ac) build(); /* el audio se creó de nuevo */ if (!on || !o) return; const t = ac.currentTime; g.gain.setTargetAtTime(v < 0 ? 0 : 0.05, t, 0.08); o.frequency.setTargetAtTime(48 + Math.max(0, v) * 75, t, 0.1); f.frequency.setTargetAtTime(240 + Math.max(0, v) * 420, t, 0.1); },
    stop() { try { g?.gain.setTargetAtTime(0, ac.currentTime, 0.05); o?.stop(ac.currentTime + 0.3); } catch { /* ya parado */ } o = null; on = false; },
  };
}
// Todos los botones y enlaces suenan; los que ya tienen sonido propio se excluyen
const OWN = '.opt,.tf button,.pad button,.keys button,.c,.lvc,.achs button,.party *,[data-do=go],[data-do=hint],.mic,.ear,.mc,.lets button';
document.addEventListener('click', e => { const b = e.target.closest?.('button,a[href]'); if (b && !b.disabled && !b.matches(OWN)) sound('tap'); }, true);

/* ---------- voz ---------- */
const tts = window.speechSynthesis;
/** Lee un texto en español. Las lecturas automáticas respetan el ajuste de sonido; `force` es para el botón de escuchar. */
export function speak(text, force = false) {
  if (!tts || silent() || !(force || state.sound)) return;
  try {
    const vs = tts.getVoices(), es = vs.filter(v => /^es/i.test(v.lang)); if (vs.length && !es.length) return;
    const u = new SpeechSynthesisUtterance(text); u.voice = es.find(v => v.lang.replace('_', '-') === navigator.language) || es[0] || null; u.lang = u.voice?.lang || 'es-ES'; u.rate = 0.92;
    tts.cancel(); tts.speak(u);
  } catch { /* sin voz */ }
}
export const hush = () => { try { tts?.cancel(); } catch { /* sin voz */ } };
/** Mientras se escucha al jugador la app calla del todo: su propio sonido confunde al micrófono. */
export function listening(on) { mute = on; beatAt = 0; if (on) hush(); try { (on ? ac?.suspend() : ac?.resume())?.catch(() => {}); } catch { /* sin audio */ } }

/* ---------- efectos ---------- */
const CONFETTI = ['#ffd21f', '#ff5a8a', '#4be3c1', '#c9f73a', '#5cc8ff', '#ffffff', '#ff8a3c'];
/** Estallido de confeti desde un punto del elemento (en proporción 0-1). */
export function burst(host, { n = 44, x = 0.5, y = 0.4, power = 1, delay = 0 } = {}) {
  if (calm() || !host?.isConnected) return;
  const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  box.style.left = x * 100 + '%'; box.style.top = y * 100 + '%'; host.append(box);
  let last;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i'), a = Math.random() * Math.PI * 2, r = (90 + Math.random() * 230) * power, dx = Math.cos(a) * r, dy = Math.sin(a) * r * 0.8 - 90 * power, s = 7 + Math.random() * 9;
    p.style.cssText = `width:${s}px;height:${s * (Math.random() < 0.5 ? 0.45 : 1)}px;background:${CONFETTI[i % 7]};border-radius:${i % 3 ? 2 : 50}${i % 3 ? 'px' : '%'}`;
    box.append(p);
    last = p.animate([{ transform: 'translate(0,0) scale(.2)', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) rotate(${Math.random() * 500 - 250}deg)`, opacity: 1, offset: 0.35, easing: 'cubic-bezier(.4,0,.8,.6)' }, { transform: `translate(${dx * 1.15}px,${dy + 340 * power}px) rotate(${Math.random() * 1200 - 600}deg)`, opacity: 0 }],
      { duration: 1500 + Math.random() * 900, delay, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' });
  }
  setTimeout(() => box.remove(), 2600 + delay);
}
/** Cuenta desde `from` hasta `to` en el texto de un elemento. */
export function countUp(el, to, { from = 0, ms = 900, fmt = String } = {}) {
  if (!el) return; if (calm() || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now(); el.textContent = fmt(from);
  const step = t => { const k = Math.max(0, Math.min(1, (t - t0) / ms)); el.textContent = fmt(Math.round(from + (to - from) * (1 - (1 - k) ** 3))); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
