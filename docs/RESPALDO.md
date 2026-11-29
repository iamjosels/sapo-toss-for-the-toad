# Respaldo de diseño: casilla bloqueada, ambiente por fase, desbloqueables, línea de tiro y Tu mesa

Cambios del 28 de noviembre de 2026, cada uno con su razón, el dato que lo sostiene y la prueba que lo vigila. Las especificaciones están en los prompts maestros [11](prompts/11-fases-ambiente-y-desbloqueables.md), [12](prompts/12-linea-de-tiro-y-pulido.md) y [13](prompts/13-menu-y-tu-mesa.md).

## 1. La casilla detrás del sapo

**El problema.** El sapo ocupa la columna del centro de la mesa de 5 × 5. La casilla del fondo en esa columna (fila 0, columna 2) se podía comprar como agujero extra o como balancín, pero el cuerpo del sapo tapa el tiro. El jugador pagaba por una pieza que no podía usar.

**La medición.** La curva de acierto (`docs/balance/hit-curves.json`) lanza la moneda con la física real a cada casilla, corriendo el punto de caída de −8 a +8 cm en 41 tiros:

| Casilla                | Tiro al centro | 41 tiros de −8 a +8 cm      |
| ---------------------- | -------------- | --------------------------- |
| Detrás del sapo (0, 2) | No entra       | 7 %, solo por rebotes       |
| Las otras 21 casillas  | Entra          | Entre 22 % y 27 %           |

**La decisión.** Ninguna casilla de la columna del sapo que quede detrás de él admite piezas. Es una regla del dominio, no una casilla marcada a mano: `Board.isBehindToad` y `Board.blockedCells` la calculan a partir de dónde está el sapo. Colocar una pieza ahí falla con `CELL_BLOCKED`, y una mesa de configuración que ponga un objetivo detrás del sapo no carga. Si una mesa futura mueve el sapo, el bloqueo lo sigue.

**En pantalla.** En La Cantina la casilla aparece sombreada y, al pasar el mouse, dice "Detrás del sapo: la moneda no llega".

**Pruebas.**

- `tests/sim/reachability.test.ts`: con la física real, el tiro perfecto entra en cada casilla que el juego deja elegir, no entra en ninguna de las bloqueadas, y alcanza todos los objetivos de la mesa base.
- `tests/unit/domain/bag-board.test.ts`: la única casilla bloqueada es la (0, 2), colocar ahí falla con `CELL_BLOCKED` y una configuración con un objetivo detrás del sapo se rechaza.

## 2. El ambiente cuenta la dificultad

**La idea.** La noche es un recorrido por tres barrios de Lima y cada barrio es una fase de dificultad. El ambiente lo avisa antes que los números: el cielo se oscurece, la música acelera y en el último barrio cae garúa. El jugador sabe que entró a una fase nueva sin mirar el HUD.

|                          | Rímac                                       | Barrios Altos                                 | La Victoria                                   |
| ------------------------ | ------------------------------------------- | --------------------------------------------- | --------------------------------------------- |
| Mesas                    | 1 a 3                                       | 4 a 6                                         | 7 a 9                                         |
| Hora                     | 7:10 p.m.                                   | 10:40 p.m.                                    | 1:15 a.m.                                     |
| Cielo                    | Atardecer, el sol se esconde detrás del cerro | Noche azul, luna y estrellas                  | Madrugada cubierta, sin luna                  |
| Horizonte                | Cerro San Cristóbal con su cruz y el Puente de Piedra | Casonas con balcones de cajón y una cúpula | Edificios con letreros luminosos              |
| Letrero de neón          | CHICHERÍA                                   | PEÑA CRIOLLA                                  | CUMBIA                                        |
| Afiches                  | Gran baile, ¡Sábado!, Chicha en vivo        | Peña criolla, Vals y polka, Jarana            | Cumbia toda la noche, Amanecida, Don Cerrojo  |
| Clima                    | Despejado                                   | Despejado                                     | Garúa en el vidrio                            |
| Luz ambiente y farol     | 1.00 y 6.5                                  | 0.85 y 6.2                                    | 0.80 y 5.6                                    |
| Música                   | 92 bpm, tono base                           | 98 bpm, una cuarta arriba                     | 106 bpm, una quinta arriba, timbales siempre  |
| Barra de pulso           | 0.9 Hz                                      | 1.05 Hz                                       | 1.2 Hz                                        |
| Acento de la interfaz    | Naranja                                     | Turquesa                                      | Magenta                                       |

En la mesa del jefe la música sube 6 bpm más y la luz de la lámpara late con el compás (±6 %).

**Referencias.**

