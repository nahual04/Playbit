// Modelos de Escuadrón: aviones, helicópteros, premios y mar. El morro mira hacia -z; los enemigos se giran al salir.
import * as T from '../vendor/three-2.js';
import { kit, register, registerMedals, medal } from './models.js';
import { spawn } from './cars.js';
import { rng } from './core.js';
const { mesh, group, at, ball, cyl, cone, box, slab, chip, INK, R, starPts } = kit;

const GLASS = '#2a4a78', glow = c => new T.MeshBasicMaterial({ color: c });
/** Pieza plana vista desde arriba: puntos [x, adelante]. */
const flat = (pts, h, c, pos = [0, 0, 0], bevel = 0.05) => mesh(slab(pts, h, bevel), c, pos, [-R, 0, 0]);
const mirror = pts => [...pts, ...pts.map(([x, y]) => [-x, y]).reverse()];
const star = (x, z, r, c = '#ffffff', y = 0.2) => flat(starPts(r, r * 0.42), 0.04, c, [x, y, z], 0.01);
const hull = (c, l, r0, r1) => mesh(cyl(r0, r1, l, 9), c, [0, 0, 0], [-R, 0, 0]);
function prop({ c, wing = c, tip, belly, span = 1.9, twin }) { // avión de hélice
  return group(hull(c, 3, 0.4, 0.2), mesh(cyl(0.44, 0.44, 0.42, 9), belly || INK, [0, 0, -1.55], [-R, 0, 0]), mesh(cone(0.2, 0.36, 8), '#ffd23f', [0, 0, -1.92], [-R, 0, 0]),
    (twin ? [0.42, -0.28] : [-0.02]).map(y => flat(mirror([[0.1, 0.75], [span * 0.85, 0.6], [span, 0.3], [span * 0.9, -0.12], [0.1, -0.3]]), 0.1, wing, [0, y, 0])),
    twin && [-1, 1].map(s => mesh(cyl(0.05, 0.05, 0.7, 5), INK, [s * 1.2, 0.07, -0.25])), tip && [-1, 1].map(s => flat([[span * 0.72, 0.66], [span * 0.86, 0.64], [span * 0.92, -0.16], [span * 0.72, -0.22]].map(([x, y]) => [x * s, y]), 0.12, tip, [0, twin ? 0.42 : -0.02, 0], 0.02)),
    flat(mirror([[0.05, 0.28], [0.72, 0.1], [0.74, -0.2], [0.05, -0.26]]), 0.08, wing, [0, 0.05, 1.35]), mesh(slab([[0, 0], [0.55, 0], [0.62, 0.62], [0.36, 0.62]], 0.08, 0.03), tip || wing, [0, 0.12, 1.0], [0, -R, 0]), mesh(ball(0.32, 1), GLASS, [0, 0.34, -0.25], [], [0.8, 0.8, 1.7]));
}
const jetBody = (c, w, a) => group(flat(mirror([[0.06, 2.1], [0.3, 1.0], [0.42, -1.3], [0.2, -1.5]]), 0.4, c), flat(mirror([[0.3, 0.7], [1.75, -0.75], [1.75, -1.1], [0.35, -1.0]]), 0.1, w), flat(mirror([[0.2, -0.95], [0.95, -1.5], [0.95, -1.75], [0.2, -1.5]]), 0.08, a, [0, 0.1, 0]), [-1, 1].map(s => mesh(slab([[0, 0], [0.7, 0], [0.75, 0.55], [0.45, 0.55]], 0.07, 0.02), a, [s * 0.32, 0.2, 0.75], [0, -R, 0])), mesh(ball(0.26, 1), GLASS, [0, 0.27, -0.75], [], [0.8, 0.7, 1.9]), [-1, 1].map(s => mesh(cyl(0.16, 0.2, 0.3, 8), INK, [s * 0.18, 0, 1.55], [R, 0, 0])));
export const PLANES = {
  jugador: () => group(prop({ c: '#2f7fe0', wing: '#3c8ff0', tip: '#ffd23f', belly: '#f4f8ff', span: 2.05 }), [-1, 1].map(s => star(s * 1.12, -0.24, 0.3, '#ffffff', 0.1)), [-1, 1].map(s => mesh(cyl(0.07, 0.07, 0.8, 6), INK, [s * 0.62, -0.02, -0.95], [R, 0, 0]))),
  caza: () => prop({ c: '#5f7a3c', wing: '#6f8c46', tip: '#e5341d', belly: '#e5341d', span: 1.6 }),
  biplano: () => prop({ c: '#c9302c', wing: '#e0443a', tip: '#ffffff', twin: true, span: 1.75 }),
  jet: () => jetBody('#6b7488', '#8a93a8', '#ff8a1f'),
  dron: () => group(mesh(ball(0.5, 1), '#2b2f45', [0, 0, 0], [], [1, 0.6, 1.2]), mesh(ball(0.24, 1), glow('#ff3b5c'), [0, 0.12, -0.45]), [0, 1, 2, 3].map(i => { const x = i % 2 ? 0.75 : -0.75, z = i < 2 ? 0.65 : -0.65; return [mesh(box(0.14, 0.1, 1.05), '#4a5070', [x / 2, 0, z / 2], [0, Math.atan2(x, z), 0]), mesh(cyl(0.42, 0.42, 0.06, 12), i < 2 ? '#8b5cf6' : '#b79bff', [x, 0.1, z]), mesh(cyl(0.1, 0.1, 0.14, 6), INK, [x, 0.12, z])]; })),
  heli: () => group(mesh(ball(0.85, 1), '#c79a3c', [0, 0, -0.35], [], [0.85, 0.85, 1.35]), mesh(ball(0.6, 1), GLASS, [0, 0.12, -0.95], [], [1, 0.85, 1.1]), mesh(cyl(0.12, 0.3, 2.1, 7), '#b08430', [0, 0.12, 1.5], [R, 0, 0]), mesh(slab([[0, 0], [0.4, 0], [0.55, 0.7], [0.25, 0.7]], 0.08, 0.02), '#e5341d', [0, 0.1, 2.2], [0, -R, 0]), flat(mirror([[0.05, 0.16], [0.6, 0.1], [0.6, -0.14], [0.05, -0.16]]), 0.07, '#e5341d', [0, 0.15, 2.2]), [-1, 1].map(s => [mesh(cyl(0.06, 0.06, 2, 6), INK, [s * 0.75, -0.75, -0.3], [R, 0, 0]), mesh(cyl(0.16, 0.16, 0.7, 7), '#5b6170', [s * 0.98, -0.1, -0.35], [R, 0, 0])]), mesh(cyl(0.12, 0.16, 0.3, 7), INK, [0, 0.85, -0.2])),
  bombardero: () => group(hull('#4d5a74', 5.6, 0.62, 0.3), mesh(ball(0.62, 1), GLASS, [0, 0, -2.8], [], [1, 0.9, 1]), flat(mirror([[0.2, 1.0], [3.2, 0.55], [3.5, 0.1], [3.1, -0.25], [0.2, -0.6]]), 0.16, '#5f6e8c', [0, 0.05, 0]), [-2.3, -1.2, 1.2, 2.3].map(x => [mesh(cyl(0.27, 0.22, 1.1, 8), '#39425a', [x, 0, -0.75], [-R, 0, 0]), mesh(cyl(0.5, 0.5, 0.04, 14), '#aeb8cc', [x, 0, -1.36], [R, 0, 0]), mesh(cone(0.12, 0.2, 7), '#ffd23f', [x, 0, -1.45], [-R, 0, 0])]), flat(mirror([[0.1, 0.4], [1.35, 0.1], [1.35, -0.25], [0.1, -0.35]]), 0.12, '#5f6e8c', [0, 0.1, 2.5]), [-1, 1].map(s => mesh(slab([[0, 0], [0.6, 0], [0.6, 0.65], [0.3, 0.65]], 0.1, 0.03), '#ff8a1f', [s * 1.3, 0.15, 2.2], [0, -R, 0])), mesh(ball(0.38, 1), GLASS, [0, 0.5, 0.6], [], [1, 0.8, 1.2]), [-1, 1].map(s => star(s * 1.75, -0.22, 0.3, '#ff8a1f', 0.2))),
  zepelin: () => group(mesh(ball(2, 2), '#8b2f52', [0, 0, 0], [], [1.05, 0.85, 2.15]), [-1.7, -0.6, 0.6, 1.7].map(z => mesh(new T.TorusGeometry(2.1 * Math.sqrt(1 - (z / 4.3) ** 2) * 0.99, 0.09, 5, 18), '#ffc02e', [0, 0, z], [], [1.02, 0.84, 1])), [0, R, -R].map(a => at(group(mesh(slab([[0, 0], [1.6, 0], [1.6, 1.9], [0.8, 1.9]], 0.14, 0.04), '#ffc02e', [0, 0.7, 2.6], [0, -R, 0])), [], [0, 0, a])), mesh(chip(1.1, 0.7, 2.2, 0.1), '#3a2436', [0, -1.75, -0.4]), [-1, 1].map(s => [mesh(cyl(0.34, 0.28, 1.2, 8), '#3a2436', [s * 2.3, -0.4, 0.2], [-R, 0, 0]), mesh(cyl(0.7, 0.7, 0.05, 14), '#d8c6cf', [s * 2.3, -0.4, -0.45], [R, 0, 0])]), mesh(ball(0.55, 1), '#ffffff', [0, 1.55, -1.1], [], [1, 0.4, 1]), [-1, 1].map(s => mesh(ball(0.16, 1), INK, [s * 0.2, 1.76, -1.25], [], [1, 0.5, 1]))),
};
const ROTOR = { heli: [2.7, 0.16, 1.05, -0.2] }, PROPS = { jugador: 0.95, caza: 0.85, biplano: 0.9 };
const blades = (l, w) => group(mesh(box(l * 2, 0.05, w), '#dfe6f2'), mesh(box(w, 0.05, l * 2), '#dfe6f2'), mesh(cyl(0.14, 0.14, 0.14, 7), INK));
/** Aparato listo para la escena; `spin` son las piezas que giran. */
export function craft(type) {
  const o = spawn('aire:' + type, PLANES[type]), g = new T.Group(); g.add(o); g.spin = [];
  if (ROTOR[type]) { const [l, w, y, z] = ROTOR[type], b = spawn('aire:rotor', () => blades(l, w)); b.position.set(0, y, z); g.add(b); g.spin.push([b, 'y']); }
  if (PROPS[type]) { const b = spawn('aire:helice' + type, () => at(group(mesh(box(PROPS[type] * 2, 0.12, 0.05), '#f2e4c8')), [])); b.position.set(0, 0, -1.8); g.add(b); g.spin.push([b, 'z']); }
  return g;
}
const PRIZE = {
  mejora: () => group(mesh(chip(1.7, 0.5, 1.7, 0.12), '#ffb300'), flat([[0, 0.62], [0.6, 0], [0.24, 0], [0.24, -0.55], [-0.24, -0.55], [-0.24, 0], [-0.6, 0]], 0.12, '#ffffff', [0, 0.3, 0], 0.02)),
  vida: () => group(mesh(chip(1.7, 0.5, 1.7, 0.12), '#ffffff'), mesh(chip(1.1, 0.14, 0.36, 0.03), '#e5241d', [0, 0.3, 0]), mesh(chip(0.36, 0.14, 1.1, 0.03), '#e5241d', [0, 0.3, 0])),
  escudo: () => group(mesh(chip(1.7, 0.5, 1.7, 0.12), '#2f9be8'), flat([[0, 0.62], [0.52, 0.42], [0.46, -0.14], [0, -0.62], [-0.46, -0.14], [-0.52, 0.42]], 0.12, '#ffffff', [0, 0.3, 0], 0.02)),
};
export const prize = kind => spawn('premio:' + kind, PRIZE[kind]);

