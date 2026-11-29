import {
  Color,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  type IUniform,
  type Material,
  type Texture,
} from 'three';
import { COINS } from '../../config/coins';
import { COIN_LOOK, PALETTE } from '../../config/scene';
import { COIN_TYPES, type CoinType, type TableFinish } from '../../domain/types';
import { blobTexture, coinFaceTexture, paintedTexture, woodTexture } from './textures';

interface FinishSet {
  readonly top: Texture;
  readonly wood: Texture;
  readonly dark: Texture;
}

/** Ancho de la franja de luz que pinta la mesa al cambiar de acabado, en fracción del recorrido. */
const SWEEP_EDGE = 0.05;

/**
 * Barrido de Tu mesa: la madera nueva entra pintando la mesa en diagonal, de la esquina de adelante a la izquierda
 * a la de atrás a la derecha, con un filo de luz amarilla. Se agrega al shader Lambert de la madera: mientras
 * `uSweep` está entre 0 y 1, cada píxel ya alcanzado por el frente muestra la textura de `uSweepMap`.
 */
const withFinishSweep = (
  material: MeshLambertMaterial,
  shared: { progress: IUniform<number>; span: IUniform<number>; edge: IUniform<Color> },
  next: IUniform<Texture | null>,
): void => {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSweep = shared.progress;
    shader.uniforms.uSweepSpan = shared.span;
    shader.uniforms.uSweepEdge = shared.edge;
    shader.uniforms.uSweepMap = next;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSweepWorld;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 sweepLocal = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          sweepLocal = instanceMatrix * sweepLocal;
        #endif
        vSweepWorld = ( modelMatrix * sweepLocal ).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSweepWorld;
        uniform float uSweep;
        uniform float uSweepSpan;
        uniform vec3 uSweepEdge;
        uniform sampler2D uSweepMap;`,
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          if ( uSweep > 0.0 && uSweep < 1.0 ) {
            float along = ( vSweepWorld.x - vSweepWorld.z ) / uSweepSpan;
            float front = mix( -1.15, 1.15, uSweep );
            float painted = 1.0 - smoothstep( front - 0.015, front + 0.015, along );
            sampledDiffuseColor = mix( sampledDiffuseColor, texture2D( uSweepMap, vMapUv ), painted );
            float edge = 1.0 - smoothstep( 0.0, ${SWEEP_EDGE.toFixed(3)}, abs( along - front ) );
            totalEmissiveRadiance += uSweepEdge * edge;
          }
          diffuseColor *= sampledDiffuseColor;
        #endif`,
      );
  };
};

export interface CoinMaterials {
  readonly side: Material;
  readonly face: Material;
}

/**
 * Materiales compartidos de la escena. Se crean una sola vez y se reutilizan en todas las mallas:
 * así reiniciar la partida no crea objetos nuevos ni deja fugas.
 */
export class Materials {
  readonly woodTop: MeshLambertMaterial;
  readonly wood: MeshLambertMaterial;
  readonly woodDark: MeshLambertMaterial;
  readonly bronze: MeshPhongMaterial;
  readonly bronzeDeep: MeshPhongMaterial;
  readonly patina: MeshPhongMaterial;
  readonly metal: MeshPhongMaterial;
  readonly hole: MeshBasicMaterial;
  readonly holeRim: MeshPhongMaterial;
  /** Aro dorado: brilla un poco por sí mismo para leerse como mejora aun en la penumbra. */
  readonly goldRim: MeshPhongMaterial;
  readonly mouth: MeshBasicMaterial;
  readonly mouthRim: MeshBasicMaterial;
  readonly pupil: MeshBasicMaterial;
  readonly sparkle: MeshBasicMaterial;
  readonly floor: MeshLambertMaterial;
  readonly coinShadow: MeshBasicMaterial;
  readonly coins: { readonly [K in CoinType]: CoinMaterials };
  private readonly textures: Texture[] = [];
  private readonly classic: FinishSet;
  private readonly finishes = new Map<TableFinish, FinishSet>();
  private readonly sweep = {
    progress: { value: 0 } as IUniform<number>,
    span: { value: 1 } as IUniform<number>,
    edge: { value: new Color(PALETTE.yellow).multiplyScalar(0.85) } as IUniform<Color>,
  };
  private readonly sweepMaps: {
    top: IUniform<Texture | null>;
    wood: IUniform<Texture | null>;
    dark: IUniform<Texture | null>;
  };

