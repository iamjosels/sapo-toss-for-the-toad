import { JUICE } from '../../../config/juice';
import { Tweener } from '../../../shared/Tween';
import type { BagSlotDTO, HudDTO } from '../../dto/GameDTO';
import { countDuration } from '../../effects/juiceMath';
import type { FloatKind } from '../../effects/EffectsDirector';
import { coinArt } from '../art/coinArt';
import { bossArt, charmArt } from '../art/iconArt';
import { h } from '../dom';

/** HUD de la mesa en la capa nativa: puntaje y objetivo, multiplicador, bolsa, cábalas, avisos y barra de pulso. */
export class TableHud {
  readonly root: HTMLElement;
  private readonly tableLabel: HTMLElement;
  private readonly barrio: HTMLElement;
  private readonly boss: HTMLElement;
  private readonly throwsPips: HTMLElement;
  private readonly throwsCount: HTMLElement;
  private readonly throwsPanel: HTMLElement;
  private readonly selectedChip: HTMLElement;
  private readonly selectedName: HTMLElement;
  private readonly selectedText: HTMLElement;
  private readonly score: HTMLElement;
  private readonly target: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly multiplier: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly bag: HTMLElement;
  private readonly bagTotal: HTMLElement;
  private readonly charms: HTMLElement;
  private readonly banner: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly pulse: HTMLElement;
  private readonly pulseMarker: HTMLElement;
  private readonly floats: HTMLElement;
  private readonly toast: HTMLElement;
  private readonly bagPanel: HTMLElement;
  private readonly tweens = new Tweener();
  private toastTimer = 0;
  private lastScore = -1;
  private shownScore = 0;
  private scoreTween = 0;
  private lastMultiplier = '';
  private lastThrows = -1;
  private lastBoss = '';
  private lastCoin = '';
  /** Se llama en cada paso de la cuenta del puntaje (para el sonido que sube de tono). */
  onScoreTick: (step: number) => void = () => undefined;

  constructor(container: HTMLElement) {
    this.tableLabel = h('div', { className: 'hud__table' });
    this.barrio = h('div', { className: 'hud__barrio' });
    this.boss = h('div', { className: 'hud__boss', attrs: { hidden: '' } });
    this.throwsPips = h('div', { className: 'hud__pips' });
    this.throwsCount = h('span', { className: 'hud__throws-count' });
    this.throwsPanel = h(
      'div',
      { className: 'hud__throws', attrs: { 'data-anchor': 'throws' } },
      h('span', { className: 'hud__caption', text: 'Tiros' }),
      this.throwsPips,
      this.throwsCount,
    );
    this.selectedChip = h('span', { className: 'hud__coin-art' });
    this.selectedName = h('div', { className: 'hud__coin-name' });
    this.selectedText = h('div', { className: 'hud__coin-text' });
    this.score = h('span', { className: 'hud__score' });
    this.target = h('span', { className: 'hud__target' });
    this.progress = h('div', { className: 'hud__progress-fill' });
    this.multiplier = h('div', { className: 'hud__mult' });
    this.tip = h('div', { className: 'hud__tip' });
    this.bag = h('div', { className: 'hud__bag-slots' });
    this.bagTotal = h('div', { className: 'hud__bag-total' });
    this.charms = h('div', { className: 'hud__charms' });
    this.banner = h('div', { className: 'hud__banner', attrs: { role: 'status', hidden: '' } });
    this.hint = h('div', { className: 'hud__hint', attrs: { hidden: '' } });
    this.pulseMarker = h('div', { className: 'pulse__marker' });
    this.pulse = h(
      'div',
      { className: 'pulse', attrs: { 'aria-hidden': 'true', 'data-anchor': 'pulse' } },
      h('div', { className: 'pulse__track' }, h('div', { className: 'pulse__center' }), this.pulseMarker),
      h('div', { className: 'pulse__label', text: 'Suelta en el centro' }),
    );
    this.floats = h('div', { className: 'hud__floats', attrs: { 'aria-hidden': 'true' } });
    this.toast = h('div', { className: 'toast', attrs: { role: 'alert', hidden: '' } });

    this.bagPanel = h(
      'div',
      { className: 'hud__panel hud__panel--bag', attrs: { 'data-anchor': 'bag' } },
      h('div', { className: 'hud__caption', text: 'Bolsa' }),
      h('div', { className: 'hud__bag' }, this.bag, this.bagTotal),
      h('div', { className: 'hud__keys', text: 'Q / E o Tab: cambiar de ficha' }),
    );
    this.root = h(
      'div',
      { className: 'hud', attrs: { 'data-screen': 'table', hidden: '' } },
      h(
        'div',
        { className: 'hud__panel hud__panel--score', attrs: { 'data-anchor': 'score' } },
        h('div', { className: 'hud__caption hud__caption--cyan', text: 'Puntos / objetivo' }),
        h('div', { className: 'hud__score-row' }, this.score, this.target),
        h('div', { className: 'hud__progress' }, this.progress),
        this.throwsPanel,
      ),
      h(
        'div',
        { className: 'hud__panel hud__panel--mult', attrs: { 'data-anchor': 'multiplier' } },
        this.multiplier,
        this.tip,
      ),
      h('div', { className: 'hud__panel hud__panel--table' }, this.tableLabel, this.barrio, this.boss),
      this.bagPanel,
      h(
        'div',
        { className: 'hud__corner' },
        this.charms,
        h(
          'div',
          { className: 'hud__panel hud__panel--coin' },
          this.selectedChip,
          h('div', {}, this.selectedName, this.selectedText),
        ),
      ),
      this.banner,
      this.hint,
      this.pulse,
      this.floats,
      this.toast,
    );
    container.appendChild(this.root);
  }

