# Prompt maestro 04 · Render y dirección de arte

> Requiere los prompts 00 a 03 y la dirección de arte del volumen 2.

## Objetivo

Que una sola captura de pantalla comunique el juego: una mesa de sapo de madera y bronce en una cantina de barrio de noche, con un pixelado que le da carácter y una interfaz nítida que se lee perfecto.

## Pipeline de render

- **Dos capas**: el mundo 3D se renderiza a un `WebGLRenderTarget` de baja resolución (640 × 360 por defecto) con filtro `Nearest`, y se escala a pantalla con un factor entero. Encima va la capa HTML de interfaz a resolución nativa.
- El factor de pixelado es configurable (×2, ×3, ×4 y "sin pixelado") desde Opciones.
- Pase final con un shader propio: escalado nítido, un dithering muy suave y una leve reducción de la profundidad de color en el fondo. Nada de temblor de vértices en la mesa, el sapo ni las monedas, porque confunde la puntería.
- La retícula, la línea de trayectoria y la barra de pulso se dibujan en la capa nativa, nunca en la pixelada.

## Modelos (procedurales, low-poly)

Todos se construyen por código con geometrías simples y `flatShading`, con la paleta del juego:

- **Mesa**: tablero de madera con vetas sugeridas por variación de color, bordes, patas y frente con cinco cajones numerados.
- **Agujeros**: discos oscuros con un aro de bronce y el valor pintado junto a cada uno.
- **Sapo de bronce**: cuerpo, cabeza, ojos y boca abierta, con brillo cálido. Debe poder aplastarse, estirarse, parpadear y cerrar la boca.
- **Puente**: arco de bronce verde.
- **Mariposa**: cuatro aspas de bronce con eje central.
- **Balancín**: tabla de bronce sobre un pivote.
- **Monedas**: cilindros de bajo número de lados, con color y símbolo por tipo en las caras.
- **Fondo de barrio**: siluetas de casas con ventanas iluminadas, cables y un cartel de neón. El fondo puede cambiar de luz según la mesa (color script del volumen 2).

## Luz y color

- Una lámpara cálida sobre la mesa (spot), luz ambiente oscura y una luz de contorno fría para separar el sapo del fondo.
- Paleta estricta del prompt 00. El amarillo se reserva para monedas y premios.
- Sombras suaves en la mesa para leer la altura de la moneda en vuelo (una sombra circular proyectada bajo la moneda).

## Cámara

- Vista detrás del lanzador, ligeramente elevada, con la mesa completa en pantalla en 16:9 y 16:10.
- Un acercamiento suave hacia el sapo en el evento "¡SAPO!", que el prompt 06 usará.

## Criterios de aceptación

1. La escena se ve coherente con la paleta y el volumen 2 en una captura a 1920 × 1080.
2. Cambiar el factor de pixelado en caliente no rompe la escena ni la interfaz.
3. 60 fps estables en una GPU integrada a 1080p.
4. Prueba e2e que guarda capturas de la mesa para el GDD.
