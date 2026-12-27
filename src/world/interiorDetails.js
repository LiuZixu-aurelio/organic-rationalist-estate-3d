import * as THREE from 'three';
import { scene } from '../core/scene.js';
import {
  matWood,
  matDarkBronze,
  matSofa,
  matBedAccent,
  matTravertine,
  matWarmGlow,
  matCurvedWoodWall,
} from '../core/materials.js';
import { addAccentLight, nightPointLights } from '../core/lighting.js';
import { groundGroup } from './courtyard.js';
import { g1F, g2F, g3F, g4F, g5F } from './aboveGround.js';

export function buildInteriorDetails() {
  // =========================================================================
  // 8B. FINE INTERIOR FURNITURE & ARCHITECTURAL LANDSCAPE UPLIGHTING
  // 1F Banquet Chairs, Western Island Bar Stools, Tea Room Low Table & Cushions
  for (let i = 0; i < 5; i++) {
    [-1.05, 1.05].forEach(dz => {
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.78, 0.45), matSofa);
      ch.position.set(3.5 + i * 0.95, 0.80, -8.2 + dz); g1F.add(ch);
    });
  }
  for (let i = 0; i < 4; i++) {
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.68, 10), matDarkBronze);
    stool.position.set(-10.1 + i * 0.92, 0.76, -3.55); g1F.add(stool);
  }
  const teaLowTbl = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.36, 1.1), matCurvedWoodWall);
  teaLowTbl.position.set(16.0, 0.60, -9.0); g1F.add(teaLowTbl);

  // 3F Library Bookshelves + 3D Prototyping Bench + Whisky Armchairs
  for (let i = 0; i < 4; i++) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.7, 0.42), matCurvedWoodWall);
    shelf.position.set(-0.4 + i * 1.75, 1.75, -11.45); g3F.add(shelf);
  }
  const protoBench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 0.9), matDarkBronze);
  protoBench.position.set(-16.3, 0.85, -2.5); g3F.add(protoBench);
  [[-9.2, 9.0], [-6.6, 9.0]].forEach(([ax, az]) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.78, 0.95), matCurvedWoodWall);
    arm.position.set(ax, 0.82, az); g3F.add(arm);
  });

  // 4F Sauna Bench + Craft Table + Esports Dual Desks + Conservatory Planters
  const saunaBench = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.52, 0.9), matWood);
  saunaBench.position.set(16.4, 0.68, -4.2); g4F.add(saunaBench);
  const craftTbl = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.82, 1.1), matTravertine);
  craftTbl.position.set(1.2, 0.84, -9.3); g4F.add(craftTbl);
  const espDesk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.76, 0.85), matDarkBronze);
  espDesk.position.set(6.1, 0.80, 10.6); g4F.add(espDesk);
  for (let i = 0; i < 3; i++) {
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.55, 10), new THREE.MeshStandardMaterial({ color: 0x3b6e42, roughness: 0.9 }));
    pl.position.set(-17.4 + i * 1.4, 0.72, -2.2); g4F.add(pl);
  }

  // 5F Closet Jewelry Island + 5F Private Living Sectional Sofa
  const jewelIsl = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.92, 1.0), matTravertine);
  jewelIsl.position.set(3.4, 0.88, -7.0); g5F.add(jewelIsl);
  const l5Sofa = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.72, 1.25), matSofa);
  l5Sofa.position.set(0.0, 0.78, 7.6); g5F.add(l5Sofa);
  const l5Tbl = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.36, 0.95), matDarkBronze);
  l5Tbl.position.set(0.0, 0.60, 5.8); g5F.add(l5Tbl);

  // Architectural Night Uplights at Chinese Pavilion, Moon Gate & South Grand Gate
  [[-30, 2.2, -26, 0xffd296, 1.4, 24], [12, 2.4, -26, 0xffd296, 1.2, 22], [15, 3.2, 48.5, 0xffe4b8, 1.3, 24], [-5, 3.2, 48.5, 0xffe4b8, 1.3, 24]].forEach(([lx, ly, lz, col, baseI, dist]) => {
    const pt = new THREE.PointLight(col, baseI * 0.25, dist, 1.6);
    pt.position.set(lx, ly, lz); scene.add(pt);
    nightPointLights.push({ light: pt, base: baseI * 0.25 });
  });

  // 9. 3D SPATIAL LABELS (ESTATE + CHINESE GARDEN + 68 BAYS + 55+ ROOMS)
}
