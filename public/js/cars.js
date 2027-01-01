// Modelos de Volantazo: coches, objetos del camino y tramos de ciudad. Miran hacia -z, que es hacia donde se avanza.
import * as T from '../vendor/three-2.js';
import { kit, build, register, registerMedals, medal } from './models.js';
import { rng } from './core.js';
const { mesh, group, at, ball, cyl, cone, box, slab, chip, INK, R } = kit;

const glowMats = new Map();
const glow = c => { if (!glowMats.has(c)) glowMats.set(c, new T.MeshBasicMaterial({ color: c })); return glowMats.get(c); };
const GLASS = '#25395c', CHROME = '#c9d1de', HEAD = glow('#fff3b8'), TAIL = glow('#ff3b30');

/* ---------- coches (se modelan con el morro en +x y se giran) ---------- */
const tyre = (x, z, r = 0.4) => [mesh(cyl(r, r, 0.3, 14), '#1d1f2b', [x, r, z], [R, 0, 0]), mesh(cyl(r * 0.55, r * 0.5, 0.34, 10), CHROME, [x, r, z], [R, 0, 0])];
const tilt = (a, b, w, c, out = 0.03) => { // cristal apoyado en la línea que une a y b
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), n = Math.atan2(dy, dx);
  return mesh(box(l * 0.8, 0.05, w), c, [(a[0] + b[0]) / 2 - Math.sin(n) * out * Math.sign(dx || 1) * 1, (a[1] + b[1]) / 2 + Math.abs(Math.cos(n)) * out, 0], [0, 0, n]);
};
const ends = (x0, x1, w, y = 0.55) => [[x0, TAIL], [x1, HEAD]].map(([x, l], i) => [mesh(chip(0.16, 0.2, w * 1.02, 0.04), CHROME, [x, y - 0.12, 0]), [-1, 1].map(s => mesh(box(0.1, 0.2, i ? 0.36 : 0.5), l, [x + (i ? 0.02 : -0.02), y + 0.17, s * w * 0.35]))]);
function sedan(c, { roof = c, stripe, door, extra } = {}) {
  const A = [-1.62, 1.1], B = [-1.08, 1.66], C = [0.28, 1.66], D = [0.92, 1.1];
  return at(group(
    mesh(slab([[-2.36, 0.36], [2.36, 0.36], [2.42, 0.62], [2.34, 0.94], [0.95, 1.08], [-1.65, 1.08], [-2.36, 1.02], [-2.44, 0.7]], 1.9, 0.09), c),
    mesh(box(4.5, 0.09, 2.1), CHROME, [0, 0.62, 0]), mesh(box(4.3, 0.2, 1.8), INK, [0, 0.3, 0]),
    mesh(slab([A, B, C, D], 1.56, 0.06), roof), mesh(slab([[-1.36, 1.16], [-1.02, 1.55], [-0.46, 1.55], [-0.46, 1.16]], 1.72, 0), GLASS), mesh(slab([[-0.36, 1.16], [-0.36, 1.55], [0.22, 1.55], [0.66, 1.16]], 1.72, 0), GLASS),
    tilt(A, B, 1.36, GLASS, 0.07), tilt(C, D, 1.36, GLASS, 0.07),
    door && mesh(box(1.5, 0.5, 2.11), door, [-0.3, 0.8, 0]),
    stripe && [-0.27, 0.27].map(z => [mesh(box(1.42, 0.04, 0.3), stripe, [1.64, 1.1, z], [0, 0, -0.09]), mesh(box(1.42, 0.04, 0.3), stripe, [-0.4, 1.74, z]), mesh(box(0.8, 0.04, 0.3), stripe, [-2.05, 1.15, z], [0, 0, 0.05])]),
    [-1.45, 1.5].map(x => [-1, 1].map(s => [mesh(cyl(0.5, 0.5, 0.06, 14), INK, [x, 0.46, s * 1.02], [R, 0, 0]), tyre(x, s * 0.98)])),
    ends(-2.46, 2.44, 1.9, 0.66), [-1, 1].map(s => mesh(chip(0.2, 0.16, 0.26, 0.03), c, [0.72, 1.18, s * 1.1])), extra), [], [0, R, 0]);
}
const lightbar = () => [mesh(chip(0.34, 0.12, 1.3, 0.03), INK, [-0.35, 1.78, 0]), mesh(chip(0.3, 0.2, 0.52, 0.04), glow('#ff4040'), [-0.35, 1.9, 0.36]), mesh(chip(0.3, 0.2, 0.52, 0.04), glow('#4d8dff'), [-0.35, 1.9, -0.36])];
const VEH = {
  jugador: () => sedan('#e5241d', { stripe: '#ffffff' }),
  sedan: () => sedan('#3f9a5e'),
  sedan2: () => sedan('#ff9f2e', { roof: '#fff1d8' }),
  rayas: () => sedan('#7b45d6', { stripe: '#ffe27a' }),
  taxi: () => sedan('#ffc91f', { extra: mesh(chip(0.3, 0.26, 0.8, 0.04), glow('#fff7d0'), [-0.35, 1.88, 0]), door: '#20242f' }),
  policia: () => sedan('#3b9be0', { roof: '#f4f8ff', door: '#f4f8ff', extra: lightbar() }),
  helados: () => at(group(
    mesh(chip(3.7, 2, 2.1, 0.12), '#ff8fbd', [-0.9, 1.5, 0]), mesh(chip(3.74, 0.4, 2.16, 0.05), '#fff4e6', [-0.9, 1.0, 0]), mesh(chip(3.9, 0.18, 2.25, 0.06), '#fff4e6', [-0.9, 2.56, 0]),
    mesh(slab([[0.9, 0.45], [2.7, 0.45], [2.75, 1.15], [1.95, 1.3], [1.5, 2.1], [0.9, 2.1]], 1.95, 0.07), '#ff8fbd'), tilt([1.5, 2.1], [1.95, 1.3], 1.6, GLASS, 0.09),
    mesh(box(1.5, 0.8, 2.16), GLASS, [-1.1, 1.75, 0]), mesh(chip(1.8, 0.12, 2.9, 0.03), '#5fd0e8', [-1.1, 2.22, 0]), mesh(box(5.2, 0.25, 1.9), INK, [0, 0.42, 0]),
    mesh(cone(0.55, 1.2, 10), '#e0a45c', [-0.3, 3.0, 0], [0, 0, R * 0.9]), mesh(ball(0.62, 1), '#fff6e8', [-1.1, 3.1, 0]), mesh(ball(0.45, 1), '#ffd1e3', [-1.6, 3.15, 0]), mesh(ball(0.16, 1), '#e5241d', [-2.0, 3.35, 0]),
    [-1.75, 1.75].map(x => [-1, 1].map(s => tyre(x, s * 0.98, 0.45))), ends(-2.8, 2.82, 2.0, 0.72)), [], [0, R, 0]),
  bus: () => at(group(
    mesh(chip(7.9, 2.3, 2.3, 0.14), '#2f7fd6', [0, 1.65, 0]), mesh(chip(7.7, 0.2, 2.2, 0.08), '#f4f8ff', [0, 2.85, 0]), mesh(chip(7.94, 0.22, 2.36, 0.04), '#f4f8ff', [0, 1.25, 0]),
    Array.from({ length: 6 }, (_, i) => mesh(box(0.9, 0.75, 2.37), GLASS, [-3.1 + i * 1.12, 2.05, 0])), mesh(box(0.06, 1, 1.9), GLASS, [3.95, 1.95, 0]), mesh(box(0.06, 0.7, 1.7), GLASS, [-3.95, 2.05, 0]),
    [-1.6, 1.4].map(x => mesh(chip(1.1, 0.3, 1.2, 0.06), '#cfd9e8', [x, 3.0, 0])), mesh(box(7.4, 0.3, 2), INK, [0, 0.45, 0]),
    [-2.5, 2.5].map(x => [-1, 1].map(s => tyre(x, s * 1.08, 0.5))), ends(-4.0, 4.0, 2.2, 0.75)), [], [0, R, 0]),
};
const stripes = (y, w = 2.5) => Array.from({ length: 6 }, (_, i) => mesh(box(w / 6 + 0.004, 0.36, 0.14), i % 2 ? '#ffffff' : '#ff6a1f', [-w / 2 + (i + 0.5) * (w / 6), y, 0]));
const THINGS = {
  gasolina: () => group(mesh(chip(1.15, 1.35, 0.6, 0.14), '#e5241d', [0, 0.95, 0]), [-1, 1].map(s => [mesh(box(1.05, 0.13, 0.05), '#ffd23f', [0, 0.95, s * 0.31], [0, 0, 0.82]), mesh(box(1.05, 0.13, 0.05), '#ffd23f', [0, 0.95, s * 0.31], [0, 0, -0.82])]),
    mesh(chip(0.7, 0.14, 0.2, 0.04), '#a8140f', [0.12, 1.86, 0]), [-0.16, 0.4].map(x => mesh(box(0.12, 0.24, 0.18), '#a8140f', [x, 1.72, 0])), mesh(cyl(0.15, 0.15, 0.36, 8), '#ffd23f', [-0.42, 1.76, 0], [0, 0, 0.5])),
  barricada: () => group(stripes(1.22), stripes(0.66), [-1, 1].map(s => [mesh(box(0.14, 1.5, 0.14), '#e9edf5', [s * 0.95, 0.75, -0.12], [0, 0, 0]), mesh(box(0.2, 0.12, 1.1), '#5a6273', [s * 0.95, 0.06, 0]), mesh(cyl(0.17, 0.17, 0.14, 10), INK, [s * 0.95, 1.52, 0]), mesh(ball(0.19, 1), glow('#ffb300'), [s * 0.95, 1.7, 0])])),
};

