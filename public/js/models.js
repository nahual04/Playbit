// Modelos low poly hechos por código. Cada función devuelve un THREE.Group; stage.js lo centra y escala.
import * as T from '../vendor/three-2.js';

const mats = new Map();
const mat = (color, o = {}) => {
  const k = color + JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new T.MeshStandardMaterial({ color, flatShading: true, roughness: 0.62, metalness: 0, ...o }));
  return mats.get(k);
};
const mesh = (geo, color, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = [], s = 1) => {
  const m = new T.Mesh(geo, color?.isMaterial ? color : mat(color));
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s);
  return m;
};
const group = (...parts) => { const g = new T.Group(); g.add(...parts.flat(9).filter(Boolean)); return g; };
const at = (g, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = [], s = 1) => { g.position.set(x, y, z); g.rotation.set(rx, ry, rz); g.scale.setScalar(s); return g; };

const ball = (r, d = 1) => new T.IcosahedronGeometry(r, d);
const cyl = (rt, rb, h, n = 8) => new T.CylinderGeometry(rt, rb, h, n);
const cone = (r, h, n = 6) => new T.ConeGeometry(r, h, n);
const box = (w, h, d) => new T.BoxGeometry(w, h, d);
function poly(points) { const s = new T.Shape(); points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s; }
function slab(points, depth, bevel = 0.05) {
  const g = new T.ExtrudeGeometry(poly(points), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1 });
  g.translate(0, 0, -depth / 2); return g;
}
/** Caja con aristas achaflanadas. */
function chip(w, h, d, c = 0.08) {
  const x = w / 2 - c, y = h / 2 - c, k = c * 0.7;
  return slab([[-x, -y - k], [x, -y - k], [x + k, -y], [x + k, y], [x, y + k], [-x, y + k], [-x - k, y], [-x - k, -y]], d - 2 * c, c * 0.5);
}
const ring = (n, r, f) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return f(Math.cos(a) * r, Math.sin(a) * r, a, i); });

