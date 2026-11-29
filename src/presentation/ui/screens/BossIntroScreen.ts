import type { BossIntroDTO } from '../../dto/GameDTO';
import { bossArt } from '../art/iconArt';
import { button, chichaTitle, h, Overlay, stripes } from '../dom';

/** Afiche chicha del jefe: fondo negro, letras fluorescentes, franjas y triángulos (forma de los jefes). */
export class BossIntroScreen extends Overlay {
  constructor(
    container: HTMLElement,
    private readonly onStart: () => void,
  ) {
    super(container, 'screen--boss', 'bossIntro');
  }

  render(dto: BossIntroDTO): void {
    this.root.dataset.boss = dto.id;
    this.fill(
      h(
        'div',
        { className: 'poster poster--boss' },
        stripes(),
        h('p', { className: 'poster__kicker', text: dto.tableLabel }),
        h('div', { className: 'poster__portrait' }, bossArt(dto.id, 'poster__boss-art')),
        chichaTitle(dto.name, 'xl'),
        h('p', { className: 'poster__tagline', text: dto.tagline }),
        h(
          'div',
          { className: 'poster__rule' },
          h('span', { className: 'poster__rule-label', text: 'Su regla' }),
          h('strong', { text: dto.rule }),
        ),
        h(
          'div',
          { className: 'poster__numbers' },
          h('span', {}, h('strong', { text: String(dto.target) }), ' puntos'),
          h('span', {}, h('strong', { text: String(dto.throws) }), ' tiros'),
        ),
        button('¡Que venga!', this.onStart),
        stripes(),
      ),
    );
  }
}
