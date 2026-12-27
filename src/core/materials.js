import * as THREE from 'three';

// =========================================================================
// 3. PROCEDURAL TEXTURES & MATERIALS
// =========================================================================
export function createGrassTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c7c4e';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(122, 156, 96, 0.28)' : 'rgba(62, 90, 52, 0.25)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(14, 14);
  return tex;
}

export function createStoneTileTexture(baseHex, lineHex, rx, ry) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = lineHex; ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(rx, ry);
  return tex;
}

export function createWoodTexture(hex = '#a47e58', rx = 4, ry = 4) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = hex; ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = (y % 32 === 0) ? 'rgba(0,0,0,0.055)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(0, y, 256, 15);
    ctx.fillStyle = 'rgba(40,25,12,0.18)'; ctx.fillRect(0, y + 15, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(rx, ry);
  return tex;
}

// 68-Bay Mega Underground Garage Texture (92m × 90m)
export function create68BayGarageTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#20252d'; ctx.fillRect(0, 0, 1024, 1024);

  ctx.strokeStyle = 'rgba(255,255,255,0.035)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 1024; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 1024); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(1024, i); ctx.stroke();
  }

  // Main Dual-Lane Ring Road
  ctx.strokeStyle = '#303744'; ctx.lineWidth = 82;
  ctx.strokeRect(175, 170, 674, 684);
  ctx.setLineDash([18, 16]); ctx.strokeStyle = 'rgba(56, 189, 248, 0.58)'; ctx.lineWidth = 3.5;
  ctx.strokeRect(175, 170, 674, 684); ctx.setLineDash([]);

  // 68 Parking Bays in 5 Matrices!
  ctx.strokeStyle = '#d8b57c'; ctx.lineWidth = 2.6;

  // 1) North Outer Row: 16 bays
  for (let i = 0; i <= 16; i++) {
    const x = 190 + i * 40;
    ctx.beginPath(); ctx.moveTo(x, 22); ctx.lineTo(x, 112); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(190, 22); ctx.lineTo(190 + 16 * 40, 22); ctx.stroke();

  // 2) North-Center Double-Sided Island: 14 bays (7 North-facing + 7 South-facing)
  for (let i = 0; i <= 7; i++) {
    const x = 350 + i * 44;
    ctx.beginPath(); ctx.moveTo(x, 232); ctx.lineTo(x, 382); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(350, 307); ctx.lineTo(350 + 7 * 44, 307); ctx.stroke();

  // 3) East Outer Row: 14 bays
  for (let i = 0; i <= 14; i++) {
    const y = 180 + i * 46;
    ctx.beginPath(); ctx.moveTo(908, y); ctx.lineTo(998, y); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(998, 180); ctx.lineTo(998, 180 + 14 * 46); ctx.stroke();

  // 4) South-East Outer Row: 12 bays
  for (let i = 0; i <= 12; i++) {
    const x = 360 + i * 42;
    ctx.beginPath(); ctx.moveTo(x, 912); ctx.lineTo(x, 1000); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(360, 1000); ctx.lineTo(360 + 12 * 42, 1000); ctx.stroke();

  // 5) West-South Outer Row: 12 bays
  for (let i = 0; i <= 12; i++) {
    const y = 410 + i * 42;
    ctx.beginPath(); ctx.moveTo(22, y); ctx.lineTo(112, y); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(22, 410); ctx.lineTo(22, 410 + 12 * 42); ctx.stroke();

  // 3-Car Showcase Turntable Ring
  ctx.strokeStyle = 'rgba(216, 181, 124, 0.85)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(340, 560, 74, 0, Math.PI * 2); ctx.stroke();

  return new THREE.CanvasTexture(c);
}

export const matTravertine = new THREE.MeshStandardMaterial({
  map: createStoneTileTexture('#e8e1d4', 'rgba(135,123,106,0.22)', 6, 4), roughness: 0.72, metalness: 0.04
});
export const matBathTile = new THREE.MeshStandardMaterial({
  map: createStoneTileTexture('#d8e2e6', 'rgba(120,140,150,0.28)', 4, 4), roughness: 0.35, metalness: 0.08
});
export const matServiceTile = new THREE.MeshStandardMaterial({
  map: createStoneTileTexture('#d5d7da', 'rgba(110,115,125,0.22)', 4, 4), roughness: 0.65, metalness: 0.05
});
export const matStudioTile = new THREE.MeshStandardMaterial({
  map: createStoneTileTexture('#d9d2cb', 'rgba(110,100,95,0.2)', 4, 4), roughness: 0.55, metalness: 0.05
});
export const matBedroomWood = new THREE.MeshStandardMaterial({
  map: createWoodTexture('#b6926c', 3, 3), roughness: 0.72, metalness: 0.04
});
export const matWood = new THREE.MeshStandardMaterial({
  map: createWoodTexture('#96704c', 4, 4), roughness: 0.75, metalness: 0.05
});
export const matDarkBronze = new THREE.MeshStandardMaterial({ color: 0x292624, roughness: 0.38, metalness: 0.68 });
export const matGlass = new THREE.MeshPhysicalMaterial({
  color: 0x9fc5de, transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.14, depthWrite: false
});
export const matInteriorWall = new THREE.MeshStandardMaterial({ color: 0xf1ede5, roughness: 0.85, metalness: 0.02 });
export const matCurvedWoodWall = new THREE.MeshStandardMaterial({ color: 0xa67c52, roughness: 0.68, metalness: 0.06 });
export const matConcrete = new THREE.MeshStandardMaterial({ color: 0x565c66, roughness: 0.85, metalness: 0.08 });
export const matUndergroundWall = new THREE.MeshStandardMaterial({ color: 0x303640, roughness: 0.82, metalness: 0.12 });
export const matWarmGlow = new THREE.MeshStandardMaterial({ color: 0xffdfad, emissive: 0xffb85c, emissiveIntensity: 0.4, roughness: 0.3 });
export const matWater = new THREE.MeshStandardMaterial({ color: 0x2692b8, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.85 });
export const matPondWater = new THREE.MeshStandardMaterial({ color: 0x224b59, roughness: 0.1, metalness: 0.35, transparent: true, opacity: 0.88 });
export const matPorcelain = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.18, metalness: 0.08 });
export const matBedFabric = new THREE.MeshStandardMaterial({ color: 0xebe6dd, roughness: 0.92 });
export const matBedAccent = new THREE.MeshStandardMaterial({ color: 0xb99a74, roughness: 0.85 });
export const matNannyBed = new THREE.MeshStandardMaterial({ color: 0xd5dee3, roughness: 0.88 });
export const matSofa = new THREE.MeshStandardMaterial({ color: 0xdfd9cf, roughness: 0.9 });

export const exteriorShellMeshes = [];
export function registerShell(mesh) { exteriorShellMeshes.push(mesh); return mesh; }

