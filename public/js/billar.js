// Billar: reglas, rebotes y rival de la mesa, sin dibujo. taco.js lo pinta y lo maneja.
import { rng, pointsFor } from './core.js';

export const W = 5, L = 10, R = 0.37, FAST = 27, SPOT = 5, MIN = 0.07;
const STEP = 1 / 240, DRAG = 3.4, BOUNCE = 0.8, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
/** Rival y mesa de cada nivel. */
export const FOES = [
  ['pingu', 'Pingüino', 'verde'], ['cactus', 'Cactus', 'verde'], ['gato', 'Gato', 'verde'], ['buho', 'Búho', 'azul'], ['dino', 'Dino', 'azul'],
  ['robot', 'Robot', 'azul'], ['pirata', 'Pirata', 'rojo'], ['monstruo', 'Monstruo', 'rojo'], ['alien', 'Extraterrestre', 'noche'], ['leon', 'Rey león', 'noche'],
].map(([id, name, felt]) => ({ id, name, felt }));
/** Bolas de cada jugador, además de la negra. */
export const ballsAt = level => 3 + Math.floor((level - 1) / 2);
export const poolPoints = (level, { mine, left, total, won }) => Math.round(pointsFor(level) * ((mine / total) * 5 + (won ? 3 + (left / total) * 4 : 0)));
export const poolStars = ({ left, total, won }) => (!won ? 0 : left >= total / 2 ? 3 : left ? 2 : 1);

/** Troneras: x, z, cuánto miden y desde dónde se entra bien. */
export const HOLES = [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]].map(([x, z]) => (z ? { x: x * (W + 0.2), z: z * (L + 0.2), r: 0.62, in: { x: x * (W - 0.3), z: z * (L - 0.3) } } : { x: x * (W + 0.5), z: 0, r: 0.64, side: true, in: { x: x * (W + 0.05), z: 0 } }));
const CORNER = 1, MID = 0.82;
/** Bandas: tramos rectos con las esquinas de cada tronera abiertas. */
export const RAILS = [-1, 1].flatMap(s => [
  [[s * (-W + CORNER - 0.5), s * (L + 0.55)], [s * (-W + CORNER), s * L], [s * (W - CORNER), s * L], [s * (W - CORNER + 0.5), s * (L + 0.55)]],
  ...[-1, 1].map(t => [[s * (W + 0.55), t * (L - CORNER + 0.5)], [s * W, t * (L - CORNER)], [s * W, t * MID], [s * (W + 0.6), t * (MID - 0.18)]]),
]);
const SEGS = RAILS.flatMap(l => l.slice(1).map((b, i) => [...l[i], ...b]));
/** Dirección a partir del ángulo: 0 mira hacia arriba de la mesa. */
export const way = a => ({ x: Math.sin(a), z: -Math.cos(a) });
const face = (x, z) => Math.atan2(x, -z);

/** Avanza un instante todas las bolas. say(evento) avisa de choques y troneras. */
function slide(balls, say) {
  for (const b of balls) {
    if (b.in) continue; b.x += b.vx * STEP; b.z += b.vz * STEP; const v = hyp(b.vx, b.vz); if (!v) continue;
    const k = Math.max(0, v - DRAG * STEP) / v; b.vx *= k; b.vz *= k;
    const h = HOLES.find(q => hyp(b.x - q.x, b.z - q.z) < q.r) || (Math.abs(b.x) > W + 0.9 || Math.abs(b.z) > L + 0.9 || (v < 0.8 && (Math.abs(b.x) > W || Math.abs(b.z) > L)) ? HOLES.reduce((p, q) => (hyp(b.x - q.x, b.z - q.z) < hyp(b.x - p.x, b.z - p.z) ? q : p)) : null);
    if (h) { b.in = true; b.vx = b.vz = 0; say({ e: 'in', b, h, v }); continue; }
    if (Math.abs(b.x) < W - R && Math.abs(b.z) < L - R) continue;
    for (const [ax, az, cx, cz] of SEGS) {
      const ux = cx - ax, uz = cz - az, t = clamp(((b.x - ax) * ux + (b.z - az) * uz) / (ux * ux + uz * uz), 0, 1), dx = b.x - ax - ux * t, dz = b.z - az - uz * t, d = hyp(dx, dz); if (d >= R || !d) continue;
      const nx = dx / d, nz = dz / d, n = b.vx * nx + b.vz * nz; b.x += nx * (R - d); b.z += nz * (R - d); if (n < 0) { b.vx -= (1 + BOUNCE) * n * nx; b.vz -= (1 + BOUNCE) * n * nz; say({ e: 'rail', b, v: -n }); }
    }
  }
  for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
    const a = balls[i], b = balls[j]; if (a.in || b.in) continue; const dx = b.x - a.x, dz = b.z - a.z; if (dx > 2 * R || dx < -2 * R || dz > 2 * R || dz < -2 * R) continue; const d = hyp(dx, dz); if (d >= 2 * R || !d) continue;
    const nx = dx / d, nz = dz / d, o = (2 * R - d) / 2, n = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; a.x -= nx * o; a.z -= nz * o; b.x += nx * o; b.z += nz * o;
    if (n > 0) { const q = n * 0.97; a.vx -= q * nx; a.vz -= q * nz; b.vx += q * nx; b.vz += q * nz; say({ e: 'hit', a, b, v: n, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }); }
  }
}

