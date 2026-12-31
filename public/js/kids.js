// Juegos para niños de 5 a 10 años, sin DOM: vocabulario con dibujo y generadores de preguntas.
// Cada generador recibe el azar con semilla (rng de core.js) y el nivel, de 1 a 10.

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
function nearby(r, n, k, steps = [1, -1, 2, -2, 3, -3]) {
  const o = new Set([n]);
  for (const s of [...r.shuffle(steps), 4, 5, 6, 7]) if (o.size < k && n + s >= 0) o.add(n + s);
  return r.shuffle([...o]).map(String);
}

/* ---------- contar ---------- */
export function countQuestions(r, level) {
  const k = level - 1, min = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15][k], max = [5, 6, 8, 10, 12, 14, 16, 20, 24, 28][k];
  const keys = r.shuffle(ITEMS.filter(i => i.count)); let prev = 0;
  return Array.from({ length: LEN }, (_, i) => {
    let n; do n = r.int(min, max); while (n === prev); prev = n;
    const a = keys[i * 2], b = keys[i * 2 + 1];
    // Desde el nivel 3 hay otro objeto que despista; desde el 6, a veces se cuentan todos
    const type = level < 3 ? 'solo' : level < 6 ? ['solo', 'otros'][i % 2] : ['otros', 'todos', 'solo'][i % 3];
    const extra = type === 'solo' ? 0 : type === 'todos' ? r.int(1, n - 1) : r.int(2, Math.max(2, Math.ceil(n / 2)));
    const list = [...Array(type === 'todos' ? n - extra : n).fill(a.key), ...Array(extra).fill(b.key)];
    const cols = Math.max(2, Math.ceil(Math.sqrt(list.length * 1.1))), cells = Math.ceil((list.length * 1.12) / cols) * cols;
    const spots = r.shuffle([...list, ...Array(cells - list.length).fill('')]).map(key => (key ? [key, r.int(-9, 9), r.int(-9, 9), r.int(-14, 14)] : null));
    const q = type === 'todos' ? '¿Cuántos dibujos hay en total?' : `¿Cuánt${a.g === 'f' ? 'as' : 'os'} ${a.plural} hay?`;
    return { kind: 'count', mode: 'choice', type, diff: level < 4 ? 1 : level < 8 ? 2 : 3, q, spots, cols, answer: String(n), options: nearby(r, n, 4), told: 'Hay' };
  });
}

/* ---------- sombras ---------- */
const ALIKE = [['avatar:gato', 'avatar:zorro'], ['luna', 'queso'], ['avatar:dino', 'avatar:gato'], ['vela', 'faro'], ['pluma', 'pencil'], ['trofeo:corona', 'castillo'], ['hoja', 'arbol'], ['globe', 'balon'], ['globe', 'sol'], ['globe', 'trofeo:planeta'], ['antorcha', 'vela'], ['antorcha', 'faro'], ['antorcha', 'helado'], ['flauta', 'pencil'], ['flauta', 'pluma'], ['gota', 'globo'], ['trofeo:planeta', 'balon']]; // siluetas parecidas
const alike = (a, b) => ALIKE.some(p => p.includes(a) && p.includes(b));
export function shadowQuestions(r, level, rec = fresh) {
  const k = level < 4 ? 3 : level < 7 ? 4 : 6, keys = byAge(r.shuffle(ITEMS), rec);
  return keys.slice(0, LEN).map((it, i) => {
    const rest = r.shuffle(ITEMS.filter(o => o !== it && !alike(o.key, it.key)));
    // Al principio las otras opciones son de otros grupos; luego, del mismo
    const other = rest.sort((a, b) => (level < 4 ? 1 : -1) * ((a.group === it.group) - (b.group === it.group)));
    const mode = i % 2 ? 'inverse' : 'shadow';
    return { kind: 'shadow', mode, diff: level < 4 ? 1 : level < 7 ? 2 : 3, q: mode === 'shadow' ? '¿De quién es esta sombra?' : '¿Cuál es su sombra?', key: it.key, turn: level > 7 && mode === 'shadow' ? r.pick([90, 180, -90]) : 0,
      answer: it.key, options: r.shuffle([it, ...other.slice(0, k - 1)]).map(o => o.key), told: 'Es', told2: the(it) };
  });
}

