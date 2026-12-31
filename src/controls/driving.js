import * as THREE from 'three';
import { scene, camera } from '../core/scene.js';
import { state, fpState } from '../core/state.js';
import { sampleGroundHeight } from '../core/collision.js';
import { cruisingCar, cruiseCurve } from '../world/basement.js';
import { playDoorSlide } from '../core/audio.js';

let _driveHudEl = null;
let _driveSpeedEl = null;
let _driveGearEl = null;
let _driveModeEl = null;
let _headlight = null;
let _passengerU = 0.08;

function ensureHeadlight() {
  if (_headlight) return _headlight;
  _headlight = new THREE.PointLight(0xeef6ff, 0, 26, 1.5);
  _headlight.visible = false;
  scene.add(_headlight);
  return _headlight;
}

export function initDriving() {
  if (typeof document !== 'undefined') {
    _driveHudEl = document.getElementById('fp-drive-hud');
    _driveSpeedEl = document.getElementById('fp-drive-speed');
    _driveGearEl = document.getElementById('fp-drive-gear');
    _driveModeEl = document.getElementById('fp-drive-mode');
  }
}

export function enterVehicle(mode = 'driver') {
  if (!fpState.active || fpState.driving) return;
  if (fpState.seated) fpState.seated = null;

  const carPos = cruisingCar.position;
  // Derive car heading from current orientation
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(cruisingCar.quaternion);
  const heading = Math.atan2(fwd.x, fwd.z);

  fpState.driving = {
    mode,
    speed: 0,
    steer: 0,
    x: carPos.x,
    y: carPos.y,
    z: carPos.z,
    heading,
    returnX: fpState.pos.x,
    returnZ: fpState.pos.z,
    returnFeetY: fpState.feetY,
  };

  if (mode === 'driver') {
    state.carMode = 'player_driven';
  } else {
    state.carMode = 'cruise';
    // Snap passenger curve progress near car's current position
    let bestU = 0.08;
    let bestD = Infinity;
    for (let i = 0; i < 60; i++) {
      const u = i / 60;
      const pt = cruiseCurve.getPointAt(u);
      const d = pt.distanceToSquared(carPos);
      if (d < bestD) { bestD = d; bestU = u; }
    }
    _passengerU = bestU;
  }

  // Align view forward along car heading
  fpState.yaw = heading + Math.PI;
  fpState.pitch = -0.02;
  playDoorSlide();

  const hl = ensureHeadlight();
  hl.visible = true;
  hl.intensity = 1.6;

  if (_driveHudEl) _driveHudEl.classList.remove('hidden');
}

export function exitVehicle() {
  if (!fpState.driving) return;
  const d = fpState.driving;
  // Step out cleanly to the left side of the car
  const sideX = Math.cos(d.heading) * 2.25;
  const sideZ = -Math.sin(d.heading) * 2.25;
  const exitX = Math.max(-44, Math.min(44, cruisingCar.position.x + sideX));
  const exitZ = Math.max(-44, Math.min(44, cruisingCar.position.z + sideZ));
  const groundY = sampleGroundHeight(exitX, exitZ, cruisingCar.position.y + 0.8, 1.0);

  fpState.driving = null;
  fpState.feetY = groundY;
  fpState.velY = 0;
  fpState.pos.set(exitX, groundY + fpState.eyeHeight, exitZ);
  playDoorSlide();

  if (_headlight) {
    _headlight.visible = false;
    _headlight.intensity = 0;
  }
  if (_driveHudEl) _driveHudEl.classList.add('hidden');
}

function isValidCarPosition(nx, nz, curY) {
  // Keep inside estate outer bounds (allow driveway approach up to South Gatehouse z = 55)
  if (Math.abs(nx) > 43.2 || nz < -44.0 || nz > (curY > -1.0 ? 55.0 : 44.0)) return false;
  if (curY > -1.0) {
    // Outdoors: prevent driving into main 5-story villa footprint or south gatehouse wall
    const insideVilla = Math.abs(nx) < 21.8 && nz > -15.8 && nz < 13.0;
    if (insideVilla) return false;
    // Allow smoothly entering the sunken garage ramp corridor (x ∈ [-27.8, -21.2], z ∈ [9, 39])
    if (nx > -20.8 && nx < -18.0 && nz > 10.5 && nz < 37.5) return false;
  } else {
    // Underground B1: keep clear of VIP elevator glass lobby & staff dorms
    const inVip = nx > -9.2 && nx < 13.2 && nz > -7.2 && nz < 11.2;
    const inDorm = nx < -35.2 && nz < -10.5;
    if (inVip || inDorm) return false;
  }
  return true;
}

const _camLook = new THREE.Vector3();

