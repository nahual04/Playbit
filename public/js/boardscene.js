// Sabelotodo en 3D: el tablero con su paisaje, la vía, las casillas, las señales, los trenes, el dado y las fichas.
import * as T from '../vendor/three-2.js';
import { kit, build, register, registerMedals, medal } from './models.js';
import { spawn, bake } from './cars.js';
import { cloud } from './aircraft.js';
import { ICONS } from './icons.js';
import { rng } from './core.js';
import { THEMES, makeTrack, places } from './board.js';
const { mesh, group, at, ball, cyl, cone, box, slab, chip, decal, R } = kit;

export const TOP = 0.32; // altura de las casillas sobre el tablero
export const COLORS = ['#2f7cff', '#ff4055', '#1fb56d', '#ffb514', '#a24dff', '#ff7ccf'];
const GO = '#17914d', BACK = '#d92b32';

/* ---------- trenes ---------- */
const wheel = (x, z, r) => [mesh(cyl(r, r, 0.14, 14), '#c8372d', [x, r, z], [R, 0, 0]), mesh(cyl(r * 0.4, r * 0.4, 0.2, 8), '#f4c542', [x, r, z], [R, 0, 0])];
const steam = () => group([-1, 1].map(s => [wheel(-0.9, s * 0.62, 0.42), wheel(0.05, s * 0.62, 0.42), wheel(0.95, s * 0.62, 0.3), mesh(box(1.5, 0.1, 0.08), '#dfe5ef', [-0.35, 0.42, s * 0.74])]),
  mesh(chip(3.2, 0.24, 1.2, 0.05), '#20242f', [-0.1, 0.72, 0]), mesh(cyl(0.52, 0.52, 2, 12), '#2b3040', [0.45, 1.3, 0], [0, 0, R]), [-0.3, 0.5, 1.2].map(x => mesh(cyl(0.55, 0.55, 0.1, 12), '#f4c542', [x, 1.3, 0], [0, 0, R])), mesh(cyl(0.46, 0.46, 0.12, 12), '#c8372d', [1.5, 1.3, 0], [0, 0, R]),
  mesh(cyl(0.2, 0.16, 0.8, 8), '#20242f', [1.1, 2.1, 0]), mesh(cyl(0.32, 0.2, 0.25, 8), '#c8372d', [1.1, 2.55, 0]), mesh(ball(0.26, 1), '#f4c542', [0.3, 1.85, 0]),
  mesh(chip(1.1, 1.5, 1.3, 0.06), '#c8372d', [-1.1, 1.5, 0]), mesh(chip(1.5, 0.16, 1.6, 0.05), '#20242f', [-1.1, 2.32, 0]), [-1, 1].map(s => mesh(chip(0.6, 0.55, 0.06, 0.04), '#bfe6ff', [-1.1, 1.75, s * 0.66])),
  mesh(slab([[0, 0], [0.55, 0], [0, 0.55]], 1.1, 0.02), '#c8372d', [1.5, 0.14, 0]), mesh(ball(0.15, 1), '#fff3b8', [1.6, 1.75, 0]));
const bullet = () => { // morro hacia -x: espera al ganador
  const side = [[-3, 0.35], [2.6, 0.35], [2.6, 1.9], [-1.1, 1.9], [-2.2, 1.35], [-3.1, 0.7]];
  return group(mesh(slab(side, 1.35, 0.08), '#ffffff'), mesh(box(5.4, 0.22, 1.56), '#1f6bff', [-0.1, 0.78, 0]), mesh(slab([[-2.15, 1.36], [-1.2, 1.84], [-0.7, 1.84], [-0.7, 1.4]], 1.55, 0.01), '#1b2745'), [0, 0.9, 1.8].map(x => mesh(box(0.6, 0.42, 1.54), '#1b2745', [x, 1.42, 0])), mesh(box(5.4, 0.3, 1.1), '#5b6580', [-0.1, 0.2, 0]));
};
const arch = () => group([-1, 1].map(s => mesh(cyl(0.13, 0.16, 3.1, 8), '#f4c542', [0, 1.55, s * 1.6])), mesh(chip(0.24, 0.95, 3.9, 0.08), '#d92b32', [0, 3.2, 0]), Array.from({ length: 16 }, (_, i) => mesh(box(0.27, 0.3, 0.44), (i + (i >> 3)) % 2 ? '#ffffff' : '#1b2745', [0, 3.35 - (i >> 3) * 0.3, (i % 8 - 3.5) * 0.44])), [-1, 1].map(s => mesh(ball(0.24, 1), '#f4c542', [0, 3.2, s * 1.98])));
const station = () => group(mesh(chip(3.6, 0.3, 1.8, 0.05), '#d9cfc0', [0, 0.15, 0]), mesh(chip(2.8, 1.5, 1.2, 0.05), '#f6e2bd', [0, 1.05, 0]), mesh(slab([[-1.8, 0], [1.8, 0], [1.2, 0.8], [-1.2, 0.8]], 1.7, 0.03), '#c8553a', [0, 1.8, 0]), mesh(chip(0.6, 1, 0.1, 0.03), '#7a4a2a', [0, 0.8, 0.6]), [-0.95, 0.95].map(x => mesh(chip(0.55, 0.6, 0.1, 0.03), '#9fdcff', [x, 1.15, 0.6])), mesh(cyl(0.34, 0.34, 0.12, 14), '#ffffff', [0, 2.25, 0.9], [R, 0, 0]), mesh(box(0.05, 0.24, 0.04), '#1b2745', [0, 2.33, 0.98]), mesh(box(0.18, 0.05, 0.04), '#1b2745', [0.07, 2.25, 0.98]));
const balloon = () => group(mesh(ball(1, 2), '#ffb42e', [0, 1.7, 0], [], [1, 1.12, 1]), Array.from({ length: 4 }, (_, i) => mesh(new T.TorusGeometry(1.01, 0.07, 5, 20), '#e6402f', [0, 1.7, 0], [0, (i * Math.PI) / 4, 0], [1, 1.12, 1])), mesh(chip(0.5, 0.4, 0.5, 0.06), '#8a5a2f', [0, 0, 0]), [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => mesh(cyl(0.02, 0.02, 0.7, 4), '#5b3b1e', [x * 0.24, 0.45, z * 0.24])));
const tree = i => (i % 3 ? group(mesh(cyl(0.12, 0.16, 0.6, 6), '#8a5a35', [0, 0.3, 0]), mesh(cone(0.6, 1.1, 7), '#2f9a50', [0, 1.05, 0]), mesh(cone(0.44, 0.9, 7), '#43b566', [0, 1.6, 0])) : group(mesh(cyl(0.12, 0.16, 0.7, 6), '#8a5a35', [0, 0.35, 0]), mesh(ball(0.62, 1), '#52b848', [0, 1.15, 0]), mesh(ball(0.4, 1), '#6ccb58', [0.35, 1.45, 0.1])));
const palm = () => group(mesh(cyl(0.1, 0.16, 1.6, 6), '#a97a48', [0, 0.8, 0], [0, 0, 0.08]), Array.from({ length: 6 }, (_, i) => mesh(slab([[0, 0], [0.55, 0.16], [1.05, -0.18], [0.5, -0.06]], 0.2, 0.02), '#2fa35a', [-0.06, 1.6, 0], [0, (i * Math.PI) / 3, 0])));