/* ---------- series ---------- */
const FORMS = ['bola', 'cubo', 'cono', 'estrella', 'corazon', 'aro'], TINTS = ['rojo', 'azul', 'amarillo', 'verde', 'morado'];
const PATTERNS = [['AB'], ['AB', 'AAB'], ['ABC', 'AAB'], ['ABB', 'ABC'], ['AABB', 'ABC', 'ABCB'], ['ABBA', 'ABCB'], ['ABCD', 'ABBA'], ['AABC', 'ABCD'], ['ABCA', 'ABBC'], ['ABAC', 'ABCA', 'ABBC']];
// pasos de las series de números, por nivel (desde el 4): suma fija, varias sumas alternas, o 'x2' para doblar
const STEPS = { 4: [[1], [2]], 5: [[2], [5], [10]], 6: [[3], [5], [-1]], 7: [[10], [-2], [4]], 8: [[-3], [6], 'x2'], 9: [[2, 3], [-5], [7], 'x2'], 10: [[2, 5], [1, 2, 3, 4, 5, 6], [-7], [10, -1], 'x2'] };
export function seriesQuestions(r, level, rec = fresh) {
  const seen = new Set(); let tries = 0;
  return Array.from({ length: LEN }, (_, i) => {
    const diff = level < 4 ? 1 : level < 8 ? 2 : 3;
    for (;;) {
      let seq, options, type = level > 3 && i % 2 ? 'num' : 'forma';
      if (type === 'num') {
        const st = r.pick(STEPS[level]), down = st !== 'x2' && st.length === 1 && st[0] < 0;
        seq = [st === 'x2' ? r.int(1, 5) : down ? r.int(-st[0] * 5 + 1, -st[0] * 5 + 40) : r.int(1, level < 7 ? 20 : 40)];
        while (seq.length < (st.length > 1 && st !== 'x2' ? 6 : 5)) { const v = seq.at(-1); seq.push(st === 'x2' ? v * 2 : v + st[(seq.length - 1) % st.length]); }
      } else {
        const pat = r.pick(PATTERNS[level - 1]), u = [...new Set(pat)].length, f = r.shuffle(FORMS), c = r.shuffle(TINTS);
        // Más arriba solo cambia el color o la forma, que obliga a fijarse
        const same = level > 5 ? i % 4 : 3, sets = Object.fromEntries([...new Set(pat)].map((l, j) => [l, `pieza-${f[same === 0 ? 0 : j]}-${c[same === 2 ? 0 : j]}`]));
        const len = pat.length === 4 ? 8 : 6; seq = Array.from({ length: len }, (_, j) => sets[pat[j % pat.length]]);
        const pool = [...new Set(seq)]; const spare = r.shuffle(FORMS.flatMap(a => TINTS.map(b => `pieza-${a}-${b}`)).filter(x => !pool.includes(x) && (same === 0 ? x.includes(`-${f[0]}-`) : same === 2 ? x.endsWith('-' + c[0]) : true)));
        options = r.shuffle([...pool, ...spare.slice(0, Math.max(0, (level < 3 ? 3 : 4) - u))]);
      }
      const at = level < 6 ? seq.length - 1 : r.int(Math.max(2, seq.length - 3), seq.length - 1), answer = String(seq[at]);
      options ||= nearby(r, seq[at], 4, seq[at] > 20 ? [1, -1, 2, -2, 10, -10, 5, -5] : undefined);
      const id = seq.join() + at; if (seen.has(id) || (rec(id) && tries++ < 200)) continue; seen.add(id);
      return { kind: 'series', id, mode: 'choice', type, diff, q: at === seq.length - 1 ? '¿Qué sigue?' : '¿Qué falta?', seq: seq.map(String), at, answer, options, told: type === 'num' ? 'Era el' : 'Era esta' };
    }
  });
}

