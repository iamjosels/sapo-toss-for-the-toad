import type { UnlockId } from '../../../domain/types';
import type { TextRun, UnlockActionDTO, UnlockEntryDTO, UnlockGroupDTO, UnlocksScreenDTO } from '../../dto/GameDTO';
import { lockArt, unlockPicture } from '../art/iconArt';
import { button, chichaTitle, h, Overlay } from '../dom';

export interface UnlocksActions {
  /** Se abrió la ficha de un desbloqueable: deja de ser "Nuevo". */
  viewed(id: UnlockId): void;
  /** El botón de la ficha: jugar la Noche brava o probar el objeto en Tu mesa. */
  act(action: UnlockActionDTO): void;
  back(): void;
}

const runs = (parts: readonly TextRun[]): (HTMLElement | string)[] =>
  parts.map((part) => (part.strong ? h('strong', { text: part.text }) : part.text));

const bar = (progress: number, className: string): HTMLElement => {
  const fill = h('span', { className: `${className}-fill` });
  fill.style.width = `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`;
  return h('span', { className }, fill);
};

/**
 * Desbloqueables: la vitrina de lo que se gana jugando. Las tarjetas dicen lo justo (dibujo, nombre y estado) y la
 * ficha de la derecha, al entrar a una, cuenta el resto: cómo se gana, cuánto falta, qué da y por qué existe. Elegir
 * otra tarjeta solo cambia la ficha; la cuadrícula no se vuelve a dibujar.
 */
export class UnlocksScreen extends Overlay {
  private readonly groups: HTMLElement;
  private readonly detail: HTMLElement;
  private readonly count: HTMLElement;
  private readonly tiles = new Map<UnlockId, HTMLButtonElement>();
  private entries = new Map<UnlockId, UnlockEntryDTO>();
  private order: UnlockId[] = [];
  private selected: UnlockId | null = null;

  constructor(
    container: HTMLElement,
    private readonly actions: UnlocksActions,
  ) {
    super(container, 'screen--unlocks', 'unlocks');
    this.groups = h('div', { className: 'unlocks__groups' });
    this.detail = h('aside', { className: 'unlock-detail', attrs: { 'aria-live': 'polite' } });
    this.count = h('div', { className: 'unlocks__count' });
    this.fill(
      h(
        'div',
        { className: 'unlocks' },
        h(
          'header',
          { className: 'unlocks__head' },
          h('div', { className: 'unlocks__title' }, chichaTitle('Desbloqueables', 'lg'), this.count),
          button('Volver', () => actions.back(), 'ghost'),
        ),
        h('div', { className: 'unlocks__body' }, this.groups, this.detail),
      ),
    );
    this.groups.addEventListener('keydown', (event) => this.navigate(event));
  }

  /** Arma la vitrina y abre la ficha pedida, la primera nueva o la primera de todas. */
  render(dto: UnlocksScreenDTO, focus: UnlockId | null = null): void {
    this.tiles.clear();
    this.entries = new Map(dto.groups.flatMap((group) => group.entries.map((entry) => [entry.id, entry] as const)));
    this.order = dto.groups.flatMap((group) => group.entries.map((entry) => entry.id));
    const fresh = h('span', { className: 'unlocks__fresh', text: dto.fresh === 1 ? '1 nuevo' : `${dto.fresh} nuevos` });
    fresh.hidden = dto.fresh === 0;
    this.count.replaceChildren(
      h('strong', { text: String(dto.unlocked) }),
      h('span', { text: ` de ${dto.total}` }),
      bar(dto.unlocked / Math.max(1, dto.total), 'unlocks__count-bar'),
      fresh,
    );
    let order = 0;
    this.groups.replaceChildren(
      ...dto.groups.map((group) => {
        const section = this.group(group, order);
        order += group.entries.length;
        return section;
      }),
    );
    const all = [...this.entries.values()];
    const first = focus ?? all.find((entry) => entry.fresh)?.id ?? all[0]?.id ?? null;
    this.selected = null;
    if (first) this.select(first, focus !== null);
  }

  /** La ficha abierta, para las pruebas. */
  get current(): UnlockId | null {
    return this.selected;
  }

  private group(group: UnlockGroupDTO, order: number): HTMLElement {
    const grid = h('div', { className: 'unlocks__grid', attrs: { role: 'group', 'aria-label': group.title } });
    grid.style.setProperty('--cols', String(group.columns));
    group.entries.forEach((entry, i) => grid.append(this.tile(entry, order + i)));
    return h(
      'section',
      { className: `unlocks__group unlocks__group--${group.id}`, attrs: { 'data-group': group.id } },
      h(
        'header',
        { className: 'unlocks__group-head' },
        h('h2', { text: group.title }),
        h('span', { text: group.caption }),
      ),
      grid,
    );
  }

