import * as THREE from 'three';

export const state = {
  activeFloor: 'all',
  explodeFactor: 0,
  goalExplode: 0,
  groundTransparency: 0,
  goalGroundTrans: 0,
  shellCutaway: false,
  lighting: 'day',
  showLabels: true,
  showFlows: true,
  showStaff: true,
};

export const planState = {
  active: false,
  zoom: 1,
  panX: 0,
  panY: 0,
  isDragging: false,
  lastX: 0,
  lastY: 0,
  selectedId: null,
};

export const fpState = {
  active: false,
  isLooking: false,
  lastX: 0,
  lastY: 0,
  yaw: 0.25,
  pitch: -0.02,
  eyeOffset: 1.72,
  pos: new THREE.Vector3(11, 1.8, 36),
  keys: {},
};
