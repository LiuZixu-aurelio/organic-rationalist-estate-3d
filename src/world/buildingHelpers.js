import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { scene } from '../core/scene.js';
import {
  matTravertine,
  matWood,
  matDarkBronze,
  matChampagneBronze,
  matGlass,
  matInteriorWall,
  matCurvedWoodWall,
  matWarmGlow,
  matPorcelain,
  matBedFabric,
  matBedAccent,
  matNannyBed,
  matServiceTile,
  registerShell,
} from '../core/materials.js';
import { registerReflectiveMaterial } from '../core/environment.js';
import {
  addObbObstacle,
  registerArcCollider,
  registerPolygonSurface,
} from '../core/collision.js';

const _doubleSideMatCache = new WeakMap();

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

/**
 * Build a rectangular structural floor slab with an optional circular stairwell opening.
 */
export function createFloorSlab(parent, w, thickness, d, mat, opts = {}) {
  const { holeRadius = 0, holeX = 0, holeZ = 0, planarUv = false } = opts;
  let mesh;
  if (holeRadius > 0) {
    const shape = new THREE.Shape();
    const hw = w * 0.5;
    const hd = d * 0.5;
    shape.moveTo(-hw, -hd);
    shape.lineTo(hw, -hd);
    shape.lineTo(hw, hd);
    shape.lineTo(-hw, hd);
    shape.closePath();

    const hole = new THREE.Path();
    hole.absarc(holeX, holeZ, holeRadius, 0, Math.PI * 2, true);
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: false,
      curveSegments: 32,
    });
    geo.rotateX(Math.PI / 2);

    if (planarUv) {
      const pos = geo.getAttribute('position');
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const pz = pos.getZ(i);
        uvs[i * 2] = (px + hw) / w;
        uvs[i * 2 + 1] = 1.0 - (pz + hd) / d;
      }
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }

    mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = thickness;
  } else {
    mesh = new THREE.Mesh(new THREE.BoxGeometry(w, thickness, d), mat);
    mesh.position.y = thickness * 0.5;
  }

  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.walkable = true;
  if (holeRadius > 0) {
    mesh.userData.holeRadius = holeRadius;
    mesh.userData.holeX = holeX;
    mesh.userData.holeZ = holeZ;
  }
  parent.add(mesh);

  // Bronze stairwell slab ring trim around opening
  if (holeRadius > 0) {
    let bronzeDs = _doubleSideMatCache.get(matDarkBronze);
    if (!bronzeDs) {
      bronzeDs = registerReflectiveMaterial(matDarkBronze.clone());
      bronzeDs.side = THREE.DoubleSide;
      _doubleSideMatCache.set(matDarkBronze, bronzeDs);
    }
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(holeRadius + 0.04, holeRadius + 0.04, thickness + 0.01, 36, 1, true),
      bronzeDs
    );
    ring.position.set(holeX, thickness * 0.5, holeZ);
    ring.userData.noCollide = true;
    parent.add(ring);
  }
  return mesh;
}

export function addRoomFloor(parent, x, z, w, d, mat, y = 0.42, holeOpts = null) {
  let m;
  if (holeOpts && holeOpts.holeRadius > 0) {
    const thickness = 0.06;
    const hw = w * 0.5;
    const hd = d * 0.5;
    const shape = new THREE.Shape();
    shape.moveTo(-hw, -hd);
    shape.lineTo(hw, -hd);
    shape.lineTo(hw, hd);
    shape.lineTo(-hw, hd);
    shape.closePath();

    const relHoleX = (holeOpts.holeX || 0) - x;
    const relHoleZ = (holeOpts.holeZ || 0) - z;
    const hole = new THREE.Path();
    hole.absarc(relHoleX, relHoleZ, holeOpts.holeRadius, 0, Math.PI * 2, true);
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 32 });
    geo.rotateX(Math.PI / 2);
    m = new THREE.Mesh(geo, mat);
    m.position.set(x, y + thickness * 0.5, z);
    m.userData.holeRadius = holeOpts.holeRadius;
    m.userData.holeX = relHoleX;
    m.userData.holeZ = relHoleZ;
  } else {
    m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), mat);
    m.position.set(x, y, z);
  }
  m.receiveShadow = true;
  m.userData.walkable = true;
  parent.add(m);
  return m;
}

