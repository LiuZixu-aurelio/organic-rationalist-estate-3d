import * as THREE from 'three';
import { scene, gpuInfo } from '../core/scene.js';
import {
  createGrassTexture,
  createStoneTileTexture,
  createPlasterTexture,
  matTravertine,
  matWood,
  matDarkBronze,
  matChampagneBronze,
  matGlass,
  matConcrete,
  matWarmGlow,
  matWater,
  matPondWater,
  matCurvedWoodWall,
  matBedFabric,
} from '../core/materials.js';
import {
  registerMoundSurface,
  registerPolygonSurface,
} from '../core/collision.js';

// =========================================================================
// 5. 10,000 m² DUAL-CHARACTER COURTYARD:
//    - EAST/SE: OPEN SUNLIT LAWN + ORGANIC POOL
//    - NORTH/NW: CHINESE WINDING GARDEN PATHS + NINE-TURN BRIDGE + MOON GATE + BAMBOO
//    - FULL 360° PERIMETER STROLL LOOP + MULTI-LAYER BOTANICAL PRIVACY HEDGES!
// =========================================================================
export const groundGroup = new THREE.Group();
scene.add(groundGroup);
export const groundMaterials = [];
const _useHwBump = !(gpuInfo && gpuInfo.isSoftware);
function registerGroundMat(mat, worldUV = false) {
  mat.userData.alwaysTransparent = Boolean(mat.transparent);
  mat.userData.baseOpacity = mat.opacity !== undefined ? mat.opacity : 1.0;
  if (worldUV) mat.userData.worldUV = true;
  if (!mat.userData.alwaysTransparent) {
    mat.transparent = false;
    mat.opacity = 1.0;
    mat.depthWrite = true;
  }
  groundMaterials.push(mat);
  return mat;
}

const _grassTex = createGrassTexture(1 / 3.4, 1 / 3.4);
const matLawn = registerGroundMat(
  new THREE.MeshStandardMaterial({
    map: _grassTex,
    bumpMap: _useHwBump ? _grassTex : null,
    bumpScale: _useHwBump ? 0.015 : 0,
    roughness: 0.90,
  }),
  true
);
const matMoundLawn = registerGroundMat(
  new THREE.MeshStandardMaterial({
    map: _grassTex,
    bumpMap: _useHwBump ? _grassTex : null,
    bumpScale: _useHwBump ? 0.014 : 0,
    color: 0xdce8d2,
    roughness: 0.92,
  }),
  true
);
const _pavingTex = createStoneTileTexture('#cfc8ba', 'rgba(85,80,72,0.28)', 1 / 2.6, 1 / 2.6, { seed: 811, veined: false });
const matPaving = registerGroundMat(
  new THREE.MeshStandardMaterial({
    map: _pavingTex,
    bumpMap: _useHwBump ? _pavingTex : null,
    bumpScale: _useHwBump ? 0.012 : 0,
    roughness: 0.72,
  }),
  true
);
const _pedWalkTex = createStoneTileTexture('#e2d8c6', 'rgba(125,110,90,0.28)', 1 / 2.0, 1 / 2.0, { seed: 822, veined: true });
const matPedWalk = registerGroundMat(
  new THREE.MeshStandardMaterial({
    map: _pedWalkTex,
    bumpMap: _useHwBump ? _pedWalkTex : null,
    bumpScale: _useHwBump ? 0.010 : 0,
    roughness: 0.58,
  }),
  true
);
const _strollTex = createStoneTileTexture('#cbbba2', 'rgba(110,96,78,0.24)', 1 / 1.8, 1 / 1.8, { seed: 833, veined: true });
const matStrollTrail = registerGroundMat(
  new THREE.MeshStandardMaterial({
    map: _strollTex,
    bumpMap: _useHwBump ? _strollTex : null,
    bumpScale: _useHwBump ? 0.011 : 0,
    roughness: 0.76,
  }),
  true
);
const matHedge = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x2f5133, roughness: 0.90, envMapIntensity: 0.3 }));
export const matBamboo = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x587e45, roughness: 0.62, envMapIntensity: 0.45 }));
const matTaihuRock = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x767874, roughness: 0.84, envMapIntensity: 0.45 }));

function addGroundSlab(w, d, x, z, y = -0.15, h = 0.3, mat = matLawn) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  m.userData.walkable = true;
  groundGroup.add(m);
  return m;
}
// North, East, West slabs + South slabs cleanly split around the sunken garage ramp pit (x ∈ [-28.45, -20.55], z ∈ [11, 37.8])
addGroundSlab(100, 36, 0, -32);
addGroundSlab(21.55, 39, -39.225, 30.5); // South-West lawn (west of ramp)
addGroundSlab(70.55, 39, 14.725, 30.5);  // South & South-East lawn (east of ramp)
addGroundSlab(7.90, 12.2, -24.5, 43.9);  // South-of-ramp approach ground (z: 37.8..50)
addGroundSlab(30, 25, 35, -1.5);
addGroundSlab(19.45, 25, -39.725, -1.5); // Far-West lawn
addGroundSlab(10.55, 24, -25.275, -2.0); // West-of-building lawn (stops at ramp north edge z = 10)

