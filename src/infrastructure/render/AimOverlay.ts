import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
} from 'three';
import type { Vec3Like } from '../../config/physics';
import type { AimTheme, CoinType } from '../../domain/types';
import { PALETTE } from '../../config/scene';
import {
  advanceTrail,
  aimTone,
  createRibbonBuffers,
  crossedCenter,
  pulseRingRadius,
  tablePath,
  writeRibbon,
  type AimTone,
  type RibbonBuffers,
} from './aimMath';

export interface AimVisual {
  /** Donde apunta el jugador (sobre la mesa o la boca del sapo). */
  readonly point: Vec3Like;
  /** Desde donde sale la moneda. */
  readonly origin: Vec3Like;
  /**
   * Donde cae la moneda. Mientras solo se apunta es la retícula; mientras se carga lleva la desviación del pulso
   * actual, así la punta del camino se mueve al ritmo de la barra.
   */
  readonly landing: Vec3Like;
  /** Valor de la barra de pulso en [−1, 1] mientras se mantiene presionado; null mientras solo se apunta. */
  readonly pulse: number | null;
  readonly onMouth: boolean;
}

export interface AimOverlayOptions {
  /** Mitad del lado de la mesa: el camino del tiro empieza en su borde delantero. */
  readonly tableHalf: number;
  readonly surfaceY: number;
  /** Ventana de la barra en la que el tiro sale sin desviación. */
  readonly perfectWindow: number;
}

const TONE: Record<AimTone, string> = {
  perfect: PALETTE.yellow,
  close: PALETTE.cream,
  wide: PALETTE.orange,
  far: PALETTE.magenta,
};

/**
 * Temas de la mira (Tu mesa). Cambian el color de base del camino, la retícula y el tono "cerca"; el amarillo del
 * centrado, el naranja y el magenta de "lejos" no cambian, porque cuentan qué tan bien va el pulso.
 */
const AIM_LOOKS: { readonly [K in AimTheme]: { readonly base: string; readonly dot: string } } = {
  cream: { base: PALETTE.cream, dot: PALETTE.yellow },
  neon: { base: PALETTE.cyan, dot: PALETTE.magenta },
  gold: { base: '#F2C230', dot: PALETTE.cream },
};

/** Radio de la retícula en metros: un poco más que el borde de un agujero, para enmarcarlo. */
const RETICLE_RADIUS = 0.032;
/** Cuánto se abre el anillo de pulso cuando la barra está en un extremo. */
const PULSE_SPREAD = 0.07;
/** En las texturas, el aro está dibujado a este radio sobre un lienzo de 256 px. */
const TEXTURE_RING = 96;
const MAX_PATH_POINTS = 32;
const TRAIL_POINTS = 14;
/** Monedas en vuelo a la vez: la ficha partida se divide en dos mitades. */
const TRAIL_POOL = 3;

/** Color de la estela según la ficha. */
const TRAIL_COLOR: Record<CoinType, string> = {
  copper: PALETTE.bronzeLight,
  lead: PALETTE.metalLight,
  bouncy: PALETTE.cyan,
  split: PALETTE.bronzeLight,
};

/** Lo mínimo de una moneda que necesita la estela. */
export interface TrailCoin {
  readonly id: string;
  readonly coinType: CoinType;
  readonly position: Vec3Like;
}

const ribbonVertex = /* glsl */ `
  attribute vec3 aPrevious;
  attribute vec3 aNext;
  attribute float aSide;
  attribute float aProgress;
  attribute float aDistance;
  uniform vec2 uResolution;
  uniform float uWidthStart;
  uniform float uWidthEnd;
  varying float vProgress;
  varying float vSide;
  varying float vDistance;

  vec2 toScreen(vec4 clip) {
    return clip.xy / clip.w * vec2(uResolution.x / uResolution.y, 1.0);
  }

  void main() {
    mat4 mvp = projectionMatrix * modelViewMatrix;
    vec4 current = mvp * vec4(position, 1.0);
    vec2 direction = toScreen(mvp * vec4(aNext, 1.0)) - toScreen(mvp * vec4(aPrevious, 1.0));
    float len = length(direction);
    direction = len > 1e-6 ? direction / len : vec2(1.0, 0.0);
    vec2 normal = vec2(-direction.y, direction.x);
    normal.x /= uResolution.x / uResolution.y;
    float width = mix(uWidthStart, uWidthEnd, aProgress);
    current.xy += normal * aSide * width / uResolution.y * current.w;
    gl_Position = current;
    vProgress = aProgress;
    vSide = aSide;
    vDistance = aDistance;
  }
`;