  private tile(entry: UnlockEntryDTO, order: number): HTMLButtonElement {
    const state = entry.unlocked
      ? h('span', { className: 'unlock-tile__check', attrs: { 'aria-hidden': 'true' } })
      : entry.progressShort
        ? h(
            'span',
            { className: 'unlock-tile__progress' },
            bar(entry.progress, 'unlock-tile__bar'),
            h('span', { className: 'unlock-tile__count', text: entry.progressShort }),
          )
        : null;
    const tile = h(
      'button',
      {
        className: `unlock-tile ${entry.unlocked ? 'is-unlocked' : 'is-locked'}${entry.fresh ? ' is-fresh' : ''}`,
        attrs: {
          type: 'button',
          'data-unlock': entry.id,
          'aria-pressed': 'false',
          'aria-label': `${entry.title}. ${entry.unlocked ? 'Desbloqueado' : `Bloqueado. ${entry.progressLabel}`}`,
        },
        onClick: () => this.select(entry.id, true),
      },
      h('span', { className: 'unlock-tile__art' }, unlockPicture(entry.art, 'unlock-tile__icon')),
      h('span', { className: 'unlock-tile__name', text: entry.title }),
      state,
      entry.unlocked ? null : h('span', { className: 'unlock-tile__lock' }, lockArt('unlock-tile__lock-icon')),
      entry.fresh ? h('span', { className: 'unlock-tile__new', text: 'Nuevo' }) : null,
    );
    tile.style.setProperty('--i', String(order));
    tile.addEventListener('focus', () => {
      if (this.selected !== entry.id) this.select(entry.id, true);
    });
    this.tiles.set(entry.id, tile);
    return tile;
  }

  /** Abre la ficha de un desbloqueable. Si la abrió el jugador y era nuevo, deja de serlo. */
  private select(id: UnlockId, byUser: boolean): void {
    const entry = this.entries.get(id);
    if (!entry || this.selected === id) return;
    const previous = this.selected ? this.tiles.get(this.selected) : null;
    previous?.classList.remove('is-selected');
    previous?.setAttribute('aria-pressed', 'false');
    const tile = this.tiles.get(id);
    tile?.classList.add('is-selected');
    tile?.setAttribute('aria-pressed', 'true');
    this.selected = id;
    this.detail.replaceChildren(this.card(entry));
    if (byUser && entry.fresh) {
      this.entries.set(id, { ...entry, fresh: false });
      tile?.classList.add('is-seen');
      this.actions.viewed(id);
    }
  }

  private card(entry: UnlockEntryDTO): HTMLElement {
    const how = entry.unlocked
      ? h(
          'section',
          { className: 'unlock-detail__block' },
          h('h3', { text: 'Cómo lo ganaste' }),
          h('p', { text: entry.how }),
        )
      : h(
          'section',
          { className: 'unlock-detail__block' },
          h('h3', { text: 'Cómo se gana' }),
          h('p', { text: entry.how }),
          h(
            'div',
            { className: 'unlock-detail__progress' },
            bar(entry.progress, 'unlock-detail__bar'),
            h('span', { className: 'unlock-detail__progress-label', text: entry.progressLabel }),
          ),
        );
    const action = entry.action;
    return h(
      'div',
      {
        className: `unlock-detail__inner ${entry.unlocked ? 'is-unlocked' : 'is-locked'}`,
        attrs: { 'data-detail': entry.id },
      },
      h('span', { className: 'unlock-detail__kicker', text: entry.category }),
      h(
        'div',
        { className: 'unlock-detail__art' },
        unlockPicture(entry.art, 'unlock-detail__icon'),
        entry.unlocked ? null : h('span', { className: 'unlock-detail__lock' }, lockArt('unlock-detail__lock-icon')),
      ),
      h('h2', { className: 'unlock-detail__name', text: entry.title }),
      h('span', {
        className: `unlock-detail__status ${entry.unlocked ? 'is-on' : 'is-off'}`,
        text: entry.unlocked ? 'Desbloqueado' : 'Bloqueado',
      }),
      how,
      h(
        'section',
        { className: 'unlock-detail__block' },
        h('h3', { text: 'Qué te da' }),
        h('p', {}, ...runs(entry.reward)),
      ),
      h(
        'p',
        { className: 'unlock-detail__why' },
        h('span', { className: 'unlock-detail__why-label', text: 'Nota de diseño' }),
        entry.why,
      ),
      action
        ? button(action.label, () => this.actions.act(action), action.kind === 'brava' ? 'brava' : 'primary')
        : null,
    );
  }

  /** Flechas: izquierda y derecha recorren la vitrina; arriba y abajo saltan de fila dentro del grupo. */
  private navigate(event: KeyboardEvent): void {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
    if (!keys.includes(event.key) || !this.selected) return;
    event.preventDefault();
    const index = this.order.indexOf(this.selected);
    const tile = this.tiles.get(this.selected);
    const cols = Number(tile?.parentElement?.style.getPropertyValue('--cols') || 1);
    const step =
      event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' ? -cols : cols;
    const next = this.order[Math.max(0, Math.min(this.order.length - 1, index + step))];
    if (next) this.tiles.get(next)?.focus();
  }
}
