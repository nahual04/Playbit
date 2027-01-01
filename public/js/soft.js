// Dibuja las escenas 3D con el procesador, sin tarjeta gráfica: para tabletas cuyo navegador retira WebGL y no lo devuelve.
// Cubre lo que usa playbit: mallas de caras planas, colores por vértice, texturas, transparencias, copias (InstancedMesh) y niebla. No hace sombras.
import * as T from '../vendor/three-2.js';

const SRGB = new Uint8Array(4097); for (let i = 0; i <= 4096; i++) { const c = i / 4096; SRGB[i] = Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); }
const enc = c => SRGB[c <= 0 ? 0 : c >= 1 ? 4096 : (c * 4096) | 0];
const mul = (a, b, o) => { for (let c = 0; c < 16; c += 4) for (let r = 0; r < 4; r++) o[c + r] = a[r] * b[c] + a[r + 4] * b[c + 1] + a[r + 8] * b[c + 2] + a[r + 12] * b[c + 3]; return o; };
const A = new Float64Array(16), B = new Float64Array(16), VP = new Float64Array(16);
const shades = new WeakMap(), texels = new WeakMap(); // luz ya calculada de cada malla y puntos de cada textura

/** Puntos de una textura, reducida si es muy grande. */
function texel(t) {
  const im = t.image; if (!im || !(im.width > 0)) return null;
  const old = texels.get(t); if (old && old.version === t.version && old.im === im) return old;
  const k = Math.min(1, 1024 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, c.width, c.height);
  const v = { version: t.version, im, w: c.width, h: c.height, d: new Uint32Array(x.getImageData(0, 0, c.width, c.height).data.buffer), rep: t.wrapS === T.RepeatWrapping || t.wrapT === T.RepeatWrapping }; texels.set(t, v); return v;
}

/** Puntos sin repetir de una pieza (las caras planas repiten cada esquina): así se proyectan muchos menos. */
const welds = new WeakMap();
function weld(g, pos) {
  const old = welds.get(g); if (old && old.pos === pos && old.version === pos.version) return old;
  const P = pos.array, n = pos.count, ix = new Uint32Array(n), pts = [], seen = new Map();
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], k = `${Math.round(x * 2e3)},${Math.round(y * 2e3)},${Math.round(z * 2e3)}`; let j = seen.get(k); if (j === undefined) { j = pts.length / 3; seen.set(k, j); pts.push(x, y, z); } ix[i] = j; }
  const w = { pos, version: pos.version, ix, P: new Float32Array(pts), n: pts.length / 3 }; welds.set(g, w); return w;
}

