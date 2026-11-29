# Arquitectura de ¡SAPO! Toss for the Toad

Este documento explica cómo está organizado el código del prototipo y por qué. Las reglas de diseño del juego están en el GDD; las especificaciones de cada hito, en [`docs/prompts`](prompts/README.md).

## Capas

El proyecto sigue una arquitectura hexagonal con un dominio en el centro. Las dependencias apuntan siempre hacia adentro.

```mermaid
flowchart LR
  subgraph Afuera
    P[presentation<br/>UI, HUD, efectos, DTO y Mapper]
    I[infrastructure<br/>física, render, audio, input, storage, eventos]
  end
  G[game<br/>raíz de composición, loop, pantallas]
  A[application<br/>casos de uso y puertos]
  D[domain<br/>reglas puras]
  C[config<br/>números y contenido]

  G --> P
  G --> I
  G --> A
  P --> A
  I --> A
  A --> D
  C --> D
  G --> C
```

| Capa | Qué contiene | Qué no puede hacer |
|---|---|---|
| `src/domain` | Agregado `Run`, `Bag`, `Board`, jefe, cábalas, tienda, reglas de puntaje, medallas, progreso y desbloqueables, eventos de dominio, errores tipados | Importar three, cannon-es, el DOM, la configuración concreta u otras capas |
| `src/application` | Casos de uso (`StartRun`, `BeginThrow`, `ResolveThrow`, `CompleteTable`, `PurchaseOffer`, `RerollOffers`, `ContinueToNextTable`, `SelectCoin`, `GetRun`, `AbandonRun`, `RegisterRunResult`, `GetUnlocks`) y puertos | Conocer el motor, la física o la interfaz |
| `src/config` | Todos los números de diseño (`tuning.ts`) y el contenido: fichas, piezas, cábalas, jefes, tablero, mesas, ambiente de cada barrio y desbloqueables | Contener lógica de reglas |
| `src/infrastructure` | Adaptadores de los puertos y motores: física (cannon-es), render (Three.js), audio (Web Audio), input, preferencias en `localStorage`, repositorio en memoria, publicador sobre el `EventBus` y RNG con semilla | Decidir reglas de juego |
| `src/presentation` | Interfaz, HUD, efectos visuales, `dto/` y `mapper/` | Cambiar el estado del juego sin pasar por un caso de uso |
| `src/game` | Raíz de composición, `GameLoop` de paso fijo y máquina de pantallas | Reglas de juego |
| `src/shared` | Utilidades sin estado: matemáticas, easing, RNG, `EventBus` | Depender de cualquier otra capa |

Las fronteras no dependen de la disciplina: ESLint (`eslint.config.js`) prohíbe que el dominio importe motores, globales del navegador, `config` o cualquier otra capa, y que la aplicación importe infraestructura, presentación o `game`.

## Flujo de un lanzamiento

```mermaid
sequenceDiagram
  participant UI as Input y UI
  participant UC as Casos de uso
  participant R as Run (dominio)
  participant F as Física
  participant Bus as EventBus

  UI->>UC: BeginThrow
  UC->>R: beginThrow()
  R-->>UC: ThrowTicket (id, ficha, número, boca cerrada)
  UC->>Bus: ThrowStarted
  UC-->>F: ticket
  F->>F: simula la moneda y sus mitades
  F->>UC: ResolveThrow(ThrowReport)
  UC->>R: resolveThrow(report)
  R-->>UC: ThrowResult + eventos
  UC->>Bus: CoinCaptured, ToadSapo, TipGranted, TableWon…
  Bus-->>UI: HUD, juice y audio reaccionan
```

La física solo informa qué pasó: en qué celda entró cada parte de la moneda, si se perdió y por qué, y si tocó el sapo. Los puntos, la propina, las cábalas y el jefe los decide el dominio.

## Fases de la partida

```mermaid
stateDiagram-v2
  [*] --> playing: StartRun
  playing --> playing: lanzamiento sin llegar al objetivo
  playing --> tableCleared: se alcanza el objetivo
  playing --> lost: bolsa vacía
  tableCleared --> shopping: CompleteTable (mesa intermedia)
  tableCleared --> won: CompleteTable (última mesa)
  shopping --> playing: ContinueToNextTable
  won --> [*]
  lost --> [*]
```

Cada orden del agregado exige su fase y lanza `DomainError('INVALID_PHASE')` si no corresponde. La máquina de pantallas de `src/game` es otra cosa: decide qué se muestra (título, mesa, La Cantina, afiche del jefe) y se apoya en la fase del dominio.

## Principios que se cumplen en el código

