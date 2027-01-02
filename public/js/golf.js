// Minigolf: tres hoyos por nivel sobre una isla. Tu avatar es quien golpea. hoyos.js genera los campos y mueve la bola.
import * as T from '../vendor/three-2.js';
import { Mould, arc, stand, frameAll, open3d } from './escena.js';
import { makeCourse, playHole, lie, lift, GATE, HALF, WIDE, stance, golfPoints, aceBonus, golfStars, HOLES, BALL, CUP, EXTRA } from './hoyos.js';
import { club, pennant, palm, stone, mill, windmill } from './deportes.js';
import { kit } from './models.js';
import { rng } from './core.js';
import { rand } from './sparks.js';
import { $, sound, calm, burst } from './ui.js';
const { mesh, group, cyl, chip, ball: orb, cone } = kit;

const Y = 2.6, RIM = 0.38, TALL = 0.42, RED = '#e8573c', NAMES = { '-3': '¡Albatros!', '-2': '¡Águila!', '-1': '¡Birdie!', 0: '¡Par!' };

/** Campo del hoyo: césped, bordes, pilares, obstáculos e isla. */
function build(hole, seed) {
  const r = rng(seed), g = new T.Group(), m = new Mould(), { rim, pts } = hole, n = rim.length, solid = new T.Group(), live = [];
  let area = 0; for (let i = 0; i < n; i++) { const a = rim[i], b = rim[(i + 1) % n]; area += a.x * b.z - b.x * a.z; } const sg = area > 0 ? 1 : -1;
  const nor = i => { const a = rim[i], b = rim[(i + 1) % n], d = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(sg * (b.z - a.z)) / d, (-sg * (b.x - a.x)) / d]; };
  const out = rim.map((p, i) => { const [ax, az] = nor((i - 1 + n) % n), [bx, bz] = nor(i), k = RIM / Math.max(0.5, 1 + ax * bx + az * bz); return [p.x + (ax + bx) * k, p.z + (az + bz) * k]; });
  const P = (x, y, z) => [x, y, z], soil = (x, z) => Y + lie(pts, x, z).y;
  /* césped a franjas */
  const edge = (p, s) => [p.x + Math.cos(p.a) * p.h * s, p.z + Math.sin(p.a) * p.h * s], tone = (s, g = 0) => (Math.abs(g) > 0.14 ? (Math.floor(s / 0.85) % 2 ? '#a3c936' : '#98bf2f') : Math.floor(s / 1.7) % 2 ? '#c3e04a' : '#b7d83f');
  for (let i = 0; i < pts.length - 1; i++) { const [a, b, c, d] = [edge(pts[i], -1), edge(pts[i], 1), edge(pts[i + 1], 1), edge(pts[i + 1], -1)], u = Y + pts[i].y, v = Y + pts[i + 1].y; m.quad(P(a[0], u, a[1]), P(b[0], u, b[1]), P(c[0], v, c[1]), P(d[0], v, d[1]), tone(pts[i].s, (pts[i + 1].y - pts[i].y) / (pts[i + 1].s - pts[i].s))); m.quad(P(a[0], u - 0.55, a[1]), P(b[0], u - 0.55, b[1]), P(c[0], v - 0.55, c[1]), P(d[0], v - 0.55, d[1]), '#b8412c', [0, -1, 0]); }
  const E = pts[pts.length - 1], top = Y + E.y, cap = rim.slice(pts.length - 1, pts.length + 10); for (let i = 0; i < cap.length - 1; i++) { m.tri(P(E.x, top, E.z), P(cap[i].x, top, cap[i].z), P(cap[i + 1].x, top, cap[i + 1].z), tone(E.s)); m.tri(P(E.x, top - 0.55, E.z), P(cap[i].x, top - 0.55, cap[i].z), P(cap[i + 1].x, top - 0.55, cap[i + 1].z), '#b8412c', [0, -1, 0]); }
  for (let i = 0; i < n; i++) {
    const a = rim[i], b = rim[(i + 1) % n], c = out[i], d = out[(i + 1) % n], [nx, nz] = nor(i), k = a.open ? 0.01 : TALL, c1 = a.open ? '#ffd35c' : RED, prev = rim[(i - 1 + n) % n], u = Y + a.y, v = Y + b.y;
    if (!a.open) m.quad(P(a.x, u, a.z), P(b.x, v, b.z), P(b.x, v + k, b.z), P(a.x, u + k, a.z), '#d24a31', [-nx, 0, -nz]);
    m.quad(P(a.x, u + k, a.z), P(b.x, v + k, b.z), P(d[0], v + k, d[1]), P(c[0], u + k, c[1]), c1); m.quad(P(c[0], u + k, c[1]), P(d[0], v + k, d[1]), P(d[0], v - 0.6, d[1]), P(c[0], u - 0.6, c[1]), a.open ? '#e2a93a' : '#d24a31', [nx, 0, nz]);
    if (prev.open !== a.open) m.quad(P(a.x, u, a.z), P(c[0], u, c[1]), P(c[0], u + TALL, c[1]), P(a.x, u + TALL, a.z), '#d24a31', [(b.x - a.x) * (a.open ? 1 : -1), 0, (b.z - a.z) * (a.open ? 1 : -1)]);
  }
  /* salida, hoyo y arena: dibujos planos sobre el césped */
  const flat = new Mould(), t = hole.tee, A = pts[2].a, fan = (x, z, rad, c, y, clip) => { const l = arc(x, z, rad, 0, Math.PI * 2, 22).map(([px, pz]) => { for (let k = 1; clip && k > 0 && !clip(px, pz); k -= 0.06) { px = x + (px - x) * 0.94; pz = z + (pz - z) * 0.94; } return [px, pz]; }); for (let i = 0; i < 22; i++) flat.tri(P(x, y, z), P(l[i][0], y, l[i][1]), P(l[i + 1][0], y, l[i + 1][1]), c); };
  flat.band([[t.x + Math.sin(A) * -0.55, t.z + Math.cos(A) * 0.55], [t.x + Math.sin(A) * 0.55, t.z - Math.cos(A) * 0.55]], 1.5, soil(t.x, t.z) + 0.02, '#8fb52c');
  /* flechas que apuntan cuesta abajo */
  for (const l of hole.lifts) for (let q = l.from + 0.5; q < l.to - 0.3; q += 0.75) {
    const p = pts.find(o => o.s >= q); if (!p || Math.abs(p.g) < 0.24) continue; const w = p.g > 0 ? -1 : 1, fx = Math.sin(p.a) * w, fz = -Math.cos(p.a) * w, sx = -fz, sz = fx, V = (u, v) => { const x = p.x + sx * u + fx * v, z = p.z + sz * u + fz * v; return [x, soil(x, z) + 0.03, z]; };
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const u = i / 3, v = (i + 1) / 3; flat.quad(V(k * 0.62 * u, 0.3 - 0.42 * u), V(k * 0.62 * v, 0.3 - 0.42 * v), V(k * 0.62 * v, 0.12 - 0.42 * v), V(k * 0.62 * u, 0.12 - 0.42 * u), '#eefbb4'); }
  }
  const inn = playHole(hole).inside; for (const o of hole.items) if (o.kind === 'arena') { fan(o.x, o.z, o.r, '#dcb96e', Y + o.y + 0.02, inn); fan(o.x, o.z, o.r * 0.86, '#f0d796', Y + o.y + 0.03, inn); }
  fan(hole.cup.x, hole.cup.z, CUP + 0.07, '#e9f7b8', top + 0.035); fan(hole.cup.x, hole.cup.z, CUP, '#16210f', top + 0.045);
  const base = m.mesh({ cast: true }), marks = flat.mesh({ basic: {} }); solid.add(base);
  const flag = pennant(2.7); flag.position.set(hole.cup.x, top, hole.cup.z); solid.add(flag);
  /* obstáculos */
  for (const o of hole.items) {
    const Y0 = Y + o.y, face = -Math.atan2(o.nz, o.nx);
    if (o.kind !== 'molino') for (const b of o.bars || []) { const dx = b.b[0] - b.a[0], dz = b.b[1] - b.a[1], l = Math.hypot(dx, dz); solid.add(mesh(chip(l + b.r * 2, 0.62, b.r * 2, 0.06), '#ffd35c', [(b.a[0] + b.b[0]) / 2, Y0 + 0.3, (b.a[1] + b.b[1]) / 2], [0, -Math.atan2(dz, dx), 0])); }
    for (const p of o.pegs || []) solid.add(mesh(cyl(p.r * 0.8, p.r, 0.66, 9), '#ffffff', [p.x, Y0 + 0.33, p.z]), mesh(orb(p.r * 0.84, 1), '#ff6b9d', [p.x, Y0 + 0.72, p.z]));
    if (o.kind === 'hueco') { const l = rim.map((q, i) => (q.open !== rim[(i - 1 + n) % n].open ? [...out[i], q.y] : null)).filter(Boolean); for (const [x, z, y] of l) solid.add(mesh(cone(0.24, 0.6, 7), '#ff8a2a', [x, Y + y + TALL + 0.3, z])); }
    if (o.kind === 'vaiven') { const k = mesh(chip(o.w * 2 + 0.52, 0.6, 0.52, 0.08), '#2f8fe8', [0, 0.32, 0], [0, -Math.atan2(o.nz, o.nx), 0]), q = group(k); g.add(q); live.push([o, q]); }
    if (o.kind === 'aspas') { const q = mill(o.w + 0.2); q.position.set(o.x, Y0, o.z); g.add(q); live.push([o, q]); }
    if (o.kind === 'molino') { const q = windmill(GATE, HALF); q.position.set(o.x, Y0, o.z); q.rotation.y = face; q.traverse(k => { if (k.isMesh) { k.material = k.material.clone(); k.material.transparent = true; k.own = k.castShadow = k.receiveShadow = true; } }); g.add(q); live.push([o, q]); }
    if (o.kind === 'pistones') { const q = group([-1, 0, 1].map(k => mesh(chip(0.94, 0.7, 0.44, 0.06), k ? '#8a5cf0' : '#ff7db4', [k * WIDE, 0, 0]))); for (const k of [-1, 0, 1]) { const v = mesh(chip(0.98, 0.04, 0.56, 0.01), '#4b3a86', [o.x + o.nx * k * WIDE, Y0 + 0.01, o.z + o.nz * k * WIDE], [0, face, 0]); solid.add(v); } q.position.set(o.x, Y0, o.z); q.rotation.y = face; g.add(q); live.push([o, q]); }
  }
  /* isla bajo el campo */
  const xs = rim.map(p => p.x), zs = rim.map(p => p.z), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, N = 26, k = Array.from({ length: N }, () => 0.94 + r() * 0.16), land = new Mould(), from = r() * 6.3;
  const far = Array.from({ length: N }, (_, i) => { const t = (i / N) * Math.PI * 2, x = Math.cos(t), z = Math.sin(t); let d = 3.4; for (const p of rim) { const px = p.x - cx, pz = p.z - cz, u = px * x + pz * z; if (u > 0 && Math.abs(px * z - pz * x) < 1.6 + u * 0.2) d = Math.max(d, u); } return d; }), soft = far.map((d, i) => (far[(i - 1 + N) % N] + d * 2 + far[(i + 1) % N]) / 4 + 0.35);
  const ring2 = (f, y, jag = 1) => Array.from({ length: N }, (_, i) => { const t = (i / N) * Math.PI * 2, d = soft[i] * f * (1 + (k[i] - 1) * jag); return [cx + Math.cos(t) * d, y, cz + Math.sin(t) * d]; }), rings = [ring2(1.12, -0.9), ring2(1.02, 0.35), ring2(0.9, 0.95), ring2(0.55, 1.35, 0.5)];
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, a = (i / N) * 6.283, rock = Math.cos(a - from) > 0.55, to = [Math.cos(a), 0.8, Math.sin(a)], tint = l => l[Math.floor(r() * l.length)];
    land.quad(rings[0][i], rings[0][j], rings[1][j], rings[1][i], tint(rock ? ['#c98d5f', '#b87a52'] : ['#f3e3ab', '#ead795', '#f7ecc0']), to); land.quad(rings[1][i], rings[1][j], rings[2][j], rings[2][i], tint(rock ? ['#a97350', '#8f7a3c'] : ['#f0dfa6', '#e5cd90', '#8a9c3c']), to);
    land.quad(rings[2][i], rings[2][j], rings[3][j], rings[3][i], tint(['#4f8f31', '#447f2b', '#5a9b38'])); land.tri(rings[3][i], rings[3][j], [cx, 1.5, cz], tint(['#4a8a2f', '#549636']));
  }
  solid.add(land.mesh({ cast: false }));
  const sea = new Mould(); for (const [f, y, c] of [[1.24, 0.03, '#9fdcf0'], [1.13, 0.05, '#f2fbff']]) { const l = ring2(f, y, 1.4); for (let i = 0; i < N; i++) sea.tri([cx, y, cz], l[i], l[(i + 1) % N], c); } const foam = sea.mesh({ basic: { transparent: true, opacity: 0.55, depthWrite: false } });
  for (let i = 0; i < 9; i++) { const a = from + (r() - 0.5) * 1.7, d = soft[Math.floor((((a % 6.283) + 6.283) % 6.283) / 6.283 * N) % N] * (1.02 + r() * 0.14), q = stone(['#e2794f', '#d2683f', '#c98d7c'][i % 3], 0.6 + r() * 0.75, i); q.position.set(cx + Math.cos(a) * d, 0.1, cz + Math.sin(a) * d); solid.add(q); }
  /* pilares cada pocos metros */
  for (let s = 1; s < E.s; s += 4.6) { const p = pts.find(q => q.s >= s); solid.add(mesh(chip(0.62, Y + 0.6, 0.62, 0.05), '#f6efe2', [p.x, (Y - 1.7) / 2 + p.y, p.z], [0, -p.a, 0])); } solid.add(mesh(chip(0.62, Y + 0.6, 0.62, 0.05), '#f6efe2', [E.x, (Y - 1.7) / 2 + E.y, E.z]));
  const clear = (x, z) => Math.min(...rim.map(p => Math.hypot(p.x - x, p.z - z))) * (inn(x, z) ? -1 : 1);
  return { g, solid, base, top: marks, foam, live, flag, clear, cx, cz, soft, N, r };
}

