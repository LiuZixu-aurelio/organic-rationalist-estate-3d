import * as THREE from 'three';
import {
  matTravertine,
  matBathTile,
  matServiceTile,
  matStudioTile,
  matBedroomWood,
  matWood,
  matDarkBronze,
  matGlass,
  matInteriorWall,
  matCurvedWoodWall,
  matConcrete,
  matWarmGlow,
  matSofa,
  registerShell,
} from '../core/materials.js';
import {
  registerArcCollider,
  registerPolygonSurface,
} from '../core/collision.js';
import {
  createFloorGroup,
  createFloorSlab,
  addRoomFloor,
  addCurvedWall,
  addWallWithDoors,
  addRationalGridColumns,
  addOrganicSlabRibbon,
  addSpiralAtrium,
  addBedSet,
  addBathroomFixtures,
  addExteriorGlassShell,
} from './buildingHelpers.js';
import { gB2 } from './basement.js';
import { matBamboo, createOrganicFlatShape } from './courtyard.js';
import { STAIR_HOLE_RADIUS, buildEstateStairs } from './stairs.js';

// -------------------------------------------------------------------------
// ABOVE-GROUND FLOORS 1F–5F (ARCHITECTURALLY VERIFIED WALLS + MULLIONED CURTAIN WALLS + WALKABLE HELICAL STAIRS!)
// -------------------------------------------------------------------------
export const g1F = createFloorGroup('1F');
createFloorSlab(g1F, 40, 0.42, 25, matTravertine, { holeRadius: STAIR_HOLE_RADIUS });
registerShell(addOrganicSlabRibbon(g1F, 4.15, 0.34, matTravertine, { holeRadius: STAIR_HOLE_RADIUS }));
addRationalGridColumns(g1F, 4.1, 0.4);
addSpiralAtrium(g1F, 4.1, true);
addExteriorGlassShell(g1F, 3.85, 2.32, {
  openings: {
    // South main entrance bronze portal at x ∈ [-2, 2]
    south: [{ start: -2.0, end: 2.0, doorH: 3.7, buildPortal: false }],
    // North garden patio double glass doors aligned with North terrace steps & Winding Path A
    north: [{ start: -4.8, end: -2.4, doorH: 2.55, buildPortal: true, addPatioDoors: true }],
  },
});

addWallWithDoors(g1F, -2.0, 11.75, 2.0, 11.75, 3.7, [
  { pos: 2.0, width: 2.2, swingDir: [0, -1], type: 'double' }
], matDarkBronze, 0.18);

addCurvedWall(g1F, 4.2, 5.2, 3.0, Math.PI * 0.65, Math.PI * 1.35, 3.7, matCurvedWoodWall);
addCurvedWall(g1F, 9.6, -2.4, 2.8, -Math.PI * 0.35, Math.PI * 0.35, 3.7, matInteriorWall);

const pitRim = new THREE.Mesh(new THREE.TorusGeometry(4.0, 0.22, 10, 32), matWood);
pitRim.rotation.x = Math.PI / 2; pitRim.position.set(10.0, 0.50, 5.4); pitRim.userData.noCollide = true; g1F.add(pitRim);
const pitRug = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 3.85, 0.08, 32), new THREE.MeshStandardMaterial({ color: 0xcabfaf, roughness: 0.95 }));
pitRug.position.set(10.0, 0.44, 5.4); pitRug.userData.noCollide = true; g1F.add(pitRug);
const sofaArc = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.52, 10, 26, Math.PI * 1.35), matSofa);
sofaArc.rotation.x = Math.PI / 2; sofaArc.rotation.z = -0.35; sofaArc.position.set(10.0, 0.84, 5.4); sofaArc.userData.noCollide = true; g1F.add(sofaArc);
registerArcCollider({
  parent: g1F,
  lx: 10.0,
  lz: 5.4,
  radius: 2.8,
  halfThick: 0.48,
  startAng: -0.35,
  endAng: -0.35 + Math.PI * 1.35,
  lyMin: 0.42,
  lyMax: 1.35,
  convention: 'polar',
  tag: 'sofaArc1F',
});
const pitTbl = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.36, 20), matDarkBronze); pitTbl.position.set(10.0, 0.62, 5.4); g1F.add(pitTbl);

addRoomFloor(g1F, 16.9, 8.3, 4.6, 7.0, matBedroomWood);
addWallWithDoors(g1F, 14.6, 4.8, 19.2, 4.8, 3.7, []);
addWallWithDoors(g1F, 14.6, 4.8, 14.6, 11.8, 3.7, [
  { pos: 1.2, width: 0.95, swingDir: [1, 0], hinge: 'start', type: 'single' }
]);
const sDesk1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.78, 1.0), matWood); sDesk1.position.set(17.1, 0.82, 8.8); g1F.add(sDesk1);

addRoomFloor(g1F, 16.2, -1.6, 6.0, 5.0, matTravertine);
const bfastTbl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.78, 18), matTravertine); bfastTbl.position.set(16.2, 0.82, -1.6); g1F.add(bfastTbl);
const diningTbl = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.82, 1.5), matWood); diningTbl.position.set(5.4, 0.84, -8.2); g1F.add(diningTbl);
addRoomFloor(g1F, 16.0, -9.0, 6.4, 5.6, matBedroomWood);
addWallWithDoors(g1F, 12.8, -11.8, 12.8, -6.2, 3.7, [], matCurvedWoodWall);
addWallWithDoors(g1F, 12.8, -6.2, 19.2, -6.2, 3.7, [{ pos: 2.2, width: 1.4, type: 'pocket' }], matCurvedWoodWall);

