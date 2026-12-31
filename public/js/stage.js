// Un único contexto WebGL dibuja todos los modelos: imágenes fijas (thumb) y lienzos animados (live).
import * as T from '../vendor/three-2.js';
import { build } from './models.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let gl, scene, cam, slot, W = 0, H = 0;
export let ok3d = true;

/* Las tabletas y móviles con poca memoria retiran el contexto 3D (al cambiar de app, o si la gráfica se llena) y a veces
   no lo devuelven. Se da por perdido y se crea otro, con esperas cada vez más largas y algo menos de calidad. */
let retryAt = 0, delay = 250, born = 0, light = false;
function drop() { const old = gl; gl = null; W = H = 0; if (old) try { old.dispose(); old.forceContextLoss(); } catch { /* ya no existe */ } }
function lost() { drop(); if (performance.now() - born > 15000) delay = 250; light = true; retryAt = performance.now() + delay; delay = Math.min(delay * 2, 8000); }
/** Suelta la memoria gráfica de los menús mientras se juega a algo que tiene su propio lienzo 3D; se recupera sola. */
export const rest = () => drop();

function init() {
  if (gl) { if (!gl.getContext().isContextLost()) return true; lost(); }
  if (document.hidden || performance.now() < retryAt) return false;
  let g;
  try { g = new T.WebGLRenderer({ antialias: !light, alpha: true, powerPreference: 'low-power' }); } catch { ok3d = false; lost(); return false; }
  gl = g; ok3d = true; born = performance.now(); g.domElement.addEventListener('webglcontextlost', () => { if (gl === g) lost(); });
  gl.setPixelRatio(1); gl.setClearColor(0, 0); gl.outputColorSpace = T.SRGBColorSpace; gl.setScissorTest(true);
  if (scene) return true;
  scene = new T.Scene(); cam = new T.PerspectiveCamera(26, 1, 0.1, 50);
  const key = new T.DirectionalLight('#fff4e2', 2.5); key.position.set(-3, 5, 5);
  const rim = new T.DirectionalLight('#a9c8ff', 1.1); rim.position.set(4, 1, -2);
  slot = new T.Group();
  scene.add(new T.HemisphereLight('#ffffff', '#8c9cc8', 1.75), key, rim, slot);
  return true;
}
function ensureSize(w, h) { if (w > W || h > H) { W = Math.max(W, w); H = Math.max(H, h); gl.setSize(W, H, false); } }
/** Libera de la memoria gráfica un modelo que ya no se ve. Si algo suyo se comparte, se vuelve a subir solo. */
const free = o => o.traverse(m => { m.geometry?.dispose(); for (const k of [m.material].flat()) if (k?.map) { k.map.dispose(); k.dispose(); } });
/** ¿Está vacío lo dibujado? Algunas gráficas pierden el contexto sin avisar y devuelven imágenes transparentes. */
let probe;
function blank(c) {
  probe ||= Object.assign(document.createElement('canvas'), { width: 16, height: 16 }).getContext('2d', { willReadFrequently: true });
  probe.clearRect(0, 0, 16, 16); probe.drawImage(c, 0, 0, 16, 16); const d = probe.getImageData(0, 0, 16, 16).data;
  for (let i = 3; i < d.length; i += 4) if (d[i]) return false;
  return true;
}

/** Centra el modelo en el origen y lo escala para que quepa en una caja de lado 2. */
function fit(m) {
  const b = new T.Box3().setFromObject(m), s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3());
  const inner = new T.Group(); m.position.sub(c); inner.add(m); inner.scale.setScalar(2 / Math.max(s.x, s.y, s.z));
  const outer = new T.Group(); outer.add(inner); return outer;
}
/** Dibuja y copia al lienzo. Si se pierden los gráficos, deja lo que ya había y devuelve false. */
function draw(obj, ctx, w, h, zoom = 1) {
  if (!init()) return false;
  ensureSize(w, h);
  slot.clear(); slot.add(obj);
  cam.aspect = w / h; const fitW = Math.min(1, w / h);
  cam.position.set(0, 0.35, 5.7 / (zoom * fitW)); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  gl.setViewport(0, 0, w, h); gl.setScissor(0, 0, w, h); gl.clear(); gl.render(scene, cam); slot.clear();
  if (gl.getContext().isContextLost()) { lost(); return false; }
  ctx.clearRect(0, 0, w, h); ctx.drawImage(gl.domElement, 0, H - h, w, h, 0, 0, w, h);
  return true;
}

