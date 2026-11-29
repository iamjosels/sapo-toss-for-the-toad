import type { UnlocksView } from '../../application';
import { wornCosmetics, type GameSettings } from '../../application/settings';
import { BASE_COSMETIC_CONTENT, COSMETIC_SLOT_CONTENT } from '../../config/cosmetics';
import { TABLES } from '../../config/tables';
import { UNLOCK_CONTENT, UNLOCKS } from '../../config/unlocks';
import { AIM_THEMES, TABLE_FINISHES, TOAD_SKINS, type Cosmetic, type UnlockId } from '../../domain/types';
import type { UnlockDefinition } from '../../domain/unlocks';
import type {
  CosmeticItemDTO,
  CosmeticSlotDTO,
  CustomizeDTO,
  TitleUnlocksDTO,
  UnlockActionDTO,
  UnlockArtDTO,
  UnlockCardDTO,
  UnlockEntryDTO,
  UnlockGroupDTO,
  UnlocksScreenDTO,
} from '../dto/GameDTO';
import { textRuns } from './textRuns';

const definitionOf = (id: UnlockId): UnlockDefinition | undefined => UNLOCKS.find((unlock) => unlock.id === id);

const artOf = (id: UnlockId): UnlockArtDTO => {
  const definition = definitionOf(id);
  if (definition?.reward.kind === 'charm') return { kind: 'charm', charmId: definition.reward.charmId };
  if (definition?.reward.kind === 'cosmetic') return { kind: 'cosmetic', cosmetic: definition.reward.cosmetic };
  return { kind: 'unlock', key: 'nocheBrava' };
};

const categoryOf = (id: UnlockId): string => {
  const reward = definitionOf(id)?.reward;
  if (reward?.kind === 'charm') return 'Cábala de jefe';
  if (reward?.kind === 'cosmetic') return `Tu mesa · ${COSMETIC_SLOT_CONTENT[reward.cosmetic.slot].title}`;
  return 'Modo de juego';
};

const actionOf = (id: UnlockId): UnlockActionDTO | null => {
  const reward = definitionOf(id)?.reward;
  if (reward?.kind === 'stakes') return { kind: 'brava', label: 'Jugar la Noche brava' };
  if (reward?.kind === 'cosmetic') return { kind: 'customize', label: 'Probar en Tu mesa', cosmetic: reward.cosmetic };
  return null;
};

type Status = UnlocksView['statuses'][number];

/**
 * Cuánto falta, en número y en palabras. Lo que se cuenta ("¡SAPO!", noches) dice "7 de 25". Lo que se gana de una
 * vez (vencer a un jefe, ganar la noche) igual muestra cuán cerca se llegó: la mesa más lejana contra la mesa del
 * jefe o la última. Así ninguna ficha cerrada dice solo "Bloqueado".
 */
const progressOf = (status: Status, view: UnlocksView): { progress: number; label: string } => {
  if (status.unlocked) return { progress: 1, label: 'Desbloqueado' };
  const content = UNLOCK_CONTENT[status.id];
  if (content.unit) {
    return {
      progress: status.goal > 0 ? Math.min(1, status.current / status.goal) : 0,
      label: `${status.current} de ${status.goal} ${content.unit}`,
    };
  }
  const condition = definitionOf(status.id)?.condition;
  const goalTable =
    condition?.kind === 'bossBeaten'
      ? TABLES.findIndex((table) => table.bossId === condition.bossId) + 1
      : condition?.kind === 'nightWon'
        ? TABLES.length
        : 0;
  if (goalTable > 0) {
    if (view.bestTable === 0) return { progress: 0, label: 'Todavía no jugaste una noche' };
    if (view.bestTable >= goalTable) {
      return { progress: 0.95, label: `Llegaste a la mesa ${goalTable}: te falta ganarla` };
    }
    return {
      progress: view.bestTable / goalTable,
      label: `Tu mejor noche llegó a la mesa ${view.bestTable} de ${goalTable}`,
    };
  }
  // Ganar una Noche brava: primero hay que abrirla.
  return { progress: 0, label: view.brava ? 'Todavía no ganas una' : 'Primero abre la Noche brava' };
};

/** La definición que desbloquea un objeto de Tu mesa (ninguna si es de base). */
const unlockOf = (cosmetic: Cosmetic): UnlockDefinition | undefined =>
  UNLOCKS.find(
    (unlock) =>
      unlock.reward.kind === 'cosmetic' &&
      unlock.reward.cosmetic.slot === cosmetic.slot &&
      unlock.reward.cosmetic.item === cosmetic.item,
  );

const SLOT_ITEMS: readonly (readonly Cosmetic[])[] = [
  TOAD_SKINS.map((item) => ({ slot: 'toad', item }) as const),
  TABLE_FINISHES.map((item) => ({ slot: 'table', item }) as const),
  AIM_THEMES.map((item) => ({ slot: 'aim', item }) as const),
];

/**
 * La colección en dos grupos de dos filas cada uno. La noche: los jefes en el orden en que aparecen y la Noche brava
 * al final. Tu mesa: una columna por lugar (sapo, mesa, mira) en el orden de Tu mesa; arriba lo que llega pronto y
 * abajo lo más difícil.
 */
const GROUPS: readonly {
  id: UnlockGroupDTO['id'];
  title: string;
  caption: string;
  columns: number;
  ids: UnlockId[];
}[] = [
  {
    id: 'night',
    title: 'La noche',
    caption: 'Jefes y noches ganadas',
    columns: 2,
    ids: ['cobradoraPurse', 'tiaScissors', 'cerrojoKey', 'nocheBrava'],
  },
  {
    id: 'table',
    title: 'Tu mesa',
    caption: 'Cambian cómo se ve, no cómo se juega',
    columns: 3,
    ids: ['patinaToad', 'walnutTable', 'neonAim', 'goldenToad', 'chichaTable', 'goldAim'],
  },
];

