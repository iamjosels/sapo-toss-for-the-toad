import type { PhysicsTuning, Vec3Like } from '../../config/physics';
import type { BoardSnapshot } from '../../domain/snapshots';
import type { Cell, TargetKind } from '../../domain/types';
import { addVec, cellCenter } from './geometry';

/**
 * Zonas donde una moneda puntúa. Los agujeros no tienen geometría hueca: son discos sobre la superficie.
 * Una moneda cae en uno cuando su centro está dentro del radio, cerca de la superficie y va lo bastante lenta.
 */
export type CaptureZone =
  | {
      readonly shape: 'disc';
      readonly targetKind: Exclude<TargetKind, 'toad' | 'bridge'>;
      readonly cell: Cell;
      readonly center: Vec3Like;
      readonly radius: number;
      readonly maxHorizontalSpeed: number;
      /** Solo para el balancín: ángulo mínimo de la tapa para que el agujero esté destapado. */
      readonly minOpenAngle: number | null;
    }
  | {
      readonly shape: 'rect';
      readonly targetKind: 'bridge';
      readonly cell: Cell;
      readonly center: Vec3Like;
      readonly halfWidth: number;
      readonly halfDepth: number;
      readonly maxHorizontalSpeed: number;
    }
  | {
      readonly shape: 'sphere';
      readonly targetKind: 'toad';
      readonly cell: Cell;
      readonly center: Vec3Like;
      readonly radius: number;
    };

export const buildCaptureZones = (board: BoardSnapshot, tuning: PhysicsTuning): CaptureZone[] =>
  board.targets.map((target): CaptureZone => {
    const center = cellCenter(target.cell, tuning);
    switch (target.kind) {
      case 'toad':
        return {
          shape: 'sphere',
          targetKind: 'toad',
          cell: target.cell,
          center: addVec(center, tuning.toad.mouth),
          radius: tuning.capture.mouth.radius,
        };
      case 'bridge':
        return {
          shape: 'rect',
          targetKind: 'bridge',
          cell: target.cell,
          center,
          halfWidth: tuning.capture.bridge.halfWidth,
          halfDepth: tuning.capture.bridge.halfDepth,
          maxHorizontalSpeed: tuning.capture.bridge.maxHorizontalSpeed,
        };
      case 'butterfly':
        return {
          shape: 'disc',
          targetKind: 'butterfly',
          cell: target.cell,
          center,
          ...tuning.capture.butterfly,
          minOpenAngle: null,
        };
      case 'seesaw': {
        const { minOpenAngle, ...disc } = tuning.capture.seesaw;
        return { shape: 'disc', targetKind: 'seesaw', cell: target.cell, center, ...disc, minOpenAngle };
      }
      case 'hole':
        return {
          shape: 'disc',
          targetKind: 'hole',
          cell: target.cell,
          center,
          ...tuning.capture.hole,
          minOpenAngle: null,
        };
    }
  });

export interface CaptureContext {
  readonly mouthClosed: boolean;
  /** Ángulo actual de la tapa del balancín de una celda. */
  readonly seesawAngle: (cell: Cell) => number;
}

/** Primera zona que captura a la moneda en esta posición y velocidad, o null. */
export const findCapture = (
  zones: readonly CaptureZone[],
  position: Vec3Like,
  velocity: Vec3Like,
  context: CaptureContext,
  tuning: PhysicsTuning,
): CaptureZone | null => {
  const nearSurface = position.y < tuning.capture.heightTolerance;
  const horizontalSpeed = Math.hypot(velocity.x, velocity.z);
  for (const zone of zones) {
    switch (zone.shape) {
      case 'sphere': {
        if (context.mouthClosed) break;
        const distance = Math.hypot(position.x - zone.center.x, position.y - zone.center.y, position.z - zone.center.z);
        if (distance < zone.radius) return zone;
        break;
      }
      case 'rect': {
        if (!nearSurface || horizontalSpeed > zone.maxHorizontalSpeed) break;
        if (
          Math.abs(position.x - zone.center.x) < zone.halfWidth &&
          Math.abs(position.z - zone.center.z) < zone.halfDepth
        ) {
          return zone;
        }
        break;
      }
      case 'disc': {
        if (!nearSurface || horizontalSpeed > zone.maxHorizontalSpeed) break;
        if (zone.minOpenAngle !== null && context.seesawAngle(zone.cell) < zone.minOpenAngle) break;
        if (Math.hypot(position.x - zone.center.x, position.z - zone.center.z) < zone.radius) return zone;
        break;
      }
    }
  }
  return null;
};
