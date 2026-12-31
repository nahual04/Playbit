// Volantazo, sin interfaz: carretera con semilla, velocidad y puntos. Los rivales de un reto recorren la misma.
import { rng } from './core.js';

export const LANES = [-4.65, -1.55, 1.55, 4.65]; // 0 y 1 vienen de frente; 2 y 3 van en tu sentido
export const GAS = 5, LOSS = { fence: 10, hole: 8, oil: 5 }, MAX = 1000, VIEW = 150;
/** Velocidad (m/s) según lo recorrido: sale a 25 y gana 0.42 cada segundo, sin tope. */
export const speedAt = s => Math.sqrt(625 + 0.84 * Math.max(0, s));
/* Cada objeto se cruza contigo al recorrer `d` metros. Antes está a (d - s) * k metros por delante:
   k es menor que 1 si avanza en tu sentido y mayor si viene de frente. */
export const rateOf = (kind, lane) => (kind !== 'car' ? 1 : lane < 2 ? 1.35 : 0.7);
export const CARS = { sedan: 4.9, rayas: 4.9, taxi: 4.9, policia: 4.9, helados: 5.6, bus: 8 }; // tipo: largo
const TYPES = ['sedan', 'sedan2', 'rayas', 'taxi', 'policia', 'helados', 'bus'];
export const lenOf = type => CARS[type.replace(/\d$/, '')];
/** Un coche no puede atravesar una barricada a la vista. */
const clash = (fence, car) => { const s = (fence.d - car.k * car.d) / (1 - car.k), z = fence.d - s; return fence.lane === car.lane && z > -14 && z < VIEW; };

export function makeRoad(seed) {
  const r = rng(`drive:${seed}`), recent = []; let d = 95, id = 0, free = [0, 1, 2, 3];
  /** Siguiente fila de objetos. Siempre deja un carril libre al que da tiempo a llegar. */
  const row = () => {
    const hard = Math.min(1, d / 3500), x = r(), n = x < 0.04 + 0.2 * hard ? 3 : x < 0.3 + 0.35 * hard ? 2 : 1, out = [], near = l => l.some(o => free.some(f => Math.abs(f - o) <= (hard < 0.5 ? 1 : 2)));
    let open; do { open = r.shuffle([0, 1, 2, 3]).slice(n); } while (!near(open));
    let spill = null; if (open.length > 1 && r() < 0.42) { const l = r.pick(open), rest = open.filter(o => o !== l); if (near(rest)) { spill = l; open = rest; } } // charco o bache
    for (const lane of [0, 1, 2, 3].filter(l => l !== spill && !open.includes(l))) {
      const fence = { id: id++, d, lane, kind: 'fence', k: 1 }, car = { id: id++, d, lane, kind: 'car', type: r.pick(TYPES), k: rateOf('car', lane) };
      if (r() < 0.24 && !recent.some(o => o.kind === 'car' && clash(fence, o))) out.push(fence);
      else if (!recent.some(o => o.kind === 'fence' && clash(o, car))) out.push(car);
    }
    if (spill !== null) out.push({ id: id++, d, lane: spill, kind: r() < 0.5 ? 'oil' : 'hole', k: 1 });
    if (r() < 0.3) out.push({ id: id++, d, lane: r.pick(open), kind: 'gas', k: 1 }); // de uno en uno
    const res = { d, open, items: out }; free = open; recent.push(...out); while (recent[0]?.d < d - 260) recent.shift();
    d += (18 + speedAt(d) * 0.7) * (0.92 + r() * 0.38);
    return res;
  };
  return { row, /** Objetos que ya hay que tener preparados al ir por el metro s. */ until(s) { const a = []; while (d < s + VIEW / 0.7 + 10) a.push(...row().items); return a; } };
}
export const driveStars = p => (p >= 160 ? 3 : p >= 90 ? 2 : p >= 40 ? 1 : 0);

