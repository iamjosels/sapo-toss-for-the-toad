import type { GameUseCases } from '../application';
import { wornCosmetics, type GameSettings, type WornCosmetics } from '../application/settings';
import { PHYSICS } from '../config/physics';
import { JUICE } from '../config/juice';
import type { RunSnapshot } from '../domain/snapshots';
import type { Cell, Cosmetic, CosmeticSlot, Stakes, UnlockId } from '../domain/types';
import { cellCenter } from '../infrastructure/physics/geometry';
import type { SapoPhysics } from '../infrastructure/physics/SapoPhysics';
import type { SceneRenderer } from '../infrastructure/render/SceneRenderer';
import type { BarrioCardDTO, CantinaDTO, UnlockActionDTO } from '../presentation/dto/GameDTO';
import { CodexMapper } from '../presentation/mapper/CodexMapper';
import { UnlockMapper } from '../presentation/mapper/UnlockMapper';
import { ErrorMessageMapper } from '../presentation/mapper/ErrorMessageMapper';
import {
  BarrioCardMapper,
  BossIntroMapper,
  CantinaMapper,
  HudMapper,
  ReceiptMapper,
  RunSummaryMapper,
  TableLabelMapper,
} from '../presentation/mapper/GameMapper';
import {
  TutorialRunner,
  type TutorialAnchor,
  type TutorialChapter,
  type TutorialEvent,
} from '../presentation/tutorial/TutorialScript';
import type { ArtProvider } from '../presentation/ui/art/ArtProvider';
import { CoachOverlay, type AnchorRect } from '../presentation/ui/CoachOverlay';
import { Curtain } from '../presentation/ui/Curtain';
import { BossIntroScreen } from '../presentation/ui/screens/BossIntroScreen';
import { CantinaScreen } from '../presentation/ui/screens/CantinaScreen';
import { CodexScreen } from '../presentation/ui/screens/CodexScreen';
import { CustomizeScreen } from '../presentation/ui/screens/CustomizeScreen';
import { OptionsScreen } from '../presentation/ui/screens/OptionsScreen';
import { PauseScreen } from '../presentation/ui/screens/PauseScreen';
import { ReceiptScreen } from '../presentation/ui/screens/ReceiptScreen';
import { SummaryScreen } from '../presentation/ui/screens/SummaryScreen';
import { TableHud } from '../presentation/ui/screens/TableHud';
import { TitleScreen } from '../presentation/ui/screens/TitleScreen';
import { UnlocksScreen } from '../presentation/ui/screens/UnlocksScreen';
import type { TableLabels } from '../presentation/ui/TableLabels';
import type { MotionSettings, UiSounds } from '../presentation/ui/UiSounds';
import { Tweener } from '../shared/Tween';
import { ScreenStateMachine, type Screen } from './ScreenStateMachine';
import type { TableController } from './TableController';

export interface GameFlowDeps {
  readonly game: GameUseCases;
  readonly controller: TableController;
  readonly renderer: SceneRenderer;
  readonly physics: SapoPhysics;
  readonly labels: TableLabels;
  readonly ui: HTMLElement;
  readonly newSeed: () => number;
  /** Preferencias del jugador: se aplican y se guardan fuera del flujo. */
  readonly settings: { current(): GameSettings; update(settings: GameSettings): boolean };
  /** Congela o reanuda la simulación (la interfaz sigue viva). */
  readonly setSimulationPaused: (paused: boolean) => void;
  readonly art: ArtProvider;
  readonly sounds: UiSounds;
  readonly motion: () => MotionSettings;
  /** Pone en la mesa el sapo, el acabado y la mira (Tu mesa), sin guardar nada. */
  readonly wear: (worn: WornCosmetics) => void;
  /** Festeja en la mesa el objeto recién puesto (el sapo salta, la lámpara brilla o la mira late). */
  readonly celebrate: (slot: CosmeticSlot) => void;
  /**
   * Ambiente de fiesta de la Noche brava: escena, música y tema de la interfaz. Se prende durante una noche brava y
   * como vista previa al pasar el mouse por su botón en el título.
   */
  readonly ambience: (brava: boolean) => void;
}