  show(): void {
    this.root.hidden = false;
  }

  hide(): void {
    this.root.hidden = true;
  }

  update(dto: HudDTO): void {
    this.tableLabel.textContent = `${dto.tableKind} · ${dto.tableLabel}`;
    this.barrio.textContent = dto.barrio;
    this.boss.hidden = dto.boss === null;
    const bossKey = dto.boss ? `${dto.boss.id}` : '';
    if (bossKey !== this.lastBoss) {
      this.lastBoss = bossKey;
      this.boss.replaceChildren(
        ...(dto.boss
          ? [
              bossArt(dto.boss.id, 'hud__boss-art'),
              h('div', {}, h('strong', { text: dto.boss.name }), h('span', { text: dto.boss.rule })),
            ]
          : []),
      );
    }
    this.updateThrows(dto.throwsLeft, dto.throwsAllowed);
    if (this.lastCoin !== dto.selected.type) {
      this.lastCoin = dto.selected.type;
      this.selectedChip.replaceChildren(coinArt(dto.selected.type, { className: 'hud__coin-svg' }));
    }
    this.selectedName.textContent = dto.selected.name;
    this.selectedText.textContent = dto.selected.description;
    if (dto.score !== this.lastScore) {
      if (this.lastScore >= 0 && dto.score > this.lastScore) this.countTo(dto.score);
      else this.setScore(dto.score);
      this.lastScore = dto.score;
    }
    this.target.textContent = `/ ${dto.target}`;
    this.progress.style.width = `${(dto.progress * 100).toFixed(1)}%`;
    if (dto.multiplier !== this.lastMultiplier) {
      this.multiplier.textContent = dto.multiplier;
      if (this.lastMultiplier) this.bump(this.multiplier);
      this.lastMultiplier = dto.multiplier;
    }
    this.multiplier.classList.toggle('is-hot', dto.multiplierHot);
    this.tip.textContent = dto.tip;
    this.bag.replaceChildren(...dto.bag.map((slot) => this.slot(slot)));
    this.bagTotal.textContent = `${dto.bagTotal}`;
    this.charms.replaceChildren(
      ...dto.charms.map((charm) =>
        h(
          'div',
          { className: 'charm', attrs: { title: `${charm.trigger}: ${charm.description}`, 'data-charm': charm.id } },
          charmArt(charm.id, 'charm__icon'),
          charm.name,
        ),
      ),
    );
    // El HUD solo maneja el aviso del jefe; los demás carteles los pone el director de efectos.
    if (dto.bossWarning) this.setBanner(dto.bossWarning, 'boss');
    else if (this.banner.dataset.kind === 'boss') this.setBanner(null);
  }

  setPulse(value: number | null): void {
    this.pulse.classList.toggle('is-active', value !== null);
    if (value !== null) this.pulseMarker.style.left = `${((value + 1) / 2) * 100}%`;
  }

  setHint(text: string | null): void {
    this.hint.hidden = text === null;
    if (text !== null) this.hint.textContent = text;
  }

  setBanner(text: string | null, kind: 'warning' | 'sapo' | 'info' | 'poster' | 'boss' = 'info'): void {
    this.banner.hidden = text === null;
    if (text === null) {
      delete this.banner.dataset.kind;
      return;
    }
    this.banner.textContent = text;
    this.banner.dataset.kind = kind;
  }

