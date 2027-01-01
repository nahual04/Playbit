// Sopa de letras y crucigrama: palabras, pistas y generadores de tableros. Sin interfaz, con pruebas.
import { rng, TOP } from './core.js';
import { plain } from './frases.js';

/* ---------- sopa de letras ---------- */
// Tema: palabras. Los de EASY salen en los niveles 1 a 4; los demás, del 5 en adelante junto con los fáciles.
const EASY = `Animales de la granja: vaca, cerdo, pato, gallo, oveja, caballo, conejo, burro, gallina, cabra, perro, gato, pollito, toro, ganso, pavo
Animales salvajes: león, tigre, oso, mono, cebra, jirafa, lobo, zorro, elefante, koala, panda, hipopótamo, canguro, pantera, gorila, ciervo
Frutas: manzana, pera, uva, mango, fresa, melón, sandía, plátano, naranja, limón, cereza, piña, kiwi, coco, durazno, ciruela
En la cocina: olla, sartén, cuchara, plato, taza, horno, vaso, jarra, cuchillo, tenedor, nevera, mesa, colador, servilleta, bandeja, licuadora
La escuela: lápiz, libro, regla, goma, mochila, pizarra, tijera, cuaderno, maestra, pupitre, tarea, recreo, papel, pintura, patio, amigo
Colores: rojo, azul, verde, rosa, negro, blanco, morado, gris, amarillo, naranja, marrón, celeste, violeta, dorado, plateado, turquesa
El cuerpo: mano, pie, ojo, nariz, boca, oreja, brazo, pierna, rodilla, codo, dedo, cabeza, hombro, cuello, espalda, lengua
La ropa: gorra, camisa, falda, zapato, bota, abrigo, bufanda, guante, calcetín, vestido, pijama, botón, chaleco, sombrero, cinturón, pantalón
La familia: mamá, papá, hermano, abuela, tío, prima, bebé, abuelo, hermana, sobrino, nieto, madrina, primo, hijo, padre, madre
La playa: arena, ola, concha, sol, toalla, cubeta, barco, pelícano, cangrejo, pez, palmera, sombrilla, castillo, gaviota, isla, marea`;
const HARD = `El espacio: planeta, estrella, cometa, galaxia, cohete, luna, astronauta, órbita, eclipse, satélite, telescopio, meteorito, gravedad, universo, Saturno, Júpiter
Países de América: México, Perú, Chile, Cuba, Brasil, Canadá, Argentina, Colombia, Ecuador, Panamá, Bolivia, Uruguay, Paraguay, Honduras, Venezuela, Guatemala
Países de Europa: España, Francia, Italia, Portugal, Grecia, Suecia, Noruega, Polonia, Alemania, Bélgica, Austria, Hungría, Irlanda, Finlandia, Croacia, Rumania
Instrumentos: guitarra, piano, tambor, flauta, violín, trompeta, arpa, maraca, acordeón, saxofón, clarinete, batería, marimba, oboe, pandereta, contrabajo
Deportes: fútbol, tenis, natación, béisbol, boxeo, judo, ciclismo, voleibol, atletismo, golf, karate, esgrima, remo, gimnasia, patinaje, rugby
Oficios: médico, bombero, maestro, panadero, piloto, cocinero, pintor, carpintero, electricista, jardinero, dentista, plomero, granjero, arquitecto, cartero, enfermera
Animales del mar: delfín, tiburón, ballena, pulpo, calamar, medusa, foca, langosta, camarón, tortuga, orca, morsa, erizo, sardina, atún, pingüino
Insectos y bichos: abeja, mariposa, araña, grillo, mosca, hormiga, avispa, libélula, escarabajo, cigarra, mosquito, luciérnaga, oruga, ciempiés, escorpión, mantis
Transportes: avión, tren, barco, camión, bicicleta, helicóptero, submarino, tranvía, moto, globo, velero, autobús, patineta, tractor, canoa, ambulancia
El clima: lluvia, nube, viento, trueno, rayo, nieve, granizo, tormenta, niebla, arcoíris, huracán, sequía, brisa, calor, escarcha, relámpago
El bosque: árbol, hoja, raíz, ardilla, búho, hongo, musgo, arroyo, sendero, pino, roble, venado, helecho, cueva, rama, tronco
Cuentos: dragón, princesa, castillo, hada, bruja, gigante, duende, sirena, corona, espada, ogro, hechizo, varita, caballero, unicornio, tesoro
Ciencia: átomo, célula, energía, imán, microscopio, experimento, fósil, planta, oxígeno, volcán, laboratorio, molécula, química, robot, electricidad, esqueleto
Verduras: zanahoria, tomate, lechuga, cebolla, papa, pepino, brócoli, espinaca, calabaza, maíz, rábano, apio, coliflor, berenjena, chícharo, betabel
Verbos: correr, saltar, cantar, bailar, dibujar, nadar, escribir, leer, jugar, dormir, cocinar, pintar, viajar, escuchar, construir, imaginar
La ciudad: calle, parque, puente, museo, semáforo, edificio, plaza, mercado, hospital, biblioteca, estadio, teatro, avenida, fuente, rascacielos, panadería`;
const cap = s => s[0].toUpperCase() + s.slice(1);
const themes = t => t.split('\n').map(l => { const i = l.indexOf(':'); return { name: l.slice(0, i), words: l.slice(i + 1).split(',').map(w => w.trim()) }; });
export const SOUPS = { easy: themes(EASY), hard: themes(HARD) };
const H = [1, 0], V = [0, 1], D = [1, 1], U = [1, -1], BACK = [[-1, 0], [0, -1]], ALL = [...BACK, [-1, -1], [-1, 1]];
// [lado, palabras, direcciones, puntos, segundos]
const SOUP = [
  [7, 5, [H, V], 60, 180], [8, 6, [H, V], 90, 210], [9, 7, [H, V, D], 130, 270], [9, 8, [H, V, D], 170, 300], [10, 9, [H, V, D, U], 210, 360],
  [10, 10, [H, V, D, U], 270, 390], [11, 10, [H, V, D, U, ...BACK], 330, 420], [12, 11, [H, V, D, U, ...ALL], 400, 450], [12, 12, [H, V, D, U, ...ALL], 480, 450], [13, 13, [H, V, D, U, ...ALL], 580, 480],
];
const at = lv => Math.min(Math.max(lv, 1), TOP) - 1;
export const soupLevel = lv => { const [size, words, dirs, points, secs] = SOUP[at(lv)]; return { level: lv, size, words, dirs, points, secs }; };
// Las letras de relleno no deben formar groserías: es un juego para niños
const RUDE = /PUT[AO]|CUL[OE]|CACA|PEDO|PED[OA]S|MEAR|MEAD|TETA|PENE|MIERD|COÑO|JODE|JODI|NAZI|SEX|VERGA|POLLA|PICHA|CABRON|MARIC|CHING|PENDEJ|PITO|CAGA|CAGO|ZORRA|IDIOTA|IMBECIL|MATAR/;
const FILL = 'AAAAEEEEOOOOIIIUUSSSRRRNNNLLLDDTTCCMMPPBBGGVHFJQZYÑ';
/** Las 8 rectas que pasan por una casilla, como listas de posiciones. */
const linesAt = (n, i) => [H, V, D, U].map(([dx, dy]) => { let x = i % n, y = (i / n) | 0; while (x - dx >= 0 && y - dy >= 0 && y - dy < n) { x -= dx; y -= dy; } const l = []; for (; x < n && y >= 0 && y < n; x += dx, y += dy) l.push(y * n + x); return l; });
const rude = (g, l) => { const s = l.map(i => g[i] || '.').join(''); return RUDE.test(s) || RUDE.test([...s].reverse().join('')); };