/* ---------- policía ---------- */
const BACK = 8.6, NEAR = 4.7;
/** Patrulla que persigue al jugador: lo sigue, avisa, embiste por detrás y, si falla tres veces, se retira. También puede estrellarse.
    step() devuelve 'in', 'aim', 'hit', 'miss', 'wreck', 'out' o null. z es la distancia por detrás del jugador. */
export function makeCop(seed) {
  const r = rng(`poli:${seed}`), c = { on: false, mode: 'away', x: 0, z: 40, lane: 2 }; let next = 420, t = 0, hold = 0, tries = 0;
  const to = m => { c.mode = m; t = 0; }, solid = o => !o.gone && (o.kind === 'car' || o.kind === 'fence'), at = (o, s) => -(o.d - s) * o.k;
  const nearest = x => LANES.reduce((b, l, i) => (Math.abs(l - x) < Math.abs(LANES[b] - x) ? i : b), 0);
  const quit = s => { c.on = false; to('away'); next = s + r.int(500, 850); };
  const pull = (k, v, rate, dt) => { c[k] += (v - c[k]) * (1 - Math.exp(-dt * rate)); };
  c.step = (dt, { s, v, x, things, safe }) => {
    t += dt; const clear = (l, a, b) => !things.some(o => solid(o) && o.lane === l && at(o, s) > a && at(o, s) < b);
    if (c.mode === 'away') { if (s < next) return null; c.on = true; c.z = 30; tries = 0; hold = 1 + r(); c.x = LANES[c.lane = nearest(x)]; to('chase'); return 'in'; }
    const hitBy = c.z < 24 && things.find(o => solid(o) && Math.abs(LANES[o.lane] - c.x) < 1.7 && Math.abs(at(o, s) - c.z) < (o.kind === 'car' ? lenOf(o.type) / 2 : 0.3) + 2.2);
    if (hitBy) { c.by = hitBy; quit(s); return 'wreck'; }
    if (c.mode === 'chase') { // sigue al jugador, sin meterse en un carril ocupado
      const want = nearest(x), free = [0, 1, 2, 3].filter(l => clear(l, -v * 0.4, c.z + 3)); c.lane = free.includes(want) || !free.length ? want : free.reduce((a, b) => (Math.abs(LANES[b] - c.x) < Math.abs(LANES[a] - c.x) ? b : a));
      pull('x', LANES[c.lane], 5, dt); pull('z', BACK, 1.9, dt);
      const exit = [want - 1, want + 1].some(l => l >= 0 && l < 4 && clear(l, -v * 1.1, 6)); // solo embiste si hay por dónde escapar
      if (t > hold && c.z < BACK + 0.8 && !safe && exit) { c.lane = want; to('aim'); return 'aim'; }
    } else if (c.mode === 'aim') { pull('x', LANES[c.lane], 9, dt); pull('z', BACK + 1.4, 6, dt); if (t > Math.max(0.5, 0.8 - s / 20000)) to('ram'); }
    else if (c.mode === 'ram') {
      pull('x', LANES[c.lane], 9, dt); c.z -= 17 * dt; const same = Math.abs(c.x - x) < 1.75;
      if (same && c.z < NEAR) { if (!safe) { c.z = NEAR; quit(s); return 'hit'; } c.z = NEAR; }
      if (c.z < 3.1 || (same && safe && c.z <= NEAR)) { tries++; to('back'); return 'miss'; }
    } else if (c.mode === 'back') {
      if (c.z < NEAR - 0.4 && Math.abs(c.x - x) < 1.6 && !safe) { quit(s); return 'hit'; }
      pull('z', BACK, 4, dt); if (t > 0.6) { hold = 0.6 + r() * 0.9; to(tries > 2 ? 'leave' : 'chase'); }
    } else { c.z += 15 * dt; if (c.z > 32) { quit(s); return 'out'; } }
    return null;
  };
  return c;
}
