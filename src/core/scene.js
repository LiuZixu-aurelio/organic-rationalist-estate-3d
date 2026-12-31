import * as THREE from 'three';
import { detectGpuInfo } from './optimizeScene.js';
import {
  setPostProcessingEnabled,
  resizePostProcessing,
  renderFrame,
} from './postprocess.js';

// =========================================================================
// 2. THREE.JS SCENE & GPU-OPTIMIZED sRGB FILMIC RENDERER
// =========================================================================
export const container = document.getElementById('canvas-container');
export const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc8d8e8);
scene.fog = new THREE.FogExp2(0xc8d8e8, 0.00145);

export const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.3, 620);
export const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  stencil: false,
  depth: true,
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.physicallyCorrectLights = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false; // On-demand GPU shadow rendering (huge FPS boost)
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
container.appendChild(renderer.domElement);

export const gpuInfo = detectGpuInfo(renderer);
renderer.shadowMap.type = gpuInfo.isSoftware ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

// Quality profiles: 'auto' | 'performance' | 'high'
let currentQuality = gpuInfo.isSoftware ? 'performance' : 'auto';
let currentFpActive = false;
let adaptiveDprScale = 1.0;
let baseTargetDpr = 1.0;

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
  adaptiveDprScale = 1.0;

  const nativeDpr = window.devicePixelRatio || 1;
  let targetDpr;
  let shadowsOn = true;
  let postOn = false;

  if (quality === 'performance') {
    targetDpr = isFirstPerson ? 0.80 : 0.95;
    shadowsOn = !gpuInfo.isSoftware;
    postOn = false;
  } else if (quality === 'high') {
    targetDpr = Math.min(nativeDpr, 1.85);
    shadowsOn = true;
    postOn = !gpuInfo.isSoftware;
  } else {
    // 'auto': sharp in orbit, balanced fill-rate during first-person walkthrough
    targetDpr = isFirstPerson ? Math.min(nativeDpr, 1.25) : Math.min(nativeDpr, 1.55);
    shadowsOn = !gpuInfo.isSoftware;
    postOn = false;
  }

  baseTargetDpr = targetDpr;
  renderer.setPixelRatio(targetDpr);
  setPostProcessingEnabled(postOn, renderer, scene, camera);
  resizePostProcessing(window.innerWidth, window.innerHeight, targetDpr);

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

/**
 * Smooth adaptive DPR controller: gently dials down pixel ratio when sustained FPS dips,
 * and recovers when headroom returns (only in 'auto' or 'performance' mode).
 */
export function updateAdaptiveDpr(fps) {
  if (currentQuality === 'high') return;
  let nextScale = adaptiveDprScale;
  if (fps < 22 && adaptiveDprScale > 0.68) {
    nextScale = Math.max(0.68, adaptiveDprScale - 0.08);
  } else if (fps > 48 && adaptiveDprScale < 1.0) {
    nextScale = Math.min(1.0, adaptiveDprScale + 0.05);
  }
  if (Math.abs(nextScale - adaptiveDprScale) > 0.02) {
    adaptiveDprScale = nextScale;
    const effDpr = Math.max(0.6, Math.round(baseTargetDpr * adaptiveDprScale * 20) / 20);
    renderer.setPixelRatio(effDpr);
    resizePostProcessing(window.innerWidth, window.innerHeight, effDpr);
  }
}

export function renderMainScene() {
  renderFrame(renderer, scene, camera);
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
