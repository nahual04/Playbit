// Juegos para niños de 5 a 10 años, sin DOM: vocabulario con dibujo y generadores de preguntas.
// Cada generador recibe el azar con semilla (rng de core.js) y el nivel, de 1 a 10.

import { SHAPES, SIDE } from './siluetas.js';

// dibujo, palabra, plural, género, grupo, dificultad (1-3) y si sirve para contar
const ROWS = `sol sol soles m cielo 1 c|casa casa casas f lugar 1 c|avatar:gato gato gatos m animal 1 c|flor flor flores f planta 1 c|luna luna lunas f cielo 1|pez pez peces m animal 1 c|rana rana ranas f animal 1 c|tren tren trenes m viaje 1 c
taza taza tazas f cosa 1 c|vela vela velas f cosa 1 c|die dado dados m juego 1 c|miel miel mieles f comida 1|faro faro faros m lugar 1|mapa mapa mapas m cosa 1|nube nube nubes f cielo 1|lupa lupa lupas f cosa 1 c|bici bici bicis f viaje 1
hoja hoja hojas f planta 1 c|muro muro muros m lugar 1|cup copa copas f juego 1 c|avatar:pan pan panes m comida 1 c|coche:jugador auto autos m viaje 1 c|bolt rayo rayos m cielo 1 c|cuadro cuadro cuadros m cosa 1|nota nota notas f juego 1|gota gota gotas f cielo 1
flauta flauta flautas f juego 2|globe mundo mundos m cielo 2|trofeo:corona corona coronas f cosa 2|huella huella huellas f animal 2 c|trofeo:planeta planeta planetas m cielo 2|templo templo templos m lugar 2|antorcha antorcha antorchas f cosa 3|lagarto lagarto lagartos m animal 3
arbol árbol árboles m planta 2 c|globo globo globos m juego 2 c|llave llave llaves f cosa 2 c|queso queso quesos m comida 2 c|barco barco barcos m viaje 2|libro libro libros m cosa 2|reloj reloj relojes m cosa 2 c|regalo regalo regalos m cosa 2 c
helado helado helados m comida 2 c|avatar:robot robot robots m juego 2 c|avatar:zorro zorro zorros m animal 2 c|avatar:buho búho búhos m animal 2 c|huevo huevo huevos m comida 2|avion avión aviones m viaje 2|planta planta plantas f planta 2|balon balón balones m juego 2 c
avatar:pulpo pulpo pulpos m animal 2 c|avatar:hongo hongo hongos m planta 2 c|pencil lápiz lápices m cosa 2 c|star estrella estrellas f cielo 2 c|hueso hueso huesos m cosa 2|pluma pluma plumas f cosa 2|avatar:dragon dragón dragones m animal 2|pajaro pájaro pájaros m animal 2 c|panda panda pandas m animal 2 c
manzana manzana manzanas f comida 3 c|zanahoria zanahoria zanahorias f comida 3 c|sombrero sombrero sombreros m cosa 3 c|castillo castillo castillos m lugar 3|guitarra guitarra guitarras f cosa 3|rocket cohete cohetes m viaje 3 c|avatar:cactus cactus cactus m planta 3 c
corazon corazón corazones m cosa 3 c|avatar:pingu pingüino pingüinos m animal 3 c|avatar:dino dinosaurio dinosaurios m animal 3|telescopio telescopio telescopios m cosa 3|montana montaña montañas f lugar 3|piramide pirámide pirámides f lugar 3|medalla medalla medallas f juego 3 c
molino molino molinos m lugar 3|oruga oruga orugas f animal 3 c|raqueta raqueta raquetas f juego 3|gem diamante diamantes m cosa 3 c|bellota bellota bellotas f comida 3 c|zapatilla zapatilla zapatillas f cosa 3`;
export const ITEMS = ROWS.split(/[|\n]/).map(l => { const [key, word, plural, g, group, tier, count] = l.split(' '); return { key, word, plural, g, group, tier: +tier, count: !!count }; });
const BY = Object.fromEntries(ITEMS.map(i => [i.key, i]));
export const itemOf = key => BY[key];
const the = i => `${i.g === 'f' ? 'la' : 'el'} ${i.word}`; // ninguna palabra femenina de la lista empieza por a tónica
const LEN = 10;
/** Primero lo que aún no ha salido y luego lo más antiguo. rec(id) da 0 si no se ha visto, o su puesto en el historial. */
const fresh = () => 0, byAge = (l, rec) => l.map(i => [rec(i.key), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

/** Números cercanos al correcto, sin negativos ni repetidos. */
function nearby(r, n, k, steps = [1, -1, 2, -2, 3, -3], min = 0) {
  const o = new Set([n]);
  for (const s of [...r.shuffle(steps), 4, 5, 6, 7]) if (o.size < k && n + s >= min) o.add(n + s);
  return r.shuffle([...o]).map(String);
}

/* ---------- contar de memoria: los dibujos se ven unos segundos, desaparecen y se pregunta por uno de ellos ---------- */
// [clases de objeto, mínimo y máximo de dibujos], por nivel
const CROWD = [[2, 3, 4], [2, 4, 5], [2, 5, 7], [3, 6, 8], [3, 7, 9], [3, 8, 11], [4, 9, 12], [4, 11, 14], [5, 12, 15], [5, 14, 18]];
export function countQuestions(r, level) {
  const [kinds, min, max] = CROWD[level - 1]; let bag = [], prev = '';
  return Array.from({ length: LEN }, () => {
    if (bag.length < kinds) bag = r.shuffle(ITEMS.filter(i => i.count));
    const its = bag.splice(0, kinds), n = its.map(() => 1), total = r.int(min, max);
    for (let left = total - kinds; left;) { const i = r.int(0, kinds - 1); if (n[i] < 7) { n[i]++; left--; } }
    let a = r.int(0, kinds - 1); if (String(n[a]) === prev) a = (a + 1) % kinds; prev = String(n[a]); // que la respuesta no se repita siempre
    const list = its.flatMap((it, i) => Array(n[i]).fill(it.key)), it = its[a];
    const cols = Math.max(2, Math.ceil(Math.sqrt(total * 1.1))), cells = Math.ceil((total * 1.12) / cols) * cols;
    const spots = r.shuffle([...list, ...Array(cells - total).fill('')]).map(key => (key ? [key, r.int(-9, 9), r.int(-9, 9), r.int(-14, 14)] : null));
    return { kind: 'count', mode: 'choice', diff: level < 4 ? 1 : level < 8 ? 2 : 3, q: `¿Cuánt${it.g === 'f' ? 'as' : 'os'} ${it.plural} aparecieron?`, ask: it.key, look: Math.round(3.5 + total * 0.55 - (level - 1) * 0.25),
      spots, cols, answer: prev, options: nearby(r, n[a], 4, undefined, 1), told: 'Había' };
  });
}

/* ---------- sombras: varios objetos juntos forman una sola sombra y hay que escoger con cuáles se hizo ---------- */
const ALIKE = [['avatar:gato', 'avatar:zorro'], ['luna', 'queso'], ['avatar:dino', 'avatar:gato'], ['vela', 'faro'], ['pluma', 'pencil'], ['trofeo:corona', 'castillo'], ['hoja', 'arbol'], ['globe', 'balon'], ['globe', 'sol'], ['globe', 'trofeo:planeta'], ['antorcha', 'vela'], ['antorcha', 'faro'], ['antorcha', 'helado'], ['flauta', 'pencil'], ['flauta', 'pluma'], ['gota', 'globo'], ['trofeo:planeta', 'balon'], ['lupa', 'raqueta'], ['manzana', 'balon'], ['manzana', 'globe']]; // siluetas parecidas
const alike = (a, b) => ALIKE.some(p => p.includes(a) && p.includes(b));
// [objetos en la sombra, opciones, giro máximo, cuántas van atravesadas (0-1), lo mínimo que debe verse de cada uno], por nivel
const MIX = [[2, 4, 30, 0, 0.7], [2, 6, 60, 0.4, 0.65], [2, 6, 120, 0.7, 0.6], [3, 6, 60, 0.3, 0.62], [3, 6, 120, 0.5, 0.58], [3, 8, 180, 0.6, 0.55], [3, 8, 180, 0.8, 0.52], [4, 8, 120, 0.5, 0.54], [4, 8, 180, 0.7, 0.5], [4, 8, 180, 0.9, 0.48]];
const FORMED = {};
/** Casillas de la silueta: `pts`, todas, medidas desde el centro (el dibujo mide 1 de lado); `core`, las del trozo principal, sin brillos ni gotas sueltas. */
function formOf(key) {
  if (FORMED[key]) return FORMED[key];
  const on = [...SHAPES[key]].flatMap(h => [8, 4, 2, 1].map(b => !!(parseInt(h, 16) & b))), seen = new Set(); let main = [];
  on.forEach((v, i) => {
    if (!v || seen.has(i)) return; const part = [i]; seen.add(i);
    for (const q of part) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const x = q % SIDE + dx, y = Math.floor(q / SIDE) + dy, z = y * SIDE + x; if (x >= 0 && y >= 0 && x < SIDE && y < SIDE && on[z] && !seen.has(z)) { seen.add(z); part.push(z); } }
    if (part.length > main.length) main = part;
  });
  const at = i => [(i % SIDE + 0.5) / SIDE - 0.5, (Math.floor(i / SIDE) + 0.5) / SIDE - 0.5], core = on.map(() => false); main.forEach(i => { core[i] = true; });
  return (FORMED[key] = { pts: on.flatMap((v, i) => (v ? [at(i)] : [])), main: main.map(at), core });
}
const turned = (key, deg) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); const f = formOf(key), spun = l => l.map(([x, y]) => [x * c - y * s, x * s + y * c]); return { deg, key, c, s, x: 0, y: 0, core: f.core, pts: spun(f.pts), main: spun(f.main) }; };
const covers = (o, px, py) => { const x = px - o.x, y = py - o.y, u = Math.floor((x * o.c + y * o.s + 0.5) * SIDE), v = Math.floor((y * o.c - x * o.s + 0.5) * SIDE); return u >= 0 && v >= 0 && u < SIDE && v < SIDE && o.core[v * SIDE + u]; };
/** Qué parte de `o` queda libre de los demás (de 0 a 1). */
const shown = (o, others) => o.main.filter(([x, y]) => !others.some(k => covers(k, o.x + x, o.y + y))).length / o.main.length;
/** Junta los objetos en una sola mancha: cada uno se acerca a otro ya puesto hasta pegarse o atravesarlo, sin llegar a taparlo. */
function pile(r, keys, spin, cross, least) {
  const put = [];
  for (const key of keys) {
    const o = turned(key, r.int(-spin, spin)); if (!put.length) { put.push(o); continue; }
    const want = r.int(0, 99) < cross * 100 ? 1 - r.int(70, 82) / 100 : r.int(4, 9) / 100; let best = null;
    for (let t = 0; t < 14 && !(best?.score >= 1); t++) {
      const to = r.pick(put), a = (r.int(0, 359) * Math.PI) / 180; let d = 1;
      for (; d > 0; d -= 0.05) { o.x = to.x + Math.cos(a) * d; o.y = to.y + Math.sin(a) * d; if (1 - shown(o, put) >= want) break; }
      const touch = 1 - shown(o, put), worst = Math.min(1 - touch, ...put.map(k => shown(k, [o, ...put.filter(z => z !== k)]))), score = touch > 0.02 ? Math.min(1, worst / least) : 0;
      if (!best || score > best.score) best = { score, x: o.x, y: o.y };
    }
    o.x = best.x; o.y = best.y; put.push(o);
  }
  // se encuadra la mancha completa
  const xs = put.flatMap(o => o.pts.map(p => p[0] + o.x)), ys = put.flatMap(o => o.pts.map(p => p[1] + o.y)), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), z = Math.min(72, 88 / Math.max(x1 - x0, y1 - y0)), at = (v, lo, hi) => Math.round((50 + (v - (lo + hi) / 2) * z) * 10) / 10;
  return { size: Math.round(z * 10) / 10, parts: put.map(o => [o.key, at(o.x, x0, x1), at(o.y, y0, y1), o.deg]), least: Math.min(...put.map(o => shown(o, put.filter(k => k !== o)))) };
}
export function shadowQuestions(r, level, rec = fresh) {
  const [k, n, spin, cross, least] = MIX[level - 1], keys = byAge(r.shuffle(ITEMS), rec);
  return keys.slice(0, LEN).map(it => {
    const used = [it], near = o => used.some(u => u === o || alike(u.key, o.key));
    for (const o of r.shuffle(ITEMS)) if (used.length < k && !near(o)) used.push(o);
    // Arriba, los que no están se parecen más: son del mismo grupo que alguno de la sombra
    const kin = o => used.some(u => u.group === o.group), rest = r.shuffle(ITEMS.filter(o => !near(o))).sort((a, b) => (level < 4 ? 1 : level > 6 ? -1 : 0) * (kin(a) - kin(b)));
    let mix; for (let t = 0; t < 6 && !(mix?.least >= least); t++) { const m = pile(r, r.shuffle(used).map(o => o.key), spin, cross, least); if (!mix || m.least > mix.least) mix = m; }
    const { parts, size } = mix;
    const names = parts.map(p => the(BY[p[0]]));
    return { kind: 'shadow', mode: 'mix', diff: level < 4 ? 1 : level < 7 ? 2 : 3, q: `¿Qué ${k} objetos forman esta sombra?`, key: it.key, parts, size,
      answer: parts.map(p => p[0]), options: r.shuffle([...used, ...rest.slice(0, n - k)]).map(o => o.key), told: 'Eran', told2: `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` };
  });
}

