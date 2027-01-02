// Modelos de Billar y Pinball: bolas, taco, cofres, limos, barriles y bancos, con sus portadas y medallas.
import * as T from '../vendor/three-2.js';
import { kit, build, register, registerMedals, medal } from './models.js';
const { mesh, group, at, ball, cyl, cone, chip, crown } = kit;

export const TONES = ['#ffc61a', '#2a5df0', '#ef3a31', '#9a5cff', '#ff7f1f', '#14b866', '#b5275a', '#1b1c2b'];
/** Bola de billar: lisa, rayada (stripe) o con solo un lunar blanco, pintada cara por cara. */
export function poolBall(r, color, stripe = false, dot = false) {
  const g = new T.IcosahedronGeometry(r, 4), p = g.attributes.position, c = [], a = new T.Color(color), b = new T.Color('#ffffff');
  for (let i = 0; i < p.count; i += 3) { const [x, y, z] = [0, 1, 2].map(j => (p.getComponent(i, j) + p.getComponent(i + 1, j) + p.getComponent(i + 2, j)) / 3 / r), k = (stripe && Math.abs(y) > 0.6) || (dot && Math.abs(x) > 0.9 && Math.hypot(y, z) < 0.4) ? b : a; for (let j = 0; j < 3; j++) c.push(k.r, k.g, k.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.35 })); m.castShadow = true; m.own = true; return m;
}
/** Taco: la punta queda en el origen y el mango se aleja hacia z positiva. */
export const CUE = 7.4;
export const taco = (c = '#2f6fe0') => group([[0.07, 0.07, 0.16, '#3f8fd8', 0.08], [0.085, 0.075, 0.3, '#fff6e2', 0.31], [0.13, 0.085, 3.7, '#e9b872', 2.3], [0.14, 0.13, 0.22, '#ffffff', 4.25], [0.175, 0.14, 2.7, c, 5.7], [0.18, 0.18, 0.34, '#23263c', 7.2]].map(([a, b, h, k, z]) => mesh(cyl(a, b, h, 8), k, [0, 0, z], [Math.PI / 2, 0, 0])));
export const glove = () => group(mesh(ball(0.33, 1), '#ffffff'), mesh(ball(0.15, 1), '#ffffff', [0.22, 0.16, -0.12]));

