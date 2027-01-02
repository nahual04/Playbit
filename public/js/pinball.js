// Pinball: pantalla de la arena. Tu avatar es la bola y los cofres son las paletas. flipper.js lleva la simulación.
import * as T from '../vendor/three-2.js';
import { Mould, arc, stand, frameAll, open3d } from './escena.js';
import { makePinball, W, LIP, WIDE, LANE, LIVES, CAVES, pinPoints, pinStars } from './flipper.js';
import { chest, keg, slime, gem, bench, torch, pillar, bell, blades, pad, gate } from './salon.js';
import { kit } from './models.js';
import { rand } from './sparks.js';
import { $, icon, sound, calm, burst } from './ui.js';
const { mesh, cyl, chip, box } = kit;

const LOOK = {
  mazmorra: { sky: '#33204a', floor: ['#5d4669', '#584263', '#624b6e'], stone: ['#8a7a7b', '#7d6e70'], wall: '#43305c', back: '#4b2f55', flag: '#b5435a', goo: ['#4fc3bd', '#a8efe4'], trail: ['#f08ac0', '#d66fb4', '#ffb3dc'], pit: '#1d1230' },
  cripta: { sky: '#17363a', floor: ['#3f6660', '#3a5f5a', '#456d66'], stone: ['#93a08a', '#84917d'], wall: '#25474a', back: '#28504f', flag: '#d98a3a', goo: ['#a6d845', '#e2f79a'], trail: ['#8fe8ff', '#5cc4f2', '#d5f7ff'], pit: '#0e2226' },
  hielo: { sky: '#23406e', floor: ['#6f9cc4', '#6893bb', '#79a6cd'], stone: ['#e8f4fb', '#cfe4f2'], wall: '#3b639a', back: '#3f6aa3', flag: '#6a4fc0', goo: ['#ff7db4', '#ffd3e6'], trail: ['#ffffff', '#c8ecff', '#8fd4ff'], pit: '#142a4d' },
  lava: { sky: '#3a1420', floor: ['#5a3340', '#532f3b', '#623846'], stone: ['#a08078', '#8c6e68'], wall: '#4a1f2c', back: '#5a2430', flag: '#ffb02e', goo: ['#a779ff', '#dcc8ff'], trail: ['#ffd23d', '#ff8a1f', '#ff5a2a'], pit: '#ff5a1f' },
};

