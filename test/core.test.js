import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../public/js/core.js';
import { TRIVIA } from '../public/js/trivia.js';
import { COUNTRIES } from '../public/js/countries.js';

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
