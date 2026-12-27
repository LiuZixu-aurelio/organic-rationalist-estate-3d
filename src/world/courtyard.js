import * as THREE from 'three';
import { scene } from '../core/scene.js';
import {
  createGrassTexture,
  createStoneTileTexture,
  matTravertine,
  matWood,
  matDarkBronze,
  matGlass,
  matConcrete,
  matWarmGlow,
  matWater,
  matPondWater,
  matCurvedWoodWall,
  matBedFabric,
} from '../core/materials.js';
import { addAccentLight } from '../core/lighting.js';

// =========================================================================
// 5. 10,000 m² DUAL-CHARACTER COURTYARD:
//    - EAST/SE: OPEN SUNLIT LAWN + ORGANIC POOL
//    - NORTH/NW: CHINESE WINDING GARDEN PATHS + NINE-TURN BRIDGE + MOON GATE + BAMBOO
//    - FULL 360° PERIMETER STROLL LOOP + MULTI-LAYER BOTANICAL PRIVACY HEDGES!
// =========================================================================
export const groundGroup = new THREE.Group();
scene.add(groundGroup);
export const groundMaterials = [];
function registerGroundMat(mat) {
  mat.userData.alwaysTransparent = Boolean(mat.transparent);
  mat.userData.baseOpacity = mat.opacity !== undefined ? mat.opacity : 1.0;
  if (!mat.userData.alwaysTransparent) {
    mat.transparent = false;
    mat.opacity = 1.0;
    mat.depthWrite = true;
  }
  groundMaterials.push(mat);
  return mat;
}

const matLawn = registerGroundMat(new THREE.MeshStandardMaterial({ map: createGrassTexture(), roughness: 0.92 }));
const matMoundLawn = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x567749, roughness: 0.94 }));
const matPaving = registerGroundMat(new THREE.MeshStandardMaterial({
  map: createStoneTileTexture('#cfc8ba', 'rgba(90,85,78,0.22)', 8, 8), roughness: 0.78
}));
const matPedWalk = registerGroundMat(new THREE.MeshStandardMaterial({
  map: createStoneTileTexture('#e0d6c4', 'rgba(130,115,95,0.26)', 6, 6), roughness: 0.65
}));
const matStrollTrail = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0xcabaa0, roughness: 0.82 }));
const matHedge = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x2f5133, roughness: 0.92 }));
export const matBamboo = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x587e45, roughness: 0.7 }));
const matTaihuRock = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x727370, roughness: 0.88 }));

function addGroundSlab(w, d, x, z, y = -0.15, h = 0.3, mat = matLawn) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.receiveShadow = true; groundGroup.add(m); return m;
}
addGroundSlab(100, 36, 0, -32);
addGroundSlab(100, 39, 0, 30.5);
addGroundSlab(30, 25, 35, -1.5);
addGroundSlab(30, 25, -35, -1.5);

// Organic sculpted garden mounds (concentrated in North-West Chinese garden side!)
function addOrganicMound(x, z, rx, rz, h) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), matMoundLawn);
  m.scale.set(rx, h, rz); m.position.set(x, -0.05, z); m.receiveShadow = true; groundGroup.add(m);
}
addOrganicMound(-30, -34, 11, 7.5, 1.8);
addOrganicMound(-13, -38, 9, 6.0, 1.4);
addOrganicMound(-34, -12, 7.5, 9, 1.5);

// Subterranean earth cutaway rim
const matSoil = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x26221e, roughness: 0.95, side: THREE.DoubleSide }));
const rimDepth = 9.0;
const rimGeoNS = new THREE.BoxGeometry(100.4, rimDepth, 0.4), rimGeoEW = new THREE.BoxGeometry(0.4, rimDepth, 100.4);
[[0, -50.1, rimGeoNS], [0, 50.1, rimGeoNS], [50.1, 0, rimGeoEW], [-50.1, 0, rimGeoEW]].forEach(([rx, rz, g]) => {
  const rm = new THREE.Mesh(g, matSoil); rm.position.set(rx, -rimDepth / 2 - 0.15, rz); groundGroup.add(rm);
});

