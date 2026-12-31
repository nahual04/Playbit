// Escuadrón: combate aéreo sin fin en 3D. squad.js lleva la simulación; aquí se dibuja y se maneja.
import * as T from '../vendor/three-2.js';
import { guard, rest } from './stage.js';
import { makeWorld, airStars, MAX_AIR, MAX_MARK, GUN_TIME } from './squad.js';
import { craft, prize, seaTile, cloud, TILE, TILES } from './aircraft.js';
import { makeSparks, rand } from './sparks.js';
import { heartsHtml } from './play.js';
import { LIVES } from './core.js';
import { $, $$, icon, clock, mount, sound, calm } from './ui.js';
import { boom, motor } from './fx.js';

const DEEP = -15, NEWS = { heli: '¡Helicópteros!', bombardero: '¡Bombarderos!', jet: '¡Jets!', dron: '¡Drones!' }, TINT = { caza: '#6f8c46', biplano: '#e0443a', heli: '#c79a3c', bombardero: '#5f6e8c', jet: '#8a93a8', dron: '#8b5cf6', zepelin: '#8b2f52' };
const PRIZES = { mejora: '¡Más disparos!', vida: '+1 corazón', escudo: '¡Escudo!' };

export function playAir({ el, seed, onScore, onEnd, onQuit }) {
  let gl;
  mount(el, `<section class="game g-drive g-air"><canvas class="road" role="img" aria-label="Combate aéreo sobre el mar"></canvas><div class="flash" aria-hidden="true"></div>
    <header class="bar"><button class="round" data-do="quit" aria-label="Pausa y salir">${icon('x')}</button><span class="tag clk" role="timer" aria-label="Tiempo aguantado"><b>0:00</b></span><i class="gapx"></i>${heartsHtml(LIVES)}<span class="tag kills">${icon('target')}<b>0</b></span></header><div class="boost" aria-hidden="true"><i></i></div>
    <div class="pops" aria-live="polite"></div><p class="how">Mueve el avión con el dedo por toda la pantalla. Dispara solo</p><b class="count" aria-live="assertive"></b></section>`, { quit: () => onQuit() });
  const cv = $('.road', el), pops = $('.pops', el), boost = $('.boost', el);
  rest(); // deja libre la memoria gráfica de los menús
  try { gl = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch {
    $('.how', el).textContent = 'Este juego necesita gráficos 3D y tu navegador no los tiene activados.'; return () => {};
  }
  const gone = guard(cv, $('.how', el), () => { if (!dead) finish(); });
  const touch = matchMedia('(pointer: coarse)').matches; let dpr = Math.min(devicePixelRatio || 1, touch ? 1.75 : 2);
  gl.outputColorSpace = T.SRGBColorSpace; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, 1, 220); scene.background = new T.Color('#2592cf');
  const sun = new T.DirectionalLight('#fff0d2', 2.9); sun.position.set(-16, 34, 10); sun.target.position.set(0, DEEP, 0); sun.castShadow = true; sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.06;
  Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 110 });
  const water = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshStandardMaterial({ color: '#2f9fdc', roughness: 0.9 })); water.rotation.x = -Math.PI / 2; water.position.y = DEEP - 0.12; water.receiveShadow = true;
  scene.add(new T.HemisphereLight('#e2f2ff', '#5f8fb0', 1.7), sun, sun.target, water);
  const tiles = Array.from({ length: TILES }, (_, i) => { const t = seaTile(i); t.position.y = DEEP; scene.add(t); return t; });
  const clouds = Array.from({ length: 5 }, (_, i) => { const c = cloud(i % 3); c.children.forEach(m => { m.castShadow = false; }); c.position.set(rand(-20, 20), -9 + (i % 2) * 2, i * 16 - 40); c.v = 11 + (i % 3) * 2; scene.add(c); return c; });
  const me = craft('jugador'); me.scale.setScalar(0.95); scene.add(me);
  const dome = new T.Mesh(new T.IcosahedronGeometry(2.3, 2), new T.MeshBasicMaterial({ color: '#7fdcff', transparent: true, opacity: 0.32, depthWrite: false })); dome.visible = false; me.add(dome);
  const fx = makeSparks(scene, { fires: 160, scraps: 70, fumes: 90, floor: DEEP });

  /* balas: tuyas (amarillas) y enemigas (rosas con el centro blanco, siempre encima de todo) */
  const o3 = new T.Object3D(), many = (geo, color, n, top) => { const m = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ color, depthTest: !top }), n); m.frustumCulled = false; m.count = 0; m.renderOrder = top; scene.add(m); return m; };
  const mine = many(new T.BoxGeometry(0.2, 0.2, 1.25), '#fff06a', 160, 0), theirs = many(new T.IcosahedronGeometry(0.48, 1), '#ff2467', 400, 3), core = many(new T.IcosahedronGeometry(0.25, 1), '#ffffff', 400, 4);
  const lay = (m, l, y, turn) => { const n = Math.min(l.length, m.instanceMatrix.count); m.count = n; for (let i = 0; i < n; i++) { const b = l[i]; o3.position.set(b.x, y, b.z); o3.rotation.set(0, turn ? Math.atan2(b.vx, b.vz) : 0, 0); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); } m.instanceMatrix.needsUpdate = true; };
  const lane = new T.MeshBasicMaterial({ color: '#ff3b5c', transparent: true, opacity: 0.35, depthWrite: false }), strip = new T.PlaneGeometry(1, 1); // aviso de por dónde bajará un jet

  const walls = [0, 1].map(() => { const m = new T.Mesh(new T.PlaneGeometry(120, 160), new T.MeshBasicMaterial({ color: '#0c2a4d', transparent: true, opacity: 0.42, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = -1.5; m.renderOrder = 2; scene.add(m); return m; }); // sombrea lo que queda fuera

  /* campo de juego: el trozo del plano del avión que se ve en pantalla */
  const B = { x: 9.5, top: -19, bot: 19 }; let W = 0, H = 0, base = new T.Vector3();
  function size() {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; W = w; H = h; gl.setPixelRatio(dpr); gl.setSize(w, h, false);
    const a = w / h, tan = Math.tan((20 * Math.PI) / 180), D = Math.min(74, Math.max(43, 20.5 / (2 * tan * a))), tilt = 0.24; cam.aspect = a; base.set(0, D * Math.cos(tilt), D * Math.sin(tilt)); cam.position.copy(base); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const hit = (x, y) => { const p = new T.Vector3(x, y, 0.5).unproject(cam), k = cam.position.y / (cam.position.y - p.y); return [cam.position.x + (p.x - cam.position.x) * k, cam.position.z + (p.z - cam.position.z) * k]; };
    const [bx, bz] = hit(1, -1); B.x = Math.min(11, bx); walls.forEach((m, i) => { m.visible = bx > 12.5; m.position.x = (i ? 1 : -1) * (B.x + 60.8); }); // en horizontal el campo mide casi lo mismo que en vertical, para que los retos sean justos
    B.bot = bz; B.top = hit(0, 1)[1];
  }
  const ro = new ResizeObserver(size); ro.observe(cv); size();

  /* estado */
  const w = makeWorld(seed, B), timers = [], hum = motor(), told = new Set(), wrecks = []; let want = null, go = false, dead = false, raf = 0, last = 0, shake = 0, ended = 0, sent = -1, minute = 0, pew = 0, flow = 0, roll = 0, moved = false;
  me.position.set(w.x, 0, w.z);
  const later = (f, ms) => timers.push(setTimeout(() => !dead && f(), ms)), paused = () => document.hidden || $('#layer').childElementCount > 0 || gone();
  const finish = () => { onEnd({ points: Math.min(MAX_AIR, Math.floor(w.t)), mark: mark(), correct: 0, total: 1, ms: mark() * 100, log: [], done: true, stars: airStars(w.t), kills: w.kills }); };
  const mark = () => Math.min(MAX_MARK, Math.floor(w.t * 10)), report = () => onScore?.({ score: mark(), correct: 0, total: 1, ms: mark() * 100 });
  const say = (text, cls, o, top) => { const v = new T.Vector3(o?.x || 0, 1, o?.z || 0).project(cam), b = document.createElement('b'); b.className = cls; b.textContent = text; b.style.left = o ? Math.max(20, Math.min(80, (v.x * 0.5 + 0.5) * 100)) + '%' : '50%'; b.style.top = top || Math.max(14, (-v.y * 0.5 + 0.5) * 100 - 8) + '%'; pops.append(b); const half = b.offsetWidth / 2 + 8, W0 = pops.parentElement.clientWidth, at = b.offsetLeft; b.style.left = Math.max(half, Math.min(W0 - half, at)) + 'px'; setTimeout(() => b.remove(), 950); };
  const hearts = lost => { $('.hearts', el).outerHTML = heartsHtml(Math.max(0, w.lives)); if (lost) $$('.hearts i', el)[w.lives]?.classList.add('gone'); };
  const flash = () => { const f = $('.flash', el); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); };

  const ON = {
    foe({ o }) {
      o.m = craft(o.type); o.m.rotation.y = Math.PI; scene.add(o.m);
      if (o.type === 'jet') { o.w = new T.Mesh(strip, lane); o.w.rotation.x = -Math.PI / 2; o.w.scale.set(1.5, B.bot - B.top + 8, 1); o.w.renderOrder = 1; scene.add(o.w); }
      if (o.type === 'zepelin') { say('¡Zepelín!', 'bad', null, '34%'); sound('siren'); } else if (NEWS[o.type] && !told.has(o.type)) { told.add(o.type); say(NEWS[o.type], 'bad', null, '30%'); }
    },
    gone({ o }) { if (o.m) scene.remove(o.m); if (o.w) scene.remove(o.w); },
    kill({ o }) {
      const big = o.type === 'zepelin' ? 2.4 : o.r > 2 ? 1.4 : o.r > 1.3 ? 1 : 0.6; fx.blast(o.x, o.z, big, TINT[o.type]); boom(Math.min(1.4, 0.45 + big * 0.35)); if (big > 1) shake = Math.max(shake, calm() ? 0 : 0.7); $('.kills b', el).textContent = w.kills;
      if (big > 0.9 && !calm()) { const m = craft(o.type); m.position.set(o.x, 0, o.z); m.rotation.y = Math.PI; scene.add(m); wrecks.push({ m, t: 0, s: rand(-3, 3) }); } // los grandes caen al mar
    },
    shot() { if ((pew = (pew + 1) % 2) === 0) sound('pew'); },
    fire() {}, block() { sound('no'); say('¡Escudo roto!', 'fast', w); },
    hurt() { fx.blast(w.x, w.z, 0.8, '#3c8ff0'); boom(1); flash(); shake = calm() ? 0 : 1; navigator.vibrate?.(120); hearts(true); report(); if (w.lives) say('¡Te dieron!', 'bad', w); },
    weak() { sound('whoosh'); if (w.gun === 1) say('Mejora agotada', 'cop', w); },
    item({ kind, o }) { sound('power'); say(PRIZES[kind], 'good', o); if (kind === 'vida') hearts(); },
    end() { hum.stop(); say('¡Fin!', 'bad', null, '40%'); [0, 260, 520].forEach((ms, i) => later(() => { fx.blast(w.x + rand(-1, 1), w.z + rand(-1, 1), 1 + i * 0.3, '#3c8ff0'); boom(1.2); }, ms)); later(finish, 2200); },
  };

  function step(dt) {
    flow += ((go ? 1 : 0.35) - flow) * dt; const ds = (17 + Math.min(20, w.t * 0.08)) * dt * flow;
    tiles.forEach((t, i) => { const L = TILE * TILES; if (t.go === undefined) t.go = -i * TILE + 50; t.go += ds; if (t.go > TILE + 45) t.go -= L; t.position.z = t.go; });
    for (const c of clouds) { c.position.z += c.v * dt * flow; if (c.position.z > 44) c.position.set(rand(-22, 22), c.position.y, -52); }
    if (go) {
      if (keys.size && !w.over) { const v = 1.05; want = { x: w.x + ((keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0)) * v, z: w.z + ((keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0)) * v }; }
      for (const e of w.tick(dt, want)) ON[e.e]?.(e);
      if (keys.size) want = null;
      const s = Math.floor(w.t); if (s !== sent) { sent = s; $('.clk b', el).textContent = clock(s * 1000); if (s % 5 === 0) report(); if (Math.floor(s / 30) > minute) { minute = Math.floor(s / 30); say('¡Más enemigos!', 'fast', null, '24%'); sound('go'); } }
    }
    roll += (Math.max(-0.75, Math.min(0.75, -w.vx * 0.045)) - roll) * Math.min(1, dt * 12);
    if (w.over) { ended += dt; me.position.y = -ended * ended * 5; me.rotation.set(-0.4 - ended * 0.4, ended * 3, ended * 4); me.visible = me.position.y > DEEP; if (me.visible && Math.random() < dt * 40) fx.puff({ x: me.position.x, y: me.position.y, z: me.position.z, vy: 2, life: 0.8, size: 0.8 }); me.position.z += dt * 2; }
    else { me.position.set(w.x, 0, w.z); me.rotation.set(0, roll * 0.25, roll); me.visible = calm() || !(w.safe > 0 && go && Math.floor(w.safe * 9) % 2); }
    const left = w.gun > 1 && !w.over ? w.boost / GUN_TIME : 0; boost.classList.toggle('on', left > 0); boost.classList.toggle('low', left < 0.3); boost.firstChild.style.transform = `scaleX(${left})`;
    dome.visible = w.shield; whirl(me, dt);
    for (const o of w.foes) { const m = o.m; if (!m) continue; const vx = (o.x - m.position.x) / Math.max(dt, 0.001); m.position.set(o.x, 0, o.z); m.scale.setScalar(o.hit ? 1.12 : 1); m.rotation.set(0, o.type === 'dron' ? Math.PI + o.a : Math.PI, Math.max(-0.5, Math.min(0.5, vx * 0.04))); if (o.w) { o.w.visible = o.age < 0.95; o.w.position.set(o.x, -0.5, (B.top + B.bot) / 2); } if (o.hp < o.full * 0.4 && o.full > 10 && Math.random() < dt * 14) fx.puff({ x: o.x + rand(-1, 1), y: 0.8, z: o.z, vy: 1, vz: -5, life: 0.8, size: 0.6 }); whirl(m, dt); }
    lane.opacity = 0.22 + 0.16 * Math.sin(performance.now() / 45);
    for (const i of w.items) { if (!i.m) { i.m = prize(i.kind); scene.add(i.m); } i.m.position.set(i.x, 0.3, i.z); i.m.rotation.set(0.25, Math.sin(w.t * 3 + i.id) * 0.5, 0); }
    for (let i = wrecks.length; i--;) { const k = wrecks[i]; k.t += dt; k.m.position.y = -k.t * k.t * 7; k.m.position.z += dt * 5; k.m.rotation.set(0.5 * k.t, Math.PI + k.s * k.t, k.s * 0.4 * k.t); if (Math.random() < dt * 26) fx.puff({ x: k.m.position.x, y: k.m.position.y, z: k.m.position.z, vy: 1, life: 0.7, size: 0.9 }); if (k.m.position.y < DEEP) { scene.remove(k.m); wrecks.splice(i, 1); for (let n = 0; n < 6; n++) fx.puff({ x: k.m.position.x + rand(-1, 1), y: DEEP + 0.5, z: k.m.position.z + rand(-1, 1), vy: 5, life: 0.8, size: 1.1 }); } }
    lay(mine, w.shots, 0, true); lay(theirs, w.balls, 0.6); lay(core, w.balls, 0.6);
    fx.step(dt, 0); hum.set(go ? 0.5 : 0); shake = Math.max(0, shake - dt * 1.8); const q = shake * shake * 0.8; cam.position.set(base.x + rand(-q, q), base.y + rand(-q, q), base.z);
  }
  const whirl = (m, dt) => { for (const [b, axis] of m.spin) b.rotation[axis] += dt * (axis === 'y' ? 17 : 31); };

  /* si el dispositivo no llega, se baja la resolución y luego se quitan las sombras */
  let frames = 0, sum = 0, cut = 0;
  function tune(ms) {
    if (ms > 250) return; sum += ms; if (++frames < 45) return; const avg = sum / frames; frames = sum = 0; if (avg < 27 || cut > 2) return; cut++;
    if (cut === 2) { sun.castShadow = false; gl.shadowMap.enabled = false; scene.traverse(m => { if (m.material) m.material.needsUpdate = true; }); } else { dpr = cut === 1 ? Math.min(dpr, 1) : 0.7; gl.setPixelRatio(dpr); gl.setSize(W, H, false); }
  }
  function frame(now) {
    if (dead) return; raf = requestAnimationFrame(frame); const ms = now - last; last = now;
    if (paused()) { drop(); keys.clear(); hum.set(-1); return; }
    tune(ms); let dt = Math.min(0.1, ms / 1000); while (dt > 0) { step(Math.min(dt, 0.025)); dt -= 0.025; } gl.render(scene, cam);
  }

  /* mandos: con el dedo, el avión se mueve lo mismo que el dedo (no hace falta tocarlo); con el ratón, va hacia el puntero; también flechas o WASD */
  const keys = new Set(); let hold = null; const drop = () => { hold = null; want = null; };
  const spot = e => { const b = cv.getBoundingClientRect(), p = new T.Vector3(((e.clientX - b.left) / W) * 2 - 1, 1 - ((e.clientY - b.top) / H) * 2, 0.5).unproject(cam), k = cam.position.y / (cam.position.y - p.y); return { x: cam.position.x + (p.x - cam.position.x) * k, z: cam.position.z + (p.z - cam.position.z) * k }; };
  const inside = p => ({ x: Math.max(-B.x + 1.3, Math.min(B.x - 1.3, p.x)), z: Math.max(B.top + 3, Math.min(B.bot - 1.8, p.z)) });
  const used = () => { if (!moved && go) { moved = true; later(() => $('.how', el).classList.add('out'), 900); } };
  cv.onpointerdown = e => { if (e.pointerType === 'mouse' || hold) return; hold = { id: e.pointerId, p: spot(e) }; want = { x: w.x, z: w.z }; try { cv.setPointerCapture(e.pointerId); } catch { /* sin captura */ } };
  cv.onpointermove = e => {
    if (!go || w.over || paused()) return; if (e.pointerType === 'mouse') { want = inside(spot(e)); return used(); }
    if (hold?.id !== e.pointerId) return; const p = spot(e); want ||= { x: w.x, z: w.z }; want = inside({ x: want.x + (p.x - hold.p.x) * 1.15, z: want.z + (p.z - hold.p.z) * 1.15 }); hold.p = p; used();
  };
  cv.onpointerup = cv.onpointercancel = e => { if (hold?.id === e.pointerId) drop(); };
  const KEY = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd' };
  const key = e => { if (paused()) return; const k = KEY[e.key]; if (k) { e.preventDefault(); keys.add(k); used(); } else if (e.key === 'Escape' || e.key === 'p') { e.stopPropagation(); onQuit(); } }, up = e => { if (KEY[e.key]) { keys.delete(KEY[e.key]); if (!keys.size) want = null; } };
  const hide = () => { if (document.hidden && go && !w.over && !$('#layer').childElementCount) onQuit(); };
  document.addEventListener('keydown', key); document.addEventListener('keyup', up); document.addEventListener('visibilitychange', hide);

  raf = requestAnimationFrame(n => { last = n; step(0.001); gl.render(scene, cam); raf = requestAnimationFrame(frame); });
  const cd = $('.count', el), tick = n => { if (paused()) return later(() => tick(n), 200); cd.textContent = n || '¡Ya!'; cd.classList.remove('on'); void cd.offsetWidth; cd.classList.add('on'); sound(n ? 'tick' : 'go'); if (n) later(() => tick(n - 1), 700); else { go = true; hum.start(); later(() => { cd.textContent = ''; }, 600); later(() => $('.how', el).classList.add('out'), 6000); } };
  later(() => tick(3), 350);
  return () => {
    dead = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); hum.stop(); ro.disconnect(); document.removeEventListener('keydown', key); document.removeEventListener('keyup', up); document.removeEventListener('visibilitychange', hide);
    fx.dispose(); for (const m of [mine, theirs, core]) { m.geometry.dispose(); m.material.dispose(); m.dispose(); } strip.dispose(); lane.dispose(); sun.shadow.map?.dispose(); gl.dispose(); gl.forceContextLoss();
  };
}
