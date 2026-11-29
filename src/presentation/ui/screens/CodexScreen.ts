import type { CodexDTO, CodexEntryDTO, TextRun } from '../../dto/GameDTO';
import { targetPicture, type ArtProvider } from '../art/ArtProvider';
import { coinArt } from '../art/coinArt';
import { bossArt, charmArt } from '../art/iconArt';
import { button, chichaTitle, h, Overlay } from '../dom';

type TabId = 'basics' | 'table' | 'coins' | 'shop' | 'bosses' | 'controls';

const TABS: readonly { id: TabId; label: string }[] = [
  { id: 'basics', label: 'Lo básico' },
  { id: 'table', label: 'La mesa' },
  { id: 'coins', label: 'Fichas' },
  { id: 'shop', label: 'La Cantina' },
  { id: 'bosses', label: 'La noche' },
  { id: 'controls', label: 'Controles' },
];

const runs = (parts: readonly TextRun[]): (HTMLElement | string)[] =>
  parts.map((part) => (part.strong ? h('strong', { text: part.text }) : part.text));

/**
 * "Cómo se juega" como un manual con pestañas: cada objetivo, ficha, pieza, cábala y jefe con su ilustración
 * (las de la mesa salen de los modelos 3D del juego), su número y lo que hace.
 */
export class CodexScreen extends Overlay {
  private tab: TabId = 'basics';
  private readonly body: HTMLElement;
  private readonly tabs: HTMLElement;

  constructor(
    container: HTMLElement,
    private readonly dto: CodexDTO,
    private readonly art: ArtProvider,
    back: () => void,
    private readonly tutorial: () => void,
  ) {
    super(container, 'screen--howto', 'howto');
    this.body = h('div', { className: 'codex__body' });
    this.tabs = h('div', { className: 'codex__tabs', attrs: { role: 'tablist' } });
    this.fill(
      h(
        'div',
        { className: 'codex' },
        h('header', { className: 'codex__head' }, chichaTitle('Cómo se juega', 'md'), button('Volver', back, 'ghost')),
        this.tabs,
        this.body,
      ),
    );
  }

  override show(): void {
    this.draw();
    super.show();
  }

  private draw(): void {
    this.tabs.replaceChildren(
      ...TABS.map((tab) =>
        h('button', {
          className: `codex__tab${tab.id === this.tab ? ' is-on' : ''}`,
          text: tab.label,
          attrs: { type: 'button', role: 'tab', 'aria-selected': String(tab.id === this.tab), 'data-tab': tab.id },
          onClick: () => {
            this.tab = tab.id;
            this.draw();
          },
        }),
      ),
    );
    this.body.replaceChildren(this.page(this.tab));
    this.body.scrollTop = 0;
  }

  private page(tab: TabId): HTMLElement {
    switch (tab) {
      case 'basics':
        return this.basics();
      case 'table':
        return h('div', { className: 'codex__page codex__page--table' }, this.map(), this.entries(this.dto.targets));
      case 'coins':
        return h(
          'div',
          { className: 'codex__page' },
          h('p', {
            className: 'codex__lead',
            text: `Empiezas con ${this.dto.rules.startingCoins} monedas de cobre. El cobre es munición y dinero a la vez: cada tiro cuesta una y en La Cantina pagas con las mismas.`,
          }),
          this.entries(this.dto.coins),
        );
      case 'shop':
        return h(
          'div',
          { className: 'codex__page' },
          h(
            'div',
            { className: 'codex__callouts' },
            this.callout(
              'La cuenta',
              `Al ganar una mesa cobras su pago, más +1 por cada ${this.dto.rules.interestEvery} de cobre que guardaste (hasta +${this.dto.rules.interestCap}). Ahorrar también paga.`,
            ),
            this.callout(
              'Volver a sacar',
              'Cambia las ofertas que no compraste. Cuesta 1 y sube 1 cada vez en la misma visita.',
            ),
            this.callout('Siempre guardas 1', 'No puedes gastar tu última moneda: sin moneda no hay tiro.'),
          ),
          h('h3', { className: 'codex__subhead', text: 'Piezas para tu mesa' }),
          this.entries(this.dto.pieces),
          h('h3', { className: 'codex__subhead', text: 'Cábalas: actúan solas toda la noche' }),
          this.entries(this.dto.charms),
        );
      case 'bosses':
        return h(
          'div',
          { className: 'codex__page' },
          h(
            'div',
            { className: 'codex__barrios' },
            ...this.dto.barrios.map((barrio, index) =>
              h(
                'div',
                { className: 'codex__barrio' },
                h('span', { className: 'codex__barrio-n', text: String(index + 1) }),
                h('strong', { text: barrio.name }),
                h('span', { text: barrio.tagline }),
                h('small', { text: barrio.tables }),
              ),
            ),
          ),
          h('h3', { className: 'codex__subhead', text: 'Los jefes: uno al final de cada barrio' }),
          this.entries(this.dto.bosses),
        );
      case 'controls':
        return this.controls();
    }
  }

