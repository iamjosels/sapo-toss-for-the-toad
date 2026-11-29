# Prompt maestro 03 · Física y lanzamiento

> Requiere los prompts 00 a 02.

## Objetivo

Que lanzar una moneda se sienta preciso, con peso y justo. La física decide dónde termina cada moneda y la puntería del jugador decide la mayor parte del resultado. Este es el corazón de la diferencia de ¡SAPO! frente a sus competidores: la habilidad pesa más que el azar.

## Escala y mundo

- Unidades en metros y a escala real: mesa de 0.61 × 0.61 m, fichas de 3 cm de diámetro, 5 mm de grosor y unos 32 g.
- cannon-es con gravedad −9.82 m/s², paso fijo de 1/240 s y materiales de contacto por pareja (moneda-madera, moneda-bronce, moneda-moneda) con fricción y rebote configurables.
- La mesa es un cuerpo estático grueso para evitar que las monedas la atraviesen, con bordes bajos en los lados y un fondo por donde las monedas que salen de la mesa caen y se pierden.

## Objetivos de la mesa

- **Agujeros**: no se modelan con geometría hueca. Cada agujero es una zona de captura circular sobre la superficie. Una moneda se captura cuando su centro entra en el radio de captura, está cerca de la superficie y su velocidad horizontal es menor que un umbral; si va demasiado rápido, pasa por encima. Al capturarse, el cuerpo se retira de la simulación y la presentación anima la caída.
- **Sapo**: cuerpo estático compuesto por esferas (cuerpo, cabeza, ojos) para que las monedas reboten de forma creíble. La **boca** es un sensor; si una moneda entra, es "¡SAPO!". Con Don Cerrojo, la boca cerrada desactiva el sensor y activa una barra que la bloquea.
- **Puente**: arco estático con un agujero debajo; solo cuenta si la moneda entra por la abertura.
- **Mariposa**: cruz de aspas cinemática que gira sobre su agujero; las aspas desvían las monedas.
- **Balancín** (pieza de La Cantina): tabla cinemática que oscila sobre su agujero.
- Toda la geometría sale de la configuración del tablero de dominio: si una pieza se coloca en la grilla, su cuerpo físico aparece en la celda correcta.

## Fichas

| Ficha | Comportamiento físico |
|---|---|
| Cobre | Parámetros base |
| Plomo | Doble de masa, casi sin rebote, mucha amortiguación: se clava donde cae |
| Saltarina | Rebote alto y un impulso extra en el primer contacto |
| Partida | En el primer contacto se divide en dos medias fichas que salen en direcciones opuestas; cada mitad puede puntuar por separado |

## Puntería y lanzamiento

- El mouse mueve una **retícula** sobre la mesa (raycast contra el plano de la mesa, limitado a su área más un margen).
- Mantener presionado activa la **barra de pulso**, que oscila con frecuencia configurable. Al soltar, la desviación es proporcional a la distancia al centro de la barra: en el centro la desviación es casi nula y en el extremo llega al máximo configurado.
- La velocidad inicial se calcula con un **solver balístico**: dado el punto de salida (la mano, por delante de la cámara), el punto objetivo con su desviación y una altura de ápice, se obtiene el vector de velocidad exacto. A la moneda se le da además un giro sobre su eje para que se vea natural.
- Una **línea de trayectoria** muestra solo el primer tramo del arco para ayudar sin quitar la habilidad.

## Resolución del lanzamiento

Cada lanzamiento termina en uno de estos resultados, que la física publica en el bus:

- `captured { coinId, target }`: entró en un agujero, la boca o el puente.
- `lost { coinId, reason: 'offTable' | 'settled' | 'timeout' }`: cayó fuera de la mesa, quedó quieta sobre la madera o pasó el tiempo máximo.
- Eventos de contacto para el juice y el audio: `coinImpact { material, speed }` y `toadTouched`.

Un lanzamiento se considera resuelto cuando todas sus monedas (incluidas las mitades de la ficha partida) están resueltas.

## Restricciones

- La física se puede ejecutar en Node sin navegador, para las pruebas de simulación.
- Determinismo: con la misma semilla y los mismos datos de entrada, el mismo resultado.
- Nada de lógica de puntaje en la física: solo informa qué pasó.

## Criterios de aceptación

1. Pruebas de simulación en Node: un lanzamiento sin desviación al centro de cada agujero se captura en ese agujero; un lanzamiento a la boca del sapo da "¡SAPO!"; con la boca cerrada no entra; una moneda muy rápida no se captura; una moneda fuera de la mesa se pierde.
2. Prueba del solver balístico: la trayectoria calculada pasa por el objetivo con un error menor a 1 mm sin rebotes.
3. La simulación de 10 monedas activas se mantiene por debajo de 2 ms por fotograma en una laptop.
4. En el navegador, lanzar se siente controlado: con pulso perfecto se acierta al agujero apuntado de forma consistente.
