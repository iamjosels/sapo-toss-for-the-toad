import { BoxGeometry, Group, Mesh, MeshLambertMaterial, PlaneGeometry, SphereGeometry, type Material } from 'three';
import type { PhysicsTuning } from '../../../config/physics';
import { PALETTE, type SceneTuning } from '../../../config/scene';
import type { Materials } from '../materials';
import { drawerTexture } from '../textures';

/**
 * La mesa de sapo: tablero de madera, bordes bajos, frente con cajones numerados y patas.
 * La superficie queda en y = 0 y los bordes coinciden con los cuerpos de la física.
 */
export const buildTable = (materials: Materials, physics: PhysicsTuning, scene: SceneTuning): Group => {
  const group = new Group();
  group.name = 'table';
  const { size, wallHeight, wallThickness } = physics.table;
  const { thickness, drawerHeight, drawers, legHeight } = scene.table;
  const half = size / 2;
  const outer = size + wallThickness * 2;

  const shadowed = (mesh: Mesh, cast = true): Mesh => {
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    return mesh;
  };

  // Tablero: la cara superior lleva la madera con vetas.
  const topMaterials: Material[] = [
    materials.wood,
    materials.wood,
    materials.woodTop,
    materials.woodDark,
    materials.wood,
    materials.wood,
  ];
  const top = shadowed(new Mesh(new BoxGeometry(size, thickness, size), topMaterials), false);
  top.position.y = -thickness / 2;
  group.add(top);

  // Bordes a los lados y al fondo, con un filete de bronce encima.
  const side = new BoxGeometry(wallThickness, wallHeight, size + wallThickness * 2);
  const back = new BoxGeometry(size, wallHeight, wallThickness);
  for (const x of [-half - wallThickness / 2, half + wallThickness / 2]) {
    const wall = shadowed(new Mesh(side, materials.woodDark));
    wall.position.set(x, wallHeight / 2, 0);
    group.add(wall);
  }
  const backWall = shadowed(new Mesh(back, materials.woodDark));
  backWall.position.set(0, wallHeight / 2, -half - wallThickness / 2);
  group.add(backWall);
  const trimSide = new BoxGeometry(wallThickness + 0.004, 0.004, size + wallThickness * 2 + 0.004);
  for (const x of [-half - wallThickness / 2, half + wallThickness / 2]) {
    const trim = new Mesh(trimSide, materials.bronzeDeep);
    trim.position.set(x, wallHeight + 0.002, 0);
    group.add(trim);
  }
  const trimBack = new Mesh(new BoxGeometry(size, 0.004, wallThickness + 0.004), materials.bronzeDeep);
  trimBack.position.set(0, wallHeight + 0.002, -half - wallThickness / 2);
  group.add(trimBack);

  // Caja inferior con los cajones al frente.
  const boxY = -thickness - drawerHeight / 2;
  const box = shadowed(new Mesh(new BoxGeometry(outer, drawerHeight, outer), materials.woodDark));
  box.position.set(0, boxY, 0);
  group.add(box);
  const drawerWidth = (outer - 0.04) / drawers;
  const knob = new SphereGeometry(0.008, 6, 4);
  for (let i = 0; i < drawers; i++) {
    const face = new MeshLambertMaterial({ map: drawerTexture(i + 1, PALETTE.woodLight) });
    const drawer = new Mesh(new PlaneGeometry(drawerWidth - 0.012, drawerHeight - 0.024), face);
    const x = -outer / 2 + 0.02 + drawerWidth * (i + 0.5);
    drawer.position.set(x, boxY, outer / 2 + 0.0015);
    group.add(drawer);
    const handle = new Mesh(knob, materials.bronze);
    handle.position.set(x, boxY - drawerHeight * 0.28, outer / 2 + 0.006);
    group.add(handle);
  }

  // Patas.
  const leg = new BoxGeometry(0.045, legHeight, 0.045);
  const legY = -thickness - drawerHeight - legHeight / 2;
  for (const x of [-outer / 2 + 0.03, outer / 2 - 0.03]) {
    for (const z of [-outer / 2 + 0.03, outer / 2 - 0.03]) {
      const mesh = shadowed(new Mesh(leg, materials.woodDark));
      mesh.position.set(x, legY, z);
      group.add(mesh);
    }
  }

  // Piso de la cantina.
  const floor = new Mesh(new PlaneGeometry(14, 14), materials.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -thickness - drawerHeight - legHeight;
  floor.receiveShadow = true;
  const floorTexture = materials.floor.map;
  if (floorTexture) floorTexture.repeat.set(10, 10);
  group.add(floor);
  return group;
};
