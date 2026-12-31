// Un único contexto WebGL dibuja todos los modelos: imágenes fijas (thumb) y lienzos animados (live).
import * as T from '../vendor/three-2.js';
import { build } from './models.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let gl, scene, cam, slot, W = 0, H = 0;
export let ok3d = true;

function init() {
  if (gl || !ok3d) return ok3d;
  try { gl = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch { return (ok3d = false); }
  gl.setPixelRatio(1); gl.setClearColor(0, 0); gl.outputColorSpace = T.SRGBColorSpace; gl.setScissorTest(true);
  scene = new T.Scene(); cam = new T.PerspectiveCamera(26, 1, 0.1, 50);
  const key = new T.DirectionalLight('#fff4e2', 2.5); key.position.set(-3, 5, 5);
  const rim = new T.DirectionalLight('#a9c8ff', 1.1); rim.position.set(4, 1, -2);
  slot = new T.Group();
  scene.add(new T.HemisphereLight('#ffffff', '#8c9cc8', 1.75), key, rim, slot);
  return true;
}
function ensureSize(w, h) { if (w > W || h > H) { W = Math.max(W, w); H = Math.max(H, h); gl.setSize(W, H, false); } }

/** Centra el modelo en el origen y lo escala para que quepa en una caja de lado 2. */
function fit(m) {
  const b = new T.Box3().setFromObject(m), s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3());
  const inner = new T.Group(); m.position.sub(c); inner.add(m); inner.scale.setScalar(2 / Math.max(s.x, s.y, s.z));
  const outer = new T.Group(); outer.add(inner); return outer;
}
function draw(obj, ctx, w, h, zoom = 1) {
  ensureSize(w, h);
  slot.clear(); slot.add(obj);
  cam.aspect = w / h; const fitW = Math.min(1, w / h);
  cam.position.set(0, 0.35, 5.7 / (zoom * fitW)); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  gl.setViewport(0, 0, w, h); gl.setScissor(0, 0, w, h); gl.clear(); gl.render(scene, cam);
  ctx.clearRect(0, 0, w, h); ctx.drawImage(gl.domElement, 0, H - h, w, h, 0, 0, w, h);
}

/* ---------- imágenes fijas ---------- */
const cache = new Map(), queue = [];
let busy = false;
const POSE = { avatar: [0.02, -0.28, 0], trofeo: [0.12, -0.4, 0], logro: [0.02, 0.28, 0], nivel: [0, 0.2, 0], op: [0.1, 0.45, 0] };
function still(key, px) {
  if (!init()) return '';
  const k = key + px;
  if (!cache.has(k)) {
    const o = fit(build(key)); o.rotation.set(...(POSE[key.split(':')[0]] || [0.15, -0.4, 0]));
    const c = document.createElement('canvas'); c.width = c.height = px;
    draw(o, c.getContext('2d'), px, px, 0.93);
    cache.set(k, c.toDataURL('image/png'));
  }
  return cache.get(k);
}
function pump() {
  const t = performance.now();
  while (queue.length && performance.now() - t < 10) { const [img, key, px] = queue.shift(); if (img.isConnected) { img.src = still(key, px); img.classList.add('in'); } }
  if (queue.length) requestAnimationFrame(pump); else busy = false;
}
/** Rellena todas las <img data-m="clave"> que haya dentro de root. */
export function paint(root = document) {
  if (!init()) return;
  for (const img of root.querySelectorAll('img[data-m]')) {
    if (img.dataset.done === img.dataset.m) continue;
    img.dataset.done = img.dataset.m;
    const px = +img.dataset.px || 192, k = img.dataset.m + px;
    if (cache.has(k)) { img.src = cache.get(k); img.classList.add('in'); } else queue.push([img, img.dataset.m, px]);
  }
  if (!busy && queue.length) { busy = true; requestAnimationFrame(pump); }
}
export const snapshot = still;

