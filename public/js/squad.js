// Escuadrón, sin interfaz: oleadas con semilla y simulación del combate. En un reto, todos se enfrentan a las mismas oleadas.
// El plano es x (derecha) y z (hacia abajo en la pantalla). B = { x, top, bot }: medio ancho y bordes del campo.
import { rng, LIVES } from './core.js';

// vida, radio, peso en la oleada, segundo en el que aparece por primera vez, probabilidad de soltar un premio
export const FOES = {
  caza: { hp: 2, r: 1.1, cost: 1, from: 0, drop: 0.04 }, biplano: { hp: 4, r: 1.2, cost: 1.7, from: 7, drop: 0.08 }, heli: { hp: 12, r: 1.5, cost: 3.6, from: 16, drop: 0.35 },
  bombardero: { hp: 26, r: 2.3, cost: 6, from: 28, drop: 0.6 }, jet: { hp: 4, r: 1.1, cost: 2.2, from: 38, drop: 0.06 }, dron: { hp: 3, r: 0.9, cost: 1.8, from: 50, drop: 0.05 },
  zepelin: { hp: 130, r: 3.6, cost: 14, from: 60, drop: 1 },
};
export const MAX_AIR = 1000, MAX_MARK = 36000; // puntos por partida y marca de un reto (décimas de segundo)
/** 1 punto por cada 2 segundos aguantados. */
export const airPoints = s => Math.min(MAX_AIR, Math.floor(s / 2));
/** Peso de enemigos por segundo: crece siempre. */
export const pressure = t => 0.75 + t * 0.021 + t * t * 0.0001;
export const airStars = s => (s >= 150 ? 3 : s >= 75 ? 2 : s >= 30 ? 1 : 0);
const PRIZES = ['mejora', 'mejora', 'mejora', 'mejora', 'mejora', 'mejora', 'mejora', 'escudo', 'escudo', 'escudo', 'escudo', 'vida']; // la reparación es rara
export const GUN_TIME = 12; // segundos que dura cada nivel de disparo mejorado
const WAVES = [['caza', 5], ['biplano', 4], ['heli', 3], ['bombardero', 1.6], ['jet', 2.4], ['dron', 2.4]];

export function makeSquad(seed) {
  const r = rng(`air:${seed}`); let at = 1.2, id = 0, boss = 60;
  const one = (type, t, x, more) => ({ id: id++, type, t, x, ph: r() * 6.3, side: r() < 0.5 ? -1 : 1, drop: r() < FOES[type].drop ? r.pick(PRIZES) : null, ...more });
  /** Siguiente grupo. x va de -1 a 1. */
  const wave = () => {
    const out = [], t = at;
    if (t >= boss) { out.push(one('zepelin', t, 0, { drop: boss % 120 ? 'escudo' : 'vida', hp: Math.round(130 + (boss - 60) * 1.6) })); boss += 60; at += 9; return out; }
    const l = WAVES.filter(([k]) => FOES[k].from <= t); let v = r() * l.reduce((s, [, w]) => s + w, 0); const type = l.find(([, w]) => (v -= w) < 0)[0];
    const few = type === 'caza' ? r.int(2, 5) : type === 'biplano' || type === 'dron' || type === 'jet' ? r.int(1, 3) : 1, n = few + (few > 1 || type === 'heli' ? Math.min(4, Math.floor(t / (type === 'heli' ? 90 : 50))) : 0), gap = n > 5 ? 0.16 : 0.2, x = (r() * 2 - 1) * (n > 5 ? 0.35 : 0.7);
    for (let i = 0; i < n; i++) { const k = Math.ceil(i / 2) * (i % 2 ? -1 : 1); out.push(one(type, t + Math.abs(k) * 0.28, type === 'caza' ? x + k * gap : r() * 1.7 - 0.85)); }
    if (id < 9 && t > 6 && !out.some(o => o.drop)) out[0].drop = 'mejora'; // la primera mejora llega pronto
    at += (n * FOES[type].cost) / pressure(t) * (0.8 + r() * 0.4); return out;
  };
  const wait = [];
  return { wave, /** Enemigos que ya deben haber salido en el segundo t. */ until(t) { while (at <= t) wait.push(...wave()); const a = wait.filter(o => o.t <= t); for (const o of a) wait.splice(wait.indexOf(o), 1); return a; } };
}