const ribbonFragment = /* glsl */ `
  uniform vec3 uColorStart;
  uniform vec3 uColorEnd;
  uniform vec3 uOutline;
  uniform float uOutlineWidth;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uSpeed;
  uniform float uDash;
  uniform float uGap;
  uniform float uFadeIn;
  uniform float uFadeStart;
  uniform float uChevron;
  varying float vProgress;
  varying float vSide;
  varying float vDistance;

  void main() {
    float edge = abs(vSide);
    float cycle = uDash + uGap;
    // Con uChevron > 0 cada trazo es una V que apunta hacia el objetivo.
    float phase = mod(vDistance - uTime * uSpeed + edge * uChevron, cycle);
    float soft = uDash * 0.2;
    float dash = uGap > 0.0 ? smoothstep(0.0, soft, phase) * (1.0 - smoothstep(uDash - soft, uDash, phase)) : 1.0;
    vec3 color = mix(uColorStart, uColorEnd, smoothstep(0.0, 1.0, vProgress));
    if (uOutlineWidth > 0.0) {
      color = mix(color, uOutline, smoothstep(1.0 - uOutlineWidth - 0.1, 1.0 - uOutlineWidth, edge));
    }
    float body = 1.0 - smoothstep(0.82, 1.0, edge);
    float fade = smoothstep(0.0, uFadeIn, vProgress) * (1.0 - smoothstep(uFadeStart, 1.0, vProgress));
    float alpha = dash * body * fade * uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

interface RibbonStyle {
  readonly widthStart: number;
  readonly widthEnd: number;
  readonly colorStart: string;
  readonly colorEnd: string;
  readonly outlineWidth: number;
  readonly opacity: number;
  readonly dash: number;
  readonly gap: number;
  readonly speed: number;
  readonly fadeIn: number;
  readonly fadeStart: number;
  /** Cuánto se adelanta el borde del trazo respecto del centro, en metros: forma de V. */
  readonly chevron: number;
}

/** Cinta con ancho en píxeles, trazos que avanzan, degradé de color y borde oscuro opcional. */
class Ribbon {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly buffers: RibbonBuffers;
  private readonly attributes: BufferAttribute[];

  constructor(maxPoints: number, resolution: Vector2, time: { value: number }, renderOrder: number) {
    this.buffers = createRibbonBuffers(maxPoints);
    const geometry = new BufferGeometry();
    const b = this.buffers;
    this.attributes = [
      new BufferAttribute(b.position, 3),
      new BufferAttribute(b.previous, 3),
      new BufferAttribute(b.next, 3),
      new BufferAttribute(b.side, 1),
      new BufferAttribute(b.progress, 1),
      new BufferAttribute(b.distance, 1),
    ];
    const names = ['position', 'aPrevious', 'aNext', 'aSide', 'aProgress', 'aDistance'];
    this.attributes.forEach((attribute, i) => geometry.setAttribute(names[i] as string, attribute));
    geometry.setIndex(new BufferAttribute(b.index, 1));
    const material = new ShaderMaterial({
      vertexShader: ribbonVertex,
      fragmentShader: ribbonFragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      // El sentido de los triángulos depende de hacia dónde va el arco en pantalla: se dibujan de los dos lados.
      side: DoubleSide,
      blending: NormalBlending,
      uniforms: {
        uResolution: { value: resolution },
        uTime: time,
        uWidthStart: { value: 10 },
        uWidthEnd: { value: 6 },
        uColorStart: { value: new Color(PALETTE.cream) },
        uColorEnd: { value: new Color(PALETTE.cream) },
        uOutline: { value: new Color(PALETTE.night) },
        uOutlineWidth: { value: 0.3 },
        uOpacity: { value: 1 },
        uSpeed: { value: 0.3 },
        uDash: { value: 0.034 },
        uGap: { value: 0.02 },
        uFadeIn: { value: 0.06 },
        uFadeStart: { value: 0.6 },
        uChevron: { value: 0 },
      },
    });
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.visible = false;
  }

  update(points: readonly Vec3Like[]): void {
    const count = writeRibbon(points, this.buffers);
    for (const attribute of this.attributes) attribute.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, count);
    this.mesh.visible = count > 0;
  }

  style(style: RibbonStyle, pixelRatio: number): void {
    const u = this.mesh.material.uniforms;
    const set = (name: string, value: number) => {
      (u[name] as { value: number }).value = value;
    };
    set('uWidthStart', style.widthStart * pixelRatio);
    set('uWidthEnd', style.widthEnd * pixelRatio);
    set('uOutlineWidth', style.outlineWidth);
    set('uOpacity', style.opacity);
    set('uDash', style.dash);
    set('uGap', style.gap);
    set('uSpeed', style.speed);
    set('uFadeIn', style.fadeIn);
    set('uFadeStart', style.fadeStart);
    set('uChevron', style.chevron);
    (u['uColorStart'] as { value: Color }).value.set(style.colorStart);
    (u['uColorEnd'] as { value: Color }).value.set(style.colorEnd);
  }
}

const canvasTexture = (draw: (g: CanvasRenderingContext2D) => void): CanvasTexture => {
  const element = document.createElement('canvas');
  element.width = element.height = 256;
  const g = element.getContext('2d');
  if (g) draw(g);
  const texture = new CanvasTexture(element);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

const stroke = (g: CanvasRenderingContext2D, width: number, color: string, path: () => void): void => {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  path();
  g.stroke();
};

/** Retícula: aro con contorno oscuro, cuatro muescas hacia adentro y un punto al centro, con los colores del tema. */
const reticleTexture = (base: string, dot: string): CanvasTexture =>
  canvasTexture((g) => {
    const c = 128;
    const ring = () => g.arc(c, c, TEXTURE_RING, 0, Math.PI * 2);
    stroke(g, 22, 'rgba(21, 17, 12, 0.85)', ring);
    stroke(g, 10, base, ring);
    g.lineCap = 'butt';
    for (let k = 0; k < 4; k++) {
      const angle = (k * Math.PI) / 2 + Math.PI / 4;
      const tick = () => {
        g.moveTo(c + Math.cos(angle) * (TEXTURE_RING - 34), c + Math.sin(angle) * (TEXTURE_RING - 34));
        g.lineTo(c + Math.cos(angle) * (TEXTURE_RING + 4), c + Math.sin(angle) * (TEXTURE_RING + 4));
      };
      stroke(g, 16, 'rgba(21, 17, 12, 0.85)', tick);
      stroke(g, 7, base, tick);
    }
    g.fillStyle = 'rgba(21, 17, 12, 0.85)';
    g.beginPath();
    g.arc(c, c, 15, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = dot;
    g.beginPath();
    g.arc(c, c, 9, 0, Math.PI * 2);
    g.fill();
  });

/** Anillo de pulso: blanco con contorno oscuro, se tiñe con el tono de la mira. */
const pulseRingTexture = (): CanvasTexture =>
  canvasTexture((g) => {
    const ring = () => g.arc(128, 128, TEXTURE_RING, 0, Math.PI * 2);
    stroke(g, 20, 'rgba(21, 17, 12, 0.75)', ring);
    stroke(g, 9, '#ffffff', ring);
  });

const flatMaterial = (map: CanvasTexture): MeshBasicMaterial =>
  new MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false });

/**
 * Capa nativa de la línea de tiro. Se dibuja a la resolución real de la pantalla y sin prueba de profundidad, para
 * que nunca se pixele ni quede tapada:
 *
 * - el camino del tiro sobre la mesa: flechas en V que corren del borde delantero hasta donde cae la moneda. Pasa de
 *   crema al tono de la barra y, mientras se carga, su punta sigue al pulso: muestra lo mismo que la barra, donde el
 *   jugador mira;
 * - la retícula, que gira despacio;
 * - el anillo de pulso, que se cierra sobre la retícula cuando la barra pasa por el centro.
 */
export class AimOverlay {
  readonly scene = new Scene();
  private readonly resolution = new Vector2(1, 1);
  private pixelRatio = 1;
  private readonly time = { value: 0 };
  private readonly path: Ribbon;
  private readonly trailRibbons: Ribbon[] = [];
  private trails = new Map<string, { points: Vec3Like[]; coinType: CoinType; seen: boolean }>();
  private readonly reticle = new Group();
  private readonly reticleMesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly ring: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly ringColor = new Color(PALETTE.cream);
  private readonly lockColor = new Color(PALETTE.yellow);
  private lock = 0;
  private flashes = true;
  private lastTone: AimTone | null = null;
  private theme: AimTheme = 'cream';
  private lastPulse: number | null = null;
  private ringScale = 1;

  constructor(private readonly options: AimOverlayOptions) {
    this.path = new Ribbon(MAX_PATH_POINTS, this.resolution, this.time, 8);
    const planeSize = (2 * RETICLE_RADIUS * 128) / TEXTURE_RING;
    this.ring = new Mesh(new PlaneGeometry(planeSize, planeSize), flatMaterial(pulseRingTexture()));
    this.ring.renderOrder = 10;
    this.reticleMesh = new Mesh(
      new PlaneGeometry(planeSize, planeSize),
      flatMaterial(reticleTexture(AIM_LOOKS.cream.base, AIM_LOOKS.cream.dot)),
    );
    this.reticleMesh.renderOrder = 11;
    this.reticle.add(this.ring, this.reticleMesh);
    this.reticle.visible = false;
    for (let i = 0; i < TRAIL_POOL; i++) {
      const ribbon = new Ribbon(TRAIL_POINTS, this.resolution, this.time, 7);
      this.trailRibbons.push(ribbon);
      this.scene.add(ribbon.mesh);
    }
    this.scene.add(this.path.mesh, this.reticle);
  }

  /** Tamaño del lienzo en píxeles CSS: los anchos de la cinta son en píxeles de pantalla. */
  setViewport(width: number, height: number, pixelRatio: number): void {
    this.pixelRatio = pixelRatio;
    this.resolution.set(Math.max(1, width * pixelRatio), Math.max(1, height * pixelRatio));
  }

  /** Tema de la mira (Tu mesa). Redibuja la retícula con sus colores. */
  setTheme(theme: AimTheme): void {
    if (theme === this.theme) return;
    this.theme = theme;
    const look = AIM_LOOKS[theme];
    const material = this.reticleMesh.material;
    material.map?.dispose();
    material.map = reticleTexture(look.base, look.dot);
    material.needsUpdate = true;
  }

  /** Late una vez, como al centrar el pulso: festeja un tema nuevo de la mira (Tu mesa). */
  pulse(): void {
    this.lock = 1;
  }

  /** El tema actual, para pruebas. */
  get currentTheme(): AimTheme {
    return this.theme;
  }

  private toneColor(tone: AimTone): string {
    return tone === 'close' ? AIM_LOOKS[this.theme].base : TONE[tone];
  }

  /** Con "sin destellos" el anillo cambia de color al centrar, pero no salta. */
  setFlashesEnabled(enabled: boolean): void {
    this.flashes = enabled;
  }

  /** ¿Hay algo que dibujar aunque no se esté apuntando? (una estela recogiéndose). */
  get hasTrails(): boolean {
    return this.trails.size > 0;
  }

  /**
   * Estela de las monedas en vuelo: sigue sus últimas posiciones, del color de la ficha, ancha en la moneda y fina en
   * la cola. Une la línea de tiro con el tiro: el jugador ve el camino que eligió convertirse en el vuelo.
   */
  setTrails(coins: readonly TrailCoin[]): void {
    for (const trail of this.trails.values()) trail.seen = false;
    for (const coin of coins) {
      const trail = this.trails.get(coin.id) ?? { points: [], coinType: coin.coinType, seen: false };
      trail.points = advanceTrail(trail.points, coin.position, TRAIL_POINTS);
      trail.seen = true;
      this.trails.set(coin.id, trail);
    }
    for (const [id, trail] of this.trails) {
      if (!trail.seen) trail.points = advanceTrail(trail.points, null, TRAIL_POINTS);
      if (trail.points.length < 2 && !trail.seen) this.trails.delete(id);
    }
    const active = [...this.trails.values()].filter((trail) => trail.points.length >= 2).slice(0, TRAIL_POOL);
    this.trailRibbons.forEach((ribbon, i) => {
      const trail = active[i];
      if (!trail) {
        ribbon.mesh.visible = false;
        return;
      }
      const color = TRAIL_COLOR[trail.coinType];
      ribbon.style(
        {
          widthStart: 2,
          widthEnd: 13,
          colorStart: color,
          colorEnd: PALETTE.cream,
          outlineWidth: 0,
          opacity: 0.85,
          dash: 1,
          gap: 0,
          speed: 0,
          fadeIn: 0.9,
          fadeStart: 1,
          chevron: 0,
        },
        this.pixelRatio,
      );
      ribbon.update(trail.points);
    });
  }

  /** Tono actual de la mira, para pruebas y depuración. */
  get tone(): AimTone | null {
    return this.lastTone;
  }

  /** Estado de la mira para pruebas: tono, brillo del centrado (0 a 1), escala del anillo y dónde está la retícula. */
  get state(): { tone: AimTone | null; lock: number; ring: number; reticle: { x: number; z: number } | null } {
    const reticle = this.reticle.visible ? { x: this.reticle.position.x, z: this.reticle.position.z } : null;
    return { tone: this.lastTone, lock: this.lock, ring: this.ringScale, reticle };
  }

  set(aim: AimVisual | null, dt: number): void {
    this.time.value += dt;
    if (!aim) {
      this.reticle.visible = false;
      this.path.mesh.visible = false;
      this.lastTone = null;
      this.lastPulse = null;
      this.lock = 0;
      return;
    }
    const charging = aim.pulse !== null;
    const tone = aimTone(aim.pulse, this.options.perfectWindow);
    this.lock = Math.max(0, this.lock - dt * 4);
    if (aim.pulse !== null && crossedCenter(this.lastPulse, aim.pulse, this.options.perfectWindow)) this.lock = 1;
    this.lastTone = tone;
    this.lastPulse = aim.pulse;

    // Camino sobre la mesa: el trazo principal. Tenue mientras se apunta; vivo y con el tono de la barra al cargar.
    this.path.style(
      {
        widthStart: charging ? 24 : 18,
        widthEnd: charging ? 14 : 10,
        colorStart: AIM_LOOKS[this.theme].base,
        colorEnd: charging ? this.toneColor(tone) : AIM_LOOKS[this.theme].base,
        outlineWidth: 0.22,
        opacity: charging ? 0.95 : 0.5,
        dash: 0.028,
        gap: 0.018,
        speed: charging ? 0.32 : 0.1,
        fadeIn: 0.06,
        fadeStart: 0.82,
        chevron: 0.016,
      },
      this.pixelRatio,
    );
    this.path.update(tablePath(aim.origin, aim.landing, this.options.tableHalf, this.options.surfaceY + 0.0008));
    // Retícula: acostada sobre la mesa, de frente a la cámara sobre la boca del sapo.
    this.reticle.visible = true;
    this.reticle.position.set(aim.point.x, aim.point.y + 0.001, aim.point.z);
    this.reticle.rotation.set(aim.onMouth ? 0 : -Math.PI / 2, 0, 0);
    this.reticleMesh.rotation.z = this.time.value * 0.7;

    // Anillo de pulso: solo mientras se carga.
    this.ring.visible = charging;
    if (charging) {
      const radius = pulseRingRadius(aim.pulse ?? 0, this.options.perfectWindow, RETICLE_RADIUS, PULSE_SPREAD);
      const pop = this.flashes ? 1 + 0.22 * this.lock * this.lock : 1;
      this.ringScale = (radius / RETICLE_RADIUS) * pop;
      this.ring.scale.setScalar(this.ringScale);
      this.ringColor.set(this.toneColor(tone)).lerp(this.lockColor, this.lock);
      this.ring.material.color.copy(this.ringColor);
      this.ring.material.opacity = 0.75 + 0.25 * Math.max(this.lock, tone === 'perfect' ? 1 : 0);
    }
  }
}