/* ---------- palabras ---------- */
const VOW = 'AEIOU', SOUND = { B: 'VDP', V: 'BFD', S: 'ZCN', Z: 'SCN', C: 'SKQ', G: 'JCQ', J: 'GHF', L: 'RYN', R: 'LRN', LL: 'Y', M: 'NBP', N: 'MÑL', Ñ: 'NMY', H: 'JFG', D: 'TBP', T: 'DPF', P: 'BTM', F: 'JPV', K: 'CQG', Q: 'CKG', Y: 'LJI', X: 'SCJ' };
export function wordQuestions(r, level, rec = fresh) {
  const kinds = level < 3 ? ['read', 'gap'] : level < 7 ? ['read', 'gap', 'spell'] : ['gap', 'spell'];
  const lo = level < 6 ? 1 : 2, hi = level < 3 ? 1 : level < 6 ? 2 : 3, pool = byAge(r.shuffle(ITEMS.filter(i => i.tier >= (level > 8 ? 3 : lo) && i.tier <= hi)), rec);
  const modes = r.shuffle(Array.from({ length: LEN }, (_, i) => kinds[i % kinds.length])), maxLen = level < 5 ? 5 : level < 8 ? 7 : 11;
  return modes.map(mode => {
    let j = mode === 'spell' ? pool.findIndex(i => i.word.length <= maxLen) : 0; if (j < 0) { j = 0; mode = 'gap'; }
    const it = pool.splice(j, 1)[0], W = it.word.toUpperCase(), base = { kind: 'words', mode, diff: it.tier, key: it.key, word: W, told: 'Es', told2: W };
    if (mode === 'read') {
      const len = o => Math.abs(o.word.length - it.word.length) * 2 + (o.group === it.group) * (level < 3 ? 3 : -3);
      const o = r.shuffle(ITEMS.filter(x => x !== it)).sort((a, b) => len(a) - len(b)).slice(0, level < 3 ? 2 : 3);
      return { ...base, q: '¿Qué palabra es?', answer: W, options: r.shuffle([it, ...o]).map(x => x.word.toUpperCase()) };
    }
    if (mode === 'spell') {
      let tiles; do tiles = r.shuffle([...W]); while (tiles.join('') === W);
      return { ...base, q: 'Ordena las letras', say: `Ordena las letras: ${it.word}`, tiles, answer: W };
    }
    const ok = [...W].map((c, i) => [c, i]).filter(([c]) => (level < 4 ? VOW : VOW + Object.keys(SOUND).join('')).includes(c)), [c, at] = r.pick(ok);
    const wrong = VOW.includes(c) ? r.shuffle([...VOW].filter(v => v !== c)) : [...new Set([...SOUND[c], ...r.shuffle([...'BCDFGLMNPRST'])])].filter(v => v !== c);
    return { ...base, q: '¿Qué letra falta?', say: `¿Qué letra falta en ${it.word}?`, at, answer: c, options: r.shuffle([c, ...wrong.slice(0, level < 4 ? 2 : 3)]) };
  });
}

/* ---------- memoria ---------- */
// [parejas, puntos, segundos, dibujo con palabra]
const MEM = [[3, 60, 60], [4, 80, 75], [4, 100, 55], [6, 130, 110], [6, 170, 120, 1], [6, 190, 80], [8, 240, 130], [8, 290, 150, 1], [10, 350, 180], [10, 420, 190, 1]];
export const memoryLevel = lv => { const [pairs, points, secs, words] = MEM[Math.min(lv, 10) - 1]; return { level: lv, pairs, points, secs, words: !!words }; };
export function makeMemory({ pairs, words, level }, r) {
  const its = r.shuffle(ITEMS.filter(i => i.word.length <= 8 && (level > 3 || i.tier < 3))).slice(0, pairs);
  return r.shuffle(its.flatMap(i => [{ key: i.key, word: i.word }, { key: i.key, word: i.word, text: words }]));
}
/** Equivocarse es parte del juego: solo restan los fallos a partir de la mitad de las parejas. */
export const memoryScore = (cfg, misses) => Math.round(cfg.points * Math.max(0.4, 1 - Math.max(0, misses - cfg.pairs / 2) * 0.05));
export const memoryStars = (cfg, misses) => (misses <= cfg.pairs ? 3 : misses <= cfg.pairs * 2 ? 2 : 1);

export function kidSeconds(q, level) {
  const k = level - 1;
  if (q.kind === 'count') return Math.round(18 + q.spots.filter(Boolean).length * 0.9 - k * 0.6);
  if (q.kind === 'words') return Math.round((q.mode === 'spell' ? 28 + q.answer.length * 2 : 26) - k * 0.8);
  return Math.round((q.kind === 'series' ? 32 : 26) - k);
}