addRoomFloor(g1F, -2.6, 10.3, 3.2, 3.0, matBathTile);
addWallWithDoors(g1F, -4.2, 8.8, -4.2, 11.8, 3.7, []);
addWallWithDoors(g1F, -1.0, 8.8, -1.0, 11.8, 3.7, []);
addWallWithDoors(g1F, -4.2, 8.8, -1.0, 8.8, 3.7, [{ pos: 1.6, width: 0.9, type: 'pocket' }]);
addBathroomFixtures(g1F, -2.6, 10.3, false, Math.PI);

addRoomFloor(g1F, -6.1, 10.3, 3.8, 3.0, matServiceTile);
addWallWithDoors(g1F, -8.0, 8.8, -8.0, 11.8, 3.7, []);
addWallWithDoors(g1F, -8.0, 8.8, -4.2, 8.8, 3.7, [{ pos: 2.4, width: 0.95, swingDir: [0, 1], hinge: 'end', type: 'single' }]);

addRoomFloor(g1F, -14.8, 7.5, 8.8, 8.6, matBedroomWood);
addWallWithDoors(g1F, -19.2, 3.2, -10.4, 3.2, 3.7, []);
addWallWithDoors(g1F, -10.4, 3.2, -10.4, 11.8, 3.7, [{ pos: 1.3, width: 1.0, swingDir: [-1, 0], hinge: 'start', type: 'single' }]);
addRoomFloor(g1F, -17.4, 4.7, 3.6, 3.0, matBathTile, 0.43);
addWallWithDoors(g1F, -15.6, 3.2, -15.6, 6.2, 3.7, []);
addWallWithDoors(g1F, -19.2, 6.2, -15.6, 6.2, 3.7, [{ pos: 2.2, width: 0.9, type: 'pocket' }]);
addBathroomFixtures(g1F, -17.4, 4.7, true, 0);
addBedSet(g1F, -13.2, 8.8, Math.PI / 2, 'king', false);

addRoomFloor(g1F, -17.3, -9.9, 3.8, 3.8, matBedroomWood, 0.43);
addWallWithDoors(g1F, -19.2, -8.0, -15.4, -8.0, 3.7, []);
addWallWithDoors(g1F, -15.4, -11.8, -15.4, -8.0, 3.7, [{ pos: 2.7, width: 0.9, swingDir: [-1, 0], hinge: 'end', type: 'single' }]);
addBedSet(g1F, -17.6, -10.3, Math.PI / 2, 'single', true);

addRoomFloor(g1F, -17.3, -6.1, 3.8, 3.8, matBedroomWood, 0.43);
addWallWithDoors(g1F, -19.2, -4.2, -15.4, -4.2, 3.7, []);
addWallWithDoors(g1F, -15.4, -8.0, -15.4, -4.2, 3.7, [{ pos: 2.7, width: 0.9, swingDir: [-1, 0], hinge: 'end', type: 'single' }]);
addBedSet(g1F, -17.6, -6.5, Math.PI / 2, 'single', true);

addRoomFloor(g1F, -17.3, -2.45, 3.8, 3.5, matServiceTile, 0.43);
addWallWithDoors(g1F, -19.2, -0.7, -15.4, -0.7, 3.7, []);
addWallWithDoors(g1F, -15.4, -4.2, -15.4, -0.7, 3.7, [{ pos: 1.8, width: 0.9, swingDir: [-1, 0], hinge: 'start', type: 'single' }]);

addRoomFloor(g1F, -12.5, -10.3, 2.6, 3.0, matBathTile, 0.43);
addWallWithDoors(g1F, -11.2, -11.8, -11.2, -8.8, 3.7, []);
addWallWithDoors(g1F, -13.8, -8.8, -11.2, -8.8, 3.7, []);
addWallWithDoors(g1F, -13.8, -11.8, -13.8, -8.8, 3.7, [{ pos: 1.5, width: 0.85, type: 'pocket' }]);
addBathroomFixtures(g1F, -12.5, -10.3, false, 0);

addRoomFloor(g1F, -12.5, -2.95, 2.6, 4.5, matServiceTile, 0.43);
addWallWithDoors(g1F, -13.8, -5.2, -11.2, -5.2, 3.7, []);
addWallWithDoors(g1F, -13.8, -0.7, -11.2, -0.7, 3.7, []);
addWallWithDoors(g1F, -11.2, -5.2, -11.2, -0.7, 3.7, []);
addWallWithDoors(g1F, -13.8, -5.2, -13.8, -0.7, 3.7, [{ pos: 2.2, width: 0.9, swingDir: [1, 0], hinge: 'start', type: 'single' }]);

addRoomFloor(g1F, -8.7, -9.55, 5.0, 4.5, matServiceTile, 0.43);
addWallWithDoors(g1F, -6.2, -11.8, -6.2, -7.3, 3.7, []);
addWallWithDoors(g1F, -11.2, -7.3, -6.2, -7.3, 3.7, [{ pos: 2.5, width: 1.6, type: 'pocket' }]);
const kIsland = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.92, 1.2), matTravertine); kIsland.position.set(-8.7, 0.9, -4.6); g1F.add(kIsland);