const outerGrid = new THREE.GridHelper(160, 32, 0x6b7280, 0x374151);
outerGrid.position.y = -0.32; outerGrid.material.transparent = true; outerGrid.material.opacity = 0.24; scene.add(outerGrid);
export const subGrid = new THREE.GridHelper(100, 20, 0xd8b57c, 0x38bdf8);
subGrid.position.y = -8.48; subGrid.material.transparent = true; subGrid.material.opacity = 0.2; scene.add(subGrid);

// Perimeter Privacy Wall
const matWall = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.8 }));
function addWallSegment(w, h, d, x, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matWall);
  m.position.set(x, h / 2, z); m.castShadow = false; m.receiveShadow = true; groundGroup.add(m);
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
  m.position.set(x, 0.055, z); m.receiveShadow = true; groundGroup.add(m);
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
// 1) Shielding Arrival/Vehicle Zone from Open Pool Lawn (East-South hedge wall)
addPrivacyHedge(1.2, 2.5, 22, 21.5, 26);
addPrivacyHedge(16, 2.3, 1.2, 30, 18);
// 2) Shielding Vehicle Ramp from West Chinese Garden
addPrivacyHedge(16, 2.6, 1.2, -33, 12);
// 3) Shielding Open Pool Zone from North Chinese Winding Garden (with Moon-Gate Wall!)
addPrivacyHedge(1.2, 2.4, 14, 18, -19);

// Chinese Garden Moon-Gate Privacy Screen Wall (月洞门景墙 between East Open Lawn & North Chinese Garden)
const moonWallL = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.2, 0.45), matTravertine);
moonWallL.position.set(16.5, 1.6, -18.5); moonWallL.castShadow = true; groundGroup.add(moonWallL);
const moonWallR = new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.2, 0.45), matTravertine);
moonWallR.position.set(24.5, 1.6, -18.5); moonWallR.castShadow = true; groundGroup.add(moonWallR);
const moonArch = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.32, 10, 28, Math.PI), matDarkBronze);
moonArch.position.set(20.5, 1.5, -18.5); groundGroup.add(moonArch);

// Bamboo Privacy Groves (翠竹林 cluster helper)
function addBambooGrove(cx, cz, count = 14, spreadX = 4, spreadZ = 4) {
  for (let i = 0; i < count; i++) {
    const bx = cx + (Math.sin(i * 12.7) * 0.5) * spreadX;
    const bz = cz + (Math.cos(i * 9.3) * 0.5) * spreadZ;
    const bh = 4.2 + (i % 4) * 0.7;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, bh, 6), matBamboo);
    stalk.position.set(bx, bh / 2, bz); stalk.castShadow = true; groundGroup.add(stalk);
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), matHedge);
    leaf.scale.set(1.2, 0.55, 1.2); leaf.position.set(bx, bh - 0.3, bz); groundGroup.add(leaf);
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
    stone.receiveShadow = true; groundGroup.add(stone);
  }
}
// Winding Path A: From Main House North Terrace meandering West through Bamboo & Rockery to Stroll Loop
addWindingStonePath([
  new THREE.Vector3(-4, 0, -14.5), new THREE.Vector3(-12, 0, -21),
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
nwPavFloor.position.set(-34, 0.24, -27); groundGroup.add(nwPavFloor);
const nwPavRoof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 1.6, 6), matDarkBronze);
nwPavRoof.position.set(-34, 3.8, -27); nwPavRoof.castShadow = true; groundGroup.add(nwPavRoof);
for (let a = 0; a < 6; a++) {
  const ang = (a / 6) * Math.PI * 2;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.0, 8), matDarkBronze);
  col.position.set(-34 + Math.cos(ang) * 2.8, 1.75, -27 + Math.sin(ang) * 2.8); groundGroup.add(col);
}

