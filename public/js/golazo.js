// Golazo: fútbol de mesa en 3D contra un rival. Tu avatar es el jugador. futbol.js lleva la simulación; aquí se dibuja y se maneja.
import * as T from '../vendor/three-2.js';
import { Mould, arc, stand, frameAll, open3d } from './escena.js';
import { makeMatch, SKILLS, LIFE, RIVALS, W, L, G, MAN, BALL, CURVE, GOALS, TIME, soccerPoints, soccerStars } from './futbol.js';
import { football, DECOR } from './deportes.js';
import { kit, AVATARS } from './models.js';
import { rand } from './sparks.js';
import { $, img, clock, sound, calm, burst } from './ui.js';
const { mesh, group, at, cyl, box, cone, ball: orb, chip } = kit;
const LOOK = { super: ['blast', '#ff7a1a'], muro: ['grow', '#d9472f'], hielo: ['freeze', '#1f9ad8'], gigante: ['grow', '#8a4fe0'], iman: ['power', '#2b3a67'] }; // sonido y color de cada habilidad
/** Figura de cada habilidad, sobre una ficha de su color. */
const FIGURE = {
  super: () => group(mesh(cone(0.44, 1.05, 7), '#ff5a1f', [0, 0.1, 0]), mesh(cone(0.27, 0.66, 7), '#ffd23d', [0, -0.06, 0.24]), [-1, 1].map(s => mesh(cone(0.23, 0.6, 6), '#ff8a1f', [s * 0.34, -0.14, 0], [0, 0, -s * 0.3]))),
  muro: () => group([0, 1, 2].map(y => (y % 2 ? [-0.46, 0, 0.46] : [-0.24, 0.24]).map(x => mesh(chip(y % 2 && x ? 0.3 : 0.44, 0.26, 0.34, 0.03), ['#e8793f', '#f6ead6', '#f29257'][y], [x * (y % 2 ? 0.86 : 1), (y - 1) * 0.3, 0])))),
  hielo: () => group([0, 1, 2].map(i => mesh(chip(0.17, 1.15, 0.17, 0.03), '#e8f8ff', [0, 0, 0], [0, 0, (i * Math.PI) / 3])), mesh(orb(0.25, 0), '#8fdcff', [0, 0, 0.05])),
  gigante: () => group(mesh(cone(0.48, 0.52, 4), '#ffe14d', [0, 0.3, 0], [0, Math.PI / 4, 0]), mesh(chip(0.34, 0.56, 0.34, 0.04), '#ffe14d', [0, -0.2, 0])),
  iman: () => group([-1, 1].map(s => [mesh(chip(0.25, 0.5, 0.28, 0.03), '#ff4058', [s * 0.3, 0, 0]), mesh(chip(0.26, 0.2, 0.3, 0.03), '#ffffff', [s * 0.3, 0.34, 0])]), mesh(chip(0.85, 0.27, 0.28, 0.06), '#ff4058', [0, -0.3, 0])),
};
const token = kind => { const g = group(mesh(cyl(0.86, 0.94, 0.16, 16), '#ffffff', [0, 0.1, 0]), mesh(cyl(0.72, 0.72, 0.1, 16), LOOK[kind][1], [0, 0.17, 0]), at(FIGURE[kind](), [0, 0.95, 0], [-0.35, 0, 0], 1.05)); g.traverse(m => { m.castShadow = !!m.isMesh; }); return g; };