// 2F — TOPOLOGY B: ELLIPTICAL GALLERY + CIRCULAR PIANO ROTUNDA + 5 ENCLOSED SUITES
export const g2F = createFloorGroup('2F');
createFloorSlab(g2F, 40, 0.38, 25, matTravertine, { holeRadius: STAIR_HOLE_RADIUS });
registerShell(addOrganicSlabRibbon(g2F, 3.55, 0.34, matTravertine, { holeRadius: STAIR_HOLE_RADIUS }));
addRationalGridColumns(g2F, 3.45, 0.4); addSpiralAtrium(g2F, 3.45, true); addExteriorGlassShell(g2F);
for (let i = 0; i < 16; i++) {
  const slat = registerShell(new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.3, 0.32), matWood));
  slat.position.set(-19.2 + i * 0.72, 2.05, 12.2 + Math.sin(i * 0.25) * 0.45); slat.userData.noCollide = true; g2F.add(slat);
}

addCurvedWall(g2F, 0.0, 0.0, 4.5, Math.PI * 0.18, Math.PI * 0.82, 1.1, matCurvedWoodWall);
addCurvedWall(g2F, 0.0, 0.0, 4.5, Math.PI * 1.18, Math.PI * 1.82, 1.1, matCurvedWoodWall);

const pianoFloor = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.95, 0.08, 28), matStudioTile);
pianoFloor.position.set(4.2, 0.44, -8.2); pianoFloor.userData.walkable = true; pianoFloor.userData.walkableShape = 'circle'; g2F.add(pianoFloor);
addCurvedWall(g2F, 4.2, -8.2, 2.95, Math.PI * 0.16, Math.PI * 1.84, 3.2, matGlass);
const grandPiano = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.0, 1.4), matDarkBronze); grandPiano.position.set(4.2, 0.95, -8.2); g2F.add(grandPiano);

const kidsArc = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.10, 24), new THREE.MeshStandardMaterial({ color: 0xe6c79c, roughness: 0.92 }));
kidsArc.position.set(3.4, 0.44, 8.2); kidsArc.userData.noCollide = true; g2F.add(kidsArc);
addCurvedWall(g2F, 3.4, 8.2, 3.35, -Math.PI * 0.38, Math.PI * 0.38, 2.2, matCurvedWoodWall);

addRoomFloor(g2F, 14.8, 7.5, 8.8, 8.6, matBedroomWood);
addWallWithDoors(g2F, 10.4, 3.2, 19.2, 3.2, 3.2, []);
addWallWithDoors(g2F, 10.4, 3.2, 10.4, 11.8, 3.2, [{ pos: 7.4, width: 0.95, swingDir: [1, 0], hinge: 'end', type: 'single' }]);
addRoomFloor(g2F, 12.1, 4.9, 3.4, 3.4, matBathTile, 0.43);
addWallWithDoors(g2F, 13.8, 3.2, 13.8, 6.6, 3.2, []);
addWallWithDoors(g2F, 10.4, 6.6, 13.8, 6.6, 3.2, [{ pos: 1.7, width: 0.9, type: 'pocket' }]);
addBathroomFixtures(g2F, 12.1, 4.9, true, -Math.PI / 2);
addBedSet(g2F, 16.5, 8.4, -Math.PI / 2, 'king', false);

addRoomFloor(g2F, 15.0, -7.8, 8.4, 8.0, matBedroomWood);
addWallWithDoors(g2F, 10.8, -3.8, 19.2, -3.8, 3.2, []);
addWallWithDoors(g2F, 10.8, -11.8, 10.8, -3.8, 3.2, [{ pos: 1.2, width: 0.95, swingDir: [1, 0], hinge: 'start', type: 'single' }]);
addRoomFloor(g2F, 12.3, -5.3, 3.0, 3.0, matBathTile, 0.43);
addWallWithDoors(g2F, 13.8, -6.8, 13.8, -3.8, 3.2, []);
addWallWithDoors(g2F, 10.8, -6.8, 13.8, -6.8, 3.2, [{ pos: 1.5, width: 0.85, type: 'pocket' }]);
addBathroomFixtures(g2F, 12.3, -5.3, false, -Math.PI / 2);
addBedSet(g2F, 16.5, -8.4, -Math.PI / 2, 'king', false);

addRoomFloor(g2F, -15.1, -8.0, 8.2, 7.6, matBedroomWood);
addWallWithDoors(g2F, -19.2, -4.2, -11.0, -4.2, 3.2, []);
addWallWithDoors(g2F, -11.0, -11.8, -11.0, -4.2, 3.2, [{ pos: 1.2, width: 0.95, swingDir: [-1, 0], hinge: 'start', type: 'single' }]);
addRoomFloor(g2F, -12.5, -5.6, 3.0, 2.8, matBathTile, 0.43);
addWallWithDoors(g2F, -14.0, -7.0, -14.0, -4.2, 3.2, []);
addWallWithDoors(g2F, -14.0, -7.0, -11.0, -7.0, 3.2, [{ pos: 1.5, width: 0.85, type: 'pocket' }]);
addBathroomFixtures(g2F, -12.5, -5.6, false, Math.PI / 2);
addBedSet(g2F, -16.6, -8.4, Math.PI / 2, 'king', false);

