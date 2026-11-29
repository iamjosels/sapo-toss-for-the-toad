# Prompt maestro 07 · Interfaz chicha

> Requiere los prompts 00 a 06 y los wireframes del volumen 2 (figuras 3, 10 y 11).

## Objetivo

Una interfaz moderna, estilizada y escalable con identidad peruana: carteles chicha para los momentos importantes y paneles oscuros y limpios para el juego. Debe leerse perfecto en 1080p y en 1280 × 800 (Steam Deck).

## Sistema visual

- **Tokens** de diseño en CSS: colores de la paleta, tipografía (Anton para títulos y números, Bricolage Grotesque para encabezados, Inter Tight para texto), espaciado, radios y sombras.
- **Componentes**: panel, botón primario y secundario, carta de oferta, chip de cábala, contador, barra de progreso, afiche chicha, toast y modal.
- El estilo chicha se usa en títulos, carteles de La Cantina, afiche del jefe y premios. Nunca encima de la mesa.

## Pantallas

1. **Título**: logo "¡SAPO!" con degradado fluorescente y sombra desplazada, subtítulo "Toss for the Toad", botones Jugar, Cómo jugar y Opciones, mesa animada de fondo.
2. **HUD de mesa** (figura 10): objetivo y puntos con barra de progreso arriba a la izquierda, multiplicador al centro, mesa y jefe arriba a la derecha, bolsa abajo a la izquierda, ficha seleccionada abajo a la derecha, barra de pulso junto al punto de lanzamiento, cábalas activas.
3. **Resultado de mesa**.
4. **La Cantina** (figura 11): título en cartel chicha, cuatro cartas de oferta, mini grilla del tablero, bolsa y botón "Siguiente mesa".
5. **Afiche del jefe** (figura 3).
6. **Victoria y Derrota** con estadísticas.
7. **Opciones**: volumen de música y efectos, factor de pixelado, reducir sacudida, desactivar destellos. Se guardan en `localStorage` con manejo de errores.
8. **Pausa** con Esc: continuar, opciones, reiniciar, salir al título.
9. **Cómo jugar**: tres pasos ilustrados del loop.
10. **Pistas de tutorial** en la mesa 1: apuntar, mantener y soltar en el centro.

## Controles

- Mouse: mover para apuntar, mantener y soltar para lanzar, clic derecho o rueda para cambiar de ficha.
- Teclado: Espacio para lanzar, Tab o Q y E para cambiar de ficha, Esc para pausa.

## Accesibilidad y calidad

- Fichas reconocibles por símbolo y forma, no solo por color.
- Estados de foco visibles y navegación con teclado en menús.
- Textos en español, claros y cortos. Sin jerga técnica.

## Criterios de aceptación

1. Todas las pantallas implementadas y conectadas a la máquina de estados.
2. Capturas e2e de cada pantalla en 1920 × 1080 y 1280 × 800 sin desbordes.
3. La interfaz se presenta con DTO construidos por Mapper; ningún componente lee el dominio directamente.