const unlockedCount = (view: UnlocksView): number => view.statuses.filter((status) => status.unlocked).length;

const freshCount = (view: UnlocksView, seen: readonly UnlockId[]): number =>
  view.statuses.filter((status) => status.unlocked && !seen.includes(status.id)).length;

/** Desbloqueables para la colección, el título, el resumen y Tu mesa. */
export const UnlockMapper = {
  /** Cada desbloqueable con lo de su tarjeta y lo de su ficha, en el orden de la configuración. */
  toEntries(view: UnlocksView, seen: readonly UnlockId[] = []): UnlockEntryDTO[] {
    return view.statuses.map((status) => {
      const content = UNLOCK_CONTENT[status.id];
      const unlocked = status.unlocked;
      const { progress, label } = progressOf(status, view);
      return {
        id: status.id,
        title: content.name,
        category: categoryOf(status.id),
        how: content.how,
        reward: textRuns(content.reward),
        why: content.why,
        unlocked,
        fresh: unlocked && !seen.includes(status.id),
        progress,
        progressLabel: label,
        progressShort: !unlocked && content.unit ? `${status.current}/${status.goal}` : '',
        art: artOf(status.id),
        action: unlocked ? actionOf(status.id) : null,
      };
    });
  },

  /** La pantalla Desbloqueables. */
  toScreen(view: UnlocksView, seen: readonly UnlockId[]): UnlocksScreenDTO {
    const entries = UnlockMapper.toEntries(view, seen);
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    const groups = GROUPS.map((group) => ({
      id: group.id,
      title: group.title,
      caption: group.caption,
      columns: group.columns,
      entries: group.ids.map((id) => byId.get(id)).filter((entry): entry is UnlockEntryDTO => entry !== undefined),
    }));
    return { groups, unlocked: unlockedCount(view), total: entries.length, fresh: freshCount(view, seen) };
  },

  toTitle(view: UnlocksView, seen: readonly UnlockId[] = []): TitleUnlocksDTO {
    const cosmeticsTotal = SLOT_ITEMS.reduce((sum, items) => sum + items.length, 0);
    const cosmeticsOwned = SLOT_ITEMS.length + view.cosmetics.length;
    const stats =
      view.progress.nightsPlayed === 0
        ? []
        : [
            { label: 'Récord', value: view.bestScore.toLocaleString('es-PE') },
            { label: 'Mesa más lejana', value: `${view.bestTable} de 9` },
            {
              label: 'Noches',
              value: `${view.progress.nightsPlayed} (${view.progress.nightsWon} ${view.progress.nightsWon === 1 ? 'ganada' : 'ganadas'})`,
            },
            { label: '"¡SAPO!"', value: String(view.progress.saposTotal) },
          ];
    return {
      brava: view.brava,
      bravaHow: UNLOCK_CONTENT.nocheBrava.how,
      bravaProgress:
        view.bestTable > 0 ? `Tu mejor noche llegó a la mesa ${view.bestTable} de 9.` : 'Todavía no jugaste una noche.',
      unlocksLabel: `${unlockedCount(view)} de ${view.statuses.length}`,
      fresh: freshCount(view, seen),
      cosmeticsLabel: `${cosmeticsOwned} de ${cosmeticsTotal}`,
      stats,
    };
  },

  toCards(ids: readonly UnlockId[]): UnlockCardDTO[] {
    return ids.map((id) => ({
      id,
      title: UNLOCK_CONTENT[id].name,
      reward: textRuns(UNLOCK_CONTENT[id].reward),
      art: artOf(id),
    }));
  },

  /** Tu mesa: cada lugar con sus objetos, cuáles se tienen, cuál está puesto y cuánto falta para los demás. */
  toCustomize(view: UnlocksView, settings: GameSettings): CustomizeDTO {
    const worn = wornCosmetics(settings, view.cosmetics);
    const slots: CosmeticSlotDTO[] = SLOT_ITEMS.map((items) => {
      const slot = (items[0] as Cosmetic).slot;
      return {
        slot,
        title: COSMETIC_SLOT_CONTENT[slot].title,
        caption: COSMETIC_SLOT_CONTENT[slot].caption,
        items: items.map((cosmetic): CosmeticItemDTO => {
          const selected = worn[cosmetic.slot] === cosmetic.item;
          const unlock = unlockOf(cosmetic);
          if (!unlock) {
            const base = BASE_COSMETIC_CONTENT[cosmetic.slot];
            return {
              cosmetic,
              unlockId: null,
              name: base.name,
              reward: textRuns(base.reward),
              unlocked: true,
              selected,
              fresh: false,
              how: null,
              progress: 1,
              progressLabel: '',
            };
          }
          const status = view.statuses.find((s) => s.id === unlock.id);
          const content = UNLOCK_CONTENT[unlock.id];
          const unlocked = status?.unlocked ?? false;
          const progress = status ? progressOf(status, view) : { progress: 0, label: '' };
          return {
            cosmetic,
            unlockId: unlock.id,
            name: content.name,
            reward: textRuns(content.reward.replace(/ Se elige en Tu mesa\.$/, '')),
            unlocked,
            selected: unlocked && selected,
            fresh: unlocked && !settings.seenUnlocks.includes(unlock.id),
            how: unlocked ? null : content.how,
            progress: progress.progress,
            progressLabel: progress.label,
          };
        }),
      };
    });
    const all = slots.flatMap((slot) => slot.items);
    return { slots, unlocked: all.filter((item) => item.unlocked).length, total: all.length };
  },
};