// --- GRAND SOUTH GATEHOUSE: SEPARATED VEHICLE GATE + PEDESTRIAN GATE ---
const vehCanopy = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.48, 5.0), matDarkBronze);
vehCanopy.position.set(-5, 4.6, 49.2); vehCanopy.castShadow = true; groundGroup.add(vehCanopy);
[-12.4, 2.4].forEach(gx => {
  const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.6, 1.6), matTravertine);
  p.position.set(gx, 2.3, 49.5); p.castShadow = true; groundGroup.add(p);
});
const vehGateBar = new THREE.Mesh(new THREE.BoxGeometry(13.0, 2.4, 0.16), matDarkBronze);
vehGateBar.position.set(-5, 1.25, 49.6); groundGroup.add(vehGateBar);

const guardBox = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.6, 4.0), matTravertine);
guardBox.position.set(6.5, 1.8, 48.2); guardBox.castShadow = true; groundGroup.add(guardBox);
const guardGlass = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.2, 4.15), matGlass);
guardGlass.position.set(6.5, 2.1, 48.2); groundGroup.add(guardGlass);

const pedCanopy = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.8, 0.35, 28), matCurvedWoodWall);
pedCanopy.scale.set(1.2, 1, 0.65); pedCanopy.position.set(15, 3.85, 49.0); pedCanopy.castShadow = true; groundGroup.add(pedCanopy);
[11.2, 18.8].forEach(gx => {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 3.85, 12), matDarkBronze);
  p.position.set(gx, 1.92, 49.2); p.castShadow = true; groundGroup.add(p);
});

// Surface Driveway, Arrival Roundabout & Pedestrian Promenade
const mainDrive = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.12, 22), matPaving);
mainDrive.position.set(-5, 0.06, 38.5); mainDrive.receiveShadow = true; groundGroup.add(mainDrive);
const motorCourt = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 0.13, 44), matPaving);
motorCourt.position.set(-2, 0.065, 23); motorCourt.receiveShadow = true; groundGroup.add(motorCourt);
const courtIsland = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.0, 0.35, 36), matTravertine);
courtIsland.position.set(-2, 0.18, 23); groundGroup.add(courtIsland);
const courtWater = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.38, 36), matWater);
courtWater.position.set(-2, 0.19, 23); groundGroup.add(courtWater);

addWindingStonePath([
  new THREE.Vector3(15, 0, 49), new THREE.Vector3(16.5, 0, 37),
  new THREE.Vector3(14.0, 0, 24), new THREE.Vector3(9.5, 0, 16), new THREE.Vector3(5.5, 0, 11.5)
], 26, 1.65);
const pedWaterChannel = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 24), matWater);
pedWaterChannel.position.set(19.2, 0.07, 33); groundGroup.add(pedWaterChannel);

// Dual-Lane Underground Garage Ramp
export const rampGroup = new THREE.Group(); scene.add(rampGroup);
const rampApproach = new THREE.Mesh(new THREE.BoxGeometry(22, 0.12, 7.6), matPaving);
rampApproach.position.set(-15, 0.06, 39.5); rampApproach.receiveShadow = true; groundGroup.add(rampApproach);
const rampLen = 28, rampW = 7.4, rampDrop = 4.2, rampAngle = Math.atan2(rampDrop, rampLen);
const rampSlab = new THREE.Mesh(new THREE.BoxGeometry(rampW, 0.35, Math.hypot(rampLen, rampDrop)), new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.85 }));
rampSlab.position.set(-24.5, -rampDrop / 2 - 0.1, 24); rampSlab.rotation.x = -rampAngle; rampSlab.receiveShadow = true; rampGroup.add(rampSlab);
[-rampW / 2 - 0.25, rampW / 2 + 0.25].forEach(dx => {
  const rw = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.6, rampLen + 1), matConcrete);
  rw.position.set(-24.5 + dx, -2.1, 24); rw.castShadow = true; rampGroup.add(rw);
});
const rampPortalTop = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.38, 3.6), matDarkBronze);
rampPortalTop.position.set(-24.5, 3.2, 36.5); rampPortalTop.castShadow = true; rampGroup.add(rampPortalTop);
const rampPortalGlow = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 0.25), matWarmGlow);
rampPortalGlow.position.set(-24.5, 3.0, 38.0); rampGroup.add(rampPortalGlow);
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
  const mesh = new THREE.Mesh(geo, mat); mesh.position.y = yPos + depth; mesh.receiveShadow = true; return mesh;
}

