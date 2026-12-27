import './styles/main.css';
import * as THREE from 'three';
import {
  createIcons,
  ChevronDown,
  ChevronUp,
  Sun,
  Sunset,
  Moon,
  Route,
  MapPin,
  Users,
  Footprints,
  Map as MapIcon,
  SlidersHorizontal,
  PanelRight,
  LayoutPanelLeft,
  Layers,
  MoveVertical,
  Eye,
  ScanEye,
  BoxSelect,
  RotateCw,
  Compass,
  Trees,
  Home,
  LayoutGrid,
  Car,
  Waves,
} from 'lucide';

import {
  container,
  scene,
  camera,
  renderer,
  gpuInfo,
  requestShadowUpdate,
  initResizeHandler,
} from './core/scene.js';
import { batchStaticGroup } from './core/optimizeScene.js';
import { buildStaticColliders, getObstacleCount } from './core/collision.js';
import { exteriorShellMeshes } from './core/materials.js';
import { state, planState, fpState } from './core/state.js';
import {
  groundGroup,
  rampGroup,
  groundMaterials,
  subGrid,
  poolWaterMesh,
  fireCore,
  koiFish,
} from './world/courtyard.js';
import { flowAnimItems } from './world/flowLines.js';
import {
  undergroundRoot,
  buildingRoot,
  floorGroups,
  floorBaseY,
  floorExplodeOffset,
  floorOrder,
} from './world/buildingHelpers.js';
import { turntableGroup, cruisingCar, cruiseCurve } from './world/basement.js';
import './world/aboveGround.js';
import { buildInteriorDetails } from './world/interiorDetails.js';
import { updateStaff } from './world/staff.js';
import {
  orbit,
  updateCameraImmediate,
  initOrbitControls,
} from './controls/orbitControls.js';
import {
  teleportFpToFloor,
  setFirstPersonMode,
  updateFirstPerson,
  updateFpPerfBadge,
  initFirstPersonControls,
} from './controls/firstPerson.js';
import { initLabels, updateLabels } from './ui/labels.js';
import { setPlanMode, initPlanView } from './ui/planView.js';
import { initHud } from './ui/hud.js';

// Build fine interior furniture & landscape uplighting
buildInteriorDetails();

// Build spatial 2D OBB/Circle/Stair/Ramp colliders BEFORE static VBO merging collapses individual meshes
buildStaticColliders([groundGroup, rampGroup, undergroundRoot, buildingRoot]);

// GPU Static Geometry Batching: collapse ~1,500+ static meshes/lines per group into minimal VBO draw calls
const batchExclude = new Set(exteriorShellMeshes);
const batchSummary = { originalMeshes: 0, batchedMeshes: 0 };
[groundGroup, rampGroup, ...floorOrder.map((k) => floorGroups[k])].forEach((grp) => {
  const res = batchStaticGroup(grp, batchExclude);
  batchSummary.originalMeshes += res.originalMeshCount;
  batchSummary.batchedMeshes += res.mergedMeshCount;
});
requestShadowUpdate();

// Initialize 3D labels, HUD controls, 2D CAD floorplan view, orbit & first-person controls
initLabels();
const hud = initHud({ onFpTeleport: teleportFpToFloor });
initOrbitControls({ onAutoRotateChange: hud.updateAutoRotateBtn });
initPlanView({ selectFloor: hud.selectFloor });
initFirstPersonControls({
  selectFloor: hud.selectFloor,
  syncFloorUi: hud.syncFloorUi,
  setExplode: hud.setExplode,
  setShellCutaway: hud.setShellCutaway,
  setGroundTransparency: hud.setGroundTransparency,
  setPlanMode,
  updateAutoRotateBtn: hud.updateAutoRotateBtn,
});
initResizeHandler();

// Render Lucide icons (tree-shaken subset)
createIcons({
  icons: {
    ChevronDown,
    ChevronUp,
    Sun,
    Sunset,
    Moon,
    Route,
    MapPin,
    Users,
    Footprints,
    Map: MapIcon,
    SlidersHorizontal,
    PanelRight,
    LayoutPanelLeft,
    Layers,
    MoveVertical,
    Eye,
    ScanEye,
    BoxSelect,
    RotateCw,
    Compass,
    Trees,
    Home,
    LayoutGrid,
    Car,
    Waves,
  },
});

