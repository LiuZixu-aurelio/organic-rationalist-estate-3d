import * as THREE from 'three';
import { scene } from '../core/scene.js';
import {
  matTravertine,
  matWood,
  matDarkBronze,
  matGlass,
  matInteriorWall,
  matCurvedWoodWall,
  matConcrete,
  matWarmGlow,
  matPorcelain,
  matBedFabric,
  matBedAccent,
  matNannyBed,
  matServiceTile,
  registerShell,
} from '../core/materials.js';

// =========================================================================
// 7. BUILDING STRUCTURE: B1 (68 BAYS, 8,280m²) + B2 (8,280m²) + 1F–5F (55+ REFINED ROOMS!)
// =========================================================================
export const floorGroups = {};
export const floorBaseY = { B2: -8.4, B1: -4.2, '1F': 0.0, '2F': 4.5, '3F': 8.3, '4F': 12.1, '5F': 15.9, roof: 19.7 };
export const floorExplodeOffset = { B2: -13.0, B1: -6.8, '1F': 0.0, '2F': 5.0, '3F': 10.2, '4F': 15.4, '5F': 20.6, roof: 25.8 };
export const floorOrder = ['B2', 'B1', '1F', '2F', '3F', '4F', '5F', 'roof'];

export const undergroundRoot = new THREE.Group(); scene.add(undergroundRoot);
export const buildingRoot = new THREE.Group(); buildingRoot.position.set(0, 0, -1.5); scene.add(buildingRoot);

export function createFloorGroup(key, isUnderground = false) {
  const g = new THREE.Group(); g.position.y = floorBaseY[key];
  (isUnderground ? undergroundRoot : buildingRoot).add(g);
  floorGroups[key] = g; return g;
}

export function addRoomFloor(parent, x, z, w, d, mat, y = 0.42) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), mat); m.position.set(x, y, z); m.receiveShadow = true; parent.add(m);
}
export function addPartition(parent, x, z, w, d, h = 3.2, mat = matInteriorWall, yBase = 0.4) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, yBase + h / 2, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
const _doubleSideMatCache = new WeakMap();
export function addCurvedWall(parent, cx, cz, radius, startAng, endAng, h = 3.2, mat = matCurvedWoodWall, yBase = 0.4) {
  let dsMat = _doubleSideMatCache.get(mat);
  if (!dsMat) {
    dsMat = mat.clone();
    dsMat.side = THREE.DoubleSide;
    _doubleSideMatCache.set(mat, dsMat);
  }
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, h, 24, 1, true, startAng, endAng - startAng), dsMat);
  m.position.set(cx, yBase + h / 2, cz); parent.add(m);
  return m;
}

export const matUndergroundGlass = new THREE.MeshStandardMaterial({ color: 0x6ea8d8, roughness: 0.25, metalness: 0.15, transparent: true, opacity: 0.22, side: THREE.DoubleSide });
export const matDoorLeaf = new THREE.MeshStandardMaterial({ color: 0x7c5a3c, roughness: 0.48, metalness: 0.08 });
export const matDoorPocket = new THREE.MeshStandardMaterial({ color: 0x627d91, roughness: 0.35, metalness: 0.25 });
export const matDoorFrame = new THREE.MeshStandardMaterial({ color: 0x2a241f, roughness: 0.42, metalness: 0.65 });
export const matSwingArc = new THREE.LineBasicMaterial({ color: 0xf5c86b, transparent: true, opacity: 0.92 });
export const matPocketLine = new THREE.LineBasicMaterial({ color: 0x56ccf2, transparent: true, opacity: 0.92 });