function cave(land, map, lite) {
  const C = LOOK[land], m = new Mould(), g = new T.Group(), P = ([x, z], y) => [x, y, z], fires = [], h = 0.85, { top, walls, exits } = map;
  m.quad([-60, -1.6, top - 50], [60, -1.6, top - 50], [60, -1.6, 60], [-60, -1.6, 60], C.sky);
  /* ancho del suelo a cada altura, por lado: los muros exteriores más el hueco de las salidas */
  const edges = [-1, 1].map(s => walls.filter(q => q.s === s && !q.hide && q.t > 0.5).flatMap(q => q.line.slice(1).map((b, i) => [q.line[i], b])));
  const reach = (k, z) => { let x = 0; for (const [a, b] of edges[k]) { const lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]); if (z < lo - 1e-6 || z > hi + 1e-6) continue; x = Math.max(x, hi - lo < 1e-6 ? Math.max(a[0], b[0]) : a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1])); } return x; };
  const end = 7.15, tile = 1.7; for (let z = top, i = 0; z < end - 0.01; i++) { const z2 = Math.min(end, z + 0.5), za = z + 1e-4, zb = z2 - 1e-4, l = [-reach(0, za), -reach(0, zb)], q = [reach(1, za), reach(1, zb)]; for (let k = -6; k < 6; k++) { const a = Math.max(l[0], Math.min(q[0], k * tile)), b = Math.max(l[0], Math.min(q[0], (k + 1) * tile)), c = Math.max(l[1], Math.min(q[1], (k + 1) * tile)), d = Math.max(l[1], Math.min(q[1], k * tile)); if (b - a > 0.001 || c - d > 0.001) m.quad([a, 0, z], [b, 0, z], [c, 0, z2], [d, 0, z2], C.floor[(((k + 6) * 3 + Math.floor(i / 3) * 2 + ((k + 6) % 2)) % 3)]); } z = z2; }
  m.quad([-4.2, -1.4, end], [4.2, -1.4, end], [5.4, -1.4, 12.5], [-5.4, -1.4, 12.5], C.pit); m.quad([-3.3, 0, end], [3.3, 0, end], [3.3, -1.4, end], [-3.3, -1.4, end], C.wall, [0, 0, 1]);
  /* salidas laterales: foso con borde de aviso */
  for (const e of exits) { const x = k => e.s * k, z0 = e.z + 1.15, z1 = e.z + LANE; m.quad([x(W + 0.1), 0.02, z0], [x(WIDE), 0.02, z0], [x(WIDE), 0.02, z1], [x(W - 0.5), 0.02, z1], C.pit); for (let i = 0; i < 6; i++) { const a = LIP + 0.75 + (i / 6) * (WIDE - LIP - 0.75), b = LIP + 0.75 + ((i + 1) / 6) * (WIDE - LIP - 0.75); m.quad([x(a), 0.03, z0 - 0.32], [x(b), 0.03, z0 - 0.32], [x(b), 0.03, z0], [x(a), 0.03, z0], i % 2 ? '#ffd23d' : '#2a1838'); } m.quad([x(W), h - 0.03, z1], [x(WIDE), h - 0.03, z1], [x(WIDE), h - 0.03, z1 + 1], [x(W), h - 0.03, z1 + 1], C.stone[0]); m.quad([x(W), 0, z1], [x(WIDE), 0, z1], [x(WIDE), h, z1], [x(W), h, z1], C.wall, [0, 0, -1]); m.quad([x(W), h, z1 + 1], [x(WIDE), h, z1 + 1], [x(WIDE), -1.6, z1 + 1], [x(W), -1.6, z1 + 1], C.wall, [0, 0, 1]); }
  /* muros de piedra por tramos */
  for (const { s, t, line, hide } of walls) {
    if (hide) continue; const n = line.length, inn = line.map(([x, z]) => [x * s, z]), out = line.map(([x, z], i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1; return x < 0.01 ? [0, z - t] : [(x - (dz / d) * t) * s, z + (dx / d) * t]; });
    for (let i = 0; i < n - 1; i++) { const long = Math.max(1, Math.round(Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]) / 1.5)), at = (q, k) => [q[i][0] + ((q[i + 1][0] - q[i][0]) * k) / long, q[i][1] + ((q[i + 1][1] - q[i][1]) * k) / long];
      for (let k = 0; k < long; k++) { const a = at(inn, k), b = at(inn, k + 1), c = at(out, k), d = at(out, k + 1), to = [a[0] + b[0] - c[0] - d[0], 0, a[1] + b[1] - c[1] - d[1]], tone = C.stone[(i + k) % 2]; m.quad(P(a, 0), P(b, 0), P(b, h), P(a, h), C.wall, to); m.quad(P(a, h), P(b, h), P(d, h), P(c, h), tone); m.quad(P(c, h), P(d, h), P(d, -1.6), P(c, -1.6), C.wall, to.map(v => -v)); } }
    if (line[0][1] > 6) m.quad(P(inn[0], h), P(out[0], h), P(out[0], -1.6), P(inn[0], -1.6), C.wall, [0, 0, 1]);
  }
  const wide = (exits.length ? WIDE : W) + 1.7, back = top - 2; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const x0 = wide + k * 1.3, y = -1 + k * 0.5; m.quad([s * x0, y, back], [s * (x0 + 1.3), y, back], [s * (x0 + 1.3), y, 12], [s * x0, y, 12], C.back); m.quad([s * x0, y, back], [s * x0, y, 12], [s * x0, -1.6, 12], [s * x0, -1.6, back], C.wall, [-s, 0, 0]); }
  /* pared del fondo con puerta, estandartes y antorchas */
  const Z = top - 1.7; m.quad([-16, -1.6, Z], [16, -1.6, Z], [16, 9, Z], [-16, 9, Z], C.back, [0, 0, 1]); m.quad([-16, 9, Z], [16, 9, Z], [16, 9, Z - 2], [-16, 9, Z - 2], C.stone[1]);
  for (let i = 0; i < 9; i++) { const x = -11 + ((i * 7.3) % 22), y = 0.9 + ((i * 1.7) % 3); m.quad([x, y, Z + 0.03], [x + 1, y, Z + 0.03], [x + 1, y + 0.45, Z + 0.03], [x, y + 0.45, Z + 0.03], C.wall, [0, 0, 1]); }
  g.add(mesh(chip(2.6, 3.4, 0.3, 0.05), C.stone[0], [-3.2, 1.9, Z + 0.1]), mesh(chip(2, 2.9, 0.4, 0.04), '#8a5a45', [-3.2, 1.8, Z + 0.16]), ...[1, 2.5].map(y => mesh(chip(2.02, 0.22, 0.46, 0.03), '#39274d', [-3.2, y, Z + 0.17])), mesh(kit.ball(0.14, 1), '#ffd35c', [-2.5, 1.75, Z + 0.44]));
  for (const x of [1.4, 7.4]) { m.quad([x - 0.8, 3.9, Z + 0.1], [x + 0.8, 3.9, Z + 0.1], [x + 0.8, 1.5, Z + 0.1], [x - 0.8, 1.5, Z + 0.1], C.flag, [0, 0, 1]); m.tri([x - 0.8, 1.5, Z + 0.1], [x, 1.5, Z + 0.1], [x - 0.8, 0.9, Z + 0.1], C.flag, [0, 0, 1]); m.tri([x + 0.8, 1.5, Z + 0.1], [x, 1.5, Z + 0.1], [x + 0.8, 0.9, Z + 0.1], C.flag, [0, 0, 1]); m.quad([x - 0.3, 2.9, Z + 0.13], [x, 3.3, Z + 0.13], [x + 0.3, 2.9, Z + 0.13], [x, 2.3, Z + 0.13], '#ffe2b0', [0, 0, 1]); }
  for (const x of [-6.2, 4.4]) { const t = torch(); t.position.set(x, 2.4, Z + 0.35); fires.push(t.fire); g.add(t); }
  if (!lite) for (const [x, z] of [[-6.6, top], [-5.4, top - 0.9], [6.4, top - 0.3]]) { const k = keg(); k.position.set(x, -0.2, z); g.add(k); }
  /* ruedo de losas donde giran los barriles y placas bajo las aspas */
  const wheel = (cx, cz, r0, r1, n) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.03, b = ((i + 1) / n) * Math.PI * 2 - 0.03, q = (r, t) => [cx + Math.cos(t) * r, 0.03, cz + Math.sin(t) * r]; m.quad(q(r0, a), q(r0, b), q(r1, b), q(r1, a), C.stone[i % 2]); } };
  wheel(map.ring.x, map.ring.z, 2.05, 2.6, 20); for (const b of map.bars) wheel(b.x, b.z, b.len + 0.15, b.len + 0.45, 14);
  const o = m.mesh({ cast: true }); o.frustumCulled = false; g.add(o); g.fires = fires; return g;
}

