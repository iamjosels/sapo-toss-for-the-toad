import type { UnlockId } from '../../../domain/types';
import type { TitleUnlocksDTO } from '../../dto/GameDTO';
import { cosmeticArt, lockArt, menuArt, unlockArt } from '../art/iconArt';
import { chichaTitle, h, Overlay, stripes } from '../dom';

export interface TitleActions {
  play(): void;
  /** Noche brava: solo arranca si está desbloqueada. */
  brava(): void;
  /** Se intentó abrir la Noche brava cerrada (para el sonido). */
  bravaLocked(): void;
  customize(): void;
  /** Desbloqueables; con `focus`, abre esa ficha. */
  unlocks(focus?: UnlockId): void;
  howTo(): void;
  options(): void;
  /** El mouse entra o sale del botón de la Noche brava abierta: muestra la fiesta en la mesa de fondo. */
  previewBrava(on: boolean): void;
}

const MARQUEE = [
  '¡Esta noche en la cantina!',
  'Rímac 7:10 p.m.',
  'Barrios Altos 10:40 p.m.',
  'La Victoria 1:15 a.m.',
  'Nueve mesas, tres jefes',
  '¿Te atreves con la Noche brava?',
  'Mete la moneda en la boca del sapo',
];

/** Cuánto dura a la vista la explicación de la Noche brava cerrada (se queda mientras el mouse esté encima). */
const POPOVER_SECONDS = 5.5;

interface Tile {
  readonly root: HTMLButtonElement;
  readonly sub: HTMLElement;
}

const tile = (
  name: string,
  label: string,
  icon: SVGSVGElement,
  order: number,
  onClick: (tile: HTMLButtonElement) => void,
): Tile => {
  const sub = h('span', { className: 'title-tile__sub' });
  const root = h(
    'button',
    {
      className: `title-tile title-tile--${name}`,
      attrs: { type: 'button', 'data-tile': name },
      onClick: () => onClick(root),
    },
    h('span', { className: 'title-tile__icon' }, icon),
    h('span', { className: 'title-tile__label', text: label }),
    sub,
  ) as HTMLButtonElement;
  root.style.setProperty('--i', String(order));
  return { root, sub };
};

/**
 * Menú principal. "Jugar" es lo primero y lo más grande; debajo van los accesos en el orden en que se usan (Tu mesa,
 * Desbloqueables, Cómo se juega, Opciones). Nada cerrado ocupa el primer lugar: la Noche brava cerrada va al final,
 * apagada y con candado, y al tocarla explica cómo se abre. Cuando se gana, sube junto a "Jugar" como segundo modo.
 * El logo cae y flota, los accesos entran escalonados y abajo corre una marquesina de cantina.
 */
export class TitleScreen extends Overlay {
  private readonly bravaButton: HTMLButtonElement;
  private readonly bravaLocked: Tile;
  private readonly customize: Tile;
  private readonly unlocks: Tile;
  private readonly unlocksBadge: HTMLElement;
  private readonly tiles: HTMLElement;
  private readonly stats: HTMLElement;
  private readonly popover: HTMLElement;
  private dto: TitleUnlocksDTO | null = null;
  private popoverTimer = 0;
  private shownOnce = false;

  constructor(
    container: HTMLElement,
    private readonly actions: TitleActions,
  ) {
    super(container, 'screen--title', 'title');
    const play = h(
      'button',
      { className: 'btn btn--primary title__play', attrs: { type: 'button' }, onClick: () => actions.play() },
      h('span', { className: 'title__play-label', text: 'Jugar' }),
      h('span', { className: 'title__play-arrow', attrs: { 'aria-hidden': 'true' } }),
    );
    this.bravaButton = h(
      'button',
      {
        className: 'title__brava',
        attrs: { type: 'button', hidden: '', title: 'La misma noche con todos los objetivos al doble' },
        onClick: () => actions.brava(),
      },
      h('span', { className: 'title__brava-icon' }, unlockArt('nocheBrava', 'title__brava-svg')),
      h(
        'span',
        { className: 'title__brava-text' },
        h('span', { className: 'title__brava-label', text: 'Noche brava' }),
        h('span', { className: 'title__brava-sub', text: 'Objetivos al doble' }),
      ),
    );

    // Pasar el mouse (o el foco) por la Noche brava prende la fiesta en la mesa de fondo: un adelanto de lo que trae.
    const preview = (on: boolean) => () => {
      this.root.classList.toggle('is-brava-preview', on);
      actions.previewBrava(on);
    };
    this.bravaButton.addEventListener('pointerenter', preview(true));
    this.bravaButton.addEventListener('focus', preview(true));
    this.bravaButton.addEventListener('pointerleave', preview(false));
    this.bravaButton.addEventListener('blur', preview(false));

    this.customize = tile(
      'customize',
      'Tu mesa',
      cosmeticArt({ slot: 'toad', item: 'bronze' }, 'title-tile__svg'),
      0,
      () => actions.customize(),
    );
    this.unlocks = tile('unlocks', 'Desbloqueables', menuArt('trophy', 'title-tile__svg'), 1, () => actions.unlocks());
    this.unlocksBadge = h('span', { className: 'title-tile__badge', attrs: { hidden: '' } });
    this.unlocks.root.append(this.unlocksBadge);
    const howTo = tile('howto', 'Cómo se juega', menuArt('book', 'title-tile__svg'), 2, () => actions.howTo());
    howTo.sub.textContent = 'Manual ilustrado';
    const options = tile('options', 'Opciones', menuArt('gear', 'title-tile__svg'), 3, () => actions.options());
    options.sub.textContent = 'Sonido e imagen';
    this.bravaLocked = tile('brava', 'Noche brava', unlockArt('nocheBrava', 'title-tile__svg'), 4, (root) =>
      this.refuseBrava(root),
    );
    this.bravaLocked.root.classList.add('is-locked');
    this.bravaLocked.root.setAttribute('aria-disabled', 'true');
    this.bravaLocked.root.append(h('span', { className: 'title-tile__lock' }, lockArt('title-tile__lock-svg')));

    this.popover = h('div', { className: 'title__popover', attrs: { role: 'status', hidden: '' } });
    this.popover.addEventListener('pointerenter', () => window.clearTimeout(this.popoverTimer));
    this.popover.addEventListener('pointerleave', () => this.schedulePopoverHide());
    this.tiles = h(
      'div',
      { className: 'title__tiles' },
      this.customize.root,
      this.unlocks.root,
      howTo.root,
      options.root,
      this.bravaLocked.root,
      this.popover,
    );
    this.stats = h('div', { className: 'title__stats' });
    const marqueeText = MARQUEE.join('  ✦  ') + '  ✦  ';
    this.fill(
      h(
        'div',
        { className: 'title__logo' },
        chichaTitle('¡SAPO!', 'xl'),
        h('p', { className: 'title__subtitle', text: 'TOSS FOR THE TOAD' }),
        stripes(),
      ),
      h(
        'div',
        { className: 'title__dock' },
        h('div', { className: 'title__modes' }, play, this.bravaButton),
        this.tiles,
        this.stats,
      ),
      h(
        'div',
        { className: 'title__marquee', attrs: { 'aria-hidden': 'true' } },
        h(
          'div',
          { className: 'title__marquee-track' },
          h('span', { text: marqueeText }),
          h('span', { text: marqueeText }),
        ),
      ),
      h('p', { className: 'title__foot', text: 'Prototipo · Diseño de Juegos · UPC 2026' }),
    );
  }