export class SoftRenderer {
  constructor(canvas) { this.domElement = canvas; this.ctx = canvas.getContext('2d', { willReadFrequently: true }); this.shadowMap = {}; this.w = this.h = 0; }
  size(w, h) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); if (w === this.w && h === this.h) return;
    this.w = this.domElement.width = w; this.h = this.domElement.height = h; this.im = this.ctx.createImageData(w, h); this.px = new Uint32Array(this.im.data.buffer); this.z = new Float32Array(w * h);
  }

  render(scene, cam) {
    scene.updateMatrixWorld(); if (!cam.parent) cam.updateMatrixWorld();
    const bg = scene.background; this.px.fill(bg ? this.pack(bg.r, bg.g, bg.b) : 0); this.z.fill(0);
    mul(cam.projectionMatrix.elements, cam.matrixWorldInverse.elements, VP); this.near = cam.near; this.eye = cam.matrixWorld.elements;
    const f = scene.fog; this.fog = f ? { a: f.near, k: 1 / (f.far - f.near), r: f.color.r, g: f.color.g, b: f.color.b } : null;
    /* luces, en el mismo cálculo que usa three para superficies mates */
    const L = this.lights = { up: [0, 0, 0], down: [0, 0, 0], dirs: [] }, solid = [], clear = [], p = new T.Vector3(), q = new T.Vector3();
    const walk = o => {
      if (!o.visible) return;
      if (o.isHemisphereLight) for (const [i, k] of ['r', 'g', 'b'].entries()) { L.up[i] += (o.color[k] * o.intensity) / Math.PI; L.down[i] += (o.groundColor[k] * o.intensity) / Math.PI; }
      else if (o.isDirectionalLight) { o.target.updateMatrixWorld(); p.setFromMatrixPosition(o.matrixWorld).sub(q.setFromMatrixPosition(o.target.matrixWorld)).normalize(); const k = o.intensity / Math.PI; L.dirs.push([p.x, p.y, p.z, o.color.r * k, o.color.g * k, o.color.b * k]); }
      else if (o.isMesh && o.material.visible) (o.material.transparent || o.renderOrder ? clear : solid).push(o);
      for (const c of o.children) walk(c);
    };
    walk(scene); this.key = JSON.stringify(L);
    const far = o => { const e = o.matrixWorld.elements; return VP[3] * e[12] + VP[7] * e[13] + VP[11] * e[14]; };
    clear.sort((a, b) => a.renderOrder - b.renderOrder || far(b) - far(a));
    for (const o of solid) this.mesh(o); for (const o of clear) this.mesh(o);
    this.ctx.putImageData(this.im, 0, 0);
  }

  pack(r, g, b) { return 0xff000000 | (enc(b) << 16) | (enc(g) << 8) | enc(r); }

  mesh(o) {
    const g = o.geometry, pos = g.attributes.position; if (!pos) return;
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (!o.isInstancedMesh) return this.one(o, g, pos, o.matrixWorld.elements, null, true);
    const a = o.instanceMatrix.array, c = o.instanceColor?.array;
    for (let i = 0; i < o.count; i++) { const k = i * 16; if (!a[k] && !a[k + 1] && !a[k + 2]) continue; this.one(o, g, pos, mul(o.matrixWorld.elements, a.subarray(k, k + 16), B), c && [c[i * 3], c[i * 3 + 1], c[i * 3 + 2]], false); }
  }

  /** Luz de cada cara. Solo cambia si la pieza gira, así que se guarda. */
  shade(o, g, pos, M, tint, keep) {
    const mt = o.material, ix = g.index?.array, P = pos.array, n = Math.floor((ix ? ix.length : pos.count) / 3), cols = mt.vertexColors && g.attributes.color, flat = mt.isMeshBasicMaterial;
    const old = keep && shades.get(o), ver = pos.version + ':' + (cols ? cols.version : 0);
    if (old && old.g === g && old.mt === mt && old.ver === ver && old.key === this.key && old.r === mt.color.r && old.gr === mt.color.g && old.b === mt.color.b) { let same = true; if (!flat) for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10]) if (Math.abs(old.M[i] - M[i]) > 1e-4) { same = false; break; } if (same) return old.c; }
    const c = old && old.c.length === n * 3 ? old.c : new Float32Array(n * 3), { up, down, dirs } = this.lights, E = this.eye, em = mt.emissive, ei = em ? mt.emissiveIntensity : 0, both = mt.side === T.DoubleSide, t = tint || [1, 1, 1], R = mt.color.r * t[0], G = mt.color.g * t[1], Bl = mt.color.b * t[2];
    const flip = M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]) < 0 ? -1 : 1, s = cols && cols.itemSize, K = cols && cols.array;
    for (let i = 0; i < n; i++) {
      const a = ix ? ix[i * 3] : i * 3, b = ix ? ix[i * 3 + 1] : i * 3 + 1, d = ix ? ix[i * 3 + 2] : i * 3 + 2; let r = R, gr = G, bl = Bl;
      if (cols) { r *= (K[a * s] + K[b * s] + K[d * s]) / 3; gr *= (K[a * s + 1] + K[b * s + 1] + K[d * s + 1]) / 3; bl *= (K[a * s + 2] + K[b * s + 2] + K[d * s + 2]) / 3; }
      if (!flat) {
        const x1 = P[b * 3] - P[a * 3], y1 = P[b * 3 + 1] - P[a * 3 + 1], z1 = P[b * 3 + 2] - P[a * 3 + 2], x2 = P[d * 3] - P[a * 3], y2 = P[d * 3 + 1] - P[a * 3 + 1], z2 = P[d * 3 + 2] - P[a * 3 + 2];
        const ux = M[0] * x1 + M[4] * y1 + M[8] * z1, uy = M[1] * x1 + M[5] * y1 + M[9] * z1, uz = M[2] * x1 + M[6] * y1 + M[10] * z1, vx = M[0] * x2 + M[4] * y2 + M[8] * z2, vy = M[1] * x2 + M[5] * y2 + M[9] * z2, vz = M[2] * x2 + M[6] * y2 + M[10] * z2;
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const len = flip * (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx /= len; ny /= len; nz /= len;
        if (both && nx * E[8] + ny * E[9] + nz * E[10] < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const h = ny * 0.5 + 0.5; let lr = down[0] + (up[0] - down[0]) * h, lg = down[1] + (up[1] - down[1]) * h, lb = down[2] + (up[2] - down[2]) * h;
        for (const l of dirs) { const k = nx * l[0] + ny * l[1] + nz * l[2]; if (k > 0) { lr += l[3] * k; lg += l[4] * k; lb += l[5] * k; } }
        r *= lr; gr *= lg; bl *= lb; if (ei) { r += em.r * ei; gr += em.g * ei; bl += em.b * ei; }
      }
      c[i * 3] = r; c[i * 3 + 1] = gr; c[i * 3 + 2] = bl;
    }
    if (keep) shades.set(o, { g, mt, ver, key: this.key, r: mt.color.r, gr: mt.color.g, b: mt.color.b, M: Float64Array.from(M), c });
    return c;
  }

  one(o, g, pos, M, tint, keep) {
    const mt = o.material, W = this.w, H = this.h, m = mul(VP, M, A), s = g.boundingSphere, c = s.center, near = this.near;
    /* ¿cae fuera de la pantalla? */
    const cw = m[3] * c.x + m[7] * c.y + m[11] * c.z + m[15], cx = m[0] * c.x + m[4] * c.y + m[8] * c.z + m[12], cy = m[1] * c.x + m[5] * c.y + m[9] * c.z + m[13];
    const scale = Math.sqrt(Math.max(M[0] ** 2 + M[1] ** 2 + M[2] ** 2, M[4] ** 2 + M[5] ** 2 + M[6] ** 2, M[8] ** 2 + M[9] ** 2 + M[10] ** 2)), rad = s.radius * scale, fx = Math.hypot(VP[0], VP[4], VP[8]), fy = Math.hypot(VP[1], VP[5], VP[9]);
    if (cw < near - rad || Math.abs(cx) > cw + rad * (fx + 1) || Math.abs(cy) > cw + rad * (fy + 1)) return;
    const op = mt.transparent ? mt.opacity : 1; if (op <= 0.003) return;
    this.test = mt.depthTest; this.write = mt.depthWrite; this.bias = mt.polygonOffset ? 1.003 : 1; this.op = op;
    if (o.isInstancedMesh && mt.isMeshBasicMaterial && g.type === 'IcosahedronGeometry') { if (cw > near) { const t = tint || [1, 1, 1]; this.disc((cx / cw * 0.5 + 0.5) * W, (0.5 - cy / cw * 0.5) * H, (rad * fy / cw) * H * 0.5, 1 / cw, this.pack(mt.color.r * t[0], mt.color.g * t[1], mt.color.b * t[2])); } return; }

    if (this.fog && cw - rad > 1 / this.fog.k + this.fog.a) return; // tapado por la niebla
    const tx = mt.map && g.attributes.uv ? texel(mt.map) : null; if (mt.map && !tx) return;
    const few = !g.index && !tx && keep && pos.count > 300 ? weld(g, pos) : null, P = few ? few.P : pos.array, n = few ? few.n : pos.count; if (!this.v || this.v.length < n * 4) this.v = new Float32Array(n * 4); const v = this.v; // x, y en pantalla, 1/w y w
    for (let i = 0; i < n; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], w = m[3] * x + m[7] * y + m[11] * z + m[15], X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], k = i * 4; v[k + 3] = w;
      if (w >= near) { const q = 1 / w; v[k] = (X * q * 0.5 + 0.5) * W; v[k + 1] = (0.5 - Y * q * 0.5) * H; v[k + 2] = q; } else { v[k] = X; v[k + 1] = Y; }
    }
    const col = this.shade(o, g, pos, M, tint, keep), ix = few ? few.ix : g.index?.array, tris = Math.floor((ix ? ix.length : n) / 3), both = mt.side === T.DoubleSide, flip = M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]) < 0;
    const uv = tx && g.attributes.uv.array, F = this.fog;
    const rp = tx && mt.map.repeat, of = tx && mt.map.offset;
    const pt = j => { const k = j * 4, w = v[k + 3], e = w >= near, u = uv ? (uv[j * 2] * rp.x + of.x) * tx.w : 0, t = uv ? (1 - (uv[j * 2 + 1] * rp.y + of.y)) * tx.h : 0; return e ? [(v[k] / W * 2 - 1) * w, (1 - v[k + 1] / H * 2) * w, w, u, t] : [v[k], v[k + 1], w, u, t]; };
    for (let i = 0; i < tris; i++) {
      const a = ix ? ix[i * 3] : i * 3, b = ix ? ix[i * 3 + 1] : i * 3 + 1, d = ix ? ix[i * 3 + 2] : i * 3 + 2, wa = v[a * 4 + 3], wb = v[b * 4 + 3], wd = v[d * 4 + 3], out = (wa < near) + (wb < near) + (wd < near);
      if (out === 3) continue; this.r = col[i * 3]; this.g = col[i * 3 + 1]; this.b = col[i * 3 + 2];
      if (!out) {
        const x0 = v[a * 4], y0 = v[a * 4 + 1], x1 = v[b * 4], y1 = v[b * 4 + 1], x2 = v[d * 4], y2 = v[d * 4 + 1];
        if (!both && ((x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0) > 0) !== flip) continue;
        if (!tx) { this.tri(x0, y0, v[a * 4 + 2], x1, y1, v[b * 4 + 2], x2, y2, v[d * 4 + 2], F); continue; }
        const [p, q, z] = [pt(a), pt(b), pt(d)]; this.tri(x0, y0, v[a * 4 + 2], x1, y1, v[b * 4 + 2], x2, y2, v[d * 4 + 2], F, tx, p, q, z); continue;
      }
      /* la cara pasa por detrás de la cámara: se recorta */
      const src = [pt(a), pt(b), pt(d)], poly = [];
      for (let e = 0; e < 3; e++) { const p = src[e], q = src[(e + 1) % 3]; if (p[2] >= near) poly.push(p); if (p[2] >= near !== q[2] >= near) { const k = (near - p[2]) / (q[2] - p[2]); poly.push(p.map((x, j) => (j === 2 ? near : x + (q[j] - x) * k))); } }
      const sc = poly.map(p => [(p[0] / p[2] * 0.5 + 0.5) * W, (0.5 - p[1] / p[2] * 0.5) * H, 1 / p[2]]);
      for (let e = 1; e + 1 < poly.length; e++) { const [p, q, z] = [sc[0], sc[e], sc[e + 1]]; if (!both && ((q[0] - p[0]) * (z[1] - p[1]) - (z[0] - p[0]) * (q[1] - p[1]) > 0) !== flip) continue; this.tri(...p, ...q, ...z, F, tx, poly[0], poly[e], poly[e + 1]); }
    }
  }

  disc(x, y, r, q, c) {
    const W = this.w, H = this.h, px = this.px, z = this.z; r = Math.max(0.7, r);
    for (let j = Math.max(0, Math.ceil(y - r - 0.5)), e = Math.min(H - 1, Math.floor(y + r - 0.5)); j <= e; j++) { const h = Math.sqrt(Math.max(0, r * r - (j + 0.5 - y) ** 2)), b = Math.min(W - 1, Math.floor(x + h - 0.5)); for (let i = Math.max(0, Math.ceil(x - h - 0.5)), k = j * W + i; i <= b; i++, k++) if (!this.test || q >= z[k]) { px[k] = c; if (this.write) z[k] = q; } }
  }

  put(k, r, g, b, a) { // mezcla una cara transparente con lo que hay debajo
    const o = this.px[k], oa = o >>> 24; if (a >= 0.996) { this.px[k] = 0xff000000 | (b << 16) | (g << 8) | r; return; }
    const na = a + (oa / 255) * (1 - a), f = a / na, e = 1 - f; this.px[k] = (Math.round(na * 255) << 24) | ((b * f + ((o >>> 16) & 255) * e) << 16) | ((g * f + ((o >>> 8) & 255) * e) << 8) | (r * f + (o & 255) * e);
  }

  tri(x0, y0, q0, x1, y1, q1, x2, y2, q2, F, tx, p0, p1, p2) {
    const W = this.w, H = this.h; let lo = y0 < y1 ? y0 : y1, hi = y0 < y1 ? y1 : y0; if (y2 < lo) lo = y2; else if (y2 > hi) hi = y2;
    const top = lo > 0.5 ? Math.ceil(lo - 0.5) : 0, end = hi < H ? Math.floor(hi - 0.5) : H - 1; if (top > end) return;
    lo = x0 < x1 ? x0 : x1; hi = x0 < x1 ? x1 : x0; if (x2 < lo) lo = x2; else if (x2 > hi) hi = x2; if (hi < 0.5 || lo > W || Math.ceil(lo - 0.5) > hi - 0.5) return; // no toca ningún punto de la pantalla
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (!area || !(Math.abs(area) < 1e15)) return;
    const i = 1 / area, dx = ((q1 - q0) * (y2 - y0) - (q2 - q0) * (y1 - y0)) * i, dy = ((q2 - q0) * (x1 - x0) - (q1 - q0) * (x2 - x0)) * i, z = this.z, px = this.px, { test, write, bias, op, r, g, b } = this;
    /* niebla: un color por cara, o una escala de 32 si la cara es muy larga */
    let c = 0, scale = null, fog = 0;
    if (F) { const qm = Math.max(q0, q1, q2), qn = Math.min(q0, q1, q2), fa = Math.max(0, Math.min(1, (1 / qm - F.a) * F.k)), fb = Math.max(0, Math.min(1, (1 / qn - F.a) * F.k)); fog = (fa + fb) / 2; if (!tx && fb - fa > 0.08) { scale = this.ramp ||= new Uint32Array(33); for (let k = 0; k < 33; k++) { const e = k / 32; scale[k] = this.pack(r + (F.r - r) * e, g + (F.g - g) * e, b + (F.b - b) * e); } } }
    const R = fog ? r + (F.r - r) * fog : r, G = fog ? g + (F.g - g) * fog : g, Bl = fog ? b + (F.b - b) * fog : b; c = this.pack(R, G, Bl);
    let ux, uy, u0, vx, vy, v0, kr, kg, kb;
    if (tx) { const a0 = p0[3] * q0, a1 = p1[3] * q1, a2 = p2[3] * q2, b0 = p0[4] * q0, b1 = p1[4] * q1, b2 = p2[4] * q2; u0 = a0; v0 = b0; ux = ((a1 - a0) * (y2 - y0) - (a2 - a0) * (y1 - y0)) * i; uy = ((a2 - a0) * (x1 - x0) - (a1 - a0) * (x2 - x0)) * i; vx = ((b1 - b0) * (y2 - y0) - (b2 - b0) * (y1 - y0)) * i; vy = ((b2 - b0) * (x1 - x0) - (b1 - b0) * (x2 - x0)) * i; kr = Math.max(0, r) ** (1 / 2.2); kg = Math.max(0, g) ** (1 / 2.2); kb = Math.max(0, b) ** (1 / 2.2); }
    const s0 = (x1 - x0) / (y1 - y0), s1 = (x2 - x1) / (y2 - y1), s2 = (x0 - x2) / (y0 - y2), fr = tx && fog ? [enc(F.r), enc(F.g), enc(F.b)] : null;
    for (let y = top; y <= end; y++) {
      const yc = y + 0.5; let l = 1e9, h = -1e9;
      if (y0 <= yc !== y1 <= yc) l = h = x0 + (yc - y0) * s0;
      if (y1 <= yc !== y2 <= yc) { const x = x1 + (yc - y1) * s1; if (x < l) l = x; if (x > h) h = x; }
      if (y2 <= yc !== y0 <= yc) { const x = x2 + (yc - y2) * s2; if (x < l) l = x; if (x > h) h = x; }
      const from = Math.max(0, Math.ceil(l - 0.5)), to = Math.min(W - 1, Math.ceil(h - 0.5) - 1); if (from > to) continue;
      const ox = from + 0.5 - x0, oy = yc - y0; let k = y * W + from, q = q0 + ox * dx + oy * dy; const last = k + to - from;
      if (tx) {
        let u = u0 + ox * ux + oy * uy, v = v0 + ox * vx + oy * vy;
        for (; k <= last; k++, q += dx, u += ux, v += vx) {
          const d = q * bias; if (test && d < z[k]) continue; let s = Math.floor(u / q), t = Math.floor(v / q);
          if (tx.rep) { s = ((s % tx.w) + tx.w) % tx.w; t = ((t % tx.h) + tx.h) % tx.h; } else { s = s < 0 ? 0 : s >= tx.w ? tx.w - 1 : s; t = t < 0 ? 0 : t >= tx.h ? tx.h - 1 : t; }
          const o = tx.d[t * tx.w + s], a = (o >>> 24) * op / 255; if (a < 0.02) continue; let pr = Math.min(255, (o & 255) * kr), pg = Math.min(255, ((o >>> 8) & 255) * kg), pb = Math.min(255, ((o >>> 16) & 255) * kb);
          if (fr) { const e = Math.max(0, Math.min(1, (1 / q - F.a) * F.k)); pr += (fr[0] - pr) * e; pg += (fr[1] - pg) * e; pb += (fr[2] - pb) * e; }
          this.put(k, pr | 0, pg | 0, pb | 0, a); if (write) z[k] = d;
        }
      } else if (op < 1) { const pr = c & 255, pg = (c >>> 8) & 255, pb = (c >>> 16) & 255; for (; k <= last; k++, q += dx) { const d = q * bias; if (test && d < z[k]) continue; this.put(k, pr, pg, pb, op); if (write) z[k] = d; } }
      else if (scale) for (; k <= last; k++, q += dx) { const d = q * bias; if (test && d < z[k]) continue; const e = ((1 / q - F.a) * F.k * 32) | 0; px[k] = scale[e < 0 ? 0 : e > 32 ? 32 : e]; if (write) z[k] = d; }
      else for (; k <= last; k++, q += dx) { const d = q * bias; if (test && d < z[k]) continue; px[k] = c; if (write) z[k] = d; }
    }
  }
  dispose() {}
}
