# Prompt maestro 09 · Dificultad, progresión y economía

> Requiere los prompts 00 a 08. Nace de la primera prueba con el prototipo completo: el juego se sentía demasiado fácil, se terminaba en pocos minutos y la tienda no dejaba claro qué ganabas con cada compra.

## Diagnóstico

1. **Un solo tiro gana la mesa.** El sapo multiplicaba el multiplicador antes de sumar: un "¡SAPO!" a ×1 daba 1000 puntos y superaba los tres objetivos (300, 480 y 770).
2. **La barra de pulso perdona casi todo.** Con la ventana y la desviación actuales, un error de tiempo normal desvía la moneda menos de un centímetro.
3. **Tres mesas son pocas** para que La Cantina importe: hay dos visitas y casi nada que construir.
4. **La economía no obliga a decidir.** No hay razón para guardar monedas ni costo por buscar mejores ofertas.

## Objetivo

Una partida de 20 a 30 minutos que un jugador promedio no gane en su primer intento, que un jugador hábil gane con una buena construcción y donde cada visita a La Cantina sea una decisión con consecuencias visibles.

## Estructura de la noche

Tres barrios, tres mesas por barrio, como las "antes" de Balatro:

| Barrio        | Mesa chica | Mesa grande | Jefe          |
| ------------- | ---------- | ----------- | ------------- |
| Rímac         | 1          | 2           | La Cobradora  |
| Barrios Altos | 4          | 5           | La Tía Rebaja |
| La Victoria   | 7          | 8           | Don Cerrojo   |

- Cada mesa tiene objetivo y pago propios en la configuración, no una fórmula: el diseñador ajusta la curva mesa por mesa.
- Después de cada mesa ganada hay visita a La Cantina, menos después de la última.
- El ritmo de la barra de pulso sube por barrio.

## Jefes

| Jefe          | Regla                                                         | Cómo se comunica                                    |
| ------------- | ------------------------------------------------------------- | --------------------------------------------------- |
| La Cobradora  | Cada moneda que pierdes te cobra otra de la bolsa             | Afiche, regla en el HUD y aviso con la moneda cobrada |
| La Tía Rebaja | Los agujeros y el balancín pagan la mitad                     | Afiche, valores rebajados en las etiquetas de la mesa |
| Don Cerrojo   | Cierra la boca del sapo cada 3 lanzamientos y avisa antes      | Igual que en el prompt 05                           |

## Reglas que cambian

- **"¡SAPO!"**: suma 500 × multiplicador y **después** duplica el multiplicador para los siguientes tiros de la mesa. El primer sapo vale 500; encadenarlos es lo que paga.
- **La cuenta**: al ganar una mesa se cobra en cobre el pago de la mesa, más un interés de +1 por cada 5 monedas de cobre guardadas (tope configurable), más los bonos de las cábalas. Se muestra como una boleta línea por línea.
- **Volver a sacar**: en La Cantina se pueden cambiar las ofertas no vendidas pagando cobre. El precio sube con cada uso en la misma visita.
- **Barra de pulso más exigente**: ventana perfecta más chica y desviación lineal más grande. El tiro perfecto sigue siendo perfecto; el error se nota.

## Contenido nuevo de La Cantina

| Tipo   | Nombre           | Efecto                                                             |
| ------ | ---------------- | ------------------------------------------------------------------ |
| Cábala | Herradura        | Empiezas cada mesa con +1 al multiplicador                          |
| Cábala | Ekeko            | +3 monedas en cada cuenta                                           |
| Cábala | Cuy de la Suerte | Cada 3 aciertos en una mesa, +1 al multiplicador                    |
| Cábala | Torito de Pucará | El "¡SAPO!" multiplica ×3 en vez de ×2                              |
| Pieza  | Aro dorado       | Se coloca sobre un agujero que ya existe y duplica su valor         |

Las cábalas de siempre (Ojo de Sapo y Estampita), las piezas (agujero extra y balancín) y las fichas (plomo, saltarina y partida) se mantienen.

## Balance con datos, no a ojo

1. **Probabilidad de acierto con la física real.** Un script simula cada objetivo de la mesa con tres niveles de error al soltar la barra (novato, promedio y experto, como desviación estándar en milisegundos) y guarda la tabla de acierto.
2. **Simulación de partidas.** Con esa tabla, el dominio juega miles de partidas con una política simple (apunta al objetivo de mayor valor esperado, compra con un criterio fijo) y mide en qué mesa termina cada perfil.
3. **Curva objetivo**:
   - Novato: supera la mesa 1 casi siempre y rara vez llega al tercer barrio.
   - Promedio: gana menos de 1 de cada 5 partidas y suele caer en Barrios Altos o La Victoria.
   - Experto: gana entre 4 y 7 de cada 10.
4. Los resultados y el método quedan en `docs/BALANCE.md` para el GDD.

## Arquitectura

- El dominio sigue sin conocer la física: la tabla de acierto alimenta solo a la simulación.
- Las reglas de los jefes son efectos declarados en la configuración (cerrar la boca, cobrar por fallo, rebajar agujeros) que el agregado consulta; un jefe nuevo no cambia el agregado.
- Las cábalas nuevas usan ganchos (`onTableStart`, `onCoinCaptured`, `onSapo`, `onPayout`); el agregado solo aplica efectos.
- La cuenta, volver a sacar y el historial por mesa son parte del agregado `Run` y salen en el snapshot.
- Casos de uso nuevos limpios: `RerollOffers`. La cuenta se cobra dentro de `CompleteTable`.

## Criterios de aceptación

1. Pruebas unitarias de cada jefe, cábala nueva, el aro dorado, la cuenta, volver a sacar y el nuevo orden del sapo.
2. La partida en papel recorre las 9 mesas con semilla fija y termina en victoria; otra termina en derrota.
3. `npm run balance` regenera la tabla de acierto y la simulación, y la curva cae dentro de los rangos objetivo.
4. La configuración se valida: objetivos crecientes, pagos no negativos y jefes conocidos.