export function addPartition(parent, x, z, w, d, h = 3.2, mat = matInteriorWall, yBase = 0.4) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, yBase + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function addCurvedWall(parent, cx, cz, radius, startAng, endAng, h = 3.2, mat = matCurvedWoodWall, yBase = 0.4) {
  let dsMat = _doubleSideMatCache.get(mat);
  if (!dsMat) {
    dsMat = mat.clone();
    dsMat.side = THREE.DoubleSide;
    if (mat.userData && mat.userData.worldUV) dsMat.userData.worldUV = true;
    _doubleSideMatCache.set(mat, dsMat);
  }
  const span = endAng - startAng;
  const segs = Math.max(24, Math.round(Math.abs(span) * radius * 3.5));
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, h, segs, 1, true, startAng, span), dsMat);
  m.position.set(cx, yBase + h / 2, cz);
  m.userData.noCollide = true;
  parent.add(m);

  // Exact curved arc collision so interiors of rotundas/pods remain walkable
  registerArcCollider({
    parent,
    lx: cx,
    lz: cz,
    radius,
    halfThick: 0.11,
    startAng,
    endAng,
    lyMin: yBase,
    lyMax: yBase + h,
    convention: 'cylinder',
    tag: 'curvedWall',
  });

  // Architectural bronze top/bottom tracks & vertical mullions on curved glass walls (e.g. 2F Piano Rotunda)
  if (mat === matGlass) {
    let bronzeDs = _doubleSideMatCache.get(matDarkBronze);
    if (!bronzeDs) {
      bronzeDs = matDarkBronze.clone();
      bronzeDs.side = THREE.DoubleSide;
      _doubleSideMatCache.set(matDarkBronze, bronzeDs);
    }
    const botTrack = new THREE.Mesh(
      new THREE.CylinderGeometry(radius + 0.02, radius + 0.02, 0.07, segs, 1, true, startAng, span),
      bronzeDs
    );
    botTrack.position.set(cx, yBase + 0.035, cz);
    botTrack.userData.noCollide = true;
    parent.add(botTrack);

    const topTrack = new THREE.Mesh(
      new THREE.CylinderGeometry(radius + 0.02, radius + 0.02, 0.08, segs, 1, true, startAng, span),
      bronzeDs
    );
    topTrack.position.set(cx, yBase + h - 0.04, cz);
    topTrack.userData.noCollide = true;
    parent.add(topTrack);

    const mullionCount = Math.max(2, Math.round((Math.abs(span) * radius) / 1.65));
    for (let i = 0; i <= mullionCount; i++) {
      const a = startAng + (span * i) / mullionCount;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.08), matDarkBronze);
      post.position.set(cx + Math.sin(a) * radius, yBase + h * 0.5, cz + Math.cos(a) * radius);
      post.rotation.y = a;
      post.userData.noCollide = true;
      parent.add(post);
    }
  } else if (h <= 1.35) {
    // Low curved balustrade cap rail (e.g. 2F atrium gallery)
    let bronzeDs = _doubleSideMatCache.get(matDarkBronze);
    if (!bronzeDs) {
      bronzeDs = matDarkBronze.clone();
      bronzeDs.side = THREE.DoubleSide;
      _doubleSideMatCache.set(matDarkBronze, bronzeDs);
    }
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(radius + 0.025, radius + 0.025, 0.055, segs, 1, true, startAng, span),
      bronzeDs
    );
    cap.position.set(cx, yBase + h + 0.01, cz);
    cap.userData.noCollide = true;
    parent.add(cap);
  }
  return m;
}

export const matUndergroundGlass = new THREE.MeshStandardMaterial({
  color: 0x6ea8d8,
  roughness: 0.22,
  metalness: 0.18,
  transparent: true,
  opacity: 0.20,
  side: THREE.DoubleSide,
  depthWrite: false,
});
export const matDoorLeaf = new THREE.MeshStandardMaterial({
  color: 0x7c5838,
  roughness: 0.42,
  metalness: 0.10,
  envMapIntensity: 0.75,
});
export const matDoorPocket = new THREE.MeshStandardMaterial({
  color: 0x89aec4,
  roughness: 0.18,
  metalness: 0.28,
  transparent: true,
  opacity: 0.62,
  envMapIntensity: 1.4,
});
export const matDoorFrame = new THREE.MeshStandardMaterial({
  color: 0x26211d,
  roughness: 0.34,
  metalness: 0.74,
  envMapIntensity: 1.1,
});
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

  const isGlassWall = mat === matGlass;
  const doorH = Math.min(2.25, h - 0.25);
  const sorted = [...doors].sort((a, b) => a.pos - b.pos);
  let cursor = 0;

  const addSolidSeg = (s0, s1, y0, segH) => {
    const w = s1 - s0;
    if (w <= 0.02 || segH <= 0.02) return;
    const midS = (s0 + s1) / 2;

    if (isGlassWall) {
      // Framed interior architectural glass partition: bronze tracks + vertical mullions + glass panel
      const paneThickness = Math.min(0.05, thick * 0.45);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, segH, paneThickness), mat);
      m.position.set(midS, y0 + segH / 2, 0);
      grp.add(m);

      // Invisible full-thickness collider proxy so thin glass partitions cannot be clipped through
      const proxy = new THREE.Mesh(new THREE.BoxGeometry(w, segH, Math.max(0.18, thick)), mat);
      proxy.position.set(midS, y0 + segH / 2, 0);
      proxy.userData.colliderOnly = true;
      grp.add(proxy);

      const frameDepth = Math.max(0.09, thick * 0.72);
      const botRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.065, frameDepth), matDarkBronze);
      botRail.position.set(midS, y0 + 0.0325, 0);
      botRail.userData.noCollide = true;
      grp.add(botRail);

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, frameDepth), matDarkBronze);
      topRail.position.set(midS, y0 + segH - 0.035, 0);
      topRail.userData.noCollide = true;
      grp.add(topRail);

      if (y0 === 0 && segH > 1.2) {
        const bays = Math.max(1, Math.round(w / 1.75));
        for (let b = 0; b <= bays; b++) {
          const mx = s0 + (w * b) / bays;
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.048, segH, frameDepth), matDarkBronze);
          post.position.set(mx, y0 + segH / 2, 0);
          post.userData.noCollide = true;
          grp.add(post);
        }
      }
    } else {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, segH, thick), mat);
      m.position.set(midS, y0 + segH / 2, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      grp.add(m);

      // Dark-bronze architectural shadow-gap skirting baseboard along floor level
      if (y0 === 0 && segH > 0.6 && w > 0.14) {
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(w - 0.01, 0.075, thick + 0.016), matDarkBronze);
        skirt.position.set(midS, 0.038, 0);
        skirt.userData.noCollide = true;
        grp.add(skirt);
      }
    }
  };

  const addDoorHandle = (parentLeaf, xPos, yPos) => {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.024, 0.14), matChampagneBronze);
    handle.position.set(xPos, yPos, 0);
    handle.userData.noCollide = true;
    parentLeaf.add(handle);
  };

  sorted.forEach(d => {
    const dw = d.width || (d.type === 'double' ? 1.6 : 0.95);
    const dStart = Math.max(0.12, Math.min(len - dw - 0.12, d.pos - dw / 2));
    const dEnd = dStart + dw;
    addSolidSeg(cursor, dStart, 0, h);
    addSolidSeg(dStart, dEnd, doorH, h - doorH);

    const jL = new THREE.Mesh(new THREE.BoxGeometry(0.055, doorH, thick + 0.045), matDoorFrame);
    jL.position.set(dStart + 0.027, doorH / 2, 0);
    jL.userData.noCollide = true;
    grp.add(jL);

    const jR = new THREE.Mesh(new THREE.BoxGeometry(0.055, doorH, thick + 0.045), matDoorFrame);
    jR.position.set(dEnd - 0.027, doorH / 2, 0);
    jR.userData.noCollide = true;
    grp.add(jR);

    const jTop = new THREE.Mesh(new THREE.BoxGeometry(dw, 0.06, thick + 0.045), matDoorFrame);
    jTop.position.set((dStart + dEnd) / 2, doorH - 0.03, 0);
    jTop.userData.noCollide = true;
    grp.add(jTop);

    const type = d.type || 'single';
    if (type === 'pocket') {
      // Slid-open architectural pocket door: mostly recessed into wall pocket so doorway is clear to walk through
      const peekW = Math.min(0.18, dw * 0.2);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(peekW, doorH - 0.06, 0.048), matDoorPocket);
      leaf.position.set(dStart + peekW * 0.5 + 0.04, (doorH - 0.06) / 2, 0);
      leaf.userData.noCollide = true;
      grp.add(leaf);

      const pull = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.28, 0.08), matChampagneBronze);
      pull.position.set(dStart + peekW + 0.01, 1.02, 0);
      pull.userData.noCollide = true;
      grp.add(pull);
    } else {
      const sd = d.swingDir || [0, 1];
      const dot = sd[0] * (-uz) + sd[1] * ux;
      const localSwing = dot >= 0 ? 1 : -1;
      const openAngle = 1.26;

      if (type === 'double') {
        const halfW = (dw - 0.08) / 2;
        const pivL = new THREE.Group();
        pivL.position.set(dStart + 0.04, 0, 0);
        pivL.userData.noCollide = true;
        const lfL = new THREE.Mesh(new THREE.BoxGeometry(halfW, doorH - 0.06, 0.055), matDoorLeaf);
        lfL.position.set(halfW / 2, (doorH - 0.06) / 2, 0);
        lfL.userData.noCollide = true;
        addDoorHandle(lfL, halfW * 0.36, 0);
        pivL.add(lfL);
        pivL.rotation.y = -localSwing * openAngle;
        grp.add(pivL);

        const pivR = new THREE.Group();
        pivR.position.set(dEnd - 0.04, 0, 0);
        pivR.userData.noCollide = true;
        const lfR = new THREE.Mesh(new THREE.BoxGeometry(halfW, doorH - 0.06, 0.055), matDoorLeaf);
        lfR.position.set(-halfW / 2, (doorH - 0.06) / 2, 0);
        lfR.userData.noCollide = true;
        addDoorHandle(lfR, -halfW * 0.36, 0);
        pivR.add(lfR);
        pivR.rotation.y = localSwing * openAngle;
        grp.add(pivR);
      } else {
        const leafW = dw - 0.08;
        const isStart = (d.hinge || 'start') === 'start';
        const hx = isStart ? dStart + 0.04 : dEnd - 0.04;
        const closedDir = isStart ? 1 : -1;
        const piv = new THREE.Group();
        piv.position.set(hx, 0, 0);
        piv.userData.noCollide = true;
        const lf = new THREE.Mesh(new THREE.BoxGeometry(leafW, doorH - 0.06, 0.055), matDoorLeaf);
        lf.position.set((closedDir * leafW) / 2, (doorH - 0.06) / 2, 0);
        lf.userData.noCollide = true;
        addDoorHandle(lf, closedDir * leafW * 0.36, 0);
        piv.add(lf);
        piv.rotation.y = -closedDir * localSwing * openAngle;
        grp.add(piv);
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
      if (x === 0 && z === 12.0 && h > 3.9) return; // 1F Grand South Double-Door Entrance clear span
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.30, h, 0.30), matDarkBronze);
      col.position.set(x, yBase + h / 2, z);
      col.castShadow = true;
      parent.add(col);
      // Subtle champagne-bronze column base & capital collars
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.34), matChampagneBronze);
      collar.position.set(x, yBase + 0.03, z);
      collar.userData.noCollide = true;
      parent.add(collar);
    });
  });
}