/* ---------- dado ---------- */
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [-1, 1], [1, -1], [1, 1]], 5: [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
/** Giro que deja cada número arriba. */
export const FACE = { 1: [0, 0], 6: [Math.PI, 0], 2: [-R, 0], 5: [R, 0], 3: [0, R], 4: [0, -R] };
const cube = () => group(mesh(chip(1.7, 1.7, 1.7, 0.2), '#ffffff'), [1, 2, 3, 4, 5, 6].map(v => { const [x, z] = FACE[v], g = group(PIPS[v].map(([a, b]) => mesh(cyl(v === 1 ? 0.27 : 0.17, v === 1 ? 0.27 : 0.17, 0.06, 12), v === 1 ? '#d92b32' : '#1b2745', [a * 0.45, 0.86, b * 0.45]))), w = new T.Group(); g.rotation.set(-x, 0, 0); if (z) g.rotation.set(0, 0, -z); w.add(g); return w; }));
export function makeDie() {
  const d = spawn('expreso:dado', cube), g = new T.Group(); g.add(d); d.children[0].renderOrder = 9; d.children[0].receiveShadow = false; d.children[0].onBeforeRender = gl => gl.clearDepth(); // siempre a la vista, aunque caiga detrás de algo
  g.die = d; g.visible = false; return g;
}

/* ---------- fichas ---------- */
export function makeToken(key, i) {
  const g = new T.Group(), body = new T.Group(), av = spawn(key, () => build(key)); av.scale.setScalar(0.78); av.position.y = 0.14 + 1.5 * 0.78; body.add(av);
  const base = spawn('expreso:base' + i, () => group(mesh(cyl(0.8, 0.88, 0.16, 20), COLORS[i], [0, 0.08, 0]), mesh(cyl(0.64, 0.64, 0.05, 20), '#ffffff', [0, 0.17, 0])));
  const halo = new T.Mesh(new T.TorusGeometry(1.06, 0.09, 6, 28), new T.MeshBasicMaterial({ color: COLORS[i], transparent: true })); halo.rotation.x = R; halo.position.y = 0.08; halo.visible = false;
  g.add(base, body, halo); return Object.assign(g, { body, halo });
}

/* ---------- tablero ---------- */
const HW = 21, HH = 14.5; // medio ancho y medio fondo
export const HALF = [HW + 0.8, HH + 0.8];
/** Cada mapa: color del suelo, del fondo y del marco, dibujo del suelo, monumentos [modelo, tamaño, x, z, separación extra] y adornos sueltos. En «mundo» el paisaje está puesto a mano. */
export const LANDS = {
  mundo: { base: '#86cf62', sky: '#57b6e8', frame: ['#9a5b32', '#7a4526'], tones: ['#93d86d', '#7ac658'], paint: ({ blob }) => {
  blob(-16, -13, 13.6, 5.6, '#f3dc9a', 22); blob(-16, -13.6, 12.8, 5.2, '#66cdf0', 22); blob(-16.4, -14.4, 11.4, 4.6, '#3aa9e4', 22); // mar
    blob(-10.6, 1.4, 4.4, 4, '#f0cf86', 18); blob(-10.4, 1.6, 3.4, 3, '#f7dc9c', 18); // desierto
    blob(18.2, -2.6, 4.2, 5, '#e9f4fb', 18); blob(18.4, -2.6, 3.2, 3.9, '#ffffff', 18); // nieve
    blob(8.2, 2.3, 2.1, 1.3, '#66cdf0', 16); blob(8.2, 2.3, 1.6, 0.95, '#3aa9e4', 16); // lago
    blob(18.4, 11.6, 4.6, 4.2, '#c9c4d6', 14); // plaza
  } },
  playa: { base: '#3aa9e4', sky: '#8fdcf2', frame: ['#e9c98b', '#c99f5d'], tones: ['#45b2ea', '#329fdb'], paint: ({ blob, along }) => { along(10.6, '#66cdf0'); along(8.4, '#f0cf86'); along(7, '#f9e3a8'); blob(-4, -10.9, 2.4, 1.4, '#f9e3a8'); },
    sights: [['faro', 4, 19, 12.4], ['carabela', 4.2, 17.4, -2, 1.4], ['barco', 3.4, -18.4, 3.6, 1.4], ['castillo', 2.8, 4, 2.9], ['barco', 2.6, 2, -9.4, 1.4], ['olas', 2.6, -1, -11.6, 1.2], ['helado', 2.2, -9.6, 4.6]], bits: ['palma', 'palma', 'sombrilla', 'roca'], count: 26, max: 3.5 },
  desierto: { base: '#f2d08a', sky: '#ffc27a', frame: ['#a8623a', '#7d4427'], tones: ['#f7dc9f', '#e9bf70'], paint: ({ blob }) => { blob(-10.4, 4, 3.1, 2.5, '#8fcf6a', 18); blob(-10.4, 4, 2, 1.5, '#3aa9e4', 18); blob(17, 5, 4.6, 3, '#e3b261', 18); blob(1, -11, 6, 2.4, '#e3b261', 18); },
    sights: [['piramide', 5.4, 0, -8.6], ['templo', 4, 18, 4.6], ['piramide', 4.2, -1, 7.2], ['dunas', 3, -16.6, -4.2], ['globo', 3.4, 10.6, -5.6], ['avatar:cactus', 2.4, 10, 5.8]], bits: ['cactus', 'cactus', 'rocaroja'], count: 30 },
  nieve: { base: '#eaf4fb', sky: '#a9d4f5', frame: ['#6b7f9c', '#4c5e79'], tones: ['#ffffff', '#d9e9f5'], paint: ({ blob }) => { blob(10.6, -1.6, 3.2, 4.2, '#bfe0f4', 18); blob(10.6, -1.6, 2.4, 3.3, '#8fcdf0', 18); },
    sights: [['pico', 6, -17, -8.6], ['pico', 4.4, 19, -10], ['castillo', 4, -17.4, 8.6], ['avatar:pingu', 2.3, 10.4, -3.4], ['avatar:pingu', 1.9, 12, 0.4], ['pico', 4.2, -0.2, -11], ['muneco', 2.4, 0.4, 4.4]], bits: ['pinonevado', 'pinonevado', 'pinonevado', 'hielo'], count: 42 },
  ciudad: { base: '#b4bcc9', sky: '#8ec5f0', frame: ['#4a5570', '#333c52'], tones: ['#bcc4d0', '#adb5c3'], paint: ({ blob, street }) => { blob(9, -1, 3, 3.6, '#86cf62', 16); blob(-11, 5, 3.4, 2.6, '#86cf62', 16); blob(-2, -5, 3, 2.8, '#86cf62', 16); for (const w of LANDS.ciudad.ways) street(w); }, ways: [[[-21, -4], [-9.6, -4]], [[-12.4, -14.5], [-12.4, -2]], [[17.6, -5], [17.6, 7]], [[-21, 13], [21, 13]]],
    sights: [['catedral', 4.4, -2, -5], ['coche:taxi', 1.9, 6, 13, -9], ['coche:bus', 2.6, -3, 13, -9], ['coche:policia', 1.9, -16, -4, -9], ['coche:sedan', 1.9, 17.6, 2, -9], ['molino', 2.6, -11, 5], ['edificio:3', 5, -17, -9.4], ['edificio:1', 5.4, 18.6, -3], ['edificio:2', 4.6, -8.4, -12], ['edificio:0', 4.4, 6.8, -10.6], ['edificio:4', 4, 18.4, 5.6]], bits: ['edificio', 'arbol', 'arbol', 'farola'], count: 34 },
  espacio: { base: '#7a74a8', sky: '#1a1842', frame: ['#39357a', '#262354'], tones: ['#847eb2', '#6f699c'], paint: ({ blob, r }) => { for (let i = 0; i < 26; i++) { const x = r() * 40 - 20, z = r() * 27 - 13.5, s = 0.5 + r() * 1.3; blob(x, z, s, s * 0.8, '#8f89bd', 12); blob(x + 0.1, z + 0.08, s * 0.75, s * 0.58, '#5d5789', 12); } },
    sights: [['rocket', 4.8, -18.6, 5], ['sistema', 3.4, 18.8, -11], ['planetaRojo', 2.8, 19, 10.4], ['avatar:astro', 2.3, 7.4, 1.6], ['telescopio', 2.5, -12.6, 0.6], ['avatar:robot', 2.2, -18.6, -11], ['luna', 2.4, 0, -2.4], ['estacionluna', 3, 2, 13]], bits: ['roca', 'cristal', 'cristal', 'antena'], count: 34 },
  selva: { base: '#4f9f45', sky: '#7fd3b4', frame: ['#6b4a2a', '#4d341c'], tones: ['#5aac4d', '#45923d'], paint: ({ blob, river }) => { river(LANDS.selva.ways[0]); blob(-10, 0.6, 3, 2.2, '#8a7a55', 16); }, ways: [[[21, 1.2], [14, 0.6], [8, 1.6], [3, -0.4], [-3, 1.6], [-3, 7], [-9, 7.4], [-21, 7.6]]],
    sights: [['volcan', 5, 3.4, -6.6], ['escalonada', 4, -10.6, 0.4], ['avatar:dino', 2.6, 10.6, 7.6], ['torii', 2.4, -18.8, -6.6], ['panda', 2.2, 18.8, 0.6], ['rana', 2, -2.2, 5.6], ['avatar:dragon', 2.4, 8, -6.2]], bits: ['palma', 'palma', 'selvatico', 'selvatico', 'helecho'], count: 52 },
};
function ground(L, track) {
  const c = document.createElement('canvas'); c.width = 1536; c.height = 1060; const x = c.getContext('2d', { willReadFrequently: true }), k = c.width / (HW * 2), r = rng('suelo');
  const blob = (px, pz, a, b, col, n = 14) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2, w = 1 + Math.sin(i * 2.4 + px) * 0.07, X = (px + HW + Math.cos(t) * a * w) * k, Y = (pz + HH + Math.sin(t) * b * w) * k; i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.fill(); };
  x.fillStyle = L.base; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 46; i++) blob(r() * 42 - 21, r() * 29 - 14.5, 1 + r() * 2.4, 0.7 + r() * 1.4, L.tones[i % 2 ? 0 : 1]);
  const line = (pts, w, col, dash = []) => { x.strokeStyle = col; x.lineWidth = w * k; x.lineCap = dash.length ? 'butt' : 'round'; x.lineJoin = 'round'; x.setLineDash(dash.map(v => v * k)); x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo']((a + HW) * k, (b + HH) * k)); x.stroke(); x.setLineDash([]); };
  const bend = pts => { const o = [pts[0]]; for (let i = 1; i < pts.length - 1; i++) for (let j = 0; j <= 10; j++) { const t = j / 10, [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], m = n => ((a[n] + b[n]) / 2) * (1 - t) ** 2 + 2 * b[n] * t * (1 - t) + ((b[n] + c[n]) / 2) * t * t; o.push([m(0), m(1)]); } return [...o, pts[pts.length - 1]]; };
  L.paint({ blob, r, along: (w, col) => line([-6, ...Array.from({ length: 160 }, (_, i) => (track.L * i) / 159), track.L + 7].map(s => { const a = track.at(s), e = s < 0 ? s : Math.max(0, s - track.L); return [a.x + a.dx * e, a.z + a.dz * e]; }), w, col),
    street: p => { line(p, 2.3, '#e8ebf0'); line(p, 1.9, '#565f73'); line(p, 0.12, '#ffd35c', [0.8, 0.6]); }, river: p => { const q = bend(p); line(q, 2.6, '#8a7a55'); line(q, 2, '#3aa9e4'); line(q, 0.9, '#66cdf0'); } });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const top = new T.Mesh(new T.PlaneGeometry(HW * 2, HH * 2), new T.MeshStandardMaterial({ map: t, roughness: 0.95 })); top.rotation.x = -R; top.receiveShadow = true;
  const wood = spawn('expreso:marco' + L.frame[0], () => group([-1, 1].map(s => [mesh(chip(HW * 2 + 1.6, 1.3, 0.8, 0.12), L.frame[0], [0, -0.35, s * (HH + 0.4)]), mesh(chip(0.8, 1.3, HH * 2, 0.12), L.frame[0], [s * (HW + 0.4), -0.35, 0])]), mesh(box(HW * 2, 0.5, HH * 2), L.frame[1], [0, -0.55, 0])));
  return group(top, wood);
}
// Paisaje: [modelo, x, z, tamaño]. Los que se repiten o molestarían a la vía van fuera de ella.
const SIGHTS = [['muro', -3, -13.1, 3.4], ['carabela', -14.6, -12.4, 3.4], ['barco', -19, -9.4, 2.6], ['piramide', -10.8, 0.6, 3.8], ['montana', 18.4, -3.4, 4.4], ['castillo', 18.2, 3.4, 3.6], ['molino', -18.8, 8.6, 3], ['torii', -1.4, -7, 2.2], ['rocket', 18.6, 11.4, 4.2], ['bici', 13.6, 12.8, 2.4], ['faro', -19.2, -5.2, 3.4], ['telescopio', -6, 13.1, 2.2], ['balon', 3, 13, 1.7]];
const WOODS = [[-19, 1], [-18.6, 3], [-19.4, 4.8], [-6, 3.8], [-4.8, 4.4], [-3.2, -2], [0, -1.2], [2.6, -1.4], [5, -3], [-1, 1], [3, 0.8], [13, 2.4], [13.2, 4], [12.6, 6.6], [8.4, 7.8], [-11, 8.6], [3.4, 7.4], [18.6, 7.4], [19.6, 0], [13.4, -6.4], [16, -6.4], [8.6, -13.2], [6.4, -12.6], [2.6, -12.8], [19.4, -13], [8, 13], [0.4, 13.2], [-9.4, 12.9], [-12.4, 13], [-8.4, -9.4], [-10, -9.6], [-18.4, -1.4]];
const PALMS = [[-13, 0.4], [-8.2, 2.6], [-12.6, 3], [-7, -10.6], [-6, -12.4]];
/** Coloca un modelo apoyado en el suelo, con el tamaño pedido. */
function stand(o, size) { const b = new T.Box3().setFromObject(o), s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()), k = size / Math.max(s.x, s.y, s.z), w = new T.Group(); o.position.set(-c.x * k, -b.min.y * k, -c.z * k); o.scale.multiplyScalar(k); w.add(o); return w; }