/* ---------- lienzos animados ---------- */
const views = new Set();
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.target._view) e.target._view.on = e.isIntersecting; }), { rootMargin: '40px' });
let raf = 0, last = 0;
/** Anima un modelo en un canvas. opts: key | object, rot, sway, spin, zoom, tick(obj, segundos). */
export function live(canvas, { key, object, rot = key?.startsWith('avatar') ? [0.05, -0.12, 0] : [0.12, -0.35, 0], sway = 0.35, spin = 0, bob = 0.05, zoom = 1, tick, dispose } = {}) {
  if (!init()) return { stop() {} };
  const o = fit(object || build(key));
  const v = { canvas, ctx: canvas.getContext('2d'), o, rot, sway, spin, bob, zoom, tick, dispose, on: true, phase: Math.random() * 6, t0: performance.now(), w: 0, drawn: false };
  canvas._view = v; seen.observe(canvas); views.add(v);
  if (/^(avatar|coche):/.test(key) && !canvas.closest('button, a')) grab(v);
  if (!raf) raf = requestAnimationFrame(loop);
  return { stop() { views.delete(v); seen.unobserve(canvas); dispose?.(); }, pop() { v.pop = performance.now(); } };
}
/** Los personajes giran con el dedo; al soltarlos siguen un poco, y con un toque saltan. */
function grab(v) {
  const c = v.canvas; let px = null, dist = 0; v.turn = v.speed = 0; c.classList.add('grab');
  c.addEventListener('pointerdown', e => { if (e.button) return; px = e.clientX; dist = 0; v.held = true; v.speed = 0; try { c.setPointerCapture(e.pointerId); } catch { /* sin captura */ } });
  c.addEventListener('pointermove', e => { if (px === null) return; const d = ((e.clientX - px) / c.clientWidth) * Math.PI * 1.5; px = e.clientX; dist += Math.abs(d); v.turn += d; v.speed = v.speed * 0.5 + d * 0.5; });
  const end = tap => { if (px === null) return; px = null; v.held = false; if (reduce.matches) v.speed = 0; if (tap && dist < 0.05) v.pop = performance.now(); };
  c.addEventListener('pointerup', () => end(true)); c.addEventListener('pointercancel', () => end(false));
}
/** Arranca todos los <canvas data-live="clave"> de root. */
export function animate(root = document) {
  for (const c of root.querySelectorAll('canvas[data-live]')) if (!c._view) live(c, { key: c.dataset.live, ...(c.dataset.o ? JSON.parse(c.dataset.o) : {}) });
}
function loop(now) {
  raf = 0;
  for (const v of views) if (!v.canvas.isConnected) { views.delete(v); seen.unobserve(v.canvas); v.dispose?.(); }
  if (views.size) raf = requestAnimationFrame(loop);
  if (now - last < 30) return; // ~30 fps: suficiente para estos balanceos y cuida la batería
  last = now;
  for (const v of views) {
    if (!v.on) continue;
    const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(v.canvas.clientWidth * dpr), h = Math.round(v.canvas.clientHeight * dpr);
    if (!w || !h) continue;
    if (v.canvas.width !== w || v.canvas.height !== h) { v.canvas.width = w; v.canvas.height = h; v.drawn = false; }
    if (v.turn && !v.held) { // inercia y, después, vuelta suave a su postura
      v.turn += v.speed; v.speed *= 0.93; if (Math.abs(v.speed) < 0.01) { v.turn -= Math.round(v.turn / (2 * Math.PI)) * 2 * Math.PI; v.turn *= 0.94; if (Math.abs(v.turn) < 0.002) v.turn = 0; }
    }
    if (reduce.matches && v.drawn && !v.tick && !v.turn) continue;
    const t = reduce.matches ? 0 : (now - v.t0) / 1000 + v.phase, q = reduce.matches ? 0 : 1;
    v.o.rotation.set(v.rot[0] + Math.sin(t * 0.9) * 0.05 * q, v.rot[1] + Math.sin(t * 0.7) * v.sway * q + t * v.spin + (v.turn || 0), v.rot[2] + Math.sin(t * 0.6) * 0.04 * q);
    v.o.position.y = Math.sin(t * 1.3) * v.bob * q;
    let s = 1; if (v.pop && q) { const p = (now - v.pop) / 450; if (p < 1) s = 1 + Math.sin(p * Math.PI) * 0.18 * (1 - p * 0.3); else v.pop = 0; }
    v.o.scale.setScalar(s);
    v.tick?.(v.o, t);
    draw(v.o, v.ctx, w, h, v.zoom); v.drawn = true;
  }
}
