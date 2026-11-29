import { Tweener } from '../../../shared/Tween';
import type { RouteStopDTO, RunSummaryDTO, UnlockCardDTO } from '../../dto/GameDTO';
import { coinArt } from '../art/coinArt';
import { bossArt, unlockPicture } from '../art/iconArt';
import { button, chichaTitle, h, Overlay, stripes } from '../dom';
import { burst, centerOf, countUp, replay } from '../fx';
import type { MotionSettings, UiSounds } from '../UiSounds';

export interface SummaryActions {
  playAgain(): void;
  title(): void;
}

const MEDAL_GLYPH: Record<string, string> = {
  sharpshooter: '◎',
  toadKing: '♛',
  chain: '×8',
  comeback: '↺',
  cleanTable: '✓',
  fullBag: '◉',
  shopper: '⌂',
  cerrojoBroken: '⚿',
};

/**
 * El final de la noche, como el resumen de partida de Hades o el conteo de Forza: el título golpea, el puntaje
 * total sube, las estadísticas se cuentan una por una, la ruta por los tres barrios se recorre mesa por mesa y
 * las medallas caen como sellos. Termina con el rango y el récord. Un clic salta al final.
 */
export class SummaryScreen extends Overlay {
  private readonly tweens = new Tweener();
  private readonly layer: HTMLElement;
  private finished = false;

  constructor(
    container: HTMLElement,
    private readonly actions: SummaryActions,
    private readonly sounds: UiSounds,
    private readonly motion: () => MotionSettings,
  ) {
    super(container, 'screen--summary', 'summary');
    this.layer = h('div', { className: 'fx-layer', attrs: { 'aria-hidden': 'true' } });
    this.root.addEventListener('pointerdown', (event) => {
      if (this.finished || (event.target as HTMLElement).closest('button')) return;
      this.tweens.flush();
    });
  }

  get done(): boolean {
    return this.finished;
  }

  tick(dt: number): void {
    this.tweens.update(dt);
  }

  skip(): void {
    this.tweens.flush();
  }

  override hide(): void {
    this.tweens.flush();
    super.hide();
  }

  render(dto: RunSummaryDTO): void {
    this.tweens.clear();
    this.finished = false;
    this.root.dataset.screen = dto.won ? 'victory' : 'defeat';
    this.root.classList.toggle('is-won', dto.won);
    const total = h('span', { className: 'summary__total-value', text: '0' });
    const stats = dto.stats.map((stat) => {
      const value = h('span', { className: 'summary__stat-value', text: '0' });
      const row = h(
        'div',
        { className: 'summary__stat is-pending' },
        h('span', { className: 'summary__stat-label', text: stat.label }),
        h('span', { className: 'summary__stat-number' }, value, stat.suffix ? h('small', { text: stat.suffix }) : null),
      );
      return { row, value, stat };
    });
    const stops = dto.route.map((stop) => this.stop(stop));
    const medals = dto.medals.map((medal) =>
      h(
        'div',
        { className: 'medal is-pending', attrs: { 'data-medal': medal.id, title: medal.description } },
        h('span', { className: 'medal__glyph', text: MEDAL_GLYPH[medal.id] ?? '★' }),
        h('span', { className: 'medal__name', text: medal.name }),
        h('span', { className: 'medal__text', text: medal.description }),
      ),
    );
    const rank = h(
      'div',
      { className: 'summary__rank is-pending' },
      h('span', { className: 'summary__rank-label', text: 'Rango de la noche' }),
      h('strong', { text: dto.rank }),
    );
    const record = h(
      'div',
      { className: `summary__record is-pending${dto.record.isNewBest ? ' is-new' : ''}` },
      dto.record.isNewBest
        ? h('strong', { text: '¡NUEVO RÉCORD!' })
        : h('span', { text: `Tu récord: ${dto.record.best}` }),
      dto.record.isNewBest && dto.record.previous > 0 ? h('span', { text: `Antes: ${dto.record.previous}` }) : null,
    );
    const actions = h(
      'div',
      { className: 'summary__actions is-pending' },
      button('Jugar otra vez', () => this.actions.playAgain()),
      button('Volver al título', () => this.actions.title(), 'ghost'),
    );
    const titleBlock = h(
      'div',
      { className: 'summary__head' },
      stripes(),
      dto.stakesLabel ? h('span', { className: 'summary__stakes', text: dto.stakesLabel }) : null,
      chichaTitle(dto.title, 'lg'),
      h('p', { className: 'summary__subtitle', text: dto.subtitle }),
    );
    this.fill(
      h(
        'div',
        { className: 'summary' },
        titleBlock,
        h(
          'div',
          { className: 'summary__grid' },
          h(
            'div',
            { className: 'summary__left' },
            h(
              'div',
              { className: 'summary__total' },
              coinArt('copper', { className: 'summary__total-coin' }),
              h('div', {}, h('span', { className: 'summary__total-label', text: 'Puntos de la noche' }), total),
            ),
            h('div', { className: 'summary__stats' }, ...stats.map((s) => s.row)),
            rank,
            record,
          ),
          h(
            'div',
            { className: 'summary__right' },
            h('h3', { text: 'La ruta de la noche' }),
            h('div', { className: 'route' }, ...stops.map((s) => s.element)),
            h('h3', { text: dto.medals.length > 0 ? 'Medallas' : 'Medallas: ninguna esta vez' }),
            h('div', { className: 'medals' }, ...medals),
            dto.advice ? h('p', { className: 'summary__advice', text: dto.advice }) : null,
          ),
        ),
        h(
          'div',
          { className: 'summary__foot' },
          actions,
          h('span', { className: 'summary__seed', text: `Semilla ${dto.seed}` }),
        ),
      ),
      this.layer,
    );

    const motion = this.motion();
    let t = 0.2;
    this.tweens.after(t, () => {
      replay(titleBlock, 'stamp-in');
      if (dto.won) {
        this.sounds.fanfare();
        burst(
          this.tweens,
          this.layer,
          centerOf(titleBlock),
          ['#ffe14d', '#ff2e88', '#19d3c5', '#ff8a1f'],
          motion.flashes ? 28 : 12,
          260,
        );
      } else {
        this.sounds.stamp();
      }
    });
    t += 0.45;
    const totalTime = Math.min(1.6, 0.6 + dto.totalScore / 20000);
    countUp(this.tweens, total, 0, dto.totalScore, totalTime, { delay: t, onTick: (s) => this.sounds.tick(s) });
    t += totalTime + 0.1;
    this.tweens.after(t, () => replay(total, 'bump'));
    for (const { row, value, stat } of stats) {
      t += 0.14;
      this.tweens.after(t, () => {
        row.classList.remove('is-pending');
        countUp(this.tweens, value, 0, stat.value, 0.3, { onTick: (s) => s % 4 === 0 && this.sounds.tick(s) });
      });
    }
    t += 0.3;
    for (const { element, stop } of stops) {
      this.tweens.after(t, () => {
        element.classList.remove('is-pending');
        if (stop.state === 'cleared') this.sounds.coinDrop(stop.number);
        if (stop.state === 'lost') this.sounds.stamp();
      });
      t += stop.state === 'unplayed' ? 0.04 : 0.12;
    }
    t += 0.2;
    medals.forEach((medal, index) => {
      this.tweens.after(t + index * 0.28, () => {
        medal.classList.remove('is-pending');
        replay(medal, 'stamp-in');
        this.sounds.stamp();
        burst(this.tweens, this.layer, centerOf(medal), ['#ffe14d', '#ff2e88'], 8, 70);
      });
    });
    t += medals.length * 0.28 + 0.2;
    this.tweens.after(t, () => {
      rank.classList.remove('is-pending');
      replay(rank, 'stamp-in');
      this.sounds.register();
    });
    t += 0.35;
    this.tweens.after(t, () => {
      record.classList.remove('is-pending');
      if (dto.record.isNewBest) {
        replay(record, 'stamp-in');
        this.sounds.fanfare();
        burst(this.tweens, this.layer, centerOf(record), ['#ffe14d', '#f4eee3'], motion.flashes ? 18 : 8, 120);
      }
    });
    t += 0.3;
    this.tweens.after(t, () => {
      const finish = () => {
        actions.classList.remove('is-pending');
        this.finished = true;
        actions.querySelector('button')?.focus({ preventScroll: true });
      };
      // Lo desbloqueado se anuncia al final, encima del resumen, como los desbloqueos de Balatro.
      if (dto.unlocked.length > 0) this.announce(dto.unlocked, finish);
      else finish();
    });
  }

