import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as c from '../public/js/core.js';
import { TRIVIA } from '../public/js/trivia.js';
import { ITEMS, memoryLevel, memoryScore, memoryStars, memoryCosts } from '../public/js/kids.js';
import { SHAPES } from '../public/js/siluetas.js';
import { HANG, plain, isLetter, hangPoints } from '../public/js/frases.js';
import { makeSquad, makeWorld, FOES, airStars, airPoints, GUN_TIME, GUN_TOP } from '../public/js/squad.js';
import { makeRoad, makeCop, LANES, speedAt, rateOf, lenOf, driveStars, MAX } from '../public/js/road.js';
import { COUNTRIES } from '../public/js/countries.js';
import * as B from '../public/js/board.js';
import { INVENTOS } from '../public/js/inventos.js';
import { EXPERTOS } from '../public/js/expertos.js';

test('niveles: empieza en 1 y los límites cuadran', () => {
  assert.equal(c.levelOf(0), 1); assert.equal(c.levelOf(499), 1); assert.equal(c.levelOf(500), 2);
  for (let n = 1; n < 60; n++) { assert.equal(c.levelOf(c.levelStart(n)), n); assert.equal(c.levelOf(c.levelStart(n + 1) - 1), n); }
});
test('más nivel da más puntos y menos tiempo, y cabe en el tope del servidor', () => {
  for (const m of ['swipe', 'choice', 'voice', 'write']) for (let l = 1; l < c.TOP; l++) assert.ok(c.pointsFor(l, m) < c.pointsFor(l + 1, m));
  for (const mode of ['choice', 'voice']) assert.ok(c.secondsFor({ kind: 'flag', mode }, 10) < c.secondsFor({ kind: 'flag', mode }, 1));
  assert.ok(c.pointsFor(10, 'voice') * 10 <= 900);
  assert.deepEqual(c.ladder(1), Array(10).fill(1)); assert.deepEqual(c.ladder(10), Array(10).fill(3));
});
test('cada ronda: reproducible, sin repetidos y con todos los tipos mezclados', () => {
  for (const g of ['flags', 'trivia', 'math']) for (let level = 1; level <= c.TOP; level++) for (let s = 0; s < 40; s++) {
    const a = c.makeRound(g, { level }, s), kinds = k => new Set(a.map(q => q[k])).size;
    assert.deepEqual(a, c.makeRound(g, { level }, s));
    assert.equal(a.length, 10);
    assert.equal(new Set(a.map(q => q.code || q.q)).size, 10);
    if (g === 'flags') assert.equal(kinds('mode'), 3);
    if (g === 'math') { assert.equal(kinds('mode'), 2); assert.equal(kinds('op'), 4); }
    if (g === 'trivia') assert.ok(kinds('cat') >= 4);
    for (const q of a) {
      if (q.options) { assert.ok(q.options.includes(q.answer)); assert.equal(new Set(q.options).size, q.options.length); }
      if (q.mode === 'swipe') assert.equal(q.shown === q.answer, q.truth);
      assert.ok(c.secondsFor(q, level) >= 8);
    }
  }
  assert.equal(c.makeRound('flags', { mode: 'choice', diff: 0, region: '' }, 'viejo').length, 10); // reto de la versión anterior
});
test('el resultado de cada operación es correcto y entero', () => {
  const r = c.rng('m');
  for (let i = 0; i < 4000; i++) {
    const p = c.mathProblem(r, 1 + (i % 3));
    assert.equal(eval(p.text.replaceAll('−', '-').replaceAll('×', '*').replaceAll('÷', '/')), p.answer);
    assert.ok(Number.isInteger(p.answer) && p.answer >= 0, p.text);
  }
});
test('trivia bien formada', () => {
  assert.equal(TRIVIA.length, 360); for (const d of [1, 2, 3]) assert.equal(TRIVIA.filter(q => q.diff === d).length, 120);
  assert.equal(new Set(TRIVIA.map(q => q.q)).size, TRIVIA.length);
  for (const q of TRIVIA) assert.equal(new Set(q.options).size, 4, q.q);
});
test('las rondas no repiten preguntas hasta agotar las del nivel', () => {
  for (const [g, rounds] of [['trivia', 12], ['flags', 4], ['shadow', 6], ['words', 2], ['math', 12], ['series', 4]]) for (const level of [1, 4]) {
    const seen = []; for (let s = 0; s < rounds; s++) { const ids = c.makeRound(g, { level }, 'r' + s, seen).map(c.questionId); if (level === 1 || g !== 'flags') for (const id of ids) assert.ok(id && !seen.includes(id), `${g} nivel ${level}, ronda ${s + 1}: ${id}`); seen.push(...ids); }
  }
});
test('la versión instalada guarda todos los archivos de la app', () => {
  const sw = readFileSync('public/sw.js', 'utf8');
  for (const f of readdirSync('public/js')) assert.ok(sw.includes(`'${f.slice(0, -3)}'`), f);
  for (const f of readdirSync('public/vendor')) assert.ok(sw.includes(`'vendor/${f}'`), f);
});
test('voz: reconoce cada país por su nombre y no confunde parecidos', () => {
  for (const k of COUNTRIES) assert.ok(c.saidCountry([k.name], k.code), k.name);
  for (const [t, code, ok] of [['es la bandera de japón', 'JP', true], ['guinea ecuatorial', 'GN', false], ['guinea ecuatorial', 'GQ', true], ['niger', 'NG', false],
    ['irán', 'IQ', false], ['austria', 'AU', false], ['holanda', 'NL', true], ['kazajstan', 'KZ', true], ['corea del norte', 'KR', false], ['sudán del sur', 'SD', false],
    ['bolibia', 'BO', true], ['ungria', 'HU', true], ['méjico', 'MX', true], ['suesia', 'SE', true], ['cuait', 'KW', true], ['nueva celanda', 'NZ', true], ['creo que es cuba', 'CU', true], ['nigeria', 'NE', false], ['uruguay', 'PY', false], ['zambia', 'GM', false], ['islandia', 'IE', false], ['eslovaquia', 'SI', false], ['mesa verde', 'PE', false],
    ['república dominicana', 'DM', false], ['', 'ES', false], ['no lo sé', 'ES', false], ['eslovenia', 'SK', false]])
    assert.equal(c.saidCountry([t], code), ok, `${t} / ${code}`);
});
test('voz: con la frase a medias solo vale el nombre completo', () => {
  assert.ok(c.saidCountry(['es la bandera de cuba'], 'CU', true)); assert.ok(!c.saidCountry(['austra'], 'AT', true)); assert.ok(!c.saidCountry(['eslove'], 'SI', true));
  for (const k of ['NE', 'GN', 'KR', 'SD']) assert.ok(c.hasLonger(k), k); // Níger y Nigeria, Guinea y Guinea Ecuatorial...
  assert.ok(!c.hasLonger('CU'));
});
test('juegos infantiles: reproducibles, sin repetir y con una sola respuesta', () => {
  for (const g of ['count', 'shadow', 'series']) for (let level = 1; level <= c.TOP; level++) for (let s = 0; s < (g === 'shadow' ? 10 : 40); s++) {
    const a = c.makeRound(g, { level }, s); assert.equal(a.length, 10); assert.deepEqual(a, c.makeRound(g, { level }, s));
    if (g === 'shadow') assert.equal(new Set(a.map(q => q.key)).size, 10, g);
    for (const q of a) {
      assert.ok(c.secondsFor(q, level) >= 12);
      if (q.options) { assert.ok([q.answer].flat().every(x => q.options.includes(x))); assert.equal(new Set(q.options).size, q.options.length); assert.ok(q.options.length >= 3); }
      if (g === 'count') { const n = q.spots.filter(Boolean).map(x => x[0]); assert.equal(n.filter(x => x === q.ask).length, +q.answer); assert.ok(new Set(n).size > 1 && q.look >= 4 && q.look <= 12); assert.ok(!q.options.includes('0')); }
      if (g === 'shadow') { assert.equal(new Set(q.answer).size, q.parts.length); assert.ok(q.parts.length >= 2 && q.options.length >= q.parts.length + 2); assert.ok(q.parts.every(p => p[1] > 0 && p[1] < 100 && p[2] > 0 && p[2] < 100) && q.size > 25); }
      if (g === 'series') {
        assert.equal(q.seq[q.at], q.answer); assert.ok(q.why); if (q.type === 'num') assert.ok(q.seq.every(v => Number.isInteger(+v) && +v >= 0 && +v < 1000), q.seq.join());
        else { const per = a => [1, 2, 3, 4, 5].find(p => a.every((v, i) => i < p || v === a[i - p])), part = k => per(q.seq.map(v => v.split('-')[k])); assert.ok(/uno más/.test(q.why) ? q.seq.length === 9 : part(1) * 2 <= q.seq.length && part(2) * 2 <= q.seq.length, q.seq.join()); }
      }
    }
  }
});
test('sombras: cada dibujo tiene su silueta', () => { for (const i of ITEMS) assert.match(SHAPES[i.key] || '', /^[0-9a-f]{144}$/, i.key); });
test('parejas: cada dibujo sale dos veces y los puntos crecen', () => {
  let prev = 0;
  for (let lv = 1; lv <= c.TOP; lv++) {
    const m = memoryLevel(lv), d = c.memoryDeck(m, 'x'); assert.ok(m.points > prev && m.points <= 900 && m.pairs <= 10); prev = m.points;
    assert.equal(d.length, m.pairs * 2); assert.deepEqual(d, c.memoryDeck(m, 'x'));
    for (const x of d) assert.equal(d.filter(y => y.key === x.key).length, 2);
    assert.ok(d.every(x => !x.text), 'solo dibujos');
    assert.equal(memoryScore(m, 0), m.points); assert.ok(memoryScore(m, 99) > 0); assert.equal(memoryStars(m, 0), 3);
  }
});
test('sudoku: solución única en todos los niveles y dificultad creciente', () => {
  let prev = 0;
  for (let lv = 1; lv <= c.TOP; lv++) {
    const L = c.sudokuLevel(lv);
    assert.ok(L.points > prev); prev = L.points;
    for (let s = 0; s < 4; s++) {
      const t = performance.now(), g = c.makeSudoku(L, s), ms = performance.now() - t;
      assert.equal(c.countSolutions(g.puzzle, L.size), 1);
      assert.ok(g.puzzle.filter(Boolean).length <= L.clues + 3, `nivel ${lv}: ${g.puzzle.filter(Boolean).length} pistas`);
      assert.ok(ms < 1500, `nivel ${lv}: ${ms | 0} ms`);
    }
  }
  assert.equal(c.sudokuLevel(99).size, 9);
});
test('versus: gana quien más puntos y, a igualdad, menos tiempo', () => {
  assert.ok(c.compareResults({ score: 10, ms: 9 }, { score: 5, ms: 1 }) > 0);
  assert.ok(c.compareResults({ score: 10, ms: 1 }, { score: 10, ms: 9 }) > 0);
});

