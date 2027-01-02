// Golazo: fútbol de mesa en 3D contra un rival. Tu avatar es el jugador. futbol.js lleva la simulación; aquí se dibuja y se maneja.
import * as T from '../vendor/three-2.js';
import { Mould, arc, stand, frameAll, open3d } from './escena.js';
import { makeMatch, RIVALS, W, L, G, MAN, BALL, CURVE, GOALS, TIME, soccerPoints, soccerStars } from './futbol.js';
import { football, DECOR } from './deportes.js';
import { kit, AVATARS } from './models.js';
import { rand } from './sparks.js';
import { $, $$, img, clock, sound, calm, burst } from './ui.js';
const { mesh, cyl, ball: orb, chip } = kit;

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

export function playSoccer({ el, seed, level, avatar, onScore, onEnd, onQuit }) {
  const rival = RIVALS[level - 1], foeKey = `avatar:${rival.id}${rival.id === avatar ? ':2' : ''}`, C = LANDS[rival.land], m = makeMatch(level, seed);
  let want = null, go = false, face = 0, cheer = 0, sulk = 0, sec = -1, moved = false;
  const keys = new Set();
  const s = open3d({ el, cls: 'g-soccer', label: 'Campo de fútbol visto desde arriba', sky: C.sky, onQuit, tick, resize, key, span: 17,
    bar: `<i class="gapx"></i><span class="tag vs2" role="status" aria-label="Marcador">${img('avatar:' + avatar, 96)}<b class="a">0</b><i>-</i><b class="b">0</b>${img(foeKey, 96)}</span><i class="gapx"></i><span class="tag clk" role="timer" aria-label="Tiempo que queda"><b>${clock(TIME * 1000)}</b></span>`,
    how: `Arrastra a tu personaje y golpea el balón. Gana quien meta ${GOALS} goles` });
  const { scene, cam, fx } = s; scene.add(pitch(rival.land, m.pegs));
  const man = (key, c, o) => { const g = new T.Group(), a = stand(key, 2.75), base = mesh(cyl(MAN, MAN * 1.04, 0.34, 18), c, [0, 0.2, 0]); base.castShadow = true; a.position.y = 0.36; if (a.wide > 2.6) a.body.scale.multiplyScalar(2.6 / a.wide); g.add(base, a); g.man = a; g.position.set(o.x, 0, o.z); scene.add(g); return g; };
  const me = man('avatar:' + avatar, BLUE, m.me), foe = man(foeKey, RED, m.cpu), globe = football(BALL); scene.add(globe);
  const fans = s.gl.lite ? [] : AVATARS.filter(a => a.id !== avatar && a.id !== rival.id).sort((a, b) => ((a.level * 7 + level * 5) % 11) - ((b.level * 7 + level * 5) % 11)).slice(0, 4).map((a, i) => { const o = stand('avatar:' + a.id, 1.8); o.position.set((i - 1.5) * 2, 0.45, -L - 3.1); scene.add(o); return o; });

  function resize() {
    const wide = s.W > s.H * 1.05, pts = []; for (const x of [-W - 0.6, W + 0.6]) for (const z of [-L - 1.9, L + 1.9]) pts.push(new T.Vector3(x, 0, z)); pts.push(new T.Vector3(0, wide ? 0 : 2.4, -L - 1.9));
    frameAll(cam, pts, wide ? Math.PI / 2 : 0, wide ? 1.1 : 0.94, [-0.97, 0.97, -1 + 20 / s.H, 1 - (2 * 74) / s.H]);
  }
  const marks = () => { $('.vs2 .a', el).textContent = m.score[0]; $('.vs2 .b', el).textContent = m.score[1]; };
  const report = () => { const [a, b] = m.score; onScore?.({ score: soccerPoints(level, [a, Math.max(a, b)]), correct: a, total: GOALS, ms: Math.round(m.t * 1000) }); };
  const ON = {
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
