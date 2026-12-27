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

import { container, scene, camera, renderer, initResizeHandler } from './core/scene.js';
import { state, planState, fpState } from './core/state.js';
import {
  groundMaterials,
  subGrid,
  poolWaterMesh,
  fireCore,
  koiFish,
} from './world/courtyard.js';
import { flowAnimItems } from './world/flowLines.js';
import {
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
  initFirstPersonControls,
} from './controls/firstPerson.js';
import { initLabels, updateLabels } from './ui/labels.js';
import { setPlanMode, initPlanView } from './ui/planView.js';
import { initHud } from './ui/hud.js';

// Build fine interior furniture & landscape uplighting
buildInteriorDetails();

// Initialize 3D labels, HUD controls, 2D CAD floorplan view, orbit & first-person controls
initLabels();
const hud = initHud();
initOrbitControls({ onAutoRotateChange: hud.updateAutoRotateBtn });
initPlanView({ selectFloor: hud.selectFloor });
initFirstPersonControls({
  selectFloor: hud.selectFloor,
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

container.addEventListener('dblclick', () => hud.selectFloor(state.activeFloor));

// Main animation loop
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.getElapsedTime();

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

  state.explodeFactor += (state.goalExplode - state.explodeFactor) * damp;
  floorOrder.forEach((k) => {
    floorGroups[k].position.y = floorBaseY[k] + floorExplodeOffset[k] * state.explodeFactor;
  });

  state.groundTransparency += (state.goalGroundTrans - state.groundTransparency) * damp;
  const gOpacity = Math.max(0.06, 1 - state.groundTransparency * 0.94);
  groundMaterials.forEach((m) => {
    m.opacity = gOpacity;
    m.depthWrite = gOpacity > 0.65;
  });
  subGrid.material.opacity = 0.12 + state.groundTransparency * 0.35;

  if (state.showFlows) {
    flowAnimItems.forEach((item) => {
      const u = (item.offset + t * item.speed) % 1.0;
      item.mesh.position.copy(item.curve.getPointAt(u));
    });
  }

  turntableGroup.rotation.y = t * 0.25;

  // Animate Koi Fish swimming gently in North Chinese Pond
  koiFish.forEach((kf) => {
    const a = t * kf.speed + kf.phase;
    const nx = kf.cx + Math.cos(a) * kf.rx;
    const nz = kf.cz + Math.sin(a) * kf.rz;
    kf.mesh.rotation.y = Math.atan2(nx - kf.mesh.position.x, nz - kf.mesh.position.z);
    kf.mesh.position.x = nx;
    kf.mesh.position.z = nz;
  });

  // Animate Cruising Car smoothly driving from Gate -> Sunken Ramp -> B1 68-Bay Ring Road
  const cu = (t * 0.042) % 1.0;
  const cPos = cruiseCurve.getPointAt(cu);
  const cNext = cruiseCurve.getPointAt((cu + 0.005) % 1.0);
  cruisingCar.position.copy(cPos);
  cruisingCar.lookAt(cNext);
  cruisingCar.visible = state.activeFloor === 'all' || state.activeFloor === 'B1';
  poolWaterMesh.position.y = 0.3 + Math.sin(t * 2.0) * 0.015;
  fireCore.scale.setScalar(1 + Math.sin(t * 5.2) * 0.04);

  updateStaff(dt, t);
  renderer.render(scene, camera);
  updateLabels();
}

animate();
