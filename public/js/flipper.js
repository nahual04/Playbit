// Pinball: simulación de la arena, sin dibujo. La bola es tu avatar; las paletas son dos cofres. pinball.js lo pinta.
import { rng, pointsFor } from './core.js';

export const W = 6, TOP = -3, R = 0.62, LIVES = 3, ARM = 2.15, THICK = 0.36, PIVOT = { x: 3.05, z: 7.1 }, REST = 0.42, UP = -0.52, OUT = 9.6, HOME = { x: 0, z: 6.4 }, RING = { x: 0, z: -3 }, SAVE = 8;
const STEP = 1 / 240, TOPV = 24, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
/** Nivel: limos en total, a la vez, vida de cada uno, cuánto corren, barriles que giran y a qué velocidad, y si sale el rey limo. */
export const PLAN = [
  { n: 4, at: 2, hp: 1, go: 0, kegs: 3, spin: 0.5 }, { n: 5, at: 3, hp: 1, go: 0, kegs: 3, spin: 0.7 }, { n: 6, at: 3, hp: 1, go: 0.5, kegs: 3, spin: -0.8 }, { n: 7, at: 3, hp: 2, go: 0.5, kegs: 4, spin: 0.8 }, { n: 5, at: 2, hp: 2, go: 0.7, kegs: 3, spin: 0.9, king: 6 },
  { n: 8, at: 4, hp: 2, go: 0.8, kegs: 4, spin: -1 }, { n: 9, at: 4, hp: 2, go: 1, kegs: 4, spin: 1.2 }, { n: 9, at: 4, hp: 2, go: 1.1, kegs: 5, spin: -1.2 }, { n: 10, at: 4, hp: 3, go: 1.2, kegs: 5, spin: 1.4 }, { n: 10, at: 3, hp: 3, go: 1.3, kegs: 5, spin: 1.5, king: 10 },
];
export const CAVES = ['mazmorra', 'mazmorra', 'mazmorra', 'cripta', 'cripta', 'cripta', 'hielo', 'hielo', 'lava', 'lava'];
export const pinPoints = (level, { kills, total, lives, gems, done }) => Math.round(pointsFor(level) * ((kills / total) * 6 + (done ? lives * 1.3 : 0) + Math.min(20, gems) * 0.08));
export const pinStars = ({ done, lives }) => (done ? clamp(lives, 1, 3) : 0);

/** Muro: medio círculo arriba, lados rectos y dos rampas que llevan a los cofres. */
export const SIDE = [...Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + (i / 12) * (Math.PI / 2); return [Math.cos(a) * W, TOP + Math.sin(a) * W]; }), [W, 3.4], [5.7, 4.7], [4.9, 5.8], [PIVOT.x + 0.15, PIVOT.z - 0.25]];
const SEGS = [-1, 1].flatMap(s => SIDE.slice(1).map((b, i) => [SIDE[i][0] * s, SIDE[i][1], b[0] * s, b[1]]));
/** Bancos que rebotan. */
export const BENCH = [-1, 1].map(s => ({ s, a: [s * 4.05, 1.5], b: [s * 2.9, 3.5] }));
const near = (x, z, ax, az, bx, bz) => { const ux = bx - ax, uz = bz - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1), 0, 1), dx = x - ax - ux * t, dz = z - az - uz * t; return { t, dx, dz, d: hyp(dx, dz) }; };
/** Punta del cofre para un lado y un ángulo. */
export const tip = (s, a) => [s * (PIVOT.x - Math.cos(a) * ARM), PIVOT.z + Math.sin(a) * ARM];

