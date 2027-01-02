// Golazo: simulación del fútbol de mesa, sin dibujo. Tú defiendes la portería de z positiva y el rival la de z negativa.
import { rng, pointsFor } from './core.js';

export const W = 6, L = 10, G = 3.4, BALL = 0.54, MAN = 1, POST = 0.32, CURVE = 2, GOALS = 5, TIME = 90, GOLD = 45;
const STEP = 1 / 240, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Rival y campo de cada nivel. */
export const RIVALS = [
  ['hongo', 'Seta', 'arena'], ['rana', 'Rana', 'arena'], ['abeja', 'Abeja', 'arena'], ['conejo', 'Conejo', 'cesped'], ['panda', 'Panda', 'cesped'],
  ['pulpo', 'Pulpo', 'cesped'], ['pingu', 'Pingüino', 'nieve'], ['tiburon', 'Tiburón', 'nieve'], ['ninja', 'Ninja', 'nieve'], ['dragon', 'Dragón', 'noche'],
].map(([id, name, land]) => ({ id, name, land }));
/** Postes redondos en mitad del campo, desde el nivel 4. */
export const PEGS = [[], [], [], [[-3.4, 0], [3.4, 0]], [[0, 0]], [[-3.6, 0], [3.6, 0]], [[-2.4, 0], [2.4, 0]], [[-4, 1.6], [4, -1.6]], [[-3, 0], [0, 0], [3, 0]], [[-3.6, 0], [3.6, 0]]].map(l => l.map(([x, z]) => ({ x, z, r: 0.55 })));
const won = s => s[0] > s[1];
export const soccerPoints = (level, [a, b]) => Math.round(a * 1.5 * pointsFor(level) + (a > b ? Math.max(1, GOALS - b) * pointsFor(level) : 0));
export const soccerStars = ([a, b]) => (a <= b ? 0 : b < 2 ? 3 : b < 4 ? 2 : 1);

