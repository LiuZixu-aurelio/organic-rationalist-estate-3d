import * as THREE from 'three';
import {
  matTravertine,
  matMarble,
  matWood,
  matDarkOak,
  matCurvedWoodWall,
  matDarkBronze,
  matChampagneBronze,
  matGlass,
  matWarmGlow,
  matCoveLight,
  matPorcelain,
  matSofa,
  matBedAccent,
  matFabricRug,
  matDarkRug,
  matLeather,
  matVelvet,
  matCinemaSeat,
  matLinenCurtain,
  matStainless,
  matBlackSteel,
  matFoliageIndoor,
  matCeramic,
  matScreenGlow,
  matSafetyYellow,
  matArt1,
  matArt2,
  matArt3,
  matContactAO,
} from '../core/materials.js';

const ART_MATS = [matArt1, matArt2, matArt3];

function box(parent, w, h, d, x, y, z, mat, noCollide = false, castShadow = false) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (noCollide) m.userData.noCollide = true;
  if (castShadow) m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function cyl(parent, rt, rb, h, segs, x, y, z, mat, noCollide = false) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
  m.position.set(x, y, z);
  if (noCollide) m.userData.noCollide = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Grounded contact ambient-occlusion shadow patch underneath furniture (zero lighting cost).
 */
export function addContactShadow(parent, x, z, w, d, y = 0.455, rotY = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), matContactAO);
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = -rotY;
  m.position.set(x, y, z);
  m.userData.noCollide = true;
  parent.add(m);
  return m;
}

/**
 * Architectural area rug with grounded contact shadow.
 */
export function addAreaRug(parent, x, z, w, d, dark = false, y = 0.46) {
  const m = box(parent, w, 0.025, d, x, y, z, dark ? matDarkRug : matFabricRug, true, false);
  return m;
}

/**
 * Sculptural indoor botanical olive/ficus tree in ceramic/travertine planter.
 */
export function addIndoorPlant(parent, x, z, scale = 1.0, yBase = 0.44) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  cyl(g, 0.28 * scale, 0.22 * scale, 0.46 * scale, 12, 0, 0.23 * scale, 0, matCeramic, true);
  cyl(g, 0.24 * scale, 0.24 * scale, 0.04 * scale, 12, 0, 0.45 * scale, 0, matDarkOak, true);
  // Multi-stem trunk & organic foliage clusters
  cyl(g, 0.025 * scale, 0.04 * scale, 0.85 * scale, 6, 0, 0.82 * scale, 0, matDarkOak, true);
  [
    [0, 1.38, 0, 0.42],
    [0.20, 1.18, 0.14, 0.30],
    [-0.22, 1.24, -0.10, 0.32],
    [0.08, 1.62, -0.14, 0.28],
  ].forEach(([cx, cy, cz, r]) => {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 1), matFoliageIndoor);
    leaf.position.set(cx * scale, cy * scale, cz * scale);
    leaf.scale.set(1.1, 0.82, 1.05);
    leaf.userData.noCollide = true;
    g.add(leaf);
  });
  addContactShadow(parent, x, z, 0.85 * scale, 0.85 * scale, yBase + 0.015);
  parent.add(g);
  return g;
}

/**
 * Framed architectural wall art with subtle champagne-bronze gallery frame.
 */
export function addWallArt(parent, x, y, z, w = 1.4, h = 1.0, rotY = 0, variant = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  box(g, w + 0.08, h + 0.08, 0.04, 0, 0, 0, matChampagneBronze, true);
  box(g, w, h, 0.052, 0, 0, 0.004, ART_MATS[variant % ART_MATS.length], true);
  parent.add(g);
  return g;
}

/**
 * Floor lamp with black steel stem and warm glowing linen drum shade.
 */
export function addFloorLamp(parent, x, z, yBase = 0.44) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  cyl(g, 0.20, 0.22, 0.04, 12, 0, 0.02, 0, matMarble, true);
  cyl(g, 0.016, 0.018, 1.48, 8, 0, 0.76, 0, matChampagneBronze, true);
  cyl(g, 0.21, 0.26, 0.34, 14, 0, 1.56, 0, matWarmGlow, true);
  parent.add(g);
  return g;
}

/**
 * Upholstered dining / accent chair with tapered steel legs, cushioned seat & sculpted backrest.
 */
export function addChair(parent, x, z, rotY = 0, matSeat = matSofa, yBase = 0.44, noCollide = true) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  g.rotation.y = rotY;
  // Seat cushion
  box(g, 0.48, 0.09, 0.46, 0, 0.45, 0, matSeat, noCollide);
  // Curved/angled backrest
  box(g, 0.48, 0.38, 0.07, 0, 0.67, -0.20, matSeat, true);
  // 4 slim dark steel legs
  [[-0.20, -0.19], [0.20, -0.19], [-0.20, 0.19], [0.20, 0.19]].forEach(([lx, lz]) => {
    cyl(g, 0.016, 0.013, 0.43, 6, lx, 0.215, lz, matBlackSteel, true);
  });
  parent.add(g);
  return g;
}

/**
 * Plush leather or velvet lounge armchair.
 */
export function addArmchair(parent, x, z, rotY = 0, matUpholstery = matLeather, yBase = 0.44) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  g.rotation.y = rotY;
  box(g, 0.86, 0.36, 0.84, 0, 0.24, 0, matUpholstery, false);
  box(g, 0.86, 0.42, 0.16, 0, 0.62, -0.34, matUpholstery, true);
  box(g, 0.14, 0.26, 0.80, -0.36, 0.48, 0, matUpholstery, true);
  box(g, 0.14, 0.26, 0.80, 0.36, 0.48, 0, matUpholstery, true);
  box(g, 0.52, 0.10, 0.34, 0, 0.47, -0.12, matBedAccent, true);
  addContactShadow(parent, x, z, 1.15, 1.15, yBase + 0.015, rotY);
  parent.add(g);
  return g;
}

/**
 * Multi-seat luxury sofa with seat cushions, backrest, armrests, throw pillows & coffee table.
 */
