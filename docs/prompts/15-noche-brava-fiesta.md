# Prompt maestro 15 · La Noche brava como fiesta

> Requiere los prompts 00 a 14. Pedido del alumno, con la ortografía corregida: "Siento que la Noche brava debe ser eso, BRAVA. No sé, métele más diseño, música diferente, un feeling diferente, con los mismos potenciadores así como los tienes pero con skins diferentes, ambientación diferente, etc. Que se sienta una fiesta brava, o no sé cómo lo tenías proyectado, pero eso". Referencias: Balatro (cambia fondo y música entre pozos sin tocar las cartas) y la cumbia peruana de fiesta (órgano, cencerro, congas, silbato y la cadencia que cae en Mi mayor).

## Regla de oro

Cambia lo que se siente, no lo que se juega. Se mantienen iguales:
- las reglas, las piezas, las cábalas, los jefes y las monedas;
- el balance ya medido;
- el puntaje en amarillo, los colores y símbolos de las fichas y las etiquetas de valor.

Todo el contenido va en `config/brava.ts`.

## Música

- **Cumbia brava** (`bravaBar`): bombo en los cuatro tiempos, güiro en semicorcheas, cencerro a contratiempo, tumbao de congas, órgano con el acorde a contratiempo, bajo con salto a la octava, guitarra en La menor armónica con pregunta y respuesta, silbato cada cuatro compases (cada dos con el jefe) y redoble de timbales al cerrar la vuelta.
- **Progresión:** cadencia andaluza (La menor, Sol, Fa, Mi), dos compases por acorde.
- **Tempo:** 108, 114 y 120 golpes por minuto por barrio, en la misma tonalidad que la noche normal.
- **Instrumentos nuevos**, sintetizados sin archivos: cencerro, congas, órgano y silbato.

## Escena

- **Ambiente por barrio:** misma hora y horizonte, con cielo más saturado, más ventanas prendidas, pared teñida y lámpara rosada.
- **Neón propio:** Noche brava, Jarana brava, Fiesta brava.
- **Afiches de neón** legibles, con contraste de al menos 3 a 1.
- **Dos reflectores** de color que dan la vuelta a la mesa, y la lámpara late con la cumbia.
- **Papel picado** en dos planos, sin tapar el letrero.
- **Foquitos de feria** con luz que corre por el borde de la mesa.
- **Cohetes** en el ventanal.
- **Gorro de fiesta** para el sapo.
- **Confeti** en el "¡SAPO!" y al ganar la mesa.
- **Sin tirones:** prender la fiesta no puede cambiar la cantidad de luces (eso recompila los shaders).

## Interfaz

- **Tema `body[data-stakes='brava']`:** paneles violeta, franja de neón que corre, sticker "Noche brava" en el HUD y "Brava" en La Cantina.
- **Cortina:** violeta y confeti, con banderines en la tarjeta del barrio y frase propia. Conserva su ropa toda la transición.
- **Doña Chela** saluda de fiesta.
- **En el título:** pasar el mouse por "Noche brava" prende la fiesta de fondo y cambia la música. Al salir, se apaga.
- **Accesibilidad:** "Sin destellos" y "Reducir movimiento" apagan lo que parpadea o corre.

## Criterios de aceptación

1. `npm run check` en verde con pruebas de la cumbia brava (pulso, acordes, escala, silbato, tempo), del contenido (hora y horizonte, contraste, topes) y de la tarjeta del barrio.
2. e2e `13-noche-brava`:
   - la vista previa en el título;
   - la cortina con su tarjeta;
   - la mesa de fiesta con la música correcta y la regla intacta (objetivo 600);
   - el confeti del "¡SAPO!";
   - La Cantina brava;
   - la vuelta a la normalidad en el título.
3. Los 13 escenarios en verde y el respaldo en `docs/RESPALDO.md`, sección 8.
