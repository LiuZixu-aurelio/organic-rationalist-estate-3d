import * as THREE from 'three';
import { BufferGeometryUtils } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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
 * Normalize a BufferGeometry so it can be safely merged with peers in the same material bucket.
 */
function normalizeGeometryForMerge(sourceGeo, matrix, needUv) {
  let geo = sourceGeo.index ? sourceGeo.toNonIndexed() : sourceGeo.clone();
  geo.applyMatrix4(matrix);

  if (!geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }

  const posAttr = geo.getAttribute('position');
  if (!posAttr) {
    geo.dispose();
    return null;
  }

  // Ensure consistent attribute set: position, normal, and optionally uv
  const keep = new Set(['position', 'normal']);
  if (needUv) {
    keep.add('uv');
    if (!geo.getAttribute('uv')) {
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
    if (excludeSet.has(node) || (node.userData && node.userData.dynamic)) {
      return;
    }

    if (node.isMesh && node.geometry && node.material && !Array.isArray(node.material)) {
      const mat = node.material;
      const key = `${mat.uuid}|${node.castShadow ? 1 : 0}|${node.receiveShadow ? 1 : 0}`;
      let bucket = meshBuckets.get(key);
      if (!bucket) {
        bucket = {
          material: mat,
          castShadow: node.castShadow,
          receiveShadow: node.receiveShadow,
          needUv: Boolean(mat.map || mat.normalMap || mat.roughnessMap || mat.aoMap),
          geometries: [],
          sources: [],
        };
        meshBuckets.set(key, bucket);
      }
      relMatrix.multiplyMatrices(invRoot, node.matrixWorld);
      const norm = normalizeGeometryForMerge(node.geometry, relMatrix, bucket.needUv);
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

    // Copy children array since we won't mutate during traversal
    const children = node.children;
    for (let i = 0; i < children.length; i++) {
      walk(children[i]);
    }
  }

  walk(rootGroup);

  let mergedMeshCount = 0;
  let originalMeshCount = 0;

  for (const bucket of meshBuckets.values()) {
    if (bucket.geometries.length < 2) {
      bucket.geometries.forEach((g) => g.dispose());
      continue;
    }
    const mergedGeo = BufferGeometryUtils.mergeBufferGeometries(bucket.geometries, false);
    bucket.geometries.forEach((g) => g.dispose());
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

  // Detach merged source meshes and prune empty static container groups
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