export function addSofaUnit(parent, x, z, length = 3.0, rotY = 0, matUpholstery = matSofa, yBase = 0.44) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  g.rotation.y = rotY;
  // Low walnut plinth base
  box(g, length, 0.14, 0.96, 0, 0.09, 0, matDarkOak, false);
  // Cushioned seat deck
  box(g, length - 0.16, 0.28, 0.88, 0, 0.30, 0.02, matUpholstery, false);
  // Backrest
  box(g, length, 0.46, 0.20, 0, 0.56, -0.38, matUpholstery, true);
  // Left & right armrests
  box(g, 0.20, 0.36, 0.94, -length / 2 + 0.10, 0.44, 0, matUpholstery, true);
  box(g, 0.20, 0.36, 0.94, length / 2 - 0.10, 0.44, 0, matUpholstery, true);
  // Throw pillows
  const pCount = Math.max(2, Math.floor(length / 1.1));
  for (let i = 0; i < pCount; i++) {
    const px = -length * 0.34 + (pCount > 1 ? (i / (pCount - 1)) * length * 0.68 : 0);
    box(g, 0.44, 0.32, 0.12, px, 0.56, -0.22, i % 2 === 0 ? matBedAccent : matVelvet, true);
  }
  addContactShadow(parent, x, z, length + 0.35, 1.35, yBase + 0.015, rotY);
  parent.add(g);
  return g;
}

/**
 * Sculpted coffee table with veined Calacatta marble top, bronze frame & decorative ceramic bowl.
 */
export function addCoffeeTable(parent, x, z, w = 1.6, d = 0.9, rotY = 0, round = false, yBase = 0.44) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  g.rotation.y = rotY;
  if (round) {
    const r = w * 0.5;
    cyl(g, r * 0.55, r * 0.62, 0.30, 18, 0, 0.15, 0, matDarkBronze, false);
    cyl(g, r, r, 0.06, 22, 0, 0.33, 0, matMarble, true);
    cyl(g, 0.18, 0.12, 0.10, 12, 0.15, 0.41, -0.10, matCeramic, true);
    addContactShadow(parent, x, z, w + 0.35, w + 0.35, yBase + 0.015);
  } else {
    box(g, w, 0.06, d, 0, 0.35, 0, matMarble, false);
    box(g, w - 0.18, 0.30, d - 0.18, 0, 0.16, 0, matDarkBronze, false);
    box(g, 0.34, 0.04, 0.24, -w * 0.22, 0.40, 0.06, matArt1, true);
    cyl(g, 0.14, 0.10, 0.10, 10, w * 0.22, 0.43, -0.08, matCeramic, true);
    addContactShadow(parent, x, z, w + 0.35, d + 0.35, yBase + 0.015, rotY);
  }
  parent.add(g);
  return g;
}

/**
 * Full Dining Table Suite with marble/walnut top, sculptural pedestals, chairs all around & overhead linear pendant.
 */
export function addDiningSuite(parent, x, z, w = 4.6, d = 1.45, seatsPerSide = 5, ceilY = 3.9, yBase = 0.44) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  // Tabletop
  box(g, w, 0.07, d, 0, 0.76, 0, matDarkOak, false, true);
  // Twin bronze architectural pedestals
  cyl(g, 0.24, 0.30, 0.72, 12, -w * 0.28, 0.36, 0, matDarkBronze, false);
  cyl(g, 0.24, 0.30, 0.72, 12, w * 0.28, 0.36, 0, matDarkBronze, false);
  // Centerpiece floral tray
  box(g, 0.9, 0.04, 0.28, 0, 0.81, 0, matMarble, true);
  cyl(g, 0.12, 0.10, 0.24, 10, 0, 0.95, 0, matCeramic, true);
  addContactShadow(parent, x, z, w + 0.9, d + 1.1, yBase + 0.015);
  parent.add(g);

  // Side chairs
  const span = w - 0.8;
  for (let i = 0; i < seatsPerSide; i++) {
    const cx = x - span * 0.5 + (seatsPerSide > 1 ? (i / (seatsPerSide - 1)) * span : 0);
    addChair(parent, cx, z - d * 0.5 - 0.44, 0, matSofa, yBase, true);
    addChair(parent, cx, z + d * 0.5 + 0.44, Math.PI, matSofa, yBase, true);
  }
  // Head chairs at both ends
  addChair(parent, x - w * 0.5 - 0.46, z, Math.PI / 2, matLeather, yBase, true);
  addChair(parent, x + w * 0.5 + 0.46, z, -Math.PI / 2, matLeather, yBase, true);

  // Suspended champagne-bronze linear dining chandelier
  const pendH = Math.max(0.5, ceilY - 2.35);
  box(parent, w * 0.65, 0.055, 0.10, x, 2.35, z, matChampagneBronze, true);
  box(parent, w * 0.60, 0.035, 0.06, x, 2.31, z, matCoveLight, true);
  [-w * 0.24, w * 0.24].forEach((dx) => {
    cyl(parent, 0.009, 0.009, pendH, 6, x + dx, 2.35 + pendH * 0.5, z, matBlackSteel, true);
  });
}

/**
 * Round breakfast / meeting table surrounded by N radial chairs.
 */
export function addRoundTableSet(parent, x, z, radius = 1.15, chairCount = 4, matTop = matMarble, matChair = matSofa, yBase = 0.44) {
  cyl(parent, radius, radius, 0.06, 22, x, yBase + 0.75, z, matTop, false);
  cyl(parent, 0.16, 0.36, 0.72, 14, x, yBase + 0.36, z, matDarkBronze, false);
  addContactShadow(parent, x, z, radius * 2.5, radius * 2.5, yBase + 0.015);
  for (let i = 0; i < chairCount; i++) {
    const a = (i / chairCount) * Math.PI * 2 + 0.3;
    const dist = radius + 0.46;
    addChair(parent, x + Math.sin(a) * dist, z + Math.cos(a) * dist, a + Math.PI, matChair, yBase, true);
  }
}

