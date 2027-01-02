// Minigolf: genera los hoyos con semilla y mueve la bola. Sin dibujo; golf.js lo pinta.
import { rng, pointsFor } from './core.js';

export const HOLES = 3, BALL = 0.28, CUP = 0.44, FAST = 18, HALF = 1.5, EXTRA = 5;
const STEP = 1 / 240, TURN = 2.5, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
//             curvas    arena  topes  bolos  huecos  vaivén  molino (los que puede haber en cada nivel)
const PLAN = [[0, 1], [1, 1, 'arena'], [1, 2, 'tope'], [1, 2, 'arena', 'bolos'], [2, 2, 'hueco', 'arena'], [2, 3, 'vaiven', 'tope'], [2, 3, 'molino', 'arena'], [2, 3, 'hueco', 'vaiven', 'bolos'], [3, 4, 'molino', 'hueco', 'tope'], [3, 4, 'molino', 'vaiven', 'hueco', 'bolos', 'arena']];
export const golfStars = diff => (diff <= 0 ? 3 : diff <= HOLES ? 2 : 1);
/** Premio extra por cada hoyo en uno. */
export const aceBonus = level => 5 * pointsFor(level);
/** Puntos de una ronda: cada hoyo vale más cuantos menos golpes, y los hoyos en uno llevan premio aparte. list = [{ par, hits, in }] */
export const golfPoints = (level, list) => Math.round(pointsFor(level) * Math.min(16, list.reduce((s, h) => s + (h.in ? Math.max(1, 4 + h.par - h.hits) : 0), 0))) + aceBonus(level) * list.filter(h => h.in && h.hits === 1).length;

/** Eje del campo: tramos rectos y curvas. Devuelve null si se pisa a sí mismo o no cabe. */
function trail(r, turns) {
  const pts = [], runs = []; let x = 0, z = 0, a = 0, last = 0, s = 0; // a = 0 mira hacia -z
  const put = () => pts.push({ x, z, a, s, h: HALF });
  const go = (len, da) => { const n = Math.max(1, Math.round(len / 0.34)); for (let i = 0; i < n; i++) { a += da / n / 2; x += Math.sin(a) * (len / n); z -= Math.cos(a) * (len / n); a += da / n / 2; s += len / n; put(); } };
  put(); for (let i = 0; i <= turns; i++) {
    const len = turns ? r.int(i && i < turns ? 30 : 42, turns > 2 ? 62 : 80) / 10 : r.int(90, 130) / 10, from = pts.length - 1; go(len, 0); runs.push([from, pts.length - 1]);
    if (i < turns) { let d = r() < 0.5 ? -1 : 1; if (last && r() < 0.65) d = -last; last = d; const q = (r() < 0.3 ? Math.PI / 4 : Math.PI / 2) * d; go(TURN * Math.abs(q), q); }
  }
  const xs = pts.map(p => p.x), zs = pts.map(p => p.z), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...zs) - Math.min(...zs); if (w > 14 || h > 19 || w > h * 1.5) return null;
  for (let i = 0; i < pts.length; i += 2) for (let j = i + 24; j < pts.length; j += 2) if (Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) < HALF * 2 + 1.5 && pts[j].s - pts[i].s > 7) return null;
  return { pts, runs };
}

