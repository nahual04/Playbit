# playbit

PWA de minijuegos: banderas (verdadero/falso deslizando, 3 opciones, voz), trivia, mates, sudoku, sopa de letras, crucigrama, fútbol de mesa, minigolf, billar, pinball, cinco juegos para niños de 5 a 10 años (parejas, contar, sombras, series y palabras) y retos entre jugadores. Se adapta a móvil, tableta y ordenador, en vertical y apaisado.

## Ejecutar

```
npm start          # http://localhost:3000 (Node 22.13 o superior, sin instalar nada)
npm test
```

`PORT` cambia el puerto y `DB_FILE` la ruta de la base SQLite (por defecto `data/playbit.db`).

## Publicar

**Cloudflare (recomendado, plan gratuito).** Sirve la app y la API de ranking y retos (`worker.js`, base D1).

1. En el panel de Cloudflare: Workers & Pages > Create application > GitHub, y elige este repositorio.
2. Nombre `playbit`, sin orden de compilación (build command vacío) y orden de publicación `npx wrangler deploy`.
3. La base se crea en la primera publicación y las tablas en la primera visita. Cada cambio en `main` se publica solo.

Para probarlo en tu equipo: `npm install`, y después `npm run dev:cloudflare` o `npm run test:cloudflare`.

**Servidor propio con Node.** Hace falta disco persistente para la base y HTTPS (sin HTTPS no hay instalación, modo sin conexión ni micrófono). Hay un `Dockerfile`; monta un volumen en `/app/data`.

**GitHub Pages (solo juego en solitario, sin ranking ni retos).** Settings > Pages > Source > Deploy from a branch, rama `main`, carpeta `/ (root)`. El `index.html` de la raíz lleva a `public/`.

`api.js` contiene la API y las tablas, comunes a Node y Cloudflare. Las tablas nuevas se añaden a `SCHEMA` con `IF NOT EXISTS`: en una base ya creada se preparan solas la primera vez que se usan. Una columna nueva sí hay que aplicarla a mano (`npx wrangler d1 execute`).
Al cambiar archivos de `flags`, `fonts` o `icons`, sube la versión `V` de `public/sw.js`. Si cambia `vendor/three-N.js`, dale además un número nuevo: quien ya tiene la app guardada recibiría el viejo.

## Dónde está cada cosa (`public/js`)

- `core.js` puntos, niveles, generadores de preguntas y sudoku (sin interfaz, con pruebas)
- `trivia.js` preguntas: añade filas `[dificultad, imagen, pregunta, correcta, 3 incorrectas]`
- `siluetas.js` silueta de cada dibujo, para encimar los objetos del juego de sombras sin que uno tape a otro
- `kids.js` juegos infantiles: dibujos con su palabra (`ROWS`) y generadores de preguntas; `toys.js` sus modelos 3D
- `palabras.js` palabras, pistas y generadores de la sopa de letras y el crucigrama (sin interfaz, con pruebas); `letras.js` las dos pantallas
- `frases.js` palabras y frases del ahorcado, un bloque por nivel (sin interfaz, con pruebas); `hang.js` la partida
- `squad.js` oleadas con semilla y simulación de Escuadrón (sin interfaz, con pruebas); `aircraft.js` aviones, premios y mar en 3D; `air.js` la partida; `sparks.js` explosiones compartidas con Volantazo
- `trivia.js` y `trivia-mas.js` 360 preguntas de trivia, 120 por dificultad
- `avatares.js` avatares que se desbloquean por nivel (los niveles, en `AVATARS` de `models.js`)
- `road.js` carretera y policía de Volantazo con semilla (sin interfaz, con pruebas); `cars.js` coches, objetos y ciudad en 3D; `drive.js` la partida
- `board.js` tablero, reglas y preguntas de Sabelotodo (sin interfaz, con pruebas); `boardscene.js` tablero, trenes, dado y fichas en 3D; `express.js` portada y partida; `inventos.js` preguntas de inventos
- `pics.js` ilustraciones low poly de las preguntas (la imagen no debe delatar la respuesta)
- `models.js` modelos 3D, avatares y trofeos (con su nivel); `stage.js` los dibuja y da a cada juego su lienzo 3D (`arena`); si la tarjeta gráfica falla, `soft.js` dibuja lo mismo con el procesador
- `store.js` progreso y logros; `backend.js` ranking y retos; `play.js` partidas; `app.js` pantallas
- `splash.js` pantalla de inicio con el avatar del jugador (el cielo y el título están en `index.html`)
- `futbol.js` simulación de Golazo (fútbol de mesa) y `golazo.js` su pantalla; `hoyos.js` generador y física del Minigolf y `golf.js` su pantalla; `deportes.js` sus modelos y `escena.js` la base 3D que comparten
- `billar.js` reglas, física y rival del Billar y `taco.js` su pantalla; `flipper.js` simulación del Pinball y `pinball.js` su pantalla; `salon.js` los modelos de los dos
- `medallas.js` medallas 3D de los logros de largo recorrido (las demás están junto a los modelos de cada juego)
- `party.js` subida de nivel y logros a pantalla completa; `fx.js` sonidos sintetizados, confeti y contadores