- **Rímac**: el cerro San Cristóbal y el Puente de Piedra son la postal del distrito. Es el atardecer, la primera ronda, cuando la cantina recién se llena.
- **Barrios Altos**: las casonas coloniales con balcones de cajón y la peña criolla, con sus valses, polkas y jarana. La luz se enfría y las apuestas se ponen serias.
- **La Victoria**: la noche de cumbia, los letreros de la calle y la garúa, la llovizna fina de Lima. Es la madrugada y la cantina de Don Cerrojo.

**Por qué así.**

- **La mesa no se oscurece con el fondo.** El farol de la mesa baja solo de 6.5 a 5.6; el resto del cambio va al cielo y a la calle. En la fase más difícil la mesa se lee igual de bien: el ambiente acompaña la dificultad, no la sube a escondidas.
- **Un cambio por sentido.** Se ve (cielo, horizonte, garúa), se oye (tempo, tono, timbales) y se siente en la mano (la barra va más rápido). La fase se nota aunque el jugador nunca mire por el ventanal.
- **La música sube por grados.** Tono base, cuarta y quinta: la relación I, IV, V de casi toda la música popular, cumbia incluida. Suena a que subió la tensión, no a otra canción.
- **Tarjeta del barrio.** En la primera mesa de cada barrio, la cortina que ya separaba las pantallas se queda cerrada 2 s con el nombre del barrio, la hora y una frase. La tarjeta entra recién cuando las franjas terminaron de bajar. Marca la fase como un capítulo. En las otras mesas del mismo barrio no aparece, para no cansar.
- **Accesibilidad.** Con "sin destellos" se apaga el latido de la lámpara en la mesa del jefe. La garúa es una textura que se desliza, sin parpadeos.

**Pruebas.**

- `tests/unit/effects/ambiance.test.ts` (6 pruebas): cada barrio tiene su ambiente; el cielo y la luz se oscurecen barrio a barrio, medidos con luminancia relativa; horizonte, letrero, hora, acento y afiches no se repiten; el sol y la luna quedan en la parte del cielo que entra en cámara, sin tapar el letrero ni el farol; la garúa solo cae en el último barrio; la barra se acelera.
- `tests/unit/effects/music.test.ts`: cada barrio transporta bajo y guitarra sin salirse de la escala, el tempo sube barrio a barrio y en La Victoria los timbales tocan aunque no haya jefe.
- `tests/unit/presentation/unlock-mappers.test.ts`: la tarjeta del barrio aparece solo en la primera mesa de cada barrio, con su hora.
- e2e `03-partida-completa`: capturas `03-barrio-1.png` a `03-barrio-3.png` y `03-tarjeta-barrio-1.png` a `03-tarjeta-barrio-3.png`.

## 3. Desbloqueables

**El principio.** Cada fase de la noche deja algo. Vencer al jefe de un barrio pone su cábala en La Cantina, ganar la noche abre un modo más difícil y la constancia da un premio que solo se ve. Es el modelo de Balatro, donde los comodines y las apuestas se abren jugando, llevado a los tres jefes.

| Desbloqueable            | Cómo se consigue                            | Qué da                                                                                                  | Por qué                                                                                                      |
| ------------------------ | ------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Monedero de la Cobradora | Vencer a La Cobradora (mesa 3)              | Cábala de 5 de cobre: cada tiro que sobra al ganar la mesa paga 1 moneda en la cuenta, hasta 3           | La Cobradora cobra los tiros perdidos; su monedero paga los tiros que sobran. Enseña a cerrar la mesa rápido |
| Tijera de la Tía Rebaja  | Vencer a la Tía Rebaja (mesa 6)             | Cábala de 4: todo en La Cantina cuesta 1 menos, nunca menos de 1                                         | La Tía rebaja lo que pagan los agujeros; su tijera rebaja los precios. Comprar dos cosas por visita se vuelve posible |
| Llave de Don Cerrojo     | Vencer a Don Cerrojo (mesa 9)               | Cábala de 7: cada "¡SAPO!" suma +1 al multiplicador antes de puntuar y de duplicarlo                     | Don Cerrojo le cierra la boca al sapo; su llave la abre más. Premia la jugada estrella del juego             |
| Noche brava              | Ganar una noche                             | La misma noche con todos los objetivos al doble, redondeados a 50. Tiros y pagos no cambian              | Después de ganar, el reto tiene que crecer sin reglas nuevas, como las apuestas de Balatro                   |
| Sapo de oro              | 25 "¡SAPO!" sumando todas las partidas      | El sapo de bronce se vuelve de oro; se elige en Opciones                                                 | Premio de maestría que solo se ve: no cambia ningún número                                                   |

**Reglas que se cumplen.**