const _coveGlowLineMat = new THREE.LineBasicMaterial({ color: 0xf8d7a0, transparent: true, opacity: 0.48 });

export function addOrganicSlabRibbon(parent, yPos, thickness = 0.34, mat = matTravertine, opts = {}) {
  const { holeRadius = 0, holeX = 0, holeZ = 0, isWalkableRoof = false, addParapet = false } = opts;
  const shape = new THREE.Shape(); const w = 20.6, d = 13.0;
  shape.moveTo(-w + 3, -d); shape.lineTo(w - 4, -d);
  shape.quadraticCurveTo(w + 1.8, -d, w + 1.4, -d + 5);
  shape.bezierCurveTo(w + 2.4, -2, w + 0.8, 5, w - 1.2, d + 1.4);
  shape.quadraticCurveTo(8, d + 2.6, -2, d + 0.8); shape.lineTo(-w + 3, d);
  shape.quadraticCurveTo(-w - 1.2, d, -w - 0.8, d - 5); shape.lineTo(-w, -d + 4);
  shape.quadraticCurveTo(-w, -d, -w + 3, -d);

  const perimeterPts = shape.getPoints(44).map((p) => [p.x, p.y]);

  if (holeRadius > 0) {
    const hole = new THREE.Path();
    hole.absarc(holeX, holeZ, holeRadius, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 24 });
  geo.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = yPos + thickness;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.noCollide = true;
  parent.add(mesh);

  // Dark bronze fascia drip-edge band around slab perimeter
  const glowGeo = new THREE.EdgesGeometry(geo, 35);
  const glowLine = new THREE.LineSegments(glowGeo, _coveGlowLineMat);
  glowLine.position.y = yPos + thickness - 0.02;
  glowLine.userData.noCollide = true;
  parent.add(glowLine);

  if (isWalkableRoof) {
    registerPolygonSurface({
      parent,
      points: perimeterPts,
      lyTop: yPos + thickness,
    });
  }

  // Optional 1.08m tempered-glass & dark-bronze perimeter roof parapet balustrade
  if (addParapet && perimeterPts.length > 3) {
    const railY0 = yPos + thickness;
    const railH = 1.08;
    const insetScale = 0.982;
    const pts = perimeterPts.map(([px, pz]) => [px * insetScale, pz * insetScale]);

    for (let i = 0; i < pts.length; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[(i + 1) % pts.length];
      const segDx = x1 - x0;
      const segDz = z1 - z0;
      const segLen = Math.hypot(segDx, segDz);
      if (segLen < 0.15) continue;

      const midX = (x0 + x1) * 0.5;
      const midZ = (z0 + z1) * 0.5;
      const ang = Math.atan2(-segDz, segDx);

      const pane = new THREE.Mesh(new THREE.BoxGeometry(segLen, railH - 0.12, 0.045), matGlass);
      pane.position.set(midX, railY0 + railH * 0.5, midZ);
      pane.rotation.y = ang;
      pane.userData.noCollide = true;
      parent.add(pane);

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.04, 0.055, 0.085), matDarkBronze);
      topBar.position.set(midX, railY0 + railH, midZ);
      topBar.rotation.y = ang;
      topBar.userData.noCollide = true;
      parent.add(topBar);

      const baseShoe = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.03, 0.08, 0.095), matDarkBronze);
      baseShoe.position.set(midX, railY0 + 0.04, midZ);
      baseShoe.rotation.y = ang;
      baseShoe.userData.noCollide = true;
      parent.add(baseShoe);

      if (i % 2 === 0) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, railH, 8), matDarkBronze);
        post.position.set(x0, railY0 + railH * 0.5, z0);
        post.userData.noCollide = true;
        parent.add(post);
      }

      // Collider proxy for roof parapet segment
      const wallProxy = new THREE.Mesh(new THREE.BoxGeometry(segLen, railH + 0.3, 0.22), matDarkBronze);
      wallProxy.position.set(midX, railY0 + (railH + 0.3) * 0.5, midZ);
      wallProxy.rotation.y = ang;
      wallProxy.userData.colliderOnly = true;
      parent.add(wallProxy);
    }
  }

  return mesh;
}