addRoomFloor(g2F, -15.1, 8.0, 8.2, 7.6, matBedroomWood);
addWallWithDoors(g2F, -19.2, 4.2, -11.0, 4.2, 3.2, []);
addWallWithDoors(g2F, -11.0, 4.2, -11.0, 11.8, 3.2, [{ pos: 6.4, width: 0.95, swingDir: [-1, 0], hinge: 'end', type: 'single' }]);
addRoomFloor(g2F, -12.5, 5.6, 3.0, 2.8, matBathTile, 0.43);
addWallWithDoors(g2F, -14.0, 4.2, -14.0, 7.0, 3.2, []);
addWallWithDoors(g2F, -14.0, 7.0, -11.0, 7.0, 3.2, [{ pos: 1.5, width: 0.85, type: 'pocket' }]);
addBathroomFixtures(g2F, -12.5, 5.6, true, Math.PI / 2);
addBedSet(g2F, -16.6, 8.4, Math.PI / 2, 'king', false);

addRoomFloor(g2F, -15.1, 0.0, 8.2, 8.4, matBedroomWood);
addWallWithDoors(g2F, -11.0, -4.2, -11.0, 4.2, 3.2, [{ pos: 2.0, width: 0.95, swingDir: [-1, 0], hinge: 'start', type: 'single' }]);
addRoomFloor(g2F, -12.4, 2.85, 2.8, 2.7, matBathTile, 0.43);
addWallWithDoors(g2F, -13.8, 1.5, -13.8, 4.2, 3.2, []);
addWallWithDoors(g2F, -13.8, 1.5, -11.0, 1.5, 3.2, [{ pos: 1.4, width: 0.85, type: 'pocket' }]);
addBathroomFixtures(g2F, -12.4, 2.85, false, Math.PI / 2);
addBedSet(g2F, -16.6, -0.5, Math.PI / 2, 'king', false);

addRoomFloor(g2F, -7.2, -9.8, 4.0, 4.0, matServiceTile);
addWallWithDoors(g2F, -9.2, -11.8, -9.2, -7.8, 3.2, []);
addWallWithDoors(g2F, -5.2, -11.8, -5.2, -7.8, 3.2, []);
addWallWithDoors(g2F, -9.2, -7.8, -5.2, -7.8, 3.2, [{ pos: 2.0, width: 0.9, swingDir: [0, -1], hinge: 'start', type: 'single' }]);

addRoomFloor(g2F, -8.8, 10.3, 4.0, 3.0, matServiceTile);
addWallWithDoors(g2F, -10.8, 8.8, -10.8, 11.8, 3.2, []);
addWallWithDoors(g2F, -6.8, 8.8, -6.8, 11.8, 3.2, []);
addWallWithDoors(g2F, -10.8, 8.8, -6.8, 8.8, 3.2, [{ pos: 2.0, width: 0.9, swingDir: [0, 1], hinge: 'start', type: 'single' }]);

addRoomFloor(g2F, -5.3, 10.4, 3.0, 2.8, matBathTile);
addWallWithDoors(g2F, -3.8, 9.0, -3.8, 11.8, 3.2, []);
addWallWithDoors(g2F, -6.8, 9.0, -3.8, 9.0, 3.2, [{ pos: 1.5, width: 0.85, type: 'pocket' }]);
addBathroomFixtures(g2F, -5.3, 10.4, false, Math.PI);

// 3F — TOPOLOGY C: 45° DIAGONAL ART GALLERY + ACOUSTIC POD
export const g3F = createFloorGroup('3F');
createFloorSlab(g3F, 40, 0.38, 25, matTravertine, { holeRadius: STAIR_HOLE_RADIUS });
registerShell(addOrganicSlabRibbon(g3F, 3.55, 0.34, matTravertine, { holeRadius: STAIR_HOLE_RADIUS }));
addRationalGridColumns(g3F, 3.45, 0.4); addSpiralAtrium(g3F, 3.45, true); addExteriorGlassShell(g3F);

addWallWithDoors(g3F, 4.6, 5.2, 11.0, -1.2, 3.2, [], matInteriorWall, 0.24);
addWallWithDoors(g3F, 8.8, 5.6, 15.2, -0.8, 3.2, [], matCurvedWoodWall, 0.24);
[[7.4, 4.4], [10.4, 1.4], [13.2, -1.4]].forEach(([px, pz]) => {
  const ped = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.12, 0.72), matTravertine); ped.position.set(px, 1.0, pz); g3F.add(ped);
  const art = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), matWarmGlow); art.position.set(px, 1.88, pz); art.userData.noCollide = true; g3F.add(art);
  const caseGlass = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.76, 0.68), matGlass); caseGlass.position.set(px, 1.94, pz); caseGlass.userData.noCollide = true; g3F.add(caseGlass);
});

const recPodFloor = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.75, 0.08, 24), new THREE.MeshStandardMaterial({ color: 0x2a2736, roughness: 0.9 }));
recPodFloor.position.set(-15.6, 0.43, -8.2); recPodFloor.userData.noCollide = true; g3F.add(recPodFloor);
addCurvedWall(g3F, -15.6, -8.2, 2.75, Math.PI * 0.65, Math.PI * 2.35, 3.1, matCurvedWoodWall);
const recConsole = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 0.9), matDarkBronze); recConsole.position.set(-15.6, 0.86, -8.2); g3F.add(recConsole);

addRoomFloor(g3F, -8.7, -8.3, 6.6, 7.0, matStudioTile);
addWallWithDoors(g3F, -12.0, -11.8, -12.0, -4.8, 3.2, []);
addWallWithDoors(g3F, -5.4, -11.8, -5.4, -4.8, 3.2, []);
addWallWithDoors(g3F, -12.0, -4.8, -5.4, -4.8, 3.2, [{ pos: 3.3, width: 1.0, swingDir: [0, -1], hinge: 'start', type: 'single' }]);
const designDesk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.8, 1.2), matWood); designDesk.position.set(-8.7, 0.84, -8.5); g3F.add(designDesk);