1. **Un desbloqueo abre opciones, no regala poder.** Las cábalas nuevas entran al surtido de La Cantina: hay que encontrarlas y pagarlas con el mismo cobre que sirve para lanzar. El surtido pasa de 6 a 9 cábalas, así que cada una sale menos seguido.
2. **Cada recompensa da vuelta a su jefe.** La regla que el jefe usaba contra el jugador se vuelve una herramienta a su favor. Se recuerda sin leer el manual.
3. **El progreso cuenta aunque se pierda.** Vencer a un jefe y meter "¡SAPO!" suma aunque la noche termine en derrota. El novato también avanza.
4. **La maestría se premia con algo que se ve.** El sapo de oro es solo visual.
5. **Se anuncia una vez y después queda a la vista.** Al terminar la partida sale el cartel "¡Desbloqueaste!" con lo nuevo. Después está en el título (contador y botón de Noche brava), en el manual (pestaña Desbloqueables con la condición, la razón y la barra de avance) y en Opciones (piel del sapo).

**Ritmo.** Con las probabilidades de la simulación base (`docs/balance/simulation.md`), cuántas noches hacen falta en promedio para cada uno:

| Desbloqueable                          | Novato | Promedio | Experto |
| -------------------------------------- | ------ | -------- | ------- |
| Monedero (vencer la mesa 3)            | 1.3    | 1.1      | 1       |
| Tijera (vencer la mesa 6)              | 3.2    | 1.4      | 1       |
| Llave y Noche brava (ganar la noche)   | 100    | 9        | 1.5     |
| Sapo de oro (25 "¡SAPO!")              | 8.3    | 4.5      | 2.9     |

La primera recompensa llega en la primera o segunda noche para cualquiera. La llave y la Noche brava piden ganar, y eso es lo que les da valor. Los 100 del novato son un techo: un jugador real mejora con cada noche y pasa al perfil promedio mucho antes.

**Balance con todo desbloqueado** (`docs/balance/unlocks.md`, 3000 noches por perfil con el dominio real; la primera fila es una corrida aparte de la simulación base, por eso difiere en un punto):

| Escenario                       | Novato | Promedio | Experto | Compras del experto |
| ------------------------------- | ------ | -------- | ------- | ------------------- |
| Noche normal, sin desbloqueos   | 1 %    | 10 %     | 69 %    | 12.2                |
| Noche normal, todo desbloqueado | 2 %    | 16 %     | 77 %    | 13.6                |
| Noche brava, todo desbloqueado  | 0 %    | 3 %      | 50 %    | 13.3                |

- Los desbloqueos ayudan sin romper la noche: el experto pasa de 69 % a 77 % y el promedio de 10 % a 16 %.
- **Por qué la Noche brava duplica los objetivos.** Con ×1.4 el experto con todo desbloqueado ganaba 66 %, lo mismo que la noche normal sin nada: no era un reto nuevo. Con ×2.0 gana la mitad de las noches y el promedio el 3 %. Es el modo para quien ya ganó.

**Cómo se guarda.** `LifetimeProgress` (jefes vencidos, noches ganadas y "¡SAPO!" totales) es dominio puro, en `src/domain/unlocks.ts`. Qué está desbloqueado se calcula a partir de ese progreso y no se guarda aparte: si mañana cambia una condición, no quedan datos viejos que contradigan la regla. `RegisterRunResult` suma la partida y devuelve solo lo nuevo; `GetUnlocks` informa el estado y el avance; `StartRun` agrega las cábalas desbloqueadas al surtido y rechaza la Noche brava cerrada con `STAKES_LOCKED`. `LocalRecordsStore` guarda en `localStorage` y descarta valores inválidos al leer.

**Pruebas.**

- `tests/unit/domain/unlockable-charms.test.ts` (7 pruebas): La Cantina ofrece solo las cábalas de la partida; el Monedero paga 1 por tiro que sobra con tope de 3; la Tijera baja los precios al instante y en las visitas siguientes sin dejar nada gratis; la Llave suma antes de puntuar y de multiplicar; la Noche brava sube los objetivos y deja tiros y pagos iguales.
- `tests/unit/application/unlocks.test.ts` (8 pruebas): cada desbloqueable tiene texto, condición y razón; vencer a un jefe cuenta aunque se pierda la noche; lo nuevo se avisa una sola vez; el sapo de oro llega con 25 "¡SAPO!" sumando partidas; la Noche brava está cerrada hasta ganar.
- `tests/unit/presentation/unlock-mappers.test.ts`: manual, título y resumen muestran cada desbloqueable con su avance.
- `tests/balance/simulate.balance.ts`: los tres escenarios de la tabla.
- e2e `03-partida-completa`: al ganar la noche aparecen los cuatro desbloqueos, el cartel entra completo en 1366 × 650, el título dice 4 de 5 y la Noche brava arranca con objetivo 600. Capturas `03-desbloqueos.png`, `03-desbloqueos-1366x650.png`, `03-titulo-brava.png`, `03-manual-desbloqueables.png` y `03-noche-brava.png`.