function makeHole(level, r) {
  const [lo, hi, ...kit] = PLAN[level - 1], turns = r.int(lo, hi); let way = null; while (!way) way = trail(r, turns);
  const { pts, runs } = way, end = pts.length - 1, items = [], used = new Set(), total = pts[end].s, skip = new Set();
  const spots = r.shuffle(runs.map((_, i) => i)).map(i => { const [a, b] = runs[i], lo2 = Math.max(pts[a].s, 2.6), hi2 = Math.min(pts[b].s, total - 2.4); return { i, lo: lo2, hi: hi2, len: hi2 - lo2 }; }).filter(o => o.len > 1.6).sort((a, b) => b.len - a.len);
  const at = s => pts[clamp(pts.findIndex(p => p.s >= s), 0, end)];
  for (const kind of r.shuffle(kit)) {
    const sp = spots.find(o => !used.has(o.i) && o.len > (kind === 'hueco' ? 2.6 : kind === 'molino' || kind === 'bolos' ? 3 : 1.6)); if (!sp) continue; used.add(sp.i);
    const mid = (sp.lo + sp.hi) / 2, p = at(mid), fx = Math.sin(p.a), fz = -Math.cos(p.a), nx = -fz, nz = fx, side = r() < 0.5 ? -1 : 1, o = { kind, x: p.x, z: p.z, a: p.a, nx, nz, fx, fz, side };
    if (kind === 'molino' || kind === 'bolos') for (const q of pts) if (q.s > sp.lo - 0.6 && q.s < sp.hi + 0.6) { const t = clamp(1 - Math.abs(q.s - mid) / Math.min(3, sp.len / 2 + 0.6), 0, 1); q.h = Math.max(q.h, HALF + 0.85 * Math.sin((t * Math.PI) / 2)); }
    if (kind === 'arena') Object.assign(o, { r: 1.05 + r() * 0.3, x: p.x + nx * side * 0.5, z: p.z + nz * side * 0.5 });
    if (kind === 'tope') o.bars = [{ a: [p.x + nx * side * HALF, p.z + nz * side * HALF], b: [p.x + nx * side * -0.05, p.z + nz * side * -0.05], r: 0.24 }];
    if (kind === 'bolos') o.pegs = [[0, 0], [-1, 0.95], [1, 0.95]].map(([u, v]) => ({ x: p.x + nx * u * 1.15 + fx * v, z: p.z + nz * u * 1.15 + fz * v, r: 0.36 }));
    if (kind === 'vaiven') Object.assign(o, { w: 0.55, reach: HALF - 0.62, v: 1.1 + level * 0.07, ph: r() * 6 });
    if (kind === 'molino') Object.assign(o, { w: 1.55, v: (0.9 + level * 0.06) * side, ph: r() * 6 });
    if (kind === 'hueco') { const from = Math.max(sp.lo, mid - 1.9), to = Math.min(sp.hi, mid + 1.9); pts.forEach((q, i) => { if (q.s >= from && q.s < to) skip.add(side * (i + 1)); }); }
    items.push(o);
  }
  /* bordes: se recorre el campo por un lado, se rodea el hoyo y se vuelve por el otro */
  const edge = (p, sd) => ({ x: p.x + Math.cos(p.a) * p.h * sd, z: p.z + Math.sin(p.a) * p.h * sd }), rim = [], E = pts[end];
  pts.forEach((p, i) => rim.push({ ...edge(p, -1), open: skip.has(-(i + 1)) }));
  for (let i = 1; i < 10; i++) { const t = E.a + Math.PI + (i / 10) * Math.PI; rim.push({ x: E.x + Math.cos(t) * E.h, z: E.z + Math.sin(t) * E.h, open: false }); }
  for (let i = end; i >= 0; i--) rim.push({ ...edge(pts[i], 1), open: i > 0 && skip.has(i) });
  const S = at(1.1), segs = rim.map((p, i) => { const q = rim[(i + 1) % rim.length]; return { a: [p.x, p.z], b: [q.x, q.z], r: 0, open: p.open }; });
  const hard = items.filter(o => o.kind !== 'arena').length;
  return { pts, rim, segs, items, tee: { x: S.x, z: S.z }, cup: { x: E.x, z: E.z }, par: turns + 1 + (hard > 1 || (hard && turns < 2) || !turns ? 1 : 0), turns };
}
export const makeCourse = (level, seed) => { const r = rng(`golf:${level}:${seed}`); return Array.from({ length: HOLES }, () => makeHole(level, r)); };

const inside = (rim, x, z) => { let c = false; for (let i = 0, j = rim.length - 1; i < rim.length; j = i++) { const a = rim[i], b = rim[j]; if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c; } return c; };
/** Distancia de un punto a una barra, con el punto más cercano. */
const near = (s, x, z) => { const [ax, az] = s.a, dx = s.b[0] - ax, dz = s.b[1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), px = ax + dx * t, pz = az + dz * t; return { px, pz, d: Math.hypot(x - px, z - pz) }; };

/** Cuánto tapa la bola un personaje de medio ancho `half` puesto en la dirección b, a distancia d, visto desde la cámara (cam, unitario, de la bola hacia ella). */
export const covers = (b, d, half, cam) => { const x = Math.sin(b), z = -Math.cos(b), front = (x * cam.x + z * cam.z) * d, side = Math.abs(x * cam.z - z * cam.x) * d; return front > 0.05 ? Math.max(0, half + BALL - side) : 0; };
/** Dónde se coloca quien golpea: a un lado de la bola o algo por detrás, nunca entre ella y la cámara. prev = opción actual, para no ir cambiando de lado. */
export function stance(w, aim, half, cam, prev) {
  const d = half + 0.36; let best = null;
  for (let i = 0; i < 10; i++) {
    const turn = (i % 2 ? -1 : 1) * (Math.PI / 2 + (i >> 1) * 0.37), b = aim + turn, x = w.x + Math.sin(b) * d, z = w.z - Math.cos(b) * d, ok = w.inside(x, z), hid = covers(b, d, half, cam), cost = (hid ? 20 + hid * 40 : 0) + (ok ? 0 : 6) + (i >> 1) * 0.5 - (i === prev ? 0.4 : 0);
    if (!best || cost < best.cost) best = { cost, x, z, b, d, i, ok };
  }
  return best;
}

