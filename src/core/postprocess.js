import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';

let _composer = null;
let _bloomPass = null;
let _fxaaPass = null;
let _enabled = false;

/**
 * Lazy-initialized GPU-only post-processing stack (UnrealBloom for warm architectural lights + FXAA).
 * Never activated on software WebGL renderers.
 */
export function initPostProcessing(renderer, scene, camera) {
  if (_composer) return _composer;
  const width = window.innerWidth || 1280;
  const height = window.innerHeight || 720;

  // Use a linear half-float/unsigned buffer; renderer.outputEncoding applies on final pass
  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    encoding: THREE.sRGBEncoding,
  });

  _composer = new EffectComposer(renderer, renderTarget);
  const renderPass = new RenderPass(scene, camera);
  _composer.addPass(renderPass);

  _bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.22, // subtle architectural glow
    0.55, // soft radius
    0.88  // high threshold so sunlit travertine never blooms
  );
  _composer.addPass(_bloomPass);

  _fxaaPass = new ShaderPass(FXAAShader);
  _composer.addPass(_fxaaPass);
  resizePostProcessing(width, height, renderer.getPixelRatio());
  return _composer;
}

export function resizePostProcessing(width, height, pixelRatio = 1) {
  if (!_composer) return;
  _composer.setPixelRatio(pixelRatio);
  _composer.setSize(width, height);
  if (_bloomPass) {
    _bloomPass.setSize(width, height);
  }
  if (_fxaaPass && _fxaaPass.material && _fxaaPass.material.uniforms.resolution) {
    _fxaaPass.material.uniforms.resolution.value.set(
      1 / Math.max(1, width * pixelRatio),
      1 / Math.max(1, height * pixelRatio)
    );
  }
}

export function setPostProcessingEnabled(active, renderer, scene, camera) {
  _enabled = Boolean(active);
  if (_enabled && !_composer && renderer && scene && camera) {
    initPostProcessing(renderer, scene, camera);
  }
}

export function setPostProcessingMode(lightingMode = 'day') {
  if (!_bloomPass) return;
  if (lightingMode === 'night') {
    _bloomPass.strength = 0.42;
    _bloomPass.threshold = 0.72;
    _bloomPass.radius = 0.65;
  } else if (lightingMode === 'dusk') {
    _bloomPass.strength = 0.30;
    _bloomPass.threshold = 0.80;
    _bloomPass.radius = 0.60;
  } else {
    _bloomPass.strength = 0.16;
    _bloomPass.threshold = 0.90;
    _bloomPass.radius = 0.48;
  }
}

export function isPostProcessingEnabled() {
  return _enabled && Boolean(_composer);
}

export function renderFrame(renderer, scene, camera) {
  if (_enabled && _composer) {
    _composer.render();
  } else {
    renderer.render(scene, camera);
  }
}