## 4. Línea de tiro

**El problema.** La ayuda para apuntar eran una retícula de dos aros finos y 18 puntos blancos sueltos del primer tercio del arco. Sobre la madera casi no se veían y parecían polvo, no un tiro.

**Lo que se probó y se descartó.** Se hicieron capturas de cada versión desde la cámara del juego:

1. **El primer tramo del arco como cinta ancha.** Desde esta cámara, que mira desde atrás del que lanza, ese tramo es una raya casi vertical que apunta al sapo aunque el objetivo esté a un costado.
2. **El arco completo.** La subida y la bajada quedan una encima de otra en pantalla. Se ve como un lazo que sube por detrás del panel del multiplicador.
3. **La sombra del arco sobre la mesa.** La primera mitad del vuelo pasa por delante de la mesa, sobre los cajones: no había tablero debajo y casi no se dibujaba.

**La decisión.** El trazo principal va por la mesa, que es el plano donde el jugador piensa el tiro:

- **Camino de flechas:** flechas en V que corren desde el borde delantero hasta donde cae la moneda, como la línea de suelo de un juego de golf. Al solo apuntar es tenue y va limpio a la retícula. Al cargar se enciende y su punta sigue la desviación del pulso: a la izquierda o a la derecha, y corta.
- **Anillo de pulso alrededor de la retícula:** se abre cuando la barra va lejos del centro y se cierra sobre ella al pasar por el centro, con un destello amarillo. Cambia de crema a naranja y magenta según cuánto se aleja.
- **Retícula nueva:** aro con cuatro muescas y punto amarillo, que gira despacio. Fuera de la mesa se queda pegada al borde, que es adonde va de verdad el tiro.
- **Estela de la moneda:** del color de la ficha, une el camino elegido con el vuelo.

**¿Regala el tiro?** No. El camino y el anillo muestran lo mismo que la barra y al mismo ritmo, solo que donde el jugador está mirando. El reto sigue siendo soltar a tiempo, y después de caer manda la física: rebotes, el borde de los agujeros, las piezas que se mueven. La simulación de balance no cambia porque los bots modelan el error de tiempo al soltar, no adónde miran.

**Un detalle que salió al probar.** La ventana perfecta dura unos 18 ms por pasada, menos que un cuadro a 30 fps. Si el destello dependiera de caer justo adentro, en una máquina lenta casi nunca se vería. Por eso también se enciende cuando la barra cruza el centro entre dos cuadros.

**Pruebas.**

- `tests/unit/render/aim-math.test.ts` (9 pruebas): la cinta (vértices, avance por distancia y vecinos en los extremos), el camino sobre la mesa (entra por el borde, termina donde cae, sigue la desviación y conserva un largo mínimo en los tiros cortos), el radio del anillo, el tono y el cruce del centro.
- e2e `11-linea-de-tiro`, con el mouse de verdad y medido cuadro a cuadro desde la página:
  - apuntando, la mira está tranquila;
  - al cargar, el tono pasa por crema y magenta, el anillo se abre y se cierra y destella al centrar;
  - Esc cancela sin lanzar y perder el foco de la ventana cancela la carga;
  - fuera de la mesa, la retícula se queda en el borde.

  Capturas `11-apuntando.png`, `11-cargando.png` y `11-boca.png`.

## 5. Pulido de la pantalla de juego

- **Cajones tallados.** Los números 1 a 5 del frente de la mesa iban pintados en amarillo sobre un material sin luz. Brillaban igual en la penumbra y competían con la barra de pulso, los botones del título y los del resumen. Ahora están tallados en la madera y reciben la luz de la escena.
- **Barra de pulso en su panel.** Antes flotaba semitransparente sobre los cajones y sus números se leían a través de ella. Ahora tiene panel propio, como Bolsa y Cobre, y una muesca amarilla marca el centro aunque la barra esté apagada.
- **El logo deja ver al sapo.** "TOSS FOR THE TOAD" le tapaba la cabeza. El logo sigue el alto de la pantalla y en laptops se achica más.
- **Bugs de entrada.** Al cambiar de ventana a mitad de una carga, la barra quedaba corriendo. Ahora la carga se cancela. Sin un punto donde apuntar ya no se carga, y mientras se carga el último punto se conserva.
- **Consola limpia.** three.js avisaba en cada arranque que el tipo de sombra usado ya no existe. Ahora se usa el que corresponde.

