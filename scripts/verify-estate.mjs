/**
 * Headless Node verification harness for Organic Rationalist Estate 3D:
 * 1) Builds the complete 3D estate (courtyard, B1, B2, 1F–5F, roof, stairs, full furniture)
 * 2) Runs GPU static batching and prints per-floor mesh & projected draw-call counts
 * 3) Runs physics walkthrough tests (doors, stairs 1F->roof & 2F->B2, glass walls, 5F sky terrace, ramp->B1)
 * 4) Runs 2D grid flood-fill reachability audit on EVERY floor (1F–5F, B1, B2) from stairwell landing to all rooms!
 */
import { register } from 'node:module';

// Minimal DOM/Canvas polyfill for procedural textures in Node
function makeCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    fillRect: noop,
    strokeRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    fill: noop,
    stroke: noop,
    save: noop,
    restore: noop,
    translate: noop,
    scale: noop,
    setLineDash: noop,
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
  };
}
globalThis.document = {
  createElement: () => ({ width: 512, height: 512, getContext: makeCtx }),
  getElementById: () => null,
};
globalThis.window = {
  innerWidth: 1280,
  innerHeight: 720,
  devicePixelRatio: 1,
  addEventListener: () => {},
};

// Stub scene.js & environment.js so WebGLRenderer is not instantiated in headless Node
const loaderCode = `
export async function load(url, context, nextLoad) {
  if (url.endsWith('/src/core/scene.js')) {
    return {
      format: 'module',
      shortCircuit: true,
      source: \`
        import * as THREE from 'three';
        export const container = {};
        export const scene = new THREE.Scene();
        scene.background = new THREE.Color(0xc8d8e8);
        scene.fog = new THREE.FogExp2(0xc8d8e8, 0.00145);
        export const camera = new THREE.PerspectiveCamera(42, 16/9, 0.3, 620);
        export const renderer = { shadowMap: { enabled: true }, outputColorSpace: THREE.SRGBColorSpace };
        export const gpuInfo = { backend: 'WebGL2', isWebGPU: false, renderer: 'NodeHeadless', vendor: 'Node', isSoftware: false };
        export async function initRenderer() { return renderer; }
        export async function warmupSceneShaders() {}
        export function getQualityProfile() { return 'balanced'; }
        export function getHlodDistance() { return 68; }
        export function requestShadowUpdate() {}
        export function applyRenderQuality() {}
        export function updateAdaptiveDpr() {}
        export function renderMainScene() {}
        export function initResizeHandler() {}
      \`,
    };
  }
  if (url.endsWith('/src/core/environment.js')) {
    return {
      format: 'module',
      shortCircuit: true,
      source: \`
        export async function initEnvironment() {}
        export function registerReflectiveMaterial(m) { return m; }
        export function applyEnvironmentMap() {}
        export function syncSkyDomeToCamera() {}
        export function updateSkyDomeUniforms() {}
      \`,
    };
  }
  return nextLoad(url, context);
}
`;
register('data:text/javascript,' + encodeURIComponent(loaderCode));

// Import estate world modules dynamically AFTER loader is registered
const { groundGroup, rampGroup, boulevardTraffic } = await import('../src/world/courtyard.js');
const { undergroundRoot, buildingRoot, floorGroups, floorBaseY, floorOrder } = await import('../src/world/buildingHelpers.js');
await import('../src/world/basement.js');
await import('../src/world/aboveGround.js');
const { buildInteriorDetails, interiorGroups, setInteriorDetailsVisible } = await import('../src/world/interiorDetails.js');
const { exteriorShellMeshes } = await import('../src/core/materials.js');
const { batchStaticGroup, batchRigidDynamicGroup } = await import('../src/core/optimizeScene.js');
const { buildStaticColliders, getObstacleCount, sampleGroundHeight, movePlayerWithCollision } = await import('../src/core/collision.js');
const { turntableGroup, cruisingCar } = await import('../src/world/basement.js');
const interiorMod = await import('../src/world/interiorDetails.js');

buildInteriorDetails();
buildStaticColliders([groundGroup, rampGroup, undergroundRoot, buildingRoot]);
const obstacleCount = getObstacleCount();