export function addWallWithDoors(parent, x1, z1, x2, z2, h = 3.2, doors = [], mat = matInteriorWall, thick = 0.20, yBase = 0.4) {
  const dx = x2 - x1, dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.05) return;
  const ux = dx / len, uz = dz / len;
  const rotY = Math.atan2(-uz, ux);
  const grp = new THREE.Group();
  grp.position.set(x1, yBase, z1);
  grp.rotation.y = rotY;
  parent.add(grp);

  const doorH = Math.min(2.25, h - 0.25);
  const sorted = [...doors].sort((a, b) => a.pos - b.pos);
  let cursor = 0;

  const addSolidSeg = (s0, s1, y0, segH) => {
    const w = s1 - s0;
    if (w <= 0.02 || segH <= 0.02) return;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, segH, thick), mat);
    m.position.set((s0 + s1) / 2, y0 + segH / 2, 0);
    m.castShadow = true; m.receiveShadow = true;
    grp.add(m);
  };

  const addCadSwing = (hx, dw, closedDir, localSwing) => {
    const pts = [];
    const segs = 14;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * (Math.PI / 2);
      pts.push(new THREE.Vector3(hx + closedDir * Math.cos(a) * dw, 0.09, localSwing * Math.sin(a) * dw));
    }
    grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), matSwingArc));
    const ray = [new THREE.Vector3(hx, 0.09, 0), new THREE.Vector3(hx, 0.09, localSwing * dw)];
    grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ray), matSwingArc));
  };

  sorted.forEach(d => {
    const dw = d.width || (d.type === 'double' ? 1.6 : 0.95);
    const dStart = Math.max(0.12, Math.min(len - dw - 0.12, d.pos - dw / 2));
    const dEnd = dStart + dw;
    addSolidSeg(cursor, dStart, 0, h);
    addSolidSeg(dStart, dEnd, doorH, h - doorH);

    const jL = new THREE.Mesh(new THREE.BoxGeometry(0.06, doorH, thick + 0.05), matDoorFrame);
    jL.position.set(dStart + 0.03, doorH / 2, 0); grp.add(jL);
    const jR = new THREE.Mesh(new THREE.BoxGeometry(0.06, doorH, thick + 0.05), matDoorFrame);
    jR.position.set(dEnd - 0.03, doorH / 2, 0); grp.add(jR);
    const jTop = new THREE.Mesh(new THREE.BoxGeometry(dw, 0.06, thick + 0.05), matDoorFrame);
    jTop.position.set((dStart + dEnd) / 2, doorH - 0.03, 0); grp.add(jTop);

    const type = d.type || 'single';
    if (type === 'pocket') {
      const leafW = dw * 0.62;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, doorH - 0.06, 0.05), matDoorPocket);
      leaf.position.set(dStart + leafW * 0.5 + 0.04, (doorH - 0.06) / 2, 0);
      grp.add(leaf);
      const track = [new THREE.Vector3(dStart - 0.15, 0.09, 0), new THREE.Vector3(dEnd + 0.15, 0.09, 0)];
      grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(track), matPocketLine));
    } else {
      const sd = d.swingDir || [0, 1];
      const dot = sd[0] * (-uz) + sd[1] * ux;
      const localSwing = dot >= 0 ? 1 : -1;
      const openAngle = 1.18;

      if (type === 'double') {
        const halfW = (dw - 0.08) / 2;
        const pivL = new THREE.Group(); pivL.position.set(dStart + 0.04, 0, 0);
        const lfL = new THREE.Mesh(new THREE.BoxGeometry(halfW, doorH - 0.06, 0.055), matDoorLeaf);
        lfL.position.set(halfW / 2, (doorH - 0.06) / 2, 0); pivL.add(lfL);
        pivL.rotation.y = -localSwing * openAngle; grp.add(pivL);
        addCadSwing(dStart + 0.04, halfW, 1, localSwing);

        const pivR = new THREE.Group(); pivR.position.set(dEnd - 0.04, 0, 0);
        const lfR = new THREE.Mesh(new THREE.BoxGeometry(halfW, doorH - 0.06, 0.055), matDoorLeaf);
        lfR.position.set(-halfW / 2, (doorH - 0.06) / 2, 0); pivR.add(lfR);
        pivR.rotation.y = localSwing * openAngle; grp.add(pivR);
        addCadSwing(dEnd - 0.04, halfW, -1, localSwing);
      } else {
        const leafW = dw - 0.08;
        const isStart = (d.hinge || 'start') === 'start';
        const hx = isStart ? dStart + 0.04 : dEnd - 0.04;
        const closedDir = isStart ? 1 : -1;
        const piv = new THREE.Group(); piv.position.set(hx, 0, 0);
        const lf = new THREE.Mesh(new THREE.BoxGeometry(leafW, doorH - 0.06, 0.055), matDoorLeaf);
        lf.position.set(closedDir * leafW / 2, (doorH - 0.06) / 2, 0); piv.add(lf);
        piv.rotation.y = -closedDir * localSwing * openAngle;
        grp.add(piv);
        addCadSwing(hx, leafW, closedDir, localSwing);
      }
    }
    cursor = dEnd;
  });
  addSolidSeg(cursor, len, 0, h);
  return grp;
}
export function addRationalGridColumns(parent, h = 3.6, yBase = 0.4) {
  [-19.4, -10, 0, 10, 19.4].forEach(x => {
    [-12.0, 0, 12.0].forEach(z => {
      if (x === 0 && z === 0) return;
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, h, 0.28), matDarkBronze); col.position.set(x, yBase + h / 2, z); parent.add(col);
    });
  });
}
const _coveGlowLineMat = new THREE.LineBasicMaterial({ color: 0xf6d39c, transparent: true, opacity: 0.38 });
export function addOrganicSlabRibbon(parent, yPos, thickness = 0.34, mat = matTravertine) {
  const shape = new THREE.Shape(); const w = 20.6, d = 13.0;
  shape.moveTo(-w + 3, -d); shape.lineTo(w - 4, -d);
  shape.quadraticCurveTo(w + 1.8, -d, w + 1.4, -d + 5);
  shape.bezierCurveTo(w + 2.4, -2, w + 0.8, 5, w - 1.2, d + 1.4);
  shape.quadraticCurveTo(8, d + 2.6, -2, d + 0.8); shape.lineTo(-w + 3, d);
  shape.quadraticCurveTo(-w - 1.2, d, -w - 0.8, d - 5); shape.lineTo(-w, -d + 4);
  shape.quadraticCurveTo(-w, -d, -w + 3, -d);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 24 });
  geo.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat); mesh.position.y = yPos + thickness; mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh);
  // Recessed warm architectural cove light strip along the underside edge
  const glowGeo = new THREE.EdgesGeometry(geo, 35);
  const glowLine = new THREE.LineSegments(glowGeo, _coveGlowLineMat);
  glowLine.position.y = yPos + thickness - 0.02;
  parent.add(glowLine);
  return mesh;
}
export function addSpiralAtrium(parent, h, includeStairs = true, offsetZ = 0) {
  const elev = new THREE.Mesh(new THREE.BoxGeometry(2.6, h, 2.6), matDarkBronze);
  elev.position.set(-4.5, 0.4 + h / 2, -2.5 + offsetZ); parent.add(elev);
  const elevFront = new THREE.Mesh(new THREE.BoxGeometry(1.6, h - 0.2, 0.14), matGlass);
  elevFront.position.set(-4.5, 0.4 + h / 2, -1.16 + offsetZ); parent.add(elevFront);
  if (includeStairs) {
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 1.65;
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 0.48), matWood);
      step.position.set(Math.cos(ang) * 2.1, 0.45 + (i / 16) * h, Math.sin(ang) * 2.1 + offsetZ);
      step.rotation.y = -ang; parent.add(step);
    }
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, h, 18), matCurvedWoodWall);
    spine.position.set(0, 0.4 + h / 2, offsetZ); parent.add(spine);
  }
}
export function addBedSet(parent, x, z, rotY = 0, size = 'king', isNanny = false) {
  const g = new THREE.Group();
  const bw = size === 'king' ? 2.2 : 1.45, bd = size === 'king' ? 2.1 : 2.0;
  const base = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.42, bd), matWood); base.position.y = 0.21; g.add(base);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.12, 0.26, bd - 0.12), isNanny ? matNannyBed : matBedFabric); mattress.position.y = 0.52; g.add(mattress);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.1, 0.08, bd * 0.42), isNanny ? matServiceTile : matBedAccent); blanket.position.set(0, 0.66, bd * 0.22); g.add(blanket);
  const hb = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.35, 1.1, 0.16), matCurvedWoodWall); hb.position.set(0, 0.56, -bd / 2 - 0.05); g.add(hb);
  g.position.set(x, 0.44, z); g.rotation.y = rotY; parent.add(g);
}
export function addBathroomFixtures(parent, x, z, hasTub = true, rotY = 0) {
  const g = new THREE.Group();
  const vanity = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.82, 0.6), matTravertine); vanity.position.set(0, 0.41, -1.2); g.add(vanity);
  const sink = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.15, 12), matPorcelain); sink.position.set(0, 0.86, -1.2); g.add(sink);
  const toilet = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.48, 0.6), matPorcelain); toilet.position.set(-0.95, 0.24, 0.7); g.add(toilet);
  const shower = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.15, 0.08), matGlass); shower.position.set(0.9, 1.08, 0.55); g.add(shower);
  if (hasTub) {
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.62, 0.6, 18), matPorcelain);
    tub.scale.set(1.3, 1, 0.82); tub.position.set(0.55, 0.31, -0.15); g.add(tub);
  }
  g.position.set(x, 0.44, z); g.rotation.y = rotY; parent.add(g);
}