## 6. Menú principal, Noche brava y Tu mesa

**El bug de la Noche brava.** El botón debía ocultarse mientras estaba cerrada, pero la regla de estilo de los botones le ganaba al atributo `hidden`. Se veía igual, al tocarlo el juego rechazaba la partida (`STAKES_LOCKED`) y no pasaba nada. Ahora:

- Hay una regla general para que lo oculto se oculte siempre.
- La Noche brava se muestra siempre: cerrada lleva un candado y la condición ("Gana una noche completa").
- Al tocarla cerrada tiembla, suena y abre un cartel con cuánto falta ("Tu mejor noche llegó a la mesa 3 de 9").

**Tu mesa.** Un menú de objetos que personalizan la mesa: el sapo, la madera y la mira. Hay nueve, tres por lugar, y el primero de cada lugar se tiene desde el principio:

| Lugar | Objeto | Cómo se gana | Camino |
| --- | --- | --- | --- |
| Sapo | Bronce | Desde el principio | |
| Sapo | Pátina verde | Juega 3 noches | Constancia |
| Sapo | Oro | 25 "¡SAPO!" en total | Maestría |
| Mesa | Clásica (cedro) | Desde el principio | |
| Mesa | Nogal | 10 "¡SAPO!" en total | Maestría |
| Mesa | Chicha (pintada a franjas) | Gana una noche | Hazaña |
| Mira | Crema | Desde el principio | |
| Mira | Neón (turquesa y magenta) | Juega 5 noches | Constancia |
| Mira | Oro | Gana una Noche brava | Hazaña |

**Reglas que se cumplen:**

1. **Solo se ve.** Ningún objeto toca puntos, precios ni física: la simulación de balance no cambia.
2. **Tres caminos para tres jugadores.** Constancia para el que vuelve, maestría para el que domina la boca del sapo, hazaña para el que gana. Así hay algo a la vista para cualquiera: la pátina llega a la tercera noche aunque se pierdan todas.
3. **Lo elegido se guarda, pero solo se ve lo ganado.** Si una preferencia pide algo bloqueado (por ejemplo, porque se borró el progreso), la mesa muestra lo de base.
4. **Se prueba antes de elegir.** La mesa se corre a la derecha para dejarle lugar al panel, sin mover la cámara: solo cambia el encuadre. Al pasar el mouse por un objeto desbloqueado se ve puesto en la mesa, y la mira carga sola sobre un agujero para mostrar sus colores.
5. **Lo bloqueado dice cómo se gana.** Candado, condición, barra de avance y "2 de 3 noches". Al tocarlo tiembla y la ayuda lo repite.

**Ritmo.** Con los datos de la simulación base (`docs/balance/simulation.md`), las noches que tarda cada perfil en abrir lo de maestría:

| Objeto | Novato | Promedio | Experto |
| --- | --- | --- | --- |
| Nogal: 10 "¡SAPO!" (3.0, 5.6 y 8.6 por noche) | 3.3 | 1.8 | 1.2 |
| Sapo de oro: 25 "¡SAPO!" | 8.3 | 4.5 | 2.9 |

La mira de oro pide ganar con los objetivos al doble: el experto con todo desbloqueado gana la mitad de esas noches.

**El menú principal.** Antes eran cuatro botones en fila sobre los cajones de la mesa y un contador chico. Ahora:

- **Logo:** entra cayendo, flota y cada tanto le pasa un brillo.
- **Jugar:** es el botón grande, con una flecha y un halo que respira.
- **Cuatro accesos con ícono** (Noche brava, Tu mesa, Cómo se juega, Opciones): entran escalonados y se levantan al pasar el mouse.
- **Cinta de estadísticas:** récord, mesa más lejana, noches, "¡SAPO!" y desbloqueables. Se muestra desde la segunda vez.
- **Marquesina de cantina** al pie.
- **El sapo de fondo sigue el cursor** con los ojos.
- **Accesibilidad:** con "sin destellos" se apagan el halo y el brillo, y con "reducir movimiento" se detienen la marquesina y la flotación.

**Limpieza.** `screens.css` tenía unas 900 líneas repetidas: el bloque desde el tutorial hasta los desbloqueables estaba dos veces. Se quitó la primera copia, que es la que no regía, así que el resultado aplica las mismas reglas en el mismo orden.

**Pruebas.**

- `tests/unit/application/unlocks.test.ts`:
  - los tres caminos;
  - las noches jugadas y la Noche brava ganada se cuentan aparte;
  - los objetos de base siempre están;
  - una preferencia nunca muestra algo no ganado;
  - las preferencias raras vuelven a la base;
  - no se puede "desbloquear" algo de base.