// --- ARCHITECTURAL TRAVERTINE PODIUM PLINTH & CEREMONIAL ENTRANCE STEPS AROUND 1F ---
const matPlinthTravertine = registerGroundMat(matTravertine.clone(), true);
function addTerraceStep(w, h, d, x, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matPlinthTravertine);
  m.position.set(x, h * 0.5, z);
  m.castShadow = true;
  m.receiveShadow = true;
  m.userData.walkable = true;
  groundGroup.add(m);
  return m;
}
// Perimeter 0.15m travertine podium skirt around 1F footprint (x: ±20.8, z: -14.8..11.8)
addTerraceStep(41.6, 0.15, 1.0, 0, 11.4);
addTerraceStep(41.6, 0.15, 1.0, 0, -14.4);
addTerraceStep(1.0, 0.15, 26.6, 20.4, -1.5);
addTerraceStep(1.0, 0.15, 26.6, -20.4, -1.5);
// South Grand Entrance 2-Tier Ceremonial Travertine Steps (connects courtyard y=0 -> 0.15 -> 0.29 -> 1F y=0.42)
addTerraceStep(12.2, 0.15, 2.4, 1.4, 12.2);
addTerraceStep(10.8, 0.29, 1.5, 1.2, 11.55);
// North Chinese Garden Portal 2-Tier Terrace Steps (connects 1F North Patio Doors x=-3.6 to Winding Path A)
addTerraceStep(7.2, 0.15, 2.2, -3.5, -15.0);
addTerraceStep(6.0, 0.29, 1.3, -3.5, -14.45);

// Organic sculpted garden mounds (concentrated in North-West Chinese garden side!)
function addOrganicMound(x, z, rx, rz, h) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), matMoundLawn);
  m.scale.set(rx, h, rz);
  m.position.set(x, -0.05, z);
  m.receiveShadow = true;
  m.userData.noCollide = true;
  groundGroup.add(m);
  registerMoundSurface({ cx: x, cz: z, rx, rz, yBase: -0.05, height: h });
}
addOrganicMound(-30, -34, 11, 7.5, 1.8);
addOrganicMound(-13, -38, 9, 6.0, 1.4);
addOrganicMound(-34, -12, 7.5, 9, 1.5);

// Subterranean earth cutaway rim
const matSoil = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x26221e, roughness: 0.95, side: THREE.DoubleSide }));
const rimDepth = 9.0;
const rimGeoNS = new THREE.BoxGeometry(100.4, rimDepth, 0.4), rimGeoEW = new THREE.BoxGeometry(0.4, rimDepth, 100.4);
[[0, -50.1, rimGeoNS], [0, 50.1, rimGeoNS], [50.1, 0, rimGeoEW], [-50.1, 0, rimGeoEW]].forEach(([rx, rz, g]) => {
  const rm = new THREE.Mesh(g, matSoil);
  rm.position.set(rx, -rimDepth / 2 - 0.15, rz);
  rm.userData.noCollide = true;
  groundGroup.add(rm);
});

// Surrounding natural estate apron & distant scenic foothills (replaces artificial floating grid!)
const matOuterMeadow = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x4b6344, roughness: 0.96 }));
const matDistantHill = new THREE.MeshStandardMaterial({ color: 0x4f6458, roughness: 0.98 });
const apronRing = new THREE.Mesh(new THREE.RingGeometry(68, 255, 36), matOuterMeadow);
apronRing.rotation.x = -Math.PI / 2;
apronRing.position.y = -0.35;
apronRing.userData.noCollide = true;
groundGroup.add(apronRing);
// Soft surrounding hillside ridges at r ≈ 175–220m for realistic 5F & Roof terrace vista
for (let i = 0; i < 14; i++) {
  const ang = (i / 14) * Math.PI * 2 + 0.2;
  const dist = 165 + (i % 3) * 24;
  const hRadius = 38 + (i % 4) * 14;
  const hHeight = 16 + (i % 3) * 11;
  const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), matDistantHill);
  hill.scale.set(hRadius * 1.4, hHeight, hRadius);
  hill.position.set(Math.cos(ang) * dist, -1.2, Math.sin(ang) * dist);
  hill.userData.noCollide = true;
  groundGroup.add(hill);
}
export const subGrid = new THREE.GridHelper(100, 20, 0xd8b57c, 0x38bdf8);
subGrid.position.y = -8.48; subGrid.material.transparent = true; subGrid.material.opacity = 0.2; scene.add(subGrid);

// Perimeter Privacy Wall
const _wallPlasterTex = createPlasterTexture('#dad3c6', 3.4);
const matWall = registerGroundMat(
  new THREE.MeshStandardMaterial({
    map: _wallPlasterTex,
    bumpMap: _useHwBump ? _wallPlasterTex : null,
    bumpScale: _useHwBump ? 0.008 : 0,
    roughness: 0.78,
  }),
  true
);
function addWallSegment(w, h, d, x, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matWall);
  m.position.set(x, h / 2, z); m.castShadow = false; m.receiveShadow = true; groundGroup.add(m);
  // Dark bronze coping cap on perimeter estate wall
  const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.08, d + 0.08), matDarkBronze);
  cap.position.set(x, h + 0.04, z); cap.userData.noCollide = true; groundGroup.add(cap);
}
addWallSegment(100, 2.8, 0.6, 0, -49.7);
addWallSegment(0.6, 2.8, 100, 49.7, 0);
addWallSegment(0.6, 2.8, 100, -49.7, 0);
addWallSegment(38, 2.8, 0.6, -31, 49.7);
addWallSegment(9, 2.8, 0.6, 6.5, 49.7);
addWallSegment(31, 2.8, 0.6, 34.5, 49.7);

// --- 360° PERIMETER ESTATE STROLL LOOP (绕院一圈散步道, X: ±44.5, Z: ±44.5) ---
function addStrollSegment(w, d, x, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.11, d), matStrollTrail);
  m.position.set(x, 0.055, z);
  m.receiveShadow = true;
  m.userData.walkable = true;
  groundGroup.add(m);
}
addStrollSegment(91, 2.2, 0, -44.5);   // North promenade
addStrollSegment(2.2, 91, 44.5, 0);    // East promenade
addStrollSegment(2.2, 91, -44.5, 0);   // West promenade
addStrollSegment(33, 2.2, -28.5, 44.5);// South-West promenade
addStrollSegment(28, 2.2, 31.5, 44.5); // South-East promenade

