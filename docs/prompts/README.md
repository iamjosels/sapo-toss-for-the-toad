# Prompts maestros de ¡SAPO! Toss for the Toad

Esta carpeta documenta el uso de IA generativa en el trabajo final de **Diseño de Juegos (UPC)**, como pide el enunciado.

## Herramienta

- **Claude**, de Anthropic, modelo **Claude Opus 5.5**.
- Usado desde **claude.ai** con: investigación avanzada (mercado), Claude in Chrome (verificación en Steam), y acceso a la laptop mediante la app de escritorio de Claude (creación del proyecto, instalación, pruebas y builds).

## Cómo se usaron

1. **Investigación y diseño** (anexo A): prompts conversacionales del alumno, reproducidos tal cual.
2. **Desarrollo** (prompts 00 a 08): especificaciones redactadas antes de escribir código. El prompt 00 fija el contexto y las reglas; cada uno de los siguientes define un hito con su alcance, restricciones, criterios de aceptación y pruebas. Se ejecutaron en orden, y un hito solo se dio por terminado cuando pasó sus criterios.

## Índice

| # | Prompt | Hito |
|---|---|---|
| 00 | [Contexto del proyecto](00-prompt-maestro-proyecto.md) | Qué se construye, stack, arquitectura y definición de terminado |
| 01 | [Arquitectura y esqueleto](01-arquitectura-y-esqueleto.md) | Proyecto base, capas, bus de eventos, game loop |
| 02 | [Dominio y reglas](02-dominio-y-reglas.md) | Reglas puras, casos de uso y pruebas |
| 03 | [Física y lanzamiento](03-fisica-y-lanzamiento.md) | cannon-es, objetivos de la mesa, puntería y barra de pulso |
| 04 | [Render y dirección de arte](04-render-y-direccion-de-arte.md) | Pixelado, modelos low-poly, luz y paleta |
| 05 | [Loop, La Cantina y el jefe](05-loop-cantina-y-jefe.md) | Partida completa de tres mesas |
| 06 | [Juice y audio](06-juice-y-audio.md) | Efectos, "¡SAPO!", sonido y música procedural |
| 07 | [Interfaz chicha](07-interfaz-chicha.md) | Pantallas, HUD, La Cantina y accesibilidad |
| 08 | [Calidad, rendimiento y despliegue](08-calidad-rendimiento-y-despliegue.md) | Pruebas e2e, builds y publicación |
| 09 | [Dificultad, progresión y economía](09-dificultad-progresion-y-economia.md) | 9 mesas, 3 jefes, la cuenta, tienda ampliada y balance simulado |
| 10 | [Satisfacción: tienda, resultados, tutorial y manual](10-satisfaccion-tienda-resultados-y-tutorial.md) | Juice de compra, boletas, resumen final, tutorial y manual ilustrado |
| 11 | [Fases, ambiente y desbloqueables](11-fases-ambiente-y-desbloqueables.md) | Casilla detrás del sapo bloqueada, ambiente y música por barrio, desbloqueables con respaldo |
| 12 | [Línea de tiro y pulido](12-linea-de-tiro-y-pulido.md) | Camino del tiro sobre la mesa, anillo de pulso, estela, cajones tallados, barra en su panel y bugs de entrada |
| 13 | [Menú principal y Tu mesa](13-menu-y-tu-mesa.md) | Noche brava con candado y explicación, nueve objetos que personalizan la mesa, menú animado |
| 14 | [Desbloqueables, menú y cambios al instante](14-desbloqueables-menu-y-cambios-al-instante.md) | Pantalla propia de desbloqueables con tarjetas y ficha, menú sin nada cerrado al frente, sin barras grises, Tu mesa sin redibujar y la mesa que se pinta al cambiar |
| 15 | [La Noche brava como fiesta](15-noche-brava-fiesta.md) | Cumbia brava, ambiente de fiesta por barrio, reflectores, papel picado, foquitos, cohetes, gorro, confeti e interfaz de fiesta con las mismas reglas |
| A | [Prompts de investigación](A-prompts-de-investigacion.md) | Fase previa al desarrollo |
