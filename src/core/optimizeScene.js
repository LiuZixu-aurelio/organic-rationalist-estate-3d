import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Inspect WebGL context to identify hardware GPU vs software renderer (e.g. SwiftShader).
 */
export function detectGpuInfo(renderer) {
  try {
    const gl = renderer.getContext();
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const rawRenderer = debugExt
      ? gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    const vendor = debugExt
      ? gl.getParameter(debugExt.UNMASKED_VENDOR_WEBGL)
      : gl.getParameter(gl.VENDOR);
    const str = String(rawRenderer || 'WebGL GPU');
    const isSoftware = /swiftshader|llvmpipe|software|microsoft basic render|mesa offscreen/i.test(str);
    return { renderer: str, vendor: String(vendor || ''), isSoftware };
  } catch {
    return { renderer: 'WebGL', vendor: '', isSoftware: false };
  }
}

/**
 * Box-project world/group-space meter coordinates onto UVs so procedural stone, wood,
 * grass, plaster, and concrete textures never stretch across different box sizes.
 */
export function applyWorldUvToGeometry(geo) {
  const posAttr = geo.getAttribute('position');
  if (!posAttr) return geo;
  if (!geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }
  const normAttr = geo.getAttribute('normal');
  const count = posAttr.count;
  const uvs = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const ax = Math.abs(normAttr.getX(i));
    const ay = Math.abs(normAttr.getY(i));
    const az = Math.abs(normAttr.getZ(i));

    let u;
    let v;
    if (ay >= ax && ay >= az) {
      u = x;
      v = z;
    } else if (ax >= ay && ax >= az) {
      u = z;
      v = y;
    } else {
      u = x;
      v = y;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }

  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Normalize a BufferGeometry so it can be safely merged with peers in the same material bucket.
 */
function normalizeGeometryForMerge(sourceGeo, matrix, needUv, useWorldUv) {
  const geo = sourceGeo.index ? sourceGeo.toNonIndexed() : sourceGeo.clone();
  geo.applyMatrix4(matrix);

  if (!geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }

  const posAttr = geo.getAttribute('position');
  if (!posAttr) {
    geo.dispose();
    return null;
  }

  const keep = new Set(['position', 'normal']);
  if (needUv) {
    keep.add('uv');
    if (useWorldUv) {
      applyWorldUvToGeometry(geo);
    } else if (!geo.getAttribute('uv')) {
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posAttr.count * 2), 2));
    }
  }

  for (const attrName of Object.keys(geo.attributes)) {
    if (!keep.has(attrName)) {
      geo.deleteAttribute(attrName);
    }
  }

  geo.clearGroups();
  return geo;
}

/**
 * Convert a THREE.Line (polyline) or THREE.LineSegments geometry into segment pairs in group-local space.
 */
function extractLineSegmentPositions(lineObj, matrix) {
  const posAttr = lineObj.geometry && lineObj.geometry.getAttribute('position');
  if (!posAttr || posAttr.count < 2) return null;

  const isSegments = lineObj.isLineSegments === true;
  const v = new THREE.Vector3();
  const out = [];

  if (isSegments) {
    const count = posAttr.count - (posAttr.count % 2);
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(matrix);
      out.push(v.x, v.y, v.z);
    }
  } else {
    for (let i = 0; i < posAttr.count - 1; i++) {
      v.fromBufferAttribute(posAttr, i).applyMatrix4(matrix);
      out.push(v.x, v.y, v.z);
      v.fromBufferAttribute(posAttr, i + 1).applyMatrix4(matrix);
      out.push(v.x, v.y, v.z);
    }
  }
  return out;
}

/**
 * Merge static meshes and static line objects inside `rootGroup` into GPU-batched
 * BufferGeometries grouped by (material, castShadow, receiveShadow).
 * Any object in `excludeSet` (and its entire subtree) is left untouched.
 */