export function playGolf({ el, seed, level, avatar, onScore, onEnd, onQuit }) {
  const course = makeCourse(level, seed), list = []; let at = 0, w = playHole(course[0]), B = null, mode = 'wait', time = 0, aim = { a: 0, p: 0 }, show = false, side = -1, swing = 0, clock = 0, hop = null, sink = 0, joy = 0, shown = 0;
  const keys = new Set();
  const s = open3d({ el, cls: 'g-golf', label: 'Campo de minigolf sobre una isla', sky: '#2f78c2', onQuit, tick, resize, key, sun: [-13, 22, 9], span: 20,
    bar: `<span class="tag">Hoyo <b class="hn">1/${HOLES}</b></span><i class="gapx"></i><span class="tag">Par <b class="pr"></b></span><span class="tag" role="status">Golpes <b class="ht">0</b></span>`, how: 'Arrastra hacia atrás y suelta para golpear' });
  const { scene, cam, fx } = s;
  /* mar de facetas */
  const sea = new Mould(), rr = rng('olas'), N = 34, D = 130, hs = Array.from({ length: (N + 1) ** 2 }, () => [(rr() - 0.5) * 2, (rr() - 0.5) * 2]), V = (i, j) => { const [a, b] = hs[i * (N + 1) + j]; return [(i / N - 0.5) * D + a, 0, (j / N - 0.5) * D + b]; }, blue = ['#2f7cc6', '#3484cd', '#2b73bb', '#398ad2', '#3a93cf'];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { sea.tri(V(i, j), V(i + 1, j), V(i + 1, j + 1), rr.pick(blue)); sea.tri(V(i, j), V(i + 1, j + 1), V(i, j + 1), rr.pick(blue)); }
  const clean = !s.gl.lite && !s.gl.soft, water = sea.mesh({ basic: clean ? { transparent: true, opacity: 0.7 } : {} }); water.receiveShadow = false; water.renderOrder = clean ? 1 : 0; scene.add(water);
  const white = mesh(orb(BALL, 2), '#ffffff'); white.castShadow = true; scene.add(white);
  const hero = new T.Group(), man = stand('avatar:' + avatar, 2.25), arm = new T.Group(), stick = club(); stick.rotation.x = -0.62; arm.position.set(0, 1.12, 0.3); arm.add(stick); arm.traverse(m => { m.castShadow = true; }); if (man.wide > 2) man.body.scale.multiplyScalar(2 / man.wide); hero.add(man, arm); scene.add(hero);
  const dots = new T.InstancedMesh(new T.IcosahedronGeometry(0.13, 1), new T.MeshBasicMaterial({ color: '#ffffff' }), 14), o3 = new T.Object3D(), hot = new T.Color('#ff3b2f'), mild = new T.Color('#ffffff'); dots.frustumCulled = false; dots.count = 0; scene.add(dots);

  const half = Math.min(2, man.wide) / 2, hole = () => course[at], nearest = (x, z) => hole().pts.reduce((b, p, i) => { const d = Math.hypot(p.x - x, p.z - z); return d < b.d ? { d, i } : b; }, { d: 1e9, i: 0 }).i;
  const ground = (x, z) => Y + lie(hole().pts, x, z).y;
  /** Hacia dónde conviene mirar: unos metros más allá por el campo. */
  const ahead = () => { const P = hole().pts, q = P[Math.min(P.length - 1, nearest(w.x, w.z) + 10)]; return Math.atan2(q.x - w.x, -(q.z - w.z)); };
  /** Sitio del personaje junto a la bola, sin taparla. */
  const place = a => { const x = cam.position.x - w.x, z = cam.position.z - w.z, l = Math.hypot(x, z) || 1, p = stance(w, a, half, { x: x / l, z: z / l }, side); side = p.i; return p; };
  function load() {
    if (B) { for (const o of [B.g, B.solid, B.top, B.foam, B.deep, ...B.extra].filter(Boolean)) s.free(o); }
    w = playHole(hole()); B = build(hole(), `${seed}:${level}:${at}`); B.extra = []; scene.add(B.g, B.solid, B.top, B.foam); B.solid.traverse(m => { if (m.isMesh && !m.own) { m.castShadow = true; m.receiveShadow = true; } });
    const az = look(), back = [-Math.sin(az), -Math.cos(az)]; let trees = [];
    for (let i = 0; i < 160; i++) { const a = B.r() * 6.283, d = B.soft[Math.floor((a / 6.283) * B.N) % B.N] * (0.25 + B.r() * 0.72), x = B.cx + Math.cos(a) * d, z = B.cz + Math.sin(a) * d, c = B.clear(x, z); if (c > 1.15) trees.push({ x, z, v: (x - B.cx) * back[0] + (z - B.cz) * back[1] + Math.min(2, c) }); }
    const free = (q, h, r) => [0.5, 1].every(k => { const u = ((1 + h * k - Y) / Math.tan(0.86)) * 1; return B.clear(q.x - Math.sin(az) * u, q.z - Math.cos(az) * u) > r * k; }); // la copa no debe tapar el campo
    trees.sort((a, b) => b.v - a.v); const one = trees.find(q => free(q, 5.2, 2)), two = trees.find(q => one && free(q, 2.2, 1.5) && Math.hypot(q.x - one.x, q.z - one.z) > 4 && q.v > -1);
    if (one) { const p = palm(5.2, 10, B.r() * 6); p.position.set(one.x, 1, one.z); p.rotation.z = 0.05; B.solid.add(p); } if (two) { const p = palm(3, 8, B.r() * 6); p.scale.setScalar(0.72); p.position.set(two.x, 1, two.z); B.solid.add(p); }
    for (const q of trees.slice(6, 60).filter((_, i) => i % 9 === 0)) { const b = mesh(cone(0.3, 0.7, 5), '#3f8a33', [q.x, 1.35, q.z]); B.solid.add(b, mesh(cone(0.22, 0.5, 5), '#6fae3c', [q.x + 0.35, 1.3, q.z + 0.1])); }
    B.solid.traverse(m => { if (m.isMesh) m.castShadow = m.castShadow || !m.own; });
    if (clean) { B.deep = B.solid.clone(); B.deep.scale.y = -1; B.deep.traverse(m => { m.castShadow = m.receiveShadow = false; }); scene.add(B.deep); } // reflejo bajo el agua
    $('.hn', el).textContent = `${at + 1}/${HOLES}`; $('.pr', el).textContent = hole().par; count(); mode = 'aim'; sink = 0; side = -1; s.fit(); aim = { a: ahead(), p: 0 }; show = false; white.visible = true; const p = place(aim.a); hero.position.set(p.x, ground(p.x, p.z), p.z); hop = null;
  }
  const count = () => { $('.ht', el).textContent = w.hits; };
  const view = az => { const pts = hole().rim.filter((_, i) => i % 3 === 0).map(p => new T.Vector3(p.x, Y + p.y, p.z)), { tee, cup } = hole(); for (const o of hole().items) if (o.kind === 'molino') pts.push(new T.Vector3(o.x, Y + o.y + 2.8, o.z)); pts.push(new T.Vector3(tee.x, ground(tee.x, tee.z) + 2, tee.z), new T.Vector3(cup.x, ground(cup.x, cup.z) + 2.6, cup.z), new T.Vector3(cup.x, 0.4, cup.z), new T.Vector3(tee.x, 0.4, tee.z)); for (let i = 0; i < B.N; i += 2) { const t = (i / B.N) * Math.PI * 2; pts.push(new T.Vector3(B.cx + Math.cos(t) * B.soft[i] * 0.94, 0.3, B.cz + Math.sin(t) * B.soft[i] * 0.94)); } return frameAll(cam, pts, az, 0.86, [-0.92, 0.92, -1 + (2 * 84) / s.H, 1 - (2 * 84) / s.H], s.W > s.H ? 36 : 52); };
  /** Giro de la cámara con el que el hoyo se ve más grande; mejor si se tira hacia arriba. */
  const look = () => { let best = null; for (let i = 0; i < 12; i++) { const az = -0.42 + (i * Math.PI) / 6, { tee, cup } = hole(), up = (tee.x - cup.x) * Math.sin(az) + (tee.z - cup.z) * Math.cos(az), d = view(az).dist * (up > 2 ? 1 : up > 0 ? 1.06 : 1.16); if (!best || d < best.d) best = { d, az }; } return best.az; };
  function resize() {
    if (!B) return; const f = view(look()); s.sun.position.set(f.at.x - 13, 22, f.at.z + 9); s.sun.target.position.copy(f.at);
  }
  const ms = () => Math.round(time * 1000), tally = () => ({ points: golfPoints(level, list), correct: list.filter(h => h.in).length });
  function close(ok) { // el hoyo terminó
    mode = 'wait'; list.push({ par: hole().par, hits: w.hits, in: ok }); const q = tally(); onScore?.({ score: q.points, correct: q.correct, total: HOLES, ms: ms() });
    s.later(() => { if (++at < HOLES) { const f = $('.game', el); f.classList.add('swap'); s.later(() => { load(); f.classList.remove('swap'); sound('whoosh'); }, 260); } else { const hits = list.reduce((a, h) => a + h.hits, 0), par = list.reduce((a, h) => a + h.par, 0), done = q.correct === HOLES; onEnd({ ...q, total: HOLES, ms: ms(), log: [], done, stars: done ? golfStars(hits - par) : 0, hits, par, aces: list.filter(h => h.in && h.hits === 1).length }); } }, ok ? 2000 : 1500);
  }
  const walk = () => { aim = { a: ahead(), p: 0 }; const to = place(aim.a); hop = { t: 0, from: { x: hero.position.x, z: hero.position.z }, to, T: Math.min(0.9, 0.35 + Math.hypot(to.x - hero.position.x, to.z - hero.position.z) * 0.06) }; mode = 'walk'; };
  const spent = () => { if (w.hits < hole().par + EXTRA) return false; s.say('Demasiados golpes', 'bad'); sound('lose'); close(false); return true; };
  const ON = {
    sand({ v }) { sound('sand'); if (v > 3) for (let i = 0; i < 12; i++) fx.flame({ x: w.x + rand(-0.2, 0.2), y: Y + w.y + 0.1, z: w.z + rand(-0.2, 0.2), vx: w.vx * 0.2 + rand(-1.6, 1.6), vy: rand(1.5, 3.6), vz: w.vz * 0.2 + rand(-1.6, 1.6), g: 12, life: rand(0.3, 0.6), size: rand(0.1, 0.24), c: i % 2 ? '#f0d796' : '#dcb96e' }); },
    wall({ v }) { if (v > 1.5) sound('wall'); }, rest() { if (mode === 'roll' && !spent()) walk(); },
    splash({ x, z, vx, vz }) { mode = 'wait'; sound('splash'); s.say('¡Al agua!', 'bad', { x, y: Y + w.y, z }); navigator.vibrate?.(60); drown = { x, y: Y + w.y + BALL, z, vx, vz, vy: 0 }; s.later(() => { w.reset(); drown = null; white.visible = true; if (!spent()) walk(); }, 1100); },
    in() { mode = 'wait'; sink = 0.001; joy = 2; sound('cup'); const d = w.hits - hole().par, ace = w.hits === 1; s.later(() => { s.say(ace ? '¡Hoyo en uno!' : NAMES[d] || '¡Adentro!'); sound(d <= 0 ? 'win' : 'star'); if (d <= 0) burst($('.game', el), { n: ace ? 90 : 44, y: 0.4 }); navigator.vibrate?.(ace ? 120 : 50); if (ace) s.later(() => { s.say(`+${aceBonus(level)} puntos extra`, 'fast', null, '52%'); sound('power'); }, 750); }, 260); close(true); },
  };
  let drown = null;
  function strike() {
    if (mode !== 'aim' || aim.p < 0.06) return; mode = 'swing'; swing = 0.001; const { a, p } = aim; show = false; s.hint(false);
    s.later(() => { w.hit(a, p); mode = 'roll'; count(); sound('putt'); aim = { a, p }; }, 130);
  }
  function tick(dt) {
    clock += dt; if (B && mode !== 'wait') time += dt; if (!B) return; for (const e of w.tick(dt)) ON[e.e]?.(e);
    if (mode === 'aim' && keys.size) { const h = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), v = (keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0); aim.a += h * dt * 1.5; if (v) aim.p = Math.max(0.08, Math.min(1, aim.p + v * dt * 0.7)); show = true; }
    for (const [o, q] of B.live) {
      if (o.kind === 'pistones') { q.children.forEach((c, i) => { c.position.y = -0.34 + lift(o, i - 1, w.t) * 0.64; }); continue; }
      if (o.kind === 'molino') { // se vuelve transparente si tapa la bola
        for (const f of q.fans) f.rotation.z = w.t * o.v + o.ph; const dx = w.x - o.x, dz = w.z - o.z, cx = cam.position.x - o.x, cz = cam.position.z - o.z, l = Math.hypot(cx, cz), far = -(dx * cx + dz * cz) / l, off = Math.abs(dx * cz - dz * cx) / l, to = far > -0.7 && far < 3 && off < 1.5 ? 0.3 : 1;
        q.traverse(k => { if (k.isMesh) k.material.opacity += (to - k.material.opacity) * Math.min(1, dt * 9); }); continue;
      }
      const b = w.bars.find(k => k.o === o); if (o.kind === 'vaiven') q.position.set((b.a[0] + b.b[0]) / 2, Y + o.y, (b.a[1] + b.b[1]) / 2); else q.rotation.y = -b.ang;
    }
    /* bola */
    const ox = white.position.x, oz = white.position.z; if (drown) { drown.vy -= 22 * dt; drown.x += drown.vx * dt * 0.7; drown.z += drown.vz * dt * 0.7; drown.y += drown.vy * dt; white.position.set(drown.x, drown.y, drown.z); if (drown.y < 0.2 && white.visible) { white.visible = false; for (let i = 0; i < 18; i++) { const a = rand(0, 6.3), v = rand(0.5, 2.6); fx.flame({ x: drown.x, y: 0.2, z: drown.z, vx: Math.cos(a) * v, vy: rand(3, 7), vz: Math.sin(a) * v, g: 14, life: rand(0.5, 0.9), size: rand(0.12, 0.3), c: i % 2 ? '#ffffff' : '#a9e4fa' }); } } }
    else { if (sink) sink = Math.min(1, sink + dt * 3.5); white.position.set(w.x, Y + w.y + BALL - sink * 0.7, w.z); white.visible = sink < 0.9; white.rotation.x += (w.z - oz) / BALL; white.rotation.z -= (w.x - ox) / BALL; }
    /* personaje */
    joy = Math.max(0, joy - dt); let y = ground(hero.position.x, hero.position.z), look = null;
    if (hop) { hop.t += dt / hop.T; const k = Math.min(1, hop.t), e = k * k * (3 - 2 * k), far = Math.hypot(hop.to.x - hop.from.x, hop.to.z - hop.from.z); hero.position.x = hop.from.x + (hop.to.x - hop.from.x) * e; hero.position.z = hop.from.z + (hop.to.z - hop.from.z) * e; y += calm() ? 0 : Math.sin(k * Math.PI) * Math.min(2.4, 0.4 + far * 0.3); if (k >= 1) { hop = null; if (mode === 'walk') mode = 'aim'; } }
    else if (mode === 'aim') { const p = place(aim.a), f = Math.min(1, dt * 12), x = hero.position.x - w.x, z = hero.position.z - w.z, b = Math.atan2(x, -z), r = Math.hypot(x, z), t = b + Math.atan2(Math.sin(p.b - b), Math.cos(p.b - b)) * f, d = r + (p.d - r) * f; hero.position.x = w.x + Math.sin(t) * d; hero.position.z = w.z - Math.cos(t) * d; if (!p.ok) y += TALL; } // gira alrededor de la bola; fuera del césped pisa el borde
    else if (mode === 'roll' && !swing && Math.hypot(w.x - hero.position.x, w.z - hero.position.z) < 0.95) shown = 0.35; // salta si la bola vuelve hacia él
    if (shown > 0) { shown -= dt; y += calm() ? 0 : Math.sin(Math.max(0, shown) / 0.35 * Math.PI) * 0.9; }
    if (joy && !calm()) y += Math.abs(Math.sin(clock * 9)) * 0.7; hero.position.y = y; look = joy ? Math.atan2(cam.position.x - hero.position.x, cam.position.z - hero.position.z) : Math.atan2(w.x - hero.position.x, w.z - hero.position.z);
    let d = look - hero.rotation.y; d = (((d + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI; if (mode !== 'swing') hero.rotation.y += d * Math.min(1, dt * 10);
    const sg = Math.sign(Math.sin(aim.a) * Math.cos(hero.rotation.y) + Math.cos(aim.a) * Math.sin(hero.rotation.y)) || 1; let z = 0; // el palo va hacia atrás según la fuerza y luego golpea
    if (swing) { swing += dt; z = swing < 0.13 ? -aim.p * 1.5 * (1 - swing / 0.13) : Math.sin(Math.min(1, (swing - 0.13) / 0.5) * Math.PI) * (0.5 + aim.p); if (swing > 0.63) swing = 0; } else if (show) z = -aim.p * 1.5; arm.rotation.z = sg * z; arm.visible = !joy;
    /* línea de tiro */
    let n = 0; if (show && mode === 'aim' && aim.p > 0.05) { const gap = 0.3 + aim.p * 0.42; dots.material.color.copy(mild).lerp(hot, Math.max(0, aim.p * 1.15 - 0.2)); for (let i = 1; i <= 12; i++) { const x = w.x + Math.sin(aim.a) * gap * i, q = w.z - Math.cos(aim.a) * gap * i; if (!w.inside(x, q)) break; o3.position.set(x, ground(x, q) + 0.16, q); o3.scale.setScalar(1.15 - i * 0.05); o3.updateMatrix(); dots.setMatrixAt(n++, o3.matrix); } }
    dots.count = n; dots.instanceMatrix.needsUpdate = true; if (n && !dots.boundingSphere) dots.computeBoundingSphere?.();
    B.foam.scale.set(1, 1, 1); if (!calm()) B.foam.material.opacity = 0.5 + Math.sin(clock * 1.4) * 0.12; if (B.deep && s.gl.soft) B.deep.visible = false;
  }

  /* mandos: se tira hacia atrás como una honda, desde cualquier punto de la pantalla */
  let hold = null; const { cv } = s; s.onpause = () => { hold = null; keys.clear(); show = false; }; s.live = () => mode === 'roll' || mode === 'aim';
  const pull = e => { const a = s.spot(hold.e, Y), b = s.spot(e, Y), px = Math.hypot(e.clientX - hold.e.clientX, e.clientY - hold.e.clientY), p = Math.min(1, (px - 10) / Math.max(110, Math.min(s.W, s.H) * 0.42)); show = p > 0.03; if (show) aim = { a: Math.atan2(a.x - b.x, -(a.z - b.z)), p: Math.max(0.06, p) }; else aim.p = 0; };
  cv.onpointerdown = e => { if (hold || mode !== 'aim' || s.paused()) return; hold = { id: e.pointerId, e: { clientX: e.clientX, clientY: e.clientY } }; try { cv.setPointerCapture(e.pointerId); } catch { /* sin captura */ } };
  cv.onpointermove = e => { if (hold?.id === e.pointerId && mode === 'aim') pull(e); };
  cv.onpointerup = e => { if (hold?.id !== e.pointerId) return; pull(e); hold = null; if (show) strike(); }; cv.onpointercancel = e => { if (hold?.id === e.pointerId) { hold = null; show = false; } };
  const KEY = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd' };
  function key(k, down) { if (k === ' ' || k === 'Enter') { if (down && mode === 'aim' && show) strike(); return true; } const q = KEY[k]; if (!q) return false; if (down) { if (!aim.p) aim.p = 0.4; keys.add(q); } else keys.delete(q); return true; }

  s.start(); load();
  return () => { dots.dispose(); s.close(); };
}
