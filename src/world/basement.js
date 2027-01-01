import * as THREE from 'three';
import { scene } from '../core/scene.js';
import {
  create68BayGarageTexture,
  createWoodTexture,
  matTravertine,
  matBathTile,
  matStudioTile,
  matBedroomWood,
  matDarkBronze,
  matGlass,
  matInteriorWall,
  matCurvedWoodWall,
  matUndergroundWall,
  matWarmGlow,
  matWater,
  matCinemaFloor,
  matKtvFloor,
  matWineWood,
  matScreenGlow,
} from '../core/materials.js';
import {
  createFloorGroup,
  createFloorSlab,
  addRoomFloor,
  addWallWithDoors,
  addSpiralAtrium,
  addBedSet,
  addBathroomFixtures,
  createLuxuryCar,
  buildInstancedGarageFleet,
  matUndergroundGlass,
} from './buildingHelpers.js';
import { STAIR_HOLE_RADIUS } from './stairs.js';

function addBasementPerimeterColliders(parent, h = 4.0) {
  [
    [92.4, h, 0.5, 0, h * 0.5 + 0.2, 45.2],
    [92.4, h, 0.5, 0, h * 0.5 + 0.2, -45.2],
    [0.5, h, 90.4, 46.2, h * 0.5 + 0.2, 0],
    [0.5, h, 90.4, -46.2, h * 0.5 + 0.2, 0],
  ].forEach(([w, bh, d, x, y, z]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, bh, d), matUndergroundWall);
    p.position.set(x, y, z);
    p.userData.colliderOnly = true;
    parent.add(p);
  });
}

// -------------------------------------------------------------------------
// FLOOR B2 (92m × 90m = 8,280 m² — 12 DIVERSE SUBTERRANEAN FACILITIES WITH PROPER DOUBLE DOORS!)
// -------------------------------------------------------------------------
export const gB2 = createFloorGroup('B2', true);
createFloorSlab(gB2, 92, 0.4, 90, matUndergroundWall);
const b2Rim = new THREE.Mesh(new THREE.BoxGeometry(92.4, 4.0, 90.4), matUndergroundGlass);
b2Rim.position.y = 2.2;
b2Rim.userData.noCollide = true;
gB2.add(b2Rim);
addBasementPerimeterColliders(gB2, 4.0);
addSpiralAtrium(gB2, 4.0, false, -1.5);

addRoomFloor(gB2, 31, 0, 26, 76, matBathTile);
const b2Pool = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.25, 50), matWater);
b2Pool.position.set(31, 0.48, 0);
b2Pool.userData.noCollide = true;
gB2.add(b2Pool);
addWallWithDoors(gB2, 18, -38, 18, 38, 3.8, [
  { pos: 38, width: 2.4, swingDir: [1, 0], type: 'double' }
], matInteriorWall, 0.32);
addBathroomFixtures(gB2, 24, -34, true, 0); addBathroomFixtures(gB2, 38, -34, true, 0);

const _b2CourtWoodTex = createWoodTexture('#a87c4f', 1 / 2.0, 1 / 2.0, { seed: 915, rows: 10 });
const matSportCourt = new THREE.MeshStandardMaterial({
  map: _b2CourtWoodTex,
  bumpMap: _b2CourtWoodTex,
  bumpScale: 0.008,
  roughness: 0.38,
  metalness: 0.06,
  envMapIntensity: 0.85,
});
matSportCourt.userData.worldUV = true;
addRoomFloor(gB2, -31, -10, 26, 46, matSportCourt);
addRoomFloor(gB2, -31, 24, 26, 20, matStudioTile);
addWallWithDoors(gB2, -18, -36, -18, 36, 3.8, [
  { pos: 26, width: 2.4, swingDir: [-1, 0], type: 'double' },
  { pos: 60, width: 2.0, swingDir: [-1, 0], type: 'double' }
], matInteriorWall, 0.32);
addWallWithDoors(gB2, -44, 14, -18, 14, 3.8, [
  { pos: 13, width: 1.8, swingDir: [0, 1], type: 'double' }
], matInteriorWall, 0.28);
const courtMark = new THREE.Mesh(new THREE.BoxGeometry(16, 0.04, 28), new THREE.MeshStandardMaterial({ color: 0xc59a6b, roughness: 0.45 }));
courtMark.position.set(-31, 0.47, -10);
courtMark.userData.noCollide = true;
gB2.add(courtMark);