// --- STRONG BOTANICAL PRIVACY HEDGES & BAMBOO SCREENS (植物划分空间与强隐私屏障) ---
function addPrivacyHedge(w, h, d, x, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matHedge);
  m.position.set(x, h / 2, z); m.castShadow = true; m.receiveShadow = true; groundGroup.add(m);
}
// Outer perimeter inner-side tall privacy hedges (shielding the 360° stroll loop from outside!)
addPrivacyHedge(94, 3.4, 1.4, 0, -47.8);
addPrivacyHedge(1.4, 3.4, 94, 47.8, 0);
addPrivacyHedge(1.4, 3.4, 94, -47.8, 0);
addPrivacyHedge(34, 3.2, 1.4, -30, 47.8);
addPrivacyHedge(27, 3.2, 1.4, 34, 47.8);

// Internal privacy hedges dividing Functional Courtyard Zones!
addPrivacyHedge(1.2, 2.5, 22, 21.5, 26);
addPrivacyHedge(16, 2.3, 1.2, 30, 18);
addPrivacyHedge(16, 2.6, 1.2, -33, 12);
addPrivacyHedge(1.2, 2.4, 14, 18, -19);

// Chinese Garden Moon-Gate Privacy Screen Wall (月洞门景墙 between East Open Lawn & North Chinese Garden)
const moonWallL = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.2, 0.45), matTravertine);
moonWallL.position.set(16.5, 1.6, -18.5); moonWallL.castShadow = true; groundGroup.add(moonWallL);
const moonWallR = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.2, 0.45), matTravertine);
moonWallR.position.set(24.5, 1.6, -18.5); moonWallR.castShadow = true; groundGroup.add(moonWallR);
const moonTopBeam = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.28, 0.55), matDarkBronze);
moonTopBeam.position.set(20.5, 3.34, -18.5); moonTopBeam.userData.noCollide = true; groundGroup.add(moonTopBeam);
const moonArch = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.28, 10, 28, Math.PI), matDarkBronze);
moonArch.position.set(20.5, 1.5, -18.5); moonArch.userData.noCollide = true; groundGroup.add(moonArch);

// Bamboo Privacy Groves (翠竹林 cluster helper)
function addBambooGrove(cx, cz, count = 14, spreadX = 4, spreadZ = 4) {
  for (let i = 0; i < count; i++) {
    const bx = cx + (Math.sin(i * 12.7) * 0.5) * spreadX;
    const bz = cz + (Math.cos(i * 9.3) * 0.5) * spreadZ;
    const bh = 4.2 + (i % 4) * 0.7;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, bh, 6), matBamboo);
    stalk.position.set(bx, bh / 2, bz); stalk.castShadow = true; groundGroup.add(stalk);
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), matHedge);
    leaf.scale.set(1.2, 0.55, 1.2); leaf.position.set(bx, bh - 0.3, bz); leaf.userData.noCollide = true; groundGroup.add(leaf);
  }
}
addBambooGrove(-28, -22, 18, 9, 6);
addBambooGrove(-18, -32, 16, 8, 6);
addBambooGrove(-38, -2, 14, 5, 10);
addBambooGrove(14, -20, 12, 5, 4);
addBambooGrove(21, 34, 12, 3, 8);

// --- CHINESE WINDING GARDEN PATHS (北/西北中式园林曲径小道 + 九曲水桥 + 叠石假山 + 幽亭) ---
function addWindingStonePath(pts, count = 24, radius = 0.85) {
  const curve = new THREE.CatmullRomCurve3(pts);
  for (let i = 0; i <= count; i++) {
    const p = curve.getPoint(i / count);
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.06, 0.14, 12), matPedWalk);
    stone.scale.set(1.15, 1, 0.82);
    stone.position.set(p.x, 0.08, p.z);
    stone.rotation.y = (i * 0.6) % Math.PI;
    stone.receiveShadow = true;
    stone.userData.walkable = true;
    stone.userData.walkableShape = 'circle';
    groundGroup.add(stone);
  }
}
// Winding Path A: From Main House North Terrace meandering West through Bamboo & Rockery to Stroll Loop
addWindingStonePath([
  new THREE.Vector3(-3.6, 0, -15.4), new THREE.Vector3(-12, 0, -21),
  new THREE.Vector3(-22, 0, -19), new THREE.Vector3(-31, 0, -26),
  new THREE.Vector3(-38, 0, -34), new THREE.Vector3(-43, 0, -38)
], 32, 0.9);
// Winding Path B: Branching North-West through Rockery Pavilion to North Stroll Loop
addWindingStonePath([
  new THREE.Vector3(-22, 0, -19), new THREE.Vector3(-19, 0, -29),
  new THREE.Vector3(-12, 0, -36), new THREE.Vector3(-4, 0, -43)
], 22, 0.82);
// Winding Path C: From Moon-Gate curving into North Pond & Nine-Turn Bridge
addWindingStonePath([
  new THREE.Vector3(20.5, 0, -17.5), new THREE.Vector3(16, 0, -22),
  new THREE.Vector3(8, 0, -23), new THREE.Vector3(0, 0, -18)
], 18, 0.85);
// Winding Path D: West secluded meditation path
addWindingStonePath([
  new THREE.Vector3(-21, 0, -4), new THREE.Vector3(-30, 0, -6),
  new THREE.Vector3(-36, 0, 2), new THREE.Vector3(-43, 0, 6)
], 18, 0.8);

