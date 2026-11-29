import {
  BARRIOS,
  BASE_SHOP_CHARMS,
  BOARD_LAYOUT,
  BOSSES,
  CHARMS,
  COINS,
  PIECES,
  RULES,
  TABLE_KIND_LABEL,
  TABLES,
} from '../../config';
import { CHARM_TRIGGER_LABEL } from '../../config/cantina';
import { COIN_TYPES, PIECE_IDS, type BossId } from '../../domain/types';
import type { CodexDTO, CodexEntryDTO } from '../dto/GameDTO';
import { textRuns } from './GameMapper';

const TARGET_ENTRIES: readonly CodexEntryDTO[] = [
  {
    title: 'Agujeros',
    subtitle: 'De 50 a 300 puntos',
    text: textRuns(
      'Mientras más lejos, más pagan. La moneda tiene que {caer dentro}: si llega muy rápido, pasa de largo.',
    ),
    art: { kind: 'target', key: 'hole' },
  },
  {
    title: 'El sapo',
    subtitle: '500 × multiplicador',
    text: textRuns(
      'Mete la moneda en su boca: suma 500 por tu multiplicador y después lo {duplica} para el resto de la mesa. Encadenar sapos es lo que gana partidas.',
    ),
    art: { kind: 'target', key: 'toad' },
  },
  {
    title: 'El puente',
    subtitle: '400 puntos',
    text: textRuns('Hay que pasar {por debajo de la viga}. Si la moneda cae encima, rebota.'),
    art: { kind: 'target', key: 'bridge' },
  },
  {
    title: 'La mariposa',
    subtitle: '300 puntos',
    text: textRuns('Sus aspas giran sobre el agujero y {desvían} los tiros que caen cerca. Mide el momento.'),
    art: { kind: 'target', key: 'butterfly' },
  },
];

const bossEntry = (id: BossId): CodexEntryDTO => {
  const index = TABLES.findIndex((table) => table.bossId === id);
  const table = TABLES[index];
  const barrio = table ? (BARRIOS[table.barrio - 1]?.name ?? '') : '';
  return {
    title: BOSSES[id].name,
    subtitle: `${barrio} · mesa ${index + 1}`,
    text: textRuns(BOSSES[id].rule),
    art: { kind: 'boss', bossId: id },
  };
};

export const CodexMapper = {
  /**
   * El manual. Las cábalas de la pestaña de La Cantina son las que salen desde la primera partida; las que se
   * ganan venciendo jefes están en Desbloqueables, que es su propia pantalla: el manual enseña a jugar, no lleva
   * el progreso.
   */
  toDTO(): CodexDTO {
    return {
      targets: TARGET_ENTRIES,
      coins: COIN_TYPES.map((type) => ({
        title: COINS[type].name,
        subtitle: COINS[type].shop
          ? `${COINS[type].shop?.packSize ?? 1} por ${COINS[type].shop?.price ?? 0} de cobre`
          : 'Munición y dinero',
        text: textRuns(COINS[type].description),
        art: { kind: 'coin', coinType: type },
      })),
      pieces: PIECE_IDS.map((id) => {
        const piece = PIECES[id];
        return {
          title: piece.name,
          subtitle: `${piece.price} de cobre · ${piece.placement === 'upgrade' ? 'mejora un agujero' : 'casilla libre'}`,
          text: textRuns(piece.description),
          art: { kind: 'target', key: piece.placement === 'upgrade' ? 'goldHole' : piece.target.kind },
        };
      }),
      charms: BASE_SHOP_CHARMS.map((id) => ({
        title: CHARMS[id].name,
        subtitle: `${CHARMS[id].price} de cobre · ${CHARM_TRIGGER_LABEL[CHARMS[id].trigger].toLowerCase()}`,
        text: textRuns(CHARMS[id].description),
        art: { kind: 'charm', charmId: id },
      })),
      bosses: (['cobradora', 'tiaRebaja', 'donCerrojo'] as const).map(bossEntry),
      barrios: BARRIOS.map((barrio) => {
        const tables = TABLES.filter((table) => table.barrio === barrio.number);
        return {
          name: barrio.name,
          tagline: barrio.tagline,
          tables: tables
            .map((table) => `${TABLE_KIND_LABEL[table.kind].replace('Mesa ', '')} ${table.target}`)
            .join(' · '),
        };
      }),
      rules: {
        startingCoins: RULES.startingBag.copper ?? 0,
        interestEvery: RULES.interestEvery,
        interestCap: RULES.interestCap,
      },
      mapMarkers: BOARD_LAYOUT.targets.map((target) => ({
        row: target.cell.row,
        col: target.cell.col,
        kind: target.kind,
        label: target.kind === 'toad' ? 'SAPO' : String(target.value),
      })),
    };
  },
};
