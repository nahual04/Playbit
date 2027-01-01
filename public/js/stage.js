// Un único contexto WebGL dibuja todos los modelos: imágenes fijas (thumb) y lienzos animados (live). Si no hay WebGL, lo hace soft.js.
// También prepara y vigila el lienzo 3D de los juegos (arena).
import * as T from '../vendor/three-2.js';
import { build } from './models.js';
import { SoftRenderer } from './soft.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let gl, scene, cam, slot, W = 0, H = 0;

/* ---------- cuánto se le puede pedir a la tarjeta gráfica ----------
   Algunas tabletas y móviles retiran el contexto 3D (al cambiar de app, o si la gráfica se llena) y el navegador puede negarse a dar otro.
   Cada vez que pasa se anota: desde la primera, los juegos piden menos; desde la tercera, todo se dibuja con el procesador (soft.js). Se olvida a los 5 días. */
const NOTE = 'playbit:graficos', DAYS = 5 * 864e5;
let note = {}; try { note = JSON.parse(localStorage.getItem(NOTE)) || {}; } catch { /* sin memoria */ }
const keepNote = () => { try { localStorage.setItem(NOTE, JSON.stringify(note)); } catch { /* sin memoria */ } };
const weak = /huawei|honor|harmony|hmscore/i.test(navigator.userAgent);
const level = () => (note.light ? 2 : Math.min(2, Math.floor(((Date.now() - (note.at || 0) < DAYS ? note.n || 0 : 0) + 1) / 2) || (weak ? 1 : 0)));
let shownAt = performance.now(); document.addEventListener('visibilitychange', () => { shownAt = performance.now(); });
/** Anota una pérdida, salvo las normales al volver de otra app. */
const strike = () => { if (document.hidden || performance.now() - shownAt < 2000) return; note.n = (Date.now() - (note.at || 0) < DAYS ? note.n || 0 : 0) + 1; note.at = Date.now(); keepNote(); };
/** Gráficos ligeros elegidos a mano en el perfil. */
export const lightMode = () => !!note.light;
export function setLight(on) { note = on ? { light: true } : {}; keepNote(); drop(); retryAt = 0; cache.clear(); }

let retryAt = 0, delay = 250, born = 0, light = level() > 0, playing = false;
function drop() { const old = gl; gl = null; W = H = 0; if (old) try { old.dispose(); old.forceContextLoss(); } catch { /* ya no existe */ } }
function lost() { drop(); strike(); if (performance.now() - born > 15000) delay = 250; light = true; retryAt = performance.now() + delay; delay = Math.min(delay * 2, 8000); }

