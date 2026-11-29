type Child = Node | string | number | null | undefined | false;

export interface ElementProps {
  readonly className?: string;
  readonly text?: string;
  readonly attrs?: Readonly<Record<string, string>>;
  readonly onClick?: (event: Event) => void;
}

/** Crea un elemento con clase, atributos, texto e hijos. Pequeño a propósito: la interfaz es poca y estática. */
export const h = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: ElementProps = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] => {
  const element = document.createElement(tag);
  if (props.className) element.className = props.className;
  if (props.text !== undefined) element.textContent = props.text;
  for (const [name, value] of Object.entries(props.attrs ?? {})) element.setAttribute(name, value);
  if (props.onClick) {
    const handler = props.onClick;
    element.addEventListener('click', (event) => {
      event.stopPropagation();
      handler(event);
    });
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    element.append(child instanceof Node ? child : String(child));
  }
  return element;
};

export const button = (
  label: string,
  onClick: () => void,
  variant: 'primary' | 'ghost' | 'danger' | 'brava' = 'primary',
): HTMLButtonElement =>
  h('button', { className: `btn btn--${variant}`, text: label, attrs: { type: 'button' }, onClick });

/** Título con letras chicha: degradado fluorescente y sombra desplazada. */
export const chichaTitle = (text: string, size: 'xl' | 'lg' | 'md' = 'lg'): HTMLElement =>
  h('h1', { className: `chicha chicha--${size}`, attrs: { 'data-text': text } }, text);

export const stripes = (): HTMLElement => h('div', { className: 'stripes', attrs: { 'aria-hidden': 'true' } });

/** Pantalla superpuesta a la escena. */
export class Overlay {
  readonly root: HTMLElement;

  constructor(
    container: HTMLElement,
    className: string,
    readonly name: string,
  ) {
    this.root = h('section', { className: `screen ${className}`, attrs: { 'data-screen': name, hidden: '' } });
    container.appendChild(this.root);
  }

  show(): void {
    this.root.hidden = false;
    requestAnimationFrame(() => this.root.classList.add('is-visible'));
  }

  hide(): void {
    this.root.classList.remove('is-visible');
    this.root.hidden = true;
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  protected fill(...children: (Node | null | false)[]): void {
    this.root.replaceChildren(...children.filter((child): child is Node => Boolean(child)));
  }
}