/* ---------- imágenes fijas ---------- */
const cache = new Map(), queue = [], fails = new Map();
let busy = false;
const POSE = { avatar: [0.02, -0.28, 0], trofeo: [0.12, -0.4, 0], logro: [0.02, 0.28, 0], nivel: [0, 0.2, 0], op: [0.1, 0.45, 0] };
/** Imagen fija de un modelo, o '' si ahora mismo no se puede dibujar. Nunca se guarda una imagen vacía. */
function still(key, px) {
  const k = key + px; if (cache.has(k)) return cache.get(k);
  const o = fit(build(key)); o.rotation.set(...(POSE[key.split(':')[0]] || [0.15, -0.4, 0]));
  const c = document.createElement('canvas'); c.width = c.height = px;
  const ok = draw(o, c.getContext('2d'), px, px, 0.93); free(o); if (!ok) return '';
  if (blank(c)) { const n = (fails.get(k) || 0) + 1; fails.set(k, n); if (n < 4) lost(); return ''; }
  cache.set(k, c.toDataURL('image/png')); return cache.get(k);
}
function pump() {
  const t = performance.now();
  while (queue.length && performance.now() - t < 10) {
    if (!init()) return void setTimeout(pump, 300); // sin gráficos: se espera, las imágenes siguen en la cola
    const [img, key, px] = queue.shift(); if (!img.isConnected || img.dataset.m !== key) continue;
    let src = ''; try { src = still(key, px); } catch (e) { console.error(e); continue; }
    if (src) { img.src = src; img.classList.add('in'); } else if ((fails.get(key + px) || 0) < 4) queue.push([img, key, px]);
  }
  if (queue.length) requestAnimationFrame(pump); else busy = false;
}
/** Rellena todas las <img data-m="clave"> que haya dentro de root. */
export function paint(root = document) {
  for (const img of root.querySelectorAll('img[data-m]')) {
    if (img.dataset.done === img.dataset.m) continue;
    img.dataset.done = img.dataset.m;
    const px = +img.dataset.px || 192, k = img.dataset.m + px;
    if (cache.has(k)) { img.src = cache.get(k); img.classList.add('in'); } else queue.push([img, img.dataset.m, px]);
  }
  if (!busy && queue.length) { busy = true; requestAnimationFrame(pump); }
}

/* ---------- lienzos animados ---------- */
const views = new Set(), end = v => { if (!views.delete(v)) return; seen.unobserve(v.canvas); v.dispose?.(); free(v.o); };
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.target._view) e.target._view.on = e.isIntersecting; }), { rootMargin: '40px' });
let raf = 0, last = 0, checked = 0, empty = 0;
/** Anima un modelo en un canvas. opts: key | object, rot, sway, spin, zoom, tick(obj, segundos). */
export function live(canvas, { key, object, rot = key?.startsWith('avatar') ? [0.05, -0.12, 0] : [0.12, -0.35, 0], sway = 0.35, spin = 0, bob = 0.05, zoom = 1, tick, dispose } = {}) {
  const o = fit(object || build(key));
  const v = { canvas, ctx: canvas.getContext('2d'), o, rot, sway, spin, bob, zoom, tick, dispose, on: true, phase: Math.random() * 6, t0: performance.now(), w: 0, drawn: false };
  canvas._view = v; seen.observe(canvas); views.add(v);
  if (/^(avatar|coche):/.test(key) && !canvas.closest('button, a')) grab(v);
  if (!raf) raf = requestAnimationFrame(loop);
  return { stop() { end(v); }, pop() { v.pop = performance.now(); } };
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
  for (const v of views) if (!v.canvas.isConnected) end(v);
  if (views.size) raf = requestAnimationFrame(loop);
  if (now - last < 30) return; // ~30 fps: suficiente para estos balanceos y cuida la batería
  last = now; if (!views.size || !init()) return; // sin gráficos se queda la última imagen hasta que vuelvan
  for (const v of views) {
    if (!v.on) continue;
    const dpr = Math.min(devicePixelRatio || 1, light ? 1.25 : 2), w = Math.round(v.canvas.clientWidth * dpr), h = Math.round(v.canvas.clientHeight * dpr);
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
    if (!draw(v.o, v.ctx, w, h, v.zoom)) return; v.drawn = true;
    if (now - checked > 2000) { checked = now; empty = blank(v.canvas) ? empty + 1 : 0; if (empty === 2 || empty === 6) return lost(); }
  }
}

/** Vigila el lienzo 3D de un juego: mientras no hay gráficos avisa (y el juego se pausa); si no vuelven, termina la partida con lo conseguido. */
export function guard(cv, how, giveUp) {
  let off = false; const text = how.textContent;
  const look = n => { if (!off || !cv.isConnected) return; if (document.hidden) return void setTimeout(look, 500, n); n ? setTimeout(look, 500, n - 1) : giveUp(); };
  cv.addEventListener('webglcontextlost', () => { off = true; how.textContent = 'Recuperando los gráficos'; how.classList.remove('out'); look(12); });
  cv.addEventListener('webglcontextrestored', () => { off = false; how.textContent = text; how.classList.add('out'); });
  return () => off;
}