  constructor() {
    const top = this.keep(woodTexture(PALETTE.wood, 6, 11));
    top.repeat.set(1, 1);
    this.woodTop = new MeshLambertMaterial({ map: top });
    this.wood = new MeshLambertMaterial({ map: this.keep(woodTexture(PALETTE.woodLight, 4, 23, 64)) });
    this.woodDark = new MeshLambertMaterial({ map: this.keep(woodTexture(PALETTE.woodDark, 3, 37, 64)) });
    this.classic = { top, wood: this.wood.map as Texture, dark: this.woodDark.map as Texture };
    this.finishes.set('classic', this.classic);
    this.sweepMaps = { top: { value: top }, wood: { value: this.classic.wood }, dark: { value: this.classic.dark } };
    withFinishSweep(this.woodTop, this.sweep, this.sweepMaps.top);
    withFinishSweep(this.wood, this.sweep, this.sweepMaps.wood);
    withFinishSweep(this.woodDark, this.sweep, this.sweepMaps.dark);
    this.bronze = new MeshPhongMaterial({
      color: new Color('#C98A45'),
      specular: new Color(PALETTE.bronzeLight),
      shininess: 48,
      flatShading: true,
    });
    this.bronzeDeep = new MeshPhongMaterial({
      color: new Color(PALETTE.bronzeDeep),
      specular: new Color(PALETTE.bronze),
      shininess: 24,
      flatShading: true,
    });
    this.patina = new MeshPhongMaterial({
      color: new Color(PALETTE.patina),
      specular: new Color('#9ED9B8'),
      shininess: 36,
      flatShading: true,
    });
    this.metal = new MeshPhongMaterial({
      color: new Color(PALETTE.metal),
      specular: new Color(PALETTE.metalLight),
      shininess: 70,
      flatShading: true,
    });
    this.hole = new MeshBasicMaterial({ color: new Color(PALETTE.hole) });
    this.holeRim = new MeshPhongMaterial({
      color: new Color('#9C7444'),
      specular: new Color(PALETTE.bronzeHi),
      shininess: 60,
      flatShading: true,
    });
    this.goldRim = new MeshPhongMaterial({
      color: new Color(PALETTE.yellow),
      emissive: new Color('#7A5300'),
      specular: new Color('#FFF6C8'),
      shininess: 90,
      flatShading: true,
    });
    this.mouth = new MeshBasicMaterial({ color: new Color('#140D07') });
    this.mouthRim = new MeshBasicMaterial({ color: new Color(PALETTE.yellow) });
    this.pupil = new MeshBasicMaterial({ color: new Color('#140D07') });
    this.sparkle = new MeshBasicMaterial({ color: new Color('#FFF3B0') });
    this.floor = new MeshLambertMaterial({ map: this.keep(woodTexture('#2A1E15', 8, 5, 64)) });
    this.coinShadow = new MeshBasicMaterial({
      map: this.keep(blobTexture('rgba(10,6,3,1)', 'rgba(10,6,3,0)')),
      transparent: true,
      depthWrite: false,
    });

    const coins = {} as Record<CoinType, CoinMaterials>;
    for (const type of COIN_TYPES) {
      const look = COIN_LOOK[type];
      const faceTexture = this.keep(coinFaceTexture(look.face, look.rim, look.ink, COINS[type].symbol));
      coins[type] = {
        side: new MeshPhongMaterial({ color: new Color(look.rim), specular: new Color('#FFF3B0'), shininess: 80 }),
        face: new MeshPhongMaterial({ map: faceTexture, specular: new Color('#FFF3B0'), shininess: 70 }),
      };
    }
    this.coins = coins;
  }

  /**
   * Acabado de la mesa (Tu mesa). Cambia las texturas de la tapa, los cantos y la madera oscura (bordes, cajonera y
   * patas). Las texturas se arman una vez por acabado y se guardan.
   */
  setTableFinish(finish: TableFinish): void {
    const set = this.finishSet(finish);
    // Las tres maderas siempre tienen textura: cambiar cuál no recompila el shader.
    this.woodTop.map = set.top;
    this.wood.map = set.wood;
    this.woodDark.map = set.dark;
    this.sweep.progress.value = 0;
  }

  /** Prepara el barrido hacia otro acabado; `finishSweep` lo avanza y `setTableFinish` lo cierra. */
  startFinishSweep(finish: TableFinish, span: number): void {
    const set = this.finishSet(finish);
    this.sweepMaps.top.value = set.top;
    this.sweepMaps.wood.value = set.wood;
    this.sweepMaps.dark.value = set.dark;
    this.sweep.span.value = span;
    this.sweep.progress.value = 0;
  }

  /** Avance del barrido, de 0 a 1. */
  set finishSweep(progress: number) {
    this.sweep.progress.value = Math.max(0, Math.min(1, progress));
  }

  private finishSet(finish: TableFinish): FinishSet {
    const set = this.finishes.get(finish) ?? this.buildFinish(finish);
    this.finishes.set(finish, set);
    return set;
  }

  private buildFinish(finish: TableFinish): FinishSet {
    if (finish === 'walnut') {
      return {
        // Nogal: bastante más oscuro y frío que el cedro, para que se note aun con la luz cálida de la lámpara.
        top: this.keep(woodTexture('#3A2318', 6, 11)),
        wood: this.keep(woodTexture('#46291B', 4, 23, 64)),
        dark: this.keep(woodTexture('#1F120B', 3, 37, 64)),
      };
    }
    if (finish === 'chicha') {
      // La tapa sigue siendo de cedro: las monedas se leen mejor sobre madera que sobre franjas.
      return {
        top: this.classic.top,
        wood: this.keep(paintedTexture(23)),
        dark: this.keep(paintedTexture(37)),
      };
    }
    return this.classic;
  }

  dispose(): void {
    for (const texture of this.textures) texture.dispose();
    for (const value of Object.values(this)) {
      if (value && typeof value === 'object' && 'dispose' in value && typeof value.dispose === 'function')
        value.dispose();
    }
    for (const coin of Object.values(this.coins)) {
      coin.side.dispose();
      coin.face.dispose();
    }
  }

  private keep<T extends Texture>(texture: T): T {
    this.textures.push(texture);
    return texture;
  }
}