/* ---------- series ---------- */
const FORMS = ['bola', 'cubo', 'cono', 'estrella', 'corazon', 'aro'], TINTS = ['rojo', 'azul', 'amarillo', 'verde', 'morado'];
/* Con dibujos: un patrón de letras que se repite; 'f2c3' = la forma cambia cada 2 y el color cada 3, por separado; 'crece' = A B AA B AAA B; 'estira' = A B A BB A BBB */
const PATTERNS = [['ABC', 'AAB', 'ABB'], ['AABB', 'ABCB', 'ABAC'], ['ABBA', 'AABC', 'f2c3', 'crece'], ['f2c3', 'f3c2', 'crece', 'ABCD'], ['f3c2', 'f2c3', 'estira', 'ABBC'], ['f3c2', 'f2c3', 'crece', 'AABAB'], ['f3c2', 'f2c3', 'estira', 'ABCAC'], ['f3c4', 'f3c2', 'crece', 'AABCB'], ['f4c3', 'f3c4', 'f3c2', 'estira', 'ABACB'], ['f4c3', 'f3c4', 'f2c5', 'f5c2', 'ABBAC']];
const cyc = (a, n) => Array.from({ length: n }, (_, i) => a[i % a.length]);
const grown = [...'ABAABAAAB'], stretched = [...'ABABBABBB'];
/* Con números: cada regla da la serie y, para quien falle, en qué consistía */
const signed = v => (v < 0 ? `restar ${-v}` : `sumar ${v}`), low = st => Math.max(0, -Math.min(0, ...st.map((_, i) => st.slice(0, i + 1).reduce((a, b) => a + b, 0))));
const adds = (...st) => r => { // sumas que se turnan
  const n = st.length === 1 ? 5 : st.length === 2 ? 7 : 8, all = cyc(st, n - 1), s = [r.int(1, 20) + low(all)]; for (const v of all) s.push(s.at(-1) + v); return [s, st.map(signed).join(', luego ').replace(/^./, c => c.toUpperCase())];
};
const times = (m, p = 0) => r => { const s = [r.int(p < 0 ? 2 : 1, m > 2 ? 3 : 5)]; while (s.length < (m > 2 ? 5 : 6)) s.push(s.at(-1) * m + p); return [s, `Multiplicar por ${m}${p ? ` y ${signed(p)}` : ''}`]; };
const half = r => { const s = [r.pick([1, 2, 3, 4, 5]) * 32]; while (s.length < 6) s.push(s.at(-1) / 2); return [s, 'Cada vez, la mitad']; };
const grow = (from, by) => r => { const s = [r.int(1, 15)]; for (let i = 0; i < 5; i++) s.push(s.at(-1) + from + i * by); return [s, `Se suma ${from}, ${from + by}, ${from + 2 * by} y así`]; };
const shrink = r => { const s = [r.int(30, 60)]; for (let i = 0; i < 6; i++) s.push(s.at(-1) - 7 + i); return [s, 'Se resta 7, 6, 5 y así']; };
const twin = (x, y) => r => { let a = r.int(1, 9) + low(cyc([x], 3)), b = r.int(20, 50); const s = []; for (let i = 0; i < 4; i++, a += x, b += y) s.push(a, b); return [s, `Son dos series turnadas: una va ${x > 0 ? '+' : '−'}${Math.abs(x)} y la otra ${y > 0 ? '+' : '−'}${Math.abs(y)}`]; };
const both = (m, p) => r => { const s = [p < -1 ? r.int(4, 7) : r.int(2, 5)]; while (s.length < 7) s.push(s.length % 2 ? s.at(-1) * m : s.at(-1) + p); return [s, `Multiplicar por ${m} y luego ${signed(p)}`]; };
const sum2 = r => { const s = [r.int(1, 5), r.int(2, 8)]; while (s.length < 7) s.push(s.at(-1) + s.at(-2)); return [s, 'Cada número es la suma de los dos anteriores']; };
const square = r => { const a = r.int(1, 5); return [Array.from({ length: 6 }, (_, i) => (a + i) ** 2), 'Cada número por sí mismo: 2 × 2, 3 × 3, 4 × 4…']; };
const RULES = [[adds(1), adds(2)], [adds(2), adds(-1), adds(5), adds(10)], [adds(3), adds(-2), adds(1, 2), adds(10)], [adds(1, 2), adds(2, -1), adds(-3), times(2), adds(4)], [adds(2, 3), adds(5, -1), grow(1, 1), times(2), twin(1, 1)], [adds(3, -1), adds(10, -2), grow(1, 1), twin(1, -1), twin(2, 1), half],
  [twin(2, -1), adds(-2, 5), grow(2, 2), times(3), half, shrink], [twin(3, -2), sum2, times(2, 1), adds(1, 2, 3), shrink, both(2, 1)], [sum2, square, twin(5, -3), times(2, -1), both(2, -1), adds(4, -1, 2), grow(3, 2)], [square, sum2, times(3, -1), both(2, -3), twin(7, -4), adds(6, -4, 3), times(2, 3), grow(1, 3)]];
