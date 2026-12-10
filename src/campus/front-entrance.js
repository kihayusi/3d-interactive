import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Builds the front entrance portico, sweeping curved side canopies, white center steps,
// symmetric left & right PWD access ramps with white tubular handrails, potted plants,
// outdoor AC units, campus banners, and modern LED streetlights matching the real BCC facade.
export function buildFrontEntrance(scene, obstacle) {
  const cube = new T.BoxGeometry();
  const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 10);
  const batches = new Map();
  const materials = new Map();

  const C = {
    plaster: 0xebe5d8,
    concrete: 0xc8c3b8,
    concreteDark: 0xa9a59c,
    whiteTile: 0xf6f5f0,
    railWhite: 0xfafaf8,
    aluminum: 0xe6e8ea,
    glassTint: 0x4f6d73,
    acWhite: 0xf1f2ee,
    acGrille: 0x2f3538,
    potDark: 0x3b4244,
    potClay: 0x9b6448,
    leafDark: 0x345e3d,
    leafLight: 0x4f7f50,
    poleSteel: 0xb9c0c4,
    lampHead: 0xdce1e4,
    lampGlow: 0xfff8e2,
  };

  function getMat(color, opts = {}) {
    const key = `${color}_${opts.emissive ? 1 : 0}_${opts.roughness ?? 0.85}_${opts.opacity ?? 1}`;
    if (!materials.has(key)) {
      const p = { color, roughness: opts.roughness ?? 0.85 };
      if (opts.emissive) {
        p.emissive = new T.Color(color);
        p.emissiveIntensity = 0.85;
      }
      if (opts.opacity !== undefined && opts.opacity < 1) {
        p.transparent = true;
        p.opacity = opts.opacity;
      }
      materials.set(key, new T.MeshStandardMaterial(p));
    }
    return key;
  }

  const m4 = new T.Matrix4();
  const pos = new T.Vector3();
  const quat = new T.Quaternion();
  const scl = new T.Vector3();
  const euler = new T.Euler();

  function addGeo(geo, color, x, y, z, w, h, d, rot = [0, 0, 0], opts) {
    const key = getMat(color, opts);
    pos.set(x, y, z);
    euler.set(rot[0], rot[1], rot[2]);
    quat.setFromEuler(euler);
    scl.set(w, h, d);
    m4.compose(pos, quat, scl);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(geo.clone().applyMatrix4(m4));
  }

  const box = (color, x, y, z, w, h, d, rot, opts) => addGeo(cube, color, x, y, z, w, h, d, rot, opts);
  const cyl = (color, x, y, z, r, h, rot, opts) => addGeo(cylinder, color, x, y, z, r * 2, h, r * 2, rot, opts);

  const decorGroup = new T.Group();
  decorGroup.name = 'FrontEntranceDecor';
  scene.add(decorGroup);

  function addBanner(w, h, x, y, z, rotY, drawFn, cw = 512, ch = 256) {
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    drawFn(canvas.getContext('2d'), cw, ch);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide })
    );
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    decorGroup.add(mesh);
  }

  // =========================================================================
  // 1. CENTER ENTRANCE PORTICO, WHITE STEPS & GLASS DOORWAY FRAMING
  // =========================================================================
  // Raised porch deck across front center (-12 to +12, z = 0 to 3.4)
  box(C.whiteTile, 0, 0.16, 1.75, 24.4, 0.32, 3.5);
  box(C.concrete, 0, 0.14, 3.55, 24.4, 0.28, 0.18);

  // 4 wide crisp white entrance steps in front of the center lobby (-3.1 to +3.1)
  for (let i = 0; i < 4; i++) {
    const stepH = 0.08 * (4 - i);
    const stepZ = 3.65 + i * 0.36;
    box(C.whiteTile, 0, stepH / 2, stepZ, 6.2, stepH, 0.38);
  }

  // Two bold square portico pillars flanking the center steps
  for (const side of [-1, 1]) {
    box(C.plaster, side * 3.35, 1.95, 3.85, 0.78, 3.9, 0.78);
    obstacle(side * 3.35, 3.85, 0.8, 0.8);
  }

  // Projecting flat portico roof fascia over the center entrance
  box(C.plaster, 0, 3.72, 2.35, 7.6, 0.62, 4.4);
  box(C.whiteTile, 0, 3.38, 2.35, 7.2, 0.08, 4.0);

  // Sweeping curved canopy wings extending left & right from the portico
  for (const side of [-1, 1]) {
    const segs = 7;
    for (let i = 0; i < segs; i++) {
      const t = (i + 0.5) / segs;
      const x = side * (3.8 + t * 8.2);
      // Graceful curve receding from z = 3.6 near portico to z = 1.3 at outer edge
      const depth = 3.6 - 2.2 * Math.sin(t * Math.PI * 0.5);
      box(C.plaster, x, 3.68, depth / 2, 1.32, 0.44, depth);
      box(C.whiteTile, x, 3.43, depth / 2, 1.28, 0.06, depth - 0.12);
    }
  }

  // Crisp white aluminum glass-door sidelights flanking the open lobby entrance
  for (const side of [-1, 1]) {
    const frameX = side * 2.45;
    box(C.aluminum, frameX, 1.35, -0.02, 1.2, 2.55, 0.09);
    box(C.glassTint, frameX, 1.35, -0.02, 1.02, 2.35, 0.04, [0, 0, 0], { opacity: 0.48, roughness: 0.15 });
    box(C.aluminum, frameX, 1.35, 0.02, 0.06, 2.45, 0.06);
  }

  // =========================================================================
  // 2. SYMMETRIC LEFT & RIGHT PWD ACCESS RAMPS WITH WHITE PIPE HANDRAILS
  // =========================================================================
  function addPipeRail(x1, y1, z1, x2, y2, z2) {
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.02) return;
    const midX = (x1 + x2) / 2, midY = (y1 + y2) / 2, midZ = (z1 + z2) / 2;
    const yaw = Math.atan2(dx, dz);
    const pitch = Math.atan2(dy, Math.hypot(dx, dz));
    box(C.railWhite, midX, midY, midZ, 0.055, 0.055, len, [-pitch, yaw, 0]);
  }

  function addHandrailRun(x1, y1, z1, x2, y2, z2, posts = 4) {
    // Double horizontal rails (top at +0.92m, mid at +0.52m)
    addPipeRail(x1, y1 + 0.92, z1, x2, y2 + 0.92, z2);
    addPipeRail(x1, y1 + 0.52, z1, x2, y2 + 0.52, z2);
    // Vertical posts
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      const pz = z1 + (z2 - z1) * t;
      cyl(C.railWhite, px, py + 0.47, pz, 0.032, 0.94);
    }
  }

  for (const side of [-1, 1]) {
    // Porch retaining wall & white railing from center pillar out to x = ±12.2
    const pStart = side * 3.85;
    const pEnd = side * 12.1;
    box(C.concrete, (pStart + pEnd) / 2, 0.34, 3.45, Math.abs(pEnd - pStart), 0.68, 0.24);
    addHandrailRun(pStart, 0.34, 3.45, pEnd, 0.34, 3.45, 5);
    obstacle((pStart + pEnd) / 2, 3.45, Math.abs(pEnd - pStart), 0.45);

    // Gently sloped concrete PWD access ramp descending outward along the front
    const rStart = side * 10.6;
    const rEnd = side * 18.2;
    const rampLen = Math.abs(rEnd - rStart);
    const rampZ = 4.45;
    const slope = Math.atan2(0.32, rampLen) * side;
    // Sloped ramp deck + solid concrete side curb
    box(C.concrete, (rStart + rEnd) / 2, 0.16, rampZ, rampLen, 0.32, 1.45, [0, 0, -slope]);
    box(C.concreteDark, (rStart + rEnd) / 2, 0.08, rampZ + 0.72, rampLen, 0.2, 0.12);
    // White tubular double handrails along both sides of the ramp
    addHandrailRun(rStart, 0.32, rampZ + 0.68, rEnd, 0.02, rampZ + 0.68, 5);
    addHandrailRun(rStart, 0.32, rampZ - 0.68, rEnd, 0.02, rampZ - 0.68, 5);
    obstacle((rStart + rEnd) / 2, rampZ, rampLen, 1.5);

    // Tropical potted plants & lush greenery behind the porch railing (matching photos)
    for (let i = 0; i < 6; i++) {
      const px = side * (4.4 + i * 1.25);
      const pz = 2.65 + (i % 2) * 0.32;
      cyl(i % 2 ? C.potDark : C.potClay, px, 0.48, pz, 0.18, 0.34);
      cyl(C.leafDark, px, 0.92, pz, 0.36, 0.62);
      cyl(C.leafLight, px + side * 0.08, 1.12, pz - 0.06, 0.28, 0.48);
    }
    obstacle(side * 7.6, 2.8, 7.2, 0.9);
  }

  // =========================================================================
  // 3. OUTDOOR SPLIT-AC CONDENSER UNITS ON FRONT WALL
  // =========================================================================
  for (const [ax, ay] of [[-6.8, 2.55], [-11.4, 2.35], [6.8, 2.55], [11.4, 2.35]]) {
    box(C.acWhite, ax, ay, 0.28, 0.84, 0.56, 0.34);
    cyl(C.acGrille, ax - 0.14, ay, 0.46, 0.21, 0.03, [Math.PI / 2, 0, 0]);
    // Mounting brackets
    box(C.acGrille, ax - 0.3, ay - 0.34, 0.22, 0.05, 0.16, 0.36);
    box(C.acGrille, ax + 0.3, ay - 0.34, 0.22, 0.05, 0.16, 0.36);
  }

  // =========================================================================
  // 4. CAMPUS BANNERS ON THE PORTICO FASCIA (matching Photos 1, 2, 3)
  // =========================================================================
  // Center Welcome Banner
  addBanner(3.8, 1.25, 0, 3.68, 4.58, 0, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#d8eef2');
    g.addColorStop(0.5, '#f4f9f7');
    g.addColorStop(1, '#cde6dc');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#146b4b';
    ctx.fillRect(0, h - 18, w, 18);
    ctx.fillRect(0, 0, w, 10);
    ctx.fillStyle = '#183b33';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('BINALATONGAN COMMUNITY COLLEGE', w / 2, 54);
    ctx.fillStyle = '#1b5f8a';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('WELCOME TO CAMPUS', w / 2, 118);
    ctx.fillStyle = '#334d47';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('San Carlos City, Pangasinan', w / 2, 166);
    ctx.fillStyle = '#146b4b';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('#BCC   ·   EXCELLENCE & SERVICE', w / 2, 212);
  }, 640, 256);

  // Left Congratulatory Tarpaulin Banner
  addBanner(1.6, 1.8, -6.4, 3.42, 3.22, 0.22, (ctx, w, h) => {
    ctx.fillStyle = '#e7f2f8';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1d5d8c';
    ctx.fillRect(0, 0, w, 44);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Congratulations!', w / 2, 30);
    ctx.fillStyle = '#2d6ea3';
    ctx.fillRect(28, 72, 100, 110);
    ctx.fillRect(144, 72, 100, 110);
    ctx.fillStyle = '#183b33';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('BOARD PASSERS', w / 2, 224);
    ctx.fillStyle = '#15704a';
    ctx.fillRect(0, h - 22, w, 22);
  }, 272, 288);

  // Right Vertical Achievement Banner
  addBanner(1.15, 2.35, 6.4, 3.15, 3.22, -0.22, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#146b4b');
    g.addColorStop(1, '#184b6b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff9df';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BCC PRIDE', w / 2, 48);
    ctx.font = 'bold 42px system-ui, sans-serif';
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#9fe2c4';
      ctx.fillText(`TOP ${i + 1}`, w / 2, 128 + i * 76);
    }
  }, 220, 440);

  // =========================================================================
  // 5. MODERN GALVANIZED LED STREETLIGHT POLES (Photos 1 & 2)
  // =========================================================================
  for (const side of [-1, 1]) {
    const lx = side * 20.5;
    const lz = 5.4;
    cyl(C.poleSteel, lx, 3.9, lz, 0.085, 7.8);
    // Angled light arm reaching toward front walkway
    box(C.poleSteel, lx - side * 0.75, 7.65, lz, 1.55, 0.08, 0.08, [0, 0, -side * 0.24]);
    box(C.lampHead, lx - side * 1.45, 7.82, lz, 0.72, 0.09, 0.24, [0, 0, -side * 0.24]);
    box(C.lampGlow, lx - side * 1.45, 7.76, lz, 0.64, 0.04, 0.2, [0, 0, -side * 0.24], { emissive: true });
    obstacle(lx, lz, 0.26, 0.26);
  }

  // =========================================================================
  // 6. MERGE BATCHED GEOMETRY INTO SCENE
  // =========================================================================
  const group = new T.Group();
  group.name = 'FrontEntrance';
  for (const [key, geos] of batches) {
    const merged = mergeGeometries(geos.map(g => (g.index ? g.toNonIndexed() : g)));
    const mesh = new T.Mesh(merged, materials.get(key));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    geos.forEach(g => g.dispose());
  }
  batches.clear();
  cube.dispose();
  cylinder.dispose();
  scene.add(group);

  return group;
}