// Sculptural Taihu Rockery Clusters (叠石假山)
[[-24, -28, 2.2], [-26, -26, 1.5], [-15, -24, 1.8], [-35, -18, 2.0], [5, -35, 1.7]].forEach(([rx, rz, rs]) => {
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 1), matTaihuRock);
  rock.scale.set(1.2, 1.35, 0.9); rock.position.set(rx, rs * 0.75, rz); rock.castShadow = true; groundGroup.add(rock);
});

// Secluded North-West Garden Pavilion (竹林听风亭)
const nwPavFloor = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.5, 0.28, 6), matWood);
nwPavFloor.position.set(-34, 0.14, -27); nwPavFloor.userData.walkable = true; nwPavFloor.userData.walkableShape = 'circle'; groundGroup.add(nwPavFloor);
const nwPavRoof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 1.6, 6), matDarkBronze);
nwPavRoof.position.set(-34, 3.8, -27); nwPavRoof.castShadow = true; nwPavRoof.userData.noCollide = true; groundGroup.add(nwPavRoof);
for (let a = 0; a < 6; a++) {
  const ang = (a / 6) * Math.PI * 2;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.0, 8), matDarkBronze);
  col.position.set(-34 + Math.cos(ang) * 2.8, 1.75, -27 + Math.sin(ang) * 2.8); groundGroup.add(col);
}

// --- GRAND SOUTH GATEHOUSE: SEPARATED VEHICLE GATE + PEDESTRIAN GATE ---
const vehCanopy = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.48, 5.0), matDarkBronze);
vehCanopy.position.set(-5, 4.6, 49.2); vehCanopy.castShadow = true; vehCanopy.userData.noCollide = true; groundGroup.add(vehCanopy);
[-12.4, 2.4].forEach(gx => {
  const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.6, 1.6), matTravertine);
  p.position.set(gx, 2.3, 49.5); p.castShadow = true; groundGroup.add(p);
});
const vehGateBar = new THREE.Mesh(new THREE.BoxGeometry(13.0, 2.4, 0.16), matDarkBronze);
vehGateBar.position.set(-5, 1.25, 49.6); groundGroup.add(vehGateBar);

const guardBox = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.6, 4.0), matTravertine);
guardBox.position.set(6.5, 1.8, 48.2); guardBox.castShadow = true; groundGroup.add(guardBox);
const guardGlass = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.2, 4.18), matGlass);
guardGlass.position.set(6.5, 2.1, 48.2); guardGlass.userData.noCollide = true; groundGroup.add(guardGlass);
const guardFrame = new THREE.Mesh(new THREE.BoxGeometry(5.75, 0.08, 4.24), matDarkBronze);
guardFrame.position.set(6.5, 3.22, 48.2); guardFrame.userData.noCollide = true; groundGroup.add(guardFrame);

const pedCanopy = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.8, 0.35, 28), matCurvedWoodWall);
pedCanopy.scale.set(1.2, 1, 0.65); pedCanopy.position.set(15, 3.85, 49.0); pedCanopy.castShadow = true; pedCanopy.userData.noCollide = true; groundGroup.add(pedCanopy);
[11.2, 18.8].forEach(gx => {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 3.85, 12), matDarkBronze);
  p.position.set(gx, 1.92, 49.2); p.castShadow = true; groundGroup.add(p);
});

// Surface Driveway, Arrival Roundabout & Pedestrian Promenade
const mainDrive = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.12, 22), matPaving);
mainDrive.position.set(-5, 0.06, 38.5); mainDrive.receiveShadow = true; mainDrive.userData.walkable = true; groundGroup.add(mainDrive);
const motorCourt = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 0.13, 44), matPaving);
motorCourt.position.set(-2, 0.065, 23); motorCourt.receiveShadow = true; motorCourt.userData.walkable = true; motorCourt.userData.walkableShape = 'circle'; groundGroup.add(motorCourt);
const courtIsland = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.0, 0.46, 36), matTravertine);
courtIsland.position.set(-2, 0.23, 23); groundGroup.add(courtIsland);
const courtWater = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.48, 36), matWater);
courtWater.position.set(-2, 0.24, 23); courtWater.userData.noCollide = true; groundGroup.add(courtWater);

addWindingStonePath([
  new THREE.Vector3(15, 0, 49), new THREE.Vector3(16.5, 0, 37),
  new THREE.Vector3(14.0, 0, 24), new THREE.Vector3(9.5, 0, 16), new THREE.Vector3(5.2, 0, 12.6)
], 26, 1.65);
const pedWaterChannel = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 24), matWater);
pedWaterChannel.position.set(19.2, 0.07, 33); pedWaterChannel.userData.noCollide = true; groundGroup.add(pedWaterChannel);