export function batchStaticGroup(rootGroup, excludeSet = new Set()) {
  rootGroup.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();

  const meshBuckets = new Map();
  const lineBuckets = new Map();
  const toRemove = [];

  function walk(node) {
    if (node.userData && node.userData.colliderOnly) {
      toRemove.push(node);
      return;
    }
    if (excludeSet.has(node) || (node.userData && node.userData.dynamic)) {
      // If an excluded mesh uses worldUV, project its UVs in local meter space
      if (
        excludeSet.has(node) &&
        node.isMesh &&
        node.geometry &&
        node.material &&
        node.material.userData &&
        node.material.userData.worldUV &&
        !node.geometry.userData.worldUvApplied
      ) {
        applyWorldUvToGeometry(node.geometry);
        node.geometry.userData.worldUvApplied = true;
      }
      return;
    }

    if (node.isMesh && node.geometry && node.material && !Array.isArray(node.material)) {
      const mat = node.material;
      // Coalesce receiveShadow on opaque lit materials so identical materials merge into a single VBO draw call
      const effReceiveShadow = (!mat.transparent && !mat.isMeshBasicMaterial) ? true : Boolean(node.receiveShadow);
      const key = `${mat.uuid}|${node.castShadow ? 1 : 0}|${effReceiveShadow ? 1 : 0}`;
      let bucket = meshBuckets.get(key);
      if (!bucket) {
        bucket = {
          material: mat,
          castShadow: node.castShadow,
          receiveShadow: effReceiveShadow,
          needUv: Boolean(mat.map || mat.bumpMap || mat.normalMap || mat.roughnessMap || mat.aoMap),
          useWorldUv: Boolean(mat.userData && mat.userData.worldUV),
          geometries: [],
          sources: [],
        };
        meshBuckets.set(key, bucket);
      }
      relMatrix.multiplyMatrices(invRoot, node.matrixWorld);
      const norm = normalizeGeometryForMerge(node.geometry, relMatrix, bucket.needUv, bucket.useWorldUv);
      if (norm) {
        bucket.geometries.push(norm);
        bucket.sources.push(node);
      }
      return;
    }

    if ((node.isLine || node.isLineSegments) && node.geometry && node.material && !Array.isArray(node.material)) {
      const mat = node.material;
      let bucket = lineBuckets.get(mat.uuid);
      if (!bucket) {
        bucket = { material: mat, positions: [], sources: [] };
        lineBuckets.set(mat.uuid, bucket);
      }
      relMatrix.multiplyMatrices(invRoot, node.matrixWorld);
      const segs = extractLineSegmentPositions(node, relMatrix);
      if (segs && segs.length > 0) {
        for (let i = 0; i < segs.length; i++) bucket.positions.push(segs[i]);
        bucket.sources.push(node);
      }
      return;
    }

    const children = node.children;
    for (let i = 0; i < children.length; i++) {
      walk(children[i]);
    }
  }

  walk(rootGroup);

  let mergedMeshCount = 0;
  let originalMeshCount = 0;

  for (const bucket of meshBuckets.values()) {
    if (bucket.geometries.length < 2 && !bucket.useWorldUv) {
      bucket.geometries.forEach((g) => g.dispose());
      continue;
    }
    const mergedGeo = bucket.geometries.length === 1
      ? bucket.geometries[0]
      : mergeGeometries(bucket.geometries, false);
    if (bucket.geometries.length > 1) {
      bucket.geometries.forEach((g) => g.dispose());
    }
    if (!mergedGeo) continue;

    mergedGeo.computeBoundingSphere();
    const mergedMesh = new THREE.Mesh(mergedGeo, bucket.material);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.matrixAutoUpdate = false;
    mergedMesh.updateMatrix();
    rootGroup.add(mergedMesh);

    mergedMeshCount++;
    originalMeshCount += bucket.sources.length;
    bucket.sources.forEach((src) => toRemove.push(src));
  }

  for (const bucket of lineBuckets.values()) {
    if (bucket.sources.length < 2) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(bucket.positions, 3));
    geo.computeBoundingSphere();
    const lines = new THREE.LineSegments(geo, bucket.material);
    lines.matrixAutoUpdate = false;
    lines.updateMatrix();
    rootGroup.add(lines);

    mergedMeshCount++;
    originalMeshCount += bucket.sources.length;
    bucket.sources.forEach((src) => toRemove.push(src));
  }

  toRemove.forEach((obj) => {
    if (obj.parent) obj.parent.remove(obj);
    if (obj.geometry) obj.geometry.dispose();
  });

  function pruneEmptyGroups(node) {
    for (let i = node.children.length - 1; i >= 0; i--) {
      const child = node.children[i];
      if (excludeSet.has(child) || (child.userData && child.userData.dynamic)) continue;
      if (child.isGroup) {
        pruneEmptyGroups(child);
        if (child.children.length === 0) {
          node.remove(child);
        }
      }
    }
  }
  pruneEmptyGroups(rootGroup);

  return { originalMeshCount, mergedMeshCount };
}

/**
 * Merge all static sub-meshes inside a rigid dynamic THREE.Group (such as the B1 rotating
 * car turntable, 1F gala banquet table setup, flagship car, or an articulated character's
 * rigid upperBody/head/limb group) into minimal per-material VBOs while preserving the
 * root group's own dynamic transform and visibility!
 */
export function batchRigidDynamicGroup(group) {
  if (!group) return { originalMeshCount: 0, mergedMeshCount: 0 };
  const prevDynamic = group.userData.dynamic;
  group.userData.dynamic = false;
  const res = batchStaticGroup(group, new Set());
  group.userData.dynamic = prevDynamic;
  return res;
}

const _sharedVertexColorMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.62,
  metalness: 0.08,
});

/**
 * Collapse all non-dynamic child meshes of an articulated character bone group (e.g. headGroup,
 * upperBody, armL, armR, legL, legR) into a SINGLE vertex-colored Mesh (1 Draw Call per limb!).
 * Preserves child groups marked `userData.dynamic = true` (like sub-joints or toggleable props).
 */
export function mergeColoredSubgroup(group, { castShadow = false, material = _sharedVertexColorMat } = {}) {
  if (!group) return null;
  group.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();
  const geos = [];
  const toRemove = [];

  for (let i = 0; i < group.children.length; i++) {
    const child = group.children[i];
    if (child.userData && child.userData.dynamic) continue;
    if (!child.isMesh || !child.geometry || !child.material || Array.isArray(child.material)) continue;
    if (child.material.transparent) continue;

    relMatrix.multiplyMatrices(invRoot, child.matrixWorld);
    const geo = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    geo.applyMatrix4(relMatrix);
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    const pos = geo.getAttribute('position');
    if (!pos) {
      geo.dispose();
      continue;
    }

    const col = child.material.color || new THREE.Color(0xffffff);
    const colors = new Float32Array(pos.count * 3);
    for (let v = 0; v < pos.count; v++) {
      colors[v * 3] = col.r;
      colors[v * 3 + 1] = col.g;
      colors[v * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    for (const attrName of Object.keys(geo.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'color') {
        geo.deleteAttribute(attrName);
      }
    }
    geo.clearGroups();
    geos.push(geo);
    toRemove.push(child);
  }

  if (geos.length < 2) {
    geos.forEach((g) => g.dispose());
    return null;
  }

  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  if (!merged) return null;

  merged.computeBoundingSphere();
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  group.add(mesh);

  for (let i = 0; i < toRemove.length; i++) {
    group.remove(toRemove[i]);
    if (toRemove[i].geometry) toRemove[i].geometry.dispose();
  }
  return mesh;
}

