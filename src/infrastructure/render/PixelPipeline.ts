import {
  DepthTexture,
  HalfFloatType,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three';
import type { PixelScale, SceneTuning } from '../../config/scene';
import { pixelTarget, type PixelTarget } from './pixelMath';

const VERTEX = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  #include <packing>
  uniform sampler2D tColor;
  uniform sampler2D tDepth;
  uniform vec2 uTargetSize;
  uniform float uFactor;
  uniform float uNear;
  uniform float uFar;
  uniform float uDitherNear;
  uniform float uDitherFar;
  uniform float uFarLevels;
  uniform float uFarDistance;

  // Matriz de Bayer 4 × 4 con aritmética, sin tablas.
  float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
  float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }

  vec3 toSRGB(vec3 c) {
    vec3 low = c * 12.92;
    vec3 high = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
    return mix(high, low, vec3(lessThanEqual(c, vec3(0.0031308))));
  }

  void main() {
    // Cada píxel del mundo ocupa exactamente uFactor × uFactor píxeles del canvas.
    vec2 pixel = floor(gl_FragCoord.xy / uFactor);
    vec2 uv = (pixel + 0.5) / uTargetSize;
    vec3 color = toSRGB(texture2D(tColor, uv).rgb);
    float depth = texture2D(tDepth, uv).x;
    float viewZ = -perspectiveDepthToViewZ(depth, uNear, uFar);
    float far = smoothstep(uFarDistance, uFarDistance * 1.7, viewZ);
    float dither = bayer4(pixel) - 0.5;
    color += dither * mix(uDitherNear, uDitherFar, far);
    vec3 posterized = floor(color * uFarLevels + 0.5) / uFarLevels;
    color = mix(color, posterized, far);
    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`;

/**
 * Render en dos capas: el mundo a baja resolución con filtro Nearest, escalado con un factor entero por un
 * shader propio, y encima la capa nativa (retícula y trayectoria) que nunca se pixela.
 */
export class PixelPipeline {
  private target: WebGLRenderTarget;
  private readonly quad: Mesh;
  private readonly quadScene = new Scene();
  private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material: ShaderMaterial;
  private current: PixelTarget = { width: 1, height: 1, factor: 1 };
  private scale: PixelScale;

  constructor(
    private readonly renderer: WebGLRenderer,
    tuning: SceneTuning,
  ) {
    this.scale = tuning.pixel.defaultScale;
    this.target = this.createTarget(1, 1);
    this.material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: this.target.texture },
        tDepth: { value: this.target.depthTexture },
        uTargetSize: { value: new Vector2(1, 1) },
        uFactor: { value: 1 },
        uNear: { value: tuning.camera.near },
        uFar: { value: tuning.camera.far },
        uDitherNear: { value: tuning.pixel.ditherNear },
        uDitherFar: { value: tuning.pixel.ditherFar },
        uFarLevels: { value: tuning.pixel.farLevels },
        uFarDistance: { value: tuning.pixel.farDistance },
      },
    });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  get pixelScale(): PixelScale {
    return this.scale;
  }

  get size(): PixelTarget {
    return this.current;
  }

  setPixelScale(scale: PixelScale): void {
    this.scale = scale;
    this.resize();
  }

  /** Recalcula el render del mundo para el tamaño actual del canvas. */
  resize(): void {
    const buffer = this.renderer.getDrawingBufferSize(new Vector2());
    const next = pixelTarget(buffer.x, buffer.y, this.renderer.getPixelRatio(), this.scale);
    if (next.width !== this.current.width || next.height !== this.current.height) {
      this.target.dispose();
      this.target.depthTexture?.dispose();
      this.target = this.createTarget(next.width, next.height);
      this.material.uniforms.tColor = { value: this.target.texture };
      this.material.uniforms.tDepth = { value: this.target.depthTexture };
    }
    this.current = next;
    (this.material.uniforms.uTargetSize?.value as Vector2).set(next.width, next.height);
    if (this.material.uniforms.uFactor) this.material.uniforms.uFactor.value = next.factor;
  }

  render(world: Scene, camera: PerspectiveCamera, overlay: Scene | null): void {
    const renderer = this.renderer;
    if (this.material.uniforms.uNear) this.material.uniforms.uNear.value = camera.near;
    if (this.material.uniforms.uFar) this.material.uniforms.uFar.value = camera.far;
    renderer.setRenderTarget(this.target);
    renderer.render(world, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.quadCamera);
    if (overlay) {
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(overlay, camera as Camera);
      renderer.autoClear = autoClear;
    }
  }

  dispose(): void {
    this.target.dispose();
    this.target.depthTexture?.dispose();
    this.material.dispose();
    this.quad.geometry.dispose();
  }

  private createTarget(width: number, height: number): WebGLRenderTarget {
    const supportsHalf =
      this.renderer.capabilities.isWebGL2 !== false && this.renderer.extensions.has('EXT_color_buffer_float');
    const target = new WebGLRenderTarget(width, height, {
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      type: supportsHalf ? HalfFloatType : UnsignedByteType,
      depthBuffer: true,
      samples: 0,
    });
    target.depthTexture = new DepthTexture(width, height);
    return target;
  }
}