const BLUE = '#2f6fe0', RED = '#e5392d';
const LANDS = {
  arena: { sky: '#dcae72', ground: '#dfb678', floor: ['#f4dfb0', '#f1daa8'], line: '#fff6de', wall: ['#cfa46c', '#b98b56'], seat: '#d9b27c' },
  cesped: { sky: '#3f8f3f', ground: '#4a9c45', floor: ['#6cc653', '#5fb94a'], line: '#ffffff', wall: ['#eef2fa', '#c5cfe0'], seat: '#c9d3e4' },
  nieve: { sky: '#cfe6f3', ground: '#eef7fc', floor: ['#cdeaf8', '#c2e4f5'], line: '#6db6e2', wall: ['#ffffff', '#a9cde2'], seat: '#bcdcec' },
  noche: { sky: '#1c153d', ground: '#2a2054', floor: ['#4c3c86', '#46377d'], line: '#c9a8ff', wall: ['#7a5fd0', '#3a2c6e'], seat: '#3d2f74' },
};
/** Contorno del campo por un lado, de una portería a la otra. */
const border = (s, o = 0) => { const R = CURVE + o, c = [[G + 0.1, -L - o]]; for (const [z, a] of [[-L + CURVE, -Math.PI / 2], [L - CURVE, 0]]) for (let i = 0; i <= 8; i++) { const t = a + (i / 8) * (Math.PI / 2); c.push([W - CURVE + Math.cos(t) * R, z + Math.sin(t) * R]); } c.push([G + 0.1, L + o]); return c.map(([x, z]) => [x * s, z]); };

function pitch(land, pegs) {
  const C = LANDS[land], m = new Mould(), lines = new Mould(), g = new T.Group();
  m.quad([-70, -0.4, -70], [70, -0.4, -70], [70, -0.4, 70], [-70, -0.4, 70], C.ground);
  const wide = z => { const d = Math.abs(z) - (L - CURVE); return d <= 0 ? W : W - CURVE + Math.sqrt(Math.max(0, CURVE * CURVE - d * d)); };
  for (let z = -L; z < L; z += 0.5) { const a = wide(z), b = wide(z + 0.5), c = C.floor[Math.floor((z + L) / 2) % 2]; m.quad([-a, 0, z], [a, 0, z], [b, 0, z + 0.5], [-b, 0, z + 0.5], c); }
  for (const s of [-1, 1]) {
    const a = border(s), b = border(s, 0.55), h = 0.75;
    for (let i = 0; i < a.length - 1; i++) { const [p, q, u, v] = [a[i], a[i + 1], b[i], b[i + 1]], out = [u[0] - p[0] || 0.01, 0, u[1] - p[1]], P = (k, y) => [k[0], y, k[1]]; m.quad(P(p, 0), P(q, 0), P(q, h), P(p, h), C.wall[1], out.map(k => -k)); m.quad(P(p, h), P(q, h), P(v, h), P(u, h), C.wall[0]); m.quad(P(u, h), P(v, h), P(v, -0.4), P(u, -0.4), C.wall[1], out); }
    /* portería: suelo, fondo y costados */
    const z = s * L, e = s * (L + 1.5), t = s > 0 ? BLUE : RED, d = s > 0 ? '#1f4fae' : '#a82318'; m.quad([-G, 0, z], [G, 0, z], [G, 0, e], [-G, 0, e], d); m.quad([-G - 0.1, 0, e], [G + 0.1, 0, e], [G + 0.1, 0.9, e], [-G - 0.1, 0.9, e], t, [0, 0, -s]); m.quad([-G - 0.5, 0.9, e], [G + 0.5, 0.9, e], [G + 0.5, 0.9, e + s * 0.4], [-G - 0.5, 0.9, e + s * 0.4], t); m.quad([-G - 0.5, 0.9, e + s * 0.4], [G + 0.5, 0.9, e + s * 0.4], [G + 0.5, -0.4, e + s * 0.4], [-G - 0.5, -0.4, e + s * 0.4], d, [0, 0, s]);
    for (const x of [-1, 1]) { m.quad([x * (G + 0.1), 0, z], [x * (G + 0.1), 0, e], [x * (G + 0.1), 0.9, e], [x * (G + 0.1), 0.9, z], d, [-x, 0, 0]); m.quad([x * (G + 0.1), 0.9, z], [x * (G + 0.1), 0.9, e], [x * (G + 0.5), 0.9, e], [x * (G + 0.5), 0.9, z], t); m.quad([x * (G + 0.5), 0.9, z], [x * (G + 0.5), 0.9, e], [x * (G + 0.5), -0.4, e], [x * (G + 0.5), -0.4, z], d, [x, 0, 0]); g.add(mesh(orb(0.46, 1), t, [x * G, 0.5, z])); }
    lines.band(arc(0, z, G + 0.75, s > 0 ? Math.PI : 0, s > 0 ? Math.PI * 2 : Math.PI, 26), 0.2, 0.03, t);
  }
  lines.band([[-W, 0], [-2.3, 0]], 0.1, 0.025, C.line); lines.band([[2.3, 0], [W, 0]], 0.1, 0.025, C.line);
  for (const [r, w] of [[2.3, 0.3], [1.55, 0.1], [0.6, 0.14]]) lines.band(arc(0, 0, r), w, 0.025, C.line, false);
  for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; lines.band([[Math.cos(t) * 0.8, Math.sin(t) * 0.8], [Math.cos(t) * 1.4, Math.sin(t) * 1.4]], i % 2 ? 0.14 : 0.3, 0.025, C.line); }
  g.add(m.mesh({ cast: true }), lines.mesh({ basic: {} }));
  for (const p of pegs) g.add(mesh(cyl(p.r, p.r * 1.12, 1, 10), C.wall[0], [p.x, 0.5, p.z]), mesh(cyl(p.r * 0.66, p.r * 0.66, 0.1, 10), '#ffd35c', [p.x, 1.04, p.z]));
  /* adornos alrededor */
  for (let i = 0; i < 18; i++) { const s = i % 2 ? 1 : -1, d = DECOR[land](i), k = 0.95 + ((i * 7) % 5) * 0.12; d.position.set(s * (W + 1.9 + ((i * 5) % 4) * 0.7), -0.4, -L - 1 + Math.floor(i / 2) * 2.75); d.rotation.y = i * 1.3; d.scale.setScalar(k); g.add(d); }
  for (const s of [-1, 1]) for (const x of [-5.4, 5.4]) { const d = DECOR[land](x > 0 ? 1 : 2); d.position.set(x, -0.4, s * (L + 2)); g.add(d); }
  g.add(mesh(chip(8.4, 0.9, 1.9, 0.1), C.seat, [0, 0, -L - 3.1]));
  g.traverse(o => { if (o.isMesh && !o.own) { o.castShadow = true; o.receiveShadow = true; } }); return g;
}

