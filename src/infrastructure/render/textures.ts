import { CanvasTexture, NearestFilter, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import { mulberry32 } from '../../shared/rng';

const canvas = (width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  const context = element.getContext('2d');
  if (!context) throw new Error('Canvas 2D no disponible');
  return [element, context];
};

const pixelTexture = (element: HTMLCanvasElement, repeat = false): CanvasTexture => {
  const texture = new CanvasTexture(element);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
};

const hexToRgb = (hex: string): [number, number, number] => {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const shade = (hex: string, amount: number): string => {
  const [r, g, b] = hexToRgb(hex);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c * (1 + amount))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
};

/** Madera de tablones con veta, pequeña y sin filtrado (estilo PSX limpio). Determinista. */
export const woodTexture = (base: string, planks: number, seed: number, size = 128): Texture => {
  const [element, g] = canvas(size, size);
  const random = mulberry32(seed);
  const plankWidth = size / planks;
  for (let p = 0; p < planks; p++) {
    g.fillStyle = shade(base, (random() - 0.5) * 0.18);
    g.fillRect(Math.round(p * plankWidth), 0, Math.ceil(plankWidth), size);
    for (let line = 0; line < 7; line++) {
      const x = p * plankWidth + random() * plankWidth;
      g.fillStyle = shade(base, -0.12 - random() * 0.12);
      for (let y = 0; y < size; y += 1) {
        const wobble = Math.sin((y + line * 17) * 0.09 + p) * 1.2;
        if (random() > 0.18) g.fillRect(Math.round(x + wobble), y, 1, 1);
      }
    }
    g.fillStyle = shade(base, -0.45);
    g.fillRect(Math.round(p * plankWidth), 0, 1, size);
    for (let knot = 0; knot < 1 + Math.floor(random() * 2); knot++) {
      const kx = p * plankWidth + 3 + random() * (plankWidth - 6);
      const ky = random() * size;
      g.fillStyle = shade(base, -0.3);
      g.beginPath();
      g.ellipse(kx, ky, 1.6, 3, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  return pixelTexture(element, true);
};

/**
 * Madera pintada a la chicha: fondo magenta con franjas amarillas y turquesa y algo de veta que se asoma, como las
 * mesas de feria pintadas a mano.
 */
export const paintedTexture = (seed: number, size = 64): Texture => {
  const [element, g] = canvas(size, size);
  const random = mulberry32(seed);
  g.fillStyle = '#D9246F';
  g.fillRect(0, 0, size, size);
  const band = size / 8;
  for (let i = 0; i < 8; i++) {
    if (i % 4 === 1) g.fillStyle = '#FFD93B';
    else if (i % 4 === 3) g.fillStyle = '#19C2B5';
    else continue;
    g.fillRect(0, Math.round(i * band), size, Math.ceil(band * 0.7));
  }
  // Pintura gastada: la veta de la madera se ve por partes.
  for (let n = 0; n < size * 3; n++) {
    g.fillStyle = `rgba(74, 44, 23, ${0.18 + random() * 0.2})`;
    g.fillRect(Math.floor(random() * size), Math.floor(random() * size), 1 + Math.floor(random() * 3), 1);
  }
  return pixelTexture(element, true);
};

/** Cara de una moneda: disco con su color, un aro y el símbolo de la ficha. */
export const coinFaceTexture = (face: string, rim: string, ink: string, symbol: string): Texture => {
  const size = 64;
  const [element, g] = canvas(size, size);
  const c = size / 2;
  g.fillStyle = rim;
  g.fillRect(0, 0, size, size);
  const gradient = g.createRadialGradient(c - 8, c - 10, 4, c, c, c);
  gradient.addColorStop(0, shade(face, 0.25));
  gradient.addColorStop(0.7, face);
  gradient.addColorStop(1, shade(face, -0.2));
  g.fillStyle = gradient;
  g.beginPath();
  g.arc(c, c, c - 5, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = shade(face, -0.35);
  g.lineWidth = 2;
  g.beginPath();
  g.arc(c, c, c - 10, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = ink;
  g.font = `bold ${symbol.length > 1 ? 24 : 30}px sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(symbol, c, c + 1);
  return pixelTexture(element);
};

/** Cielo del barrio: degradado vertical con algunas estrellas. */
export const skyTexture = (top: string, bottom: string, seed: number): Texture => {
  const [element, g] = canvas(4, 128);
  const gradient = g.createLinearGradient(0, 0, 0, 128);
  gradient.addColorStop(0, top);
  gradient.addColorStop(0.55, shade(top, 0.25));
  gradient.addColorStop(1, bottom);
  g.fillStyle = gradient;
  g.fillRect(0, 0, 4, 128);
  const random = mulberry32(seed);
  g.fillStyle = 'rgba(255,240,210,0.7)';
  for (let i = 0; i < 3; i++) g.fillRect(Math.floor(random() * 4), Math.floor(random() * 40), 1, 1);
  const texture = pixelTexture(element);
  texture.magFilter = NearestFilter;
  return texture;
};

/** Letrero de neón con contorno brillante sobre fondo transparente. */
export const neonTexture = (text: string, color: string, width = 256, height = 64): Texture => {
  const [element, g] = canvas(width, height);
  g.clearRect(0, 0, width, height);
  // El texto se achica si no entra: cada barrio tiene su letrero y no todos miden lo mismo.
  let size = Math.floor(height * 0.62);
  g.font = `bold ${size}px Anton, Impact, sans-serif`;
  const room = width - 28;
  const measured = g.measureText(text).width;
  if (measured > room) {
    size = Math.floor((size * room) / measured);
    g.font = `bold ${size}px Anton, Impact, sans-serif`;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = color;
  g.shadowBlur = 14;
  g.lineWidth = 4;
  g.strokeStyle = color;
  g.strokeText(text, width / 2, height / 2 + 2);
  g.shadowBlur = 4;
  g.fillStyle = '#FFF6F0';
  g.fillText(text, width / 2, height / 2 + 2);
  const texture = new CanvasTexture(element);
  texture.colorSpace = SRGBColorSpace;
  return texture;
};

/**
 * Frente de cajón con su número tallado en la madera. Antes iba pintado en amarillo sobre un material sin luz:
 * brillaba igual en la penumbra y competía con la barra de pulso, los botones del título y los del resumen.
 */
export const drawerTexture = (number: number, wood: string): Texture => {
  const [element, g] = canvas(48, 32);
  g.fillStyle = shade(wood, -0.08);
  g.fillRect(0, 0, 48, 32);
  g.strokeStyle = shade(wood, -0.45);
  g.lineWidth = 2;
  g.strokeRect(2, 2, 44, 28);
  g.font = 'bold 14px Anton, Impact, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // Tallado: el borde de abajo agarra luz y el hueco queda en sombra.
  g.fillStyle = shade(wood, 0.18);
  g.fillText(String(number), 24.5, 17);
  g.fillStyle = shade(wood, -0.5);
  g.fillText(String(number), 24, 16);
  return pixelTexture(element);
};

/** Mancha radial suave para sombras circulares y brillos. */
export const blobTexture = (inner = 'rgba(0,0,0,1)', outer = 'rgba(0,0,0,0)'): Texture => {
  const [element, g] = canvas(32, 32);
  const gradient = g.createRadialGradient(16, 16, 2, 16, 16, 16);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(1, outer);
  g.fillStyle = gradient;
  g.fillRect(0, 0, 32, 32);
  const texture = new CanvasTexture(element);
  texture.colorSpace = SRGBColorSpace;
  return texture;
};

/** Afiche chicha: fondo fluorescente, letras negras gruesas y franjas de color. */
export const posterTexture = (
  lines: readonly string[],
  background: string,
  stripe: string,
  ink = '#120C08',
): Texture => {
  const width = 64;
  const height = 88;
  const [element, g] = canvas(width, height);
  g.fillStyle = background;
  g.fillRect(0, 0, width, height);
  g.fillStyle = stripe;
  g.fillRect(0, height - 12, width, 6);
  g.fillRect(0, 4, width, 4);
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const size = Math.floor((height - 30) / Math.max(1, lines.length));
  lines.forEach((line, i) => {
    g.font = `bold ${Math.min(22, size)}px Anton, Impact, sans-serif`;
    g.fillText(line, width / 2, 18 + size * (i + 0.5), width - 6);
  });
  return pixelTexture(element);
};

/**
 * Banderita de papel picado en blanco (el color va por instancia): rectángulo con borde de picos abajo y calados
 * en forma de flor y rombos. El alfa recorta los calados.
 */
export const papelPicadoTexture = (): Texture => {
  const [element, g] = canvas(24, 30);
  g.fillStyle = '#FFFFFF';
  g.fillRect(0, 0, 24, 24);
  for (let x = 0; x < 24; x += 4) {
    g.beginPath();
    g.moveTo(x, 24);
    g.lineTo(x + 2, 29);
    g.lineTo(x + 4, 24);
    g.fill();
  }
  g.globalCompositeOperation = 'destination-out';
  // Flor del centro y rombos de las esquinas.
  g.beginPath();
  g.arc(12, 12, 3, 0, Math.PI * 2);
  g.fill();
  for (const [x, y] of [
    [12, 5],
    [12, 19],
    [5, 12],
    [19, 12],
  ] as const) {
    g.fillRect(x - 1, y - 1, 2, 2);
  }
  for (const [x, y] of [
    [4, 4],
    [20, 4],
    [4, 20],
    [20, 20],
  ] as const) {
    g.beginPath();
    g.moveTo(x, y - 2);
    g.lineTo(x + 2, y);
    g.lineTo(x, y + 2);
    g.lineTo(x - 2, y);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  return pixelTexture(element);
};

/** Cohete que revienta: anillos de chispas en blanco (el color va en el material) con un centro brillante. */
export const fireworkTexture = (): Texture => {
  const [element, g] = canvas(64, 64);
  g.clearRect(0, 0, 64, 64);
  const random = mulberry32(31);
  for (const [radius, sparks, size] of [
    [28, 22, 2],
    [19, 16, 2],
    [10, 10, 1],
  ] as const) {
    for (let i = 0; i < sparks; i++) {
      const angle = (i / sparks) * Math.PI * 2 + random() * 0.2;
      const r = radius - random() * 3;
      g.fillStyle = `rgba(255,255,255,${(0.6 + random() * 0.4).toFixed(2)})`;
      g.fillRect(Math.round(32 + Math.cos(angle) * r), Math.round(32 + Math.sin(angle) * r), size, size);
      // Estela hacia el centro.
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(Math.round(32 + Math.cos(angle) * r * 0.8), Math.round(32 + Math.sin(angle) * r * 0.8), 1, 1);
    }
  }
  const core = g.createRadialGradient(32, 32, 0, 32, 32, 8);
  core.addColorStop(0, 'rgba(255,255,255,0.9)');
  core.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = core;
  g.fillRect(24, 24, 16, 16);
  return pixelTexture(element);
};

/** Gorro de fiesta: franjas diagonales magenta, amarillo y turquesa. */
export const partyHatTexture = (): Texture => {
  const [element, g] = canvas(32, 32);
  const colors = ['#FF2E88', '#FFE14D', '#19D3C5'];
  for (let i = -32; i < 64; i += 6) {
    g.fillStyle = colors[((i + 32) / 6) % colors.length] as string;
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 6, 0);
    g.lineTo(i + 6 + 32, 32);
    g.lineTo(i + 32, 32);
    g.fill();
  }
  return pixelTexture(element, true);
};