- **Casos de uso limpios.** Cada uno toma la partida del repositorio, le da una orden, guarda y publica los eventos. No convierten datos ni preparan nada para la vista: la presentación tiene sus propios `DTO` y `Mapper`.
- **Validación y errores tipados.** Los errores de reglas son `DomainError` con un código (`EMPTY_BAG`, `INSUFFICIENT_FUNDS`, `CELL_OCCUPIED`…); los de orquestación, `ApplicationError`. La interfaz muestra mensajes según el código.
- **Validar antes de mutar.** Una orden que falla no deja el estado a medias ni publica eventos. Hay pruebas que lo comprueban comparando el estado antes y después.
- **Datos y no código.** Cambiar precios, valores de agujeros, el objetivo de cada mesa o el calendario de Don Cerrojo se hace en `src/config`. La configuración se valida al cargar.
- **Reproducible.** Con la misma semilla y los mismos lanzamientos, la partida produce exactamente los mismos eventos.

## Decisiones tomadas durante el desarrollo

1. **La bolsa guarda conteos por tipo de ficha.** Las fichas del mismo tipo son intercambiables, así que no tienen identidad propia; la identidad que necesitan la física y el render la da el lanzamiento (`ThrowTicket.id`).
2. **La ficha es el costo del lanzamiento.** Lanzar la saca de la bolsa. Si alguna parte puntúa, vuelve una sola vez y se calcula una sola propina; si ninguna puntúa, se pierde.
3. **Un informe por lanzamiento.** La física espera a que todas las partes de la moneda (las dos mitades de la ficha partida) terminen y envía un solo `ThrowReport`. El dominio valida su forma.
4. **El dominio es la autoridad.** Si la física informa una entrada al sapo con la boca cerrada, el dominio la convierte en pérdida por bloqueo.
5. **Comprar y colocar una pieza es una sola operación.** Así nunca queda una pieza pagada sin colocar. Cancelar la colocación equivale a no comprar.
6. **Objetivos redondeados a 10.** 300 × 1.6² = 768 se redondea a 770 en el dominio, de modo que lo que muestra la interfaz es el valor real.
7. **Ofertas reproducibles por visita.** La semilla de cada visita a La Cantina se deriva de la semilla de la partida y del número de visita, así una visita no depende de cuántos números aleatorios se usaron antes.
8. **Siempre queda una moneda.** No se permite una compra que deje la bolsa vacía, porque la siguiente mesa empezaría perdida.
9. **El valor del sapo en el tablero debe coincidir con las reglas.** La validación de la configuración lo exige para que el número que se muestra y el que puntúa no se separen.

## Física (hito 03)

`src/infrastructure/physics` simula la mesa con cannon-es a escala real (mesa de 61 cm, fichas de 3 cm y 32 g) y paso fijo de 1/240 s. Corre igual en el navegador y en Node, y no conoce los puntajes: publica `coinImpact`, `toadTouched`, `coinSplit`, `coinCaptured`, `coinLost` y, cuando todas las partes de un lanzamiento terminaron, `throwResolved` con el `ThrowReport` que consume el dominio.

| Pieza | Cómo está hecha |
|---|---|
| Superficie | Plano estático. Fuera del área de la mesa, la moneda deja de colisionar con él y cae |
| Agujeros, mariposa, balancín | Zonas de captura circulares: centro dentro del radio, cerca de la superficie y velocidad horizontal bajo un umbral |
| Puente | Arco bajo de bronce con una zona rectangular debajo; la viga bloquea los tiros que caen sobre ella |
| Sapo | Cuerpo de esferas. La cabeza colisiona solo en su parte trasera: la boca es un hueco con un sensor esférico. Con la boca cerrada aparece una placa y el sensor no cuenta |
| Mariposa | Cruz cinemática que gira con aspas fuera del centro: protege el agujero de los tiros que caen cerca |
| Balancín | Tapa cinemática con bisagra que se abre hasta 100° y se cierra; solo cuenta abierta |

Los pasos del lanzamiento son funciones puras (`LaunchModel.ts` y `ballistics.ts`): la barra de pulso, la desviación, el ápice y el solver balístico. Así se prueban sin simular.

### Decisiones de la física