export function makeMatch(level, seed) {
  const r = rng(`futbol:${seed}`), k = ((level - 1) / 9) ** 1.25, pegs = PEGS[level - 1], top = 25 + 6 * k;
  const ai = { speed: 4.6 + 7.4 * k, err: 1.9 * (1 - k) + 0.45, think: 0.55 - 0.4 * k, hot: 7 + 13 * k, next: 0, ex: 0, aim: 0 };
  const w = { level, ball: { x: 0, z: 2.6, vx: 0, vz: 0 }, me: { x: 0, z: 6.5, vx: 0, vz: 0 }, cpu: { x: 0, z: -6.5, vx: 0, vz: 0 }, score: [0, 0], t: 0, left: TIME, gold: false, over: false, wait: 0, pegs, tick };
  let ev = [], spare = 0, hush = 0, still = 0, goldAt = 0;

  function place(own) { Object.assign(w.ball, { x: 0, z: own ? 2.6 : -2.6, vx: 0, vz: 0 }); if (pegs.some(p => !p.x)) w.ball.x = 0; still = 0; }
  const say = (e, o = {}) => ev.push({ e, ...o });
  const knock = (kind, v) => { if (w.t - hush > 0.05 && v > 1) { hush = w.t; say(kind, { v }); } };

  /* rebote contra algo redondo, quieto o en movimiento */
  function bounce(b, o, R, e, kind) {
    let nx = b.x - o.x, nz = b.z - o.z, d = Math.hypot(nx, nz); if (d >= R) return false; if (d < 1e-6) { nx = 0; nz = 1; d = 1; }
    nx /= d; nz /= d; b.x = o.x + nx * R; b.z = o.z + nz * R; const v = (b.vx - (o.vx || 0)) * nx + (b.vz - (o.vz || 0)) * nz;
    if (v < 0) { b.vx -= (1 + e) * v * nx; b.vz -= (1 + e) * v * nz; knock(kind, -v); } return true;
  }
  function walls(b) {
    const X = W - BALL, Z = L - BALL, ax = Math.abs(b.x), az = Math.abs(b.z), sx = Math.sign(b.x) || 1, sz = Math.sign(b.z) || 1;
    if (az > Z && ax < G) { // boca de la portería
      for (const s of [-1, 1]) bounce(b, { x: s * G, z: sz * L }, BALL + POST, 0.8, 'post');
      if (az > L && Math.abs(b.x) > G - BALL) { b.x = Math.sign(b.x) * (G - BALL); b.vx *= -0.4; } return;
    }
    if (ax > W - CURVE && az > L - CURVE) { // esquina redondeada
      const cx = sx * (W - CURVE), cz = sz * (L - CURVE), dx = b.x - cx, dz = b.z - cz, d = Math.hypot(dx, dz), m = CURVE - BALL;
      if (d > m) { const nx = dx / d, nz = dz / d, v = b.vx * nx + b.vz * nz; b.x = cx + nx * m; b.z = cz + nz * m; if (v > 0) { b.vx -= 1.88 * v * nx; b.vz -= 1.88 * v * nz; knock('wall', v); } } return;
    }
    if (ax > X) { b.x = sx * X; if (b.vx * sx > 0) { knock('wall', Math.abs(b.vx)); b.vx *= -0.9; } }
    if (az > Z) { b.z = sz * Z; if (b.vz * sz > 0) { knock('wall', Math.abs(b.vz)); b.vz *= -0.9; } }
  }
  /** Lleva un jugador hacia un punto sin salir de su mitad. */
  function drive(p, side, to, speed, dt) {
    const tx = clamp(to.x, -W + MAN, W - MAN), tz = side * clamp(side * to.z, MAN, L - MAN + 0.35), dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), m = Math.min(d, speed * dt), ox = p.x, oz = p.z;
    if (d > 1e-5) { p.x += (dx / d) * m; p.z += (dz / d) * m; }
    for (const g of pegs) { const ax = p.x - g.x, az = p.z - g.z, q = Math.hypot(ax, az), R = MAN + g.r; if (q < R) { p.x = g.x + (ax / (q || 1)) * R; p.z = g.z + ((q ? az : side) / (q || 1)) * R; } }
    p.vx += ((p.x - ox) / dt - p.vx) * 0.35; p.vz += ((p.z - oz) / dt - p.vz) * 0.35;
  }
  function think() {
    const b = w.ball, c = w.cpu, v = Math.hypot(b.vx, b.vz);
    if (w.t >= ai.next) { ai.next = w.t + ai.think * (0.7 + r() * 0.6); ai.ex = (r() - 0.5) * 2 * ai.err; ai.aim = (r() - 0.5) * 2 * (G - 0.7) + (r() - 0.5) * ai.err * 4; }
    if (b.z < 0.9 && b.z < c.z - 0.3) return [{ x: b.x + (c.x >= b.x ? 2.1 : -2.1), z: b.z - 2.6 }, ai.speed * 1.1]; // se le pasó: la rodea por detrás
    if (b.z < 0.9 && (v < ai.hot || b.z > c.z && b.vz > -2 && v < ai.hot * 1.3)) {
      const dx = ai.aim - b.x, dz = L - b.z, d = Math.hypot(dx, dz), nx = dx / d, nz = dz / d, R = MAN + BALL, hx = b.x - c.x, hz = b.z - c.z, h = Math.hypot(hx, hz) || 1;
      if ((hx * nx + hz * nz) / h > 0.95 && h < R + 2.4) return [{ x: b.x + nx * 1.5, z: b.z + nz * 1.5 }, ai.speed * 1.5];
      return [{ x: b.x - nx * (R + 1), z: b.z - nz * (R + 1) }, ai.speed];
    }
    let x = b.x * 0.55; if (b.vz < -1) { const t = (b.z - (-L + 2)) / -b.vz; x = b.x + b.vx * t; const X = W - BALL; for (let i = 0; i < 4 && Math.abs(x) > X; i++) x = Math.sign(x) * 2 * X - x; x = b.x * 0.55 * (1 - k) + x * (0.35 + 0.65 * k); }
    return [{ x: clamp(x + ai.ex, -G - 0.4, G + 0.4), z: -L + 2 + (b.z > 3 ? 1 : 0) }, ai.speed];
  }
  function step(want) {
    const b = w.ball, dt = STEP; w.t += dt;
    drive(w.me, 1, want || w.me, 36, dt);
    if (w.wait > 0) { w.wait -= dt; drive(w.cpu, -1, { x: 0, z: -6.5 }, 8, dt); b.x += b.vx * dt; b.z += b.vz * dt; b.vx *= 0.97; b.vz *= 0.97; walls(b); b.z = clamp(b.z, -L - 1, L + 1); if (w.wait <= 0) { if (w.over) say('end'); else { place(w.own); say('kick'); } } return; }
    if (w.gold && w.t - goldAt > GOLD) { w.over = true; w.wait = 1.6; say('time'); return; } // nadie marcó: empate
    if (!w.gold) { w.left = Math.max(0, w.left - dt); if (!w.left) { if (w.score[0] === w.score[1]) { w.gold = true; goldAt = w.t; say('gold'); } else { w.over = true; w.wait = 1.6; say('time'); return; } } }
    const [to, sp] = think(); drive(w.cpu, -1, to, sp, dt);
    b.x += b.vx * dt; b.z += b.vz * dt; const f = Math.exp(-0.2 * dt); b.vx *= f; b.vz *= f;
    const hit = bounce(b, w.me, MAN + BALL, 0.8, 'hit') | bounce(b, w.cpu, MAN + BALL, 0.8, 'hit'); for (const p of pegs) bounce(b, p, p.r + BALL, 0.95, 'post');
    walls(b);
    for (const p of [w.me, w.cpu]) { const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz); if (d < MAN + BALL - 0.01) { const e = (MAN + BALL - d) / (d || 1); p.x += dx * e; p.z += dz * e; } } // balón contra la pared: cede el jugador
    const v = Math.hypot(b.vx, b.vz); if (v > top) { b.vx *= top / v; b.vz *= top / v; }
    still = hit || v > 0.4 ? 0 : still + dt; if (still > 9 && b.z < 1) place(false); // por si nadie la alcanza
    if (Math.abs(b.z) > L + 0.35 && Math.abs(b.x) < G) {
      const mine = b.z < 0; w.score[mine ? 0 : 1]++; w.own = !mine; w.wait = 1.9; if (w.gold || Math.max(...w.score) >= GOALS) w.over = true; say('goal', { mine, x: b.x, z: b.z });
    }
  }
  function tick(dt, want) { ev = []; spare += Math.min(dt, 0.1); while (spare >= STEP) { spare -= STEP; step(want); if (ev.some(e => e.e === 'end')) break; } return ev; }
  return Object.assign(w, { won: () => won(w.score) });
}
