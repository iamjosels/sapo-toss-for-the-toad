/** Desplazamiento de una sacudida en un instante: ruido determinista que decae a cero al final. */
export const shakeOffset = (
  elapsed: number,
  duration: number,
  amplitude: number,
  seed = 1,
): { x: number; y: number } => {
  if (elapsed >= duration || duration <= 0) return { x: 0, y: 0 };
  const decay = (1 - elapsed / duration) ** 2;
  const t = elapsed * 60;
  return {
    x: Math.sin(t * 1.9 + seed) * amplitude * decay,
    y: Math.cos(t * 2.3 + seed * 1.7) * amplitude * decay,
  };
};