/* ---------- mar con islas, en tramos ---------- */
export const TILE = 74, TILES = 3;
const palm = (r, x, z) => at(group(mesh(cyl(0.16, 0.26, 2.6, 6), '#8a5a36', [0, 1.3, 0], [0, 0, 0.12]), Array.from({ length: 6 }, (_, i) => mesh(ball(0.8, 0), i % 2 ? '#3fa84f' : '#5cc45a', [Math.cos(i * 1.05) * 0.85, 2.6, Math.sin(i * 1.05) * 0.85], [0, -i * 1.05, -0.35], [1.25, 0.18, 0.42]))), [x, 0.6, z], [0, r() * 6, 0], 0.9 + r() * 0.5);
function isle(r, x, z, s) {
  const blob = (rad, k) => Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * 6.283, d = rad * (0.78 + k[i] * 0.42); return [Math.cos(a) * d, Math.sin(a) * d]; }), k = Array.from({ length: 11 }, () => r()), o = [flat(blob(s * 1.28, k), 0.2, '#56c8d8', [0, -0.1, 0], 0.01), flat(blob(s, k), 0.6, '#f3d998', [0, 0.1, 0]), flat(blob(s * 0.74, k), 0.7, '#6dbb48', [0, 0.45, 0])];
  if (s > 7) o.push(mesh(cone(s * 0.3, s * 0.42, 7), '#8d8a94', [s * 0.12, 1 + s * 0.18, -s * 0.1]), mesh(cone(s * 0.12, s * 0.17, 7), '#ffffff', [s * 0.12, 1 + s * 0.31, -s * 0.1]));
  for (let i = 0; i < s * 1.1; i++) { const a = r() * 6.3, d = s * (0.35 + r() * 0.3); o.push(r() < 0.6 ? palm(r, Math.cos(a) * d, Math.sin(a) * d) : mesh(ball(0.7 + r() * 0.6, 1), r.pick(['#4aa044', '#7ccb3f', '#3f9a58']), [Math.cos(a) * d, 1.2, Math.sin(a) * d])); }
  if (s > 5) o.push(at(group(mesh(chip(1.5, 1, 1.2, 0.05), '#fff1d8', [0, 0.5, 0]), mesh(slab([[-1, 0], [1, 0], [0, 0.8]], 1.4, 0.04), '#e5563f', [0, 1, 0])), [-s * 0.3, 0.8, s * 0.25], [0, r() * 3, 0]));
  return at(group(o), [x, 0, z]);
}
const ship = (r, x, z) => at(group(flat(mirror([[0.05, 4], [1.1, 2.2], [1.1, -3], [0.8, -3.4]]), 0.9, '#56607a', [0, 0.3, 0]), mesh(chip(1.4, 0.9, 2, 0.08), '#dfe6f2', [0, 1.2, 0.6]), mesh(chip(1, 0.7, 1, 0.08), '#f4f8ff', [0, 1.9, 0.5]), mesh(cyl(0.25, 0.3, 0.9, 7), '#e5563f', [0, 2, 1.5]), [-2, 2.4].map(p => mesh(cyl(0.4, 0.4, 0.4, 8), '#39425a', [0, 0.95, p])), [-1, 1].map(s => mesh(box(0.2, 0.05, 6), '#e9f8ff', [s * 1.45, -0.02, 2.4], [0, s * 0.16, 0]))), [x, 0, z], [0, r() * 6.3, 0], 1.1);
function sea(kind) {
  const r = rng('mar' + kind), o = [], z = f => -TILE * f, S = [[[-19, 0.24, 9.5], [17, 0.66, 7], [31, 0.2, 8]], [[13, 0.3, 11], [-21, 0.7, 6.5], [-34, 0.25, 8]], [[-12, 0.52, 5.5], [24, 0.2, 9], [-28, 0.85, 8]]][kind];
  for (const [x, f, s] of S) o.push(isle(r, x, z(f), s)); o.push(ship(r, [3, -12, 9][kind], z([0.45, 0.12, 0.8][kind])));
  for (let i = 0; i < 90; i++) { const w = 0.8 + r() * 2; o.push(mesh(box(w, 0.04, 0.14), r() < 0.5 ? '#6fc3ee' : '#a9e0f7', [(r() - 0.5) * 100, 0, -r() * TILE], [0, (r() - 0.5) * 0.3, 0])); }
  return group(o);
}
export const seaTile = kind => spawn('mar' + kind, () => sea(kind));
export function cloud(seed) { const r = rng('nube' + seed); return spawn('nube' + seed, () => group(Array.from({ length: 6 }, (_, i) => mesh(ball(1.5 + r() * 1.3, 1), i % 3 ? '#ffffff' : '#e6f1fb', [(i - 2.5) * 1.7, (r() - 0.5) * 0.6, (r() - 0.5) * 2.4], [], [1, 0.5, 0.85])))); }

