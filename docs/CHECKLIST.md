# Lista de verificación del prototipo

Revisión del alcance definido en el [prompt maestro 00](prompts/00-prompt-maestro-proyecto.md), de los criterios del [prompt 08](prompts/08-calidad-rendimiento-y-despliegue.md) y de las pasadas finales: [09 (dificultad y economía)](prompts/09-dificultad-progresion-y-economia.md), [10 (tienda, resultados y tutorial)](prompts/10-satisfaccion-tienda-resultados-y-tutorial.md) y [11 (fases, ambiente y desbloqueables)](prompts/11-fases-ambiente-y-desbloqueables.md) y [12 (línea de tiro y pulido)](prompts/12-linea-de-tiro-y-pulido.md) y [13 (menú y Tu mesa)](prompts/13-menu-y-tu-mesa.md). Cada punto dice dónde se comprueba: prueba automática, captura o revisión manual.

Fecha de la revisión: 28 de noviembre de 2026.

## Alcance del prototipo

| #   | Requisito                                                                                                                                     | Estado   | Evidencia                                                                                                                                                                                                   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Mesa de 5 × 5 con 8 agujeros de 50 a 300, mariposa, puente y sapo de bronce                                                                    | Cumplido | `src/config/tables.ts` y validación en `tests/unit/domain/config.test.ts`. Captura `02-mesa-1080p.png`                                                                                                       |
| 2   | Lanzamiento con mouse: retícula, camino del tiro sobre la mesa, anillo de pulso, barra de pulso oscilante, trayectoria con física real y rebotes | Cumplido | `tests/sim/ballistics-launch.test.ts`, `tests/sim/physics.test.ts`, `tests/unit/render/aim-math.test.ts` y escenario e2e `11-linea-de-tiro`. Capturas `02-moneda-en-vuelo.png`, `11-apuntando.png`, `11-cargando.png` y `11-boca.png` |
| 3   | Bolsa inicial de 10 monedas, cada tiro cuesta 1, las que entran vuelven con propina (tope 3 por mesa)                                          | Cumplido | `tests/unit/domain/run.test.ts`: inicio, acierto con propina, fallo que pierde la moneda y tope de propina                                                                                                  |
| 4   | "¡SAPO!": suma 500 × multiplicador y después duplica el multiplicador                                                                          | Cumplido | `tests/unit/domain/rules.test.ts` y `tests/sim/integration.test.ts`. Video `05-evento-sapo.mp4` y captura `05-sapo-climax.png`                                                                              |
| 5   | La noche: 9 mesas en 3 barrios (Rímac, Barrios Altos, La Victoria), cada uno con mesa chica, grande y jefe, con límite de tiros por mesa       | Cumplido | `src/config/tables.ts`, validación en `config.test.ts`, partida en papel de 9 mesas (`tests/unit/application/paper-run.test.ts`) y escenario e2e `03-partida-completa`                                     |
| 6   | Tres jefes con reglas propias: La Cobradora, La Tía Rebaja y Don Cerrojo, con cartel de presentación                                           | Cumplido | `tests/unit/domain/boss-charms-shop.test.ts`. Capturas `03-jefe-cobradora.png`, `03-jefe-tiaRebaja.png`, `03-jefe-donCerrojo.png` y `03-aviso-jefe.png`                                                   |
| 7   | La cuenta entre mesas: pago de la mesa, interés por cobre guardado y bonos de cábalas, con conteo que se salta con un clic                      | Cumplido | `computePayout` en `rules.test.ts`, `Tween.flush` en `tween-juice.test.ts`. Capturas `03-cuenta-imprimiendo.png` y `03-cuenta.png`                                                                          |
| 8   | La Cantina: 3 fichas, 3 piezas (agujero extra, balancín, aro dorado) y 6 cábalas, con volver a sacar de costo creciente                        | Cumplido | `boss-charms-shop.test.ts` y `usecases.test.ts`. El escenario `03` compra, coloca, mejora un agujero y vuelve a sacar. Capturas `03-cantina.png`, `03-cantina-colocando.png` y `03-cantina-volver-a-sacar.png` |
| 9   | Comprar se siente: la moneda vuela al mostrador, sello "¡TUYO!", la pieza viaja a la grilla y Doña Chela comenta                                | Cumplido | `CantinaScreen.celebrate`. Capturas `03-cantina-pagando.png` y `03-cantina-sello.png`                                                                                                                       |
| 10  | Tutorial guiado en la primera noche: mesa, la cuenta y La Cantina, con foco sobre cada parte y opción de repetirlo. No se adelanta: mientras se lee no se lanza | Cumplido | `tests/unit/presentation/tutorial.test.ts` y escenario e2e `09-tutorial` con el mouse simulado en 1366 × 650, incluido un clic antes de tiempo. Capturas `09-tutorial-*.png` |
| 11  | Resumen final con recorrido por barrio, medallas, rango y récord personal                                                                      | Cumplido | `tests/unit/domain/medals.test.ts`, `records.test.ts` y `mappers.test.ts`. Capturas `03-victoria-contando.png`, `03-victoria.png` y `04-derrota.png`                                                         |
| 12  | Manual "Cómo se juega" con ilustraciones de cada pieza, ficha, cábala y jefe, y mapa de la mesa                                                 | Cumplido | `CodexMapper` en `mappers.test.ts`. Capturas `06-1920x1080-manual-*.png`                                                                                                                                    |
| 13  | Publicación web con enlace público y versión offline en un solo HTML                                                                            | Cumplido | Workflow `.github/workflows/deploy.yml` para GitHub Pages y página publicada en claude.ai. Escenario `08-offline` abre `sapo-offline.html` con `file://`, juega y no hace peticiones de red                  |
| 14  | Ninguna casilla vende algo inalcanzable: detrás del sapo no se colocan piezas                                                                 | Cumplido | `tests/sim/reachability.test.ts` con la física real y `tests/unit/domain/bag-board.test.ts`. En La Cantina la casilla se ve sombreada. Detalle en [RESPALDO.md](RESPALDO.md) |
| 15  | El ambiente cambia con cada fase: hora, cielo, horizonte, letrero, afiches, garúa, música y acento por barrio, con tarjeta al entrar             | Cumplido | `tests/unit/effects/ambiance.test.ts`, `music.test.ts` y `unlock-mappers.test.ts`. Capturas `03-barrio-*.png` y `03-tarjeta-barrio-*.png` |
| 16  | Desbloqueables con respaldo: tres cábalas de jefe, Noche brava y sapo de oro, con progreso guardado                                           | Cumplido | `unlockable-charms.test.ts`, `unlocks.test.ts`, simulación en `docs/balance/unlocks.md` y escenario e2e `03`. Capturas `03-desbloqueos*.png`, `03-titulo-brava.png`, `03-desbloqueables.png` y `03-noche-brava.png` |
| 17  | Menú principal animado: Jugar destacado, accesos con ícono, cinta de estadísticas y marquesina. La Noche brava cerrada muestra candado y explica cómo se abre | Cumplido | `unlock-mappers.test.ts` y escenario e2e `12-menu-y-tu-mesa` en dos tamaños. Capturas `12-*-titulo.png` y `12-*-brava-cerrada.png` |
| 18  | Tu mesa: nueve objetos que personalizan el sapo, la mesa y la mira, desbloqueables por constancia, maestría y hazaña, con vista previa en vivo y selección guardada | Cumplido | `unlocks.test.ts`, `unlock-mappers.test.ts` y escenario e2e `12-menu-y-tu-mesa`. Capturas `12-*-tu-mesa.png`, `12-tu-mesa-completa.png` y `12-titulo-personalizado.png` |
| 19  | Desbloqueables en su propia pantalla: tarjetas con dibujo, nombre y estado, y la ficha completa al entrar a cada una. Lo nuevo se marca hasta verlo | Cumplido | `unlock-mappers.test.ts`, `settings.test.ts`, `game-loop.test.ts` y escenario e2e `12-menu-y-tu-mesa`. Capturas `12-*-desbloqueables.png`, `12-*-ficha.png` y `12-desbloqueables-completo.png` |
| 20  | Menú sin nada cerrado al frente, sin barras de desplazamiento grises y con cambios en Tu mesa al instante y animados, sin redibujar la pantalla | Cumplido | Escenario e2e `12-menu-y-tu-mesa`: orden del menú, sin desplazamiento interno, nodos que siguen en el documento después de elegir y acabado de la mesa leído del renderer. Detalle en [RESPALDO.md](RESPALDO.md) |
| 21  | La Noche brava se siente como fiesta: cumbia brava, ambiente propio por barrio, reflectores, papel picado, foquitos, cohetes, gorro del sapo, confeti e interfaz de fiesta, con las mismas reglas y piezas | Cumplido | `brava.test.ts`, `unlock-mappers.test.ts` y escenario e2e `13-noche-brava`. Capturas `13-*.png`. Detalle en [RESPALDO.md](RESPALDO.md) |