export interface PlayOptions {
  /** false para saltar el tutorial aunque no se haya visto (pruebas y "jugar otra vez"). */
  readonly tutorial?: boolean;
  /** "brava" para la Noche brava (si está desbloqueada). */
  readonly stakes?: Stakes;
}

/** Esperas entre la última moneda y la siguiente pantalla, en segundos de juego. */
const TABLE_CLEARED_DELAY = 0.9;
const RUN_LOST_DELAY = 1.3;
/** Si la mesa se gana con un "¡SAPO!", se deja terminar la celebración completa. */
const SAPO_CLEARED_DELAY = JUICE.sapo.total + 0.35;

/** Qué capítulo del tutorial se ve en cada pantalla. */
const CHAPTER_SCREEN: Readonly<Record<TutorialChapter, Screen>> = {
  table: 'table',
  receipt: 'tableResult',
  shop: 'cantina',
};

/**
 * Flujo de la partida: título, mesas, la cuenta, La Cantina, afiche del jefe y final. Conecta las pantallas con
 * los casos de uso, traduce los eventos de dominio en reacciones visibles y lleva el tutorial.
 */
export class GameFlow {
  readonly screens = new ScreenStateMachine();
  private readonly title: TitleScreen;
  private readonly codex: CodexScreen;
  private readonly customize: CustomizeScreen;
  private readonly unlocks: UnlocksScreen;
  /** Adónde vuelve Tu mesa: al título o a la ficha de Desbloqueables desde la que se abrió. */
  private customizeReturn: 'title' | 'unlocks' = 'title';
  readonly hud: TableHud;
  private readonly receipt: ReceiptScreen;
  private readonly cantina: CantinaScreen;
  private readonly bossIntro: BossIntroScreen;
  private readonly summary: SummaryScreen;
  private readonly options: OptionsScreen;
  private readonly pauseMenu: PauseScreen;
  private readonly coach: CoachOverlay;
  private readonly curtain: Curtain;
  private readonly tutorial = new TutorialRunner();
  private optionsReturn: 'title' | 'pause' = 'title';
  private run: RunSnapshot | null = null;
  private pending = 0;
  private receiptTutorialPending = false;
  /** La partida en curso se empezó con tutorial (no desde las pruebas ni "jugar otra vez"). */
  private teachThisRun = false;
  /** Temporizadores en tiempo de juego: se pausan con el juego y se pueden avanzar en las pruebas. */
  private readonly timers = new Tweener();

  constructor(private readonly deps: GameFlowDeps) {
    const { ui, sounds, motion } = deps;
    this.hud = new TableHud(ui);
    this.title = new TitleScreen(ui, {
      play: () => this.play(),
      brava: () => this.play(undefined, { tutorial: false, stakes: 'brava' }),
      howTo: () => this.go('howto'),
      options: () => this.openOptions(),
      unlocks: (focus) => this.openUnlocks(focus),
      customize: () => this.openCustomize(),
      previewBrava: (on) => {
        if (this.screens.current === 'title') this.deps.ambience(on);
      },
      bravaLocked: () => this.deps.sounds.error(),
    });
    this.customize = new CustomizeScreen(ui, {
      select: (cosmetic) => this.wearCosmetic(cosmetic),
      preview: (cosmetic) => this.previewCosmetic(cosmetic),
      viewed: (id) => this.markSeen(id),
      back: () => this.closeCustomize(),
    });
    this.unlocks = new UnlocksScreen(ui, {
      viewed: (id) => this.markSeen(id),
      act: (action) => this.unlockAction(action),
      back: () => this.go('title'),
    });
    this.options = new OptionsScreen(ui, {
      change: (settings) => this.options.render(settings, this.deps.settings.update(settings)),
      back: () => this.closeOptions(),
      replayTutorial: () => {
        this.resetTutorial();
        this.options.render(this.deps.settings.current());
      },
    });
    this.pauseMenu = new PauseScreen(ui, {
      resume: () => this.resume(),
      options: () => this.openOptions(),
      restart: () => this.restart(),
      quit: () => this.quit(),
    });
    this.codex = new CodexScreen(
      ui,
      CodexMapper.toDTO(),
      deps.art,
      () => this.go('title'),
      () => {
        this.resetTutorial();
        this.play();
      },
    );
    this.receipt = new ReceiptScreen(ui, () => this.completeTable(), sounds, motion);
    this.cantina = new CantinaScreen(ui, {
      actions: {
        buy: (offerId, cell) => this.buy(offerId, cell),
        reroll: () => this.reroll(),
        next: () => this.nextTable(),
      },
      art: deps.art,
      sounds,
      motion,
    });
    this.bossIntro = new BossIntroScreen(ui, () => this.transition('table'));
    this.summary = new SummaryScreen(
      ui,
      { playAgain: () => this.play(undefined, { tutorial: false }), title: () => this.transition('title') },
      sounds,
      motion,
    );
    this.coach = new CoachOverlay(
      ui,
      { next: () => this.notifyTutorial({ type: 'next' }), skip: () => this.skipTutorial() },
      (anchor) => this.anchorRect(anchor),
    );
    this.curtain = new Curtain(ui);

    this.screens.onChange((to) => this.present(to));
    this.listenController();
  }