export function playPinball({ el, seed, level, avatar, onScore, onEnd, onQuit }) {
  const w = makePinball(level, seed), map = w.map, land = CAVES[level - 1], C = LOOK[land]; let go = false, time = 0, whirl = 0, hurt = 0, joy = 0, dust = 0, blink = 0, intro = map.grown ? 1 : 0;
  const s = open3d({ el, cls: 'g-pinball', label: 'Arena de pinball en una mazmorra', sky: C.sky, onQuit, tick, resize, key, span: 16, sun: [-7, 20, 9],
    bar: `<span class="tag lf" role="status" aria-label="Vidas">${Array.from({ length: LIVES }, () => icon('heart')).join('')}</span><i class="gapx"></i><span class="tag gm">${icon('diamond')}<b>0</b></span><span class="tag sl" role="status">${icon('ghost')}<b>0/${w.total}</b></span>`, how: 'Toca para lanzarte' });
  const { scene, cam, fx } = s, room = cave(land, map, s.gl.lite); scene.add(room); const shade = o => { o.traverse(m => { if (m.isMesh) m.castShadow = true; }); return o; };
  const arms = w.arms.map(f => { const o = shade(chest()); o.position.set(f.x, 0, f.z); scene.add(o); return o; }), kegs = w.kegs.map(() => { const o = shade(keg()); scene.add(o); return o; });
  const seats = map.bench.map(q => { const o = shade(bench(q.s < 0, C.flag)); o.position.set((q.a[0] + q.b[0]) / 2, 0, (q.a[1] + q.b[1]) / 2); o.rotation.y = Math.atan2(q.b[0] - q.a[0], q.b[1] - q.a[1]); scene.add(o); return o; });
  /* el avatar es la bola: se desliza de pie, se inclina y gira con los golpes */
  const hero = new T.Group(), man = stand('avatar:' + avatar, 2.15), base = mesh(cyl(0.62, 0.68, 0.18, 14), C.trail[1], [0, 0.1, 0]); if (man.wide > 1.9) man.body.scale.multiplyScalar(1.9 / man.wide); man.position.y = 0.18; base.castShadow = true; hero.add(base, man); scene.add(hero);
  const arrow = new Mould(); arrow.quad([-0.1, 0, -1.1], [0.1, 0, -1.1], [0.1, 0, -2.5], [-0.1, 0, -2.5], '#ffe14d'); arrow.tri([-0.42, 0, -2.45], [0.42, 0, -2.45], [0, 0, -3.2], '#ffe14d'); const dart = arrow.mesh({ basic: {} }); dart.position.set(w.ball.x, 0.1, w.ball.z); scene.add(dart);
  const halo = new Mould(); halo.band(arc(0, 0, 0.95, 0, Math.PI * 2, 20), 0.12, 0, '#7df0ff', false); const aura = halo.mesh({ basic: {} }); scene.add(aura);
  /* piezas de las mesas altas */
  const put = (l, f) => l.map(q => { const o = shade(f(q)); o.position.set(q.x, 0, q.z); scene.add(o); return o; }), posts = put(w.pegs, () => pillar(C.stone[0], C.trail[1])), fans = put(w.bars, q => blades(q.len)), chimes = put(w.bells, () => bell()), ramps = put(w.pads, () => pad()), doors = put(w.gates, () => gate());
  const bars = map.exits.map(e => { const o = mesh(box(WIDE - LIP - 0.5, 0.9, 0.16), '#7df0ff'); o.material = new T.MeshBasicMaterial({ color: '#7df0ff', transparent: !s.gl.soft && !s.gl.lite, opacity: 0.75 }); o.own = true; o.castShadow = false; o.position.set((e.s * (WIDE + LIP + 0.5)) / 2, 0.5, e.z + 0.95); o.visible = false; scene.add(o); return o; });
  const dartTo = new Mould(); dartTo.tri([-0.34, 0, -1.25], [0.34, 0, -1.25], [0, 0, -1.9], '#ffe14d'); const compass = dartTo.mesh({ basic: {} }); compass.visible = false; scene.add(compass);
  const goo = new Map(), gems = new Map(), gone = [];

  /* cámara: encuadra un tramo de la mesa y sigue al avatar hacia arriba y hacia los lados */
  const eye = new T.Vector3(), lamp = s.sun.position.clone(), pan = { x: 0, z: 0 }, side = map.exits.length ? WIDE - W : 0;
  function resize() {
    const wide = s.W > s.H * 1.05, pts = [[-W - 1.05, 0.8, -3], [W + 1.05, 0.8, -3], [0, 0.8, -10], [-5.6, 0.8, 5.6], [5.6, 0.8, 5.6], [-3, 0, 9], [3, 0, 9], ...(wide ? [] : [[-3, 3.1, -10.7], [3, 3.1, -10.7]])].map(p => new T.Vector3(...p));
    frameAll(cam, pts, 0, wide ? 0.84 : 1.0, [-0.985, 0.985, -1 + (wide ? 8 : 90) / s.H, 1 - (2 * (wide ? 10 : 72)) / s.H]); eye.copy(cam.position); look(0);
  }
  function look(dt) {
    const k = dt ? Math.min(1, dt * 5) : 1, b = w.ball; let z = pan.z, x = 0;
    if (intro > 0) z = -map.grown * Math.min(1, intro * 1.25); else if (w.mode === 'ready') z = 0; else { const d = b.z - pan.z; if (d < -3) z = b.z + 3; else if (d > 0.5) z = b.z - 0.5; if (s.W < s.H * 1.3) x = Math.max(-side, Math.min(side, b.x * 0.55)); }
    z = Math.max(-map.grown, Math.min(0, z)); if (intro > 0) { pan.z = z; pan.x = 0; } else { pan.z += (z - pan.z) * k; pan.x += (x - pan.x) * k; }
    cam.position.set(eye.x + pan.x, eye.y, eye.z + pan.z); cam.updateMatrixWorld(); s.sun.position.set(lamp.x + pan.x, lamp.y, lamp.z + pan.z); s.sun.target.position.set(pan.x, 0, pan.z); s.sun.target.updateMatrixWorld();
  }
  const how = (t, on = true) => { const q = $('.how', el); if (t) q.textContent = t; q.classList.toggle('out', !on); };
  const marks = () => { $('.sl b', el).textContent = `${w.kills}/${w.total}`; $('.gm b', el).textContent = w.gems; [...$('.lf', el).children].forEach((q, i) => q.classList.toggle('off', i >= w.lives)); $('.lf', el).setAttribute('aria-label', `Vidas: ${w.lives}`); };
  const sum = () => ({ kills: w.kills, total: w.total, lives: w.lives, gems: w.gems, done: w.done }), report = () => onScore?.({ score: pinPoints(level, { ...sum(), done: false }), correct: w.kills, total: w.total, ms: Math.round(w.t * 1000) });
  const splat = (x, z, n, c, v = 5) => { for (let i = 0; i < n; i++) fx.flame({ x: x + rand(-0.4, 0.4), y: rand(0.4, 1.4), z: z + rand(-0.3, 0.3), vx: rand(-v, v), vy: rand(2, 8), vz: rand(-v, v), g: 16, life: rand(0.45, 0.85), size: rand(0.12, 0.34), c: c[i % c.length] }); };
  const ON = {
    launch() { sound('blast'); navigator.vibrate?.(30); const tip = w.t < 12 ? 'Toca a la izquierda o a la derecha para mover los cofres' : w.t < 40 && map.exits.length ? 'Los cofres de los lados cuidan las otras salidas' : ''; how(tip, !!tip); s.later(() => how('', false), 5000); },
    flip() { sound('flip'); }, wall({ v }) { if (v > 5) sound('wall'); }, bat({ v }) { sound('kick'); whirl = Math.max(whirl, v * 0.35); navigator.vibrate?.(12); },
    keg({ x, z }) { sound('keg'); whirl = 9; splat(x, z, 4, ['#c98a5e', '#ffe2b0']); }, bench() { sound('boing'); whirl = 8; },
    peg({ v }) { sound(v > 4 ? 'post' : 'wall'); }, bar() { sound('keg'); whirl = 8; }, guard() { sound('boing'); whirl = 7; },
    pad({ x, z }) { sound('blast'); splat(x, z, 6, ['#ffe14d', '#ffffff'], 3); navigator.vibrate?.(20); }, warp({ x, z, to }) { sound('power'); splat(x, z, 10, ['#b48bff', '#7df0ff', '#ffffff'], 4); splat(to.x, to.z, 10, ['#b48bff', '#7df0ff', '#ffffff'], 4); whirl = 10; },
    bell({ x, z }) { sound('freeze'); s.say('¡Salidas cerradas!', 'good', { x, y: 1.5, z }); splat(x, z, 8, ['#7df0ff', '#ffffff'], 3); },
    spawn({ s: q }) { if (go) sound('whoosh'); if (q.king) { s.say('¡El rey limo!', 'fast', null, '40%'); sound('siren'); } },
    hurt({ x, z }) { sound('splat'); splat(x, z, 8, [...C.goo, '#ffffff']); whirl = 8; navigator.vibrate?.(15); },
    kill({ s: q, x, z, n }) { sound('splat'); sound('star'); splat(x, z, q.king ? 40 : 20, [...C.goo, '#ffffff'], q.king ? 9 : 6); marks(); report(); joy = 0.8; navigator.vibrate?.(40); if (n > 1) s.say(`¡Combo ×${n}!`, 'good', { x, y: 1.5, z }); else s.say('¡Plaf!', 'good', { x, y: 1.5, z }); },
    gem({ x, z }) { sound('gem'); marks(); report(); splat(x, z, 7, ['#ffb04a', '#ffe14d', '#ffffff'], 3); },
    saved() { sound('power'); s.say('¡Te salvaste!', 'good', null, '58%'); how('Toca para lanzarte'); }, lost() { sound('lose'); marks(); hurt = 1; navigator.vibrate?.([60, 40, 60]); if (w.lives) { s.say(w.lives === 1 ? 'Última vida' : `Quedan ${w.lives} vidas`, 'bad', null, '58%'); how('Toca para lanzarte'); } },
    end() { if (w.done) { s.say('¡Arena limpia!', 'good', null, '40%'); sound('win'); burst($('.game', el), { n: 50, y: 0.4 }); joy = 9; } how('', false); go = false; s.later(finish, w.done ? 1500 : 900); },
  };
  function finish() { const q = sum(); onEnd({ points: pinPoints(level, q), correct: q.kills, total: q.total, ms: Math.round(w.t * 1000), log: [], done: q.done, stars: pinStars(q), lives: q.lives, gems: q.gems }); }

  function tick(dt) {
    time += dt; if (intro > 0) { intro = calm() ? 0 : Math.max(0, intro - dt / (1.1 + map.grown * 0.05)); } if (go) for (const e of w.tick(dt)) ON[e.e]?.(e);
    const b = w.ball, v = Math.hypot(b.vx, b.vz), ready = w.mode === 'ready';
    w.arms.forEach((f, i) => { arms[i].rotation.y = f.d > 0 ? -f.a : Math.PI + f.a; }); w.kegs.forEach((k, i) => { kegs[i].position.set(k.x, 0, k.z); kegs[i].rotation.y = k.a + w.t * 1.4; const q = 1 + k.pop * 0.28; kegs[i].scale.set(q, 1 + Math.sin(k.pop * 6) * 0.15, q); });
    seats.forEach((o, i) => { const q = Math.max(0, 1 - (w.t - (map.bench[i].hit ?? -9)) * 5); o.scale.set(1 + q * 0.25, 1 - q * 0.2, 1 + q * 0.1); });
    posts.forEach((o, i) => { const q = Math.max(0, 1 - (w.t - w.pegs[i].hit) * 5); o.scale.set(1 + q * 0.2, 1 - q * 0.12, 1 + q * 0.2); }); fans.forEach((o, i) => { o.rotation.y = -w.bars[i].a; });
    chimes.forEach((o, i) => { const q = Math.max(0, 1 - (w.t - w.bells[i].hit) * 1.2); o.top.rotation.z = calm() ? 0 : Math.sin(time * 22) * 0.35 * q; o.glow.visible = w.shield > 0; }); ramps.forEach((o, i) => { const q = Math.max(0, 1 - (w.t - w.pads[i].hit) * 3); o.marks.forEach((k, n) => k.scale.setScalar(1 + q * 0.5 + (calm() ? 0 : Math.max(0, Math.sin(time * 6 + n * 1.1)) * 0.22))); }); doors.forEach((o, i) => { o.swirl.rotation.y = calm() ? i : time * (i ? -2.6 : 2.6); });
    bars.forEach(o => { o.visible = w.shield > 0 && (w.shield > 3 || Math.sin(time * 14) > -0.2); });
    /* limos */
    for (const q of w.slimes) if (!goo.has(q.id)) { const o = new T.Group(), body = shade(slime(q.r, C.goo, q.king)), life = mesh(box(1, 0.16, 0.16), '#ff5a6e'), back = mesh(box(1, 0.13, 0.13), '#2a1838'); o.add(body, back, life); o.q = q; o.body = body; o.life = life; o.back = back; o.seed = rand(0, 6); scene.add(o); goo.set(q.id, o); }
    for (const [id, o] of goo) { const q = o.q; if (!w.slimes.includes(q)) { goo.delete(id); gone.push(o); o.out = 0; o.life.visible = o.back.visible = false; continue; } const k = Math.min(1, q.age * 3), jelly = calm() ? 0 : Math.sin(time * 4 + o.seed) * 0.05 + Math.sin(q.hurt * 14) * q.hurt * 0.25, wd = q.r * 1.5; o.position.set(q.x, 0, q.z); o.body.scale.set(k * (1 - jelly), k * (1 + jelly), k * (1 - jelly)); o.body.rotation.y = Math.atan2(b.x - q.x, b.z - q.z + 6) * 0.7; o.life.visible = o.back.visible = q.max > 1 && k === 1; const y = q.r * (q.king ? 3.5 : 2.15), f = q.hp / q.max; o.life.scale.set(wd * f, 1, 1); o.life.position.set(-wd * (1 - f) / 2, y, 0.03); o.back.scale.set(wd + 0.1, 1, 1); o.back.position.set(0, y, 0); }
    for (const o of [...gone]) { o.out += dt * 2.2; o.body.scale.set(1 + o.out * 0.7, Math.max(0.03, 1 - o.out * 3), 1 + o.out * 0.7); if (o.out > 1) { gone.splice(gone.indexOf(o), 1); s.free(o); } }
    for (const c of w.coins) if (!gems.has(c.id)) { const o = shade(gem()); scene.add(o); gems.set(c.id, { o, c, k: 0 }); }
    for (const [id, q] of gems) { if (!w.coins.includes(q.c)) { s.free(q.o); gems.delete(id); continue; } q.k = Math.min(1, q.k + dt * 4); q.o.scale.setScalar(Math.max(0.01, q.k)); q.o.position.set(q.c.x, 0.75 + (calm() ? 0 : Math.sin(time * 3 + id) * 0.12), q.c.z); q.o.rotation.y = time * 2.4; }
    /* tu avatar */
    hurt = Math.max(0, hurt - dt * 1.4); joy = Math.max(0, joy - dt); whirl = Math.max(0, whirl - dt * 16); blink += dt; hero.position.set(b.x, (joy > 1 && !calm() ? Math.abs(Math.sin(time * 9)) * 0.9 : 0) - (b.z > 8 && !w.done ? (b.z - 8) * 1.1 : 0), b.z); hero.visible = !(hurt && Math.sin(blink * 30) < 0);
    if (whirl > 1 && !calm()) man.rotation.y += whirl * dt * 2.2; else { const to = ready || v < 2 || !go ? 0 : Math.atan2(b.vx, b.vz); let d = to - man.rotation.y; d = (((d + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI; man.rotation.y += d * Math.min(1, dt * 9); }
    hero.rotation.x += (Math.max(-0.4, Math.min(0.4, b.vz * 0.025)) - hero.rotation.x) * Math.min(1, dt * 10); hero.rotation.z += (Math.max(-0.4, Math.min(0.4, -b.vx * 0.025)) - hero.rotation.z) * Math.min(1, dt * 10);
    dust += v * dt; if (w.mode === 'play' && v > 3 && dust > 0.55) { dust = 0; fx.flame({ x: b.x, y: 0.5, z: b.z, vx: 0, vy: 0.3, vz: 0, g: 0, life: 0.5, size: 0.46, c: C.trail[Math.floor(rand(0, 3))] }); }
    let goal = null; if (w.mode === 'play') { goal = w.slimes.reduce((a, q) => { const d = Math.hypot(q.x - b.x, q.z - b.z); return !a || d < a.d ? { q, d } : a; }, null); } compass.visible = !!goal && goal.d > 7.5; if (compass.visible) { compass.position.set(b.x, 0.12, b.z); compass.rotation.y = -Math.atan2(goal.q.x - b.x, -(goal.q.z - b.z)); } look(dt);
    dart.visible = ready && intro <= 0 && !w.over; dart.rotation.y = -w.aim; dart.scale.z = 1 + (calm() ? 0 : Math.sin(time * 7) * 0.06); aura.visible = w.save > 0 && w.mode === 'play' && (w.save > 2 || Math.sin(time * 14) > 0); aura.position.set(b.x, 0.06, b.z);
    if (!calm()) room.fires.forEach((f, i) => f.scale.set(1, 1 + Math.sin(time * 11 + i * 2) * 0.14 + Math.sin(time * 17) * 0.08, 1));
  }

  /* mandos: media pantalla para cada cofre, con varios dedos a la vez */
  const fingers = new Map(), keys = new Set(), { cv } = s, set = () => { for (const q of [-1, 1]) w.flip(q, go && ([...fingers.values()].includes(q) || keys.has(q))); };
  s.onpause = () => { fingers.clear(); keys.clear(); set(); }; s.live = () => go;
  cv.onpointerdown = e => { if (!go || s.paused()) return; e.preventDefault(); if (w.mode === 'ready') return w.launch(); fingers.set(e.pointerId, e.clientX - cv.getBoundingClientRect().left < s.W / 2 ? -1 : 1); try { cv.setPointerCapture(e.pointerId); } catch { /* sin captura */ } set(); };
  cv.onpointerup = cv.onpointercancel = e => { if (fingers.delete(e.pointerId)) set(); };
  const KEY = { ArrowLeft: [-1], a: [-1], A: [-1], z: [-1], ArrowRight: [1], d: [1], D: [1], m: [1], ' ': [-1, 1], ArrowUp: [-1, 1] };
  function key(k, down) { const q = KEY[k]; if (k === 'Enter' || (q && down && w.mode === 'ready' && (k === ' ' || k === 'ArrowUp'))) { if (down && go) w.launch(); return true; } if (!q) return false; for (const i of q) if (down) keys.add(i); else keys.delete(i); set(); return true; }

  s.start(); sound('go'); s.later(() => { go = true; marks(); }, map.grown && !calm() ? 900 + map.grown * 55 : 500); return s.close;
}
