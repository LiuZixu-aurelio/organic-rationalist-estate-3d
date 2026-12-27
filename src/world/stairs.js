import * as THREE from 'three';
import {
  matTravertine,
  matWood,
  matCurvedWoodWall,
  matDarkBronze,
  matChampagneBronze,
  matGlass,
  matWarmGlow,
} from '../core/materials.js';
import {
  addCircleObstacle,
  addObbObstacle,
  registerArcCollider,
  registerStairSystem,
} from '../core/collision.js';
import { floorGroups, floorBaseY } from './buildingHelpers.js';

// =========================================================================
// CONTINUOUS 8-LEVEL SCULPTURAL HELICAL STAIRCASE (B2 ↔ B1 ↔ 1F ↔ 2F ↔ 3F ↔ 4F ↔ 5F ↔ ROOF)
// =========================================================================

export const STAIR_HOLE_RADIUS = 2.92;
const WORLD_CX = 0.0;
const WORLD_CZ = -1.5; // buildingRoot is at z = -1.5; undergroundRoot is at z = 0

const CORE_R = 0.60;
const TREAD_INNER_R = 0.61;
const TREAD_OUTER_R = 2.84;
const STRINGER_R = 2.87;
const BALUSTRADE_R = 2.96;

// South landing sector: [0.22π, 0.78π] (~101° wide portal centered due South +Z at 0.5π)
// Rising flight sector: starts at 0.78π (SW) and sweeps 1.44π (259°) clockwise to 2.22π ≡ 0.22π (SE)
const START_ANG = Math.PI * 0.78;
const SWEEP_ANG = Math.PI * 1.44;
const LANDING_START = Math.PI * 0.22;
const LANDING_END = Math.PI * 0.78;

const LEVELS = [
  { key: 'B2', localTop: 0.40, worldTop: floorBaseY.B2 + 0.40, isUnderground: true },
  { key: 'B1', localTop: 0.46, worldTop: floorBaseY.B1 + 0.46, isUnderground: true },
  { key: '1F', localTop: 0.42, worldTop: floorBaseY['1F'] + 0.42, isUnderground: false },
  { key: '2F', localTop: 0.38, worldTop: floorBaseY['2F'] + 0.38, isUnderground: false },
  { key: '3F', localTop: 0.38, worldTop: floorBaseY['3F'] + 0.38, isUnderground: false },
  { key: '4F', localTop: 0.38, worldTop: floorBaseY['4F'] + 0.38, isUnderground: false },
  { key: '5F', localTop: 0.38, worldTop: floorBaseY['5F'] + 0.38, isUnderground: false },
  { key: 'roof', localTop: 0.42, worldTop: floorBaseY.roof + 0.42, isUnderground: false },
];

function createSectorGeometry(rInner, rOuter, a0, a1, thickness, curveSegments = 10) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, rOuter, a0, a1, false);
  shape.absarc(0, 0, rInner, a1, a0, true);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments,
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}

function addRadialEndRail(parent, lx, lz, y0, angle, r0, r1, railH = 1.06) {
  const len = r1 - r0;
  const rMid = (r0 + r1) * 0.5;
  const cx = lx + Math.cos(angle) * rMid;
  const cz = lz + Math.sin(angle) * rMid;
  const rotY = -angle;

  const glass = new THREE.Mesh(new THREE.BoxGeometry(len, railH - 0.12, 0.05), matGlass);
  glass.position.set(cx, y0 + railH * 0.5, cz);
  glass.rotation.y = rotY;
  glass.userData.noCollide = true;
  parent.add(glass);

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.06, 0.055, 0.09), matDarkBronze);
  topRail.position.set(cx, y0 + railH, cz);
  topRail.rotation.y = rotY;
  topRail.userData.noCollide = true;
  parent.add(topRail);

  const shoe = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.075, 0.095), matDarkBronze);
  shoe.position.set(cx, y0 + 0.038, cz);
  shoe.rotation.y = rotY;
  shoe.userData.noCollide = true;
  parent.add(shoe);

  const proxy = new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, railH + 0.25, 0.24), matDarkBronze);
  proxy.position.set(cx, y0 + (railH + 0.25) * 0.5, cz);
  proxy.rotation.y = rotY;
  proxy.userData.colliderOnly = true;
  parent.add(proxy);
}