// Static & rigid-dynamic GPU batching stats (HLOD-aware: keep interiorGroups separate)
const interiorSet = Object.values(interiorGroups);
const batchExclude = new Set([...exteriorShellMeshes, ...interiorSet]);
const groupStats = {};
let totalOrig = 0;
let totalBatched = 0;
[turntableGroup, interiorMod.banquetGalaGroup, cruisingCar, ...boulevardTraffic.map((b) => b.mesh)].forEach((dynGrp) => {
  if (!dynGrp) return;
  const r = batchRigidDynamicGroup(dynGrp);
  totalOrig += r.originalMeshCount;
  totalBatched += r.mergedMeshCount;
});
for (const [name, grp] of [['ground', groundGroup], ['ramp', rampGroup], ...floorOrder.map((k) => [k, floorGroups[k]])]) {
  const res = batchStaticGroup(grp, batchExclude);
  totalOrig += res.originalMeshCount;
  totalBatched += res.mergedMeshCount;
}
for (const iGrp of interiorSet) {
  if (!iGrp) continue;
  const res = batchStaticGroup(iGrp, new Set(exteriorShellMeshes));
  totalOrig += res.originalMeshCount;
  totalBatched += res.mergedMeshCount;
}
for (const [name, grp] of [['ground', groundGroup], ['ramp', rampGroup], ...floorOrder.map((k) => [k, floorGroups[k]])]) {
  let remainingMeshes = 0;
  grp.traverse((o) => { if (o.isMesh || o.isLine || o.isLineSegments) remainingMeshes++; });
  groupStats[name] = { drawables: remainingMeshes };
}

console.log('=== STATIC BATCHING & COLLIDER SUMMARY ===');
console.log(`Total static colliders: ${obstacleCount}`);
console.log(`Batched ${totalOrig} meshes -> ${totalBatched} VBO drawables`);
for (const [k, s] of Object.entries(groupStats)) {
  console.log(`  ${k.padEnd(7)}: totalDrawables=${s.drawables}`);
}
// Projected FP draw calls with ±1 floor culling (inside 1F/2F/3F/4F/5F/B1/B2)
const dc1F = groupStats['1F'].drawables + groupStats['2F'].drawables + groupStats.ground.drawables;
const dc2F = groupStats['1F'].drawables + groupStats['2F'].drawables + groupStats['3F'].drawables + groupStats.ground.drawables;
const dc3F = groupStats['2F'].drawables + groupStats['3F'].drawables + groupStats['4F'].drawables + groupStats.ground.drawables;
const dcB1 = groupStats.B1.drawables + groupStats.ramp.drawables;
const dcB2 = groupStats.B2.drawables;
console.log(`Projected FP max drawables (before frustum cull): 1F=${dc1F}, 2F=${dc2F}, 3F=${dc3F}, B1=${dcB1}, B2=${dcB2}`);

// =========================================================================
// PART 2: PHYSICS WALKTHROUGH ASSERTIONS
// =========================================================================
let failures = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error(`  [FAIL] ${msg}`);
    failures++;
  } else {
    console.log(`  [PASS] ${msg}`);
  }
}

function walkToward(phys, tx, tz, maxSteps = 220, stepDist = 0.20) {
  for (let i = 0; i < maxSteps; i++) {
    const dx = tx - phys.x;
    const dz = tz - phys.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.22) break;
    const s = Math.min(stepDist, dist);
    movePlayerWithCollision(phys, (dx / dist) * s, (dz / dist) * s, 0.03);
  }
}

