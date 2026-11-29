import { validateRunConfig, type RunConfig } from '../domain/config';
import { BOSSES } from './bosses';
import { BASE_SHOP_CHARMS, CHARMS } from './charms';
import { COINS } from './coins';
import { PIECES } from './pieces';
import { BARRIOS, BOARD_LAYOUT, TABLE_KIND_LABEL, TABLES } from './tables';
import { RULES } from './tuning';

const shopOf = (offer: (typeof COINS)[keyof typeof COINS]['shop']): { price: number; packSize: number } => {
  if (!offer) throw new Error('Una ficha especial necesita precio en La Cantina');
  return offer;
};

/** Configuración que recibe el dominio, armada a partir del contenido y validada al cargar. */
export const RUN_CONFIG: RunConfig = validateRunConfig({
  rules: RULES,
  board: BOARD_LAYOUT,
  tables: TABLES,
  coins: { lead: shopOf(COINS.lead.shop), bouncy: shopOf(COINS.bouncy.shop), split: shopOf(COINS.split.shop) },
  pieces: PIECES,
  charms: CHARMS,
  bosses: BOSSES,
  shopCharms: BASE_SHOP_CHARMS,
  stakes: 'normal',
});

export { BARRIOS, BASE_SHOP_CHARMS, BOSSES, CHARMS, COINS, PIECES, BOARD_LAYOUT, TABLE_KIND_LABEL, TABLES, RULES };