/**
 * Full Chinese + Western Kitchen Suite:
 * L-shaped cabinetry, Calacatta marble countertop, stove, sink, upper wall cabinets,
 * stainless chimney range hood, double-door refrigerator, and open show island with bar stools!
 */
export function addFullKitchenSuite(parent, yBase = 0.44) {
  // 1) Enclosed Chinese Kitchen (x ∈ [-11.2, -6.2], z ∈ [-11.8, -7.3], door centered at x=-8.7, z=-7.3)
  // North counter run along z = -11.45
  box(parent, 4.6, 0.86, 0.65, -8.7, yBase + 0.43, -11.35, matDarkOak, false);
  box(parent, 4.66, 0.05, 0.68, -8.7, yBase + 0.885, -11.35, matMarble, true);
  // Induction cooktop + cast-iron grates
  box(parent, 0.86, 0.03, 0.52, -9.6, yBase + 0.92, -11.35, matBlackSteel, true);
  // Inset stainless sink + gooseneck faucet
  box(parent, 0.76, 0.03, 0.46, -7.5, yBase + 0.915, -11.35, matStainless, true);
  cyl(parent, 0.018, 0.018, 0.30, 8, -7.5, yBase + 1.06, -11.56, matChampagneBronze, true);
  // Upper cabinets + glowing under-cabinet strip + stainless range hood
  box(parent, 1.8, 0.78, 0.38, -7.5, yBase + 1.98, -11.52, matDarkOak, true);
  box(parent, 1.7, 0.025, 0.06, -7.5, yBase + 1.58, -11.42, matCoveLight, true);
  box(parent, 0.92, 0.14, 0.54, -9.6, yBase + 1.72, -11.38, matStainless, true);
  box(parent, 0.34, 1.25, 0.30, -9.6, yBase + 2.40, -11.52, matStainless, true);
  // West counter return + tall double-door stainless refrigerator at (-10.75, -8.35)
  box(parent, 0.65, 0.86, 2.2, -10.75, yBase + 0.43, -9.95, matDarkOak, false);
  box(parent, 0.68, 0.05, 2.24, -10.75, yBase + 0.885, -9.95, matMarble, true);
  box(parent, 0.76, 2.15, 0.96, -10.68, yBase + 1.075, -8.25, matStainless, false);
  box(parent, 0.03, 0.72, 0.03, -10.28, yBase + 1.32, -8.36, matDarkBronze, true);
  box(parent, 0.03, 0.72, 0.03, -10.28, yBase + 1.32, -8.14, matDarkBronze, true);

  // 2) Open Western Show Kitchen Island (x=-8.7, z=-4.6) with Calacatta waterfall marble + 4 bar stools + pendant lights
  box(parent, 3.6, 0.86, 1.15, -8.7, yBase + 0.43, -4.6, matDarkOak, false);
  box(parent, 3.72, 0.06, 1.26, -8.7, yBase + 0.89, -4.6, matMarble, true);
  box(parent, 0.55, 0.03, 0.40, -7.8, yBase + 0.925, -4.6, matStainless, true);
  addContactShadow(parent, -8.7, -4.6, 4.1, 1.7, yBase + 0.015);
  for (let i = 0; i < 4; i++) {
    const sx = -10.05 + i * 0.90;
    cyl(parent, 0.21, 0.19, 0.08, 12, sx, yBase + 0.65, -3.72, matLeather, true);
    cyl(parent, 0.025, 0.025, 0.62, 8, sx, yBase + 0.31, -3.72, matBlackSteel, true);
    cyl(parent, 0.16, 0.18, 0.03, 10, sx, yBase + 0.015, -3.72, matBlackSteel, true);
  }
  // Trio of warm glass pendant globes over western island
  [-9.7, -8.7, -7.7].forEach((px) => {
    cyl(parent, 0.008, 0.008, 1.35, 6, px, yBase + 2.85, -4.6, matBlackSteel, true);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), matWarmGlow);
    globe.position.set(px, yBase + 2.15, -4.6);
    globe.userData.noCollide = true;
    parent.add(globe);
  });
}

/**
 * Complete Bedroom Suite Furnishings:
 * Grounded rug, twin nightstands with warm glowing table lamps, full-height walnut wardrobe,
 * writing desk + chair, framed art, and subtle sheer window drapery.
 */
export function addBedroomFurnishings(parent, opts) {
  const {
    bedX, bedZ, bedRotY = 0, isSingle = false,
    wardrobe = null, // { x, z, w, d }
    desk = null,     // { x, z, rotY }
    armchair = null, // { x, z, rotY }
    plant = null,    // { x, z }
    art = null,      // { x, y, z, rotY, variant }
    yBase = 0.44,
  } = opts;

  // Woven rug beneath bed
  const rugW = isSingle ? 2.2 : 3.2;
  const rugD = isSingle ? 2.4 : 3.0;
  addAreaRug(parent, bedX, bedZ, rugW, rugD, false, yBase + 0.018);

  // Nightstands flanking the headboard
  const sinR = Math.sin(bedRotY);
  const cosR = Math.cos(bedRotY);
  const sideOffsets = isSingle ? [1.05] : [-1.45, 1.45];
  const backOffset = isSingle ? -0.65 : -0.72;
  sideOffsets.forEach((sx) => {
    const nx = bedX + sx * cosR + backOffset * sinR;
    const nz = bedZ - sx * sinR + backOffset * cosR;
    box(parent, 0.52, 0.48, 0.46, nx, yBase + 0.24, nz, matDarkOak, true);
    box(parent, 0.54, 0.03, 0.48, nx, yBase + 0.495, nz, matMarble, true);
    // Warm bedside table lamp
    cyl(parent, 0.07, 0.09, 0.22, 10, nx, yBase + 0.62, nz, matChampagneBronze, true);
    cyl(parent, 0.13, 0.16, 0.18, 12, nx, yBase + 0.78, nz, matWarmGlow, true);
  });

  // Full-height built-in wardrobe with champagne bronze vertical pulls
  if (wardrobe) {
    const { x, z, w, d } = wardrobe;
    const wh = 2.55;
    box(parent, w, wh, d, x, yBase + wh * 0.5, z, matDarkOak, false);
    // Subtle vertical door reveals/handles
    const alongX = w >= d;
    const span = alongX ? w : d;
    const panels = Math.max(2, Math.round(span / 0.7));
    for (let i = 1; i < panels; i++) {
      const off = -span * 0.5 + (span * i) / panels;
      if (alongX) {
        box(parent, 0.02, 0.75, d + 0.04, x + off, yBase + 1.25, z, matChampagneBronze, true);
      } else {
        box(parent, w + 0.04, 0.75, 0.02, x, yBase + 1.25, z + off, matChampagneBronze, true);
      }
    }
    addContactShadow(parent, x, z, w + 0.22, d + 0.22, yBase + 0.015);
  }

  if (desk) {
    addExecutiveDesk(parent, desk.x, desk.z, desk.rotY || 0, 1.45, 0.68, yBase);
  }
  if (armchair) {
    addArmchair(parent, armchair.x, armchair.z, armchair.rotY || 0, matVelvet, yBase);
  }
  if (plant) {
    addIndoorPlant(parent, plant.x, plant.z, 0.88, yBase);
  }
  if (art) {
    addWallArt(parent, art.x, art.y || yBase + 1.65, art.z, 1.35, 0.95, art.rotY || 0, art.variant || 0);
  }
}