test('Volantazo: misma carretera para la misma semilla, siempre con un carril libre alcanzable y cada vez más rápido', () => {
  assert.ok(speedAt(0) === 25 && speedAt(500) > speedAt(100) && speedAt(1e6) > 900, 'sin tope de velocidad');
  assert.ok(rateOf('car', 3) < 1 && rateOf('car', 0) > 1 && rateOf('gas', 0) === 1);
  for (let s = 0; s < 60; s++) {
    const a = makeRoad(s), b = makeRoad(s); let prev = null; const seen = [];
    for (let i = 0; i < 160; i++) {
      const f = a.row(); assert.deepEqual(f, b.row()); assert.ok(f.open.length >= 1);
      assert.ok(f.items.filter(o => o.kind === 'gas').length <= 1, 'los botes no salen juntos'); assert.equal(new Set(f.items.map(o => o.lane)).size, f.items.length);
      for (const o of f.items) { if (o.kind !== 'gas') assert.ok(!f.open.includes(o.lane)); else assert.ok(f.open.includes(o.lane)); if (o.kind === 'car') assert.ok(lenOf(o.type) > 4); }
      if (prev) {
        assert.ok(f.open.some(l => prev.open.some(p => Math.abs(l - p) <= 2)));
        assert.ok(f.d - prev.d >= 27);
        const time = (f.d - prev.d - 18.5) / speedAt(f.d); assert.ok(time > 0.4, `da tiempo a cambiar de carril: ${time.toFixed(2)} s`);
      }
      prev = f; seen.push(...f.items);
    }
    for (const k of ['gas', 'oil', 'hole', 'fence', 'car']) assert.ok(seen.some(o => o.kind === k), k);
    for (const f of seen.filter(o => o.kind === 'fence')) for (const c of seen) if (c.kind === 'car' && c.lane === f.lane) { const x = (f.d - c.k * c.d) / (1 - c.k), z = f.d - x; assert.ok(z < -14 || z > 149, 'ningún coche atraviesa una barricada'); }
  }
  assert.deepEqual([0, 40, 90, 160, MAX].map(driveStars), [0, 1, 2, 3, 3]);
});