  /** Avanza la cuenta del puntaje. Llamar en cada cuadro. */
  tick(dt: number): void {
    this.tweens.update(dt);
  }

  /** Texto flotante en una posición de pantalla (puntos, propina, "¡SAPO!"). */
  float(text: string, x: number, y: number, kind: FloatKind, color?: string): void {
    const element = h('div', { className: `float float--${kind}`, text });
    element.style.left = `${x}px`;
    element.style.top = `${y}px`;
    if (color) element.style.color = color;
    this.floats.appendChild(element);
    // Se borra al terminar su animación: así sigue el reloj de la animación y no el del sistema.
    element.addEventListener('animationend', () => element.remove(), { once: true });
  }

  /** Monedas pequeñas que vuelan de la mesa a la bolsa (propina). */
  flyCoins(count: number, from: { x: number; y: number }): void {
    const target = this.bagPanel.getBoundingClientRect();
    const to = { x: target.left + target.width / 2, y: target.top + target.height / 2 };
    for (let i = 0; i < Math.min(count, 6); i++) {
      const coin = h('div', { className: 'fly-coin' }, coinArt('copper', { glint: false, className: 'fly-coin__art' }));
      coin.style.left = `${from.x + (i - count / 2) * 10}px`;
      coin.style.top = `${from.y}px`;
      this.floats.appendChild(coin);
      const delay = i * 0.07;
      this.tweens.tween({
        from: 0,
        to: 1,
        duration: JUICE.tipFlight,
        delay,
        easing: 'inOutQuad',
        onUpdate: (t) => {
          const x = from.x + (to.x - from.x) * t;
          const y = from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * 90;
          coin.style.left = `${x}px`;
          coin.style.top = `${y}px`;
        },
        onComplete: () => {
          coin.remove();
          this.bump(this.bagTotal);
        },
      });
    }
  }

  flashPulse(): void {
    this.pulse.classList.remove('is-released');
    void this.pulse.offsetWidth;
    this.pulse.classList.add('is-released');
  }

  bumpMultiplier(): void {
    this.bump(this.multiplier);
  }

  showError(message: string): void {
    this.toast.textContent = message;
    this.toast.hidden = false;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toast.hidden = true;
    }, 2200);
  }

  resetCounters(): void {
    this.lastScore = -1;
    this.lastMultiplier = '';
    this.lastThrows = -1;
    this.tweens.cancel(this.scoreTween);
  }

  /** Bolitas de tiros: las gastadas se apagan; con dos o menos, el panel avisa en rojo. */
  private updateThrows(left: number, allowed: number): void {
    if (left === this.lastThrows && this.throwsPips.childElementCount === allowed) return;
    const spent = this.lastThrows > left;
    this.lastThrows = left;
    this.throwsPips.replaceChildren(
      ...Array.from({ length: allowed }, (_, i) => h('span', { className: `hud__pip${i < left ? ' is-on' : ''}` })),
    );
    this.throwsCount.textContent = `${left}/${allowed}`;
    this.throwsPanel.classList.toggle('is-low', left <= 2);
    if (spent) this.bump(this.throwsPanel);
  }

  private setScore(value: number): void {
    this.shownScore = value;
    this.score.textContent = String(value);
  }

  /** Cuenta del puntaje de 0.4 a 0.8 s con ticks que suben de tono. */
  private countTo(value: number): void {
    this.tweens.cancel(this.scoreTween);
    const start = this.shownScore;
    let lastStep = -1;
    this.scoreTween = this.tweens.tween({
      from: start,
      to: value,
      duration: countDuration(value - start),
      easing: 'outCubic',
      onUpdate: (current, progress) => {
        this.shownScore = Math.round(current);
        this.score.textContent = String(this.shownScore);
        const step = Math.floor(progress * 10);
        if (step !== lastStep) {
          lastStep = step;
          this.onScoreTick(step);
        }
      },
      onComplete: () => this.bump(this.score),
    });
  }

  private slot(slot: BagSlotDTO): HTMLElement {
    const coin = coinArt(slot.type, { glint: false, className: 'bag-slot__coin' });
    return h(
      'div',
      {
        className: `bag-slot${slot.selected ? ' is-selected' : ''}`,
        attrs: { title: slot.name, 'data-coin': slot.type },
      },
      coin,
      h('span', { className: 'bag-slot__count', text: `×${slot.count}` }),
    );
  }

  private bump(element: HTMLElement): void {
    element.classList.remove('bump');
    void element.offsetWidth;
    element.classList.add('bump');
  }
}