/**
 * Executive Study Desk with monitor/laptop, brass desk lamp & leather chair.
 */
export function addExecutiveDesk(parent, x, z, rotY = 0, w = 2.0, d = 0.92, yBase = 0.44) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  g.rotation.y = rotY;
  box(g, w, 0.06, d, 0, 0.75, 0, matDarkOak, false);
  box(g, 0.46, 0.72, d - 0.1, -w * 0.34, 0.36, 0, matDarkBronze, false);
  box(g, 0.08, 0.72, d - 0.1, w * 0.42, 0.36, 0, matDarkBronze, false);
  // Wide OLED monitor + desk lamp
  box(g, 0.72, 0.42, 0.03, 0, 1.06, -d * 0.24, matScreenGlow, true);
  box(g, 0.14, 0.12, 0.10, 0, 0.84, -d * 0.24, matBlackSteel, true);
  cyl(g, 0.09, 0.11, 0.03, 10, w * 0.34, 0.795, -d * 0.22, matChampagneBronze, true);
  cyl(g, 0.015, 0.015, 0.38, 6, w * 0.34, 0.98, -d * 0.22, matChampagneBronze, true);
  cyl(g, 0.10, 0.14, 0.12, 10, w * 0.34, 1.16, -d * 0.22, matWarmGlow, true);
  addContactShadow(parent, x, z, w + 0.4, d + 0.6, yBase + 0.015, rotY);
  parent.add(g);

  // Executive chair positioned behind desk (+Z in desk local space)
  const sinR = Math.sin(rotY);
  const cosR = Math.cos(rotY);
  addChair(parent, x + sinR * (d * 0.5 + 0.48), z + cosR * (d * 0.5 + 0.48), rotY + Math.PI, matLeather, yBase, true);
}

/**
 * Full-height architectural bookcase with illuminated shelves & curated book blocks.
 */
export function addBookshelf(parent, x, z, w = 2.6, rotY = 0, yBase = 0.44) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  g.rotation.y = rotY;
  const h = 2.65;
  const d = 0.38;
  // Back panel + side gables
  box(g, w, h, 0.04, 0, h * 0.5, -d * 0.46, matDarkOak, false);
  box(g, 0.06, h, d, -w * 0.48, h * 0.5, 0, matDarkOak, false);
  box(g, 0.06, h, d, w * 0.48, h * 0.5, 0, matDarkOak, false);
  // 5 horizontal shelves + subtle cove glow + book blocks
  for (let s = 0; s < 5; s++) {
    const sy = 0.36 + s * 0.52;
    box(g, w - 0.08, 0.04, d, 0, sy, 0, matWood, true);
    if (s === 2) {
      box(g, w - 0.24, 0.02, 0.04, 0, sy - 0.03, -d * 0.30, matCoveLight, true);
    }
    // Stylized book stacks
    const bMat = s % 2 === 0 ? matBedAccent : matCeramic;
    box(g, w * 0.28, 0.28, 0.22, -w * 0.26, sy + 0.16, -0.02, bMat, true);
    box(g, w * 0.24, 0.24, 0.22, w * 0.22, sy + 0.14, -0.02, matDarkBronze, true);
  }
  addContactShadow(parent, x, z, w + 0.2, d + 0.3, yBase + 0.015, rotY);
  parent.add(g);
}

/**
 * Sculpted Concert Grand Piano with curved tail, propped lid, ivory/ebony keyboard & bench!
 */
export function addGrandPiano(parent, x, z, rotY = 0.4, yBase = 0.48) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  g.rotation.y = rotY;
  // Main soundboard body + curved tail
  box(g, 1.52, 0.34, 1.35, 0, 0.86, 0.15, matBlackSteel, false);
  cyl(g, 0.72, 0.72, 0.34, 18, -0.06, 0.86, -0.62, matBlackSteel, false);
  // Keyboard bed + ivory keys
  box(g, 1.46, 0.14, 0.36, 0, 0.74, 0.94, matBlackSteel, true);
  box(g, 1.32, 0.05, 0.22, 0, 0.82, 0.98, matPorcelain, true);
  // Propped open acoustic lid + brass prop stick
  const lid = box(g, 1.48, 0.04, 1.75, -0.14, 1.30, -0.18, matBlackSteel, true);
  lid.rotation.z = -0.34;
  cyl(g, 0.014, 0.014, 0.65, 6, 0.56, 1.24, -0.15, matChampagneBronze, true);
  // 3 tapered legs + pedal lyre
  [[-0.64, 0.74], [0.64, 0.74], [-0.08, -1.05]].forEach(([lx, lz]) => {
    cyl(g, 0.045, 0.028, 0.70, 8, lx, 0.35, lz, matBlackSteel, true);
  });
  cyl(g, 0.02, 0.02, 0.55, 6, 0, 0.32, 0.55, matChampagneBronze, true);
  // Upholstered piano bench
  box(g, 0.82, 0.10, 0.38, 0, 0.50, 1.56, matLeather, true);
  [[-0.36, 1.40], [0.36, 1.40], [-0.36, 1.72], [0.36, 1.72]].forEach(([lx, lz]) => {
    cyl(g, 0.018, 0.016, 0.46, 6, lx, 0.23, lz, matBlackSteel, true);
  });
  addContactShadow(parent, x, z, 2.3, 2.6, yBase + 0.012, rotY);
  parent.add(g);
}