  /** Ventana de "¡Desbloqueaste!" con una carta por cada cosa nueva. */
  private announce(cards: readonly UnlockCardDTO[], done: () => void): void {
    const pop = h(
      'div',
      { className: 'unlock-pop', attrs: { role: 'dialog', 'aria-label': 'Desbloqueaste' } },
      h(
        'div',
        { className: 'unlock-pop__panel' },
        stripes(),
        chichaTitle('¡Desbloqueaste!', 'md'),
        h(
          'div',
          { className: 'unlock-pop__cards' },
          ...cards.map((card, index) => {
            const element = h(
              'article',
              { className: 'unlock-card', attrs: { 'data-unlock': card.id } },
              h('div', { className: 'unlock-card__art' }, unlockPicture(card.art, 'unlock-card__icon')),
              h('h3', { text: card.title }),
              h('p', {}, ...card.reward.map((part) => (part.strong ? h('strong', { text: part.text }) : part.text))),
            );
            element.style.setProperty('--i', String(index));
            return element;
          }),
        ),
        button('¡Bacán!', () => {
          pop.remove();
          done();
        }),
      ),
    );
    this.root.appendChild(pop);
    this.sounds.fanfare();
    burst(
      this.tweens,
      this.layer,
      centerOf(pop),
      ['#ffe14d', '#ff2e88', '#19d3c5'],
      this.motion().flashes ? 24 : 10,
      220,
    );
    pop.querySelector('button')?.focus({ preventScroll: true });
  }

  private stop(stop: RouteStopDTO): { element: HTMLElement; stop: RouteStopDTO } {
    const element = h(
      'div',
      {
        className: `route__stop route__stop--${stop.state}${stop.bossId ? ' route__stop--boss' : ''} is-pending`,
        attrs: { 'data-table': String(stop.number), title: `${stop.barrioName} · ${stop.kind}` },
      },
      stop.bossId
        ? bossArt(stop.bossId, 'route__boss')
        : h('span', { className: 'route__number', text: String(stop.number) }),
      h('span', { className: 'route__barrio', text: stop.barrioName }),
      h('span', { className: 'route__kind', text: stop.kind }),
      h(
        'span',
        { className: 'route__score' },
        stop.score === null ? '—' : String(stop.score),
        h('small', { text: `de ${stop.target}` }),
      ),
      h('span', {
        className: 'route__state',
        text: stop.state === 'cleared' ? '✓' : stop.state === 'lost' ? '✕' : '',
      }),
    );
    return { element, stop };
  }
}
