// Pinball: pantalla de la arena. Tu avatar es la bola y los cofres son las paletas. flipper.js lleva la simulación.
import * as T from '../vendor/three-2.js';
import { Mould, arc, stand, frameAll, open3d } from './escena.js';
import { makePinball, SIDE, BENCH, RING, PIVOT, W, TOP, LIVES, CAVES, pinPoints, pinStars } from './flipper.js';
import { chest, keg, slime, gem, bench, torch } from './salon.js';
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

function cave(land, lite) {
  const C = LOOK[land], m = new Mould(), g = new T.Group(), n = SIDE.length, P = ([x, z], y) => [x, y, z], fires = [];
  m.quad([-60, -1.6, -60], [60, -1.6, -60], [60, -1.6, 60], [-60, -1.6, 60], C.sky);
  /* suelo de losas dentro del muro, y el foso entre los cofres */
  const wide = z => { if (z < TOP) return Math.sqrt(Math.max(0, W * W - (z - TOP) ** 2)); for (let i = 12; i < n - 1; i++) if (z <= SIDE[i + 1][1]) { const [a, b] = [SIDE[i], SIDE[i + 1]], t = (z - a[1]) / (b[1] - a[1] || 1); return a[0] + (b[0] - a[0]) * t; } return SIDE[n - 1][0]; };
  const end = SIDE[n - 1][1] + 0.3, row = 0.5; for (let z = TOP - W, i = 0; z < end - 0.01; z += row, i++) { const z2 = Math.min(end, z + row), a = wide(z), b = wide(z2), cells = 7; for (let k = 0; k < cells; k++) { const u = (k / cells) * 2 - 1, v = ((k + 1) / cells) * 2 - 1; m.quad([a * u, 0, z], [a * v, 0, z], [b * v, 0, z2], [b * u, 0, z2], C.floor[(k * 3 + Math.floor(i / 3) * 2 + (k % 2)) % 3]); } }
  m.quad([-4.2, -1.4, end], [4.2, -1.4, end], [5.4, -1.4, 12.5], [-5.4, -1.4, 12.5], C.pit); m.quad([-3.3, 0, end], [3.3, 0, end], [3.3, -1.4, end], [-3.3, -1.4, end], C.wall, [0, 0, 1]);
  /* muro de piedra por tramos */
  for (const s of [-1, 1]) {
    const inn = SIDE.map(([x, z]) => [x * s, z]), out = SIDE.map(([x, z], i) => { const a = SIDE[Math.max(0, i - 1)], b = SIDE[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1, t = 1.05; return i ? [(x + (dz / d) * t) * s, z - (dx / d) * t] : [0, z - t]; }), h = 0.85;
    for (let i = 0; i < n - 1; i++) { const to = [-(inn[i][0] + inn[i + 1][0]), 0, -(inn[i][1] + inn[i + 1][1]) + 2 * TOP], c = C.stone[i % 2]; m.quad(P(inn[i], 0), P(inn[i + 1], 0), P(inn[i + 1], h), P(inn[i], h), C.wall, to); m.quad(P(inn[i], h), P(inn[i + 1], h), P(out[i + 1], h), P(out[i], h), c); m.quad(P(out[i], h), P(out[i + 1], h), P(out[i + 1], -1.6), P(out[i], -1.6), C.wall, to.map(k => -k)); }
    const e = [inn[n - 1], out[n - 1]]; m.quad(P(e[0], h), P(e[1], h), P(e[1], -1.6), P(e[0], -1.6), C.wall, [0, 0, 1]);
    /* gradas de fuera */
    for (let k = 0; k < 3; k++) { const x0 = W + 1.7 + k * 1.3, y = -1 + k * 0.5; m.quad([s * x0, y, -11], [s * (x0 + 1.3), y, -11], [s * (x0 + 1.3), y, 12], [s * x0, y, 12], C.back); m.quad([s * x0, y, -11], [s * x0, y, 12], [s * x0, -1.6, 12], [s * x0, -1.6, -11], C.wall, [-s, 0, 0]); }
  }
  /* pared del fondo con puerta, estandartes y antorchas */
  const Z = -10.7; m.quad([-16, -1.6, Z], [16, -1.6, Z], [16, 9, Z], [-16, 9, Z], C.back, [0, 0, 1]); m.quad([-16, 9, Z], [16, 9, Z], [16, 9, Z - 2], [-16, 9, Z - 2], C.stone[1]);
  for (let i = 0; i < 9; i++) { const x = -11 + ((i * 7.3) % 22), y = 0.9 + ((i * 1.7) % 3); m.quad([x, y, Z + 0.03], [x + 1, y, Z + 0.03], [x + 1, y + 0.45, Z + 0.03], [x, y + 0.45, Z + 0.03], C.wall, [0, 0, 1]); }
  g.add(mesh(chip(2.6, 3.4, 0.3, 0.05), C.stone[0], [-3.2, 1.9, Z + 0.1]), mesh(chip(2, 2.9, 0.4, 0.04), '#8a5a45', [-3.2, 1.8, Z + 0.16]), ...[1, 2.5].map(y => mesh(chip(2.02, 0.22, 0.46, 0.03), '#39274d', [-3.2, y, Z + 0.17])), mesh(kit.ball(0.14, 1), '#ffd35c', [-2.5, 1.75, Z + 0.44]));
  for (const x of [1.4, 7.4]) { m.quad([x - 0.8, 3.9, Z + 0.1], [x + 0.8, 3.9, Z + 0.1], [x + 0.8, 1.5, Z + 0.1], [x - 0.8, 1.5, Z + 0.1], C.flag, [0, 0, 1]); m.tri([x - 0.8, 1.5, Z + 0.1], [x, 1.5, Z + 0.1], [x - 0.8, 0.9, Z + 0.1], C.flag, [0, 0, 1]); m.tri([x + 0.8, 1.5, Z + 0.1], [x, 1.5, Z + 0.1], [x + 0.8, 0.9, Z + 0.1], C.flag, [0, 0, 1]); m.quad([x - 0.3, 2.9, Z + 0.13], [x, 3.3, Z + 0.13], [x + 0.3, 2.9, Z + 0.13], [x, 2.3, Z + 0.13], '#ffe2b0', [0, 0, 1]); }
  for (const x of [-6.2, 4.4]) { const t = torch(); t.position.set(x, 2.4, Z + 0.35); fires.push(t.fire); g.add(t); }
  if (!lite) for (const [x, z] of [[-6.6, -9.2], [-5.4, -9.9], [6.4, -9.3]]) { const k = keg(); k.position.set(x, -0.2, z); g.add(k); }
  /* ruedo de losas donde giran los barriles */
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2 + 0.03, b = ((i + 1) / 20) * Math.PI * 2 - 0.03, q = (r, t) => [RING.x + Math.cos(t) * r, 0.03, RING.z + Math.sin(t) * r]; m.quad(q(2.05, a), q(2.05, b), q(2.6, b), q(2.6, a), C.stone[i % 2]); }
  const o = m.mesh({ cast: true }); g.add(o); g.fires = fires; return g;
}

