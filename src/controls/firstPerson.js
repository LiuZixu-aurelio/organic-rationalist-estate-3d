import * as THREE from 'three';
import {
  camera,
  gpuInfo,
  getQualityProfile,
  applyRenderQuality,
  requestShadowUpdate,
} from '../core/scene.js';
import { state, planState, fpState } from '../core/state.js';
import {
  sampleGroundHeight,
  movePlayerWithCollision,
} from '../core/collision.js';
import {
  floorGroups,
  floorBaseY,
  floorOrder,
} from '../world/buildingHelpers.js';
import { constrainPlayerForElevator } from '../world/elevator.js';
import { updateDriving, exitVehicle } from './driving.js';
import { exitSeat } from '../world/interactables.js';
import { ensureAudioReady, detectSurfaceMaterial, playFootstep } from '../core/audio.js';
import { orbit, exitFpPointerLock } from './orbitControls.js';

let _hooks = {
  selectFloor: () => {},
  syncFloorUi: () => {},
  setExplode: () => {},
  setShellCutaway: () => {},
  setGroundTransparency: () => {},
  setPlanMode: () => {},
  updateAutoRotateBtn: () => {},
  toggleStaffPanel: () => {},
};

const fpHud = typeof document !== 'undefined' ? document.getElementById('fp-hud') : null;
const fpCrosshair = typeof document !== 'undefined' ? document.getElementById('fp-crosshair') : null;
const btnToggleFp = typeof document !== 'undefined' ? document.getElementById('btn-toggle-fp') : null;
const lblFpMode = typeof document !== 'undefined' ? document.getElementById('lbl-fp-mode') : null;
const btnFpQuality = typeof document !== 'undefined' ? document.getElementById('btn-fp-quality') : null;
const btnFpStaff = typeof document !== 'undefined' ? document.getElementById('btn-fp-staff') : null;
const fpPerfBadge = typeof document !== 'undefined' ? document.getElementById('fp-perf-badge') : null;

const QUALITY_ORDER = ['balanced', 'performance', 'high', 'cinematic'];
const QUALITY_LABELS = {
  balanced: '画质:均衡',
  performance: '画质:极速60',
  high: '画质:高清',
  cinematic: '画质:GTA电影',
};

// Reusable scratch vectors & physics state (zero per-frame GC allocations)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _phys = { x: 3.5, z: 22.0, feetY: 0.0, velY: 0.0 };
let _targetEyeHeight = 1.66;
let _currentFov = 60;

export function toggleFpCrouch() {
  _targetEyeHeight = _targetEyeHeight < 1.4 ? 1.66 : 1.18;
}

// Spawn positions facing the Grand Entrance, Mullioned Glass Curtain Walls, Helical Stairs & Elevator
export const FP_SPAWNS = {
  all:  { x: 3.5,  z: 22.0, yaw: 0.18,  pitch: 0.04,  probeY: 0.4 },
  '1F': { x: 0.0,  z: 4.8,  yaw: 0.08,  pitch: -0.02, probeY: floorBaseY['1F'] + 0.8 },
  '2F': { x: 0.0,  z: 4.2,  yaw: 0.05,  pitch: -0.03, probeY: floorBaseY['2F'] + 0.8 },
  '3F': { x: 0.0,  z: 3.6,  yaw: -0.22, pitch: -0.03, probeY: floorBaseY['3F'] + 0.8 },
  '4F': { x: 0.0,  z: 3.2,  yaw: 0.05,  pitch: -0.02, probeY: floorBaseY['4F'] + 0.8 },
  '5F': { x: -2.2, z: 3.0,  yaw: -0.45, pitch: -0.02, probeY: floorBaseY['5F'] + 0.8 },
  roof: { x: 0.0,  z: 3.4,  yaw: -0.75, pitch: -0.04, probeY: floorBaseY.roof + 0.8 },
  B1:   { x: 0.0,  z: 4.0,  yaw: 0.25,  pitch: -0.02, probeY: floorBaseY.B1 + 0.8 },
  B2:   { x: 0.0,  z: 3.4,  yaw: 0.05,  pitch: -0.02, probeY: floorBaseY.B2 + 0.8 },
};