1. **Arco bajo y siempre a la vista.** El primer diseño usaba un tiro en globo para pasar sobre el sapo hasta el puente, que estaba detrás. Al llevar el render a la cámara real, la moneda salía del cuadro un tercio del vuelo. Se cambió el tablero (el sapo al fondo y el puente delante, como en las mesas de cantina) y el ápice bajó a 8 cm más 8 cm por metro: la moneda se ve entera, el vuelo dura medio segundo y cae casi sin deslizar. La celda (0,2), detrás del sapo, queda tapada a propósito.
2. **Solver exacto para el integrador.** cannon-es integra con Euler semi-implícito, que desvía la moneda casi un centímetro en un vuelo de 0.75 s. El solver adelanta medio paso de gravedad en la velocidad inicial y el error queda bajo un milímetro. En el aire no hay amortiguación; se activa al primer contacto.
3. **Desviación determinista y angular.** Soltar la barra fuera del centro manda la moneda hacia ese lado y la deja corta, siempre igual. No hay azar. La desviación crece con la distancia (error angular), así los agujeros lejanos son más difíciles y su valor más alto tiene sentido.
4. **Colisión continua contra la mesa.** A 4 m/s la moneda baja 1.7 cm por paso y se hundía varios milímetros antes de que el solver la viera; el empuje de salida le daba rebotes de 3 a 19 cm según el ángulo. Si atraviesa el plano, se retrocede por su trayectoria hasta dejar 0.3 mm de contacto.
5. **Sin reducción de fricción.** cannon-es estima la fricción con la gravedad y no con el golpe. Sumar la fricción de los puntos de contacto de una moneda plana se acerca a la fricción de impacto real; con la reducción activada, las monedas patinaban 30 cm.
6. **Rebote de la saltarina determinista.** Su primer rebote usa su restitución por la velocidad de impacto más un impulso fijo, caiga plana o de canto.
7. **Contactos agrupados.** cannon-es emite un evento por cada punto de contacto; la física los agrupa por cuerpo y por paso, y guarda el más fuerte.
8. **Piezas gruesas.** Las tapas, aspas y vigas tienen al menos el espesor que la moneda recorre en un paso, para que no las atraviese.

## Render y dirección de arte (hito 04)

`src/infrastructure/render` dibuja la escena con Three.js a partir del tablero del dominio y de lo que informa la física.

- **Dos capas.** El mundo se renderiza a baja resolución (640 × 360 a ×3 en 1080p) con filtro Nearest y se escala con un factor entero en un shader propio: dithering Bayer suave en todo y menos profundidad de color solo en el fondo, según la profundidad. Encima va la capa nativa de la línea de tiro (`AimOverlay`), que nunca se pixela: el camino del tiro sobre la mesa, la retícula, el anillo de pulso y la estela de las monedas en vuelo. Las etiquetas con los valores de los objetivos son HTML.
- **Modelos procedurales.** Mesa con cajones numerados, agujeros con aro de bronce, sapo con la hoja de expresiones del volumen 2 (respira, parpadea, se aplasta, abre la boca y cierra la placa de Don Cerrojo), puente de bronce verde, mariposa y balancín. Las partes que chocan miden lo mismo que en la física.
- **Luz.** Lámpara cálida con sombras, ambiente oscuro, contorno frío del color del barrio y sombra circular bajo cada moneda para leer su altura.
- **Fondo.** Desde la altura del lanzador, el rayo superior de la pantalla toca el piso a unos 4.4 m: todo el fondo tiene que estar más cerca. Por eso el fondo es la pared de la cantina con su ventanal a la calle, afiches chicha, jabas y el neón. Lo que se ve por el ventanal cambia por mesa con el color script del volumen 2 (Rímac, Barrios Altos y La Victoria para el jefe). Solo la decoración tiene un temblor PSX leve.
- **Cámara.** Detrás del lanzador, con la mesa completa en 16:9 y 16:10; en pantallas angostas abre el campo de visión. Tiene un acercamiento suave al sapo para el "¡SAPO!".

`TableController` (en `src/game`) une la entrada, los casos de uso, la física y el render: apuntar, cargar la barra (empieza en un extremo para que soltar de inmediato no regale el tiro), soltar y devolver el informe al dominio.

## Flujo de la partida e interfaz (hito 05)

`GameFlow` (en `src/game`) usa la máquina de pantallas para recorrer título, mesas, resultado, La Cantina, afiche del jefe y final. Llama a los casos de uso y pasa sus snapshots por los `Mapper` de `src/presentation/mapper` (`HudMapper`, `CantinaMapper`, `TableResultMapper`, `BossIntroMapper`, `RunSummaryMapper`, `ErrorMessageMapper`) para obtener los `DTO` que pintan las pantallas de `src/presentation/ui/screens`. Las pantallas no leen el dominio y no conocen los casos de uso: reciben un DTO y avisan intenciones (comprar, seguir, jugar).

Los eventos de dominio se convierten en reacciones visibles en un solo lugar: puntos flotantes sobre la celda, "¡SAPO!" con acercamiento y boca abierta, propina junto a la bolsa, avisos de las cábalas y la anticipación del sapo antes de que Don Cerrojo cierre la boca. Los errores de reglas llegan al jugador como mensajes cortos según su código.

## Juice y audio (hito 06)

