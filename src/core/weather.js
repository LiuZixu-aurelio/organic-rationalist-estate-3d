import * as THREE from 'three';
import { scene, camera, requestShadowUpdate } from './scene.js';
import { state, fpState } from './state.js';
import { applyEnvironmentMap, updateSkyDomeUniforms } from './environment.js';
import { setPostProcessingMode } from './postprocess.js';
import { hemiLight, sunLight, fillLight, nightPointLights, setSunDirectionOffset } from './lighting.js';
import { matWarmGlow, matCoveLight } from './materials.js';
import { groundMaterials } from '../world/courtyard.js';

// Single draw-call outdoor rain streaks (strictly clipped outside the 5-story villa roof!)
const RAIN_COUNT = 650;
let _rainLines = null;
let _rainPositions = null;
let _rainDrops = null;
let _lastEnvBucket = 'day';
let _shadowTimer = 0;

// Reusable scratch colors (zero per-frame GC)
const _cTop = new THREE.Color();
const _cMid = new THREE.Color();
const _cHor = new THREE.Color();
const _cGnd = new THREE.Color();
const _cSunTint = new THREE.Color();
const _cCloudTint = new THREE.Color();
const _cSunDir = new THREE.Vector3();

const _DAY_TOP = new THREE.Color(0x3b6eb0);
const _DAY_MID = new THREE.Color(0x8ebce4);
const _DAY_HOR = new THREE.Color(0xe6eff7);
const _DAY_GND = new THREE.Color(0x6f746c);

const _DUSK_TOP = new THREE.Color(0x181f3a);
const _DUSK_MID = new THREE.Color(0x6a4f73);
const _DUSK_HOR = new THREE.Color(0xf49862);
const _DUSK_GND = new THREE.Color(0x362a2c);

const _NIGHT_TOP = new THREE.Color(0x050a17);
const _NIGHT_MID = new THREE.Color(0x0e1d36);
const _NIGHT_HOR = new THREE.Color(0x213654);
const _NIGHT_GND = new THREE.Color(0x0b1019);

const _RAIN_TINT = new THREE.Color(0x7c8b99);
const _MIST_TINT = new THREE.Color(0xd5e2e6);

function isInsideVillaFootprint(wx, wz, wy) {
  return wy < 20.6 && Math.abs(wx) < 20.8 && wz > -14.8 && wz < 11.8;
}

