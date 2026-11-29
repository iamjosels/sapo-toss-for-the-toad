# Prompt maestro 13 · Menú principal y Tu mesa

> Requiere los prompts 00 a 12. Nace de una prueba del alumno. Pedido del alumno, con la ortografía corregida: "¿Cuándo se activa Noche brava? Porque no me deja acceder a ello. En todo caso debes poner un candado o algo que le dé feedback al usuario de que está bloqueado y que se puede desbloquear. Asimismo, sería bueno que añadieras un menú de objetos o cosas desbloqueables y que personalicen tu tablero. Además podrías rediseñar mucho mejor el diseño del menú, más animaciones, etc.". Referencias: el menú de Balatro (botón grande, accesos claros, desbloqueos con candado y condición) y los cosméticos de Rocket League (vista previa en vivo antes de elegir).

## Diagnóstico

1. **La Noche brava se ve pero no anda.** El botón tenía `hidden` mientras estaba cerrada, pero el estilo de los botones le gana al atributo: se muestra y al tocarlo no pasa nada.
2. **Nada dice qué está cerrado ni por qué.**
3. **No hay nada que personalizar.** El único cosmético, el sapo de oro, estaba escondido en Opciones.
4. **El menú es una fila de botones sobre los cajones de la mesa.** No tiene jerarquía ni vida.

## Objetivo

Que el jugador sepa siempre qué tiene, qué le falta y cómo conseguirlo. Que haya cosas para ganar que se vean en cada partida sin tocar el balance. Que el menú principal esté a la altura del resto del juego.

## Noche brava

- Regla global: lo que tiene `hidden` se oculta siempre.
- Visible siempre. Cerrada: candado sobre el ícono, condición debajo del nombre y `aria-disabled`.
- Al tocarla cerrada: tiembla, suena y abre un cartel con la condición y el avance ("Tu mejor noche llegó a la mesa 3 de 9"). No arranca nada.

## Tu mesa

- **Tres lugares, tres objetos cada uno; el primero es de base:**
  - sapo: bronce, pátina, oro;
  - mesa: clásica, nogal, chicha;
  - mira: crema, neón, oro.
- **Tres caminos para desbloquear:**
  - constancia: noches jugadas, ganes o pierdas;
  - maestría: "¡SAPO!" sumados;
  - hazaña: ganar la noche o ganar una Noche brava.
- **Dominio:**
  - premio `cosmetic`;
  - condiciones `nightsPlayed` y `bravaWon`;
  - progreso con noches jugadas y Noches bravas ganadas;
  - validación de que nada "desbloquea" lo de base.
- **Aplicación:** las preferencias guardan lo elegido. `wornCosmetics` muestra lo elegido solo si está ganado; si no, lo de base.
- **Pantalla:**
  - panel a la izquierda y la mesa corrida a la derecha (`setViewOffset`, sin mover la cámara);
  - al pasar el mouse, se prueba en vivo;
  - la mira carga sola sobre un agujero;
  - lo bloqueado muestra candado, condición, barra y "2 de 3 noches", y al tocarlo tiembla.
- **Cada objeto con su razón de diseño** en la configuración, igual que los desbloqueables anteriores.
- **Ninguno cambia el balance.**

## Menú principal

- Logo que cae, flota y brilla.
- Jugar como botón grande con flecha y halo.
- Cuatro accesos con ícono que entran escalonados y se levantan al pasar el mouse.
- Cinta de estadísticas (desde la segunda vez) y marquesina de cantina al pie.
- El sapo de fondo sigue el cursor con los ojos.
- "Sin destellos" apaga halo y brillo. "Reducir movimiento" detiene la marquesina y la flotación.

## Criterios de aceptación

1. `npm run check` en verde con pruebas de las condiciones nuevas, el progreso, los objetos, las preferencias y los mappers.
2. e2e `12-menu-y-tu-mesa` en 1920 × 1080 y 1366 × 650, sin desbordes ni botones tapados:
   - la Noche brava cerrada explica y no arranca;
   - Tu mesa muestra nueve objetos y lo bloqueado no se elige;
   - con todo ganado, lo elegido se guarda, sigue puesto al recargar y la Noche brava arranca.
3. Los 12 escenarios e2e en verde.
4. Respaldo en `docs/RESPALDO.md` con la tabla de objetos, sus caminos, el ritmo medido y las pruebas.
