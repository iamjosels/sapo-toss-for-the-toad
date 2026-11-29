import type { RunConfig } from './config';
import { pickIndex, shuffleWith, type RandomSource } from './random';
import { PIECE_IDS, type CharmId, type OfferItem, type OfferKind, type ShopOffer } from './types';

const itemKey = (item: OfferItem): string => {
  switch (item.kind) {
    case 'coin':
      return `coin:${item.coinType}`;
    case 'piece':
      return `piece:${item.pieceId}`;
    case 'charm':
      return `charm:${item.charmId}`;
  }
};

export const priceOf = (item: OfferItem, config: RunConfig): number => {
  switch (item.kind) {
    case 'coin':
      return config.coins[item.coinType].price;
    case 'piece':
      return config.pieces[item.pieceId].price;
    case 'charm':
      return config.charms[item.charmId].price;
  }
};

/**
 * Todo lo que se podría ofrecer: fichas especiales, piezas y las cábalas de esta partida (`shopCharms`) que el
 * jugador todavía no tiene.
 */
export const buildOfferPool = (config: RunConfig, ownedCharms: readonly CharmId[]): OfferItem[] => {
  const coins: OfferItem[] = Object.entries(config.coins).map(([coinType, offer]) => ({
    kind: 'coin',
    coinType: coinType as keyof RunConfig['coins'],
    quantity: offer.packSize,
  }));
  const pieces: OfferItem[] = PIECE_IDS.map((pieceId) => ({ kind: 'piece', pieceId }));
  const charms: OfferItem[] = config.shopCharms
    .filter((id) => !ownedCharms.includes(id))
    .map((charmId) => ({
      kind: 'charm',
      charmId,
    }));
  return [...coins, ...pieces, ...charms];
};

export interface OfferBatch {
  /** Cuántas ofertas sacar. Por defecto, las de una visita completa. */
  readonly count?: number;
  /** Prefijo de los ids, para que una nueva tanda (volver a sacar) no repita ids. */
  readonly idPrefix?: string;
  /** Ofertas que no deben repetirse en la tanda (las que siguen en el mostrador). */
  readonly exclude?: readonly OfferItem[];
}

/**
 * Ofertas de una visita a La Cantina. Primero una de cada tipo garantizado, luego el resto al azar sin repetir,
 * y al final se mezcla el orden. Con la misma semilla, las mismas ofertas.
 */
export const generateOffers = (
  config: RunConfig,
  ownedCharms: readonly CharmId[],
  rng: RandomSource,
  visit: number,
  batch: OfferBatch = {},
): ShopOffer[] => {
  const excluded = new Set((batch.exclude ?? []).map(itemKey));
  const remaining = buildOfferPool(config, ownedCharms).filter((item) => !excluded.has(itemKey(item)));
  const count = batch.count ?? config.rules.offersPerVisit;
  const prefix = batch.idPrefix ?? `v${visit}`;
  const chosen: OfferItem[] = [];

  const take = (kind?: OfferKind): void => {
    const candidates = remaining.filter((item) => kind === undefined || item.kind === kind);
    if (candidates.length === 0) return;
    const item = candidates[pickIndex(rng, candidates.length)] as OfferItem;
    chosen.push(item);
    remaining.splice(remaining.indexOf(item), 1);
  };

  for (const kind of config.rules.guaranteedOfferKinds) if (chosen.length < count) take(kind);
  while (chosen.length < count && remaining.length > 0) take();

  const unique = new Set(chosen.map(itemKey));
  if (unique.size !== chosen.length) throw new Error('generateOffers produjo ofertas repetidas');

  return shuffleWith(rng, chosen).map((item, index) => ({
    id: `${prefix}-o${index + 1}`,
    item,
    price: priceOf(item, config),
    sold: false,
  }));
};