test('Volantazo: el policía persigue, avisa antes de embestir y se puede esquivar o recibir el golpe', () => {
  const drive = dodge => { const c = makeCop('a'), seen = []; let x = LANES[2], t = 0, aim = 0, s = 0, target = x; for (; t < 60; t += 1 / 60) { s += 30 / 60; if (dodge && aim && t > aim + 0.3) { target = c.lane === 3 ? LANES[2] : LANES[c.lane + 1]; aim = 0; } x += (target - x) * 0.2; const e = c.step(1 / 60, { s, v: 30, x, things: [], safe: 0 }); if (e) seen.push([e, t]); if (e === 'aim') aim = t; } return seen; };
  const hit = drive(false), miss = drive(true), at = (l, k) => l.find(e => e[0] === k)?.[1];
  assert.equal(hit[0][0], 'in'); assert.ok(at(hit, 'hit') - at(hit, 'aim') > 0.7, 'da tiempo a reaccionar'); assert.ok(!at(miss, 'hit') && at(miss, 'miss') && at(miss, 'out'));
  const c = makeCop('b'); let e, s = 0; for (let i = 0; i < 9000 && e !== 'wreck'; i++) { s += 0.5; e = c.step(1 / 60, { s, v: 30, x: LANES[1], things: c.on && c.z < 12 ? [{ kind: 'fence', k: 1, lane: c.lane, d: s - c.z }] : [], safe: 1 }); } assert.equal(e, 'wreck'); assert.ok(!c.on);
});
test('ahorcado: respuestas válidas, sin repetir, palabras primero y frases después', () => {
  assert.equal(HANG.length, c.TOP); const all = new Set();
  HANG.forEach((l, i) => { assert.ok(l.length >= 30, `nivel ${i + 1}: ${l.length}`); for (const o of l) { assert.ok(!all.has(o.text) || i > 0 && i < 5, o.text); all.add(o.text); assert.ok(o.hint && [...o.text].every(x => isLetter(x) || /[ ,]/.test(x)), o.text); assert.ok(o.text.split(' ').every(w => w.length <= 14), o.text); assert.equal(i < 5, !o.text.includes(' '), o.text); } assert.equal(new Set(l.map(o => o.text)).size, l.length); });
  assert.equal(plain('pingüino ñandú'), 'PINGUINO ÑANDU');
  for (let level = 1; level <= c.TOP; level++) { const a = c.makeRound('words', { level }, 7); assert.equal(a.length, 5); assert.deepEqual(a, c.makeRound('words', { level }, 7)); let seen = []; const rounds = Math.floor(HANG[level - 1].length / 5); for (let k = 0; k < rounds; k++) seen.push(...c.makeRound('words', { level }, k, seen).map(q => q.id)); assert.equal(new Set(seen).size, seen.length); assert.ok(hangPoints(c.pointsFor(level), 0) * 5 <= 900 && hangPoints(c.pointsFor(level), 6) > 0); for (const q of a) assert.ok(c.secondsFor(q, level) >= 40); }
});
test('Escuadrón: mismas oleadas para la misma semilla y cada vez más enemigos', () => {
  const a = makeSquad('x'), b = makeSquad('x'), l = a.until(240); assert.deepEqual(l, b.until(240)); const per = [0, 60, 120, 180].map(t => l.filter(o => o.t >= t && o.t < t + 60).reduce((s, o) => s + FOES[o.type].cost, 0)); assert.ok(per.every((v, i) => !i || v > per[i - 1]), per.join());
  for (const k in FOES) { const f = l.filter(o => o.type === k); assert.ok(f.length, k); assert.ok(f[0].t >= FOES[k].from); } assert.ok(l.every(o => Math.abs(o.x) <= 1.2));
  const B = { x: 9.5, top: -19, bot: 19 }, run = () => { const w = makeWorld('y', B); let i = 0; while (!w.over && w.t < 300) w.tick(1 / 60, { x: Math.sin(i++ / 70) * 7, z: 12 }); return w; }, w = run();
  assert.ok(w.over && w.kills > 5 && w.lives === 0); assert.equal(run().t, w.t); assert.deepEqual([0, 30, 75, 150].map(airStars), [0, 1, 2, 3]);
  assert.deepEqual([0, 1.9, 2, 61, 1e6].map(airPoints), [0, 0, 1, 30, 1000]);
  const g = makeWorld('z', B), tick = s => { for (let i = 0; i < s * 60; i++) { g.safe = 9; g.items = []; g.tick(1 / 60, null); } }; g.gun = GUN_TOP; g.boost = GUN_TIME; tick(GUN_TIME - 0.5); assert.equal(g.gun, GUN_TOP); tick(1); assert.equal(g.gun, GUN_TOP - 1); tick(GUN_TIME * GUN_TOP); assert.equal(g.gun, 1);
  const p = makeWorld('i', B); p.safe = 9; p.items = [{ kind: 'escudo', id: 0, x: p.x + 3, z: p.z - 3 }]; for (let i = 0; i < 60; i++) p.tick(1 / 60, null); assert.equal(p.items[0].x, p.x + 3, 'los premios caen rectos, no siguen al avión');
  const d = Array.from({ length: 40 }, (_, i) => makeSquad(i).until(180)).flat().filter(o => o.drop), many = k => d.filter(o => o.drop === k).length; assert.ok(many('vida') > 0 && many('vida') < many('escudo') && many('escudo') < many('mejora'));
});

test('parejas: solo cuesta una oportunidad el fallo que se podía evitar', () => {
  const d = ['a', 'b', 'a', 'b', 'c', 'c'].map(key => ({ key }));
  assert.ok(!memoryCosts(d, new Set(), 0, 1), 'dos cartas nuevas'); assert.ok(!memoryCosts(d, new Set([0]), 0, 1), 'la primera repetida y la segunda nueva');
  assert.ok(memoryCosts(d, new Set([1]), 0, 1), 'segunda ya vista'); assert.ok(memoryCosts(d, new Set([2]), 0, 1), 'su pareja ya se había visto');
  for (let lv = 1; lv <= c.TOP; lv++) { // con buena memoria nunca se pierde
    const deck = c.memoryDeck(memoryLevel(lv), 'm' + lv), seen = new Set(), ok = new Set(), twin = i => deck.findIndex((k, j) => j !== i && k.key === deck[i].key);
    while (ok.size < deck.length) { const known = [...seen].find(i => !ok.has(i) && seen.has(twin(i))), x = known ?? deck.findIndex((_, i) => !seen.has(i)), y = seen.has(twin(x)) ? twin(x) : deck.findIndex((_, i) => i !== x && !seen.has(i)); if (y === twin(x)) ok.add(x).add(y); else assert.ok(!memoryCosts(deck, seen, x, y)); seen.add(x).add(y); }
  }
});