// Global keyboard shortcuts & double-click floor refocus
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  fpState.keys[e.code] = true;
  if (e.key === 'v' || e.key === 'V') {
    setFirstPersonMode(!fpState.active);
    return;
  }
  if (e.key === 'Escape' && fpState.active) {
    setFirstPersonMode(false);
    return;
  }
  if (
    fpState.active &&
    [
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'KeyQ',
      'KeyE',
    ].includes(e.code)
  ) {
    e.preventDefault();
    return;
  }
  const map = {
    0: 'all',
    1: '1F',
    2: '2F',
    3: '3F',
    4: '4F',
    5: '5F',
    r: 'roof',
    R: 'roof',
    b: 'B1',
    B: 'B1',
    n: 'B2',
    N: 'B2',
  };
  if (map[e.key]) {
    if (fpState.active) teleportFpToFloor(map[e.key]);
    else hud.selectFloor(map[e.key]);
    return;
  }
  if (e.key === ' ') {
    e.preventDefault();
    orbit.autoRotate = !orbit.autoRotate;
    hud.updateAutoRotateBtn();
  }
  if (e.key === 'f' || e.key === 'F') {
    document.getElementById('btn-toggle-flow').click();
  }
  if (e.key === 'h' || e.key === 'H') {
    document.getElementById('btn-toggle-all-hud').click();
  }
  if (e.key === 'p' || e.key === 'P') {
    setPlanMode(!planState.active);
  }
});

container.addEventListener('dblclick', () => {
  if (!fpState.active) hud.selectFloor(state.activeFloor);
});

// Smart ground material updater: keeps opaque ground transparent=false for GPU Early-Z rejection
let lastAppliedGroundTrans = -1;
function syncGroundTransparency() {
  if (Math.abs(state.groundTransparency - lastAppliedGroundTrans) < 0.0005) return;
  lastAppliedGroundTrans = state.groundTransparency;

  const gOpacity = Math.max(0.06, 1 - state.groundTransparency * 0.94);
  const needBlend = gOpacity < 0.995;

  for (let i = 0; i < groundMaterials.length; i++) {
    const m = groundMaterials[i];
    const baseOp = m.userData.baseOpacity !== undefined ? m.userData.baseOpacity : 1.0;
    const targetTransparent = m.userData.alwaysTransparent || needBlend;
    if (m.transparent !== targetTransparent) {
      m.transparent = targetTransparent;
      m.needsUpdate = true;
    }
    m.opacity = needBlend ? gOpacity * baseOp : baseOp;
    m.depthWrite = !targetTransparent || gOpacity > 0.65;
  }
  subGrid.material.opacity = 0.12 + state.groundTransparency * 0.35;
}
syncGroundTransparency();

// Expose lightweight diagnostics for performance inspection
window.__ESTATE_PERF__ = {
  gpu: gpuInfo,
  batchSummary,
  colliders: getObstacleCount(),
  fps: 0,
  calls: 0,
  triangles: 0,
};

// Main animation loop
const clock = new THREE.Clock();
let fpsFrames = 0;
let fpsAccum = 0;

let wasPlanActive = false;