export function seriesQuestions(r, level, rec = fresh) {
  const seen = new Set(), turn = r.shuffle(PATTERNS[level - 1]), rule = r.shuffle(RULES[level - 1]); let tries = 0;
  return Array.from({ length: LEN }, (_, i) => {
    for (;;) {
      const type = i % 2 ? 'num' : 'forma', late = tries ? r.int(0, 9) : 0; let seq, options, why = '', pool;
      if (type === 'num') [seq, why] = rule[((i >> 1) + late) % rule.length](r);
      else {
        const pat = turn[((i >> 1) + late) % turn.length], f = r.shuffle(FORMS), c = r.shuffle(TINTS), two = /^f(\d)c(\d)$/.exec(pat);
        if (two) {
          const F = f.slice(0, +two[1]), C = c.slice(0, +two[2]), len = Math.max(8, 2 * Math.max(F.length, C.length) + 1); seq = Array.from({ length: len }, (_, j) => `pieza-${F[j % F.length]}-${C[j % C.length]}`);
          why = 'La forma y el color siguen cada uno su orden'; pool = F.flatMap(a => C.map(b => `pieza-${a}-${b}`));
        } else {
          const ab = pat === 'crece' ? grown : pat === 'estira' ? stretched : cyc(pat, pat.length > 3 ? pat.length * 2 : 6), u = [...new Set(ab)], same = level > 3 ? r.int(0, 3) : 3; // a veces solo cambia el color o la forma
          const set = Object.fromEntries(u.map((l, j) => [l, `pieza-${f[same === 0 ? 0 : j]}-${c[same === 1 ? 0 : j]}`])); seq = ab.map(l => set[l]);
          why = ab === grown || ab === stretched ? 'Cada vez hay uno más' : 'Se repite el mismo grupo'; pool = [...u.map(l => set[l]), ...r.shuffle(u.flatMap((_, a) => u.map((_, b) => `pieza-${f[a]}-${c[b]}`))), ...r.shuffle(FORMS.map(x => `pieza-${x}-${c[0]}`))];
        }
      }
      const at = level < 5 ? seq.length - 1 : r.int(seq.length - 3, seq.length - 1), answer = String(seq[at]), k = level < 3 ? 3 : 4;
      if (type === 'num') {
        const v = seq[at], d = Math.abs(v - seq[at - 1]); options = nearby(r, v, 4, v > 20 ? [1, -1, 2, -2, 10, -10, d || 5, -d || -5] : [1, -1, 2, -2, 3, d || 4]);
      } else { // primero, los que comparten forma o color con la respuesta
        const [, af, ac] = answer.split('-'), kin = x => (x.includes(`-${af}-`) || x.endsWith('-' + ac) ? 0 : 1), rest = [...new Set(pool)].filter(x => x !== answer);
        options = r.shuffle([answer, ...(/^La forma/.test(why) ? r.shuffle(rest).sort((a, b) => kin(a) - kin(b)) : rest).slice(0, k - 1)]);
      }
      const id = seq.join() + at; if (seen.has(id) || (rec(id) && tries++ < 300)) { tries++; continue; } seen.add(id);
      return { kind: 'series', id, mode: 'choice', type, diff: level < 4 ? 1 : level < 8 ? 2 : 3, q: at === seq.length - 1 ? '¿Qué sigue?' : '¿Qué falta?', seq: seq.map(String), at, answer, options, why, told: type === 'num' ? 'Era el' : 'Era esta' };
    }
  });
}