/** Hasta dónde llega la blanca en línea recta: la bola o banda que toca y hacia dónde sale lo golpeado. */
export function trace(balls, a) {
  const c = balls[0], d = way(a); let t = Math.min(d.x ? ((Math.sign(d.x) * (W - R)) - c.x) / d.x : 1e9, d.z ? ((Math.sign(d.z) * (L - R)) - c.z) / d.z : 1e9), hit = null;
  for (const b of balls) { if (b === c || b.in) continue; const x = b.x - c.x, z = b.z - c.z, m = x * d.x + z * d.z, q = x * x + z * z - m * m; if (m <= 0 || q >= 4 * R * R) continue; const k = m - Math.sqrt(4 * R * R - q); if (k < t) { t = Math.max(0, k); hit = b; } }
  const x = c.x + d.x * t, z = c.z + d.z * t; return { x, z, t, hit, ...(hit && { nx: (hit.x - x) / (2 * R), nz: (hit.z - z) / (2 * R) }) };
}

/** Partida. Tus bolas son las lisas (kind 1) y las del rival las rayadas (kind -1); la negra es 0 y la blanca 9. */
export function makeTable(level, seed) {
  const r = rng(`billar:${seed}`), n = ballsAt(level), k = (level - 1) / 9, balls = [{ id: 0, kind: 9, x: 0, z: SPOT, vx: 0, vz: 0, in: false }];
  const w = { level, total: n, balls, turn: 1, shots: 1, mode: 'aim', won: null, t: 0, hits: 0, tick, shoot, plan, goal, count, legal };
  /* triángulo de salida con la negra en el centro */
  const kinds = r.shuffle(Array.from({ length: n * 2 }, (_, i) => (i % 2 ? 1 : -1))), num = { 1: 0, '-1': 0 }; kinds.splice(4, 0, 0);
  for (let i = 0, row = 0, c = 0; i < kinds.length; i++) { const kind = kinds[i]; balls.push({ id: i + 1, kind, n: kind ? num[kind]++ : 7, x: (c - row / 2) * (2 * R + 0.015), z: -SPOT + 1 - row * (R * Math.sqrt(3) + 0.012), vx: 0, vz: 0, in: false }); if (c++ === row) { row++; c = 0; } }

  let ev = [], spare = 0, first = null, sunk = [], clock = 0;
  const say = o => ev.push(o), left = side => balls.filter(b => b.kind === side && !b.in).length;
  function count(side) { return n - left(side); }
  /** Qué bolas le tocan a cada uno: las suyas y, cuando no le quedan, la negra. */
  function goal(side = w.turn) { return left(side) ? side : 0; }
  function legal(b, side = w.turn) { return b.kind === goal(side); }
  const free = (x, z, me) => balls.every(b => b === me || b.in || hyp(b.x - x, b.z - z) > 2 * R + 0.02);
  function respot(b, z) { b.in = false; b.vx = b.vz = 0; for (let i = 0; i < 60; i++) { const q = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * 0.4; if (free(q, z, b)) { b.x = q; b.z = z; return; } } b.x = 0; b.z = z; }
  function shoot(a, power) { if (w.mode !== 'aim') return false; const d = way(a), v = FAST * clamp(power, MIN, 1); balls[0].vx = d.x * v; balls[0].vz = d.z * v; w.mode = 'roll'; first = null; sunk = []; clock = 0; w.hits++; w.aimed = goal(); return true; }

  function settle() {
    const side = w.turn, want = w.aimed, cue = balls[0], black = balls.find(b => !b.kind), own = sunk.some(b => b.kind === side), opening = w.hits === 1;
    const foul = cue.in ? 'blanca' : sunk.includes(black) && want ? 'negra' : !first ? 'nada' : first.kind !== want && !opening ? 'otra' : '';
    if (sunk.includes(black) && !want && !foul) { w.mode = 'over'; w.won = side > 0; say({ e: 'over', won: w.won }); return; }
    if (black.in) respot(black, -SPOT); if (cue.in) respot(cue, SPOT);
    let passed = true; if (foul) { w.turn = -side; w.shots = 2; } else if (own) passed = false; else if (--w.shots > 0) passed = false; else { w.turn = -side; w.shots = 1; }
    w.mode = 'aim'; say({ e: 'turn', side: w.turn, was: side, foul, own, passed, black: goal() === 0 });
  }
  function tick(dt) {
    ev = []; if (w.mode !== 'roll') { w.t += w.mode === 'aim' ? dt : 0; return ev; } w.t += dt; clock += dt; spare += Math.min(dt, 0.1);
    while (spare >= STEP && w.mode === 'roll') { spare -= STEP; slide(balls, o => { if (o.e === 'in') sunk.push(o.b); if (o.e === 'hit' && !first && (o.a.kind === 9 || o.b.kind === 9)) first = o.a.kind === 9 ? o.b : o.a; say(o); }); if (balls.every(b => b.in || (!b.vx && !b.vz)) || clock > 25) { for (const b of balls) b.vx = b.vz = 0; settle(); } }
    return ev;
  }

  /** Mejor tiro que ve quien tiene el turno: { a, p, ease }. */
  const clear = (x0, z0, x1, z1, skip) => { const ux = x1 - x0, uz = z1 - z0, d = hyp(ux, uz) || 1; return balls.every(b => { if (b.in || skip.includes(b)) return true; const t = clamp(((b.x - x0) * ux + (b.z - z0) * uz) / (d * d), 0, 1); return hyp(b.x - x0 - ux * t, b.z - z0 - uz * t) > 2 * R * 0.98; }); };
  function options() {
    const c = balls[0], out = [];
    for (const t of balls) { if (t.in || t === c || !legal(t)) continue; for (const h of HOLES) {
      const q = h.in, hx = q.x - t.x, hz = q.z - t.z, d2 = hyp(hx, hz) || 0.01, dx = hx / d2, dz = hz / d2, gx = t.x - dx * 2 * R, gz = t.z - dz * 2 * R, cx = gx - c.x, cz = gz - c.z, d1 = hyp(cx, cz) || 0.01, cut = (cx * dx + cz * dz) / d1;
      if (cut < 0.2 || (h.side && Math.abs(dx) < 0.55) || !clear(c.x, c.z, gx, gz, [c, t]) || !clear(t.x, t.z, q.x, q.z, [c, t])) continue;
      const v = Math.sqrt(2 * DRAG * d2) + 4, p = Math.sqrt((v / cut) ** 2 + 2 * DRAG * d1) / FAST; out.push({ a: face(cx, cz), p: clamp(p, 0.15, 1), ease: (cut * (h.side ? Math.abs(dx) * 0.7 : 1)) / (d1 * d2 * 0.12 + d1 * 0.3 + d2 * 0.3 + 1) });
    } }
    return out.sort((x, y) => y.ease - x.ease);
  }
  /** Sin tiro claro: busca por bandas cómo tocar al menos una de las suyas. */
  function rescue() {
    const good = []; for (let i = 0; i < 90; i++) { const a = (i / 90) * Math.PI * 2, d = way(a), copy = balls.map(b => ({ ...b })); copy[0].vx = d.x * 20; copy[0].vz = d.z * 20; let got = null; for (let s = 0; s < 480 && !got; s++) slide(copy, o => { if (o.e === 'hit' && !got) got = o.a.kind === 9 ? o.b : o.a; if (o.e === 'in') got ||= { kind: 9 }; }); if (got && legal(got)) good.push(a); }
    return good.length ? { a: r.pick(good), p: 0.55 + r() * 0.3, ease: 0 } : { a: r() * 6.28, p: 0.6, ease: 0 };
  }
  function plan(err = 0.075 * (1 - k) ** 1.5 + 0.006, blind = 0.45 * (1 - k)) {
    if (w.hits === 0) return { a: (r() - 0.5) * 0.04, p: 1, ease: 1 };
    const l = options(), best = l.length ? (r() < blind ? r.pick(l) : l[0]) : rescue(), g = (r() + r() + r() - 1.5) * 1.15; return { ...best, a: best.a + g * err, p: clamp(best.p * (1 + (r() - 0.5) * 0.3 * (1 - k)), 0.12, 1) };
  }
  return w;
}