console.log('\n=== PHYSICS WALKTHROUGH TESTS ===');
// 1) Courtyard -> 1F Grand Entrance -> Center Hall (world z = 14 -> 4)
{
  const p = { x: 0, z: 14.5, feetY: sampleGroundHeight(0, 14.5, 0.8), velY: 0 };
  walkToward(p, 0, 4.0, 160);
  assert(p.z < 5.0 && p.feetY > 0.35 && p.feetY < 0.65, `Courtyard -> 1F Grand Door: reached (${p.x.toFixed(2)}, ${p.feetY.toFixed(2)}, ${p.z.toFixed(2)})`);
}
// 2) 1F -> North Garden Patio Doors (world x = -3.6, z = -10 -> -18)
{
  const p = { x: -3.6, z: -9.5, feetY: sampleGroundHeight(-3.6, -9.5, 0.9), velY: 0 };
  walkToward(p, -3.6, -18.0, 140);
  assert(p.z < -16.5, `1F -> North Garden Patio: reached (${p.x.toFixed(2)}, ${p.feetY.toFixed(2)}, ${p.z.toFixed(2)})`);
}
// 3) Climb Helical Stairs 1F -> Roof
{
  const p = { x: 0.0, z: 2.3, feetY: sampleGroundHeight(0, 2.3, 0.9), velY: 0 };
  // Walk onto spiral stair (r=2.15 around (0, -1.5)) and climb CCW
  let ang = Math.PI * 0.62;
  for (let i = 0; i < 650; i++) {
    ang += 0.075;
    const tx = Math.cos(ang) * 2.15;
    const tz = -1.5 + Math.sin(ang) * 2.15;
    movePlayerWithCollision(p, tx - p.x, tz - p.z, 0.03);
    if (p.feetY > 19.95) break;
  }
  assert(p.feetY > 19.95, `Climb Helical Stairs 1F -> Roof: reached feetY=${p.feetY.toFixed(2)}`);
}
// 4) Descend Helical Stairs 2F -> B2
{
  const p = { x: -1.65, z: -1.5 + 1.38, feetY: sampleGroundHeight(-1.65, -0.12, floorBaseY['2F'] + 0.8), velY: 0 };
  let ang = Math.atan2(p.z + 1.5, p.x);
  for (let i = 0; i < 650; i++) {
    ang -= 0.075;
    const tx = Math.cos(ang) * 2.15;
    const tz = -1.5 + Math.sin(ang) * 2.15;
    movePlayerWithCollision(p, tx - p.x, tz - p.z, 0.03);
    if (p.feetY < -7.7) break;
  }
  assert(p.feetY < -7.7, `Descend Helical Stairs 2F -> B2: reached feetY=${p.feetY.toFixed(2)}`);
}
// 5) 2F Exterior Glass Curtain Wall stops player
{
  const p = { x: 0, z: 4.5, feetY: sampleGroundHeight(0, 4.5, floorBaseY['2F'] + 0.8), velY: 0 };
  walkToward(p, 0, 14.0, 120);
  assert(p.z < 10.15, `2F Glass Curtain Wall blocks clip: stopped at z=${p.z.toFixed(2)}`);
}
// 6) 5F -> South Sky Terrace patio exit + 5F perimeter glass parapet stops player
{
  const p = { x: -1.6, z: 4.5, feetY: sampleGroundHeight(-1.6, 4.5, floorBaseY['5F'] + 0.8), velY: 0 };
  walkToward(p, -1.6, 9.5, 100);
  assert(p.z > 8.6 && p.z < 10.8, `5F South Patio Door -> Sky Terrace: reached z=${p.z.toFixed(2)}`);
  walkToward(p, -1.6, 15.0, 100);
  assert(p.z < 10.75, `5F Terrace Glass Parapet stops player: stopped at z=${p.z.toFixed(2)}`);
}
// 7) 5F -> East Panoramic Terrace patio exit (local z ∈ [0.6, 3.0] -> world z ∈ [-0.9, 1.5])
{
  const p = { x: 14.0, z: 0.3, feetY: sampleGroundHeight(14.0, 0.3, floorBaseY['5F'] + 0.8), velY: 0 };
  walkToward(p, 17.5, 0.3, 80);
  assert(p.x > 16.5 && p.x < 19.6, `5F East Patio Door -> Sky Terrace: reached x=${p.x.toFixed(2)}`);
}
// 8) Garage Ramp -> B1
{
  const p = { x: -24.5, z: 39.0, feetY: sampleGroundHeight(-24.5, 39.0, 0.8), velY: 0 };
  walkToward(p, -24.5, 8.0, 260);
  assert(p.feetY < -3.4 && p.z < 11.0, `Sunken Garage Ramp -> B1: reached (${p.x.toFixed(2)}, ${p.feetY.toFixed(2)}, ${p.z.toFixed(2)})`);
}

// =========================================================================
// PART 3: AUTOMATED 2D FLOOD-FILL ROOM REACHABILITY AUDIT (ALL 7 FLOORS!)
// Note: Building local z = world z + 1.5 (buildingRoot sits at z = -1.5).
// =========================================================================
function runFloorFloodFill(floorName, startWx, startWz, bounds, rooms, step = 0.45) {
  const baseY = floorBaseY[floorName];
  const probeY = baseY + 0.9;
  const startFeetY = sampleGroundHeight(startWx, startWz, probeY, 0.6);

  const nx = Math.ceil((bounds.xMax - bounds.xMin) / step) + 1;
  const nz = Math.ceil((bounds.zMax - bounds.zMin) / step) + 1;
  const idxOf = (ix, iz) => iz * nx + ix;
  const toGrid = (wx, wz) => [
    Math.round((wx - bounds.xMin) / step),
    Math.round((wz - bounds.zMin) / step),
  ];

  const visited = new Uint8Array(nx * nz);
  const [sx, sz] = toGrid(startWx, startWz);
  const queue = [[sx, sz, startFeetY]];
  visited[idxOf(sx, sz)] = 1;

  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let head = 0;
  while (head < queue.length) {
    const [cx, cz, cy] = queue[head++];
    const wx = bounds.xMin + cx * step;
    const wz = bounds.zMin + cz * step;

    for (const [ddx, ddz] of dirs) {
      const ix = cx + ddx;
      const iz = cz + ddz;
      if (ix < 0 || ix >= nx || iz < 0 || iz >= nz) continue;
      const key = idxOf(ix, iz);
      if (visited[key]) continue;

      // Test physical collision step using exact game physics
      const phys = { x: wx, z: wz, feetY: cy, velY: 0 };
      movePlayerWithCollision(phys, ddx * step, ddz * step, 0.04);
      const tx = bounds.xMin + ix * step;
      const tz = bounds.zMin + iz * step;
      if (Math.hypot(phys.x - tx, phys.z - tz) < step * 0.42 && Math.abs(phys.feetY - startFeetY) < 0.85) {
        visited[key] = 1;
        queue.push([ix, iz, phys.feetY]);
      }
    }
  }

  let reachedCount = 0;
  const missed = [];
  for (const r of rooms) {
    const rwx = r.wx;
    const rwz = r.wz;
    const [gx, gz] = toGrid(rwx, rwz);
    let ok = false;
    // Check a small walkable neighborhood (radius ~1.0m) around the room's target point
    for (let dx = -2; dx <= 2 && !ok; dx++) {
      for (let dz = -2; dz <= 2 && !ok; dz++) {
        const ix = gx + dx;
        const iz = gz + dz;
        if (ix >= 0 && ix < nx && iz >= 0 && iz < nz && visited[idxOf(ix, iz)]) {
          ok = true;
        }
      }
    }
    if (ok) reachedCount++;
    else missed.push(r.name);
  }

  const pass = missed.length === 0;
  assert(
    pass,
    `${floorName} Reachability: ${reachedCount}/${rooms.length} rooms reachable (cells=${queue.length})${missed.length ? ' — UNREACHABLE: ' + missed.join(', ') : ''}`
  );
}