/** Cofre alargado: gira por x = 0 y llega hasta x = len. */
export const chest = (len = 2.15, c = '#8a4a3c') => group(mesh(chip(len + 0.5, 0.5, 0.78, 0.06), c, [len / 2, 0.3, 0]), mesh(chip(len + 0.5, 0.34, 0.66, 0.12), '#a65a45', [len / 2, 0.66, 0]), [0.02, len / 2, len - 0.02].map((x, i) => [mesh(chip(i === 1 ? 0.3 : 0.24, 0.98, 0.86, 0.05), '#39274d', [x, 0.44, 0]), mesh(chip(0.1, 0.12, 0.92, 0.03), '#e9b45c', [x, 0.5, 0])]));
export const keg = (c = '#8d5543') => group(mesh(cyl(0.6, 0.5, 0.62, 10), c, [0, 0.31, 0]), mesh(cyl(0.5, 0.6, 0.62, 10), c, [0, 0.93, 0]), [0.22, 1.02].map(y => mesh(cyl(0.6, 0.6, 0.15, 10), '#392850', [0, y, 0])), mesh(cyl(0.42, 0.42, 0.06, 10), '#d98a5a', [0, 1.25, 0]));
/** Limo: cubo de gelatina con ojos; el rey lleva corona. */
export function slime(r = 0.78, [c, hi] = ['#4fc3bd', '#a8efe4'], king = false) {
  const s = r * 1.55; return group(mesh(cyl(r * 1.2, r * 1.3, 0.12, 9), c, [0, 0.06, 0]), mesh(chip(s, s * 1.06, s * 0.94, s * 0.14), c, [0, s * 0.55, 0]), mesh(chip(s * 0.76, 0.1, s * 0.7, 0.04), hi, [0, s * 1.08, 0]), [-1, 1].map(k => [mesh(ball(r * 0.17, 1), '#1d2440', [k * r * 0.34, s * 0.62, s * 0.47]), mesh(ball(r * 0.06, 0), '#ffffff', [k * r * 0.34 + r * 0.06, s * 0.67, s * 0.47 + r * 0.14])]), mesh(chip(r * 0.42, r * 0.1, r * 0.1, 0.03), '#1d2440', [0, s * 0.38, s * 0.48]),
    king && at(crown(), [0, s * 1.34, 0], [-0.15, 0, 0], r * 0.62));
}
export const gem = (c = '#ffb04a') => group(mesh(cone(0.36, 0.44, 4), c, [0, 0.22, 0]), mesh(cone(0.36, 0.44, 4), '#ff8a3c', [0, -0.22, 0], [Math.PI, 0, 0]));
export const bench = (skull, c = '#c4475c') => group([-0.85, 0.85].map(z => mesh(chip(0.5, 0.5, 0.2, 0.03), '#5b3a3f', [0, 0.25, z])), mesh(chip(0.74, 0.2, 2.6, 0.04), '#7a4a45', [0, 0.58, 0]), mesh(chip(0.84, 0.2, 1.7, 0.05), c, [0, 0.68, 0]), skull && group(mesh(ball(0.34, 1), '#ffe2b0', [0, 1.05, 0]), mesh(chip(0.34, 0.2, 0.26, 0.04), '#ffe2b0', [0, 0.84, 0.18]), [-1, 1].map(s => mesh(ball(0.1, 1), '#39274d', [s * 0.13, 1.05, 0.29]))));
export const torch = () => { const f = group(mesh(cone(0.26, 0.7, 6), '#ff8a1f', [0, 0.3, 0]), mesh(cone(0.15, 0.44, 6), '#ffe066', [0, 0.22, 0.14])), g = group(mesh(cyl(0.12, 0.08, 0.8, 6), '#6b4038', [0, -0.3, 0]), mesh(cyl(0.22, 0.14, 0.2, 8), '#39274d', [0, 0.06, 0]), at(f, [0, 0.12, 0])); g.fire = f; return g; };

export const pillar = (c, band) => group(mesh(cyl(0.62, 0.7, 0.3, 8), c, [0, 0.15, 0]), mesh(cyl(0.46, 0.52, 1, 8), c, [0, 0.75, 0]), mesh(cyl(0.56, 0.5, 0.22, 8), band, [0, 1.3, 0]), mesh(cyl(0.36, 0.52, 0.16, 8), c, [0, 1.48, 0]));
/** Campana de cristal: al golpearla se cierran las salidas laterales. */
export function bell() { const top = group(mesh(new T.OctahedronGeometry(0.62, 0), '#7df0ff', [0, 1.15, 0], [], 1), mesh(new T.OctahedronGeometry(0.3, 0), '#e8fdff', [0, 1.3, 0.36])), glow = mesh(cyl(0.98, 0.98, 0.06, 18), '#7df0ff', [0, 0.05, 0]), g = group(glow, mesh(cyl(0.5, 0.66, 0.5, 8), '#4a5a86', [0, 0.25, 0]), mesh(cyl(0.58, 0.5, 0.14, 8), '#ffd35c', [0, 0.55, 0]), top); g.top = top; g.glow = glow; return g; }
/** Aspas que giran sobre un eje. */
export const blades = len => group(mesh(chip(len * 2 + 0.4, 0.5, 0.46, 0.1), '#e5563f', [0, 0.62, 0]), [-1, 1].map(s => mesh(chip(0.55, 0.56, 0.54, 0.1), '#ffe2b0', [s * (len - 0.05), 0.62, 0])), mesh(cyl(0.4, 0.48, 1, 10), '#39274d', [0, 0.5, 0]), mesh(ball(0.3, 1), '#ffd35c', [0, 1.05, 0]));
/** Rampa de impulso con tres flechas hacia arriba de la mesa. */
export function pad() { const marks = [0, 1, 2].map(i => at(group([-1, 1].map(s => mesh(chip(0.62, 0.1, 0.24, 0.03), '#ffe14d', [s * 0.22, 0, 0.1], [0, s * 0.7, 0]))), [0, 0.15, 0.52 - i * 0.5])), g = group(mesh(chip(1.7, 0.12, 2, 0.05), '#2f3f8f', [0, 0.05, 0]), marks); g.marks = marks; return g; }
export function gate() { const swirl = group([0, 1, 2, 3].map(i => at(group(mesh(chip(0.62, 0.07, 0.24, 0.03), i % 2 ? '#7df0ff' : '#d6b8ff', [0.42, 0, 0], [0, 0.5, 0])), [0, 0.13, 0], [0, (i * Math.PI) / 2, 0]))), g = group(mesh(cyl(1.02, 1.08, 0.12, 18), '#ffffff', [0, 0.05, 0]), mesh(cyl(0.88, 0.88, 0.05, 18), '#5a2fb0', [0, 0.11, 0]), swirl); g.swirl = swirl; return g; }

