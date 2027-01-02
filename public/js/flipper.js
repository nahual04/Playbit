// Pinball: simulación de la arena, sin dibujo. La bola es tu avatar; las paletas son dos cofres. pinball.js lo pinta.
import { rng, pointsFor } from './core.js';

export const W = 6, WIDE = 9.25, LIP = 5, R = 0.62, LIVES = 3, ARM = 2.15, THICK = 0.36, PIVOT = { x: 3.05, z: 7.1 }, REST = 0.42, UP = -0.52, OUT = 9.6, HOME = { x: 0, z: 6.4 }, SAVE = 8, SHIELD = 14, LANE = 2.7;
const STEP = 1 / 240, TOPV = 26, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
/** Nivel: limos en total, a la vez, vida de cada uno, cuánto corren, barriles que giran y a qué velocidad, si sale el rey limo
    y los pisos que crecen hacia arriba: cada letra es una salida lateral (L izquierda, R derecha) que cuida un cofre. */
export const PLAN = [
  { n: 4, at: 2, hp: 1, go: 0, kegs: 3, spin: 0.5, floors: [], tall: 0 }, { n: 5, at: 3, hp: 1, go: 0, kegs: 3, spin: 0.7, floors: [], tall: 4 }, { n: 6, at: 3, hp: 1, go: 0.5, kegs: 3, spin: -0.8, floors: ['R'] }, { n: 7, at: 3, hp: 1, go: 0.5, kegs: 3, spin: 0.8, floors: ['L'] }, { n: 6, at: 3, hp: 2, go: 0.6, kegs: 3, spin: 0.9, king: 5, floors: ['LR'] },
  { n: 8, at: 5, hp: 1, go: 0.7, kegs: 4, spin: -1, floors: ['R', 'L'] }, { n: 9, at: 4, hp: 2, go: 0.8, kegs: 4, spin: 1.1, floors: ['L', 'LR'] }, { n: 9, at: 5, hp: 2, go: 0.9, kegs: 4, spin: -1.2, floors: ['LR', 'LR'] }, { n: 9, at: 6, hp: 1, go: 1, kegs: 5, spin: 1.3, floors: ['LR', 'R', 'L'] }, { n: 10, at: 6, hp: 1, go: 1.1, kegs: 5, spin: 1.4, king: 6, floors: ['LR', 'LR', 'LR'] },
];
export const CAVES = ['mazmorra', 'mazmorra', 'mazmorra', 'cripta', 'cripta', 'cripta', 'hielo', 'hielo', 'lava', 'lava'];
export const pinPoints = (level, { kills, total, lives, gems, done }) => Math.round(pointsFor(level) * ((kills / total) * 6 + (done ? lives * 1.3 : 0) + Math.min(20, gems) * 0.08));
export const pinStars = ({ done, lives }) => (done ? clamp(lives, 1, 3) : 0);