  private basics(): HTMLElement {
    const step = (n: string, title: string, text: string, picture: HTMLElement) =>
      h(
        'article',
        { className: 'codex__step' },
        h('div', { className: 'codex__step-art' }, picture),
        h('span', { className: 'codex__step-n', text: n }),
        h('h3', { text: title }),
        h('p', { text }),
      );
    const aim = h(
      'div',
      { className: 'demo demo--aim' },
      targetPicture(this.art, 'hole', 'demo__hole'),
      h('span', { className: 'demo__reticle' }),
    );
    const pulse = h(
      'div',
      { className: 'demo demo--pulse' },
      h(
        'div',
        { className: 'demo__track' },
        h('div', { className: 'demo__center' }),
        h('div', { className: 'demo__marker' }),
      ),
      h('span', { className: 'demo__label', text: 'Suelta en el centro' }),
    );
    const back = h(
      'div',
      { className: 'demo demo--back' },
      coinArt('copper', { className: 'demo__coin' }),
      h('span', { className: 'demo__arrow', text: '→' }),
      h('span', { className: 'demo__bag', text: '+1' }),
    );
    const shop = h(
      'div',
      { className: 'demo demo--shop' },
      charmArt('horseshoe', 'demo__charm'),
      targetPicture(this.art, 'goldHole', 'demo__piece'),
    );
    return h(
      'div',
      { className: 'codex__page' },
      h(
        'div',
        { className: 'codex__steps' },
        step(
          '1',
          'Apunta',
          'Mueve el mouse sobre la mesa. La retícula marca adónde apuntas y las flechas, por dónde va.',
          aim,
        ),
        step(
          '2',
          'Mantén y suelta',
          'Mantén presionado y suelta cuando la marca pase por el centro: el anillo se cierra sobre el objetivo. Fuera del centro, las flechas se tuercen y la moneda se queda corta.',
          pulse,
        ),
        step('3', 'Cobra', 'Si entra, suma puntos y la moneda vuelve con propina. Si falla, la pierdes.', back),
        step('4', 'Reconstruye', 'Entre mesas, en La Cantina, gastas tu cobre en fichas, piezas y cábalas.', shop),
      ),
      h(
        'div',
        { className: 'codex__callouts' },
        this.callout(
          'Gana la mesa',
          'Llega al objetivo antes de que se acaben los tiros de la mesa o las monedas de tu bolsa.',
        ),
        this.callout(
          'El multiplicador',
          'Todo lo que metes se multiplica. El "¡SAPO!" lo duplica para el resto de la mesa.',
        ),
        this.callout(
          'La noche',
          'Nueve mesas en tres barrios. Cada barrio termina con un jefe y la barra va más rápido.',
        ),
      ),
    );
  }

  private map(): HTMLElement {
    const map = this.art.map();
    if (!map) return h('div');
    // Las etiquetas se ubican en porcentaje de la imagen: van en un marco del mismo tamaño que ella. El marco
    // toma la proporción de la imagen para caber a lo alto de la pantalla sin deformarla.
    const img = h('img', {
      className: 'codex__map-img art-picture--pixel',
      attrs: { src: map.src, alt: 'La mesa de sapo vista desde arriba' },
    });
    const markers = this.dto.mapMarkers.map((marker) => {
      const cell = map.cells.find((c) => c.row === marker.row && c.col === marker.col);
      const tag = h('span', { className: `codex__marker codex__marker--${marker.kind}`, text: marker.label });
      if (cell) {
        tag.style.left = `${(cell.x * 100).toFixed(1)}%`;
        tag.style.top = `${(cell.y * 100).toFixed(1)}%`;
      }
      return tag;
    });
    const frame = h('div', { className: 'codex__map-frame' }, img, ...markers);
    const fit = () => {
      if (img.naturalWidth && img.naturalHeight) {
        frame.style.setProperty('--map-aspect', String(img.naturalWidth / img.naturalHeight));
      }
    };
    img.addEventListener('load', fit);
    fit();
    return h(
      'figure',
      { className: 'codex__map' },
      frame,
      h('figcaption', { text: 'La mesa base. Lo de atrás paga más; el sapo está al fondo y el puente justo delante.' }),
    );
  }

  private entries(entries: readonly CodexEntryDTO[]): HTMLElement {
    return h('div', { className: 'codex__grid' }, ...entries.map((entry) => this.entry(entry)));
  }

  private entry(entry: CodexEntryDTO): HTMLElement {
    const art = entry.art;
    const picture =
      art.kind === 'target'
        ? targetPicture(this.art, art.key, 'codex__img')
        : art.kind === 'coin'
          ? coinArt(art.coinType, { className: 'codex__coin' })
          : art.kind === 'charm'
            ? charmArt(art.charmId, 'codex__icon')
            : bossArt(art.bossId, 'codex__icon');
    return h(
      'article',
      { className: `codex__entry codex__entry--${art.kind}` },
      h('div', { className: 'codex__art' }, picture),
      h(
        'div',
        { className: 'codex__text' },
        h('h3', { text: entry.title }),
        h('span', { className: 'codex__sub', text: entry.subtitle }),
        h('p', {}, ...runs(entry.text)),
      ),
    );
  }

  private callout(title: string, text: string): HTMLElement {
    return h('div', { className: 'codex__callout' }, h('strong', { text: title }), h('span', { text }));
  }

  private controls(): HTMLElement {
    const row = (keys: readonly string[], text: string) =>
      h(
        'div',
        { className: 'codex__key-row' },
        h('div', { className: 'codex__keys' }, ...keys.map((key) => h('kbd', { text: key }))),
        h('span', { text }),
      );
    return h(
      'div',
      { className: 'codex__page codex__page--controls' },
      row(['Mouse'], 'Apuntar'),
      row(['Clic', 'Espacio'], 'Mantener para cargar, soltar para lanzar'),
      row(['Q', 'E', 'Tab', 'Rueda', 'Clic derecho'], 'Cambiar de ficha'),
      row(['Esc'], 'Cancelar la carga o pausar'),
      row(['F3'], 'Panel de rendimiento'),
      h('div', { className: 'codex__callouts' }, button('Jugar el tutorial', this.tutorial)),
    );
  }
}