/**
 * Zen Tea Room ensemble: low walnut table, woven tatami mat, 4 silk cushions & ceramic tea set.
 */
export function addTeaRoomSuite(parent, x, z, yBase = 0.44) {
  addAreaRug(parent, x, z, 3.6, 2.6, false, yBase + 0.016);
  box(parent, 2.1, 0.06, 1.05, x, yBase + 0.34, z, matDarkOak, false);
  [[-0.85, -0.38], [0.85, -0.38], [-0.85, 0.38], [0.85, 0.38]].forEach(([dx, dz]) => {
    box(parent, 0.08, 0.32, 0.08, x + dx, yBase + 0.16, z + dz, matDarkOak, true);
  });
  // Teapot & teacups
  cyl(parent, 0.11, 0.13, 0.14, 12, x - 0.15, yBase + 0.44, z, matCeramic, true);
  [-0.55, 0.25, 0.55].forEach((dx) => {
    cyl(parent, 0.045, 0.038, 0.06, 8, x + dx, yBase + 0.40, z + 0.18, matPorcelain, true);
  });
  // 4 zabuton floor cushions
  [[-0.55, -0.92], [0.55, -0.92], [-0.55, 0.92], [0.55, 0.92]].forEach(([dx, dz]) => {
    box(parent, 0.58, 0.09, 0.58, x + dx, yBase + 0.065, z + dz, matBedAccent, true);
  });
  addContactShadow(parent, x, z, 2.4, 1.4, yBase + 0.012);
}

/**
 * Laundry & Utility Appliances: front-load washer + dryer pair, marble folding counter & shelving.
 */
export function addLaundryAppliances(parent, x, z, rotY = 0, yBase = 0.44) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  g.rotation.y = rotY;
  // Twin front-load washer & dryer
  [-0.42, 0.42].forEach((wx) => {
    box(g, 0.68, 0.88, 0.66, wx, 0.44, 0, matPorcelain, false);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 14), matBlackSteel);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(wx, 0.46, 0.33);
    drum.userData.noCollide = true;
    g.add(drum);
  });
  // Continuous folding countertop + wall shelf
  box(g, 1.72, 0.05, 0.70, 0, 0.905, 0, matMarble, true);
  box(g, 1.68, 0.04, 0.36, 0, 1.68, -0.16, matWood, true);
  box(g, 0.52, 0.24, 0.32, -0.42, 1.82, -0.16, matBedFabricFallback(), true);
  parent.add(g);
}
function matBedFabricFallback() { return matSofa; }

/**
 * Architectural recessed ceiling downlights + subtle perimeter warm cove light strips for a floor!
 * Batches into just 2 draw calls per floor (downlight bronze bezels + matCoveLight emitters).
 */
export function addFloorCeilingLights(parent, ceilY, bounds = { xMin: -18, xMax: 18, zMin: -10.8, zMax: 10.8 }) {
  const { xMin, xMax, zMin, zMax } = bounds;
  const cx = (xMin + xMax) * 0.5;
  const czMid = (zMin + zMax) * 0.5;
  const spanX = (xMax - xMin) * 0.80;
  const spanZ = (zMax - zMin) * 0.82;

  // Grid of recessed warm downlights (skip central stairwell hole r < 3.5)
  for (let x = xMin + 2.5; x <= xMax - 2.0; x += 5.4) {
    for (let z = zMin + 2.4; z <= zMax - 2.0; z += 5.2) {
      if (Math.hypot(x, z) < 3.5) continue;
      cyl(parent, 0.13, 0.13, 0.03, 10, x, ceilY - 0.02, z, matDarkBronze, true);
      cyl(parent, 0.095, 0.095, 0.035, 10, x, ceilY - 0.025, z, matCoveLight, true);
    }
  }
  // Linear architectural ceiling cove glow strips + sleek matte-black linear HVAC diffusers
  [-4.4, 4.4].forEach((cz) => {
    box(parent, spanX, 0.03, 0.08, cx, ceilY - 0.03, cz, matCoveLight, true);
    // Minimalist black linear AC supply slots flanking the cove strip
    box(parent, 2.6, 0.035, 0.12, cx - 7.5, ceilY - 0.02, cz + (cz > 0 ? 1.8 : -1.8), matBlackSteel, true);
    box(parent, 2.6, 0.035, 0.12, cx + 7.5, ceilY - 0.02, cz + (cz > 0 ? 1.8 : -1.8), matBlackSteel, true);
  });
  // Subtle perimeter curtain-box / dropped ceiling cornice trim along N/S & E/W facades
  box(parent, spanX + 3.2, 0.14, 0.24, cx, ceilY - 0.07, zMin - 0.45, matTravertine, true);
  box(parent, spanX + 3.2, 0.14, 0.24, cx, ceilY - 0.07, zMax + 0.45, matTravertine, true);
  box(parent, 0.24, 0.14, spanZ + 2.4, xMin - 0.45, ceilY - 0.07, czMid, matTravertine, true);
  box(parent, 0.24, 0.14, spanZ + 2.4, xMax + 0.45, ceilY - 0.07, czMid, matTravertine, true);
}

/**
 * Floor-to-ceiling sheer linen architectural curtain panels framing exterior glass walls.
 */
