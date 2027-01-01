// Modelos 3D de los juegos infantiles: objetos, piezas para las series, tarjetas y medallas.
import * as T from '../vendor/three-2.js';
import { kit, build, register, registerMedals, medal } from './models.js';
import './pics.js';
const { mesh, group, at, ball, cyl, cone, box, slab, chip, ring, INK, R, starPts, decal } = kit;

const RED = '#ff4d3d', GOLD = '#ffc02e', GRN = '#3aa655', BLUE = '#3d6bd6', WOOD = '#a9683a', W = '#ffffff', PINK = '#ff86bd', ORG = '#ff8a3c', VIO = '#8b5cf6';
const tor = (r, t, a = Math.PI * 2, n = 12) => new T.TorusGeometry(r, t, 6, n, a);
const heart = Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * Math.PI * 2; return [0.062 * 16 * Math.sin(a) ** 3, 0.062 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; });
const wheel = (x, y, z, r = 0.3) => [mesh(cyl(r, r, 0.2, 10), INK, [x, y, z], [R, 0, 0]), mesh(cyl(r * 0.45, r * 0.45, 0.24, 8), '#cfd7e8', [x, y, z], [R, 0, 0])];
register({
  manzana: () => group([-1, 1].map(s => mesh(ball(0.72, 1), RED, [s * 0.24, -0.1, 0], [], [0.95, 1.05, 1])), mesh(cyl(0.06, 0.08, 0.5, 5), WOOD, [0, 0.8, 0], [0, 0, -0.2]), mesh(ball(0.3, 1), GRN, [0.34, 0.88, 0], [0, 0, 0.5], [1.2, 0.45, 0.6])),
  casa: () => group(mesh(chip(1.8, 1.3, 1.4, 0.05), '#ffe9c2', [0, -0.45, 0]), mesh(slab([[-1.2, 0], [1.2, 0], [0, 1]], 1.6, 0.05), RED, [0, 0.22, 0]), mesh(chip(0.45, 0.8, 0.1, 0.04), WOOD, [-0.35, -0.7, 0.72]), mesh(chip(0.48, 0.45, 0.1, 0.04), '#7fd0ff', [0.45, -0.4, 0.72]), mesh(box(0.3, 0.7, 0.3), '#c9793a', [0.62, 0.95, -0.2])),
  arbol: () => group(mesh(cyl(0.2, 0.28, 1.1, 7), WOOD, [0, -0.85, 0]), mesh(ball(0.75, 1), GRN, [0, 0.35, 0]), mesh(ball(0.55, 1), '#46bb63', [-0.55, 0, 0.1]), mesh(ball(0.55, 1), '#46bb63', [0.55, 0.05, 0]), mesh(ball(0.5, 1), '#5ccf78', [0.1, 0.9, 0.05]), [[-0.5, 0.15, 0.58], [0.35, 0.5, 0.65], [0.6, -0.1, 0.5]].map(p => mesh(ball(0.12, 1), RED, p))),
  flor: () => group(mesh(cyl(0.07, 0.07, 1.5, 6), GRN, [0, -0.75, 0]), [-1, 1].map(s => mesh(ball(0.35, 1), '#46bb63', [s * 0.35, -0.9, 0], [0, 0, s * 0.6], [1.2, 0.4, 0.5])), Array.from({ length: 6 }, (_, i) => { const a = (i * Math.PI) / 3; return mesh(ball(0.34, 1), PINK, [Math.cos(a) * 0.5, 0.45 + Math.sin(a) * 0.5, 0], [], [1, 1, 0.5]); }), mesh(ball(0.32, 1), GOLD, [0, 0.45, 0.12])),
  llave: () => group(mesh(tor(0.42, 0.15), GOLD, [0, 0.75, 0]), mesh(chip(0.24, 1.5, 0.22, 0.04), GOLD, [0, -0.4, 0]), mesh(chip(0.42, 0.2, 0.2, 0.04), GOLD, [0.28, -0.98, 0]), mesh(chip(0.32, 0.18, 0.2, 0.04), GOLD, [0.24, -0.65, 0])),
  helado: () => group(mesh(cone(0.55, 1.4, 9), '#e0a45c', [0, -0.7, 0], [Math.PI, 0, 0]), mesh(ball(0.58, 1), PINK, [0, 0.2, 0]), mesh(ball(0.48, 1), '#fff1dc', [0, 0.75, 0]), mesh(ball(0.15, 1), RED, [0, 1.28, 0])),
  globo: () => group(mesh(ball(0.85, 2), RED, [0, 0.45, 0], [], [0.95, 1.12, 0.95]), mesh(cone(0.16, 0.2, 6), RED, [0, -0.55, 0]), [0, 1, 2].map(i => mesh(cyl(0.025, 0.025, 0.42, 4), '#5a6684', [i % 2 ? 0.04 : -0.04, -0.82 - i * 0.36, 0], [0, 0, i % 2 ? 0.25 : -0.25]))),
  tren: () => group(mesh(chip(0.9, 1.2, 0.95, 0.06), RED, [-0.65, 0.05, 0]), mesh(chip(1.15, 0.16, 1.15, 0.05), BLUE, [-0.65, 0.72, 0]), mesh(chip(0.5, 0.45, 1, 0.04), '#bfe6ff', [-0.62, 0.28, 0]), mesh(cyl(0.42, 0.42, 1.2, 10), BLUE, [0.4, -0.12, 0], [0, 0, R]), mesh(cyl(0.2, 0.14, 0.5, 8), INK, [0.65, 0.5, 0]), mesh(cyl(0.18, 0.18, 0.08, 8), GOLD, [1.04, -0.12, 0], [0, 0, R]), mesh(box(2.1, 0.16, 0.8), '#5a6684', [-0.05, -0.6, 0]), [-0.75, -0.05, 0.65].map(x => [wheel(x, -0.72, 0.48), wheel(x, -0.72, -0.48)])),
  zanahoria: () => group(mesh(cone(0.45, 1.9, 9), ORG, [0, -0.4, 0], [Math.PI, 0, 0]), [-0.35, 0, 0.35].map(a => mesh(cone(0.14, 0.85, 5), GRN, [-a * 0.8, 0.88, 0], [0, 0, a]))),
  regalo: () => group(mesh(chip(1.6, 1.2, 1.6, 0.06), VIO, [0, -0.35, 0]), mesh(chip(1.8, 0.36, 1.8, 0.06), VIO, [0, 0.4, 0]), mesh(box(0.3, 1.62, 1.86), GOLD, [0, -0.15, 0]), mesh(box(1.86, 1.62, 0.3), GOLD, [0, -0.15, 0]), [-1, 1].map(s => mesh(tor(0.28, 0.1), GOLD, [s * 0.3, 0.86, 0], [0, 0, s * 0.4], [1.2, 0.8, 1]))),
  vela: () => group(mesh(cyl(0.38, 0.38, 1.3, 10), '#ffb0c8', [0, -0.35, 0]), mesh(cyl(0.75, 0.62, 0.2, 10), GOLD, [0, -1.05, 0]), mesh(cyl(0.03, 0.03, 0.25, 4), INK, [0, 0.4, 0]), mesh(ball(0.2, 1), ORG, [0, 0.65, 0]), mesh(cone(0.18, 0.5, 7), GOLD, [0, 0.92, 0])),
  sombrero: () => group(mesh(cyl(1.25, 1.25, 0.14, 16), '#2b3354', [0, -0.6, 0]), mesh(cyl(0.78, 0.68, 1.3, 12), '#2b3354', [0, 0.05, 0]), mesh(cyl(0.72, 0.71, 0.28, 12), RED, [0, -0.38, 0], [], 1.02)),
  taza: () => group(mesh(cyl(0.7, 0.58, 1.2, 12), '#59d6c0', [-0.15, 0, 0]), mesh(cyl(0.6, 0.6, 0.05, 12), '#7a4a2a', [-0.15, 0.59, 0]), mesh(tor(0.34, 0.1), '#59d6c0', [0.62, 0, 0])),
  queso: () => group(mesh(slab([[-1.1, -0.5], [1.1, -0.5], [1.1, 0.05], [-1.1, 0.65]], 0.9, 0.04), GOLD), [[-0.4, 0.1, 0.17], [0.3, -0.15, 0.2], [0.75, -0.3, 0.11], [-0.75, -0.2, 0.13]].map(([x, y, r]) => mesh(cyl(r, r, 0.06, 9), '#e09a10', [x, y, 0.5], [R, 0, 0]))),
});
/* piezas para las series: forma y color */
const SHAPES = {
  bola: c => mesh(ball(1, 2), c), cubo: c => mesh(chip(1.5, 1.5, 1.5, 0.12), c, [], [0.35, 0.6, 0]), cono: c => mesh(cone(0.95, 1.7, 14), c), estrella: c => mesh(slab(starPts(), 0.3, 0.12), c), corazon: c => mesh(slab(heart, 0.35, 0.1), c), aro: c => mesh(tor(0.72, 0.28), c),
};
const COLORS = { rojo: RED, azul: '#2f6bff', amarillo: GOLD, verde: '#2fbf5f', morado: VIO };
register(Object.fromEntries(Object.entries(SHAPES).flatMap(([s, f]) => Object.entries(COLORS).map(([c, v]) => [`pieza-${s}-${c}`, () => group(f(v))]))));