console.log('\n=== FULL-BUILDING ROOM REACHABILITY AUDIT (FLOOD-FILL) ===');
// Helper converting building-local (lx, lz) -> world (lx, lz - 1.5)
const B = (name, lx, lz) => ({ name, wx: lx, wz: lz - 1.5 });
const U = (name, wx, wz) => ({ name, wx, wz });

runFloorFloodFill('1F', 0, 3.2, { xMin: -19.0, xMax: 19.0, zMin: -13.0, zMax: 10.2 }, [
  B('Sunken Living', 7.5, 2.5),
  B('Reception Study', 15.8, 7.2),
  B('Breakfast Nook', 14.5, -1.6),
  B('Zen Tea Room', 15.5, -7.2),
  B('Banquet Hall', 5.4, -5.8),
  B('Guest Powder', -3.3, 10.0),
  B('Pet Wash', -6.7, 9.8),
  B('Elder Suite', -13.0, 5.5),
  B('Elder Bath', -17.4, 5.4),
  B('Maid 1', -16.2, -9.0),
  B('Maid 2', -16.2, -5.2),
  B('Laundry', -16.4, -2.4),
  B('Maid Bath', -12.5, -10.3),
  B('Storage', -12.8, -2.9),
  B('Chinese Kitchen', -8.7, -9.2),
]);

runFloorFloodFill('2F', 0, 3.2, { xMin: -19.0, xMax: 19.0, zMin: -13.0, zMax: 10.2 }, [
  B('Piano Rotunda', 4.2, -6.4),
  B('Kids Reading Arc', 3.4, 6.2),
  B('Bed 1 (SE)', 13.0, 10.2),
  B('Bed 1 Bath', 12.1, 5.6),
  B('Bed 2 (NE)', 13.2, -8.5),
  B('Bed 2 Bath', 12.3, -5.8),
  B('Bed 3 (NW)', -13.5, -8.5),
  B('Bed 3 Bath', -12.5, -6.0),
  B('Bed 4 (SW Fixed)', -13.5, 6.2),
  B('Bed 4 Bath', -12.5, 9.8),
  B('Bed 5 (West-Mid)', -13.5, -0.5),
  B('Bed 5 Bath', -12.4, 2.3),
  B('2F Linen', -7.2, -9.4),
  B('2F Utility', -8.8, 9.8),
  B('2F Public Bath', -5.3, 9.9),
]);

runFloorFloodFill('3F', 0, 3.2, { xMin: -19.0, xMax: 19.0, zMin: -13.0, zMax: 10.2 }, [
  B('45deg Art Gallery', 9.0, 2.5),
  B('Recording Pod', -14.2, -7.0),
  B('Design Studio', -8.7, -6.2),
  B('Proto Workshop', -14.6, -2.5),
  B('Private Library', 2.2, -6.8),
  B('Zen Room', 8.1, -7.0),
  B('Photo Studio', 16.0, -8.0),
  B('Salon Boardroom', 13.5, 8.6),
  B('VIP Suite 6 (SW Fixed)', -13.5, 5.5),
  B('VIP Suite 6 Bath', -12.5, 9.6),
  B('Whisky Lounge', -7.9, 7.6),
  B('3F Public Bath', -3.3, 9.9),
]);

