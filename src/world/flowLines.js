import * as THREE from 'three';
import { scene } from '../core/scene.js';

// =========================================================================
// 6. ANIMATED 3D CIRCULATION FLOW LINES (PEDESTRIAN / SURFACE CAR / B1 68-BAY GARAGE)
// =========================================================================
export const flowGroup = new THREE.Group(); scene.add(flowGroup);
export const flowAnimItems = [];
export function createFlowPath(points, colorHex, beadCount = 6, speed = 0.14) {
  const curve = new THREE.CatmullRomCurve3(points);
  flowGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.24, 8, false), new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.72 })));
  const beadGeo = new THREE.SphereGeometry(0.52, 12, 12), glowGeo = new THREE.SphereGeometry(0.95, 12, 12);
  const beadMat = new THREE.MeshBasicMaterial({ color: 0xffffff }), glowMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.45 });
  for (let i = 0; i < beadCount; i++) {
    const g = new THREE.Group(); g.add(new THREE.Mesh(beadGeo, beadMat)); g.add(new THREE.Mesh(glowGeo, glowMat));
    flowGroup.add(g); flowAnimItems.push({ mesh: g, curve, offset: i / beadCount, speed });
  }
}
// Emerald: Pedestrian Gate -> Garden Water Promenade -> 1F Foyer
createFlowPath([
  new THREE.Vector3(15, 0.55, 55), new THREE.Vector3(15, 0.55, 48),
  new THREE.Vector3(16.5, 0.55, 36), new THREE.Vector3(13.8, 0.55, 24),
  new THREE.Vector3(9.2, 0.55, 16), new THREE.Vector3(4.5, 0.75, 10.5)
], 0x34d399, 5, 0.13);
// Amber: Vehicle Gate -> Surface Arrival Water Court -> Exit
createFlowPath([
  new THREE.Vector3(-3.2, 0.55, 55), new THREE.Vector3(-3.2, 0.55, 42),
  new THREE.Vector3(4.5, 0.55, 29), new THREE.Vector3(5.2, 0.55, 19),
  new THREE.Vector3(-2.0, 0.55, 15.2), new THREE.Vector3(-9.0, 0.55, 20),
  new THREE.Vector3(-7.2, 0.55, 33), new THREE.Vector3(-7.2, 0.55, 54)
], 0xfbbf24, 6, 0.11);
// Sky Cyan: Vehicle Gate -> West Branch -> Dual-Lane Sunken Ramp -> B1 68-Bay Ring Road
createFlowPath([
  new THREE.Vector3(-6.8, 0.55, 55), new THREE.Vector3(-7.2, 0.55, 42),
  new THREE.Vector3(-17.5, 0.55, 39.5), new THREE.Vector3(-24.5, 0.45, 36.5),
  new THREE.Vector3(-24.5, -1.8, 24.0), new THREE.Vector3(-24.5, -3.65, 11.0),
  new THREE.Vector3(-30.0, -3.65, 0.0), new THREE.Vector3(-30.0, -3.65, -30.0),
  new THREE.Vector3(0.0, -3.65, -30.0), new THREE.Vector3(30.0, -3.65, -30.0),
  new THREE.Vector3(30.0, -3.65, 30.0), new THREE.Vector3(-10.0, -3.65, 30.0)
], 0x38bdf8, 10, 0.08);

