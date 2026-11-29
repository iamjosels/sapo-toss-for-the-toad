# ¡SAPO! Toss for the Toad

Roguelike de físicas basado en el juego del sapo peruano. Lanzas monedas de bronce a una mesa de sapo que cambia entre rondas: las que entran vuelven a tu bolsa con propina y las que fallan se pierden. Entre mesas, en La Cantina, gastas esas mismas monedas en fichas especiales, piezas para la mesa y cábalas.

Prototipo jugable del trabajo final de **Diseño de Juegos (UPC)**. Demuestra el loop core completo: lanzar, cobrar y reconstruir, a lo largo de una noche de nueve mesas en tres barrios de Lima, con tres jefes.

**Jugar en el navegador:** https://iamjosels.github.io/sapo-toss-for-the-toad/

![¡SAPO! Toss for the Toad](docs/img/key-art.png)

## Cómo jugar

La primera vez, un tutorial te guía paso a paso en la mesa y en La Cantina. Lo puedes repetir desde Opciones o desde el manual.

1. **Apunta** con el mouse a un punto de la mesa. La retícula marca adónde apuntas y un camino de flechas sobre la mesa, por dónde va el tiro. Al cargar, un anillo sobre el objetivo se cierra cuando la barra pasa por el centro.
2. **Mantén presionado** para cargar la barra de pulso y **suelta cerca del centro**. Si sueltas hacia un lado, la moneda se desvía hacia ese lado y se queda corta.
3. Cada lanzamiento cuesta una moneda. Si entra en un agujero, bajo el puente o en la boca del sapo, suma puntos y **vuelve a tu bolsa con propina**. Si falla, se pierde.
4. Llega al objetivo antes de que se acaben **los tiros de la mesa** o las monedas de tu bolsa.
5. El sapo suma 500 por tu multiplicador y después **lo duplica** para el resto de la mesa: "¡SAPO!". Encadenarlos es lo que gana la noche.
6. Al ganar una mesa cobras **la cuenta**: el pago de la mesa más +1 por cada 5 monedas de cobre que guardaste.
7. En **La Cantina** gastas tu cobre en fichas (plomo, saltarina, partida), piezas para tu mesa (agujero extra, balancín, aro dorado) y cábalas que actúan solas (Ojo de Sapo, Estampita, Herradura, Ekeko, Cuy de la Suerte, Torito de Pucará). Puedes volver a sacar las ofertas pagando.
8. La noche son nueve mesas: **Rímac, Barrios Altos y La Victoria**, cada barrio con mesa chica, mesa grande y un jefe (La Cobradora, La Tía Rebaja y Don Cerrojo). En cada barrio la barra va más rápido.
9. Lo que ganas queda entre partidas. Vencer a cada jefe pone su cábala en La Cantina. Ganar la noche abre la **Noche brava**, que aparece junto a Jugar: la misma noche con los objetivos al doble, convertida en fiesta (cumbia brava, reflectores, papel picado, cohetes y confeti). En **Tu mesa** eliges el sapo (bronce, pátina u oro), la madera (clásica, nogal o chicha) y la mira (crema, neón u oro), y la mesa cambia al instante. En **Desbloqueables** ves todo lo que se gana; al entrar a cada uno, su ficha dice cómo se gana y cuánto falta.

### Controles

| Acción               | Mouse                  | Teclado          |
| -------------------- | ---------------------- | ---------------- |
| Apuntar              | Mover                  |                  |
| Cargar y lanzar      | Mantener y soltar clic | Mantener Espacio |
| Cambiar de ficha     | Rueda o clic derecho   | Tab, Q o E       |
| Cancelar o pausar    |                        | Esc              |
| Panel de rendimiento |                        | F3               |

`?seed=123` en la dirección repite una partida con la misma tienda y el mismo calendario. `?debug=1` abre el panel de rendimiento al cargar.

## Versiones

- **Web:** `npm run build` genera `dist/` con rutas relativas, lista para GitHub Pages o cualquier hosting estático.
- **Offline:** `npm run build:offline` genera `dist-offline/sapo-offline.html`, un solo archivo de 1.3 MB con el código, las fuentes y los estilos incrustados. Se abre con doble clic, sin servidor ni internet. Es el respaldo para la exposición.

## Requisitos

- Node.js 20 o superior.
- Un navegador con WebGL 2 (Chrome, Edge o Firefox actuales).

## Cómo ejecutarlo

```bash
npm install
npm run dev
```

Abre la dirección que muestra la terminal (por defecto `http://localhost:5173`).