export function addWindowDrapery(parent, x, z, width = 1.15, h = 3.1, rotY = 0, yBase = 0.44) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  g.rotation.y = rotY;
  // Soft pleated vertical drapery folds
  const folds = 4;
  const fw = width / folds;
  for (let i = 0; i < folds; i++) {
    const fx = -width * 0.5 + (i + 0.5) * fw;
    const fz = (i % 2 === 0 ? 0.03 : -0.03);
    box(g, fw * 1.12, h, 0.06, fx, h * 0.5, fz, matLinenCurtain, true);
  }
  parent.add(g);
}

/**
 * Closet hanging garment rail with stylized tailored wardrobe silhouettes.
 */
export function addClosetGarmentRack(parent, x, z, length = 3.2, rotY = 0, yBase = 0.44) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  g.rotation.y = rotY;
  cyl(g, 0.015, 0.015, length, 8, 0, 1.88, 0, matChampagneBronze, true).rotation.z = Math.PI / 2;
  const garmentMats = [matSofa, matBlackSteel, matVelvet, matBedAccent, matLeather];
  const count = Math.max(4, Math.floor(length / 0.28));
  for (let i = 0; i < count; i++) {
    const gx = -length * 0.44 + (i / Math.max(1, count - 1)) * length * 0.88;
    const gh = 0.82 + (i % 3) * 0.14;
    box(g, 0.08, gh, 0.42, gx, 1.84 - gh * 0.5, 0, garmentMats[i % garmentMats.length], true);
  }
  parent.add(g);
}

/**
 * Dynamic 1F Gala Banquet Table Setup (toggled live via Chef interaction or Banquet Estate Mode!).
 */
export function createBanquetGalaGroup(parent, x = 5.4, z = -8.2, yTop = 1.24) {
  const gala = new THREE.Group();
  gala.position.set(x, yTop, z);
  gala.userData.dynamic = true;
  gala.visible = false;

  // Champagne-gold silk runner
  box(gala, 4.1, 0.015, 0.44, 0, 0.008, 0, matChampagneBronze, true);
  // 3 glowing brass candelabras along centerpiece
  [-1.35, 0, 1.35].forEach((cx) => {
    cyl(gala, 0.08, 0.10, 0.03, 10, cx, 0.025, 0, matChampagneBronze, true);
    cyl(gala, 0.018, 0.022, 0.28, 8, cx, 0.17, 0, matChampagneBronze, true);
    cyl(gala, 0.024, 0.024, 0.12, 8, cx, 0.36, 0, matPorcelain, true);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), matWarmGlow);
    flame.position.set(cx, 0.45, 0);
    flame.userData.noCollide = true;
    gala.add(flame);
  });
  // 10 formal place settings (porcelain charger plates + wine goblets)
  for (let i = 0; i < 5; i++) {
    const px = -1.6 + i * 0.8;
    [-0.48, 0.48].forEach((pz) => {
      cyl(gala, 0.15, 0.13, 0.022, 12, px, 0.016, pz, matPorcelain, true);
      cyl(gala, 0.038, 0.028, 0.14, 8, px + 0.16, 0.08, pz * 0.72, matGlass, true);
    });
  }
  parent.add(gala);
  return gala;
}

/**
 * B1 68-Bay Garage Architectural Realism:
 * Structural column grid with yellow/black bumper guards, rubber wheel stops, overhead zone signage,
 * VIP concierge lounge, car-detailing gantry, and multi-screen security control center!
 */
export function addB1GarageDetails(gB1) {
  const y0 = 0.42;

  // 1) Structural concrete column grid with safety yellow bumper sleeves (carefully placed clear of ring road!)
  const colCoords = [
    [-27, -35.5], [-12, -35.5], [4, -35.5], [20, -35.5], [34, -35.5],
    [-27, -18.5], [34, -18.5],
    [-27, 14.5], [-12, 14.5], [16, 14.5], [34, 14.5],
    [-27, 35.5], [-12, 35.5], [4, 35.5], [20, 35.5], [34, 35.5],
  ];
  colCoords.forEach(([cx, cz]) => {
    box(gB1, 0.65, 3.6, 0.65, cx, y0 + 1.8, cz, matDarkBronze, false);
    box(gB1, 0.70, 0.85, 0.70, cx, y0 + 0.55, cz, matSafetyYellow, true);
    box(gB1, 0.72, 0.14, 0.72, cx, y0 + 0.55, cz, matBlackSteel, true);
  });

  // 2) Wheel stops across North (16 bays), East (14 bays), South (12 bays), West (12 bays)
  for (let i = 0; i < 16; i++) {
    box(gB1, 1.85, 0.12, 0.16, -25 + i * 3.85, y0 + 0.06, -42.1, matSafetyYellow, true);
  }
  for (let i = 0; i < 14; i++) {
    box(gB1, 0.16, 0.12, 1.85, 43.1, y0 + 0.06, -25 + i * 4.6, matSafetyYellow, true);
  }
  for (let i = 0; i < 12; i++) {
    box(gB1, 1.85, 0.12, 0.16, -8 + i * 4.2, y0 + 0.06, 42.8, matSafetyYellow, true);
  }
  for (let i = 0; i < 12; i++) {
    box(gB1, 0.16, 0.12, 1.85, -43.1, y0 + 0.06, 2 + i * 4.4, matSafetyYellow, true);
  }

  // 3) Illuminated overhead directional wayfinding signboards along ring road
  [[-16, -30, 0], [16, -30, 0], [0, 16, 0], [28, 0, Math.PI / 2]].forEach(([sx, sz, rot]) => {
    const sg = new THREE.Group();
    sg.position.set(sx, y0 + 3.25, sz);
    sg.rotation.y = rot;
    box(sg, 3.2, 0.36, 0.12, 0, 0, 0, matBlackSteel, true);
    box(sg, 2.9, 0.18, 0.14, 0, 0, 0, matCoveLight, true);
    gB1.add(sg);
  });

  // 4) VIP Elevator Lobby Concierge Desk + Arrival Lounge (inside x ∈ [-8, 12], z ∈ [-6, 10])
  box(gB1, 3.0, 1.05, 0.78, 8.2, y0 + 0.525, 2.0, matMarble, false);
  box(gB1, 2.9, 0.04, 0.06, 8.2, y0 + 0.06, 1.58, matCoveLight, true);
  addSofaUnit(gB1, 5.6, 6.8, 2.8, Math.PI, matLeather, y0);
  addCoffeeTable(gB1, 5.6, 5.1, 1.4, 0.75, 0, false, y0);
  addIndoorPlant(gB1, 10.6, 8.2, 1.1, y0);
  addIndoorPlant(gB1, 10.6, -4.4, 1.1, y0);

  // 5) Car Detailing & PPF Wash Gantry Arch (East-South maintenance zone x=24, z=28)
  box(gB1, 0.24, 2.75, 0.24, 21.2, y0 + 1.38, 28, matStainless, false);
  box(gB1, 0.24, 2.75, 0.24, 26.8, y0 + 1.38, 28, matStainless, false);
  box(gB1, 5.9, 0.28, 0.40, 24.0, y0 + 2.82, 28, matBlackSteel, true);
  box(gB1, 5.4, 0.08, 0.44, 24.0, y0 + 2.68, 28, matCoveLight, true);

  // 6) Security Control Room Multi-Monitor Console (x ∈ [-35.3, -29.1], z ∈ [-35.1, -28.9])
  box(gB1, 3.8, 0.78, 0.85, -32.2, y0 + 0.39, -33.6, matBlackSteel, false);
  for (let m = 0; m < 4; m++) {
    box(gB1, 0.78, 0.46, 0.04, -33.55 + m * 0.90, y0 + 1.08, -33.85, matScreenGlow, true);
  }
  addChair(gB1, -33.0, -32.5, Math.PI, matLeather, y0, true);
  addChair(gB1, -31.4, -32.5, Math.PI, matLeather, y0, true);

  // 7) Staff Dorms (4 rooms x ∈ [-44.3, -36.7]): wardrobe + small desk in each dorm
  for (let i = 0; i < 4; i++) {
    const dz = -33.6 + i * 4.2;
    box(gB1, 1.3, 2.3, 0.55, -38.6, y0 + 1.15, dz - 1.35, matWood, false);
  }
}