runFloorFloodFill('4F', 0, 3.2, { xMin: -19.0, xMax: 19.0, zMin: -13.0, zMax: 10.2 }, [
  B('East Sky Courtyard', 7.4, 0.0),
  B('West Sky Courtyard', -7.0, -1.0),
  B('Yoga Hall', 14.2, -8.5),
  B('Sauna & Spa', 14.2, -2.7),
  B('Wine Bar', 14.2, 5.0),
  B('Craft Workshop', 1.2, -7.8),
  B('Mahjong Room', 0.9, 7.6),
  B('Esports Room', 6.1, 7.8),
  B('Conservatory', -14.5, -2.2),
  B('VIP Suite 7 (SW Fixed)', -13.5, 5.8),
  B('VIP Suite 7 Bath', -12.9, 9.6),
  B('4F Duty Nanny', -16.2, -8.8),
  B('4F Nanny Bath', -14.2, -10.2),
  B('4F Public Bath', -9.9, 9.9),
]);

runFloorFloodFill('5F', -2.0, 2.5, { xMin: -19.6, xMax: 19.6, zMin: -13.6, zMax: 10.6 }, [
  B('Master Bedroom', 10.2, 3.6),
  B('Master Cloud SPA', 11.2, -4.0),
  B('His Closet', -2.1, -5.8),
  B('Her Closet', 3.4, -5.4),
  B('His Study', -14.0, 4.2),
  B('Her Atelier', -9.5, 4.2),
  B('5F Guest Powder', -5.6, 7.8),
  B('5F Duty Nanny', -15.2, -6.8),
  B('5F Nanny Bath', -13.0, -8.0),
  B('Armored Vault', -8.8, -6.4),
  B('South Sky Terrace', -1.6, 10.8),
  B('East Sky Terrace', 17.6, 1.8),
]);

runFloorFloodFill('B1', 0, 3.5, { xMin: -44.5, xMax: 44.5, zMin: -44.0, zMax: 44.0 }, [
  U('VIP Elevator Lobby', 2.0, 4.0),
  U('North Ring Road', 0, -30.0),
  U('East Ring Road', 28.0, 0),
  U('South Ring Road', 0, 28.0),
  U('West Ring Road', -28.0, 0),
  U('Security Room', -32.2, -31.0),
  U('Staff Dorm 1', -40.0, -34.0),
  U('Staff Dorm 2', -40.0, -29.8),
  U('Staff Dorm 3', -40.0, -25.6),
  U('Staff Dorm 4', -40.0, -21.4),
  U('Staff Bath', -39.5, -14.8),
], 0.65);

runFloorFloodFill('B2', 0, 3.5, { xMin: -44.5, xMax: 44.5, zMin: -44.0, zMax: 44.0 }, [
  U('B2 Central Lobby', 4.0, 2.0),
  U('50m Pool Hall', 23.0, 0),
  U('Basketball Court', -24.0, -10.0),
  U('Gym & Golf Sim', -24.0, 24.0),
  U('24-Seat Dolby Cinema', -6.0, 17.0),
  U('KTV Livehouse', 10.0, 18.0),
  U('Wine Cellar & Tasting', 0, -15.0),
], 0.70);

// =========================================================================
// PART 4: STAFF STATE MACHINE, INTERACTION, BANQUET/VALET & FLOW REMOVAL
// =========================================================================
console.log('\n=== STAFF STATE MACHINE & ESTATE MODE TESTS ===');
const { state, fpState } = await import('../src/core/state.js');
const { banquetGalaGroup } = await import('../src/world/interiorDetails.js');
const {
  staffEntities,
  toggleStaffFollow,
  applyEstateMode,
  summonStaffToPlayer,
  getStaffSummary,
  updateStaff,
  resolveRoomLabel,
} = await import('../src/world/staff.js');

assert(!('showFlows' in state), 'Circulation flow state removed cleanly from state.js');
assert(staffEntities.length === 18, `18 staff entities initialized (actual=${staffEntities.length})`);

// Test following + cross-floor transfer (1F -> 5F)
fpState.active = true;
fpState.pos.set(0, floorBaseY['1F'] + 2.1, 3.0);
fpState.feetY = floorBaseY['1F'] + 0.44;
toggleStaffFollow('butler_head');
const butler = staffEntities.find((s) => s.id === 'butler_head');
assert(butler.status === 'following', 'Butler switched to following state');

// Move player to 5F and tick staff AI -> butler should transfer automatically to 5F!
fpState.pos.set(-2.0, floorBaseY['5F'] + 2.1, 3.0);
fpState.feetY = floorBaseY['5F'] + 0.44;
updateStaff(0.05, 1.0);
assert(butler.floorKey === '5F', `Following butler transferred across floors to 5F (floorKey=${butler.floorKey})`);

// Test summoning chef directly to player's current floor (5F)
summonStaffToPlayer('chef_head');
const chef = staffEntities.find((s) => s.id === 'chef_head');
assert(chef.floorKey === '5F' && chef.status === 'assigned', `Summoned chef arrived on 5F (floor=${chef.floorKey}, status=${chef.status})`);

// Test Banquet Mode (gala table visible + valet car at front + reception assigned)
applyEstateMode('banquet');
assert(state.banquetReady === true && banquetGalaGroup && banquetGalaGroup.visible === true, 'Banquet mode activates 3D gala candelabra/tableware');
assert(state.carMode === 'valet_front', 'Banquet mode dispatches flagship car to front roundabout (valet_front)');

