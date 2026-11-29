# Balance de ¡SAPO!

Cómo se ajustó la dificultad de la noche y con qué datos. Todo se regenera con `npm run balance`.

## El problema

En la primera prueba con el prototipo completo el juego se sentía demasiado fácil. Medido con la física real, tenía tres causas:

1. **La barra de pulso perdonaba casi todo.** Con la ventana perfecta de ±8 % y una desviación máxima de 7 cm, un jugador promedio metía entre 81 % y 96 % de sus tiros, incluido el sapo.
2. **Un "¡SAPO!" ganaba cualquier mesa.** El sapo duplicaba el multiplicador antes de sumar: 1000 puntos al primer tiro contra objetivos de 300, 480 y 770.
3. **Las monedas que entran vuelven.** Con ese porcentaje de acierto la bolsa casi no baja, así que el jugador tenía tiros infinitos en cada mesa.

## Método

### 1. Curvas de acierto con la física real

`tests/balance/hit-curves.balance.ts` lanza la moneda con la física del juego a cada objetivo de la mesa base y a cada casilla libre (como agujero extra y como balancín), corriendo el punto de caída de costado desde −8 cm hasta +8 cm, de a 4 mm, y un poco corto como hace la barra. La mariposa y el balancín se prueban en seis momentos de su giro. El resultado es `docs/balance/hit-curves.json`: para cada objetivo, la fracción de tiros que entran según el desplazamiento.

### 2. Modelo de habilidad

Un jugador suelta la barra con un error de tiempo que sigue una normal. La barra convierte ese error en un desplazamiento (con la ventana perfecta, la desviación máxima y la distancia al objetivo), y la curva dice con qué probabilidad entra. Se usan tres perfiles:

| Perfil   | Error al soltar (desviación estándar) |
| -------- | ------------------------------------- |
| Novato   | 75 ms                                 |
| Promedio | 50 ms                                 |
| Experto  | 28 ms                                 |

### 3. Simulación de partidas

`tests/balance/simulate.balance.ts` juega 3000 noches por perfil con el dominio real: mismo agregado `Run`, mismas cuentas, misma tienda con semilla. Solo la física se reemplaza por la probabilidad medida. La política del bot es simple a propósito:

- Si algún objetivo cierra la mesa, tira al más seguro de esos. Si no, al de mayor valor esperado; el sapo cuenta un 60 % más porque duplica lo que viene.
- Evita la boca cuando Don Cerrojo avisa que la cierra.
- Compra cábalas en un orden fijo, después el aro dorado sobre su mejor agujero y después agujeros extra, guardando 6 a 9 monedas para la mesa siguiente.

## Cambios

| Qué                       | Antes                          | Ahora                                                        |
| ------------------------- | ------------------------------ | ------------------------------------------------------------ |
| Barra de pulso            | Ventana ±8 %, desviación 7 cm  | Ventana ±5 %, desviación lineal de hasta 11 cm               |
| Ritmo de la barra         | 0.9 Hz siempre                 | 0.9 Hz en el Rímac, 1.05 en Barrios Altos, 1.2 en La Victoria |
| "¡SAPO!"                  | Duplica y después suma (1000)  | Suma 500 × multiplicador y después duplica                   |
| Mesas                     | 3                              | 9, en tres barrios con mesa chica, grande y jefe             |
| Tiros por mesa            | Sin límite                     | 8 en la primera, 7 en las siguientes y 6 al final            |
| Jefes                     | Don Cerrojo                    | La Cobradora, La Tía Rebaja y Don Cerrojo                    |
| Propina                   | Tope de 5 por mesa             | Tope de 3 por mesa                                           |
| La cuenta                 | No existía                     | Pago de la mesa + 1 por cada 5 de cobre guardado (tope 4)    |

## La noche

| Mesa | Barrio        | Tipo   | Objetivo | Tiros | Pago | Jefe          |
| ---- | ------------- | ------ | -------- | ----- | ---- | ------------- |
| 1    | Rímac         | Chica  | 300      | 8     | 3    |               |
| 2    | Rímac         | Grande | 500      | 7     | 4    |               |
| 3    | Rímac         | Jefe   | 800      | 7     | 5    | La Cobradora  |
| 4    | Barrios Altos | Chica  | 1200     | 7     | 3    |               |
| 5    | Barrios Altos | Grande | 1800     | 7     | 4    |               |
| 6    | Barrios Altos | Jefe   | 2700     | 7     | 5    | La Tía Rebaja |
| 7    | La Victoria   | Chica  | 4000     | 7     | 4    |               |
| 8    | La Victoria   | Grande | 6000     | 6     | 5    |               |
| 9    | La Victoria   | Jefe   | 9000     | 6     | 6    | Don Cerrojo   |

Los objetivos crecen alrededor de ×1.5 por mesa. El jugador no puede seguir ese ritmo solo con puntería: necesita multiplicador (sapos encadenados, Herradura, Cuy de la Suerte, Torito de Pucará) y mejores objetivos (aro dorado). Esa es la decisión de La Cantina.