addRoomFloor(gB2, -6, 26, 20, 24, matCinemaFloor);
addRoomFloor(gB2, 10, 26, 12, 24, matKtvFloor);
addWallWithDoors(gB2, 4, 14, 4, 38, 3.8, [], matCurvedWoodWall, 0.28);
addWallWithDoors(gB2, -16, 14, 16, 14, 3.8, [
  { pos: 10, width: 2.0, swingDir: [0, -1], type: 'double' },
  { pos: 26, width: 1.8, swingDir: [0, -1], type: 'double' }
], matCurvedWoodWall, 0.32);
const megaScreen = new THREE.Mesh(new THREE.BoxGeometry(11.5, 3.3, 0.2), matScreenGlow);
megaScreen.position.set(-6, 2.2, 37.5); gB2.add(megaScreen);

addRoomFloor(gB2, 0, -26, 32, 28, matBedroomWood);
addWallWithDoors(gB2, -16, -12, 16, -12, 3.8, [
  { pos: 16, width: 2.2, swingDir: [0, -1], type: 'double' }
], matCurvedWoodWall, 0.32);
for (let i = 0; i < 6; i++) {
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.2, 9.5), matWineWood); rack.position.set(-12 + i * 4.8, 2.0, -32); gB2.add(rack);
}
const diyBench = new THREE.Mesh(new THREE.BoxGeometry(10, 0.9, 2.2), matDarkBronze); diyBench.position.set(0, 0.9, -18); gB2.add(diyBench);

// -------------------------------------------------------------------------
// FLOOR B1 (92m × 90m = 8,280 m² — 68-BAY COLLECTOR MEGA-GARAGE + PROPER DOORS ON STAFF WING!)
// -------------------------------------------------------------------------
export const gB1 = createFloorGroup('B1', true);
const _b1EpoxyTex = create68BayGarageTexture();
const matB1Epoxy = new THREE.MeshStandardMaterial({
  map: _b1EpoxyTex,
  roughness: 0.32,
  metalness: 0.18,
  envMapIntensity: 0.85,
});
createFloorSlab(gB1, 92, 0.4, 90, matB1Epoxy, {
  holeRadius: STAIR_HOLE_RADIUS,
  holeX: 0,
  holeZ: -1.5,
  planarUv: true,
});
const b1Rim = new THREE.Mesh(new THREE.BoxGeometry(92.4, 4.0, 90.4), matUndergroundGlass);
b1Rim.position.y = 2.2;
b1Rim.userData.noCollide = true;
gB1.add(b1Rim);
addBasementPerimeterColliders(gB1, 4.0);
addSpiralAtrium(gB1, 4.0, false, -1.5);

addRoomFloor(gB1, 2, 2, 20, 16, matTravertine, 0.43, {
  holeX: 0,
  holeZ: -1.5,
  holeRadius: STAIR_HOLE_RADIUS,
});
addWallWithDoors(gB1, -8, 10, 12, 10, 3.6, [{ pos: 10, width: 2.2, swingDir: [0, -1], type: 'double' }], matGlass, 0.16);
addWallWithDoors(gB1, -8, -6, 12, -6, 3.6, [{ pos: 10, width: 2.2, swingDir: [0, 1], type: 'double' }], matGlass, 0.16);
addWallWithDoors(gB1, -8, -6, -8, 10, 3.6, [], matGlass, 0.16);
addWallWithDoors(gB1, 12, -6, 12, 10, 3.6, [], matGlass, 0.16);