- **`EffectsDirector`** (`src/presentation/effects`) escucha los eventos de la física y del dominio y dispara las capas de cada evento: squash de la moneda al golpear, polvo de madera, la moneda que cae y se encoge en el agujero, la que se apaga al perderse, números flotantes con el color del valor, cuenta del puntaje con ticks que suben de tono, propina que vuela a la bolsa, el sapo que tiembla al ser rozado y la placa que asoma antes de que Don Cerrojo cierre la boca. Depende de interfaces (escena, HUD, audio y control del loop), no de Three.js ni de Web Audio.
- **El "¡SAPO!"** sigue un calendario puro (`sapoSchedule`) con la figura 9 del volumen 2: hit-stop de 80 ms (congela la física, no la interfaz), sacudida de 0.15 s, fanfarria y croar, texto gigante, squash y estiramiento del sapo, acercamiento, lluvia de 32 monedas y golpe del multiplicador, en 1.2 s.
- **`Tweener`** (`src/shared/Tween.ts`) anima y programa llamadas con el tiempo del juego, no con relojes del navegador: se pausa con el juego, sigue el hit-stop y se prueba sin DOM. Los retrasos entre pantallas también usan tiempo de juego.
- **Audio** (`src/infrastructure/audio`) con Web Audio y sin archivos: buses de música y efectos con compresor, efectos sintetizados (clink FM con parciales inarmónicos, golpe de madera, swoosh, fanfarria, croar, metal del jefe, redoble) y música chicha procedural: güiro "largo-corto-corto", bajo raíz y quinta, bombo y guitarra que pasea por la pentatónica menor de La, con un scheduler de anticipación. En la mesa del jefe sube el tempo y entran los timbales. Se puede reemplazar el grito por una grabación (`AUDIO.recordedShout`).
- **Video para el tráiler.** El escenario `05-evento-sapo` pausa el loop y lo avanza cuadro a cuadro con tiempo sintético (también las animaciones CSS), y arma un MP4 a 30 fps con ffmpeg. Sale fluido aunque Chrome renderice por software.

## Interfaz chicha, opciones y controles (hito 07)

- **Pantallas** conectadas a la máquina de estados: título, cómo se juega, opciones, mesa (HUD de la figura 10), pausa, resultado, La Cantina (figura 11), afiche del jefe (figura 3), victoria y derrota. El estilo chicha (degradado fluorescente, sombra desplazada, franjas y zigzag) va en títulos, carteles y premios; sobre la mesa solo hay paneles oscuros y limpios.
- **Preferencias** como puerto de la aplicación (`SettingsStorePort`) con su adaptador `LocalSettingsStore`. Volumen de música y efectos, pixelado, sacudida (completa, reducida o sin) y destellos. Se validan campo por campo y, si `localStorage` falla (modo privado, cuota llena o JSON roto), el juego sigue con los valores por defecto y lo avisa.
- **Controles**: mouse para apuntar, mantener y soltar; rueda o clic derecho para cambiar de ficha. Teclado: Espacio para lanzar, Tab o Q y E para cambiar de ficha, Esc para cancelar la carga o pausar. La pausa congela la simulación, no la interfaz.
- **Pantallas bajas**: en 1280 × 800 (Steam Deck) La Cantina y los afiches se compactan. Una prueba e2e recorre todas las pantallas en 1920 × 1080 y en 1280 × 800 y falla si algo se sale de la pantalla o si los paneles del HUD se pisan.

## Pruebas

| Tipo | Dónde | Qué cubre |
|---|---|---|
| Unitarias | `tests/unit` | Reglas, bolsa, tablero (incluida la casilla detrás del sapo), jefes, cábalas, tienda, cuenta, volver a sacar, aro dorado, medallas, validación de configuración, agregado, casos de uso, récords, progreso y desbloqueables, Noche brava y tutorial |
| Partidas en papel | `tests/unit/application/paper-run.test.ts` | La noche completa de 9 mesas con semilla fija que termina en victoria y otra en derrota, sin física ni gráficos |
| Balance | `tests/balance` (`npm run balance`) | Curvas de acierto con la física y simulación de miles de noches por perfil de jugador |
| Simulación | `tests/sim` | Física en Node: captura en cada objetivo con pulso perfecto, boca cerrada, moneda rápida, caídas, fichas especiales, balancín, determinismo, rendimiento con 10 monedas, la unión dominio + física y el alcance: el tiro perfecto llega a toda casilla elegible y a ninguna bloqueada |
| Juice, música y ambiente | `tests/unit/effects` | Tweens, calendario del "¡SAPO!", sacudida, colores por valor, tono del clink, el generador de música chicha con su estilo por barrio y el color script de la noche |
| Presentación | `tests/unit/presentation` | Los `Mapper`: textos del HUD, ofertas de La Cantina, celdas tapadas por el sapo, resultados, mensajes de error, desbloqueables y tarjeta del barrio; y la cortina: sus franjas son las de la marca, ninguna oscura, y la tarjeta entra con la cortina cerrada |
| End to end | `tests/e2e` | El juego real en Chrome: carga sin errores; resolución del mundo y pixelado en caliente; la noche completa de 9 mesas con semilla fija que cobra la cuenta, compra, coloca, mejora con el aro dorado, vuelve a sacar, vence a los tres jefes, anuncia los desbloqueos, abre la Noche brava y vuelve a jugar; una derrota por quedarse sin tiros; el tutorial de la primera noche con el mouse simulado, en tamaño de laptop y con un jugador que hace clic antes de tiempo; el video del "¡SAPO!" cuadro a cuadro; todas las pantallas en 1920 × 1080, 1280 × 800 y 1366 × 650 con control de desbordes y de botones recortados o tapados, y en La Cantina los botones de compra se prueban con el mouse encima, después de que la carta se inclina, como hace una persona; reinicios sin fugas de memoria de GPU y física dentro de presupuesto; el HTML offline abierto con `file://` sin pedir nada a la red; y La Cantina en nueve tamaños de pantalla, antes y durante la colocación de una pieza, más la cortina entre pantallas (cubre todo con franjas de color vivo y la tarjeta del barrio espera a que termine de bajar). Cada escenario cierra sus páginas al terminar para no robarle CPU al siguiente. Guarda capturas para el GDD |