  start(): void {
    this.screens.go('title');
  }

  get screen(): Screen {
    return this.screens.current;
  }

  get snapshot(): RunSnapshot | null {
    return this.run;
  }

  /** Paso actual del tutorial, para las pruebas. */
  get tutorialStep(): string | null {
    return this.tutorial.step?.step.id ?? null;
  }

  // ---------------------------------------------------------------- acciones

  /** Avanza los temporizadores y las animaciones de las pantallas. Llamar en cada cuadro. */
  update(dt: number): void {
    this.timers.update(dt);
    this.cantina.tick(dt);
    this.receipt.tick(dt);
    this.summary.tick(dt);
    if (
      this.receiptTutorialPending &&
      this.teachThisRun &&
      this.screens.current === 'tableResult' &&
      this.receipt.done
    ) {
      this.receiptTutorialPending = false;
      this.startTutorial('receipt');
    }
    this.coach.layout();
  }

  play(seed = this.deps.newSeed(), options: PlayOptions = {}): void {
    this.timers.cancel(this.pending);
    this.tutorial.stop();
    const run = this.deps.game.startRun.execute({ seed, stakes: options.stakes ?? 'normal' });
    this.enterTable(run);
    this.teachThisRun = options.tutorial ?? true;
    const teach = this.teachThisRun && !this.deps.settings.current().tutorialDone;
    this.transition(
      'table',
      () => {
        if (teach) this.startTutorial('table');
      },
      BarrioCardMapper.toDTO(run),
    );
  }

  completeTable(): void {
    try {
      const run = this.deps.game.completeTable.execute();
      this.run = run;
      if (run.phase === 'won') {
        this.showSummary(run, 'victory');
        return;
      }
      this.cantina.enter(CantinaMapper.toDTO(run));
      const teach = this.teachThisRun && !this.deps.settings.current().shopTutorialDone;
      this.transition('cantina', () => {
        if (teach) this.startTutorial('shop');
      });
    } catch (error) {
      this.report(error);
    }
  }

  buy(offerId: string, cell?: Cell): { dto: CantinaDTO } | { error: string } {
    try {
      const { run } = this.deps.game.purchaseOffer.execute({ offerId, cell });
      this.run = run;
      if (cell) {
        // La pieza aparece en la mesa 3D y en la física en la celda elegida (o el aro sobre su agujero).
        this.deps.renderer.setBoard(run.board);
        this.deps.physics.setBoard(run.board);
        this.deps.labels.setLabels(TableLabelMapper.toDTO(run));
      }
      return { dto: CantinaMapper.toDTO(run) };
    } catch (error) {
      return { error: ErrorMessageMapper.toMessage(error) };
    }
  }

  reroll(): { dto: CantinaDTO } | { error: string } {
    try {
      const run = this.deps.game.rerollOffers.execute();
      this.run = run;
      return { dto: CantinaMapper.toDTO(run) };
    } catch (error) {
      return { error: ErrorMessageMapper.toMessage(error) };
    }
  }