const puddle = (list, c, y) => list.map(([x, z, r], i) => mesh(cyl(r, r * 1.04, 0.05, 14), c, [x, y + i * 0.004, z], [0, i, 0]));
Object.assign(THINGS, {
  aceite: () => group(puddle([[0, 0, 1], [0.55, 0.55, 0.62], [-0.6, 0.45, 0.58], [-0.35, -0.7, 0.6], [0.6, -0.5, 0.5], [1.12, 1.15, 0.2], [-1.05, -0.95, 0.17]], glow('#120e1c'), 0.04),
    puddle([[-0.15, -0.1, 0.62], [0.42, 0.42, 0.34]], glow('#4b2f8f'), 0.09), puddle([[-0.2, -0.16, 0.44], [0.46, 0.46, 0.2]], glow('#2b7fc4'), 0.12), puddle([[-0.26, -0.22, 0.26]], glow('#38c7a4'), 0.15), puddle([[-0.32, -0.28, 0.1], [0.5, -0.5, 0.09]], glow('#eafff8'), 0.18)),
  bache: () => { const r = rng('bache'); return group(puddle([[0, 0, 1.12], [0.4, 0.5, 0.75], [-0.45, -0.45, 0.72]], '#4a4252', 0.03), puddle([[0, 0, 0.86], [0.32, 0.42, 0.55], [-0.36, -0.36, 0.52]], glow('#17121f'), 0.07),
    Array.from({ length: 11 }, (_, i) => { const a = i * 0.571, k = 1.08 + r() * 0.16; return mesh(chip(0.34 + r() * 0.3, 0.2, 0.3 + r() * 0.22, 0.05), ['#b9b2bf', '#d0c8cf', '#9b94a3'][i % 3], [Math.cos(a) * k, 0.12, Math.sin(a) * k], [(r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6]); }),
    [[0.2, 0.1], [-0.4, -0.2]].map(([x, z]) => mesh(chip(0.3, 0.14, 0.26, 0.04), '#8b8494', [x, 0.13, z], [0.2, x * 5, 0.1]))); },
});

/* ---------- fusión: un modelo entero en una o dos mallas ---------- */
const lit = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0 }), shine = new T.MeshBasicMaterial({ vertexColors: true });
export function bake(g) {
  const sets = [[[], [], []], [[], []]]; g.updateMatrixWorld(true);
  g.traverse(m => {
    if (!m.isMesh) return;
    const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld), n = geo.attributes.position.count, c = m.material.color, b = m.material.isMeshBasicMaterial ? 1 : 0;
    geo.computeVertexNormals(); sets[b][0].push(geo.attributes.position.array); if (!b) sets[0][2].push(geo.attributes.normal.array);
    const k = new Float32Array(n * 3); for (let i = 0; i < n; i++) { k[i * 3] = c.r; k[i * 3 + 1] = c.g; k[i * 3 + 2] = c.b; } sets[b][1].push(k);
  });
  const join = l => { const o = new Float32Array(l.reduce((s, a) => s + a.length, 0)); let i = 0; for (const a of l) { o.set(a, i); i += a.length; } return new T.Float32BufferAttribute(o, 3); };
  return sets.map(([p, c, n], i) => { if (!p.length) return null; const q = new T.BufferGeometry(); q.setAttribute('position', join(p)); q.setAttribute('color', join(c)); if (!i) q.setAttribute('normal', join(n)); return q; });
}
const baked = new Map();
export const spawn = (key, make) => { if (!baked.has(key)) baked.set(key, bake(make())); const o = new T.Group(); baked.get(key).forEach((q, i) => { if (!q) return; const m = new T.Mesh(q, i ? shine : lit); m.castShadow = !i; m.receiveShadow = !i; o.add(m); }); return o; };
export const vehicle = type => spawn(type, VEH[type]);
export const thing = type => spawn(type, THINGS[type]);