`npm run test:coverage` exige más de 90 % de cobertura en el dominio y la aplicación. `npm run test:sim` corre solo la física.

## Calidad, rendimiento y despliegue (hito 08)

- **Sin fugas al reiniciar.** Reconstruir el tablero creaba un sapo nuevo y geometrías nuevas por pieza, y el fondo guardaba texturas de cada ambiente. Ahora el sapo se crea una vez y se reposiciona, las geometrías de los objetivos se comparten y el fondo libera lo que no usa. `SceneRenderer.gpuMemory` expone el conteo de geometrías y texturas de Three.js, y el escenario `07-memoria-estable` reinicia seis veces y falla si crece.
- **Presupuesto.** La física se mide por paso fijo y se expresa como lo que cuesta un cuadro de 60 fps (4 pasos de 1/240 s). Así un cuadro lento, que corre más pasos para ponerse al día, no se cuenta como física lenta. La prueba exige menos de 2 ms mientras la moneda vuela. El panel de rendimiento (F3 o `?debug=1`) muestra fps, tiempo de CPU por cuadro, física, resolución del mundo y memoria de GPU, para comprobar los 60 fps en la laptop de la exposición.
- **Dos builds.** `dist/` para la web, con rutas relativas. `dist-offline/sapo-offline.html` con `vite-plugin-singlefile`: código, estilos y fuentes en un solo archivo. `scripts/finish-offline.mjs` lo renombra y falla si el HTML todavía apunta a algún archivo externo. El escenario `08-offline` lo abre con `file://`, juega un tiro y falla si hubo una sola petición de red.
- **Despliegue.** `.github/workflows/deploy.yml` verifica (`npm run check`), arma los dos builds y publica `dist/` en GitHub Pages en cada push a `main`. Los pull requests solo se verifican. El HTML offline queda como artefacto de cada ejecución.
- **Hook de pruebas.** `window.__SAPO_TEST__` queda también en producción: permite que las pruebas e2e y el video controlen el juego sobre el build real. No da ventaja a nadie en un juego de un jugador sin servidor.

## Dificultad, progresión y economía (hito 09)

- **La noche** son 9 mesas en 3 barrios (`TABLES` y `BARRIOS` en `src/config/tables.ts`). Cada mesa declara objetivo, tiros, pago y jefe; el dominio valida que los objetivos crezcan y que solo las mesas de jefe tengan jefe. El snapshot trae el plan completo (`night`) para que la interfaz muestre lo que viene y la ruta final sin leer la configuración por su cuenta.
- **Jefes como efectos declarados.** `BossDefinition` combina `mouthClosedEvery`, `chargePerLostThrow` y `valueFactor`; `createBoss` arma una `BossRule` genérica. El agregado pregunta "¿cuánto paga este objetivo?" o "¿cuánto se cobra por fallar?" sin saber qué jefe tiene enfrente.
- **Cábalas por ganchos.** Se sumaron `onSapo` (factor del sapo) y `onPayout` (bono de la cuenta); el contexto trae `capturesThisTable`. Las cuatro cábalas nuevas no tocaron el agregado más allá de aplicar los efectos.
- **La cuenta.** Al ganar, el snapshot muestra `pendingPayout` (la boleta se dibuja antes de cobrar) y `completeTable` cobra lo mismo. El cálculo es puro (`computePayout`).
- **Volver a sacar.** `Run.rerollOffers` y el caso de uso `RerollOffers` cambian solo las ofertas no vendidas, con semilla derivada de la visita y del número de cambio: es reproducible.
- **¿Alcanza?** En La Cantina se compra todo lo que se pueda pagar, sin límite por visita. El cobre es el mismo con el que se lanza y la regla pide quedar con al menos una moneda. El dominio calcula para cada oferta y para volver a sacar si se puede pagar (`ok`, `notEnoughCopper` o `mustKeepCoin`) y lo deja en la foto de la partida; la compra usa la misma función. Así el botón nunca dice "Comprar" en algo que la regla va a rechazar. Al pasar el mouse por una carta, la billetera muestra con cuántas monedas quedaría el jugador y avisa en magenta si no alcanzan para todos los tiros de la mesa siguiente.
- **Aro dorado.** Una pieza puede ser `freeCell` o `upgrade`. `Board.upgrade` duplica el valor y marca el objetivo como `golden`; el render le pone el aro amarillo.
- **Límite de tiros.** La mesa se pierde con la bolsa vacía o sin tiros (`tableLossReason`). El historial por mesa (`history`) guarda cómo terminó cada una.
- **Balance con datos.** `tests/balance` mide curvas de acierto con la física y simula miles de noches con el dominio real. Método y resultados en [`BALANCE.md`](BALANCE.md).

