import * as THREE from 'three';
import { camera } from '../core/scene.js';
import { state } from '../core/state.js';
import { ESTATE_LABELS, ROOM_LABELS } from '../data/labelsData.js';
import { floorExplodeOffset } from '../world/buildingHelpers.js';

const ALL_LABELS = [...ESTATE_LABELS, ...ROOM_LABELS];
const labelsLayer = document.getElementById('labels-layer');

export function initLabels() {
  ALL_LABELS.forEach((item) => {
    const el = document.createElement('div');
    el.className = 'label-pin';
    const cls = item.floor === 'all' ? 'label-tag' : 'label-tag room-tag';
    el.innerHTML = `<div class="${cls}"><span class="label-dot"></span><span>${item.text}</span></div>`;
    labelsLayer.appendChild(el);
    item.el = el;
  });
}

export function updateLabels() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const tmp = new THREE.Vector3();
  const placed = [];
  ALL_LABELS.forEach((item) => {
    if (!state.showLabels || item.floor !== state.activeFloor) {
      item.el.style.opacity = '0';
      return;
    }
    tmp.copy(item.pos);
    if (item.id === 'lbl-main') tmp.y = 23.0 + floorExplodeOffset.roof * state.explodeFactor;
    if (item.floor !== 'all' && floorExplodeOffset[item.floor] !== undefined) {
      tmp.y += floorExplodeOffset[item.floor] * state.explodeFactor;
    }
    tmp.project(camera);
    if (tmp.z > 1) {
      item.el.style.opacity = '0';
      return;
    }
    const sx = (tmp.x * 0.5 + 0.5) * w;
    let sy = (-tmp.y * 0.5 + 0.5) * h;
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
    item.el.style.left = `${sx}px`;
    item.el.style.top = `${sy}px`;
    item.el.style.opacity = '1';
  });
}
