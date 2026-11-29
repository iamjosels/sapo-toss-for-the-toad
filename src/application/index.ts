import type { RunConfig } from '../domain/config';
import type { UnlockDefinition } from '../domain/unlocks';
import type { EventPublisherPort } from './ports/EventPublisherPort';
import type { RandomFactoryPort } from './ports/RandomPort';
import type { RecordsStorePort } from './ports/RecordsStorePort';
import type { RunRepositoryPort } from './ports/RunRepositoryPort';
import { AbandonRun } from './usecases/AbandonRun';
import { BeginThrow } from './usecases/BeginThrow';
import { CompleteTable } from './usecases/CompleteTable';
import { ContinueToNextTable } from './usecases/ContinueToNextTable';
import { GetRun } from './usecases/GetRun';
import { GetUnlocks } from './usecases/GetUnlocks';
import { PurchaseOffer } from './usecases/PurchaseOffer';
import { RegisterRunResult } from './usecases/RegisterRunResult';
import { RerollOffers } from './usecases/RerollOffers';
import { ResolveThrow } from './usecases/ResolveThrow';
import { RunContext } from './usecases/RunContext';
import { SelectCoin } from './usecases/SelectCoin';
import { StartRun } from './usecases/StartRun';

export interface GameUseCaseDependencies {
  readonly config: RunConfig;
  readonly runs: RunRepositoryPort;
  readonly events: EventPublisherPort;
  readonly random: RandomFactoryPort;
  readonly records: RecordsStorePort;
  /** Desbloqueables y cuánto sube la Noche brava. Por defecto, ninguno. */
  readonly unlocks?: readonly UnlockDefinition[];
  readonly bravaTargetFactor?: number;
}

/** Arma todos los casos de uso con las mismas dependencias. Lo usa la raíz de composición y las pruebas. */
export const createGameUseCases = ({
  config,
  runs,
  events,
  random,
  records,
  unlocks = [],
  bravaTargetFactor = 2,
}: GameUseCaseDependencies) => {
  const context = new RunContext(runs, events);
  return {
    startRun: new StartRun(config, runs, events, records, { unlocks, bravaTargetFactor }),
    selectCoin: new SelectCoin(context),
    beginThrow: new BeginThrow(context),
    resolveThrow: new ResolveThrow(context),
    completeTable: new CompleteTable(context, random),
    purchaseOffer: new PurchaseOffer(context),
    rerollOffers: new RerollOffers(context, random),
    continueToNextTable: new ContinueToNextTable(context),
    getRun: new GetRun(runs),
    abandonRun: new AbandonRun(runs),
    registerRunResult: new RegisterRunResult(runs, records, unlocks),
    getUnlocks: new GetUnlocks(records, unlocks),
  } as const;
};

export type GameUseCases = ReturnType<typeof createGameUseCases>;

export { ApplicationError, type ApplicationErrorCode } from './errors';
export type { EventPublisherPort } from './ports/EventPublisherPort';
export type { RandomFactoryPort, RandomPort } from './ports/RandomPort';
export { EMPTY_RECORDS, progressOf, type PlayerRecords, type RecordsStorePort } from './ports/RecordsStorePort';
export type { UnlockStatus, UnlocksView } from './usecases/GetUnlocks';
export type { RunRepositoryPort } from './ports/RunRepositoryPort';
