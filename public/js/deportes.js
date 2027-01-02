// Modelos de Golazo y Minigolf: balón, porterías, palo, banderín, palmeras y adornos, con sus portadas y medallas.
import * as T from '../vendor/three-2.js';
import { kit, build, register, registerMedals, medal } from './models.js';
const { mesh, group, at, ball, cyl, cone, box, slab, chip, R } = kit;

/** Balón de gajos: las doce puntas del icosaedro van en negro. */
export function football(r = 1) {
  const g = new T.IcosahedronGeometry(r, 4), p = g.attributes.position, tips = [], t = (1 + Math.sqrt(5)) / 2, c = [], k = [new T.Color('#ffffff'), new T.Color('#1d2033')];
  for (const a of [-1, 1]) for (const b of [-t, t]) tips.push([0, a, b], [a, b, 0], [b, 0, a]); const q = Math.hypot(1, t);
  for (let i = 0; i < p.count; i += 3) { const m = [0, 1, 2].map(j => (p.getComponent(i, j) + p.getComponent(i + 1, j) + p.getComponent(i + 2, j)) / 3), l = Math.hypot(...m), best = Math.max(...tips.map(v => (v[0] * m[0] + v[1] * m[1] + v[2] * m[2]) / (l * q))), o = k[best > 0.935 ? 1 : 0]; for (let j = 0; j < 3; j++) c.push(o.r, o.g, o.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55 })); m.castShadow = true; return m;
}
/** Palo de golf: cuelga hacia abajo desde las manos. */
export const club = () => group(mesh(cyl(0.05, 0.05, 1.5, 6), '#dfe6f2', [0, -0.75, 0]), mesh(cyl(0.075, 0.07, 0.5, 6), '#2b3354', [0, -0.15, 0]), mesh(chip(0.5, 0.2, 0.2, 0.04), '#8d97ad', [0.14, -1.52, 0]));
export const pennant = (h = 3.2, c = '#e5392d') => group(mesh(cyl(0.045, 0.045, h, 6), '#ffffff', [0, h / 2, 0]), mesh(slab([[0, 0.34], [0.95, 0], [0, -0.34]], 0.05, 0.01), c, [0.04, h - 0.4, 0]));
/** Palmera de hojas anchas y dobladas. */
export function palm(h = 5, n = 9, turn = 0) {
  const leaf = (i, k) => { const c = ['#9bab3c', '#7f9733', '#aebb4a'][i % 3], up = 0.5 - (i % 3) * 0.34, seg = (l, w, a, x, y) => mesh(box(l, 0.09, w), c, [x, y, 0], [0, 0, a]); return at(group(seg(0.95 * k, 0.44, up, 0.45 * k, 0.24 * up * k + 0.05), seg(1 * k, 0.56, up - 0.6, 1.28 * k, 0.46 * up * k - 0.06), seg(0.72 * k, 0.4, up - 1.15, 1.9 * k, 0.1 * up * k - 0.56 * k)), [0, h, 0], [0, (i / n) * Math.PI * 2 + turn, 0]); };
  return group(mesh(cyl(0.12, 0.22, h, 6), '#8f6a58', [0, h / 2, 0]), Array.from({ length: n }, (_, i) => leaf(i, 0.8 + (i % 2) * 0.24)), mesh(ball(0.2, 0), '#6d4a3c', [0, h - 0.06, 0]));
}
export const stone = (c, s = 1, i = 0) => mesh(new T.DodecahedronGeometry(s, 0), c, [0, 0, 0], [i, i * 1.7, i * 0.6], [1, 0.72, 0.85]);
export const DECOR = {
  arena: i => (i % 3 === 1 ? group(mesh(cyl(0.34, 0.22, 0.5, 9), '#b5643c', [0, 0.25, 0]), mesh(cyl(0.2, 0.36, 0.34, 9), '#c67548', [0, 0.66, 0]), mesh(cyl(0.3, 0.2, 0.16, 9), '#b5643c', [0, 0.9, 0])) : i % 3 ? palm(0.7, 8, i) : mesh(chip(1.2, 1, 1.2, 0.1), '#d3a873', [0, 0.4, 0], [0, i, 0])),
  cesped: i => (i % 2 ? group(mesh(cyl(0.16, 0.22, 0.8, 6), '#8a5a35', [0, 0.4, 0]), mesh(ball(0.85, 1), i % 4 === 1 ? '#3f9e46' : '#62b64a', [0, 1.3, 0])) : mesh(ball(0.6, 1), '#4fae49', [0, 0.3, 0], [], [1.2, 0.9, 1.1])),
  nieve: i => (i % 3 ? group(mesh(cyl(0.14, 0.18, 0.5, 6), '#7b5a48', [0, 0.25, 0]), [[0.8, 1, 0.8], [0.6, 0.85, 1.35], [0.38, 0.7, 1.85]].map(([r, h, y], k) => mesh(cone(r, h, 7), k === 2 ? '#ffffff' : k ? '#5fae9b' : '#3f8f84', [0, y, 0]))) : stone('#c9e4f4', 0.8, i)),
  noche: i => group([[0, 0, 1.5], [0.4, 0.3, 0.95], [-0.38, 0.2, 0.8]].map(([x, z, h], k) => mesh(cone(0.28, h, 5), ['#ff6fd0', '#7df0ff', '#b48bff'][(i + k) % 3], [x, h / 2, z], [0, k, x * -0.4]))),
};
/** Molinillo: torre con aspas que giran tumbadas sobre el campo. */
/** Molino a caballo del campo: la bola pasa por debajo cuando las aspas (fans) no cierran el hueco. */
export function windmill(gate, half) {
  const wing = half - gate + 0.1, fans = [-1, 1].map(s => at(group([0, 1, 2, 3].map(i => at(group(mesh(chip(0.46, 1.1, 0.08, 0.02), i % 2 ? '#ffffff' : '#ff5a43', [0, 0.84, 0]), mesh(chip(0.1, 1.42, 0.07, 0.02), '#7a4a2b', [0, 0.72, 0])), [], [0, 0, (i * Math.PI) / 2])), mesh(cyl(0.16, 0.16, 0.16, 8), '#ffd35c', [0, 0, 0], [Math.PI / 2, 0, 0])), [0, 1.52, s * 0.8]));
  const g = group([-1, 1].map(s => mesh(chip(wing, 0.66, 0.6, 0.05), '#f2e6d0', [s * (gate + wing / 2), 0.33, 0])), mesh(chip(gate * 2 + 0.9, 0.2, 0.9, 0.04), '#b9643c', [0, 0.76, 0]), mesh(cyl(0.44, 0.66, 1.3, 8), '#fff6e6', [0, 1.5, 0]), mesh(cone(0.66, 0.72, 8), '#e5563f', [0, 2.5, 0]), ...fans); g.fans = fans; return g;
}
export const mill = w => group(mesh(cyl(0.3, 0.42, 1, 8), '#ffffff', [0, 0.5, 0]), mesh(cone(0.5, 0.5, 8), '#e5563f', [0, 1.25, 0]), [-1, 1].map(s => [mesh(chip(w, 0.34, 0.34, 0.05), s > 0 ? '#ffd35c' : '#e5563f', [(s * w) / 2, 0.32, 0])]));