## Dificultad medida

`npm run balance` lanza la moneda con la física real y simula 3000 noches por perfil con el dominio del juego. Detalle en [BALANCE.md](BALANCE.md).

| Perfil   | Error al soltar | Gana la noche |
| -------- | --------------- | ------------- |
| Novato   | ±75 ms          | 1 %           |
| Promedio | ±50 ms          | 11 %          |
| Experto  | ±28 ms          | 68 %          |

Todos pasan la primera mesa. El novato cae en el primer jefe o en Barrios Altos; el promedio llega a La Victoria; el experto gana dos de cada tres noches. Con todo desbloqueado el experto gana 77 %, y en la Noche brava, 50 % ([RESPALDO.md](RESPALDO.md)).

## Criterios de calidad

| Criterio                                                 | Estado          | Evidencia                                                                                                                                       |
| -------------------------------------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check` en verde                                 | Cumplido        | Tipos, ESLint y 345 pruebas (285 unitarias y 60 de simulación)                                                                                    |
| `npm run test:e2e` en verde                              | Cumplido        | 13 escenarios en Chrome real                                                                                                                      |
| Pantallas sin desborde en 1920 × 1080, 1280 × 800 y 1366 × 650        | Cumplido        | `06-pantallas` revisa scroll, paneles que se pisan y botones recortados en título, mesa, jefe, cuenta, Cantina, manual, pausa, opciones y derrota; `03-partida-completa` revisa la victoria en los tres tamaños. 1366 × 650 es lo que deja Chrome en una laptop de 14" con escala al 150 %. `10-cantina-y-cortina` prueba La Cantina en nueve tamaños, de 1920 × 1080 a 1024 × 768 (incluidos 1536 × 864 y 1440 × 900, laptops al 125 %): el precio y el botón de cada carta quedan dentro y elegir dónde colocar una pieza no cambia el alto de las cartas |
| "Sacudida: sin" y "sin destellos" se respetan            | Cumplido        | `tests/unit/application/settings.test.ts`. Con sacudida en cero la Cantina marca la carta sin moverla; sin destellos se apagan confeti y brillos    |
| Sin fugas al reiniciar                                   | Cumplido        | Escenario `07-memoria-estable`: seis reinicios sin crecer en geometrías ni texturas                                                               |
| Física por debajo de 2 ms por cuadro                     | Cumplido        | El escenario `07-memoria-estable` falla si pasa de 2 ms                                                                                           |
| Carga inicial por debajo de 3 s                          | Cumplido        | JavaScript de 225 KB comprimido y 12 KB de CSS                                                                                                    |
| 60 fps a 1080p en una laptop con GPU integrada           | Revisión manual | Abrir el juego, presionar F3 y mirar los fps durante un "¡SAPO!". Las pruebas automáticas usan GPU por software y no sirven para esta medida       |
| README, arquitectura, balance y prompts                  | Cumplido        | `README.md`, `docs/ARCHITECTURE.md`, `docs/BALANCE.md`, `docs/RESPALDO.md` y `docs/prompts/` (00 a 15)                                                                |

## Revisión manual antes de la exposición

- [ ] Abrir `dist-offline/sapo-offline.html` con doble clic en la laptop de la exposición.
- [ ] Presionar F3 en la mesa 1 y confirmar 60 fps con el "¡SAPO!" en pantalla.
- [ ] Confirmar que el audio suena después del primer clic (los navegadores lo bloquean hasta que hay una interacción).
- [ ] Jugar la primera noche completa con el tutorial, con el mouse y sin el hook de pruebas.
- [ ] Revisar que el enlace público abre en una ventana de incógnito.

Las capturas citadas están en `tests/e2e/artifacts/` y se regeneran con `npm run test:e2e`.