  nextTable(): void {
    try {
      this.finishTutorialIn('shop');
      const run = this.deps.game.continueToNextTable.execute();
      const boss = BossIntroMapper.toDTO(run);
      this.transition(
        boss ? 'bossIntro' : 'table',
        () => {
          this.enterTable(run);
          if (boss) this.bossIntro.render(boss);
        },
        BarrioCardMapper.toDTO(run),
      );
    } catch (error) {
      this.report(error);
    }
  }

  /** Esc: pausa en la mesa, vuelve desde la pausa o desde las opciones. */
  /** Esc: pausa en la mesa y, en los menús, vuelve atrás. */
  togglePause(): void {
    const screen = this.screens.current;
    if (this.curtain.running) return;
    if (screen === 'table') this.pause();
    else if (screen === 'pause') this.resume();
    else if (screen === 'options') this.closeOptions();
    else if (screen === 'howto' || screen === 'unlocks') this.go('title');
    else if (screen === 'customize') this.closeCustomize();
  }

  pause(): void {
    if (this.screens.current !== 'table') return;
    this.deps.controller.cancel();
    this.deps.setSimulationPaused(true);
    this.go('pause');
    this.pauseMenu.focus();
  }

  resume(): void {
    this.deps.setSimulationPaused(false);
    this.go('table');
  }

  restart(): void {
    this.deps.setSimulationPaused(false);
    const seed = this.run?.seed ?? this.deps.newSeed();
    this.timers.cancel(this.pending);
    this.tutorial.stop();
    const run = this.deps.game.startRun.execute({ seed });
    this.enterTable(run);
    this.go('table');
  }

  quit(): void {
    this.deps.setSimulationPaused(false);
    this.timers.cancel(this.pending);
    this.tutorial.stop();
    this.deps.game.abandonRun.execute();
    this.transition('title');
  }

  openOptions(): void {
    const from = this.screens.current;
    if (from !== 'title' && from !== 'pause') return;
    this.optionsReturn = from;
    this.options.render(this.deps.settings.current(), true);
    this.go('options');
  }

  /** Tu mesa: el sapo, la mesa y la mira que se ganan jugando. */
  openCustomize(focus?: Cosmetic): void {
    const from = this.screens.current;
    if (from !== 'title' && from !== 'unlocks') return;
    this.customizeReturn = from;
    this.customize.render(UnlockMapper.toCustomize(this.deps.game.getUnlocks.execute(), this.deps.settings.current()));
    this.transition('customize', focus ? () => this.customize.point(focus) : undefined);
  }

  private closeCustomize(): void {
    if (this.customizeReturn === 'unlocks') this.openUnlocks(this.unlocks.current ?? undefined, 'curtain');
    else this.transition('title');
  }

  /** Desbloqueables, con la ficha pedida abierta (o la primera nueva). */
  openUnlocks(focus?: UnlockId, via: 'instant' | 'curtain' = 'instant'): void {
    const view = this.deps.game.getUnlocks.execute();
    this.unlocks.render(UnlockMapper.toScreen(view, this.deps.settings.current().seenUnlocks), focus ?? null);
    if (via === 'curtain') this.transition('unlocks');
    else this.go('unlocks');
  }

  /** El botón de una ficha: jugar la Noche brava o ir a probar el objeto a Tu mesa. */
  private unlockAction(action: UnlockActionDTO): void {
    if (action.kind === 'brava') {
      this.play(undefined, { tutorial: false, stakes: 'brava' });
      return;
    }
    this.openCustomize(action.cosmetic);
  }

  /** Un desbloqueable ya se miró: pierde la marca "Nuevo" en todas partes. */
  private markSeen(id: UnlockId): void {
    const current = this.deps.settings.current();
    if (current.seenUnlocks.includes(id)) return;
    this.deps.settings.update({ ...current, seenUnlocks: [...current.seenUnlocks, id] });
  }

