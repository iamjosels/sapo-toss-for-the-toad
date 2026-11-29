import type { TableLabelDTO } from '../dto/GameDTO';

export interface LabelProjector {
  projectCell(cell: { row: number; col: number }, height?: number): { x: number; y: number; visible: boolean };
}

/**
 * Valores de cada objetivo, en la capa nativa (nunca pixelados). Se ubican sobre la celda proyectada en pantalla.
 * El número se lee siempre: el color solo acompaña. Si un jefe rebaja un objetivo, la etiqueta lo dice.
 */
export class TableLabels {
  private readonly root: HTMLDivElement;
  private items: { label: TableLabelDTO; element: HTMLSpanElement }[] = [];

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'table-labels';
    container.appendChild(this.root);
  }

  setLabels(labels: readonly TableLabelDTO[]): void {
    this.root.replaceChildren();
    this.items = labels.map((label) => {
      const element = document.createElement('span');
      element.className = [
        'table-label',
        `table-label--${label.kind}`,
        label.purchased ? 'table-label--purchased' : '',
        label.golden ? 'table-label--golden' : '',
        label.rebated ? 'table-label--rebated' : '',
      ]
        .filter(Boolean)
        .join(' ');
      element.textContent = label.text;
      element.dataset.row = String(label.row);
      element.dataset.col = String(label.col);
      this.root.appendChild(element);
      return { label, element };
    });
  }

  /** Recalcula posiciones; llamar al cambiar de tamaño o al mover la cámara. */
  layout(projector: LabelProjector): void {
    for (const { label, element } of this.items) {
      const height = label.kind === 'toad' ? 0.15 : 0;
      const point = projector.projectCell(label, height);
      element.style.transform = `translate(${point.x.toFixed(1)}px, ${point.y.toFixed(1)}px) translate(-50%, -135%)`;
      element.hidden = !point.visible;
    }
  }

  setVisible(visible: boolean): void {
    this.root.hidden = !visible;
  }
}
