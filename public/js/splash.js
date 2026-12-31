// Pantalla de inicio: el personaje del jugador en una isla flotante. El cielo y el título ya vienen en index.html
// para que se vean al instante; aquí se añade la isla 3D y se cierra al terminar.
import * as T from '../vendor/three-2.js';
import { kit, build, register } from './models.js';
import { live, paint } from './stage.js';
import { $, calm, wait } from './ui.js';

const { mesh, group, at, chip, box, ball, cyl } = kit;
const GRASS = ['#8fd03a', '#84c733', '#9ad946'], LEAF = ['#8ccf38', '#7fc22f', '#9cdb4a'], DIRT = ['#cdb497', '#bb9f82', '#dcc8ae', '#c4a88a'], ROCK = ['#a98f7c', '#b89e8a'];
const cube = (w, h, d, c, p, r) => mesh(chip(w, h, d, 0.07), c, p, r);
const tuft = (x, z, s = 1) => at(group([-0.5, 0, 0.5].map(a => mesh(new T.ConeGeometry(0.09, 0.62, 4), '#6db52a', [a * 0.32, 0.26, 0], [0, 0, -a * 0.9]))), [x, 0, z], [], s);
const flower = (x, z, c) => at(group(mesh(cyl(0.03, 0.03, 0.42, 4), '#6db52a', [0, 0.2, 0]), mesh(ball(0.13, 0), c, [0, 0.46, 0])), [x, 0, z]);

/** Capas de bloques que se estrechan hacia abajo. pick elige color y saltos sin azar: la isla es siempre igual. */
const layer = (nx, nz, y, h, colors, skip = []) => Array.from({ length: nx * nz }, (_, i) => {
  const x = i % nx, z = (i / nx) | 0; if (skip.includes(i)) return null;
  return cube(1, h, 1, colors[(x * 5 + z * 3 + ((x * z) % 3)) % colors.length], [x - (nx - 1) / 2, y - (((x * 7 + z * 5) % 3) * 0.05), z - (nz - 1) / 2]);
});
const island = () => group(
  layer(6, 4, -0.42, 0.84, GRASS), layer(6, 4, -1.25, 0.9, DIRT, [0, 5]), layer(4, 3, -2.1, 0.9, DIRT), layer(2, 2, -2.9, 0.9, ROCK), cube(0.9, 0.7, 0.9, ROCK[0], [0.2, -3.5, 0]),
  // hierba que cuelga por el borde
  [[-1.5, -1, 0.75, 1], [0.5, -0.95, 0.75, 0.7], [1.5, -1.05, 0.8, 1.15], [-2.5, -0.9, 0.7, 0.6]].map(([x, y, w, h], i) => cube(w, h, 0.3, GRASS[(i + 1) % 3], [x, y, 1.96])),
  tuft(2.5, 1.4), tuft(-2.6, 0.9, 0.9), tuft(0.35, 1.5, 0.8), flower(0.05, 0.2, '#ff8fb1'), flower(2.1, 1.6, '#ffe06a'), flower(-2.35, 1.65, '#ffffff'),
  cube(0.62, 0.5, 0.6, LEAF[1], [-2.5, 0.22, -1.1]), cube(0.6, 0.55, 0.6, LEAF[0], [0.55, 0.26, -0.8]), cube(0.42, 0.42, 0.42, LEAF[2], [0.55, 0.74, -0.8]));
const tree = () => at(group(
  cube(0.62, 2.7, 0.62, '#96705a', [0, 1.3, 0]), cube(0.9, 0.28, 0.3, '#a67e66', [-0.4, 2.1, 0]), cube(0.28, 0.5, 0.28, '#a67e66', [-0.75, 2.4, 0]),
  cube(2.7, 1.5, 2.2, LEAF[0], [0, 3.3, 0]), cube(2, 1.05, 1.7, LEAF[2], [0.05, 4.35, -0.05]), cube(1.05, 0.6, 1, LEAF[0], [-0.1, 5, 0]),
  cube(1.25, 1.1, 0.9, LEAF[2], [-0.35, 3, 1.05]), cube(0.85, 0.8, 0.9, LEAF[1], [1.45, 3.1, 0.2]), cube(0.7, 0.75, 0.8, LEAF[1], [-1.5, 3.4, 0.1]), cube(0.55, 0.55, 0.5, LEAF[0], [0.85, 3.75, 1.05])), [1.55, 0, -0.65], [0, 0.1, 0]);

/** El avatar, con la misma altura sea cual sea y apoyado en la hierba. */
function hero(id) {
  const m = build('avatar:' + id), b = new T.Box3().setFromObject(m), s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()), k = Math.min(2.9 / s.y, 2.6 / s.x);
  m.position.set(-c.x, -b.min.y, -c.z); return at(group(m), [0, 0, 0], [0, 0.22, 0], k);
}
register({ 'isla-lejos': () => group(layer(4, 3, 0, 1, ['#a9d977', '#b9e28c']), layer(3, 3, -0.95, 1, ['#c4d3e2', '#b3c6da']), layer(2, 2, -1.9, 1, ['#b3c6da', '#c4d3e2']), cube(0.9, 1, 0.9, '#a9bfd6', [0.2, -2.8, 0]), cube(1.2, 1.1, 1.1, '#b9e28c', [0.5, 0.95, 0]), cube(0.7, 0.7, 0.7, '#a9d977', [0.5, 1.8, 0])) });

/** Muestra la isla con el avatar dado. Devuelve { done, setAvatar }: `done` se cumple cuando la app puede aparecer. */
export function openSplash(avatar, ready) {
  const el = $('#splash'); if (!el) return { done: Promise.resolve(), setAvatar() {} };
  let cur = avatar, guy = hero(avatar), skip;
  const spot = at(group(guy), [-1.25, 0, 0.55]), shade = mesh(cyl(0.95, 0.95, 0.03, 14), '#5f9d24', [-1.25, 0.02, 0.55]);
  const view = live($('canvas', el), { object: group(island(), tree(), shade, spot), rot: [0.24, -0.36, 0], sway: 0.13, bob: 0.07, zoom: 1.06,
    tick: (o, t) => { if (calm()) return; const h = Math.max(0, Math.sin(t * 3.2)) ** 2; spot.position.y = h * 0.42; spot.scale.set(1 - h * 0.03, 1 + h * 0.05, 1 - h * 0.03); shade.scale.setScalar(1 - h * 0.25); },
    dispose: () => [...spot.children, ...(spot.parent?.children || [])].forEach(n => n.traverse(m => m.geometry?.dispose())) });
  paint(el); el.classList.add('on');
  const tapped = new Promise(r => { skip = r; el.addEventListener('click', r, { once: true }); addEventListener('keydown', r, { once: true }); });
  const min = wait(calm() ? 1200 : 2800), late = Promise.race([ready, wait(5000)]); // si el progreso está en la nube, se le espera un poco
  const done = Promise.race([Promise.all([min, late]), tapped]).then(() => {
    removeEventListener('keydown', skip); el.classList.add('out'); setTimeout(() => { view.stop(); el.remove(); }, calm() ? 0 : 520);
  });
  return { done, setAvatar(id) { if (id === cur || !el.isConnected) return; cur = id; guy.removeFromParent(); guy = hero(id); spot.add(guy); } };
}
