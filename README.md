# playbit

PWA de minijuegos: banderas (verdadero/falso deslizando, 3 opciones, voz), trivia, mates, sudoku y retos entre jugadores.

## Ejecutar

```
npm start          # http://localhost:3000 (Node 22.13 o superior, sin instalar nada)
npm test
```

`PORT` cambia el puerto y `DB_FILE` la ruta de la base SQLite (por defecto `data/playbit.db`).

## Publicar

Hace falta un alojamiento que ejecute Node, con **disco persistente** para la base y **HTTPS** (sin HTTPS no hay instalación, modo sin conexión ni micrófono). Hay un `Dockerfile`; monta un volumen en `/app/data`.
En un alojamiento solo estático los juegos funcionan, pero no el ranking ni los retos.

**GitHub Pages:** `.github/workflows/pages.yml` publica `public/` con cada cambio en `main`. Se activa una vez en Settings > Pages > Source > GitHub Actions.
Al cambiar archivos de `vendor`, `flags`, `fonts` o `icons`, sube la versión `V` de `public/sw.js`.

## Dónde está cada cosa (`public/js`)

- `core.js` puntos, niveles, generadores de preguntas y sudoku (sin interfaz, con pruebas)
- `trivia.js` preguntas: añade filas `[dificultad, imagen, pregunta, correcta, 3 incorrectas]`
- `pics.js` ilustraciones low poly de las preguntas (la imagen no debe delatar la respuesta)
- `models.js` modelos 3D, avatares y trofeos (con su nivel); `stage.js` los dibuja
- `store.js` progreso y logros; `backend.js` ranking y retos; `play.js` partidas; `app.js` pantallas
- `splash.js` pantalla de inicio con el avatar del jugador (el cielo y el título están en `index.html`)
- `party.js` subida de nivel y logros a pantalla completa; `fx.js` sonidos sintetizados, confeti y contadores

## Reglas

- Cada juego tiene 10 niveles. Completar uno abre el siguiente; se ganan de 1 a 3 estrellas según los fallos.
- Hay 3 oportunidades y tiempo límite por pregunta (en sudoku, por tablero). Al agotar las oportunidades se pasa al resultado; se conservan los puntos ganados, pero el nivel no se completa.
- Las rondas mezclan los tipos de pregunta: banderas (deslizar, opciones, voz), mates (elegir, escribir, las 4 operaciones), trivia (todos los temas).
- Puntos por acierto: 10 en el nivel 1 y 5 más por nivel. Verdadero o falso × 0,6; escribir × 1,4; voz × 1,6.
- Nivel de jugador n: empieza en 250·(n-1)·n puntos (nivel 2: 500, nivel 5: 5000, nivel 10: 22 500).
- Sudoku: de 60 a 580 puntos. Cada error resta 10 % y cada pista 15 %; hay 3 pistas por tablero.
- Ganar un reto: +50. Los retos no abren niveles.

Los puntos los calcula el dispositivo; el servidor limita cada ronda a 900, pero no impide que alguien con conocimientos técnicos se invente rondas. Si el ranking llega a tener premios, hay que validar las respuestas en el servidor.

Créditos: Three.js (MIT), flag-icons (MIT), world-countries (ODbL), Phosphor Icons (MIT), Figtree y Modak (OFL).
