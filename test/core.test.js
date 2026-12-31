import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../public/js/core.js';
import { TRIVIA } from '../public/js/trivia.js';
import { COUNTRIES } from '../public/js/countries.js';

test('niveles: empieza en 1 y los límites cuadran', () => {
  assert.equal(c.levelOf(0), 1); assert.equal(c.levelOf(99), 1); assert.equal(c.levelOf(100), 2);
  for (let n = 1; n < 60; n++) { assert.equal(c.levelOf(c.levelStart(n)), n); assert.equal(c.levelOf(c.levelStart(n + 1) - 1), n); }
});
test('más dificultad da más puntos', () => {
  for (const m of ['swipe', 'choice', 'voice', 'write']) assert.ok(c.pointsFor(1, m) < c.pointsFor(2, m) && c.pointsFor(2, m) < c.pointsFor(3, m));
});
test('misma semilla, misma ronda; la respuesta siempre está y no hay repetidos', () => {
  const cfgs = [];
  for (const diff of [0, 1, 2, 3]) {
    for (const mode of ['swipe', 'choice', 'voice']) for (const region of ['', ...c.REGIONS]) cfgs.push(['flags', { mode, diff, region }]);
    for (const cat of ['', 'ciencia', 'historia', 'geografia', 'arte', 'deporte', 'naturaleza']) cfgs.push(['trivia', { diff, cat }]);
    for (const mode of ['choice', 'write']) for (const op of ['', ...Object.keys(c.OPS)]) cfgs.push(['math', { mode, diff, op }]);
  }
  for (const [g, cfg] of cfgs) for (let s = 0; s < 15; s++) {
    const a = c.makeRound(g, cfg, s);
    assert.deepEqual(a, c.makeRound(g, cfg, s));
    assert.equal(a.length, 10);
    assert.equal(new Set(a.map(q => q.code || q.q)).size, 10);
    for (const q of a) if (q.options) { assert.ok(q.options.includes(q.answer)); assert.equal(new Set(q.options).size, q.options.length); }
    for (const q of a) if (q.mode === 'swipe') assert.equal(q.shown === q.answer, q.truth);
  }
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
  assert.equal(TRIVIA.length, 108);
  assert.equal(new Set(TRIVIA.map(q => q.q)).size, TRIVIA.length);
  for (const q of TRIVIA) assert.equal(new Set(q.options).size, 4, q.q);
});
test('voz: reconoce cada país por su nombre y no confunde parecidos', () => {
  for (const k of COUNTRIES) assert.ok(c.saidCountry([k.name], k.code), k.name);
  for (const [t, code, ok] of [['es la bandera de japón', 'JP', true], ['guinea ecuatorial', 'GN', false], ['guinea ecuatorial', 'GQ', true], ['niger', 'NG', false],
    ['irán', 'IQ', false], ['austria', 'AU', false], ['holanda', 'NL', true], ['kazajstan', 'KZ', true], ['corea del norte', 'KR', false], ['sudán del sur', 'SD', false],
    ['república dominicana', 'DM', false], ['', 'ES', false], ['no lo sé', 'ES', false], ['eslovenia', 'SK', false]])
    assert.equal(c.saidCountry([t], code), ok, `${t} / ${code}`);
});
test('sudoku: solución única en todos los niveles y dificultad creciente', () => {
  let prev = 0;
  for (let lv = 1; lv <= c.SUDOKU_TIERS; lv++) {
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
