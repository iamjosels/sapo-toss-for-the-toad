# Prompt maestro 10 · Satisfacción: tienda, resultados, tutorial y manual

> Requiere los prompts 00 a 09. Referencias: la tienda y el "cash out" de Balatro, el mercader de Slay the Spire, el resumen de partida de Hades y los conteos de fin de carrera de Forza Horizon.

## Objetivo

Que comprar, cobrar y terminar una partida se sientan tan bien como meter un "¡SAPO!". Cada número que el jugador gana se cuenta frente a él, cada moneda que paga se ve salir de su bolsa y nada en pantalla necesita una explicación aparte.

## Principios

- **Anticipación, impacto y remate** en cada acción importante: la carta se levanta, el pago cae moneda por moneda, el sello golpea y el objeto vuela a su lugar.
- **Contar en vez de mostrar**: los números suben con ticks que cambian de tono; los totales llegan al final.
- **Se puede saltar**: un clic adelanta cualquier animación de conteo hasta el final. La satisfacción no puede volverse espera.
- **Las monedas son protagonistas**: grandes, con canto, relieve y brillo. En la tienda y en las boletas nunca miden menos de 40 px.
- **Imágenes del juego real**: las ilustraciones de objetivos, fichas y piezas se generan con los mismos modelos 3D de la mesa, con el mismo pixelado.

## La Cantina

1. **Entrada**: el letrero cae y se balancea, las cartas se reparten una por una con un golpe de mesa.
2. **Cartas legibles**: ilustración grande, tipo (ficha, pieza, cábala), efecto en una frase con el número que importa resaltado y una etiqueta de cuándo actúa ("Al empezar la mesa", "Al fallar", "Pasiva", "Se coloca en tu mesa").
3. **Hover**: la carta se levanta y se inclina hacia el mouse con un brillo que la cruza. Si no alcanza el cobre, dice cuánto falta.
4. **Comprar**: las monedas salen del monedero hacia la carta una por una con su clink; el saldo baja con cada una; un sello "¡TUYO!" golpea la carta con una sacudida leve y un estallido del color del tipo; el objeto vuela a la bolsa, a la mesa o al estante de cábalas, que lo recibe con un rebote.
5. **Colocar piezas**: la mesa en miniatura se agranda, las celdas válidas laten y al elegir una la pieza cae con polvo. El aro dorado ilumina los agujeros que puede mejorar y muestra el valor nuevo antes de confirmar.
6. **Volver a sacar**: las cartas no vendidas se voltean y entran las nuevas.
7. **La cantinera**: una línea corta de diálogo al entrar, al comprar y cuando no alcanza, para darle voz al lugar.

## La cuenta (entre mesas)

Una boleta de cantina que se imprime línea por línea: puntos de la mesa frente al objetivo con la barra que se pasa de la meta, aciertos, "¡SAPO!", mejor tiro, propina ganada y luego el pago: pago de la mesa, interés y bonos de cábalas. Cada moneda del pago vuela a la bolsa. El total aparece con un golpe al final.

## Resumen final

1. Título de victoria o derrota con lluvia de monedas o con monedas que caen lento.
2. Conteo de estadísticas una por una.
3. La ruta de la noche: las 9 mesas como un recorrido por los tres barrios, con el puntaje de cada una y dónde terminó.
4. Medallas que aparecen como sellos (por ejemplo: Puntería fina, Rey del Sapo, Remontada, Bolsa llena, Cerrojo roto).
5. Rango según el puntaje total y **récord personal** guardado en el navegador, con aviso de "¡Nuevo récord!".
6. En la derrota, cuánto faltó y un consejo concreto según cómo se perdió.

## Tutorial

- Se activa la primera vez que se juega y se puede repetir desde Opciones.
- Pasos que esperan la acción real: apuntar, cargar, soltar en el centro, ver la moneda volver con propina, apuntar al sapo.
- Foco que oscurece todo menos lo que se explica (la barra, la bolsa, el objetivo, el sapo).
- En la primera visita a La Cantina: el cobre es munición y dinero, cómo se lee una carta, cómo se coloca una pieza, la cuenta y volver a sacar.
- Siempre se puede saltar.

## Cómo se juega

Un manual con pestañas e ilustraciones: Lo básico (el loop con una barra de pulso animada), La mesa (cada objetivo con su imagen, valor y comportamiento), Fichas, Piezas, Cábalas, Jefes, La cuenta y Controles.

## Transiciones

Cortinas de franjas chicha entre la mesa y La Cantina, el afiche del jefe y el resumen. Respetan "reducir sacudida" y "sin destellos" de Opciones.

## Arquitectura

- La presentación recibe las ilustraciones por una interfaz (`ArtProvider`); el adaptador de Three.js las genera una vez al cargar.
- Las secuencias animadas son datos más un reproductor que se puede saltar; se prueban sin DOM.
- El tutorial es un guion de pasos con condiciones sobre eventos del juego; la interfaz solo dibuja el foco y el texto.
- Récords y tutorial visto se guardan con puertos de la aplicación y adaptadores de `localStorage`.

## Criterios de aceptación

1. e2e: tutorial completo con el mouse simulado, compra con animación, cuenta entre mesas y resumen final, con capturas para el GDD.
2. Ninguna animación bloquea la entrada por más de lo necesario: un clic salta el conteo.
3. Con "sacudida: sin" y "sin destellos" no hay sacudidas ni destellos.
4. Las pantallas no se desbordan en 1920 × 1080 ni en 1280 × 800.
