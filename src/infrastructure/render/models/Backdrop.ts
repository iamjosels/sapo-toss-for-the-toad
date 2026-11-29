import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NearestFilter,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  type Material,
  type Texture,
} from 'three';
import type { Mood } from '../../../config/scene';
import { mulberry32 } from '../../../shared/rng';
import { blobTexture, neonTexture, posterTexture } from '../textures';

/**
 * "Temblor" PSX leve solo para la decoración: los vértices se ajustan a una grilla gruesa de pantalla.
 * La mesa, el sapo y las monedas nunca tiemblan porque confundiría la puntería.
 */
const withVertexSnap = <T extends Material>(material: T, grid = 180): T => {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
       gl_Position.xy = floor(gl_Position.xy / gl_Position.w * ${grid.toFixed(1)}) / ${grid.toFixed(1)} * gl_Position.w;`,
    );
  };
  return material;
};

const pixelCanvasTexture = (element: HTMLCanvasElement): Texture => {
  const texture = new CanvasTexture(element);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  return texture;
};

/** Pared de la cantina: parte alta pintada, zócalo oscuro y un filete crema, como en las chicherías. */
const wallTexture = (seed: number): Texture => {
  const element = document.createElement('canvas');
  element.width = 128;
  element.height = 96;
  const g = element.getContext('2d') as CanvasRenderingContext2D;
  const random = mulberry32(seed);
  g.fillStyle = '#34423D';
  g.fillRect(0, 0, 128, 96);
  // Zócalo de 0.45 m (los 3 m de pared son 96 px).
  g.fillStyle = '#4E241B';
  g.fillRect(0, 82, 128, 14);
  g.fillStyle = '#B9A47F';
  g.fillRect(0, 80, 128, 2);
  for (let i = 0; i < 320; i++) {
    g.fillStyle = random() < 0.5 ? 'rgba(0,0,0,0.14)' : 'rgba(255,240,210,0.05)';
    g.fillRect(Math.floor(random() * 128), Math.floor(random() * 96), 1 + Math.floor(random() * 3), 1);
  }
  return pixelCanvasTexture(element);
};

/** Lo que se ve por el ventanal: el cielo a la hora del barrio, su horizonte y la calle de enfrente. */
const streetTexture = (mood: Mood, seed: number): Texture => {
  const width = 384;
  const height = 168;
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  const g = element.getContext('2d') as CanvasRenderingContext2D;
  const random = mulberry32(seed);
  // Solo la mitad baja del ventanal entra en cámara: ahí va el cielo con el resplandor del barrio.
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, mood.skyTop);
  sky.addColorStop(0.42, mood.skyTop);
  sky.addColorStop(0.8, mood.skyBottom);
  sky.addColorStop(1, mood.skyBottom);
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);
  g.fillStyle = 'rgba(255,240,210,0.85)';
  for (let star = 0; star < mood.stars; star++) {
    g.fillRect(Math.floor(random() * width), 4 + Math.floor(random() * 70), 1, 1);
  }
  drawCelestial(g, mood, width, height);
  drawSkyline(g, mood, width, height, random);

  // Casas de enfrente con ventanas encendidas y fierros en los techos.
  let x = -4;
  while (x < width) {
    const w = 30 + Math.floor(random() * 40);
    const top = 118 + Math.floor(random() * 22);
    g.fillStyle = random() < 0.5 ? '#1B1411' : '#221915';
    g.fillRect(x, top, w, height - top);
    g.fillStyle = '#0E0A08';
    for (let b = 0; b < 4; b++) if (random() < 0.5) g.fillRect(x + 2 + Math.floor(random() * (w - 4)), top - 6, 1, 6);
    for (let wy = top + 6; wy < height - 22; wy += 12) {
      for (let wx = x + 4; wx < x + w - 8; wx += 11) {
        if (random() < mood.litWindows) {
          g.fillStyle = mood.windows[Math.floor(random() * mood.windows.length)] as string;
          g.fillRect(wx, wy, 5, 7);
        }
      }
    }
    x += w + 1;
  }
  // Vereda, poste con farol y gente en silueta.
  g.fillStyle = '#2B231D';
  g.fillRect(0, height - 10, width, 10);
  g.fillStyle = '#0B0807';
  g.fillRect(286, 96, 3, height - 100);
  g.fillRect(40, 104, 2, height - 108);
  g.fillRect(40, 104, 250, 1);
  const glow = g.createRadialGradient(287, 98, 2, 287, 98, 30);
  glow.addColorStop(0, 'rgba(255,226,160,0.95)');
  glow.addColorStop(1, 'rgba(255,226,160,0)');
  g.fillStyle = glow;
  g.fillRect(250, 66, 76, 64);
  g.fillStyle = '#0A0706';
  for (const [px, h] of [
    [70, 34],
    [86, 30],
    [318, 36],
  ] as const) {
    g.beginPath();
    g.arc(px, height - h - 6, 5, 0, Math.PI * 2);
    g.fill();
    g.fillRect(px - 6, height - h - 2, 12, h - 4);
  }
  return pixelCanvasTexture(element);
};

/** Sol bajo con resplandor o luna con halo, en píxeles grandes. */
const drawCelestial = (g: CanvasRenderingContext2D, mood: Mood, width: number, height: number): void => {
  const { kind, color, radius } = mood.celestial;
  if (kind === 'none') return;
  const cx = Math.round(mood.celestial.x * width);
  const cy = Math.round(mood.celestial.y * height);
  const halo = g.createRadialGradient(cx, cy, radius * 0.6, cx, cy, radius * (kind === 'sun' ? 3.6 : 2.6));
  halo.addColorStop(0, kind === 'sun' ? 'rgba(255,214,140,0.55)' : 'rgba(220,226,255,0.35)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = halo;
  g.fillRect(cx - radius * 4, cy - radius * 4, radius * 8, radius * 8);
  g.fillStyle = color;
  g.beginPath();
  g.arc(cx, cy, radius, 0, Math.PI * 2);
  g.fill();
  if (kind === 'moon') {
    // Manchas de la luna.
    g.fillStyle = 'rgba(120,130,170,0.35)';
    g.fillRect(cx - 5, cy - 3, 4, 3);
    g.fillRect(cx + 2, cy + 2, 3, 3);
  } else {
    // Franjas de bruma cruzando el sol, como en el atardecer limeño.
    g.fillStyle = 'rgba(160,70,60,0.45)';
    g.fillRect(cx - radius - 6, cy + 4, radius * 2 + 12, 2);
    g.fillRect(cx - radius - 2, cy + 10, radius * 2 + 4, 2);
  }
};

/** El horizonte de cada barrio, en silueta detrás de las casas. */
const drawSkyline = (
  g: CanvasRenderingContext2D,
  mood: Mood,
  width: number,
  height: number,
  random: () => number,
): void => {
  if (mood.skyline === 'hill') {
    // Cerro San Cristóbal con su cruz y el Puente de Piedra en arcos.
    g.fillStyle = '#2A1B26';
    g.beginPath();
    g.moveTo(0, 122);
    g.lineTo(70, 96);
    g.lineTo(150, 72);
    g.lineTo(196, 66);
    g.lineTo(250, 84);
    g.lineTo(330, 104);
    g.lineTo(width, 116);
    g.lineTo(width, height);
    g.lineTo(0, height);
    g.closePath();
    g.fill();
    g.fillStyle = '#1A1016';
    g.fillRect(193, 46, 3, 20);
    g.fillRect(187, 52, 15, 3);
    g.fillStyle = '#3A2530';
    for (let arch = 0; arch < 5; arch++) {
      const ax = 8 + arch * 30;
      g.fillRect(ax, 112, 30, 6);
      g.fillRect(ax, 112, 4, 14);
    }
    return;
  }
  if (mood.skyline === 'balconies') {
    // Casonas coloniales con balcones de cajón y la cúpula de una iglesia.
    g.fillStyle = '#151426';
    g.beginPath();
    g.arc(300, 92, 18, Math.PI, 0);
    g.fill();
    g.fillRect(282, 92, 36, 40);
    g.fillRect(298, 64, 4, 10);
    let x = 0;
    while (x < width) {
      const w = 46 + Math.floor(random() * 26);
      const top = 92 + Math.floor(random() * 14);
      g.fillStyle = '#1B1830';
      g.fillRect(x, top, w, height - top);
      // Balcón de cajón: una caja saliente con celosía encendida.
      g.fillStyle = '#2A2440';
      g.fillRect(x + 8, top + 8, w - 16, 12);
      g.fillStyle = 'rgba(247,201,72,0.55)';
      for (let lx = x + 10; lx < x + w - 10; lx += 4) g.fillRect(lx, top + 10, 2, 7);
      x += w + 3;
    }
    return;
  }
  // La Victoria: edificios altos con letreros luminosos en la calle.
  let x = -6;
  const signs = ['#FF2E88', '#19D3C5', '#FFE14D', '#FF8A1F'];
  while (x < width) {
    const w = 34 + Math.floor(random() * 30);
    const top = 70 + Math.floor(random() * 30);
    g.fillStyle = '#120A12';
    g.fillRect(x, top, w, height - top);
    if (random() < 0.7) {
      const color = signs[Math.floor(random() * signs.length)] as string;
      const sw = 14 + Math.floor(random() * (w - 18));
      const sy = top + 8 + Math.floor(random() * 22);
      g.fillStyle = color;
      g.globalAlpha = 0.85;
      g.fillRect(x + 4, sy, sw, 6);
      g.globalAlpha = 0.25;
      g.fillRect(x + 2, sy - 2, sw + 4, 10);
      g.globalAlpha = 1;
    }
    x += w + 2;
  }
};

/** Garúa: rayas finas y transparentes que se deslizan sobre el vidrio del ventanal. */
const garuaTexture = (seed: number): Texture => {
  const element = document.createElement('canvas');
  element.width = 128;
  element.height = 128;
  const g = element.getContext('2d') as CanvasRenderingContext2D;
  const random = mulberry32(seed);
  g.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(random() * 128);
    const y = Math.floor(random() * 128);
    const length = 3 + Math.floor(random() * 6);
    g.fillStyle = `rgba(210,225,255,${(0.25 + random() * 0.35).toFixed(2)})`;
    g.fillRect(x, y, 1, length);
  }
  const texture = pixelCanvasTexture(element);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(3, 1.6);
  return texture;
};

/**
 * El fondo: la pared de la cantina detrás de la mesa, con su ventanal a la calle, afiches chicha, jabas y
 * el letrero de neón. Desde la altura del lanzador se ve el primer metro de la pared, así que todo lo
 * importante está ahí. La luz del barrio (color script) cambia la calle del ventanal y el color del neón.
 */
export class Backdrop {
  readonly group = new Group();
  private readonly street: MeshBasicMaterial;
  private readonly wall: MeshBasicMaterial;
  private readonly neon: Mesh;
  private readonly neonGlow: Mesh;
  private readonly posterMaterials: MeshBasicMaterial[] = [];
  private readonly garua: Mesh;
  private readonly textures: Texture[] = [];
  private neonKey = '';
  private postersKey = '';
  /** Parpadeo del neón; se apaga con la opción "sin destellos". */
  flicker = true;

  constructor(seed = 1961) {
    this.group.name = 'backdrop';
    const random = mulberry32(seed);
    const floorY = -0.9;
    const wallZ = -1.55;
    const plane = new PlaneGeometry(1, 1);

    this.wall = withVertexSnap(new MeshBasicMaterial({ map: this.keep(wallTexture(seed)) }));
    const wall = new Mesh(plane, this.wall);
    wall.scale.set(7, 3, 1);
    wall.position.set(0, floorY + 1.5, wallZ);
    this.group.add(wall);

    // Ventanal a la calle con marco de madera.
    this.street = new MeshBasicMaterial({});
    // El ventanal queda centrado detrás del sapo: la luz de la calle lo enmarca.
    const sill = 0.22;
    const openingHeight = 1.1;
    const opening = new Mesh(plane, this.street);
    opening.scale.set(2.0, openingHeight, 1);
    opening.position.set(0, floorY + sill + openingHeight / 2, wallZ + 0.004);
    this.group.add(opening);
    const frameMaterial = withVertexSnap(new MeshLambertMaterial({ color: new Color('#3A2416') }));
    const midY = floorY + sill + openingHeight / 2;
    const frameParts: [number, number, number, number][] = [
      [0, floorY + sill - 0.02, 2.1, 0.06],
      [-1.02, midY, 0.07, openingHeight + 0.08],
      [1.02, midY, 0.07, openingHeight + 0.08],
      [-0.34, midY, 0.035, openingHeight],
      [0.34, midY, 0.035, openingHeight],
    ];
    for (const [x, y, w, h] of frameParts) {
      const part = new Mesh(new BoxGeometry(w, h, 0.04), frameMaterial);
      part.position.set(x, y, wallZ + 0.02);
      this.group.add(part);
    }

    // Afiches chicha pegados en la pared, a la altura que se ve. Cada barrio pega los suyos (ver `setMood`).
    const posterSpots = [
      { x: -1.18, y: 0.42, r: -0.05 },
      { x: 1.18, y: 0.44, r: 0.04 },
      { x: 1.62, y: 0.4, r: -0.03 },
      { x: -2.25, y: 0.44, r: 0.04 },
    ];
    for (const poster of posterSpots) {
      const material = new MeshBasicMaterial({ color: new Color('#B8B0A4') });
      this.posterMaterials.push(material);
      const mesh = new Mesh(plane, withVertexSnap(material));
      mesh.scale.set(0.16, 0.22, 1);
      mesh.position.set(poster.x, floorY + poster.y, wallZ + 0.006);
      mesh.rotation.z = poster.r;
      this.group.add(mesh);
    }

    // Jabas apiladas y una banca.
    const crateMaterials = ['#5E2419', '#6A4E17'].map((hex) =>
      withVertexSnap(new MeshLambertMaterial({ color: new Color(hex) })),
    );
    const crate = new BoxGeometry(0.34, 0.2, 0.26);
    for (const stack of [
      { x: -2.75, n: 3 },
      { x: 2.2, n: 2 },
      { x: 2.56, n: 3 },
    ]) {
      for (let i = 0; i < stack.n; i++) {
        const mesh = new Mesh(crate, crateMaterials[(i + Math.floor(random() * 2)) % 2]);
        mesh.position.set(stack.x + (random() - 0.5) * 0.03, floorY + 0.1 + i * 0.2, wallZ + 0.2);
        mesh.rotation.y = (random() - 0.5) * 0.12;
        this.group.add(mesh);
      }
    }
    const benchMaterial = withVertexSnap(new MeshLambertMaterial({ color: new Color('#4A2C17') }));
    const seat = new Mesh(new BoxGeometry(1.0, 0.05, 0.3), benchMaterial);
    seat.position.set(-1.75, floorY + 0.34, wallZ + 0.22);
    this.group.add(seat);
    for (const dx of [-0.45, 0.45]) {
      const leg = new Mesh(new BoxGeometry(0.05, 0.34, 0.26), benchMaterial);
      leg.position.set(-1.75 + dx, floorY + 0.17, wallZ + 0.22);
      this.group.add(leg);
    }

    // Letrero de neón colgado en el ventanal, como en las chicherías, con su resplandor.
    this.neonGlow = new Mesh(
      plane,
      new MeshBasicMaterial({
        map: this.keep(blobTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)')),
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    this.neonGlow.scale.set(0.62, 0.24, 1);
    this.neonGlow.position.set(-0.62, floorY + 0.72, wallZ + 0.05);
    this.group.add(this.neonGlow);
    this.neon = new Mesh(plane, new MeshBasicMaterial({ transparent: true, depthWrite: false }));
    this.neon.scale.set(0.38, 0.095, 1);
    this.neon.position.set(-0.62, floorY + 0.72, wallZ + 0.055);
    this.group.add(this.neon);

    // Garúa sobre el vidrio del ventanal: solo se ve en la madrugada.
    this.garua = new Mesh(
      plane,
      new MeshBasicMaterial({
        map: this.keep(garuaTexture(seed + 5)),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.garua.scale.set(2.0, openingHeight, 1);
    this.garua.position.set(0, floorY + sill + openingHeight / 2, wallZ + 0.03);
    this.garua.visible = false;
    this.group.add(this.garua);
  }

  setMood(mood: Mood, seed: number): void {
    this.street.map?.dispose();
    this.street.map = streetTexture(mood, seed);
    this.street.needsUpdate = true;
    this.wall.color.set(mood.wall);
    const neonKey = `${mood.neonText}|${mood.neon}`;
    if (this.neonKey !== neonKey) {
      this.neonKey = neonKey;
      const neonMaterial = this.neon.material as MeshBasicMaterial;
      neonMaterial.map?.dispose();
      neonMaterial.map = neonTexture(mood.neonText, mood.neon, 512, 128);
      neonMaterial.needsUpdate = true;
      (this.neonGlow.material as MeshBasicMaterial).color.set(mood.neon);
    }
    const postersKey = `${mood.name}|${mood.neonText}`;
    if (this.postersKey !== postersKey) {
      this.postersKey = postersKey;
      this.posterMaterials.forEach((material, i) => {
        const poster = mood.posters[i % mood.posters.length];
        if (!poster) return;
        material.map?.dispose();
        material.map = posterTexture(poster.lines, poster.bg, poster.stripe, poster.ink);
        material.needsUpdate = true;
      });
    }
    this.garuaDensity = mood.garua;
    this.garua.visible = mood.garua > 0;
    (this.garua.material as MeshBasicMaterial).opacity = mood.garua * 0.8;
  }

  private garuaDensity = 0;

  /** El neón parpadea muy de vez en cuando, para que la cantina respire. La garúa resbala por el vidrio. */
  update(time: number): void {
    const flicker = this.flicker && (Math.sin(time * 23) > 0.97 || Math.sin(time * 3.1) > 0.995);
    (this.neon.material as MeshBasicMaterial).opacity = flicker ? 0.45 : 1;
    (this.neonGlow.material as MeshBasicMaterial).opacity = flicker ? 0.1 : 0.35;
    if (this.garuaDensity > 0) {
      const map = (this.garua.material as MeshBasicMaterial).map;
      if (map) map.offset.y = (time * 0.35) % 1;
    }
  }

  private keep<T extends Texture>(texture: T): T {
    this.textures.push(texture);
    return texture;
  }
}