function ensureFullBuildingForWalkthrough() {
  _hooks.setExplode(0);
  state.explodeFactor = 0;
  state.goalExplode = 0;
  for (let i = 0; i < floorOrder.length; i++) {
    const k = floorOrder[i];
    floorGroups[k].visible = true;
    floorGroups[k].position.y = floorBaseY[k];
  }
  _hooks.setShellCutaway(false);
  _hooks.setGroundTransparency(0);
  state.groundTransparency = 0;
  state.goalGroundTrans = 0;
}

function detectFloorFromPosition(x, feetY, z) {
  if (feetY < -6.1) return 'B2';
  if (feetY < -1.8) return 'B1';
  if (feetY < 2.6) {
    const insideHouse = Math.abs(x) < 19.3 && z > -13.4 && z < 10.4;
    return insideHouse ? '1F' : 'all';
  }
  if (feetY < 6.7) return '2F';
  if (feetY < 10.5) return '3F';
  if (feetY < 14.3) return '4F';
  if (feetY < 18.2) return '5F';
  return 'roof';
}

function syncQualityButton() {
  if (!btnFpQuality) return;
  const q = getQualityProfile();
  btnFpQuality.textContent = QUALITY_LABELS[q] || '画质:均衡';
  btnFpQuality.title = `当前后端: ${gpuInfo.backend} · ${gpuInfo.renderer}${gpuInfo.isSoftware ? '（软件渲染，建议在浏览器设置开启硬件加速）' : ''}`;
}

export function updateFpPerfBadge(fps, drawCalls) {
  if (!fpPerfBadge || !fpState.active) return;
  const modeTag = gpuInfo.backend || (gpuInfo.isSoftware ? 'SoftGL' : 'WebGL2');
  fpPerfBadge.textContent = `${Math.round(fps)} FPS · ${drawCalls}DC · ${modeTag}`;
  fpPerfBadge.classList.toggle('text-emerald-300', fps >= 48);
  fpPerfBadge.classList.toggle('text-amber-300', fps >= 28 && fps < 48);
  fpPerfBadge.classList.toggle('text-rose-300', fps < 28);
}

export function teleportFpToFloor(floorKey) {
  if (fpState.driving) exitVehicle();
  if (fpState.seated) exitSeat();
  ensureFullBuildingForWalkthrough();
  const sp = FP_SPAWNS[floorKey] || FP_SPAWNS.all;
  const groundY = sampleGroundHeight(sp.x, sp.z, sp.probeY, 0.8);

  fpState.feetY = groundY;
  fpState.velY = 0;
  fpState.velX = 0;
  fpState.velZ = 0;
  fpState.inElevator = false;
  _targetEyeHeight = 1.66;
  fpState.eyeHeight = 1.66;
  fpState.eyeOffset = groundY + fpState.eyeHeight;
  fpState.pos.set(sp.x, fpState.eyeOffset, sp.z);
  fpState.yaw = sp.yaw;
  fpState.pitch = sp.pitch;

  _hooks.syncFloorUi(floorKey);
  requestShadowUpdate();
}

export function setFirstPersonMode(enabled) {
  if (!enabled) {
    if (fpState.driving) exitVehicle();
    if (fpState.seated) exitSeat();
    exitFpPointerLock();
  } else if (state.audioEnabled) {
    ensureAudioReady();
  }

  fpState.active = enabled;
  if (btnToggleFp) btnToggleFp.classList.toggle('active-mode', enabled);
  if (lblFpMode) lblFpMode.textContent = enabled ? '退出漫游' : '第一视角';
  if (fpHud) fpHud.classList.toggle('hidden-fp', !enabled);
  if (fpCrosshair) fpCrosshair.classList.toggle('hidden-fp', !enabled);
  const lockHint = typeof document !== 'undefined' ? document.getElementById('fp-lock-hint') : null;
  if (lockHint) lockHint.classList.toggle('hidden', !enabled || fpState.pointerLocked);

  _currentFov = enabled ? 60 : 42;
  camera.fov = _currentFov;
  camera.near = enabled ? 0.16 : 0.3;
  camera.far = enabled ? 340 : 620;
  camera.updateProjectionMatrix();

  applyRenderQuality({ isFirstPerson: enabled });
  syncQualityButton();

  if (enabled) {
    if (typeof planState !== 'undefined' && planState.active) _hooks.setPlanMode(false);
    orbit.autoRotate = false;
    _hooks.updateAutoRotateBtn();
    teleportFpToFloor(state.activeFloor);
  } else {
    fpState.isLooking = false;
    fpState.keys = {};
    fpState.velX = 0;
    fpState.velZ = 0;
    _hooks.selectFloor(state.activeFloor);
  }
}