/** Sopa de letras: { theme, size, grid, words: [{ text, word, cells }] }. seen = temas ya jugados, del más antiguo al más reciente. */
export function makeSoup(level, seed, seen = []) {
  const { size: n, words: count, dirs } = soupLevel(level), r = rng(`soup:${level}:${seed}`);
  const pool = r.shuffle(level < 5 ? SOUPS.easy : level < 7 ? [...SOUPS.easy, ...SOUPS.hard] : SOUPS.hard).sort((a, b) => seen.lastIndexOf(a.name) - seen.lastIndexOf(b.name));
  for (let k = 0; k < 400; k++) {
    const theme = pool[Math.floor(k / 40) % pool.length], pick = [];
    for (const text of r.shuffle(theme.words)) { // ninguna palabra dentro de otra
      const w = plain(text); if (w.length > n || w.length < (level < 4 ? 3 : 4) || pick.some(p => p.word.includes(w) || w.includes(p.word))) continue;
      pick.push({ text: cap(text), word: w }); if (pick.length === count) break;
    }
    if (pick.length < count) continue;
    const g = Array(n * n).fill(''), done = [...pick].sort((a, b) => b.word.length - a.word.length).every((p, i) => {
      let best = null;
      for (let t = 0; t < 120; t++) {
        const [dx, dy] = dirs[(t < 60 ? i : i + t) % dirs.length], L = p.word.length - 1, x = r.int(dx < 0 ? L : 0, n - 1 - (dx > 0 ? L : 0)), y = r.int(dy < 0 ? L : 0, n - 1 - (dy > 0 ? L : 0));
        const cells = [...p.word].map((_, j) => (y + dy * j) * n + x + dx * j); if (cells.some((c, j) => g[c] && g[c] !== p.word[j])) continue;
        const cross = cells.filter(c => g[c]).length; if (!best || cross > best.cross) best = { cells, cross }; if (best.cross || t > 24) break;
      }
      if (best) { p.cells = best.cells; best.cells.forEach((c, j) => { g[c] = p.word[j]; }); } return best;
    });
    if (!done || new Set(pick.map(p => p.cells[1] - p.cells[0])).size < Math.min(dirs.length, 4)) continue; // con variedad de direcciones
    const free = g.flatMap((c, i) => (c ? [] : [i])); let ok = true;
    for (const i of free) { let t = 0; const ls = linesAt(n, i); do g[i] = r.pick(FILL); while (ls.some(l => rude(g, l)) && ++t < 60); if (t >= 60) ok = false; }
    // cada palabra debe aparecer una sola vez, para que la marcada sea siempre la buena
    if (ok && pick.every(p => find(g, n, p.word) === 1)) return { theme: theme.name, size: n, grid: g, words: pick };
  }
  throw new Error('No se pudo crear la sopa de letras');
}
/** Veces que aparece una palabra en el tablero, en cualquier dirección. */
export function find(g, n, w) {
  let k = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (const [dx, dy] of [H, V, D, U, ...ALL]) { let j = 0; for (; j < w.length; j++) { const a = x + dx * j, b = y + dy * j; if (a < 0 || b < 0 || a >= n || b >= n || g[b * n + a] !== w[j]) break; } if (j === w.length) k++; }
  return k;
}
/** Casillas de la recta que va de a hacia b, ajustada a la dirección más cercana de las ocho. */
export function ray(n, a, b) {
  const ax = a % n, ay = (a / n) | 0, dx = (b % n) - ax, dy = ((b / n) | 0) - ay; if (!dx && !dy) return [a];
  const k = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)), sx = Math.round(Math.cos(k * Math.PI / 4)), sy = Math.round(Math.sin(k * Math.PI / 4)), out = [];
  for (let i = 0, L = Math.max(Math.abs(dx), Math.abs(dy)); i <= L; i++) { const x = ax + sx * i, y = ay + sy * i; if (x < 0 || y < 0 || x >= n || y >= n) break; out.push(y * n + x); }
  return out;
}