## Satisfacción (hito 10)

- **Arte compartido** en `src/presentation/ui/art`: monedas en SVG con canto, estrías y brillo; iconos de cábalas, jefes y objetivos con contorno grueso. Las ilustraciones de objetivos y el mapa de la mesa salen de `ModelStudio` (infraestructura), que fotografía los modelos 3D del juego en una escena aparte con fondo transparente. La presentación las pide por el puerto `ArtProvider` y, si no hay WebGL, usa los iconos planos.
- **Animaciones con tiempo del juego.** La Cantina, la cuenta y el resumen usan su propio `Tweener`. `Tweener.flush()` termina todo en orden, así un clic salta el conteo y las pruebas no esperan.
- **La Cantina** reparte las cartas, inclina la carta hacia el mouse, paga moneda por moneda, sella la carta y manda el objeto a la bolsa, a la mesa o al estante. Las compras devuelven el DTO nuevo o un mensaje: la pantalla decide cómo celebrarlo.
- **Tutorial** como guion puro (`TutorialScript`): pasos con texto, el elemento que se ilumina y el evento o los eventos que los cierran (`next`, `aim`, `charge`, `throw`, `resolved`). "Apunta" se cierra cuando la retícula llega a la celda del agujero de 80, no al pasar el mouse por cualquier parte. Mientras el jugador lee un paso que se cierra con "Siguiente", la mesa deja apuntar pero no lanzar (`TableController.setThrowLock`); si igual hace clic, el botón "Siguiente" late para mostrarle cómo seguir. Así el tutorial nunca se queda atrás de la jugada. El paso de espera del vuelo no tiene cartel ni sombra, y el contador no cambia de total a mitad de camino. `CoachOverlay` dibuja el foco sin bloquear el mouse y oscurece menos cuando el jugador tiene que apuntar. Lo visto se guarda en las preferencias.
- **Récords** con el puerto `RecordsStorePort`, el caso de uso `RegisterRunResult` y el adaptador `LocalRecordsStore`. **Medallas y rangos** son reglas puras del dominio (`medals.ts`) con umbrales en `src/config/medals.ts`.
- **Cortinas** de franjas entre pantallas (`Curtain`), sin destellos.

## Fases, ambiente y desbloqueables (hito 11)

La razón de cada decisión, con sus números, está en [`RESPALDO.md`](RESPALDO.md).

- **Casillas alcanzables.** `Board.isBehindToad` y `Board.blockedCells` calculan qué casillas tapa el sapo a partir de dónde está. `validatePlacement` lanza `CELL_BLOCKED` y `Board.fromLayout` rechaza una mesa con un objetivo ahí. La foto de la partida trae `board.blocked`, así La Cantina sombrea esas casillas sin conocer la regla.
- **Ambiente como datos.** `Mood` en `src/config/scene.ts` describe cada barrio (hora, cielo, sol o luna, horizonte, letrero, afiches, luces, niebla, garúa y acento). `BARRIOS` dice qué ambiente y qué estilo de música usa cada barrio. `TableController.enterTable` llama a `SceneRenderer.setMood`; `Backdrop` dibuja el cielo y la calle en un canvas pixelado y cambia afiches, letrero y tinte de la pared. El dominio no sabe nada de colores: el evento `TableStarted` trae el barrio y `EffectsDirector` cambia el estilo de la música.
- **Música por barrio.** `chichaBar(..., style)` transporta bajo y guitarra a la tonalidad del barrio y puede dejar los timbales fijos. `AudioEngine.setStyle` toma el tempo; en la mesa del jefe suma 6 bpm.
- **Tarjeta del barrio.** `BarrioCardMapper` decide si la mesa es la primera de su barrio y arma el DTO; `Curtain.play` la muestra con la cortina cerrada. El acento del barrio llega a la interfaz como `--barrio-accent`.
- **Progreso y desbloqueables.** `src/domain/unlocks.ts` define `LifetimeProgress` y funciones puras para saber qué está desbloqueado, qué es nuevo y cuánto falta. Lo desbloqueado se deriva del progreso y no se guarda. Los desbloqueables (`src/config/unlocks.ts`) declaran condición, recompensa y la razón que muestra el manual.
- **Cábalas nuevas sin tocar el agregado.** El surtido sale de `RunConfig.shopCharms`; `StartRun` le suma las cábalas desbloqueadas. Se agregaron dos ganchos: `throwsLeft` en el contexto (Monedero) y `onShopPrice` (Tijera), que `Run.priced` aplica sobre el precio de lista al generar, al volver a sacar y después de comprar.
- **Noche brava** como `Stakes` en la configuración: `withStakes` multiplica los objetivos y redondea a 50. `StartRun` la rechaza con `STAKES_LOCKED` si no está abierta.
- **Persistencia.** `RecordsStorePort` suma `bossesBeaten`, `saposTotal` y `progressOf`; `LocalRecordsStore` descarta valores inválidos al leer. `RegisterRunResult` devuelve solo lo recién desbloqueado y `GetUnlocks` alimenta título, manual y opciones por medio de `UnlockMapper` y `CodexMapper`.