addRoomFloor(g3F, -16.3, -2.5, 5.8, 3.8, matServiceTile);
addWallWithDoors(g3F, -19.2, -4.4, -13.4, -4.4, 3.2, []);
addWallWithDoors(g3F, -19.2, -0.6, -13.4, -0.6, 3.2, []);
addWallWithDoors(g3F, -13.4, -4.4, -13.4, -0.6, 3.2, [{ pos: 1.9, width: 0.95, swingDir: [-1, 0], hinge: 'start', type: 'single' }]);

addRoomFloor(g3F, 2.2, -8.8, 7.6, 6.0, matBedroomWood);
addWallWithDoors(g3F, -1.6, -11.8, -1.6, -5.8, 3.2, []);
addWallWithDoors(g3F, 6.0, -11.8, 6.0, -5.8, 3.2, []);
addWallWithDoors(g3F, -1.6, -5.8, 6.0, -5.8, 3.2, [{ pos: 3.8, width: 1.6, swingDir: [0, -1], type: 'double' }]);

addRoomFloor(g3F, 8.1, -8.8, 4.2, 6.0, matBedroomWood);
addWallWithDoors(g3F, 10.2, -11.8, 10.2, -5.8, 3.2, []);
addWallWithDoors(g3F, 6.0, -5.8, 10.2, -5.8, 3.2, [{ pos: 2.1, width: 1.2, type: 'pocket' }]);

addRoomFloor(g3F, 16.2, -9.2, 6.0, 5.2, matStudioTile);
addWallWithDoors(g3F, 13.2, -11.8, 13.2, -6.6, 3.2, []);
addWallWithDoors(g3F, 13.2, -6.6, 19.2, -6.6, 3.2, [{ pos: 2.5, width: 1.0, swingDir: [0, -1], hinge: 'start', type: 'single' }]);

addRoomFloor(g3F, 15.8, 8.6, 6.8, 6.4, matStudioTile);
addWallWithDoors(g3F, 12.4, 5.4, 19.2, 5.4, 3.2, []);
addWallWithDoors(g3F, 12.4, 5.4, 12.4, 11.8, 3.2, [{ pos: 3.2, width: 1.6, swingDir: [1, 0], type: 'double' }]);
const boardTbl = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.78, 24), matWood); boardTbl.position.set(16.0, 0.82, 8.6); g3F.add(boardTbl);

addRoomFloor(g3F, -15.1, 7.7, 8.2, 8.2, matBedroomWood);
addWallWithDoors(g3F, -19.2, 3.6, -11.0, 3.6, 3.2, []);
addWallWithDoors(g3F, -11.0, 3.6, -11.0, 11.8, 3.2, [{ pos: 6.8, width: 0.95, swingDir: [-1, 0], hinge: 'end', type: 'single' }]);
addRoomFloor(g3F, -12.5, 5.1, 3.0, 3.0, matBathTile, 0.43);
addWallWithDoors(g3F, -14.0, 3.6, -14.0, 6.6, 3.2, []);
addWallWithDoors(g3F, -14.0, 6.6, -11.0, 6.6, 3.2, [{ pos: 1.5, width: 0.85, type: 'pocket' }]);
addBathroomFixtures(g3F, -12.5, 5.1, true, Math.PI / 2);
addBedSet(g3F, -16.5, 8.4, Math.PI / 2, 'king', false);

addRoomFloor(g3F, -7.9, 9.0, 6.2, 5.6, matBedroomWood);
addWallWithDoors(g3F, -4.8, 6.2, -4.8, 11.8, 3.2, []);
addWallWithDoors(g3F, -11.0, 6.2, -4.8, 6.2, 3.2, [{ pos: 3.1, width: 1.0, swingDir: [0, 1], hinge: 'end', type: 'single' }]);

addRoomFloor(g3F, -3.3, 10.3, 3.0, 3.0, matBathTile);
addWallWithDoors(g3F, -1.8, 8.8, -1.8, 11.8, 3.2, []);
addWallWithDoors(g3F, -4.8, 8.8, -1.8, 8.8, 3.2, [{ pos: 1.5, width: 0.85, type: 'pocket' }]);
addBathroomFixtures(g3F, -3.3, 10.3, false, Math.PI);

// 4F — TOPOLOGY D: TWO EMBEDDED SKY COURTYARDS + WELLNESS + CRAFT + 14.4㎡ DUTY NANNY
export const g4F = createFloorGroup('4F');
createFloorSlab(g4F, 40, 0.38, 25, matTravertine, { holeRadius: STAIR_HOLE_RADIUS });
registerShell(addOrganicSlabRibbon(g4F, 3.55, 0.34, matTravertine, { holeRadius: STAIR_HOLE_RADIUS }));
addRationalGridColumns(g4F, 3.45, 0.4); addSpiralAtrium(g4F, 3.45, true); addExteriorGlassShell(g4F);
for (let i = 0; i < 14; i++) {
  const slat = registerShell(new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.3, 0.32), matWood));
  slat.position.set(8.5 + i * 0.72, 2.05, 12.2 + Math.cos(i * 0.28) * 0.45); slat.userData.noCollide = true; g4F.add(slat);
}