// Dual-Lane Underground Garage Ramp (walkable tilted slab into B1!)
export const rampGroup = new THREE.Group(); scene.add(rampGroup);
const rampApproach = new THREE.Mesh(new THREE.BoxGeometry(22, 0.12, 7.6), matPaving);
rampApproach.position.set(-15, 0.06, 39.5); rampApproach.receiveShadow = true; rampApproach.userData.walkable = true; groundGroup.add(rampApproach);
const rampLen = 28, rampW = 7.4, rampDrop = 4.2, rampAngle = Math.atan2(rampDrop, rampLen);
const rampSlab = new THREE.Mesh(new THREE.BoxGeometry(rampW, 0.35, Math.hypot(rampLen, rampDrop)), matConcrete);
rampSlab.position.set(-24.5, -rampDrop / 2 - 0.1, 24);
rampSlab.rotation.x = -rampAngle;
rampSlab.receiveShadow = true;
rampSlab.userData.tiltedWalkable = true;
rampGroup.add(rampSlab);
[-rampW / 2 - 0.25, rampW / 2 + 0.25].forEach(dx => {
  const rw = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.9, rampLen + 1), matConcrete);
  rw.position.set(-24.5 + dx, -1.9, 24); rw.castShadow = true; rampGroup.add(rw);
  // Dark bronze safety guard coping along sunken ramp retaining walls
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.88, rampLen + 1), matDarkBronze);
  rail.position.set(-24.5 + dx, 0.92, 24); rail.castShadow = true; rampGroup.add(rail);
});
const rampPortalTop = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.38, 3.6), matDarkBronze);
rampPortalTop.position.set(-24.5, 3.2, 36.5); rampPortalTop.castShadow = true; rampPortalTop.userData.noCollide = true; rampGroup.add(rampPortalTop);
const rampPortalGlow = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 0.25), matWarmGlow);
rampPortalGlow.position.set(-24.5, 3.0, 38.0); rampPortalGlow.userData.noCollide = true; rampGroup.add(rampPortalGlow);
[-4.1, 4.1].forEach(rx => {
  const rp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.2, 1.4), matTravertine);
  rp.position.set(-24.5 + rx, 1.6, 36.5); rp.castShadow = true; rampGroup.add(rp);
});

export function createOrganicFlatShape(pts, depth, mat, yPos) {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[i], p1 = pts[(i + 1) % pts.length];
    shape.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 });
  geo.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = yPos + depth;
  mesh.receiveShadow = true;
  mesh.userData.noCollide = true;
  return mesh;
}

// EAST / SOUTH-EAST OPEN EXPANSIVE ZONE: Organic Infinity Pool + Open Sunlit Lawn!
const poolDeckPts = [[21, -15], [41, -15], [42, -4], [40, 8], [41, 16], [23, 15], [20, 3]];
const poolDeckMat = registerGroundMat(matWood.clone(), true);
groundGroup.add(createOrganicFlatShape(poolDeckPts, 0.22, poolDeckMat, 0.0));
registerPolygonSurface({ parent: groundGroup, points: poolDeckPts, lyTop: 0.22 });

export const poolWaterMesh = createOrganicFlatShape([[26, -12], [37, -11], [38, -2], [36, 6], [37, 12], [27, 11], [25, 1]], 0.14, registerGroundMat(matWater.clone()), 0.16);
poolWaterMesh.userData.dynamic = true;
groundGroup.add(poolWaterMesh);
const firepitBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.35, 28), matTravertine);
firepitBase.position.set(33, 0.18, 28); firepitBase.userData.walkable = true; firepitBase.userData.walkableShape = 'circle'; groundGroup.add(firepitBase);
export const fireCore = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.55, 16), matWarmGlow);
fireCore.position.set(33, 0.32, 28); fireCore.userData.dynamic = true; groundGroup.add(fireCore);

// NORTH CHINESE POND + ZIG-ZAG NINE-TURN BRIDGE (九曲水桥) + TEA PAVILION
groundGroup.add(createOrganicFlatShape([[-8, -24], [10, -22], [28, -23], [35, -31], [30, -40], [12, -40], [-4, -37], [-12, -30]], 0.16, registerGroundMat(matPondWater.clone()), 0.02));
// Nine-Turn Zig-Zag Bridge across the pond!
const bridgePts = [[0, -20], [2, -25], [7, -28], [11, -26], [16, -31], [21, -30.5]];
for (let i = 0; i < bridgePts.length - 1; i++) {
  const [x1, z1] = bridgePts[i], [x2, z2] = bridgePts[i + 1];
  const len = Math.hypot(x2 - x1, z2 - z1);
  const seg = new THREE.Mesh(new THREE.BoxGeometry(len + 0.45, 0.22, 1.55), matWood);
  seg.position.set((x1 + x2) / 2, 0.24, (z1 + z2) / 2);
  seg.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  seg.receiveShadow = true;
  seg.userData.walkable = true;
  groundGroup.add(seg);
}
const pavFloor = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 0.28, 32), matWood);
pavFloor.position.set(24, 0.21, -32); pavFloor.userData.walkable = true; pavFloor.userData.walkableShape = 'circle'; groundGroup.add(pavFloor);
const pavRoof = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.8, 0.26, 32), matDarkBronze);
pavRoof.position.set(24, 3.55, -32); pavRoof.castShadow = true; pavRoof.userData.noCollide = true; groundGroup.add(pavRoof);
for (let a = 0; a < 5; a++) {
  const ang = (a / 5) * Math.PI * 2;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 3.25, 10), matDarkBronze);
  col.position.set(24 + Math.cos(ang) * 3.6, 1.9, -32 + Math.sin(ang) * 3.6); groundGroup.add(col);
}