/* ---------- crucigrama ---------- */
// palabra: pista. Tres dificultades
const CLUES = [`sol: Estrella que nos da luz y calor
luna: Brilla en el cielo de noche
gato: Animal que dice miau
perro: Animal que ladra
pato: Ave que nada y dice cuac
vaca: Nos da leche
oso: Animal grande que come miel
león: El rey de la selva
pez: Vive en el agua y tiene aletas
rana: Salta y dice croac
mono: Trepa a los árboles y come plátanos
abeja: Insecto que hace miel
ratón: Le gusta el queso y huye del gato
oveja: Nos da lana
pollo: Hijo de la gallina
burro: Animal de orejas largas que rebuzna
mano: Tiene cinco dedos
pie: Va dentro del zapato
ojo: Sirve para ver
nariz: Sirve para oler
boca: Con ella comes y hablas
dedo: Hay cinco en cada mano
pelo: Crece en la cabeza
casa: Lugar donde vives
cama: Mueble para dormir
mesa: Sobre ella se pone la comida
silla: Mueble para sentarse
puerta: Se abre para entrar
taza: En ella se toma el chocolate caliente
vaso: En él se bebe agua
plato: En él se sirve la comida
cuna: Cama del bebé
pan: Lo hace el panadero
leche: Bebida blanca que da la vaca
queso: Se hace con leche y les gusta a los ratones
huevo: Lo pone la gallina
uva: Fruta pequeña que crece en racimos
pera: Fruta verde con forma de bombilla
sopa: Comida caliente que se toma con cuchara
arroz: Granos blancos que se comen cocidos
limón: Fruta amarilla muy ácida
fresa: Fruta roja con semillas por fuera
rojo: Color de los tomates
azul: Color del cielo despejado
verde: Color del pasto
rosa: Flor con espinas
flor: Nace en las plantas y huele bien
árbol: Tiene tronco, ramas y hojas
hoja: Es verde y cae de los árboles en otoño
nube: De ella cae la lluvia
río: Agua que corre hasta el mar
mar: Agua salada con olas
lápiz: Sirve para escribir y se le saca punta
libro: Tiene páginas para leer
goma: Borra lo que escribes con lápiz
tren: Va sobre rieles
barco: Navega por el mar
avión: Vuela y lleva pasajeros
globo: Se infla y se pone en las fiestas
pelota: Rueda y rebota
reloj: Dice la hora
llave: Sirve para abrir la puerta
gorra: Cubre la cabeza y tiene visera
bota: Zapato alto para la lluvia
uno: El primer número
seis: Número que va después del cinco
ocho: Patas que tiene una araña
mamá: Mujer que te tuvo o te crio
bebé: Niño recién nacido`,
`jirafa: Animal de cuello muy largo
tigre: Felino grande con rayas
cebra: Parece un caballo a rayas
ballena: El animal más grande del mundo
delfín: Mamífero marino muy inteligente que salta
pulpo: Tiene ocho brazos y tres corazones
tiburón: Pez grande con muchos dientes
búho: Ave que caza de noche
loro: Ave que repite palabras
araña: Teje su tela para cazar
canguro: Lleva a su cría en una bolsa
tortuga: Lleva su casa a cuestas
camello: Animal del desierto con dos jorobas
pingüino: Ave que nada y no vuela
mariposa: Antes fue oruga
planeta: La Tierra es uno
Marte: El planeta rojo
Tierra: El planeta donde vivimos
cohete: Nave que viaja al espacio
volcán: Montaña que echa lava
isla: Tierra rodeada de agua
selva: Lugar con muchos árboles, lluvia y animales
desierto: Lugar con arena y muy poca lluvia
playa: Lugar con arena junto al mar
nieve: Agua helada que cae en copos
trueno: Ruido que sigue al rayo
invierno: La estación más fría del año
verano: La estación más calurosa del año
otoño: Estación en que caen las hojas
enero: Primer mes del año
lunes: Día que sigue al domingo
década: Diez años
siglo: Cien años
docena: Doce unidades
cero: Número que no vale nada solo
triángulo: Figura de tres lados
cubo: Cuerpo con seis caras cuadradas
mitad: Una de dos partes iguales
suma: Operación con el signo más
París: Ciudad de la Torre Eiffel
Roma: Ciudad del Coliseo
Egipto: País de las pirámides de Guiza
México: País de los mariachis y los tacos
Brasil: El país más grande de Sudamérica
Italia: País con forma de bota
Japón: País del sushi y del sumo
mapa: Dibujo que muestra países y caminos
brújula: Señala el norte
piano: Instrumento de teclas blancas y negras
tambor: Se toca con baquetas
guitarra: Instrumento de seis cuerdas
flauta: Instrumento que se sopla y tiene agujeros
médico: Cura a los enfermos
bombero: Apaga incendios
piloto: Conduce el avión
pintor: Trabaja con pinceles y colores
dentista: Cuida los dientes
corazón: Bombea la sangre
hueso: Hay más de doscientos en tu cuerpo
pulmón: Se llena de aire cuando respiras
cerebro: Está en la cabeza y sirve para pensar
museo: Lugar donde se exponen obras de arte
puente: Sirve para cruzar un río
circo: Lugar con payasos y trapecistas
castillo: Ahí viven los reyes de los cuentos
dragón: Echa fuego en los cuentos
sirena: Mitad mujer y mitad pez
pirata: Busca tesoros y lleva un parche
tesoro: Lo que marca la equis en el mapa
ajedrez: Juego con rey, reina y peones
gol: Se grita cuando el balón entra en la portería
tenis: Deporte con raqueta y red
imán: Atrae el hierro
hielo: Agua en estado sólido
maíz: Con él se hacen las palomitas
miel: La fabrican las abejas
ajo: Ahuyenta a los vampiros y da sabor`,
`átomo: Parte muy pequeña de la materia, con núcleo y electrones
célula: Unidad básica de los seres vivos
oxígeno: Gas que necesitamos para respirar
hidrógeno: El elemento más ligero
fósil: Resto de un ser vivo conservado en la roca
órbita: Camino de un planeta alrededor del Sol
galaxia: La Vía Láctea es una
eclipse: Ocurre cuando la Luna tapa al Sol
Saturno: Planeta famoso por sus anillos
Venus: El planeta más caliente del sistema solar
Neptuno: El planeta más lejano al Sol
Júpiter: El planeta más grande del sistema solar
Apolo: Dios griego del sol y nombre de la misión que llegó a la Luna
Zeus: Rey de los dioses griegos
Atenea: Diosa griega de la sabiduría
Troya: Ciudad del famoso caballo de madera
Nilo: Gran río que cruza Egipto
Amazonas: El río más caudaloso del mundo
Andes: Cordillera que recorre Sudamérica
Everest: La montaña más alta del mundo
Sahara: El desierto cálido más grande
Oslo: Capital de Noruega
Lima: Capital del Perú
Quito: Capital de Ecuador
Atenas: Capital de Grecia
Berlín: Capital de Alemania
Viena: Capital de Austria
Canberra: Capital de Australia
Lisboa: Capital de Portugal
Ottawa: Capital de Canadá
África: Continente donde está Kenia
Asia: El continente más grande
Islandia: País isla de géiseres y volcanes, con capital en Reikiavik
Cervantes: Autor de Don Quijote
Quijote: Caballero que luchó contra molinos de viento
Picasso: Pintor del Guernica
Dalí: Pintor español de los relojes blandos
Mozart: Compositor austriaco que fue niño prodigio
Einstein: Científico de la teoría de la relatividad
Newton: Explicó la gravedad, según cuentan, por una manzana
Darwin: Naturalista de la teoría de la evolución
Curie: Apellido de Marie, ganadora de dos premios Nobel
Frida: Nombre de la pintora mexicana de apellido Kahlo
Colón: Llegó a América en 1492
inca: Pueblo que construyó Machu Picchu
maya: Pueblo que construyó Chichén Itzá
azteca: Pueblo que fundó Tenochtitlan
verbo: Palabra que expresa una acción
adjetivo: Palabra que describe a un sustantivo
sinónimo: Palabra que significa lo mismo que otra
antónimo: Palabra de significado contrario
sílaba: Parte de una palabra que se dice en un solo golpe de voz
poema: Obra escrita en verso
fábula: Cuento corto con moraleja
novela: Narración larga, como las de Julio Verne
prólogo: Texto que va al principio de un libro
radio: Línea que va del centro al borde del círculo
ángulo: Se mide en grados
fracción: Un medio o tres cuartos, por ejemplo
hexágono: Figura de seis lados
iris: Parte de color del ojo
fémur: El hueso más largo del cuerpo
riñón: Órgano que filtra la sangre
arteria: Lleva la sangre desde el corazón
termómetro: Mide la temperatura
ancla: Sujeta el barco al fondo del mar
faro: Torre con luz que guía a los barcos
oasis: Lugar con agua en medio del desierto
glaciar: Gran masa de hielo que avanza despacio
tsunami: Ola gigante causada por un terremoto
magma: Roca fundida bajo la tierra
cobre: Metal rojizo usado en los cables
mercurio: Metal líquido, y también un planeta
diamante: El mineral más duro
ópera: Obra de teatro cantada
violín: Instrumento de cuatro cuerdas que se toca con arco
orca: También la llaman ballena asesina
koala: Marsupial que come hojas de eucalipto
ornitorrinco: Mamífero con pico que pone huevos
colibrí: Ave diminuta que puede volar hacia atrás
yate: Barco de lujo`];
export const CROSS = CLUES.map(t => t.split('\n').map(l => { const i = l.indexOf(':'), text = l.slice(0, i); return { text: cap(text), word: plain(text), clue: l.slice(i + 1).trim() }; }).filter(w => w.word.length > 2));
// [lado máximo, palabras, dificultades, puntos, segundos]
const CROSSES = [
  [7, 4, [0], 60, 300], [7, 5, [0], 90, 360], [8, 6, [0], 130, 420], [8, 7, [0, 1], 170, 480], [9, 7, [1], 210, 540],
  [9, 8, [1], 270, 600], [10, 9, [1, 2], 330, 720], [10, 10, [1, 2], 400, 780], [11, 11, [2], 480, 900], [11, 12, [2], 580, 1020],
];
export const crossLevel = lv => { const [size, words, tiers, points, secs] = CROSSES[at(lv)]; return { level: lv, size, words, tiers, points, secs }; };