export const turntableGroup = new THREE.Group(); turntableGroup.position.set(-14, 0.44, 5);
turntableGroup.userData.dynamic = true;
const ttDisc = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 6.0, 0.1, 32), new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.24, metalness: 0.58, envMapIntensity: 1.1 }));
turntableGroup.add(ttDisc);
const ttRing = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.08, 8, 36), matWarmGlow); ttRing.rotation.x = Math.PI / 2; turntableGroup.add(ttRing);
gB1.add(turntableGroup);
[0, 2.09, 4.18].forEach((ang, i) => {
  const car = createLuxuryCar([0xd93838, 0xe8e8ea, 0xd8b57c][i], ['supercar', 'sedan', 'suv'][i]);
  car.position.set(Math.cos(ang) * 3.1, 0.05, Math.sin(ang) * 3.1);
  car.rotation.y = -ang + Math.PI / 2; turntableGroup.add(car);
});
// Static circle collider for the 6m rotating showcase turntable
const ttCollider = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 1.5, 16), matDarkBronze);
ttCollider.position.set(-14, 1.15, 5);
ttCollider.userData.colliderOnly = true;
gB1.add(ttCollider);

// B1 Staff Dorm Wing (4 calibrated 15.2㎡ dorms + 18㎡ shared bath + 38㎡ security room, ALL with proper doors!)
addRoomFloor(gB1, -40.5, -24, 7.6, 24, matBedroomWood, 0.43);
addWallWithDoors(gB1, -36.7, -36, -36.7, -12, 3.6, [
  { pos: 1.9, width: 0.95, swingDir: [-1, 0], hinge: 'start', type: 'single' },
  { pos: 6.1, width: 0.95, swingDir: [-1, 0], hinge: 'start', type: 'single' },
  { pos: 10.3, width: 0.95, swingDir: [-1, 0], hinge: 'start', type: 'single' },
  { pos: 14.5, width: 0.95, swingDir: [-1, 0], hinge: 'start', type: 'single' },
  { pos: 21.2, width: 0.95, swingDir: [-1, 0], type: 'pocket' }
], matInteriorWall, 0.22);
for (let i = 0; i < 4; i++) {
  addBedSet(gB1, -42.2, -33.6 + i * 4.2, Math.PI / 2, 'single', true);
  addWallWithDoors(gB1, -44.3, -31.8 + i * 4.2, -36.7, -31.8 + i * 4.2, 3.6, [], matInteriorWall, 0.18);
}
addRoomFloor(gB1, -40.5, -14.8, 7.4, 5.4, matBathTile, 0.44);
addBathroomFixtures(gB1, -41.2, -14.8, false, Math.PI / 2);

addRoomFloor(gB1, -32.2, -32.0, 6.2, 6.2, matStudioTile, 0.43);
addWallWithDoors(gB1, -29.1, -35.1, -29.1, -28.9, 3.6, [], matInteriorWall, 0.22);
addWallWithDoors(gB1, -35.3, -28.9, -29.1, -28.9, 3.6, [
  { pos: 3.1, width: 1.0, swingDir: [0, -1], hinge: 'start', type: 'single' }
], matInteriorWall, 0.22);

const carPalette = [0xf2f4f7, 0x1c2026, 0x7b8696, 0xb83834, 0x2d4e78, 0xc7a35e, 0x265c44, 0x3b2c4e];
const carStyles = ['supercar', 'sedan', 'suv'];
const lineMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.52 });
function addBayLines(x, z, w, d) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.43, z);
  m.userData.noCollide = true;
  gB1.add(m);
}