## Probabilidad de acierto por objetivo

Con la barra nueva, para cada barrio y perfil:

| Objetivo | Rímac novato | Rímac promedio | Rímac experto | Barrios Altos novato | Barrios Altos promedio | Barrios Altos experto | La Victoria novato | La Victoria promedio | La Victoria experto |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Agujero 300 | 37 % | 51 % | 78 % | 32 % | 45 % | 71 % | 28 % | 41 % | 64 % |
| Agujero 250 | 33 % | 48 % | 75 % | 28 % | 42 % | 67 % | 25 % | 37 % | 61 % |
| Agujero 200 | 35 % | 50 % | 78 % | 30 % | 44 % | 70 % | 27 % | 39 % | 64 % |
| Sapo 500 | 31 % | 45 % | 71 % | 27 % | 39 % | 64 % | 23 % | 35 % | 57 % |
| Agujero 150 | 35 % | 50 % | 78 % | 30 % | 44 % | 70 % | 27 % | 39 % | 64 % |
| Agujero 120 | 41 % | 58 % | 85 % | 36 % | 51 % | 78 % | 31 % | 45 % | 72 % |
| Puente 400 | 45 % | 63 % | 89 % | 39 % | 56 % | 83 % | 35 % | 50 % | 77 % |
| Agujero 100 | 38 % | 54 % | 81 % | 33 % | 47 % | 74 % | 29 % | 42 % | 68 % |
| Mariposa 300 | 35 % | 50 % | 76 % | 30 % | 44 % | 69 % | 27 % | 39 % | 63 % |
| Agujero 80 | 47 % | 66 % | 91 % | 41 % | 59 % | 86 % | 37 % | 53 % | 80 % |
| Agujero 50 | 51 % | 70 % | 93 % | 45 % | 63 % | 89 % | 40 % | 57 % | 83 % |

Con la barra anterior, el mismo jugador promedio metía entre 81 % y 96 % de estos tiros.

## Resultado

3000 partidas por perfil. Cada columna M es la fracción de partidas que ganaron esa mesa.

| Perfil | Gana | M1 | M2 | M3 | M4 | M5 | M6 | M7 | M8 | M9 | Tiros | Compras | Sapos |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Novato | 1 % | 99 % | 95 % | 78 % | 64 % | 48 % | 31 % | 15 % | 4 % | 1 % | 20.4 | 5.2 | 3.0 |
| Promedio | 11 % | 100 % | 99 % | 94 % | 90 % | 82 % | 71 % | 56 % | 31 % | 11 % | 25.2 | 8.7 | 5.6 |
| Experto | 68 % | 100 % | 100 % | 100 % | 100 % | 100 % | 99 % | 97 % | 87 % | 68 % | 24.6 | 12.3 | 8.6 |

Lectura:

- **La primera mesa es el tutorial**: todos la pasan.
- **El novato** cae en el primer jefe o en Barrios Altos y casi nunca ve La Victoria.
- **El promedio** gana 1 de cada 9 noches. Suele caer en La Victoria, que es donde la barra va más rápido y los objetivos piden multiplicador.
- **El experto** gana 2 de cada 3, con una buena construcción. Don Cerrojo sigue siendo el filtro final.
- Una noche dura unos 25 tiros y unas 9 compras: entre 15 y 25 minutos.

## Desbloqueables y Noche brava

El mismo simulador juega tres escenarios con 3000 noches por perfil (`docs/balance/unlocks.md`). Los bots no colocan piezas detrás del sapo, igual que el juego.

| Escenario                       | Novato | Promedio | Experto | Compras del experto |
| ------------------------------- | ------ | -------- | ------- | ------------------- |
| Noche normal, sin desbloqueos   | 1 %    | 10 %     | 69 %    | 12.2                |
| Noche normal, todo desbloqueado | 2 %    | 16 %     | 77 %    | 13.6                |
| Noche brava, todo desbloqueado  | 0 %    | 3 %      | 50 %    | 13.3                |

La primera fila es una corrida aparte de la tabla de arriba, por eso difiere en un punto. Los desbloqueos ayudan sin romper la noche. La Noche brava duplica los objetivos porque con ×1.4 el experto con todo ganaba 66 %, lo mismo que la noche normal. Razones y ritmo de cada desbloqueo en [RESPALDO.md](RESPALDO.md).

## Límites del modelo

- El bot no compra fichas especiales (plomo, saltarina, partida): su efecto depende de cómo rebota cada una y no está en las curvas. Un jugador que las usa bien juega un poco mejor que el modelo.
- El balancín se mide con la tapa en un momento al azar. Un jugador que espera a que se abra acierta más; por eso su valor (250) es alto para su probabilidad medida.
- El error de tiempo de un jugador real no es constante: mejora con la práctica. Los tres perfiles representan momentos de esa curva de aprendizaje.
