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
  camera,
  renderer,
  gpuInfo,
  initRenderer,
  warmupSceneShaders,
  getHlodDistance,
  requestShadowUpdate,
  updateAdaptiveDpr,
  renderMainScene,
  initResizeHandler,
} from './core/scene.js';
import { initEnvironment, syncSkyDomeToCamera } from './core/environment.js';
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
  boulevardTraffic,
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
import {
  buildInteriorDetails,
  interiorGroups,
  setInteriorDetailsVisible,
  banquetGalaGroup,
  updateTeaSteam,
} from './world/interiorDetails.js';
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
import { initHud } from './ui/hud.js';
import { initStaffPanel } from './ui/staffPanel.js';
import { initImmersionHud, updateImmersionHud, showToastBanner } from './ui/immersionHud.js';

// Render Lucide icons immediately so the UI shell is crisp while 3D streams in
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

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

function setBootProgress(pct, phaseText, backendBadge) {
  const bar = document.getElementById('boot-bar');
  const pctEl = document.getElementById('boot-pct');
  const phaseEl = document.getElementById('boot-phase');
  const badgeEl = document.getElementById('boot-backend-badge');
  if (bar) bar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
  if (pctEl) pctEl.textContent = `${Math.round(pct)}%`;
  if (phaseEl && phaseText) phaseEl.textContent = phaseText;
  if (badgeEl && backendBadge) badgeEl.textContent = backendBadge;
}

function hideBootSplash() {
  const splash = document.getElementById('boot-splash');
  if (!splash) return;
  splash.style.opacity = '0';
  splash.style.pointerEvents = 'none';
  setTimeout(() => {
    splash.remove();
  }, 420);
}

// Lazy-load 2D CAD Floorplan module only when requested (keeps initial JS lean)
let _planMod = null;
let _planInitDone = false;
let _hudRef = null;

async function ensurePlanView() {
  if (!_planMod) {
    _planMod = await import('./ui/planView.js');
  }
  if (!_planInitDone && _hudRef) {
    _planMod.initPlanView({ selectFloor: _hudRef.selectFloor });
    _planInitDone = true;
  }
  return _planMod;
}

async function togglePlanModeLazy(enabled) {
  const mod = await ensurePlanView();
  mod.setPlanMode(enabled);
}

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

// HLOD & First-Person Visibility Culling
const INTERIOR_FLOOR_KEYS = ['1F', '2F', '3F', '4F', '5F'];

function updateOrbitHlodVisibility() {
  const showInteriors =
    orbit.radius <= getHlodDistance() ||
    state.shellCutaway ||
    state.explodeFactor > 0.05 ||
    state.activeFloor !== 'all';
  setInteriorDetailsVisible(showInteriors);
}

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
      const vis = Math.abs(floorBaseY[k] - cy) < 7.8;
      floorGroups[k].visible = vis;
      if (interiorGroups[k]) interiorGroups[k].visible = vis;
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
    for (let i = 2; i < floorOrder.length; i++) {
      const k = floorOrder[i];
      floorGroups[k].visible = false;
      if (interiorGroups[k]) interiorGroups[k].visible = false;
    }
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
    if (interiorGroups['1F']) interiorGroups['1F'].visible = nearStairwell;
    for (let i = 3; i < floorOrder.length; i++) {
      const k = floorOrder[i];
      floorGroups[k].visible = false;
      if (interiorGroups[k]) interiorGroups[k].visible = false;
    }
    return;
  }

  groundGroup.visible = true;
  if (!insideFootprint && fy < 2.8) {
    // Walking outdoors in the courtyard / boulevard: cull distant upper-floor micro-furniture
    rampGroup.visible = true;
    undergroundRoot.visible = nearRamp || Boolean(fpState.driving);
    subGrid.visible = false;
    floorGroups.B2.visible = false;
    floorGroups.B1.visible = nearRamp || Boolean(fpState.driving);
    const nearHouse = Math.hypot(px, pz + 1.5) < 38;
    for (let i = 2; i < floorOrder.length; i++) {
      const k = floorOrder[i];
      floorGroups[k].visible = true;
      if (interiorGroups[k]) interiorGroups[k].visible = nearHouse && k === '1F';
    }
    return;
  }

  let curIdx = 2; // 1F
  if (fy >= 18.0) curIdx = 7;
  else if (fy >= 14.3) curIdx = 6;
  else if (fy >= 10.5) curIdx = 5;
  else if (fy >= 6.7) curIdx = 4;
  else if (fy >= 2.6) curIdx = 3;

  rampGroup.visible = curIdx <= 3;
  const showB1 = curIdx === 2 && (nearStairwell || nearRamp);
  undergroundRoot.visible = showB1;
  subGrid.visible = false;
  floorGroups.B2.visible = false;
  floorGroups.B1.visible = showB1;

  // Enclosed interior optimization: when inside a room away from the central spiral stairwell,
  // only render the active floor's interior furnishings (cuts FP draw calls significantly!)
  const enclosedRoom = insideFootprint && !nearStairwell && curIdx >= 2 && curIdx <= 6;
  for (let i = 2; i < floorOrder.length; i++) {
    const k = floorOrder[i];
    if (enclosedRoom) {
      floorGroups[k].visible = i === curIdx;
      if (interiorGroups[k]) interiorGroups[k].visible = i === curIdx;
    } else {
      const vis = Math.abs(i - curIdx) <= 1;
      floorGroups[k].visible = vis;
      if (interiorGroups[k]) interiorGroups[k].visible = i === curIdx || (nearStairwell && vis);
    }
  }
}

