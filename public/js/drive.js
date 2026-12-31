// Volantazo: carrera sin fin en 3D. Tiene su propio lienzo WebGL, que se libera al salir.
import * as T from '../vendor/three-2.js';
import { makeRoad, speedAt, LANES, GAS, LOSS, TOPV, MAX, VIEW, lenOf, driveStars } from './road.js';
import { vehicle, thing, block, CHUNK, KINDS } from './cars.js';
import { heartsHtml } from './play.js';
import { LIVES } from './core.js';
import { $, $$, icon, mount, sound, calm } from './ui.js';
import { boom, motor } from './fx.js';

const THING = { gas: 'gasolina', fence: 'barricada', oil: 'aceite', hole: 'bache' }, OUCH = { fence: '¡Barricada!', oil: '¡Aceite!', hole: '¡Bache!' };
const SKY = '#93b8d8', ROWS = 6, FIRE = 90, BITS = 46, FUME = 60;
const rand = (a, b) => a + Math.random() * (b - a), mix = (a, b, k) => a + (b - a) * k;

export function playDrive({ el, seed, onScore, onEnd, onQuit }) {
  let gl; const road = makeRoad(seed);
  mount(el, `<section class="game g-drive"><canvas class="road" role="img" aria-label="Carretera de 4 carriles"></canvas><div class="flash" aria-hidden="true"></div>
    <header class="bar"><button class="round" data-do="quit" aria-label="Pausa y salir">${icon('x')}</button><span class="tag kmh"><b>0</b> km/h</span><i class="gapx"></i>${heartsHtml(LIVES)}<span class="tag pts"><b>0</b> pts</span></header>
    <div class="pops" aria-live="polite"></div><p class="how">Arrastra el auto con el dedo, toca a los lados o usa las flechas</p><b class="count" aria-live="assertive"></b></section>`, { quit: () => onQuit() });
  const box = $('.game', el), cv = $('.road', el), pops = $('.pops', el);
  try { gl = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch {
    $('.how', el).textContent = 'Este juego necesita gráficos 3D y tu navegador no los tiene activados.'; return () => {};
  }
  const touch = matchMedia('(pointer: coarse)').matches; let dpr = Math.min(devicePixelRatio || 1, touch ? 1.75 : 2);
  gl.outputColorSpace = T.SRGBColorSpace; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, 0.5, 260); scene.background = new T.Color(SKY); scene.fog = new T.Fog(SKY, 75, 175);
  const sun = new T.DirectionalLight('#ffdcae', 3.1); sun.position.set(20, 27, 4); sun.target.position.set(0, 0, -22); sun.castShadow = true; sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 40, bottom: -40, near: 1, far: 100 });
  const grass = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshStandardMaterial({ color: '#84bf4b', roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.position.set(0, -0.08, -120); grass.receiveShadow = true;
  scene.add(new T.HemisphereLight('#d3e2ff', '#8f7f8c', 1.65), sun, sun.target, grass);
  const blocks = Array.from({ length: ROWS }, (_, i) => { const b = block(i % KINDS); scene.add(b); return b; });
  const me = vehicle('jugador'); scene.add(me);

  /* explosiones: bolas de fuego y humo, y trozos que saltan */
  const o3 = new T.Object3D(), col = new T.Color(), fire = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial(), FIRE), bits = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ roughness: 0.7 }), BITS), fume = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ flatShading: true, roughness: 1 }), FUME);
  const pool = [[fire, FIRE], [bits, BITS], [fume, FUME]].map(([m, n]) => { m.frustumCulled = false; const a = Array.from({ length: n }, () => ({ t: 1, life: 1 })); a.forEach((_, i) => { o3.scale.setScalar(0); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); m.setColorAt(i, col); }); scene.add(m); return { m, a, at: 0 }; });
  const shot = (p, q) => { const i = p.at++ % p.a.length; p.a[i] = { t: 0, ...q }; p.m.setColorAt(i, col.set(q.c)); p.m.instanceColor.needsUpdate = true; };
  const FLAMES = ['#fff3a6', '#ffd23f', '#ff9a1f', '#ff5a1f', '#e5341d'], SMOKE = ['#6d6575', '#8d8594', '#b3abb5'];
  const puff = q => shot(pool[2], { vx: 0, vz: 0, g: 0, spin: rand(0.5, 2), ...q, c: SMOKE[Math.floor(rand(0, 3))] });
  function blast(x, z, big = 1, tint = '#cfd5e2') {
    const n = Math.round((calm() ? 14 : 30) * big);
    for (let i = 0; i < n; i++) { const a = rand(0, 6.3), s = rand(1.5, 8) * big, smoke = i % 3 === 0; (smoke ? puff : q => shot(pool[0], q))({ x: x + rand(-0.6, 0.6), y: rand(0.5, 1.6), z: z + rand(-0.8, 0.8), vx: Math.cos(a) * s, vy: rand(2, 8) * (smoke ? 1.1 : 0.8), vz: Math.sin(a) * s, life: smoke ? rand(0.8, 1.5) : rand(0.35, 0.8), size: (smoke ? rand(0.5, 1.1) : rand(0.7, 1.7)) * big, c: FLAMES[i % 5], g: -1, wait: smoke ? 0.12 : 0 }); }
    for (let i = 0; i < 12 * big; i++) scrap(x, z, [tint, '#2a2d3a', '#ffb52e'][i % 3], 9 * big);
  }
  const scrap = (x, z, c, s) => { const a = rand(0, 6.3); shot(pool[1], { x, y: 1, z, vx: Math.cos(a) * rand(2, s), vy: rand(4, 11), vz: Math.sin(a) * rand(2, s) - 3, life: rand(0.8, 1.4), size: rand(0.18, 0.5), c, g: 22, spin: rand(4, 12) }); };
  function sparks(dt, flow) {
    for (const p of pool) {
      let live = false;
      p.a.forEach((q, i) => {
        if (q.t >= q.life) { if (!q.off) { q.off = true; o3.scale.setScalar(0); o3.updateMatrix(); p.m.setMatrixAt(i, o3.matrix); live = true; } return; }
        live = true; if (q.wait > 0) { q.wait -= dt; return; } q.t += dt; const k = q.t / q.life; q.vy -= q.g * dt; q.x += q.vx * dt; q.y = Math.max(0.15, q.y + q.vy * dt); q.z += q.vz * dt + flow * 0.45; q.vx *= 1 - dt * 1.6; q.vz *= 1 - dt * 1.6;
        const s = q.size * (p !== pool[1] ? Math.min(1, k * 6) * (1 - k ** 3) : 1 - k ** 4);
        o3.position.set(q.x, q.y, q.z); o3.rotation.set(k * (q.spin || 1), k * (q.spin || 2), 0); o3.scale.set(s, s, p !== pool[1] ? s : s * 0.5); o3.updateMatrix(); p.m.setMatrixAt(i, o3.matrix);
      });
      if (live) p.m.instanceMatrix.needsUpdate = true;
    }
  }

  /* estado */
  let s = 0, t = 0, lane = 2, x = LANES[2], vx = 0, points = 0, lives = LIVES, cans = 0, passed = 0, slow = 1, safe = 0, shake = 0, go = false, over = 0, skid = 0, bump = 0, aimX = null, dead = false, raf = 0, last = 0, ease = 1, gear = 0, moved = false;
  const things = [], wrecks = [], timers = [], hum = motor();
  const later = (f, ms) => timers.push(setTimeout(() => !dead && f(), ms));
  const say = (text, cls, px = x, up = 0) => { // cartel que sube desde el coche
    const v = new T.Vector3(px, 2.4, -1.5).project(cam), b = document.createElement('b'); b.className = cls; b.textContent = text; b.style.left = Math.max(12, Math.min(88, (v.x * 0.5 + 0.5) * 100)) + '%'; b.style.top = up || (-v.y * 0.5 + 0.5) * 100 + '%'; pops.append(b); setTimeout(() => b.remove(), 950);
  };
  const score = n => { points = Math.max(0, Math.min(MAX, points + n)); $('.pts b', el).textContent = points; };
  const report = () => onScore?.({ score: points, correct: 0, total: 1, ms: Math.round(t * 1000) });
  const steer = d => { if (!go || over || paused()) return; const n = Math.max(0, Math.min(3, lane + d)); if (n !== lane) { lane = n; sound('whoosh'); if (!moved) { moved = true; $('.how', el).classList.add('out'); } } };
  const paused = () => document.hidden || $('#layer').childElementCount > 0;

  function crash(o) {
    o.gone = true; lives--; safe = 1.9; slow = 0.45; shake = calm() ? 0 : 1; const z = o.m.position.z, tint = { sedan: '#3f9a5e', sedan2: '#ff9f2e', rayas: '#7b45d6', taxi: '#ffc91f', policia: '#3b9be0', helados: '#ff8fbd', bus: '#2f7fd6' }[o.type];
    blast(mix(x, o.m.position.x, 0.6), mix(0, z, 0.6), 1, tint); boom(1); navigator.vibrate?.(120);
    const f = $('.flash', el); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
    wrecks.push({ m: o.m, vx: (Math.sign(o.m.position.x - x) || (Math.random() < 0.5 ? -1 : 1)) * rand(5, 9), vy: rand(9, 12), vz: -rand(8, 16), rx: rand(-5, 5), ry: rand(-4, 4), rz: rand(-6, 6), t: 0 });
    $('.hearts', el).outerHTML = heartsHtml(Math.max(0, lives)); $$('.hearts i', el)[lives]?.classList.add('gone'); report();
    if (lives > 0) return say('¡Choque!', 'bad');
    over = 0.001; hum.stop(); say('¡Fin!', 'bad'); later(() => { blast(x, 0, 1.5, '#e5241d'); boom(1.5); shake = calm() ? 0 : 1.4; }, 260);
    later(() => { const r = { points, correct: 0, total: 1, ms: Math.round(t * 1000), log: [], done: true, stars: driveStars(points), cans, passed, km: s / 1000 }; onEnd(r); }, 2300);
  }
  function hit(o) {
    if (o.kind === 'car') return safe > 0 ? null : crash(o);
    const flat = o.kind === 'oil' || o.kind === 'hole'; if (flat) o.used = true; else { o.gone = true; scene.remove(o.m); } // charcos y baches se quedan en el suelo
    if (o.kind === 'gas') { cans++; score(GAS); sound('star'); say('+' + GAS, 'good', o.m.position.x); for (let i = 0; i < 5; i++) shot(pool[0], { x: o.m.position.x + rand(-0.7, 0.7), y: rand(0.8, 2), z: -1, vx: rand(-3, 3), vy: rand(3, 6), vz: -4, life: 0.4, size: 0.28, c: '#ffe27a', g: 0 }); }
    else {
      const lost = Math.min(points, LOSS[o.kind]); score(-lost); sound(o.kind === 'oil' ? 'skid' : 'no'); say(lost ? '−' + lost : OUCH[o.kind], 'bad', o.m.position.x); // nunca se baja de cero
      if (o.kind === 'oil') skid = 1; else { slow = Math.min(slow, flat ? 0.88 : 0.75); shake = Math.max(shake, calm() ? 0 : 0.35); }
      if (o.kind === 'hole') bump = 1;
      if (o.kind === 'oil') for (let i = 0; i < 10; i++) scrap(o.m.position.x, -0.5, i % 3 ? '#1a1426' : '#4b2f8f', 4);
      else for (let i = 0; i < 12; i++) scrap(o.m.position.x, -1.5, flat ? '#a59fae' : i % 2 ? '#ffffff' : '#ff6a1f', flat ? 4 : 7);
    }
    report();
  }

  function step(dt) {
    if (go && !over) { t += dt; slow = Math.min(1, slow + dt * 0.42); }
    if (over) { over += dt; slow = Math.max(0, slow - dt * 0.5); }
    const v = go ? speedAt(s) * slow * ease : 0, ds = v * dt; s += ds; ease = Math.min(1, ease + dt * 1.2); safe = Math.max(0, safe - dt);
    const g = Math.floor(speedAt(s) / 6); if (go && !over && g > gear) { if (gear) { say('¡Más rápido!', 'fast', 0, '24%'); sound('go'); } gear = g; }
    /* volante: muelle hacia el dedo o hacia el carril elegido */
    const k = 1 - Math.exp(-dt * (aimX === null ? 13 : 24)), x1 = mix(x, aimX ?? LANES[lane], over ? 0 : k); vx = mix(vx, (x1 - x) / Math.max(dt, 0.001), 0.4); x = x1;
    me.position.set(x, over ? Math.max(0, 7 * over - 11 * over * over) : Math.sin(bump * Math.PI) * 0.7, 0); skid = Math.max(0, skid - dt * 1.1); bump = Math.max(0, bump - dt * 3); me.rotation.set(over ? -over * 1.4 * (over < 0.7 ? 1 : 0.7 / over) : 0, -vx * 0.014 + (calm() ? 0 : Math.sin(skid * 13) * skid * 0.55) + (over ? Math.min(over, 0.9) * 2.2 : 0), -vx * 0.006);
    me.visible = over ? over < 0.3 || over > 0.3 : !(safe > 0 && !calm() && Math.floor(safe * 9) % 2);
    blocks.forEach((b, i) => { const L = ROWS * CHUNK; b.position.z = 30 + s % L - i * CHUNK; if (b.position.z > CHUNK + 26) b.position.z -= L; });
    for (const o of road.until(s)) { const m = o.kind === 'car' ? vehicle(o.type) : thing(THING[o.kind]); if (o.kind === 'car' && o.lane < 2) m.rotation.y = Math.PI; o.m = m; o.half = (o.kind === 'car' ? lenOf(o.type) : o.kind === 'fence' ? 0.6 : 1.4) / 2 + 2.2; m.visible = false; scene.add(m); things.push(o); }
    for (let i = things.length; i--;) {
      const o = things[i]; if (o.gone) { things.splice(i, 1); continue; }
      const z = -(o.d - s) * o.k; o.m.visible = z > -VIEW - 25; o.m.position.set(LANES[o.lane], 0, z);
      if (o.kind === 'gas') { o.m.position.y = 0.25 + Math.sin(t * 5 + o.id) * 0.16; o.m.rotation.y = t * 2.4 + o.id; }
      if (go && !over && !o.used && Math.abs(z) < o.half && Math.abs(LANES[o.lane] - x) < (o.kind === 'gas' ? 1.9 : 1.75)) hit(o);
      if (z > 22) { scene.remove(o.m); things.splice(i, 1); } else if (!o.gone && o.kind === 'car' && o.lane > 1 && z > 4 && !o.past) { o.past = true; passed++; }
    }
    for (let i = wrecks.length; i--;) { const w = wrecks[i]; w.t += dt; w.vy -= 26 * dt; const p = w.m.position; p.x += w.vx * dt; p.z += w.vz * dt + ds * 0.6; p.y += w.vy * dt; if (p.y < 0) { p.y = 0; w.vy *= -0.35; w.rx *= 0.5; w.rz *= 0.4; } w.m.rotation.x += w.rx * dt; w.m.rotation.y += w.ry * dt; w.m.rotation.z += w.rz * dt; if (w.t < 1.1 && Math.random() < dt * 30) puff({ x: p.x, y: p.y + 1, z: p.z, vy: 3, life: 0.7, size: 0.7 }); if (w.t > 2 || p.z > 25) { scene.remove(w.m); wrecks.splice(i, 1); } }
    if (over > 0.4 && Math.random() < dt * 22) { const q = { x: x + rand(-0.5, 0.5), y: 1.4, z: rand(-1, 1), vx: 0, vz: 0, g: 0, vy: rand(3, 5), life: 0.8, size: rand(0.5, 0.9) }; Math.random() < 0.5 ? puff(q) : shot(pool[0], { ...q, size: q.size * 0.8, c: FLAMES[Math.floor(rand(0, 5))] }); };
    sparks(dt, ds); hum.set(v / TOPV); shake = Math.max(0, shake - dt * 1.7);
    const kmh = String(Math.round(v * 3.2)), h = $('.kmh b', el); if (h.textContent !== kmh) h.textContent = kmh;
    aim(v);
  }
  /* cámara: en vertical, alta y lejos para que quepan los 4 carriles; en horizontal, más baja */
  let W = 0, H = 0;
  function aim(v) {
    const a = W / H, wide = Math.max(0, Math.min(1, (a - 0.5) / 0.9)), up = mix(25, 13.5, wide), back = mix(16.5, 13, wide), d = Math.hypot(up, back), half = Math.atan(8.9 / d);
    cam.fov = Math.max(46, Math.min(72, (2 * Math.atan(Math.tan(half) / a) * 180) / Math.PI)) + (v / TOPV) * 6; cam.aspect = a;
    const q = shake * shake * 0.9; cam.position.set(x * 0.16 + rand(-q, q), up + rand(-q, q), back); cam.lookAt(x * 0.1, 0, mix(-13, -7.5, wide)); cam.updateProjectionMatrix();
  }
  const size = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; W = w; H = h; gl.setPixelRatio(dpr); gl.setSize(w, h, false); };
  const ro = new ResizeObserver(size); ro.observe(cv); size();

  /* si el dispositivo no llega, se baja la resolución y luego se quitan las sombras */
  let frames = 0, sum = 0, cut = 0;
  function tune(ms) {
    if (ms > 250) return; sum += ms; if (++frames < 45) return; const avg = sum / frames; frames = sum = 0;
    if (avg < 27 || cut > 2) return; cut++;
    if (cut === 2) { sun.castShadow = false; gl.shadowMap.enabled = false; scene.traverse(m => { if (m.material) m.material.needsUpdate = true; }); } else { dpr = cut === 1 ? Math.min(dpr, 1) : 0.7; size(); }
  }
  function frame(now) {
    if (dead) return; raf = requestAnimationFrame(frame); const ms = now - last; last = now;
    if (paused()) { ease = 0; letGo(); hum.set(-1); return; }
    tune(ms); let dt = Math.min(0.1, ms / 1000); while (dt > 0) { step(Math.min(dt, 0.034)); dt -= 0.034; } gl.render(scene, cam);
  }

  /* mandos: el auto sigue al dedo y al soltar se centra en el carril más cercano; un toque rápido cambia un carril */
  let hold = null; const nearest = v => LANES.reduce((b, l, i) => (Math.abs(l - v) < Math.abs(LANES[b] - v) ? i : b), 0);
  const letGo = () => { hold = null; aimX = null; };
  cv.onpointerdown = e => { if (e.button || hold) return; hold = { id: e.pointerId, px: e.clientX, from: e.clientX, x0: x, lane, t: e.timeStamp, slid: false }; try { cv.setPointerCapture(e.pointerId); } catch { /* sin captura */ } };
  cv.onpointermove = e => {
    if (hold?.id !== e.pointerId || !go || over || paused()) return; const d = e.clientX - hold.px;
    if (!hold.slid) { if (Math.abs(d) < 7) return; hold.slid = true; hold.px = e.clientX; hold.x0 = x; if (!moved) { moved = true; $('.how', el).classList.add('out'); } return; }
    const unit = H / (2 * cam.position.length() * Math.tan((cam.fov * Math.PI) / 360)), want = hold.x0 + d / unit; // píxeles por metro a la altura del auto
    aimX = Math.max(LANES[0], Math.min(LANES[3], want)); if (aimX !== want) { hold.px = e.clientX; hold.x0 = aimX; } // en el borde, volver responde al momento
    const n = nearest(aimX); if (n !== lane) { lane = n; sound('whoosh'); }
  };
  cv.onpointerup = e => {
    if (hold?.id !== e.pointerId) return; const h = hold, d = e.clientX - h.from; letGo();
    if (!h.slid) steer(e.clientX - cv.getBoundingClientRect().left < cv.clientWidth / 2 ? -1 : 1);
    else if (lane === h.lane && Math.abs(d) >= 20 && e.timeStamp - h.t < 300) steer(Math.sign(d));
  };
  cv.onpointercancel = letGo;
  const key = e => { if (paused()) return; const d = { ArrowLeft: -1, a: -1, A: -1, ArrowRight: 1, d: 1, D: 1 }[e.key]; if (d) { e.preventDefault(); if (!e.repeat) steer(d); } else if (e.key === 'Escape' || e.key === 'p') { e.stopPropagation(); onQuit(); } };
  const hide = () => { if (document.hidden && go && !over && !$('#layer').childElementCount) onQuit(); };
  document.addEventListener('keydown', key); document.addEventListener('visibilitychange', hide);

  raf = requestAnimationFrame(n => { last = n; step(0.001); gl.render(scene, cam); raf = requestAnimationFrame(frame); });
  const cd = $('.count', el), tick = n => { if (paused()) return later(() => tick(n), 200); cd.textContent = n || '¡Ya!'; cd.classList.remove('on'); void cd.offsetWidth; cd.classList.add('on'); sound(n ? 'tick' : 'go'); if (n) later(() => tick(n - 1), 700); else { go = true; ease = 0.2; hum.start(); later(() => { cd.textContent = ''; }, 600); later(() => $('.how', el).classList.add('out'), 5000); } };
  later(() => tick(3), 350);
  box.focus?.();
  return () => {
    dead = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); hum.stop(); ro.disconnect(); document.removeEventListener('keydown', key); document.removeEventListener('visibilitychange', hide);
    fire.dispose(); bits.dispose(); fume.dispose(); sun.shadow.map?.dispose(); gl.dispose(); gl.forceContextLoss();
  };
}
