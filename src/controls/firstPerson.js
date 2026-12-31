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
import { orbit } from './orbitControls.js';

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

const fpHud = document.getElementById('fp-hud');
const fpCrosshair = document.getElementById('fp-crosshair');
const btnToggleFp = document.getElementById('btn-toggle-fp');
const lblFpMode = document.getElementById('lbl-fp-mode');
const btnFpQuality = document.getElementById('btn-fp-quality');
const btnFpStaff = document.getElementById('btn-fp-staff');
const fpPerfBadge = document.getElementById('fp-perf-badge');

const QUALITY_ORDER = ['auto', 'performance', 'high'];
const QUALITY_LABELS = { auto: '画质:自动', performance: '画质:极速', high: '画质:高清' };

// Reusable scratch vectors & physics state (zero per-frame GC allocations)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _phys = { x: 3.5, z: 22.0, feetY: 0.0, velY: 0.0 };
let _targetEyeHeight = 1.66;

export function toggleFpCrouch() {
  _targetEyeHeight = _targetEyeHeight < 1.4 ? 1.66 : 1.18;
}

// Spawn positions facing the Grand Entrance, Mullioned Glass Curtain Walls & Central Helical Staircase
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
  btnFpQuality.textContent = QUALITY_LABELS[q] || '画质:自动';
  btnFpQuality.title = `当前渲染器: ${gpuInfo.renderer}${gpuInfo.isSoftware ? '（软件渲染，建议在浏览器设置开启硬件加速）' : ''}`;
}

export function updateFpPerfBadge(fps, drawCalls) {
  if (!fpPerfBadge || !fpState.active) return;
  const modeTag = gpuInfo.isSoftware ? '软渲染' : 'GPU';
  fpPerfBadge.textContent = `${Math.round(fps)} FPS · ${drawCalls}DC · ${modeTag}`;
  fpPerfBadge.classList.toggle('text-emerald-300', fps >= 45);
  fpPerfBadge.classList.toggle('text-amber-300', fps >= 25 && fps < 45);
  fpPerfBadge.classList.toggle('text-rose-300', fps < 25);
}

export function teleportFpToFloor(floorKey) {
  ensureFullBuildingForWalkthrough();
  const sp = FP_SPAWNS[floorKey] || FP_SPAWNS.all;
  const groundY = sampleGroundHeight(sp.x, sp.z, sp.probeY, 0.8);

  fpState.feetY = groundY;
  fpState.velY = 0;
  _targetEyeHeight = 1.66;
  fpState.eyeHeight = 1.66;
  fpState.eyeOffset = groundY + fpState.eyeHeight;
  fpState.pos.set(sp.x, fpState.eyeOffset, sp.z);
  fpState.yaw = sp.yaw;
  fpState.pitch = sp.pitch;

  _hooksSyncFloor(floorKey);
  requestShadowUpdate();
}

function _hooksSyncFloor(floorKey) {
  _hooks.syncFloorUi(floorKey);
}

export function setFirstPersonMode(enabled) {
  fpState.active = enabled;
  btnToggleFp.classList.toggle('active-mode', enabled);
  lblFpMode.textContent = enabled ? '退出漫游' : '第一视角';
  fpHud.classList.toggle('hidden-fp', !enabled);
  fpCrosshair.classList.toggle('hidden-fp', !enabled);

  // Wider natural walkthrough FOV & tighter near/far plane so walls never clip camera near plane
  camera.fov = enabled ? 60 : 42;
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
    _hooks.selectFloor(state.activeFloor);
  }
}

export function initFirstPersonControls(hooks = {}) {
  _hooks = { ..._hooks, ...hooks };
  syncQualityButton();

  btnToggleFp.addEventListener('click', () => setFirstPersonMode(!fpState.active));
  document.getElementById('btn-fp-exit').addEventListener('click', () => setFirstPersonMode(false));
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
  const k = fpState.keys;
  const sinY = Math.sin(fpState.yaw);
  const cosY = Math.cos(fpState.yaw);
  const cosP = Math.cos(fpState.pitch);

  _forward.set(-sinY, 0, -cosY);
  _right.set(cosY, 0, -sinY);
  _move.set(0, 0, 0);

  if (k.KeyW || k.ArrowUp) _move.add(_forward);
  if (k.KeyS || k.ArrowDown) _move.sub(_forward);
  if (k.KeyD || k.ArrowRight) _move.add(_right);
  if (k.KeyA || k.ArrowLeft) _move.sub(_right);

  // Smooth crouch (C toggle or hold Q); E is reserved for NPC interaction
  const goalEye = k.KeyQ ? 1.16 : _targetEyeHeight;
  fpState.eyeHeight += (goalEye - fpState.eyeHeight) * Math.min(1, 9 * dt);

  const speed = (k.ShiftLeft || k.ShiftRight) ? 10.2 : 5.4;
  let moving = false;
  let dx = 0;
  let dz = 0;
  if (_move.lengthSq() > 0) {
    _move.normalize().multiplyScalar(speed * dt);
    dx = _move.x;
    dz = _move.z;
    moving = true;
  }

  _phys.x = fpState.pos.x;
  _phys.z = fpState.pos.z;
  _phys.feetY = fpState.feetY;
  _phys.velY = fpState.velY;

  movePlayerWithCollision(_phys, dx, dz, dt);

  const actualMoved = Math.hypot(_phys.x - fpState.pos.x, _phys.z - fpState.pos.z) > 0.002;
  fpState.pos.x = _phys.x;
  fpState.pos.z = _phys.z;
  fpState.feetY = _phys.feetY;
  fpState.velY = _phys.velY;

  const bob = (moving && actualMoved) ? Math.sin(t * 9.8) * 0.038 : 0;
  fpState.eyeOffset = fpState.feetY + fpState.eyeHeight;
  fpState.pos.y = fpState.eyeOffset + bob;

  // Automatically sync active floor UI & room inspector as player climbs stairs or enters rooms
  const detectedFloor = detectFloorFromPosition(fpState.pos.x, fpState.feetY, fpState.pos.z);
  if (detectedFloor !== state.activeFloor) {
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
