import * as THREE from 'three';
import { container, camera } from '../core/scene.js';
import { fpState } from '../core/state.js';

export const orbit = {
  target: new THREE.Vector3(10, 6, 4),
  goalTarget: new THREE.Vector3(10, 6, 4),
  theta: 0.56,
  goalTheta: 0.56,
  phi: 1.06,
  goalPhi: 1.06,
  radius: 142,
  goalRadius: 142,
  autoRotate: false,
  isDragging: false,
  dragMode: 'orbit',
  lastX: 0,
  lastY: 0,
  pinchDist: 0,
};

export const CAM_PRESETS = {
  overview: { target: [10, 6, 4], theta: 0.56, phi: 1.06, radius: 142, floor: 'all', ground: 0, explode: 0 },
  garden:   { target: [-10, 2, -26], theta: -2.45, phi: 0.96, radius: 74, floor: 'all', ground: 0, explode: 0 },
  gate:     { target: [-2, 2, 36], theta: 0.22, phi: 1.02, radius: 66, floor: 'all', ground: 35, explode: 0 },
  front:    { target: [2, 9.5, 0], theta: 0.14, phi: 1.28, radius: 76, floor: 'all', ground: 0, explode: 0 },
  interior: { target: [2, 1.5, -1.5], theta: 0.25, phi: 0.58, radius: 54, floor: '1F', ground: 0, explode: 0 },
  garage:   { target: [6, -2.0, 0], theta: -0.35, phi: 0.72, radius: 126, floor: 'B1', ground: 92, explode: 0 },
  pool:     { target: [26, 4.0, 4], theta: 1.2, phi: 1.12, radius: 68, floor: 'all', ground: 0, explode: 0 },
  top:      { target: [0, 0, 0], theta: 0.0, phi: 0.14, radius: 152, floor: 'all', ground: 0, explode: 0 }
};

export function updateCameraImmediate() {
  const sinPhi = Math.sin(orbit.phi);
  camera.position.set(
    orbit.target.x + orbit.radius * sinPhi * Math.sin(orbit.theta),
    orbit.target.y + orbit.radius * Math.cos(orbit.phi),
    orbit.target.z + orbit.radius * sinPhi * Math.cos(orbit.theta)
  );
  camera.lookAt(orbit.target);
}

export function initOrbitControls({ onAutoRotateChange } = {}) {
  updateCameraImmediate();

  container.addEventListener('pointerdown', (e) => {
    if (fpState.active) {
      fpState.isLooking = true;
      fpState.lastX = e.clientX;
      fpState.lastY = e.clientY;
      return;
    }
    orbit.isDragging = true;
    orbit.autoRotate = false;
    if (onAutoRotateChange) onAutoRotateChange();
    orbit.dragMode = (e.button === 2 || e.shiftKey) ? 'pan' : 'orbit';
    orbit.lastX = e.clientX;
    orbit.lastY = e.clientY;
  });

  window.addEventListener('pointermove', (e) => {
    if (fpState.active) {
      if (!fpState.isLooking) return;
      const dx = e.clientX - fpState.lastX;
      const dy = e.clientY - fpState.lastY;
      fpState.lastX = e.clientX;
      fpState.lastY = e.clientY;
      fpState.yaw -= dx * 0.0045;
      fpState.pitch = Math.max(-0.85, Math.min(0.85, fpState.pitch - dy * 0.0042));
      return;
    }
    if (!orbit.isDragging) return;
    const dx = e.clientX - orbit.lastX;
    const dy = e.clientY - orbit.lastY;
    orbit.lastX = e.clientX;
    orbit.lastY = e.clientY;
    if (orbit.dragMode === 'orbit') {
      orbit.goalTheta -= dx * 0.0065;
      orbit.goalPhi = Math.max(0.12, Math.min(Math.PI / 2 + 0.28, orbit.goalPhi - dy * 0.0055));
    } else {
      const panScale = orbit.radius * 0.0014;
      const right = new THREE.Vector3();
      const up = new THREE.Vector3();
      camera.matrix.extractBasis(right, up, new THREE.Vector3());
      orbit.goalTarget.addScaledVector(right, -dx * panScale);
      orbit.goalTarget.addScaledVector(up, dy * panScale);
    }
  });

  window.addEventListener('pointerup', () => {
    orbit.isDragging = false;
    fpState.isLooking = false;
  });

  container.addEventListener('contextmenu', (e) => e.preventDefault());

  container.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (fpState.active) return;
    orbit.goalRadius = Math.max(22, Math.min(250, orbit.goalRadius * (1 + e.deltaY * 0.001)));
  }, { passive: false });

  container.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      orbit.isDragging = false;
      orbit.pinchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  }, { passive: true });

  container.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      if (orbit.pinchDist > 0) {
        orbit.goalRadius = Math.max(22, Math.min(250, orbit.goalRadius * (orbit.pinchDist / dist)));
      }
      orbit.pinchDist = dist;
    }
  }, { passive: true });
}