// Test Quiet Mode (indoor staff resting, security patrolling)
applyEstateMode('quiet');
const quietSum = getStaffSummary();
assert(quietSum.active === 3 && quietSum.resting === 15, `Quiet mode keeps 3 security active & 15 resting (active=${quietSum.active}, resting=${quietSum.resting})`);

// Restore daily mode
applyEstateMode('daily');
const dailySum = getStaffSummary();
assert(dailySum.active === 18 && !banquetGalaGroup.visible && state.carMode === 'cruise', 'Daily mode restores all 18 staff, hides gala set & resumes cruise');
assert(resolveRoomLabel('1F', 10.0, 5.4) === '下沉圆形客厅', 'Room resolver accurately identifies 1F Sunken Living Room');

// =========================================================================
// PART 5: IMMERSION SYSTEMS (PANORAMIC ELEVATOR, SUPERCAR, SEATING, 24H/RAIN)
// =========================================================================
console.log('\n=== IMMERSION SYSTEMS TESTS (ELEVATOR, DRIVING, SEATS, WEATHER) ===');
const {
  ELEV_WORLD_X,
  ELEV_WORLD_Z,
  elevState,
  initElevator,
  callElevatorToFloor,
  sendElevatorTo,
  updateElevator,
  isPlayerInsideElevatorCab,
  constrainPlayerForElevator,
} = await import('../src/world/elevator.js');
const { enterVehicle, updateDriving, exitVehicle } = await import('../src/controls/driving.js');
const { SEATING_SPOTS, enterSeat, exitSeat, toggleCinemaPlayback, togglePianoPlayback, toggleEstateFirepits } = await import('../src/world/interactables.js');
const { initWeather, applyTimeOfDay, setWeatherMode, updateWeatherAndTime } = await import('../src/core/weather.js');
const { groundMaterials } = await import('../src/world/courtyard.js');

// 1) Panoramic Elevator shaft barrier & full 1F -> Roof ride
initElevator();
// While door closed, attempting to walk into shaft is blocked safely
fpState.inElevator = false;
const testShaft = { x: ELEV_WORLD_X, z: ELEV_WORLD_Z + 0.5, feetY: 0.44, velY: 0 };
constrainPlayerForElevator(testShaft);
assert(testShaft.z >= ELEV_WORLD_Z + 1.48, `Closed elevator door blocks entry safely (z=${testShaft.z.toFixed(2)})`);

// Call elevator on 1F, open doors, step inside, ride to Roof!
callElevatorToFloor('1F');
for (let i = 0; i < 40; i++) updateElevator(0.05);
assert(elevState.doorOpen > 0.95, `Elevator doors opened on 1F (doorOpen=${elevState.doorOpen.toFixed(2)})`);
fpState.active = true;
fpState.pos.set(ELEV_WORLD_X, 0.44 + 1.66, ELEV_WORLD_Z);
fpState.feetY = 0.44;
updateElevator(0.05);
assert(isPlayerInsideElevatorCab() && fpState.inElevator, 'Player walked smoothly inside glass elevator cab');
sendElevatorTo('roof');
for (let i = 0; i < 220; i++) updateElevator(0.05);
assert(elevState.currentFloor === 'roof' && fpState.feetY > 20.0, `Panoramic elevator carried player 1F -> Roof (floor=${elevState.currentFloor}, feetY=${fpState.feetY.toFixed(2)})`);
fpState.inElevator = false;

// 2) Supercar self-driving & exit
fpState.pos.set(3.2, 1.8, 22.0);
fpState.feetY = 0.14;
enterVehicle('driver');
assert(Boolean(fpState.driving) && state.carMode === 'player_driven', 'Entered flagship supercar driver seat');
const startCarZ = fpState.driving.z;
fpState.keys.KeyW = true;
for (let i = 0; i < 30; i++) updateDriving(0.05);
fpState.keys.KeyW = false;
assert(fpState.driving.speed > 4.0 && Math.hypot(fpState.driving.x - 3.2, fpState.driving.z - startCarZ) > 2.0, `Supercar accelerates smoothly (speed=${fpState.driving.speed.toFixed(1)} m/s)`);
exitVehicle();
assert(fpState.driving === null, 'Exited supercar cleanly back onto ground');

// 3) Sit & Relax + Appliances
enterSeat(SEATING_SPOTS[0]);
assert(fpState.seated && fpState.seated.id === 'seat_1f_sofa', 'Player seated on 1F Sunken Circular Sofa');
exitSeat();
assert(fpState.seated === null, 'Player stood up cleanly');
toggleCinemaPlayback();
togglePianoPlayback();
toggleEstateFirepits();
assert(state.cinemaPlaying && state.pianoPlaying && !state.fireLit, 'Cinema, Piano & Firepit interactive toggles work');

