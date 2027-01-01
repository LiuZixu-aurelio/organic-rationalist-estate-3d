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
  matSofa,
  matLeather,
  matVelvet,
  matStainless,
  matBlackSteel,
  matScreenGlow,
  matPorcelain,
  matCeramic,
  matArt1,
  matArt2,
  matYuanyuanArts,
  matTeaSteam,
} from '../core/materials.js';
import { gB1 as floorB1, gB2 as floorB2 } from './basement.js';
import { g1F as floor1F, g2F as floor2F, g3F as floor3F, g4F as floor4F, g5F as floor5F, gRoof as floorRoof } from './aboveGround.js';
import {
  addAreaRug,
  addIndoorPlant,
  addWallArt,
  addFloorLamp,
  addChair,
  addArmchair,
  addSofaUnit,
  addCoffeeTable,
  addDiningSuite,
  addRoundTableSet,
  addFullKitchenSuite,
  addBedroomFurnishings,
  addExecutiveDesk,
  addBookshelf,
  addGrandPiano,
  addTeaRoomSuite,
  addLaundryAppliances,
  addFloorCeilingLights,
  addWindowDrapery,
  addClosetGarmentRack,
  createBanquetGalaGroup,
  addB1GarageDetails,
  addB2FacilityDetails,
  addRoofTerraceDetails,
} from './furniture.js';

export let banquetGalaGroup = null;
export let yuanyuanEaselCanvas = null;
export let teaSteamGroup = null;
export const interiorGroups = {};

export function setInteriorDetailsVisible(visible) {
  for (const k of ['1F', '2F', '3F', '4F', '5F']) {
    if (interiorGroups[k]) interiorGroups[k].visible = visible;
  }
}

export function setBanquetGalaReady(active) {
  if (banquetGalaGroup) {
    banquetGalaGroup.visible = Boolean(active);
  }
}

export function setYuanyuanPainting(idx) {
  if (yuanyuanEaselCanvas && matYuanyuanArts.length > 0) {
    const safeIdx = ((idx % matYuanyuanArts.length) + matYuanyuanArts.length) % matYuanyuanArts.length;
    yuanyuanEaselCanvas.material = matYuanyuanArts[safeIdx];
  }
}

export function updateTeaSteam(t, active) {
  if (!teaSteamGroup) return;
  teaSteamGroup.visible = Boolean(active);
  if (!active) return;
  const kids = teaSteamGroup.children;
  for (let i = 0; i < kids.length; i++) {
    const p = kids[i];
    const phase = (t * 0.55 + i * 0.33) % 1.0;
    p.position.y = 0.05 + phase * 0.42;
    p.position.x = Math.sin(t * 2.2 + i * 2.1) * 0.045;
    const sc = 0.65 + phase * 0.85;
    p.scale.set(sc, sc * 1.2, sc);
  }
}

function addBox(parent, w, h, d, x, y, z, mat, noCollide = false) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (noCollide) m.userData.noCollide = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function makeInteriorBucket(key, floorParent) {
  const g = new THREE.Group();
  g.userData.isInteriorHlod = true;
  floorParent.add(g);
  interiorGroups[key] = g;
  return g;
}