export function makePinball(level, seed) {
  const r = rng(`pinball:${seed}`), P = PLAN[level - 1], pull = 10.6 + level * 0.3;
  const w = { level, total: P.n, ball: { x: HOME.x, z: HOME.z, vx: 0, vz: 0 }, mode: 'ready', aim: 0, lives: LIVES, kills: 0, gems: 0, combo: 0, t: 0, save: 0, slimes: [], coins: [], kegs: [], arms: [-1, 1].map(s => ({ s, a: REST, v: 0, on: false })), over: false, done: false, launch, flip, tick };
  let ev = [], spare = 0, made = 0, born = 0, still = 0, quiet = 0, coinAt = 3, turn = 0;
  const say = (e, o = {}) => ev.push({ e, ...o }), b = w.ball;
  for (let i = 0; i < P.kegs; i++) w.kegs.push({ x: 0, z: 0, r: 0.62, a: (i / P.kegs) * Math.PI * 2, pop: 0 });

  const spots = [[-3.9, -4.4], [3.9, -4.4], [-4.2, -1], [4.2, -1], [0, -7.2], [-2.3, -6.6], [2.3, -6.6], [0, 1.4], [-1.9, 1], [1.9, 1]];
  function spawn() {
    const open = spots.filter(([x, z]) => hyp(x - b.x, z - b.z) > 2.4 && w.slimes.every(s => hyp(s.x - x, s.z - z) > 2.2)); if (!open.length) return;
    const king = P.king && made === P.n - 1; if (king && w.slimes.length) return; const [x, z] = king ? [0, 0.9] : r.pick(open), hp = king ? P.king : Math.max(1, P.hp - (r() < 0.35 ? 1 : 0)); made++;
    const s = { id: ++born, x, z, hp, max: hp, r: king ? 1.3 : 0.78, king, a: r() * 6.28, hurt: 0, age: 0 }; w.slimes.push(s); say('spawn', { s });
  }
  for (let i = 0; i < P.at; i++) spawn();

  const limit = () => { const v = hyp(b.vx, b.vz); if (v > TOPV) { b.vx *= TOPV / v; b.vz *= TOPV / v; } };
  /** Aparta la bola y la rebota; kick añade empuje. */
  function bounce(nx, nz, deep, keep, kick = 0, ux = 0, uz = 0) { b.x += nx * deep; b.z += nz * deep; const n = (b.vx - ux) * nx + (b.vz - uz) * nz; if (n < 0) { const q = Math.max(-n * (1 + keep), -n + kick); b.vx += q * nx; b.vz += q * nz; limit(); } return -n; }
  const knock = (kind, v, o) => { if (w.t - quiet > 0.06 && v > 1.5) { quiet = w.t; say(kind, { v, ...o }); } };

  function lost() {
    if (w.save > 0) { home(); say('saved'); return; } w.lives--; w.combo = 0; say('lost'); if (!w.lives) { w.over = true; w.mode = 'over'; say('end'); } else home();
  }
  function home() { Object.assign(b, { ...HOME, vx: 0, vz: 0 }); w.mode = 'ready'; still = 0; }
  function launch() { if (w.mode !== 'ready') return false; b.vx = Math.sin(w.aim) * 22; b.vz = -Math.cos(w.aim) * 22; w.mode = 'play'; w.save = SAVE; say('launch'); return true; }
  function flip(side, on) { const f = w.arms[side > 0 ? 1 : 0]; if (on && !f.on) say('flip', { side }); f.on = on; }

  function step() {
    w.t += STEP; turn += P.spin * STEP; if (w.mode === 'ready') w.aim = Math.sin(w.t * 1.7) * 0.5;
    w.kegs.forEach(k => { k.x = RING.x + Math.cos(k.a + turn) * 1.75; k.z = RING.z + Math.sin(k.a + turn) * 1.75; k.pop = Math.max(0, k.pop - STEP * 4); });
    for (const f of w.arms) { const to = f.on ? UP : REST, v = f.on ? -19 : 9, a = f.a; f.a = f.on ? Math.max(to, a + v * STEP) : Math.min(to, a + v * STEP); f.v = (f.a - a) / STEP; }
    for (const s of w.slimes) {
      s.age += STEP; s.hurt = Math.max(0, s.hurt - STEP * 3); if (!P.go || s.hurt) continue; const go = P.go * (s.king ? 0.7 : 1); s.a += Math.sin(w.t * 0.7 + s.id * 2) * STEP * 1.5; let x = s.x + Math.cos(s.a) * go * STEP, z = s.z + Math.sin(s.a) * go * STEP;
      const far = z < TOP ? hyp(x, z - TOP) > W - s.r - 0.9 : Math.abs(x) > W - s.r - 0.9; if (far || z > 2.2 - s.r * 0.4 || (Math.abs(x) > 2.2 && z > 0.9 - s.r) || (hyp(x - RING.x, z - RING.z) < 2.4 + s.r) || w.slimes.some(o => o !== s && hyp(o.x - x, o.z - z) < o.r + s.r)) s.a += 2.1; else { s.x = x; s.z = z; }
    }
    if (w.t > coinAt) { coinAt = w.t + 4 + r() * 3; if (w.coins.length < 3) { const a = r() * 6.28, d = 2.9 + r() * 1.6, c = { id: ++born, x: Math.cos(a) * d, z: clamp(-2.4 + Math.sin(a) * d, -7, 1.2) }; w.coins.push(c); say('coin', { c }); } }
    if (w.mode !== 'play') return;
    w.save = Math.max(0, w.save - STEP); b.vz += pull * STEP; b.x += b.vx * STEP; b.z += b.vz * STEP; const v = hyp(b.vx, b.vz);
    for (const [ax, az, cx, cz] of SEGS) { const q = near(b.x, b.z, ax, az, cx, cz); if (q.d < R && q.d) knock('wall', bounce(q.dx / q.d, q.dz / q.d, R - q.d, 0.45)); }
    /* por si un golpe muy fuerte la saca del muro */
    if (b.z < TOP) { const d = hyp(b.x, b.z - TOP); if (d > W - R) { const nx = -b.x / d, nz = -(b.z - TOP) / d; bounce(nx, nz, d - W + R, 0.45); } } else if (b.z < 3.4 && Math.abs(b.x) > W - R) bounce(-Math.sign(b.x), 0, Math.abs(b.x) - W + R, 0.45);
    for (const q of BENCH) { const c = near(b.x, b.z, ...q.a, ...q.b), deep = R + 0.42 - c.d; if (deep > 0 && c.d) { const n = bounce(c.dx / c.d, c.dz / c.d, deep, 0.5, 9); if (n > 1) { q.hit = w.t; knock('bench', 9, { s: q.s }); } } }
    for (const k of w.kegs) { const dx = b.x - k.x, dz = b.z - k.z, d = hyp(dx, dz) || 0.01; if (d < R + k.r) { const n = bounce(dx / d, dz / d, R + k.r - d, 0.6, 10); if (n > 0.5) { k.pop = 1; knock('keg', 9, { x: k.x, z: k.z }); } } }
    for (const s of [...w.slimes]) {
      const dx = b.x - s.x, dz = b.z - s.z, d = hyp(dx, dz) || 0.01; if (d >= R + s.r) continue; const n = bounce(dx / d, dz / d, R + s.r - d, 0.7, 8); if (s.hurt > 0.55 || n < 1) continue;
      s.hurt = 1; s.hp--; w.combo++; if (s.hp > 0) { say('hurt', { s, x: s.x, z: s.z }); continue; }
      w.slimes.splice(w.slimes.indexOf(s), 1); w.kills++; say('kill', { s, x: s.x, z: s.z, n: w.combo }); if (w.kills === P.n) { w.done = true; w.over = true; w.mode = 'over'; say('end'); return; }
    }
    for (const c of [...w.coins]) if (hyp(b.x - c.x, b.z - c.z) < R + 0.5) { w.coins.splice(w.coins.indexOf(c), 1); w.gems++; say('gem', { c, x: c.x, z: c.z }); }
    for (const f of w.arms) {
      const px = f.s * PIVOT.x, q = near(b.x, b.z, px, PIVOT.z, ...tip(f.s, f.a)), deep = R + THICK - q.d; if (deep <= 0 || !q.d) continue;
      const nx = q.dx / q.d, nz = q.dz / q.d, l = q.t * ARM, sp = f.v * l, ux = f.s * Math.sin(f.a) * sp, uz = Math.cos(f.a) * sp; const n = bounce(nx, nz, deep, f.v < -1 ? 0.35 : 0.2, 0, ux, uz); if (f.v < -1 && n > 2) knock('bat', n); w.combo = 0;
    }
    if (b.z > OUT) return lost();
    /* si se queda quieta donde no llegan los cofres, un empujón */
    still = v < 0.9 && b.z < 5.6 ? still + STEP : 0; if (still > 1.6) { still = 0; b.vx += (r() - 0.5) * 9; b.vz -= 7; say('nudge'); }
  }
  let next = 0;
  function tick(dt) { spare += Math.min(dt, 0.1); while (spare >= STEP) { spare -= STEP; step(); } if (made < P.n && w.slimes.length < P.at && w.t > next) { if (next) spawn(); next = w.t + 0.9; } else if (w.slimes.length >= P.at) next = w.t + 0.9; const out = ev; ev = []; return out; }
  return w;
}
