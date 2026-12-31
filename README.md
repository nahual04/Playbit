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
Al cambiar archivos de `vendor`, `flags`, `fonts` o `icons`, sube la versión `V` de `public/sw.js`.

## Dónde está cada cosa (`public/js`)

- `core.js` puntos, niveles, generadores de preguntas y sudoku (sin interfaz, con pruebas)
- `trivia.js` preguntas: añade filas `[dificultad, pregunta, correcta, 3 incorrectas]`
- `models.js` modelos 3D, avatares y trofeos (con su nivel); `stage.js` los dibuja
- `store.js` progreso y logros; `backend.js` ranking y retos; `play.js` partidas; `app.js` pantallas

## Reglas

- Puntos por acierto: fácil 10, medio 20, difícil 30. Verdadero/falso vale la mitad; voz y escribir, un 50 % más.
- Nivel n: empieza en 50·(n-1)·n puntos (nivel 2: 100, nivel 5: 1000, nivel 10: 4500).
- Sudoku: 13 niveles, de 40 a 350 puntos. Cada error resta 5 % y cada pista 15 %.
- Ganar un reto: +50.

Los puntos los calcula el dispositivo; el servidor limita cada ronda a 450, pero no impide que alguien con conocimientos técnicos se invente rondas. Si el ranking llega a tener premios, hay que validar las respuestas en el servidor.

Créditos: Three.js (MIT), flag-icons (MIT), world-countries (ODbL), Phosphor Icons (MIT), Figtree (OFL).