function label(text, { bg, fg = '#fff', size = 0.62, w = 128, font = 800 } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = w;
  const x = c.getContext('2d', { willReadFrequently: true });
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, w); }
  x.fillStyle = fg; x.font = `${font} ${w * size}px Figtree, system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, w / 2, w * 0.54);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({ map: t, transparent: !bg, roughness: 0.7 });
}
const decal = (text, s, pos, rot, o) => mesh(new T.PlaneGeometry(s, s), label(text, o), pos, rot);

/* ---------- avatares ---------- */
const INK = '#1b1d2e';
function eyes(y, z, gap = 0.3, r = 0.17, { look = [0, 0], white = '#ffffff' } = {}) {
  return [-1, 1].map(s => group(
    mesh(ball(r, 1), white, [s * gap, y, z]),
    mesh(ball(r * 0.55, 1), INK, [s * gap + look[0], y + look[1], z + r * 0.68]),
    mesh(ball(r * 0.16, 0), '#ffffff', [s * gap + look[0] + r * 0.22, y + look[1] + r * 0.25, z + r * 1.17]),
  ));
}
const dots = (y, z, gap, r = 0.08) => [-1, 1].map(s => mesh(ball(r, 1), INK, [s * gap, y, z]));
const body = (c, belly) => [mesh(cyl(0.46, 0.72, 0.75, 9), c, [0, -1.12, 0]), belly && mesh(ball(0.42, 1), belly, [0, -1.12, 0.33], [], [1, 0.95, 0.75])];
const smile = (y, z, w = 0.18, c = INK) => mesh(new T.TorusGeometry(w, 0.035, 4, 7, Math.PI), c, [0, y, z], [0, 0, Math.PI]);

const A = {
  zorro: () => group(
    body('#f0702a', '#fff3e4'),
    mesh(ball(0.92, 1), '#f58236', [0, 0, 0], [], [1.08, 0.88, 0.92]),
    [-1, 1].map(s => [mesh(cone(0.36, 0.72, 4), '#f58236', [s * 0.62, 0.86, 0], [0, s * 0.5, -s * 0.28]), mesh(cone(0.2, 0.46, 4), '#2b2233', [s * 0.61, 0.84, 0.17], [0, s * 0.5, -s * 0.28]),
      mesh(ball(0.42, 1), '#fff3e4', [s * 0.42, -0.3, 0.5], [], [1, 0.78, 0.8])]),
    mesh(cone(0.34, 0.75, 6), '#fff3e4', [0, -0.26, 0.92], [Math.PI / 2, 0, 0]), mesh(ball(0.13, 1), INK, [0, -0.24, 1.3]), eyes(0.12, 0.68, 0.36, 0.17)),
  robot: () => group(
    mesh(chip(1.1, 0.8, 0.8, 0.12), '#dfe6f2', [0, -1.15, 0]), mesh(cyl(0.13, 0.13, 0.12, 8), '#ff4d3d', [0, -1.1, 0.44], [Math.PI / 2, 0, 0]),
    mesh(cyl(0.2, 0.2, 0.25, 8), '#5a6684', [0, -0.68, 0]),
    mesh(chip(1.75, 1.3, 1.2, 0.18), '#f3f6fc'), mesh(chip(1.42, 0.86, 0.2, 0.12), '#1b2447', [0, 0, 0.58]),
    [-1, 1].map(s => [mesh(chip(0.24, 0.36, 0.1, 0.06), '#59f0d0', [s * 0.32, 0.06, 0.69]), mesh(cyl(0.25, 0.25, 0.2, 8), '#ff4d3d', [s * 0.97, 0, 0], [0, 0, Math.PI / 2])]),
    mesh(box(0.34, 0.07, 0.06), '#59f0d0', [0, -0.25, 0.7]), mesh(cyl(0.04, 0.04, 0.4, 5), '#5a6684', [0, 0.83, 0]), mesh(ball(0.15, 1), '#ffc83a', [0, 1.08, 0])),
  dino: () => group(
    body('#2f9d86', '#c9f2c8'), mesh(ball(0.9, 1), '#38b398', [0, 0.1, 0], [], [1, 0.92, 0.95]),
    mesh(ball(0.6, 1), '#45c4a6', [0, -0.2, 0.62], [], [1.15, 0.7, 0.85]), dots(-0.02, 1.08, 0.18, 0.05), smile(-0.28, 1.13, 0.2),
    [0, 1, 2, 3].map(i => mesh(cone(0.2 - i * 0.015, 0.42, 4), '#ff8a3c', [0, 1.02 - i * 0.24 - (i > 1 ? 0.12 * (i - 1) : 0), -0.05 - i * 0.33], [-0.25 - i * 0.42, 0.78, 0])),
    [-1, 1].map(s => mesh(ball(0.26, 1), '#45c4a6', [s * 0.43, 0.6, 0.42])), eyes(0.66, 0.52, 0.43, 0.2)),
  pan: () => {
    const p = [[-0.72, -0.85], [0.72, -0.85], [0.74, 0.2], [0.95, 0.42], [0.9, 0.78], [0.55, 0.98], [-0.55, 0.98], [-0.9, 0.78], [-0.95, 0.42], [-0.74, 0.2]];
    return group(mesh(slab(p, 0.42, 0.09), '#c9793a'), mesh(slab(p.map(([x, y]) => [x * 0.9, y * 0.9 + 0.01]), 0.56, 0.05), '#ffd9a8'),
      eyes(0.22, 0.33, 0.33, 0.21, { look: [0.02, -0.02] }), smile(-0.14, 0.36, 0.14), [-1, 1].map(s => [mesh(ball(0.13, 1), '#ff9b8a', [s * 0.58, -0.08, 0.3], [], [1, 0.7, 0.4]),
        mesh(cyl(0.1, 0.1, 0.45, 6), '#c9793a', [s * 0.34, -1.18, 0]), mesh(chip(0.32, 0.2, 0.46, 0.06), '#e8432e', [s * 0.34, -1.42, 0.08])]));
  },
  astro: () => group(
    mesh(cyl(0.55, 0.75, 0.8, 9), '#ff6a3d', [0, -1.15, 0]), mesh(chip(0.55, 0.36, 0.2, 0.06), '#e9eef8', [0, -1.08, 0.62]), mesh(ball(0.07, 0), '#ffc83a', [-0.12, -1.05, 0.76]), mesh(ball(0.07, 0), '#59f0d0', [0.12, -1.05, 0.76]),
    mesh(chip(1.3, 1.1, 0.5, 0.12), '#3d6bd6', [0, -0.95, -0.55]),
    mesh(ball(1, 1), '#f5f8ff'), mesh(ball(0.86, 1), mat('#151a3a', { roughness: 0.18, metalness: 0.2 }), [0, 0, 0.26], [], [1, 0.86, 0.95]),
    [-1, 1].map(s => [mesh(ball(0.12, 1), '#ffe14d', [s * 0.3, 0.1, 1.02], [], [0.8, 1.3, 0.5]), mesh(cyl(0.24, 0.24, 0.2, 8), '#ff6a3d', [s * 1, 0, 0], [0, 0, Math.PI / 2])]),
    mesh(new T.TorusGeometry(0.26, 0.05, 4, 8, Math.PI), '#ffe14d', [0, -0.12, 1.03], [0, 0, Math.PI])),
  gato: () => group(
    body('#2f6fb0', '#9fd0f5'), mesh(ball(0.92, 1), '#3a80c4', [0, 0, 0], [], [1.1, 0.86, 0.9]),
    [-1, 1].map(s => [mesh(cone(0.36, 0.6, 4), '#3a80c4', [s * 0.62, 0.74, 0], [0, 0.78, -s * 0.24]), mesh(cone(0.2, 0.38, 4), '#ff9fb0', [s * 0.61, 0.72, 0.16], [0, 0.78, -s * 0.24]),
      [0, 1].map(i => mesh(cyl(0.018, 0.018, 0.6, 4), '#eaf5ff', [s * 0.82, -0.2 - i * 0.14, 0.62], [0, 0, Math.PI / 2 + s * (0.1 - i * 0.24)]))]),
    mesh(ball(0.32, 1), '#9fd0f5', [0, -0.28, 0.7], [], [1.25, 0.75, 0.7]), mesh(cone(0.1, 0.12, 3), '#ff7d93', [0, -0.14, 0.95], [Math.PI, 0, 0]), eyes(0.12, 0.66, 0.37, 0.23)),
  buho: () => group(
    mesh(ball(0.95, 1), '#7b4bb8', [0, -0.5, 0], [], [0.95, 1.15, 0.85]), mesh(ball(0.6, 1), '#ffe2b0', [0, -0.75, 0.38], [], [0.9, 1, 0.75]),
    [-1, 1].map(s => [mesh(ball(0.48, 1), '#6239a0', [s * 0.86, -0.6, -0.02], [0, 0, s * 0.25], [0.4, 1.25, 0.8]), mesh(cone(0.24, 0.55, 4), '#7b4bb8', [s * 0.56, 0.74, 0.1], [0, 0.78, -s * 0.42]),
      mesh(cyl(0.45, 0.45, 0.16, 10), '#ffe2b0', [s * 0.37, 0.12, 0.6], [Math.PI / 2, 0, 0]), mesh(chip(0.3, 0.14, 0.34, 0.04), '#ff9d2e', [s * 0.32, -1.56, 0.3])]),
    eyes(0.12, 0.66, 0.37, 0.27), mesh(cone(0.15, 0.34, 4), '#ff9d2e', [0, -0.14, 0.86], [Math.PI * 0.86, 0.78, 0])),
  pingu: () => group(
    mesh(ball(0.95, 1), '#22304f', [0, -0.35, 0], [], [0.95, 1.25, 0.88]), mesh(ball(0.74, 1), '#ffffff', [0, -0.55, 0.32], [], [0.95, 1.1, 0.82]),
    [-1, 1].map(s => [mesh(ball(0.36, 1), '#ffffff', [s * 0.27, 0.22, 0.52], [], [1, 1.05, 0.7]), mesh(ball(0.5, 1), '#22304f', [s * 0.92, -0.5, 0], [0, 0, s * 0.35], [0.28, 1.15, 0.7]), mesh(chip(0.42, 0.14, 0.55, 0.05), '#ff9d2e', [s * 0.36, -1.52, 0.25])]),
    dots(0.26, 0.78, 0.26, 0.1), mesh(cone(0.17, 0.42, 5), '#ff9d2e', [0, 0.04, 0.93], [Math.PI / 2, 0, 0]),
    mesh(new T.TorusGeometry(0.72, 0.16, 5, 10), '#ff4d3d', [0, -0.22, 0.04], [Math.PI / 2, 0, 0]), mesh(chip(0.28, 0.6, 0.16, 0.05), '#ff4d3d', [0.4, -0.55, 0.78], [0, 0.35, 0.1])),
  hongo: () => group(
    mesh(cyl(0.52, 0.66, 1.1, 9), '#fff1dc', [0, -0.8, 0]), mesh(new T.IcosahedronGeometry(1.15, 1), '#ee3f35', [0, 0.05, 0], [], [1.05, 0.78, 1.05]), mesh(cyl(0.95, 0.72, 0.25, 10), '#ffd9b0', [0, -0.55, 0]),
    [[0, 0.62, 0.86, 0.24], [-0.72, 0.5, 0.52, 0.2], [0.76, 0.42, 0.5, 0.22], [0.05, 0.94, 0.1, 0.24], [-0.95, 0.1, -0.1, 0.2], [0.38, 0.16, 1.03, 0.13]].map(([x, y, z, r]) => mesh(ball(r, 1), '#ffffff', [x, y, z], [], [1, 1, 0.8])),
    dots(-0.82, 0.56, 0.2, 0.09), smile(-0.95, 0.6, 0.09), [-1, 1].map(s => mesh(ball(0.09, 1), '#ff9b8a', [s * 0.38, -0.96, 0.5]))),
  pulpo: () => group(
    mesh(ball(1, 1), '#e65aa0', [0, 0.2, 0], [], [1, 1.02, 0.95]), eyes(0.12, 0.76, 0.34, 0.22, { look: [0, 0.03] }), mesh(new T.TorusGeometry(0.12, 0.05, 5, 8), '#8f2460', [0, -0.26, 0.9]),
    [[-0.5, 0.86, 0.45], [0.44, 0.96, 0.32], [0.05, 1.12, 0.3]].map(p => mesh(ball(0.13, 1), '#ff9fcb', p)),
    ring(7, 0.68, (x, z, a) => [mesh(cyl(0.24, 0.19, 0.6, 6), '#e65aa0', [x, -0.82, z], [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]), mesh(ball(0.21, 1), '#ff86bd', [x * 1.38, -1.12, z * 1.38])])),
  cactus: () => group(
    mesh(cyl(0.62, 0.46, 0.62, 8), '#e0713c', [0, -1.25, 0]), mesh(cyl(0.72, 0.72, 0.18, 8), '#f08a50', [0, -0.95, 0]),
    mesh(cyl(0.5, 0.52, 1.5, 8), '#3aa655', [0, -0.15, 0]), mesh(ball(0.5, 1), '#3aa655', [0, 0.62, 0], [], [1, 0.8, 1]),
    [-1, 1].map(s => [mesh(cyl(0.18, 0.18, 0.5, 6), '#3aa655', [s * 0.65, -0.2 + s * 0.12, 0], [0, 0, Math.PI / 2]), mesh(cyl(0.18, 0.18, 0.55, 6), '#46bb63', [s * 0.85, 0.08 + s * 0.12, 0]), mesh(ball(0.18, 1), '#46bb63', [s * 0.85, 0.36 + s * 0.12, 0])]),
    ring(5, 0.17, (x, z) => mesh(ball(0.14, 0), '#ff6fa3', [x, 1.05, z])), mesh(ball(0.11, 0), '#ffd23a', [0, 1.13, 0]), eyes(0.16, 0.42, 0.2, 0.15), smile(-0.1, 0.52, 0.1)),
  dragon: () => group(
    body('#c22f3d', '#ffd58a'), [-1, 1].map(s => [mesh(slab([[0, 0], [1.15, 0.75], [1.1, 0.1], [0.85, 0.02], [0.8, -0.42], [0.45, -0.28], [0.05, -0.5]].map(([x, y]) => [x * s, y]), 0.06, 0.02), '#ff8a3c', [s * 0.42, -0.7, -0.35], [0, s * 0.25, 0]),
      mesh(cone(0.16, 0.7, 5), '#ffd58a', [s * 0.45, 0.98, -0.1], [-0.35, 0, -s * 0.3]), mesh(cone(0.18, 0.5, 4), '#d63a48', [s * 0.98, 0.28, -0.05], [0, 0, -s * 1.1])]),
    mesh(ball(0.88, 1), '#d63a48', [0, 0.1, 0], [], [1.02, 0.92, 0.95]), mesh(ball(0.55, 1), '#e85562', [0, -0.18, 0.62], [], [1.1, 0.7, 0.9]), dots(0.06, 1.05, 0.18, 0.06),
    [-1, 1].map(s => mesh(cone(0.07, 0.17, 4), '#ffffff', [s * 0.24, -0.44, 0.92], [Math.PI, 0, 0])), eyes(0.38, 0.62, 0.36, 0.2, { white: '#ffe37a' }), mesh(cone(0.17, 0.35, 4), '#ff8a3c', [0, 0.96, 0.2], [0.2, 0.78, 0])),
};
/** Añade los de avatares.js. */
export const addAvatars = o => Object.assign(A, o);
export const AVATARS = [
  ['zorro', 'Zorro', 1], ['robot', 'Robot', 1], ['dino', 'Dino', 1], ['pan', 'Tostada', 1], ['gato', 'Gato', 1], ['hongo', 'Seta', 1],
  ['pingu', 'Pingüino', 2], ['cactus', 'Cactus', 3], ['rana', 'Rana', 4], ['pulpo', 'Pulpo', 5], ['panda', 'Panda', 6],
  ['buho', 'Búho', 7], ['abeja', 'Abeja', 8], ['conejo', 'Conejo', 9], ['astro', 'Astronauta', 10], ['tiburon', 'Tiburón', 11], ['ninja', 'Ninja', 12],
  ['pirata', 'Pirata', 13], ['monstruo', 'Monstruo', 14], ['dragon', 'Dragón', 15], ['mago', 'Mago', 16], ['alien', 'Extraterrestre', 18], ['unicornio', 'Unicornio', 20], ['leon', 'Rey león', 25],
].map(([id, name, level]) => ({ id, name, level }));

/* ---------- objetos ---------- */
function globe(sea = '#2f8fe8', land = '#4fcf6b') {
  const g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position, col = [], a = new T.Color(sea), b = new T.Color(land), w = new T.Color('#ffffff');
  for (let i = 0; i < p.count; i += 3) {
    const c = [0, 1, 2].reduce((s, k) => [s[0] + p.getX(i + k) / 3, s[1] + p.getY(i + k) / 3, s[2] + p.getZ(i + k) / 3], [0, 0, 0]);
    const n = Math.sin(c[0] * 3.1 + 1.3) * Math.cos(c[1] * 2.7 + 0.4) + Math.sin(c[2] * 3.3 + c[0] * 2) * 0.75;
    const isLand = n > 0.34, k = Math.abs(c[1]) > 0.88 ? w : isLand ? b : a;
    for (let j = 0; j < 3; j++) { col.push(k.r, k.g, k.b); if (isLand || k === w) p.setXYZ(i + j, p.getX(i + j) * 1.045, p.getY(i + j) * 1.045, p.getZ(i + j) * 1.045); }
  }
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6 }));
}
const pips = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]] };
const R = Math.PI / 2;
function die(c = '#ff4d3d', dot = '#ffffff') {
  const f = (n, rot) => { const g = group(pips[n].map(([x, y]) => mesh(cyl(0.14, 0.14, 0.05, 8), dot, [x * 0.42, y * 0.42, 0.92], [R, 0, 0]))); g.rotation.set(...rot); return g; };
  return group(mesh(chip(1.8, 1.8, 1.8, 0.22), c), f(5, [0, 0, 0]), f(2, [0, Math.PI, 0]), f(3, [0, R, 0]), f(4, [0, -R, 0]), f(6, [-R, 0, 0]), f(1, [R, 0, 0]));
}
const bulb = (c = '#ffcf3a') => group(
  mesh(ball(0.85, 1), mat(c, { emissive: c, emissiveIntensity: 0.22 }), [0, 0.35, 0]), mesh(cyl(0.6, 0.36, 0.5, 9), mat(c, { emissive: c, emissiveIntensity: 0.22 }), [0, -0.42, 0]),
  [0, 1, 2].map(i => mesh(cyl(0.38 - i * 0.03, 0.38 - i * 0.03, 0.15, 9), i % 2 ? '#8893ad' : '#c9d2e6', [0, -0.75 - i * 0.16, 0])), mesh(ball(0.18, 1), '#5a6684', [0, -1.24, 0]));
const pencil = () => group(
  mesh(cyl(0.34, 0.34, 1.9, 6), '#ffc02e'), mesh(cone(0.34, 0.62, 6), '#ffe3bd', [0, -1.26, 0], [Math.PI, 0, 0]), mesh(cone(0.13, 0.24, 6), INK, [0, -1.46, 0], [Math.PI, 0, 0]),
  mesh(cyl(0.36, 0.36, 0.26, 6), '#cfd7e8', [0, 1.06, 0]), mesh(cyl(0.34, 0.34, 0.34, 6), '#ff6f86', [0, 1.35, 0]));
const rocket = (c = '#f6f9ff', a = '#ff4d3d') => group(
  mesh(cyl(0.5, 0.42, 1.3, 9), c), mesh(cone(0.5, 0.8, 9), a, [0, 1.05, 0]), mesh(cyl(0.42, 0.3, 0.25, 9), '#5a6684', [0, -0.77, 0]),
  mesh(cyl(0.24, 0.24, 0.1, 10), '#ffc83a', [0, 0.25, 0.46], [R, 0, 0]), mesh(cyl(0.17, 0.17, 0.14, 10), '#2f8fe8', [0, 0.25, 0.47], [R, 0, 0]),
  ring(3, 0.52, (x, z, t) => mesh(slab([[0, 0.35], [0.42, -0.2], [0.42, -0.6], [0, -0.35]], 0.08, 0.03), a, [Math.cos(t + 0.5) * 0.4, -0.35, Math.sin(t + 0.5) * 0.4], [0, -t - 0.5, 0])),
  mesh(cone(0.27, 0.7, 6), '#ffc83a', [0, -1.2, 0], [Math.PI, 0, 0]), mesh(cone(0.15, 0.42, 6), '#fff2b8', [0, -1.08, 0.12], [Math.PI, 0, 0]));
const gem = (c = '#49d9f2') => group(mesh(cyl(0.62, 1, 0.42, 8), mat(c, { roughness: 0.15 }), [0, 0.45, 0]), mesh(cone(1, 1.25, 8), mat(c, { roughness: 0.15 }), [0, -0.385, 0], [Math.PI, 0, 0]));
const starPts = (n = 5, r = 1, k = 0.5) => Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2 + R, q = i % 2 ? r * k : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
const star = (c = '#ffc83a') => group(mesh(slab(starPts(), 0.22, 0.14), c));
const bolt = (c = '#ffc83a') => group(mesh(slab([[0.15, 1.1], [-0.7, -0.12], [-0.08, -0.12], [-0.25, -1.1], [0.7, 0.24], [0.08, 0.24], [0.5, 1.1]], 0.3, 0.08), c));
const crown = (c = '#ffc02e') => group(
  mesh(cyl(0.95, 0.85, 0.5, 10), c, [0, -0.5, 0]), ring(5, 0.78, (x, z, a) => [mesh(cone(0.36, 1.05, 4), c, [x, 0.1, z], [0, -a, 0]), mesh(ball(0.15, 1), '#ff4d3d', [x * 1.02, 0.7, z * 1.02])]),
  ring(5, 0.92, (x, z, a, i) => mesh(new T.OctahedronGeometry(0.15), i % 2 ? '#49d9f2' : '#ff5f9e', [Math.cos(a + 0.6) * 0.93, -0.5, Math.sin(a + 0.6) * 0.93])));
const planet = (c = '#ff8a5c', r = '#ffe0a3') => group(at(group(mesh(ball(0.85, 2), c), mesh(new T.TorusGeometry(1.32, 0.13, 3, 22), r, [0, 0, 0], [R, 0, 0], [1, 1, 0.35])), [], [0.35, 0, 0.35]), mesh(ball(0.17, 1), '#cfe0ff', [1.05, 0.95, 0.3]));
const castle = () => group(
  mesh(chip(1.2, 1.1, 0.9, 0.06), '#dfe6f5', [0, -0.35, 0]), mesh(chip(0.42, 0.62, 0.1, 0.05), '#7a4a2a', [0, -0.6, 0.48]),
  [[-0.8, 0.1], [0.8, 0.1]].map(([x, z]) => [mesh(cyl(0.36, 0.4, 1.6, 8), '#c5d0ea', [x, -0.1, z]), mesh(cone(0.5, 0.75, 8), '#ff4d3d', [x, 1.05, z])]),
  mesh(cyl(0.34, 0.34, 1.2, 8), '#c5d0ea', [0, 0.75, -0.1]), mesh(cone(0.48, 0.8, 8), '#3d6bd6', [0, 1.72, -0.1]), mesh(slab([[0, 0], [0.4, 0.13], [0, 0.26]], 0.04, 0), '#ffc83a', [0, 2.1, -0.1]));
const cup = (c = '#ffc02e', d = '#4a2f1a', m = 0.25) => {
  const g = mat(c, { roughness: 0.35, metalness: m });
  return group(mesh(cyl(0.78, 0.42, 0.95, 10), g, [0, 0.5, 0]), mesh(cyl(0.84, 0.8, 0.12, 10), g, [0, 1, 0]), mesh(cyl(0.12, 0.2, 0.5, 8), g, [0, -0.2, 0]), mesh(cyl(0.45, 0.5, 0.14, 8), g, [0, -0.5, 0]), mesh(chip(1.15, 0.42, 0.95, 0.07), d, [0, -0.78, 0]),
    [-1, 1].map(s => mesh(new T.TorusGeometry(0.32, 0.075, 5, 9), g, [s * 0.8, 0.55, 0])), at(group(mesh(slab(starPts(5, 0.26, 0.48), 0.05, 0.03), '#ffffff')), [0, 0.52, 0.66], [-0.32, 0, 0]));
};
const pad = () => group(
  mesh(slab([[-1.1, 0.5], [1.1, 0.5], [1.45, -0.1], [1.3, -0.75], [0.95, -0.75], [0.5, -0.3], [-0.5, -0.3], [-0.95, -0.75], [-1.3, -0.75], [-1.45, -0.1]], 0.32, 0.12), '#1a3bff'),
  mesh(box(0.5, 0.16, 0.12), '#ffffff', [-0.75, 0.1, 0.3]), mesh(box(0.16, 0.5, 0.12), '#ffffff', [-0.75, 0.1, 0.3]),
  [[0.75, 0.28, '#ffc83a'], [0.95, 0.08, '#ff4d3d'], [0.55, 0.08, '#59f0d0'], [0.75, -0.12, '#ff86bd']].map(([x, y, c]) => mesh(cyl(0.1, 0.1, 0.14, 8), c, [x, y, 0.32], [R, 0, 0])));
const sign = { '+': [[1.1, 0.34], [0.34, 1.1]], '−': [[1.1, 0.34]], '×': 1, '÷': 1 };
function op(o, c) {
  const bar = (w, h, r = 0) => mesh(chip(w, h, 0.42, 0.08), c, [], [0, 0, r]);
  if (o === '×') return group(bar(1.3, 0.34, Math.PI / 4), bar(1.3, 0.34, -Math.PI / 4));
  if (o === '÷') return group(bar(1.1, 0.3), [-1, 1].map(s => mesh(ball(0.21, 1), c, [0, s * 0.44, 0])));
  return group(sign[o].map(([w, h]) => bar(w, h)));
}
const mic = () => group(mesh(ball(0.6, 1), '#c9d2e6', [0, 0.6, 0], [], [1, 1.15, 1]), mesh(new T.TorusGeometry(0.58, 0.1, 5, 10), '#ff4d3d', [0, 0.28, 0], [R, 0, 0]), mesh(cyl(0.44, 0.26, 1.5, 8), '#2b3354', [0, -0.55, 0]));
const flagMini = (c = '#ff4d3d') => group(mesh(cyl(0.07, 0.07, 2.2, 6), '#e9eef8', [-0.7, 0, 0]), mesh(ball(0.13, 1), '#ffc83a', [-0.7, 1.15, 0]), mesh(slab([[0, 0.5], [0.7, 0.42], [1.4, 0.5], [1.1, 0.05], [1.4, -0.4], [0.7, -0.48], [0, -0.4]], 0.1, 0.03), c, [-0.63, 0.5, 0]));
function sudoku(vals = '5  8   3 ', c = '#ffffff') {
  const cols = ['#ffc83a', '#ff4d3d', '#59d6c0', '#3d6bd6'];
  let k = 0;
  return group(mesh(chip(2.5, 2.5, 0.34, 0.12), '#14305c', [0, 0, -0.18]), [...vals].map((v, i) => {
    const x = (i % 3) * 0.76 - 0.76, y = 0.76 - Math.floor(i / 3) * 0.76, on = v !== ' ', h = on ? 0.5 : 0.2;
    return [mesh(chip(0.7, 0.7, h, 0.07), on ? cols[k++ % 4] : c, [x, y, h / 2 - 0.02]), on && decal(v, 0.62, [x, y, h + 0.01])];
  }));
}
const books = () => group(mesh(chip(1.9, 0.36, 1.3, 0.05), '#3d6bd6', [0, -0.36, 0], [0, 0.2, 0]), mesh(chip(1.7, 0.32, 1.2, 0.05), '#ff4d3d', [0.05, 0, 0], [0, -0.15, 0]), mesh(chip(1.75, 0.22, 1.1, 0.03), '#fff6e5', [0.05, 0.02, 0.08], [0, -0.15, 0]));
const question = c => group(mesh(new T.TorusGeometry(0.48, 0.17, 6, 9, Math.PI * 1.25), c, [0, 0.5, 0], [0, 0, -Math.PI * 0.42]), mesh(cyl(0.17, 0.17, 0.42, 6), c, [0, -0.12, 0]), mesh(ball(0.21, 1), c, [0, -0.62, 0]));

/* ---------- escenas de las tarjetas ---------- */
const scenes = {
  'card-flags': () => group(mesh(cyl(1, 1.15, 0.3, 8), '#ffc83a', [0, -1.35, 0]), mesh(cyl(1.25, 1.35, 0.22, 8), '#ffffff', [0, -1.6, 0]), at(flagMini('#ff4d3d'), [0.45, 0.35, 0.25], [0, -0.2, -0.02], 1.35), at(flagMini('#ffc83a'), [-0.35, 0.15, 0], [0, 0.35, 0.42], 1.05), at(flagMini('#ffffff'), [0.95, -0.15, -0.1], [0, -0.3, -0.5], 0.95)),
  'card-trivia': () => group(at(books(), [0, -1.15, 0], [0, 0.4, 0], 0.95), at(bulb(), [0.05, 0.35, 0.05], [0, 0, 0.1], 0.88), at(question('#59d6c0'), [-1.05, 0.55, 0.2], [0, 0.3, 0.25], 0.55), at(question('#ff86bd'), [1.1, 0.8, -0.1], [0, -0.3, -0.25], 0.48)),
  'card-math': () => group(at(op('+', '#ff4d3d'), [-0.68, 0.7, 0], [0.15, 0.4, 0.12]), at(op('×', '#1a3bff'), [0.72, 0.6, 0.1], [0.1, -0.35, 0]), at(op('−', '#ffffff'), [-0.66, -0.62, 0.15], [0.1, 0.35, -0.14]), at(op('÷', '#16805f'), [0.7, -0.72, 0], [0.1, -0.35, 0.1])),
  'card-sudoku': () => group(at(sudoku('5  8 3 1 '), [0, 0, 0], [-0.62, 0.42, 0.24])),
  'card-versus': () => group(at(A.gato(), [-0.55, 0.85, 0], [0.05, 0.35, 0.08], 0.72), at(A.dragon(), [0.5, -0.95, 0.1], [0.05, -0.4, -0.05], 0.72), at(bolt(), [0.62, 0.35, 0.4], [0, 0, -0.1], 0.5), at(bolt('#ffffff'), [-0.72, -0.62, 0.4], [0, 0, 0.2], 0.3)),
};

const TROPHY = { copa: () => cup('#d98a4e', '#5b3420'), cohete: () => rocket(), gema: () => gem(), corona: () => crown(), planeta: () => planet(), castillo: castle, estrella: () => star(), leyenda: () => cup('#ffc02e', '#14305c', 0.35) };
export const TROPHIES = [
  ['copa', 'Copa de bronce', 2], ['cohete', 'Cohete', 4], ['gema', 'Diamante', 6], ['corona', 'Corona', 9], ['planeta', 'Planeta', 12], ['castillo', 'Castillo', 16], ['estrella', 'Estrella', 20], ['leyenda', 'Copa leyenda', 25],
].map(([id, name, level]) => ({ id, name, level }));
const pedestal = m => { const g = new T.Group(), b = new T.Box3().setFromObject(m), s = b.getSize(new T.Vector3()), k = 2 / Math.max(s.x, s.y, s.z); m.scale.multiplyScalar(k); b.setFromObject(m); m.position.y -= b.min.y; g.add(m, mesh(cyl(0.72, 0.8, 0.24, 8), '#2b3354', [0, -0.12, 0]), mesh(cyl(0.76, 0.76, 0.06, 8), '#ffc02e', [0, 0.0, 0])); return g; };

const hexa = (r, d, c, b = 0.08) => mesh(slab(Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3 + R) * r, Math.sin(i * Math.PI / 3 + R) * r]), d, b), c);
/** Medalla hexagonal con un objeto encima. */
export function medal(c1, c2, item, s = 0.62, rot = [0.15, -0.35, 0]) {
  const b = new T.Box3().setFromObject(item), z = b.getSize(new T.Vector3()), m = b.getCenter(new T.Vector3()), k = (2 * s) / Math.max(z.x, z.y, z.z);
  item.position.sub(m); const w = at(group(item), [0, 0, 0.55], rot, k);
  return group([-1, 1].map(q => mesh(slab([[-0.24, 0], [0.24, 0], [0.24, -1], [0, -0.75], [-0.24, -1]], 0.06, 0.02), c1, [q * 0.38, -0.55, -0.15], [0, 0, q * 0.3])), hexa(1.12, 0.2, c1), at(group(hexa(0.88, 0.2, c2, 0.04)), [0, 0, 0.1]), w);
}
export const levelBadge = n => group(hexa(1.2, 0.3, '#1a3bff', 0.12), at(group(hexa(0.95, 0.3, '#59d6ff', 0.05)), [0, 0, 0.12]), decal(String(n), 1.5, [0, 0, 0.5], [0, 0, 0], { size: String(n).length > 1 ? 0.62 : 0.8, w: 256, fg: '#0b1c66', font: 900 }));

const M = {
  primera: () => medal('#ffc02e', '#1a3bff', pad(), 0.75), banderas50: () => medal('#16805f', '#c9f2c8', globe(), 0.62), banderasDificil: () => medal('#16805f', '#ffc02e', flagMini(), 0.7),
  voz: () => medal('#ff4d3d', '#ffe0d4', mic(), 0.75, [0.2, -0.3, -0.35]), swipe: () => medal('#16805f', '#ffffff', group(at(flagMini('#ff4d3d'), [-0.5, 0, 0], [0, 0, 0.25]), at(flagMini('#1a3bff'), [0.5, 0, 0], [0, 0, -0.25])), 0.75),
  trivia50: () => medal('#8c2a55', '#ffd0e2', bulb(), 0.72), triviaPerfecta: () => medal('#8c2a55', '#ffc02e', books(), 0.72, [0.5, -0.4, 0]),
  mates100: () => medal('#f0a51e', '#fff1c9', group(at(op('+', '#ff4d3d'), [-0.55, 0.5, 0]), at(op('×', '#1a3bff'), [0.55, -0.5, 0])), 0.68), matesDificil: () => medal('#f0a51e', '#14305c', op('÷', '#ffffff'), 0.6),
  sudoku1: () => medal('#14305c', '#bfe0ff', sudoku(), 0.68, [-0.5, 0.4, 0.2]), sudoku10: () => medal('#14305c', '#ffc02e', sudoku('123456789'), 0.68, [-0.5, 0.4, 0.2]), sudoku9: () => medal('#14305c', '#ff4d3d', die('#ffffff', '#14305c'), 0.66, [0.5, -0.6, 0]),
  racha: () => medal('#ff4d3d', '#fff1c9', bolt(), 0.7, [0, -0.3, 0]), reto: () => medal('#1a3bff', '#cfe0ff', rocket(), 0.8, [0.1, -0.3, -0.5]), victoria: () => medal('#ffc02e', '#ff4d3d', crown(), 0.68, [0.35, 0, 0]),
  dias: () => medal('#ff8a3c', '#ffe9b8', star('#ff4d3d'), 0.64, [0, -0.3, 0]), todos: () => medal('#59d6c0', '#14305c', die(), 0.62, [0.5, -0.6, 0]), repisa: () => medal('#7a4a2a', '#ffe0a3', cup(), 0.75, [0.1, -0.3, 0]),
};

export const registerMedals = o => Object.assign(M, o);

const props = { globe: () => group(globe()), die: () => die(), pencil, rocket: () => rocket(), bulb: () => bulb(), sudoku: () => sudoku(), pad, bolt: () => bolt(), mic, star: () => star(), gem: () => gem(), cup: () => cup() };
export const opModel = (o, c) => op(o, c);

export const kit = { mesh, group, at, ball, cyl, cone, box, slab, chip, ring, op, INK, R, eyes, dots, smile, starPts, castle, decal, crown };
export const register = o => Object.assign(props, o); // pics.js añade aquí sus ilustraciones

/** Bandera que ondea. Devuelve { group, wave(t) }. */
export function waving(image) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 768;
  c.getContext('2d', { willReadFrequently: true }).drawImage(image, 0, 0, 1024, 768);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  const g = new T.PlaneGeometry(2.4, 1.8, 14, 5), p = g.attributes.position, x0 = p.array.slice();
  const cloth = new T.Mesh(g, new T.MeshStandardMaterial({ map: t, flatShading: true, roughness: 0.75, side: T.DoubleSide }));
  const grp = group(cloth, mesh(cyl(0.055, 0.055, 2.55, 7), '#f3f6fc', [-1.26, -0.28, 0]), mesh(ball(0.12, 1), '#ffc02e', [-1.26, 1.06, 0]));
  const wave = s => {
    for (let i = 0; i < p.count; i++) { const x = x0[i * 3], y = x0[i * 3 + 1], k = (x + 1.2) / 2.4; p.setZ(i, Math.sin(x * 2.6 - s * 2.4 + y * 0.5) * 0.17 * k); p.setY(i, y + Math.sin(x * 1.7 - s * 1.9) * 0.035 * k); }
    p.needsUpdate = true;
  };
  wave(0.6);
  return { group: grp, wave, dispose() { t.dispose(); g.dispose(); cloth.material.dispose(); } };
}

/** Pinta un avatar de otro color, para distinguir dos iguales: gira el tono de lo que tiene color y tiñe las piezas grandes claras o grises. */
const TINTS = [0, 0.52, 0.27, 0.77, 0.12, 0.64];
function tinted(g, n) {
  if (n) g.traverse(m => {
    if (!m.isMesh || !m.material.color) return; const h = {}, c = m.material.color.clone(); c.getHSL(h); m.geometry.computeBoundingSphere();
    if (h.s > 0.2 && h.l > 0.08) c.setHSL((h.h + TINTS[n % 6]) % 1, h.s, h.l); else if (m.geometry.boundingSphere.radius * Math.max(m.scale.x, m.scale.y) > 0.4) c.lerp(new T.Color().setHSL((0.55 + TINTS[n % 6]) % 1, 0.85, 0.5), 0.5); else return;
    m.material = m.material.clone(); m.material.color = c;
  });
  return g;
}

/** Construye un modelo por clave: "avatar:gato" ("avatar:gato:2" es una copia de otro color), "trofeo:copa", "logro:voz", "nivel:7", "op:×:#fff" o un objeto suelto. */
export function build(key) {
  const [k, id, c] = key.split(':');
  if (k === 'avatar') return tinted((A[id] || A.zorro)(), +c || 0);
  if (k === 'trofeo') return pedestal(TROPHY[id]());
  if (k === 'logro') return M[id]();
  if (k === 'nivel') return levelBadge(id);
  if (k === 'op') return op(id, c);
  return (scenes[key] || props[key])();
}