/* piezas de los demás mapas */
const WALLS = ['#f26b5b', '#ffc65c', '#5aa9f0', '#8d7be8', '#4cc3a5'];
const block = i => { const h = [2.2, 3.1, 2.6, 3.6, 1.9][i % 5], w = WALLS[i % 5]; return group(mesh(chip(1.5, h, 1.5, 0.06), w, [0, h / 2, 0]), mesh(chip(1.66, 0.18, 1.66, 0.05), '#f4f6fa', [0, h, 0]), Array.from({ length: Math.floor(h / 0.62) - 1 }, (_, k) => [[1.54, 0.26, 1.1], [1.1, 0.26, 1.54]].map(s => mesh(box(...s), '#d8f0ff', [0, 0.75 + k * 0.62, 0]))), i % 2 ? mesh(box(0.5, 0.35, 0.5), '#8b95a8', [0.3, h + 0.25, -0.2]) : mesh(cyl(0.3, 0.3, 0.4, 8), '#8b95a8', [-0.3, h + 0.28, 0.2])); };
const snowPine = () => group(mesh(cyl(0.12, 0.16, 0.5, 6), '#8a5a35', [0, 0.25, 0]), [[0.66, 0.9, 0.85], [0.52, 0.8, 1.35], [0.36, 0.7, 1.8]].map(([r, h, y]) => [mesh(cone(r, h, 7), '#2f7f5c', [0, y, 0]), mesh(cone(r * 0.72, h * 0.62, 7), '#ffffff', [0, y + h * 0.22, 0])]));
const BITS = {
  palma: palm, arbol: i => tree(i * 3), helecho: () => group(Array.from({ length: 7 }, (_, i) => mesh(slab([[0, 0], [0.4, 0.4], [0.85, 0.3], [0.45, 0.2]], 0.14, 0.02), i % 2 ? '#7bd15a' : '#3fa548', [0, 0.02, 0], [0, i * 0.9, 0]))),
  selvatico: i => group(mesh(cyl(0.14, 0.24, 1.3, 6), '#7a5230', [0, 0.65, 0]), mesh(ball(0.85, 1), i % 2 ? '#2f8a3c' : '#3c9c3f', [0, 1.7, 0], [], [1.1, 0.7, 1.1]), mesh(ball(0.55, 1), '#58b94c', [0.45, 2.05, 0.2], [], [1, 0.7, 1])),
  sombrilla: i => group(mesh(cyl(0.04, 0.04, 1.3, 6), '#ffffff', [0, 0.65, 0]), mesh(cone(0.85, 0.42, 8), ['#ff5a5f', '#2f7cf6', '#ffc02e'][i % 3], [0, 1.4, 0]), mesh(chip(0.5, 0.06, 1.1, 0.02), '#ffffff', [0.7, 0.08, 0])),
  roca: i => group(mesh(ball(0.5, 0), '#9aa3b2', [0, 0.25, 0], [i, i, 0], [1.1, 0.8, 1]), mesh(ball(0.28, 0), '#b4bcc9', [0.5, 0.14, 0.2], [0, i, 0])), rocaroja: i => group(mesh(ball(0.6, 0), '#c8753f', [0, 0.35, 0], [i, i, 0], [1, 1.2, 1]), mesh(ball(0.34, 0), '#dd9055', [0.55, 0.16, 0.2], [0, i, 0])),
  cactus: i => group(mesh(cyl(0.2, 0.22, 1.5, 8), '#3f9f57', [0, 0.75, 0]), mesh(ball(0.2, 1), '#3f9f57', [0, 1.5, 0]), [-1, 1].map(s => { const y = s * (i % 2 ? 1 : -1) > 0 ? 0.7 : 0.95; return [mesh(cyl(0.11, 0.11, 0.42, 6), '#4fb467', [s * 0.32, y, 0], [0, 0, R]), mesh(cyl(0.12, 0.12, 0.5, 6), '#4fb467', [s * 0.5, y + 0.22, 0])]; }), i % 3 ? [] : mesh(ball(0.13, 1), '#ff6fa0', [0, 1.72, 0])),
  pinonevado: snowPine, hielo: i => group([[0, 0.9, 0], [0.4, 0.55, 0.15], [-0.35, 0.6, -0.1]].map(([x, h, z]) => mesh(cone(0.28, h, 5), '#9fdcf7', [x, h / 2, z], [0, i, 0]))),
  edificio: block, farola: () => group(mesh(cyl(0.05, 0.07, 1.8, 6), '#2b3040', [0, 0.9, 0]), mesh(ball(0.2, 1), '#fff3b8', [0, 1.9, 0])),
  cristal: i => group([[0, 1.1, 0, 0], [0.32, 0.7, 0.1, -0.35], [-0.3, 0.8, -0.08, 0.3]].map(([x, h, z, a]) => mesh(cone(0.2, h, 5), ['#ff8ad8', '#6fe3ff', '#b6ff8a'][i % 3], [x, h / 2, z], [0, 0, a]))), antena: () => group(mesh(cyl(0.06, 0.1, 1.1, 6), '#dfe5ef', [0, 0.55, 0]), mesh(cone(0.55, 0.35, 10), '#ffffff', [0, 1.3, 0], [2.5, 0, 0]), mesh(ball(0.1, 1), '#ff5a5f', [0, 1.5, 0.25])),
};
const OWN = {
  pico: () => group([[0, 0, 1.5, 3, 0], [1.25, 0.3, 1, 1.9, 1], [-1.15, 0.5, 0.95, 1.6, 2]].map(([x, z, w, h, a]) => [mesh(cone(w, h, 6), a ? '#7d8ca6' : '#6b7a95', [x, h / 2, z], [0, a, 0]), mesh(cone(w * 0.48, h * 0.48, 6), '#ffffff', [x, h * 0.775, z], [0, a, 0])])),
  volcan: () => group(mesh(cyl(0.75, 2.5, 2.6, 9), '#6e4b3a', [0, 1.3, 0]), mesh(cyl(0.6, 0.6, 0.12, 9), '#ff7a1f', [0, 2.6, 0]), [0.4, 2.6, 4.4].map((a, i) => mesh(slab([[0.6, 2.62], [0.82, 2.62], [1.6 + i * 0.12, 1.25 - i * 0.2], [1.3, 1.4 - i * 0.2]], 0.36, 0.03), '#ff5a1f', [0, 0, 0], [0, a, 0])), [[0, 3.2, 0, 0.45], [0.4, 3.75, 0.1, 0.38], [0.1, 4.2, 0, 0.28]].map(([x, y, z, r]) => mesh(ball(r, 1), '#d9d3cf', [x, y, z]))),
  muneco: () => group(mesh(ball(0.55, 1), '#ffffff', [0, 0.5, 0]), mesh(ball(0.42, 1), '#ffffff', [0, 1.25, 0]), mesh(ball(0.3, 1), '#ffffff', [0, 1.8, 0]), mesh(cone(0.07, 0.4, 6), '#ff8a1f', [0, 1.8, 0.42], [R, 0, 0]), [-1, 1].map(s => [mesh(ball(0.045, 1), '#1b2745', [s * 0.11, 1.9, 0.27]), mesh(cyl(0.03, 0.03, 0.7, 5), '#7a4a2a', [s * 0.62, 1.4, 0], [0, 0, -s * 1])]), mesh(cyl(0.3, 0.3, 0.12, 10), '#e6402f', [0, 1.55, 0]), mesh(cyl(0.34, 0.34, 0.05, 10), '#1b2745', [0, 2.05, 0]), mesh(cyl(0.22, 0.22, 0.36, 10), '#1b2745', [0, 2.23, 0])),
  estacionluna: () => group(mesh(ball(1, 2), '#f4f6fa', [0, 0.1, 0]), mesh(ball(0.62, 2), '#dfe5ef', [1.35, 0.05, 0.1]), mesh(ball(0.5, 2), '#dfe5ef', [-1.25, 0.05, 0.1]), mesh(cyl(1.05, 1.05, 0.12, 16), '#ff7a3d', [0, 0.12, 0]), [-0.4, 0, 0.4].map(x => mesh(ball(0.13, 1), '#6fe3ff', [x, 0.5, 0.82])), mesh(cyl(0.03, 0.03, 0.8, 5), '#9aa3b2', [0, 1.4, 0]), mesh(ball(0.09, 1), '#ff5a5f', [0, 1.8, 0])),
};
const model = k => (OWN[k] ? OWN[k]() : k.startsWith('edificio:') ? block(+k.slice(9)) : build(k));
/** Reparte monumentos y adornos sin tocar la vía ni, si se puede, taparla desde las dos vistas (de frente y de lado). */
function scatter(track, L, put) {
  const Q = 0.5, w = Math.round((HW * 2) / Q) + 1, h = Math.round((HH * 2) / Q) + 1, near = new Float32Array(w * h).fill(99), pts = [], taken = [], r = rng('paisaje' + L.base);
  for (let s = -6; s <= track.L + 6.6; s += 0.7) { const a = track.at(s), e = s < 0 ? s : Math.max(0, s - track.L); pts.push([a.x + a.dx * e, a.z + a.dz * e]); }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let m = 999; const x = i * Q - HW, z = j * Q - HH; for (const [a, b] of pts) m = Math.min(m, (a - x) ** 2 + (b - z) ** 2); near[j * w + i] = Math.sqrt(m); }
  const gap = (x, z) => { const i = Math.round((x + HW) / Q), j = Math.round((z + HH) / Q); return i < 0 || j < 0 || i >= w || j >= h ? 99 : near[j * w + i]; }, clear = (x, z, rad) => taken.every(t => Math.hypot(t[0] - x, t[1] - z) > t[2] + rad);
  const spot = (X, Z, rad, tall, extra) => { // el hueco más cercano al sitio pedido
    let best = null, cost = 1e9;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = i * Q - HW, z = j * Q - HH, d = Math.hypot(x - X, z - Z); if (d >= cost || near[j * w + i] < rad + 1.55 + extra || Math.abs(x) > HW - rad || Math.abs(z) > HH - rad || !clear(x, z, rad)) continue; let c = d; for (let t = 1; t < tall * 0.7; t += 0.7) { if (gap(x, z - t) < 1.3) c += 2; if (gap(x + t, z) < 1.3) c += 2; } if (c < cost) { cost = c; best = [x, z]; } }
    if (best) taken.push([...best, rad]); return best;
  };
  put(spot); const bits = [], ways = (L.ways || []).flatMap(w => w.slice(1).flatMap(([x, z], i) => { const [a, b] = w[i], n = Math.ceil(Math.hypot(x - a, z - b)); return Array.from({ length: n + 1 }, (_, k) => [a + ((x - a) * k) / n, b + ((z - b) * k) / n]); })); // calles y río, libres de adornos
  for (let k = 0; k < 1500 && bits.length < L.count; k++) { const x = r() * (HW * 2 - 1.6) - HW + 0.8, z = r() * (HH * 2 - 1.6) - HH + 0.8, kind = L.bits[bits.length % L.bits.length], rad = kind === 'edificio' ? 1.15 : 0.7, g = gap(x, z); if (g < rad + 1.85 || g > (L.max || 99) || !clear(x, z, rad) || ways.some(([a, b]) => Math.hypot(a - x, b - z) < rad + 0.95) || (kind === 'edificio' && [1.8, 2.8, 3.6].some(t => gap(x, z - t) < 1.5 || gap(x + t, z) < 1.5))) continue; taken.push([x, z, rad * 0.9]); bits.push([kind, x, z]); }
  return bits;
}