/**
 * Panoramic Glass & Dark-Bronze Architectural Elevator Core (stairs are now built in `src/world/stairs.js`).
 */
export function addSpiralAtrium(parent, h, _includeStairs = true, offsetZ = 0) {
  const cx = -4.5;
  const cz = -2.5 + offsetZ;
  const y0 = 0.4;

  // Solid rear & side structural elevator shaft with openable south landing portal!
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.6, h, 0.22), matDarkBronze);
  backWall.position.set(cx, y0 + h / 2, cz - 1.22);
  parent.add(backWall);

  [-1.22, 1.22].forEach((dx) => {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.10, h - 0.16, 2.34), matGlass);
    sideGlass.position.set(cx + dx, y0 + h / 2, cz);
    sideGlass.userData.noCollide = true;
    parent.add(sideGlass);

    // Side wall collider proxy so player stays safely inside shaft walls
    const sideCol = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 2.52), matDarkBronze);
    sideCol.position.set(cx + dx, y0 + h / 2, cz);
    sideCol.userData.colliderOnly = true;
    parent.add(sideCol);
  });

  // 4 corner structural bronze H-columns
  [[-1.26, -1.26], [1.26, -1.26], [-1.26, 1.26], [1.26, 1.26]].forEach(([dx, dz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, 0.16), matDarkBronze);
    post.position.set(cx + dx, y0 + h / 2, cz + dz);
    post.userData.noCollide = true;
    parent.add(post);
  });

  // Transom glass & bronze header above the 2.30m elevator landing doorway
  const doorH = Math.min(2.32, h - 0.28);
  const transomH = Math.max(0.14, h - doorH);
  const transom = new THREE.Mesh(new THREE.BoxGeometry(2.36, transomH, 0.12), matDarkBronze);
  transom.position.set(cx, y0 + doorH + transomH * 0.5, cz + 1.24);
  transom.userData.noCollide = true;
  parent.add(transom);

  const header = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.22, 2.68), matDarkBronze);
  header.position.set(cx, y0 + h - 0.11, cz);
  header.userData.noCollide = true;
  parent.add(header);

  // Illuminated hall arrival lantern + champagne-bronze exterior call button panel
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.07), matWarmGlow);
  lantern.position.set(cx, y0 + doorH + 0.08, cz + 1.32);
  lantern.userData.noCollide = true;
  parent.add(lantern);

  const callPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.04), matChampagneBronze);
  callPlate.position.set(cx + 1.36, y0 + 1.22, cz + 1.28);
  callPlate.userData.noCollide = true;
  parent.add(callPlate);
  const callBtn = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), matWarmGlow);
  callBtn.position.set(cx + 1.36, y0 + 1.24, cz + 1.30);
  callBtn.userData.noCollide = true;
  parent.add(callBtn);
}

export function addBedSet(parent, x, z, rotY = 0, size = 'king', isNanny = false) {
  const g = new THREE.Group();
  const bw = size === 'king' ? 2.2 : 1.45, bd = size === 'king' ? 2.1 : 2.0;
  const base = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.42, bd), matWood); base.position.y = 0.21; g.add(base);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.12, 0.26, bd - 0.12), isNanny ? matNannyBed : matBedFabric); mattress.position.y = 0.52; g.add(mattress);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.1, 0.08, bd * 0.42), isNanny ? matServiceTile : matBedAccent); blanket.position.set(0, 0.66, bd * 0.22); blanket.userData.noCollide = true; g.add(blanket);
  // Plush pillows
  const pillowCount = size === 'king' ? 2 : 1;
  for (let p = 0; p < pillowCount; p++) {
    const px = size === 'king' ? (p === 0 ? -0.52 : 0.52) : 0;
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.42), matPorcelain);
    pillow.position.set(px, 0.70, -bd * 0.34);
    pillow.userData.noCollide = true;
    g.add(pillow);
  }
  const hb = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.35, 1.12, 0.16), matCurvedWoodWall); hb.position.set(0, 0.56, -bd / 2 - 0.05); hb.userData.noCollide = true; g.add(hb);
  g.position.set(x, 0.44, z); g.rotation.y = rotY; parent.add(g);
}