export function initFirstPersonControls(hooks = {}) {
  _hooks = { ..._hooks, ...hooks };
  syncQualityButton();

  if (btnToggleFp) btnToggleFp.addEventListener('click', () => setFirstPersonMode(!fpState.active));
  document.getElementById('btn-fp-exit')?.addEventListener('click', () => setFirstPersonMode(false));
  document.querySelectorAll('.fp-floor-btn').forEach((b) => {
    b.addEventListener('click', () => teleportFpToFloor(b.dataset.fpFloor));
  });

  if (btnFpQuality) {
    btnFpQuality.addEventListener('click', () => {
      const idx = QUALITY_ORDER.indexOf(getQualityProfile());
      const next = QUALITY_ORDER[(idx + 1) % QUALITY_ORDER.length];
      applyRenderQuality({ quality: next, isFirstPerson: fpState.active });
      syncQualityButton();
    });
  }
  if (btnFpStaff) {
    btnFpStaff.addEventListener('click', () => _hooks.toggleStaffPanel());
  }

  window.addEventListener('keyup', (e) => { fpState.keys[e.code] = false; });
  window.addEventListener('blur', () => {
    fpState.keys = {};
    fpState.isLooking = false;
  });
}

export function updateFirstPerson(dt, t) {
  // 1) Vehicle Driving / Chauffeur Passenger Mode takes over locomotion & camera
  if (fpState.driving && updateDriving(dt)) {
    const det = detectFloorFromPosition(fpState.pos.x, fpState.feetY, fpState.pos.z);
    if (det !== state.activeFloor) _hooks.syncFloorUi(det);
    return;
  }

  const k = fpState.keys;
  const sinY = Math.sin(fpState.yaw);
  const cosY = Math.cos(fpState.yaw);
  const cosP = Math.cos(fpState.pitch);

  const hasMoveInput =
    k.KeyW || k.ArrowUp || k.KeyS || k.ArrowDown ||
    k.KeyA || k.ArrowLeft || k.KeyD || k.ArrowRight ||
    Math.abs(fpState.touchMoveX) > 0.1 || Math.abs(fpState.touchMoveZ) > 0.1;

  // 2) Seated Relax Mode: free 360° head-look, pressing any movement key smoothly stands up!
  if (fpState.seated) {
    if (hasMoveInput) {
      exitSeat();
    } else {
      const s = fpState.seated;
      const targetY = s.y + 1.12;
      fpState.pos.x += (s.x - fpState.pos.x) * Math.min(1, 8 * dt);
      fpState.pos.y += (targetY - fpState.pos.y) * Math.min(1, 8 * dt);
      fpState.pos.z += (s.z - fpState.pos.z) * Math.min(1, 8 * dt);
      camera.position.copy(fpState.pos);
      _lookTarget.set(
        fpState.pos.x - sinY * cosP,
        fpState.pos.y + Math.sin(fpState.pitch),
        fpState.pos.z - cosY * cosP
      );
      camera.lookAt(_lookTarget);
      return;
    }
  }

  _forward.set(-sinY, 0, -cosY);
  _right.set(cosY, 0, -sinY);
  _move.set(0, 0, 0);

  if (k.KeyW || k.ArrowUp) _move.add(_forward);
  if (k.KeyS || k.ArrowDown) _move.sub(_forward);
  if (k.KeyD || k.ArrowRight) _move.add(_right);
  if (k.KeyA || k.ArrowLeft) _move.sub(_right);
  if (Math.abs(fpState.touchMoveZ) > 0.05) _move.addScaledVector(_forward, fpState.touchMoveZ);
  if (Math.abs(fpState.touchMoveX) > 0.05) _move.addScaledVector(_right, fpState.touchMoveX);

  // Smooth crouch (C toggle or hold Q); E is reserved for unified interaction
  const goalEye = k.KeyQ ? 1.16 : _targetEyeHeight;
  fpState.eyeHeight += (goalEye - fpState.eyeHeight) * Math.min(1, 9 * dt);

  const isSprint = Boolean((k.ShiftLeft || k.ShiftRight) && _move.lengthSq() > 0.01);
  const maxSpeed = isSprint ? 9.6 : 5.1;

  // Natural acceleration / deceleration inertia
  let goalVx = 0;
  let goalVz = 0;
  if (_move.lengthSq() > 0.0001) {
    _move.normalize();
    goalVx = _move.x * maxSpeed;
    goalVz = _move.z * maxSpeed;
  }
  const accelRate = _move.lengthSq() > 0.0001 ? 12.5 : 14.0;
  const blend = 1 - Math.exp(-accelRate * dt);
  fpState.velX += (goalVx - fpState.velX) * blend;
  fpState.velZ += (goalVz - fpState.velZ) * blend;

  const dx = fpState.velX * dt;
  const dz = fpState.velZ * dt;

  _phys.x = fpState.pos.x;
  _phys.z = fpState.pos.z;
  _phys.feetY = fpState.feetY;
  _phys.velY = fpState.velY;

  movePlayerWithCollision(_phys, dx, dz, dt);
  constrainPlayerForElevator(_phys);

  const movedDist = Math.hypot(_phys.x - fpState.pos.x, _phys.z - fpState.pos.z);
  fpState.pos.x = _phys.x;
  fpState.pos.z = _phys.z;
  fpState.feetY = _phys.feetY;
  fpState.velY = _phys.velY;

  // Subtle sprint FOV breathing (60° -> 64°)
  const goalFov = isSprint && movedDist > 0.01 ? 64 : 60;
  if (Math.abs(goalFov - _currentFov) > 0.05) {
    _currentFov += (goalFov - _currentFov) * Math.min(1, 6 * dt);
    camera.fov = _currentFov;
    camera.updateProjectionMatrix();
  }

  // Realistic stride bob & material-aware Web Audio footsteps!
  const isActuallyWalking = movedDist > 0.003 && !fpState.inElevator;
  if (isActuallyWalking) {
    fpState.stepAccum += movedDist;
    const strideLen = isSprint ? 2.15 : 1.75;
    if (fpState.stepAccum >= strideLen) {
      fpState.stepAccum = 0;
      const surface = detectSurfaceMaterial(fpState.pos.x, fpState.feetY, fpState.pos.z);
      playFootstep(surface, isSprint);
    }
  } else {
    fpState.stepAccum = Math.min(fpState.stepAccum, 0.9);
  }

  const bobFreq = isSprint ? 12.2 : 9.4;
  const bobAmp = isActuallyWalking ? (isSprint ? 0.044 : 0.032) : 0;
  const bob = Math.sin(t * bobFreq) * bobAmp;
  fpState.eyeOffset = fpState.feetY + fpState.eyeHeight;
  // Gentle vertical smoothing when stepping up spiral treads
  const targetCamY = fpState.eyeOffset + bob;
  fpState.pos.y += (targetCamY - fpState.pos.y) * Math.min(1, 18 * dt);

  // Sync active floor UI & room inspector automatically
  const detectedFloor = detectFloorFromPosition(fpState.pos.x, fpState.feetY, fpState.pos.z);
  if (detectedFloor !== state.activeFloor && !fpState.inElevator) {
    _hooks.syncFloorUi(detectedFloor);
  }

  camera.position.copy(fpState.pos);
  _lookTarget.set(
    fpState.pos.x - sinY * cosP,
    fpState.pos.y + Math.sin(fpState.pitch),
    fpState.pos.z - cosY * cosP
  );
  camera.lookAt(_lookTarget);
}