/** Plano de la mesa de un nivel: muros, salidas y todo lo que hay en ella. */
export function layout(level) {
  const P = PLAN[level - 1], F = P.floors.length, shelf = k => -4.5 - 8 * k, crown = F ? shelf(F - 1) - 8 : -3 - P.tall, top = crown - W, walls = [], exits = [];
  for (const s of [-1, 1]) {
    let line = [[PIVOT.x + 0.15, PIVOT.z - 0.25], [4.9, 5.8], [5.7, 4.7], [W, 3.4]];
    P.floors.forEach((f, k) => { if (!f.includes(s < 0 ? 'L' : 'R')) return; const z = shelf(k); // el muro se abre y deja una salida junto al de fuera
      line.push([W, z + LANE]); walls.push({ s, t: 1.05, line }, { s, t: 0.35, line: [[W, z + LANE], [LIP, z]] }, { s, t: 0, hide: true, line: [[W + 0.35, z + LANE], [LIP + 0.35, z], [LIP, z]] }); line = [[WIDE, z + LANE], [WIDE, z - 2.6], [W, z - 4.9]]; exits.push({ s, z, x0: LIP + 0.35, x1: WIDE }); });
    walls.push({ s, t: 1.05, line: [...line, ...Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * (Math.PI / 2); return [Math.cos(a) * W, crown - Math.sin(a) * W]; })] });
  }
  const mid = k => shelf(k) - 3.1, both = (x, z) => [[-x, z], [x, z]], spots = F ? [[0, 1.3], [-4.2, -3.4], [4.2, -3.4]] : [[0, 1.4], [-1.9, 1], [1.9, 1], ...both(4.2, crown + 2)];
  for (let k = 0; k < F; k++) spots.push(...both(2.9, shelf(k) - 0.6), ...exits.filter(e => e.z === shelf(k)).map(e => [e.s * 7.5, e.z - 2.6]));
  spots.push(...both(3.9, crown - 1.4), ...both(2.3, crown - 3.6), ...(level < 6 ? [[0, crown - 4.2]] : []));
  return {
    top, crown, walls, exits, spots, grown: -9 - top, ring: { x: 0, z: crown, n: P.kegs, spin: P.spin },
    bench: [-1, 1].map(s => ({ s, a: [s * 4.05, 1.5], b: [s * 2.9, 3.5] })),
    pegs: level < 2 ? [] : [...both(2.5, F ? -1.5 : -1.2), ...(F > 1 ? both(2.1, shelf(1) + 2) : []), ...(F > 2 ? both(2.1, shelf(2) + 2) : []), ...exits.map(e => [e.s * 4.3, e.z - 3.6])],
    pads: F ? [...both(4.5, -0.4), ...P.floors.map((_, k) => [(k % 2 ? 1 : -1) * 4.6, shelf(k) - 6.2])] : level > 1 ? [[0, -2.6]] : [],
    bars: level < 4 ? [] : [{ x: 0, z: mid(0), len: 1.75, spin: 1.5 }, ...(F > 1 && level > 6 ? [{ x: 0, z: mid(1), len: 1.75, spin: -1.9 }] : []), ...(F > 2 ? [{ x: 0, z: mid(2), len: 1.75, spin: 2.2 }] : [])],
    bells: level < 5 ? [] : [[0, -3.7], ...(F > 2 ? [[0, shelf(2) + 1.4]] : [])],
    gates: level < 6 ? [] : [[0, shelf(1) + 1.4], [0, crown - 4.3]],
  };
}
const near = (x, z, ax, az, bx, bz) => { const ux = bx - ax, uz = bz - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1), 0, 1), dx = x - ax - ux * t, dz = z - az - uz * t; return { t, dx, dz, d: hyp(dx, dz) }; };
/** Punta de un cofre con un ángulo dado. */
export const tip = (f, a) => [f.x + f.d * Math.cos(a) * f.len, f.z + Math.sin(a) * f.len];

