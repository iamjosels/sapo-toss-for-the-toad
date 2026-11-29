import type { GameSettings, PixelSetting, ShakeLevel } from '../../../application/settings';
import { button, chichaTitle, h, Overlay } from '../dom';

export interface OptionsActions {
  change(settings: GameSettings): void;
  back(): void;
  /** Vuelve a mostrar el tutorial en la próxima partida. */
  replayTutorial(): void;
}

const PIXEL_OPTIONS: { value: PixelSetting; label: string }[] = [
  { value: 2, label: '×2' },
  { value: 3, label: '×3' },
  { value: 4, label: '×4' },
  { value: 'off', label: 'Sin pixelado' },
];

const SHAKE_OPTIONS: { value: ShakeLevel; label: string }[] = [
  { value: 'full', label: 'Completa' },
  { value: 'reduced', label: 'Reducida' },
  { value: 'off', label: 'Sin sacudida' },
];

/**
 * Opciones: volumen, pixelado, sacudida, destellos y tutorial. Cada cambio se aplica y se guarda al instante. El sapo,
 * la mesa y la mira se eligen en Tu mesa, desde el título.
 */
export class OptionsScreen extends Overlay {
  private settings: GameSettings | null = null;
  private saved = true;

  constructor(
    container: HTMLElement,
    private readonly actions: OptionsActions,
  ) {
    super(container, 'screen--options', 'options');
  }

  render(settings: GameSettings, saved = true): void {
    this.settings = settings;
    this.saved = saved;
    this.draw();
  }

  private update(patch: Partial<GameSettings>): void {
    if (!this.settings) return;
    this.settings = { ...this.settings, ...patch };
    this.actions.change(this.settings);
  }

  private draw(): void {
    const settings = this.settings;
    if (!settings) return;
    const slider = (label: string, value: number, onInput: (v: number) => void) => {
      const input = h('input', {
        attrs: {
          type: 'range',
          min: '0',
          max: '100',
          step: '5',
          value: String(Math.round(value * 100)),
          'aria-label': label,
        },
      });
      const output = h('output', { text: `${Math.round(value * 100)}%` });
      input.addEventListener('input', () => {
        output.textContent = `${input.value}%`;
        onInput(Number(input.value) / 100);
      });
      return h('label', { className: 'option' }, h('span', { className: 'option__label', text: label }), input, output);
    };
    const segmented = <T extends string | number>(
      label: string,
      options: { value: T; label: string }[],
      current: T,
      onPick: (value: T) => void,
    ) =>
      h(
        'div',
        { className: 'option', attrs: { role: 'group', 'aria-label': label } },
        h('span', { className: 'option__label', text: label }),
        h(
          'div',
          { className: 'segmented' },
          ...options.map((option) =>
            h('button', {
              className: `segmented__item${option.value === current ? ' is-on' : ''}`,
              text: option.label,
              attrs: {
                type: 'button',
                'aria-pressed': String(option.value === current),
                'data-value': String(option.value),
              },
              onClick: () => {
                onPick(option.value);
                this.draw();
              },
            }),
          ),
        ),
      );
    this.fill(
      h(
        'div',
        { className: 'panel panel--options' },
        chichaTitle('Opciones', 'md'),
        slider('Música', settings.musicVolume, (v) => this.update({ musicVolume: v })),
        slider('Efectos', settings.sfxVolume, (v) => this.update({ sfxVolume: v })),
        segmented('Pixelado', PIXEL_OPTIONS, settings.pixelScale, (v) => this.update({ pixelScale: v })),
        segmented('Sacudida de cámara', SHAKE_OPTIONS, settings.shake, (v) => this.update({ shake: v })),
        segmented(
          'Destellos',
          [
            { value: 'on', label: 'Activados' },
            { value: 'off', label: 'Desactivados' },
          ],
          settings.flashes ? 'on' : 'off',
          (v) => this.update({ flashes: v === 'on' }),
        ),
        h(
          'div',
          { className: 'option' },
          h('span', { className: 'option__label', text: 'Tutorial' }),
          h('button', {
            className: 'segmented__item',
            text: settings.tutorialDone ? 'Verlo otra vez' : 'Se verá al jugar',
            attrs: { type: 'button', 'data-action': 'replay-tutorial' },
            onClick: () => {
              this.actions.replayTutorial();
            },
          }),
        ),
        this.saved
          ? null
          : h('p', { className: 'option__note', text: 'No se pudieron guardar las opciones en este navegador.' }),
        button('Volver', () => this.actions.back(), 'ghost'),
      ),
    );
  }
}