export function addBathroomFixtures(parent, x, z, hasTub = true, rotY = 0) {
  const g = new THREE.Group();
  const vanity = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.82, 0.6), matTravertine); vanity.position.set(0, 0.41, -1.2); g.add(vanity);
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.05), matGlass); mirror.position.set(0, 1.42, -1.46); mirror.userData.noCollide = true; g.add(mirror);
  const mirrorGlow = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.04, 0.06), matWarmGlow); mirrorGlow.position.set(0, 1.92, -1.46); mirrorGlow.userData.noCollide = true; g.add(mirrorGlow);
  const sink = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.15, 12), matPorcelain); sink.position.set(0, 0.86, -1.2); sink.userData.noCollide = true; g.add(sink);
  const faucet = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.16), matChampagneBronze); faucet.position.set(0, 0.96, -1.36); faucet.userData.noCollide = true; g.add(faucet);
  // Toiletries dispenser & folded vanity towel
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.16, 8), matDarkBronze); bottle.position.set(0.45, 0.90, -1.24); bottle.userData.noCollide = true; g.add(bottle);
  const handTowel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.22), matBedFabric); handTowel.position.set(-0.52, 0.85, -1.20); handTowel.userData.noCollide = true; g.add(handTowel);
  // Towel rail bar on side
  const towelBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.56, 8), matChampagneBronze);
  towelBar.rotation.z = Math.PI / 2; towelBar.position.set(-0.95, 1.15, -0.35); towelBar.userData.noCollide = true; g.add(towelBar);
  const bathTowel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.05), matBedAccent);
  bathTowel.position.set(-0.95, 0.90, -0.35); bathTowel.userData.noCollide = true; g.add(bathTowel);

  const toilet = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.48, 0.6), matPorcelain); toilet.position.set(-0.95, 0.24, 0.7); g.add(toilet);
  const shower = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.15, 0.06), matGlass); shower.position.set(0.9, 1.08, 0.55); g.add(shower);
  const showerFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.05, 0.08), matDarkBronze); showerFrame.position.set(0.9, 2.14, 0.55); showerFrame.userData.noCollide = true; g.add(showerFrame);
  // Rain shower riser pipe & overhead disc
  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.25, 8), matChampagneBronze);
  riser.position.set(1.22, 1.55, 1.05); riser.userData.noCollide = true; g.add(riser);
  const rainHead = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.025, 12), matChampagneBronze);
  rainHead.position.set(1.06, 2.16, 0.96); rainHead.userData.noCollide = true; g.add(rainHead);

  if (hasTub) {
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.62, 0.6, 18), matPorcelain);
    tub.scale.set(1.3, 1, 0.82); tub.position.set(0.55, 0.31, -0.15); g.add(tub);
  }
  g.position.set(x, 0.44, z); g.rotation.y = rotY; parent.add(g);
}

const _carBodyMatCache = new Map();
const _carCabinMat = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.06, metalness: 0.90, envMapIntensity: 1.25 })
);
const _carCarbonMat = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.42, metalness: 0.35 });
const _carWheelMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.85 });
const _carRimMat = registerReflectiveMaterial(
  new THREE.MeshStandardMaterial({ color: 0xd8dee6, roughness: 0.18, metalness: 0.92, envMapIntensity: 1.15 })
);
const _carCaliperMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.35 });
const _carHeadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeef6ff, emissiveIntensity: 1.25 });
const _carTailMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xef4444, emissiveIntensity: 1.1 });

// Sculpted aerodynamic 2D side silhouettes extruded across car width (GTA5 Vinewood supercar / executive sedan / luxury SUV!)
function buildSculptedCarBodyGeo(style = 'supercar') {
  const s = new THREE.Shape();
  if (style === 'suv') {
    s.moveTo(-2.30, 0.34);
    s.lineTo(2.26, 0.34);
    s.lineTo(2.38, 0.56);
    s.lineTo(2.32, 0.92);
    s.lineTo(1.22, 1.02);
    s.lineTo(0.62, 1.56);
    s.lineTo(-1.58, 1.54);
    s.lineTo(-2.22, 1.06);
    s.lineTo(-2.34, 0.62);
    s.closePath();
  } else if (style === 'sedan') {
    s.moveTo(-2.34, 0.28);
    s.lineTo(2.32, 0.28);
    s.lineTo(2.42, 0.48);
    s.lineTo(2.28, 0.78);
    s.lineTo(1.10, 0.88);
    s.lineTo(0.42, 1.32);
    s.lineTo(-0.98, 1.30);
    s.lineTo(-1.74, 0.92);
    s.lineTo(-2.34, 0.80);
    s.closePath();
  } else {
    // Low-slung mid-engine GTA5 flagship supercar
    s.moveTo(-2.28, 0.22);
    s.lineTo(2.28, 0.22);
    s.lineTo(2.46, 0.36);
    s.lineTo(2.16, 0.64);
    s.lineTo(1.12, 0.76);
    s.lineTo(0.32, 1.15);
    s.lineTo(-0.68, 1.14);
    s.lineTo(-1.78, 0.82);
    s.lineTo(-2.28, 0.76);
    s.closePath();
  }
  const width = style === 'suv' ? 1.98 : 1.92;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  // Extrude runs along +Z; rotate so profile X -> car forward +Z, extrude depth -> car width X!
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

const _carBodyGeos = {
  supercar: buildSculptedCarBodyGeo('supercar'),
  sedan: buildSculptedCarBodyGeo('sedan'),
  suv: buildSculptedCarBodyGeo('suv'),
};
const _carCabinGeos = {
  supercar: new THREE.BoxGeometry(1.52, 0.36, 1.72),
  sedan: new THREE.BoxGeometry(1.58, 0.42, 2.05),
  suv: new THREE.BoxGeometry(1.66, 0.48, 2.55),
};
const _carSplitterGeo = new THREE.BoxGeometry(1.96, 0.07, 4.66);
const _carWingGeo = new THREE.BoxGeometry(1.82, 0.05, 0.32);
const _carMirrorGeo = new THREE.BoxGeometry(0.18, 0.08, 0.14);
const _carHeadGeo = new THREE.BoxGeometry(1.76, 0.07, 0.08);
const _carExhaustGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.14, 8).rotateX(Math.PI / 2);
const _carWheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.27, 14).rotateZ(Math.PI / 2);
const _carRimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.285, 10).rotateZ(Math.PI / 2);
const _carCaliperGeo = new THREE.BoxGeometry(0.10, 0.14, 0.10);