function init() {
  if (gl) { if (!gl.getContext().isContextLost()) return true; lost(); }
  if (playing || level() > 1 || document.hidden || performance.now() < retryAt) return false;
  let g;
  try { g = new T.WebGLRenderer({ antialias: !light, alpha: true, powerPreference: 'low-power' }); } catch { retryAt = performance.now() + delay; delay = Math.min(delay * 2, 8000); return false; }
  gl = g; born = performance.now(); g.domElement.addEventListener('webglcontextlost', () => { if (gl === g) lost(); });
  gl.setPixelRatio(1); gl.setClearColor(0, 0); gl.outputColorSpace = T.SRGBColorSpace; gl.setScissorTest(true);
  return true;
}
function setScene() {
  if (scene) return;
  scene = new T.Scene(); cam = new T.PerspectiveCamera(26, 1, 0.1, 50);
  const key = new T.DirectionalLight('#fff4e2', 2.5); key.position.set(-3, 5, 5);
  const rim = new T.DirectionalLight('#a9c8ff', 1.1); rim.position.set(4, 1, -2);
  slot = new T.Group();
  scene.add(new T.HemisphereLight('#ffffff', '#8c9cc8', 1.75), key, rim, slot);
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
/** Dibuja y copia al lienzo, con la tarjeta gráfica o, si falla, con el procesador. fine = doble de puntos para suavizar los bordes. */
let soft, cost = 0;
function draw(obj, ctx, w, h, zoom = 1, fine = false) {
  const hard = init(); setScene();
  slot.clear(); slot.add(obj);
  cam.aspect = w / h; const fitW = Math.min(1, w / h);
  cam.position.set(0, 0.35, 5.7 / (zoom * fitW)); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  if (!hard) {
    const t = performance.now(), k = fine ? 2 : Math.min(1.25, Math.sqrt((cost > 24 ? 90000 : 200000) / (w * h))); soft ||= new SoftRenderer(document.createElement('canvas'));
    soft.size(w * k, h * k); soft.render(scene, cam); slot.clear(); ctx.clearRect(0, 0, w, h); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(soft.domElement, 0, 0, w, h);
    if (!fine) spent += performance.now() - t; return true;
  }
  ensureSize(w, h); gl.setViewport(0, 0, w, h); gl.setScissor(0, 0, w, h); gl.clear(); gl.render(scene, cam); slot.clear();
  if (gl.getContext().isContextLost()) { lost(); return draw(obj, ctx, w, h, zoom, fine); }
  ctx.clearRect(0, 0, w, h); ctx.drawImage(gl.domElement, 0, H - h, w, h, 0, 0, w, h);
  return true;
}

/* ---------- imágenes fijas ---------- */
const cache = new Map(), queue = [], fails = new Map();
let busy = false;
const POSE = { avatar: [0.02, -0.28, 0], trofeo: [0.12, -0.4, 0], logro: [0.02, 0.28, 0], nivel: [0, 0.2, 0], op: [0.1, 0.45, 0] };
/** Imagen fija de un modelo, o '' si salió vacía. Nunca se guarda una imagen vacía. */
function still(key, px) {
  const k = key + px; if (cache.has(k)) return cache.get(k);
  const o = fit(build(key)); o.rotation.set(...(POSE[key.split(':')[0]] || [0.15, -0.4, 0]));
  const c = document.createElement('canvas'); c.width = c.height = px;
  const paintIt = () => draw(o, c.getContext('2d'), px, px, 0.93, true); paintIt(); if (blank(c) && gl) { lost(); paintIt(); } free(o);
  if (blank(c)) { fails.set(k, (fails.get(k) || 0) + 1); return ''; }
  cache.set(k, c.toDataURL('image/png')); return cache.get(k);
}
function pump() {
  const t = performance.now();
  while (queue.length && performance.now() - t < 10) {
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
let raf = 0, last = 0, checked = 0, empty = 0, spent = 0;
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
  if (now - last < (cost ? Math.max(40, Math.min(160, cost * 2.5)) : 30)) return; // ~30 fps: suficiente para estos balanceos y cuida la batería; sin tarjeta gráfica, los que pueda
  last = now; if (!views.size || document.hidden) return; spent = 0;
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
    draw(v.o, v.ctx, w, h, v.zoom); v.drawn = true;
    if (gl && now - checked > 2000) { checked = now; empty = blank(v.canvas) ? empty + 1 : 0; if (empty === 2 || empty === 6) return lost(); }
  }
  cost = spent ? cost * 0.8 + spent * 0.2 : 0;
}

/* ---------- lienzo 3D de los juegos ---------- */
/** ¿Salió todo del mismo color? Así se ve un lienzo cuando la gráfica falla sin avisar. */
function plain(cv) { blank(cv); const d = new Uint32Array(probe.getImageData(0, 0, 16, 16).data.buffer); return d.every(x => x === d[0]); }
/** Da a un juego su dibujante 3D sobre cv. Si los gráficos se pierden y no vuelven enseguida, sigue la misma partida dibujando con el procesador. */
export function arena(cv, how) {
  drop(); playing = true; // los menús sueltan la memoria gráfica mientras se juega
  const touch = matchMedia('(pointer: coarse)').matches, lv = level(), text = how.textContent, hadOut = () => how.classList.contains('out');
  let g = null, s = null, sc = null, off = false, closed = false, ratio = 1, w = 1, h = 1, area = touch ? 150000 : 260000, avg = 0, turn = 0, next = performance.now() + 1500, bad = 0, times = 0, was = true;
  const api = {
    get soft() { return !!s; }, lite: lv > 0, shadows: lv === 0, shade: touch ? 1024 : 2048, dpr: Math.min(devicePixelRatio || 1, lv ? 1 : touch ? 1.5 : 2),
    gone: () => off, get shadowMap() { return g?.shadowMap || {}; }, setPixelRatio(r) { ratio = r; },
    setSize(a, b) { w = a; h = b; if (g) { g.setPixelRatio(touch ? Math.min(ratio, Math.max(0.6, Math.sqrt(1.5e6 / (w * h)))) : ratio); g.setSize(w, h, false); } },
    render(scene, cam) {
      if (off || closed) return;
      if (s) {
        const t = performance.now(), k = Math.min(ratio, Math.sqrt(area / (w * h))); s.size(w * k, h * k); s.render(scene, cam); avg += performance.now() - t;
        if (++turn === 12) { avg /= 12; if (avg > 30) area = Math.max(45000, area * 0.75); else if (avg < 13) area = Math.min(600000, area * 1.2); avg = turn = 0; } return;
      }
      g.render(scene, cam); const t = performance.now();
      if (t > next) { next = t + 2500; bad = plain(cv) ? bad + 1 : 0; if (bad) next = t + 300; if (bad > 2) { strike(); swap(); } }
    },
    dispose() { closed = true; playing = false; retryAt = 0; free3(); sc?.remove(); },
  };
  const free3 = () => { const o = g; g = null; if (o) try { o.dispose(); o.forceContextLoss(); } catch { /* ya no existe */ } };
  function swap() { free3(); off = false; sc = document.createElement('canvas'); sc.className = 'road soft'; sc.setAttribute('aria-hidden', 'true'); cv.after(sc); s = new SoftRenderer(sc); }
  cv.addEventListener('webglcontextlost', () => {
    if (closed || s) return; strike(); times++; off = true; was = hadOut(); how.textContent = 'Recuperando los gráficos'; how.classList.remove('out');
    const calmDown = n => { if (!off || closed) return back(); if (document.hidden) return void setTimeout(calmDown, 300, n); if (n > 0) return void setTimeout(calmDown, 250, n - 1); swap(); back(); }; calmDown(times > 1 ? 1 : 6);
  });
  const back = () => { how.textContent = text; how.classList.toggle('out', was); };
  cv.addEventListener('webglcontextrestored', () => { if (!s && !closed) { off = false; back(); } });
  if (lv < 2) try { g = new T.WebGLRenderer({ canvas: cv, antialias: lv === 0, powerPreference: lv ? 'default' : 'high-performance' }); g.outputColorSpace = T.SRGBColorSpace; g.shadowMap.enabled = api.shadows; g.shadowMap.type = T.PCFSoftShadowMap; } catch { g = null; }
  if (!g) swap();
  return api;
}
