import * as THREE from 'three';
import { detectGpuInfo } from './optimizeScene.js';
import {
  setPostProcessingEnabled,
  resizePostProcessing,
  renderFrame,
} from './postprocess.js';

// =========================================================================
// 2. THREE.JS r180 DUAL-BACKEND ENGINE (NATIVE WebGPU + WebGL2 FALLBACK)
//    + 4-TIER QUALITY PROFILES + 60 FPS CLOSED-LOOP ADAPTIVE DPR
// =========================================================================
export const container = typeof document !== 'undefined' ? document.getElementById('canvas-container') : null;
export const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc8d8e8);
scene.fog = new THREE.FogExp2(0xc8d8e8, 0.00135);

export const camera = new THREE.PerspectiveCamera(
  42,
  (typeof window !== 'undefined' ? window.innerWidth : 1280) / (typeof window !== 'undefined' ? window.innerHeight : 720),
  0.3,
  760
);

export let renderer = null;
export const gpuInfo = {
  renderer: 'Initializing...',
  vendor: '',
  isSoftware: false,
  backend: 'WebGL2',
};

// Quality profiles: 'balanced' | 'performance' | 'high' | 'cinematic'
let currentQuality = 'balanced';
let currentFpActive = false;
let adaptiveDprScale = 1.0;
let baseTargetDpr = 1.0;
let _hlodDistance = 72;

export function getQualityProfile() {
  return currentQuality;
}

export function getHlodDistance() {
  return _hlodDistance;
}

export function requestShadowUpdate() {
  if (renderer && renderer.shadowMap && renderer.shadowMap.enabled) {
    renderer.shadowMap.needsUpdate = true;
  }
}

export async function initRenderer() {
  if (renderer) return renderer;
  const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const h = typeof window !== 'undefined' ? window.innerHeight : 720;

  // 1) Try native WebGPU backend first when a real hardware GPU adapter is available
  let usedWebGpu = false;
  if (typeof navigator !== 'undefined' && navigator.gpu) {
    try {
      const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
      const info = adapter && (adapter.info || {});
      const adapterName = String(info.device || info.description || info.architecture || 'WebGPU GPU');
      const isSwAdapter = /swiftshader|llvmpipe|software|microsoft basic|warp/i.test(adapterName) || Boolean(adapter && adapter.isFallbackAdapter);

      if (adapter && !isSwAdapter) {
        const webgpuMod = await import('three/webgpu');
        if (webgpuMod && webgpuMod.WebGPURenderer) {
          const wgRenderer = new webgpuMod.WebGPURenderer({
            antialias: true,
            powerPreference: 'high-performance',
          });
          await wgRenderer.init();
          wgRenderer.setSize(w, h);
          wgRenderer.outputColorSpace = THREE.SRGBColorSpace;
          wgRenderer.toneMapping = THREE.ACESFilmicToneMapping;
          wgRenderer.toneMappingExposure = 1.0;
          if (wgRenderer.shadowMap) {
            wgRenderer.shadowMap.enabled = true;
            wgRenderer.shadowMap.autoUpdate = false;
          }
          renderer = wgRenderer;
          gpuInfo.renderer = adapterName;
          gpuInfo.vendor = String(info.vendor || '');
          gpuInfo.isSoftware = false;
          gpuInfo.backend = 'WebGPU';
          usedWebGpu = true;
        }
      }
    } catch {
      usedWebGpu = false;
    }
  }

  // 2) Rock-solid high-performance WebGL2 fallback
  if (!usedWebGpu) {
    const glRenderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
    });
    glRenderer.setSize(w, h);
    glRenderer.outputColorSpace = THREE.SRGBColorSpace;
    glRenderer.shadowMap.enabled = true;
    glRenderer.shadowMap.autoUpdate = false;
    glRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    glRenderer.toneMappingExposure = 1.0;

    const detected = detectGpuInfo(glRenderer);
    gpuInfo.renderer = detected.renderer;
    gpuInfo.vendor = detected.vendor;
    gpuInfo.isSoftware = detected.isSoftware;
    gpuInfo.backend = detected.isSoftware ? 'SoftGL' : 'WebGL2';
    glRenderer.shadowMap.type = detected.isSoftware ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    renderer = glRenderer;
  }

  if (container && renderer.domElement) {
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
  }

  currentQuality = gpuInfo.isSoftware ? 'performance' : 'balanced';
  applyRenderQuality({ quality: currentQuality, isFirstPerson: false });
  return renderer;
}

