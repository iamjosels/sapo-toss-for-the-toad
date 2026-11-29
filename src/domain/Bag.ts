import { DomainError } from './errors';
import { COIN_TYPES, type CoinType } from './types';

export type BagContents = Readonly<Record<CoinType, number>>;

const emptyContents = (): Record<CoinType, number> => ({ copper: 0, lead: 0, bouncy: 0, split: 0 });

/**
 * La bolsa del jugador: munición y dinero a la vez. Guarda cuántas fichas hay de cada tipo y cuál está
 * seleccionada. Las fichas del mismo tipo son intercambiables, por eso se guardan como conteo; la identidad
 * que necesita la física la da el lanzamiento (`ThrowTicket.id`). Solo el cobre sirve para pagar.
 */
export class Bag {
  private readonly contents: Record<CoinType, number>;
  private selected: CoinType = 'copper';

  constructor(initial: Readonly<Partial<Record<CoinType, number>>> = {}) {
    this.contents = { ...emptyContents(), ...initial };
    for (const type of COIN_TYPES) {
      if (!Number.isInteger(this.contents[type]) || this.contents[type] < 0) {
        throw new DomainError('INVALID_CONFIG', `Cantidad inválida de "${type}" en la bolsa`);
      }
    }
    this.ensureValidSelection();
  }

  get total(): number {
    return COIN_TYPES.reduce((sum, type) => sum + this.contents[type], 0);
  }

  get copper(): number {
    return this.contents.copper;
  }

  get selectedType(): CoinType {
    return this.selected;
  }

  count(type: CoinType): number {
    return this.contents[type];
  }

  /** Tipos con al menos una ficha, en el orden canónico. */
  availableTypes(): CoinType[] {
    return COIN_TYPES.filter((type) => this.contents[type] > 0);
  }

  select(type: CoinType): void {
    if (this.contents[type] <= 0) throw new DomainError('COIN_TYPE_NOT_IN_BAG', `No tienes fichas de tipo "${type}"`);
    this.selected = type;
  }

  /** Pasa a la siguiente ficha disponible (1) o a la anterior (−1). */
  cycle(direction: 1 | -1 = 1): CoinType {
    const available = this.availableTypes();
    if (available.length === 0) return this.selected;
    const index = Math.max(0, available.indexOf(this.selected));
    this.selected = available[(index + direction + available.length) % available.length] as CoinType;
    return this.selected;
  }

  /** Saca la ficha seleccionada para lanzarla. */
  take(): CoinType {
    if (this.total === 0) throw new DomainError('EMPTY_BAG', 'La bolsa está vacía');
    const type = this.selected;
    this.contents[type] -= 1;
    this.ensureValidSelection();
    return type;
  }

  add(type: CoinType, quantity = 1): void {
    if (!Number.isInteger(quantity) || quantity < 0) {
      throw new DomainError('INVALID_CONFIG', `Cantidad inválida: ${quantity}`);
    }
    this.contents[type] += quantity;
    this.ensureValidSelection();
  }

  /** Paga en La Cantina. Solo se aceptan monedas de cobre. */
  spend(amount: number): void {
    if (!Number.isInteger(amount) || amount < 0) throw new DomainError('INVALID_CONFIG', `Monto inválido: ${amount}`);
    if (amount > this.contents.copper) {
      throw new DomainError('INSUFFICIENT_FUNDS', `Necesitas ${amount} monedas y tienes ${this.contents.copper}`);
    }
    this.contents.copper -= amount;
    this.ensureValidSelection();
  }

  /**
   * Cobra monedas sin elegir cuáles (La Cobradora): primero cobre y luego el resto en orden. Devuelve cuántas
   * se cobraron, que pueden ser menos si la bolsa no alcanza.
   */
  charge(amount: number): number {
    if (!Number.isInteger(amount) || amount < 0) throw new DomainError('INVALID_CONFIG', `Monto inválido: ${amount}`);
    let left = amount;
    for (const type of COIN_TYPES) {
      const taken = Math.min(left, this.contents[type]);
      this.contents[type] -= taken;
      left -= taken;
    }
    this.ensureValidSelection();
    return amount - left;
  }

  snapshot(): BagContents {
    return { ...this.contents };
  }

  /** Si se acabó el tipo seleccionado, vuelve al cobre o al primer tipo disponible. */
  private ensureValidSelection(): void {
    if (this.contents[this.selected] > 0) return;
    const fallback = this.contents.copper > 0 ? 'copper' : this.availableTypes()[0];
    this.selected = fallback ?? 'copper';
  }
}