- `tests/unit/presentation/unlock-mappers.test.ts`:
  - el título dice cómo se abre la Noche brava y cuánto falta, y oculta las estadísticas la primera vez;
  - Tu mesa marca qué se tiene, qué está puesto y cuánto falta.
- e2e `12-menu-y-tu-mesa`, en 1920 × 1080 y 1366 × 650:
  - la Noche brava cerrada muestra candado, explica y no arranca;
  - Tu mesa tiene nueve objetos y lo bloqueado no se elige;
  - con todo ganado, lo elegido se guarda, sigue puesto al recargar y la Noche brava arranca.

  Capturas `12-*.png`.

## 7. Desbloqueables propios, menú ordenado y cambios al instante

Nace de una revisión del alumno sobre el hito anterior. Cinco problemas y lo que se hizo con cada uno:

| Problema | Por qué es un error de diseño | Solución |
| --- | --- | --- |
| Las tarjetas de desbloqueables tenían hasta cinco líneas de texto | Una vista previa sirve para reconocer y comparar de un vistazo. Si trae todo, no se lee nada y la cuadrícula no cabe | La tarjeta muestra solo el dibujo, el nombre y el estado (visto, candado o "3/5"). Al entrar a una, la ficha de la derecha cuenta el resto: cómo se gana, cuánto falta, qué da y la nota de diseño |
| Desbloqueables estaba dentro de "Cómo se juega" | El manual enseña a jugar; el progreso es otra cosa. Mezclarlos hace que el jugador busque su avance en un lugar que no lo invita a volver | Pantalla propia, "Desbloqueables", con acceso desde el menú. El manual vuelve a tener solo lo que enseña |
| La Noche brava cerrada era el primer acceso del menú | Lo primero que se ve es lo primero que se toca. Poner algo cerrado ahí hace que la primera acción del jugador sea un "no" | "Jugar" es lo primero. Los accesos van en el orden en que se usan (Tu mesa, Desbloqueables, Cómo se juega, Opciones) y la Noche brava cerrada va al final, apagada y con candado. Cuando se gana, sube junto a "Jugar" como segundo modo: abrirla también se nota en el menú |
| Barra gris del sistema en Tu mesa y en el manual | Rompe la estética y avisa que algo no entra | Tu mesa y Desbloqueables se rearmaron para caber sin desplazarse en 1920 × 1080, 1640 × 960, 1366 × 650 y 1280 × 800. Donde sí hace falta desplazarse (el manual en pantallas bajas), la barra es fina y de bronce |
| Al elegir un objeto, la pantalla "se reiniciaba" | Elegir volvía a dibujar Tu mesa entera y todas las entradas animadas se repetían | Elegir actualiza solo la tarjeta: pasa a "En uso" con un salto y la ficha confirma "¡Puesto!". La mesa reacciona: el sapo cambia de piel fundiendo el color y abre la boca, la madera nueva entra pintando la mesa en diagonal con un filo de luz y la mira late |

**Lo nuevo se marca.** Lo ganado que todavía no se abrió lleva "Nuevo", y el acceso del menú avisa cuántos hay ("2 nuevos"). La marca se va cuando el jugador abre su ficha o lo prueba en Tu mesa, y se guarda. Es el mismo patrón de las notificaciones: llama la atención una vez y no vuelve a molestar.

**Ninguna ficha cerrada dice solo "Bloqueado".** Lo que se cuenta muestra "7 de 25 "¡SAPO!"". Lo que se gana de una vez muestra cuán cerca se llegó: la mesa más lejana contra la mesa del jefe ("Tu mejor noche llegó a la mesa 4 de 6") o contra la última, y "Llegaste a la mesa 6: te falta ganarla" si se perdió justo ahí. La mira de oro, que pide ganar una Noche brava, dice primero que hay que abrirla.

**Desbloqueables y Tu mesa se conectan.** Desde la ficha de un objeto ganado, "Probar en Tu mesa" abre Tu mesa con ese objeto puesto a prueba; "Volver" regresa a la misma ficha. Desde la ficha de la Noche brava ganada se puede jugar. Desde el candado del menú, "Ver en Desbloqueables" abre la ficha de la Noche brava.

**Orden de la vitrina.** Dos grupos de dos filas:

- **La noche** (2 × 2): las cábalas de los jefes en el orden en que aparecen y la Noche brava al final.
- **Tu mesa** (3 × 2): una columna por lugar, en el mismo orden que la pantalla Tu mesa (sapo, mesa, mira). Arriba lo que llega pronto (pátina, nogal, neón) y abajo lo difícil (oro, chicha, mira de oro).

