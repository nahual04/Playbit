// Escena 3D de los juegos de deporte (Golazo y Minigolf): lienzo, cámara que encuadra, pausa, avisos y limpieza.
import * as T from '../vendor/three-2.js';
import { arena } from './stage.js';
import { build } from './models.js';
import { makeSparks } from './sparks.js';
import { $, icon, mount } from './ui.js';

/** Caras sueltas con color. `to` indica hacia dónde mira cada cara, así no importa el orden de las esquinas. */
export class Mould {
  constructor() { this.p = []; this.c = []; this.k = new Map(); }
  tri(a, b, c, color, to = [0, 1, 0]) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    this.p.push(...a, ...(n[0] * to[0] + n[1] * to[1] + n[2] * to[2] < 0 ? [...c, ...b] : [...b, ...c])); let k = this.k.get(color); if (!k) this.k.set(color, k = new T.Color(color)); for (let i = 0; i < 3; i++) this.c.push(k.r, k.g, k.b);
  }
  quad(a, b, c, d, color, to) { this.tri(a, b, c, color, to); this.tri(a, c, d, color, to); }
  /** Cinta plana que sigue una línea de puntos [x, z]. */
  band(l, w, y, color, closed) {
    const n = l.length, side = i => { const a = l[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = l[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1, [x, z] = l[i]; return [[x - (dz / d) * w / 2, y, z + (dx / d) * w / 2], [x + (dz / d) * w / 2, y, z - (dx / d) * w / 2]]; };
    for (let i = 0; i < n - (closed ? 0 : 1); i++) { const [a, b] = side(i), [c, d] = side((i + 1) % n); this.quad(a, b, d, c, color); }
  }
  mesh(o = {}) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals();
    const m = new T.Mesh(g, o.basic ? new T.MeshBasicMaterial({ vertexColors: true, ...o.basic }) : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 })); m.castShadow = !!o.cast; m.receiveShadow = o.receive !== false; m.own = true; return m;
  }
}
/** Puntos [x, z] de un arco. */
export const arc = (x, z, r, a = 0, b = Math.PI * 2, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [x + Math.cos(t) * r, z + Math.sin(t) * r]; });

const shade = o => { o.traverse(m => { if (m.isMesh) { m.castShadow = !m.material.transparent; } }); return o; };
/** Cualquier modelo con los pies en el suelo y la altura pedida. */
export function stand(key, h) {
  const o = build(key), b = new T.Box3().setFromObject(o), s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()), k = h / s.y, g = new T.Group(), q = new T.Group();
  o.position.sub(new T.Vector3(c.x, b.min.y, c.z)); q.scale.setScalar(k); q.add(o); g.add(q); g.body = q; g.wide = Math.max(s.x, s.z) * k; return shade(g);
}

/** Coloca la cámara para que todos los puntos quepan en la parte libre de la pantalla. az gira alrededor, el levanta; lim = bordes [izq, der, abajo, arriba] de -1 a 1. */
export function frameAll(cam, pts, az, el, lim, least = 0) {
  const back = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), right = new T.Vector3(Math.cos(az), 0, -Math.sin(az)), up = new T.Vector3().crossVectors(back, right), at = new T.Vector3(), v = new T.Vector3(); let D = 40;
  for (const p of pts) at.add(p); at.multiplyScalar(1 / pts.length); const tan = Math.tan((cam.fov * Math.PI) / 360), [x0, x1, y0, y1] = lim;
  for (let i = 0; i < 14; i++) {
    cam.position.copy(at).addScaledVector(back, D); cam.lookAt(at); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); let a = 9, b = -9, c = 9, d = -9;
    for (const p of pts) { v.copy(p).project(cam); a = Math.min(a, v.x); b = Math.max(b, v.x); c = Math.min(c, v.y); d = Math.max(d, v.y); }
    at.addScaledVector(right, ((a + b) / 2 - (x0 + x1) / 2) * tan * D * cam.aspect).addScaledVector(up, ((c + d) / 2 - (y0 + y1) / 2) * tan * D); D = Math.max(least, D * Math.max((b - a) / (x1 - x0), (d - c) / (y1 - y0)));
  }
  cam.position.copy(at).addScaledVector(back, D); cam.lookAt(at); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); return { at, dist: D };
}