const puck = (key, c) => group(mesh(cyl(1.15, 1.3, 0.34, 12), c, [0, -1.72, 0]), build(key));
const slice = () => { const g = group(mesh(chip(4.4, 0.5, 3, 0.16), '#e5563f', [0, 0, 0]), mesh(chip(3.9, 0.3, 2.5, 0.12), '#b9dd3c', [0, 0.16, 0]), mesh(cyl(0.36, 0.36, 0.04, 14), '#1d2a1c', [1.1, 0.33, -0.4]), at(pennant(2.9), [1.1, 0.3, -0.4]), mesh(ball(0.26, 2), '#ffffff', [-0.9, 0.56, 0.5])); return g; };
register({
  balon: () => group(football(1)), golfito: slice, palo: () => at(group(at(club(), [0, 0.8, 0], [0, 0, 0], 1.3)), [], [0, 0, -0.5]), banderin: () => group(mesh(cyl(0.9, 1, 0.24, 12), '#b9dd3c', [0, 0, 0]), at(pennant(2.6), [0, 0.1, 0])),
  'card-soccer': () => group(at(football(1.05), [0.1, -1, 1]), at(puck('avatar:leon', '#2f6fe0'), [-1.05, 0.95, 0], [0.1, 0.35, 0.06], 0.74), at(puck('avatar:dragon', '#e5392d'), [1.2, 1.15, -0.7], [0.1, -0.45, -0.05], 0.66)),
  'card-golf': () => group(at(slice(), [0, -1, 0], [0.5, -0.5, 0], 0.95), at(group(build('avatar:conejo'), at(club(), [1, -0.2, 0.5], [0.2, 0, 0.5], 1.05)), [-0.75, 0.95, -0.2], [0.05, 0.3, 0], 0.72)),
});
const GREEN = '#2f8f3e', LAWN = '#8fbf26', GOLD = '#ffc02e';
registerMedals({
  gol25: () => medal(GREEN, '#dff6d4', football(1), 0.62), gol200: () => medal('#14305c', '#ffe08a', group(at(football(1), [-0.3, -0.25, 0.2]), at(build('bolt'), [0.9, 0.75, 0], [0, 0, -0.2], 0.6)), 0.74), valla: () => medal(GREEN, '#bfe6ff', group(mesh(slab([[-1, 0.9], [0, 1.25], [1, 0.9], [0.9, -0.3], [0, -1.2], [-0.9, -0.3]], 0.3, 0.06), '#2f6fe0'), at(football(0.55), [0, 0.1, 0.35])), 0.68), soccer10: () => medal(GOLD, GREEN, build('card-soccer'), 0.78, [0, 0, 0]),
  hoyos30: () => medal(LAWN, '#eaf7c0', build('banderin'), 0.72), hoyoUno: () => medal('#c9501a', '#e9f5ff', group(mesh(ball(1, 2), '#ffffff'), at(build('star'), [0.55, 0.55, 0.8], [0, 0, 0.2], 0.55)), 0.64), hoyoUno10: () => medal('#5b34c9', '#ffe08a', build('palo'), 0.8), golf10: () => medal(GOLD, LAWN, slice(), 0.78, [0.4, -0.5, 0]),
});
