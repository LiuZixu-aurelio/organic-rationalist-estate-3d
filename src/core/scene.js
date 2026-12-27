import * as THREE from 'three';
import { detectGpuInfo } from './optimizeScene.js';

// =========================================================================
// 2. THREE.JS SCENE & GPU-OPTIMIZED RENDERER
// =========================================================================
export const container = document.getElementById('canvas-container');
export const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfdbe6);
scene.fog = new THREE.FogExp2(0xcfdbe6, 0.0017);

export const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.3, 620);
export const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  stencil: false,
  depth: true,
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false; // On-demand GPU shadow rendering (huge FPS boost)
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

export const gpuInfo = detectGpuInfo(renderer);

// Quality profiles: 'auto' | 'performance' | 'high'
let currentQuality = gpuInfo.isSoftware ? 'performance' : 'auto';
let currentFpActive = false;

export function getQualityProfile() {
  return currentQuality;
}

export function requestShadowUpdate() {
  if (renderer.shadowMap.enabled) {
    renderer.shadowMap.needsUpdate = true;
  }
}

export function applyRenderQuality({ quality = currentQuality, isFirstPerson = currentFpActive } = {}) {
  currentQuality = quality;
  currentFpActive = isFirstPerson;

  const nativeDpr = window.devicePixelRatio || 1;
  let targetDpr;
  let shadowsOn = true;

  if (quality === 'performance') {
    targetDpr = isFirstPerson ? 0.85 : 1.0;
    shadowsOn = !gpuInfo.isSoftware;
  } else if (quality === 'high') {
    targetDpr = Math.min(nativeDpr, 2);
    shadowsOn = true;
  } else {
    // 'auto': crisp in orbit, lighter fill-rate during first-person walkthrough
    targetDpr = isFirstPerson ? Math.min(nativeDpr, 1.25) : Math.min(nativeDpr, 1.65);
    shadowsOn = true;
  }

  renderer.setPixelRatio(targetDpr);
  if (renderer.shadowMap.enabled !== shadowsOn) {
    renderer.shadowMap.enabled = shadowsOn;
    scene.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => { m.needsUpdate = true; });
        } else {
          obj.material.needsUpdate = true;
        }
      }
    });
  }
  requestShadowUpdate();
}

applyRenderQuality({ quality: currentQuality, isFirstPerson: false });

export function initResizeHandler() {
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    applyRenderQuality();
  });
}
