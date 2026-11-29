import type { Vec3Like } from '../../config/physics';

/**
 * Matemática de la línea de tiro, separada del render para poder probarla sin WebGL.
 *
 * El arco se dibuja como una cinta: cada punto de la trayectoria se duplica en dos vértices (uno a cada lado) y el
 * shader los separa en pantalla, así el ancho es en píxeles y no se afina con la distancia.
 */
export interface RibbonBuffers {
  readonly maxPoints: number;
  readonly position: Float32Array;
  readonly previous: Float32Array;
  readonly next: Float32Array;
  readonly side: Float32Array;
  /** 0 a 1 a lo largo de la cinta, por distancia recorrida. */
  readonly progress: Float32Array;
  /** Metros recorridos desde el primer punto. Mueve los trazos a velocidad constante. */
  readonly distance: Float32Array;
  readonly index: Uint16Array;
}

export const createRibbonBuffers = (maxPoints: number): RibbonBuffers => {
  const vertices = maxPoints * 2;
  const index = new Uint16Array(Math.max(0, maxPoints - 1) * 6);
  for (let i = 0; i < maxPoints - 1; i++) {
    const a = i * 2;
    index.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6);
  }
  return {
    maxPoints,
    position: new Float32Array(vertices * 3),
    previous: new Float32Array(vertices * 3),
    next: new Float32Array(vertices * 3),
    side: new Float32Array(vertices),
    progress: new Float32Array(vertices),
    distance: new Float32Array(vertices),
    index,
  };
};

/**
 * Escribe la cinta en los buffers y devuelve cuántos índices dibujar (0 si no alcanza para un tramo). Los extremos
 * usan su propio punto como vecino, así la dirección nunca queda indefinida.
 */
export const writeRibbon = (points: readonly Vec3Like[], buffers: RibbonBuffers): number => {
  const count = Math.min(points.length, buffers.maxPoints);
  if (count < 2) return 0;
  let total = 0;
  const cumulative: number[] = [0];
  for (let i = 1; i < count; i++) {
    const a = points[i - 1] as Vec3Like;
    const b = points[i] as Vec3Like;
    total += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    cumulative.push(total);
  }
  for (let i = 0; i < count; i++) {
    const point = points[i] as Vec3Like;
    const previous = points[Math.max(0, i - 1)] as Vec3Like;
    const next = points[Math.min(count - 1, i + 1)] as Vec3Like;
    const travelled = cumulative[i] ?? 0;
    for (let s = 0; s < 2; s++) {
      const v = i * 2 + s;
      buffers.position.set([point.x, point.y, point.z], v * 3);
      buffers.previous.set([previous.x, previous.y, previous.z], v * 3);
      buffers.next.set([next.x, next.y, next.z], v * 3);
      buffers.side[v] = s === 0 ? -1 : 1;
      buffers.progress[v] = total > 0 ? travelled / total : 0;
      buffers.distance[v] = travelled;
    }
  }
  return (count - 1) * 6;
};

/**
 * Camino del tiro sobre la mesa: la proyección del vuelo en el tablero, desde el borde delantero hasta donde cae la
 * moneda. Desde la cámara del juego, que mira desde atrás del que lanza, el arco en el aire se pliega sobre sí mismo
 * (la subida y la bajada quedan una encima de otra en pantalla); su huella en la mesa, en cambio, se lee de un vistazo.
 */
export const tablePath = (
  origin: Vec3Like,
  landing: Vec3Like,
  tableHalf: number,
  surfaceY: number,
  samples = 32,
  minLength = 0.08,
): Vec3Like[] => {
  const dz = landing.z - origin.z;
  const length = Math.hypot(landing.x - origin.x, dz);
  if (length < 1e-4) return [];
  // La línea origen → caída entra al tablero por el borde delantero (z = +tableHalf). Un tiro corto a un agujero
  // de la primera fila cae casi sobre el borde: el camino conserva un largo mínimo para que siga viéndose.
  const enter = dz < 0 && origin.z > tableHalf ? (tableHalf - origin.z) / dz : 0;
  const t = Math.max(0, Math.min(enter, 1 - minLength / length));
  const start = { x: origin.x + (landing.x - origin.x) * t, z: origin.z + dz * t };
  return Array.from({ length: samples }, (_, i) => {
    const k = i / (samples - 1);
    return { x: start.x + (landing.x - start.x) * k, y: surfaceY, z: start.z + (landing.z - start.z) * k };
  });
};

/**
 * Radio del anillo de pulso: abraza la retícula cuando la barra está en la ventana perfecta y se abre a medida que
 * se aleja del centro. Muestra el momento de soltar justo donde el jugador está mirando.
 */
export const pulseRingRadius = (pulse: number, perfectWindow: number, base: number, spread: number): number => {
  const off = Math.min(1, Math.abs(pulse));
  if (off <= perfectWindow) return base;
  return base + ((off - perfectWindow) / (1 - perfectWindow)) * spread;
};

export type AimTone = 'perfect' | 'close' | 'wide' | 'far';

/** Tono de la mira según la barra: amarillo en la ventana perfecta, crema cerca, naranja lejos, magenta muy lejos. */
export const aimTone = (pulse: number | null, perfectWindow: number): AimTone => {
  if (pulse === null) return 'close';
  const off = Math.abs(pulse);
  if (off <= perfectWindow) return 'perfect';
  if (off <= 0.35) return 'close';
  if (off <= 0.7) return 'wide';
  return 'far';
};

/**
 * ¿La barra pasó por el centro entre el cuadro anterior y este? La ventana perfecta dura unos 18 ms por pasada, menos
 * que un cuadro a 30 fps: si el destello dependiera de caer justo adentro, en una máquina lenta casi nunca se vería.
 */
export const crossedCenter = (previous: number | null, current: number, perfectWindow: number): boolean =>
  Math.abs(current) <= perfectWindow || (previous !== null && Math.sign(previous) !== Math.sign(current));

/**
 * Historia de una estela: agrega la posición nueva mientras la moneda vuela y recoge la cola cuando se frena o ya no
 * está. Devuelve la lista nueva (no muta la de entrada).
 */
export const advanceTrail = (
  points: readonly Vec3Like[],
  head: Vec3Like | null,
  maxPoints: number,
  minStep = 0.002,
): Vec3Like[] => {
  const last = points.at(-1);
  const moved = head !== null && (!last || Math.hypot(head.x - last.x, head.y - last.y, head.z - last.z) >= minStep);
  if (moved) return [...points, head].slice(-maxPoints);
  // Quieta o desaparecida: la cola se recoge dos puntos por cuadro.
  return points.slice(Math.min(points.length, 2));
};