export function createLuxuryCar(colorHex, style = 'supercar') {
  const car = new THREE.Group();
  let bodyMat = _carBodyMatCache.get(colorHex);
  if (!bodyMat) {
    bodyMat = registerReflectiveMaterial(
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.14, metalness: 0.82, envMapIntensity: 1.25 })
    );
    _carBodyMatCache.set(colorHex, bodyMat);
  }
  const body = new THREE.Mesh(_carBodyGeos[style] || _carBodyGeos.supercar, bodyMat);
  car.add(body);

  // Carbon-fiber lower aero splitter & diffuser sill
  const splitter = new THREE.Mesh(_carSplitterGeo, _carCarbonMat);
  splitter.position.set(0, style === 'suv' ? 0.32 : 0.20, 0.04);
  splitter.userData.noCollide = true;
  car.add(splitter);

  // Tinted panoramic glass greenhouse canopy
  const cabinY = style === 'suv' ? 1.28 : (style === 'sedan' ? 1.08 : 0.94);
  const cabinZ = style === 'suv' ? -0.35 : (style === 'sedan' ? -0.22 : -0.14);
  const cabin = new THREE.Mesh(_carCabinGeos[style] || _carCabinGeos.supercar, _carCabinMat);
  cabin.position.set(0, cabinY, cabinZ);
  cabin.userData.noCollide = true;
  car.add(cabin);

  if (style === 'supercar') {
    const wing = new THREE.Mesh(_carWingGeo, _carCarbonMat);
    wing.position.set(0, 0.94, -2.14);
    wing.userData.noCollide = true;
    car.add(wing);
  }

  [-1.04, 1.04].forEach((mx) => {
    const mir = new THREE.Mesh(_carMirrorGeo, bodyMat);
    mir.position.set(mx, style === 'suv' ? 1.12 : 0.86, 0.56);
    mir.userData.noCollide = true;
    car.add(mir);
  });

  // Sharp LED DRL headlights + full-width rear LED taillight bar + twin chrome exhausts
  const head = new THREE.Mesh(_carHeadGeo, _carHeadMat);
  head.position.set(0, style === 'suv' ? 0.78 : 0.52, 2.38);
  head.userData.noCollide = true;
  car.add(head);

  const tail = new THREE.Mesh(_carHeadGeo, _carTailMat);
  tail.position.set(0, style === 'suv' ? 0.86 : 0.68, -2.30);
  tail.userData.noCollide = true;
  car.add(tail);

  [-0.58, 0.58].forEach((ex) => {
    const exh = new THREE.Mesh(_carExhaustGeo, _carRimMat);
    exh.position.set(ex, style === 'suv' ? 0.34 : 0.26, -2.32);
    exh.userData.noCollide = true;
    car.add(exh);
  });

  // 4 wide sport tires + metallic rims + red brake calipers
  const wheelY = style === 'suv' ? 0.37 : 0.34;
  [[-0.95, 1.42], [0.95, 1.42], [-0.95, -1.38], [0.95, -1.38]].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(_carWheelGeo, _carWheelMat);
    w.position.set(wx, wheelY, wz); w.userData.noCollide = true; car.add(w);
    const r = new THREE.Mesh(_carRimGeo, _carRimMat);
    r.position.set(wx, wheelY, wz); r.userData.noCollide = true; car.add(r);
    const cal = new THREE.Mesh(_carCaliperGeo, _carCaliperMat);
    cal.position.set(wx * 0.94, wheelY + 0.04, wz - 0.12); cal.userData.noCollide = true; car.add(cal);
  });
  return car;
}

/**
 * Hardware-instanced GTA5 luxury car fleet for B1 68-bay garage:
 * Renders 45+ sculpted supercars/sedans/SUVs in ~6 GPU Draw Calls total!
 */
