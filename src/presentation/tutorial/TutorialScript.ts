/**
 * Guion del tutorial: pasos con texto, el elemento que se ilumina y la acción del jugador que los cierra.
 * Es puro: no conoce el DOM ni el juego, solo eventos con nombre. Se prueba sin navegador.
 */

export type TutorialChapter = 'table' | 'receipt' | 'shop';

/** Lo que se ilumina: un panel de la interfaz o un objetivo de la mesa 3D. */
export type TutorialAnchor =
  | 'score'
  | 'throws'
  | 'bag'
  | 'pulse'
  | 'multiplier'
  | 'hole80'
  | 'toad'
  | 'payout'
  | 'wallet'
  | 'offers'
  | 'board'
  | 'reroll'
  | 'next'
  | null;

export type TutorialEvent =
  | { readonly type: 'next' }
  /** La retícula está sobre el objetivo que se ilumina (no basta con pasar el mouse por la mesa). */
  | { readonly type: 'aim' }
  | { readonly type: 'charge' }
  | { readonly type: 'throw' }
  | { readonly type: 'resolved'; readonly captured: boolean; readonly sapo: boolean };

export type TutorialEventType = TutorialEvent['type'];

export interface TutorialStep {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly anchor: TutorialAnchor;
  /** Evento o eventos que cierran el paso. `next` es el botón "Siguiente". */
  readonly until: TutorialEventType | readonly TutorialEventType[];
  /** Solo se muestra si el último lanzamiento entró (`captured`) o no (`missed`). */
  readonly when?: 'captured' | 'missed';
  /** Dónde va el cartel respecto de lo iluminado. Por defecto, debajo o encima según el espacio. */
  readonly placement?: 'beside';
  /** Paso de espera sin cartel ni sombra: deja ver la jugada completa. No cuenta en el contador. */
  readonly quiet?: boolean;
}

/** Los eventos que cierran un paso. */
export const closingEvents = (step: TutorialStep): readonly TutorialEventType[] =>
  typeof step.until === 'string' ? [step.until] : step.until;

/** Un paso que solo se cierra con "Siguiente": mientras se lee, la mesa no lanza. */
export const isReadingStep = (step: TutorialStep): boolean => closingEvents(step).every((type) => type === 'next');

export const TUTORIAL: Readonly<Record<TutorialChapter, readonly TutorialStep[]>> = {
  table: [
    {
      id: 'goal',
      title: 'Tu meta',
      text: 'Llega a 300 puntos para ganar la mesa. Cada mesa de la noche pide más.',
      anchor: 'score',
      until: 'next',
    },
    {
      id: 'throws',
      title: 'Tus tiros',
      text: 'Esta mesa te deja 8 tiros y cada tiro cuesta una moneda de tu bolsa. Si se acaban los tiros o las monedas, pierdes.',
      anchor: 'throws',
      until: 'next',
    },
    {
      id: 'aim',
      title: 'Apunta',
      text: 'Mueve el mouse y pon la retícula sobre el agujero de 80, el más cercano.',
      anchor: 'hole80',
      // Si el jugador ya empieza a cargar en otro lado, el paso siguiente es justo lo que necesita leer.
      until: ['aim', 'charge'],
    },
    {
      id: 'charge',
      title: 'Mantén y suelta',
      text: 'Mantén presionado el clic: la marca va y viene. Suelta en el centro, cuando el anillo se cierra sobre tu objetivo.',
      anchor: 'pulse',
      until: 'throw',
      // Al costado de la barra: encima taparía la mesa donde el jugador está apuntando.
      placement: 'beside',
    },
    // Sin cartel: el jugador mira su moneda volar y caer.
    { id: 'flight', title: '', text: '', anchor: null, until: 'resolved', quiet: true },
    {
      id: 'captured',
      title: '¡Entró!',
      text: 'Sumaste puntos y la moneda volvió a tu bolsa con propina. Así se juega.',
      anchor: 'bag',
      until: 'next',
      when: 'captured',
    },
    {
      id: 'missed',
      title: 'Se perdió',
      text: 'Las monedas que no entran no vuelven. Suelta más cerca del centro y la moneda irá donde apuntas.',
      anchor: 'bag',
      until: 'next',
      when: 'missed',
    },
    {
      id: 'toad',
      title: 'El sapo',
      text: 'Su boca suma 500 por tu multiplicador y después lo duplica. Intenta meterla ahí.',
      anchor: 'toad',
      until: 'resolved',
    },
    {
      id: 'multiplier',
      title: 'El multiplicador',
      text: 'Todo lo que metes se multiplica por este número. Cada "¡SAPO!" lo duplica para el resto de la mesa.',
      anchor: 'multiplier',
      until: 'next',
    },
    {
      id: 'done',
      title: '¡Listo!',
      text: 'Llega a 300 y cobra la cuenta. Después te espera Doña Chela en La Cantina.',
      anchor: null,
      until: 'next',
    },
  ],
  receipt: [
    {
      id: 'payout',
      title: 'La cuenta',
      text: 'Al ganar cobras el pago de la mesa más +1 por cada 5 monedas de cobre que guardaste. Ahorrar también paga.',
      anchor: 'payout',
      until: 'next',
    },
  ],
  shop: [
    {
      id: 'wallet',
      title: 'Tu cobre',
      text: 'Aquí se gasta el cobre, el mismo con el que lanzas: lo que gastes no lo tiras. Puedes comprar todo lo que te alcance. Pasa el mouse por una carta y verás con cuántas monedas te quedas.',
      anchor: 'wallet',
      until: 'next',
    },
    {
      id: 'offers',
      title: 'Las cartas',
      text: 'Cada carta dice qué hace y cuándo actúa. Lo resaltado es lo que ganas. Las cábalas actúan solas toda la noche.',
      anchor: 'offers',
      until: 'next',
    },
    {
      id: 'board',
      title: 'Tu mesa',
      text: 'Las piezas se colocan aquí, en la casilla que elijas. El aro dorado duplica un agujero que ya tienes.',
      anchor: 'board',
      until: 'next',
    },
    {
      id: 'reroll',
      title: 'Volver a sacar',
      text: '¿No te convence nada? Cambia las cartas. Cuesta 1 y sube con cada uso.',
      anchor: 'reroll',
      until: 'next',
    },
    {
      id: 'next',
      title: 'Lo que viene',
      text: 'Revisa cuántos puntos y tiros pide la próxima mesa, y si hay jefe. Cuando estés listo, sigue.',
      anchor: 'next',
      until: 'next',
    },
  ],
};