function animate() {
  if (gpuInfo.isSoftware) {
    setTimeout(() => requestAnimationFrame(animate), 14);
  } else {
    requestAnimationFrame(animate);
  }
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.getElapsedTime();

  // Pause 3D GPU work completely when 2D CAD floorplan overlay is active
  if (planState.active) {
    if (!wasPlanActive) {
      wasPlanActive = true;
      updateLabels();
      updateStaff(0, t);
    }
    return;
  }
  wasPlanActive = false;

  const damp = 1 - Math.exp(-8 * dt);
  if (fpState.active) {
    updateFirstPerson(dt, t);
  } else {
    if (orbit.autoRotate && !orbit.isDragging) orbit.goalTheta += dt * 0.18;
    orbit.theta += (orbit.goalTheta - orbit.theta) * damp;
    orbit.phi += (orbit.goalPhi - orbit.phi) * damp;
    orbit.radius += (orbit.goalRadius - orbit.radius) * damp;
    orbit.target.lerp(orbit.goalTarget, damp);
    updateCameraImmediate();
  }

  // Exploded view damping (only touch transforms & shadows while actively moving)
  if (Math.abs(state.goalExplode - state.explodeFactor) > 0.0005) {
    state.explodeFactor += (state.goalExplode - state.explodeFactor) * damp;
    if (Math.abs(state.goalExplode - state.explodeFactor) <= 0.0005) {
      state.explodeFactor = state.goalExplode;
    }
    for (let i = 0; i < floorOrder.length; i++) {
      const k = floorOrder[i];
      floorGroups[k].position.y = floorBaseY[k] + floorExplodeOffset[k] * state.explodeFactor;
    }
    requestShadowUpdate();
  }

  // Ground X-ray transparency damping
  if (Math.abs(state.goalGroundTrans - state.groundTransparency) > 0.0005) {
    state.groundTransparency += (state.goalGroundTrans - state.groundTransparency) * damp;
    if (Math.abs(state.goalGroundTrans - state.groundTransparency) <= 0.0005) {
      state.groundTransparency = state.goalGroundTrans;
    }
    syncGroundTransparency();
  }

  // Occlusion culling: show B1/B2 only when viewing B1/B2, X-ray, exploded, or in FP near stairwell/ramp/underground
  const fpNearUndergroundView =
    fpState.active &&
    (fpState.feetY < -0.25 ||
      (fpState.feetY < 2.2 && Math.hypot(fpState.pos.x, fpState.pos.z + 1.5) < 8.5) ||
      (fpState.pos.x < -15.5 && fpState.pos.z > 6.0 && fpState.pos.z < 41.0));
  const needUnderground =
    state.activeFloor === 'B1' ||
    state.activeFloor === 'B2' ||
    state.groundTransparency > 0.02 ||
    state.explodeFactor > 0.02 ||
    fpNearUndergroundView;
  undergroundRoot.visible = needUnderground;
  subGrid.visible = needUnderground && !fpState.active;

  if (state.showFlows) {
    for (let i = 0; i < flowAnimItems.length; i++) {
      const item = flowAnimItems[i];
      const u = (item.offset + t * item.speed) % 1.0;
      item.mesh.position.copy(item.curve.getPointAt(u));
    }
  }

  if (needUnderground && floorGroups.B1.visible) {
    turntableGroup.rotation.y = t * 0.25;
  }

  // Animate Koi Fish swimming gently in North Chinese Pond
  if (groundGroup.visible) {
    for (let i = 0; i < koiFish.length; i++) {
      const kf = koiFish[i];
      const a = t * kf.speed + kf.phase;
      const nx = kf.cx + Math.cos(a) * kf.rx;
      const nz = kf.cz + Math.sin(a) * kf.rz;
      kf.mesh.rotation.y = Math.atan2(nx - kf.mesh.position.x, nz - kf.mesh.position.z);
      kf.mesh.position.x = nx;
      kf.mesh.position.z = nz;
    }
    poolWaterMesh.position.y = 0.3 + Math.sin(t * 2.0) * 0.015;
    fireCore.scale.setScalar(1 + Math.sin(t * 5.2) * 0.04);
  }

  // Animate Cruising Car smoothly driving from Gate -> Sunken Ramp -> B1 68-Bay Ring Road
  const showCar = state.activeFloor === 'all' || state.activeFloor === 'B1';
  cruisingCar.visible = showCar;
  if (showCar) {
    const cu = (t * 0.042) % 1.0;
    const cPos = cruiseCurve.getPointAt(cu);
    const cNext = cruiseCurve.getPointAt((cu + 0.005) % 1.0);
    cruisingCar.position.copy(cPos);
    cruisingCar.lookAt(cNext);
  }

  updateStaff(dt, t);
  renderer.render(scene, camera);
  updateLabels();

  // Rolling FPS & GPU draw-call telemetry
  fpsFrames++;
  fpsAccum += dt;
  if (fpsAccum >= 0.4) {
    const fps = fpsFrames / fpsAccum;
    const calls = renderer.info.render.calls;
    const triangles = renderer.info.render.triangles;
    window.__ESTATE_PERF__.fps = Math.round(fps);
    window.__ESTATE_PERF__.calls = calls;
    window.__ESTATE_PERF__.triangles = triangles;
    updateFpPerfBadge(fps, calls);
    fpsFrames = 0;
    fpsAccum = 0;
  }
}

animate();