/**
 * B2 12-Facility Mega-Complex Furnishings:
 * - 24-Seat Tiered Dolby Cinema
 * - KTV Livehouse Lounge + Bar + Mic Stand
 * - Indoor Basketball Hoops + Bench
 * - Gym Treadmills, Benches, Weights & Golf Simulator Bay
 * - 50m Pool Deck Loungers + Stainless Ladders + Sauna Cabin
 * - Wine Cellar Tasting Table + Chairs + Oak Barrels
 * - B2 Central Arrival Lounge
 */
export function addB2FacilityDetails(gB2) {
  const y0 = 0.44;

  // 1) 24-Seat Tiered Dolby Cinema (x ∈ [-16, 4], z ∈ [14, 38], screen at z = 37.5)
  for (let row = 0; row < 4; row++) {
    const rz = 20.5 + row * 3.1;
    const riserH = (3 - row) * 0.24;
    if (riserH > 0.02) {
      box(gB2, 13.5, riserH, 2.6, -6, y0 + riserH * 0.5, rz, matDarkBronze, true);
    }
    for (let col = 0; col < 6; col++) {
      const sx = -11.5 + col * 2.2;
      const sy = y0 + riserH;
      // Plush cinema recliner facing +Z (screen at z = 37.5)
      box(gB2, 0.88, 0.42, 0.92, sx, sy + 0.21, rz, matCinemaSeat, false);
      box(gB2, 0.88, 0.62, 0.20, sx, sy + 0.66, rz - 0.38, matCinemaSeat, true);
      box(gB2, 0.14, 0.30, 0.84, sx - 0.44, sy + 0.46, rz, matBlackSteel, true);
      box(gB2, 0.14, 0.30, 0.84, sx + 0.44, sy + 0.46, rz, matBlackSteel, true);
    }
  }
  // Cinema warm wall sconces
  [18, 25, 32].forEach((wz) => {
    box(gB2, 0.08, 1.4, 0.12, -15.6, y0 + 1.8, wz, matCoveLight, true);
    box(gB2, 0.08, 1.4, 0.12, 3.6, y0 + 1.8, wz, matCoveLight, true);
  });

  // 2) KTV Livehouse Lounge (x ∈ [4, 16], z ∈ [14, 38], stage at z = 35.5)
  addSofaUnit(gB2, 10.0, 22.0, 5.2, 0, matVelvet, y0);
  addSofaUnit(gB2, 6.4, 25.5, 4.2, Math.PI / 2, matVelvet, y0);
  addSofaUnit(gB2, 13.6, 25.5, 4.2, -Math.PI / 2, matVelvet, y0);
  addCoffeeTable(gB2, 10.0, 25.5, 2.8, 1.3, 0, false, y0);
  // Stage mic stand & warm footlight bar
  cyl(gB2, 0.02, 0.02, 1.45, 6, 10.0, y0 + 1.05, 34.8, matStainless, true);
  box(gB2, 7.8, 0.06, 0.10, 10.0, y0 + 0.42, 33.9, matCoveLight, true);

  // 3) Indoor Basketball Court (x ∈ [-44, -18], z ∈ [-36, 14], center (-31, -10))
  // Twin basketball hoops at z = -24.5 and z = +4.5
  [-24.5, 4.5].forEach((hz) => {
    const dir = hz < -10 ? 1 : -1;
    // Heavy padded stanchion + arm + glass backboard + orange rim
    box(gB2, 0.36, 3.1, 0.36, -31, y0 + 1.55, hz - dir * 1.4, matBlackSteel, false);
    box(gB2, 0.24, 0.24, 1.4, -31, y0 + 2.95, hz - dir * 0.7, matBlackSteel, true);
    box(gB2, 1.85, 1.08, 0.06, -31, y0 + 3.15, hz, matGlass, true);
    box(gB2, 1.88, 0.06, 0.08, -31, y0 + 2.63, hz, matSafetyYellow, true);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 16), matCeramic);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(-31, y0 + 2.78, hz + dir * 0.32);
    hoop.userData.noCollide = true;
    gB2.add(hoop);
  });
  // Sideline team bench
  box(gB2, 0.55, 0.48, 5.2, -20.5, y0 + 0.24, -10, matWood, false);

  // 4) Pro Gym & Golf Simulator Hall (x ∈ [-44, -18], z ∈ [14, 34])
  // Golf simulator wide projection screen along west wall x = -43.2, z = 24
  box(gB2, 0.16, 3.0, 6.2, -43.2, y0 + 1.65, 24.0, matScreenGlow, true);
  box(gB2, 3.6, 0.04, 5.2, -39.2, y0 + 0.02, 24.0, matFoliageIndoor, true); // hitting turf
  // 4 Commercial Treadmills along south wall z = 31.5
  for (let t = 0; t < 4; t++) {
    const tx = -33.5 + t * 2.4;
    box(gB2, 0.92, 0.22, 2.05, tx, y0 + 0.11, 31.2, matBlackSteel, false);
    box(gB2, 0.86, 1.25, 0.16, tx, y0 + 0.72, 32.15, matBlackSteel, true);
    box(gB2, 0.65, 0.34, 0.08, tx, y0 + 1.26, 32.02, matScreenGlow, true);
  }
  // Free-weight rack & pair of strength benches
  box(gB2, 4.2, 0.95, 0.55, -26.5, y0 + 0.48, 17.5, matBlackSteel, false);
  [-28.0, -25.0].forEach((bx) => {
    box(gB2, 0.45, 0.44, 1.45, bx, y0 + 0.22, 21.0, matLeather, false);
  });

  // 5) 50m Olympic Pool Hall Details (x ∈ [18, 44], pool x=31, w=11.5, z∈[-25, 25])
  // Pool deck loungers along west deck (x = 21.8)
  for (let i = 0; i < 6; i++) {
    const lz = -16 + i * 6.4;
    box(gB2, 2.05, 0.34, 0.82, 21.8, y0 + 0.17, lz, matWood, false);
    box(gB2, 1.90, 0.10, 0.74, 21.8, y0 + 0.38, lz, matSofa, true);
  }
  // Stainless pool ladders on both ends
  [-22, 22].forEach((lz) => {
    [-0.28, 0.28].forEach((dz) => {
      cyl(gB2, 0.025, 0.025, 1.1, 8, 25.1, y0 + 0.55, lz + dz, matStainless, true);
    });
  });

  // 6) Wine Cellar & Sommelier Tasting Table (x ∈ [-16, 16], z ∈ [-40, -12])
  // Warm cove glow strips along wine racks + oak tasting chairs around diyBench (0, -18)
  for (let i = 0; i < 6; i++) {
    box(gB2, 0.08, 0.06, 9.0, -12 + i * 4.8, y0 + 3.25, -32, matCoveLight, true);
  }
  for (let c = 0; c < 6; c++) {
    const cx = -3.6 + c * 1.45;
    addChair(gB2, cx, -16.1, Math.PI, matLeather, y0, true);
    addChair(gB2, cx, -19.9, 0, matLeather, y0, true);
  }
  // Oak wine barrels along cellar back wall
  for (let b = 0; b < 5; b++) {
    cyl(gB2, 0.42, 0.36, 0.96, 12, -10 + b * 5.0, y0 + 0.48, -38.2, matDarkOak, false);
  }

  // 7) B2 Central Atrium Lounge (around stairwell, clear of stair entrance at (0, +1.5..+3.5))
  addSofaUnit(gB2, 9.5, 0.0, 3.6, -Math.PI / 2, matSofa, y0);
  addCoffeeTable(gB2, 7.6, 0.0, 1.5, 0.85, Math.PI / 2, false, y0);
  addIndoorPlant(gB2, 14.5, -8.5, 1.15, y0);
  addIndoorPlant(gB2, -14.5, 8.5, 1.15, y0);

  // B2 Architectural ceiling linear cove lights
  [-31, 0, 31].forEach((lx) => {
    box(gB2, 0.18, 0.06, 66, lx, 3.88, 0, matCoveLight, true);
  });
}