export function playPinball({ el, seed, level, avatar, onScore, onEnd, onQuit }) {
  const w = makePinball(level, seed), land = CAVES[level - 1], C = LOOK[land]; let go = false, time = 0, whirl = 0, hurt = 0, joy = 0, dust = 0, blink = 0;
  const s = open3d({ el, cls: 'g-pinball', label: 'Arena de pinball en una mazmorra', sky: C.sky, onQuit, tick, resize, key, span: 15, sun: [-7, 20, 9],
    bar: `<span class="tag lf" role="status" aria-label="Vidas">${Array.from({ length: LIVES }, () => icon('heart')).join('')}</span><i class="gapx"></i><span class="tag gm">${icon('diamond')}<b>0</b></span><span class="tag sl" role="status">${icon('ghost')}<b>0/${w.total}</b></span>`, how: 'Toca para lanzarte' });
  const { scene, cam, fx } = s, room = cave(land, s.gl.lite); scene.add(room); const shade = o => { o.traverse(m => { if (m.isMesh) m.castShadow = true; }); return o; };
  const arms = w.arms.map(f => { const o = shade(chest()); o.position.set(f.s * PIVOT.x, 0, PIVOT.z); scene.add(o); return o; }), kegs = w.kegs.map(() => { const o = shade(keg()); scene.add(o); return o; });
  const seats = BENCH.map(q => { const o = shade(bench(q.s < 0, C.flag)); o.position.set((q.a[0] + q.b[0]) / 2, 0, (q.a[1] + q.b[1]) / 2); o.rotation.y = Math.atan2(q.b[0] - q.a[0], q.b[1] - q.a[1]); scene.add(o); return o; });
  /* el avatar es la bola: se desliza de pie, se inclina y gira con los golpes */
  const hero = new T.Group(), man = stand('avatar:' + avatar, 2.15), base = mesh(cyl(0.62, 0.68, 0.18, 14), C.trail[1], [0, 0.1, 0]); if (man.wide > 1.9) man.body.scale.multiplyScalar(1.9 / man.wide); man.position.y = 0.18; base.castShadow = true; hero.add(base, man); scene.add(hero);
  const arrow = new Mould(); arrow.quad([-0.1, 0, -1.1], [0.1, 0, -1.1], [0.1, 0, -2.5], [-0.1, 0, -2.5], '#ffe14d'); arrow.tri([-0.42, 0, -2.45], [0.42, 0, -2.45], [0, 0, -3.2], '#ffe14d'); const dart = arrow.mesh({ basic: {} }); dart.position.set(w.ball.x, 0.1, w.ball.z); scene.add(dart);
  const halo = new Mould(); halo.band(arc(0, 0, 0.95, 0, Math.PI * 2, 20), 0.12, 0, '#7df0ff', false); const aura = halo.mesh({ basic: {} }); scene.add(aura);
  const goo = new Map(), gems = new Map(), gone = [];

  function resize() {
    const wide = s.W > s.H * 1.05, pts = [[-W - 1.05, 0.8, TOP], [W + 1.05, 0.8, TOP], [0, 0.8, TOP - W - 1], [-5.6, 0.8, 5.6], [5.6, 0.8, 5.6], [-3, 0, 9], [3, 0, 9], ...(wide ? [] : [[-3, 3.1, -10.7], [3, 3.1, -10.7]])].map(p => new T.Vector3(...p));
    frameAll(cam, pts, 0, wide ? 0.84 : 1.0, [-0.985, 0.985, -1 + (wide ? 8 : 90) / s.H, 1 - (2 * (wide ? 10 : 72)) / s.H]);
  }
  const how = (t, on = true) => { const q = $('.how', el); if (t) q.textContent = t; q.classList.toggle('out', !on); };
  const marks = () => { $('.sl b', el).textContent = `${w.kills}/${w.total}`; $('.gm b', el).textContent = w.gems; [...$('.lf', el).children].forEach((q, i) => q.classList.toggle('off', i >= w.lives)); $('.lf', el).setAttribute('aria-label', `Vidas: ${w.lives}`); };
  const sum = () => ({ kills: w.kills, total: w.total, lives: w.lives, gems: w.gems, done: w.done }), report = () => onScore?.({ score: pinPoints(level, { ...sum(), done: false }), correct: w.kills, total: w.total, ms: Math.round(w.t * 1000) });
  const splat = (x, z, n, c, v = 5) => { for (let i = 0; i < n; i++) fx.flame({ x: x + rand(-0.4, 0.4), y: rand(0.4, 1.4), z: z + rand(-0.3, 0.3), vx: rand(-v, v), vy: rand(2, 8), vz: rand(-v, v), g: 16, life: rand(0.45, 0.85), size: rand(0.12, 0.34), c: c[i % c.length] }); };
  const ON = {
    launch() { sound('blast'); navigator.vibrate?.(30); how(w.t < 12 ? 'Toca a la izquierda o a la derecha para mover los cofres' : '', w.t < 12); s.later(() => how('', false), 5000); },
    flip() { sound('flip'); }, wall({ v }) { if (v > 5) sound('wall'); }, bat({ v }) { sound('kick'); whirl = Math.max(whirl, v * 0.35); navigator.vibrate?.(12); },
    keg({ x, z }) { sound('keg'); whirl = 9; splat(x, z, 4, ['#c98a5e', '#ffe2b0']); }, bench() { sound('boing'); whirl = 8; },
    spawn({ s: q }) { if (go) sound('whoosh'); if (q.king) { s.say('¡El rey limo!', 'fast', null, '40%'); sound('siren'); } },
    hurt({ x, z }) { sound('splat'); splat(x, z, 8, [...C.goo, '#ffffff']); whirl = 8; navigator.vibrate?.(15); },
    kill({ s: q, x, z, n }) { sound('splat'); sound('star'); splat(x, z, q.king ? 40 : 20, [...C.goo, '#ffffff'], q.king ? 9 : 6); marks(); report(); joy = 0.8; navigator.vibrate?.(40); if (n > 1) s.say(`¡Combo ×${n}!`, 'good', { x, y: 1.5, z }); else s.say('¡Plaf!', 'good', { x, y: 1.5, z }); },
    gem({ x, z }) { sound('gem'); marks(); report(); splat(x, z, 7, ['#ffb04a', '#ffe14d', '#ffffff'], 3); },
    saved() { sound('power'); s.say('¡Te salvaste!', 'good', null, '58%'); how('Toca para lanzarte'); }, lost() { sound('lose'); marks(); hurt = 1; navigator.vibrate?.([60, 40, 60]); if (w.lives) { s.say(w.lives === 1 ? 'Última vida' : `Quedan ${w.lives} vidas`, 'bad', null, '58%'); how('Toca para lanzarte'); } },
    end() { if (w.done) { s.say('¡Arena limpia!', 'good', null, '40%'); sound('win'); burst($('.game', el), { n: 50, y: 0.4 }); joy = 9; } how('', false); go = false; s.later(finish, w.done ? 1500 : 900); },
  };
  function finish() { const q = sum(); onEnd({ points: pinPoints(level, q), correct: q.kills, total: q.total, ms: Math.round(w.t * 1000), log: [], done: q.done, stars: pinStars(q), lives: q.lives, gems: q.gems }); }

  function tick(dt) {
    time += dt; if (go) for (const e of w.tick(dt)) ON[e.e]?.(e);
    const b = w.ball, v = Math.hypot(b.vx, b.vz), ready = w.mode === 'ready';
    w.arms.forEach((f, i) => { arms[i].rotation.y = f.s < 0 ? -f.a : Math.PI + f.a; }); w.kegs.forEach((k, i) => { kegs[i].position.set(k.x, 0, k.z); kegs[i].rotation.y = k.a + w.t * 1.4; const q = 1 + k.pop * 0.28; kegs[i].scale.set(q, 1 + Math.sin(k.pop * 6) * 0.15, q); });
    seats.forEach((o, i) => { const q = Math.max(0, 1 - (w.t - (BENCH[i].hit ?? -9)) * 5); o.scale.set(1 + q * 0.25, 1 - q * 0.2, 1 + q * 0.1); });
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
    dart.visible = ready && !w.over; dart.rotation.y = -w.aim; dart.scale.z = 1 + (calm() ? 0 : Math.sin(time * 7) * 0.06); aura.visible = w.save > 0 && w.mode === 'play' && (w.save > 2 || Math.sin(time * 14) > 0); aura.position.set(b.x, 0.06, b.z);
    if (!calm()) room.fires.forEach((f, i) => f.scale.set(1, 1 + Math.sin(time * 11 + i * 2) * 0.14 + Math.sin(time * 17) * 0.08, 1));
  }

  /* mandos: media pantalla para cada cofre, con varios dedos a la vez */
  const fingers = new Map(), keys = new Set(), { cv } = s, set = () => { for (const q of [-1, 1]) w.flip(q, go && ([...fingers.values()].includes(q) || keys.has(q))); };
  s.onpause = () => { fingers.clear(); keys.clear(); set(); }; s.live = () => go;
  cv.onpointerdown = e => { if (!go || s.paused()) return; e.preventDefault(); if (w.mode === 'ready') return w.launch(); fingers.set(e.pointerId, e.clientX - cv.getBoundingClientRect().left < s.W / 2 ? -1 : 1); try { cv.setPointerCapture(e.pointerId); } catch { /* sin captura */ } set(); };
  cv.onpointerup = cv.onpointercancel = e => { if (fingers.delete(e.pointerId)) set(); };
  const KEY = { ArrowLeft: [-1], a: [-1], A: [-1], z: [-1], ArrowRight: [1], d: [1], D: [1], m: [1], ' ': [-1, 1], ArrowUp: [-1, 1] };
  function key(k, down) { const q = KEY[k]; if (k === 'Enter' || (q && down && w.mode === 'ready' && (k === ' ' || k === 'ArrowUp'))) { if (down && go) w.launch(); return true; } if (!q) return false; for (const i of q) if (down) keys.add(i); else keys.delete(i); set(); return true; }

  s.start(); sound('go'); s.later(() => { go = true; marks(); }, 500); return s.close;
}