const GUNS = [[[0, 0]], [[-0.4, 0], [0.4, 0]], [[0, 0], [-0.5, -0.09], [0.5, 0.09]], [[-0.35, 0], [0.35, 0], [-0.8, -0.14], [0.8, 0.14]], [[0, 0], [-0.5, 0], [0.5, 0], [-0.9, -0.17], [0.9, 0.17]]];
export const GUN_TOP = GUNS.length;

export function makeWorld(seed, B) {
  const squad = makeSquad(seed), w = { t: 0, x: 0, z: B.bot - 6, vx: 0, lives: LIVES, safe: 1.5, gun: 1, boost: 0, shield: false, kills: 0, foes: [], shots: [], balls: [], items: [], over: false };
  let cool = 0, ev = [];
  const speed = () => Math.min(18, 8.5 + w.t * 0.03), rush = () => 1 / (1 + w.t / 160);
  const ball = (x, z, a, v = speed()) => w.balls.push({ x, z, vx: Math.sin(a) * v, vz: Math.cos(a) * v }); // a = 0 es hacia abajo
  const aimed = o => Math.atan2(w.x - o.x, w.z - o.z);
  const fan = (o, a, n, gap) => { for (let i = 0; i < n; i++) ball(o.x, o.z + 1, a + (i - (n - 1) / 2) * gap); };
  const every = (o, sec, f) => { if ((o.cool -= w.step) <= 0 && o.z > B.top && o.z < w.z - 3) { o.cool = sec * rush(); f(); ev.push({ e: 'fire', o }); } };
  const MOVE = {
    caza(o, dt) { o.z += (8 + w.t * 0.02) * dt; o.x += Math.max(-2, Math.min(2, w.x - o.x)) * dt * 0.8; },
    biplano(o, dt) { o.z += 4.8 * dt; o.x = o.x0 + Math.sin(o.age * 1.5 + o.ph) * 3; every(o, 2.3, () => ball(o.x, o.z + 1, aimed(o))); },
    heli(o, dt) {
      const zt = B.top + (B.bot - B.top) * (0.14 + 0.05 * Math.sin(o.ph)), gone = o.age > 11; o.z += gone ? -9 * dt : (zt - o.z) * dt * 1.6; o.x += (Math.sin(o.age * 0.8 + o.ph) * B.x * 0.75 - o.x) * dt * 0.9;
      if (!gone) every(o, o.burst ? 0.22 : 2, () => { ball(o.x, o.z + 1.2, aimed(o)); o.burst = o.burst ? o.burst - 1 : 2; });
    },
    bombardero(o, dt) { o.z += 2.7 * dt; every(o, 2.1, () => fan(o, 0, 5, 0.32)); },
    jet(o, dt) { if (o.age < 0.95) { o.z = B.top - 3; if (o.age < 0.45) o.x += (w.x - o.x) * dt * 7; } else o.z += (30 + w.t * 0.04) * dt; }, // avisa y se lanza
    dron(o, dt) { const a = aimed(o); if (o.age < 4.5) { const d = Math.atan2(Math.sin(a - o.a), Math.cos(a - o.a)); o.a += Math.max(-2.1 * dt, Math.min(2.1 * dt, d)); } const v = 9 + w.t * 0.015; o.x += Math.sin(o.a) * v * dt; o.z += Math.cos(o.a) * v * dt; },
    zepelin(o, dt) { o.z += (B.top + 5.5 - o.z) * dt * 0.8; o.x = Math.sin(o.age * 0.45) * B.x * 0.45; every(o, 1.5, () => { o.n = (o.n || 0) + 1; o.n % 3 ? fan(o, aimed(o), 3, 0.2) : fan(o, o.n * 0.13, 16, Math.PI / 8); }); },
  };
  const hurt = () => {
    if (w.safe > 0 || w.over) return; if (w.shield) { w.shield = false; w.safe = 1; ev.push({ e: 'block' }); return; }
    w.lives--; w.safe = 2.2; w.gun = Math.max(1, w.gun - 1); w.boost = w.gun > 1 ? GUN_TIME : 0; w.balls = w.balls.filter(b => Math.hypot(b.x - w.x, b.z - w.z) > 6); ev.push({ e: 'hurt' }); if (!w.lives) { w.over = true; ev.push({ e: 'end' }); }
  };
  const kill = o => { o.gone = true; w.kills++; ev.push({ e: 'kill', o }); if (o.drop) w.items.push({ x: Math.max(-B.x + 1, Math.min(B.x - 1, o.x)), z: o.z, kind: o.drop, id: o.id }); };
  /** Avanza dt segundos. `want` es el punto al que quiere ir el avión. Devuelve lo que ha pasado. */
  w.tick = (dt, want) => {
    ev = []; w.step = dt; const x0 = w.x, k = 1 - Math.exp(-dt * 20);
    if (!w.over) {
      w.t += dt; w.safe = Math.max(0, w.safe - dt);
      if (w.gun > 1 && (w.boost -= dt) <= 0) { w.gun--; w.boost = w.gun > 1 ? GUN_TIME : 0; ev.push({ e: 'weak' }); } // las mejoras se gastan de una en una
      if (want) { const dx = (want.x - w.x) * k, dz = (want.z - w.z) * k, d = Math.hypot(dx, dz), m = Math.min(1, (55 * dt) / (d || 1)); w.x += dx * m; w.z += dz * m; }
      w.x = Math.max(-B.x + 1.3, Math.min(B.x - 1.3, w.x)); w.z = Math.max(B.top + 3, Math.min(B.bot - 1.8, w.z));
      if ((cool -= dt) <= 0) { cool += 0.135; for (const [x, a] of GUNS[w.gun - 1]) w.shots.push({ x: w.x + x, z: w.z - 1.6, vx: Math.sin(a) * 40, vz: -Math.cos(a) * 40 }); ev.push({ e: 'shot' }); }
      for (const o of squad.until(w.t)) { const f = { ...o, x: o.x * (B.x - 1.5), z: B.top - 3, hp: o.hp || FOES[o.type].hp, r: FOES[o.type].r, age: 0, a: 0, cool: 0.5 + (o.ph % 1) }; f.x0 = Math.max(-B.x + 4, Math.min(B.x - 4, f.x)); f.full = f.hp; w.foes.push(f); ev.push({ e: 'foe', o: f }); }
    }
    w.vx = (w.x - x0) / Math.max(dt, 0.001);
    for (const s of w.shots) { s.x += s.vx * dt; s.z += s.vz * dt; if (s.z < B.top - 1) s.gone = true; }
    for (const o of w.foes) {
      o.age += dt; o.hit = Math.max(0, (o.hit || 0) - dt); MOVE[o.type](o, dt);
      if (o.z > B.bot + 4 || o.z < B.top - 8 || Math.abs(o.x) > B.x + 8) { o.gone = true; continue; }
      if (o.z > B.top - 1.5) for (const s of w.shots) if (!s.gone && Math.abs(s.x - o.x) < o.r + 0.3 && Math.abs(s.z - o.z) < o.r + 0.5) { s.gone = true; o.hit = 0.08; if (--o.hp <= 0) { kill(o); break; } }
      if (!o.gone && !w.over && Math.hypot(o.x - w.x, o.z - w.z) < o.r * 0.8 + 0.7 && !w.safe) { hurt(); if (o.type !== 'zepelin' && (o.hp -= 12) <= 0) kill(o); }
    }
    for (const b of w.balls) { b.x += b.vx * dt; b.z += b.vz * dt; if (b.z > B.bot + 2 || b.z < B.top - 2 || Math.abs(b.x) > B.x + 3) b.gone = true; else if (!w.over && !w.safe && Math.hypot(b.x - w.x, b.z - w.z) < 0.78) { b.gone = true; hurt(); } }
    for (const i of w.items) {
      i.z += 5 * dt; const d = Math.hypot(i.x - w.x, i.z - w.z); if (d < 5 && !w.over) { i.x += ((w.x - i.x) / d) * 9 * dt; i.z += ((w.z - i.z) / d) * 9 * dt; }
      if (d < 1.9 && !w.over) { i.gone = true; let k = i.kind; if (k === 'vida' && w.lives >= LIVES) k = 'mejora'; if (k === 'vida') w.lives++; if (k === 'mejora') { w.gun = Math.min(GUN_TOP, w.gun + 1); w.boost = GUN_TIME; } if (k === 'escudo') w.shield = true; ev.push({ e: 'item', kind: k, o: i }); } else if (i.z > B.bot + 3) i.gone = true;
    }
    for (const k of ['foes', 'shots', 'balls', 'items']) if (w[k].some(o => o.gone)) { for (const o of w[k]) if (o.gone) ev.push({ e: 'gone', o }); w[k] = w[k].filter(o => !o.gone); }
    return ev;
  };
  return w;
}