/**
 * Roof Sky Garden Outdoor BBQ Bar, Pergola Louvers & Lounge Furnishings.
 */
export function addRoofTerraceDetails(gRoof) {
  const y0 = 0.58; // roof wood deck top
  // Outdoor BBQ kitchen counter & bar stools under canopy (north-east deck)
  box(gRoof, 4.2, 0.94, 0.95, 11.2, y0 + 0.47, -5.8, matTravertine, false);
  box(gRoof, 4.28, 0.06, 1.02, 11.2, y0 + 0.97, -5.8, matMarble, true);
  box(gRoof, 1.05, 0.18, 0.62, 10.2, y0 + 1.06, -5.8, matStainless, true); // stainless grill
  for (let i = 0; i < 3; i++) {
    cyl(gRoof, 0.21, 0.18, 0.66, 10, 9.8 + i * 1.15, y0 + 0.33, -4.75, matDarkBronze, true);
  }
  // Louvered bronze pergola slats across sky canopy
  for (let i = 0; i < 9; i++) {
    box(gRoof, 9.2, 0.10, 0.12, 10.6, 3.18, -5.2 + i * 1.1, matWood, true);
  }
  // Sun loungers along south wood terrace
  [7.5, 10.2, 12.9].forEach((lx) => {
    box(gRoof, 0.88, 0.32, 2.0, lx, y0 + 0.16, 6.2, matWood, false);
    box(gRoof, 0.80, 0.10, 1.85, lx, y0 + 0.36, 6.2, matSofa, true);
  });
  // Sculptural roof planters
  addIndoorPlant(gRoof, 4.6, -5.2, 1.1, y0);
  addIndoorPlant(gRoof, 16.0, 4.8, 1.1, y0);
}