[[9.0, 0.0, 5.6, 5.6, -1], [-8.6, -1.0, 5.2, 5.2, 1]].forEach(([cx, cz, cw, cd, side]) => {
  addRoomFloor(g4F, cx, cz, cw, cd, new THREE.MeshStandardMaterial({ color: 0x4b6b43, roughness: 0.92 }), 0.44);
  const xL = cx - cw / 2, xR = cx + cw / 2, zN = cz - cd / 2, zS = cz + cd / 2;
  addWallWithDoors(g4F, xL, zN, xR, zN, 3.2, [], matGlass, 0.14);
  addWallWithDoors(g4F, xL, zS, xR, zS, 3.2, [], matGlass, 0.14);
  addWallWithDoors(g4F, xL, zN, xL, zS, 3.2, side < 0 ? [{ pos: cd / 2, width: 1.4, type: 'pocket' }] : [], matGlass, 0.14);
  addWallWithDoors(g4F, xR, zN, xR, zS, 3.2, side > 0 ? [{ pos: cd / 2, width: 1.4, type: 'pocket' }] : [], matGlass, 0.14);
  for (let b = 0; b < 4; b++) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.9, 6), matBamboo);
    st.position.set(cx - 1.2 + b * 0.8, 1.9, cz + (b % 2 === 0 ? -0.6 : 0.6)); g4F.add(st);
  }
});

addRoomFloor(g4F, 16.0, -8.5, 6.4, 6.6, matBedroomWood);
addWallWithDoors(g4F, 12.8, -5.2, 19.2, -5.2, 3.2, []);
addWallWithDoors(g4F, 12.8, -11.8, 12.8, -5.2, 3.2, [{ pos: 3.3, width: 1.4, swingDir: [1, 0], type: 'double' }]);
for (let i = 0; i < 4; i++) {
  const ym = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 1.85), new THREE.MeshStandardMaterial({ color: 0x6ee7b7, roughness: 0.9 }));
  ym.position.set(14.3 + i * 1.1, 0.47, -8.5); ym.userData.noCollide = true; g4F.add(ym);
}

addRoomFloor(g4F, 16.0, -2.7, 6.4, 5.0, matServiceTile);
addWallWithDoors(g4F, 12.8, -0.2, 19.2, -0.2, 3.2, []);
addWallWithDoors(g4F, 12.8, -5.2, 12.8, -0.2, 3.2, [{ pos: 2.5, width: 0.95, swingDir: [1, 0], hinge: 'start', type: 'single' }]);

addRoomFloor(g4F, 16.0, 7.2, 6.4, 9.2, matStudioTile);
const bar4 = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.36, 8, 20, Math.PI), matTravertine);
bar4.rotation.x = Math.PI / 2; bar4.position.set(16.0, 0.92, 7.2); bar4.userData.noCollide = true; g4F.add(bar4);
registerArcCollider({
  parent: g4F,
  lx: 16.0,
  lz: 7.2,
  radius: 2.0,
  halfThick: 0.36,
  startAng: 0,
  endAng: Math.PI,
  lyMin: 0.4,
  lyMax: 1.3,
  convention: 'polar',
  tag: 'bar4F',
});

addRoomFloor(g4F, 1.2, -9.3, 6.0, 5.0, matServiceTile);
addWallWithDoors(g4F, -1.8, -11.8, -1.8, -6.8, 3.2, []);
addWallWithDoors(g4F, 4.2, -11.8, 4.2, -6.8, 3.2, []);
addWallWithDoors(g4F, -1.8, -6.8, 4.2, -6.8, 3.2, [{ pos: 3.0, width: 1.0, swingDir: [0, -1], hinge: 'start', type: 'single' }]);

addRoomFloor(g4F, 0.9, 9.2, 5.4, 5.2, matBedroomWood);
addWallWithDoors(g4F, -1.8, 6.6, -1.8, 11.8, 3.2, []);
addWallWithDoors(g4F, 3.6, 6.6, 3.6, 11.8, 3.2, []);
addWallWithDoors(g4F, -1.8, 6.6, 3.6, 6.6, 3.2, [{ pos: 2.7, width: 0.95, swingDir: [0, 1], hinge: 'start', type: 'single' }]);
const gameTbl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.76, 1.5), matWood); gameTbl.position.set(0.9, 0.82, 9.4); g4F.add(gameTbl);

addRoomFloor(g4F, 6.1, 9.2, 5.0, 5.2, matStudioTile);
addWallWithDoors(g4F, 8.6, 6.6, 8.6, 11.8, 3.2, []);
addWallWithDoors(g4F, 3.6, 6.6, 8.6, 6.6, 3.2, [{ pos: 2.5, width: 0.95, swingDir: [0, 1], hinge: 'start', type: 'single' }]);

addRoomFloor(g4F, -16.2, -2.2, 6.0, 5.2, matServiceTile, 0.43);
addWallWithDoors(g4F, -19.2, -4.8, -13.2, -4.8, 3.2, [], matGlass, 0.14);
addWallWithDoors(g4F, -19.2, 0.4, -13.2, 0.4, 3.2, [], matGlass, 0.14);
addWallWithDoors(g4F, -13.2, -4.8, -13.2, 0.4, 3.2, [{ pos: 2.6, width: 1.4, type: 'pocket' }], matGlass, 0.14);

