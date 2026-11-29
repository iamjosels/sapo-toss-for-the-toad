import type { Cosmetic, UnlockId } from '../../../domain/types';
import type { CosmeticItemDTO, CosmeticSlotDTO, CustomizeDTO, TextRun } from '../../dto/GameDTO';
import { cosmeticArt, lockArt } from '../art/iconArt';
import { button, chichaTitle, h, Overlay } from '../dom';

export interface CustomizeActions {
  /** Ponerse un objeto desbloqueado. */
  select(cosmetic: Cosmetic): void;
  /** Probarlo en la mesa sin elegirlo (al pasar el mouse); null vuelve a lo elegido. */
  preview(cosmetic: Cosmetic | null): void;
  /** Se probó un objeto recién ganado: deja de ser "Nuevo". */
  viewed(id: UnlockId): void;
  back(): void;
}

const keyOf = (cosmetic: Cosmetic): string => `${cosmetic.slot}:${cosmetic.item}`;

const runs = (parts: readonly TextRun[]): (HTMLElement | string)[] =>
  parts.map((part) => (part.strong ? h('strong', { text: part.text }) : part.text));

interface Card {
  item: CosmeticItemDTO;
  readonly slotTitle: string;
  readonly element: HTMLButtonElement;
}

/**
 * Tu mesa: el sapo, la mesa y la mira que se ganan jugando. Las tarjetas solo muestran el dibujo, el nombre y si está
 * en uso o cerrado; la ficha de abajo cuenta el resto del objeto que se señala. La mesa de verdad se corre a la
 * derecha: pasar el mouse prueba el objeto en vivo y hacer clic lo pone al instante, sin volver a dibujar la
 * pantalla.
 */
export class CustomizeScreen extends Overlay {
  private readonly slots: HTMLElement;
  private readonly ficha: HTMLElement;
  private readonly count: HTMLElement;
  private readonly cards = new Map<string, Card>();

  constructor(
    container: HTMLElement,
    private readonly actions: CustomizeActions,
  ) {
    super(container, 'screen--customize', 'customize');
    this.slots = h('div', { className: 'customize__slots' });
    this.ficha = h('div', { className: 'customize__ficha', attrs: { 'aria-live': 'polite' } });
    this.count = h('div', { className: 'customize__count' });
    this.fill(
      h(
        'div',
        { className: 'customize' },
        h(
          'header',
          { className: 'customize__head' },
          h('div', { className: 'customize__title' }, chichaTitle('Tu mesa', 'lg'), this.count),
          button('Volver', () => actions.back(), 'ghost'),
        ),
        this.slots,
        this.ficha,
      ),
    );
  }

  /** Arma la pantalla al entrar. Lo que pasa después (probar, elegir) se actualiza en su lugar. */
  render(dto: CustomizeDTO): void {
    this.cards.clear();
    const fill = h('span', { className: 'customize__count-fill' });
    fill.style.width = `${Math.round((dto.unlocked / Math.max(1, dto.total)) * 100)}%`;
    this.count.replaceChildren(
      h('strong', { text: String(dto.unlocked) }),
      h('span', { text: ` de ${dto.total} objetos` }),
      h('span', { className: 'customize__count-bar' }, fill),
    );
    this.slots.replaceChildren(...dto.slots.map((slot, i) => this.slot(slot, i)));
    this.hint();
  }

  /** Lo elegido ya está puesto: la tarjeta salta, se marca "En uso" y la ficha lo confirma. */
  wear(cosmetic: Cosmetic): void {
    for (const card of this.cards.values()) {
      if (card.item.cosmetic.slot !== cosmetic.slot) continue;
      const on = keyOf(card.item.cosmetic) === keyOf(cosmetic);
      card.item = { ...card.item, selected: on };
      card.element.classList.toggle('is-selected', on);
      card.element.classList.toggle('is-owned', !on && card.item.unlocked);
      card.element.setAttribute('aria-pressed', String(on));
      if (on) {
        card.element.classList.remove('is-picked');
        void card.element.offsetWidth;
        card.element.classList.add('is-picked');
        this.showFicha(card, true);
      }
    }
  }

  /** Señala un objeto desde afuera (al llegar desde su ficha en Desbloqueables): lo prueba y abre su ficha. */
  point(cosmetic: Cosmetic): void {
    this.cards.get(keyOf(cosmetic))?.element.focus({ preventScroll: true });
  }

  /** Estado de una tarjeta, para las pruebas. */
  state(): { key: string; locked: boolean; selected: boolean; fresh: boolean }[] {
    return [...this.cards.entries()].map(([key, card]) => ({
      key,
      locked: !card.item.unlocked,
      selected: card.item.selected,
      fresh: card.element.classList.contains('is-fresh'),
    }));
  }