// Perimeter Privacy Trees & Specimen Maples (leaving East/SE lawn open!)
const foliageMat1 = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x3b593c, roughness: 0.88 }));
const foliageMat2 = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x527347, roughness: 0.88 }));
const mapleMat = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x9e4733, roughness: 0.85 }));
const trunkMat = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x524136, roughness: 0.9 }));
function addTree(x, z, scale = 1, type = 'canopy') {
  const g = new THREE.Group();
  const trunkH = 2.5 * scale;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * scale, 0.27 * scale, trunkH, 7), trunkMat);
  trunk.position.y = trunkH / 2; trunk.castShadow = true; g.add(trunk);
  if (type === 'cypress') {
    const cBot = new THREE.Mesh(new THREE.ConeGeometry(1.18 * scale, 4.4 * scale, 9), foliageMat1);
    cBot.position.y = trunkH + 1.5 * scale; cBot.castShadow = true; cBot.userData.noCollide = true; g.add(cBot);
    const cTop = new THREE.Mesh(new THREE.ConeGeometry(0.82 * scale, 3.8 * scale, 9), foliageMat2);
    cTop.position.y = trunkH + 3.4 * scale; cTop.castShadow = true; cTop.userData.noCollide = true; g.add(cTop);
  } else {
    // Organic angled limb forks
    [-0.45, 0.45].forEach((dir, idx) => {
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * scale, 0.10 * scale, 1.35 * scale, 5), trunkMat);
      limb.position.set(dir * 0.48 * scale, trunkH + 0.35 * scale, (idx === 0 ? 0.25 : -0.25) * scale);
      limb.rotation.z = -dir * 0.55;
      limb.userData.noCollide = true;
      g.add(limb);
    });
    const isMaple = type === 'maple';
    const primaryMat = isMaple ? mapleMat : ((Math.abs(Math.round(x + z)) % 2 === 0) ? foliageMat1 : foliageMat2);
    const accentMat = isMaple ? mapleMat : (primaryMat === foliageMat1 ? foliageMat2 : foliageMat1);
    [
      [0.0, 1.15, 0.0, 1.95, 1.22, 0.72, 1.18, primaryMat],
      [1.05, 1.65, 0.55, 1.42, 1.15, 0.70, 1.05, accentMat],
      [-0.95, 1.45, -0.50, 1.48, 1.12, 0.68, 1.12, primaryMat],
      [0.15, 2.15, -0.35, 1.22, 1.08, 0.66, 1.02, accentMat],
    ].forEach(([cx, cy, cz, r, sx, sy, sz, mat]) => {
      const cluster = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 1), mat);
      cluster.scale.set(sx, sy, sz);
      cluster.position.set(cx * scale, trunkH + cy * scale, cz * scale);
      cluster.castShadow = true;
      cluster.userData.noCollide = true;
      g.add(cluster);
    });
  }
  g.position.set(x, 0, z); groundGroup.add(g);
}
[
  [-2, 23, 1.0, 'maple'], [11, 32, 0.95, 'maple'], [-21, -24, 1.15, 'maple'], [-10, -34, 1.1, 'maple'],
  [39, -39, 1.35, 'canopy'], [41, -26, 1.25, 'maple'], [41, 38, 1.3, 'canopy'],
  [-39, -39, 1.45, 'canopy'], [-28, -41, 1.3, 'canopy'], [-16, -41, 1.25, 'canopy'],
  [-2, -41, 1.3, 'canopy'], [14, -41, 1.25, 'canopy'], [28, -41, 1.3, 'canopy'],
  [-41, -26, 1.2, 'cypress'], [-41, -14, 1.2, 'cypress'], [-41, 14, 1.25, 'canopy'],
  [-41, 28, 1.3, 'canopy'], [-38, 40, 1.3, 'canopy'], [24, 40, 1.1, 'cypress']
].forEach(([tx, tz, ts, tt]) => addTree(tx, tz, ts, tt));

// Pavilion Tea Tables, Stone Stools & Hanging Warm Lanterns (North Pond Pavilion + NW Bamboo Pavilion)
[[24, -32, 0.35, 3.15], [-34, -27, 0.28, 2.95]].forEach(([px, pz, py, lanternY]) => {
  const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.72, 0.72, 16), matTravertine);
  tbl.position.set(px, py + 0.36, pz); groundGroup.add(tbl);
  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * Math.PI * 2 + 0.4;
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.44, 10), matWood);
    st.position.set(px + Math.cos(a) * 1.35, py + 0.22, pz + Math.sin(a) * 1.35);
    st.userData.noCollide = true; groundGroup.add(st);
  }
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.38, 12), matWarmGlow);
  lantern.position.set(px, lanternY, pz); lantern.userData.noCollide = true; groundGroup.add(lantern);
});

// --- ARCHITECTURAL LANDSCAPE MICRO-DETAILS ---
const bollardPostMat = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x262422, roughness: 0.35, metalness: 0.72 }));
function addBollardLight(x, z) {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.78, 8), bollardPostMat);
  post.position.set(x, 0.39, z); groundGroup.add(post);
  const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.16, 8), matWarmGlow);
  bulb.position.set(x, 0.72, z); bulb.userData.noCollide = true; groundGroup.add(bulb);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 8), matChampagneBronze);
  cap.position.set(x, 0.81, z); cap.userData.noCollide = true; groundGroup.add(cap);
}
for (let i = -40; i <= 40; i += 16) {
  addBollardLight(i, -43.2);
  addBollardLight(43.2, i);
  addBollardLight(-43.2, i);
}
[[14.2, 43], [15.8, 34], [12.8, 22], [8.5, 14.5], [-12, -20], [-22, -18], [-31, -25], [16, -21]].forEach(([bx, bz]) => addBollardLight(bx, bz));

// Poolside Loungers, Side Tables & Minimalist Parasols on East Sun Deck
for (let i = 0; i < 4; i++) {
  const lz = -7.5 + i * 4.8;
  const lounger = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 2.15), matTravertine);
  lounger.position.set(23.5, 0.39, lz); lounger.castShadow = true; groundGroup.add(lounger);
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.12, 1.95), matBedFabric);
  cushion.position.set(23.5, 0.58, lz); cushion.userData.noCollide = true; groundGroup.add(cushion);
  if (i % 2 === 0) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 8), matDarkBronze);
    pole.position.set(22.2, 1.45, lz + 1.4); groundGroup.add(pole);
    const parasol = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.42, 16), matBedFabric);
    parasol.position.set(22.2, 2.7, lz + 1.4); parasol.castShadow = true; parasol.userData.noCollide = true; groundGroup.add(parasol);
  }
}
for (let a = 0; a < 6; a++) {
  const ang = (a / 6) * Math.PI * 2;
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.48, 0.72), matWood);
  bench.position.set(33 + Math.cos(ang) * 3.1, 0.52, 28 + Math.sin(ang) * 3.1);
  bench.rotation.y = -ang + Math.PI / 2; groundGroup.add(bench);
}