function buildRainSystem() {
  if (_rainLines) return _rainLines;
  _rainPositions = new Float32Array(RAIN_COUNT * 2 * 3);
  _rainDrops = new Array(RAIN_COUNT);

  for (let i = 0; i < RAIN_COUNT; i++) {
    _rainDrops[i] = {
      rx: (Math.random() - 0.5) * 58,
      ry: Math.random() * 24,
      rz: (Math.random() - 0.5) * 58,
      speed: 14.5 + Math.random() * 5.5,
      len: 0.42 + Math.random() * 0.25,
    };
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(_rainPositions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0xd0e6f5,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  _rainLines = new THREE.LineSegments(geo, mat);
  _rainLines.frustumCulled = false;
  _rainLines.visible = false;
  _rainLines.userData.dynamic = true;
  _rainLines.userData.noCollide = true;
  scene.add(_rainLines);
  return _rainLines;
}

function syncWetSurfaces(isRain) {
  for (let i = 0; i < groundMaterials.length; i++) {
    const m = groundMaterials[i];
    if (m.userData.baseRoughness === undefined) {
      m.userData.baseRoughness = m.roughness ?? 0.8;
      m.userData.baseEnvInt = m.envMapIntensity ?? 0.5;
    }
    if (isRain) {
      m.roughness = Math.max(0.14, m.userData.baseRoughness * 0.36);
      m.envMapIntensity = Math.min(1.25, m.userData.baseEnvInt + 0.42);
    } else {
      m.roughness = m.userData.baseRoughness;
      m.envMapIntensity = m.userData.baseEnvInt;
    }
  }
}

export function formatHour(hour) {
  const h = ((hour % 24) + 24) % 24;
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/**
 * Smoothly updates solar position, continuous sky gradient, clouds, stars, fog & interior warm lights for any 0–24h timestamp.
 */
export function applyTimeOfDay(hour, { updateShadows = true } = {}) {
  const h = ((hour % 24) + 24) % 24;
  state.timeOfDay = h;

  // Solar elevation angle: sunrise ~6:00, noon ~12:30, sunset ~19:00
  const sunPhase = ((h - 6.0) / 13.0) * Math.PI;
  const sunElev = Math.sin(sunPhase); // > 0 daytime, < 0 night
  const dayFactor = THREE.MathUtils.clamp((sunElev + 0.08) / 0.42, 0, 1);
  const twilightFactor = Math.exp(-Math.pow((sunElev - 0.06) / 0.22, 2)); // peaks around sunrise & sunset!
  const nightFactor = 1.0 - dayFactor;

  // Update reflection cube & post-processing mode bucket cleanly when crossing thresholds
  const bucket = nightFactor > 0.72 ? 'night' : (twilightFactor > 0.52 ? 'dusk' : 'day');
  state.lighting = bucket;
  if (bucket !== _lastEnvBucket) {
    _lastEnvBucket = bucket;
    applyEnvironmentMap(bucket);
    setPostProcessingMode(bucket);
  }

  // Blend sky palette continuously (Night -> Dusk -> Day)
  _cTop.copy(_NIGHT_TOP).lerp(_DAY_TOP, dayFactor).lerp(_DUSK_TOP, twilightFactor * 0.65);
  _cMid.copy(_NIGHT_MID).lerp(_DAY_MID, dayFactor).lerp(_DUSK_MID, twilightFactor * 0.75);
  _cHor.copy(_NIGHT_HOR).lerp(_DAY_HOR, dayFactor).lerp(_DUSK_HOR, twilightFactor * 0.85);
  _cGnd.copy(_NIGHT_GND).lerp(_DAY_GND, dayFactor).lerp(_DUSK_GND, twilightFactor * 0.7);

  // Apply weather atmospheric tinting
  let fogDensity = 0.00145 + nightFactor * 0.0006;
  let cloudOpacity = 0.28 + twilightFactor * 0.14;
  let starOpacity = THREE.MathUtils.clamp((nightFactor - 0.25) / 0.65, 0, 0.96);

  if (state.weather === 'rain') {
    _cTop.lerp(_RAIN_TINT, 0.52);
    _cMid.lerp(_RAIN_TINT, 0.58);
    _cHor.lerp(_RAIN_TINT, 0.62);
    fogDensity = 0.0029;
    cloudOpacity = 0.78;
    starOpacity *= 0.12;
  } else if (state.weather === 'mist') {
    _cHor.lerp(_MIST_TINT, 0.55);
    _cMid.lerp(_MIST_TINT, 0.35);
    fogDensity = 0.0044;
    cloudOpacity = 0.52;
    starOpacity *= 0.35;
  }

  // Sun/Moon direction vector
  const azim = ((h - 6.0) / 12.0) * Math.PI - Math.PI * 0.25;
  const effElev = dayFactor > 0.15 ? Math.max(0.18, sunElev) : 0.62;
  _cSunDir.set(Math.cos(azim) * Math.cos(effElev), Math.sin(effElev), Math.sin(azim) * Math.cos(effElev)).normalize();

  _cSunTint.setHex(0xfff4e0)
    .lerp(new THREE.Color(0xff9654), twilightFactor * 0.85)
    .lerp(new THREE.Color(0x90b8ec), nightFactor * 0.9);
  _cCloudTint.setHex(0xffffff)
    .lerp(new THREE.Color(0xffbe90), twilightFactor * 0.8)
    .lerp(new THREE.Color(0x2d405c), nightFactor * 0.88);
  if (state.weather === 'rain') _cCloudTint.lerp(new THREE.Color(0x6b7785), 0.6);

  updateSkyDomeUniforms({
    topColor: _cTop,
    midColor: _cMid,
    horizonColor: _cHor,
    groundColor: _cGnd,
    sunDir: _cSunDir,
    sunTint: _cSunTint,
    sunGlow: state.weather === 'rain' ? 0.12 : (0.28 + twilightFactor * 0.42),
    cloudTint: _cCloudTint,
    cloudOpacity,
    starOpacity,
  });

  // Sync Scene Fog, Directional Sun, Hemisphere & Warm Interior Glows
  scene.background.copy(_cHor);
  scene.fog.color.copy(_cHor);
  scene.fog.density = fogDensity;

  const weatherDim = state.weather === 'rain' ? 0.62 : (state.weather === 'mist' ? 0.82 : 1.0);
  sunLight.color.copy(_cSunTint);
  sunLight.intensity = (0.30 + dayFactor * 0.98) * weatherDim;
  hemiLight.intensity = (0.24 + dayFactor * 0.34) * (state.weather === 'rain' ? 0.88 : 1.0);
  fillLight.intensity = (0.14 + dayFactor * 0.16) * weatherDim;

  // Interior architectural warm lights glow cozy as evening falls!
  const warmBoost = 0.50 + nightFactor * 1.35 + twilightFactor * 0.55;
  matWarmGlow.emissiveIntensity = warmBoost;
  matCoveLight.emissiveIntensity = warmBoost + 0.18;
  const ptScale = 1.0 + twilightFactor * 0.95 + nightFactor * 2.1;
  for (let i = 0; i < nightPointLights.length; i++) {
    nightPointLights[i].light.intensity = nightPointLights[i].base * ptScale;
  }

  if (updateShadows) {
    setSunDirectionOffset(_cSunDir.x * 115, Math.max(24, _cSunDir.y * 115), _cSunDir.z * 115);
  }

  // Sync HUD clock & time slider if present
  if (typeof document !== 'undefined') {
    const lbl = document.getElementById('lbl-time-clock');
    if (lbl) lbl.textContent = formatHour(h);
    const slider = document.getElementById('slider-time');
    if (slider && document.activeElement !== slider) {
      slider.value = h.toFixed(2);
    }
    ['day', 'dusk', 'night'].forEach((m) => {
      const btn = document.getElementById(`btn-light-${m}`);
      if (btn) {
        btn.classList.toggle('active', m === bucket);
        if (m !== bucket) btn.classList.add('text-gray-300');
      }
    });
  }
}

export function setWeatherMode(mode = 'clear') {
  state.weather = mode;
  buildRainSystem();
  if (_rainLines) {
    _rainLines.visible = mode === 'rain';
  }
  syncWetSurfaces(mode === 'rain');
  applyTimeOfDay(state.timeOfDay, { updateShadows: true });

  if (typeof document !== 'undefined') {
    ['clear', 'rain', 'mist'].forEach((w) => {
      const b = document.getElementById(`btn-weather-${w}`);
      if (b) {
        const on = w === mode;
        b.classList.toggle('bg-sky-400/25', on);
        b.classList.toggle('border-sky-300/55', on);
        b.classList.toggle('text-sky-100', on);
        b.classList.toggle('text-gray-300', !on);
      }
    });
  }
}

export function initWeather() {
  buildRainSystem();
  applyTimeOfDay(state.timeOfDay, { updateShadows: true });
}

export function updateWeatherAndTime(dt) {
  // Continuous gentle time progression when enabled (1 full day ≈ 96 seconds)
  if (state.autoTimeFlow) {
    _shadowTimer += dt;
    const doShadow = _shadowTimer >= 0.9;
    if (doShadow) _shadowTimer = 0;
    applyTimeOfDay(state.timeOfDay + dt * 0.25, { updateShadows: doShadow });
  }

  // Update GPU rain particle streaks (strictly excluded from villa interior & underground!)
  if (!_rainLines) return;
  const hideUnderground = fpState.active && fpState.feetY < -0.6;
  const showRain = state.weather === 'rain' && !hideUnderground;
  _rainLines.visible = showRain;
  if (!showRain) return;

  const cx = fpState.active ? fpState.pos.x : camera.position.x * 0.35;
  const cz = fpState.active ? fpState.pos.z : camera.position.z * 0.35;
  const baseY = fpState.active ? Math.max(0, fpState.feetY - 2) : 0;

  for (let i = 0; i < RAIN_COUNT; i++) {
    const drop = _rainDrops[i];
    drop.ry -= drop.speed * dt;
    if (drop.ry < 0) {
      drop.ry = 22 + Math.random() * 4;
      drop.rx = (Math.random() - 0.5) * 58;
      drop.rz = (Math.random() - 0.5) * 58;
    }
    let wx = cx + drop.rx;
    const wy = baseY + drop.ry;
    let wz = cz + drop.rz;

    // Strict architectural roof clipping: push any drop inside villa envelope cleanly outside the glass facade!
    if (isInsideVillaFootprint(wx, wz, wy)) {
      if (wx >= 0) wx += 21.5;
      else wx -= 21.5;
    }

    const idx = i * 6;
    _rainPositions[idx] = wx;
    _rainPositions[idx + 1] = wy;
    _rainPositions[idx + 2] = wz;
    _rainPositions[idx + 3] = wx - 0.08;
    _rainPositions[idx + 4] = wy - drop.len;
    _rainPositions[idx + 5] = wz + 0.05;
  }
  _rainLines.geometry.attributes.position.needsUpdate = true;
}