// 4) 24H Continuous Solar Time & Rain/Mist Weather + Wet Surfaces
initWeather();
applyTimeOfDay(22.5, { updateShadows: false });
assert(state.lighting === 'night', '24H time 22:30 switches atmosphere seamlessly to night');
applyTimeOfDay(11.5, { updateShadows: false });
const dryRough = groundMaterials[0].roughness;
setWeatherMode('rain');
updateWeatherAndTime(0.05);
assert(state.weather === 'rain' && groundMaterials[0].roughness < dryRough, `Rain mode activates wet ground reflections (roughness ${dryRough.toFixed(2)} -> ${groundMaterials[0].roughness.toFixed(2)})`);
setWeatherMode('clear');
assert(state.weather === 'clear' && Math.abs(groundMaterials[0].roughness - dryRough) < 0.01, 'Clear weather restores dry ground roughness');

// =========================================================================
// PART 6: HOSTESS "圆圆" LIFECYCLE, CO-OP & MICRO-INTERACTIONS + PERF BUDGET
// =========================================================================
console.log('\n=== HOSTESS YUANYUAN, MICRO-INTERACTIONS & PERFORMANCE TESTS ===');
const {
  yuanyuan,
  applyYuanyuanSchedule,
  toggleYuanyuanAccompany,
  inviteYuanyuanTo,
  updateYuanyuan,
} = await import('../src/world/hostess.js');
const { cycleYuanyuanPainting, toggleTeaBrewing, triggerKoiFeeding } = await import('../src/world/interactables.js');

// 1) Yuanyuan initialization & 24H/weather adaptive schedule
assert(yuanyuan && yuanyuan.name === '圆圆' && yuanyuan.role === 'hostess', 'Hostess Yuanyuan initialized with bespoke role');
applyTimeOfDay(15.0, { updateShadows: false });
setWeatherMode('clear');
applyYuanyuanSchedule(true);
assert(yuanyuan.floorKey === 'all', `Clear afternoon 15:00 -> Yuanyuan visits North Pond (floor=${yuanyuan.floorKey})`);
setWeatherMode('rain');
applyYuanyuanSchedule(true);
assert(yuanyuan.floorKey === '2F', `Rainy afternoon 15:00 -> Yuanyuan shelters at 2F Piano Rotunda (floor=${yuanyuan.floorKey})`);
setWeatherMode('clear');
applyTimeOfDay(21.5, { updateShadows: false });
applyYuanyuanSchedule(true);
assert(yuanyuan.floorKey === 'roof', `Clear evening 21:30 -> Yuanyuan stargazes on Roof (floor=${yuanyuan.floorKey})`);

// 2) Quiet mode keeps Yuanyuan in 5F master sanctuary (never sent to staff dorms!)
applyEstateMode('quiet');
assert(yuanyuan.floorKey === '5F', `Quiet mode keeps Yuanyuan cozily on 5F Master Sanctuary (floor=${yuanyuan.floorKey})`);
applyEstateMode('daily');
applyTimeOfDay(11.5, { updateShadows: false });

// 3) Side-by-side companionship: cross-floor sync, elevator co-ride, supercar passenger, co-seating
toggleYuanyuanAccompany();
assert(yuanyuan.status === 'following', 'Yuanyuan entered side-by-side accompany mode');
fpState.active = true;
fpState.pos.set(2.0, 12.1 + 2.1, 2.0);
fpState.feetY = 12.55;
updateYuanyuan(0.05, 1.0);
assert(yuanyuan.floorKey === '4F', `Yuanyuan synced side-by-side across floors to 4F (floor=${yuanyuan.floorKey})`);

// Elevator co-ride
fpState.inElevator = true;
updateYuanyuan(0.05, 1.1);
assert(yuanyuan.inElevatorWithPlayer === true, 'Yuanyuan stepped inside panoramic glass elevator with player');
fpState.inElevator = false;
updateYuanyuan(0.05, 1.2);

// Supercar passenger co-ride
fpState.pos.set(3.2, 1.8, 22.0);
fpState.feetY = 0.14;
enterVehicle('driver');
updateYuanyuan(0.05, 1.3);
assert(yuanyuan.inCarWithPlayer === true, 'Yuanyuan joined supercar front passenger seat');
exitVehicle();
updateYuanyuan(0.05, 1.4);

// Couples co-seating
enterSeat(SEATING_SPOTS[0]);
floorGroups['1F'].visible = true;
updateYuanyuan(0.05, 1.5);
assert(yuanyuan.seatedWithPlayer === true, 'Yuanyuan gracefully co-seated beside player');
exitSeat();
updateYuanyuan(0.05, 1.6);