function addCurvedAtriumBalustrade(parent, lx, lz, y0, radius, aStart, aEnd, railH = 1.06) {
  const segs = 28;
  const glassGeo = createSectorGeometry(radius - 0.025, radius + 0.025, aStart, aEnd, railH - 0.12, segs);
  const glassMesh = new THREE.Mesh(glassGeo, matGlass);
  glassMesh.position.set(lx, y0 + railH - 0.04, lz);
  glassMesh.userData.noCollide = true;
  parent.add(glassMesh);

  const topGeo = createSectorGeometry(radius - 0.048, radius + 0.048, aStart, aEnd, 0.055, segs);
  const topMesh = new THREE.Mesh(topGeo, matDarkBronze);
  topMesh.position.set(lx, y0 + railH + 0.015, lz);
  topMesh.userData.noCollide = true;
  parent.add(topMesh);

  const shoeGeo = createSectorGeometry(radius - 0.05, radius + 0.05, aStart, aEnd, 0.08, segs);
  const shoeMesh = new THREE.Mesh(shoeGeo, matDarkBronze);
  shoeMesh.position.set(lx, y0 + 0.08, lz);
  shoeMesh.userData.noCollide = true;
  parent.add(shoeMesh);

  // Slim vertical bronze mullions along curved balustrade
  const postCount = 9;
  for (let i = 0; i <= postCount; i++) {
    const a = aStart + ((aEnd - aStart) * i) / postCount;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, railH, 8), matDarkBronze);
    post.position.set(lx + Math.cos(a) * radius, y0 + railH * 0.5, lz + Math.sin(a) * radius);
    post.userData.noCollide = true;
    parent.add(post);
  }

  registerArcCollider({
    parent,
    lx,
    lz,
    radius,
    halfThick: 0.12,
    startAng: aStart,
    endAng: aEnd,
    lyMin: y0,
    lyMax: y0 + railH + 0.2,
    convention: 'polar',
    tag: 'stairBalustrade',
  });
}

function buildRoofSkylightPavilion(gRoof, y0) {
  const pavR = 3.10;
  const pavH = 2.75;

  // 270° curved bronze-and-glass headhouse enclosure (open on 90° South portal [0.25π, 0.75π])
  const wallGlassGeo = createSectorGeometry(pavR - 0.03, pavR + 0.03, START_ANG, START_ANG + SWEEP_ANG, pavH - 0.18, 32);
  const wallGlass = new THREE.Mesh(wallGlassGeo, matGlass);
  wallGlass.position.y = y0 + pavH - 0.08;
  wallGlass.userData.noCollide = true;
  gRoof.add(wallGlass);

  const baseRingGeo = createSectorGeometry(pavR - 0.08, pavR + 0.08, START_ANG, START_ANG + SWEEP_ANG, 0.10, 32);
  const baseRing = new THREE.Mesh(baseRingGeo, matDarkBronze);
  baseRing.position.y = y0 + 0.10;
  baseRing.userData.noCollide = true;
  gRoof.add(baseRing);

  // Full 360° roof skylight cornice ring at y0 + pavH
  const cornice = new THREE.Mesh(new THREE.TorusGeometry(pavR, 0.11, 10, 40), matDarkBronze);
  cornice.rotation.x = Math.PI / 2;
  cornice.position.y = y0 + pavH;
  cornice.userData.noCollide = true;
  gRoof.add(cornice);

  const innerGlow = new THREE.Mesh(new THREE.TorusGeometry(pavR - 0.12, 0.035, 8, 36), matWarmGlow);
  innerGlow.rotation.x = Math.PI / 2;
  innerGlow.position.y = y0 + pavH - 0.05;
  innerGlow.userData.noCollide = true;
  gRoof.add(innerGlow);

  // Vertical bronze ribs around pavilion
  const ribCount = 8;
  for (let i = 0; i <= ribCount; i++) {
    const a = START_ANG + (SWEEP_ANG * i) / ribCount;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, pavH, 0.14), matDarkBronze);
    rib.position.set(Math.cos(a) * pavR, y0 + pavH * 0.5, Math.sin(a) * pavR);
    rib.rotation.y = -a + Math.PI / 2;
    rib.castShadow = true;
    rib.userData.noCollide = true;
    gRoof.add(rib);
  }

  // Sculptural domed glass skylight crowning the pavilion
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(pavR + 0.04, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2.3),
    matGlass
  );
  dome.scale.set(1, 0.38, 1);
  dome.position.y = y0 + pavH;
  dome.userData.noCollide = true;
  gRoof.add(dome);

  registerArcCollider({
    parent: gRoof,
    lx: 0,
    lz: 0,
    radius: pavR,
    halfThick: 0.14,
    startAng: START_ANG,
    endAng: START_ANG + SWEEP_ANG,
    lyMin: y0,
    lyMax: y0 + pavH,
    convention: 'polar',
    tag: 'roofStairPavilion',
  });
}

