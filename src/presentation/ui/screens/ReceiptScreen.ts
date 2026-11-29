import { Tweener } from '../../../shared/Tween';
import type { ReceiptDTO } from '../../dto/GameDTO';
import { coinArt } from '../art/coinArt';
import { button, chichaTitle, h, Overlay } from '../dom';
import { burst, centerOf, countUp, flyArc, replay } from '../fx';
import type { MotionSettings, UiSounds } from '../UiSounds';

/**
 * La cuenta de la mesa: una boleta de cantina que se imprime línea por línea. Primero el puntaje frente al
 * objetivo (la barra se pasa de la meta), después lo que pasó en la mesa y al final el pago en cobre, con cada
 * moneda volando a la bolsa. Un clic en cualquier parte salta al final.
 */
export class ReceiptScreen extends Overlay {
  private readonly tweens = new Tweener();
  private readonly layer: HTMLElement;
  private continueButton: HTMLButtonElement | null = null;
  private finished = false;

  constructor(
    container: HTMLElement,
    private readonly onContinue: () => void,
    private readonly sounds: UiSounds,
    private readonly motion: () => MotionSettings,
  ) {
    super(container, 'screen--result', 'tableResult');
    this.layer = h('div', { className: 'fx-layer', attrs: { 'aria-hidden': 'true' } });
    this.root.addEventListener('pointerdown', (event) => {
      if (this.finished) return;
      if ((event.target as HTMLElement).closest('button')) return;
      this.skip();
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

  render(dto: ReceiptDTO): void {
    this.tweens.clear();
    this.finished = false;
    const score = h('span', { className: 'receipt__score', text: '0' });
    const fill = h('div', { className: 'receipt__bar-fill' });
    const over = h('div', { className: 'receipt__bar-over', attrs: { hidden: '' } });
    const overflow = h('span', { className: 'receipt__overflow', attrs: { hidden: '' } });
    const statRows = dto.stats.map((line) =>
      h(
        'div',
        { className: `receipt__row is-pending${line.emphasis ? ` receipt__row--${line.emphasis}` : ''}` },
        h('span', { className: 'receipt__label', text: line.label }),
        h('span', { className: 'receipt__detail', text: line.detail }),
        h('span', { className: 'receipt__dots', attrs: { 'aria-hidden': 'true' } }),
        h('span', { className: 'receipt__value', text: line.value }),
      ),
    );
    const payRows = dto.payout.map((line) => {
      const amount = h('span', { className: 'receipt__value receipt__value--coin', text: '+0' });
      const row = h(
        'div',
        { className: 'receipt__row receipt__row--pay is-pending' },
        h('span', { className: 'receipt__label', text: line.label }),
        h('span', { className: 'receipt__detail', text: line.detail }),
        h('span', { className: 'receipt__dots', attrs: { 'aria-hidden': 'true' } }),
        amount,
      );
      return { row, amount, line };
    });
    const total = h('span', { className: 'receipt__total-value', text: '+0' });
    const bagCount = h('span', { className: 'receipt__bag-count', text: String(dto.copperBefore) });
    const bag = h(
      'div',
      { className: 'receipt__bag' },
      coinArt('copper', { className: 'receipt__bag-coin' }),
      h('span', { className: 'receipt__bag-label', text: 'Tu cobre' }),
      bagCount,
    );
    const totalRow = h(
      'div',
      { className: 'receipt__total is-pending' },
      h('span', { text: 'Total a tu bolsa' }),
      total,
    );
    this.continueButton = button(dto.continueLabel, () => this.continue());
    this.continueButton.classList.add('receipt__continue');
    this.continueButton.hidden = true;
    const paper = h(
      'div',
      { className: 'receipt' },
      h('div', { className: 'receipt__edge receipt__edge--top', attrs: { 'aria-hidden': 'true' } }),
      h('p', { className: 'receipt__kicker', text: `${dto.barrio} · ${dto.tableLabel}` }),
      chichaTitle(dto.title, 'md'),
      h(
        'div',
        { className: 'receipt__hero' },
        h('span', { className: 'receipt__hero-label', text: 'Puntos' }),
        h(
          'div',
          { className: 'receipt__hero-numbers' },
          score,
          h('span', { className: 'receipt__target', text: ` / ${dto.target}` }),
        ),
        h('div', { className: 'receipt__bar' }, fill, over, h('div', { className: 'receipt__bar-goal' })),
        overflow,
      ),
      h('div', { className: 'receipt__section' }, ...statRows),
      h('div', { className: 'receipt__cut', text: 'La cuenta', attrs: { 'aria-hidden': 'true' } }),
      h('div', { className: 'receipt__section', attrs: { 'data-anchor': 'payout' } }, ...payRows.map((p) => p.row)),
      totalRow,
      h('div', { className: 'receipt__edge receipt__edge--bottom', attrs: { 'aria-hidden': 'true' } }),
    );
    this.fill(
      h(
        'div',
        { className: 'receipt-wrap' },
        paper,
        h('div', { className: 'receipt__side' }, bag, this.continueButton),
      ),
      this.layer,
    );

    // 1. El puntaje sube y la barra se llena; si se pasó de la meta, el sobrante brilla.
    const scoreTime = Math.min(1.3, 0.5 + dto.score / 4000);
    countUp(this.tweens, score, 0, dto.score, scoreTime, { delay: 0.35, onTick: (s) => this.sounds.tick(s) });
    const ratio = dto.target > 0 ? dto.score / dto.target : 1;
    this.tweens.tween({
      from: 0,
      to: ratio,
      duration: scoreTime,
      delay: 0.35,
      easing: 'outCubic',
      onUpdate: (value) => {
        fill.style.width = `${Math.min(1, value) * 100}%`;
        const extra = Math.min(1, Math.max(0, value - 1));
        over.hidden = extra <= 0;
        over.style.width = `${extra * 100}%`;
      },
    });
    let t = 0.35 + scoreTime + 0.1;
    this.tweens.after(t, () => {
      replay(score, 'bump');
      if (dto.overflow > 0) {
        overflow.hidden = false;
        overflow.textContent = `+${dto.overflow} sobre la meta`;
        replay(overflow, 'pop-in');
      }
    });
    // 2. Las líneas de la mesa se imprimen una por una.
    t += 0.25;
    for (const row of statRows) {
      this.tweens.after(t, () => {
        row.classList.remove('is-pending');
        this.sounds.tick(4);
      });
      t += 0.16;
    }
    // 3. La cuenta: cada línea suma su cobre y las monedas vuelan a la bolsa.
    t += 0.25;
    let running = 0;
    let coinIndex = 0;
    for (const { row, amount, line } of payRows) {
      const start = running;
      running += line.amount;
      const at = t;
      this.tweens.after(at, () => {
        row.classList.remove('is-pending');
        countUp(this.tweens, amount, 0, line.amount, 0.25, { prefix: '+' });
        countUp(this.tweens, total, start, running, 0.25, { prefix: '+' });
        this.sounds.coinDrop(coinIndex);
      });
      const coins = Math.min(6, line.amount);
      for (let i = 0; i < coins; i++) {
        const index = coinIndex++;
        this.tweens.after(at + 0.12 + i * 0.07, () => {
          flyArc(
            this.tweens,
            this.layer,
            coinArt('copper', { glint: false, className: 'fly-coin-art' }),
            centerOf(amount),
            centerOf(bag),
            {
              duration: 0.42,
              lift: 70,
              spin: 260,
              onArrive: () => {
                this.sounds.coinDrop(index);
                replay(bag, 'bump');
                const shown = Number(bagCount.textContent) || dto.copperBefore;
                bagCount.textContent = String(
                  Math.min(dto.copperAfter, shown + Math.max(1, Math.round(line.amount / coins))),
                );
              },
            },
          );
        });
      }
      t += 0.32 + coins * 0.07;
    }
    // 4. El total golpea y aparece el botón.
    t += 0.35;
    this.tweens.after(t, () => {
      totalRow.classList.remove('is-pending');
      total.textContent = `+${dto.payoutTotal}`;
      bagCount.textContent = String(dto.copperAfter);
      replay(totalRow, 'stamp-in');
      this.sounds.register();
      const motion = this.motion();
      burst(
        this.tweens,
        this.layer,
        centerOf(totalRow),
        ['#ffe14d', '#ff8a1f', '#f4eee3'],
        motion.flashes ? 16 : 8,
        120,
      );
    });
    this.tweens.after(t + 0.25, () => {
      this.finished = true;
      if (this.continueButton) {
        this.continueButton.hidden = false;
        replay(this.continueButton, 'pop-in');
        this.continueButton.focus({ preventScroll: true });
      }
    });
  }

  private continue(): void {
    this.tweens.flush();
    this.onContinue();
  }
}