test('Sabelotodo: el tablero usa los 8 temas y las señales llevan a una pregunta', () => {
  assert.equal(B.makeTrack().over.length, 3); assert.equal(B.makeTrack('otro').L, B.makeTrack().L);
  for (const [len, [, n]] of Object.entries(B.LENGTHS)) assert.ok(n && B.mapsFor(len).length === 3);
  for (const [len, [, n]] of Object.entries(B.LENGTHS)) for (const map of B.mapsFor(len)) {
    const track = B.makeTrack(map);
    const sq = B.makeSquares(n), at = B.places(track, n); assert.equal(sq.length, n + 2); assert.equal(at.length, n + 2);
    assert.equal(new Set(sq.filter(q => q.cat).map(q => q.cat)).size, 8);
    sq.forEach((q, i) => { if (q.n) assert.equal(sq[q.type === 'go' ? i + q.n : i - q.n].type, 'ask'); });
    at.forEach((p, i) => { if (i) assert.ok(p.s > at[i - 1].s); if (i && i <= n) assert.ok(p.b - p.a > 1.6 && track.under.every(u => p.b <= u - 1.7 || p.a >= u + 1.7), 'ninguna casilla bajo un puente'); });
  }
});
test('Sabelotodo: acertar conserva el avance, fallar lo devuelve y la meta se gana respondiendo', () => {
  const sq = B.makeSquares(24), G = B.makeGame([{ avatar: 'gato' }, { avatar: 'gato' }, { avatar: 'zorro' }], 'corta'), go = (d, ok) => { const m = B.move(G, sq, d); return B.close(G, m, ok); };
  assert.deepEqual(G.players.map(B.skin), ['avatar:gato', 'avatar:gato:1', 'avatar:zorro']);
  go(3, true); assert.equal(G.players[0].pos, 3); assert.equal(G.turn, 1); go(2, false); assert.equal(G.players[1].pos, 0); assert.equal(G.turn, 2);
  go(6, true); assert.equal(G.turn, 0, 'sacar 6 no da otra tirada'); assert.equal(G.players[2].pos, 6); assert.equal(G.round, 2);
  G.players[0].pos = 0; const s = sq[4]; go(4, false); assert.equal(G.players[0].pos, 4 + s.n); // señal: mueve sin preguntar
  G.players[1].pos = 23; assert.ok(!go(6, false).won); assert.equal(G.players[1].pos, 23); G.turn = 1; assert.ok(go(6, true).won); assert.equal(G.turn, 1); assert.equal(B.standings(G)[0].pos, 25);
});
test('Sabelotodo: preguntas válidas en cada tema y nivel, y no se repiten hasta agotarlas', () => {
  assert.equal(INVENTOS.length, 36); assert.equal(new Set(INVENTOS.map(q => q.q)).size, 36);
  const r = c.rng('p'); for (const cat of Object.keys(B.THEMES)) for (const d of [1, 2, 3, 4, 5, 6]) { const seen = []; for (let i = 0; i < 12; i++) { const q = B.question(cat, d, seen, r); assert.equal(new Set(q.options).size, 4); assert.ok(q.options.includes(q.answer)); assert.ok(!seen.includes(q.key)); seen.push(q.key); } }
});
test('Sabelotodo: 12 preguntas de adultos por tema y nivel, sin repetir las de otros niveles, y solo salen los temas elegidos', () => {
  const all = [...TRIVIA, ...INVENTOS, ...EXPERTOS].map(q => c.norm(q.q)); assert.equal(new Set(all).size, all.length);
  for (const cat of Object.keys(B.THEMES)) for (const d of [4, 5, 6]) if (cat !== 'banderas' || d === 6) assert.equal(EXPERTOS.filter(q => q.cat === cat && q.diff === d).length, 12);
  assert.ok(EXPERTOS.every(q => q.options.length === 4 && new Set(q.options).size === 4 && q.options.every(o => o && o.length < 42)));
  for (const cats of [['arte'], ['deporte', 'ciencia']]) for (const n of [24, 54]) assert.deepEqual([...new Set(B.makeSquares(n, cats).filter(q => q.cat).map(q => q.cat))].sort(), [...cats].sort());
  assert.deepEqual(B.makeSquares(24), B.makeSquares(24, Object.keys(B.THEMES))); assert.equal(B.makeGame([], 'corta', []).cats.length, 8);
});
test('unir progreso: suma lo nuevo de cada dispositivo una sola vez y conserva lo mejor', async () => {
  const { join } = await import('../public/js/progress.js'), base = { points: 100, name: 'Ana', named: true, games: { math: { rounds: 2 } }, levels: { math: 3 }, stars: { math: { 1: 2 } }, days: { a: 100 }, weeks: { '2026-W01': 100 }, ach: { x: 5 }, shelf: ['cubo'] };
  const a = { ...base, points: 150, games: { math: { rounds: 3 } }, days: { a: 150 }, weeks: { '2026-W02': 50 }, name: 'Anita' }, b = { ...base, points: 130, games: { math: { rounds: 3 }, flags: { rounds: 1 } }, levels: { math: 5 }, stars: { math: { 1: 1, 2: 3 } }, ach: { x: 7, y: 9 } };
  const o = join(base, a, b); assert.deepEqual([o.points, o.games, o.levels.math, o.stars.math, o.days.a, o.name, o.ach, o.weeks], [180, { math: { rounds: 4 }, flags: { rounds: 1 } }, 5, { 1: 2, 2: 3 }, 150, 'Anita', { x: 5, y: 9 }, { '2026-W02': 50 }]);
  assert.equal(join(base, base, base).points, 100); assert.equal(join(null, { points: 40, name: 'B', named: true }, base).points, 140); assert.equal(join(null, { points: 40, name: 'B', named: true }, base).name, 'Ana');
});
test('avisos: el cifrado coincide con el ejemplo oficial (RFC 8291)', async () => {
  const { encrypt, b64, un64 } = await import('../push.js'), pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', u = un64(pub), P = { name: 'ECDH', namedCurve: 'P-256' };
  const pair = { privateKey: await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: b64(u.slice(1, 33)), y: b64(u.slice(33)), d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, P, true, ['deriveBits']), publicKey: await crypto.subtle.importKey('raw', u, P, true, []) };
  const out = await encrypt('When I grow up, I want to be a watermelon', { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, { pair, salt: un64('DGv6ra1nlYgDCS1FRnbzlw') });
  assert.equal(b64(out), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('Sabelotodo en retos: muestra las marcas antiguas y sanea la configuración', () => {
  const cfg = { length: 'corta' }; assert.equal(B.duelText(cfg, 28), 'Meta en 7 turnos'); assert.equal(B.duelText(cfg, 18), 'Casilla 18'); assert.equal(B.duelText(cfg, 0), 'Salida');
  assert.equal(B.duelName({ length: 'larga', map: 'playa', level: 9 }), 'Fácil, Vuelta al mundo');
});

test('dibujo sin tarjeta gráfica: tapa lo de atrás, recorta lo que pasa tras la cámara y deja transparente el fondo', async () => {
  const ctx = { createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }, { SoftRenderer } = await import('../public/js/soft.js'), T = await import('../public/vendor/three-2.js');
  const r = new SoftRenderer({ getContext: () => ctx }), scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, 0.5, 300), at = (x, y) => [...new Uint8Array(r.im.data.buffer, (y * 40 + x) * 4, 4)];
  const box = (c, z, s) => { const m = new T.Mesh(new T.BoxGeometry(s, s, s), new T.MeshBasicMaterial({ color: c })); m.position.z = z; scene.add(m); return m; };
  r.size(40, 40); box('#ff0000', -5, 1); box('#00ff00', -9, 3); r.render(scene, cam);
  assert.deepEqual(at(20, 20), [255, 0, 0, 255]); assert.deepEqual(at(14, 20), [0, 255, 0, 255]); assert.equal(at(0, 0)[3], 0);
  const floor = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshBasicMaterial({ color: '#0000ff' })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1; scene.add(floor); r.render(scene, cam);
  assert.deepEqual(at(2, 38), [0, 0, 255, 255]); assert.deepEqual(at(20, 20), [255, 0, 0, 255]);
  floor.material.color.set('#00ff00'); scene.fog = new T.Fog('#ff0000', 20, 60); r.render(scene, cam);
  assert.deepEqual(at(2, 38), [0, 255, 0, 255]); assert.deepEqual(at(2, 20), [255, 0, 0, 255]); assert.equal(at(2, 30)[2], 0);
});
test('sopa de letras: todas las palabras están, una sola vez, y no se repite tema', async () => {
  const P = await import('../public/js/palabras.js');
  for (let lv = 1; lv <= c.TOP; lv++) {
    const L = P.soupLevel(lv); assert.ok(L.points <= 900);
    for (let s = 0; s < 12; s++) {
      const g = P.makeSoup(lv, s); assert.ok(new Set(g.words.map(w => w.cells[1] - w.cells[0])).size >= Math.min(4, L.dirs.length)); assert.equal(g.words.length, L.words); assert.equal(g.grid.length, L.size ** 2); assert.ok(g.grid.every(x => /^[A-ZÑ]$/.test(x)));
      for (const w of g.words) { assert.equal(P.find(g.grid, g.size, w.word), 1, w.word); assert.equal(w.cells.map(i => g.grid[i]).join(''), w.word); assert.deepEqual(P.ray(g.size, w.cells[0], w.cells.at(-1)), w.cells); }
    }
    assert.deepEqual(P.makeSoup(lv, 'x'), P.makeSoup(lv, 'x')); const a = P.makeSoup(lv, 1).theme; assert.notEqual(P.makeSoup(lv, 1, [a]).theme, a);
  }
});
test('crucigrama: completo, conectado y sin letras pegadas que no sean palabra', async () => {
  const P = await import('../public/js/palabras.js'); const all = P.CROSS.flat(); assert.equal(new Set(all.map(w => w.word)).size, all.length); assert.equal(new Set(all.map(w => w.clue)).size, all.length);
  for (const w of all) { assert.match(w.word, /^[A-ZÑ]{3,12}$/); assert.ok(w.clue && !plain(w.clue).split(/[^A-ZÑ]+/).includes(w.word), w.text); }
  for (let lv = 1; lv <= c.TOP; lv++) for (let s = 0; s < 8; s++) {
    const L = P.crossLevel(lv), x = P.makeCross(lv, s), at = (a, b) => (a < 0 || b < 0 || a >= x.w || b >= x.h ? '' : x.cells[b * x.w + a]); assert.equal(x.words.length, L.words); assert.ok(x.w <= L.size && x.h <= L.size);
    const runs = []; for (let b = 0; b < x.h; b++) for (let a = 0; a < x.w; a++) for (const [dx, dy] of [[1, 0], [0, 1]]) if (at(a, b) && !at(a - dx, b - dy) && at(a + dx, b + dy)) { let t = ''; for (let i = 0; at(a + dx * i, b + dy * i); i++) t += at(a + dx * i, b + dy * i); runs.push(t); }
    assert.deepEqual(runs.sort(), x.words.map(w => w.word).sort());
    const seen = new Set([0]); for (let k = 0; k < x.words.length; k++) x.words.forEach((w, i) => { if ([...seen].some(j => x.words[j].cells.some(q => w.cells.includes(q)))) seen.add(i); }); assert.equal(seen.size, x.words.length);
  }
  assert.equal(P.lettersScore(100, 5, 10, 0, 0.1), 50); assert.equal(P.lettersScore(100, 10, 10, 50, 0.1), 40);
});

test('Golazo: los partidos terminan, el balón no sale del campo y ganar depende del nivel', async () => {
  const { makeMatch, soccerPoints, soccerStars, RIVALS, PEGS, W, L } = await import('../public/js/futbol.js');
  assert.equal(RIVALS.length, 10); assert.equal(PEGS.length, 10);
  for (const lv of [1, 5, 10]) for (const seed of ['a', 'b']) {
    const m = makeMatch(lv, seed); let end = false;
    for (let t = 0; t < 600 && !end; t += 1 / 60) { end = m.tick(1 / 60, { x: m.ball.x * 0.3, z: 9 }).some(e => e.e === 'end'); assert.ok(Math.abs(m.ball.x) <= W + 0.01 && Math.abs(m.ball.z) <= L + 1.01 && Number.isFinite(m.ball.vx)); assert.ok(m.cpu.z < 0 && m.me.z > 0); }
    assert.ok(end, `nivel ${lv} sin final`); assert.ok(m.t < 200);
  }
  assert.ok(soccerPoints(10, [5, 0]) <= 900 && soccerPoints(1, [5, 4]) > soccerPoints(1, [4, 5])); assert.equal(soccerStars([5, 1]), 3); assert.equal(soccerStars([2, 5]), 0);
});
test('Minigolf: misma semilla, mismos hoyos; la salida y el hoyo quedan dentro y la bola siempre se detiene', async () => {
  const { makeCourse, playHole, golfPoints, HOLES } = await import('../public/js/hoyos.js');
  for (let lv = 1; lv <= 10; lv++) for (let s = 0; s < 6; s++) {
    const c = makeCourse(lv, 's' + s); assert.equal(c.length, HOLES); assert.equal(JSON.stringify(c), JSON.stringify(makeCourse(lv, 's' + s)));
    for (const h of c) {
      const w = playHole(h); assert.ok(w.inside(h.tee.x, h.tee.z) && w.inside(h.cup.x, h.cup.z)); assert.ok(h.par >= 2 && h.par <= 7);
      for (const [a, p] of [[0.3, 1], [2, 0.6], [4.4, 1]]) { const g = playHole(h); g.hit(a, p); let n = 0; while (n++ < 1200 && !g.tick(1 / 60).some(e => ['rest', 'in', 'splash'].includes(e.e))); assert.ok(n < 1200, 'la bola no se detuvo'); assert.ok(g.out || g.inside(g.x, g.z), 'atravesó un borde'); }
    }
  }
  assert.ok(golfPoints(10, Array(3).fill({ par: 7, hits: 1, in: true })) <= 1800); assert.ok(golfPoints(1, [{ par: 2, hits: 1, in: true }]) >= 2 * golfPoints(1, [{ par: 2, hits: 2, in: true }])); assert.equal(golfPoints(1, [{ par: 3, hits: 8, in: false }]), 0);
});
test('cada logro tiene id y nombre propios y su medalla', async () => {
  const { readFileSync, readdirSync } = await import('node:fs'), dir = new URL('../public/js/', import.meta.url), src = readFileSync(new URL('store.js', dir), 'utf8');
  const list = [...src.slice(src.indexOf('ACHIEVEMENTS')).matchAll(/^ {2}\['([A-Za-z0-9]+)', '([^']+)'/gm)], all = readdirSync(dir).filter(f => f.endsWith('.js')).map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n');
  assert.ok(list.length >= 79); assert.equal(new Set(list.map(m => m[1])).size, list.length); assert.equal(new Set(list.map(m => m[2])).size, list.length);
  for (const [, id] of list) assert.match(all, new RegExp(`\\b${id}: (\\(\\) =>|of\\()`), `falta la medalla ${id}`);
});

test('Minigolf: el personaje nunca queda entre la cámara y la bola', async () => {
  const { makeCourse, playHole, stance, covers } = await import('../public/js/hoyos.js');
  for (let lv = 1; lv <= 10; lv++) for (const h of makeCourse(lv, 'tapa')) for (const p of h.pts.filter((_, i) => i % 9 === 4)) for (const s of [-1.1, 0, 1.1]) {
    const w = { ...playHole(h), x: p.x + Math.cos(p.a) * s, z: p.z + Math.sin(p.a) * s };
    for (let a = 0; a < 6.3; a += 0.35) for (let c = 0; c < 6.3; c += 0.7) for (const half of [0.6, 1]) { const cam = { x: Math.sin(c), z: Math.cos(c) }, q = stance(w, a, half, cam); assert.equal(covers(q.b, q.d, half, cam), 0); }
  }
});

test('Golazo: las habilidades salen al azar en el campo y las gana quien mandó el balón contra ellas', async () => {
  const { makeMatch, SKILLS, LIFE, W, L, MAN } = await import('../public/js/futbol.js'), far = { x: -4.5, z: 2 };
  const run = (m, n, want = far) => { const l = []; for (let i = 0; i < n; i++) l.push(...m.tick(1 / 60, want).map(e => e.e + (e.mine ?? ''))); return l; };
  const kinds = new Set(), places = new Set(), by = { true: 0, false: 0 };
  for (let g = 0; g < 8; g++) { const m = makeMatch(1 + g, 'o' + g); for (let t = 0; t < 3600; t++) for (const e of m.tick(1 / 60, { x: m.ball.x * 0.9, z: m.ball.z + 0.8 })) { if (e.e === 'orb') { kinds.add(e.o.kind); places.add(e.o.x.toFixed(1)); assert.ok(Math.abs(e.o.x) < W - 1 && Math.abs(e.o.z) < L - 2); assert.ok(m.orbs.length <= 2); } if (e.e === 'gain') by[e.mine]++; } }
  assert.equal(kinds.size, Object.keys(SKILLS).length); assert.ok(places.size > 20); assert.ok(by.true > 5 && by.false > 0, JSON.stringify(by));
  const orb = (m, kind) => { m.orbs.push({ id: 99, kind, x: 2, z: 3, t: m.t }); Object.assign(m.ball, { x: 2, z: 5, vx: 0, vz: -9 }); };
  const a = makeMatch(1, 'p'); a.last = 1; orb(a, 'muro'); assert.ok(run(a, 30).includes('gaintrue')); assert.ok(a.me.wall && !a.cpu.wall && !a.orbs.length);
  const b = makeMatch(1, 'p'); b.last = -1; orb(b, 'muro'); assert.ok(run(b, 30).includes('gainfalse')); assert.ok(b.cpu.wall && !b.me.wall);
  const c = makeMatch(1, 'p'); c.orbs.push({ id: 99, kind: 'muro', x: 5, z: 8, t: 0 }); c.t = LIFE; run(c, 5); assert.ok(!c.orbs.some(o => o.id === 99));
  const shoot = m => Object.assign(m.ball, { x: 0.5, z: 6, vx: 0, vz: 18 }), m = makeMatch(1, 'h'); m.give(1, 'muro'); run(m, 10); shoot(m);
  assert.ok(run(m, 30).includes('crashtrue')); assert.equal(m.me.wall, false); assert.deepEqual(m.score, [0, 0]); shoot(m); assert.ok(run(m, 40).includes('goalfalse')); // sin muro, entra
  const s = makeMatch(1, 'i'); s.give(1, 'super'); Object.assign(s.me, { x: 0, z: 4 }); Object.assign(s.ball, { x: 0, z: 2.3, vx: 0, vz: 3 }); assert.ok(run(s, 30, { x: 0, z: 4 }).includes('blasttrue')); assert.equal(s.me.super, 0);
  const i = makeMatch(1, 'i'); i.give(1, 'hielo'); const x = i.cpu.x; Object.assign(i.ball, { x: 4, z: 3, vx: 0, vz: 0 }); run(i, 60); assert.equal(i.cpu.x, x); run(i, 120); assert.notEqual(i.cpu.x, x);
  const g = makeMatch(1, 'i'); g.give(1, 'gigante'); run(g, 60); assert.ok(g.me.r > MAN * 1.4); run(g, 440); assert.ok(g.me.r < MAN * 1.05);
  const q = makeMatch(1, 'i'); q.give(1, 'iman'); Object.assign(q.ball, { x: 3, z: 3, vx: 0, vz: 0 }); run(q, 90); assert.ok(Math.hypot(q.ball.x - q.me.x, q.ball.z - q.me.z) < 2.6);
});

test('Minigolf: la arena frena, las cuestas empujan hacia abajo y molinos y pistones cierran y abren el paso', async () => {
  const { makeCourse, playHole, lift, lie } = await import('../public/js/hoyos.js'), seen = {}, L = s => Array.from({ length: 40 }, (_, z) => ({ x: 0, z: -z * 0.34, a: 0, s: z * 0.34, h: 1.5, y: s * z * 0.34, g: s }));
  const lane = (items, s = 0) => { const pts = L(s), rim = [{ x: -1.5, z: 0.5, y: 0 }, { x: -1.5, z: -13, y: 0 }, { x: 1.5, z: -13, y: 0 }, { x: 1.5, z: 0.5, y: 0 }]; return playHole({ pts, rim, segs: rim.map((p, i) => { const q = rim[(i + 1) % 4]; return { a: [p.x, p.z], b: [q.x, q.z], r: 0 }; }), items, tee: { x: 0, z: -1 }, cup: { x: 9, z: 9 } }); };
  const far = (w, p) => { w.hit(0, p); for (let i = 0; i < 1200; i++) if (w.tick(1 / 60).some(e => e.e === 'rest')) break; return -1 - w.z; }, sand = [{ kind: 'arena', x: 0, z: -3, r: 1.3 }];
  const free = far(lane([]), 0.45), stuck = far(lane(sand), 0.45); assert.ok(stuck > 1 && stuck < free * 0.6, `arena ${stuck} libre ${free}`);
  assert.ok(far(lane([], 0.25), 0.45) < free * 0.8); const back = lane([], 0.6); back.hit(0, 0.4); for (let i = 0; i < 300; i++) back.tick(1 / 60); assert.ok(back.z > -1.2, 'debía rodar cuesta abajo');
  for (let lv = 1; lv <= 10; lv++) for (let s = 0; s < 12; s++) for (const h of makeCourse(lv, 'd' + s)) {
    const top = Math.max(...h.pts.map(p => p.y)); if (lv < 4) assert.equal(top, 0); else if (top > 0.3) seen[lv] = (seen[lv] || 0) + 1; for (const o of h.items) { seen[o.kind] = 1; assert.ok(Math.abs(lie(h.pts, o.x, o.z).g) < 0.05, `${o.kind} en cuesta`); }
    assert.ok(Math.abs(lie(h.pts, h.cup.x, h.cup.z).g) < 0.05 && Math.abs(lie(h.pts, h.tee.x, h.tee.z).g) < 0.05);
    for (const o of h.items) { let shut = 0; for (let t = 0; t < 20; t += 0.1) { const w = playHole(h); if (o.kind === 'pistones') { const up = [-1, 0, 1].filter(k => lift(o, k, t) > 0.3).length; assert.ok(up < 3); } if (o.kind === 'molino') { w.t = t; w.tick(1 / 200); shut += w.bars.some(b => b.o === o) ? 1 : 0; } } if (o.kind === 'molino') assert.ok(shut > 50 && shut < 150); }
  }
  for (let lv = 4; lv <= 10; lv++) assert.ok(seen[lv] >= 24, `pocos desniveles en ${lv}: ${seen[lv]}`); for (const k of ['molino', 'pistones', 'aspas', 'vaiven', 'arena']) assert.ok(seen[k], k);
});
test('Billar: misma semilla, misma mesa; las bolas acaban quietas dentro o en una tronera y siempre gana alguien', async () => {
  const { makeTable, ballsAt, poolPoints, poolStars, trace, W, L } = await import('../public/js/billar.js');
  for (let lv = 1; lv <= 10; lv++) {
    const a = makeTable(lv, 'm'), b = makeTable(lv, 'm'); assert.deepEqual(a.balls, b.balls); assert.equal(a.balls.length, ballsAt(lv) * 2 + 2); assert.equal(trace(a.balls, 0).hit?.kind === undefined, false);
    let n = 0; while (a.mode !== 'over' && n++ < 200) { const was = a.count(1); const q = a.turn > 0 ? a.plan(0.02, 0.1) : a.plan(); assert.ok(a.shoot(q.a, q.p)); assert.equal(a.shoot(q.a, q.p), false); for (let i = 0; i < 2000 && a.mode === 'roll'; i++) a.tick(1 / 60); assert.notEqual(a.mode, 'roll'); assert.ok(a.count(1) >= was); for (const o of a.balls) assert.ok(o.in || (Math.abs(o.x) <= W && Math.abs(o.z) <= L && !o.vx && !o.vz)); assert.equal(a.balls[0].in && a.mode === 'aim', false); }
    assert.equal(a.mode, 'over'); assert.equal(typeof a.won, 'boolean'); assert.equal(a.count(a.won ? 1 : -1), a.total);
  }
  assert.ok(poolPoints(10, { mine: 7, left: 7, total: 7, won: true }) <= 900); assert.ok(poolPoints(3, { mine: 4, left: 2, total: 4, won: true }) > poolPoints(3, { mine: 4, left: 2, total: 4, won: false })); assert.equal(poolStars({ left: 3, total: 3, won: true }), 3); assert.equal(poolStars({ left: 3, total: 3, won: false }), 0);
});
test('Billar: meter una tuya repite turno, las faltas dan dos tiros y la negra solo vale al final', async () => {
  const { makeTable } = await import('../public/js/billar.js');
  const shot = (set, a, p) => { const m = makeTable(1, 'r'); m.hits = 1; const at = (b, x, z) => Object.assign(b, { x, z, in: false }), mine = m.balls.filter(b => b.kind === 1), foe = m.balls.filter(b => b.kind === -1), black = m.balls.find(b => !b.kind); m.balls.forEach(b => (b.in = b.kind === 9 ? false : true)); set(m, { at, mine, foe, black, cue: m.balls[0] }); m.shoot(a, p); let turn; for (let i = 0; i < 1500 && m.mode === 'roll'; i++) for (const e of m.tick(1 / 60)) if (e.e === 'turn' || e.e === 'over') turn = e; return { m, turn }; };
  const own = shot((m, q) => { q.at(q.cue, 4.64, -4); q.at(q.mine[0], 4.64, -7.5); q.at(q.mine[1], -3, 3); q.at(q.foe[0], -3, 5); }, 0, 0.4); assert.ok(own.turn.own && !own.turn.foul); assert.equal(own.m.turn, 1);
  const bad = shot((m, q) => { q.at(q.cue, 0, 2); q.at(q.foe[0], 0, -2); q.at(q.mine[1], -3, 6); }, 0, 0.3); assert.equal(bad.turn.foul, 'otra'); assert.equal(bad.m.turn, -1); assert.equal(bad.m.shots, 2);
  const air = shot((m, q) => { q.at(q.cue, 0, 2); q.at(q.mine[1], -3, 6); q.at(q.foe[0], 3, 6); }, 0, 0.2); assert.equal(air.turn.foul, 'nada');
  const early = shot((m, q) => { q.at(q.cue, 4.64, -4); q.at(q.black, 4.64, -7.5); q.at(q.mine[1], -3, 3); q.at(q.foe[0], -3, 5); }, 0, 0.4); assert.equal(early.turn.foul, 'negra'); assert.equal(early.m.mode, 'aim'); assert.equal(early.m.balls.find(b => !b.kind).in, false);
  const win = shot((m, q) => { q.at(q.cue, 4.64, -4); q.at(q.black, 4.64, -7.5); q.at(q.foe[0], -3, 5); }, 0, 0.4); assert.equal(win.turn.e, 'over'); assert.equal(win.m.won, true);
});
test('Pinball: la bola no se sale ni se atasca, caerse quita una vida y derribar a todos gana', async () => {
  const { makePinball, layout, pinPoints, pinStars, PLAN, CAVES, W, WIDE, LIVES, SAVE } = await import('../public/js/flipper.js');
  assert.equal(PLAN.length, 10); assert.equal(CAVES.length, 10); assert.ok(PLAN.every(p => p.n <= 10));
  for (let lv = 1; lv <= 10; lv++) { let kills = 0; for (const seed of ['a', 'b', 'c']) { const m = makePinball(lv, seed + lv); let on = 0; for (let t = 0; t < 60 * 90 && !m.over; t++) { if (m.mode === 'ready') m.launch(); const near = m.ball.z > 6 && m.ball.vz > 0; on = near ? on + 1 : 0; m.flip(-1, on > 0 && on < 14); m.flip(1, on > 0 && on < 14); m.tick(1 / 60); assert.ok(Math.abs(m.ball.x) < (m.map.exits.length ? WIDE : W) + 0.2 && m.ball.z > m.map.top - 0.2, `nivel ${lv}`); assert.ok(m.slimes.every(s => Math.abs(s.x) < WIDE && s.z > m.map.top)); } kills += m.kills; } assert.ok(kills > 2, `nivel ${lv}`); }
  const d = makePinball(1, 'b'); assert.ok(d.launch()); assert.equal(d.launch(), false); Object.assign(d.ball, { x: 0, z: 9, vx: 0, vz: 9 }); d.tick(0.1); assert.equal(d.lives, LIVES); assert.equal(d.mode, 'ready'); // recién lanzado no pierde vida
  d.launch(); d.save = 0; Object.assign(d.ball, { x: 0, z: 9, vx: 0, vz: 9 }); d.tick(0.1); assert.equal(d.lives, LIVES - 1); assert.ok(SAVE > 0);
  const f = makePinball(1, 'c'); f.launch(); f.slimes.length = 0; Object.assign(f.ball, { x: 1.7, z: 6.3, vx: 0, vz: 3 }); f.flip(1, true); f.tick(0.05); assert.ok(f.ball.vz < -6, 'el cofre lanza la bola hacia arriba');
  const k = makePinball(1, 'd'); let end = false; for (let i = 0; i < 4000 && !k.over; i++) { if (k.mode === 'ready') k.launch(); const s = k.slimes[0]; if (s && i % 20 === 0) Object.assign(k.ball, { x: s.x, z: s.z + 1.8, vx: 0, vz: -12 }); for (const e of k.tick(1 / 60)) end ||= e.e === 'end'; } assert.ok(k.done && end && k.kills === k.total); assert.ok(pinStars(k) >= 1);
  assert.ok(pinPoints(10, { kills: 10, total: 10, lives: 3, gems: 99, done: true }) <= 900); assert.equal(pinStars({ done: false, lives: 2 }), 0);
});
test('Pinball: la mesa crece con el nivel, no hay piezas encimadas y cada salida lateral tiene su cofre', async () => {
  const { makePinball, layout, LIVES, SHIELD } = await import('../public/js/flipper.js'); let last = 0, parts = 0;
  for (let lv = 1; lv <= 10; lv++) {
    const m = layout(lv), solid = [...m.pegs.map(p => [...p, 0.6]), ...m.pads.map(p => [...p, 1]), ...m.gates.map(p => [...p, 1]), ...m.bells.map(p => [...p, 0.8]), ...m.bars.map(b => [b.x, b.z, 2.05]), [m.ring.x, m.ring.z, 2.4]];
    assert.ok(m.grown >= last, `nivel ${lv}`); last = m.grown; assert.ok(solid.length >= parts || lv === 4, `nivel ${lv}`); parts = solid.length;
    solid.forEach((a, i) => solid.slice(i + 1).forEach(b => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > a[2] + b[2], `nivel ${lv}`)));
    const w = makePinball(lv, 'p'); assert.equal(w.arms.length, 2 + m.exits.length); for (const e of m.exits) assert.ok(w.arms.some(a => a.side === e.s && a.z === e.z));
  }
  assert.equal(layout(1).exits.length, 0); assert.ok(layout(3).exits.length >= 1); assert.ok(layout(10).exits.length > layout(5).exits.length);
  const drop = shield => { const w = makePinball(5, 'q'), e = w.map.exits[0]; w.launch(); w.save = 0; w.slimes.length = 0; w.shield = shield; Object.assign(w.ball, { x: e.s * 8, z: e.z + 0.6, vx: 0, vz: 9 }); w.tick(0.1); w.tick(0.1); w.tick(0.1); return w; };
  assert.equal(drop(0).lives, LIVES - 1); const safe = drop(SHIELD); assert.equal(safe.lives, LIVES); assert.ok(safe.ball.vz < 0);
});
