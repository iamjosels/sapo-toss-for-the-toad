# Prompt maestro 14 · Desbloqueables, menú y cambios al instante

> Requiere los prompts 00 a 13. Nace de una revisión del alumno sobre el hito 13. Pedido, con la ortografía corregida: "Mejóralo más: no puede haber tanto texto en una previsualización, no es de diseñador. Una vez el usuario ingresa a cada ítem, ahí le debe aparecer la demás información. En el menú de inicio no se puede aceptar que cometas esos errores comunes, como colocar algo bloqueado como primer botón. Además, tanto en la pestaña de Tu mesa como en Desbloqueables aparece esa barra fea para mover, gris. Por otro lado, cuando seleccionas un desbloqueable, como que se reinicia la página; no debería pasar, debería ser al instante, con animación si es posible. Y la sección de desbloqueables no puede estar dentro de Cómo se juega, porque no es su propósito. Tómate tu tiempo de revisar todo ello". Referencias: la colección de Balatro (cuadrícula con dibujo y nombre, ficha al entrar) y la vista previa de cosméticos de Fortnite y Rocket League (el cambio se ve en el modelo al instante).

## Diagnóstico

1. **Tarjetas con todo el texto.** Cada desbloqueable mostraba la condición, el premio, la razón y el avance. La vista previa no se lee de un vistazo y la cuadrícula no cabe.
2. **Desbloqueables dentro del manual.** El manual enseña a jugar; el progreso no es su propósito.
3. **Lo cerrado primero.** La Noche brava cerrada era el primer acceso del menú.
4. **Barra de desplazamiento gris** en Tu mesa y en la pestaña de desbloqueables del manual.
5. **"Se reinicia" al elegir.** Elegir un objeto volvía a dibujar Tu mesa entera y se repetían todas las entradas animadas.

## Desbloqueables

- **Pantalla propia** con acceso desde el menú. Se saca la pestaña del manual.
- **Vitrina en dos grupos de dos filas:**
  - la noche (2 × 2): las tres cábalas de jefe y la Noche brava;
  - Tu mesa (3 × 2): una columna por lugar (sapo, mesa, mira), arriba lo fácil y abajo lo difícil.
- **Tarjeta:** dibujo, nombre y estado (visto amarillo, candado o "3/5"). Nada más.
- **Ficha al entrar:** categoría, dibujo grande, nombre, estado, cómo se gana con su barra, qué da, nota de diseño y, si corresponde, una acción ("Jugar la Noche brava" o "Probar en Tu mesa").
- **Elegir otra tarjeta solo cambia la ficha**, con una entrada corta. Flechas para recorrer, Esc para volver.
- **"Nuevo"** en lo ganado y todavía no abierto, y "N nuevos" en el acceso del menú. La marca se guarda y se va al abrir la ficha o al probar el objeto en Tu mesa.

## Menú principal

- "Jugar" es lo primero. Accesos en el orden en que se usan: Tu mesa, Desbloqueables, Cómo se juega, Opciones.
- La Noche brava cerrada va al final, apagada y con candado. Al tocarla, el cartel se alinea con ese botón, explica cuánto falta y lleva a su ficha.
- Cuando se gana, sube junto a "Jugar" como segundo modo.

## Tu mesa

- **Tarjetas de dibujo y nombre**, con "En uso", candado o "Nuevo" en la esquina.
- **Una ficha abajo** con lo del objeto señalado: lo que es y, si está cerrado, cómo se gana y cuánto falta.
- **Elegir no redibuja:** la tarjeta pasa a "En uso" con un salto y la ficha dice "¡Puesto!".
- **La mesa reacciona:**
  - el sapo funde su color en 0.35 s y abre la boca;
  - la madera nueva entra en diagonal con un filo de luz en 0.6 s (barrido en el shader de la madera) y la lámpara brilla;
  - la mira late una vez.
- **Sin barra de desplazamiento** en 1920 × 1080, 1640 × 960, 1366 × 650 y 1280 × 800.
- "Volver" regresa adonde se vino: al título o a la ficha de Desbloqueables.

## General

- Barras de desplazamiento finas y de bronce en todo el juego, para donde sí hacen falta (el manual en pantallas bajas).
- "Sin destellos" apaga los brillos nuevos. "Reducir movimiento" pone los cambios de la mesa de una.
- Guardar una preferencia que no sea lo elegido no debe pisar la vista previa.

## Criterios de aceptación

1. `npm run check` en verde con pruebas de la vitrina, lo nuevo, las preferencias y las transiciones de pantalla.
2. e2e `12-menu-y-tu-mesa` en 1920 × 1080 y 1366 × 650:
   - el orden del menú y la Noche brava cerrada al final;
   - ninguna tarjeta de la vitrina muestra la condición;
   - sin desplazamiento interno en Desbloqueables ni en Tu mesa;
   - abrir fichas y elegir objetos no redibujan la pantalla;
   - la vista previa vuelve a lo elegido al salir;
   - lo nuevo deja de serlo al verse;
   - "Probar en Tu mesa" y "Volver" llevan y traen a la misma ficha.
3. Los 12 escenarios e2e en verde.
4. Respaldo en `docs/RESPALDO.md`, sección 7.