/* ---------- portada, tarjeta y medallas ---------- */
const still = type => () => { const g = group(PLANES[type]()); if (ROTOR[type]) g.add(at(blades(2.4, 0.18), [0, 1.05, -0.2], [0, 0.5, 0])); if (PROPS[type]) g.add(mesh(box(PROPS[type] * 2, 0.12, 0.05), '#f2e4c8', [0, 0, -1.8], [0, 0, 0.5])); return g; };
const show = (type, turn = 0.5) => () => at(group(still(type)()), [], [0.75, turn, 0]);
register({
  'aire:jugador': () => at(still('jugador')(), [], [0, Math.PI, 0]), 'aire:caza': show('caza'), 'aire:heli': show('heli', 0.8), 'aire:bombardero': show('bombardero'),
  'premio:mejora': () => at(PRIZE.mejora(), [], [1.0, 0.3, 0]), 'premio:vida': () => at(PRIZE.vida(), [], [1.0, 0.3, 0]), 'premio:escudo': () => at(PRIZE.escudo(), [], [1.0, 0.3, 0]),
  'card-air': () => group(at(group(still('jugador')()), [0.5, -0.9, 0.6], [0.85, -0.45, -0.1], 1.1), at(group(still('caza')()), [-1.5, 1.6, -0.6], [0.85, 2.6, 0], 0.66), at(group(still('biplano')()), [1.7, 1.75, -0.8], [0.85, 3.5, 0], 0.56), [[-0.5, 0.7], [-0.1, 0.35]].map(([x, y]) => mesh(ball(0.12, 1), glow('#ffe14d'), [x, y, 0.4]))),
});
registerMedals({
  piloto: () => medal('#1f5fb8', '#cfe6ff', at(group(still('jugador')()), [], [0.95, 0.5, 0]), 0.75, [0, 0, 0]), derribos: () => medal('#7a2233', '#ffd6c9', at(group(still('biplano')()), [], [0.95, -0.4, 0]), 0.72, [0, 0, 0]),
});
