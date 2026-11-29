/**
 * Números de la física y del lanzamiento. Unidades: metros, kilogramos, segundos y radianes.
 * La mesa mide 61 × 61 cm con la superficie en y = 0; el jugador está del lado +z.
 */

export interface Vec3Like {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface SurfaceTuning {
  readonly friction: number;
  /** Multiplica la restitución propia de cada ficha. */
  readonly restitutionScale: number;
}

export interface DiscCapture {
  /** El centro de la moneda tiene que quedar a menos de esta distancia del centro del agujero. */
  readonly radius: number;
  /** Más rápido que esto en horizontal, la moneda pasa por encima. */
  readonly maxHorizontalSpeed: number;
}

export interface PhysicsTuning {
  readonly fixedDt: number;
  readonly gravity: number;
  readonly solverIterations: number;
  readonly table: {
    readonly size: number;
    readonly rows: number;
    readonly cols: number;
    readonly wallHeight: number;
    readonly wallThickness: number;
    /** Bajo la superficie a esta profundidad, la moneda se da por caída. */
    readonly dropDepth: number;
  };
  readonly coin: {
    readonly radius: number;
    readonly thickness: number;
    readonly mass: number;
    readonly segments: number;
    /** Cada mitad de la ficha partida es un disco con la mitad del área. */
    readonly halfRadiusFactor: number;
    readonly splitKick: number;
    readonly splitOffset: number;
  };
  readonly surfaces: {
    readonly wood: SurfaceTuning;
    readonly bronze: SurfaceTuning;
    readonly coin: SurfaceTuning;
  };
  readonly capture: {
    /** Altura del centro de la moneda sobre la superficie por debajo de la cual se evalúa la captura. */
    readonly heightTolerance: number;
    readonly hole: DiscCapture;
    readonly butterfly: DiscCapture;
    readonly seesaw: DiscCapture & { readonly minOpenAngle: number };
    readonly bridge: { readonly halfWidth: number; readonly halfDepth: number; readonly maxHorizontalSpeed: number };
    readonly mouth: { readonly radius: number };
  };
  readonly holeVisualRadius: number;
  readonly toad: {
    readonly body: { readonly center: Vec3Like; readonly radius: number };
    readonly head: { readonly center: Vec3Like; readonly radius: number };
    readonly eyes: { readonly center: Vec3Like; readonly radius: number };
    readonly mouth: Vec3Like;
    readonly bar: { readonly center: Vec3Like; readonly halfExtents: Vec3Like };
  };
  readonly bridge: {
    readonly postHalfExtents: Vec3Like;
    readonly postOffsetX: number;
    readonly beamHalfExtents: Vec3Like;
  };
  readonly butterfly: {
    readonly blades: number;
    readonly innerRadius: number;
    readonly outerRadius: number;
    readonly bladeHalfThickness: number;
    readonly bladeHalfHeight: number;
    readonly height: number;
    readonly angularSpeed: number;
  };
  readonly seesaw: {
    readonly halfExtents: Vec3Like;
    readonly maxAngle: number;
    readonly period: number;
  };
  readonly resolve: {
    readonly settleSpeed: number;
    readonly settleAngularSpeed: number;
    readonly settleTime: number;
    readonly timeout: number;
  };
  readonly launch: {
    /** La mano del jugador, delante de la cámara. */
    readonly origin: Vec3Like;
    readonly lobBase: number;
    readonly lobPerMeter: number;
    /** Giro sobre el eje de la moneda, para que caiga plana. */
    readonly spin: number;
    readonly tilt: number;
    readonly aimMargin: number;
  };
  readonly pulse: {
    readonly frequency: number;
    /** La desviación crece con la distancia (error angular): a esta distancia vale lo de maxLateral/maxShort. */
    readonly referenceDistance: number;
    /** Zona central de la barra sin desviación. */
    readonly perfectWindow: number;
    readonly exponent: number;
    readonly maxLateral: number;
    readonly maxShort: number;
  };
}

export const PHYSICS: PhysicsTuning = {
  fixedDt: 1 / 240,
  gravity: -9.82,
  solverIterations: 12,
  table: { size: 0.61, rows: 5, cols: 5, wallHeight: 0.035, wallThickness: 0.02, dropDepth: 0.06 },
  coin: {
    radius: 0.015,
    thickness: 0.005,
    mass: 0.032,
    segments: 12,
    halfRadiusFactor: Math.SQRT1_2,
    splitKick: 0.55,
    splitOffset: 0.012,
  },
  surfaces: {
    wood: { friction: 0.38, restitutionScale: 1 },
    bronze: { friction: 0.22, restitutionScale: 1.3 },
    coin: { friction: 0.3, restitutionScale: 0.8 },
  },
  capture: {
    heightTolerance: 0.022,
    hole: { radius: 0.022, maxHorizontalSpeed: 3.2 },
    butterfly: { radius: 0.014, maxHorizontalSpeed: 3.2 },
    seesaw: { radius: 0.02, maxHorizontalSpeed: 3.2, minOpenAngle: 1.2 },
    bridge: { halfWidth: 0.025, halfDepth: 0.02, maxHorizontalSpeed: 4 },
    mouth: { radius: 0.017 },
  },
  holeVisualRadius: 0.026,
  toad: {
    body: { center: { x: 0, y: 0.035, z: -0.005 }, radius: 0.048 },
    // La esfera de colisión de la cabeza está corrida hacia atrás: la parte delantera es la boca abierta.
    head: { center: { x: 0, y: 0.092, z: -0.004 }, radius: 0.03 },
    eyes: { center: { x: 0.018, y: 0.122, z: 0.02 }, radius: 0.011 },
    mouth: { x: 0, y: 0.09, z: 0.04 },
    bar: { center: { x: 0, y: 0.09, z: 0.046 }, halfExtents: { x: 0.03, y: 0.022, z: 0.004 } },
  },
  bridge: {
    postHalfExtents: { x: 0.006, y: 0.0175, z: 0.012 },
    postOffsetX: 0.042,
    beamHalfExtents: { x: 0.048, y: 0.007, z: 0.009 },
  },
  butterfly: {
    blades: 4,
    innerRadius: 0.03,
    outerRadius: 0.06,
    bladeHalfThickness: 0.008,
    bladeHalfHeight: 0.008,
    height: 0.02,
    angularSpeed: 2.2,
  },
  // La tapa es gruesa para que una moneda a 4 m/s no la atraviese en un paso (baja 1.7 cm por paso).
  seesaw: { halfExtents: { x: 0.032, y: 0.008, z: 0.036 }, maxAngle: 1.75, period: 2.4 },
  resolve: { settleSpeed: 0.03, settleAngularSpeed: 1.2, settleTime: 0.25, timeout: 8 },
  launch: {
    origin: { x: 0, y: 0.3, z: 0.95 },
    // Arco bajo: la moneda queda siempre en cuadro y el vuelo dura medio segundo.
    lobBase: 0.08,
    lobPerMeter: 0.08,
    spin: 24,
    tilt: 0.18,
    aimMargin: 0.08,
  },
  // Ventana perfecta chica y desviación lineal: el tiro perfecto sigue siendo perfecto, pero el error se nota.
  // La frecuencia es la del primer barrio; cada barrio define la suya (ver BARRIOS en config/tables.ts).
  pulse: {
    frequency: 0.9,
    referenceDistance: 1,
    perfectWindow: 0.05,
    exponent: 1,
    maxLateral: 0.11,
    maxShort: 0.077,
  },
};