addRoomFloor(g4F, -15.3, 7.8, 7.8, 8.0, matBedroomWood);
addWallWithDoors(g4F, -19.2, 3.8, -11.4, 3.8, 3.2, []);
addWallWithDoors(g4F, -11.4, 3.8, -11.4, 11.8, 3.2, [{ pos: 6.6, width: 0.95, swingDir: [-1, 0], hinge: 'end', type: 'single' }]);
addRoomFloor(g4F, -12.9, 5.3, 3.0, 3.0, matBathTile, 0.43);
addWallWithDoors(g4F, -14.4, 3.8, -14.4, 6.8, 3.2, []);
addWallWithDoors(g4F, -14.4, 6.8, -11.4, 6.8, 3.2, [{ pos: 1.5, width: 0.85, type: 'pocket' }]);
addBathroomFixtures(g4F, -12.9, 5.3, true, Math.PI / 2);
addBedSet(g4F, -16.5, 8.5, Math.PI / 2, 'king', false);

addRoomFloor(g4F, -17.3, -9.9, 3.8, 3.8, matBedroomWood, 0.43);
addWallWithDoors(g4F, -19.2, -8.0, -15.4, -8.0, 3.2, []);
addWallWithDoors(g4F, -15.4, -11.8, -15.4, -8.0, 3.2, [{ pos: 2.7, width: 0.9, swingDir: [-1, 0], hinge: 'end', type: 'single' }]);
addBedSet(g4F, -17.6, -10.3, Math.PI / 2, 'single', true);

addRoomFloor(g4F, -14.2, -10.6, 2.4, 2.4, matBathTile, 0.43);
addWallWithDoors(g4F, -13.0, -11.8, -13.0, -9.4, 3.2, []);
addWallWithDoors(g4F, -15.4, -9.4, -13.0, -9.4, 3.2, [{ pos: 1.2, width: 0.8, type: 'pocket' }]);
addBathroomFixtures(g4F, -14.2, -10.6, false, 0);

addRoomFloor(g4F, -9.9, 10.4, 3.0, 2.8, matBathTile);
addWallWithDoors(g4F, -8.4, 9.0, -8.4, 11.8, 3.2, []);
addWallWithDoors(g4F, -11.4, 9.0, -8.4, 9.0, 3.2, [{ pos: 1.5, width: 0.85, type: 'pocket' }]);
addBathroomFixtures(g4F, -9.9, 10.4, false, Math.PI);

// 5F — TOPOLOGY E: CONCENTRIC ARC MASTER SANCTUARY (MULLIONED PENTHOUSE CURTAIN WALL + ALL DOORS!)
export const g5F = createFloorGroup('5F');
createFloorSlab(g5F, 40, 0.38, 25, matTravertine, { holeRadius: STAIR_HOLE_RADIUS });
registerShell(addOrganicSlabRibbon(g5F, 3.55, 0.36, matDarkBronze, { holeRadius: STAIR_HOLE_RADIUS }));
addRationalGridColumns(g5F, 3.45, 0.4);
addSpiralAtrium(g5F, 3.45, true);
addExteriorGlassShell(g5F, 3.3, 2.05, {
  xMin: -18.0,
  xMax: 16.0,
  zMin: -9.6,
  zMax: 9.6,
});

addRoomFloor(g5F, 11.4, 1.8, 9.2, 8.0, matBedroomWood);
addCurvedWall(g5F, 11.4, 1.8, 5.1, Math.PI * 1.24, Math.PI * 1.76, 3.2, matCurvedWoodWall);
addWallWithDoors(g5F, 6.8, 5.8, 16.0, 5.8, 3.2, [{ pos: 2.0, width: 1.5, swingDir: [0, -1], type: 'double' }]);
addBedSet(g5F, 12.6, 1.8, -Math.PI / 2, 'king', false);

const spaFloor5 = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.08, 28), matBathTile);
spaFloor5.scale.set(1.25, 1, 0.85); spaFloor5.position.set(11.2, 0.44, -6.0); spaFloor5.userData.noCollide = true; g5F.add(spaFloor5);
addWallWithDoors(g5F, 6.4, -9.6, 6.4, -2.2, 3.2, []);
addWallWithDoors(g5F, 6.4, -2.2, 16.0, -2.2, 3.2, [{ pos: 4.8, width: 1.5, swingDir: [0, -1], type: 'double' }]);
addBathroomFixtures(g5F, 11.2, -6.0, true, 0);

addRoomFloor(g5F, -2.1, -7.0, 5.0, 5.2, matBedroomWood);
addWallWithDoors(g5F, -4.6, -9.6, -4.6, -4.4, 3.2, []);
addWallWithDoors(g5F, 0.4, -9.6, 0.4, -4.4, 3.2, []);
addWallWithDoors(g5F, -4.6, -4.4, 0.4, -4.4, 3.2, [{ pos: 2.5, width: 0.95, swingDir: [0, -1], hinge: 'start', type: 'single' }]);

addRoomFloor(g5F, 3.4, -7.0, 6.0, 5.2, matBedroomWood);
addWallWithDoors(g5F, 0.4, -4.4, 6.4, -4.4, 3.2, [{ pos: 3.0, width: 1.0, swingDir: [0, -1], hinge: 'start', type: 'single' }]);

addRoomFloor(g5F, -15.2, 6.2, 5.6, 6.8, matBedroomWood);
addWallWithDoors(g5F, -12.4, 2.8, -12.4, 9.6, 3.2, []);
addWallWithDoors(g5F, -18.0, 2.8, -12.4, 2.8, 3.2, [{ pos: 4.2, width: 0.95, swingDir: [0, 1], hinge: 'end', type: 'single' }]);
const studyDesk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 1.1), matWood); studyDesk.position.set(-15.4, 0.84, 6.6); g5F.add(studyDesk);

