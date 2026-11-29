# Prompt maestro 11 · Fases, ambiente y desbloqueables

> Requiere los prompts 00 a 10. Nace de una prueba del alumno con la noche completa. Pedido del alumno, con la ortografía corregida: "Al agujero que está detrás del sapo no se puede llegar de ninguna forma. Además quisiera que la ambientación también cambie, no sé, de acuerdo a cada fase de dificultad. Además que haya desbloqueables, pero obviamente cada cosa que agregues debe tener un respaldo". Referencias: los anuncios de capítulo de Hades, el ciclo de día y noche de Night in the Woods y los comodines y apuestas que se desbloquean en Balatro.

## Diagnóstico

1. **Una casilla que no sirve.** Detrás del sapo se puede comprar un agujero que la moneda no alcanza. El jugador paga por nada y no hay forma de saberlo antes.
2. **Las fases no se sienten.** Los tres barrios cambian números (objetivos, tiros, velocidad de la barra), pero la cantina se ve y suena igual de la mesa 1 a la 9.
3. **Nada queda después de una noche.** Ganar o perder no deja progreso; la segunda partida es idéntica a la primera.

## Objetivo

Que la mesa nunca venda algo inalcanzable, que cada barrio se reconozca a simple vista y al oído, y que cada fase de la noche deje algo para la siguiente partida. Todo con respaldo: una razón de diseño escrita, una prueba automática que la vigile y, cuando toca el balance, números de simulación.

## 1. Casillas alcanzables

- Medir con la física real qué casillas se alcanzan (curvas de acierto del prompt 09) antes de decidir.
- Regla en el dominio: las casillas de la columna del sapo que quedan detrás de él no admiten piezas. Se calcula a partir de la posición del sapo, no se marca a mano.
- Colocar ahí falla con un error tipado (`CELL_BLOCKED`) y una configuración con un objetivo ahí no carga.
- En La Cantina la casilla se ve sombreada y explica por qué.
- Prueba de simulación: el tiro perfecto entra en toda casilla que el juego deja elegir y en ninguna de las bloqueadas.

## 2. Color script por barrio

Cada barrio es una hora de la misma noche limeña. Definir un `Mood` por barrio en configuración con:

- Hora, colores del cielo, sol o luna, estrellas y horizonte propio (Rímac con el cerro San Cristóbal, Barrios Altos con balcones de cajón, La Victoria con letreros).
- Letrero de neón y afiches del barrio (chichería, peña criolla, cumbia).
- Luz ambiente, niebla, ventanas encendidas y garúa solo en la madrugada.
- Color de acento que la interfaz toma del barrio.
- Música: tempo y tono por barrio (base, cuarta y quinta), timbales fijos en el último; en la mesa del jefe, más tempo y la lámpara que late con el compás.
- Tarjeta del barrio sobre la cortina en la primera mesa de cada barrio: nombre, hora y una frase.

Restricciones:

- La mesa no pierde legibilidad: el oscurecimiento va al fondo, no al tablero.
- El sol y la luna tienen que verse en todos los tamaños de pantalla soportados, sin quedar detrás del letrero, del farol o del HUD.
- "Sin destellos" apaga el latido de la luz. Nada parpadea.
- El render recibe el ambiente por índice; el dominio no sabe nada de colores.

## 3. Desbloqueables

Cada fase deja algo:

| Fase                    | Desbloquea                          | Tipo               |
| ----------------------- | ----------------------------------- | ------------------ |
| Vencer a La Cobradora   | Monedero de la Cobradora            | Cábala en La Cantina |
| Vencer a la Tía Rebaja  | Tijera de la Tía Rebaja             | Cábala en La Cantina |
| Vencer a Don Cerrojo    | Llave de Don Cerrojo                | Cábala en La Cantina |
| Ganar la noche          | Noche brava (objetivos más altos)   | Modo               |
| 25 "¡SAPO!" en total    | Sapo de oro                         | Cosmético          |

Reglas:

- Una cábala desbloqueada entra al surtido; no se regala. Se compra con cobre como cualquier otra.
- Cada cábala da vuelta a la regla de su jefe.
- El progreso cuenta aunque se pierda la noche.
- Lo cosmético no toca el balance.
- El factor de la Noche brava se elige con simulación: el experto con todo desbloqueado tiene que ganar claramente menos que en la noche normal.
- Cada desbloqueable declara en configuración su nombre, cómo se consigue, qué da y **por qué existe**. Esa razón se muestra en el manual.

## Arquitectura

- Dominio: `LifetimeProgress` y funciones puras que calculan qué está desbloqueado y qué es nuevo. Lo desbloqueado no se guarda aparte; se deriva del progreso.
- Aplicación: `RegisterRunResult` suma la partida y devuelve lo nuevo; `GetUnlocks` informa estado y avance; `StartRun` agrega las cábalas desbloqueadas al surtido y rechaza un modo cerrado (`STAKES_LOCKED`).
- Infraestructura: el adaptador de récords guarda el progreso en `localStorage` y descarta valores inválidos.
- Presentación: `UnlockMapper` y DTO para el cartel del resumen, el contador del título, la pestaña del manual y la opción de piel del sapo.

## Criterios de aceptación

1. `npm run check` en verde con pruebas nuevas para la casilla bloqueada, el ambiente, la música, las cábalas nuevas, el progreso y los mappers.
2. `npm run balance:runs` escribe la tabla de desbloqueables: noche normal sin nada, con todo, y Noche brava con todo.
3. e2e: la noche completa anuncia los cuatro desbloqueos, el cartel entra en 1366 × 650, el título los cuenta y la Noche brava arranca con los objetivos duplicados. Capturas de cada barrio, de cada tarjeta y de cada pantalla de desbloqueos.
4. Un documento de respaldo (`docs/RESPALDO.md`) con cada decisión, su dato y su prueba.