export function buildEstateStairs() {
  // 1) Build each rising helical flight k -> k+1 inside floorGroups[LEVELS[k].key]
  for (let k = 0; k < LEVELS.length - 1; k++) {
    const low = LEVELS[k];
    const high = LEVELS[k + 1];
    const parent = floorGroups[low.key];
    if (!parent) continue;

    const lx = 0;
    const lz = low.isUnderground ? -1.5 : 0;
    const rise = high.worldTop - low.worldTop;
    const yStart = low.localTop;
    const stepCount = 24;
    const stepAngle = SWEEP_ANG / stepCount;
    const stepRise = rise / stepCount;

    // Central sculptural walnut & dark-bronze core column
    const spine = new THREE.Mesh(
      new THREE.CylinderGeometry(CORE_R, CORE_R, rise + 0.4, 28),
      matCurvedWoodWall
    );
    spine.position.set(lx, yStart + rise * 0.5 - 0.1, lz);
    spine.castShadow = true;
    spine.receiveShadow = true;
    spine.userData.noCollide = true;
    parent.add(spine);

    // Brushed bronze vertical flutes & champagne-bronze collar rings on spine
    for (let f = 0; f < 6; f++) {
      const fa = (f / 6) * Math.PI * 2;
      const flute = new THREE.Mesh(new THREE.BoxGeometry(0.035, rise + 0.36, 0.035), matDarkBronze);
      flute.position.set(lx + Math.cos(fa) * (CORE_R + 0.01), yStart + rise * 0.5 - 0.1, lz + Math.sin(fa) * (CORE_R + 0.01));
      flute.rotation.y = -fa;
      flute.userData.noCollide = true;
      parent.add(flute);
    }
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(CORE_R + 0.03, CORE_R + 0.03, 0.06, 28), matChampagneBronze);
    collar.position.set(lx, yStart + 0.03, lz);
    collar.userData.noCollide = true;
    parent.add(collar);

    // 24 floating solid walnut wedge treads + slim mid-span dark-bronze structural spine + champagne nosing
    const treadThickness = 0.085;
    const spineBlockH = stepRise + 0.04;
    const treadGeo = createSectorGeometry(TREAD_INNER_R, TREAD_OUTER_R, 0, stepAngle * 0.96, treadThickness, 3);
    const spineSupportGeo = createSectorGeometry(1.48, 1.92, 0, stepAngle + 0.025, spineBlockH, 2);

    const railPts = [];
    const stringerPts = [];
    const midGlassPts = [];

    for (let i = 0; i < stepCount; i++) {
      const a = START_ANG + i * stepAngle;
      const topY = yStart + (i + 1) * stepRise;

      const tread = new THREE.Mesh(treadGeo, matWood);
      tread.position.set(lx, topY, lz);
      tread.rotation.y = -a;
      tread.castShadow = true;
      tread.receiveShadow = true;
      tread.userData.noCollide = true;
      parent.add(tread);

      const support = new THREE.Mesh(spineSupportGeo, matDarkBronze);
      support.position.set(lx, topY - treadThickness * 0.5, lz);
      support.rotation.y = -a;
      support.userData.noCollide = true;
      parent.add(support);

      // Baluster post every 2nd tread for crisp architectural rhythm
      if (i % 2 === 0) {
        const midA = a + stepAngle * 0.5;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.98, 8), matDarkBronze);
        post.position.set(
          lx + Math.cos(midA) * STRINGER_R,
          topY + 0.46,
          lz + Math.sin(midA) * STRINGER_R
        );
        post.userData.noCollide = true;
        parent.add(post);
      }
    }

    // Smooth helical outer bronze stringer beam + mid-rail + champagne-bronze handrail
    const curveSamples = 28;
    for (let s = 0; s <= curveSamples; s++) {
      const u = s / curveSamples;
      const a = START_ANG + u * SWEEP_ANG;
      const sy = yStart + u * rise;
      stringerPts.push(new THREE.Vector3(lx + Math.cos(a) * STRINGER_R, sy - 0.04, lz + Math.sin(a) * STRINGER_R));
      midGlassPts.push(new THREE.Vector3(lx + Math.cos(a) * STRINGER_R, sy + 0.48, lz + Math.sin(a) * STRINGER_R));
      railPts.push(new THREE.Vector3(lx + Math.cos(a) * STRINGER_R, sy + 0.96, lz + Math.sin(a) * STRINGER_R));
    }

    const stringerGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stringerPts), 36, 0.055, 8, false);
    const stringerMesh = new THREE.Mesh(stringerGeo, matDarkBronze);
    stringerMesh.castShadow = true;
    stringerMesh.userData.noCollide = true;
    parent.add(stringerMesh);

    const midRailGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(midGlassPts), 36, 0.018, 6, false);
    const midRailMesh = new THREE.Mesh(midRailGeo, matDarkBronze);
    midRailMesh.userData.noCollide = true;
    parent.add(midRailMesh);

    const handrailGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 36, 0.036, 8, false);
    const handrailMesh = new THREE.Mesh(handrailGeo, matChampagneBronze);
    handrailMesh.userData.noCollide = true;
    parent.add(handrailMesh);
  }

  // 2) Build floor landings, curved glass atrium balustrades & end guards on every level
  for (let j = 0; j < LEVELS.length; j++) {
    const lvl = LEVELS[j];
    const parent = floorGroups[lvl.key];
    if (!parent) continue;
    const lx = 0;
    const lz = lvl.isUnderground ? -1.5 : 0;
    const yTop = lvl.localTop;

    if (j > 0) {
      // 90° South landing wedge bridging circular slab hole [0.25π, 0.75π]
      const landingGeo = createSectorGeometry(CORE_R - 0.01, STAIR_HOLE_RADIUS + 0.04, LANDING_START, LANDING_END, 0.24, 14);
      const landingMesh = new THREE.Mesh(landingGeo, matTravertine);
      landingMesh.position.set(lx, yTop, lz);
      landingMesh.receiveShadow = true;
      landingMesh.castShadow = true;
      landingMesh.userData.noCollide = true;
      parent.add(landingMesh);

      const trimGeo = createSectorGeometry(CORE_R - 0.01, STAIR_HOLE_RADIUS + 0.04, LANDING_START, LANDING_END, 0.04, 14);
      const trimMesh = new THREE.Mesh(trimGeo, matDarkBronze);
      trimMesh.position.set(lx, yTop - 0.24, lz);
      trimMesh.userData.noCollide = true;
      parent.add(trimMesh);
    }

    if (lvl.key === 'roof') {
      buildRoofSkylightPavilion(parent, yTop);
      // Radial end guard at 0.75π on Roof (prevents stepping into 3.8m drop where no 6F flight exists)
      addRadialEndRail(parent, lx, lz, yTop, LANDING_END, CORE_R, 3.08, 1.06);
      // Top capstone on central column inside roof skylight pavilion
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(CORE_R + 0.04, CORE_R, 1.15, 28), matCurvedWoodWall);
      cap.position.set(lx, yTop + 0.575, lz);
      cap.userData.noCollide = true;
      parent.add(cap);
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(CORE_R + 0.06, CORE_R + 0.06, 0.06, 28), matChampagneBronze);
      capTop.position.set(lx, yTop + 1.16, lz);
      capTop.userData.noCollide = true;
      parent.add(capTop);
    } else {
      // 270° curved tempered glass atrium balustrade around stairwell opening (or under-stair soffit guard on B2)
      addCurvedAtriumBalustrade(parent, lx, lz, yTop, BALUSTRADE_R, START_ANG, START_ANG + SWEEP_ANG, 1.06);
      if (lvl.key === 'B2') {
        // Radial end guard at 0.25π on B2 (prevents walking under low soffit from SE side)
        addRadialEndRail(parent, lx, lz, yTop, LANDING_START, CORE_R, BALUSTRADE_R, 1.06);
      }
    }
  }

  // 3) Register continuous analytical central column collider + stair height & guardrail solver
  addCircleObstacle({
    cx: WORLD_CX,
    cz: WORLD_CZ,
    radius: CORE_R + 0.02,
    yMin: floorBaseY.B2,
    yMax: floorBaseY.roof + 3.5,
    tag: 'stairCoreColumn',
  });

  registerStairSystem({
    isInsideHole(worldX, worldZ, surfaceY) {
      if (surfaceY < floorBaseY.B1) return false;
      const dx = worldX - WORLD_CX;
      const dz = worldZ - WORLD_CZ;
      return dx * dx + dz * dz < (STAIR_HOLE_RADIUS - 0.02) * (STAIR_HOLE_RADIUS - 0.02);
    },

    sampleHeight(worldX, worldZ, feetY, maxStepUp) {
      const dx = worldX - WORLD_CX;
      const dz = worldZ - WORLD_CZ;
      const r = Math.hypot(dx, dz);
      if (r < CORE_R - 0.1 || r > STAIR_HOLE_RADIUS + 0.08) return null;

      let rel = Math.atan2(dz, dx) - START_ANG;
      while (rel < 0) rel += Math.PI * 2;
      while (rel >= Math.PI * 2) rel -= Math.PI * 2;

      const probeMax = feetY + maxStepUp;
      let best = null;

      if (rel <= SWEEP_ANG) {
        const u = rel / SWEEP_ANG;
        for (let k = 0; k < LEVELS.length - 1; k++) {
          const h = LEVELS[k].worldTop + u * (LEVELS[k + 1].worldTop - LEVELS[k].worldTop);
          if (h <= probeMax && (best === null || h > best)) {
            best = h;
          }
        }
      } else {
        for (let j = 0; j < LEVELS.length; j++) {
          const h = LEVELS[j].worldTop;
          if (h <= probeMax && (best === null || h > best)) {
            best = h;
          }
        }
      }
      return best;
    },

    constrainHorizontal(worldX, worldZ, feetY, playerRadius) {
      let x = worldX;
      let z = worldZ;
      const dx = x - WORLD_CX;
      const dz = z - WORLD_CZ;
      const r = Math.hypot(dx, dz);
      if (r < 1e-5 || r > BALUSTRADE_R + 0.35) return { x, z };

      // Keep outside central core column
      const minR = CORE_R + playerRadius;
      if (r < minR) {
        const s = minR / r;
        x = WORLD_CX + dx * s;
        z = WORLD_CZ + dz * s;
      }

      // Check if player is mid-flight (between two floor elevations)
      let nearFloorLanding = false;
      for (let j = 0; j < LEVELS.length; j++) {
        if (Math.abs(feetY - LEVELS[j].worldTop) < 0.32) {
          nearFloorLanding = true;
          break;
        }
      }

      // While actively mid-flight on the helical steps, keep player inside the outer helical handrail (r <= 2.60m)
      const maxStairR = STRINGER_R - playerRadius - 0.02;
      if (!nearFloorLanding && r > maxStairR && r < BALUSTRADE_R + 0.25) {
        const s = maxStairR / r;
        x = WORLD_CX + dx * s;
        z = WORLD_CZ + dz * s;
      }

      return { x, z };
    },
  });
}
