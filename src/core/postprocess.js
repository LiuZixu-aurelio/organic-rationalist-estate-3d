import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';

let _composer = null;
let _bloomPass = null;
let _fxaaPass = null;
let _enabled = false;

/**
 * Lazy-initialized GPU-only post-processing stack for WebGL2 Cinematic mode
 * (UnrealBloom for warm architectural lights + OutputPass sRGB/ACES + FXAA).
 */
export function initPostProcessing(renderer, scene, camera) {
  if (_composer) return _composer;
  if (!renderer || renderer.isWebGPURenderer) return null;
  const width = window.innerWidth || 1280;
  const height = window.innerHeight || 720;

  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.HalfFloatType,
  });

  _composer = new EffectComposer(renderer, renderTarget);
  _composer.addPass(new RenderPass(scene, camera));

  _bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.20, // subtle architectural glow
    0.55,
    0.90  // high threshold so sunlit travertine never blooms
  );
  _composer.addPass(_bloomPass);
  _composer.addPass(new OutputPass());

  _fxaaPass = new ShaderPass(FXAAShader);
  _composer.addPass(_fxaaPass);
  resizePostProcessing(width, height, renderer.getPixelRatio());
  return _composer;
}

export function resizePostProcessing(width, height, pixelRatio = 1) {
  if (!_composer) return;
  _composer.setPixelRatio(pixelRatio);
  _composer.setSize(width, height);
  if (_bloomPass) _bloomPass.setSize(width, height);
  if (_fxaaPass && _fxaaPass.material && _fxaaPass.material.uniforms.resolution) {
    _fxaaPass.material.uniforms.resolution.value.set(
      1 / Math.max(1, width * pixelRatio),
      1 / Math.max(1, height * pixelRatio)
    );
  }
}

export function setPostProcessingEnabled(active, renderer, scene, camera) {
  _enabled = Boolean(active) && Boolean(renderer && !renderer.isWebGPURenderer);
  if (_enabled && !_composer && renderer && scene && camera) {
    initPostProcessing(renderer, scene, camera);
  }
}

export function setPostProcessingMode(lightingMode = 'day') {
  if (!_bloomPass) return;
  if (lightingMode === 'night') {
    _bloomPass.strength = 0.40;
    _bloomPass.threshold = 0.75;
    _bloomPass.radius = 0.62;
  } else if (lightingMode === 'dusk') {
    _bloomPass.strength = 0.28;
    _bloomPass.threshold = 0.82;
    _bloomPass.radius = 0.56;
  } else {
    _bloomPass.strength = 0.16;
    _bloomPass.threshold = 0.92;
    _bloomPass.radius = 0.46;
  }
}

export function isPostProcessingEnabled() {
  return _enabled && Boolean(_composer);
}

export function renderFrame(renderer, scene, camera) {
  if (_enabled && _composer && !renderer.isWebGPURenderer) {
    _composer.render();
  } else {
    renderer.render(scene, camera);
  }
}
