import * as THREE from 'three';
import { camera } from '../core/scene.js';
import { state, planState, fpState } from '../core/state.js';
import { ESTATE_LABELS, ROOM_LABELS } from '../data/labelsData.js';
import { floorExplodeOffset } from '../world/buildingHelpers.js';

const ALL_LABELS = [...ESTATE_LABELS, ...ROOM_LABELS];
const labelsLayer = document.getElementById('labels-layer');
const _tmpVec = new THREE.Vector3();

export function initLabels() {
  ALL_LABELS.forEach((item) => {
    const el = document.createElement('div');
    el.className = 'label-pin';
    el.style.display = 'none';
    const cls = item.floor === 'all' ? 'label-tag' : 'label-tag room-tag';
    el.innerHTML = `<div class="${cls}"><span class="label-dot"></span><span>${item.text}</span></div>`;
    labelsLayer.appendChild(el);
    item.el = el;
    item._visible = false;
  });
}

function hideLabel(item) {
  if (item._visible) {
    item.el.style.display = 'none';
    item._visible = false;
  }
}

export function updateLabels() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const active = state.activeFloor;
  // Hide dense room tags in First-Person walkthrough so walls never have floating text bleeding through!
  const canShow = state.showLabels && !planState.active && !fpState.active;
  const placed = [];

  for (let i = 0; i < ALL_LABELS.length; i++) {
    const item = ALL_LABELS[i];
    if (!canShow || item.floor !== active) {
      hideLabel(item);
      continue;
    }

    _tmpVec.copy(item.pos);
    if (item.id === 'lbl-main') _tmpVec.y = 23.0 + floorExplodeOffset.roof * state.explodeFactor;
    if (item.floor !== 'all' && floorExplodeOffset[item.floor] !== undefined) {
      _tmpVec.y += floorExplodeOffset[item.floor] * state.explodeFactor;
    }

    _tmpVec.project(camera);
    if (_tmpVec.z > 1 || _tmpVec.z < -1) {
      hideLabel(item);
      continue;
    }

    const sx = (_tmpVec.x * 0.5 + 0.5) * w;
    let sy = (-_tmpVec.y * 0.5 + 0.5) * h;
    if (sx < -120 || sx > w + 120 || sy < -60 || sy > h + 60) {
      hideLabel(item);
      continue;
    }

    // Screen-space collision nudge so adjacent room area tags never stack illegibly
    for (let pass = 0; pass < 3; pass++) {
      for (let j = 0; j < placed.length; j++) {
        const p = placed[j];
        if (Math.abs(sx - p.x) < 92 && Math.abs(sy - p.y) < 21) {
          sy += sy >= p.y ? 20 : -20;
        }
      }
    }
    placed.push({ x: sx, y: sy });

    if (!item._visible) {
      item.el.style.display = 'block';
      item._visible = true;
      item._lastSx = -9999;
      item._lastSy = -9999;
    }
    if (Math.abs(sx - (item._lastSx || -9999)) > 0.35 || Math.abs(sy - (item._lastSy || -9999)) > 0.35) {
      item._lastSx = sx;
      item._lastSy = sy;
      item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  }
}