/** Muro de ladrillos que tapa la portería. */
function bricks(s, c) {
  const m = new Mould(), z0 = L - 0.28, z1 = L + 0.22, tones = c === BLUE ? ['#e8793f', '#d9652e', '#f29257'] : ['#a9b4c8', '#94a1b8', '#bdc7d8'];
  m.quad([-G, 0, s * z0], [G, 0, s * z0], [G, 1.5, s * z0], [-G, 1.5, s * z0], '#f3ead9', [0, 0, -s]); m.quad([-G, 0, s * z1], [G, 0, s * z1], [G, 1.5, s * z1], [-G, 1.5, s * z1], '#f3ead9', [0, 0, s]); m.quad([-G, 1.5, s * z0], [G, 1.5, s * z0], [G, 1.5, s * z1], [-G, 1.5, s * z1], '#f3ead9');
  for (let y = 0; y < 3; y++) for (let i = -1; i < 6; i++) {
    const a = Math.max(-G, -G + (i + (y % 2) / 2) * 1.36) + 0.05, b = Math.min(G, -G + (i + 1 + (y % 2) / 2) * 1.36) - 0.05, t = tones[(i + 1 + y * 2) % 3]; if (b - a < 0.1) continue;
    for (const [z, o] of [[s * (z0 - 0.02), -s], [s * (z1 + 0.02), s]]) m.quad([a, y * 0.5 + 0.05, z], [b, y * 0.5 + 0.05, z], [b, y * 0.5 + 0.45, z], [a, y * 0.5 + 0.45, z], t, [0, 0, o]); if (y === 2) m.quad([a, 1.52, s * (z0 + 0.04)], [b, 1.52, s * (z0 + 0.04)], [b, 1.52, s * (z1 - 0.04)], [a, 1.52, s * (z1 - 0.04)], t);
  }
  const o = m.mesh({ cast: true }); o.visible = false; o.scale.y = 0.01; return o;
}

