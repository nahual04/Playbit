// Volantazo, sin interfaz: carretera con semilla, velocidad y puntos. Los rivales de un reto recorren la misma.
import { rng } from './core.js';

export const LANES = [-4.65, -1.55, 1.55, 4.65]; // 0 y 1 vienen de frente; 2 y 3 van en tu sentido
export const GAS = 10, FENCE = 20, MAX = 2000, VIEW = 150;
const TOPV = 54;
/** Velocidad (m/s) según lo recorrido: equivale a acelerar 0.31 m/s cada segundo. */
export const speedAt = s => Math.min(TOPV, Math.sqrt(400 + 0.62 * Math.max(0, s)));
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
    const hard = Math.min(1, d / 3500), x = r(), n = x < 0.04 + 0.2 * hard ? 3 : x < 0.3 + 0.35 * hard ? 2 : 1, out = [];
    let open; do { open = r.shuffle([0, 1, 2, 3]).slice(n); } while (!open.some(l => free.some(f => Math.abs(f - l) <= (hard < 0.5 ? 1 : 2))));
    for (const lane of [0, 1, 2, 3].filter(l => !open.includes(l))) {
      const fence = { id: id++, d, lane, kind: 'fence', k: 1 }, car = { id: id++, d, lane, kind: 'car', type: r.pick(TYPES), k: rateOf('car', lane) };
      if (r() < 0.24 && !recent.some(o => o.kind === 'car' && clash(fence, o))) out.push(fence);
      else if (!recent.some(o => o.kind === 'fence' && clash(o, car))) out.push(car);
    }
    if (r() < 0.38) { const lane = r.pick(open), m = r.int(1, 3); for (let i = 0; i < m; i++) out.push({ id: id++, d: d + (i - (m - 1) / 2) * 5.5, lane, kind: 'gas', k: 1 }); }
    const res = { d, open, items: out }; free = open; recent.push(...out); while (recent[0]?.d < d - 260) recent.shift();
    d += (18 + speedAt(d) * 0.7) * (0.92 + r() * 0.38);
    return res;
  };
  return { row, /** Objetos que ya hay que tener preparados al ir por el metro s. */ until(s) { const a = []; while (d < s + VIEW / 0.7 + 10) a.push(...row().items); return a; } };
}
export const driveStars = p => (p >= 600 ? 3 : p >= 300 ? 2 : p >= 100 ? 1 : 0);