  /** Lo que se ve ahora según las preferencias y lo desbloqueado. */
  private worn(): WornCosmetics {
    return wornCosmetics(this.deps.settings.current(), this.deps.game.getUnlocks.execute().cosmetics);
  }

  /** Ponerse un objeto: se guarda en las preferencias y la mesa lo muestra. */
  private wearCosmetic(cosmetic: Cosmetic): void {
    const current = this.deps.settings.current();
    const next: GameSettings =
      cosmetic.slot === 'toad'
        ? { ...current, toadSkin: cosmetic.item }
        : cosmetic.slot === 'table'
          ? { ...current, tableFinish: cosmetic.item }
          : { ...current, aimTheme: cosmetic.item };
    this.deps.settings.update(next);
    this.deps.sounds.stamp();
    // Sin volver a dibujar la pantalla: la tarjeta salta en su lugar y la mesa festeja el cambio.
    this.customize.wear(cosmetic);
    this.deps.celebrate(cosmetic.slot);
  }

  /** Probar sin elegir: la mesa muestra el objeto mientras el mouse está encima. */
  private previewCosmetic(cosmetic: Cosmetic | null): void {
    const worn = this.worn();
    if (!cosmetic) {
      this.deps.wear(worn);
      return;
    }
    this.deps.wear({ ...worn, [cosmetic.slot]: cosmetic.item } as WornCosmetics);
  }

  closeOptions(): void {
    this.go(this.optionsReturn);
    if (this.optionsReturn === 'pause') this.pauseMenu.focus();
  }

  go(screen: Screen): void {
    if (this.screens.current !== screen) this.screens.go(screen);
  }

  /**
   * Cambia de pantalla detrás de la cortina chicha. `then` corre con la pantalla nueva ya puesta. Con `card`, la
   * cortina anuncia el barrio que empieza.
   */
  transition(screen: Screen, then?: () => void, card: BarrioCardDTO | null = null): void {
    this.curtain.play(
      () => {
        this.go(screen);
        then?.();
      },
      undefined,
      card,
    );
  }

  /** Compra desde el gancho de pruebas, con la animación de La Cantina. */
  shopBuy(offerId: string, cell?: Cell): boolean {
    return this.cantina.purchaseById(offerId, cell);
  }

  shopReroll(): void {
    this.cantina.rerollNow();
  }

  /** Termina en el acto la cortina y las animaciones en curso (pruebas). */
  settle(): void {
    if (this.curtain.running) this.curtain.finish();
    this.cantina.skip();
    this.receipt.skip();
    this.summary.skip();
  }

  // ---------------------------------------------------------------- tutorial

  private startTutorial(chapter: TutorialChapter): void {
    this.tutorial.start(chapter);
    this.renderCoach();
  }

  private notifyTutorial(event: TutorialEvent): void {
    if (!this.tutorial.active) return;
    const chapter = this.tutorial.currentChapter;
    const finished = this.tutorial.notify(event);
    if (finished && chapter) this.markTutorialDone(chapter);
    this.renderCoach();
  }

  private skipTutorial(): void {
    this.tutorial.stop();
    this.receiptTutorialPending = false;
    this.deps.settings.update({ ...this.deps.settings.current(), tutorialDone: true, shopTutorialDone: true });
    this.renderCoach();
  }

  private finishTutorialIn(chapter: TutorialChapter): void {
    if (this.tutorial.currentChapter !== chapter) return;
    this.tutorial.stop();
    this.markTutorialDone(chapter);
    this.renderCoach();
  }

  private markTutorialDone(chapter: TutorialChapter): void {
    const settings = this.deps.settings.current();
    if (chapter === 'table') {
      this.deps.settings.update({ ...settings, tutorialDone: true });
      this.receiptTutorialPending = true;
    }
    if (chapter === 'shop') this.deps.settings.update({ ...settings, shopTutorialDone: true });
  }

  private resetTutorial(): void {
    this.deps.settings.update({ ...this.deps.settings.current(), tutorialDone: false, shopTutorialDone: false });
  }