// Nine-Turn Bridge Wooden Handrail Posts + Lotus Lily Pads & Animated Koi Fish in North Pond
bridgePts.forEach(([bx, bz]) => {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 6), matDarkBronze);
  post.position.set(bx, 0.65, bz + 0.72); post.userData.noCollide = true; groundGroup.add(post);
});
const lotusMat = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x3f7a48, roughness: 0.75 }));
const flowerMat = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0xf4a8b8, roughness: 0.6 }));
[[5, -31], [7, -33], [14, -35], [17, -26], [-2, -29], [28, -28], [10, -37]].forEach(([lx, lz], idx) => {
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.04, 14), lotusMat);
  pad.position.set(lx, 0.21, lz); pad.userData.noCollide = true; groundGroup.add(pad);
  if (idx % 2 === 0) {
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), flowerMat);
    fl.position.set(lx + 0.1, 0.28, lz); fl.userData.noCollide = true; groundGroup.add(fl);
  }
});
export const koiFish = [];
const koiMats = [0xff6b35, 0xfef3c7, 0xef4444].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 }));
const koiGeo = new THREE.SphereGeometry(0.24, 8, 6);
for (let i = 0; i < 6; i++) {
  const k = new THREE.Mesh(koiGeo, koiMats[i % koiMats.length]);
  k.scale.set(0.6, 0.45, 2.2);
  k.position.set(12, 0.17, -31);
  k.userData.dynamic = true;
  groundGroup.add(k);
  koiFish.push({ mesh: k, cx: 8 + (i % 3) * 7, cz: -31 + (i % 2) * 3, rx: 3.2 + i * 0.4, rz: 2.1 + (i % 3) * 0.5, speed: 0.35 + i * 0.07, phase: i * 1.1 });
}

// Chinese Stone Lanterns (中式石灯笼) along North Pond & Nine-Turn Bridge (auto-glow at night!)
function addStoneLantern(x, z) {
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.24, 6), matTravertine);
  base.position.set(x, 0.12, z); base.userData.noCollide = true; groundGroup.add(base);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.78, 6), matTravertine);
  shaft.position.set(x, 0.62, z); shaft.userData.noCollide = true; groundGroup.add(shaft);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.30, 6), matWarmGlow);
  lamp.position.set(x, 1.16, z); lamp.userData.noCollide = true; groundGroup.add(lamp);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 6), matDarkBronze);
  cap.position.set(x, 1.44, z); cap.userData.noCollide = true; groundGroup.add(cap);
}
[[1.8, -21.2], [11.5, -24.6], [19.4, -29.2], [27.2, -35.4], [-31.0, -25.2]].forEach(([lx, lz]) => addStoneLantern(lx, lz));

// Inlaid Go Board (围棋对弈残局) on North Pond Pavilion stone table (24, -32)
const goBoard = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.035, 0.54), matWood);
goBoard.position.set(24, 1.09, -32); goBoard.userData.noCollide = true; groundGroup.add(goBoard);
const _goDark = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35 });
const _goLight = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.28 });
[[-0.14, -0.10, true], [-0.04, -0.06, false], [0.08, 0.04, true], [0.12, -0.12, false], [-0.08, 0.12, true], [0.04, 0.14, false]].forEach(([gx, gz, dark]) => {
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.014, 8), dark ? _goDark : _goLight);
  st.position.set(24 + gx, 1.115, -32 + gz); st.userData.noCollide = true; groundGroup.add(st);
});

// Stroll Loop Rest Benches
[[-43.2, -20, Math.PI / 2], [43.2, 22, -Math.PI / 2], [0, -43.2, 0], [-28, -25, 0.4]].forEach(([sx, sz, rot]) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.48, 0.65), matTravertine);
  b.position.set(sx, 0.28, sz); b.rotation.y = rot; b.castShadow = true; groundGroup.add(b);
});

// =========================================================================
// GTA5 VINEWOOD HILLS OPEN-WORLD VISTA:
// Exterior Dual-Lane Boulevard, Streetlamps, Instanced Hillside Forest (2 DC!)
// & Distant Glowing City Skyline Silhouette visible from 5F Terrace & Roof!
// =========================================================================
const matAsphalt = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.88 }));
const matRoadYellow = new THREE.MeshBasicMaterial({ color: 0xeab308 });
const matRoadWhite = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
const matCityTower = new THREE.MeshStandardMaterial({ color: 0x222c3c, roughness: 0.72, metalness: 0.25 });