const _carBodyMatCache = new Map();
const _carCabinMat = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.1, metalness: 0.85 });
const _carWheelMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.85 });
const _carHeadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeef6ff, emissiveIntensity: 0.9 });
const _carBodyGeo = new THREE.BoxGeometry(1.9, 0.6, 4.5);
const _carCabinGeo = new THREE.BoxGeometry(1.58, 0.5, 2.2);
const _carHeadGeo = new THREE.BoxGeometry(1.68, 0.1, 0.06);
const _carWheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10).rotateZ(Math.PI / 2);

export function createLuxuryCar(colorHex) {
  const car = new THREE.Group();
  let bodyMat = _carBodyMatCache.get(colorHex);
  if (!bodyMat) {
    bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.22, metalness: 0.72 });
    _carBodyMatCache.set(colorHex, bodyMat);
  }
  const body = new THREE.Mesh(_carBodyGeo, bodyMat); body.position.y = 0.54; car.add(body);
  const cabin = new THREE.Mesh(_carCabinGeo, _carCabinMat); cabin.position.set(0, 1.02, -0.15); car.add(cabin);
  const head = new THREE.Mesh(_carHeadGeo, _carHeadMat);
  head.position.set(0, 0.64, 2.26); car.add(head);
  [[-0.92, 1.35], [0.92, 1.35], [-0.92, -1.35], [0.92, -1.35]].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(_carWheelGeo, _carWheelMat); w.position.set(wx, 0.32, wz); car.add(w);
  });
  return car;
}


export function addExteriorGlassShell(parent, h = 3.3, yMid = 2.05) {
  const s = registerShell(new THREE.Mesh(new THREE.BoxGeometry(38.4, h, 0.14), matGlass)); s.position.set(0, yMid, 11.8); parent.add(s);
  const n = registerShell(new THREE.Mesh(new THREE.BoxGeometry(38.4, h, 0.14), matGlass)); n.position.set(0, yMid, -11.8); parent.add(n);
  const e = registerShell(new THREE.Mesh(new THREE.BoxGeometry(0.14, h, 23.6), matGlass)); e.position.set(19.2, yMid, 0); parent.add(e);
  const w = registerShell(new THREE.Mesh(new THREE.BoxGeometry(0.14, h, 23.6), matGlass)); w.position.set(-19.2, yMid, 0); parent.add(w);
}

// 1F — TOPOLOGY A: S-CURVE GALLERY + SUNKEN PIT + COMPACT 14.4m² NANNY CLUSTER