## Reglas

- Cada juego tiene 10 niveles. Completar uno abre el siguiente; se ganan de 1 a 3 estrellas según los fallos.
- Hay 3 oportunidades y tiempo límite por pregunta. Sudoku, sopa de letras y crucigrama no tienen oportunidades: se intenta cuanto haga falta mientras quede tiempo para el tablero. Al agotar las oportunidades se pasa al resultado; se conservan los puntos ganados, pero el nivel no se completa.
- Las rondas mezclan los tipos de pregunta: banderas (deslizar, opciones, voz), mates (elegir, escribir, las 4 operaciones), trivia (todos los temas).
- Los juegos infantiles leen la pregunta en voz alta (si el sonido está activado) y tienen un botón para repetirla. Parejas tiene 3 oportunidades y tiempo: un fallo cuesta una solo si era evitable (la segunda carta, o la pareja de la primera, ya se había volteado). Además resta puntos a partir de cierto número de fallos.
- Las rondas en solitario no repiten preguntas hasta agotar las del nivel (el historial se guarda en el dispositivo). En los retos, todos reciben las mismas, y el reto muestra el lugar de cada jugador según sus puntos.
- Volantazo: 4 carriles (2 de ida y 2 de vuelta), 3 corazones y sin final. Cada fila de obstáculos deja al menos un carril limpio (sin autos, barricadas, baches ni aceite), los botes salen de uno en uno y la velocidad sube con la distancia, sin tope. Una patrulla persigue al jugador, avisa y lo embiste por detrás (−1 corazón); se retira tras tres intentos o si se estrella. En un reto, los dos recorren la misma carretera.
- Escuadrón: 3 corazones, sin final y disparo automático. La presión de enemigos y el tamaño de los grupos crecen siempre, y cada minuto llega un zepelín. Cada nivel de disparo mejorado dura 12 segundos (`GUN_TIME`) y la reparación es el premio más raro. Da 1 punto por cada 2 segundos; en un reto gana quien aguanta más tiempo (la marca se guarda en décimas de segundo) y todos reciben las mismas oleadas.
- Sabelotodo: de 2 a 6 jugadores (personas o la app) en el mismo dispositivo, cada uno con su dificultad (Fácil, Medio y Difícil para toda la familia; Experto, Maestro y Genio para adultos, en `expertos.js`). Cada duración tiene tres mapas (`MAPS` en `board.js` y su paisaje, `LANDS`, en `boardscene.js`): Vuelta al mundo en todas, Playa y Desierto en la corta, Montaña nevada y Ciudad en la media, Espacio y Selva en la larga. Se eligen los temas (al menos uno; por defecto, los 8). Si acierta la pregunta conserva el avance; si falla, vuelve a donde estaba. Cada jugador tira una vez por turno. Las señales verdes adelantan y las rojas atrasan sin preguntar, y para ganar hay que responder la pregunta final. La partida se guarda sola; los nombres de los invitados no salen del dispositivo. Solo suma puntos el dueño del perfil (20 por acierto en cualquier dificultad y 50 por ganar). En los retos se juega por turnos entre varios dispositivos (`match.js`): el servidor guarda la partida, tira el dado, hace la pregunta y la corrige, así que se puede salir y volver en cualquier momento. Hay 30 segundos por pregunta, gana quien llega primero a la meta y los puntos se suman al terminar. En un reto abierto se puede entrar hasta la tercera ronda; abandonar cuenta como derrota.
- Notificaciones: la campanita del inicio reúne los retos por aceptar, los turnos pendientes y las novedades. Los avisos push usan Web Push sin servicios de pago (`push.js`): las claves se crean solas la primera vez y viven en la base, nunca en el repositorio. En iPhone y iPad solo llegan con la app en la pantalla de inicio. GitHub Pages no tiene avisos.
- Un perfil en varios dispositivos: Perfil > Unir o pasar mi perfil da un código de un solo uso; si el otro dispositivo ya tenía perfil, el servidor junta puntos, semanas, retos y progreso (`progress.js`). La sesión se guarda también en una cookie, y en iPhone la app instalada desde Safari lleva una llave para abrir el mismo perfil.
- Contar: los dibujos se ven unos segundos, desaparecen y se pregunta cuántos había de un tipo. Sombras: varios objetos (de 2 a 4) forman una sola sombra, pegados, atravesados y girados, y hay que escogerlos todos. Series: patrones, forma y color con orden propio, grupos que crecen y reglas de números; al fallar se explica la regla.
- Sopa de letras: un tema por tablero; se desliza el dedo o se tocan la primera y la última letra. Crucigrama: pista, teclado y letras de ayuda. Los puntos se reparten entre las palabras y cada pista resta (15 % y 8 %), con un mínimo del 40 %. En los retos todos reciben el mismo tablero.
- Ahorcado: 5 respuestas por ronda, palabras del nivel 1 al 5 y frases del 6 al 10. Seis letras falladas gastan una oportunidad; cada letra fallada resta un 8 % del premio. Los acentos no cuentan y la Ñ es otra letra. Su identificador interno sigue siendo `words`.
- Voz: vale el nombre del país dentro de una frase y se toleran errores de escucha parecidos (b/v, s/z, h...). El silencio o el ruido no gastan intento; dos países equivocados, sí. Usa el reconocimiento del navegador (Chrome, Edge y Safari); si no existe o no hay permiso, se escribe.
- Puntos por acierto: 10 en el nivel 1 y 5 más por nivel. Verdadero o falso × 0,6; escribir × 1,4; voz × 1,6.
- Nivel de jugador n: empieza en 250·(n-1)·n puntos (nivel 2: 500, nivel 5: 5,000, nivel 10: 22,500).
- Sudoku: de 60 a 580 puntos. Cada error resta 10 % y cada pista 15 %; hay 3 pistas por tablero.
- Parejas: de 60 a 420 puntos por tablero.
- Volantazo: +5 por bote de gasolina, −10 por barricada, −8 por bache y −5 por charco de aceite (nunca baja de 0) y hasta 1,000 por carrera.
- Ganar un reto: +50. Los retos no abren niveles.

Los puntos los calcula el dispositivo; el servidor limita cada ronda a 900 (1,000 en Volantazo y Escuadrón), pero no impide que alguien con conocimientos técnicos se invente rondas. Si el ranking llega a tener premios, hay que validar las respuestas en el servidor.

Créditos: Three.js (MIT), flag-icons (MIT), world-countries (ODbL), Phosphor Icons (MIT), Figtree y Modak (OFL).
