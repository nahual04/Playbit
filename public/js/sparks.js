// Explosiones 3D de Volantazo y Escuadrón: bolas de fuego, humo y trozos que saltan.
import * as T from '../vendor/three-2.js';
import { calm } from './ui.js';

export const rand = (a, b) => a + Math.random() * (b - a);
export const FLAMES = ['#fff3a6', '#ffd23f', '#ff9a1f', '#ff5a1f', '#e5341d'], SMOKE = ['#6d6575', '#8d8594', '#b3abb5'];
/** floor es la altura más baja a la que caen; flow, cuánto los arrastra el avance. */
export function makeSparks(scene, { fires = 90, scraps = 46, fumes = 60, floor = 0.15 } = {}) {
  const o3 = new T.Object3D(), col = new T.Color(), pool = [
    [new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial(), fires], [new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ roughness: 0.7 }), scraps], [new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ flatShading: true, roughness: 1 }), fumes],
  ].map(([g, mt, n]) => { const m = new T.InstancedMesh(g, mt, n), a = Array.from({ length: n }, () => ({ t: 1, life: 1 })); m.frustumCulled = false; a.forEach((_, i) => { o3.scale.setScalar(0); o3.updateMatrix(); m.setMatrixAt(i, o3.matrix); m.setColorAt(i, col); }); scene.add(m); return { m, a, at: 0 }; });
  const shot = (p, q) => { const i = p.at++ % p.a.length; p.a[i] = { t: 0, ...q }; p.m.setColorAt(i, col.set(q.c)); p.m.instanceColor.needsUpdate = true; };
  const flame = q => shot(pool[0], q);
  const puff = q => shot(pool[2], { vx: 0, vz: 0, g: 0, spin: rand(0.5, 2), ...q, c: SMOKE[Math.floor(rand(0, 3))] });
  const scrap = (x, z, c, s) => { const a = rand(0, 6.3); shot(pool[1], { x, y: 1, z, vx: Math.cos(a) * rand(2, s), vy: rand(4, 11), vz: Math.sin(a) * rand(2, s) - 3, life: rand(0.8, 1.4), size: rand(0.18, 0.5), c, g: 22, spin: rand(4, 12) }); };
  function blast(x, z, big = 1, tint = '#cfd5e2') {
    const n = Math.round((calm() ? 14 : 30) * big);
    for (let i = 0; i < n; i++) { const a = rand(0, 6.3), s = rand(1.5, 8) * big, smoke = i % 3 === 0; (smoke ? puff : flame)({ x: x + rand(-0.6, 0.6), y: rand(0.5, 1.6), z: z + rand(-0.8, 0.8), vx: Math.cos(a) * s, vy: rand(2, 8) * (smoke ? 1.1 : 0.8), vz: Math.sin(a) * s, life: smoke ? rand(0.8, 1.5) : rand(0.35, 0.8), size: (smoke ? rand(0.5, 1.1) : rand(0.7, 1.7)) * big, c: FLAMES[i % 5], g: -1, wait: smoke ? 0.12 : 0 }); }
    for (let i = 0; i < 12 * big; i++) scrap(x, z, [tint, '#2a2d3a', '#ffb52e'][i % 3], 9 * big);
  }
  function step(dt, flow) {
    for (const p of pool) {
      let live = false;
      p.a.forEach((q, i) => {
        if (q.t >= q.life) { if (!q.off) { q.off = true; o3.scale.setScalar(0); o3.updateMatrix(); p.m.setMatrixAt(i, o3.matrix); live = true; } return; }
        live = true; if (q.wait > 0) { q.wait -= dt; return; } q.t += dt; const k = q.t / q.life; q.vy -= q.g * dt; q.x += q.vx * dt; q.y = Math.max(floor, q.y + q.vy * dt); q.z += q.vz * dt + flow * 0.45; q.vx *= 1 - dt * 1.6; q.vz *= 1 - dt * 1.6;
        const s = q.size * (p !== pool[1] ? Math.min(1, k * 6) * (1 - k ** 3) : 1 - k ** 4);
        o3.position.set(q.x, q.y, q.z); o3.rotation.set(k * (q.spin || 1), k * (q.spin || 2), 0); o3.scale.set(s, s, p !== pool[1] ? s : s * 0.5); o3.updateMatrix(); p.m.setMatrixAt(i, o3.matrix);
      });
      if (live) p.m.instanceMatrix.needsUpdate = true;
    }
  }
  return { flame, puff, scrap, blast, step, dispose() { for (const { m } of pool) { m.geometry.dispose(); m.material.dispose(); m.dispose(); } } };
}