/** Monta la pantalla del juego. tick(dt) avanza, resize() encuadra, key(tecla, baja) recibe el teclado. */
export function open3d({ el, cls, label, bar, how, sky, onQuit, tick, resize, key, sun: at = [-9, 20, 8], span = 18 }) {
  mount(el, `<section class="game g-drive g-sport ${cls}"><canvas class="road" role="img" aria-label="${label}"></canvas><header class="bar"><button class="round" data-do="quit" aria-label="Pausa y salir">${icon('x')}</button>${bar}</header><div class="pops" aria-live="polite"></div><p class="how">${how}</p><b class="count" aria-live="assertive"></b></section>`, { quit: () => onQuit() });
  const cv = $('.road', el), pops = $('.pops', el), gl = arena(cv, $('.how', el)), scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 1, 260), sun = new T.DirectionalLight('#fff0d6', 2.7); scene.background = new T.Color(sky);
  sun.position.set(...at); sun.castShadow = gl.shadows; sun.shadow.mapSize.set(gl.shade, gl.shade); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 70 });
  scene.add(new T.HemisphereLight('#eaf5ff', '#b59c86', 1.75), sun, sun.target); const fx = makeSparks(scene, { fires: 60, scraps: 40, fumes: 30, floor: 0 });
  const s = { el, cv, scene, cam, sun, gl, fx, W: 1, H: 1, dead: false }, timers = []; let dpr = gl.dpr, raf = 0, last = 0, frames = 0, sum = 0, cut = 0;
  const fit = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; s.W = w; s.H = h; gl.setPixelRatio(dpr); gl.setSize(w, h, false); cam.aspect = w / h; resize(); }, ro = new ResizeObserver(fit);
  s.later = (f, ms) => timers.push(setTimeout(() => !s.dead && f(), ms)); s.fit = fit; s.paused = () => document.hidden || $('#layer').childElementCount > 0 || gl.gone();
  /** Punto del suelo (a la altura y) que hay bajo el dedo. */
  s.spot = (e, y = 0) => { const b = cv.getBoundingClientRect(), p = new T.Vector3(((e.clientX - b.left) / s.W) * 2 - 1, 1 - ((e.clientY - b.top) / s.H) * 2, 0.5).unproject(cam), k = (cam.position.y - y) / (cam.position.y - p.y); return { x: cam.position.x + (p.x - cam.position.x) * k, z: cam.position.z + (p.z - cam.position.z) * k }; };
  /** Derecha y arriba de la pantalla, sobre el suelo. */
  s.axes = () => { const r = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), d = Math.hypot(r.x, r.z) || 1, x = r.x / d, z = r.z / d; return { right: { x, z }, up: { x: z, z: -x } }; };
  s.say = (text, kind = 'good', o, top) => { const b = document.createElement('b'); b.className = kind; b.textContent = text; let x = 50, y = 42; if (o) { const v = new T.Vector3(o.x, o.y || 1, o.z).project(cam); x = (v.x * 0.5 + 0.5) * 100; y = Math.max(16, Math.min(84, (-v.y * 0.5 + 0.5) * 100 - 8)); } b.style.left = x + '%'; b.style.top = top || y + '%'; pops.append(b); const half = b.offsetWidth / 2 + 8, w = pops.parentElement.clientWidth; b.style.left = Math.max(half, Math.min(w - half, b.offsetLeft)) + 'px'; setTimeout(() => b.remove(), 950); };
  s.hint = on => $('.how', el).classList.toggle('out', !on);
  const tune = ms => { // si el dispositivo no llega, menos resolución y luego sin sombras
    if (gl.soft || ms > 250) return; sum += ms; if (++frames < 45) return; const avg = sum / frames; frames = sum = 0; if (avg < 27 || cut > 2) return; cut++;
    if (cut === 2) { sun.castShadow = false; gl.shadowMap.enabled = false; scene.traverse(m => { if (m.material) m.material.needsUpdate = true; }); } else { dpr = cut === 1 ? Math.min(dpr, 1) : 0.7; gl.setPixelRatio(dpr); gl.setSize(s.W, s.H, false); }
  };
  const frame = now => { if (s.dead) return; raf = requestAnimationFrame(frame); const ms = now - last; last = now; if (s.paused()) { s.onpause?.(); return; } tune(ms); const dt = Math.min(0.1, Math.max(0.001, ms / 1000)); tick(dt); fx.step(dt, 0); gl.render(scene, cam); };
  const down = e => { if (s.paused()) return; if (e.key === 'Escape' || e.key === 'p') { e.stopPropagation(); return onQuit(); } if (key(e.key, true)) e.preventDefault(); }, up = e => key(e.key, false), hide = () => { if (document.hidden && s.live?.() && !$('#layer').childElementCount) onQuit(); };
  document.addEventListener('keydown', down); document.addEventListener('keyup', up); document.addEventListener('visibilitychange', hide);
  s.start = () => { ro.observe(cv); fit(); raf = requestAnimationFrame(n => { last = n; tick(0.001); gl.render(scene, cam); raf = requestAnimationFrame(frame); }); };
  s.free = o => { scene.remove(o); o.traverse(m => { if (m.isMesh) { m.geometry.dispose(); if (m.own) m.material.dispose(); } }); };
  s.close = () => { s.dead = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); ro.disconnect(); document.removeEventListener('keydown', down); document.removeEventListener('keyup', up); document.removeEventListener('visibilitychange', hide); fx.dispose(); sun.shadow.map?.dispose(); gl.dispose(); };
  return s;
}
