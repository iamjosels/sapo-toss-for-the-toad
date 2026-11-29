import type { RunSnapshot } from './snapshots';
import { BASE_COSMETICS, BOSS_IDS, type BossId, type CharmId, type Cosmetic, type UnlockId } from './types';

/**
 * Desbloqueables: lo que el jugador gana entre partidas. Cada uno pide una hazaña de una fase de la noche (vencer a
 * un jefe, ganar la noche) o de maestría (sumar "¡SAPO!"). Las reglas son puras: se calculan con el progreso que el
 * jugador acumula y nunca con lo que pasa dentro de una partida.
 */

/** Lo que el jugador acumuló en todas sus partidas. */
export interface LifetimeProgress {
  readonly bossesBeaten: readonly BossId[];
  readonly nightsWon: number;
  readonly saposTotal: number;
  /** Noches jugadas, ganadas o perdidas. */
  readonly nightsPlayed: number;
  /** Noches bravas ganadas. */
  readonly bravaWon: number;
}

export const EMPTY_PROGRESS: LifetimeProgress = {
  bossesBeaten: [],
  nightsWon: 0,
  saposTotal: 0,
  nightsPlayed: 0,
  bravaWon: 0,
};

export type UnlockCondition =
  | { readonly kind: 'bossBeaten'; readonly bossId: BossId }
  | { readonly kind: 'nightWon' }
  | { readonly kind: 'sapos'; readonly count: number }
  | { readonly kind: 'nightsPlayed'; readonly count: number }
  | { readonly kind: 'bravaWon' };

export type UnlockReward =
  | { readonly kind: 'charm'; readonly charmId: CharmId }
  | { readonly kind: 'stakes'; readonly stakes: 'brava' }
  | { readonly kind: 'cosmetic'; readonly cosmetic: Cosmetic };

export interface UnlockDefinition {
  readonly id: UnlockId;
  readonly condition: UnlockCondition;
  readonly reward: UnlockReward;
}

/** Cuánto falta para cumplir una condición, para la barra de progreso del manual. */
export interface UnlockProgress {
  readonly current: number;
  readonly goal: number;
}

export const conditionProgress = (condition: UnlockCondition, progress: LifetimeProgress): UnlockProgress => {
  switch (condition.kind) {
    case 'bossBeaten':
      return { current: progress.bossesBeaten.includes(condition.bossId) ? 1 : 0, goal: 1 };
    case 'nightWon':
      return { current: Math.min(1, progress.nightsWon), goal: 1 };
    case 'sapos':
      return { current: Math.min(condition.count, progress.saposTotal), goal: condition.count };
    case 'nightsPlayed':
      return { current: Math.min(condition.count, progress.nightsPlayed), goal: condition.count };
    case 'bravaWon':
      return { current: Math.min(1, progress.bravaWon), goal: 1 };
  }
};

export const isUnlocked = (definition: UnlockDefinition, progress: LifetimeProgress): boolean => {
  const { current, goal } = conditionProgress(definition.condition, progress);
  return current >= goal;
};

export const unlockedIds = (definitions: readonly UnlockDefinition[], progress: LifetimeProgress): UnlockId[] =>
  definitions.filter((definition) => isUnlocked(definition, progress)).map((definition) => definition.id);

/** Lo que se desbloqueó al pasar de `before` a `after`, en el orden de las definiciones. */
export const newlyUnlocked = (
  definitions: readonly UnlockDefinition[],
  before: LifetimeProgress,
  after: LifetimeProgress,
): UnlockId[] =>
  definitions
    .filter((definition) => !isUnlocked(definition, before) && isUnlocked(definition, after))
    .map((definition) => definition.id);

/**
 * Suma una partida terminada al progreso. Cuenta como vencido cada jefe cuya mesa se superó, aunque después se
 * haya perdido la noche: el jugador sí le ganó.
 */
export const progressAfterRun = (progress: LifetimeProgress, run: RunSnapshot): LifetimeProgress => {
  const beaten = new Set(progress.bossesBeaten);
  for (const record of run.history) if (record.bossId && record.cleared) beaten.add(record.bossId);
  const won = run.phase === 'won';
  return {
    // Siempre en el orden de la noche, para que el guardado sea estable.
    bossesBeaten: BOSS_IDS.filter((id) => beaten.has(id)),
    nightsWon: progress.nightsWon + (won ? 1 : 0),
    saposTotal: progress.saposTotal + run.stats.sapos,
    nightsPlayed: progress.nightsPlayed + 1,
    bravaWon: progress.bravaWon + (won && run.stakes === 'brava' ? 1 : 0),
  };
};

/** Cábalas que entran en La Cantina por los desbloqueos. */
export const unlockedCharms = (definitions: readonly UnlockDefinition[], progress: LifetimeProgress): CharmId[] =>
  definitions.flatMap((definition) =>
    definition.reward.kind === 'charm' && isUnlocked(definition, progress) ? [definition.reward.charmId] : [],
  );

/** ¿Está desbloqueada la Noche brava? */
export const bravaUnlocked = (definitions: readonly UnlockDefinition[], progress: LifetimeProgress): boolean =>
  definitions.some((definition) => definition.reward.kind === 'stakes' && isUnlocked(definition, progress));

/** Objetos de personalización desbloqueados (sin contar los que se tienen desde el principio). */
export const unlockedCosmetics = (definitions: readonly UnlockDefinition[], progress: LifetimeProgress): Cosmetic[] =>
  definitions.flatMap((definition) =>
    definition.reward.kind === 'cosmetic' && isUnlocked(definition, progress) ? [definition.reward.cosmetic] : [],
  );

/** ¿Se puede usar este objeto? Los de base siempre; los demás, si su desbloqueo se cumplió. */
export const cosmeticAvailable = (
  cosmetic: Cosmetic,
  definitions: readonly UnlockDefinition[],
  progress: LifetimeProgress,
): boolean =>
  BASE_COSMETICS[cosmetic.slot] === cosmetic.item ||
  unlockedCosmetics(definitions, progress).some((c) => c.slot === cosmetic.slot && c.item === cosmetic.item);

/** Valida las definiciones: ids únicos, cábalas que existen y metas alcanzables. */
export const validateUnlocks = (definitions: readonly UnlockDefinition[]): readonly UnlockDefinition[] => {
  const ids = new Set(definitions.map((definition) => definition.id));
  if (ids.size !== definitions.length) throw new Error('Hay desbloqueables con el mismo id');
  for (const definition of definitions) {
    const { condition } = definition;
    if ((condition.kind === 'sapos' || condition.kind === 'nightsPlayed') && !(condition.count > 0)) {
      throw new Error(`La meta de ${definition.id} tiene que ser mayor que 0`);
    }
    const { reward } = definition;
    if (reward.kind === 'cosmetic' && BASE_COSMETICS[reward.cosmetic.slot] === reward.cosmetic.item) {
      throw new Error(`${definition.id} desbloquea algo que ya se tiene desde el principio`);
    }
    if (definition.condition.kind === 'bossBeaten' && !BOSS_IDS.includes(definition.condition.bossId)) {
      throw new Error(`Jefe desconocido en ${definition.id}`);
    }
  }
  return definitions;
};