/** Horca de madera con un muñeco de trapo que aparece por piezas: cabeza, cuerpo, brazos y piernas. */
export function gallows() {
  const wood = (w, h, x, y, a = 0) => mesh(chip(w, h, 0.34, 0.05), WOOD, [x, y, 0], [0, 0, a]), X = 0.62, limb = (x, y, a, c, end, r) => at(group(mesh(cyl(0.11, 0.11, 0.8, 7), c, [0, -0.4, 0]), mesh(ball(r, 1), end, [0, -0.84, 0.04])), [x, y, 0], [0, 0, a]);
  const face = [-1, 1].map(s => mesh(ball(0.075, 1), INK, [s * 0.17, 0.05, 0.42])), happy = mesh(tor(0.14, 0.03, Math.PI, 8), INK, [0, -0.1, 0.42], [0, 0, Math.PI]), sad = mesh(tor(0.1, 0.026, Math.PI, 8), INK, [0, -0.27, 0.38]), ouch = mesh(tor(0.08, 0.03), INK, [0, -0.17, 0.42]);
  const head = at(group(mesh(ball(0.46, 2), '#ffe0b8'), face, happy, sad, ouch, [-1, 1].map(s => mesh(ball(0.09, 1), '#ff9b8a', [s * 0.29, -0.08, 0.34])), [-0.24, 0, 0.24].map((x, i) => mesh(cone(0.1, 0.3, 5), ORG, [x, 0.44 - Math.abs(x) * 0.3, 0.02], [0, 0, -x * 1.6 + (i - 1) * 0.1]))), [0, -0.5, 0]);
  const trunk = group(mesh(cyl(0.26, 0.4, 0.95, 9), BLUE, [0, -1.42, 0]), [-1.22, -1.5].map(y => mesh(ball(0.06, 1), GOLD, [0, y, 0.34])));
  const parts = [head, trunk, limb(-0.26, -1.08, -0.75, BLUE, '#ffe0b8', 0.14), limb(0.26, -1.08, 0.75, BLUE, '#ffe0b8', 0.14), limb(-0.18, -1.82, -0.16, '#2b3354', RED, 0.18), limb(0.18, -1.82, 0.16, '#2b3354', RED, 0.18)];
  const hang = at(group(mesh(cyl(0.035, 0.035, 0.5, 5), '#f3e3c8', [0, 0.02, 0]), parts), [X, 1.35, 0]);
  const group3 = group(mesh(chip(2.6, 0.26, 1.1, 0.06), WOOD, [-0.1, -1.7, 0]), wood(0.3, 3.5, -0.9, 0.05), wood(2.1, 0.28, -0.05, 1.7), wood(0.22, 0.95, -0.56, 1.32, -0.8), mesh(ball(0.45, 1), GRN, [-1.2, -1.45, 0.35], [], [1, 0.6, 0.8]), hang);
  const mood = n => { happy.visible = n < 3; sad.visible = n >= 3 && n < 6; ouch.visible = n >= 6; }; mood(0);
  return { group: group3, parts, mood, swing(t, joy = 0) { hang.rotation.z = Math.sin(t * 1.7) * 0.07 + Math.sin(t * 16) * joy * 0.12; } };
}