/** Partida de un hoyo: hit(ángulo, fuerza 0 a 1) y tick(dt), que devuelve lo que pasó. */
export function playHole(hole) {
  const w = { hole, x: hole.tee.x, z: hole.tee.z, vx: 0, vz: 0, t: 0, hits: 0, move: false, in: false, out: false, bars: [], inside: (x, z) => inside(hole.rim, x, z) };
  let ev = [], spare = 0, back = { x: w.x, z: w.z }, hush = -1, roll = 0;
  const fixed = hole.items.flatMap(o => o.bars || []), pegs = hole.items.flatMap(o => o.pegs || []), sand = hole.items.filter(o => o.kind === 'arena');
  /* vaivenes y molinos: barras que cambian con el tiempo */
  const moving = t => hole.items.flatMap(o => {
    if (o.kind === 'vaiven') { const u = Math.sin(t * o.v + o.ph) * o.reach, du = Math.cos(t * o.v + o.ph) * o.reach * o.v, c = [o.x + o.nx * u, o.z + o.nz * u]; return [{ o, u, a: [c[0] - o.nx * o.w, c[1] - o.nz * o.w], b: [c[0] + o.nx * o.w, c[1] + o.nz * o.w], r: 0.26, vel: () => [o.nx * du, o.nz * du] }]; }
    if (o.kind === 'molino') { const a = t * o.v + o.ph, c = Math.cos(a) * o.w, s = Math.sin(a) * o.w; return [{ o, a: [o.x - c, o.z - s], b: [o.x + c, o.z + s], r: 0.2, ang: a, vel: (x, z) => [-(z - o.z) * o.v, (x - o.x) * o.v] }]; }
    return [];
  });
  w.bars = moving(0);
  const say = (e, o = {}) => ev.push({ e, ...o });
  function push(px, pz, R, e, vel) {
    let nx = w.x - px, nz = w.z - pz, d = Math.hypot(nx, nz); if (d >= R || d < 1e-7) return; nx /= d; nz /= d; w.x = px + nx * R; w.z = pz + nz * R;
    const [ux, uz] = vel || [0, 0], v = (w.vx - ux) * nx + (w.vz - uz) * nz; if (v < 0) { w.vx -= (1 + e) * v * nx; w.vz -= (1 + e) * v * nz; if (-v > 0.8 && w.t - hush > 0.05) { hush = w.t; say('wall', { v: -v }); } }
  }
  function step() {
    w.t += STEP; w.bars = moving(w.t);
    if (!w.move) { if (w.in || w.out) return; for (const b of w.bars) { const n = near(b, w.x, w.z); if (n.d < b.r + BALL) { push(n.px, n.pz, b.r + BALL, 0.3, b.vel(n.px, n.pz)); w.move = true; roll = 0; } } if (!w.move) return; }
    w.x += w.vx * STEP; w.z += w.vz * STEP; roll += STEP;
    for (const s of hole.segs) if (!s.open) { const n = near(s, w.x, w.z); if (n.d < BALL) push(n.px, n.pz, BALL, 0.76); }
    for (const s of fixed) { const n = near(s, w.x, w.z); push(n.px, n.pz, s.r + BALL, 0.76); }
    for (const s of w.bars) { const n = near(s, w.x, w.z); push(n.px, n.pz, s.r + BALL, 0.7, s.vel(n.px, n.pz)); }
    for (const p of pegs) push(p.x, p.z, p.r + BALL, 1.05);
    const dx = hole.cup.x - w.x, dz = hole.cup.z - w.z, d = Math.hypot(dx, dz); let v = Math.hypot(w.vx, w.vz);
    if (d < CUP && v < 8.5) { w.move = false; w.in = true; w.vx = w.vz = 0; w.x = hole.cup.x; w.z = hole.cup.z; say('in'); return; }
    if (d < CUP + 0.2 && v < 3) { w.vx += (dx / d) * 9 * STEP; w.vz += (dz / d) * 9 * STEP; }
    if (!inside(hole.rim, w.x, w.z) && hole.segs.every(s => s.open || near(s, w.x, w.z).d > BALL * 0.9)) { w.move = false; w.out = true; say('splash', { x: w.x, z: w.z, vx: w.vx, vz: w.vz }); return; }
    const slow = (sand.some(o => Math.hypot(w.x - o.x, w.z - o.z) < o.r) ? 20 : 4.3) * STEP; v = Math.hypot(w.vx, w.vz);
    if (v <= slow || roll > 14) { w.vx = w.vz = 0; w.move = false; if (!w.bars.some(b => near(b, w.x, w.z).d < b.r + BALL + 0.01)) { back = { x: w.x, z: w.z }; say('rest'); } } else { w.vx -= (w.vx / v) * slow; w.vz -= (w.vz / v) * slow; }
  }
  w.hit = (a, power) => { if (w.move || w.in || w.out) return false; back = { x: w.x, z: w.z }; const v = FAST * clamp(power, 0.06, 1); w.vx = Math.sin(a) * v; w.vz = -Math.cos(a) * v; w.move = true; roll = 0; w.hits++; return true; };
  w.reset = () => { Object.assign(w, back, { vx: 0, vz: 0, out: false, move: false }); };
  w.tick = dt => { ev = []; spare += Math.min(dt, 0.1); while (spare >= STEP) { spare -= STEP; step(); } return ev; };
  return w;
}