export function buildInstancedGarageFleet(parent, placements) {
  if (!placements || placements.length === 0) return null;
  const fleetGroup = new THREE.Group();
  fleetGroup.userData.dynamic = true; // Skip static merge; already hardware-instanced!
  fleetGroup.userData.noCollide = true;

  const byStyle = { supercar: [], sedan: [], suv: [] };
  placements.forEach((p) => {
    const st = byStyle[p.style] ? p.style : 'supercar';
    byStyle[st].push(p);
  });

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const instBodyMat = registerReflectiveMaterial(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.14, metalness: 0.80, envMapIntensity: 1.2 })
  );

  // 1) Per-style instanced sculpted bodies (3 draw calls max for all 45+ car bodies!)
  for (const [style, list] of Object.entries(byStyle)) {
    if (list.length === 0) continue;
    const im = new THREE.InstancedMesh(_carBodyGeos[style], instBodyMat, list.length);
    im.receiveShadow = true;
    list.forEach((p, idx) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.rotY || 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      im.setMatrixAt(idx, dummy.matrix);
      im.setColorAt(idx, color.setHex(p.color));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    fleetGroup.add(im);
  }

  // 2) Shared instanced tinted cabins, headlights, taillights & wheels across ALL cars (4 draw calls!)
  const total = placements.length;
  const imCabin = new THREE.InstancedMesh(_carCabinGeos.sedan, _carCabinMat, total);
  const imHead = new THREE.InstancedMesh(_carHeadGeo, _carHeadMat, total);
  const imTail = new THREE.InstancedMesh(_carHeadGeo, _carTailMat, total);
  const imWheel = new THREE.InstancedMesh(_carWheelGeo, _carWheelMat, total * 4);
  const imRim = new THREE.InstancedMesh(_carRimGeo, _carRimMat, total * 4);

  const wheelOffsets = [[-0.95, 1.42], [0.95, 1.42], [-0.95, -1.38], [0.95, -1.38]];
  const localMat = new THREE.Matrix4();
  const baseMat = new THREE.Matrix4();

  placements.forEach((p, i) => {
    const ry = p.rotY || 0;
    const isSuv = p.style === 'suv';
    const isSup = p.style === 'supercar';
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    baseMat.copy(dummy.matrix);

    // Cabin
    localMat.makeTranslation(0, isSuv ? 1.26 : (isSup ? 0.94 : 1.08), isSuv ? -0.32 : -0.20);
    imCabin.setMatrixAt(i, baseMat.clone().multiply(localMat));
    // Headlights & Taillights
    localMat.makeTranslation(0, isSuv ? 0.78 : 0.54, 2.36);
    imHead.setMatrixAt(i, baseMat.clone().multiply(localMat));
    localMat.makeTranslation(0, isSuv ? 0.86 : 0.68, -2.30);
    imTail.setMatrixAt(i, baseMat.clone().multiply(localMat));

    // 4 wheels & rims
    const wy = isSuv ? 0.37 : 0.34;
    for (let w = 0; w < 4; w++) {
      localMat.makeTranslation(wheelOffsets[w][0], wy, wheelOffsets[w][1]);
      const wm = baseMat.clone().multiply(localMat);
      imWheel.setMatrixAt(i * 4 + w, wm);
      imRim.setMatrixAt(i * 4 + w, wm);
    }

    // Register static OBB collider proxy for each parked car so player never clips through!
    const colProxy = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.35, 4.6), _carCarbonMat);
    colProxy.position.set(p.x, p.y + 0.70, p.z);
    colProxy.rotation.y = ry;
    colProxy.userData.colliderOnly = true;
    parent.add(colProxy);
  });

  [imCabin, imHead, imTail, imWheel, imRim].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    fleetGroup.add(im);
  });

  parent.add(fleetGroup);
  return fleetGroup;
}

function pushBoxGeo(arr, w, h, d, x, y, z) {
  if (w <= 0.005 || h <= 0.005 || d <= 0.005) return;
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  arr.push(g);
}

/**
 * Architectural Mullioned Glass Curtain Wall System:
 * - Anodized dark-bronze structural mullions (~2.4m rhythm), sill curbs, header & upper transom bars
 * - Brushed champagne-bronze inner glazing pressure beads
 * - Reflective low-iron tempered glass bays (`matGlass` + sky IBL)
 * - Supports doorway openings (`openings: { south, north, east, west }`)
 * - Pre-merged into just 3 shell-registered VBO meshes per floor + exact collider proxies!
 */