const parkedFleet = [];
for (let i = 0; i < 16; i++) {
  addBayLines(-25 + i * 3.85, -39.5, 0.08, 6.2);
  if (i % 4 !== 3) parkedFleet.push({ x: -25 + i * 3.85, y: 0.4, z: -39.5, rotY: 0, color: carPalette[i % carPalette.length], style: carStyles[i % 3] });
}
for (let i = 0; i < 7; i++) {
  addBayLines(-10 + i * 4.1, -22.2, 0.08, 6.0);
  addBayLines(-10 + i * 4.1, -15.2, 0.08, 6.0);
  parkedFleet.push({ x: -10 + i * 4.1, y: 0.4, z: -22.2, rotY: Math.PI, color: carPalette[(i + 2) % carPalette.length], style: carStyles[(i + 1) % 3] });
  if (i % 2 === 0) parkedFleet.push({ x: -10 + i * 4.1, y: 0.4, z: -15.2, rotY: 0, color: carPalette[(i + 5) % carPalette.length], style: 'supercar' });
}
for (let i = 0; i < 14; i++) {
  addBayLines(40.5, -25 + i * 4.6, 6.2, 0.08);
  if (i % 3 !== 2) parkedFleet.push({ x: 40.5, y: 0.4, z: -25 + i * 4.6, rotY: -Math.PI / 2, color: carPalette[(i + 1) % carPalette.length], style: carStyles[(i + 2) % 3] });
}
for (let i = 0; i < 12; i++) {
  addBayLines(-8 + i * 4.2, 40.2, 0.08, 6.2);
  if (i % 3 !== 1) parkedFleet.push({ x: -8 + i * 4.2, y: 0.4, z: 40.2, rotY: Math.PI, color: carPalette[(i + 3) % carPalette.length], style: carStyles[i % 3] });
}
for (let i = 0; i < 12; i++) {
  addBayLines(-40.5, 2 + i * 4.4, 6.2, 0.08);
  if (i % 2 === 0) parkedFleet.push({ x: -40.5, y: 0.4, z: 2 + i * 4.4, rotY: Math.PI / 2, color: carPalette[(i + 4) % carPalette.length], style: carStyles[(i + 1) % 3] });
}
buildInstancedGarageFleet(gB1, parkedFleet);

const matEvPillar = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.30, metalness: 0.72, envMapIntensity: 1.0 });
const matEvLed = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
for (let i = 0; i < 16; i += 2) {
  const ev = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.4, 0.24), matEvPillar); ev.position.set(-25 + i * 3.85, 1.1, -43.2); gB1.add(ev);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.45, 0.26), matEvLed); led.position.set(-25 + i * 3.85, 1.35, -43.18); led.userData.noCollide = true; gB1.add(led);
}
const matCeilingLed = new THREE.MeshBasicMaterial({ color: 0xe6f2ff });
[-31, -8, 16, 32].forEach(z => {
  const tube = new THREE.Mesh(new THREE.BoxGeometry(72, 0.08, 0.16), matCeilingLed); tube.position.set(0, 3.92, z); tube.userData.noCollide = true; gB1.add(tube);
});

export const cruisingCar = createLuxuryCar(0xf8fafc);
cruisingCar.userData.dynamic = true;
export const cruiseCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-4.5, 0.2, 56), new THREE.Vector3(-4.5, 0.2, 46),
  new THREE.Vector3(-19.5, 0.15, 43), new THREE.Vector3(-25.5, -1.2, 37),
  new THREE.Vector3(-28.5, -3.75, 25), new THREE.Vector3(-24.0, -3.8, 12),
  new THREE.Vector3(-8.0, -3.8, 18), new THREE.Vector3(24.0, -3.8, 18),
  new THREE.Vector3(28.0, -3.8, -10), new THREE.Vector3(22.0, -3.8, -30),
  new THREE.Vector3(-14.0, -3.8, -30), new THREE.Vector3(-28.0, -3.8, -8),
  new THREE.Vector3(-28.5, -3.75, 22)
], false);
cruisingCar.position.set(3.2, 0.14, 24.5);
cruisingCar.lookAt(3.2, 0.14, 32.0);
scene.add(cruisingCar);