  private renderCoach(): void {
    const current = this.tutorial.step;
    const chapter = this.tutorial.currentChapter;
    const onScreen = current !== null && chapter !== null && CHAPTER_SCREEN[chapter] === this.screens.current;
    // Mientras el jugador lee un paso de la mesa, puede apuntar pero no lanzar: así el tutorial no se adelanta.
    this.deps.controller.setThrowLock(onScreen && chapter === 'table' && this.tutorial.blocksThrow);
    if (!current || !onScreen) {
      this.coach.hide();
      delete document.body.dataset.tutorial;
      return;
    }
    document.body.dataset.tutorial = current.step.id;
    if (current.step.quiet) this.coach.hide();
    else this.coach.show(current.step, current.position, current.total);
    if (chapter === 'table') this.hud.setHint(null);
  }

  /** El paso "Apunta" se cierra cuando la retícula está sobre el agujero de 80 que se ilumina. */
  private onTutorialTarget(cell: Cell | null): boolean {
    if (!cell || this.tutorial.step?.step.anchor !== 'hole80') return false;
    const hole = this.run?.board.targets.find((t) => t.kind === 'hole' && t.value === 80 && !t.purchased);
    return hole !== undefined && hole.cell.row === cell.row && hole.cell.col === cell.col;
  }

  /** Dónde está lo que el tutorial ilumina: un panel de la interfaz o un objetivo proyectado de la mesa. */
  private anchorRect(anchor: Exclude<TutorialAnchor, null>): AnchorRect | null {
    if (anchor === 'hole80' || anchor === 'toad') {
      const target = this.run?.board.targets.find((t) =>
        anchor === 'toad' ? t.kind === 'toad' : t.kind === 'hole' && t.value === 80 && !t.purchased,
      );
      if (!target) return null;
      const point = this.deps.renderer.projectCell(target.cell, anchor === 'toad' ? 0.08 : 0);
      if (!point.visible) return null;
      const size = anchor === 'toad' ? 150 : 110;
      return { left: point.x - size / 2, top: point.y - size / 2, width: size, height: size };
    }
    const screen = document.querySelector<HTMLElement>(`[data-screen="${this.screens.current}"]:not([hidden])`);
    const element =
      screen?.querySelector<HTMLElement>(`[data-anchor="${anchor}"]`) ??
      document.querySelector<HTMLElement>(`.hud:not([hidden]) [data-anchor="${anchor}"]`);
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  }

  // ---------------------------------------------------------------- presentación

  private enterTable(run: RunSnapshot): void {
    this.run = run;
    // El acento de la interfaz sigue al barrio (naranja al atardecer, turquesa de noche, magenta de madrugada).
    const accent = BarrioCardMapper.accentOf(run.table.barrio, run.stakes);
    document.body.dataset.barrio = String(run.table.barrio);
    if (accent) document.body.style.setProperty('--barrio-accent', accent);
    this.hud.resetCounters();
    this.deps.controller.enterTable(run);
    this.deps.labels.setLabels(TableLabelMapper.toDTO(run));
    this.hud.update(HudMapper.toDTO(run));
    const firstTable = run.table.number === 1 && !this.tutorial.active;
    this.hud.setHint(firstTable ? 'Apunta con el mouse · mantén presionado · suelta en el centro de la barra' : null);
  }

  private showSummary(run: RunSnapshot, screen: 'victory' | 'defeat'): void {
    let record = { best: run.stats.totalScore, previous: 0, isNewBest: false };
    let unlocked: readonly UnlockId[] = [];
    try {
      const result = this.deps.game.registerRunResult.execute();
      record = { best: result.current.bestScore, previous: result.previous.bestScore, isNewBest: result.newBestScore };
      unlocked = result.unlocked;
    } catch (error) {
      console.warn('[récords]', error);
    }
    this.summary.render(RunSummaryMapper.toDTO(run, record, unlocked));
    this.transition(screen);
  }