const rack = () => group([[0, 0, 7], [-0.66, -1.14, 0], [0.66, -1.14, 2]].map(([x, y, i], k) => at(group(poolBall(0.66, TONES[i], k === 2, i === 7)), [x, y, k ? 0.3 : 0], [0.5, 0.5 - k * 0.5, 0.35])));
const stick = s => at(taco(), [0, 0, 0], [0, 0, 0], s);
register({
  billar: rack, limo: () => group(at(slime(1, undefined, true), [0, -1, 0])), cofre: () => group(at(chest(2.2), [-1.1, -0.4, 0])), barril: () => group(at(keg(), [0, -0.9, 0], [], 1.4)), tacos: () => group([-1, 1].map(s => at(group(at(stick(0.36), [0, -1.35, 0], [-Math.PI / 2, 0, 0])), [0, 0, s * 0.1], [0, 0, s * 0.6]))),
  'card-pool': () => group(at(group(at(stick(0.4), [0, -1.48, 0], [-Math.PI / 2, 0, 0])), [1.1, -0.15, 0.75], [0.12, 0, -0.38]), at(build('avatar:panda'), [-0.3, 0.75, -0.3], [0.05, 0.2, 0], 0.98), at(rack(), [0.25, -0.9, 0.9], [0, 0, 0], 0.74), at(group(poolBall(0.5, '#ffffff')), [-1.05, -1.72, 1.3])),
  'card-pinball': () => group(at(build('avatar:mago'), [0, 0.75, 0.2], [0.1, 0.25, 0.14], 0.86), at(slime(0.72), [1.25, 0.55, -0.7], [0.1, -0.4, 0]), at(chest(1.35), [-1.75, -1.5, 0.7], [0.35, 0, 0.22], 0.95), at(chest(1.35), [1.75, -1.5, 0.7], [0.35, 0, Math.PI - 0.22], 0.95), at(gem(), [-1.45, 0.95, 0.3], [0, 0.3, 0.2], 1)),
});
const FELT = '#1f8f63', CAVE = '#6b3fa0', GOLD = '#ffc02e';
registerMedals({
  bolas30: () => medal(FELT, '#d4f5df', rack(), 0.64), billar1: () => medal('#14305c', '#ffe08a', group(poolBall(1.05, TONES[7], false, true)), 0.62, [0.3, 0.6, 0.2]), limpia: () => medal('#b5275a', '#ffe3ec', build('tacos'), 0.72), pool10: () => medal(GOLD, FELT, group(at(rack(), [0, -0.5, 0], [], 0.8), at(crown(), [0, 0.95, 0], [], 0.6)), 0.74),
  limos50: () => medal(CAVE, '#d8fff8', at(group(slime(1)), [0, -0.8, 0]), 0.68), limos300: () => medal('#1d6f7a', '#ffe08a', build('limo'), 0.68), intacto: () => medal('#d0354e', '#ffe9ee', build('corazon'), 0.64), pinball10: () => medal(GOLD, CAVE, group(at(chest(1.9), [-0.95, -0.5, 0]), at(gem(), [0, 1.05, 0], [0, 0.4, 0], 1.25)), 0.74, [0.2, -0.4, 0]),
});
