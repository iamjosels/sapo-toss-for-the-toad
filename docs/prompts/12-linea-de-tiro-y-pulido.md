# Prompt maestro 12 · Línea de tiro y pulido

> Requiere los prompts 00 a 11. Nace de una prueba del alumno. Pedido del alumno, con la ortografía corregida: "Mejora mucho más la línea de tiro, se quedó muy atrás en diseño, y soluciona diversos bugs, errores o mejoras también de diseño que veas que igual quedaron muy atrás y los puedes mejorar aún más". Referencias: la línea de suelo de los juegos de golf (Mario Golf, Golf With Your Friends) y el medidor de swing que se lee sobre la pelota.

## Diagnóstico

1. **La ayuda para apuntar no se ve.** Una retícula de dos aros finos y 18 puntos blancos sueltos del primer tercio del arco. Sobre la madera parecen polvo.
2. **La cámara pliega el arco.** Mira desde atrás del que lanza: la subida y la bajada del vuelo quedan una encima de la otra en pantalla.
3. **El momento de soltar está lejos de la vista.** El jugador mira el objetivo, pero la barra está abajo, sobre los cajones.
4. **La parte de abajo de la pantalla está sucia.** Los números de los cajones brillan en amarillo y compiten con la barra, la ayuda y los botones.

## Objetivo

Una línea de tiro que se lea de un vistazo desde la cámara del juego, que muestre el momento de soltar donde el jugador mira y que no regale el tiro: la habilidad sigue siendo el tiempo al soltar.

## Línea de tiro

- **Probar antes de decidir.** Capturar cada versión desde la cámara real (arco corto, arco completo, sombra del arco) y quedarse con la que se lee.
- **Camino sobre la mesa.** Flechas en V que corren desde el borde delantero hasta donde cae la moneda. Tenue al apuntar; vivo al cargar, con la punta siguiendo la desviación del pulso.
- **Anillo de pulso** alrededor de la retícula: se abre cuando la barra se aleja del centro y se cierra al centrar, con un destello amarillo que se ve aunque el juego corra a 30 fps.
- **Retícula** con muescas, pegada al borde de la mesa si se apunta afuera.
- **Estela** de las monedas en vuelo, del color de la ficha.
- **Render:** capa nativa sin pixelar, cintas con ancho en píxeles hechas con un shader propio (trazos que avanzan, degradé, borde oscuro, forma de V, desvanecido). La matemática va aparte y se prueba sin WebGL.
- **Accesibilidad:** con "sin destellos", el anillo cambia de color al centrar pero no salta.

## Pulido y bugs

- Números de los cajones tallados en la madera, con la luz de la escena.
- Barra de pulso en su propio panel, con una muesca que marca el centro.
- Logo del título que deje ver al sapo en cualquier tamaño.
- Entrada: no cargar sin punto, conservar el punto durante la carga, cancelar la carga si la ventana pierde el foco.
- Consola sin avisos al arrancar.
- Textos del tutorial y del manual que describan la mira nueva.

## Criterios de aceptación

1. `npm run check` en verde con pruebas de la matemática de la mira.
2. e2e `11-linea-de-tiro` con el mouse de verdad, medido cuadro a cuadro:
   - la mira está tranquila al apuntar;
   - al cargar, el tono pasa por todos los colores, el anillo se abre, se cierra y destella;
   - Esc cancela sin lanzar y perder el foco cancela;
   - fuera de la mesa, la retícula queda en el borde.
3. Los 11 escenarios e2e en verde, incluidos el tutorial y las pantallas en tres tamaños.
4. Respaldo escrito en `docs/RESPALDO.md`, con las versiones descartadas y por qué.
