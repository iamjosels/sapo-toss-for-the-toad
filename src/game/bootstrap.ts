import { createGameUseCases } from '../application';
import { BRAVA_TARGET_FACTOR, UNLOCKS } from '../config/unlocks';
import { BARRIOS, RUN_CONFIG } from '../config';
import { BRAVA_MUSIC } from '../config/brava';
import { PHYSICS } from '../config/physics';
import { PIXEL_SCALES, SCENE, type PixelScale } from '../config/scene';
import { EventBusPublisher, type DomainEventBusMap } from '../infrastructure/events/EventBusPublisher';
import { PointerInput } from '../infrastructure/input/PointerInput';
import { cellCenter } from '../infrastructure/physics/geometry';
import { SapoPhysics } from '../infrastructure/physics/SapoPhysics';
import { SeededRandomFactory } from '../infrastructure/random/SeededRandomFactory';
import { SceneRenderer } from '../infrastructure/render/SceneRenderer';
import { InMemoryRunRepository } from '../infrastructure/storage/InMemoryRunRepository';
import { LocalRecordsStore } from '../infrastructure/storage/LocalRecordsStore';
import { LocalSettingsStore } from '../infrastructure/storage/LocalSettingsStore';
import { shakeFactor, wornCosmetics, type GameSettings, type WornCosmetics } from '../application/settings';
import { TableLabels } from '../presentation/ui/TableLabels';
import { EventBus } from '../shared/EventBus';
import { AUDIO } from '../config/juice';
import { AudioEngine } from '../infrastructure/audio/AudioEngine';
import { EffectsDirector, type JuiceSettings } from '../presentation/effects/EffectsDirector';
import { GameFlow } from './GameFlow';
import { DEFAULT_LOOP_OPTIONS, GameLoop } from './GameLoop';
import { TableController } from './TableController';

/** Semilla de la URL (?seed=123) para repetir una partida; si no hay, una al azar. */
const newSeed = (): number => {
  const raw = new URLSearchParams(window.location.search).get('seed');
  const parsed = raw === null ? Number.NaN : Number(raw);
  if (Number.isInteger(parsed) && parsed >= 0) return parsed >>> 0;
  const random = new Uint32Array(1);
  crypto.getRandomValues(random);
  return random[0] ?? 1;
};

