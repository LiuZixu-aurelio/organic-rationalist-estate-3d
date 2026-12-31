import * as THREE from 'three';
import { scene, gpuInfo, requestShadowUpdate } from './scene.js';
import { applyEnvironmentMap } from './environment.js';

// =========================================================================
// 4. OPTIMIZED LIGHTING RIG + DYNAMIC SHADOW FRUSTUM + POOLED POINT LIGHTS
// =========================================================================
applyEnvironmentMap('day');

export const hemiLight = new THREE.HemisphereLight(0xedf5ff, 0x5c5b50, 0.56);
scene.add(hemiLight);

export const sunLight = new THREE.DirectionalLight(0xfff4e0, 1.28);
sunLight.position.set(68, 96, 58);
sunLight.castShadow = true;
const shadowRes = gpuInfo.isSoftware ? 1024 : 2048;
sunLight.shadow.mapSize.width = shadowRes;
sunLight.shadow.mapSize.height = shadowRes;
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 310;
const defaultSd = 82;
sunLight.shadow.camera.left = -defaultSd;
sunLight.shadow.camera.right = defaultSd;
sunLight.shadow.camera.top = defaultSd;
sunLight.shadow.camera.bottom = -defaultSd;
sunLight.shadow.bias = -0.00045;
sunLight.shadow.normalBias = 0.025;
scene.add(sunLight);
scene.add(sunLight.target);

export const fillLight = new THREE.DirectionalLight(0x9bc4ec, 0.30);
fillLight.position.set(-60, 48, -45);
scene.add(fillLight);

// Keep total active PointLights minimal (4 max) so fragment shaders stay lean & fast!
export const nightPointLights = [];
export function addAccentLight(x, y, z, color, intensity, distance) {
  const pl = new THREE.PointLight(color, intensity, distance, 1.6);
  pl.position.set(x, y, z);
  scene.add(pl);
  nightPointLights.push({ light: pl, base: intensity });
  return pl;
}

// 1) Dynamic architectural interior fill light (tracks current floor in first-person walkthrough!)
export const playerFillLight = addAccentLight(0, 3.2, -1.5, 0xffe0b2, 0.50, 34);
// 2) Upper atrium warm glow (3F–5F stairwell)
addAccentLight(0, 13.5, -1.5, 0xffd29b, 0.38, 42);
// 3) Underground garage & B2 ambience light (repositioned to B1 or B2 automatically)
export const undergroundFillLight = addAccentLight(0, -1.4, 0, 0xffe6bd, 1.10, 88);
// 4) Courtyard pool / Chinese pavilion night accent
addAccentLight(26, 2.6, 2, 0x67d8ff, 0.35, 44);

// Shadow frustum tracking: tighten sun shadow box around player in first-person on GPU for 3x sharper shadows
const _sunBaseOffset = new THREE.Vector3(68, 96, 58);
let _lastShadowCx = 0;
let _lastShadowCz = 0;
let _lastShadowHalf = defaultSd;

export function setSunDirectionOffset(x, y, z) {
  _sunBaseOffset.set(x, y, z);
  sunLight.position.set(
    sunLight.target.position.x + x,
    sunLight.target.position.y + y,
    sunLight.target.position.z + z
  );
  requestShadowUpdate();
}

export function focusShadowFrustum(cx = 0, cz = 0, halfSize = defaultSd, force = false) {
  if (gpuInfo.isSoftware) return;
  const moved = Math.hypot(cx - _lastShadowCx, cz - _lastShadowCz);
  const resized = Math.abs(halfSize - _lastShadowHalf) > 2;
  if (!force && moved < 9.5 && !resized) return;

  _lastShadowCx = cx;
  _lastShadowCz = cz;
  _lastShadowHalf = halfSize;

  sunLight.target.position.set(cx, 0, cz);
  sunLight.position.set(cx + _sunBaseOffset.x, _sunBaseOffset.y, cz + _sunBaseOffset.z);
  sunLight.shadow.camera.left = -halfSize;
  sunLight.shadow.camera.right = halfSize;
  sunLight.shadow.camera.top = halfSize;
  sunLight.shadow.camera.bottom = -halfSize;
  sunLight.shadow.camera.updateProjectionMatrix();
  requestShadowUpdate();
}

/**
 * Keep the dynamic interior fill light softly illuminating whichever floor/room the player is walking in.
 */
export function updateDynamicInteriorLights(fpActive, px, feetY, pz) {
  if (!fpActive) {
    playerFillLight.position.set(0, 3.2, -1.5);
    undergroundFillLight.position.set(0, -1.4, 0);
    return;
  }
  if (feetY < -5.8) {
    // Player is on B2: drop both fill lights down into B2 for bright, crisp underground facilities
    undergroundFillLight.position.set(px, -4.9, pz);
    playerFillLight.position.set(px * 0.6, -5.2, pz * 0.6);
  } else if (feetY < -1.5) {
    // Player is on B1 garage
    undergroundFillLight.position.set(px, -0.8, pz);
    playerFillLight.position.set(px * 0.5, -1.1, pz * 0.5);
  } else {
    // Above ground: gentle warm ceiling bounce light follows player softly
    const clampedX = Math.max(-18.5, Math.min(18.5, px));
    const clampedZ = Math.max(-12.5, Math.min(10.0, pz));
    playerFillLight.position.set(clampedX, feetY + 2.75, clampedZ);
  }
}