> Si la carpeta `node_modules` se copió desde otra máquina o sistema operativo, bórrala y vuelve a correr `npm install`: algunas dependencias traen binarios nativos.

## Scripts

| Comando                 | Qué hace                                                              |
| ----------------------- | --------------------------------------------------------------------- |
| `npm run dev`           | Servidor de desarrollo con recarga en caliente                        |
| `npm run build`         | Build web en `dist/`                                                  |
| `npm run build:offline` | `dist-offline/sapo-offline.html` autocontenido                        |
| `npm run build:all`     | Los dos builds                                                        |
| `npm run preview`       | Sirve el build web                                                    |
| `npm run check`         | Tipos, lint, pruebas unitarias y simulación de física                 |
| `npm run test:coverage` | Pruebas unitarias con cobertura (mínimo 90 % en dominio y aplicación) |
| `npm run test:sim`      | Solo la simulación de la física en Node                               |
| `npm run test:e2e`      | El juego real en Chrome sobre los builds, con capturas y video        |
| `npm run e2e`           | Los dos builds y luego las pruebas end to end                         |
| `npm run balance`       | Mide la física y simula miles de noches (ver `docs/BALANCE.md`)       |

Las pruebas end to end usan el Chrome instalado en el sistema mediante `playwright-core`. Las capturas quedan en `tests/e2e/artifacts/`.

## Publicación en GitHub Pages

El workflow `.github/workflows/deploy.yml` corre `npm run check`, arma los dos builds y publica `dist/` en GitHub Pages en cada push a `main`. El HTML offline queda como artefacto descargable de cada ejecución.

1. Crea el repositorio en GitHub y sube el proyecto a la rama `main`.
2. En **Settings → Pages**, elige **Source: GitHub Actions**.
3. El enlace público aparece en la pestaña **Actions** al terminar el workflow. Este repositorio se publica en https://iamjosels.github.io/sapo-toss-for-the-toad/.

## Estructura

```
src/
  domain/          reglas puras: partida, bolsa, tablero, jefe, cábalas, tienda
  application/     casos de uso, puertos y preferencias
  config/          todos los números de diseño y el contenido
  infrastructure/  física, render, audio, input, guardado, eventos, RNG
  presentation/    interfaz, HUD, efectos, DTO y Mapper
  game/            raíz de composición, game loop y pantallas
  shared/          utilidades sin estado
tests/
  unit/            reglas, casos de uso, mappers, efectos y partidas en papel
  sim/             física en Node
  e2e/             juego real en Chrome
  balance/         curvas de acierto y simulación de partidas
scripts/           pasos de build
docs/
  ARCHITECTURE.md  capas, flujo y decisiones
  BALANCE.md       curva de dificultad medida con la física y la simulación
  CHECKLIST.md     verificación del alcance del prototipo
  prompts/         prompts maestros usados con IA
```

## Documentación

- [Arquitectura](docs/ARCHITECTURE.md)
- [Balance](docs/BALANCE.md)
- [Lista de verificación del alcance](docs/CHECKLIST.md)
- [Prompts maestros y uso de IA](docs/prompts/README.md)

## Estado

| Hito                                   | Estado    |
| -------------------------------------- | --------- |
| 01 · Arquitectura y esqueleto          | Terminado |
| 02 · Dominio y reglas                  | Terminado |
| 03 · Física y lanzamiento              | Terminado |
| 04 · Render y dirección de arte        | Terminado |
| 05 · Loop, La Cantina y el jefe        | Terminado |
| 06 · Juice y audio                     | Terminado |
| 07 · Interfaz chicha                   | Terminado |
| 08 · Calidad, rendimiento y despliegue | Terminado |
| 09 · Dificultad, progresión y economía | Terminado |
| 10 · Satisfacción y tutorial           | Terminado |

## Créditos

- Diseño, dirección y desarrollo: **Giovanni Silvera**, Diseño de Juegos, UPC, 2026.
- Fuentes: Anton, Bricolage Grotesque e Inter Tight (SIL Open Font License), empaquetadas con Fontsource.
- Librerías: Three.js y cannon-es (MIT).
- Sonido y música: sintetizados en tiempo real con Web Audio. El juego no usa archivos de audio.

## Uso de IA

Este prototipo se desarrolló con **Claude (Anthropic), modelo Claude Opus 5.5**, a partir de los prompts maestros de [`docs/prompts`](docs/prompts/README.md). Cada hito tiene su prompt con alcance, restricciones, criterios de aceptación y pruebas; el anexo A reúne los prompts de la investigación previa.
