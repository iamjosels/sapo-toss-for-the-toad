# Prompt maestro 05 · Loop completo, La Cantina y el jefe

> Requiere los prompts 00 a 04.

## Objetivo

Unir las piezas en una partida completa de tres mesas: jugar, cobrar, comprar y colocar piezas, enfrentar al jefe y terminar en victoria o derrota. Al cerrar este hito, el prototipo demuestra el loop core de principio a fin.

## Flujo de la partida

1. **Título** → Jugar.
2. **Mesa 1** (objetivo 300) con pistas de tutorial.
3. **Resultado de mesa**: puntos, propina ganada, monedas en la bolsa y botón para ir a La Cantina.
4. **La Cantina**: ofertas, compra y colocación.
5. **Mesa 2** (objetivo 480).
6. **La Cantina**.
7. **Presentación del jefe**: afiche chicha de Don Cerrojo.
8. **Mesa 3, jefe** (objetivo 770).
9. **Victoria** o **Derrota** con estadísticas y botón para jugar otra vez.

## La Cantina

- Cuatro ofertas por visita, generadas con el RNG con semilla entre: fichas (plomo, saltarina, partida), piezas (agujero extra, balancín) y cábalas (Ojo de Sapo, Estampita). Siempre al menos una ficha y una pieza.
- Precios en monedas de cobre de la bolsa (configurables). Comprar descuenta monedas: el jugador elige entre más munición o un mejor tablero.
- Las **piezas** se colocan en una mini grilla de 5 × 5 que muestra el tablero actual: las celdas válidas se resaltan, las ocupadas no se pueden elegir y se puede cancelar.
- Las **fichas** compradas entran a la bolsa; las **cábalas** quedan activas el resto de la partida y se muestran en el HUD.
- Botón "Siguiente mesa".

## Don Cerrojo

- La boca del sapo se cierra en los lanzamientos 3, 6, 9, etcétera de la mesa del jefe.
- **Aviso**: cuando el próximo lanzamiento tendrá la boca cerrada, el HUD muestra "¡Cuidado! El sapo cierra la boca" y el sapo hace un gesto de anticipación.
- Con la boca cerrada aparece una barra de metal sobre la boca y las monedas rebotan.

## Victoria y derrota

- **Victoria**: al superar la mesa 3. Muestra puntos totales, aciertos, número de "¡SAPO!", mejor lanzamiento y la semilla de la partida.
- **Derrota**: si la bolsa se vacía sin llegar al objetivo. Muestra lo mismo y en qué mesa terminó.

## Criterios de aceptación

1. Una partida completa se puede jugar de principio a fin sin recargar la página.
2. Prueba e2e con semilla fija y lanzamientos guionados mediante un gancho de pruebas (`window.__SAPO_TEST__`), que llega a la victoria pasando por La Cantina y coloca una pieza.
3. Comprar sin fondos suficientes muestra un mensaje claro y no rompe el estado.
4. Las piezas colocadas aparecen en la mesa 3D y en la física en la celda elegida.