export function makePinball(level, seed) {
  const r = rng(`pinball:${seed}`), P = PLAN[level - 1], M = layout(level), pull = 10.6 + level * 0.16;
  /* side es el botón que la mueve y d hacia dónde apunta: las de las salidas apuntan hacia fuera */
  const arm = (side, x, z, d, len) => ({ side, x, z, d, len, a: REST, v: 0, on: false });
  const w = { level, map: M, total: P.n, ball: { x: HOME.x, z: HOME.z, vx: 0, vz: 0 }, mode: 'ready', aim: 0, lives: LIVES, kills: 0, gems: 0, combo: 0, t: 0, save: 0, shield: 0, slimes: [], coins: [], kegs: [], over: false, done: false, launch, flip, tick,
    arms: [...[-1, 1].map(s => arm(s, s * PIVOT.x, PIVOT.z, -s, ARM)), ...M.exits.map(e => arm(e.s, e.s * (LIP + 0.2), e.z, e.s, ARM))], pegs: M.pegs.map(([x, z]) => ({ x, z, r: 0.55, hit: -9 })), bars: M.bars.map(b => ({ ...b, a: 0.6 })), bells: M.bells.map(([x, z]) => ({ x, z, r: 0.6, hit: -99 })), pads: M.pads.map(([x, z]) => ({ x, z, hit: -9 })), gates: M.gates.map(([x, z]) => ({ x, z })) };
  let ev = [], spare = 0, made = 0, born = 0, still = 0, quiet = 0, coinAt = 3, turn = 0, warp = 0, soft = -9; const ring = M.ring;
  const say = (e, o = {}) => ev.push({ e, ...o }), b = w.ball, segs = M.walls.flatMap(({ s, line }) => line.slice(1).map((q, i) => [line[i][0] * s, line[i][1], q[0] * s, q[1]]));
  for (let i = 0; i < ring.n; i++) w.kegs.push({ x: ring.x, z: ring.z, r: 0.62, a: (i / ring.n) * Math.PI * 2, pop: 0 });

  function spawn() {
    const open = M.spots.filter(([x, z]) => hyp(x - b.x, z - b.z) > 2.4 && w.slimes.every(s => hyp(s.x - x, s.z - z) > 2.6)); if (!open.length) return;
    const king = P.king && made === P.n - 1; if (king && w.slimes.length) return; const [x, z] = king ? [0, 1] : r.pick(open), hp = king ? P.king : Math.max(1, P.hp - (r() < 0.45 ? 1 : 0)); made++;
    const s = { id: ++born, x, z, hx: x, hz: z, hp, max: hp, r: king ? 1.3 : 0.78, king, a: r() * 6.28, hurt: 0, age: 0 }; w.slimes.push(s); say('spawn', { s });
  }
  for (let i = 0; i < P.at; i++) spawn();

  const limit = () => { const v = hyp(b.vx, b.vz); if (v > TOPV) { b.vx *= TOPV / v; b.vz *= TOPV / v; } };
  /** Aparta la bola y la rebota; kick añade empuje. */
  function bounce(nx, nz, deep, keep, kick = 0, ux = 0, uz = 0) { b.x += nx * deep; b.z += nz * deep; const n = (b.vx - ux) * nx + (b.vz - uz) * nz; if (n < 0) { const q = Math.max(-n * (1 + keep), -n + kick); b.vx += q * nx; b.vz += q * nz; limit(); } return -n; }
  const knock = (kind, v, o) => { if (w.t - quiet > 0.06 && v > 1.5) { quiet = w.t; say(kind, { v, ...o }); } };

  function lost(side = 0) {
    if (w.save > 0) { home(); say('saved'); return; } w.lives--; w.combo = 0; say('lost', { side }); if (!w.lives) { w.over = true; w.mode = 'over'; say('end'); } else home();
  }
  function home() { Object.assign(b, { ...HOME, vx: 0, vz: 0 }); w.mode = 'ready'; still = 0; }
  function launch() { if (w.mode !== 'ready') return false; b.vx = Math.sin(w.aim) * 23; b.vz = -Math.cos(w.aim) * 23; w.mode = 'play'; w.save = SAVE; say('launch'); return true; }
  function flip(side, on) { let moved = false; for (const f of w.arms) if (f.side === side) { moved ||= on && !f.on; f.on = on; } if (moved) say('flip', { side }); }

  function step() {
    w.t += STEP; turn += ring.spin * STEP; if (w.mode === 'ready') w.aim = Math.sin(w.t * 1.7) * 0.5;
    w.kegs.forEach(k => { k.x = ring.x + Math.cos(k.a + turn) * 1.75; k.z = ring.z + Math.sin(k.a + turn) * 1.75; k.pop = Math.max(0, k.pop - STEP * 4); });
    for (const q of w.bars) q.a += q.spin * STEP;
    for (const f of w.arms) { const to = f.on ? UP : REST, v = f.on ? -19 : 9, a = f.a; f.a = f.on ? Math.max(to, a + v * STEP) : Math.min(to, a + v * STEP); f.v = (f.a - a) / STEP; }
    for (const s of w.slimes) {
      s.age += STEP; s.hurt = Math.max(0, s.hurt - STEP * 3); if (!P.go || s.hurt) continue; const go = P.go * (s.king ? 0.7 : 1); s.a += Math.sin(w.t * 0.7 + s.id * 2) * STEP * 1.5; let x = s.x + Math.cos(s.a) * go * STEP, z = s.z + Math.sin(s.a) * go * STEP;
      if (hyp(x - s.hx, z - s.hz) > (s.king ? 0.9 : 0.75) || w.slimes.some(o => o !== s && hyp(o.x - x, o.z - z) < o.r + s.r)) s.a = Math.atan2(s.hz - s.z, s.hx - s.x) + (r() - 0.5) * 1.6; else { s.x = x; s.z = z; }
    }
    if (w.t > coinAt) { coinAt = w.t + 4 + r() * 3; if (w.coins.length < 3 + M.exits.length) { const [x, z] = r.pick(M.spots), a = r() * 6.28, c = { id: ++born, x: clamp(x + Math.cos(a) * 1.3, -4.9, 4.9), z: z + Math.sin(a) * 1.3 }; w.coins.push(c); say('coin', { c }); } }
    if (w.mode !== 'play') return;
    w.save = Math.max(0, w.save - STEP); w.shield = Math.max(0, w.shield - STEP); warp = Math.max(0, warp - STEP); b.vz += pull * STEP; b.x += b.vx * STEP; b.z += b.vz * STEP; const v = hyp(b.vx, b.vz);
    for (const [ax, az, cx, cz] of segs) { const q = near(b.x, b.z, ax, az, cx, cz); if (q.d < R && q.d) knock('wall', bounce(q.dx / q.d, q.dz / q.d, R - q.d, 0.45)); }
    if (Math.abs(b.x) > WIDE + 0.3 || b.z < M.top - 0.3) return home(); // nunca debería salirse
    for (const e of M.exits) { // salidas laterales: con el escudo puesto devuelven la bola
      if (b.x * e.s < LIP + 0.5 || b.z < e.z - 1 || b.z > e.z + LANE + 1) continue; if (w.shield > 0 && b.z > e.z + 0.9 - R) { b.z = e.z + 0.9 - R; b.vz = -15; b.vx = -e.s * 4; say('guard'); } else if (b.z > e.z + 2.1) return lost(e.s);
    }
    for (const p of w.pegs) { const dx = b.x - p.x, dz = b.z - p.z, d = hyp(dx, dz) || 0.01; if (d < R + p.r) { const n = bounce(dx / d, dz / d, R + p.r - d, 0.75, 4); if (n > 1) { p.hit = w.t; knock('peg', n, { x: p.x, z: p.z }); } } }
    for (const q of w.bars) { const cx = Math.cos(q.a) * q.len, cz = Math.sin(q.a) * q.len, c = near(b.x, b.z, q.x - cx, q.z - cz, q.x + cx, q.z + cz), deep = R + 0.28 - c.d; if (deep > 0 && c.d) { const l = (c.t * 2 - 1) * q.len * q.spin, n = bounce(c.dx / c.d, c.dz / c.d, deep, 0.65, 3, -Math.sin(q.a) * l, Math.cos(q.a) * l); if (n > 1) knock('bar', n); } }
    for (const q of w.bells) { const dx = b.x - q.x, dz = b.z - q.z, d = hyp(dx, dz) || 0.01; if (d < R + q.r) { const n = bounce(dx / d, dz / d, R + q.r - d, 0.6, 7); b.vx += (b.vx < 0 ? -1 : b.vx > 0 ? 1 : r() < 0.5 ? -1 : 1) * (Math.abs(b.vx) < 3 ? 3 + r() * 2 : 0); if (n > 0.5 && w.t - q.hit > 0.3) { q.hit = w.t; w.shield = SHIELD; say('bell', { x: q.x, z: q.z }); } } }
    for (const q of w.pads) if (b.vz < 0 && w.t - q.hit > 0.5 && hyp(b.x - q.x, b.z - q.z) < 1) { q.hit = w.t; b.vx *= 0.6; b.vz = -Math.max(23, -b.vz); say('pad', { x: q.x, z: q.z }); }
    if (!warp) for (const [i, q] of w.gates.entries()) if (hyp(b.x - q.x, b.z - q.z) < 0.75) { const o = w.gates[1 - i]; warp = 1; say('warp', { x: q.x, z: q.z, to: o }); b.x = o.x; b.z = o.z; const a = (r() - 0.5) * 2; b.vx = Math.sin(a) * 15; b.vz = -Math.cos(a) * 15; break; }
    for (const q of M.bench) { const c = near(b.x, b.z, ...q.a, ...q.b), deep = R + 0.42 - c.d; if (deep > 0 && c.d) { const n = bounce(c.dx / c.d, c.dz / c.d, deep, 0.5, w.t - soft > 1.3 ? 9 : 0); soft = w.t; if (n > 1) { q.hit = w.t; knock('bench', 9, { s: q.s }); } } }
    for (const k of w.kegs) { const dx = b.x - k.x, dz = b.z - k.z, d = hyp(dx, dz) || 0.01; if (d < R + k.r) { const n = bounce(dx / d, dz / d, R + k.r - d, 0.6, 10); if (n > 0.5) { k.pop = 1; knock('keg', 9, { x: k.x, z: k.z }); } } }
    for (const s of [...w.slimes]) {
      const dx = b.x - s.x, dz = b.z - s.z, d = hyp(dx, dz) || 0.01; if (d >= R + s.r) continue; const n = bounce(dx / d, dz / d, R + s.r - d, 0.7, 8); if (s.hurt > 0.55 || n < 1) continue;
      s.hurt = 1; s.hp--; w.combo++; if (s.hp > 0) { say('hurt', { s, x: s.x, z: s.z }); continue; }
      w.slimes.splice(w.slimes.indexOf(s), 1); w.kills++; say('kill', { s, x: s.x, z: s.z, n: w.combo }); if (w.kills === P.n) { w.done = true; w.over = true; w.mode = 'over'; say('end'); return; }
    }
    for (const c of [...w.coins]) if (hyp(b.x - c.x, b.z - c.z) < R + 0.5) { w.coins.splice(w.coins.indexOf(c), 1); w.gems++; say('gem', { c, x: c.x, z: c.z }); }
    for (const f of w.arms) {
      const q = near(b.x, b.z, f.x, f.z, ...tip(f, f.a)), deep = R + THICK - q.d; if (deep <= 0 || !q.d) continue;
      const nx = q.dx / q.d, nz = q.dz / q.d, l = q.t * f.len, sp = f.v * l, ux = -f.d * Math.sin(f.a) * sp, uz = Math.cos(f.a) * sp; const n = bounce(nx, nz, deep, f.v < -1 ? 0.35 : 0.2, 0, ux, uz); if (f.v < -1 && n > 2) knock('bat', n); w.combo = 0;
    }
    if (b.z > OUT) return lost();
    /* si se queda quieta donde no llegan los cofres, un empujón */
    still = v < 0.9 && b.z < 5.6 ? still + STEP : 0; if (still > 1.6) { still = 0; b.vx += (r() - 0.5) * 9; b.vz -= 7; say('nudge'); }
  }
  let next = 0;
  function tick(dt) { spare += Math.min(dt, 0.1); while (spare >= STEP) { spare -= STEP; step(); } if (made < P.n && w.slimes.length < P.at && w.t > next) { if (next) spawn(); next = w.t + 0.9; } else if (w.slimes.length >= P.at) next = w.t + 0.9; const out = ev; ev = []; return out; }
  return w;
}
