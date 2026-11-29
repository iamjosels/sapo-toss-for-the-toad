import type { Cell } from '../../../domain/types';
import { Tweener } from '../../../shared/Tween';
import type { BoardCellDTO, CantinaDTO, CharmDTO, OfferDTO, TextRun } from '../../dto/GameDTO';
import { targetPicture, type ArtProvider } from '../art/ArtProvider';
import { coinArt } from '../art/coinArt';
import { bossArt, charmArt, targetArt } from '../art/iconArt';
import { button, chichaTitle, h, Overlay, stripes } from '../dom';
import { burst, centerOf, flyArc, replay, shakeElement } from '../fx';
import type { MotionSettings, UiSounds } from '../UiSounds';

export interface CantinaActions {
  /** Compra la oferta. Devuelve La Cantina actualizada o un mensaje si no se pudo. */
  buy(offerId: string, cell?: Cell): { dto: CantinaDTO } | { error: string };
  reroll(): { dto: CantinaDTO } | { error: string };
  next(): void;
}

export interface CantinaDeps {
  readonly actions: CantinaActions;
  readonly art: ArtProvider;
  readonly sounds: UiSounds;
  readonly motion: () => MotionSettings;
}

const KIND_COLORS: Record<OfferDTO['kind'], readonly string[]> = {
  coin: ['#19d3c5', '#ffe14d', '#f4eee3'],
  piece: ['#ff8a1f', '#ffe14d', '#f4eee3'],
  charm: ['#ff2e88', '#ffe14d', '#19d3c5'],
};

const runs = (parts: readonly TextRun[]): (HTMLElement | string)[] =>
  parts.map((part) => (part.strong ? h('strong', { text: part.text }) : part.text));

/**
 * La Cantina: el mostrador de Doña Chela. Las cartas se reparten al entrar; comprar hace volar el cobre del
 * monedero a la carta moneda por moneda, sella la carta y manda el objeto a la bolsa, a la mesa o al estante de
 * cábalas. Todo usa tiempo del juego, así se puede probar y saltar.
 */
export class CantinaScreen extends Overlay {
  private dto: CantinaDTO | null = null;
  private placing: OfferDTO | null = null;
  private busy = false;
  private readonly tweens = new Tweener();
  private readonly layer: HTMLElement;
  private readonly message: HTMLElement;
  private keeperLine: HTMLElement | null = null;
  private wallet: HTMLElement | null = null;
  private walletAmount: HTMLElement | null = null;
  private walletNote: HTMLElement = h('span', { className: 'wallet__note' });
  private messageTimer = 0;
  private lineIndex = 0;
  /** Lo último que dijo la cantinera: se conserva al redibujar. */
  private keeperText = '';