export function playSoccer({ el, seed, level, avatar, onScore, onEnd, onQuit }) {
  const rival = RIVALS[level - 1], foeKey = `avatar:${rival.id}${rival.id === avatar ? ':2' : ''}`, C = LANDS[rival.land], m = makeMatch(level, seed);
  let want = null, go = false, face = 0, cheer = 0, sulk = 0, sec = -1, moved = false;
  const keys = new Set();
  const s = open3d({ el, cls: 'g-soccer', label: 'Campo de fútbol visto desde arriba', sky: C.sky, onQuit, tick, resize, key, span: 17,
    bar: `<i class="gapx"></i><span class="tag vs2" role="status" aria-label="Marcador">${img('avatar:' + avatar, 96)}<b class="a">0</b><i>-</i><b class="b">0</b>${img(foeKey, 96)}</span><i class="gapx"></i><span class="tag clk" role="timer" aria-label="Tiempo que queda"><b>${clock(TIME * 1000)}</b></span>`,
    how: 'Arrastra para golpear el balón. Mándalo contra las habilidades para ganarlas' });
  const { scene, cam, fx } = s; scene.add(pitch(rival.land, m.pegs));
  const man = (key, c, o) => { const g = new T.Group(), a = stand(key, 2.75), base = mesh(cyl(MAN, MAN * 1.04, 0.34, 18), c, [0, 0.2, 0]); base.castShadow = true; a.position.y = 0.36; if (a.wide > 2.6) a.body.scale.multiplyScalar(2.6 / a.wide); g.add(base, a); g.man = a; g.position.set(o.x, 0, o.z); scene.add(g); return g; };
  const me = man('avatar:' + avatar, BLUE, m.me), foe = man(foeKey, RED, m.cpu), globe = football(BALL); scene.add(globe);
  const fans = s.gl.lite ? [] : AVATARS.filter(a => a.id !== avatar && a.id !== rival.id).sort((a, b) => ((a.level * 7 + level * 5) % 11) - ((b.level * 7 + level * 5) % 11)).slice(0, 4).map((a, i) => { const o = stand('avatar:' + a.id, 1.8); o.position.set((i - 1.5) * 2, 0.45, -L - 3.1); scene.add(o); return o; });

  /* lo que se ve de las habilidades: muros, hielo, ondas del imán */
  const sides = [[me, m.me, 1], [foe, m.cpu, -1]].map(([o, p, sd]) => {
    const wall = bricks(sd, sd > 0 ? BLUE : RED), ice = mesh(box(2.4, 2.8, 2.2), new T.MeshStandardMaterial({ color: '#6cc8ff', transparent: true, opacity: 0.6, roughness: 0.2, metalness: 0 }), [0, 1.45, 0]), waves = [0, 0.5].map(() => { const q = new Mould(); q.band(arc(0, 0, 1, 0, Math.PI * 2, 22), 0.12, 0.06, '#ff7db4', false); const r = q.mesh({ basic: {} }); r.visible = false; scene.add(r); return r; });
    ice.visible = false; o.add(ice); scene.add(wall); return { o, p, sd, wall, ice, waves };
  });
  function dress(dt) {
    for (const { o, p, sd, wall, ice, waves } of sides) {
      wall.scale.y += ((p.wall ? 1 : 0.01) - wall.scale.y) * Math.min(1, dt * 12); wall.visible = p.wall; if (!p.wall) wall.scale.y = 0.01;
      ice.visible = p.hielo > 0; o.scale.setScalar(p.r / MAN);
      waves.forEach((r, i) => { r.visible = p.iman > 0; if (r.visible) { r.position.set(p.x, 0, p.z); r.scale.setScalar(1 + 3.2 * (1 - ((face * 1.3 + i * 0.5) % 1))); } });
      if (p.super > 0 && Math.random() < dt * 80) { const a = rand(0, 6.28); fx.flame({ x: p.x + Math.cos(a) * 1.05, y: 0.3, z: p.z + Math.sin(a) * 1.05, vx: 0, vy: rand(1.5, 3.5), vz: 0, g: 0, life: 0.45, size: rand(0.35, 0.62), c: ['#ffd23d', '#ff8a1f', '#ff4d1a'][Math.floor(rand(0, 3))] }); }
    }
    if (m.fire > 0) for (let i = 0; i < 2; i++) fx.flame({ x: m.ball.x + rand(-0.25, 0.25), y: 0.6, z: m.ball.z + rand(-0.25, 0.25), vx: 0, vy: 1, vz: 0, g: 0, life: 0.4, size: rand(0.3, 0.55), c: i ? '#ffd23d' : '#ff6a1a' });
  }
  const puff = (x, z, colors, n = 18, dz = 0) => { for (let i = 0; i < n; i++) fx.flame({ x: x + rand(-0.4, 0.4), y: rand(0.3, 1.4), z, vx: rand(-5, 5), vy: rand(2, 7), vz: dz * rand(1, 5), g: 14, life: rand(0.5, 0.9), size: rand(0.16, 0.38), c: colors[i % colors.length] }); };

  /* habilidades que esperan en el campo */
  const shown = new Map();
  function spots(dt) {
    for (const o of m.orbs) if (!shown.has(o.id)) { const g = token(o.kind); g.position.set(o.x, 0, o.z); g.scale.setScalar(0.01); scene.add(g); shown.set(o.id, { g, o }); }
    for (const [id, q] of shown) {
      const on = m.orbs.includes(q.o), left = LIFE - (m.t - q.o.t), blink = on && left < 3 && Math.sin(left * 12) < -0.2; q.k = Math.max(0, Math.min(1, (q.k || 0) + (on ? dt * 4 : -dt * 7))); q.g.visible = !blink; q.g.scale.setScalar(Math.max(0.01, q.k * (2 - q.k)));
      const f = q.g.children[2], wide = s.W > s.H * 1.05; f.rotation.order = 'YXZ'; f.rotation.x = wide ? -0.85 : -0.5; f.position.y = 0.95 + (calm() ? 0 : Math.sin(face * 3 + id) * 0.12); f.rotation.y = (wide ? Math.PI / 2 : 0) + (calm() ? 0 : Math.sin(face * 2 + id) * 0.5); if (!on && !q.k) { s.free(q.g); shown.delete(id); }
    }
  }

  function resize() {
    const wide = s.W > s.H * 1.05, pts = []; for (const x of [-W - 0.6, W + 0.6]) for (const z of [-L - 1.9, L + 1.9]) pts.push(new T.Vector3(x, 0, z)); pts.push(new T.Vector3(0, wide ? 0 : 2.4, -L - 1.9));
    frameAll(cam, pts, wide ? Math.PI / 2 : 0, wide ? 1.1 : 0.94, [-0.97, 0.97, -1 + 20 / s.H, 1 - (2 * 74) / s.H]);
  }
  const marks = () => { $('.vs2 .a', el).textContent = m.score[0]; $('.vs2 .b', el).textContent = m.score[1]; };
  const report = () => { const [a, b] = m.score; onScore?.({ score: soccerPoints(level, [a, Math.max(a, b)]), correct: a, total: GOALS, ms: Math.round(m.t * 1000) }); };
  const ON = {
    blast({ mine }) { sound('blast'); navigator.vibrate?.(mine ? 60 : 30); }, orb() { sound('whoosh'); },
    gain({ kind, mine, x, z }) {
      sound(mine ? 'star' : 'no'); s.later(() => sound(LOOK[kind][0]), 120); navigator.vibrate?.(mine ? 30 : 0); puff(x, z, [LOOK[kind][1], '#ffffff', '#ffe14d'], 16); s.say(mine ? `¡${SKILLS[kind].name}!` : `${rival.name}: ${SKILLS[kind].name}`, mine ? 'good' : 'bad', null, s.H < 500 ? '48%' : '40%');
      if (kind === 'hielo') { const q = mine ? m.cpu : m.me; puff(q.x, q.z, ['#ffffff', '#a9e4ff', '#5cc4f2']); }
    },
    crash({ mine, x }) { sound('brick'); navigator.vibrate?.(40); const q = mine ? 1 : -1; puff(x, q * L, mine ? ['#e8793f', '#f29257', '#f3ead9'] : ['#a9b4c8', '#bdc7d8', '#f3ead9'], 26, -q); s.say(mine ? '¡Parado!' : 'Muro roto', mine ? 'good' : 'fast', null, '46%'); },
    hit({ v }) { sound('kick'); if (v > 9) navigator.vibrate?.(12); }, wall({ v }) { if (v > 3) sound('wall'); }, post() { sound('post'); },
    goal({ mine, x, z }) {
      marks(); report(); const top = Math.max(...m.score) === GOALS; s.say(mine ? '¡Golazo!' : `Gol de ${rival.name}`, mine ? 'good' : 'bad'); sound(mine ? 'win' : 'lose'); cheer = mine ? 1.9 : 0; sulk = mine ? 0 : 1.9;
      if (mine) { burst($('.game', el), { n: 46, y: 0.4 }); navigator.vibrate?.(90); } else navigator.vibrate?.(40); for (let i = 0; i < 16; i++) fx.flame({ x: x + rand(-0.5, 0.5), y: 0.6, z, vx: rand(-4, 4), vy: rand(3, 8), vz: -Math.sign(z) * rand(0, 5), g: 12, life: rand(0.5, 0.9), size: rand(0.12, 0.3), c: ['#ffffff', '#ffe14d', mine ? '#7db4ff' : '#ff8a7a'][i % 3] });
      if (!top && !m.over && m.score.includes(GOALS - 1) && Math.max(...m.score) === GOALS - 1) s.later(() => s.say('¡Un gol más!', 'fast'), 1100);
    },
    kick() { sound('go'); want = null; }, gold() { sound('siren'); s.say('¡Gol de oro!', 'fast'); }, time() { sound('whistle'); s.say('¡Tiempo!', 'fast'); },
    end() { go = false; s.later(finish, 350); },
  };
  function finish() { const [a] = m.score; onEnd({ points: soccerPoints(level, m.score), correct: a, total: GOALS, ms: Math.round(m.t * 1000), log: [], done: m.won(), stars: soccerStars(m.score), against: m.score[1], rival: rival.name }); }

  const spin = new T.Vector3(), turn = (o, to, dt, k = 9) => { let d = to - o.rotation.y; d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; o.rotation.y += d * Math.min(1, dt * k); };
  function pose(o, p, dt, joy, sad, front) {
    o.position.x = p.x; o.position.z = p.z; const a = o.man, v = Math.hypot(p.vx, p.vz); cheer = Math.max(0, cheer - dt / 2); sulk = Math.max(0, sulk - dt / 2);
    o.position.y = joy && !calm() ? Math.abs(Math.sin(face * 9)) * 1.1 : 0; a.rotation.x += ((sad ? 0.45 : 0) + Math.max(-0.3, Math.min(0.3, v * 0.012)) - a.rotation.x) * Math.min(1, dt * 8); if (joy && !calm()) a.rotation.y += dt * 9; else turn(a, front ?? Math.atan2(m.ball.x - p.x, m.ball.z - p.z), dt);
  }
  function tick(dt) {
    face += dt; const b = m.ball, ox = b.x, oz = b.z;
    if (go) {
      if (keys.size) { const { right, up } = s.axes(), h = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), v = (keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0), q = 1.1; want = { x: m.me.x + (right.x * h + up.x * v) * q, z: m.me.z + (right.z * h + up.z * v) * q }; }
      for (const e of m.tick(dt, want)) ON[e.e]?.(e);
      const n = Math.ceil(m.left); if (n !== sec) { sec = n; $('.clk b', el).textContent = m.gold ? 'Oro' : clock(n * 1000); $('.clk', el).classList.toggle('hurry', n <= 10); if (n <= 5 && n && !m.wait && !m.gold) sound('tick'); }
    }
    const dx = b.x - ox, dz = b.z - oz, d = Math.hypot(dx, dz); globe.position.set(b.x, BALL, b.z); if (d > 1e-4 && d < 3) globe.rotateOnWorldAxis(spin.set(dz / d, 0, -dx / d), d / BALL);
    if (Math.hypot(b.vx, b.vz) > 17 && !calm() && Math.random() < dt * 60) fx.flame({ x: b.x, y: 0.5, z: b.z, vx: 0, vy: 0.4, vz: 0, g: 0, life: 0.3, size: 0.34, c: C.line });
    const cameraAt = Math.atan2(cam.position.x, cam.position.z); pose(me, m.me, dt, cheer > 0, sulk > 0, !go && !m.over ? cameraAt : undefined); pose(foe, m.cpu, dt, sulk > 0, cheer > 0);
    dress(dt); spots(dt);
    fans.forEach((f, i) => { f.position.y = 0.45 + (calm() ? 0 : Math.abs(Math.sin(face * (cheer + sulk > 0 ? 9 : 2.2) + i)) * (cheer + sulk > 0 ? 0.6 : 0.1)); });
  }

  /* mandos: el personaje se mueve lo mismo que el dedo, sin tener que tocarlo; el ratón lo lleva directamente */
  let hold = null; const { cv } = s, used = () => { if (!moved && go) { moved = true; s.later(() => s.hint(false), 700); } };
  s.onpause = () => { hold = null; keys.clear(); }; s.live = () => go;
  const keep = p => ({ x: Math.max(-W + MAN, Math.min(W - MAN, p.x)), z: Math.max(MAN, Math.min(L - MAN + 0.35, p.z)) });
  cv.onpointerdown = e => { if (e.pointerType === 'mouse' || hold) return; hold = { id: e.pointerId, p: s.spot(e) }; want = { x: m.me.x, z: m.me.z }; try { cv.setPointerCapture(e.pointerId); } catch { /* sin captura */ } };
  cv.onpointermove = e => { if (!go || s.paused()) return; if (e.pointerType === 'mouse') { want = keep(s.spot(e)); return used(); } if (hold?.id !== e.pointerId) return; const p = s.spot(e); want = keep({ x: (want || m.me).x + (p.x - hold.p.x) * 1.15, z: (want || m.me).z + (p.z - hold.p.z) * 1.15 }); hold.p = p; used(); };
  cv.onpointerup = cv.onpointercancel = e => { if (hold?.id === e.pointerId) hold = null; };
  const KEY = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd' };
  function key(k, down) { const q = KEY[k]; if (!q) return false; if (down) { keys.add(q); used(); } else if (keys.delete(q) && !keys.size) want = null; return true; }

  s.start(); const cd = $('.count', el), count = n => { if (s.paused()) return s.later(() => count(n), 200); cd.textContent = n || '¡Ya!'; cd.classList.remove('on'); void cd.offsetWidth; cd.classList.add('on'); sound(n ? 'tick' : 'whistle'); if (n) s.later(() => count(n - 1), 700); else { go = true; s.later(() => { cd.textContent = ''; }, 600); s.later(() => s.hint(false), 6000); } };
  s.later(() => count(3), 400);
  return s.close;
}
