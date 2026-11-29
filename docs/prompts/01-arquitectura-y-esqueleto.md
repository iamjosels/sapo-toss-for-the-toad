# Prompt maestro 01 · Arquitectura y esqueleto

> Requiere el contexto del prompt 00.

## Objetivo

Crear el proyecto base de ¡SAPO! con la arquitectura hexagonal definida, las herramientas de calidad configuradas y un esqueleto que ya corre: una escena 3D vacía, una capa de interfaz encima y un game loop con paso fijo. Todo lo que venga después se apoya en esto, así que la estructura tiene que quedar limpia desde el inicio.

## Alcance

### 1. Proyecto y herramientas

- Vite con plantilla `vanilla-ts`, `base: './'` para que funcione en GitHub Pages y abierto desde un archivo.
- `tsconfig` estricto: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `exactOptionalPropertyTypes` desactivado solo si una librería lo exige.
- ESLint con typescript-eslint (configuración plana) y Prettier.
- Vitest para pruebas (`tests/unit`, `tests/sim`) y Playwright para e2e (`tests/e2e`).
- Scripts de npm: `dev`, `build`, `build:offline`, `preview`, `typecheck`, `lint`, `test`, `test:e2e`, `check` (typecheck + lint + test).
- `.gitignore`, `.editorconfig`, `README.md` inicial.

### 2. Estructura de carpetas

```
src/
  domain/          reglas puras, entidades, eventos, errores
  application/     casos de uso y puertos (interfaces)
  infrastructure/  physics/ render/ audio/ input/ storage/
  presentation/    ui/ effects/ dto/ mapper/
  config/          tuning.ts y contenido (fichas, piezas, cábalas, jefes, mesas)
  shared/          utilidades sin dependencias (math, easing, rng)
  game/            raíz de composición, máquina de estados y game loop
  styles/          CSS de la interfaz
tests/unit  tests/sim  tests/e2e
docs/prompts  docs/ARCHITECTURE.md
```

### 3. Piezas del esqueleto

- **EventBus tipado**: un mapa `GameEvents` de nombre de evento a payload; `on`, `off`, `emit`; suscripciones que devuelven una función para darse de baja.
- **GameLoop** con paso fijo para la simulación (acumulador a 1/240 s) y render a la tasa del monitor, con tope de subpasos para no entrar en espiral cuando la pestaña vuelve del segundo plano. Debe permitir pausar la simulación sin pausar el render (lo usará el hit-stop).
- **Máquina de estados de pantallas** del juego: `Boot → Title → Table → TableResult → Cantina → Victory | Defeat`, con transiciones explícitas y validadas.
- **Raíz de composición** (`game/main.ts`): crea los adaptadores, los inyecta en los casos de uso y arranca el loop. Es el único lugar donde se conocen todas las capas.
- **Canvas de Three.js** a pantalla completa y una capa HTML `#ui` encima para la interfaz.
- Utilidades compartidas: `clamp`, `lerp`, funciones de easing y un RNG con semilla (mulberry32) detrás de una interfaz `RandomPort`.

## Restricciones

- El dominio no importa nada de `three`, `cannon-es` ni del DOM. Se verifica con una regla de ESLint (`no-restricted-imports`) sobre `src/domain` y `src/application`.
- Nada de estado global: los servicios se pasan por constructor.
- Sin dependencias innecesarias: cada librería nueva se justifica.

## Criterios de aceptación

1. `npm run dev` abre una escena con fondo de la paleta, una luz y el texto "¡SAPO!" en la capa de interfaz.
2. `npm run check` pasa: typecheck, lint y pruebas en verde.
3. Pruebas unitarias del EventBus (suscribir, emitir, darse de baja), del GameLoop (número de pasos fijos para un delta dado, tope de subpasos, pausa de simulación), del RNG (misma semilla, misma secuencia) y de la máquina de estados (transiciones válidas e inválidas).
4. La regla que impide importar Three.js o cannon-es desde el dominio funciona.

## Entregables

- Repositorio con la estructura anterior y los scripts funcionando.
- `docs/ARCHITECTURE.md` con el diagrama de capas y el flujo de un lanzamiento por el bus de eventos.
