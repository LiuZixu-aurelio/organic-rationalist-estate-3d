import * as THREE from 'three';

// =========================================================================
// SPATIAL COLLISION & WALKABLE SURFACE ENGINE (2D OBB + CIRCLE + STAIRS + MOUNDS)
// =========================================================================

const CELL_SIZE = 4.0;
const PLAYER_RADIUS = 0.25;
const PLAYER_HEIGHT = 1.66;
const STEP_UP_MAX = 0.48;
const STEP_DOWN_SNAP = 0.55;

const _obstacleGrid = new Map();
const _surfaceGrid = new Map();
const _allObstacles = [];
const _flatSurfaces = [];
const _tiltedSurfaces = [];
const _polygonSurfaces = [];
const _moundSurfaces = [];
const _deferredArcs = [];
let _stairSystem = null;
let _queryStamp = 1;
let _surfStamp = 1;

function cellKey(ix, iz) {
  return `${ix},${iz}`;
}

function insertIntoHashMap(gridMap, item, minX, maxX, minZ, maxZ) {
  const ix0 = Math.floor(minX / CELL_SIZE);
  const ix1 = Math.floor(maxX / CELL_SIZE);
  const iz0 = Math.floor(minZ / CELL_SIZE);
  const iz1 = Math.floor(maxZ / CELL_SIZE);
  for (let ix = ix0; ix <= ix1; ix++) {
    for (let iz = iz0; iz <= iz1; iz++) {
      const k = cellKey(ix, iz);
      let arr = gridMap.get(k);
      if (!arr) {
        arr = [];
        gridMap.set(k, arr);
      }
      arr.push(item);
    }
  }
}

function insertIntoGrid(item, minX, maxX, minZ, maxZ) {
  insertIntoHashMap(_obstacleGrid, item, minX, maxX, minZ, maxZ);
}

export function addObbObstacle({ cx, cz, ux = 1, uz = 0, hx, hz, yMin, yMax, tag = '' }) {
  if (hx <= 0.005 || hz <= 0.005 || yMax <= yMin + 0.02) return;
  const vx = -uz;
  const vz = ux;
  const extX = Math.abs(ux) * hx + Math.abs(vx) * hz;
  const extZ = Math.abs(uz) * hx + Math.abs(vz) * hz;
  const item = {
    type: 'obb',
    cx,
    cz,
    ux,
    uz,
    vx,
    vz,
    hx,
    hz,
    yMin,
    yMax,
    tag,
    stamp: 0,
  };
  _allObstacles.push(item);
  insertIntoGrid(item, cx - extX, cx + extX, cz - extZ, cz + extZ);
}

export function addCircleObstacle({ cx, cz, radius, yMin, yMax, tag = '' }) {
  if (radius <= 0.01 || yMax <= yMin + 0.02) return;
  const item = {
    type: 'circle',
    cx,
    cz,
    radius,
    yMin,
    yMax,
    tag,
    stamp: 0,
  };
  _allObstacles.push(item);
  insertIntoGrid(item, cx - radius, cx + radius, cz - radius, cz + radius);
}

/**
 * Register a curved arc wall/balustrade/sofa in parent-local space.
 * `convention`: 'cylinder' -> x = cx + R*sin(a), z = cz + R*cos(a) (Three.js CylinderGeometry)
 *               'polar'    -> x = cx + R*cos(a), z = cz + R*sin(a) (standard atan2(z, x))
 */
export function registerArcCollider({
  parent,
  lx = 0,
  lz = 0,
  radius,
  halfThick = 0.09,
  startAng,
  endAng,
  lyMin,
  lyMax,
  convention = 'cylinder',
  tag = 'arc',
}) {
  _deferredArcs.push({
    parent,
    lx,
    lz,
    radius,
    halfThick,
    startAng,
    endAng,
    lyMin,
    lyMax,
    convention,
    tag,
  });
}

export function registerPolygonSurface({ parent, points, lyTop }) {
  _polygonSurfaces.push({ parent, localPoints: points, lyTop, worldPoints: null, yTop: lyTop });
}

