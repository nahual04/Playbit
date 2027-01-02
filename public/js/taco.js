// Billar: pantalla de la mesa contra un rival. Tu avatar apunta y golpea con el taco. billar.js lleva las reglas.
import * as T from '../vendor/three-2.js';
import { Mould, arc, stand, frameAll, open3d } from './escena.js';
import { makeTable, trace, way, FOES, RAILS, HOLES, W, L, R, MIN, poolPoints, poolStars } from './billar.js';
import { poolBall, taco, glove, TONES } from './salon.js';
import { kit } from './models.js';
import { rand } from './sparks.js';
import { $, img, sound, calm, burst } from './ui.js';
const { mesh, cyl, chip, box } = kit;

const FELTS = {
  verde: { felt: '#2fa066', edge: '#23804f', rug: '#b8453f', rug2: '#e0a24a', floor: ['#8a5a3c', '#7f5136', '#94633f'], sky: '#7a4d34' },
  azul: { felt: '#2792a8', edge: '#1c7488', rug: '#e08a3c', rug2: '#f6d38a', floor: ['#6f5a78', '#665170', '#786384'], sky: '#5d4a68' },
  rojo: { felt: '#8f2f50', edge: '#73233f', rug: '#2f6f6a', rug2: '#8fd0b8', floor: ['#b08a62', '#a67f58', '#b9946c'], sky: '#98734f' },
  noche: { felt: '#3b3f78', edge: '#2c2f5e', rug: '#6a3f9a', rug2: '#ffb04a', floor: ['#2f2a4a', '#292543', '#353052'], sky: '#231f3b' },
};
const LOW = -1.7, WOOD = W + 1.5, WOODZ = L + 1.5, BLUE = '#2f6fe0', RED = '#e5392d';

function furniture(felt) {
  const C = FELTS[felt], m = new Mould(), g = new T.Group(), q = (a, y, b, c) => m.quad([-a, y, -b], [a, y, -b], [a, y, b], [-a, y, b], c);
  for (let x = -40, i = 0; x < 40; x += 2, i++) for (let z = -40; z < 40; z += 8) { const o = (i % 3) * 2.6; m.quad([x, LOW, z + o], [x + 1.94, LOW, z + o], [x + 1.94, LOW, z + 7.9 + o], [x, LOW, z + 7.9 + o], C.floor[(i * 2 + Math.round(z / 8) + 50) % 3]); }
  q(60, LOW - 0.05, 60, C.sky); q(W + 4.6, LOW + 0.03, L + 4.6, C.rug2); q(W + 4.2, LOW + 0.05, L + 4.2, C.rug); q(W + 0.9, 0, L + 0.9, C.felt);
  /* bandas de goma y marco de madera */
  for (const l of RAILS) { const [a, b, c, d] = l, P = ([x, z], y) => [x, y, z], mid = [(b[0] + c[0]) / 2, 0, (b[1] + c[1]) / 2], to = [-mid[0], 0, -mid[2]]; for (const [u, v] of [[a, b], [b, c], [c, d]]) m.quad(P(u, 0), P(v, 0), P(v, 0.44), P(u, 0.44), C.edge, to); m.quad(P(a, 0.44), P(b, 0.44), P(c, 0.44), P(d, 0.44), C.edge); }
  const wood = '#9c5a34', dark = '#6f3c24', i = W + 0.54, j = L + 0.54, y = 0.46;
  for (const s of [-1, 1]) { m.quad([s * i, y, -WOODZ], [s * WOOD, y, -WOODZ], [s * WOOD, y, WOODZ], [s * i, y, WOODZ], wood); m.quad([-i, y, s * j], [i, y, s * j], [i, y, s * WOODZ], [-i, y, s * WOODZ], wood); m.quad([s * WOOD, y, -WOODZ], [s * WOOD, y, WOODZ], [s * WOOD, -0.7, WOODZ], [s * WOOD, -0.7, -WOODZ], dark, [s, 0, 0]); m.quad([-WOOD, y, s * WOODZ], [WOOD, y, s * WOODZ], [WOOD, -0.7, s * WOODZ], [-WOOD, -0.7, s * WOODZ], dark, [0, 0, s]);
    for (const k of [-1, 1]) g.add(mesh(chip(1, 1.3, 1, 0.08), dark, [s * (WOOD - 0.7), -1.1, k * (WOODZ - 0.7)])); }
  const lines = new Mould(), dia = (x, z) => lines.quad([x - 0.13, 0.48, z], [x, 0.48, z - 0.2], [x + 0.13, 0.48, z], [x, 0.48, z + 0.2], '#ffe9bd');
  for (const s of [-1, 1]) { for (const z of [-7.5, -5, -2.5, 2.5, 5, 7.5]) dia(s * (W + 1.05), z); for (const x of [-2.5, 0, 2.5]) dia(x, s * (L + 1.05)); }
  lines.quad([-W, 0.012, 5 - 0.03], [W, 0.012, 5 - 0.03], [W, 0.012, 5 + 0.03], [-W, 0.012, 5 + 0.03], C.edge);
  for (const h of HOLES) { const c = mesh(cyl(0.66, 0.66, 0.49, 18), '#12131f', [h.x, 0.245, h.z]); g.add(c); lines.band(arc(h.x, h.z, 0.72, 0, Math.PI * 2, 22), 0.14, 0.5, '#d9a441'); }
  const body = m.mesh({ cast: true }); g.add(body, lines.mesh()); return g;
}

