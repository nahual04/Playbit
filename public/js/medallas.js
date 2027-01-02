// Medallas de los logros de largo recorrido. Las de completar el nivel 10 de un juego llevan el borde dorado y el color del juego.
import { kit, build, registerMedals, medal } from './models.js';
import './toys.js';
import './cars.js';
import './aircraft.js';
import './boardscene.js';
const { group, at } = kit;
const GOLD = '#ffc02e', FLAT = [0, 0, 0], of = (c1, c2, key, s = 0.68, rot) => () => medal(c1, c2, typeof key === 'string' ? build(key) : key(), s, rot);
const pair = (a, b) => () => group(at(build(a), [-0.75, 0.3, 0], [0, 0, 0.15], 0.8), at(build(b), [0.75, -0.3, 0.2], [0, 0, -0.15], 0.8));
const trio = key => () => group([[-1, -0.55], [1, -0.55], [0, 0.85]].map(([x, y]) => at(build(key), [x, y, 0], [], 0.7)));

registerMedals({
  banderas200: of('#16805f', '#8fd3ff', 'rocket', 0.78, [0.1, -0.3, -0.5]), banderasPerfecta5: of('#16805f', '#ffe08a', trio('star')), banderas10: of(GOLD, '#16805f', 'globe', 0.66),
  trivia200: of('#8c2a55', '#bfe6ff', 'avatar:buho'), trivia10: of(GOLD, '#8c2a55', 'bulb', 0.74),
  mates500: of('#f0a51e', '#ffffff', pair('op:×:#1a3bff', 'op:÷:#ff4d3d')), mates10: of(GOLD, '#d9480f', 'op:+:#ffffff', 0.62),
  sudoku9x5: of('#14305c', '#9ff0d8', 'pencil', 0.8, [0, -0.3, -0.5]), sudokuTop: of(GOLD, '#14305c', 'sudoku', 0.7, [-0.5, 0.4, 0.2]),
  memoria20: of('#6b3fd4', '#ffe3a8', pair('avatar:panda', 'avatar:panda')), memoria10: of(GOLD, '#5b34c9', 'card-memory', 0.76, FLAT),
  contar100: of('#c9501a', '#d6f5b8', trio('manzana')), contar10: of(GOLD, '#c9501a', 'card-count', 0.72, [0, -0.2, 0]),
  sombra100: of('#2b2f77', '#ffe9b0', 'lupa', 0.74), sombra10: of(GOLD, '#3a3f9e', 'card-shadow', 0.74, FLAT),
  serie100: of('#067f86', '#ffd6e4', pair('pieza-cubo-azul', 'pieza-bola-rojo')), serie10: of(GOLD, '#067f86', 'llave', 0.76),
  letras100: of('#c9327a', '#fff1c9', 'libro', 0.72), letras10: of(GOLD, '#c9327a', 'card-words', 0.76, FLAT),
  sopa20: of('#3f7d1f', '#ffe08a', 'taza', 0.66), sopa10: of(GOLD, '#3f7d1f', 'card-soup', 0.76, FLAT),
  cruci20: of('#8a4b12', '#bfe6ff', 'pluma', 0.78), cruci10: of(GOLD, '#8a4b12', 'card-cross', 0.76, FLAT),
  volante300: of('#2b3354', '#ff8a7a', 'bolt', 0.74, [0, -0.3, 0]), gasolina500: of('#b3261e', '#bfe6ff', trio('gasolina')), carreras: of('#41395c', '#9fe0c0', 'coche:taxi', 0.72, [0.25, 0.6, 0]),
  piloto4: of('#1f5fb8', '#ffe08a', 'corazon', 0.62), derribos1000: of('#7a2233', '#ffc46b', 'aire:caza', 0.76, [0.95, 0, 0]),
  expreso5: of('#c8372d', '#ffe08a', 'tren', 0.74), viajero200: of('#17914d', '#ffe9b8', 'mapa', 0.72),
  todosJuegos: of('#59d6c0', '#7b3ff2', 'pad', 0.76), racha30: of('#ff4d3d', GOLD, 'antorcha', 0.78), dias7: of('#ff8a3c', '#bfe6ff', 'sol', 0.72),
  reto10: of('#1a3bff', '#ffd6c9', 'avatar:zorro', 0.7), victoria5: of('#1a3bff', '#ffe08a', 'medalla', 0.74),
  puntos5000: of('#0b8a6b', '#d5fff0', 'gem', 0.7), puntos20000: of(GOLD, '#0b1c66', 'montana', 0.74),
  repisa6: of('#7a4a2a', '#d9c8ff', trio('cup')), estrellas50: of('#4a1fc4', '#ffffff', 'star', 0.68), estrellas150: of(GOLD, '#1b1440', 'telescopio', 0.78),
});
