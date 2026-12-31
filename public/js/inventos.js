// Preguntas de inventos y tecnología para Sabelotodo. Una por línea: dificultad|pregunta|correcta|incorrecta|incorrecta|incorrecta
export const INVENTOS = `1|¿Qué aparato sirve para hablar con alguien que está lejos?|El teléfono|La lavadora|El microondas|La plancha
1|¿Qué aparato mantiene fría la comida?|El refrigerador|El horno|La licuadora|La tostadora
1|¿Cuántas ruedas tiene una bicicleta?|2|3|4|1
1|¿Qué hace avanzar a un velero?|El viento|La gasolina|El carbón|Las pilas
1|¿Qué vehículo se usa para viajar al espacio?|El cohete|El globo|El tren|El submarino
1|¿Con qué herramienta se clava un clavo?|El martillo|La sierra|El destornillador|Las tijeras
1|¿Qué aparato nos dice la hora?|El reloj|La báscula|La regla|El termómetro
1|¿Con qué parte de la computadora se escriben las letras?|El teclado|La pantalla|La bocina|La cámara
1|¿Qué vehículo navega por debajo del agua?|El submarino|La lancha|El helicóptero|El tractor
1|¿Qué instrumento señala el norte?|La brújula|El martillo|La balanza|El reloj de arena
1|¿Qué convierte un panel solar en electricidad?|La luz del Sol|La lluvia|El ruido|El humo
1|¿Qué usa un paracaidista para bajar despacio?|El paracaídas|El paraguas|La bufanda|El trampolín
2|¿Quién patentó el teléfono en 1876?|Alexander Graham Bell|Thomas Edison|Nikola Tesla|Guglielmo Marconi
2|¿Qué hermanos lograron el primer vuelo controlado de un avión con motor?|Los Wright|Los Lumière|Los Montgolfier|Los Grimm
2|¿Quién desarrolló en Europa la imprenta de tipos móviles?|Johannes Gutenberg|Leonardo da Vinci|Galileo Galilei|Isaac Newton
2|¿En qué país se inventó el papel?|China|Grecia|Italia|Francia
2|¿Qué inventaron los hermanos Montgolfier?|El globo aerostático|El avión|El submarino|La bicicleta
2|¿Qué significan las letras WWW de internet?|World Wide Web|World Web Wireless|Wide World Work|Web Without Wires
2|¿Quién inventó la pila eléctrica?|Alessandro Volta|Marie Curie|Louis Pasteur|Charles Darwin
2|¿Cómo se llama el sistema de lectura con puntos en relieve?|Braille|Morse|Taquigrafía|Jeroglífico
2|¿Qué código envía mensajes con puntos y rayas?|El código morse|El código de barras|El código postal|El código QR
2|¿Quién inventó la dinamita?|Alfred Nobel|Albert Einstein|Henry Ford|Benjamin Franklin
2|¿Qué energía movía las primeras locomotoras?|El vapor|La gasolina|La electricidad|El diésel
2|¿Qué invento presentaron los hermanos Lumière en 1895?|El cinematógrafo|La radio|La televisión|El teléfono
3|¿Quién creó la World Wide Web?|Tim Berners-Lee|Bill Gates|Steve Jobs|Alan Turing
3|¿Quién descubrió la penicilina en 1928?|Alexander Fleming|Louis Pasteur|Robert Koch|Edward Jenner
3|¿Quién publicó en 1843 el que se considera el primer programa informático?|Ada Lovelace|Grace Hopper|Hedy Lamarr|Marie Curie
3|¿Quién descubrió los rayos X en 1895?|Wilhelm Röntgen|Marie Curie|Max Planck|Nikola Tesla
3|¿Qué desarrolló el mexicano Guillermo González Camarena?|Un sistema de televisión a color|El teléfono celular|El radar|La fotocopiadora
3|¿Quién inventó el pararrayos?|Benjamin Franklin|Michael Faraday|Alessandro Volta|James Watt
3|¿En qué año se lanzó el Sputnik 1, el primer satélite artificial?|1957|1969|1945|1961
3|¿Quién creó la vacuna contra la viruela?|Edward Jenner|Louis Pasteur|Alexander Fleming|Jonas Salk
3|¿Qué ingeniero mejoró de forma decisiva la máquina de vapor en el siglo XVIII?|James Watt|Henry Ford|Rudolf Diesel|Thomas Edison
3|¿De qué elemento están hechos casi todos los chips de computadora?|Silicio|Cobre|Oro|Aluminio
3|¿Qué fibra sintética creó el equipo de Wallace Carothers en 1935?|El nailon|La lana|El algodón|La seda
3|¿Qué inspiró la invención del velcro?|Unas semillas que se pegan a la ropa|Las telarañas|Las escamas de los peces|Las alas de los murciélagos`.split('\n').map(l => l.split('|')).map(([diff, q, ...options]) => ({ diff: +diff, q, answer: options[0], options }));