/** Recorre un capítulo del tutorial según los eventos del juego. */
export class TutorialRunner {
  private chapter: TutorialChapter | null = null;
  private index = 0;
  private lastCaptured: boolean | null = null;

  constructor(private readonly script: Readonly<Record<TutorialChapter, readonly TutorialStep[]>> = TUTORIAL) {}

  get active(): boolean {
    return this.chapter !== null;
  }

  get currentChapter(): TutorialChapter | null {
    return this.chapter;
  }

  /**
   * Paso actual y su posición dentro del capítulo. El contador no cambia de total a mitad de camino: las dos ramas
   * (entró o se perdió) cuentan como un solo paso y los pasos de espera no cuentan.
   */
  get step(): { step: TutorialStep; position: number; total: number } | null {
    if (!this.chapter) return null;
    const steps = this.script[this.chapter];
    const step = steps[this.index];
    if (!step) return null;
    const counted = steps.filter((s) => this.counted(s));
    const position = counted.indexOf(step) + 1 || counted.filter((s) => steps.indexOf(s) < this.index).length;
    return { step, position, total: counted.length };
  }

  /** true si el paso actual se lee y se cierra con "Siguiente": mientras tanto no se lanza. */
  get blocksThrow(): boolean {
    const step = this.step?.step;
    return step !== undefined && isReadingStep(step);
  }

  start(chapter: TutorialChapter): void {
    this.chapter = chapter;
    this.index = -1;
    this.lastCaptured = null;
    this.advance();
  }

  stop(): void {
    this.chapter = null;
  }

  /** Avisa un evento. Devuelve true si cerró el capítulo. */
  notify(event: TutorialEvent): boolean {
    const current = this.step?.step;
    if (!current) return false;
    if (event.type === 'resolved') this.lastCaptured = event.captured;
    if (!closingEvents(current).includes(event.type)) return false;
    this.advance();
    return this.chapter === null;
  }

  private counted(step: TutorialStep): boolean {
    if (step.quiet) return false;
    // Antes del primer resultado se cuenta una sola de las dos ramas.
    if (step.when && this.lastCaptured === null) return step.when === 'captured';
    return this.visible(step);
  }

  private visible(step: TutorialStep): boolean {
    if (!step.when) return true;
    if (this.lastCaptured === null) return true;
    return step.when === (this.lastCaptured ? 'captured' : 'missed');
  }

  private advance(): void {
    if (!this.chapter) return;
    const steps = this.script[this.chapter];
    let next = this.index + 1;
    while (next < steps.length && !this.visible(steps[next] as TutorialStep)) next++;
    if (next >= steps.length) {
      this.chapter = null;
      return;
    }
    this.index = next;
  }
}