export function buildInteriorDetails() {
  const g1F = makeInteriorBucket('1F', floor1F);
  const g2F = makeInteriorBucket('2F', floor2F);
  const g3F = makeInteriorBucket('3F', floor3F);
  const g4F = makeInteriorBucket('4F', floor4F);
  const g5F = makeInteriorBucket('5F', floor5F);
  const gRoof = makeInteriorBucket('roof', floorRoof);
  const gB1 = makeInteriorBucket('B1', floorB1);
  const gB2 = makeInteriorBucket('B2', floorB2);
  // =========================================================================
  // 1F — GRAND FOYER, SUNKEN LOUNGE, BANQUET, SHOW KITCHEN, TEA ROOM, STUDY, SUITES
  // =========================================================================
  // 1F Grand Foyer Sculptural Travertine Console + Bronze Artwork (flanking east of entrance, clear of x=0 axis!)
  const foyerPed = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.50, 0.86, 18), matTravertine);
  foyerPed.position.set(3.2, 0.87, 8.8); foyerPed.receiveShadow = true; g1F.add(foyerPed);
  const foyerSculpt = new THREE.Mesh(new THREE.TorusKnotGeometry(0.24, 0.055, 36, 8), matChampagneBronze);
  foyerSculpt.position.set(3.2, 1.56, 8.8); foyerSculpt.userData.noCollide = true; g1F.add(foyerSculpt);

  // Sunken Circular Living Room Focal Details + Suspended Linear Fireplace + Sheer Curtains
  addCoffeeTable(g1F, 10.0, 5.4, 2.05, 2.05, 0, true, 0.44);
  addArmchair(g1F, 7.6, 8.8, 2.4, matLeather, 0.44);
  addFloorLamp(g1F, 12.8, 2.8, 0.44);
  addIndoorPlant(g1F, 13.6, 9.8, 1.15, 0.44);
  addIndoorPlant(g1F, 3.2, 10.4, 1.05, 0.44);
  // Sleek linear bronze vapor fireplace accent along east edge of sunken lounge
  addBox(g1F, 0.34, 0.46, 2.1, 14.05, 0.68, 5.4, matDarkBronze, true);
  addBox(g1F, 0.14, 0.12, 1.65, 14.02, 0.96, 5.4, matWarmGlow, true);
  addWindowDrapery(g1F, 18.85, 2.2, 1.35, 3.6, Math.PI / 2, 0.44);
  addWindowDrapery(g1F, 18.85, -4.6, 1.35, 3.6, Math.PI / 2, 0.44);

  // Formal 12-Seat Banquet Hall + Sideboard Credenza + Toggleable Gala Dining Setup
  addDiningSuite(g1F, 5.4, -8.2, 4.6, 1.48, 5, 4.1, 0.44);
  banquetGalaGroup = createBanquetGalaGroup(g1F, 5.4, -8.2, 1.24);
  addBox(g1F, 3.6, 0.84, 0.55, 5.4, 0.86, -11.35, matDarkOak, false);
  addBox(g1F, 3.66, 0.05, 0.58, 5.4, 1.30, -11.35, matMarble, true);
  addWallArt(g1F, 5.4, 2.25, -11.65, 2.2, 1.25, 0, 0);

  // Sunlit Breakfast Nook (round marble table + 4 chairs)
  addRoundTableSet(g1F, 16.2, -1.6, 1.15, 4, matMarble, matSofa, 0.44);

  // 1F Reception Study (SE corner: x ∈ [14.6, 19.2], z ∈ [4.8, 11.8])
  addAreaRug(g1F, 17.0, 8.6, 3.2, 4.2, true, 0.458);
  addExecutiveDesk(g1F, 17.2, 8.8, -Math.PI / 2, 2.1, 0.92, 0.44);
  addBookshelf(g1F, 17.0, 5.15, 3.2, 0, 0.44);
  addFloorLamp(g1F, 15.4, 10.6, 0.44);

  // 1F Zen Tea Room (NE corner: x ∈ [12.8, 19.2], z ∈ [-11.8, -6.2]) + Dynamic Tea Steam Wisps
  addTeaRoomSuite(g1F, 16.0, -9.0, 0.44);
  teaSteamGroup = new THREE.Group();
  teaSteamGroup.position.set(15.85, 0.96, -9.0);
  teaSteamGroup.userData.dynamic = true;
  teaSteamGroup.visible = false;
  for (let i = 0; i < 3; i++) {
    const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), matTeaSteam);
    wisp.position.y = i * 0.14;
    wisp.userData.noCollide = true;
    teaSteamGroup.add(wisp);
  }
  g1F.add(teaSteamGroup);
  addWallArt(g1F, 13.02, 2.1, -9.0, 1.6, 1.1, Math.PI / 2, 2);
  addIndoorPlant(g1F, 18.2, -10.8, 0.95, 0.44);

  // 1F Full Chinese & Western Show Kitchen + Espresso Machine & Fruit Bowl on Show Island
  addFullKitchenSuite(g1F, 0.44);
  addBox(g1F, 0.36, 0.38, 0.32, -9.75, 1.54, -4.6, matStainless, true); // espresso machine
  addBox(g1F, 0.28, 0.10, 0.28, -8.85, 1.40, -4.6, matCeramic, true);   // ceramic fruit bowl

  // 1F Elder Garden Suite (SW: x ∈ [-19.2, -10.4], z ∈ [3.2, 11.8])
  addBedroomFurnishings(g1F, {
    bedX: -13.2, bedZ: 8.8, bedRotY: Math.PI / 2,
    wardrobe: { x: -13.0, z: 3.65, w: 3.2, d: 0.62 },
    armchair: { x: -17.4, z: 9.2, rotY: 0.7 },
    plant: { x: -18.2, z: 10.8 },
    art: { x: -10.6, y: 2.1, z: 8.8, rotY: -Math.PI / 2, variant: 1 },
  });

  // 1F Service Wing: Maid 1, Maid 2, Laundry, Storage, Pet Wash
  addBedroomFurnishings(g1F, {
    bedX: -17.6, bedZ: -10.3, bedRotY: Math.PI / 2, isSingle: true,
    wardrobe: { x: -16.8, z: -11.4, w: 1.4, d: 0.52 },
  });
  addBedroomFurnishings(g1F, {
    bedX: -17.6, bedZ: -6.5, bedRotY: Math.PI / 2, isSingle: true,
    wardrobe: { x: -16.8, z: -7.6, w: 1.4, d: 0.52 },
  });
  addLaundryAppliances(g1F, -18.4, -2.45, Math.PI / 2, 0.44);
  // Storage shelving along east wall
  addBox(g1F, 0.46, 2.3, 3.4, -11.55, 1.58, -2.95, matDarkBronze, false);
  // Pet Wash elevated grooming tub
  addBox(g1F, 1.55, 0.92, 0.80, -6.7, 0.90, 11.1, matStainless, false);
  addBox(g1F, 0.65, 0.88, 0.60, -5.4, 0.88, 11.2, matMarble, false);

  addFloorCeilingLights(g1F, 4.14);

  // =========================================================================
  // 2F — PIANO ROTUNDA, KIDS READING ARC, GALLERY LIVING & 5 FULL BEDROOM SUITES
  // =========================================================================
  addGrandPiano(g2F, 4.2, -8.2, 0.35, 0.48);

  // Kids Reading Arc furnishings
  addCoffeeTable(g2F, 3.4, 8.2, 1.35, 1.35, 0, true, 0.48);
  addBookshelf(g2F, 6.2, 10.6, 1.8, Math.PI, 0.44);
  addIndoorPlant(g2F, 0.8, 10.5, 0.85, 0.44);

  // 2F Elliptical Gallery Lounge (east of central atrium)
  addAreaRug(g2F, 6.8, 0.0, 3.4, 4.6, false, 0.455);
  addSofaUnit(g2F, 8.0, 0.0, 3.0, -Math.PI / 2, matSofa, 0.44);
  addCoffeeTable(g2F, 6.3, 0.0, 1.35, 0.8, Math.PI / 2, false, 0.44);
  addFloorLamp(g2F, 8.2, -2.0, 0.44);

  // 2F Bedroom 1 (SE Junior Master: x ∈ [10.4, 19.2], z ∈ [3.2, 11.8])
  addBedroomFurnishings(g2F, {
    bedX: 16.5, bedZ: 8.4, bedRotY: -Math.PI / 2,
    wardrobe: { x: 16.4, z: 3.65, w: 3.4, d: 0.62 },
    armchair: { x: 12.2, z: 9.8, rotY: 2.5 },
    plant: { x: 18.2, z: 10.8 },
  });
  // 2F Bedroom 2 (NE Suite: x ∈ [10.8, 19.2], z ∈ [-11.8, -3.8])
  addBedroomFurnishings(g2F, {
    bedX: 16.5, bedZ: -8.4, bedRotY: -Math.PI / 2,
    wardrobe: { x: 16.4, z: -4.25, w: 3.2, d: 0.62 },
    desk: { x: 12.5, z: -10.4, rotY: 0 },
  });
  // 2F Bedroom 3 (NW Suite: x ∈ [-19.2, -11.0], z ∈ [-11.8, -4.2])
  addBedroomFurnishings(g2F, {
    bedX: -16.6, bedZ: -8.4, bedRotY: Math.PI / 2,
    wardrobe: { x: -16.6, z: -4.65, w: 3.2, d: 0.62 },
    desk: { x: -12.6, z: -10.4, rotY: 0 },
  });
  // 2F Bedroom 4 (SW Suite: x ∈ [-19.2, -11.0], z ∈ [4.2, 11.8], bath at z ∈ [9.0, 11.8], door at z=5.7)
  addBedroomFurnishings(g2F, {
    bedX: -16.6, bedZ: 8.4, bedRotY: Math.PI / 2,
    wardrobe: { x: -16.6, z: 4.65, w: 3.2, d: 0.62 },
    armchair: { x: -12.6, z: 7.4, rotY: -2.2 },
    plant: { x: -18.2, z: 10.8 },
  });
  // 2F Bedroom 5 (West-Center: x ∈ [-19.2, -11.0], z ∈ [-4.2, 4.2])
  addBedroomFurnishings(g2F, {
    bedX: -16.6, bedZ: -0.5, bedRotY: Math.PI / 2,
    wardrobe: { x: -16.6, z: -3.75, w: 3.2, d: 0.62 },
    desk: { x: -12.6, z: -2.6, rotY: 0 },
  });

  // 2F Linen/Ironing & Storage
  addLaundryAppliances(g2F, -7.2, -11.2, 0, 0.44);
  addBox(g2F, 3.2, 2.2, 0.48, -8.8, 1.54, 11.35, matDarkBronze, false);

  addFloorCeilingLights(g2F, 3.54);

  // =========================================================================
  // 3F — 45° ART GALLERY, LIBRARY, BOARDROOM, DESIGN STUDIO, RECORDING, WHISKY, SUITE 6
  // =========================================================================
  // Framed gallery artworks mounted along the 45° diagonal feature walls
  addWallArt(g3F, 7.6, 2.1, 1.8, 1.8, 1.15, Math.PI / 4, 0);
  addWallArt(g3F, 12.2, 2.1, 2.4, 1.8, 1.15, -3 * Math.PI / 4, 1);

  // Recording Pod chair & studio monitors
  addChair(g3F, -15.6, -7.0, Math.PI, matLeather, 0.46, true);
  addBox(g3F, 0.30, 0.42, 0.28, -16.3, 1.50, -8.5, matBlackSteel, true);
  addBox(g3F, 0.30, 0.42, 0.28, -14.9, 1.50, -8.5, matBlackSteel, true);

  // Industrial Design Studio (x ∈ [-12.0, -5.4], z ∈ [-11.8, -4.8])
  addExecutiveDesk(g3F, -8.7, -8.6, 0, 3.2, 1.15, 0.44);
  addBookshelf(g3F, -8.7, -11.45, 4.4, 0, 0.44);

  // 3D Prototyping Workshop (x ∈ [-19.2, -13.4], z ∈ [-4.4, -0.6])
  addBox(g3F, 3.2, 0.85, 0.90, -16.3, 0.86, -2.5, matDarkBronze, false);
  [-17.2, -15.4].forEach((px) => {
    addBox(g3F, 0.56, 0.62, 0.54, px, 1.60, -2.5, matGlass, true);
    addBox(g3F, 0.58, 0.06, 0.56, px, 1.92, -2.5, matBlackSteel, true);
  });

  // Private Library (x ∈ [-1.6, 6.0], z ∈ [-11.8, -5.8])
  addBookshelf(g3F, 0.4, -11.45, 2.8, 0, 0.44);
  addBookshelf(g3F, 3.8, -11.45, 2.8, 0, 0.44);
  addAreaRug(g3F, 2.2, -8.4, 4.2, 2.8, true, 0.455);
  addBox(g3F, 2.8, 0.06, 1.1, 2.2, 1.18, -8.4, matDarkOak, false);
  addBox(g3F, 0.12, 0.72, 0.9, 1.1, 0.80, -8.4, matDarkBronze, false);
  addBox(g3F, 0.12, 0.72, 0.9, 3.3, 0.80, -8.4, matDarkBronze, false);
  addChair(g3F, 1.6, -7.4, Math.PI, matLeather, 0.44, true);
  addChair(g3F, 2.8, -7.4, Math.PI, matLeather, 0.44, true);
  addChair(g3F, 1.6, -9.4, 0, matLeather, 0.44, true);
  addChair(g3F, 2.8, -9.4, 0, matLeather, 0.44, true);

  // Zen Meditation Room (x ∈ [6.0, 10.2], z ∈ [-11.8, -5.8])
  addTeaRoomSuite(g3F, 8.1, -8.8, 0.44);

  // Photo & Collectibles Studio (x ∈ [13.2, 19.2], z ∈ [-11.8, -6.6])
  addBox(g3F, 4.2, 2.6, 0.08, 16.2, 1.74, -11.4, matPorcelain, true); // cyclorama wall
  addBox(g3F, 0.72, 0.72, 0.35, 14.4, 2.1, -9.2, matWarmGlow, true); // softbox L
  addBox(g3F, 0.72, 0.72, 0.35, 18.0, 2.1, -9.2, matWarmGlow, true); // softbox R

  // 10-Seat Salon Boardroom (x ∈ [12.4, 19.2], z ∈ [5.4, 11.8])
  addRoundTableSet(g3F, 15.8, 8.6, 1.85, 8, matDarkOak, matLeather, 0.44);
  addBox(g3F, 3.2, 1.55, 0.08, 15.8, 1.85, 5.62, matScreenGlow, true);

  // 3F VIP Guest Suite 6 (SW: x ∈ [-19.2, -11.0], z ∈ [3.6, 11.8], bath at z ∈ [8.8, 11.8])
  addBedroomFurnishings(g3F, {
    bedX: -16.5, bedZ: 8.2, bedRotY: Math.PI / 2,
    wardrobe: { x: -16.5, z: 4.05, w: 3.2, d: 0.62 },
    armchair: { x: -12.6, z: 7.2, rotY: -2.2 },
    plant: { x: -18.2, z: 10.8 },
  });

  // 3F Whisky & Cigar Lounge (x ∈ [-11.0, -4.8], z ∈ [6.2, 11.8])
  addAreaRug(g3F, -7.9, 9.0, 4.4, 3.6, true, 0.455);
  addArmchair(g3F, -9.3, 9.0, Math.PI / 2, matLeather, 0.44);
  addArmchair(g3F, -6.5, 9.0, -Math.PI / 2, matLeather, 0.44);
  addCoffeeTable(g3F, -7.9, 9.0, 1.15, 1.15, 0, true, 0.44);
  // Backlit whisky display cabinet along south wall
  addBox(g3F, 3.6, 2.4, 0.46, -7.9, 1.64, 11.35, matDarkOak, false);
  addBox(g3F, 3.3, 0.04, 0.10, -7.9, 1.85, 11.15, matCoveLight, true);
  addBox(g3F, 3.3, 0.04, 0.10, -7.9, 1.25, 11.15, matCoveLight, true);

  addFloorCeilingLights(g3F, 3.54);

  // =========================================================================
  // 4F — SKY COURTYARDS, YOGA, SAUNA, WINE BAR, CRAFT, CARD, ESPORTS, SUITE 7
  // =========================================================================
  // Embedded Sky Courtyards botanical trees & stone benches
  addIndoorPlant(g4F, 9.0, 0.0, 1.25, 0.48);
  addIndoorPlant(g4F, -8.6, -1.0, 1.25, 0.48);
  addBox(g4F, 1.6, 0.44, 0.55, 9.0, 0.68, 1.9, matTravertine, true);
  addBox(g4F, 1.6, 0.44, 0.55, -8.6, 0.68, 0.9, matTravertine, true);

  // 4F Central Sky Lounge (south of stairwell)
  addSofaUnit(g4F, -3.5, 3.4, 3.0, 0, matSofa, 0.44);
  addCoffeeTable(g4F, -3.5, 4.9, 1.4, 0.78, 0, false, 0.44);

  // 4F Sauna & Thai Massage Room (x ∈ [12.8, 19.2], z ∈ [-5.2, -0.2])
  addBox(g4F, 4.2, 0.52, 0.9, 16.4, 0.70, -4.4, matWood, false);
  addBox(g4F, 2.0, 0.66, 0.85, 16.2, 0.77, -1.6, matSofa, false); // Thai massage table

  // 4F Sky Wine Bar Stools & Backlit Bottle Wall (x ∈ [12.8, 19.2], z ∈ [2.6, 11.8])
  [-0.9, 0.0, 0.9].forEach((a) => {
    addChair(g4F, 16.0 + Math.sin(a) * 2.7, 7.2 + Math.cos(a) * 2.7, a + Math.PI, matLeather, 0.44, true);
  });
  addBox(g4F, 3.8, 2.4, 0.44, 16.0, 1.64, 11.35, matDarkOak, false);
  addBox(g4F, 3.5, 0.04, 0.08, 16.0, 1.75, 11.15, matCoveLight, true);

  // 4F Floristry & Pottery Workshop (x ∈ [-1.8, 4.2], z ∈ [-11.8, -6.8])
  addBox(g4F, 2.8, 0.82, 1.15, 1.2, 0.85, -9.3, matMarble, false);
  addChair(g4F, 0.3, -10.3, 0, matWood, 0.44, true);
  addChair(g4F, 2.1, -10.3, 0, matWood, 0.44, true);
  addIndoorPlant(g4F, 3.4, -10.9, 0.9, 0.44);

  // 4F Mahjong / Card Room (x ∈ [-1.8, 3.6], z ∈ [6.6, 11.8])
  addBox(g4F, 1.45, 0.76, 1.45, 0.9, 0.82, 9.4, matDarkOak, false);
  addBox(g4F, 1.22, 0.03, 1.22, 0.9, 1.21, 9.4, matVelvet, true);
  addChair(g4F, 0.9, 8.2, 0, matLeather, 0.44, true);
  addChair(g4F, 0.9, 10.6, Math.PI, matLeather, 0.44, true);
  addChair(g4F, -0.3, 9.4, Math.PI / 2, matLeather, 0.44, true);
  addChair(g4F, 2.1, 9.4, -Math.PI / 2, matLeather, 0.44, true);

  // 4F Esports & Boardgame Room (x ∈ [3.6, 8.6], z ∈ [6.6, 11.8])
  addBox(g4F, 3.2, 0.76, 0.85, 6.1, 0.82, 10.8, matBlackSteel, false);
  addBox(g4F, 0.92, 0.48, 0.04, 5.2, 1.46, 11.0, matScreenGlow, true);
  addBox(g4F, 0.92, 0.48, 0.04, 7.0, 1.46, 11.0, matScreenGlow, true);
  addChair(g4F, 5.2, 9.8, 0, matVelvet, 0.44, true);
  addChair(g4F, 7.0, 9.8, 0, matVelvet, 0.44, true);

  // 4F Sunlit Conservatory (x ∈ [-19.2, -13.2], z ∈ [-4.8, 0.4])
  for (let i = 0; i < 3; i++) {
    addIndoorPlant(g4F, -17.8 + i * 1.4, -3.8, 1.0, 0.44);
  }
  addRoundTableSet(g4F, -16.2, -1.6, 0.72, 2, matMarble, matSofa, 0.44);

  // 4F VIP Guest Suite 7 (SW: x ∈ [-19.2, -11.4], z ∈ [3.8, 11.8])
  addBedroomFurnishings(g4F, {
    bedX: -16.5, bedZ: 8.2, bedRotY: Math.PI / 2,
    wardrobe: { x: -16.5, z: 4.25, w: 3.0, d: 0.62 },
    armchair: { x: -12.9, z: 7.2, rotY: -2.2 },
    plant: { x: -18.2, z: 10.8 },
  });

  // 4F Duty Nanny Room
  addBedroomFurnishings(g4F, {
    bedX: -17.6, bedZ: -10.3, bedRotY: Math.PI / 2, isSingle: true,
    wardrobe: { x: -16.8, z: -11.4, w: 1.4, d: 0.52 },
  });

  addFloorCeilingLights(g4F, 3.54);

  // =========================================================================
  // 5F — MASTER SANCTUARY, CLOSETS, STUDIES, VAULT, LIVING & 270° SKY TERRACE
  // =========================================================================
  // 5F Master Bedroom Furnishings + Bed-End Bouclé Ottoman + Bedside Pendants + Cloud SPA Accents
  addBedroomFurnishings(g5F, {
    bedX: 12.6, bedZ: 1.8, bedRotY: -Math.PI / 2,
    armchair: { x: 8.6, z: 4.0, rotY: 2.3 },
    plant: { x: 14.8, z: -1.0 },
  });
  // Bed-end bouclé ottoman bench (facing west of king bed)
  addBox(g5F, 0.56, 0.42, 1.75, 10.75, 0.65, 1.8, matSofa, true);
  // Suspended warm bedside glass pendants
  [0.35, 3.25].forEach((pz) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.45, 6), matBlackSteel);
    cord.position.set(13.3, 2.85, pz); cord.userData.noCollide = true; g5F.add(cord);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), matWarmGlow);
    orb.position.set(13.3, 2.12, pz); orb.userData.noCollide = true; g5F.add(orb);
  });
  // Cloud SPA champagne ice-bucket side table & scented candle next to tub
  const spaTbl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.20, 0.56, 12), matMarble);
  spaTbl.position.set(10.3, 0.72, -5.2); spaTbl.userData.noCollide = true; g5F.add(spaTbl);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.08, 0.20, 10), matChampagneBronze);
  bucket.position.set(10.3, 1.10, -5.2); bucket.userData.noCollide = true; g5F.add(bucket);
  addWindowDrapery(g5F, 15.65, -0.6, 1.25, 3.15, Math.PI / 2, 0.44);
  addWindowDrapery(g5F, 15.65, 4.4, 1.25, 3.15, Math.PI / 2, 0.44);
  addFloorLamp(g5F, 14.6, 4.4, 0.44);

  // 5F His Walk-in Closet (x ∈ [-4.6, 0.4], z ∈ [-9.6, -4.4])
  addBox(g5F, 4.4, 2.55, 0.56, -2.1, 1.72, -9.15, matDarkOak, false);
  addBox(g5F, 0.56, 2.55, 3.6, -4.15, 1.72, -6.8, matDarkOak, false);
  addClosetGarmentRack(g5F, -2.1, -8.55, 3.6, 0, 0.44);
  addBox(g5F, 1.3, 0.46, 0.65, -2.1, 0.67, -6.8, matLeather, true); // dressing bench

  // 5F Her Walk-in Closet & Jewelry Island + Backlit Handbag Showcase + Calacatta Vanity Desk (x ∈ [0.4, 6.4], z ∈ [-9.6, -4.4])
  addBox(g5F, 5.2, 2.55, 0.56, 3.4, 1.72, -9.15, matDarkOak, false);
  addClosetGarmentRack(g5F, 3.4, -8.55, 4.4, 0, 0.44);
  addBox(g5F, 2.2, 0.90, 0.92, 3.2, 0.89, -7.0, matMarble, false);
  addBox(g5F, 2.0, 0.12, 0.76, 3.2, 1.38, -7.0, matGlass, true); // glass jewelry display top
  // Backlit handbag & millinery glass vitrine along east wall (x = 5.95)
  addBox(g5F, 0.48, 2.45, 2.8, 5.98, 1.66, -7.0, matDarkOak, false);
  addBox(g5F, 0.04, 2.25, 2.6, 5.72, 1.66, -7.0, matGlass, true);
  [1.15, 1.72, 2.28].forEach((sy, idx) => {
    addBox(g5F, 0.36, 0.03, 2.5, 5.92, sy, -7.0, matCoveLight, true);
    addBox(g5F, 0.18, 0.24, 0.32, 5.92, sy + 0.14, -7.6 + idx * 0.6, idx % 2 === 0 ? matLeather : matCeramic, true);
  });
  // Calacatta marble vanity table + glowing halo mirror + velvet vanity stool along west wall (x = 0.88)
  addBox(g5F, 0.58, 0.76, 1.65, 0.88, 0.82, -6.8, matMarble, true);
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.025, 8, 24), matWarmGlow);
  haloRing.rotation.y = Math.PI / 2; haloRing.position.set(0.62, 1.68, -6.8); haloRing.userData.noCollide = true; g5F.add(haloRing);
  const vanityMirror = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 22), matGlass);
  vanityMirror.rotation.z = Math.PI / 2; vanityMirror.position.set(0.60, 1.68, -6.8); vanityMirror.userData.noCollide = true; g5F.add(vanityMirror);
  const vanityStool = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.44, 14), matVelvet);
  vanityStool.position.set(1.48, 0.66, -6.8); vanityStool.userData.noCollide = true; g5F.add(vanityStool);

  // 5F His Study (x ∈ [-18.0, -12.4], z ∈ [2.8, 9.6])
  addAreaRug(g5F, -15.2, 6.4, 3.8, 4.4, true, 0.455);
  addExecutiveDesk(g5F, -15.4, 6.6, 0, 2.4, 1.05, 0.44);
  addBookshelf(g5F, -12.8, 6.2, 4.2, -Math.PI / 2, 0.44);
  addIndoorPlant(g5F, -17.0, 8.6, 0.95, 0.44);

  // 5F Her Atelier Salon (Yuanyuan's Bespoke Art Studio: x ∈ [-12.4, -7.0], z ∈ [2.8, 9.6])
  addAreaRug(g5F, -9.7, 6.4, 3.6, 4.4, false, 0.455);
  addExecutiveDesk(g5F, -9.8, 6.8, 0, 2.0, 0.92, 0.44);
  // Bespoke wooden tripod easel + dynamic swappable Yuanyuan oil painting canvas!
  addBox(g5F, 0.07, 1.82, 0.07, -8.25, 1.32, 8.35, matWood, true);
  addBox(g5F, 0.06, 1.65, 0.06, -8.52, 1.24, 8.55, matWood, true);
  addBox(g5F, 0.06, 1.65, 0.06, -7.98, 1.24, 8.55, matWood, true);
  addBox(g5F, 1.05, 0.05, 0.14, -8.25, 1.12, 8.28, matWood, true); // brush ledge
  yuanyuanEaselCanvas = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.22, 0.045), matYuanyuanArts[0]);
  yuanyuanEaselCanvas.position.set(-8.25, 1.75, 8.28);
  yuanyuanEaselCanvas.userData.dynamic = true;
  yuanyuanEaselCanvas.userData.noCollide = true;
  g5F.add(yuanyuanEaselCanvas);
  // Stacked spare framed canvases & plaster sculpture pedestal
  addBox(g5F, 0.05, 0.95, 0.78, -7.35, 0.92, 7.6, matArt1, true);
  addBox(g5F, 0.05, 0.85, 0.68, -7.45, 0.87, 7.45, matArt2, true);
  const bustPed = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.05, 12), matTravertine);
  bustPed.position.set(-11.4, 0.96, 8.6); bustPed.userData.noCollide = true; g5F.add(bustPed);
  const bustHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), matPorcelain);
  bustHead.position.set(-11.4, 1.68, 8.6); bustHead.userData.noCollide = true; g5F.add(bustHead);
  addArmchair(g5F, -11.0, 4.6, 0.6, matVelvet, 0.44);

  // 5F Private Living Lounge & OLED Media Console (x ∈ [-3.5, 5.5], z ∈ [3.8, 9.0])
  addAreaRug(g5F, 1.4, 6.6, 5.2, 3.8, false, 0.455);
  addSofaUnit(g5F, 1.4, 7.8, 4.2, Math.PI, matSofa, 0.44);
  addCoffeeTable(g5F, 1.4, 6.0, 2.0, 0.95, 0, false, 0.44);
  addBox(g5F, 2.6, 0.42, 0.46, 1.4, 0.65, 4.15, matDarkOak, false);
  addBox(g5F, 2.1, 1.15, 0.05, 1.4, 1.56, 4.12, matScreenGlow, true);
  addFloorLamp(g5F, 4.0, 7.8, 0.44);

  // 5F Armored Jewelry & Watch Vault (x ∈ [-10.8, -6.8], z ∈ [-9.6, -5.6])
  addBox(g5F, 1.2, 1.65, 0.85, -8.8, 1.26, -8.8, matBlackSteel, false); // armored safe
  [-9.6, -8.0].forEach((vx) => {
    addBox(g5F, 0.62, 1.05, 0.62, vx, 0.96, -7.4, matTravertine, false);
    addBox(g5F, 0.56, 0.52, 0.56, vx, 1.74, -7.4, matGlass, true);
    addBox(g5F, 0.18, 0.14, 0.18, vx, 1.56, -7.4, matChampagneBronze, true);
  });

  // 5F Duty Nanny Room
  addBedroomFurnishings(g5F, {
    bedX: -16.4, bedZ: -8.1, bedRotY: Math.PI / 2, isSingle: true,
    wardrobe: { x: -15.6, z: -9.2, w: 1.4, d: 0.52 },
  });

  // 5F 270° Panoramic Sky Terrace Outdoor Lounge Chairs & Planters
  [6.0, 10.0].forEach((tz) => {
    addBox(g5F, 1.9, 0.34, 0.85, 17.9, 0.56, tz, matWood, false);
    addBox(g5F, 1.75, 0.10, 0.78, 17.9, 0.78, tz, matSofa, true);
  });
  addIndoorPlant(g5F, 18.2, -9.8, 1.1, 0.38);
  addIndoorPlant(g5F, -18.5, 10.8, 1.1, 0.38);

  addFloorCeilingLights(g5F, 3.54, { xMin: -17.4, xMax: 15.4, zMin: -9.0, zMax: 9.0 });

  // =========================================================================
  // ROOF, B1 68-BAY GARAGE & B2 12-FACILITY MEGA-COMPLEX DETAILS
  // =========================================================================
  addRoofTerraceDetails(gRoof);
  addB1GarageDetails(gB1);
  addB2FacilityDetails(gB2);
}