addRoomFloor(g5F, -9.7, 6.2, 5.4, 6.8, matBedroomWood);
addWallWithDoors(g5F, -7.0, 2.8, -7.0, 9.6, 3.2, []);
addWallWithDoors(g5F, -12.4, 2.8, -7.0, 2.8, 3.2, [{ pos: 4.0, width: 0.95, swingDir: [0, 1], hinge: 'end', type: 'single' }]);
const herDesk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 1.1), matWood); herDesk.position.set(-9.8, 0.84, 6.6); g5F.add(herDesk);

addRoomFloor(g5F, -16.1, -7.7, 3.8, 3.8, matBedroomWood, 0.43);
addWallWithDoors(g5F, -18.0, -5.8, -14.2, -5.8, 3.2, []);
addWallWithDoors(g5F, -14.2, -9.6, -14.2, -5.8, 3.2, [{ pos: 2.7, width: 0.9, swingDir: [-1, 0], hinge: 'end', type: 'single' }]);
addBedSet(g5F, -16.4, -8.1, Math.PI / 2, 'single', true);

addRoomFloor(g5F, -13.0, -8.4, 2.4, 2.4, matBathTile, 0.43);
addWallWithDoors(g5F, -11.8, -9.6, -11.8, -7.2, 3.2, []);
addWallWithDoors(g5F, -14.2, -7.2, -11.8, -7.2, 3.2, [{ pos: 1.2, width: 0.8, type: 'pocket' }]);
addBathroomFixtures(g5F, -13.0, -8.4, false, 0);

addRoomFloor(g5F, -8.8, -7.6, 4.0, 4.0, matConcrete, 0.43);
addWallWithDoors(g5F, -10.8, -9.6, -10.8, -5.6, 3.2, [], matConcrete, 0.28);
addWallWithDoors(g5F, -6.8, -9.6, -6.8, -5.6, 3.2, [], matConcrete, 0.28);
addWallWithDoors(g5F, -10.8, -5.6, -6.8, -5.6, 3.2, [{ pos: 2.0, width: 0.95, swingDir: [0, 1], hinge: 'start', type: 'single' }], matConcrete, 0.28);

// --- ROOF (19.7m+, Excluded from 5-story count, with Organic Tempered Glass Parapet & Walkable Skylight Headhouse!) ---
export const gRoof = createFloorGroup('roof');
addOrganicSlabRibbon(gRoof, 0.0, 0.42, matTravertine, {
  holeRadius: STAIR_HOLE_RADIUS,
  isWalkableRoof: true,
  addParapet: true,
});
const roofWoodPts = [[4, -8], [17, -7], [18, 5], [14, 10], [5, 9], [3.5, 1]];
gRoof.add(createOrganicFlatShape(roofWoodPts, 0.16, matWood, 0.42));
registerPolygonSurface({ parent: gRoof, points: roofWoodPts, lyTop: 0.58 });

const skyCanopy = createOrganicFlatShape([[5, -7], [16, -6], [16.5, 3], [11, 6], [5, 3]], 0.22, matDarkBronze, 3.25);
skyCanopy.castShadow = true; skyCanopy.userData.noCollide = true; gRoof.add(skyCanopy);
[[6.5, -5], [14.8, -4.5], [14.8, 2.2], [6.5, 2.0]].forEach(([px, pz]) => {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.9, 10), matDarkBronze); post.position.set(px, 1.88, pz); gRoof.add(post);
});
gRoof.add(createOrganicFlatShape([[-18, -9], [-7, -9], [-6, 6], [-16, 8], [-19, 0]], 0.35, new THREE.MeshStandardMaterial({ color: 0x4b6b43, roughness: 0.9 }), 0.42));

// Roof Sky Lounge Sofas, Fire Table & Concealed Solar Array
const roofSofa = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.44, 8, 20, Math.PI * 1.2), matSofa);
roofSofa.rotation.x = Math.PI / 2; roofSofa.position.set(10.5, 0.88, -1.2); roofSofa.userData.noCollide = true; gRoof.add(roofSofa);
registerArcCollider({
  parent: gRoof,
  lx: 10.5,
  lz: -1.2,
  radius: 2.4,
  halfThick: 0.44,
  startAng: 0,
  endAng: Math.PI * 1.2,
  lyMin: 0.55,
  lyMax: 1.35,
  convention: 'polar',
  tag: 'roofSofa',
});
const roofFire = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.48, 16), matWarmGlow);
roofFire.position.set(10.5, 0.74, -1.2); gRoof.add(roofFire);
for (let i = 0; i < 3; i++) {
  const sp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 1.8), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.16, metalness: 0.84, envMapIntensity: 1.3 }));
  sp.position.set(-13.5, 0.95, -5.0 + i * 2.5); sp.rotation.x = 0.25; gRoof.add(sp);
}

// Build continuous 8-level walkable helical staircase (B2 -> B1 -> 1F -> 2F -> 3F -> 4F -> 5F -> Roof)
buildEstateStairs();

// B2 Micro-Details: 50m Olympic Pool Lane Dividers + KTV Glowing Stage
for (let lx = 28; lx <= 36; lx += 2.6) {
  const lane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 48), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
  lane.position.set(lx, 0.65, 0); lane.userData.noCollide = true; gB2.add(lane);
}
const ktvStage = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.35, 3.2), new THREE.MeshStandardMaterial({ color: 0x3b2d5e, emissive: 0x8b5cf6, emissiveIntensity: 0.35 }));
ktvStage.position.set(10, 0.62, 35.5); gB2.add(ktvStage);
