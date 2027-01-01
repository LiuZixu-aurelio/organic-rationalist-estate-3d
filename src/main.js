import './styles/main.css';
import * as THREE from 'three';
import {
  createIcons,
  ChevronDown,
  ChevronUp,
  Sun,
  Sunset,
  Moon,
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
  updateAdaptiveDpr,
  renderMainScene,
  initResizeHandler,
} from './core/scene.js';
import { syncSkyDomeToCamera } from './core/environment.js';
import { focusShadowFrustum, updateDynamicInteriorLights } from './core/lighting.js';
import { initWeather, updateWeatherAndTime } from './core/weather.js';
import { updateSpatialAudio } from './core/audio.js';
import { batchStaticGroup, batchRigidDynamicGroup } from './core/optimizeScene.js';
import { buildStaticColliders, getObstacleCount } from './core/collision.js';
import { exteriorShellMeshes, updateWaterRipples } from './core/materials.js';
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
import { buildInteriorDetails, banquetGalaGroup, updateTeaSteam } from './world/interiorDetails.js';
import {
  elevState,
  initElevator,
  updateElevator,
  isElevatorPanelOpen,
  closeElevatorPanel,
  handleElevatorNumberKey,
} from './world/elevator.js';
import { updateStaff } from './world/staff.js';
import { updateYuanyuan } from './world/hostess.js';
import {
  initStaffInteraction,
  updateStaffInteraction,
  closeStaffDialog,
  isStaffDialogOpen,
  handleStaffDialogNumberKey,
} from './world/staffInteraction.js';
import {
  initWorldInteractables,
  updateWorldInteractables,
  triggerPrimaryInteraction,
  triggerSecondaryInteraction,
  getWorldInteractionTarget,
} from './world/interactables.js';
import { initDriving } from './controls/driving.js';
import {
  orbit,
  updateCameraImmediate,
  initOrbitControls,
  exitFpPointerLock,
} from './controls/orbitControls.js';
import {
  teleportFpToFloor,
  setFirstPersonMode,
  updateFirstPerson,
  updateFpPerfBadge,
  toggleFpCrouch,
  initFirstPersonControls,
} from './controls/firstPerson.js';
import { initLabels, updateLabels } from './ui/labels.js';
import { setPlanMode, initPlanView } from './ui/planView.js';
import { initHud } from './ui/hud.js';
import { initStaffPanel } from './ui/staffPanel.js';
import { initImmersionHud, updateImmersionHud, showToastBanner } from './ui/immersionHud.js';

// Build fine interior furniture & architectural details
buildInteriorDetails();

// Build spatial 2D OBB/Circle/Stair/Ramp colliders BEFORE static VBO merging collapses individual meshes
buildStaticColliders([groundGroup, rampGroup, undergroundRoot, buildingRoot]);

// GPU Static Geometry Batching: collapse static meshes/lines per group into minimal VBO draw calls
const batchExclude = new Set(exteriorShellMeshes);
const batchSummary = { originalMeshes: 0, batchedMeshes: 0 };
[groundGroup, rampGroup, ...floorOrder.map((k) => floorGroups[k])].forEach((grp) => {
  const res = batchStaticGroup(grp, batchExclude);
  batchSummary.originalMeshes += res.originalMeshCount;
  batchSummary.batchedMeshes += res.mergedMeshCount;
});
[turntableGroup, banquetGalaGroup, cruisingCar].forEach((dynGrp) => {
  if (!dynGrp) return;
  const res = batchRigidDynamicGroup(dynGrp);
  batchSummary.originalMeshes += res.originalMeshCount;
  batchSummary.batchedMeshes += res.mergedMeshCount;
});
requestShadowUpdate();

// Initialize 24H Weather, 8-Level Panoramic Elevator, Labels, HUD, Staff Manager, Driving & Interactions
initWeather();
initLabels();
const hud = initHud({ onFpTeleport: teleportFpToFloor });
initElevator({ syncFloorUi: hud.syncFloorUi, onArrivalToast: showToastBanner });
initDriving();
initStaffPanel({ selectFloor: hud.selectFloor, setLighting: hud.setLighting });
initStaffInteraction({
  setLighting: hud.setLighting,
  setWeather: hud.setWeather,
  toggleStaffPanel: hud.toggleStaffPanel,
});
initWorldInteractables();
initImmersionHud({ onTouchInteract: triggerPrimaryInteraction });