function strips() { // une piezas de colores en una sola malla
  const pos = [], col = [], c = new T.Color();
  const tri = (a, b, d, color) => { c.set(color); for (const p of [a, b, d]) { pos.push(...p); col.push(c.r, c.g, c.b); } }, quad = (a, b, d, e, color) => { tri(a, b, d, color); tri(a, d, e, color); };
  return { quad, make(mat) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return new T.Mesh(g, mat); } };
}

/** Monta el tablero. face(yaw) orienta hacia la cámara todo lo que se lee o se mira de frente. */
export function makeScene(squares, map) {
  if (!LANDS[map]) map = 'mundo'; const L = LANDS[map], n = squares.length - 2, track = makeTrack(map), spots = places(track, n), all = new T.Group(), turn = [], owned = [];
  all.add(ground(L, track));
  /* vía */
  const S = strips(), P = (s, off, y) => { const a = track.at(s), extra = s < 0 ? s : s > track.L ? s - track.L : 0; return [a.x + a.dx * extra - a.dz * off, a.y + y, a.z + a.dz * extra + a.dx * off]; };
  const ribbon = (a, b, l, r, y, thick, color, step = 0.6) => { // cinta que sigue la vía entre a y b
    const m = Math.max(1, Math.ceil((b - a) / step)); for (let i = 0; i < m; i++) { const s = a + ((b - a) * i) / m, t = a + ((b - a) * (i + 1)) / m; S.quad(P(s, l, y), P(s, r, y), P(t, r, y), P(t, l, y), color); if (thick) { S.quad(P(s, l, y - thick), P(s, l, y), P(t, l, y), P(t, l, y - thick), color); S.quad(P(s, r, y), P(s, r, y - thick), P(t, r, y - thick), P(t, r, y), color); } }
    if (thick) { S.quad(P(a, r, y - thick), P(a, r, y), P(a, l, y), P(a, l, y - thick), color); S.quad(P(b, l, y - thick), P(b, l, y), P(b, r, y), P(b, r, y - thick), color); }
  };
  const A = -5.6, Z = track.L + 6.4; ribbon(A, Z, -1.42, 1.42, 0.1, 0.34, '#cbb994'); for (const o of [-1.16, 1.16]) ribbon(A, Z, o - 0.07, o + 0.07, 0.36, 0.2, '#39404f');
  for (let s = A + 0.3; s < Z; s += 0.95) ribbon(s, s + 0.36, -1.36, 1.36, 0.19, 0.1, '#8a5630', 1);
  for (let s = 0; s < track.L; s += 1.5) { const y = track.at(s).y; if (y < 0.55 || track.over.some(o => Math.abs(s - o) < 2.3)) continue; ribbon(s - 0.25, s + 0.25, -1.1, 1.1, -0.2, y, '#b5ab9f', 1); } // pilares
  for (const o of track.over) for (const e of [-1.36, 1.36]) ribbon(o - 3.2, o + 3.2, e - 0.07, e + 0.07, 0.62, 0.62, '#5f86b8');
  /* casillas */
  const faceOf = q => (q.type === 'ask' ? THEMES[q.cat][2] : q.type === 'go' ? GO : q.type === 'back' ? BACK : '#ffc02e');
  squares.forEach((q, i) => { const { a, b } = spots[i]; ribbon(a + 0.1, b - 0.1, -0.98, 0.98, TOP - 0.04, 0.2, '#fff8e6'); ribbon(a + 0.2, b - 0.2, -0.88, 0.88, TOP, 0, faceOf(q)); });
  const road = S.make(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: T.DoubleSide })); road.castShadow = road.receiveShadow = true; all.add(road); owned.push(road);
  /* dibujos de las casillas, todos en una imagen */
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const x = cv.getContext('2d', { willReadFrequently: true }); x.textAlign = 'center'; x.fillStyle = '#fff';
  const glyph = (name, cx, cy, size) => { x.save(); x.translate(cx - size / 2, cy - size / 2); x.scale(size / 256, size / 256); for (const m of ICONS[name].matchAll(/ d="([^"]+)"/g)) x.fill(new Path2D(m[1])); x.restore(); };
  squares.forEach((q, i) => {
    const cx = (i % 8) * 128 + 64, cy = (i >> 3) * 128 + 64; if (q.type === 'start' || q.type === 'goal') return glyph(q.type === 'goal' ? 'trophy' : 'train', cx, cy, 104);
    if (q.type === 'ask') { glyph(THEMES[q.cat][1], cx, cy - 16, 82); x.font = '800 34px Figtree, sans-serif'; x.fillText(i, cx, cy + 56); } else { x.font = '900 76px Figtree, sans-serif'; x.fillText((q.type === 'go' ? '+' : '−') + q.n, cx, cy + 27); }
  });
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const art = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); art.renderOrder = 1; all.add(art); owned.push(art);
  const mid = i => { const p = track.at(spots[i].s); return new T.Vector3(p.x, p.y + TOP, p.z); };
  const drawArt = yaw => {
    const pos = [], uv = [], c = Math.cos(yaw), s = Math.sin(yaw);
    squares.forEach((q, i) => { const p = track.at(spots[i].s), h = 0.82, up = track.at(spots[i].s + 0.5).y - track.at(spots[i].s - 0.5).y, v = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([a, b]) => { const X = a * c + b * s, Z2 = -a * s + b * c; return [p.x + X, p.y + TOP + 0.03 + Math.abs(up) * 0.12 + (X * p.dx + Z2 * p.dz) * up, p.z + Z2]; }), u = (i % 8) / 8, w = 1 - (i >> 3) / 8, t = [[u, w], [u + 0.125, w], [u + 0.125, w - 0.125], [u, w - 0.125]]; for (const j of [0, 2, 1, 0, 3, 2]) { pos.push(...v[j]); uv.push(...t[j]); } });
    art.geometry.dispose(); art.geometry = new T.BufferGeometry(); art.geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); art.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); art.geometry.computeVertexNormals();
  };
  /* señales junto a la vía, como en los trenes: cuadro verde adelanta, rombo rojo atrasa */
  const signs = squares.flatMap((q, i) => {
    if (q.type !== 'go' && q.type !== 'back') return []; const up = q.type === 'go', o = spawn('expreso:' + q.type, () => group(mesh(cyl(0.07, 0.07, 1.7, 6), '#2b3040', [0, 0.85, 0]), mesh(chip(1.1, 1.1, 0.16, 0.08), '#ffffff', [0, 2.1, 0], [0, 0, up ? 0 : Math.PI / 4]), mesh(chip(0.94, 0.94, 0.2, 0.06), up ? GO : BACK, [0, 2.1, 0.02], [0, 0, up ? 0 : Math.PI / 4])));
    const d = decal(String(q.n), 1, [0, 2.08, 0.15], [], { size: 0.72, font: 900 }); o.add(d); owned.push(d); all.add(o); return [{ o, p: track.at(spots[i].s) }];
  });
  /* trenes y paisaje */
  const loco = spawn('expreso:vapor', steam), fast = spawn('expreso:bala', bullet), ribbonArch = spawn('expreso:arco', arch), house = spawn('expreso:estacion', station), air = spawn('expreso:globo', balloon);
  const put = (o, s, off = 0, y = 0) => { const p = P(s, off, y), a = track.at(s); o.position.set(...p); o.rotation.y = -Math.atan2(a.dz, a.dx); all.add(o); return o; };
  put(loco, -3.7, 0, 0.3); put(fast, track.L + 4.6, 0, 0.25); put(ribbonArch, track.L + 1.7, 0, 0.1);
  if (map === 'mundo') {
    house.position.set(-17.6, 0, 12.9); all.add(house); turn.push(house); air.position.set(-10.6, 5, -11); all.add(air);
    for (const [k, X, Z1, size] of SIGHTS) { const o = stand(spawn('expreso:' + k, () => build(k)), size); o.position.set(X, 0, Z1); all.add(o); turn.push(o); }
    const forest = spawn('expreso:bosque', () => group(WOODS.map(([X, Z1], i) => at(tree(i), [X, 0, Z1], [0, i, 0], 0.85 + (i % 4) * 0.13)), PALMS.map(([X, Z1], i) => at(palm(), [X, 0, Z1], [0, i * 2, 0], 1)))); all.add(forest);
  } else {
    const bits = scatter(track, L, spot => {
      const p = track.at(0), q = spot(p.x, p.z, 1.9, 4.2, 0.1); if (q) { house.position.set(q[0], 0, q[1]); all.add(house); turn.push(house); }
      for (const [k, size, X, Z1, extra = 0] of L.sights) { const car = k.startsWith('coche:'), o = stand(spawn('expreso:' + k, () => model(k)), size), b = new T.Box3().setFromObject(o).getSize(new T.Vector3()), rad = Math.max(b.x, b.z) / 2, c = extra < -5 ? [X, Z1] : spot(X, Z1, rad, b.y, extra); if (!c) continue; o.position.set(c[0], 0, c[1]); all.add(o); if (car) o.rotation.y = Math.abs(X) > 17 ? 0 : R; else turn.push(o); }
    });
    all.add(spawn('expreso:adornos' + map, () => group(bits.map(([k, X, Z1], i) => at(BITS[k](i), [X, 0, Z1], [0, k === 'edificio' ? 0 : i * 1.7, 0], k === 'edificio' ? 1 : 0.85 + (i % 4) * 0.13)))));
    if (map === 'playa' || map === 'nieve') { air.position.set(-10.6, 5.5, -12); all.add(air); }
  }
  const puffs = (['mundo', 'playa', 'nieve'].includes(map) ? [[-19, 5, -14.4, 0]] : []).map(([X, Y, Z1, i]) => { const c = cloud(i); c.children.forEach(m => { m.castShadow = false; }); c.scale.setScalar(0.42); c.position.set(X, Y, Z1); all.add(c); return c; });
  return {
    all, track, spots, mid, loco, fast, n, art,
    face(yaw) { drawArt(yaw); turn.forEach(o => { o.rotation.y = yaw; }); signs.forEach(({ o, p }) => { const s = p.dx * Math.cos(yaw) - p.dz * Math.sin(yaw) > 0 ? -1 : 1; o.position.set(p.x - p.dz * s * 1.9, 0, p.z + p.dx * s * 1.9); o.scale.setScalar(p.y > 0.6 ? 1.25 : 1); o.rotation.y = yaw; }); },
    live(t) { air.position.y = 5 + Math.sin(t * 0.8) * 0.35; air.rotation.y = t * 0.2; puffs.forEach((c, i) => { c.position.x += Math.sin(t * 0.2 + i * 2) * 0.002; }); },
    dispose() { tex.dispose(); owned.forEach(m => { m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); }); all.children[0].children[0].material.map.dispose(); },
  };
}

/* ---------- tarjeta y logros ---------- */
const flat = make => () => { const o = new T.Group(), m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 }); bake(make()).forEach(q => q && o.add(new T.Mesh(q, m))); return o; };
const show = flat(() => group(at(steam(), [0.1, 0.1, 0], [0, -0.75, 0], 1), Array.from({ length: 5 }, (_, i) => mesh(chip(1.05, 0.22, 1.5, 0.06), ['#2f7cf6', '#ffc02e', '#e0428f', '#4a9e2f', '#7a4fe0'][i], [(i - 2) * 0.8, -0.18, (i - 2) * 0.75], [0, -0.75, 0])), at(cube(), [-1.5, 2.6, 1.1], [0.5, 0.5, 0.25], 0.72)));
register({ 'card-board': show, 'expreso-dado': flat(cube) });
registerMedals({ expreso: () => medal('#c8372d', '#ffe9b8', show(), 0.72, [0.1, -0.1, 0]), viajero: () => medal('#17914d', '#ffffff', flat(cube)(), 0.6, [0.5, -0.6, 0]) });