## Línea de tiro (hito 12)

La razón de cada decisión está en [`RESPALDO.md`](RESPALDO.md#4-línea-de-tiro).

- **Cinta en pantalla.** `AimOverlay` dibuja cintas con un shader propio: cada punto se duplica en dos vértices y el shader los separa en pantalla, así el ancho es en píxeles. El mismo shader hace los trazos que avanzan, el degradé, el borde oscuro, la forma de V (`uChevron`) y el desvanecido en los extremos. La geometría es de doble cara: el sentido de los triángulos depende de hacia dónde va la cinta en pantalla.
- **Matemática aparte.** `aimMath.ts` (buffers de la cinta, camino sobre la mesa, radio del anillo, tono, cruce del centro y estela) es puro y se prueba sin WebGL en `tests/unit/render/aim-math.test.ts`.
- **Qué se dibuja.** El camino del tiro sobre la mesa desde el borde delantero hasta donde cae (`tablePath`), la retícula en el punto ajustado a la mesa (`plan.aim`), el anillo de pulso alrededor y la estela de cada moneda en vuelo. `TableController.frame` arma un `LaunchPlan` con el pulso actual (o 0 al solo apuntar) y le pasa origen, caída y pulso.
- **Destello al centrar.** Se enciende al cruzar el centro entre dos cuadros, no solo al caer en la ventana perfecta, que dura menos que un cuadro a 30 fps.
- **Entrada.** No se carga sin un punto donde apuntar; mientras se carga, el último punto se conserva; perder el foco de la ventana cancela la carga.

## Menú principal y Tu mesa (hito 13)

La razón de cada decisión está en [`RESPALDO.md`](RESPALDO.md#6-menú-principal-noche-brava-y-tu-mesa).

- **Objetos de Tu mesa en el dominio.** `TOAD_SKINS`, `TABLE_FINISHES` y `AIM_THEMES` (en `domain/types.ts`) con `BASE_COSMETICS`. El premio `cosmetic` se suma a los desbloqueables, junto con dos condiciones nuevas: `nightsPlayed` y `bravaWon`. `LifetimeProgress` cuenta las noches jugadas y las Noches bravas ganadas; `RecordsStorePort` guarda `bravaWon`.
- **Lo que se ve, en la aplicación.** Las preferencias guardan lo elegido (`toadSkin`, `tableFinish`, `aimTheme`) y `wornCosmetics` decide lo que se muestra: lo elegido si está ganado, si no lo de base.
- **Render.** `ToadModel.setSkin` (bronce, pátina y oro), `Materials.setTableFinish` (cambia las texturas de la tapa, los cantos y la madera oscura; las de cada acabado se arman una vez) y `AimOverlay.setTheme` (redibuja la retícula y cambia el color de base del camino). `SceneRenderer.setFrameShift` corre el encuadre con `camera.setViewOffset`, sin mover la cámara.
- **Pantalla nueva `customize`** (`CustomizeScreen`, alcanzable desde el título). `UnlockMapper.toCustomize` arma el DTO. Al pasar el mouse por un objeto, `GameFlow` lo prueba con `deps.wear` sin guardar nada; al elegirlo, guarda la preferencia. `TableController.setPreviewAim` hace cargar la mira sola sobre un agujero y `setLookAround` deja que el sapo siga el cursor en el título y en Tu mesa.
- **Título.** `TitleScreen` arma el botón Jugar, los cuatro accesos con ícono (`menuArt`, `cosmeticArt` y `unlockArt`), el cartel de la Noche brava cerrada, la cinta de estadísticas (`TitleUnlocksDTO.stats`) y la marquesina. Las animaciones son de CSS y respetan "sin destellos" y "reducir movimiento".

## Desbloqueables, menú y cambios al instante (hito 14)

La razón de cada decisión está en [`RESPALDO.md`](RESPALDO.md#7-desbloqueables-propios-menú-ordenado-y-cambios-al-instante).

- **Pantalla nueva `unlocks`** (`UnlocksScreen`). `UnlockMapper.toScreen` arma la vitrina en dos grupos con su número de columnas; cada `UnlockEntryDTO` separa lo de la tarjeta (dibujo, nombre, `progressShort`, `fresh`) de lo de la ficha (`how`, `reward`, `why`, `category`, `action`). Elegir otra tarjeta solo cambia la ficha. La máquina de pantallas permite `title → unlocks`, `unlocks → customize | table | title` y `customize → unlocks`.
- **El manual ya no lleva desbloqueables.** `CodexMapper.toDTO()` no recibe el progreso y `CodexDTO` no tiene `unlocks`. `unlockPicture` pasó a `iconArt.ts`.
- **Lo visto.** La preferencia `seenUnlocks` guarda los desbloqueables cuya ficha se abrió o que se probaron. Los mappers calculan `fresh` (ganado y no visto) y el título cuenta cuántos hay.
- **Tu mesa sin redibujar.** `CustomizeScreen.render` arma la pantalla una vez; `wear(cosmetic)` cambia clases en las tarjetas del lugar y la ficha. `GameFlow.wearCosmetic` guarda la preferencia, suena y llama a `deps.celebrate(slot)`.
- **Render.** `ToadModel.setSkin(skin, animate)` funde los colores en 0.35 s y `celebrate()` abre la boca con un saltito. `Materials` agrega al shader Lambert de la madera un barrido (`onBeforeCompile`): mientras `uSweep` está entre 0 y 1, lo que ya alcanzó el frente diagonal muestra la textura de `uSweepMap`, con un filo emisivo. `SceneRenderer.setTableFinish(finish, animate)` lo anima en 0.6 s y completa el anterior si llega otro. `celebrateCosmetic` hace brillar la lámpara o late la mira (`AimOverlay.pulse`).
- **Composición.** `bootstrap` pone lo elegido de una al arrancar y anima los cambios después (salvo "reducir movimiento"). Solo vuelve a vestir la mesa si cambió lo elegido, para que guardar otra preferencia no pise la vista previa.
- **Menú.** `TitleScreen` arma una fila de modos (Jugar y, si está abierta, la Noche brava) y otra de accesos (Tu mesa, Desbloqueables, Cómo se juega, Opciones y, si está cerrada, la Noche brava al final). El cartel de la Noche brava cerrada se alinea con el botón que se tocó y lleva a su ficha. Esc vuelve atrás desde el manual, Desbloqueables y Tu mesa.

## La Noche brava como fiesta (hito 15)

La razón de cada decisión está en [`RESPALDO.md`](RESPALDO.md#8-la-noche-brava-como-fiesta).

- **Contenido en `config/brava.ts`.** `BRAVA_MOODS` (un `Mood` por barrio, con afiches que pueden llevar `ink`), `BRAVA_MUSIC` (`MusicStyle` con `genre: 'brava'`), `BRAVA_TAGLINES` y `PARTY` (reflectores, foquitos, cohetes, papel picado y confeti).
- **Dominio.** `TableStarted` lleva `stakes`: la presentación sabe que la noche es brava sin preguntarle al juego.
- **Audio.** `bravaBar` en `musicPattern.ts`, con cuatro instrumentos nuevos sintetizados en `AudioEngine`: `cowbell`, `conga`, `organ` y `whistle`. `barFor(style)` elige el patrón y el cambio entra en el próximo compás.
- **Render.**
  - `PartyLayer` agrega dos `SpotLight` (siempre en la escena, con intensidad cero fuera de la fiesta), papel picado instanciado que se mece, foquitos instanciados con persecución de luz, cohetes con mezcla aditiva detrás del vidrio y confeti instanciado que cae, se posa y se apaga.
  - `ToadModel.setPartyHat`.
  - `SceneRenderer.setMood(…, brava)` y `setBrava(on)` vuelven a aplicar el barrio actual con o sin fiesta; `confetti(center, count)`.
- **Efectos.** `EffectsDirector` pone la música brava del barrio y suma confeti al "¡SAPO!" y a la mesa ganada.
- **Composición.** `GameFlow.present` llama a `deps.ambience(brava)`: prendida en las pantallas de una noche brava y apagada en los menús. En el título, `TitleActions.previewBrava` la prende mientras el mouse está sobre el botón. `bootstrap` sincroniza:
  - `document.body.dataset.stakes`;
  - `renderer.setBrava`;
  - el estilo de la música.
- **Interfaz.** `styles/brava.css` cuelga de `body[data-stakes='brava']` y de `.curtain[data-stakes='brava']`. La cortina fija su ropa al empezar cada transición. `BarrioCardDTO.brava`, la frase y el acento salen de `BarrioCardMapper`. `KEEPER.bravaEnter` tiene los saludos de Doña Chela.

