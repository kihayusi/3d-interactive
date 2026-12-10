import * as T from 'three';
import { AVATAR_STYLES } from '../shared/avatar-appearance.js';

const sphereGeo = new T.SphereGeometry(1, 18, 14);
const boxGeo = new T.BoxGeometry(1, 1, 1);
const halfSphereGeo = new T.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
const skirtGeo = new T.CylinderGeometry(0.28, 0.43, 0.37, 18);
const waistBandGeo = new T.CylinderGeometry(0.295, 0.295, 0.06, 18);
const hemRingGeo = new T.CylinderGeometry(0.26, 0.29, 0.08, 18);
const neckRingGeo = new T.TorusGeometry(0.19, 0.032, 10, 20);
const cuffGeo = new T.TorusGeometry(0.088, 0.02, 8, 16);
const beanieCuffGeo = new T.TorusGeometry(0.47, 0.072, 10, 24);
const glassRingGeo = new T.TorusGeometry(0.105, 0.015, 8, 20);
const lensGeo = new T.CircleGeometry(0.10, 18);

export function createAvatar() {
  const avatar = new T.Group();
  const wardrobeMaterials = {};

  function mat(slot, color, roughness = 0.86) {
    if (!wardrobeMaterials[slot]) {
      wardrobeMaterials[slot] = new T.MeshStandardMaterial({ color, roughness });
    }
    return wardrobeMaterials[slot];
  }

  function fixedMat(color, roughness = 0.85, extra = {}) {
    return new T.MeshStandardMaterial({ color, roughness, ...extra });
  }

  function addMesh(geo, material, x, y, z, sx, sy, sz, parent, name = '') {
    const mesh = new T.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  }

  function addGroup(name, parent, visible = false) {
    const g = new T.Group();
    g.name = name;
    g.visible = visible;
    parent.add(g);
    return g;
  }

  const skinMat = mat('skin', 0xdba77f);
  const hairMat = mat('hair', 0x44382e);
  const shirtMat = mat('shirt', 0x296550);
  const accentMat = mat('accent', 0xf9edd4);
  const pantsMat = mat('pants', 0x3a4d55);
  const shoesMat = mat('shoes', 0x3d3630);
  const accessoryMat = mat('accessory', 0x9b6849);

  const eyeMat = fixedMat(0x312e2b, 0.35);
  const glintMat = fixedMat(0xfff7df, 0.2);
  const soleMat = fixedMat(0xf3efe6, 0.9);
  const frameMat = fixedMat(0x28282b, 0.35, { metalness: 0.25 });
  const shadeLensMat = fixedMat(0x1b262c, 0.15, { metalness: 0.4 });
  const buttonMat = fixedMat(0xd9ceb8, 0.6);

  // Base torso & head
  addMesh(sphereGeo, shirtMat, 0, 0.82, 0, 0.33, 0.43, 0.23, avatar);
  addMesh(sphereGeo, skinMat, 0, 1.49, 0, 0.48, 0.48, 0.42, avatar);
  addMesh(sphereGeo, hairMat, 0, 1.73, -0.05, 0.50, 0.34, 0.43, avatar);

  // Hairstyles
  const hairStyles = {
    bob: [
      [-0.37, 1.45, -0.06, 0.15, 0.36, 0.29],
      [0.37, 1.45, -0.06, 0.15, 0.36, 0.29],
      [0, 1.46, -0.27, 0.43, 0.38, 0.22],
    ],
    bun: [[0, 1.97, -0.21, 0.25, 0.24, 0.22]],
  };
  for (const [name, pieces] of Object.entries(hairStyles)) {
    const group = addGroup(name, avatar, false);
    for (const p of pieces) {
      addMesh(sphereGeo, hairMat, p[0], p[1], p[2], p[3], p[4], p[5], group);
    }
  }

  // Symmetric face, hair tufts, and arms
  for (const side of [-1, 1]) {
    addMesh(sphereGeo, hairMat, side * 0.38, 1.52, -0.04, 0.13, 0.23, 0.29, avatar);
    addMesh(sphereGeo, eyeMat, side * 0.17, 1.5, 0.39, 0.043, 0.061, 0.033, avatar);
    addMesh(sphereGeo, glintMat, side * 0.17 + 0.009, 1.52, 0.416, 0.012, 0.016, 0.01, avatar);

    // Base skin arm & short-sleeve shoulder cap
    addMesh(sphereGeo, skinMat, side * 0.34, 0.8, 0.015, 0.106, 0.235, 0.11, avatar);
    addMesh(sphereGeo, shirtMat, side * 0.32, 0.97, 0, 0.136, 0.16, 0.14, avatar, 'shortSleeveCap');

    // Long sleeve (matching top color: used by hoodie & sweater)
    const longSleeve = addMesh(sphereGeo, shirtMat, side * 0.34, 0.84, 0.015, 0.122, 0.20, 0.126, avatar, 'longSleeve');
    longSleeve.visible = false;

    // Contrasting sleeve (used by varsity jacket)
    const jacketSleeve = addGroup('jacketSleeve', avatar, false);
    addMesh(sphereGeo, accentMat, side * 0.32, 0.97, 0, 0.139, 0.162, 0.142, jacketSleeve);
    addMesh(sphereGeo, accentMat, side * 0.34, 0.84, 0.015, 0.124, 0.20, 0.128, jacketSleeve);
    const cuff = addMesh(cuffGeo, shirtMat, side * 0.34, 0.70, 0.015, 1, 1, 1, jacketSleeve);
    cuff.rotation.x = Math.PI / 2;
  }

  // --- TOPS ---
  // 1. Campus Polo (default)
  const topPolo = addGroup('top-polo', avatar, true);
  for (const side of [-1, 1]) {
    const flap = addMesh(boxGeo, accentMat, side * 0.095, 1.13, 0.165, 0.13, 0.10, 0.08, topPolo);
    flap.rotation.z = side * -0.22;
    flap.rotation.y = side * 0.22;
  }
  addMesh(boxGeo, accentMat, 0, 1.00, 0.215, 0.075, 0.17, 0.035, topPolo);
  addMesh(sphereGeo, buttonMat, 0, 1.04, 0.235, 0.018, 0.018, 0.012, topPolo);
  addMesh(sphereGeo, buttonMat, 0, 0.96, 0.235, 0.018, 0.018, 0.012, topPolo);

  // 2. T-Shirt
  const topTshirt = addGroup('top-tshirt', avatar, false);
  const crewNeck = addMesh(neckRingGeo, accentMat, 0, 1.15, 0.02, 1.05, 0.92, 1, topTshirt);
  crewNeck.rotation.x = Math.PI / 2 + 0.18;
  addMesh(boxGeo, accentMat, 0.13, 0.93, 0.21, 0.10, 0.10, 0.03, topTshirt);

  // 3. Hoodie
  const topHoodie = addGroup('top-hoodie', avatar, false);
  const hoodCollar = addMesh(neckRingGeo, shirtMat, 0, 1.14, -0.02, 1.25, 1.15, 1.5, topHoodie);
  hoodCollar.rotation.x = Math.PI / 2;
  addMesh(sphereGeo, shirtMat, 0, 1.14, -0.22, 0.26, 0.17, 0.17, topHoodie);
  addMesh(boxGeo, shirtMat, 0, 0.65, 0.205, 0.30, 0.14, 0.08, topHoodie);
  for (const side of [-1, 1]) {
    addMesh(boxGeo, accentMat, side * 0.06, 0.99, 0.225, 0.022, 0.18, 0.022, topHoodie);
    const cuff = addMesh(cuffGeo, accentMat, side * 0.34, 0.70, 0.015, 1, 1, 1, topHoodie);
    cuff.rotation.x = Math.PI / 2;
  }

  // 4. Varsity Jacket
  const topJacket = addGroup('top-jacket', avatar, false);
  addMesh(boxGeo, accentMat, 0, 0.89, 0.175, 0.16, 0.42, 0.13, topJacket);
  for (const side of [-1, 1]) {
    addMesh(boxGeo, shirtMat, side * 0.145, 0.89, 0.16, 0.13, 0.42, 0.14, topJacket);
    addMesh(boxGeo, accentMat, side * 0.085, 0.89, 0.232, 0.018, 0.41, 0.018, topJacket);
  }
  const jacketCollar = addMesh(neckRingGeo, accentMat, 0, 1.14, 0.01, 1.12, 1.0, 1.25, topJacket);
  jacketCollar.rotation.x = Math.PI / 2 + 0.1;
  addMesh(hemRingGeo, accentMat, 0, 0.65, 0, 1.14, 0.85, 0.86, topJacket);

  // 5. Collared Sweater
  const topSweater = addGroup('top-sweater', avatar, false);
  for (const side of [-1, 1]) {
    const flap = addMesh(boxGeo, accentMat, side * 0.10, 1.15, 0.14, 0.13, 0.09, 0.09, topSweater);
    flap.rotation.z = side * -0.2;
    flap.rotation.y = side * 0.2;
  }
  addMesh(hemRingGeo, accentMat, 0, 0.49, 0, 1.02, 1.05, 0.78, topSweater);

  // --- BOTTOMS ---
  // Flared pleated skirt (attached to avatar root)
  const bottomSkirt = addGroup('bottom-skirt', avatar, false);
  addMesh(skirtGeo, pantsMat, 0, 0.46, 0, 1.06, 1, 0.82, bottomSkirt);
  addMesh(waistBandGeo, accentMat, 0, 0.635, 0, 1.06, 1, 0.82, bottomSkirt);

  // Legs (animated during walk cycle)
  const legs = [-1, 1].map(side => {
    const leg = new T.Group();
    leg.position.set(side * 0.145, 0.56, 0);
    avatar.add(leg);

    addMesh(sphereGeo, pantsMat, 0, -0.19, 0, 0.13, 0.235, 0.13, leg, 'pantsLong');

    const pantsShort = addMesh(sphereGeo, pantsMat, 0, -0.09, 0, 0.138, 0.145, 0.138, leg, 'pantsShort');
    pantsShort.visible = false;

    const legSkin = addMesh(sphereGeo, skinMat, 0, -0.24, 0, 0.104, 0.195, 0.104, leg, 'legSkin');
    legSkin.visible = false;

    // Shoe upper + light sneaker sole
    addMesh(sphereGeo, shoesMat, 0, -0.42, 0.052, 0.14, 0.095, 0.19, leg);
    addMesh(sphereGeo, soleMat, 0, -0.482, 0.052, 0.142, 0.032, 0.195, leg);

    return leg;
  });

  // --- HEADWEAR ---
  // 1. Baseball Cap
  const hatCap = addGroup('hat-cap', avatar, false);
  addMesh(halfSphereGeo, accessoryMat, 0, 1.70, -0.045, 0.535, 0.415, 0.49, hatCap);
  const brim = addMesh(boxGeo, accessoryMat, 0, 1.72, 0.44, 0.46, 0.042, 0.32, hatCap);
  brim.rotation.x = 0.14;
  addMesh(sphereGeo, accentMat, 0, 2.115, -0.045, 0.045, 0.03, 0.045, hatCap);

  // 2. Beanie
  const hatBeanie = addGroup('hat-beanie', avatar, false);
  addMesh(halfSphereGeo, accessoryMat, 0, 1.70, -0.05, 0.54, 0.43, 0.495, hatBeanie);
  const beanieCuff = addMesh(beanieCuffGeo, accessoryMat, 0, 1.71, -0.05, 1.09, 0.97, 1, hatBeanie);
  beanieCuff.rotation.x = Math.PI / 2;
  addMesh(sphereGeo, accentMat, 0, 2.15, -0.05, 0.105, 0.105, 0.105, hatBeanie);

  // --- BAGS ---
  // 1. Backpack (default)
  const bagBackpack = addGroup('bag-backpack', avatar, true);
  addMesh(sphereGeo, accessoryMat, 0, 0.84, -0.23, 0.26, 0.29, 0.13, bagBackpack);
  addMesh(boxGeo, accessoryMat, 0, 0.74, -0.33, 0.25, 0.17, 0.08, bagBackpack);
  addMesh(boxGeo, accentMat, 0, 0.81, -0.375, 0.20, 0.022, 0.015, bagBackpack);
  for (const side of [-1, 1]) {
    addMesh(boxGeo, accessoryMat, side * 0.21, 0.90, 0.0, 0.055, 0.42, 0.44, bagBackpack);
  }

  // 2. Satchel / Crossbody bag
  const bagSatchel = addGroup('bag-satchel', avatar, false);
  const strap = addMesh(boxGeo, accessoryMat, 0.02, 0.84, 0.0, 0.052, 0.78, 0.50, bagSatchel);
  strap.rotation.z = -0.48;
  addMesh(boxGeo, accessoryMat, 0.36, 0.54, -0.14, 0.11, 0.21, 0.23, bagSatchel);
  addMesh(boxGeo, accentMat, 0.42, 0.57, -0.14, 0.02, 0.05, 0.07, bagSatchel);

  // --- GLASSES ---
  // 1. Round Glasses
  const glassesRound = addGroup('glasses-round', avatar, false);
  for (const side of [-1, 1]) {
    addMesh(glassRingGeo, frameMat, side * 0.165, 1.5, 0.415, 1, 1, 1, glassesRound);
  }
  addMesh(boxGeo, frameMat, 0, 1.5, 0.42, 0.12, 0.022, 0.022, glassesRound);

  // 2. Sunglasses
  const glassesShades = addGroup('glasses-shades', avatar, false);
  for (const side of [-1, 1]) {
    addMesh(glassRingGeo, frameMat, side * 0.165, 1.5, 0.415, 1.08, 0.92, 1, glassesShades);
    addMesh(lensGeo, shadeLensMat, side * 0.165, 1.5, 0.422, 1.04, 0.88, 1, glassesShades);
  }
  addMesh(boxGeo, frameMat, 0, 1.51, 0.42, 0.13, 0.028, 0.024, glassesShades);

  return { avatar, legs, wardrobeMaterials };
}