// Clicking the interaction prompt pill triggers unified primary interaction
document.getElementById('fp-interact-prompt')?.addEventListener('click', (e) => {
  e.stopPropagation();
  triggerPrimaryInteraction();
});

const inspectorEl = document.getElementById('inspector-panel');
initOrbitControls({
  onAutoRotateChange: hud.updateAutoRotateBtn,
  canPointerLock: () =>
    !isStaffDialogOpen() &&
    !isElevatorPanelOpen() &&
    (!inspectorEl || inspectorEl.classList.contains('collapsed')),
  onFpCanvasClick: () => {
    if (isStaffDialogOpen() || isElevatorPanelOpen()) return;
    // If already pointer-locked (or clicking directly while aimed at an interactive target), trigger E action!
    if (fpState.pointerLocked && (getWorldInteractionTarget() || document.getElementById('fp-interact-prompt')?.classList.contains('hidden') === false)) {
      triggerPrimaryInteraction();
    }
  },
});
initPlanView({ selectFloor: hud.selectFloor });
initFirstPersonControls({
  selectFloor: hud.selectFloor,
  syncFloorUi: hud.syncFloorUi,
  setExplode: hud.setExplode,
  setShellCutaway: hud.setShellCutaway,
  setGroundTransparency: hud.setGroundTransparency,
  setPlanMode,
  updateAutoRotateBtn: hud.updateAutoRotateBtn,
  toggleStaffPanel: hud.toggleStaffPanel,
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
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
  fpState.keys[e.code] = true;

  if (e.key === 'Alt' && fpState.active && fpState.pointerLocked) {
    exitFpPointerLock();
    return;
  }
  if (e.key === 'Tab') {
    e.preventDefault();
    hud.toggleStaffPanel();
    return;
  }
  if (e.key === 'v' || e.key === 'V') {
    setFirstPersonMode(!fpState.active);
    return;
  }
  if (e.key === 'Escape') {
    if (isElevatorPanelOpen()) {
      closeElevatorPanel();
      return;
    }
    if (isStaffDialogOpen()) {
      closeStaffDialog();
      return;
    }
    if (fpState.active && !fpState.pointerLocked) {
      setFirstPersonMode(false);
      return;
    }
  }
  if (fpState.active && (e.key === 'e' || e.key === 'E')) {
    e.preventDefault();
    triggerPrimaryInteraction();
    return;
  }
  if (fpState.active && (e.key === 'f' || e.key === 'F')) {
    e.preventDefault();
    triggerSecondaryInteraction();
    return;
  }
  if (fpState.active && (e.key === 'c' || e.key === 'C')) {
    e.preventDefault();
    toggleFpCrouch();
    return;
  }
  if (fpState.active && isElevatorPanelOpen() && e.key >= '1' && e.key <= '8') {
    e.preventDefault();
    handleElevatorNumberKey(Number(e.key));
    return;
  }
  if (fpState.active && isStaffDialogOpen() && e.key >= '1' && e.key <= '6') {
    e.preventDefault();
    handleStaffDialogNumberKey(Number(e.key));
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
    if (!fpState.active) {
      orbit.autoRotate = !orbit.autoRotate;
      hud.updateAutoRotateBtn();
    }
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
let wasFpActive = false;

function applyFirstPersonVisibilityCulling() {
  const px = fpState.pos.x;
  const pz = fpState.pos.z;
  const fy = fpState.feetY;

  // Riding the panoramic glass elevator: keep all floors near cabY visible so every level glides smoothly past!
  if (fpState.inElevator) {
    const cy = elevState.cabY;
    groundGroup.visible = cy > -2.5;
    rampGroup.visible = cy > -5.5 && cy < 4.5;
    const showUg = cy < 2.2;
    undergroundRoot.visible = showUg;
    subGrid.visible = false;
    for (let i = 0; i < floorOrder.length; i++) {
      const k = floorOrder[i];
      floorGroups[k].visible = Math.abs(floorBaseY[k] - cy) < 7.8;
    }
    return;
  }

  const insideFootprint = Math.abs(px) < 20.6 && pz > -14.8 && pz < 11.8;
  const nearStairwell = Math.hypot(px, pz + 1.5) < 8.5;
  const nearRamp = px < -14.5 && pz > 5.0 && pz < 42.0;

  if (fy < -5.8) {
    groundGroup.visible = false;
    rampGroup.visible = false;
    undergroundRoot.visible = true;
    subGrid.visible = false;
    floorGroups.B2.visible = true;
    floorGroups.B1.visible = nearStairwell;
    for (let i = 2; i < floorOrder.length; i++) floorGroups[floorOrder[i]].visible = false;
    return;
  }

  if (fy < -1.5) {
    groundGroup.visible = nearRamp || Boolean(fpState.driving);
    rampGroup.visible = true;
    undergroundRoot.visible = true;
    subGrid.visible = false;
    floorGroups.B2.visible = nearStairwell;
    floorGroups.B1.visible = true;
    floorGroups['1F'].visible = nearStairwell || nearRamp || Boolean(fpState.driving);
    for (let i = 3; i < floorOrder.length; i++) floorGroups[floorOrder[i]].visible = false;
    return;
  }

  groundGroup.visible = true;
  if (!insideFootprint && fy < 2.8) {
    rampGroup.visible = true;
    undergroundRoot.visible = nearRamp || Boolean(fpState.driving);
    subGrid.visible = false;
    floorGroups.B2.visible = false;
    floorGroups.B1.visible = nearRamp || Boolean(fpState.driving);
    for (let i = 2; i < floorOrder.length; i++) floorGroups[floorOrder[i]].visible = true;
    return;
  }

  let curIdx = 2; // 1F
  if (fy >= 18.0) curIdx = 7;
  else if (fy >= 14.3) curIdx = 6;
  else if (fy >= 10.5) curIdx = 5;
  else if (fy >= 6.7) curIdx = 4;
  else if (fy >= 2.6) curIdx = 3;

  rampGroup.visible = curIdx <= 3;
  const showB1 = (curIdx === 2 && (nearStairwell || nearRamp));
  undergroundRoot.visible = showB1;
  subGrid.visible = false;
  floorGroups.B2.visible = false;
  floorGroups.B1.visible = showB1;

  for (let i = 2; i < floorOrder.length; i++) {
    floorGroups[floorOrder[i]].visible = Math.abs(i - curIdx) <= 1;
  }
}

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
    updateElevator(dt);
    applyFirstPersonVisibilityCulling();
    updateDynamicInteriorLights(true, fpState.pos.x, fpState.feetY, fpState.pos.z);
    focusShadowFrustum(fpState.pos.x, fpState.pos.z, 30);
    wasFpActive = true;
  } else {
    if (wasFpActive) {
      wasFpActive = false;
      groundGroup.visible = true;
      rampGroup.visible = true;
      updateDynamicInteriorLights(false, 0, 0, 0);
      focusShadowFrustum(0, 0, 82, true);
    }
    updateElevator(dt);
    if (orbit.autoRotate && !orbit.isDragging) orbit.goalTheta += dt * 0.18;
    orbit.theta += (orbit.goalTheta - orbit.theta) * damp;
    orbit.phi += (orbit.goalPhi - orbit.phi) * damp;
    orbit.radius += (orbit.goalRadius - orbit.radius) * damp;
    orbit.target.lerp(orbit.goalTarget, damp);
    updateCameraImmediate();
  }

  // Exploded view damping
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

  // Orbit-mode underground visibility culling
  if (!fpState.active) {
    const needUnderground =
      state.activeFloor === 'B1' ||
      state.activeFloor === 'B2' ||
      state.groundTransparency > 0.02 ||
      state.explodeFactor > 0.02;
    undergroundRoot.visible = needUnderground;
    subGrid.visible = needUnderground;
  }

  if (undergroundRoot.visible && floorGroups.B1.visible) {
    turntableGroup.rotation.y = t * 0.25;
  }

  // Animate Koi Fish (gather eagerly toward North Pond Pavilion when fed!), Pool Water Ripples & Firepit Glow
  updateWaterRipples(t);
  if (state.koiFeedingTimer > 0) state.koiFeedingTimer = Math.max(0, state.koiFeedingTimer - dt);
  if (groundGroup.visible) {
    const feeding = state.koiFeedingTimer > 0;
    for (let i = 0; i < koiFish.length; i++) {
      const kf = koiFish[i];
      const a = t * (feeding ? kf.speed * 2.1 : kf.speed) + kf.phase;
      const targetCx = feeding ? 20.6 : kf.cx;
      const targetCz = feeding ? -31.2 : kf.cz;
      const targetRx = feeding ? (1.4 + (i % 3) * 0.45) : kf.rx;
      const targetRz = feeding ? (1.2 + (i % 2) * 0.45) : kf.rz;
      const goalX = targetCx + Math.cos(a) * targetRx;
      const goalZ = targetCz + Math.sin(a) * targetRz;
      const nx = kf.mesh.position.x + (goalX - kf.mesh.position.x) * Math.min(1, (feeding ? 2.4 : 4.0) * dt);
      const nz = kf.mesh.position.z + (goalZ - kf.mesh.position.z) * Math.min(1, (feeding ? 2.4 : 4.0) * dt);
      kf.mesh.rotation.y = Math.atan2(nx - kf.mesh.position.x, nz - kf.mesh.position.z);
      kf.mesh.position.x = nx;
      kf.mesh.position.z = nz;
    }
    poolWaterMesh.position.y = 0.3 + Math.sin(t * 2.0) * 0.015;
    if (state.fireLit) {
      fireCore.scale.setScalar(1 + Math.sin(t * 5.2) * 0.04);
    }
  }
  updateTeaSteam(t, state.teaBrewing && floorGroups['1F'].visible);

  // Flagship Car Modes (skipped when player is actively driving or riding!)
  const showCar =
    (groundGroup.visible || (undergroundRoot.visible && floorGroups.B1.visible) || Boolean(fpState.driving)) &&
    (state.activeFloor === 'all' || state.activeFloor === 'B1' || fpState.active);
  cruisingCar.visible = showCar;
  if (showCar && !fpState.driving) {
    if (state.carMode === 'valet_front') {
      cruisingCar.position.set(3.2, 0.14, 21.8);
      cruisingCar.rotation.set(0, -0.35, 0);
    } else if (state.carMode === 'garage_parked') {
      cruisingCar.position.set(16.0, -3.78, -22.2);
      cruisingCar.rotation.set(0, Math.PI, 0);
    } else if (state.carMode === 'cruise') {
      const cu = (t * 0.042) % 1.0;
      const cPos = cruiseCurve.getPointAt(cu);
      const cNext = cruiseCurve.getPointAt((cu + 0.005) % 1.0);
      cruisingCar.position.copy(cPos);
      cruisingCar.lookAt(cNext);
    }
  }

  updateWeatherAndTime(dt);
  syncSkyDomeToCamera(camera.position, t);
  updateStaff(dt, t);
  updateYuanyuan(dt, t);
  updateStaffInteraction();
  updateWorldInteractables(t);
  updateImmersionHud(dt);
  updateSpatialAudio(dt);
  renderMainScene();
  updateLabels();

  // Rolling FPS & GPU draw-call telemetry + gentle adaptive DPR
  fpsFrames++;
  fpsAccum += dt;
  if (fpsAccum >= 0.45) {
    const fps = fpsFrames / fpsAccum;
    const calls = renderer.info.render.calls;
    const triangles = renderer.info.render.triangles;
    window.__ESTATE_PERF__.fps = Math.round(fps);
    window.__ESTATE_PERF__.calls = calls;
    window.__ESTATE_PERF__.triangles = triangles;
    updateFpPerfBadge(fps, calls);
    updateAdaptiveDpr(fps);
    fpsFrames = 0;
    fpsAccum = 0;
  }
}

animate();