export function registerMoundSurface({ cx, cz, rx, rz, yBase = -0.05, height }) {
  _moundSurfaces.push({ cx, cz, rx, rz, yBase, height });
}

export function registerStairSystem(stairSys) {
  _stairSystem = stairSys;
}

function pointInPolygon2D(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const zi = pts[i][1];
    const xj = pts[j][0];
    const zj = pts[j][1];
    const intersect = ((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function flushDeferredArcs() {
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const topPt = new THREE.Vector3();

  for (const arc of _deferredArcs) {
    const span = Math.abs(arc.endAng - arc.startAng);
    if (span < 1e-4) continue;
    const arcLen = span * arc.radius;
    const segs = Math.max(6, Math.ceil(arcLen / 0.55));
    const matWorld = arc.parent ? arc.parent.matrixWorld : null;

    for (let i = 0; i < segs; i++) {
      const a0 = arc.startAng + ((arc.endAng - arc.startAng) * i) / segs;
      const a1 = arc.startAng + ((arc.endAng - arc.startAng) * (i + 1)) / segs;

      if (arc.convention === 'cylinder') {
        p0.set(arc.lx + Math.sin(a0) * arc.radius, arc.lyMin, arc.lz + Math.cos(a0) * arc.radius);
        p1.set(arc.lx + Math.sin(a1) * arc.radius, arc.lyMin, arc.lz + Math.cos(a1) * arc.radius);
      } else {
        p0.set(arc.lx + Math.cos(a0) * arc.radius, arc.lyMin, arc.lz + Math.sin(a0) * arc.radius);
        p1.set(arc.lx + Math.cos(a1) * arc.radius, arc.lyMin, arc.lz + Math.sin(a1) * arc.radius);
      }
      topPt.set(p0.x, arc.lyMax, p0.z);

      if (matWorld) {
        p0.applyMatrix4(matWorld);
        p1.applyMatrix4(matWorld);
        topPt.applyMatrix4(matWorld);
      }

      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      addObbObstacle({
        cx: (p0.x + p1.x) * 0.5,
        cz: (p0.z + p1.z) * 0.5,
        ux: dx / len,
        uz: dz / len,
        hx: len * 0.5 + 0.02,
        hz: arc.halfThick,
        yMin: Math.min(p0.y, topPt.y),
        yMax: Math.max(p0.y, topPt.y),
        tag: arc.tag,
      });
    }
  }
}

function finalizePolygonSurfaces() {
  const v = new THREE.Vector3();
  for (const poly of _polygonSurfaces) {
    const mat = poly.parent ? poly.parent.matrixWorld : null;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    const wPts = [];
    for (const [lx, lz] of poly.localPoints) {
      v.set(lx, poly.lyTop, lz);
      if (mat) v.applyMatrix4(mat);
      wPts.push([v.x, v.z]);
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
      if (v.z < minZ) minZ = v.z;
      if (v.z > maxZ) maxZ = v.z;
    }
    poly.worldPoints = wPts;
    poly.yTop = v.y;
    poly.minX = minX;
    poly.maxX = maxX;
    poly.minZ = minZ;
    poly.maxZ = maxZ;
  }
}

/**
 * Traverse static world roots BEFORE geometry batching to build exact 2D OBB/Circle obstacles
 * and walkable floor/slab/ramp surfaces.
 */
export function buildStaticColliders(roots) {
  _obstacleGrid.clear();
  _surfaceGrid.clear();
  _allObstacles.length = 0;
  _flatSurfaces.length = 0;

  const center = new THREE.Vector3();
  const axisX = new THREE.Vector3();
  const axisY = new THREE.Vector3();
  const axisZ = new THREE.Vector3();
  const worldPos = new THREE.Vector3();

  roots.forEach((r) => r.updateMatrixWorld(true));
  flushDeferredArcs();
  finalizePolygonSurfaces();

  function walk(node) {
    if (!node) return;
    const ud = node.userData || {};
    if (ud.dynamic || ud.noCollide) return;

    if (node.isMesh && node.geometry) {
      const geo = node.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const bb = geo.boundingBox;
      if (bb) {
        const mw = node.matrixWorld;
        const e = mw.elements;
        axisX.set(e[0], e[1], e[2]);
        axisY.set(e[4], e[5], e[6]);
        axisZ.set(e[8], e[9], e[10]);

        const sx = axisX.length();
        const sy = axisY.length();
        const sz = axisZ.length();

        center.addVectors(bb.min, bb.max).multiplyScalar(0.5).applyMatrix4(mw);
        const hxLocal = (bb.max.x - bb.min.x) * 0.5;
        const hyLocal = (bb.max.y - bb.min.y) * 0.5;
        const hzLocal = (bb.max.z - bb.min.z) * 0.5;

        const isUpright = Math.abs(axisY.y) > 0.96 * sy;

        if (ud.tiltedWalkable) {
          const inv = new THREE.Matrix4().copy(mw).invert();
          const corners = [
            new THREE.Vector3(bb.min.x, bb.max.y, bb.min.z).applyMatrix4(mw),
            new THREE.Vector3(bb.max.x, bb.max.y, bb.min.z).applyMatrix4(mw),
            new THREE.Vector3(bb.min.x, bb.max.y, bb.max.z).applyMatrix4(mw),
            new THREE.Vector3(bb.max.x, bb.max.y, bb.max.z).applyMatrix4(mw),
          ];
          let minX = Infinity; let maxX = -Infinity; let minZ = Infinity; let maxZ = -Infinity;
          let minY = Infinity; let maxY = -Infinity;
          corners.forEach((c) => {
            minX = Math.min(minX, c.x); maxX = Math.max(maxX, c.x);
            minZ = Math.min(minZ, c.z); maxZ = Math.max(maxZ, c.z);
            minY = Math.min(minY, c.y); maxY = Math.max(maxY, c.y);
          });
          _tiltedSurfaces.push({
            invMatrix: inv,
            localBox: bb.clone(),
            minX: minX - 0.2,
            maxX: maxX + 0.2,
            minZ: minZ - 0.2,
            maxZ: maxZ + 0.2,
            minY,
            maxY,
          });
          return;
        }

        if (ud.walkable && isUpright) {
          const hx = hxLocal * sx;
          const hz = hzLocal * sz;
          const yTop = center.y + hyLocal * sy;
          let ux = sx > 1e-6 ? axisX.x / sx : 1;
          let uz = sx > 1e-6 ? axisX.z / sx : 0;
          const uLen = Math.hypot(ux, uz);
          if (uLen > 1e-5) { ux /= uLen; uz /= uLen; } else { ux = 1; uz = 0; }

          const isCircle = ud.walkableShape === 'circle' || (geo.type === 'CylinderGeometry' && Math.abs(hx - hz) < 0.25);
          let holeWorldX = 0;
          let holeWorldZ = 0;
          const holeR = ud.holeRadius || 0;
          if (holeR > 0) {
            worldPos.set(ud.holeX || 0, bb.max.y, ud.holeZ || 0).applyMatrix4(mw);
            holeWorldX = worldPos.x;
            holeWorldZ = worldPos.z;
          }

          const extX = Math.abs(ux) * hx + Math.abs(-uz) * hz;
          const extZ = Math.abs(uz) * hx + Math.abs(ux) * hz;
          const surf = {
            isCircle,
            cx: center.x,
            cz: center.z,
            ux,
            uz,
            hx,
            hz,
            radius: Math.max(hx, hz),
            minX: center.x - extX,
            maxX: center.x + extX,
            minZ: center.z - extZ,
            maxZ: center.z + extZ,
            yTop,
            holeX: holeWorldX,
            holeZ: holeWorldZ,
            holeR,
            stamp: 0,
          };
          _flatSurfaces.push(surf);
          insertIntoHashMap(_surfaceGrid, surf, surf.minX, surf.maxX, surf.minZ, surf.maxZ);
          return;
        }

        if (ud.walkableOnly) return;

        // Blocking vertical obstacle (wall, curtain wall, column, furniture, car, hedge, rock)
        if (isUpright) {
          const hx = hxLocal * sx;
          const hy = hyLocal * sy;
          const hz = hzLocal * sz;
          const yMin = center.y - hy;
          const yMax = center.y + hy;

          // Skip ultra-thin rugs, bay paint lines, yoga mats, ceiling LED strips
          if (hy * 2 < 0.22) return;

          const isCyl =
            geo.type === 'CylinderGeometry' ||
            geo.type === 'DodecahedronGeometry' ||
            geo.type === 'SphereGeometry';
          if (isCyl && Math.abs(hx - hz) < 0.45) {
            const rScale = geo.type === 'DodecahedronGeometry' ? 0.86 : 0.96;
            addCircleObstacle({
              cx: center.x,
              cz: center.z,
              radius: Math.max(hx, hz) * rScale,
              yMin,
              yMax,
              tag: ud.colliderTag || geo.type,
            });
          } else {
            let ux = sx > 1e-6 ? axisX.x / sx : 1;
            let uz = sx > 1e-6 ? axisX.z / sx : 0;
            const uLen = Math.hypot(ux, uz);
            if (uLen > 1e-5) { ux /= uLen; uz /= uLen; } else { ux = 1; uz = 0; }
            addObbObstacle({
              cx: center.x,
              cz: center.z,
              ux,
              uz,
              hx,
              hz,
              yMin,
              yMax,
              tag: ud.colliderTag || 'box',
            });
          }
        }
      }
    }

    const children = node.children;
    for (let i = 0; i < children.length; i++) {
      walk(children[i]);
    }
  }

  roots.forEach((r) => walk(r));
}

const _tmpLocal = new THREE.Vector3();

/**
 * Sample highest walkable surface elevation at `(x, z)` reachable from `feetY` (`<= feetY + maxStepUp`).
 */
export function sampleGroundHeight(x, z, feetY, maxStepUp = STEP_UP_MAX) {
  const probeMax = feetY + maxStepUp;
  let bestY = -Infinity;

  // 1. Helical staircase & floor landings inside stairwell cylinder
  if (_stairSystem) {
    const stairH = _stairSystem.sampleHeight(x, z, feetY, maxStepUp);
    if (stairH !== null && stairH <= probeMax && stairH > bestY) {
      bestY = stairH;
    }
  }

  // 2. Flat slabs, room floors, stepping stones, bridges, plinth steps (O(1) spatial hash lookup!)
  const surfBucket = _surfaceGrid.get(cellKey(Math.floor(x / CELL_SIZE), Math.floor(z / CELL_SIZE)));
  if (surfBucket) {
    _surfStamp++;
    const stamp = _surfStamp;
    for (let i = 0; i < surfBucket.length; i++) {
      const s = surfBucket[i];
      if (s.stamp === stamp) continue;
      s.stamp = stamp;
      if (s.yTop > probeMax || s.yTop <= bestY) continue;
      if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;

      if (s.holeR > 0) {
        const hdx = x - s.holeX;
        const hdz = z - s.holeZ;
        if (hdx * hdx + hdz * hdz < s.holeR * s.holeR) continue;
      }

      if (s.isCircle) {
        const dx = x - s.cx;
        const dz = z - s.cz;
        if (dx * dx + dz * dz <= s.radius * s.radius) {
          bestY = s.yTop;
        }
      } else {
        const dx = x - s.cx;
        const dz = z - s.cz;
        const lx = Math.abs(dx * s.ux + dz * s.uz);
        const lz = Math.abs(-dx * s.uz + dz * s.ux);
        if (lx <= s.hx && lz <= s.hz) {
          bestY = s.yTop;
        }
      }
    }
  }

  // 3. Organic polygon surfaces (roof slab ribbon, roof wood lounge, east pool wood deck)
  for (let i = 0; i < _polygonSurfaces.length; i++) {
    const p = _polygonSurfaces[i];
    if (!p.worldPoints || p.yTop > probeMax || p.yTop <= bestY) continue;
    if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
    if (pointInPolygon2D(x, z, p.worldPoints)) {
      // Respect central roof stairwell opening when inside stair shaft
      if (_stairSystem && _stairSystem.isInsideHole(x, z, p.yTop)) continue;
      bestY = p.yTop;
    }
  }

  // 4. Sculpted organic garden mounds (half-ellipsoids)
  for (let i = 0; i < _moundSurfaces.length; i++) {
    const m = _moundSurfaces[i];
    const nx = (x - m.cx) / m.rx;
    const nz = (z - m.cz) / m.rz;
    const d2 = nx * nx + nz * nz;
    if (d2 < 1.0) {
      const my = m.yBase + m.height * Math.sqrt(1.0 - d2);
      if (my <= probeMax && my > bestY) {
        bestY = my;
      }
    }
  }

  // 5. Tilted surfaces (dual-lane underground garage ramp)
  for (let i = 0; i < _tiltedSurfaces.length; i++) {
    const ts = _tiltedSurfaces[i];
    if (x < ts.minX || x > ts.maxX || z < ts.minZ || z > ts.maxZ) continue;
    // Intersect vertical line (x, y, z) with tilted box top plane (local y = localBox.max.y)
    // In local coords: L(y) = invMatrix * (x, y, z, 1) = L0 + y * colY
    const e = ts.invMatrix.elements;
    const ly0 = e[1] * x + e[5] * 0 + e[9] * z + e[13];
    const dly = e[5];
    if (Math.abs(dly) > 1e-4) {
      const worldY = (ts.localBox.max.y - ly0) / dly;
      if (worldY <= probeMax && worldY > bestY) {
        _tmpLocal.set(x, worldY, z).applyMatrix4(ts.invMatrix);
        if (
          _tmpLocal.x >= ts.localBox.min.x - 0.05 &&
          _tmpLocal.x <= ts.localBox.max.x + 0.05 &&
          _tmpLocal.z >= ts.localBox.min.z - 0.05 &&
          _tmpLocal.z <= ts.localBox.max.z + 0.05
        ) {
          bestY = worldY;
        }
      }
    }
  }

  return bestY === -Infinity ? 0.0 : bestY;
}

/**
 * Push a 2D player circle `(px, pz, radius)` out of any overlapping obstacles in `[feetY + 0.48, feetY + 1.66]`.
 * Runs 3 relaxation passes so corner intersections resolve cleanly with smooth wall-sliding.
 */
function resolveHorizontalPosition(px, pz, feetY, radius = PLAYER_RADIUS) {
  let x = px;
  let z = pz;
  const bodyMinY = feetY + STEP_UP_MAX + 0.02;
  const bodyMaxY = feetY + PLAYER_HEIGHT;

  for (let iter = 0; iter < 3; iter++) {
    _queryStamp++;
    const stamp = _queryStamp;
    const ix0 = Math.floor((x - radius - 0.2) / CELL_SIZE);
    const ix1 = Math.floor((x + radius + 0.2) / CELL_SIZE);
    const iz0 = Math.floor((z - radius - 0.2) / CELL_SIZE);
    const iz1 = Math.floor((z + radius + 0.2) / CELL_SIZE);

    for (let ix = ix0; ix <= ix1; ix++) {
      for (let iz = iz0; iz <= iz1; iz++) {
        const bucket = _obstacleGrid.get(cellKey(ix, iz));
        if (!bucket) continue;

        for (let i = 0; i < bucket.length; i++) {
          const obs = bucket[i];
          if (obs.stamp === stamp) continue;
          obs.stamp = stamp;

          if (obs.yMax <= bodyMinY || obs.yMin >= bodyMaxY) continue;

          if (obs.type === 'circle') {
            const dx = x - obs.cx;
            const dz = z - obs.cz;
            const minDist = obs.radius + radius;
            const d2 = dx * dx + dz * dz;
            if (d2 < minDist * minDist) {
              const d = Math.sqrt(d2);
              if (d > 1e-5) {
                const push = (minDist - d) / d;
                x += dx * push;
                z += dz * push;
              } else {
                x += minDist;
              }
            }
          } else {
            // 2D OBB closest-point pushout
            const dx = x - obs.cx;
            const dz = z - obs.cz;
            const lu = dx * obs.ux + dz * obs.uz;
            const lv = dx * obs.vx + dz * obs.vz;

            const cu = Math.max(-obs.hx, Math.min(obs.hx, lu));
            const cv = Math.max(-obs.hz, Math.min(obs.hz, lv));
            const du = lu - cu;
            const dv = lv - cv;
            const d2 = du * du + dv * dv;

            if (d2 < radius * radius) {
              if (d2 > 1e-7) {
                const d = Math.sqrt(d2);
                const push = (radius - d) / d;
                const nlu = du * push;
                const nlv = dv * push;
                x += nlu * obs.ux + nlv * obs.vx;
                z += nlu * obs.uz + nlv * obs.vz;
              } else {
                // Center is inside OBB: push out along shallowest axis
                const penU = obs.hx - Math.abs(lu) + radius;
                const penV = obs.hz - Math.abs(lv) + radius;
                if (penU < penV) {
                  const s = lu >= 0 ? penU : -penU;
                  x += s * obs.ux;
                  z += s * obs.uz;
                } else {
                  const s = lv >= 0 ? penV : -penV;
                  x += s * obs.vx;
                  z += s * obs.vz;
                }
              }
            }
          }
        }
      }
    }

    // Stairwell headroom & endcap barrier check
    if (_stairSystem) {
      const fixed = _stairSystem.constrainHorizontal(x, z, feetY, radius);
      x = fixed.x;
      z = fixed.z;
    }
  }

  // Outer estate boundary clamp
  x = Math.max(-48.6, Math.min(48.6, x));
  z = Math.max(-48.6, Math.min(48.6, z));
  return { x, z };
}

/**
 * Advance first-person player `(x, feetY, velY, z)` by horizontal delta `(dx, dz)` over `dt`
 * with sub-stepping, smooth wall sliding, stair climbing, and gravity.
 */
export function movePlayerWithCollision(stateObj, dx, dz, dt) {
  const totalDist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(totalDist / 0.11));
  const stepDx = dx / steps;
  const stepDz = dz / steps;

  let x = stateObj.x;
  let z = stateObj.z;
  let feetY = stateObj.feetY;
  let velY = stateObj.velY || 0;

  for (let s = 0; s < steps; s++) {
    const candX = x + stepDx;
    const candZ = z + stepDz;
    const res = resolveHorizontalPosition(candX, candZ, feetY, PLAYER_RADIUS);
    x = res.x;
    z = res.z;

    const targetGround = sampleGroundHeight(x, z, feetY, STEP_UP_MAX);
    const diff = targetGround - feetY;
    if (diff >= -STEP_DOWN_SNAP && diff <= STEP_UP_MAX) {
      // Smooth step-up / ramp / stair glide
      const blend = diff > 0 ? Math.min(1, 22 * dt / steps + 0.35) : Math.min(1, 26 * dt / steps + 0.45);
      feetY += diff * blend;
      velY = 0;
    }
  }

  // Apply gravity when stepping off higher ledges
  const groundNow = sampleGroundHeight(x, z, feetY, STEP_UP_MAX);
  if (feetY > groundNow + 0.01) {
    velY -= 22.0 * dt;
    feetY += velY * dt;
    if (feetY <= groundNow) {
      feetY = groundNow;
      velY = 0;
    }
  } else {
    feetY = groundNow;
    velY = 0;
  }

  stateObj.x = x;
  stateObj.z = z;
  stateObj.feetY = feetY;
  stateObj.velY = velY;
}

export function getObstacleCount() {
  return _allObstacles.length;
}
