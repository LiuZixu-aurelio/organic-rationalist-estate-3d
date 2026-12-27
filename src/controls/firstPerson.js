import * as THREE from 'three';
import { camera } from '../core/scene.js';
import { state, planState, fpState } from '../core/state.js';
import { floorBaseY } from '../world/buildingHelpers.js';
import { orbit } from './orbitControls.js';

let _hooks = {
  selectFloor: () => {},
  setGroundTransparency: () => {},
  setPlanMode: () => {},
  updateAutoRotateBtn: () => {},
};

const fpHud = document.getElementById('fp-hud');
const fpCrosshair = document.getElementById('fp-crosshair');
const btnToggleFp = document.getElementById('btn-toggle-fp');
const lblFpMode = document.getElementById('lbl-fp-mode');

export const FP_SPAWNS = {
  all:  { x: 11.0, z: 36.0, yaw: 0.24, pitch: 0.02, y: 1.8 },
  '1F': { x: 0.2,  z: 7.2,  yaw: 0.0,  pitch: -0.02, y: floorBaseY['1F'] + 2.15 },
  '2F': { x: 0.0,  z: 4.5,  yaw: 0.0,  pitch: -0.04, y: floorBaseY['2F'] + 2.15 },
  '3F': { x: 1.5,  z: 1.8,  yaw: -0.55, pitch: -0.03, y: floorBaseY['3F'] + 2.15 },
  '4F': { x: 0.0,  z: 2.2,  yaw: 0.0,  pitch: -0.02, y: floorBaseY['4F'] + 2.15 },
  '5F': { x: -1.5, z: 3.5,  yaw: -1.05, pitch: -0.02, y: floorBaseY['5F'] + 2.15 },
  roof: { x: 7.0,  z: 3.0,  yaw: 0.85, pitch: -0.06, y: floorBaseY.roof + 2.15 },
  B1:   { x: 0.0,  z: 14.0, yaw: 0.62, pitch: -0.02, y: floorBaseY.B1 + 2.15 },
  B2:   { x: 0.0,  z: 0.0,  yaw: -1.57, pitch: -0.02, y: floorBaseY.B2 + 2.15 },
};

export function teleportFpToFloor(floorKey) {
  _hooks.selectFloor(floorKey);
  const sp = FP_SPAWNS[floorKey] || FP_SPAWNS.all;
  fpState.pos.set(sp.x, sp.y, sp.z);
  fpState.yaw = sp.yaw; fpState.pitch = sp.pitch;
  fpState.eyeOffset = sp.y;
  if (floorKey === 'B1' || floorKey === 'B2') _hooks.setGroundTransparency(92);
  else _hooks.setGroundTransparency(0);
  document.querySelectorAll('.fp-floor-btn').forEach(b => {
    b.classList.toggle('bg-amber-400/30', b.dataset.fpFloor === floorKey);
    b.classList.toggle('text-amber-100', b.dataset.fpFloor === floorKey);
  });
}

export function setFirstPersonMode(enabled) {
  fpState.active = enabled;
  btnToggleFp.classList.toggle('active-mode', enabled);
  lblFpMode.textContent = enabled ? '退出漫游' : '第一视角';
  fpHud.classList.toggle('hidden-fp', !enabled);
  fpCrosshair.classList.toggle('hidden-fp', !enabled);
  if (enabled) {
    if (typeof planState !== 'undefined' && planState.active) _hooks.setPlanMode(false);
    orbit.autoRotate = false; _hooks.updateAutoRotateBtn();
    teleportFpToFloor(state.activeFloor);
  } else {
    fpState.isLooking = false;
    fpState.keys = {};
    _hooks.selectFloor(state.activeFloor);
  }
}


export function initFirstPersonControls(hooks = {}) {
  _hooks = { ..._hooks, ...hooks };
  btnToggleFp.addEventListener('click', () => setFirstPersonMode(!fpState.active));
  document.getElementById('btn-fp-exit').addEventListener('click', () => setFirstPersonMode(false));
  document.querySelectorAll('.fp-floor-btn').forEach(b => {
    b.addEventListener('click', () => teleportFpToFloor(b.dataset.fpFloor));
  });

  window.addEventListener('keyup', (e) => { fpState.keys[e.code] = false; });


}

export function updateFirstPerson(dt, t) {
  const k = fpState.keys;
  const forward = new THREE.Vector3(-Math.sin(fpState.yaw), 0, -Math.cos(fpState.yaw));
  const right = new THREE.Vector3(Math.cos(fpState.yaw), 0, -Math.sin(fpState.yaw));
  const move = new THREE.Vector3();
  if (k['KeyW'] || k['ArrowUp']) move.add(forward);
  if (k['KeyS'] || k['ArrowDown']) move.sub(forward);
  if (k['KeyD'] || k['ArrowRight']) move.add(right);
  if (k['KeyA'] || k['ArrowLeft']) move.sub(right);
  if (k['KeyE']) fpState.eyeOffset += 3.5 * dt;
  if (k['KeyQ']) fpState.eyeOffset = Math.max(floorBaseY[state.activeFloor] !== undefined ? floorBaseY[state.activeFloor] + 1.0 : 0.8, fpState.eyeOffset - 3.5 * dt);

  const speed = (k['ShiftLeft'] || k['ShiftRight']) ? 13.5 : 6.2;
  let moving = false;
  if (move.lengthSq() > 0) {
    move.normalize().multiplyScalar(speed * dt);
    fpState.pos.add(move);
    moving = true;
  }
  fpState.pos.x = Math.max(-47, Math.min(47, fpState.pos.x));
  fpState.pos.z = Math.max(-47, Math.min(47, fpState.pos.z));
  const bob = moving ? Math.sin(t * 9.5) * 0.055 : 0;
  fpState.pos.y = fpState.eyeOffset + bob;

  camera.position.copy(fpState.pos);
  const lookDir = new THREE.Vector3(
    -Math.sin(fpState.yaw) * Math.cos(fpState.pitch),
    Math.sin(fpState.pitch),
    -Math.cos(fpState.yaw) * Math.cos(fpState.pitch)
  );
  camera.lookAt(fpState.pos.clone().add(lookDir));
}