export function applyAvatarAppearance(characters, materials, appearance) {
  for (const [slot, material] of Object.entries(materials)) {
    material.color.set(appearance[slot]);
  }

  const sleeves = appearance.top === 'hoodie' || appearance.top === 'sweater';
  const jacket = appearance.top === 'jacket';
  for (const character of characters) {
    character.getObjectByName('bob').visible = appearance.style === 'bob';
    character.getObjectByName('bun').visible = appearance.style === 'bun';

    for (const slot of ['top', 'hat', 'bag', 'glasses']) {
      for (const option of AVATAR_STYLES[slot]) {
        const group = character.getObjectByName(`${slot}-${option}`);
        if (group) group.visible = appearance[slot] === option;
      }
    }

    character.getObjectByName('bottom-skirt').visible = appearance.bottom === 'skirt';
    character.traverse(part => {
      if (part.name === 'longSleeve') part.visible = sleeves;
      else if (part.name === 'jacketSleeve') part.visible = jacket;
      else if (part.name === 'shortSleeveCap') part.visible = !jacket;
      else if (part.name === 'pantsLong') part.visible = appearance.bottom === 'trousers';
      else if (part.name === 'pantsShort') part.visible = appearance.bottom === 'shorts';
      else if (part.name === 'legSkin') part.visible = appearance.bottom !== 'trousers';
    });
  }
}