/* ---------- ciudad: tramos de 48 m ---------- */
export const CHUNK = 48, KINDS = 4;
const HALF = 6.9, WALK = 3.6;
const WALLS = ['#c9543f', '#e6c08a', '#4fa39a', '#a8483f', '#d8955a', '#8b7a68', '#b9a48a', '#6f8fb8'], AWN = ['#ff7a3c', '#2f8fe0', '#e0455c'];
function house(r, w, d, h) { // la fachada mira a +x (a la carretera); también tiene ventanas en +z, que ve la cámara
  const c = r.pick(WALLS), trim = '#f3e3c8', n = Math.max(1, Math.floor(h / 2.7)), o = [mesh(chip(w, h, d, 0.12), c, [0, h / 2, 0]), mesh(chip(w + 0.5, 0.4, d + 0.5, 0.1), trim, [0, h, 0]), mesh(box(w - 0.5, 0.1, d - 0.5), '#9aa0ab', [0, h + 0.2, 0])];
  const win = (x, y, z, side) => [mesh(side ? box(0.12, 1.45, 1.15) : box(1.15, 1.45, 0.12), trim, [x, y, z]), mesh(side ? box(0.2, 1.15, 0.85) : box(0.85, 1.15, 0.2), r() < 0.22 ? glow('#ffe08a') : '#34507c', [x, y, z])];
  for (let f = 0; f < n; f++) { const y = 1.7 + f * 2.7; if (y > h - 1) break; for (let z = -d / 2 + 1.4; z < d / 2 - 0.8; z += 2.1) if (f || Math.abs(z) > 1.2) o.push(win(w / 2 + 0.03, y, z, true)); for (let x = -w / 2 + 1.4; x < w / 2 - 0.8; x += 2.2) o.push(win(x, y, d / 2 + 0.03, false)); }
  o.push(mesh(box(0.2, 2, 1.2), '#7a3b2a', [w / 2 + 0.05, 1, 0]));
  if (r() < 0.6) { const a = r.pick(AWN); for (let i = 0; i < 6; i++) o.push(mesh(box(1.3, 0.1, d * 0.12), i % 2 ? '#ffffff' : a, [w / 2 + 0.55, 2.75, (i - 2.5) * d * 0.12], [0, 0, -0.4])); }
  const top = r(); if (top < 0.35) o.push(at(group(mesh(cyl(0.9, 0.9, 1.5, 9), '#8a5a36', [0, 1.5, 0]), mesh(cone(1.05, 0.7, 9), '#5c3a24', [0, 2.6, 0]), [0, 1, 2, 3].map(i => mesh(box(0.12, 0.9, 0.12), INK, [i % 2 ? 0.5 : -0.5, 0.4, i < 2 ? 0.5 : -0.5]))), [0, h + 0.2, 0]));
  else if (top < 0.75) o.push(mesh(chip(1.8, 0.8, 1.6, 0.1), '#dfe4ec', [w * 0.15, h + 0.6, d * 0.12]), mesh(cyl(0.5, 0.5, 0.9, 9), '#b9c1cf', [-w * 0.2, h + 0.6, -d * 0.2]));
  return group(o);
}
const LEAF = ['#5fb53a', '#4aa044', '#7ccb3f', '#3f9a58'];
const tree = (r, s = 1) => { const c = r.pick(LEAF); return at(group(mesh(cyl(0.18, 0.28, 1.6, 7), '#7a4a2c', [0, 0.8, 0]), mesh(ball(1.25, 1), c, [0, 2.4, 0]), mesh(ball(0.95, 1), c, [0.8, 2.0, 0.3]), mesh(ball(0.9, 1), '#8fd650', [-0.5, 3.1, 0.2]), mesh(ball(0.8, 1), c, [-0.8, 1.9, -0.2])), [], [0, r() * 6, 0], s); };
const bush = (r, s = 1) => { const c = r.pick(LEAF); return at(group(mesh(ball(0.7, 1), c, [0, 0.45, 0]), mesh(ball(0.55, 1), '#8fd650', [0.55, 0.4, 0.15]), mesh(ball(0.5, 1), c, [-0.5, 0.35, 0.2])), [], [0, r() * 6, 0], s); };
const lamp = side => group(mesh(cyl(0.3, 0.38, 0.35, 8), '#3a4150', [0, 0.17, 0]), mesh(cyl(0.09, 0.13, 4.2, 7), '#3a4150', [0, 2.2, 0]), mesh(box(0.9, 0.1, 0.1), '#3a4150', [-side * 0.4, 4.3, 0]), mesh(cone(0.42, 0.3, 8), '#3a4150', [-side * 0.8, 4.35, 0]), mesh(ball(0.32, 1), glow('#ffe58a'), [-side * 0.8, 4.05, 0]));
const rubble = (r, n = 4) => group(Array.from({ length: n }, () => mesh(chip(0.6 + r() * 1.1, 0.16, 0.5 + r() * 0.9, 0.05), r.pick(['#a9a4ad', '#c4bcb8', '#938e9b']), [(r() - 0.5) * 1.6, 0.12 + r() * 0.3, (r() - 0.5) * 3], [(r() - 0.5) * 0.7, r() * 3, (r() - 0.5) * 0.7])));
const bench = () => group([0, 0.3].map((z, i) => mesh(box(2, 0.12, 0.34), '#c9402f', [0, i ? 0.95 : 0.55, i ? 0.28 : 0], [i ? 1.2 : 0, 0, 0])), [-0.8, 0.8].map(x => mesh(box(0.12, 0.55, 0.5), INK, [x, 0.27, 0])));
const hydrant = () => group(mesh(cyl(0.2, 0.24, 0.6, 8), '#ff5a2e', [0, 0.35, 0]), mesh(ball(0.21, 1), '#ff5a2e', [0, 0.68, 0]), mesh(cyl(0.1, 0.1, 0.6, 6), '#ffb52e', [0, 0.45, 0], [0, 0, R]));
function city(kind) {
  const r = rng('ciudad' + kind), o = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 24; i++) for (let j = 0; j < 2; j++) if (r() > 0.03) o.push(mesh(box(1.72, 0.3, 1.92), r.pick(['#cbbdb6', '#c2b4b0', '#d3c6bc', '#b9adae']), [s * (HALF + 0.95 + j * 1.77), 0.03 + r() * 0.04, -1 - i * 2], [(r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.03]));
    o.push(mesh(box(0.3, 0.36, CHUNK), '#e0d6cf', [s * HALF, 0.04, -CHUNK / 2]));
    const x0 = HALF + WALK, face = g => { g.rotation.y = s > 0 ? Math.PI : 0; return g; };
    for (let k = 0; k < 3; k++) {
      const z = -8 - k * 16, w = 7 + r() * 3, d = 10 + r() * 4, park = (k + kind + (s > 0 ? 1 : 0)) % 3 === 0;
      if (park) { o.push(at(tree(r, 1.25), [s * (x0 + 2.4), 0, z + 4]), at(tree(r, 1), [s * (x0 + 5.5), 0, z - 3]), at(tree(r, 1.4), [s * (x0 + 9), 0, z + 2]), at(bush(r), [s * (x0 + 1.4), 0, z - 5]), at(bush(r, 1.2), [s * (x0 + 4), 0, z]), at(bench(), [s * (x0 + 0.9), 0.1, z], [0, s > 0 ? -R : R, 0])); if (r() < 0.6) o.push(mesh(chip(9, 0.5, 2.6, 0.15), '#a8907c', [s * (x0 + 5), 1.6, z - 5.5], [0, 0.15, s * 0.28]), at(rubble(r, 5), [s * (x0 + 2), 0, z - 5.5])); }
      else { const b = face(house(r, w, d, 5.5 + r() * 6)); b.position.set(s * (x0 + w / 2 + 0.6), 0, z); o.push(b); const b2 = face(house(r, 9, 12, 8 + r() * 6)); b2.position.set(s * (x0 + w + 7), 0, z - 1); o.push(b2); o.push(at(bush(r, 0.8), [s * (x0 + 0.1), 0.1, z + d / 2 + 0.8])); }
      if (r() < 0.6) o.push(at(rubble(r), [s * (HALF + 0.3), 0.1, z + 5]));
    }
    for (const z of [-3, -19, -36]) if (r() < 0.75) o.push(at(tree(r, 0.75), [s * (HALF + WALK - 0.3), 0.1, z - r() * 4]));
    for (const z of [-6, -30]) o.push(at(lamp(s), [s * (HALF + 0.75), 0.1, z - (s > 0 ? 12 : 0)]));
    if (r() < 0.7) o.push(at(hydrant(), [s * (HALF + 0.9), 0.15, -14 - r() * 20]));
  }
  return group(o);
}
/** Asfalto dibujado: grietas y parches. Las líneas y el paso de peatones son piezas aparte (ver paintLines). */
function asphalt(kind) {
  const c = document.createElement('canvas'), W = c.width = 512, H = c.height = 2048, x = c.getContext('2d', { willReadFrequently: true }), r = rng('asfalto' + kind), X = m => (m / (HALF * 2) + 0.5) * W, M = H / CHUNK;
  x.fillStyle = '#756c7b'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '40,34,54' : '150,136,140'},${0.03 + r() * 0.05})`; x.beginPath(); x.ellipse(r() * W, r() * H, 10 + r() * 70, 10 + r() * 90, 0, 0, 7); x.fill(); }
  const crack = (px, py, len, w) => { let a = r() * 6; x.strokeStyle = '#38313f'; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); for (let i = 0; i < len; i++) { a += (r() - 0.5) * 1.5; px += Math.cos(a) * 16; py += Math.sin(a) * 16; x.lineTo(px, py); if (r() < 0.16 && w > 1.5) { x.stroke(); crack(px, py, len / 2, w * 0.6); x.strokeStyle = '#38313f'; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); } } x.stroke(); };
  for (let i = 0; i < 15; i++) crack(r() * W, 60 + r() * (H - 120), 5 + r() * 7, 1.5 + r() * 2.5);
  for (let i = 0; i < 5; i++) { const px = r() < 0.5 ? r() * 50 : W - r() * 50, py = 100 + r() * (H - 200); x.fillStyle = '#2c2634'; x.beginPath(); for (let k = 0; k < 9; k++) x.lineTo(px + Math.cos(k * 0.7) * (22 + r() * 34), py + Math.sin(k * 0.7) * (30 + r() * 50)); x.fill(); for (let k = 0; k < 4; k++) { x.fillStyle = '#a59fae'; const qx = px + (r() - 0.5) * 50, qy = py + (r() - 0.5) * 70; x.beginPath(); for (let j = 0; j < 5; j++) x.lineTo(qx + Math.cos(j * 1.25) * (8 + r() * 14), qy + Math.sin(j * 1.25) * (10 + r() * 18)); x.fill(); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return new T.MeshStandardMaterial({ map: t, roughness: 0.95 });
}
/** Líneas de la vía: centro amarillo doble, discontinua blanca entre carriles del mismo sentido y bordes. Son geometría, no dibujo, para que se vean siempre, también sin tarjeta gráfica. */
const LINE = { white: new T.MeshBasicMaterial({ color: '#f4f1ee' }), gold: new T.MeshBasicMaterial({ color: '#ffc53d' }) }; for (const m of Object.values(LINE)) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const lines = new Map();
function paintLines(zebra) {
  if (!lines.has(zebra)) {
    const quads = l => { const p = []; for (const [x, w, z, len] of l) { const a = x - w / 2, b = x + w / 2, c = -z, d = -z - len; p.push(a, 0, c, b, 0, c, b, 0, d, a, 0, c, b, 0, d, a, 0, d); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
    const cut = zebra ? CHUNK - 5 : CHUNK, run = (x, w, on, off) => { const l = []; for (let z = off / 2; z < cut - 0.5; z += on + off) l.push([x, w, z, Math.min(on, cut - z)]); return l; };
    const zeb = zebra ? Array.from({ length: 11 }, (_, i) => [-6 + i * 1.2, 0.62, CHUNK - 4.2, 3.3]) : [];
    lines.set(zebra, [[quads([...run(-6.35, 0.2, 5, 1), ...run(6.35, 0.2, 5, 1), ...run(-3.1, 0.24, 3, 3), ...run(3.1, 0.24, 3, 3), ...zeb]), LINE.white], [quads([...run(-0.2, 0.17, cut, 0), ...run(0.2, 0.17, cut, 0)]), LINE.gold]]);
  }
  return lines.get(zebra).map(([g, m]) => { const o = new T.Mesh(g, m); o.position.y = 0.02; return o; });
}
const tars = new Map(), strip = new T.PlaneGeometry(HALF * 2, CHUNK); strip.rotateX(-R); strip.translate(0, 0, -CHUNK / 2);
export function block(kind) {
  if (!tars.has(kind)) tars.set(kind, asphalt(kind));
  const g = spawn('ciudad' + kind, () => city(kind)), road = new T.Mesh(strip, tars.get(kind)); road.receiveShadow = true; g.add(road, ...paintLines(kind % 2 === 0)); return g;
}

/* ---------- tarjeta del inicio y medallas ---------- */
register({
  'coche:jugador': VEH.jugador, 'coche:sedan': VEH.sedan, 'coche:policia': VEH.policia, 'coche:taxi': VEH.taxi, 'coche:bus': VEH.bus, gasolina: THINGS.gasolina, barricada: THINGS.barricada,
  aceite: () => at(THINGS.aceite(), [], [0.75, 0.3, 0]), bache: () => at(THINGS.bache(), [], [0.75, 0.3, 0]),
  'card-drive': () => group(at(group(mesh(chip(4.6, 0.3, 7.2, 0.1), '#5b5464', [0, -0.15, 0]), [-2, 0, 2].map(z => mesh(box(0.22, 0.05, 1.1), '#ffc53d', [0, 0.02, z])), at(VEH.jugador(), [1.15, 0, 1.2]), at(VEH.policia(), [-1.15, 0, -1.4]), at(THINGS.gasolina(), [1.2, 0, -2.4], [0, 0.4, 0], 0.9)), [], [0.75, -0.5, 0.1])),
});
registerMedals({
  gasolina: () => medal('#b3261e', '#ffd9a8', build('gasolina'), 0.62), volante: () => medal('#2b3354', '#ffd23f', at(VEH.jugador(), [], [0.5, 2.6, 0]), 0.72, [0, 0, 0]),
});