export async function warmupSceneShaders() {
  if (!renderer) return;
  try {
    if (typeof renderer.compileAsync === 'function') {
      await renderer.compileAsync(scene, camera);
    } else if (typeof renderer.compile === 'function') {
      renderer.compile(scene, camera);
    }
  } catch {
    // Non-fatal on environments without async compile
  }
}

export function applyRenderQuality({ quality = currentQuality, isFirstPerson = currentFpActive } = {}) {
  currentQuality = quality;
  currentFpActive = isFirstPerson;
  adaptiveDprScale = 1.0;

  if (!renderer) return;
  const nativeDpr = (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;
  let targetDpr;
  let shadowsOn = true;
  let postOn = false;

  if (quality === 'performance') {
    targetDpr = isFirstPerson ? 0.75 : 0.85;
    shadowsOn = false;
    postOn = false;
    _hlodDistance = 50;
  } else if (quality === 'cinematic') {
    targetDpr = Math.min(nativeDpr, 1.65);
    shadowsOn = !gpuInfo.isSoftware;
    postOn = !gpuInfo.isSoftware && gpuInfo.backend === 'WebGL2';
    _hlodDistance = 190;
  } else if (quality === 'high') {
    targetDpr = Math.min(nativeDpr, 1.45);
    shadowsOn = !gpuInfo.isSoftware;
    postOn = false;
    _hlodDistance = 115;
  } else {
    // 'balanced': 60 FPS target, crisp DPR, smart HLOD culling
    targetDpr = isFirstPerson ? Math.min(nativeDpr, 1.05) : Math.min(nativeDpr, 1.20);
    shadowsOn = !gpuInfo.isSoftware;
    postOn = false;
    _hlodDistance = 72;
  }

  baseTargetDpr = targetDpr;
  renderer.setPixelRatio(targetDpr);
  setPostProcessingEnabled(postOn, renderer, scene, camera);
  resizePostProcessing(
    typeof window !== 'undefined' ? window.innerWidth : 1280,
    typeof window !== 'undefined' ? window.innerHeight : 720,
    targetDpr
  );

  if (renderer.shadowMap && renderer.shadowMap.enabled !== shadowsOn) {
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
 * Closed-loop 55–60 FPS adaptive DPR controller:
 * Dynamically trims pixel fill-rate whenever FPS dips below 48 (or 38 in High)
 * and restores sharpness smoothly once FPS recovers above 56!
 */
export function updateAdaptiveDpr(fps) {
  if (!renderer || currentQuality === 'cinematic') return;
  const lowThresh = currentQuality === 'high' ? 38 : 48;
  const minScale = currentQuality === 'performance' ? 0.62 : 0.68;
  let nextScale = adaptiveDprScale;

  if (fps < lowThresh && adaptiveDprScale > minScale) {
    const step = fps < 30 ? 0.12 : 0.06;
    nextScale = Math.max(minScale, adaptiveDprScale - step);
  } else if (fps > 56 && adaptiveDprScale < 1.0) {
    nextScale = Math.min(1.0, adaptiveDprScale + 0.04);
  }

  if (Math.abs(nextScale - adaptiveDprScale) > 0.02) {
    adaptiveDprScale = nextScale;
    const effDpr = Math.max(0.55, Math.round(baseTargetDpr * adaptiveDprScale * 20) / 20);
    renderer.setPixelRatio(effDpr);
    resizePostProcessing(window.innerWidth, window.innerHeight, effDpr);
  }
}

export function renderMainScene() {
  if (!renderer) return;
  renderFrame(renderer, scene, camera);
}

export function initResizeHandler() {
  if (typeof window === 'undefined') return;
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    if (renderer) {
      renderer.setSize(window.innerWidth, window.innerHeight);
      applyRenderQuality();
    }
  });
}
