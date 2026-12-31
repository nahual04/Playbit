// Ahorcado: palabras (niveles 1 a 5) y frases (6 a 10). Cada bloque es un nivel; cada línea, "Pista: respuesta, respuesta...".
// Los acentos se escriben: el jugador solo elige la letra. En las frases se separa con | porque pueden llevar comas.
const WORDS = [`Animal: perro, gato, vaca, pato, león, oso, mono, rana, tigre, cebra
Comida: pan, queso, sopa, arroz, huevo, pizza, leche, uva, pera
En casa: mesa, cama, silla, puerta, taza, sofá
Naturaleza: sol, luna, flor, árbol, río, nube, playa
Cuerpo: mano, pie, nariz, boca, ojo
Juguete: pelota, muñeca, cometa`,
`Animal: conejo, caballo, gallina, ballena, delfín, oveja, tortuga, ratón
Comida: manzana, helado, tomate, galleta, limón, naranja, plátano
En la escuela: lápiz, libro, regla, mochila, maestra, tijeras
Ropa: camisa, zapato, gorra, falda, abrigo, bufanda
Transporte: avión, barco, tren, camión, bicicleta
Color: amarillo, verde, morado, blanco`,
`Animal: jirafa, elefante, pingüino, serpiente, canguro, mariposa, tiburón
Oficio: bombero, médico, pintor, cocinero, granjero, piloto
Comida: zanahoria, chocolate, sandía, espagueti, ensalada
Instrumento: guitarra, piano, tambor, flauta, violín, trompeta
Lugar: castillo, montaña, desierto, hospital, mercado, biblioteca
Deporte: natación, fútbol, tenis, ciclismo, béisbol`,
`Animal: cocodrilo, murciélago, camaleón, luciérnaga, hipopótamo, escorpión
Profesión: astronauta, arquitecto, periodista, científico, carpintero, detective
Espacio: planeta, galaxia, satélite, cometa, telescopio, eclipse
Lugar: aeropuerto, universidad, restaurante, laboratorio, supermercado
Objeto: paraguas, lámpara, calendario, despertador, destornillador, brújula
País: Argentina, Colombia, Portugal, Australia, Marruecos, Guatemala`,
`Ciencia: electricidad, fotosíntesis, gravedad, microscopio, atmósfera, esqueleto
Animal: ornitorrinco, rinoceronte, salamandra, orangután, avestruz
Palabra difícil: murmullo, crucigrama, laberinto, rompecabezas, trabalenguas, espejismo
Profesión: farmacéutico, veterinaria, paleontólogo, bibliotecaria, equilibrista
Geometría: triángulo, hexágono, circunferencia, pirámide, diagonal
Música: orquesta, xilófono, saxofón, acordeón, partitura, melodía`];
const PHRASES = [`Saludo o cortesía: Buenos días | Muchas gracias | Hasta mañana | Feliz cumpleaños | Bienvenido a casa | Con mucho gusto | Mucha suerte | Que descanses | Hasta la vista | Buen provecho
Se dice jugando: Te toca a ti | Listos para jugar | Gané la partida | Otra vez, por favor
En casa: Apaga la luz | Cierra la puerta | Lávate las manos | La cena está lista | Haz tu tarea
Comida: Jugo de naranja | Pan con queso | Helado de fresa | Arroz con pollo | Pastel de chocolate
Cuento: Caperucita Roja | El gato con botas | Los tres cerditos | El patito feo | Blanca Nieves | La bella durmiente`,
`Expresión: Pan comido | Tirar la toalla | Estar en las nubes | Meter la pata | Costar un ojo de la cara | Ser uña y carne | Echar una mano | Ponerse las pilas | Dormir como un tronco | Hablar por los codos | Tener buen corazón | Romper el hielo | Quedarse en blanco | Ponerse rojo como un tomate | Tener la cabeza en la luna | Andar con pies de plomo
Lugar famoso: La Torre Eiffel | La Gran Muralla China | La Estatua de la Libertad | Las cataratas del Niágara | Las pirámides de Egipto | La selva del Amazonas | El Gran Cañón | El desierto del Sahara
Cuento o libro: Alicia en el país de las maravillas | Don Quijote de la Mancha | La vuelta al mundo en ochenta días | El libro de la selva | La isla del tesoro | Viaje al centro de la Tierra`,
`Refrán: Más vale tarde que nunca | El tiempo es oro | Querer es poder | La práctica hace al maestro | La unión hace la fuerza | Quien busca encuentra | No todo lo que brilla es oro | Ojos que no ven, corazón que no siente | Cada oveja con su pareja | Quien ríe último ríe mejor | Al mal tiempo, buena cara | De tal palo, tal astilla | El que calla otorga | Hierba mala nunca muere | A lo hecho, pecho | Borrón y cuenta nueva | Las apariencias engañan | La paciencia es la madre de la ciencia
Dato curioso: Los pulpos tienen tres corazones | La Luna no tiene luz propia | El agua hierve a cien grados | Los murciélagos son mamíferos | Las arañas tienen ocho patas | Saturno tiene muchos anillos | El corazón es un músculo | Las abejas fabrican miel | Los pingüinos no pueden volar | La miel casi nunca se echa a perder | Venus es un planeta muy caliente | Las ballenas respiran aire`,
`Refrán: Más vale pájaro en mano que cien volando | A quien madruga Dios le ayuda | Perro que ladra no muerde | En boca cerrada no entran moscas | Dime con quién andas y te diré quién eres | No dejes para mañana lo que puedas hacer hoy | A caballo regalado no le mires el diente | El que mucho abarca poco aprieta | Más vale maña que fuerza | Donde hay humo hay fuego | Aunque la mona se vista de seda, mona se queda | A palabras necias, oídos sordos | Del dicho al hecho hay mucho trecho | En casa de herrero, cuchillo de palo | No por mucho madrugar amanece más temprano | Quien siembra vientos recoge tempestades | Agua que no has de beber, déjala correr | Cría fama y échate a dormir | El que no arriesga no gana | Barriga llena, corazón contento
Trabalenguas: Tres tristes tigres tragaban trigo | Pablito clavó un clavito | Pepe Pecas pica papas con un pico | El perro de San Roque no tiene rabo | Cuando cuentes cuentos cuenta cuántos cuentos cuentas
Ciencia: La Tierra gira alrededor del Sol | El sonido viaja más despacio que la luz | Las plantas fabrican su propio alimento | La sangre transporta el oxígeno | El hielo flota porque pesa menos que el agua`,
`Refrán: Camarón que se duerme se lo lleva la corriente | Cuando el río suena, agua lleva | Árbol que nace torcido jamás su tronco endereza | Más sabe el diablo por viejo que por diablo | No hay mal que por bien no venga | Gato escaldado del agua fría huye | Quien a buen árbol se arrima, buena sombra le cobija | El hábito no hace al monje | Zapatero, a tus zapatos | Al que nace para martillo del cielo le caen los clavos | Ir por lana y salir trasquilado | Haz el bien sin mirar a quién | Quien mal anda, mal acaba | Tanto va el cántaro a la fuente que al fin se rompe | Una golondrina no hace verano | Nadie es profeta en su tierra | El ojo del amo engorda al caballo | Cuando las barbas de tu vecino veas cortar, pon las tuyas a remojar | Roma no se construyó en un día | A río revuelto, ganancia de pescadores
Frase célebre: Pienso, luego existo | Solo sé que no sé nada | Ser o no ser, esa es la cuestión | El respeto al derecho ajeno es la paz | Caminante, no hay camino, se hace camino al andar | Llegué, vi y vencí | La imaginación es más importante que el conocimiento | Dadme un punto de apoyo y moveré el mundo | Conócete a ti mismo | Un pequeño paso para el hombre, un gran salto para la humanidad`];
const read = (block, sep, level) => block.split('\n').flatMap(l => { const i = l.indexOf(':'), hint = l.slice(0, i); return l.slice(i + 1).split(sep).map(t => ({ text: t.trim(), hint, level })); });
/** Respuestas de cada nivel, de 1 a 10. */
export const HANG = [...WORDS.map((b, i) => read(b, ',', i + 1)), ...PHRASES.map((b, i) => read(b, '|', i + 6))];
/** Letra sin acento ni diéresis; la Ñ se queda. */
export const plain = s => s.toUpperCase().normalize('NFD').replace(/(?!\u0303)[\u0300-\u036f]/g, '').normalize('NFC');
export const isLetter = c => /[A-ZÑ]/.test(plain(c));
export const HANG_LEN = 5, HANG_TRIES = 6;
/** Cinco por ronda. En los dos primeros niveles la primera letra ya viene puesta. */
export function hangQuestions(r, level, rec) {
  const l = r.shuffle(HANG[level - 1]).sort((a, b) => rec(a.text) - rec(b.text)).slice(0, HANG_LEN);
  return l.map(o => ({ kind: 'hang', mode: 'hang', id: o.text, diff: level < 4 ? 1 : level < 7 ? 2 : 3, text: o.text, hint: o.hint, given: level < 3 ? [plain(o.text[0])] : [], answer: o.text }));
}
/** Una ronda sin fallos vale lo mismo que en los demás juegos; cada letra equivocada resta un 8 %. */
export const hangPoints = (base, misses) => Math.round(base * 2 * Math.max(0.5, 1 - misses * 0.08));
export const hangSeconds = (q, level) => 45 + q.text.length * 2 - Math.floor(level / 2) * 2;