Así se lee en dos direcciones: por columna, qué cambia; por fila, cuánto cuesta.

**Respuesta en la mesa.** Los tiempos se eligieron para que el cambio se vea sin parecer una carga:

| Cambio | Animación | Duración |
| --- | --- | --- |
| Piel del sapo | El color pasa de una a otra (curva de salida cúbica) y el sapo abre la boca con un saltito | 0.35 s |
| Acabado de la mesa | La textura nueva entra en diagonal desde la esquina de adelante a la izquierda, con un filo amarillo; la lámpara brilla un 40 % y baja | 0.6 s |
| Mira | El anillo late una vez, como al centrar el pulso | 0.25 s |

Si llega otro cambio a mitad de camino (pasar el mouse rápido por varias tarjetas), el anterior se completa al instante y empieza el nuevo. "Sin destellos" apaga el brillo de la lámpara y el salto del anillo. "Reducir movimiento" pone los cambios de una.

**Dos errores encontrados al probar.**

- **Marcar algo como visto deshacía la vista previa.** Guardar cualquier preferencia volvía a poner lo elegido en la mesa. Ahora la mesa se vuelve a vestir solo si cambió lo elegido.
- **La mesa chicha podía heredar la tapa de nogal.** Se armaba con la tapa que estuviera puesta en ese momento. Ahora usa siempre la de cedro.

**Limpieza.** `screens.css` todavía tenía 322 líneas del manual repetidas. Se quitó la segunda copia; las dos eran idénticas y estaban juntas, así que no cambia ninguna regla.

**Pruebas.**

- `tests/unit/presentation/unlock-mappers.test.ts`:
  - cada desbloqueable trae lo de la tarjeta y lo de la ficha por separado (categoría, avance corto, acción);
  - lo que se gana de una vez dice cuán cerca se llegó;
  - la vitrina arma la noche en 2 × 2 y Tu mesa en 3 × 2;
  - lo nuevo se cuenta y deja de serlo al verse;
  - el manual ya no lleva desbloqueables.
- `tests/unit/application/settings.test.ts`: lo visto solo guarda ids válidos, sin repetir.
- `tests/unit/game-loop.test.ts`: Desbloqueables sale del título y desde una ficha lleva a Tu mesa o a la mesa; el manual ya no lleva ahí.
- e2e `12-menu-y-tu-mesa`, en 1920 × 1080 y 1366 × 650:
  - orden del menú con la Noche brava cerrada al final;
  - el candado lleva a la ficha de la Noche brava;
  - ninguna tarjeta pasa de 32 caracteres ni muestra la condición;
  - sin barras de desplazamiento en Desbloqueables ni en Tu mesa;
  - abrir otra ficha y elegir un objeto no redibujan la pantalla (se marca el nodo y se comprueba que sigue en el documento);
  - pasar el mouse prueba sin elegir y al salir vuelve lo elegido;
  - lo probado deja de ser nuevo y se guarda;
  - "Probar en Tu mesa" y "Volver" llevan y traen a la misma ficha;
  - Esc vuelve atrás.
- e2e `03-partida-completa`: al ganar, la Noche brava sube junto a Jugar y Desbloqueables marca lo ganado.

## 8. La Noche brava como fiesta

El alumno pidió que la Noche brava se sienta brava, no solo más difícil: otra música, otra ambientación, otro "feeling", con los mismos potenciadores pero otra ropa. Hasta el hito anterior, la Noche brava solo duplicaba los objetivos y se veía igual que una noche normal. La meta que se tomó: que se sienta como una fiesta de cumbia en la misma cantina.

**Qué no cambia, a propósito.**
- Las reglas, las piezas, las cábalas, los jefes y las monedas: el balance de la Noche brava ya estaba medido (el experto gana el 50 %).
- Las reglas de lectura: el puntaje sigue amarillo, cada ficha conserva su color y su símbolo, y las etiquetas de valor de los agujeros no se tocan.
- Las monedas no se tiñen: los reflectores pintan la madera, no las fichas.

**Qué cambia.** Todo vive en `config/brava.ts`, así que se puede ajustar sin tocar el render ni el audio.