// EAST / SOUTH-EAST OPEN EXPANSIVE ZONE: Organic Infinity Pool + Open Sunlit Lawn!
groundGroup.add(createOrganicFlatShape([[21, -15], [41, -15], [42, -4], [40, 8], [41, 16], [23, 15], [20, 3]], 0.22, registerGroundMat(matWood.clone()), 0.0));
export const poolWaterMesh = createOrganicFlatShape([[26, -12], [37, -11], [38, -2], [36, 6], [37, 12], [27, 11], [25, 1]], 0.14, registerGroundMat(matWater.clone()), 0.16);
poolWaterMesh.userData.dynamic = true;
groundGroup.add(poolWaterMesh);
const firepitBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.35, 28), matTravertine);
firepitBase.position.set(33, 0.18, 28); groundGroup.add(firepitBase);
export const fireCore = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.55, 16), matWarmGlow);
fireCore.position.set(33, 0.32, 28); fireCore.userData.dynamic = true; groundGroup.add(fireCore);

// NORTH CHINESE POND + ZIG-ZAG NINE-TURN BRIDGE (九曲水桥) + TEA PAVILION
groundGroup.add(createOrganicFlatShape([[-8, -24], [10, -22], [28, -23], [35, -31], [30, -40], [12, -40], [-4, -37], [-12, -30]], 0.16, registerGroundMat(matPondWater.clone()), 0.02));
// Nine-Turn Zig-Zag Bridge across the pond!
const bridgePts = [[2, -25], [7, -28], [11, -26], [16, -31], [21, -30]];
for (let i = 0; i < bridgePts.length - 1; i++) {
  const [x1, z1] = bridgePts[i], [x2, z2] = bridgePts[i + 1];
  const len = Math.hypot(x2 - x1, z2 - z1);
  const seg = new THREE.Mesh(new THREE.BoxGeometry(len + 0.3, 0.22, 1.4), matWood);
  seg.position.set((x1 + x2) / 2, 0.28, (z1 + z2) / 2);
  seg.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  groundGroup.add(seg);
}
const pavFloor = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 0.28, 32), matWood);
pavFloor.position.set(24, 0.24, -32); groundGroup.add(pavFloor);
const pavRoof = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.8, 0.26, 32), matDarkBronze);
pavRoof.position.set(24, 3.55, -32); pavRoof.castShadow = true; groundGroup.add(pavRoof);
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
  const trunkH = 2.4 * scale;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.26 * scale, trunkH, 7), trunkMat);
  trunk.position.y = trunkH / 2; trunk.castShadow = true; g.add(trunk);
  if (type === 'cypress') {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.15 * scale, 6.2 * scale, 8), foliageMat1);
    cone.position.y = trunkH + 2.4 * scale; cone.castShadow = true; g.add(cone);
  } else {
    const mat = type === 'maple' ? mapleMat : (Math.random() > 0.5 ? foliageMat1 : foliageMat2);
    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.0 * scale, 1), mat);
    c1.scale.set(1.2, 0.72, 1.15); c1.position.set(0, trunkH + 1.1 * scale, 0); c1.castShadow = true; g.add(c1);
    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 * scale, 1), mat);
    c2.scale.set(1.1, 0.7, 1.0); c2.position.set(0.9 * scale, trunkH + 1.6 * scale, 0.5 * scale); c2.castShadow = true; g.add(c2);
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