// 1) South Exterior Dual-Lane Boulevard (z ∈ [54, 70], x ∈ [-220, 220])
const blvdRoad = new THREE.Mesh(new THREE.BoxGeometry(440, 0.14, 15.0), matAsphalt);
blvdRoad.position.set(0, -0.02, 62.5); blvdRoad.receiveShadow = true; blvdRoad.userData.noCollide = true; groundGroup.add(blvdRoad);
// Granite sidewalks & driveway apron connecting South Gatehouse to boulevard
const blvdWalkN = new THREE.Mesh(new THREE.BoxGeometry(440, 0.20, 3.2), matPaving);
blvdWalkN.position.set(0, 0.02, 53.4); blvdWalkN.userData.noCollide = true; groundGroup.add(blvdWalkN);
const blvdWalkS = new THREE.Mesh(new THREE.BoxGeometry(440, 0.20, 3.2), matPaving);
blvdWalkS.position.set(0, 0.02, 71.6); blvdWalkS.userData.noCollide = true; groundGroup.add(blvdWalkS);
// Double yellow center lines
[-0.18, 0.18].forEach((dz) => {
  const yl = new THREE.Mesh(new THREE.BoxGeometry(420, 0.02, 0.14), matRoadYellow);
  yl.position.set(0, 0.06, 62.5 + dz); yl.userData.noCollide = true; groundGroup.add(yl);
});
// White crosswalk bars in front of pedestrian gate (x = 15)
for (let c = -3; c <= 3; c++) {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 3.2), matRoadWhite);
  bar.position.set(15 + c * 1.1, 0.06, 56.8); bar.userData.noCollide = true; groundGroup.add(bar);
}
// Modern arched boulevard streetlamps (glowing at night via matWarmGlow)
for (let sx = -150; sx <= 150; sx += 30) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 6.2, 8), matDarkBronze);
  pole.position.set(sx, 3.1, 52.6); pole.userData.noCollide = true; groundGroup.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 2.2), matDarkBronze);
  arm.position.set(sx, 6.15, 53.7); arm.userData.noCollide = true; groundGroup.add(arm);
  const lum = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.72), matWarmGlow);
  lum.position.set(sx, 6.08, 54.6); lum.userData.noCollide = true; groundGroup.add(lum);
}

// Motorized ANPR entry pillar at South Vehicle Gate
const anprPillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.45, 0.28), matDarkBronze);
anprPillar.position.set(-11.4, 0.72, 51.2); anprPillar.userData.noCollide = true; groundGroup.add(anprPillar);
const anprLed = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.14, 0.30), matWarmGlow);
anprLed.position.set(-11.4, 1.24, 51.2); anprLed.userData.noCollide = true; groundGroup.add(anprLed);

// 2) Hardware-Instanced Surrounding Hillside Cypress & Pine Forest (150 trees in just 2 Draw Calls!)
const forestGroup = new THREE.Group();
forestGroup.userData.dynamic = true; // Keep as 2 InstancedMesh draw calls!
forestGroup.userData.noCollide = true;
const FOREST_COUNT = 150;
const instTrunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 3.6, 6);
const instCrownGeo = new THREE.ConeGeometry(2.3, 8.2, 7);
const imTrunks = new THREE.InstancedMesh(instTrunkGeo, trunkMat, FOREST_COUNT);
const imCrowns = new THREE.InstancedMesh(instCrownGeo, foliageMat1, FOREST_COUNT);
const fDummy = new THREE.Object3D();
let fSeed = 2027;
const fRnd = () => { fSeed = (fSeed * 1664525 + 1013904223) >>> 0; return fSeed / 4294967296; };
for (let i = 0; i < FOREST_COUNT; i++) {
  const ang = (i / FOREST_COUNT) * Math.PI * 2 + (fRnd() - 0.5) * 0.18;
  const dist = 68 + fRnd() * 115;
  let fx = Math.cos(ang) * dist;
  let fz = Math.sin(ang) * dist;
  // Keep boulevard corridor (z ∈ [49, 76]) clear of trees!
  if (fz > 48 && fz < 77) fz += (fz > 62 ? 22 : -22);
  const sc = 0.85 + fRnd() * 0.95;
  fDummy.position.set(fx, 1.6 * sc, fz);
  fDummy.rotation.set(0, fRnd() * Math.PI * 2, 0);
  fDummy.scale.set(sc, sc, sc);
  fDummy.updateMatrix();
  imTrunks.setMatrixAt(i, fDummy.matrix);
  fDummy.position.set(fx, 6.2 * sc, fz);
  fDummy.updateMatrix();
  imCrowns.setMatrixAt(i, fDummy.matrix);
}
imTrunks.instanceMatrix.needsUpdate = true;
imCrowns.instanceMatrix.needsUpdate = true;
forestGroup.add(imTrunks, imCrowns);
groundGroup.add(forestGroup);

// 3) Distant Vinewood/Downtown Glowing City Skyline Silhouette on South-East Horizon (r ≈ 255–290m)
for (let i = 0; i < 24; i++) {
  const ang = 0.12 + (i / 24) * 1.15; // SE to SW horizon vista
  const r = 258 + (i % 3) * 14;
  const tw = 7 + (i % 4) * 3.5;
  const td = 7 + ((i + 1) % 3) * 3.5;
  const th = 22 + ((i * 19) % 48);
  const tx = Math.cos(ang) * r;
  const tz = Math.sin(ang) * r;
  const tower = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), matCityTower);
  tower.position.set(tx, th * 0.5 - 2.0, tz);
  tower.userData.noCollide = true;
  groundGroup.add(tower);
  // Subtle illuminated penthouse crown strip glowing at dusk/night
  const crown = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.3, 0.9, td + 0.3), matWarmGlow);
  crown.position.set(tx, th - 3.6, tz);
  crown.userData.noCollide = true;
  groundGroup.add(crown);
}

// 4) Distant Animated Boulevard Traffic Lights (2 sleek passing car streaks along South Boulevard!)
export const boulevardTraffic = [];
const _trafHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff7e0 });
const _trafTailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
for (let i = 0; i < 2; i++) {
  const g = new THREE.Group();
  g.userData.dynamic = true;
  g.userData.noCollide = true;
  const dir = i === 0 ? 1 : -1;
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.95, 1.9), matCityTower);
  body.position.y = 0.62;
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 1.5), _trafHeadMat);
  hl.position.set(dir * 2.22, 0.58, 0);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 1.5), _trafTailMat);
  tl.position.set(-dir * 2.22, 0.64, 0);
  g.add(body, hl, tl);
  g.position.set(dir * -120, 0.06, dir > 0 ? 66.0 : 59.0);
  groundGroup.add(g);
  boulevardTraffic.push({ mesh: g, dir, speed: 18 + i * 5 });
}