| Capa | Noche normal | Noche brava |
| --- | --- | --- |
| Música | Chicha de cantina, 92 a 106 golpes por minuto, bombo en 1 y 3 | Cumbia de fiesta, 108 a 120 golpes por minuto: bombo en los cuatro tiempos, cencerro a contratiempo, congas, órgano que marca el acorde, bajo que salta a la octava, silbato cada cuatro compases y redoble de timbales al cerrar la vuelta. Cadencia andaluza (La menor, Sol, Fa, Mi) y guitarra en La menor armónica |
| Ventanal y pared | Atardecer, noche y madrugada | La misma hora y el mismo horizonte con cielo más saturado, más ventanas prendidas, pared teñida y lámpara rosada. Por el ventanal revientan cohetes |
| Letrero y afiches | Chichería, Peña criolla, Cumbia | Noche brava, Jarana brava y Fiesta brava; afiches de neón ("¡Todo al doble!", "¡Que no pare!", "Hasta el sol") |
| Luz sobre la mesa | Lámpara cálida; late solo con el jefe | Dos reflectores (magenta y turquesa) que dan la vuelta a la mesa en 8 s, y la lámpara late con la cumbia |
| Decoración | Jabas y banca | Papel picado en dos planos y foquitos de feria que corren por el borde de la mesa |
| El sapo | Su piel de Tu mesa | La misma piel, con gorro de fiesta |
| Festejos | Lluvia de monedas | Lluvia de monedas más confeti (90 papelitos en un "¡SAPO!", 120 al ganar la mesa) |
| Interfaz | Paneles oscuros | Paneles violeta, franja de neón que corre en el borde, sticker "Noche brava" en el HUD y "Brava" en La Cantina, cortina con violeta y confeti, y banderines en la tarjeta del barrio. Doña Chela saluda de fiesta |
| Menú | | Pasar el mouse por "Noche brava" prende la fiesta en la mesa de fondo y cambia la música: un adelanto |

**Por qué así.** Se cambia lo que se siente (música, luz, color, decoración) y no lo que se juega. Las referencias:
- Balatro cambia el fondo y la música entre pozos sin tocar las cartas.
- Los juegos de ritmo y de fiesta usan bombo en cada tiempo y reflectores de color para subir la energía.

En el contexto del juego, la cumbia peruana de fiesta (con órgano, cencerro y la cadencia que cae en Mi mayor) es lo que suena en una jarana de barrio. Se conserva la hora y el horizonte de cada barrio para que el jugador sepa dónde está.

**Cuidados.**
- **"Sin destellos":** los foquitos quedan fijos, no hay cohetes, los reflectores bajan a la mitad y la franja del HUD no corre.
- **"Reducir movimiento":** también detiene la franja.
- **Sin tirones al entrar:** los reflectores existen desde el arranque con intensidad cero, así que prender la fiesta no cambia la cantidad de luces de la escena ni recompila los shaders.
- **Afiches legibles:** se exige un contraste de al menos 3 a 1 entre letras y fondo, y una prueba lo comprueba.
- **Lámpara:** los reflectores no superan 1.3 veces la intensidad de la lámpara del barrio.
- **Lugar de la decoración:** el papel picado de la pared cuelga debajo del letrero de neón, para no taparlo. El del techo solo asoma las puntas arriba, entre los paneles del HUD.
- **Vuelta a la normalidad:** al volver al título la fiesta se apaga y vuelve la chicha de cantina. La cortina conserva su ropa durante toda la transición, para no cambiar de color a mitad de camino.

**Pruebas.**
- `tests/unit/effects/brava.test.ts`:
  - la cumbia brava es determinista y distinta de la chicha;
  - bombo en los cuatro tiempos y cencerro a contratiempo;
  - el órgano marca los cuatro acordes de la cadencia;
  - el bajo salta a la octava y la guitarra usa La menor armónica;
  - el silbato entra cada cuatro compases (cada dos con el jefe) y los timbales redoblan al cerrar;
  - cada barrio brava es al menos 12 golpes por minuto más rápido, en la misma tonalidad;
  - los ambientes conservan hora y horizonte y cambian neón y afiches;
  - los afiches cumplen el contraste;
  - los reflectores respetan su tope y el confeti cabe en su reserva;
  - Doña Chela tiene saludos de fiesta.
- `tests/unit/presentation/unlock-mappers.test.ts`: la tarjeta del barrio anuncia la Noche brava con su frase y su acento, y el evento `TableStarted` lleva la apuesta.
- e2e `13-noche-brava`:
  - el título está sin fiesta hasta que se pasa el mouse por la Noche brava, y la fiesta se apaga al salir;
  - la cortina se viste y su tarjeta dice "Noche brava";
  - en la mesa hay reflectores, gorro, cumbia brava del Rímac a 108 golpes, sticker en el HUD y objetivo 600;
  - el "¡SAPO!" tira confeti;
  - La Cantina dice "Brava";
  - al volver al título todo vuelve a la normalidad, sin errores de consola.

## Cómo reproducirlo

```bash
npm run check     # tipos, ESLint y 345 pruebas
npm run balance   # curvas de acierto y simulación, incluida la de desbloqueables
npm run e2e       # los dos builds y 13 escenarios en Chrome, con capturas
```
