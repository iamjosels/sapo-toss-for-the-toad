# Prompt maestro 08 · Calidad, rendimiento y despliegue

> Requiere los prompts 00 a 07.

## Objetivo

Dejar el prototipo listo para la exposición: probado, rápido, publicado con enlace público y con una copia offline por si falla el internet en clase.

## Pruebas

- **Unitarias y de simulación** (Vitest): todo el dominio, los casos de uso, el solver balístico, los tweens y las simulaciones de física.
- **End to end** (Playwright con Chrome):
  1. La página carga sin errores de consola.
  2. Partida guionada con semilla fija hasta la victoria, pasando por La Cantina, comprando y colocando una pieza.
  3. Partida guionada hasta la derrota.
  4. Capturas de cada pantalla para el GDD y la presentación.
- Revisión manual con una lista de verificación del alcance del prototipo (prompt 00).

## Rendimiento

- Presupuesto: 60 fps en una laptop con GPU integrada a 1080p; física por debajo de 2 ms por fotograma; carga inicial por debajo de 3 s en una conexión normal.
- Geometrías y materiales compartidos, sin crear objetos en el loop de render, sin fugas al reiniciar la partida.

## Builds

- `npm run build`: versión web en `dist/` con rutas relativas.
- `npm run build:offline`: un único `sapo-offline.html` con todo incrustado (código, fuentes y estilos) que funciona abriéndolo con doble clic.

## Despliegue

- Workflow de GitHub Actions que corre `npm run check` y publica `dist/` en GitHub Pages al hacer push a `main`.
- Alternativa de respaldo: publicar el HTML offline como página compartible.

## Documentación

- `README.md`: qué es ¡SAPO!, cómo jugar, cómo correr el proyecto, scripts, estructura y créditos (herramienta de IA usada y enlace a `docs/prompts`).
- `docs/ARCHITECTURE.md` actualizado.
- `docs/prompts/` con todos los prompts maestros y el anexo de la investigación.

## Criterios de aceptación

1. `npm run check` y `npm run test:e2e` en verde.
2. Enlace público funcionando y versión offline probada abriendo el archivo directamente.
3. Lista de verificación del alcance del prototipo completa.