  private present(screen: Screen): void {
    const onTable = screen === 'table';
    const tableBehind = onTable || screen === 'pause' || (screen === 'options' && this.optionsReturn === 'pause');
    if (!tableBehind) this.hud.setBanner(null);
    this.deps.controller.setEnabled(onTable);
    if (tableBehind) this.hud.show();
    else this.hud.hide();
    this.deps.labels.setVisible(tableBehind);
    if (!tableBehind) this.deps.renderer.setZoom(0);
    // Título y Tu mesa: el sapo mira el cursor. En Tu mesa la mesa se corre a la derecha y la mira carga sola sobre
    // el agujero de 150 para mostrar sus colores.
    const customizing = screen === 'customize';
    this.deps.controller.setLookAround(screen === 'title' || customizing);
    this.deps.renderer.setFrameShift(customizing ? 0.21 : 0);
    const demo = cellCenter({ row: 1, col: 4 }, PHYSICS);
    this.deps.controller.setPreviewAim(customizing ? { ...demo, y: PHYSICS.coin.thickness / 2 } : null);
    if (!customizing) this.deps.wear(this.worn());
    // La fiesta brava dura lo que dura la noche brava: en los menús vuelve la cantina de siempre.
    const inRun = tableBehind || ['tableResult', 'cantina', 'bossIntro', 'victory', 'defeat'].includes(screen);
    this.deps.ambience(inRun && this.run?.stakes === 'brava');
    const overlays = [
      [this.title, 'title'],
      [this.codex, 'howto'],
      [this.customize, 'customize'],
      [this.unlocks, 'unlocks'],
      [this.receipt, 'tableResult'],
      [this.cantina, 'cantina'],
      [this.bossIntro, 'bossIntro'],
      [this.options, 'options'],
      [this.pauseMenu, 'pause'],
    ] as const;
    if (screen === 'title') {
      const seen = this.deps.settings.current().seenUnlocks;
      this.title.setUnlocks(UnlockMapper.toTitle(this.deps.game.getUnlocks.execute(), seen));
    }
    for (const [overlay, name] of overlays) {
      if (screen === name) overlay.show();
      else overlay.hide();
    }
    if (screen === 'victory' || screen === 'defeat') this.summary.show();
    else this.summary.hide();
    document.body.dataset.currentScreen = screen;
    this.renderCoach();
  }

  private listenController(): void {
    this.deps.controller.listen({
      onRun: (run) => {
        this.run = run;
        if (this.screens.current === 'table') this.hud.update(HudMapper.toDTO(run));
      },
      onAim: (aim) => {
        if (this.onTutorialTarget(aim.cell)) this.notifyTutorial({ type: 'aim' });
      },
      onCharge: () => this.notifyTutorial({ type: 'charge' }),
      onPressBlocked: () => {
        this.deps.sounds.tick(0);
        this.coach.nudge();
      },
      onThrowStarted: () => {
        this.hud.setHint(null);
        this.notifyTutorial({ type: 'throw' });
      },
      onThrowFinished: ({ run, result }) => {
        this.notifyTutorial({ type: 'resolved', captured: result.captured, sapo: result.sapo });
        if (run.phase === 'tableCleared') {
          this.deps.controller.setEnabled(false);
          this.finishTutorialIn('table');
          this.pending = this.timers.after(result.sapo ? SAPO_CLEARED_DELAY : TABLE_CLEARED_DELAY, () => {
            this.hud.setBanner(null);
            this.receipt.render(ReceiptMapper.toDTO(run));
            this.transition('tableResult');
          });
          return;
        }
        if (run.phase === 'lost') {
          this.deps.controller.setEnabled(false);
          this.tutorial.stop();
          this.renderCoach();
          this.pending = this.timers.after(RUN_LOST_DELAY, () => {
            this.hud.setBanner(null);
            this.showSummary(run, 'defeat');
          });
          return;
        }
        const tutorialRunning = this.tutorial.active;
        if (!tutorialRunning && run.table.number === 1 && run.table.throwsMade === 2 && run.table.sapos === 0) {
          this.hud.setHint('La boca del sapo suma 500 y duplica tu multiplicador');
        }
      },
      onError: (error) => this.report(error),
    });
  }

  private report(error: unknown): void {
    console.warn('[juego]', error);
    this.hud.showError(ErrorMessageMapper.toMessage(error));
  }
}
