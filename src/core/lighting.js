import * as THREE from 'three';
import { scene } from './scene.js';
import { applyEnvironmentMap } from './environment.js';

// =========================================================================
// 4. LIGHTING RIG + PROCEDURAL SKY IBL
// =========================================================================
applyEnvironmentMap('day');

export const hemiLight = new THREE.HemisphereLight(0xeef5ff, 0x525c4b, 0.72);
scene.add(hemiLight);

export const sunLight = new THREE.DirectionalLight(0xfff6e8, 1.38);
sunLight.position.set(68, 96, 58);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048; sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 10; sunLight.shadow.camera.far = 300;
const sd = 82;
sunLight.shadow.camera.left = -sd; sunLight.shadow.camera.right = sd;
sunLight.shadow.camera.top = sd; sunLight.shadow.camera.bottom = -sd;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.02;
scene.add(sunLight);

export const fillLight = new THREE.DirectionalLight(0x9ec5e8, 0.34);
fillLight.position.set(-60, 48, -45);
scene.add(fillLight);

export const nightPointLights = [];
export function addAccentLight(x, y, z, color, intensity, distance) {
  const pl = new THREE.PointLight(color, intensity, distance, 1.5);
  pl.position.set(x, y, z); scene.add(pl);
  nightPointLights.push({ light: pl, base: intensity });
  return pl;
}
addAccentLight(0, 3.0, -1.5, 0xffc988, 0.45, 42);
addAccentLight(0, 11.0, -1.5, 0xffcf99, 0.4, 42);
addAccentLight(0, 18.0, -1.5, 0xffd5a6, 0.35, 38);
addAccentLight(0, -1.2, 0, 0xffe4b5, 1.25, 92);
addAccentLight(0, -6.0, 0, 0x7dd3fc, 1.1, 92);
addAccentLight(33, 1.2, 2, 0x38d9ff, 0.4, 34);