// Romantic date invite
inviteYuanyuanTo('piano');
assert(yuanyuan.floorKey === '2F' && state.pianoPlaying, 'Date invite brings Yuanyuan to 2F Piano Rotunda & starts music');

// 4) Micro-interactions: 5F Easel painting cycle, 1F Tea brewing, North Pond Koi feeding
const pIdx1 = cycleYuanyuanPainting();
const pIdx2 = cycleYuanyuanPainting();
assert(pIdx1 === 1 && pIdx2 === 2, `5F Yuanyuan Easel cycles bespoke oil paintings (${pIdx1} -> ${pIdx2})`);
assert(toggleTeaBrewing() === true, '1F Zen Tea Room brewing activates steam wisps');
assert(triggerKoiFeeding() > 10, 'North Pond Pavilion koi feeding triggers fish gathering');

// 5) Performance budget assertion: B1 drawables dropped significantly via rigid dynamic batching & InstancedMesh fleet
assert(groupStats.B1.drawables <= 70, `B1 rigid dynamic batching + InstancedMesh keeps drawables lean (B1=${groupStats.B1.drawables} <= 70)`);
assert(groupStats['1F'].drawables <= 65, `1F rigid dynamic batching keeps drawables lean (1F=${groupStats['1F'].drawables} <= 65)`);

// =========================================================================
// PART 7: WEBGPU r180, HLOD CULLING, 6-MESH NPCs & GTA5 OPEN-WORLD ASSERTIONS
// =========================================================================
console.log('\n=== PART 7: HLOD, INSTANCING, 6-MESH NPCs & GTA5 DETAILS ===');
const { scene: estateScene } = await import('../src/core/scene.js');
const { updateDynamicInteriorLights, nightPointLights } = await import('../src/core/lighting.js');

// 1) 6-mesh vertex-colored NPC bone merging (all 19 characters combined <= 145 visible meshes, down from 355!)
let totalVisibleCharMeshes = 0;
for (const s of staffEntities) {
  s.grp.traverse((o) => { if (o.isMesh && o.visible) totalVisibleCharMeshes++; });
}
yuanyuan.grp.traverse((o) => { if (o.isMesh && o.visible) totalVisibleCharMeshes++; });
assert(totalVisibleCharMeshes <= 145, `19 characters merged via vertex-color bone batching (${totalVisibleCharMeshes} visible meshes <= 145, down from 355)`);

// 2) HLOD far-orbit visibility: hiding interiorGroups + undergroundRoot slashes visible drawables
fpState.active = false;
undergroundRoot.visible = false;
setInteriorDetailsVisible(false);
updateStaff(0, 0);
let hlodOrbitDrawables = 0;
const countVisibleDrawables = (obj) => {
  if (!obj.visible) return;
  if (obj.isMesh || obj.isLine || obj.isLineSegments) hlodOrbitDrawables++;
  for (let i = 0; i < obj.children.length; i++) countVisibleDrawables(obj.children[i]);
};
countVisibleDrawables(estateScene);
assert(hlodOrbitDrawables <= 340, `HLOD far-orbit visible drawables reduced drastically (${hlodOrbitDrawables} <= 340, down from 590)`);
setInteriorDetailsVisible(true);
undergroundRoot.visible = true;
updateStaff(0, 0);

// 3) Hardware InstancedMesh check: B1 garage fleet + hillside pine forest
let b1InstancedCount = 0;
floorGroups.B1.traverse((o) => { if (o.isInstancedMesh) b1InstancedCount++; });
let forestInstancedCount = 0;
groundGroup.traverse((o) => { if (o.isInstancedMesh) forestInstancedCount++; });
assert(b1InstancedCount >= 4, `B1 garage fleet uses hardware InstancedMesh (${b1InstancedCount} instanced meshes)`);
assert(forestInstancedCount >= 2, `Vinewood Hills pine forest uses hardware InstancedMesh (${forestInstancedCount} instanced meshes)`);
assert(boulevardTraffic.length >= 2, `South Boulevard ambient traffic active (${boulevardTraffic.length} vehicles)`);

// 4) Dynamic daytime PointLight culling: 0 active PointLights during daytime orbit
updateDynamicInteriorLights(false, 0, 0, 0, 'day', false);
const activeDayOrbitLights = nightPointLights.filter((l) => l.light.visible).length;
assert(activeDayOrbitLights === 0, `Daytime orbit culls all interior PointLights (${activeDayOrbitLights} active)`);
updateDynamicInteriorLights(true, 0, 0.5, 0, 'day', false);
const activeFpLights = nightPointLights.filter((l) => l.light.visible).length;
assert(activeFpLights >= 1 && activeFpLights <= 2, `First-person mode activates local floor PointLight (${activeFpLights} active)`);

console.log(`\n=== VERIFICATION COMPLETE: ${failures === 0 ? 'ALL PASSED' : failures + ' FAILED'} ===`);
process.exit(failures === 0 ? 0 : 1);