  private slot(slot: CosmeticSlotDTO, index: number): HTMLElement {
    return h(
      'section',
      { className: `customize__slot customize__slot--${slot.slot}`, attrs: { 'data-slot': slot.slot } },
      h('h2', { className: 'customize__slot-title', text: slot.title }),
      h(
        'div',
        { className: 'customize__items', attrs: { role: 'group', 'aria-label': slot.title } },
        ...slot.items.map((item, i) => this.item(item, slot.title, index * 3 + i)),
      ),
    );
  }

  private item(item: CosmeticItemDTO, slotTitle: string, order: number): HTMLButtonElement {
    const { cosmetic } = item;
    const state = item.selected ? 'is-selected' : item.unlocked ? 'is-owned' : 'is-locked';
    const element = h(
      'button',
      {
        className: `cosmetic ${state}${item.fresh ? ' is-fresh' : ''}`,
        attrs: {
          type: 'button',
          'data-cosmetic': keyOf(cosmetic),
          'aria-pressed': String(item.selected),
          'aria-disabled': String(!item.unlocked),
        },
        onClick: () => this.pick(card),
      },
      h('span', { className: 'cosmetic__art' }, cosmeticArt(cosmetic, 'cosmetic__icon')),
      h('span', { className: 'cosmetic__name', text: item.name }),
      h('span', { className: 'cosmetic__on', text: 'En uso' }),
      item.unlocked ? null : h('span', { className: 'cosmetic__lock' }, lockArt('cosmetic__lock-icon')),
      item.fresh ? h('span', { className: 'cosmetic__new', text: 'Nuevo' }) : null,
    );
    const card: Card = { item, slotTitle, element };
    element.style.setProperty('--i', String(order));
    element.addEventListener('pointerenter', () => this.inspect(card));
    element.addEventListener('focus', () => this.inspect(card));
    element.addEventListener('pointerleave', () => this.actions.preview(null));
    element.addEventListener('blur', () => this.actions.preview(null));
    this.cards.set(keyOf(cosmetic), card);
    return element;
  }

  /** Señalar: se prueba en la mesa (si está ganado) y la ficha cuenta qué es. */
  private inspect(card: Card): void {
    if (card.item.unlocked) this.actions.preview(card.item.cosmetic);
    this.showFicha(card, false);
    this.seen(card);
  }

  private pick(card: Card): void {
    if (card.item.unlocked) {
      this.seen(card);
      if (!card.item.selected) this.actions.select(card.item.cosmetic);
      else this.showFicha(card, false);
      return;
    }
    // Bloqueado: la tarjeta tiembla y la ficha dice cómo se gana y cuánto falta.
    card.element.classList.remove('is-refused');
    void card.element.offsetWidth;
    card.element.classList.add('is-refused');
    this.showFicha(card, false);
  }

  private seen(card: Card): void {
    const id = card.item.unlockId;
    if (!card.item.fresh || !id) return;
    card.item = { ...card.item, fresh: false };
    card.element.classList.add('is-seen');
    this.actions.viewed(id);
  }

  /** La ficha del objeto señalado. `justWorn` la anima como confirmación. */
  private showFicha(card: Card, justWorn: boolean): void {
    const { item } = card;
    const status = item.selected ? 'En uso' : item.unlocked ? 'Clic para usar' : 'Bloqueado';
    const tone = item.selected ? 'on' : item.unlocked ? 'owned' : 'off';
    const body = item.unlocked
      ? [h('p', { className: 'ficha__text' }, ...runs(item.reward))]
      : [
          h('p', { className: 'ficha__text', text: item.how ?? '' }),
          item.progressLabel
            ? h(
                'div',
                { className: 'ficha__progress' },
                h(
                  'span',
                  { className: 'ficha__bar' },
                  h('span', {
                    className: 'ficha__bar-fill',
                    attrs: { style: `width: ${Math.round(item.progress * 100)}%` },
                  }),
                ),
                h('span', { className: 'ficha__progress-label', text: item.progressLabel }),
              )
            : null,
        ];
    this.ficha.replaceChildren(
      h(
        'div',
        {
          className: `ficha ficha--${tone}${justWorn ? ' is-worn' : ''}`,
          attrs: { 'data-ficha': keyOf(item.cosmetic) },
        },
        h('span', { className: 'ficha__art' }, cosmeticArt(item.cosmetic, 'ficha__icon')),
        h(
          'div',
          { className: 'ficha__body' },
          h(
            'div',
            { className: 'ficha__head' },
            h('span', { className: 'ficha__kicker', text: card.slotTitle }),
            h('span', { className: `ficha__status ficha__status--${tone}`, text: justWorn ? '¡Puesto!' : status }),
          ),
          h('strong', { className: 'ficha__name', text: item.name }),
          ...body,
        ),
      ),
    );
  }

  private hint(): void {
    this.ficha.replaceChildren(
      h(
        'p',
        { className: 'customize__hint' },
        h('strong', { text: 'Pasa el mouse' }),
        ' por un objeto para probarlo en la mesa; ',
        h('strong', { text: 'clic' }),
        ' para usarlo.',
      ),
    );
  }
}