export function updateDriving(dt) {
  if (!fpState.active || !fpState.driving) {
    if (_driveHudEl && !_driveHudEl.classList.contains('hidden')) {
      _driveHudEl.classList.add('hidden');
    }
    return false;
  }

  const d = fpState.driving;
  const k = fpState.keys;

  if (d.mode === 'passenger') {
    // Chauffeur Wang smoothly drives along the grand ring road & ramp!
    _passengerU = (_passengerU + dt * 0.036) % 1.0;
    const cPos = cruiseCurve.getPointAt(_passengerU);
    const cNext = cruiseCurve.getPointAt((_passengerU + 0.006) % 1.0);
    cruisingCar.position.copy(cPos);
    cruisingCar.lookAt(cNext);
    d.x = cPos.x;
    d.y = cPos.y;
    d.z = cPos.z;
    d.speed = 9.5;
    const fwd = new THREE.Vector3().subVectors(cNext, cPos).normalize();
    d.heading = Math.atan2(fwd.x, fwd.z);
  } else {
    // Player-controlled smooth supercar physics
    const accelInput = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + (fpState.touchMoveZ || 0);
    const steerInput = (k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0) - (fpState.touchMoveX || 0);

    const maxFwd = (k.ShiftLeft || k.ShiftRight) ? 18.5 : 13.0;
    const maxRev = -6.0;
    if (accelInput > 0.05) {
      d.speed = Math.min(maxFwd, d.speed + 11.5 * accelInput * dt);
    } else if (accelInput < -0.05) {
      d.speed = Math.max(maxRev, d.speed + 14.0 * accelInput * dt);
    } else {
      // Smooth aerodynamic & rolling deceleration
      d.speed *= Math.exp(-3.4 * dt);
      if (Math.abs(d.speed) < 0.05) d.speed = 0;
    }

    const speedFactor = Math.min(1, Math.abs(d.speed) / 3.5);
    const dirSign = d.speed >= -0.05 ? 1 : -1;
    const turnRate = steerInput * 1.65 * speedFactor * dirSign;
    d.heading += turnRate * dt;
    // Gently steer camera yaw along with car turns so driving feels intuitive
    fpState.yaw += turnRate * dt;

    const nx = d.x + Math.sin(d.heading) * d.speed * dt;
    const nz = d.z + Math.cos(d.heading) * d.speed * dt;

    if (isValidCarPosition(nx, nz, d.y)) {
      d.x = nx;
      d.z = nz;
    } else {
      d.speed *= -0.25;
    }

    // Smooth vertical terrain/ramp height following
    const targetY = sampleGroundHeight(d.x, d.z, d.y + 0.65, 0.95);
    const prevY = d.y;
    d.y += (targetY - d.y) * Math.min(1, 14 * dt);

    // Subtle pitch along ramp incline
    const aheadX = d.x + Math.sin(d.heading) * 1.6;
    const aheadZ = d.z + Math.cos(d.heading) * 1.6;
    const aheadY = sampleGroundHeight(aheadX, aheadZ, d.y + 0.65, 0.95);
    const slopePitch = Math.atan2(d.y - aheadY, 1.6);

    cruisingCar.position.set(d.x, d.y + 0.04, d.z);
    cruisingCar.rotation.order = 'YXZ';
    cruisingCar.rotation.set(Math.max(-0.25, Math.min(0.25, slopePitch)), d.heading, 0);
    // Keep track of feetY for visibility culling & spatial audio
    if (Math.abs(prevY - d.y) > 0.001) {
      fpState.feetY = d.y;
    }
  }

  // Position headlight beam ahead of nose
  if (_headlight && _headlight.visible) {
    _headlight.position.set(
      d.x + Math.sin(d.heading) * 3.8,
      d.y + 0.95,
      d.z + Math.cos(d.heading) * 3.8
    );
  }

  // Place first-person camera cleanly inside cockpit (driver front-left or executive rear-right!)
  const fwdOffset = d.mode === 'driver' ? 0.10 : -0.62;
  const sideOffset = d.mode === 'driver' ? 0.36 : -0.34;
  const camX = d.x + Math.sin(d.heading) * fwdOffset + Math.cos(d.heading) * sideOffset;
  const camZ = d.z + Math.cos(d.heading) * fwdOffset - Math.sin(d.heading) * sideOffset;
  const camY = d.y + 1.24;

  fpState.feetY = d.y;
  fpState.pos.set(camX, camY, camZ);
  camera.position.copy(fpState.pos);

  const sinY = Math.sin(fpState.yaw);
  const cosY = Math.cos(fpState.yaw);
  const cosP = Math.cos(fpState.pitch);
  _camLook.set(camX - sinY * cosP, camY + Math.sin(fpState.pitch), camZ - cosY * cosP);
  camera.lookAt(_camLook);

  // Update sleek speedometer HUD
  if (_driveSpeedEl) _driveSpeedEl.textContent = String(Math.round(Math.abs(d.speed) * 3.6));
  if (_driveGearEl) _driveGearEl.textContent = Math.abs(d.speed) < 0.2 ? 'P' : (d.speed > 0 ? 'D' : 'R');
  if (_driveModeEl) _driveModeEl.textContent = d.mode === 'driver' ? '超跑自驾 · WASD 操控 · E 下车' : '老板座专车接驾 · 自由环视 · E/F 下车';

  return true;
}