/** Raíz de composición: arma los adaptadores, los casos de uso, el flujo de pantallas y el loop. */
export const bootstrap = async (): Promise<void> => {
  const canvas = document.getElementById('scene') as HTMLCanvasElement;
  const ui = document.getElementById('ui') as HTMLDivElement;

  const bus = new EventBus<DomainEventBusMap>();
  const game = createGameUseCases({
    config: RUN_CONFIG,
    runs: new InMemoryRunRepository(),
    events: new EventBusPublisher(bus),
    random: new SeededRandomFactory(),
    records: new LocalRecordsStore(),
    unlocks: UNLOCKS,
    bravaTargetFactor: BRAVA_TARGET_FACTOR,
  });
  const physics = new SapoPhysics(PHYSICS);
  const renderer = new SceneRenderer(canvas, PHYSICS, SCENE);
  const controller = new TableController(game, physics, renderer, PHYSICS);
  const labels = new TableLabels(ui);
  // Preferencias guardadas: se aplican al arrancar y en cada cambio.
  const settingsStore = new LocalSettingsStore();
  let settings = settingsStore.load();
  let loopRef: GameLoop | null = null;
  const juice: JuiceSettings = { shake: 1, flashes: true };
  const audio = new AudioEngine(AUDIO.recordedShout);
  // Tu mesa: al arrancar se pone de una; después cada cambio se anima (piel que se funde, mesa que se pinta), salvo
  // que el sistema pida menos movimiento.
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let started = false;
  const wearCosmetics = (worn: WornCosmetics) => {
    const animate = started && !reducedMotion?.matches;
    renderer.setToadSkin(worn.toad, animate);
    renderer.setTableFinish(worn.table, animate);
    renderer.setAimTheme(worn.aim);
  };
  const applySettings = (next: GameSettings) => {
    const previous = started ? settings : null;
    settings = next;
    renderer.setPixelScale(next.pixelScale);
    renderer.setFlashes(next.flashes);
    // Tu mesa: solo se ve lo desbloqueado, aunque la preferencia diga otra cosa. Se vuelve a poner solo si cambió lo
    // elegido: guardar otra preferencia (por ejemplo, que un desbloqueable ya se vio) no debe pisar lo que el jugador
    // está probando con el mouse.
    const changed =
      !previous ||
      previous.toadSkin !== next.toadSkin ||
      previous.tableFinish !== next.tableFinish ||
      previous.aimTheme !== next.aimTheme;
    if (changed) wearCosmetics(wornCosmetics(next, game.getUnlocks.execute().cosmetics));
    audio.setVolumes({ master: AUDIO.volumes.master, music: next.musicVolume, sfx: next.sfxVolume });
    juice.shake = shakeFactor(next.shake);
    juice.flashes = next.flashes;
    document.body.classList.toggle('no-flashes', !next.flashes);
  };
  applySettings(settings);
  started = true;

  // Ilustraciones de los modelos 3D para La Cantina y el manual, con el tablero base en el mapa.
  const baseRun = game.startRun.execute({ seed: 1 });
  renderer.studio.setMapBoard(baseRun.board);
  game.abandonRun.execute();
  const art = { image: renderer.studio.image.bind(renderer.studio), map: () => renderer.studio.map() };
  const sounds = {
    coinDrop: (step: number) => audio.coinDrop(step),
    register: () => audio.register(),
    deal: () => audio.deal(),
    stamp: () => audio.stamp(),
    swoosh: () => audio.swoosh(),
    tick: (step: number) => audio.tick(step),
    error: () => audio.error(),
    buy: () => audio.buy(),
    fanfare: () => audio.fanfare(),
  };

  const flow = new GameFlow({
    game,
    controller,
    renderer,
    physics,
    labels,
    ui,
    newSeed,
    settings: {
      current: () => settings,
      update: (next) => {
        applySettings(next);
        return settingsStore.save(next);
      },
    },
    setSimulationPaused: (paused) => loopRef?.setSimulationPaused(paused),
    art,
    sounds,
    motion: () => juice,
    wear: wearCosmetics,
    celebrate: (slot) => renderer.celebrateCosmetic(slot),
    ambience: (brava) => setAmbience(brava),
  });

  // Noche brava: la escena, la música (desde el próximo compás) y el tema de la interfaz cambian juntos.
  let bravaAmbience = false;
  function setAmbience(brava: boolean): void {
    document.body.dataset.stakes = brava ? 'brava' : 'normal';
    if (brava === bravaAmbience) return;
    bravaAmbience = brava;
    renderer.setBrava(brava);
    const index = renderer.moodIndex;
    const style = brava ? BRAVA_MUSIC[index] : BARRIOS[index]?.music;
    if (style) audio.setStyle(style);
  }

  // Audio: se desbloquea con la primera interacción, como exigen los navegadores.
  const unlockAudio = () => {
    audio.unlock();
    audio.playMusic(0);
  };
  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('keydown', unlockAudio);
  flow.hud.onScoreTick = (step) => audio.tick(step);

  const effects = new EffectsDirector({
    scene: renderer,
    hud: flow.hud,
    audio,
    physicsEvents: physics.events,
    domainEvents: bus,
    physics: PHYSICS,
    hitStop: (seconds) => loopRef?.hitStop(seconds),
    settings: () => juice,
    toadCell: () => game.getRun.execute()?.board.targets.find((target) => target.kind === 'toad')?.cell ?? null,
  });

  // La mesa del título: el tablero base con el sapo respirando de fondo.
  controller.enterTable(game.startRun.execute({ seed: 1 }));
  game.abandonRun.execute();

  new PointerInput(canvas, {
    move: (x, y) => controller.aimAt(x, y),
    press: () => controller.press(),
    release: () => controller.release(),
    cancel: () => controller.cancel(),
    cycle: (direction) => controller.cycleCoin(direction),
    pause: () => flow.togglePause(),
    playing: () => flow.screen === 'table',
  });

  const resize = () => {
    renderer.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
    labels.layout(renderer);
  };
  window.addEventListener('resize', resize);
  resize();

  let frames = 0;
  let fpsTime = 0;
  let fps = 0;
  // La física se mide por paso fijo y se expresa como lo que cuesta en un cuadro de 60 fps. Si el render se
  // atrasa, un cuadro lento corre más pasos para ponerse al día, y medir "por cuadro" culparía a la física.
  const stepsPer60FpsFrame = 1 / 60 / DEFAULT_LOOP_OPTIONS.fixedDt;
  let physicsMs = 0;
  let physicsSteps = 0;
  let physicsStepMs = 0;
  const physicsFrameMs = () => physicsStepMs * stepsPer60FpsFrame;
  let frameMs = 0;
  // Panel de rendimiento: F3 o ?debug=1. Sirve para comprobar los 60 fps en la laptop de la exposición.
  const debug = document.createElement('pre');
  debug.className = 'debug-panel';
  debug.hidden = new URLSearchParams(window.location.search).get('debug') !== '1';
  document.body.appendChild(debug);
  window.addEventListener('keydown', (event) => {
    if (event.key === 'F3') {
      event.preventDefault();
      debug.hidden = !debug.hidden;
    }
  });
  const hudPulse = () => document.querySelector<HTMLElement>('.pulse');
  const loop = new GameLoop({
    fixedUpdate: (dt) => {
      const start = performance.now();
      controller.fixedUpdate(dt);
      physicsMs += performance.now() - start;
      physicsSteps += 1;
    },
    render: (_alpha, frameDt) => {
      const frameStart = performance.now();
      if (physicsSteps > 0) physicsStepMs = physicsStepMs * 0.9 + (physicsMs / physicsSteps) * 0.1;
      physicsMs = 0;
      physicsSteps = 0;
      effects.update(frameDt);
      flow.update(frameDt);
      flow.hud.tick(frameDt);
      controller.frame();
      const pulse = controller.pulse;
      const bar = hudPulse();
      if (bar) {
        bar.classList.toggle('is-active', pulse !== null);
        const marker = bar.querySelector<HTMLElement>('.pulse__marker');
        if (marker && pulse !== null) marker.style.left = `${((pulse + 1) / 2) * 100}%`;
      }
      renderer.render(frameDt);
      labels.layout(renderer);
      frameMs = frameMs * 0.9 + (performance.now() - frameStart) * 0.1;
      frames += 1;
      fpsTime += frameDt;
      if (fpsTime >= 1) {
        fps = frames / fpsTime;
        frames = 0;
        fpsTime = 0;
        if (!debug.hidden) {
          const world = renderer.worldResolution;
          const memory = renderer.gpuMemory;
          debug.textContent = [
            `${fps.toFixed(0)} fps`,
            `cuadro ${frameMs.toFixed(2)} ms (CPU)`,
            `física ${physicsFrameMs().toFixed(2)} ms por cuadro de 60 fps`,
            `mundo ${world.width}×${world.height} ×${world.factor}`,
            `GPU ${memory.geometries} geom · ${memory.textures} tex`,
          ].join('\n');
        }
      }
    },
  });
  loopRef = loop;
  let manualTime = 0;
  loop.start();
  flow.start();

  // Gancho de pruebas: lanza con puntería exacta y maneja las pantallas desde Playwright.
  const surface = PHYSICS.coin.thickness / 2;
  const toadMouth = () => {
    const toad = game.getRun.execute()?.board.targets.find((target) => target.kind === 'toad');
    if (!toad) return null;
    const center = cellCenter(toad.cell, PHYSICS);
    const { mouth } = PHYSICS.toad;
    return { x: center.x + mouth.x, y: mouth.y, z: center.z + mouth.z };
  };
  const hook = {
    ready: true,
    screen: () => flow.screen,
    state: () => game.getRun.execute(),
    busy: () => controller.busy,
    play: (seed?: number) => flow.play(seed, { tutorial: false }),
    playTutorial: (seed?: number) => flow.play(seed, { tutorial: true }),
    playBrava: (seed?: number) => flow.play(seed, { tutorial: false, stakes: 'brava' }),
    /** Vuelve al título sin pasar por la pausa. */
    goTitle: () => flow.transition('title'),
    unlocks: () => game.getUnlocks.execute(),
    tutorialStep: () => flow.tutorialStep,
    /** Termina cortinas y animaciones en curso para que la prueba no espere. */
    settle: () => flow.settle(),
    /** Muestra el ambiente de un barrio sobre la mesa actual (para capturas del color script). */
    previewMood: (mood: number, boss = false) => renderer.setMood(mood, mood + 1, boss),
    throwAtCell: (row: number, col: number, pulse = 0, dx = 0, dz = 0) => {
      const center = cellCenter({ row, col }, PHYSICS);
      return controller.throwAt({ x: center.x + dx, y: surface, z: center.z + dz }, pulse) !== null;
    },
    throwAtMouth: (pulse = 0) => {
      const mouth = toadMouth();
      return mouth !== null && controller.throwAt(mouth, pulse) !== null;
    },
    continueResult: () => flow.completeTable(),
    buy: (offerId: string, row?: number, col?: number) =>
      flow.shopBuy(offerId, row === undefined || col === undefined ? undefined : { row, col }),
    reroll: () => flow.shopReroll(),
    nextTable: () => flow.nextTable(),
    startBoss: () => flow.go('table'),
    aimAt: (x: number, y: number) => controller.aimAt(x, y),
    /** Mira: tono (perfect, close, wide o far; null sin apuntar), brillo del centrado y escala del anillo. */
    aimState: () => renderer.aimState,
    setPixelScale: (scale: PixelScale) => {
      if (!PIXEL_SCALES.includes(scale)) throw new Error(`Escala inválida: ${String(scale)}`);
      renderer.setPixelScale(scale);
    },
    settings: () => settings,
    goTo: (screen: 'howto' | 'options' | 'pause' | 'title' | 'unlocks') => {
      if (screen === 'pause') flow.pause();
      else if (screen === 'options') flow.openOptions();
      else if (screen === 'unlocks') flow.openUnlocks();
      else flow.go(screen);
    },
    /** Tu mesa: estado de cada objeto, para comprobar que elegir no vuelve a dibujar la pantalla. */
    finish: () => renderer.tableFinish,
    /** Noche brava: lo que se ve de la fiesta y la música que suena. */
    party: () => ({ ...renderer.partyState, brava: renderer.isBrava, music: audio.currentStyle }),
    setZoom: (amount: number) => renderer.setZoom(amount),
    toadWide: () => renderer.toad?.openWide(1.2),
    info: () => ({
      fps,
      world: renderer.worldResolution,
      pixelScale: renderer.pixelScale,
      coins: renderer.coinCount,
      audio: audio.ready,
      memory: renderer.gpuMemory,
      physicsMs: physicsFrameMs(),
    }),
    restart: () => flow.restart(),
    projectCell: (row: number, col: number) => renderer.projectCell({ row, col }),
    /** Boca del sapo en píxeles de pantalla, para apuntarle con el mouse simulado. */
    projectMouth: () => {
      const mouth = toadMouth();
      return mouth ? renderer.project(mouth) : null;
    },
    /** Modo cuadro a cuadro para grabar video fluido: detiene el loop y lo avanza con tiempo sintético. */
    manual: () => {
      loop.stop();
      manualTime = performance.now();
      loop.tick(manualTime);
    },
    advance: (ms: number) => {
      manualTime += ms;
      loop.tick(manualTime);
      for (const animation of document.getAnimations()) {
        animation.pause();
        animation.currentTime = Number(animation.currentTime ?? 0) + ms;
      }
    },
  };
  (window as unknown as { __SAPO_TEST__: typeof hook }).__SAPO_TEST__ = hook;
};