async function boot() {
  // Stage 1: GPU Backend Negotiation (WebGPU -> WebGL2 fallback)
  setBootProgress(14, '正在协商 GPU 渲染管线 (WebGPU / WebGL2)...');
  await nextFrame();
  await initRenderer();
  setBootProgress(
    32,
    '正在构建物理天空球与 IBL 环境光照...',
    `${gpuInfo.backend} · ${gpuInfo.renderer.slice(0, 34)}`
  );
  await nextFrame();

  // Stage 2: Sky & Environment IBL
  await initEnvironment();
  setBootProgress(52, '正在装配建筑室内家具、车库舰队与物理碰撞网格...');
  await nextFrame();

  // Stage 3: Build interior furniture & spatial 2D OBB/Circle/Stair/Ramp colliders BEFORE VBO merge
  buildInteriorDetails();
  buildStaticColliders([groundGroup, rampGroup, undergroundRoot, buildingRoot]);
  setBootProgress(72, '正在执行 GPU 静态几何合批与 HLOD 分层优化...');
  await nextFrame();

  // Stage 4: HLOD-aware GPU Static Geometry Batching
  // Keep each floor's interiorGroup outside the shell batch so HLOD can toggle interiors cleanly
  const interiorSet = Object.values(interiorGroups);
  const batchExclude = new Set([...exteriorShellMeshes, ...interiorSet]);
  const batchSummary = { originalMeshes: 0, batchedMeshes: 0 };

  [groundGroup, rampGroup, ...floorOrder.map((k) => floorGroups[k])].forEach((grp) => {
    const res = batchStaticGroup(grp, batchExclude);
    batchSummary.originalMeshes += res.originalMeshCount;
    batchSummary.batchedMeshes += res.mergedMeshCount;
  });
  for (let i = 0; i < interiorSet.length; i++) {
    const iGrp = interiorSet[i];
    if (!iGrp) continue;
    const res = batchStaticGroup(iGrp, new Set(exteriorShellMeshes));
    batchSummary.originalMeshes += res.originalMeshCount;
    batchSummary.batchedMeshes += res.mergedMeshCount;
  }
  [turntableGroup, banquetGalaGroup, cruisingCar, ...boulevardTraffic.map((b) => b.mesh)].forEach((dynGrp) => {
    if (!dynGrp) return;
    const res = batchRigidDynamicGroup(dynGrp);
    batchSummary.originalMeshes += res.originalMeshCount;
    batchSummary.batchedMeshes += res.mergedMeshCount;
  });
  requestShadowUpdate();

  setBootProgress(88, '正在初始化庄园管家、交互系统与着色器预热...');
  await nextFrame();

  // Stage 5: Controllers, HUD, Weather, Audio & Async Shader Warmup
  initWeather();
  initLabels();
  const hud = initHud({
    onFpTeleport: teleportFpToFloor,
    onRenderPlanView: (floorKey) => {
      if (_planMod) _planMod.renderPlanView(floorKey);
    },
  });
  _hudRef = hud;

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

  document.getElementById('btn-toggle-plan')?.addEventListener('click', () => {
    togglePlanModeLazy(!planState.active);
  });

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
      if (
        fpState.pointerLocked &&
        (getWorldInteractionTarget() ||
          document.getElementById('fp-interact-prompt')?.classList.contains('hidden') === false)
      ) {
        triggerPrimaryInteraction();
      }
    },
  });
  initFirstPersonControls({
    selectFloor: hud.selectFloor,
    syncFloorUi: hud.syncFloorUi,
    setExplode: hud.setExplode,
    setShellCutaway: hud.setShellCutaway,
    setGroundTransparency: hud.setGroundTransparency,
    setPlanMode: (enabled) => {
      togglePlanModeLazy(enabled);
    },
    updateAutoRotateBtn: hud.updateAutoRotateBtn,
    toggleStaffPanel: hud.toggleStaffPanel,
  });
  initResizeHandler();

  // Global keyboard shortcuts & double-click floor refocus
  window.addEventListener('keydown', (e) => {
    if (
      e.target &&
      (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')
    ) {
      return;
    }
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
      togglePlanModeLazy(!planState.active);
    }
  });

  container.addEventListener('dblclick', () => {
    if (!fpState.active) hud.selectFloor(state.activeFloor);
  });

  syncGroundTransparency();
  updateCameraImmediate();
  updateOrbitHlodVisibility();
  updateDynamicInteriorLights(false, 0, 0, 0, state.lighting, false);

  await warmupSceneShaders();

  window.__ESTATE_PERF__ = {
    gpu: gpuInfo,
    batchSummary,
    colliders: getObstacleCount(),
    fps: 0,
    calls: 0,
    triangles: 0,
  };

  setBootProgress(100, '庄园已就绪');
  hideBootSplash();

  // Main animation loop
  const clock = new THREE.Clock();
  let fpsFrames = 0;
  let fpsAccum = 0;
  let wasPlanActive = false;
  let wasFpActive = false;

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
      updateDynamicInteriorLights(
        true,
        fpState.pos.x,
        fpState.feetY,
        fpState.pos.z,
        state.lighting,
        undergroundRoot.visible
      );
      focusShadowFrustum(fpState.pos.x, fpState.pos.z, 30);
      wasFpActive = true;
    } else {
      if (wasFpActive) {
        wasFpActive = false;
        groundGroup.visible = true;
        rampGroup.visible = true;
        focusShadowFrustum(0, 0, 82, true);
      }
      updateElevator(dt);
      if (orbit.autoRotate && !orbit.isDragging) orbit.goalTheta += dt * 0.18;
      orbit.theta += (orbit.goalTheta - orbit.theta) * damp;
      orbit.phi += (orbit.goalPhi - orbit.phi) * damp;
      orbit.radius += (orbit.goalRadius - orbit.radius) * damp;
      orbit.target.lerp(orbit.goalTarget, damp);
      updateCameraImmediate();
      updateOrbitHlodVisibility();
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

    // Orbit-mode underground visibility culling + dynamic PointLight culling
    if (!fpState.active) {
      const needUnderground =
        state.activeFloor === 'B1' ||
        state.activeFloor === 'B2' ||
        state.groundTransparency > 0.02 ||
        state.explodeFactor > 0.02;
      undergroundRoot.visible = needUnderground;
      subGrid.visible = needUnderground;
      updateDynamicInteriorLights(false, 0, 0, 0, state.lighting, needUnderground);
    }

    if (undergroundRoot.visible && floorGroups.B1.visible) {
      turntableGroup.rotation.y = t * 0.25;
    }

    // Animate Koi Fish, Pool Water Ripples, Firepit Glow & South Boulevard Ambient Traffic
    updateWaterRipples(t);
    if (state.koiFeedingTimer > 0) state.koiFeedingTimer = Math.max(0, state.koiFeedingTimer - dt);
    if (groundGroup.visible) {
      const feeding = state.koiFeedingTimer > 0;
      for (let i = 0; i < koiFish.length; i++) {
        const kf = koiFish[i];
        const a = t * (feeding ? kf.speed * 2.1 : kf.speed) + kf.phase;
        const targetCx = feeding ? 20.6 : kf.cx;
        const targetCz = feeding ? -31.2 : kf.cz;
        const targetRx = feeding ? 1.4 + (i % 3) * 0.45 : kf.rx;
        const targetRz = feeding ? 1.2 + (i % 2) * 0.45 : kf.rz;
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

      // South Boulevard ambient traffic (subtle Vinewood Hills passing cars)
      for (let i = 0; i < boulevardTraffic.length; i++) {
        const bt = boulevardTraffic[i];
        bt.mesh.position.x += bt.speed * bt.dir * dt;
        if (bt.dir > 0 && bt.mesh.position.x > 210) bt.mesh.position.x = -210;
        else if (bt.dir < 0 && bt.mesh.position.x < -210) bt.mesh.position.x = 210;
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

    // Rolling FPS & GPU draw-call telemetry + closed-loop 55-60 FPS adaptive DPR
    fpsFrames++;
    fpsAccum += dt;
    if (fpsAccum >= 0.45) {
      const fps = fpsFrames / fpsAccum;
      const calls = renderer?.info?.render?.calls ?? 0;
      const triangles = renderer?.info?.render?.triangles ?? 0;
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
}

boot().catch((err) => {
  console.error('[Estate Boot Error]', err);
  setBootProgress(100, `初始化失败: ${err?.message || err}`);
});