export function playPool({ el, seed, level, avatar, onScore, onEnd, onQuit }) {
  const foe = FOES[level - 1], foeKey = `avatar:${foe.id}${foe.id === avatar ? ':2' : ''}`, w = makeTable(level, seed), C = FELTS[foe.felt];
  let state = 'wait', a = 0, p = 0, time = 0, cpu = null, cheer = 0, strike = 0, stop = false; const keys = new Set();
  const s = open3d({ el, cls: 'g-pool', label: 'Mesa de billar vista desde arriba', sky: C.sky, onQuit, tick, resize, key, span: 19, sun: [-8, 22, 6],
    bar: `<i class="gapx"></i><span class="tag vs2" role="status" aria-label="Bolas metidas"><span class="pz me">${img('avatar:' + avatar, 96)}</span><b class="a">0</b><i>-</i><b class="b">0</b><span class="pz foe">${img(foeKey, 96)}</span></span><i class="gapx"></i>`, how: 'Gira el taco arrastrando sobre la mesa' });
  $('.game', el).insertAdjacentHTML('beforeend', `<div class="pw off" role="slider" tabindex="0" aria-label="Fuerza del tiro" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i><span>Jala y suelta</span></div>`);
  const { scene, cam, fx } = s, bar = $('.pw', el); scene.add(furniture(foe.felt));
  const discs = w.balls.map(b => { const o = b.kind === 9 ? poolBall(R, '#ffffff') : poolBall(R, TONES[b.kind ? b.n : 7], b.kind === -1, !b.kind); o.rotation.set(0.9 + b.id, b.id * 2.1, 0.7); o.position.set(b.x, R, b.z); scene.add(o); return o; });

  /* ayudas de puntería */
  const white = { basic: { } }, strip = () => { const o = mesh(box(1, 0.03, 1), '#ffffff'); o.material = new T.MeshBasicMaterial({ color: '#ffffff' }); o.castShadow = false; o.visible = false; scene.add(o); return o; }, hoop = (r, c, t = 0.07) => { const m = new Mould(); m.band(arc(0, 0, r, 0, Math.PI * 2, 20), t, 0, c, false); const o = m.mesh(white); o.visible = false; scene.add(o); return o; };
  const line = strip(), push = strip(), ghost = hoop(R, '#ffffff'), rings = w.balls.map(b => (b.kind === 9 || b.kind === -1 ? null : hoop(R + 0.13, '#fff6b8', 0.09)));
  const lay = (o, x0, z0, x1, z1, t) => { const d = Math.hypot(x1 - x0, z1 - z0); o.visible = d > 0.05; o.position.set((x0 + x1) / 2, 0.06, (z0 + z1) / 2); o.scale.set(t, 1, Math.max(0.05, d)); o.rotation.y = Math.atan2(x1 - x0, z1 - z0); };
  function guide(on) {
    line.visible = push.visible = ghost.visible = false; rings.forEach((o, i) => { if (!o) return; const b = w.balls[i]; o.visible = on && !b.in && w.legal(b); if (o.visible) { o.position.set(b.x, 0.03, b.z); o.scale.setScalar(1 + (calm() ? 0 : Math.sin(time * 4) * 0.05)); } }); if (!on) return;
    const c = w.balls[0], t = trace(w.balls, a), d = way(a); lay(line, c.x + d.x * R * 1.3, c.z + d.z * R * 1.3, t.x - d.x * R, t.z - d.z * R, 0.07); ghost.visible = true; ghost.position.set(t.x, 0.06, t.z); if (t.hit) { const k = R + 2.4 - level * 0.12; lay(push, t.hit.x + t.nx * R, t.hit.z + t.nz * R, t.hit.x + t.nx * k, t.hit.z + t.nz * k, 0.1); }
  }

  /* personajes con su taco y sus guantes */
  const person = (k, c, side) => { const o = new T.Group(), man = stand(k, 3.3), cue = taco(c), g1 = glove(), g2 = glove(); if (man.wide > 2.5) man.body.scale.multiplyScalar(2.5 / man.wide); o.add(man); cue.rotation.order = 'YXZ'; cue.traverse(m => { m.castShadow = m.isMesh; }); g1.traverse(m => { m.castShadow = m.isMesh; }); g2.traverse(m => { m.castShadow = m.isMesh; }); cue.add(g1, g2); const home = { x: side * (W - 1.6), z: side * (L + 3) }; o.position.set(home.x, LOW, home.z); scene.add(o, cue); return { o, man, cue, g1, g2, side, home, k: 0, hand: 1, v: new T.Vector3() }; };
  const me = person('avatar:' + avatar, BLUE, 1), him = person(foeKey, RED, -1), E = new T.Object3D(); E.rotation.order = 'YXZ';
  /** Dónde se pone para tirar: junto a la mesa si llega; si no, se sube. */
  function spot(c, d) { const e = Math.min(d.x ? (c.x + Math.sign(d.x) * (WOOD + 0.9)) / d.x : 1e9, d.z ? (c.z + Math.sign(d.z) * (WOODZ + 0.9)) / d.z : 1e9); return e <= 6.1 ? Math.max(3.7, e) : 4.5; }
  const turnTo = (o, to, dt, k = 10) => { let d = to - o.rotation.y; d = (((d + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI; o.rotation.y += d * Math.min(1, dt * k); };
  function pose(u, busy, joy, dt) {
    const c = w.balls[0], d = way(a), look = Math.atan2(cam.position.x, cam.position.z); let x = u.home.x, z = u.home.z, face;
    if (busy) { const D = spot(c, d); face = Math.atan2(d.x, d.z); let n = look - face; n = (((n + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI; if (Math.abs(n) < 2.7 && Math.abs(n) > 0.15) u.hand = Math.sign(n); x = c.x - d.x * D + Math.cos(a) * 0.95 * u.hand; z = c.z - d.z * D + Math.sin(a) * 0.95 * u.hand; face += u.hand * Math.min(1.15, Math.abs(n)); } else face = look;
    const o = u.o.position, k = Math.min(1, dt * 8), far = Math.hypot(x - o.x, z - o.z); o.x += (x - o.x) * k; o.z += (z - o.z) * k; const ax = Math.abs(o.x), az = Math.abs(o.z), ground = ax < W + 0.4 && az < L + 0.4 ? 0 : ax < WOOD + 0.4 && az < WOODZ + 0.4 ? 0.46 : LOW;
    o.y += (ground + Math.min(1.8, far * 0.5) + (joy && !calm() ? Math.abs(Math.sin(time * 9)) * 1 : 0) - o.y) * Math.min(1, dt * 14); turnTo(u.man, face, dt); u.man.rotation.x += ((busy && state !== 'strike' ? 0.16 : 0) - u.man.rotation.x) * k;
    /* el taco: apuntando a la blanca o de pie a su lado */
    u.k += ((busy ? 1 : 0) - u.k) * Math.min(1, dt * 12); const back = R + 0.12 + p * 2.3; if (busy) { u.v.set(c.x - d.x * back, R + 0.06 + back * 0.15, c.z - d.z * back); E.rotation.set(-0.15, -a, 0); } else { const r = { x: Math.cos(look), z: -Math.sin(look) }; u.v.set(o.x + r.x * 1.35, o.y + 7.1 * 0.72, o.z + r.z * 1.35); E.rotation.set(Math.PI / 2, 0, 0); }
    const near = busy && u.k > 0.985 ? 1 : Math.min(1, dt * 12); u.cue.position.lerp(u.v, near); u.cue.quaternion.slerp(E.quaternion, near); u.cue.scale.setScalar(busy ? 1 : 0.72 + 0.28 * u.k);
    const D = busy ? Math.hypot(x - c.x, z - c.z) : 0; u.g1.visible = busy; u.g1.position.set(0, -0.08, Math.max(0.5, 2.9 - p * 2.3)); u.g2.position.set(0, 0, busy ? Math.min(6.9, D - back + 1.1) : 5.3);
  }

  function resize() {
    const wide = s.W > s.H * 1.05, pts = []; for (const x of [-WOOD - 0.3, WOOD + 0.3]) for (const z of [-WOODZ, WOODZ]) pts.push(new T.Vector3(x, 0, z));
    if (wide) pts.push(new T.Vector3(-W, 0.9, -L - 3), new T.Vector3(W, LOW, L + 4)); else pts.push(new T.Vector3(-3, 1.2, -L - 3), new T.Vector3(3, LOW, L + 3.9));
    frameAll(cam, pts, wide ? Math.PI / 2 : 0, wide ? 0.95 : 0.76, wide ? [-1 + 24 / s.W, 1 - (2 * 84) / s.W, -1 + (2 * 50) / s.H, 1 - (2 * 58) / s.H] : [-0.985, 0.985, -1 + (2 * 84) / s.H, 1 - (2 * 108) / s.H]);
  }
  const how = t => { const q = $('.how', el); q.textContent = t; q.classList.remove('out'); };
  const marks = () => { $('.vs2 .a', el).textContent = w.count(1); $('.vs2 .b', el).textContent = w.count(-1); };
  const sum = () => ({ mine: w.count(1), left: w.total - w.count(-1), total: w.total, won: !!w.won }), report = () => onScore?.({ score: poolPoints(level, { ...sum(), won: false }), correct: w.count(1), total: w.total, ms: Math.round(w.t * 1000) });
  const power = v => { p = v; bar.style.setProperty('--p', v); bar.setAttribute('aria-valuenow', Math.round(v * 100)); bar.classList.toggle('on', v > 0); };
  /** Empieza el turno de quien toque. */
  function turn() {
    const mine = w.turn > 0, black = w.goal() === 0, two = w.shots > 1 ? '. Tienes 2 tiros' : ''; power(0); time = 0; $('.pz.me', el).classList.toggle('on', mine); $('.pz.foe', el).classList.toggle('on', !mine); bar.classList.toggle('off', !mine);
    if (mine) { state = 'aim'; const q = w.balls.filter(b => !b.in && w.legal(b)).map(b => ({ x: b.x, z: b.z, d: Math.hypot(b.x - w.balls[0].x, b.z - w.balls[0].z) + (trace(w.balls, Math.atan2(b.x - w.balls[0].x, -(b.z - w.balls[0].z))).hit === b ? 0 : 99) })).sort((x, y) => x.d - y.d)[0], c = w.balls[0]; a = w.hits ? Math.atan2(q.x - c.x, -(q.z - c.z)) : 0; how(w.hits ? (black ? `Solo te falta la negra${two}` : `Tu turno: mete las lisas${two}`) : 'Arrastra en la mesa para apuntar y jala la barra para tirar'); } else { state = 'think'; how(`Turno de ${foe.name}: va por ${black ? 'la negra' : 'las rayadas'}`); cpu = null; }
  }
  const FOUL = { blanca: 'Entró la blanca', negra: 'La negra va al final', nada: 'No tocó ninguna bola', otra: 'Tocó otra bola primero' };
  const ON = {
    hit({ v, x, z }) { if (v > 0.7) sound(v > 9 ? 'crack' : 'clack'); if (v > 14) for (let i = 0; i < 5; i++) fx.flame({ x, y: R, z, vx: rand(-3, 3), vy: rand(1, 3), vz: rand(-3, 3), g: 9, life: 0.35, size: rand(0.08, 0.16), c: '#ffffff' }); },
    rail({ v }) { if (v > 2.5) sound('wall'); },
    in({ b, h }) { sound('cup'); b.hole = h; b.fall = 0; marks(); const good = b.kind === 1; navigator.vibrate?.(good ? 40 : 15); if (b.kind === 1 || b.kind === -1) { if (good) sound('star'); for (let i = 0; i < 9; i++) fx.flame({ x: h.x, y: 0.6, z: h.z, vx: rand(-3, 3), vy: rand(3, 7), vz: rand(-3, 3), g: 13, life: rand(0.4, 0.7), size: rand(0.1, 0.24), c: [TONES[b.n], '#ffffff', '#ffe14d'][i % 3] }); report(); } },
    turn({ was, foul, own }) { const mine = was > 0; if (foul) { s.say(FOUL[foul], mine ? 'bad' : 'good', null, '44%'); sound(mine ? 'no' : 'ok'); } else if (own) { s.say(mine ? '¡Otra vez!' : `${foe.name} repite`, mine ? 'good' : 'fast', null, '44%'); if (mine) cheer = 1.1; } for (const b of w.balls) if (!b.in) b.hole = null; state = 'rest'; time = 0; },
    over({ won }) { state = 'over'; time = 0; s.say(won ? '¡Ganaste!' : `Ganó ${foe.name}`, won ? 'good' : 'bad', null, '44%'); sound(won ? 'win' : 'lose'); if (won) { cheer = 9; burst($('.game', el), { n: 50, y: 0.4 }); } guide(false); s.later(finish, 1700); },
  };
  function finish() { if (stop) return; stop = true; const q = sum(); onEnd({ points: poolPoints(level, q), correct: q.mine, total: q.total, ms: Math.round(w.t * 1000), log: [], done: q.won, stars: poolStars(q), against: w.count(-1), rival: foe.name }); }
  function shoot() { if (p < MIN) return power(0); state = 'strike'; strike = p; time = 0; bar.classList.add('off'); }

  const axis = new T.Vector3();
  function tick(dt) {
    time += dt; cheer = Math.max(0, cheer - dt);
    if (state === 'aim') { if (keys.size) { const fine = keys.has('fine') ? 0.2 : 1; if (keys.has('l')) a -= dt * 0.9 * fine; if (keys.has('r')) a += dt * 0.9 * fine; if (keys.has('u')) power(Math.min(1, p + dt * 0.7)); if (keys.has('d')) power(Math.max(0, p - dt * 0.7)); } }
    else if (state === 'rest' && time > 0.55) turn();
    else if (state === 'think') { // el rival gira, jala el taco y tira
      if (!cpu) { cpu = w.plan(); cpu.from = a; let d = cpu.a - a; d = (((d + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI; cpu.by = d; }
      const k = Math.min(1, time / 1), g = k * k * (3 - 2 * k); a = cpu.from + cpu.by * g; if (time > 1.15) p = cpu.p * Math.min(1, (time - 1.15) / 0.5); if (time > 1.8) { strike = cpu.p; a = cpu.a; state = 'strike'; time = 0; }
    } else if (state === 'strike') { const k = Math.min(1, time / 0.08); p = strike * (1 - k) - k * 0.04; if (k === 1) { w.shoot(a, strike); sound(strike > 0.7 ? 'crack' : 'clack'); navigator.vibrate?.(20); state = 'roll'; time = 0; bar.style.setProperty('--p', 0); bar.classList.remove('on'); } }
    for (const e of w.tick(state === 'wait' ? 0 : dt)) ON[e.e]?.(e);
    w.balls.forEach((b, i) => {
      const o = discs[i]; if (b.in) { b.fall = (b.fall || 0) + dt * 4; const k = Math.min(1, b.fall), h = b.hole || HOLES[0]; o.visible = k < 1; o.position.x += (h.x - o.position.x) * Math.min(1, dt * 14); o.position.z += (h.z - o.position.z) * Math.min(1, dt * 14); o.position.y = R + 0.3 - k * 0.3; o.scale.setScalar(Math.max(0.01, 1 - k * 0.7)); return; }
      o.visible = true; o.scale.setScalar(1); const dx = b.x - o.position.x, dz = b.z - o.position.z, d = Math.hypot(dx, dz); o.position.set(b.x, R, b.z); if (d > 1e-4 && d < 3) o.rotateOnWorldAxis(axis.set(dz / d, 0, -dx / d), d / R);
    });
    guide(state === 'aim'); const busy = state !== 'roll' && state !== 'rest' && state !== 'over' && state !== 'wait' || (state === 'roll' && time < 0.35); pose(me, busy && w.turn > 0, cheer > 0, dt); pose(him, busy && w.turn < 0, state === 'over' && !w.won, dt);
  }

  /* mandos: arrastrar gira el taco alrededor de la blanca, tocar apunta a ese punto y la barra da la fuerza */
  let hold = null, grab = null; const { cv } = s, toward = q => Math.atan2(q.x - w.balls[0].x, -(q.z - w.balls[0].z));
  s.onpause = () => { hold = null; keys.clear(); if (grab) { grab = null; power(0); } }; s.live = () => state !== 'over';
  cv.onpointerdown = e => { if (state !== 'aim' || hold) return; const q = s.spot(e); hold = { id: e.pointerId, a: toward(q), x: e.clientX, y: e.clientY, far: false }; try { cv.setPointerCapture(e.pointerId); } catch { /* sin captura */ } };
  cv.onpointermove = e => { if (hold?.id !== e.pointerId || state !== 'aim') return; if (!hold.far && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 6) return; hold.far = true; const q = s.spot(e), to = toward(q), d = Math.hypot(q.x - w.balls[0].x, q.z - w.balls[0].z); let n = to - hold.a; n = (((n + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI; a += n * Math.min(1, d / 3); hold.a = to; };
  cv.onpointerup = cv.onpointercancel = e => { if (hold?.id !== e.pointerId) return; if (!hold.far && state === 'aim' && e.type === 'pointerup') { a = toward(s.spot(e)); sound('tap'); } hold = null; };
  bar.onpointerdown = e => { if (state !== 'aim') return; e.preventDefault(); grab = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { bar.setPointerCapture(e.pointerId); } catch { /* sin captura */ } };
  bar.onpointermove = e => { if (grab?.id !== e.pointerId) return; const b = bar.getBoundingClientRect(), tall = b.height > b.width; power(Math.max(0, Math.min(1, tall ? (e.clientY - grab.y) / (Math.min(b.height, 260) * 0.72) : Math.abs(e.clientX - grab.x) / (b.width * 0.62)))); };
  bar.onpointerup = e => { if (grab?.id !== e.pointerId) return; grab = null; if (state === 'aim') shoot(); }; bar.onpointercancel = () => { grab = null; power(0); };
  const KEY = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd', Shift: 'fine' };
  function key(k, down) { if (k === ' ' || k === 'Enter') { if (down && state === 'aim' && p >= MIN) shoot(); return true; } const q = KEY[k]; if (!q) return false; if (down) keys.add(q); else keys.delete(q); return q !== 'fine'; }

  s.start(); sound('go'); s.later(turn, 900); return s.close;
}