export function addCurtainWall(parent, h = 3.3, yMid = 2.05, opts = {}) {
  const xMin = opts.xMin !== undefined ? opts.xMin : -19.2;
  const xMax = opts.xMax !== undefined ? opts.xMax : 19.2;
  const zMin = opts.zMin !== undefined ? opts.zMin : -11.8;
  const zMax = opts.zMax !== undefined ? opts.zMax : 11.8;
  const bayTarget = opts.bayWidth || 2.4;
  const openings = opts.openings || {};

  const y0 = yMid - h * 0.5;
  const y1 = yMid + h * 0.5;
  const sillH = 0.09;
  const headH = 0.10;
  const transomY = y0 + h * 0.74;

  const bronzeGeos = [];
  const accentGeos = [];
  const glassGeos = [];

  function buildFacade(axis, fixedCoord, cMin, cMax, wallOpenings = []) {
    const sorted = [...wallOpenings]
      .map((o) => ({
        start: Math.max(cMin + 0.15, o.start),
        end: Math.min(cMax - 0.15, o.end),
        doorH: Math.min(h - 0.25, o.doorH || 2.55),
        buildPortal: o.buildPortal !== false,
        addPatioDoors: Boolean(o.addPatioDoors),
      }))
      .filter((o) => o.end > o.start + 0.2)
      .sort((a, b) => a.start - b.start);

    const addBoxAlongWall = (targetArr, spanCenter, spanLen, yCenter, boxH, depth) => {
      if (axis === 'x') {
        pushBoxGeo(targetArr, spanLen, boxH, depth, spanCenter, yCenter, fixedCoord);
      } else {
        pushBoxGeo(targetArr, depth, boxH, spanLen, fixedCoord, yCenter, spanCenter);
      }
    };

    const addColliderSpan = (s0, s1, cy, ch) => {
      const len = s1 - s0;
      if (len <= 0.05 || ch <= 0.05) return;
      const mid = (s0 + s1) * 0.5;
      const proxy = new THREE.Mesh(
        axis === 'x' ? new THREE.BoxGeometry(len, ch, 0.24) : new THREE.BoxGeometry(0.24, ch, len),
        matDarkBronze
      );
      if (axis === 'x') proxy.position.set(mid, cy, fixedCoord);
      else proxy.position.set(fixedCoord, cy, mid);
      proxy.userData.colliderOnly = true;
      parent.add(proxy);
    };

    const buildSolidCurtainSpan = (s0, s1) => {
      const len = s1 - s0;
      if (len <= 0.08) return;
      const mid = (s0 + s1) * 0.5;

      // Continuous sill curb, header rail & upper architectural transom
      addBoxAlongWall(bronzeGeos, mid, len, y0 + sillH * 0.5, sillH, 0.18);
      addBoxAlongWall(bronzeGeos, mid, len, y1 - headH * 0.5, headH, 0.18);
      addBoxAlongWall(bronzeGeos, mid, len, transomY, 0.048, 0.16);
      addBoxAlongWall(accentGeos, mid, len, y0 + sillH + 0.015, 0.024, 0.14);

      const bays = Math.max(1, Math.round(len / bayTarget));
      const bayW = len / bays;
      const glassH = h - sillH - headH;
      const glassMidY = y0 + sillH + glassH * 0.5;

      for (let i = 0; i <= bays; i++) {
        const mc = s0 + i * bayW;
        addBoxAlongWall(bronzeGeos, mc, 0.068, yMid, h, 0.18);
        addBoxAlongWall(accentGeos, mc, 0.026, glassMidY, glassH, 0.19);
      }

      for (let i = 0; i < bays; i++) {
        const bc = s0 + (i + 0.5) * bayW;
        const paneW = Math.max(0.1, bayW - 0.068);
        addBoxAlongWall(glassGeos, bc, paneW, glassMidY, glassH, 0.055);
      }

      addColliderSpan(s0, s1, yMid, h);
    };

    let cur = cMin;
    for (const op of sorted) {
      buildSolidCurtainSpan(cur, op.start);

      // Transom glass & portal jambs above the doorway opening (no collider below doorH!)
      const opMid = (op.start + op.end) * 0.5;
      const opW = op.end - op.start;
      const upperH = h - op.doorH;
      if (upperH > 0.15) {
        addBoxAlongWall(bronzeGeos, opMid, opW, y0 + op.doorH + 0.04, 0.08, 0.20);
        addBoxAlongWall(bronzeGeos, opMid, opW, y1 - headH * 0.5, headH, 0.18);
        addBoxAlongWall(
          glassGeos,
          opMid,
          Math.max(0.1, opW - 0.12),
          y0 + op.doorH + upperH * 0.5,
          Math.max(0.08, upperH - headH - 0.04),
          0.055
        );
      }
      if (op.buildPortal) {
        addBoxAlongWall(bronzeGeos, op.start + 0.05, 0.10, y0 + op.doorH * 0.5, op.doorH, 0.22);
        addBoxAlongWall(bronzeGeos, op.end - 0.05, 0.10, y0 + op.doorH * 0.5, op.doorH, 0.22);
        // Open glass patio double-leaf doors swung inward/outward with champagne handles
        if (op.addPatioDoors) {
          const leafW = (opW - 0.2) * 0.5;
          const swingSign = fixedCoord < 0 ? -1 : 1;
          [-1, 1].forEach((side) => {
            const piv = new THREE.Group();
            const hingeC = side < 0 ? op.start + 0.09 : op.end - 0.09;
            if (axis === 'x') piv.position.set(hingeC, y0, fixedCoord);
            else piv.position.set(fixedCoord, y0, hingeC);
            piv.userData.noCollide = true;

            const frame = new THREE.Mesh(
              axis === 'x'
                ? new THREE.BoxGeometry(leafW, op.doorH - 0.08, 0.06)
                : new THREE.BoxGeometry(0.06, op.doorH - 0.08, leafW),
              matGlass
            );
            if (axis === 'x') frame.position.set((-side * leafW) * 0.5, (op.doorH - 0.08) * 0.5, 0);
            else frame.position.set(0, (op.doorH - 0.08) * 0.5, (-side * leafW) * 0.5);
            frame.userData.noCollide = true;
            piv.add(frame);

            const stile = new THREE.Mesh(
              new THREE.BoxGeometry(0.045, op.doorH - 0.08, 0.075),
              matChampagneBronze
            );
            if (axis === 'x') stile.position.set(-side * (leafW - 0.03), (op.doorH - 0.08) * 0.5, 0);
            else stile.position.set(0, (op.doorH - 0.08) * 0.5, -side * (leafW - 0.03));
            stile.userData.noCollide = true;
            piv.add(stile);

            piv.rotation.y = side * swingSign * 1.22;
            parent.add(piv);
          });
        }
      }
      cur = op.end;
    }
    buildSolidCurtainSpan(cur, cMax);
  }

  buildFacade('x', zMax, xMin, xMax, openings.south || []);
  buildFacade('x', zMin, xMin, xMax, openings.north || []);
  buildFacade('z', xMax, zMin, zMax, openings.east || []);
  buildFacade('z', xMin, zMin, zMax, openings.west || []);

  // Corner structural bronze mullions
  [[xMin, zMin], [xMax, zMin], [xMin, zMax], [xMax, zMax]].forEach(([cx, cz]) => {
    pushBoxGeo(bronzeGeos, 0.20, h, 0.20, cx, yMid, cz);
  });

  if (bronzeGeos.length > 0) {
    const mergedBronze = mergeGeometries(bronzeGeos, false);
    bronzeGeos.forEach((g) => g.dispose());
    const bronzeMesh = registerShell(new THREE.Mesh(mergedBronze, matDarkBronze));
    bronzeMesh.castShadow = true;
    bronzeMesh.receiveShadow = true;
    bronzeMesh.userData.noCollide = true;
    parent.add(bronzeMesh);
  }
  if (accentGeos.length > 0) {
    const mergedAccent = mergeGeometries(accentGeos, false);
    accentGeos.forEach((g) => g.dispose());
    const accentMesh = registerShell(new THREE.Mesh(mergedAccent, matChampagneBronze));
    accentMesh.userData.noCollide = true;
    parent.add(accentMesh);
  }
  if (glassGeos.length > 0) {
    const mergedGlass = mergeGeometries(glassGeos, false);
    glassGeos.forEach((g) => g.dispose());
    const glassMesh = registerShell(new THREE.Mesh(mergedGlass, matGlass));
    glassMesh.userData.noCollide = true;
    parent.add(glassMesh);
  }
}

export function addExteriorGlassShell(parent, h = 3.3, yMid = 2.05, opts = {}) {
  addCurtainWall(parent, h, yMid, opts);
}
