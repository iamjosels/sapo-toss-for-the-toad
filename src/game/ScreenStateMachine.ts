export type Screen =
  | 'boot'
  | 'title'
  | 'howto'
  | 'customize'
  | 'unlocks'
  | 'options'
  | 'table'
  | 'pause'
  | 'tableResult'
  | 'cantina'
  | 'bossIntro'
  | 'victory'
  | 'defeat';

const TRANSITIONS: Readonly<Record<Screen, readonly Screen[]>> = {
  boot: ['title'],
  title: ['table', 'howto', 'options', 'customize', 'unlocks'],
  howto: ['title'],
  customize: ['title', 'unlocks'],
  // Desde una ficha se puede ir a probar el objeto en Tu mesa o jugar la Noche brava.
  unlocks: ['title', 'customize', 'table'],
  options: ['title', 'pause'],
  table: ['tableResult', 'defeat', 'title', 'pause'],
  pause: ['table', 'options', 'title'],
  tableResult: ['cantina', 'victory', 'title'],
  cantina: ['table', 'bossIntro', 'title'],
  bossIntro: ['table', 'title'],
  victory: ['title', 'table'],
  defeat: ['title', 'table'],
};

export class InvalidTransitionError extends Error {
  constructor(
    readonly from: Screen,
    readonly to: Screen,
  ) {
    super(`Transición inválida de "${from}" a "${to}"`);
    this.name = 'InvalidTransitionError';
  }
}

type Listener = (to: Screen, from: Screen) => void;

export class ScreenStateMachine {
  private screen: Screen = 'boot';
  private readonly listeners = new Set<Listener>();

  get current(): Screen {
    return this.screen;
  }

  canGo(to: Screen): boolean {
    return TRANSITIONS[this.screen].includes(to);
  }

  go(to: Screen): void {
    if (!this.canGo(to)) throw new InvalidTransitionError(this.screen, to);
    const from = this.screen;
    this.screen = to;
    for (const listener of [...this.listeners]) listener(to, from);
  }

  onChange(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
