# Prompt maestro 02 · Dominio y reglas

> Requiere el contexto del prompt 00 y el esqueleto del prompt 01.

## Objetivo

Programar las reglas de ¡SAPO! como código de dominio puro, totalmente probado y guiado por configuración. Al terminar este hito se puede jugar una partida completa "en papel": los casos de uso reciben resultados de lanzamientos y el estado del juego evoluciona correctamente, sin física ni gráficos.

## Modelo de dominio

- **CoinType**: `copper`, `lead`, `bouncy`, `split`. Cada tipo define su nombre visible, símbolo y parámetros (en `config/coins.ts`).
- **CoinToken**: una ficha concreta de la bolsa con identificador estable.
- **Bag**: colección ordenada de fichas con la ficha seleccionada. Operaciones: `select`, `cycle`, `take` (para lanzar), `add`, `spend(n)` (pagar en La Cantina solo con cobre), `count`. Lanza `DomainError('EMPTY_BAG')` o `DomainError('INSUFFICIENT_FUNDS')` cuando corresponde.
- **Board**: grilla de 5 × 5 celdas. Cada celda puede estar vacía o tener un objetivo: `hole(valor)`, `toad`, `bridge(valor)`, `butterfly(valor)`, `seesaw(valor)`. Valida la colocación de piezas (solo en celdas vacías, dentro de la grilla) con `DomainError('CELL_OCCUPIED')` y `DomainError('OUT_OF_BOUNDS')`.
- **TableState**: número de mesa, objetivo de puntos, puntos actuales, multiplicador, lanzamientos hechos, propina acumulada, jefe activo y estado de la boca del sapo.
- **RunState**: bolsa, tablero, cábalas, mesa actual, estadísticas de la partida (aciertos, "¡SAPO!" logrados, mejor lanzamiento) y fase (`playing`, `won`, `lost`).
- **Charm** (cábala): modificador con ganchos `onTableStart`, `onCoinCaptured`, `onToadTouched`, `onCoinLost`. Las dos del prototipo:
  - **Ojo de Sapo**: si la moneda toca el sapo sin entrar, +1 al multiplicador.
  - **Estampita**: la primera moneda perdida en cada mesa vuelve a la bolsa.
- **Boss**: regla que modifica la mesa. **Don Cerrojo** cierra la boca del sapo en los lanzamientos 3, 6, 9, etcétera, y expone `isMouthClosedOn(throwNumber)` y `willCloseNext(throwNumber)` para el aviso visual.
- **ShopOffer**: oferta de La Cantina (ficha, pieza o cábala) con precio en monedas. Las ofertas de cada visita se generan con el RNG con semilla.

## Reglas (funciones puras)

- `scoreCapture(target, multiplier)`: puntos = valor × multiplicador. El sapo primero duplica el multiplicador y luego suma 500 × multiplicador.
- `tipFor(bagCount, tipGivenThisTable, rules)`: +1 moneda por cada 5 en la bolsa, sin superar el tope de +5 por mesa.
- `tableTarget(tableIndex, rules)`: 300 × 1.6^(mesa − 1), redondeado.
- `isTableWon` y `isTableLost`: se gana al llegar al objetivo; se pierde si la bolsa queda vacía, no hay monedas en vuelo y no se llegó.

## Casos de uso (`src/application`)

`StartRun`, `BeginThrow`, `ResolveThrow`, `CompleteTable`, `PurchaseOffer`, `PlacePiece`, `ContinueToNextTable`.

- Cada caso de uso recibe un comando, usa el dominio y emite eventos de dominio (`CoinCaptured`, `ToadSapo`, `CoinLost`, `TableWon`, `TableLost`, `TipGranted`, `MouthWillClose`, `RunWon`, `RunLost`, `OfferPurchased`, `PiecePlaced`).
- No contienen lógica de mapeo ni de presentación: devuelven el estado de dominio y la UI usa sus propios Mapper.
- Los puertos que usan: `RandomPort`, `EventPublisherPort`.

## Restricciones

- Ningún número de diseño escrito a mano en el dominio: todo sale de `config/tuning.ts` y de los archivos de contenido.
- Estado inmutable hacia afuera: los casos de uso devuelven instantáneas de solo lectura.
- Errores de negocio siempre como `DomainError` con código tipado, nunca como `Error` genérico.

## Criterios de aceptación

1. Al menos 30 pruebas unitarias en verde que cubran: puntaje normal y del sapo, multiplicador acumulado, propina con y sin tope, objetivos por mesa, bolsa vacía, fondos insuficientes, colocación válida e inválida, las dos cábalas, el calendario de Don Cerrojo y la máquina de fases de la partida.
2. Una prueba de "partida en papel" que, con semilla fija, recorre las tres mesas con resultados de lanzamiento simulados y termina en victoria, y otra que termina en derrota.
3. Cobertura del dominio superior al 90%.