/* ---------- memoria ---------- */
// [parejas, puntos, segundos]
const MEM = [[3, 60, 60], [4, 80, 75], [4, 100, 55], [6, 130, 110], [6, 170, 95], [6, 190, 80], [8, 240, 130], [8, 290, 110], [10, 350, 180], [10, 420, 150]];
export const memoryLevel = lv => { const [pairs, points, secs] = MEM[Math.min(lv, 10) - 1]; return { level: lv, pairs, points, secs }; };
export function makeMemory({ pairs, level }, r) {
  const its = r.shuffle(ITEMS.filter(i => i.word.length <= 8 && (level > 3 || i.tier < 3))).slice(0, pairs);
  return r.shuffle(its.flatMap(i => [{ key: i.key, word: i.word }, { key: i.key, word: i.word }]));
}
/** ¿Este fallo cuesta una oportunidad? Solo si se podía evitar: la segunda carta, o la pareja de la primera, ya se había volteado antes. */
export const memoryCosts = (deck, seen, x, y) => seen.has(y) || deck.some((c, i) => i !== x && c.key === deck[x].key && seen.has(i));
/** Equivocarse es parte del juego: solo restan los fallos a partir de la mitad de las parejas. */
export const memoryScore = (cfg, misses) => Math.round(cfg.points * Math.max(0.4, 1 - Math.max(0, misses - cfg.pairs / 2) * 0.05));
export const memoryStars = (cfg, misses) => (misses <= cfg.pairs ? 3 : misses <= cfg.pairs * 2 ? 2 : 1);

export function kidSeconds(q, level) {
  const k = level - 1;
  if (q.kind === 'count') return Math.round(16 - k * 0.4); // sin contar los segundos de mirar (q.look)
  if (q.kind === 'shadow') return Math.round(30 + q.parts.length * 4 - k);
  return Math.round(38 - k * 0.8);
}
