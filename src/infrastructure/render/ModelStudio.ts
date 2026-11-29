import {
  Box3,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import type { PhysicsTuning } from '../../config/physics';
import { PALETTE, type SceneTuning } from '../../config/scene';
import type { BoardSnapshot } from '../../domain/snapshots';
import type { Cell, PlacedTarget, TargetKind } from '../../domain/types';
import { cellCenter, cellSize } from '../physics/geometry';
import type { Materials } from './materials';
import { buildTable } from './models/TableModel';
import { TargetModels } from './models/TargetModels';

export type StudioSubject = TargetKind | 'goldHole' | 'table';

export interface TableMap {
  readonly src: string;
  /** Posición de cada celda en la imagen, de 0 a 1. */
  readonly cells: readonly { readonly row: number; readonly col: number; readonly x: number; readonly y: number }[];
}

const TILE_SIZE = 96;
const MAP_SIZE = { width: 256, height: 192 };
const CENTER: Cell = { row: 2, col: 2 };

/**
 * Estudio de fotos de los modelos del juego: arma una escena chica con un objetivo sobre su baldosa de madera,
 * la renderiza a baja resolución con fondo transparente y devuelve la imagen como data URL. Así las ilustraciones
 * de La Cantina y del manual son el mismo sapo, el mismo puente y la misma madera que se ven en la mesa.
 * Cada imagen se genera una sola vez.
 */
export class ModelStudio {
  private readonly cache = new Map<StudioSubject, string>();
  private tableMap: TableMap | null = null;
  private readonly scene = new Scene();
  private readonly stage = new Group();
  private readonly camera = new PerspectiveCamera(24, 1, 0.01, 20);
  private readonly targets: TargetModels;
  private readonly tile: Mesh;
  private table: Group | null = null;

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly materials: Materials,
    private readonly physics: PhysicsTuning,
    private readonly sceneTuning: SceneTuning,
  ) {
    this.targets = new TargetModels(materials, physics);
    const size = cellSize(physics) * 0.98;
    this.tile = new Mesh(new BoxGeometry(size, 0.014, size), [
      materials.wood,
      materials.wood,
      materials.woodTop,
      materials.wood,
      materials.wood,
      materials.wood,
    ]);
    this.tile.position.y = -0.007;
    this.scene.add(this.stage);
    this.scene.add(new HemisphereLight(new Color('#FFE7C2'), new Color(PALETTE.night2), 1.4));
    const key = new DirectionalLight(new Color('#FFD9A0'), 2.4);
    key.position.set(0.6, 1.2, 0.8);
    const rim = new DirectionalLight(new Color(PALETTE.cyan), 0.9);
    rim.position.set(-0.8, 0.5, -0.9);
    this.scene.add(key, rim);
  }

  /** Tablero que se dibuja en el mapa de la mesa (el tablero base del juego). */
  private mapBoard: BoardSnapshot = { rows: 5, cols: 5, targets: [], blocked: [] };

  setMapBoard(board: BoardSnapshot): void {
    this.mapBoard = board;
    this.tableMap = null;
    this.cache.delete('table');
  }

  image(subject: StudioSubject): string | null {
    const cached = this.cache.get(subject);
    if (cached) return cached;
    try {
      const src = subject === 'table' ? this.renderTableMap().src : this.renderTile(subject);
      this.cache.set(subject, src);
      return src;
    } catch (error) {
      console.warn('[estudio] no se pudo generar la ilustración', subject, error);
      return null;
    }
  }

  /** Vista cenital de la mesa base con la posición de cada celda, para el manual. */
  map(): TableMap | null {
    try {
      return this.renderTableMap();
    } catch (error) {
      console.warn('[estudio] no se pudo generar el mapa de la mesa', error);
      return null;
    }
  }

  private renderTile(subject: Exclude<StudioSubject, 'table'>): string {
    const kind: TargetKind = subject === 'goldHole' ? 'hole' : subject;
    const target: PlacedTarget = {
      kind,
      value: 0,
      cell: CENTER,
      purchased: false,
      pieceId: null,
      golden: subject === 'goldHole',
    };
    const board: BoardSnapshot = { rows: 5, cols: 5, targets: [target], blocked: [] };
    this.targets.build(board);
    this.targets.updateMoving(
      kind === 'butterfly' || kind === 'seesaw' ? [{ cell: CENTER, kind, angle: kind === 'seesaw' ? 0.9 : 0.35 }] : [],
    );
    const center = cellCenter(CENTER, this.physics);
    this.stage.clear();
    this.tile.position.set(center.x, -0.007, center.z);
    this.stage.add(this.tile, this.targets.group);
    this.frame(this.stage, 0.62, 0.55, 1.1);
    return this.shoot(TILE_SIZE, TILE_SIZE).toDataURL('image/png');
  }

  private renderTableMap(): TableMap {
    if (this.tableMap) return this.tableMap;
    this.table ??= buildTable(this.materials, this.physics, this.sceneTuning);
    this.stage.clear();
    this.targets.build(this.mapBoard);
    this.targets.updateMoving([]);
    this.stage.add(this.table, this.targets.group);
    // Se encuadra solo el tablero: el modelo incluye el piso de la cantina, que es enorme.
    const half = this.physics.table.size / 2;
    this.frameBox(new Vector3(0, 0, 0.02), half * 1.18, 1.08, 0, MAP_SIZE.width / MAP_SIZE.height);
    const canvas = this.shoot(MAP_SIZE.width, MAP_SIZE.height);
    const cells: { row: number; col: number; x: number; y: number }[] = [];
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) {
        const point = new Vector3().copy(cellCenter({ row, col }, this.physics) as Vector3).project(this.camera);
        cells.push({ row, col, x: (point.x + 1) / 2, y: (1 - point.y) / 2 });
      }
    }
    this.tableMap = { src: canvas.toDataURL('image/png'), cells };
    return this.tableMap;
  }

  /** Mira el objeto desde arriba y adelante, con el objeto entero en cuadro. */
  private frame(object: Group, elevation: number, azimuth: number, margin: number, aspect = 1): void {
    object.updateMatrixWorld(true);
    const box = new Box3().setFromObject(object);
    const center = box.getCenter(new Vector3());
    const radius = (box.getSize(new Vector3()).length() / 2) * margin;
    this.frameBox(center, radius, elevation, azimuth, aspect);
  }

  private frameBox(center: Vector3, radius: number, elevation: number, azimuth: number, aspect = 1): void {
    const margin = 1;
    this.camera.aspect = aspect;
    const fov = (this.camera.fov * Math.PI) / 180;
    const distance = (radius * margin) / Math.sin(fov / 2) / Math.min(1, aspect);
    this.camera.position.set(
      center.x + distance * Math.cos(elevation) * Math.sin(azimuth),
      center.y + distance * Math.sin(elevation),
      center.z + distance * Math.cos(elevation) * Math.cos(azimuth),
    );
    this.camera.lookAt(center);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  /** Renderiza a un target propio y copia los píxeles a un canvas. Deja el renderer como estaba. */
  private shoot(width: number, height: number): HTMLCanvasElement {
    const target = new WebGLRenderTarget(width, height);
    target.texture.colorSpace = SRGBColorSpace;
    const previousTarget = this.renderer.getRenderTarget();
    const previousColor = this.renderer.getClearColor(new Color());
    const previousAlpha = this.renderer.getClearAlpha();
    const pixels = new Uint8Array(width * height * 4);
    try {
      this.renderer.setRenderTarget(target);
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);
      this.renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
    } finally {
      this.renderer.setRenderTarget(previousTarget);
      this.renderer.setClearColor(previousColor, previousAlpha);
      target.dispose();
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Sin contexto 2D');
    const image = context.createImageData(width, height);
    // WebGL lee de abajo hacia arriba: se invierte en vertical.
    for (let y = 0; y < height; y++) {
      const from = (height - 1 - y) * width * 4;
      image.data.set(pixels.subarray(from, from + width * 4), y * width * 4);
    }
    context.putImageData(image, 0, 0);
    return canvas;
  }
}