  /**
   * La primera vez el menú entra completo (el logo cae, los accesos llegan escalonados). Al volver de otra pantalla
   * solo aparece: repetir la entrada cada vez se siente como si el juego se reiniciara.
   */
  override show(): void {
    this.root.classList.remove('is-brava-preview');
    if (this.shownOnce) this.root.classList.add('is-back');
    this.shownOnce = true;
    super.show();
  }

  /** Noche brava (cerrada al final o abierta junto a Jugar), contadores de los accesos y la cinta de estadísticas. */
  setUnlocks(dto: TitleUnlocksDTO): void {
    this.dto = dto;
    this.bravaButton.hidden = !dto.brava;
    this.bravaLocked.root.hidden = dto.brava;
    this.bravaLocked.root.title = `Cerrada. ${dto.bravaHow}`;
    this.bravaLocked.sub.textContent = dto.bravaHow.replace(/\.$/, '');
    this.customize.sub.textContent = `${dto.cosmeticsLabel} objetos`;
    this.unlocks.sub.textContent = dto.unlocksLabel;
    this.unlocksBadge.hidden = dto.fresh === 0;
    this.unlocksBadge.textContent = dto.fresh === 1 ? '1 nuevo' : `${dto.fresh} nuevos`;
    this.hidePopover();
    this.stats.replaceChildren(
      ...dto.stats.map((stat) =>
        h(
          'span',
          { className: 'title__chip' },
          h('span', { className: 'title__chip-label', text: stat.label }),
          h('span', { className: 'title__chip-value', text: stat.value }),
        ),
      ),
    );
  }

  /** Noche brava cerrada: tiembla, suena y explica sobre el mismo botón cómo se abre y cuánto falta. */
  private refuseBrava(root: HTMLButtonElement): void {
    root.classList.remove('is-refused');
    void root.offsetWidth;
    root.classList.add('is-refused');
    this.actions.bravaLocked();
    const dto = this.dto;
    this.popover.replaceChildren(
      h('span', { className: 'title__popover-lock' }, lockArt('title__popover-svg')),
      h(
        'div',
        { className: 'title__popover-body' },
        h('strong', { text: 'La Noche brava está cerrada' }),
        h('p', { text: `${dto?.bravaHow ?? ''} ${dto?.bravaProgress ?? ''}`.trim() }),
        h('button', {
          className: 'title__popover-link',
          text: 'Ver en Desbloqueables',
          attrs: { type: 'button' },
          onClick: () => {
            this.hidePopover();
            this.actions.unlocks('nocheBrava');
          },
        }),
      ),
    );
    // La flecha apunta al centro del botón que se tocó, esté donde esté en la fila.
    const right = this.tiles.clientWidth - (root.offsetLeft + root.offsetWidth);
    this.popover.style.setProperty('--pop-right', `${Math.max(0, right)}px`);
    this.popover.style.setProperty('--arrow-right', `${Math.max(16, root.offsetWidth / 2 - 10)}px`);
    this.popover.hidden = false;
    this.popover.classList.remove('is-in');
    void this.popover.offsetWidth;
    this.popover.classList.add('is-in');
    this.schedulePopoverHide();
  }

  private schedulePopoverHide(): void {
    window.clearTimeout(this.popoverTimer);
    this.popoverTimer = window.setTimeout(() => this.hidePopover(), POPOVER_SECONDS * 1000);
  }

  private hidePopover(): void {
    window.clearTimeout(this.popoverTimer);
    this.popover.hidden = true;
    this.popover.classList.remove('is-in');
  }
}