  constructor(
    container: HTMLElement,
    private readonly deps: CantinaDeps,
  ) {
    super(container, 'screen--cantina', 'cantina');
    this.layer = h('div', { className: 'fx-layer', attrs: { 'aria-hidden': 'true' } });
    this.message = h('div', { className: 'toast toast--cantina', attrs: { role: 'alert', hidden: '' } });
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.placing && this.visible) this.cancelPlacement();
    });
  }

  get placingOfferId(): string | null {
    return this.placing?.id ?? null;
  }

  /** true mientras corre una animación de compra o de volver a sacar. */
  get animating(): boolean {
    return this.busy;
  }

  /** Entra a La Cantina: dibuja todo y reparte las cartas. */
  enter(dto: CantinaDTO): void {
    this.tweens.flush();
    this.placing = null;
    this.dto = dto;
    this.draw(true);
    this.say(dto.keeper.enter);
    dto.offers.forEach((_, index) => this.tweens.after(0.18 + index * 0.11, () => this.deps.sounds.deal()));
  }

  /** Vuelve a dibujar sin animación (por ejemplo, después de un error). */
  render(dto: CantinaDTO): void {
    this.dto = dto;
    if (this.placing && !dto.offers.some((offer) => offer.id === this.placing?.id && !offer.sold)) this.placing = null;
    this.draw(false);
  }

  tick(dt: number): void {
    this.tweens.update(dt);
  }

  /** Termina de inmediato cualquier animación en curso. */
  skip(): void {
    this.tweens.flush();
  }

  showError(text: string): void {
    this.message.textContent = text;
    this.message.hidden = false;
    window.clearTimeout(this.messageTimer);
    this.messageTimer = window.setTimeout(() => {
      this.message.hidden = true;
    }, 2600);
  }

  cancelPlacement(): void {
    this.placing = null;
    this.draw(false);
  }

  override hide(): void {
    this.tweens.flush();
    super.hide();
  }

  // ---------------------------------------------------------------- dibujo

  private draw(entrance: boolean): void {
    const dto = this.dto;
    if (!dto) return;
    this.root.classList.toggle('is-placing', this.placing !== null);
    this.root.classList.toggle('is-entering', entrance);
    this.keeperLine = h('p', { className: 'keeper__line', text: this.keeperText });
    this.walletAmount = h('span', { className: 'wallet__amount', text: String(dto.copper) });
    this.walletNote = h('span', { className: 'wallet__note' });
    this.wallet = h(
      'div',
      { className: 'wallet', attrs: { 'data-anchor': 'wallet' } },
      this.coinStack(dto.copper),
      h(
        'div',
        { className: 'wallet__text' },
        h('span', { className: 'wallet__label', text: 'Cobre para gastar' }),
        this.walletAmount,
        this.walletNote,
      ),
    );
    this.showWalletNote(null);
    this.fill(
      h(
        'div',
        { className: 'cantina' },
        h(
          'header',
          { className: 'cantina__top' },
          h(
            'div',
            { className: 'cantina__sign' },
            chichaTitle('La Cantina', 'lg'),
            stripes(),
            h('span', {
              className: 'cantina__visit',
              text: `Visita ${dto.visit} · antes de la ${dto.next.title.toLowerCase()}`,
            }),
          ),
          h(
            'div',
            { className: 'keeper' },
            h('span', { className: 'keeper__name', text: 'Doña Chela' }),
            this.keeperLine,
          ),
          this.wallet,
        ),
        h(
          'div',
          { className: 'cantina__offers', attrs: { 'data-anchor': 'offers' } },
          ...dto.offers.map((offer, index) => this.card(offer, index)),
        ),
        h('div', { className: 'cantina__bottom' }, this.boardPanel(dto), this.stashPanel(dto), this.nextPanel(dto)),
      ),
      this.layer,
      this.message,
    );
  }

  private coinStack(copper: number): HTMLElement {
    const shown = Math.min(10, Math.max(1, copper));
    return h(
      'div',
      { className: 'wallet__stack', attrs: { 'data-count': String(copper) } },
      ...Array.from({ length: shown }, (_, i) => {
        const coin = coinArt('copper', { glint: i === shown - 1, className: 'wallet__coin' });
        coin.style.setProperty('--i', String(i));
        return coin;
      }),
    );
  }

  private offerArt(offer: OfferDTO): HTMLElement {
    const art = offer.art;
    switch (art.kind) {
      case 'coin':
        return h(
          'div',
          { className: 'offer-art offer-art--coin' },
          ...Array.from({ length: Math.min(3, art.quantity) }, (_, i) => {
            const coin = coinArt(art.coinType, { className: 'offer-art__coin' });
            coin.style.setProperty('--i', String(i));
            return coin;
          }),
          art.quantity > 1 ? h('span', { className: 'offer-art__qty', text: `×${art.quantity}` }) : null,
        );
      case 'piece':
        return h(
          'div',
          { className: 'offer-art offer-art--piece' },
          targetPicture(this.deps.art, art.art, 'offer-art__img'),
        );
      case 'charm':
        return h('div', { className: 'offer-art offer-art--charm' }, charmArt(art.charmId, 'offer-art__icon'));
    }
  }

  private card(offer: OfferDTO, index: number): HTMLElement {
    const placingThis = this.placing?.id === offer.id;
    const label = offer.sold
      ? 'Comprado'
      : placingThis
        ? 'Elige en tu mesa'
        : offer.blockedReason !== null
          ? offer.blockedReason
          : offer.placement === 'none'
            ? 'Comprar'
            : 'Comprar y colocar';
    const buy = button(label, () => this.choose(offer), offer.sold || !offer.affordable ? 'ghost' : 'primary');
    buy.disabled = offer.sold || placingThis;
    buy.dataset.offer = offer.id;
    const price = h(
      'div',
      { className: 'offer-card__price' },
      coinArt('copper', { glint: false, className: 'offer-card__price-coin' }),
      h('span', { className: 'offer-card__price-value', text: String(offer.price) }),
    );
    const inner = h(
      'div',
      { className: 'offer-card__inner' },
      h('span', { className: 'offer-card__kind', text: offer.kindLabel }),
      this.offerArt(offer),
      h('h3', { className: 'offer-card__name', text: offer.name }),
      h('p', { className: 'offer-card__effect' }, ...runs(offer.effect)),
      h('div', { className: 'offer-card__when', text: offer.when }),
      h('div', { className: 'offer-card__foot' }, price, buy),
      h('div', { className: 'offer-card__stamp', text: '¡TUYO!', attrs: { 'aria-hidden': 'true' } }),
      h('div', { className: 'offer-card__shine', attrs: { 'aria-hidden': 'true' } }),
    );
    const card = h(
      'article',
      {
        className: `offer-card offer-card--${offer.kind}${offer.sold ? ' is-sold' : ''}${placingThis ? ' is-placing' : ''}${
          !offer.affordable && !offer.sold ? ' is-poor' : ''
        }`,
        attrs: { 'data-offer': offer.id, 'data-kind': offer.kind },
      },
      inner,
    );
    card.style.setProperty('--i', String(index));
    card.addEventListener('pointermove', (event) => {
      if (offer.sold) return;
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      // Inclinación suave: el giro es alrededor del borde de abajo, así el botón queda donde el jugador lo ve.
      card.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`);
      card.style.setProperty('--ry', `${(x * 7).toFixed(2)}deg`);
      card.style.setProperty('--sx', `${((x + 0.5) * 100).toFixed(1)}%`);
    });
    // Lo que se gasta sale de la bolsa con la que se lanza: al pasar por una carta se ve con qué se queda.
    card.addEventListener('pointerenter', () => {
      if (!offer.sold && offer.affordable) this.showWalletNote(offer);
    });
    card.addEventListener('pointerleave', () => {
      card.style.removeProperty('--rx');
      card.style.removeProperty('--ry');
      this.showWalletNote(null);
    });
    card.addEventListener('click', () => {
      if (!offer.sold && !offer.affordable) this.refuse(card);
    });
    return card;
  }

  private boardPanel(dto: CantinaDTO): HTMLElement {
    const placing = this.placing;
    const upgrade = placing?.placement === 'upgrade';
    return h(
      'section',
      { className: `cantina__panel cantina__board${placing ? ' is-active' : ''}`, attrs: { 'data-anchor': 'board' } },
      h('h3', {
        text: placing
          ? upgrade
            ? `Elige un agujero para el ${placing.name}`
            : `Elige dónde va: ${placing.name}`
          : 'Tu mesa',
      }),
      h(
        'div',
        { className: 'mini-board', attrs: { role: 'grid', 'aria-label': 'Mesa de 5 por 5' } },
        ...dto.board.map((cell) => this.cell(cell)),
      ),
      placing
        ? h(
            'div',
            { className: 'cantina__placing' },
            h('span', {
              text: upgrade
                ? 'Los agujeros que brillan pueden llevar el aro. El valor se duplica.'
                : 'Las casillas libres laten. Detrás del sapo no se puede: la moneda no llega.',
            }),
            button('Cancelar', () => this.cancelPlacement(), 'ghost'),
          )
        : h('p', { className: 'cantina__note', text: 'Las piezas que compres se colocan aquí.' }),
    );
  }

  private cell(cell: BoardCellDTO): HTMLElement {
    const placing = this.placing;
    const selectable =
      placing !== null &&
      (placing.placement === 'upgrade' ? cell.upgradable : placing.placement === 'freeCell' && cell.free);
    const preview =
      selectable && placing?.placement === 'upgrade' && cell.label ? `${cell.label} → ${Number(cell.label) * 2}` : '';
    const element = h(
      'button',
      {
        className: `mini-cell${cell.kind ? ` mini-cell--${cell.kind}` : ''}${selectable ? ' is-selectable' : ''}${
          cell.shadowed ? ' is-shadowed' : ''
        }${cell.golden ? ' is-golden' : ''}`,
        attrs: {
          type: 'button',
          role: 'gridcell',
          'data-row': String(cell.row),
          'data-col': String(cell.col),
          'aria-label': cell.kind
            ? cell.label
            : cell.shadowed
              ? 'Detrás del sapo: la moneda no llega'
              : `Casilla libre ${cell.row + 1}, ${cell.col + 1}`,
          ...(cell.shadowed ? { title: 'Detrás del sapo: la moneda no llega' } : {}),
        },
        onClick: () => {
          if (!selectable || !placing) return;
          this.purchase(placing, { row: cell.row, col: cell.col });
        },
      },
      cell.kind ? targetArt(cell.golden ? 'goldHole' : cell.kind, 'mini-cell__icon') : null,
      cell.label ? h('span', { className: 'mini-cell__label', text: preview || cell.label }) : null,
    );
    element.disabled = !selectable;
    return element;
  }

  private stashPanel(dto: CantinaDTO): HTMLElement {
    return h(
      'section',
      { className: 'cantina__panel cantina__stash' },
      h('h3', { text: 'Tu bolsa' }),
      h(
        'div',
        { className: 'stash__bag', attrs: { 'data-anchor': 'bag' } },
        ...dto.bag.map((slot) =>
          h(
            'div',
            { className: 'stash__coin', attrs: { 'data-coin': slot.type, title: slot.name } },
            coinArt(slot.type, { glint: false, className: 'stash__coin-art' }),
            h('span', { className: 'stash__count', text: `×${slot.count}` }),
          ),
        ),
      ),
      h('h3', { text: 'Cábalas' }),
      h(
        'div',
        { className: 'stash__charms', attrs: { 'data-anchor': 'charms' } },
        ...dto.charms.map((charm) => this.charmChip(charm)),
        ...Array.from({ length: Math.max(0, 3 - dto.charms.length) }, () =>
          h(
            'div',
            { className: 'charm-chip charm-chip--empty', attrs: { 'aria-hidden': 'true' } },
            h('span', { text: '?' }),
          ),
        ),
      ),
      h('p', {
        className: 'stash__empty',
        text:
          dto.charms.length > 0
            ? 'Las cábalas actúan solas toda la noche.'
            : 'Las cábalas actúan solas toda la noche. Junta las que puedas.',
      }),
    );
  }

  private charmChip(charm: CharmDTO): HTMLElement {
    return h(
      'div',
      { className: 'charm-chip', attrs: { 'data-charm': charm.id, title: `${charm.trigger}: ${charm.description}` } },
      charmArt(charm.id, 'charm-chip__icon'),
      h('span', { className: 'charm-chip__name', text: charm.name }),
    );
  }

  private nextPanel(dto: CantinaDTO): HTMLElement {
    const reroll = button(
      dto.reroll.available ? `Volver a sacar · ${dto.reroll.cost}` : 'Sin ofertas para cambiar',
      () => this.reroll(),
      'ghost',
    );
    reroll.classList.add('btn--reroll');
    reroll.disabled = !dto.reroll.available;
    reroll.dataset.anchor = 'reroll';
    if (!dto.reroll.affordable) reroll.classList.add('is-poor');
    const go = button(dto.nextLabel, () => this.deps.actions.next(), dto.nextIsBoss ? 'danger' : 'primary');
    go.classList.add('btn--next');
    go.dataset.anchor = 'next';
    const next = dto.next;
    return h(
      'section',
      { className: `cantina__panel cantina__next${dto.nextIsBoss ? ' is-boss' : ''}` },
      h('h3', { text: 'Lo que viene' }),
      h(
        'div',
        { className: 'next-card' },
        next.boss ? bossArt(next.boss.id, 'next-card__boss') : null,
        h(
          'div',
          { className: 'next-card__text' },
          h('span', { className: 'next-card__title', text: `${next.title} · ${next.barrio}` }),
          h('span', { className: 'next-card__kind', text: next.boss ? next.boss.name : next.kind }),
          h(
            'span',
            { className: 'next-card__numbers' },
            h('strong', { text: String(next.target) }),
            ' puntos en ',
            h('strong', { text: String(next.throws) }),
            ' tiros',
          ),
          next.boss ? h('span', { className: 'next-card__rule', text: next.boss.rule }) : null,
        ),
      ),
      reroll,
      go,
    );
  }

  // ---------------------------------------------------------------- acciones

  private choose(offer: OfferDTO): void {
    if (this.busy) this.tweens.flush();
    if (offer.sold) return;
    if (!offer.affordable) {
      const card = this.cardOf(offer.id);
      if (card) this.refuse(card);
      return;
    }
    if (offer.placement !== 'none') {
      this.placing = this.placing?.id === offer.id ? null : offer;
      this.draw(false);
      if (this.placing) this.deps.sounds.swoosh();
      return;
    }
    this.purchase(offer);
  }

  private purchase(offer: OfferDTO, cell?: Cell): boolean {
    if (this.busy) this.tweens.flush();
    const before = this.dto;
    const card = this.cardOf(offer.id);
    const result = this.deps.actions.buy(offer.id, cell);
    if ('error' in result) {
      this.showError(result.error);
      this.deps.sounds.error();
      if (card) this.nope(card);
      return false;
    }
    this.placing = null;
    if (!before || !card) {
      this.render(result.dto);
      return true;
    }
    this.celebrate(offer, card, result.dto, cell);
    return true;
  }

  /** Compra por id con la misma animación que un clic (lo usa el gancho de pruebas). */
  purchaseById(offerId: string, cell?: Cell): boolean {
    if (this.busy) this.tweens.flush();
    const offer = this.dto?.offers.find((o) => o.id === offerId);
    if (!offer || offer.sold) return false;
    if (offer.placement !== 'none' && !cell) return false;
    return this.purchase(offer, cell);
  }

  /** Vuelve a sacar con la misma animación que un clic (lo usa el gancho de pruebas). */
  rerollNow(): void {
    this.reroll();
  }

  /**
   * La compra en cámara lenta: el cobre vuela del monedero a la carta, el sello cae, la carta suelta papelitos y
   * el objeto vuela a donde va. Al final se dibuja el estado nuevo.
   */
  private celebrate(offer: OfferDTO, card: HTMLElement, after: CantinaDTO, cell?: Cell): void {
    this.busy = true;
    const motion = this.deps.motion();
    card.classList.add('is-buying');
    card.querySelectorAll('button').forEach((b) => ((b as HTMLButtonElement).disabled = true));
    const walletAt = this.wallet
      ? centerOf(this.wallet.querySelector('.wallet__stack') ?? this.wallet)
      : { x: 0, y: 0 };
    const priceEl = card.querySelector('.offer-card__price') ?? card;
    const priceAt = centerOf(priceEl);
    const before = this.dto?.copper ?? after.copper + offer.price;
    const coins = Math.min(10, offer.price);
    const step = 0.075;
    for (let i = 0; i < coins; i++) {
      flyArc(
        this.tweens,
        this.layer,
        coinArt('copper', { glint: false, className: 'fly-coin-art' }),
        walletAt,
        priceAt,
        {
          duration: 0.34,
          delay: i * step,
          lift: 90 + i * 4,
          spin: 200,
          onArrive: () => {
            this.deps.sounds.coinDrop(i);
            replay(priceEl, 'bump');
            if (this.walletAmount) {
              this.walletAmount.textContent = String(Math.round(before - ((i + 1) / coins) * offer.price));
            }
          },
        },
      );
    }
    const paidAt = 0.34 + (coins - 1) * step + 0.06;
    this.tweens.after(paidAt, () => {
      card.classList.add('is-stamped');
      this.deps.sounds.stamp();
      this.deps.sounds.register();
      shakeElement(this.tweens, card, 10 * motion.shake, 0.3);
      if (motion.shake > 0) shakeElement(this.tweens, this.root, 4 * motion.shake, 0.2);
      burst(this.tweens, this.layer, centerOf(card), KIND_COLORS[offer.kind], motion.flashes ? 18 : 10);
    });
    this.tweens.after(paidAt + 0.3, () => {
      const art = card.querySelector('.offer-art');
      const from = art ? centerOf(art) : centerOf(card);
      const destination = this.destinationFor(offer, cell);
      const flying = (art?.cloneNode(true) as HTMLElement | undefined) ?? h('div');
      flying.classList.add('fly-item');
      this.deps.sounds.swoosh();
      flyArc(this.tweens, this.layer, flying, from, destination ? centerOf(destination) : walletAt, {
        duration: 0.5,
        lift: 140,
        scaleTo: 0.45,
        onArrive: () => {
          this.deps.sounds.buy();
          if (destination) {
            replay(destination, 'bump');
            burst(this.tweens, this.layer, centerOf(destination), ['#ffe14d', '#f4eee3'], 8, 60);
          }
        },
      });
    });
    this.tweens.after(paidAt + 0.95, () => {
      this.busy = false;
      this.dto = after;
      this.draw(false);
      this.say(this.nextLine(after.keeper.buy));
      const landed = this.destinationFor(offer, cell);
      if (landed) replay(landed, 'pop-in');
    });
  }

  private destinationFor(offer: OfferDTO, cell?: Cell): Element | null {
    if (cell) return this.root.querySelector(`.mini-cell[data-row="${cell.row}"][data-col="${cell.col}"]`);
    if (offer.art.kind === 'coin') {
      return (
        this.root.querySelector(`.stash__coin[data-coin="${offer.art.coinType}"]`) ??
        this.root.querySelector('.stash__bag')
      );
    }
    if (offer.art.kind === 'charm') {
      return (
        this.root.querySelector(`.charm-chip[data-charm="${offer.art.charmId}"]`) ??
        this.root.querySelector('.stash__charms')
      );
    }
    return null;
  }

  private reroll(): void {
    if (this.busy) this.tweens.flush();
    const dto = this.dto;
    if (!dto) return;
    if (!dto.reroll.affordable) {
      this.say(this.nextLine(dto.keeper.poor));
      this.deps.sounds.error();
      return;
    }
    const result = this.deps.actions.reroll();
    if ('error' in result) {
      this.showError(result.error);
      this.deps.sounds.error();
      return;
    }
    this.busy = true;
    const unsold = [...this.root.querySelectorAll<HTMLElement>('.offer-card:not(.is-sold)')];
    const button = this.root.querySelector('.btn--reroll');
    const walletAt = this.wallet ? centerOf(this.wallet) : { x: 0, y: 0 };
    if (button) {
      for (let i = 0; i < Math.min(6, dto.reroll.cost); i++) {
        flyArc(
          this.tweens,
          this.layer,
          coinArt('copper', { glint: false, className: 'fly-coin-art' }),
          walletAt,
          centerOf(button),
          {
            duration: 0.3,
            delay: i * 0.07,
            onArrive: () => this.deps.sounds.coinDrop(i),
          },
        );
      }
    }
    unsold.forEach((card, index) => {
      this.tweens.after(0.15 + index * 0.08, () => {
        card.classList.add('is-flipping-out');
        this.deps.sounds.deal();
      });
    });
    this.tweens.after(0.2 + unsold.length * 0.08 + 0.25, () => {
      this.busy = false;
      this.dto = result.dto;
      this.draw(false);
      this.root.querySelectorAll<HTMLElement>('.offer-card:not(.is-sold)').forEach((card, index) => {
        card.style.setProperty('--i', String(index));
        card.classList.add('is-flipping-in');
      });
      this.say(this.nextLine(result.dto.keeper.reroll));
    });
  }

  private refuse(card: HTMLElement): void {
    const dto = this.dto;
    if (!dto) return;
    this.deps.sounds.error();
    this.nope(card);
    if (this.wallet) replay(this.wallet, 'is-short');
    this.say(this.nextLine(dto.keeper.poor));
  }

  /** "No se puede": la carta tiembla un poco, o solo se marca si el jugador apagó las sacudidas. */
  private nope(card: HTMLElement): void {
    const shake = this.deps.motion().shake;
    if (shake > 0) shakeElement(this.tweens, card, 9 * Math.max(0.3, shake));
    replay(card, 'is-refused');
  }

  /**
   * La nota de la billetera. Sin carta: cuántas monedas hay y cuántos tiros da la mesa siguiente. Con una carta:
   * con cuántas monedas quedarías, en magenta si no alcanzan para todos los tiros de esa mesa.
   */
  private showWalletNote(offer: OfferDTO | null): void {
    const dto = this.dto;
    if (!dto) return;
    const throws = dto.next.throws;
    if (!offer) {
      this.walletNote.textContent = `${dto.bagTotal} en la bolsa · la próxima mesa da ${throws} tiros`;
      this.walletNote.classList.remove('is-warn');
      return;
    }
    const short = offer.coinsAfter < throws;
    this.walletNote.textContent = short
      ? `Te quedarían ${offer.coinsAfter}: alcanzan para ${offer.coinsAfter} de ${throws} tiros`
      : `Te quedarían ${offer.coinsAfter} monedas para lanzar`;
    this.walletNote.classList.toggle('is-warn', short);
  }

  private say(line: string): void {
    this.keeperText = line;
    if (!this.keeperLine) return;
    this.keeperLine.textContent = line;
    const bubble = this.keeperLine.parentElement;
    if (bubble) replay(bubble, 'is-talking');
  }

  private nextLine(lines: readonly string[]): string {
    this.lineIndex += 1;
    return lines[this.lineIndex % Math.max(1, lines.length)] ?? '';
  }

  private cardOf(offerId: string): HTMLElement | null {
    return this.root.querySelector<HTMLElement>(`.offer-card[data-offer="${offerId}"]`);
  }

  /** Para el tutorial: el dto actual. */
  get current(): CantinaDTO | null {
    return this.dto;
  }

  /** Recarga el texto de la cantinera con una línea dada (tutorial). */
  sayLine(line: string): void {
    this.say(line);
  }
}