/* tarjetas de los juegos */
const shadowOf = g => { g.traverse(m => { if (m.isMesh) m.material = new T.MeshBasicMaterial({ color: '#0d0f33' }); }); return g; };
const block = (l, c) => group(mesh(chip(1.1, 1.1, 1.1, 0.1), c), decal(l, 1, [0, 0, 0.57], [0, 0, 0], { size: 0.8, font: 900 }));
const card = (c, art) => group(mesh(chip(1.35, 1.85, 0.16, 0.08), W), mesh(chip(1.12, 1.6, 0.08, 0.05), c, [0, 0, 0.09]), art);
register({
  'card-memory': () => group(at(card('#ffd35c', at(build('pieza-corazon-rojo'), [0, 0, 0.3], [], 0.42)), [-0.62, 0.35, 0], [0.05, 0.25, 0.16]), at(card('#59d6c0', at(build('pieza-corazon-rojo'), [0, 0, 0.3], [], 0.42)), [0.62, -0.3, 0.3], [0.05, -0.25, -0.12])),
  'card-count': () => group([-1.15, 1.15].map(x => mesh(chip(0.2, 2.5, 0.4, 0.05), WOOD, [x, 0, 0])), [1.2, -1.2].map(y => mesh(chip(2.6, 0.2, 0.5, 0.05), WOOD, [0, y, 0])),
    [[0.75, 3, RED], [0.25, 5, GOLD], [-0.25, 2, GRN], [-0.75, 4, BLUE]].map(([y, n, c]) => [mesh(cyl(0.035, 0.035, 2.2, 5), '#cfd7e8', [0, y, 0], [0, 0, R]), Array.from({ length: n }, (_, i) => mesh(ball(0.2, 1), c, [-0.84 + i * 0.4, y, 0]))])),
  'card-shadow': () => group(at(shadowOf(build('avatar:gato')), [0.6, 0.25, -0.9], [0, -0.1, 0], 1.15), at(build('avatar:gato'), [-0.4, -0.15, 0.4], [0, 0.2, 0], 0.95)),
  'card-series': () => group([['bola-rojo', -0.75, 0.95], ['cubo-azul', 0.55, 0.75], ['bola-rojo', -0.65, -0.35], ['cubo-azul', 0.65, -0.55]].map(([k, x, y]) => at(build('pieza-' + k), [x, y, 0], [], 0.5)), at(build('pieza-estrella-amarillo'), [-0.05, -1.35, 0.4], [], 0.45)),
  'card-soup': () => { const t = 'SOLAPEUNAMRI', on = [0, 1, 2]; return group(mesh(chip(2.75, 3.45, 0.3, 0.12), '#2f6b1f', [0, 0, -0.2]), [...t].map((l, i) => { const x = (i % 3) * 0.84 - 0.84, y = 1.26 - Math.floor(i / 3) * 0.84, h = on.includes(i); return [mesh(chip(0.76, 0.76, h ? 0.5 : 0.26, 0.08), h ? GOLD : '#fffdf2', [x, y, h ? 0.1 : 0]), decal(l, 0.6, [x, y, h ? 0.36 : 0.14], [0, 0, 0], { size: 0.84, font: 900, fg: INK })]; }),
    at(group(mesh(tor(0.62, 0.13, Math.PI * 2, 16), RED), mesh(cyl(0.13, 0.17, 1, 8), WOOD, [0, -1.15, 0])), [0.5, -0.55, 0.75], [0, 0, 0.7])); },
  'card-cross': () => group([['G', -1, 1], ['A', 0, 1], ['T', 1, 1], ['O', 2, 1], ['Z', 0, 2], ['U', 0, 0], ['L', 0, -1], ['U', 1, -1], ['N', 2, -1], ['A', 3, -1]].map(([l, x, y], i) => { const X = (x - 1) * 0.72, Y = (y - 0.5) * 0.72, c = x === 0 ? GOLD : y === 1 ? '#7ad0ff' : PINK; return [mesh(chip(0.68, 0.68, 0.42, 0.08), c, [X, Y, 0]), decal(l, 0.56, [X, Y, 0.23], [0, 0, 0], { size: 0.84, font: 900, fg: INK })]; }), at(build('pencil'), [0.95, 0.95, 0.5], [0, 0, 0.5], 0.5)),
  'card-words': () => { const g = gallows(); at(g.group, [0, 0, 0], [0.05, -0.15, 0]); return group(g.group); },
});
registerMedals({
  memoria: () => medal('#6b3fd4', '#e3d8ff', build('card-memory'), 0.72, [0, 0, 0]), contar: () => medal('#c9501a', '#ffe3c9', build('manzana'), 0.62), sombra: () => medal('#2b2f77', '#cdd2ff', build('avatar:gato'), 0.68, [0, 0.2, 0]),
  serie: () => medal('#067f86', '#c9f5f2', build('pieza-estrella-amarillo'), 0.62), sopa: () => medal('#3f7d1f', '#e6f7c4', build('card-soup'), 0.7, [0, 0, 0]), cruci: () => medal('#8a4b12', '#ffe9c4', build('card-cross'), 0.72, [0, 0, 0]), letras: () => medal('#c9327a', '#ffd9ea', block('A', RED), 0.58, [0.2, -0.4, 0]),
});
