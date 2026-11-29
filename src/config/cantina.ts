import type { CharmTrigger } from './charms';

/**
 * Textos de La Cantina y de los resultados. Las llaves marcan el número que importa de un efecto: la interfaz
 * lo resalta (por ejemplo, "Empiezas cada mesa con {+1} al multiplicador").
 */

export const CHARM_TRIGGER_LABEL: Readonly<Record<CharmTrigger, string>> = {
  tableStart: 'Al empezar cada mesa',
  capture: 'Al acertar',
  toadTouch: 'Al rozar el sapo',
  lost: 'Al perder una moneda',
  sapo: 'En cada "¡SAPO!"',
  payout: 'En cada cuenta',
  shop: 'En La Cantina, siempre',
};

/** La cantinera: una línea al entrar, al comprar, cuando no alcanza y al volver a sacar. */
export const KEEPER = {
  name: 'Doña Chela',
  enter: [
    'Pasa, casero. Lo que ganes en la mesa, aquí se gasta.',
    '¿Otra vuelta? Mira lo que llegó hoy.',
    'Las cábalas no fallan. Bueno, casi nunca.',
    'Dicen que en La Victoria el sapo muerde.',
    'Guarda algo para la mesa, ¿ya? Que sin monedas no hay tiro.',
    'Hoy invita la casa... no, mentira. Hoy pagas tú.',
    'El Ekeko nunca falta en esta cantina.',
    'Última parada antes del jefe. Elige bien.',
  ],
  /** En la Noche brava Doña Chela también está de fiesta. La última es la de antes del jefe. */
  bravaEnter: [
    '¡Noche brava, casero! Hoy la cumbia no para y las mesas piden el doble.',
    'Con esta bulla nadie escucha al sapo. Tú apunta nomás.',
    '¿Ya viste los cohetes? Así se celebra en esta cantina.',
    'La jarana está buena, pero las cuentas no se pagan solas.',
    'Hasta que salga el sol, casero. Elige bien antes del jefe.',
  ],
  buy: ['¡Buena compra!', '¡Eso, casero!', 'Suerte con eso.', 'Ya está, es tuyo.', '¡Así se juega!'],
  poor: ['No te alcanza, casero.', 'Junta un poco más y vuelves.', 'Fiado no hay.'],
  reroll: ['A ver qué más tengo...', 'Saco otras, espérate.', 'Otra tanda, sale.'],
} as const;

/** Consejo en la derrota, según cómo se perdió. */
export const DEFEAT_ADVICE = {
  outOfThrows: 'Se acabaron los tiros. Busca el "¡SAPO!" temprano: el multiplicador hace el resto.',
  emptyBag: 'Se vació la bolsa. Guarda monedas antes de comprar: cada fallo cuesta una.',
  cobradora: 'La Cobradora cobra doble cada fallo. Tira a lo seguro y lleva la Estampita.',
  tiaRebaja: 'Con la Tía Rebaja los agujeros pagan la mitad. El sapo y el puente pagan completo.',
  donCerrojo: 'Don Cerrojo cierra la boca cada 3 tiros. Ese tiro, mándalo a un agujero.',
} as const;