// --- ARCHITECTURAL LANDSCAPE MICRO-DETAILS ---
// 1) Warm Bollard Path Lights along 360° Perimeter Stroll Loop, Pedestrian Promenade & Chinese Garden
const bollardPostMat = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x262422, roughness: 0.45, metalness: 0.6 }));
function addBollardLight(x, z) {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.78, 8), bollardPostMat);
  post.position.set(x, 0.39, z); groundGroup.add(post);
  const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.16, 8), matWarmGlow);
  bulb.position.set(x, 0.72, z); groundGroup.add(bulb);
}
for (let i = -40; i <= 40; i += 16) {
  addBollardLight(i, -43.2);
  addBollardLight(43.2, i);
  addBollardLight(-43.2, i);
}
[[14.2, 43], [15.8, 34], [12.8, 22], [8.5, 14.5], [-12, -20], [-22, -18], [-31, -25], [16, -21]].forEach(([bx, bz]) => addBollardLight(bx, bz));

// 2) Poolside Loungers, Side Tables & Minimalist Parasols on East Sun Deck
for (let i = 0; i < 4; i++) {
  const lz = -7.5 + i * 4.8;
  const lounger = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 2.15), matTravertine);
  lounger.position.set(23.5, 0.39, lz); lounger.castShadow = true; groundGroup.add(lounger);
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.12, 1.95), matBedFabric);
  cushion.position.set(23.5, 0.58, lz); groundGroup.add(cushion);
  if (i % 2 === 0) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 8), matDarkBronze);
    pole.position.set(22.2, 1.45, lz + 1.4); groundGroup.add(pole);
    const parasol = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.42, 16), matBedFabric);
    parasol.position.set(22.2, 2.7, lz + 1.4); parasol.castShadow = true; groundGroup.add(parasol);
  }
}
// Poolside Outdoor Lounge Canopy & Firepit Seating Ring
for (let a = 0; a < 6; a++) {
  const ang = (a / 6) * Math.PI * 2;
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.48, 0.72), matWood);
  bench.position.set(33 + Math.cos(ang) * 3.1, 0.52, 28 + Math.sin(ang) * 3.1);
  bench.rotation.y = -ang + Math.PI / 2; groundGroup.add(bench);
}

// 3) Nine-Turn Bridge Wooden Handrail Posts + Lotus Lily Pads & Animated Koi Fish in North Pond
bridgePts.forEach(([bx, bz]) => {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 6), matDarkBronze);
  post.position.set(bx, 0.65, bz); groundGroup.add(post);
});
const lotusMat = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0x3f7a48, roughness: 0.75 }));
const flowerMat = registerGroundMat(new THREE.MeshStandardMaterial({ color: 0xf4a8b8, roughness: 0.6 }));
[[5, -31], [7, -33], [14, -35], [17, -26], [-2, -29], [28, -28], [10, -37]].forEach(([lx, lz], idx) => {
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.04, 14), lotusMat);
  pad.position.set(lx, 0.21, lz); groundGroup.add(pad);
  if (idx % 2 === 0) {
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), flowerMat);
    fl.position.set(lx + 0.1, 0.28, lz); groundGroup.add(fl);
  }
});
export const koiFish = [];
const koiColors = [0xff6b35, 0xfef3c7, 0xef4444, 0xf59e0b, 0xffffff];
for (let i = 0; i < 6; i++) {
  const k = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshStandardMaterial({ color: koiColors[i % koiColors.length], roughness: 0.3 }));
  k.scale.set(0.6, 0.45, 2.2);
  k.position.set(12, 0.17, -31);
  k.userData.dynamic = true;
  groundGroup.add(k);
  koiFish.push({ mesh: k, cx: 8 + (i % 3) * 7, cz: -31 + (i % 2) * 3, rx: 3.2 + i * 0.4, rz: 2.1 + (i % 3) * 0.5, speed: 0.35 + i * 0.07, phase: i * 1.1 });
}

// 4) Stroll Loop Rest Benches & Stone Lanterns in Chinese Garden
[[-43.2, -20, Math.PI / 2], [43.2, 22, -Math.PI / 2], [0, -43.2, 0], [-28, -25, 0.4]].forEach(([sx, sz, rot]) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.48, 0.65), matTravertine);
  b.position.set(sx, 0.28, sz); b.rotation.y = rot; b.castShadow = true; groundGroup.add(b);
});

