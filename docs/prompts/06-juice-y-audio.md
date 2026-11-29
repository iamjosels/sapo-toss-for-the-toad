# Prompt maestro 06 · Juice y audio

> Requiere los prompts 00 a 05.

## Objetivo

Que cada acierto se sienta bien y que el "¡SAPO!" sea el momento que el jugador quiere repetir. En este género la retroalimentación es el producto: si se quitan las animaciones y el sonido, el juego tiene que sentirse claramente peor.

## EffectsDirector

Un módulo de presentación que escucha el bus de eventos y dispara los efectos. Nunca toca reglas de dominio. Usa un sistema propio de **tweens** con funciones de easing (outQuad, outCubic, outBack, outElastic, inOutSine) y secuencias.

## Capas por evento

| Evento | Efectos |
|---|---|
| Lanzamiento | Anticipación de 100 ms en la mano, swoosh, sombra que acompaña a la moneda |
| Impacto | Squash de 50 ms en la moneda, polvo de madera, golpe seco con volumen según velocidad |
| Captura en agujero | Moneda que cae y se encoge en 100 ms, clink con tono según el valor, número flotante del color del valor, cuenta del puntaje |
| ¡SAPO! | Hit-stop de 80 ms, squash y estiramiento del sapo, sacudida de cámara de 0.15 s, lluvia de 24 a 40 monedas doradas, texto "¡SAPO!" gigante, golpe del multiplicador ×2, fanfarria con croar y tono que sube |
| Moneda perdida | Sonido apagado, la moneda se vuelve gris y se desvanece |
| Propina | Monedas pequeñas que vuelan a la bolsa del HUD |
| Mesa ganada | Afiche "¡MESA GANADA!" con franjas chicha y tambor |
| Jefe avisa | Barra que se asoma y sonido metálico |

Valores de partida tomados de la figura 9 del volumen 2; todos en `config/tuning.ts`.

## Sapo vivo

Respira en bucle (2 s), parpadea cada 3 a 6 s con intervalo aleatorio, sigue con la mirada la retícula y reacciona cuando una moneda lo toca sin entrar.

## Audio (Web Audio API, sin archivos)

- **Mezclador** con buses de música y efectos, compresor suave y volúmenes guardados en Opciones.
- **Efectos sintetizados**: clink metálico (FM con armónicos inarmónicos), golpe de madera (ruido filtrado con envolvente corta), swoosh, compra, error, aviso del jefe, fanfarria y croar del "¡SAPO!".
- **Música procedural chicha**: patrón de cumbia con güiro, bajo y una guitarra arpegiada en escala pentatónica menor, programada con un scheduler de lookahead para que no se desfase. Se intensifica en la mesa del jefe.
- Opción de reemplazar el grito "¡Sapo!" por una grabación (`public/audio/sapo.mp3`) si existe.
- El audio arranca solo después de la primera interacción, como exigen los navegadores.

## Accesibilidad

Opciones para reducir la sacudida, desactivar destellos y bajar el pixelado. Con sacudida reducida, el hit-stop y los números se mantienen.

## Criterios de aceptación

1. Pruebas unitarias del sistema de tweens y del calendario de eventos del "¡SAPO!".
2. Sin pérdidas de fotogramas visibles durante el "¡SAPO!".
3. Un video corto del evento sirve para el tráiler y la presentación.