/** Crucigrama: { w, h, cells: [letra o ''], words: [{ text, word, clue, across, cells, n }] }, numerado de izquierda a derecha y de arriba abajo. */
export function makeCross(level, seed, seen = []) {
  const { size: S, words: count, tiers } = crossLevel(level), r = rng(`cross:${level}:${seed}`), rec = w => seen.lastIndexOf(w.text);
  const all = tiers.flatMap(t => CROSS[t]).filter(w => w.word.length <= S);
  let best = null;
  for (let k = 0; k < 80; k++) {
    // primero las que no han salido; si un intento no cuaja, entran más
    const pool = r.shuffle(r.shuffle(all).sort((a, b) => rec(a) - rec(b)).slice(0, 34 + k)), put = [], g = new Map(), key = (x, y) => x * 100 + y;
    let box = [0, 0, 0, 0];
    const place = (w, x, y, across) => { put.push({ ...w, x, y, across }); [...w.word].forEach((c, i) => { const q = key(x + (across ? i : 0), y + (across ? 0 : i)), o = g.get(q) || { c, d: 0 }; o.d |= across ? 1 : 2; g.set(q, o); }); const L = w.word.length - 1; box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x + (across ? L : 0)), Math.max(box[3], y + (across ? 0 : L))]; };
    const first = pool.reduce((a, b) => (b.word.length > a.word.length && b.word.length <= S - 1 ? b : a)); place(first, 0, 0, true);
    const fits = (w, x, y, across) => { // número de cruces, o 0 si no cabe
      const L = w.word.length, dx = across ? 1 : 0, dy = 1 - dx, d = across ? 1 : 2;
      if (Math.max(box[2], x + dx * (L - 1)) - Math.min(box[0], x) >= S || Math.max(box[3], y + dy * (L - 1)) - Math.min(box[1], y) >= S) return 0;
      if (g.has(key(x - dx, y - dy)) || g.has(key(x + dx * L, y + dy * L))) return 0;
      let n = 0;
      for (let i = 0; i < L; i++) { const a = x + dx * i, b = y + dy * i, o = g.get(key(a, b)); if (o) { if (o.c !== w.word[i] || o.d & d) return 0; n++; } else if (g.has(key(a + dy, b + dx)) || g.has(key(a - dy, b - dx))) return 0; }
      return n;
    };
    for (let miss = false; put.length < count && !miss;) {
      let top = null;
      for (const w of pool) {
        if (put.some(p => p.word === w.word)) continue;
        for (const p of put) for (let i = 0; i < p.word.length; i++) for (let j = 0; j < w.word.length; j++) if (w.word[j] === p.word[i]) {
          const across = !p.across, x = p.x + (p.across ? i : -j), y = p.y + (p.across ? -j : i), n = fits(w, x, y, across); if (!n) continue;
          const score = n * 10 + w.word.length * 0.4 + r() * 6; if (!top || score > top.score) top = { w, x, y, across, score };
        }
      }
      if (top) place(top.w, top.x, top.y, top.across); else miss = true;
    }
    const cross = [...g.values()].filter(o => o.d === 3).length, score = put.length * 100 + cross; if (!best || score > best.score) best = { score, put, g, box };
    if (put.length === count) break;
  }
  const { put, box } = best, w = box[2] - box[0] + 1, h = box[3] - box[1] + 1, cells = Array(w * h).fill('');
  const words = put.map(({ x, y, ...p }) => { const c = [...p.word].map((_, i) => (y - box[1] + (p.across ? 0 : i)) * w + x - box[0] + (p.across ? i : 0)); c.forEach((q, i) => { cells[q] = p.word[i]; }); return { ...p, cells: c }; });
  words.sort((a, b) => a.cells[0] - b.cells[0] || b.across - a.across); let n = 0, last = -1; for (const p of words) { if (p.cells[0] !== last) { n++; last = p.cells[0]; } p.n = n; }
  return { w, h, cells, words };
}
/** Puntos que llevas: parte proporcional a las palabras resueltas; cada pista resta (15 % en la sopa, 8 % en el crucigrama), con un mínimo del 40 %. */
export const lettersScore = (points, found, total, hints, cost) => Math.round((points * Math.max(0.4, 1 - hints * cost) * found) / total);
