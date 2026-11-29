export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const inverseLerp = (a: number, b: number, value: number): number => (a === b ? 0 : (value - a) / (b - a));

export const remap = (value: number, inMin: number, inMax: number, outMin: number, outMax: number): number =>
  lerp(outMin, outMax, clamp(inverseLerp(inMin, inMax, value), 0, 1));

export const approxEqual = (a: number, b: number, epsilon = 1e-6): boolean => Math.abs(a - b) <= epsilon;

export const distance2D = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);

export const length3 = (v: Vec3): number => Math.hypot(v.x, v.y, v.z);

export const degToRad = (deg: number): number => (deg * Math.PI) / 180;
