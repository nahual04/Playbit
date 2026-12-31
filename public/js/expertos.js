// Preguntas para adultos de Sabelotodo: niveles 4 (Experto), 5 (Maestro) y 6 (Genio). Una por línea: pregunta|correcta|incorrecta|incorrecta|incorrecta
const Q = {
  ciencia: [`¿Qué escala mide lo ácida que es una sustancia?|La escala de pH|La escala de Mohs|La escala Kelvin|La escala de Beaufort
¿Qué glándula produce la melatonina?|La glándula pineal|La tiroides|El timo|La glándula suprarrenal
¿Qué metal forma el bronce junto con el cobre?|Estaño|Zinc|Níquel|Plomo
¿Qué tipo de enlace químico comparte electrones entre átomos?|Covalente|Iónico|Metálico|Puente de hidrógeno
¿Entre qué planetas está el cinturón principal de asteroides?|Marte y Júpiter|La Tierra y Marte|Júpiter y Saturno|Saturno y Urano
¿Qué unidad mide la capacidad eléctrica de un condensador?|Faradio|Henrio|Tesla|Weber
¿Qué parte del cerebro coordina el equilibrio y los movimientos finos?|El cerebelo|El hipotálamo|El hipocampo|El tálamo
¿Qué enfermedad aparece por falta de vitamina C?|El escorbuto|El raquitismo|El beriberi|La pelagra
¿Cómo se llama el paso directo de sólido a gas?|Sublimación|Condensación|Fusión|Evaporación
¿Qué luna de Saturno tiene una atmósfera densa?|Titán|Encélado|Mimas|Rea
¿Qué células de la retina permiten ver los colores?|Los conos|Los bastones|Las neuronas espejo|Los melanocitos
¿A qué científico se debe la ley de conservación de la masa?|Antoine Lavoisier|John Dalton|Robert Boyle|Amedeo Avogadro`,
  `¿Qué elemento líquido a temperatura ambiente pertenece a los halógenos?|Bromo|Mercurio|Yodo|Cloro
¿Quién formuló el principio de incertidumbre?|Werner Heisenberg|Niels Bohr|Erwin Schrödinger|Max Planck
¿Qué base del ARN ocupa el lugar de la timina?|Uracilo|Adenina|Citosina|Guanina
¿Qué hormona liberan las glándulas suprarrenales ante el estrés prolongado?|Cortisol|Insulina|Melatonina|Glucagón
¿Qué gas noble se detectó en el Sol antes que en la Tierra?|Helio|Neón|Argón|Kriptón
¿Qué ley relaciona la presión y el volumen de un gas a temperatura constante?|Ley de Boyle|Ley de Charles|Ley de Ohm|Ley de Hooke
¿Qué ácido produce el estómago?|Ácido clorhídrico|Ácido sulfúrico|Ácido nítrico|Ácido cítrico
¿Qué nervio controla el diafragma?|El frénico|El vago|El ciático|El trigémino
¿Cuál es la gran galaxia espiral más cercana a la Vía Láctea?|Andrómeda|La del Triángulo|La del Sombrero|La del Remolino
¿Qué teoría propuso Alfred Wegener en 1912?|La deriva continental|El Big Bang|La selección natural|La teoría celular
¿Qué mide la escala de Mohs?|La dureza de los minerales|La fuerza del viento|La intensidad del sonido|La energía de los sismos
¿A qué velocidad aproximada viaja la luz en el vacío?|300,000 km/s|30,000 km/s|3,000 km/s|3,000,000 km/s`,
  `¿Qué elemento químico tiene el símbolo W?|Tungsteno|Vanadio|Itrio|Bismuto
¿Qué constante vale aproximadamente 6.022 × 10²³?|El número de Avogadro|La constante de Planck|La constante de Boltzmann|El número de Reynolds
¿Cómo se llama la masa máxima de una enana blanca estable?|Límite de Chandrasekhar|Límite de Roche|Radio de Schwarzschild|Límite de Eddington
¿Qué partícula transmite la fuerza electromagnética?|El fotón|El gluon|El bosón W|El bosón de Higgs
¿Por explicar qué recibió Einstein el premio Nobel?|El efecto fotoeléctrico|La relatividad general|La relatividad especial|El movimiento browniano
¿Qué enzima fabrica ARN a partir del ADN?|ARN polimerasa|ADN ligasa|Helicasa|Transcriptasa inversa
¿Cuál es el elemento más electronegativo?|Flúor|Oxígeno|Cloro|Nitrógeno
¿Quién demostró el vínculo entre simetrías y leyes de conservación?|Emmy Noether|Sofia Kovalévskaya|Maryam Mirzakhani|Hipatia
¿En qué parte del riñón se filtra la sangre?|El glomérulo|El uréter|La pelvis renal|El asa de Henle
¿Qué proyecto publicó en 2019 la primera imagen de un agujero negro?|Event Horizon Telescope|Hubble|James Webb|Chandra
¿Qué isótopo se usa para fechar restos orgánicos antiguos?|Carbono 14|Uranio 235|Cobalto 60|Yodo 131
¿Qué partícula se deduce de la ecuación de Dirac y se descubrió en 1932?|El positrón|El neutrino|El muon|El fotón`],
  historia: [`¿En qué año se disolvió la Unión Soviética?|1991|1989|1985|1993
¿Quién fue el primer emperador del Sacro Imperio, coronado en el año 962?|Otón I|Federico Barbarroja|Enrique IV|Carlos V
¿Qué plan estadounidense ayudó a reconstruir Europa tras 1945?|El Plan Marshall|El Plan Dawes|El New Deal|El Plan Schuman
¿Quién fue el último tlatoani de Tenochtitlan?|Cuauhtémoc|Moctezuma Xocoyotzin|Cuitláhuac|Nezahualcóyotl
¿Qué sultán otomano conquistó Constantinopla?|Mehmed II|Solimán el Magnífico|Selim I|Bayaceto I
¿Quién reinaba en Inglaterra cuando fracasó la Armada Invencible?|Isabel I|Victoria|María I|Enrique VIII
¿Qué líder soviético impulsó la perestroika?|Mijaíl Gorbachov|Nikita Jruschov|Leonid Brézhnev|Iósif Stalin
¿En qué isla murió Napoleón?|Santa Elena|Elba|Córcega|Malta
¿Qué presidente mexicano expropió el petróleo en 1938?|Lázaro Cárdenas|Plutarco Elías Calles|Benito Juárez|Porfirio Díaz
¿En qué siglo llegó la peste negra a Europa?|Siglo XIV|Siglo XII|Siglo XVI|Siglo XVIII
¿Quién fue el primer presidente negro de Sudáfrica?|Nelson Mandela|Desmond Tutu|Thabo Mbeki|Steve Biko
¿Qué código de leyes se grabó en una estela en Babilonia?|El de Hammurabi|El de Justiniano|Las Doce Tablas|Las Siete Partidas`,
  `¿Qué paz puso fin a la guerra de los Treinta Años?|La de Westfalia|La de Utrecht|La de Augsburgo|La de Amiens
¿Qué faraón impuso el culto a Atón?|Akenatón|Ramsés II|Tutmosis III|Keops
¿Qué batalla dio a Alejandro Magno la victoria decisiva sobre Darío III?|Gaugamela|Maratón|Salamina|Queronea
¿Quién unificó China en el 221 a. C.?|Qin Shi Huang|Kublai Kan|Confucio|Sun Yat-sen
¿Qué dinastía reinaba en Rusia en 1917?|Los Románov|Los Habsburgo|Los Ruríkidas|Los Borbones
¿En qué ciudad fue asesinado el archiduque Francisco Fernando?|Sarajevo|Viena|Belgrado|Praga
¿Qué revolucionario proclamó el Plan de Ayala en 1911?|Emiliano Zapata|Francisco Villa|Francisco I. Madero|Venustiano Carranza
¿Qué emperador romano promulgó el Edicto de Milán?|Constantino|Teodosio|Diocleciano|Marco Aurelio
¿Qué país aprobó el voto femenino en 1893?|Nueva Zelanda|Finlandia|Noruega|Francia
¿Qué guerra terminó con la caída de Saigón?|La de Vietnam|La de Corea|La de los Seis Días|La del Golfo
¿Quién completó en 1522 la primera vuelta al mundo como capitán?|Juan Sebastián Elcano|Fernando de Magallanes|Vasco da Gama|Américo Vespucio
¿Qué república gobernaba un dux y dominó el Adriático?|Venecia|Florencia|Milán|Siena`,
  `¿Qué noble dirigió a los astures en la batalla de Covadonga?|Don Pelayo|El Cid|Alfonso X|Fernán González
¿Qué rey inglés selló la Carta Magna en 1215?|Juan sin Tierra|Ricardo Corazón de León|Enrique II|Eduardo I
¿En qué batalla de 1525 fue capturado Francisco I de Francia?|Pavía|Mühlberg|Lepanto|San Quintín
¿Quién fue la esposa del emperador bizantino Justiniano?|Teodora|Irene|Zoe|Helena
¿En qué año se firmó la Paz de Westfalia?|1648|1618|1713|1555
¿Qué rey asirio reunió la gran biblioteca de Nínive?|Asurbanipal|Sargón II|Nabucodonosor II|Tiglatpileser III
¿Qué conferencia de 1884 y 1885 reguló el reparto de África?|La de Berlín|La de Viena|La de Yalta|La de Bandung
¿Cuál fue la última dinastía imperial de China?|Qing|Ming|Song|Tang
¿Qué general romano venció a Aníbal en Zama?|Escipión el Africano|Fabio Máximo|Cayo Mario|Pompeyo
¿Qué líder jacobino cayó en la reacción de Termidor?|Robespierre|Danton|Marat|Mirabeau
¿Qué tratado de 1848 puso fin a la guerra entre México y Estados Unidos?|Guadalupe Hidalgo|Bucareli|Córdoba|La Mesilla
¿Cuál fue la capital del Imperio mongol con Ogodei?|Karakórum|Samarcanda|Pekín|Bagdad`],
  geografia: [`¿Cuál es la capital de Sri Lanka donde está el Parlamento?|Sri Jayawardenepura Kotte|Kandy|Galle|Jaffna
¿Qué ciudad es la sede del gobierno de los Países Bajos?|La Haya|Ámsterdam|Róterdam|Utrecht
¿Qué estrecho separa la isla de Tasmania de Australia?|Bass|Cook|Torres|Magallanes
¿Por cuál de estas ciudades pasa el Danubio?|Budapest|Praga|Múnich|Milán
¿Qué lago comparten Suiza y Francia?|Lemán|Constanza|Como|Balatón
¿En qué país está Tombuctú?|Malí|Níger|Chad|Marruecos
¿Cuál es el país más pequeño de América del Sur?|Surinam|Uruguay|Guyana|Ecuador
¿Qué montes separan tradicionalmente Europa de Asia?|Los Urales|Los Alpes|Los Cárpatos|Los Pirineos
¿Qué desierto está en el norte de Chile?|Atacama|Gobi|Kalahari|Sonora
¿Qué río atraviesa Bagdad?|Tigris|Éufrates|Nilo|Jordán
¿Qué cordillera cruza Marruecos, Argelia y Túnez?|El Atlas|El Cáucaso|Los Zagros|Los Balcanes
¿Cuál es el estado más extenso de México?|Chihuahua|Sonora|Coahuila|Durango`,
  `¿Cuál es la capital de Kirguistán?|Biskek|Dusambé|Asjabad|Taskent
¿Qué enclave angoleño está separado del resto del país?|Cabinda|Ceuta|Oecusse|Najicheván
¿Cuál es la capital de Tayikistán?|Dusambé|Biskek|Kabul|Bakú
¿Cuál es el punto más bajo de la superficie en tierra firme?|La orilla del mar Muerto|El valle de la Muerte|La depresión de Danakil|La orilla del mar Caspio
¿Qué estrecho separa Sumatra de la península malaya?|Malaca|La Sonda|Ormuz|Torres
¿Cuál es el río más largo de Europa?|Volga|Danubio|Rin|Dniéper
¿A qué país pertenece la isla de Socotra?|Yemen|Omán|Somalia|Madagascar
¿Cuál es la montaña más alta de América del Norte?|Denali|Pico de Orizaba|Monte Logan|Monte Whitney
¿En qué país está Angkor Wat?|Camboya|Tailandia|Vietnam|Laos
¿Cuál es la capital de Nigeria?|Abuya|Lagos|Kano|Ibadán
¿Qué países se reparten la isla de Borneo?|Indonesia, Malasia y Brunéi|Indonesia y Filipinas|Malasia y Tailandia|Indonesia, Malasia y Singapur
¿En qué país nace el Nilo Azul?|Etiopía|Sudán|Uganda|Egipto`,
  `¿Cuál es la capital de Comoras?|Moroni|Victoria|Mamoudzou|Port Louis
¿Cuál es la capital de Bután?|Timbu|Katmandú|Malé|Daca
¿Qué dos países solo limitan con países sin mar?|Liechtenstein y Uzbekistán|Suiza y Austria|Mongolia y Nepal|Bolivia y Paraguay
¿En qué país está el volcán Cotopaxi?|Ecuador|Perú|Colombia|Chile
¿Qué lago salado africano se tiñe de rojo y está en el norte de Tanzania?|Natron|Turkana|Malaui|Chad
¿Cuál es la capital de Palaos?|Ngerulmud|Koror|Majuro|Funafuti
¿En qué archipiélago está Longyearbyen?|Svalbard|Islas Feroe|Azores|Aleutianas
¿Qué río alimenta el mar de Aral?|Sir Daria|Volga|Ural|Obi
¿Cuál es el punto más profundo conocido del océano?|El abismo Challenger|La fosa de Java|La fosa de Puerto Rico|La fosa de Atacama
¿Cuál es la capital constitucional de Bolivia?|Sucre|La Paz|Cochabamba|Santa Cruz de la Sierra
¿De qué país es capital Paramaribo?|Surinam|Guyana|Belice|Trinidad y Tobago
¿Qué desierto ocupa gran parte de Botsuana?|Kalahari|Namib|Nubia|Karakum`],
  arte: [`¿Quién escribió «La región más transparente»?|Carlos Fuentes|Octavio Paz|Mariano Azuela|José Revueltas
¿Quién pintó «El hijo del hombre», con una manzana frente al rostro?|René Magritte|Salvador Dalí|Max Ernst|Giorgio de Chirico
¿Quién compuso «Cuadros de una exposición»?|Modest Músorgski|Aleksandr Borodín|Piotr Chaikovski|Nikolái Rimski-Kórsakov
¿Quién esculpió los grandes móviles de metal del siglo XX?|Alexander Calder|Henry Moore|Constantin Brâncuși|Alberto Giacometti
¿Quién escribió la obra de teatro «El jardín de los cerezos»?|Antón Chéjov|León Tolstói|Nikolái Gógol|Iván Turguénev
¿Quién pintó «Noctámbulos», con un bar de noche?|Edward Hopper|Andrew Wyeth|Grant Wood|Jackson Pollock
¿Quién dirigió «Psicosis»?|Alfred Hitchcock|Stanley Kubrick|Orson Welles|Billy Wilder
¿En qué museo está «La ronda de noche» de Rembrandt?|Rijksmuseum|Museo del Prado|Louvre|Galería Uffizi
¿Quién escribió «La montaña mágica»?|Thomas Mann|Hermann Hesse|Günter Grass|Bertolt Brecht
¿Qué ópera cuenta la historia de una cigarrera de Sevilla?|Carmen|Tosca|Aida|La traviata
¿Quién escribió «El túnel»?|Ernesto Sabato|Julio Cortázar|Adolfo Bioy Casares|Roberto Arlt
¿Quién pintó «La escuela de Atenas»?|Rafael|Miguel Ángel|Tiziano|Caravaggio`,
  `¿Quién compuso «La consagración de la primavera»?|Ígor Stravinski|Serguéi Prokófiev|Dmitri Shostakóvich|Serguéi Rajmáninov
¿Quién pintó «La balsa de la Medusa»?|Théodore Géricault|Eugène Delacroix|Jacques-Louis David|Gustave Courbet
¿Quién escribió la novela «Ulises»?|James Joyce|Oscar Wilde|T. S. Eliot|Samuel Beckett
¿Quién pintó «El hombre de fuego» en el Hospicio Cabañas?|José Clemente Orozco|Diego Rivera|David Alfaro Siqueiros|Rufino Tamayo
¿Quién dirigió «El séptimo sello»?|Ingmar Bergman|Federico Fellini|Akira Kurosawa|Andréi Tarkovski
¿Qué arquitecto diseñó la Casa de la Cascada?|Frank Lloyd Wright|Le Corbusier|Mies van der Rohe|Walter Gropius
¿Quién escribió «La señora Dalloway»?|Virginia Woolf|Jane Austen|Emily Brontë|Agatha Christie
¿Quién compuso la ópera «Tosca»?|Giacomo Puccini|Giuseppe Verdi|Gioachino Rossini|Gaetano Donizetti
¿Quién pintó «Impresión, sol naciente»?|Claude Monet|Édouard Manet|Auguste Renoir|Edgar Degas
¿De qué pintor son las «Pinturas negras»?|Francisco de Goya|Diego Velázquez|El Greco|Francisco de Zurbarán
¿Quién escribió «El laberinto de la soledad»?|Octavio Paz|Alfonso Reyes|Juan Rulfo|Carlos Fuentes
¿Quién escribió «Madame Bovary»?|Gustave Flaubert|Honoré de Balzac|Stendhal|Émile Zola`,
  `¿Quién compuso «El anillo del nibelungo»?|Richard Wagner|Richard Strauss|Gustav Mahler|Carl Maria von Weber
¿Quién pintó «El matrimonio Arnolfini»?|Jan van Eyck|Rogier van der Weyden|Hans Memling|Hans Holbein
¿Quién esculpió «El éxtasis de santa Teresa»?|Gian Lorenzo Bernini|Antonio Canova|Benvenuto Cellini|Donatello
¿Quién escribió «El hombre sin atributos»?|Robert Musil|Thomas Mann|Hermann Broch|Stefan Zweig
¿Quién proyectó la cúpula de la catedral de Florencia?|Filippo Brunelleschi|Donato Bramante|Leon Battista Alberti|Andrea Palladio
¿Quién pintó «Blanco sobre blanco»?|Kazimir Malévich|Piet Mondrian|Mark Rothko|Aleksandr Ródchenko
¿Quién dirigió «Cuentos de Tokio»?|Yasujiro Ozu|Akira Kurosawa|Kenji Mizoguchi|Nagisa Oshima
¿Quién escribió «Farabeuf»?|Salvador Elizondo|Juan García Ponce|Sergio Pitol|Fernando del Paso
¿Qué compositor creó el método dodecafónico?|Arnold Schönberg|Karlheinz Stockhausen|Béla Bartók|Claude Debussy
¿Quién escribió «El maestro y Margarita»?|Mijaíl Bulgákov|Borís Pasternak|Vladímir Nabókov|Maksim Gorki
¿Qué arquitecto mexicano ganó el premio Pritzker en 1980?|Luis Barragán|Teodoro González de León|Pedro Ramírez Vázquez|Ricardo Legorreta
¿Quién escribió el «Decamerón»?|Giovanni Boccaccio|Francesco Petrarca|Dante Alighieri|Ludovico Ariosto`],
  deporte: [`¿Cuántos puntos vale un ensayo en el rugby de 15 jugadores?|5|4|6|7
¿Qué selección ganó la Eurocopa de 2004?|Grecia|Portugal|Francia|República Checa
¿Qué tenista ha ganado más veces Roland Garros?|Rafael Nadal|Roger Federer|Novak Djokovic|Björn Borg
¿Dónde fueron los Juegos Olímpicos de 1988?|Seúl|Los Ángeles|Moscú|Barcelona
¿Qué nadador ganó siete oros en Múnich 1972?|Mark Spitz|Matt Biondi|Johnny Weissmuller|Roland Matthes
¿Con qué nombre nació Muhammad Ali?|Cassius Clay|Joe Frazier|George Foreman|Sonny Liston
¿Qué boxeador se retiró invicto con 49 victorias como campeón de peso pesado?|Rocky Marciano|Joe Louis|Mike Tyson|Jack Dempsey
¿En qué país está el circuito de Monza?|Italia|Francia|España|Bélgica
¿Qué club ganó las cinco primeras Copas de Europa de fútbol?|Real Madrid|AC Milan|Benfica|Bayern de Múnich
¿De qué color es la camiseta del líder del Giro de Italia?|Rosa|Amarilla|Roja|Verde
¿A cuántos puntos se juega un set normal de voleibol?|25|21|15|30
¿En qué ciudad se corre el Kentucky Derby?|Louisville|Lexington|Nashville|Baltimore`,
  `¿Qué fútbolista fue el único en ganar tres Mundiales como jugador?|Pelé|Garrincha|Cafú|Diego Maradona
¿Dónde fueron los primeros Juegos Olímpicos de Invierno?|Chamonix|Sankt Moritz|Innsbruck|Oslo
¿Quién fue el primer piloto con siete títulos de Fórmula 1?|Michael Schumacher|Juan Manuel Fangio|Alain Prost|Ayrton Senna
¿Qué finlandés ganó cinco oros en atletismo en París 1924?|Paavo Nurmi|Ville Ritola|Hannes Kolehmainen|Lasse Virén
¿A qué ciclista apodaron «el Caníbal»?|Eddy Merckx|Bernard Hinault|Jacques Anquetil|Miguel Induráin
¿Qué tenista ganó en 1988 los cuatro grandes y el oro olímpico?|Steffi Graf|Martina Navratilova|Monica Seles|Chris Evert
¿Qué atleta popularizó el salto de altura de espaldas?|Dick Fosbury|Javier Sotomayor|Bob Beamon|Valeri Brúmel
¿Quién venció a Borís Spaski en el Mundial de ajedrez de 1972?|Bobby Fischer|Anatoli Kárpov|Garri Kaspárov|Tigrán Petrosián
¿Qué trofeo disputan las selecciones masculinas de tenis desde 1900?|Copa Davis|Copa Ryder|Copa Stanley|Copa Libertadores
¿Qué clavadista mexicano ganó cuatro medallas olímpicas?|Joaquín Capilla|Fernando Platas|Carlos Girón|Rommel Pacheco
¿Cuánto pesa la bala en la prueba olímpica masculina?|7.26 kg|5 kg|6 kg|8.5 kg
¿Qué selección perdió las finales de los Mundiales de 1974 y 1978?|Países Bajos|Alemania Federal|Italia|Brasil`,
  `¿Quién batió en 1991 el récord de salto de longitud con 8.95 metros?|Mike Powell|Carl Lewis|Bob Beamon|Iván Pedroso
¿Quién ganó 5,000 metros, 10,000 metros y maratón en Helsinki 1952?|Emil Zátopek|Paavo Nurmi|Abebe Bikila|Vladímir Kuts
¿Quién ganó descalzo el maratón olímpico de 1960?|Abebe Bikila|Haile Gebrselassie|Mamo Wolde|Kenenisa Bekele
¿Qué jugador anotó 100 puntos en un partido de la NBA?|Wilt Chamberlain|Kobe Bryant|Michael Jordan|Kareem Abdul-Jabbar
¿Quién fue el primer campeón mundial oficial de ajedrez?|Wilhelm Steinitz|Emanuel Lasker|Paul Morphy|José Raúl Capablanca
¿Quién marcó el gol del triunfo en el «Maracanazo»?|Alcides Ghiggia|Juan Alberto Schiaffino|Obdulio Varela|Óscar Míguez
¿Quién ganó el primer Mundial de Fórmula 1, en 1950?|Giuseppe Farina|Juan Manuel Fangio|Alberto Ascari|Stirling Moss
¿Qué tenista ganó dos veces los cuatro grandes en un mismo año?|Rod Laver|Don Budge|Björn Borg|Roy Emerson
¿Qué lanzador tiene más ponches en las Grandes Ligas?|Nolan Ryan|Randy Johnson|Roger Clemens|Cy Young
¿Qué mexicano ganó los 50 km de marcha en Los Ángeles 1984?|Raúl González|Ernesto Canto|Daniel Bautista|Carlos Mercenario
¿Quién ganó el primer Balón de Oro, en 1956?|Stanley Matthews|Alfredo Di Stéfano|Raymond Kopa|Ferenc Puskás
¿Qué gimnasta ganó 18 medallas olímpicas?|Larisa Latýnina|Nadia Comăneci|Simone Biles|Věra Čáslavská`],
  naturaleza: [`¿Qué ciencia estudia los hongos?|Micología|Botánica|Entomología|Ictiología
¿Dónde viven los lémures en estado salvaje?|Madagascar|Borneo|Sri Lanka|Nueva Guinea
¿Cuál es el reptil más grande del mundo?|El cocodrilo marino|La anaconda verde|El dragón de Komodo|La tortuga laúd
¿Qué planta atrapa insectos cerrando sus hojas de golpe?|La venus atrapamoscas|La drosera|La nepente|La sarracenia
¿Qué estudia la ornitología?|Las aves|Los insectos|Los peces|Los reptiles
¿Qué tipo de animal es el ajolote?|Anfibio|Reptil|Pez|Crustáceo
¿Cuántos pares de patas tiene un arácnido?|4|3|5|6
¿Qué gas de efecto invernadero expulsan las vacas al digerir?|Metano|Ozono|Helio|Argón
¿De qué flor se obtiene el azafrán?|De un crocus|Del girasol|De la amapola|Del jazmín
¿Cuántas vértebras tiene el cuello de una jirafa?|7|14|21|12
¿Qué insecto transmite el paludismo?|El mosquito Anopheles|La mosca tse-tse|La pulga|La chinche
¿Qué felino no puede retraer del todo las garras?|El guepardo|El leopardo|El jaguar|El puma`,
  `¿Cómo se llama el letargo de algunos animales en tiempos de calor o sequía?|Estivación|Hibernación|Migración|Muda
¿Qué metal da el color azul a la sangre de los pulpos?|Cobre|Hierro|Zinc|Cobalto
¿Qué ave viaja cada año del Ártico a la Antártida?|El charrán ártico|La cigüeña blanca|El albatros errante|La golondrina común
¿En qué era vivieron los grandes dinosaurios?|Mesozoica|Paleozoica|Cenozoica|Arcaica
¿Cómo se llama la relación en la que las dos especies se benefician?|Mutualismo|Parasitismo|Comensalismo|Depredación
¿Qué tejido de las plantas lleva el agua desde las raíces?|El xilema|El floema|La epidermis|El parénquima
¿Qué mamífero tiene el cuerpo cubierto de escamas de queratina?|El pangolín|El armadillo|El erizo|El ornitorrinco
¿Dónde vive la vaquita marina?|En el golfo de California|En el golfo de México|En el mar Caribe|En el mar Mediterráneo
¿Qué ave caza de noche guiándose sobre todo por el oído?|La lechuza común|El halcón peregrino|El cernícalo|El milano real
¿A qué grupo pertenecen las estrellas y los erizos de mar?|Equinodermos|Moluscos|Cnidarios|Crustáceos
¿Quién llegó a la idea de la selección natural al mismo tiempo que Darwin?|Alfred Russel Wallace|Jean-Baptiste Lamarck|Gregor Mendel|Alexander von Humboldt
¿Cómo se llama el suelo que permanece helado todo el año?|Permafrost|Taiga|Humus|Morrena`,
  `¿Qué diminuto animal ha sobrevivido expuesto al vacío del espacio?|El tardígrado|La pulga de agua|El copépodo|El ácaro
¿Con qué periodo terminó la mayor extinción conocida?|Pérmico|Cretácico|Jurásico|Devónico
¿Qué pez se creía extinto hasta que apareció uno en 1938?|El celacanto|El esturión|La lamprea|El pez luna
¿Qué reptil de Nueva Zelanda es el único superviviente de su orden?|El tuátara|El varano|La iguana marina|El basilisco
¿Qué árbol es el único superviviente de su grupo y se considera un fósil viviente?|El ginkgo|El roble|El olmo|El abedul
¿Cuál es el nombre científico del lobo?|Canis lupus|Canis latrans|Vulpes vulpes|Lycaon pictus
¿Qué parásito causa la enfermedad de Chagas?|Trypanosoma cruzi|Plasmodium falciparum|Leishmania donovani|Toxoplasma gondii
¿Quién estableció el sistema de dos nombres para las especies?|Carlos Linneo|Georges Cuvier|El conde de Buffon|Ernst Haeckel
¿Qué ave tiene garras en las alas cuando es polluelo?|El hoacín|El tucán|El flamenco|El quetzal
¿Qué sustancia forma el esqueleto externo de los insectos?|Quitina|Queratina|Celulosa|Colágeno
¿Qué yacimiento de Canadá conserva animales del Cámbrico?|Burgess Shale|Solnhofen|Atapuerca|Rancho La Brea
¿Qué medusa puede volver a su fase juvenil y se conoce como inmortal?|Turritopsis dohrnii|Aurelia aurita|Chironex fleckeri|Pelagia noctiluca`],
  inventos: [`¿Qué empresa lanzó el Walkman en 1979?|Sony|Philips|Panasonic|Casio
¿En qué año salió a la venta el primer iPhone?|2007|2001|2010|2004
¿En qué país comenzó la Revolución Industrial?|Gran Bretaña|Francia|Alemania|Estados Unidos
¿Quién patentó en 1886 un automóvil con motor de gasolina?|Karl Benz|Henry Ford|Ettore Bugatti|Enzo Ferrari
¿Qué proceso calienta la leche para eliminar microbios?|Pasteurización|Fermentación|Liofilización|Destilación
¿Qué componente ejecuta las instrucciones de una computadora?|El procesador|El disco duro|El monitor|La fuente de poder
¿Qué registra un sismógrafo?|Los temblores|La lluvia|La presión del aire|La velocidad del viento
¿Qué astronauta se quedó en órbita lunar durante el Apolo 11?|Michael Collins|Buzz Aldrin|Jim Lovell|Alan Shepard
¿Qué satélite soviético fue el primero en orbitar la Tierra?|Sputnik 1|Vostok 1|Luna 2|Soyuz 1
¿Quién descubrió cuatro lunas de Júpiter con un telescopio?|Galileo Galilei|Johannes Kepler|Nicolás Copérnico|Tycho Brahe
¿Qué metal ligero llevan las baterías de los celulares?|Litio|Plomo|Mercurio|Estaño
¿Qué aportó Elisha Otis a los elevadores?|El freno de seguridad|El motor eléctrico|La puerta automática|El botón de llamada`,
  `¿Dónde se inventó el transistor en 1947?|Laboratorios Bell|IBM|Universidad de Oxford|Xerox PARC
¿Quién ideó en 1936 una máquina teórica que es base de la computación?|Alan Turing|John von Neumann|Claude Shannon|George Boole
¿Qué inventó Percy Spencer?|El horno de microondas|El radar|La aspiradora|El láser
¿Cómo se llamaba la red que dio origen a internet?|ARPANET|Ethernet|Telnet|Minitel
¿Quién ideó un motor que enciende el combustible solo por compresión?|Rudolf Diesel|Nikolaus Otto|Felix Wankel|James Watt
¿Quién hizo la primera llamada con un celular de mano, en 1973?|Martin Cooper|Steve Wozniak|Vint Cerf|Jack Kilby
¿Qué material creó Stephanie Kwolek?|El kevlar|El teflón|El nailon|La baquelita
¿Quién diseñó la máquina analítica en el siglo XIX?|Charles Babbage|Blaise Pascal|Gottfried Leibniz|Herman Hollerith
¿Qué actriz patentó un sistema de comunicación por salto de frecuencia?|Hedy Lamarr|Greta Garbo|Marlene Dietrich|Ingrid Bergman
¿Qué estudio médico usa imanes potentes y ondas de radio?|La resonancia magnética|La tomografía|La ecografía|La radiografía
¿Quién creó el núcleo del sistema Linux?|Linus Torvalds|Dennis Ritchie|Richard Stallman|Ken Thompson
¿Cuál fue la primera sonda en llegar al espacio interestelar?|Voyager 1|Pioneer 10|New Horizons|Cassini`,
  `¿Quién presentó un circuito integrado en Texas Instruments en 1958?|Jack Kilby|Gordon Moore|William Shockley|Ted Hoff
¿Quién fundó la teoría de la información en 1948?|Claude Shannon|Norbert Wiener|Alan Turing|John von Neumann
¿Qué proceso fabrica amoníaco con nitrógeno del aire?|Haber-Bosch|Bessemer|Solvay|Bayer
¿Quién construyó el cronómetro marino que permitió calcular la longitud?|John Harrison|Christiaan Huygens|James Cook|Thomas Tompion
¿Quién creó un telar controlado con tarjetas perforadas?|Joseph Marie Jacquard|Edmund Cartwright|James Hargreaves|Richard Arkwright
¿Cuál fue el primer microprocesador comercial de Intel?|4004|8086|8008|8080
¿Qué técnica para copiar ADN ideó Kary Mullis?|La PCR|CRISPR|La electroforesis|La clonación
¿Quiénes ganaron el Nobel de Química de 2020 por CRISPR?|Charpentier y Doudna|Curie y Joliot-Curie|Hodgkin y Yonath|Arnold y Strickland
¿Quién inventó el ratón de computadora?|Douglas Engelbart|Alan Kay|Steve Jobs|Ivan Sutherland
¿Quién describió la eolípila, una esfera movida por vapor, en la Antigüedad?|Herón de Alejandría|Arquímedes|Eratóstenes|Euclides
¿Quién tomó la fotografía más antigua que se conserva?|Nicéphore Niépce|Louis Daguerre|William Fox Talbot|George Eastman
¿Quién creó el lenguaje de programación C?|Dennis Ritchie|Bjarne Stroustrup|James Gosling|Guido van Rossum`],
  banderas: ['', '', `¿Qué país tiene una bandera que no es rectangular ni cuadrada?|Nepal|Bután|Suiza|Catar
¿Qué bandera sudamericana tiene un escudo distinto en cada cara?|Paraguay|Bolivia|Ecuador|Perú
¿Qué animal aparece en la bandera de Bután?|Un dragón|Un elefante|Un tigre|Una grulla
¿Cuántas estrellas tiene la bandera de Brasil?|27|21|25|50
¿Qué ave aparece en la bandera de Uganda?|Una grulla|Un águila|Un loro|Un cóndor
¿Cuántas puntas tiene la estrella más grande de la bandera de Australia?|7|5|6|8
¿Qué dos Estados tienen una bandera cuadrada?|Suiza y el Vaticano|Nepal y Bután|Mónaco y Andorra|Malta y San Marino
¿Cómo se llama la bandera de Dinamarca?|Dannebrog|Union Jack|Nordlys|Valhalla
¿Qué aparece en el centro de la bandera de la India?|Una rueda|Un sol|Una flor de loto|Un tigre
¿Qué especia aparece en la bandera de Granada?|Nuez moscada|Canela|Vainilla|Pimienta
¿Qué se ve en el centro de la bandera de Chipre?|El mapa de la isla|Un sol|Un barco|Un templo
¿Qué árbol aparece en la bandera del Líbano?|Un cedro|Un pino|Un olivo|Una palmera`],
};
export const EXPERTOS = Object.entries(Q).flatMap(([cat, sets]) => sets.flatMap((s, i) => (s ? s.split('\n') : []).map(l => { const [q, ...options] = l.split('|'); return { cat, diff: i + 4, q, answer: options[0], options }; })));
