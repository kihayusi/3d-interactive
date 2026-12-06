import * as T from 'three';

// Builds the three front-of-school sports courts in landscape orientation (longer along X),
// stacked front-to-back well out in front of the school building:
//   1. Badminton Court  (x = 0, z = 40.5, 18m x 9.5m)
//   2. Volleyball Court (x = 0, z = 54.0, 20m x 11m)
//   3. Basketball Court (x = 0, z = 68.5, 22m x 11m)
export function buildCampusCourts(scene, renderer, { box, ball, part, obstacle, colors }) {
  const { cream, brick, glass } = colors;
  const steel = 0x303b3a;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // Connecting walkway from the main front road (z = 9.5) out to the sports courts
  box(0xc3c6b4, 0, 0.03, 23.1, 5.2, 0.1, 22.8);
  // Shared paved sports grounds under and between the three stacked courts
  box(0xcfcab8, 0, -0.06, 54.8, 25.5, 0.14, 41.2);

  const fencing = [];
  const whiteNet = [];
  const darkNet = [];

  function addWire(cx, cz, x, y, z, xx, yy, zz, segments) {
    segments.push(cx + x, y, cz + z, cx + xx, yy, cz + zz);
  }

  function addFence(cx, cz, x, z, dx, dz, height = 2.6) {
    const length = Math.hypot(dx, dz);
    if (length < 0.05) return;
    const ux = dx / length;
    const uz = dz / length;
    const base = 0.1;
    for (let i = 0, n = Math.ceil(length / 2.8); i <= n; i++) {
      box(steel, cx + x + (dx * i) / n, base + height / 2, cz + z + (dz * i) / n, 0.075, height, 0.075);
    }
    for (const y of [base, base + height]) {
      box(steel, cx + x + dx / 2, y, cz + z + dz / 2, Math.abs(dx) + 0.05, 0.055, Math.abs(dz) + 0.05);
    }
    for (let start = -height; start < length; start += 0.32) {
      const a = Math.max(0, start);
      const b = Math.min(length, start + height);
      for (const reverse of [false, true]) {
        const ya = a - start;
        const yb = b - start;
        addWire(
          cx, cz,
          x + ux * a, base + (reverse ? height - ya : ya), z + uz * a,
          x + ux * b, base + (reverse ? height - yb : yb), z + uz * b,
          fencing
        );
      }
    }
    obstacle(cx + x + dx / 2, cz + z + dz / 2, Math.abs(dx) + 0.06, Math.abs(dz) + 0.06);
  }

  // Enclose a landscape court with walk-in gate(s) on north (and optionally south)
  function encloseCourt(cx, cz, halfW, halfD, height = 2.6, gateX = -4.2, southGate = false) {
    const gateW = 2.4;
    // West & East full ends
    addFence(cx, cz, -halfW, -halfD, 0, halfD * 2, height);
    addFence(cx, cz, halfW, -halfD, 0, halfD * 2, height);

    // North (school-facing) fence with gate centered at gateX
    const gLeft = gateX - gateW / 2;
    const gRight = gateX + gateW / 2;
    addFence(cx, cz, -halfW, -halfD, gLeft - -halfW, 0, height);
    addFence(cx, cz, gRight, -halfD, halfW - gRight, 0, height);

    // South fence (solid or with pass-through gate)
    if (southGate) {
      addFence(cx, cz, -halfW, halfD, gLeft - -halfW, 0, height);
      addFence(cx, cz, gRight, halfD, halfW - gRight, 0, height);
    } else {
      addFence(cx, cz, -halfW, halfD, halfW * 2, 0, height);
    }
  }

  function addBenchX(x, z, length = 3.8) {
    for (const offset of [-0.12, 0.12]) box(0xaf7246, x, 0.49, z + offset, length, 0.1, 0.21);
    box(0xb87d50, x, 0.82, z + 0.24, length, 0.26, 0.09);
    for (const leg of [-length * 0.36, length * 0.36]) box(steel, x + leg, 0.28, z, 0.1, 0.36, 0.4);
    obstacle(x, z, length, 0.55);
  }

  function addSurface(cx, cz, w, d, canvas) {
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshStandardMaterial({ map: tex, roughness: 1 })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cx, 0.096, cz);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // =========================================================================
  // 1. BADMINTON COURT (Top / Closest to school: x = 0, z = 26.5, 18m x 9.5m)
  // =========================================================================
  {
    const cx = 0, cz = 40.5;
    box(0x737e78, cx, -0.005, cz, 18.6, 0.19, 10.1);
    const canvas = document.createElement('canvas');
    canvas.width = 1152;
    canvas.height = 608;
    const ctx = canvas.getContext('2d');
    ctx.scale(64, 64);
    ctx.translate(9, 4.75);
    // Dark teal border + emerald playing court (13.4m x 6.1m landscape)
    ctx.fillStyle = '#2d5c54';
    ctx.fillRect(-9, -4.75, 18, 9.5);
    ctx.fillStyle = '#1b8a6b';
    ctx.fillRect(-6.7, -3.05, 13.4, 6.1);

    ctx.strokeStyle = '#fff9e9';
    ctx.lineWidth = 0.065;
    // Doubles outer boundary
    ctx.strokeRect(-6.7, -3.05, 13.4, 6.1);
    ctx.beginPath();
    // Singles sidelines (0.46m inset)
    ctx.moveTo(-6.7, -2.59);
    ctx.lineTo(6.7, -2.59);
    ctx.moveTo(-6.7, 2.59);
    ctx.lineTo(6.7, 2.59);
    // Center net line (along Z)
    ctx.moveTo(0, -3.05);
    ctx.lineTo(0, 3.05);
    // Short service lines (1.98m from net)
    ctx.moveTo(-1.98, -3.05);
    ctx.lineTo(-1.98, 3.05);
    ctx.moveTo(1.98, -3.05);
    ctx.lineTo(1.98, 3.05);
    // Doubles long service lines (0.76m from back)
    ctx.moveTo(-5.94, -3.05);
    ctx.lineTo(-5.94, 3.05);
    ctx.moveTo(5.94, -3.05);
    ctx.lineTo(5.94, 3.05);
    // Center service lines
    ctx.moveTo(-6.7, 0);
    ctx.lineTo(-1.98, 0);
    ctx.moveTo(1.98, 0);
    ctx.lineTo(6.7, 0);
    ctx.stroke();

    addSurface(cx, cz, 18, 9.5, canvas);
    encloseCourt(cx, cz, 9.0, 4.7, 2.4, -4.5, true);
    addBenchX(cx + 4.5, cz + 4.25, 3.8);

    // Badminton net running north-south along Z at x = 0
    const postZ = 3.25;
    for (const side of [-1, 1]) {
      box(steel, cx, 0.85, cz + side * postZ, 0.08, 1.55, 0.08);
      obstacle(cx, cz + side * postZ, 0.16, 0.16);
    }
    box(0xf9f7f0, cx, 1.55, cz, 0.03, 0.06, postZ * 2);
    for (let z = -3.15; z <= 3.16; z += 0.22) {
      addWire(cx, cz, 0, 0.79, z, 0, 1.55, z, darkNet);
    }
    for (let y = 0.82; y < 1.54; y += 0.14) {
      addWire(cx, cz, 0, y, -3.2, 0, y, 3.2, darkNet);
    }
    obstacle(cx, cz, 0.1, postZ * 2 - 0.16);
  }

  // =========================================================================
  // 2. VOLLEYBALL COURT (Middle: x = 0, z = 40.0, 20m x 11m)
  // =========================================================================
  {
    const cx = 0, cz = 54.0;
    box(0x737e78, cx, -0.005, cz, 20.6, 0.19, 11.6);
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 704;
    const ctx = canvas.getContext('2d');
    ctx.scale(64, 64);
    ctx.translate(10, 5.5);
    // Terracotta border + sky-blue playing court (18m x 9m landscape)
    ctx.fillStyle = '#d48246';
    ctx.fillRect(-10, -5.5, 20, 11);
    ctx.fillStyle = '#266d9e';
    ctx.fillRect(-9, -4.5, 18, 9);
    ctx.strokeStyle = '#fff9e9';
    ctx.lineWidth = 0.08;
    ctx.strokeRect(-9, -4.5, 18, 9);
    ctx.beginPath();
    // Center line (along Z)
    ctx.moveTo(0, -4.5);
    ctx.lineTo(0, 4.5);
    // 3m attack lines
    ctx.moveTo(-3, -4.5);
    ctx.lineTo(-3, 4.5);
    ctx.moveTo(3, -4.5);
    ctx.lineTo(3, 4.5);
    ctx.stroke();

    addSurface(cx, cz, 20, 11, canvas);
    encloseCourt(cx, cz, 10.0, 5.45, 2.5, -4.5, true);
    addBenchX(cx - 4.8, cz + 5.05, 3.6);
    addBenchX(cx + 4.8, cz + 5.05, 3.6);

    // Volleyball net running north-south along Z at x = 0
    const postZ = 4.95;
    for (const side of [-1, 1]) {
      box(steel, cx, 1.35, cz + side * postZ, 0.11, 2.55, 0.11);
      box(0xd9483b, cx, 2.65, cz + side * 4.5, 0.03, 0.75, 0.03);
      obstacle(cx, cz + side * postZ, 0.2, 0.2);
    }
    box(0xf9f7f0, cx, 2.43, cz, 0.04, 0.08, postZ * 2);
    box(0xf9f7f0, cx, 1.43, cz, 0.04, 0.06, postZ * 2);
    for (let z = -4.8; z <= 4.81; z += 0.3) {
      addWire(cx, cz, 0, 1.43, z, 0, 2.43, z, whiteNet);
    }
    for (let y = 1.55; y < 2.42; y += 0.18) {
      addWire(cx, cz, 0, y, -4.85, 0, y, 4.85, whiteNet);
    }
    obstacle(cx, cz, 0.12, postZ * 2 - 0.2);

    // Volleyball resting on court
    ball(0xf5f2e6, cx + 3.6, 0.25, cz - 1.4, 0.15, 0.15, 0.15);
    ball(0x2d6aa6, cx + 3.64, 0.26, cz - 1.4, 0.135, 0.135, 0.135);
  }

  // =========================================================================
  // 3. BASKETBALL COURT (Bottom / Furthest: x = 0, z = 54.5, 22m x 11m)
  // =========================================================================
  {
    const cx = 0, cz = 68.5;
    box(0x737e78, cx, -0.005, cz, 22.6, 0.19, 11.6);
    const canvas = document.createElement('canvas');
    canvas.width = 1408;
    canvas.height = 704;
    const paint = canvas.getContext('2d');
    paint.scale(64, 64);
    paint.translate(11, 5.5);
    paint.fillStyle = '#c75239';
    paint.fillRect(-11, -5.5, 22, 11);
    paint.fillStyle = '#16845d';
    paint.fillRect(-9.9, -4.65, 19.8, 9.3);
    paint.scale(9.9 / 10.5, 0.93);
    paint.strokeStyle = '#fff9e9';
    paint.lineWidth = 0.075;
    paint.strokeRect(-10.5, -5, 21, 10);
    paint.beginPath();
    paint.moveTo(0, -5);
    paint.lineTo(0, 5);
    paint.stroke();
    paint.beginPath();
    paint.arc(0, 0, 1.25, 0, Math.PI * 2);
    paint.fillStyle = '#de6540';
    paint.fill();
    paint.stroke();

    for (const side of [-1, 1]) {
      paint.save();
      paint.scale(side, 1);
      paint.fillStyle = '#de6540';
      paint.fillRect(6.4, -1.5, 4.1, 3);
      paint.strokeRect(6.4, -1.5, 4.1, 3);
      // Free-throw semicircle & 3-point arc facing center
      paint.beginPath();
      paint.arc(6.4, 0, 1.5, Math.PI / 2, (3 * Math.PI) / 2);
      paint.stroke();
      paint.beginPath();
      paint.arc(9.5, 0, 4.55, Math.PI / 2, (3 * Math.PI) / 2);
      paint.stroke();
      paint.save();
      paint.setLineDash([0.22, 0.15]);
      paint.beginPath();
      paint.arc(6.4, 0, 1.5, -Math.PI / 2, Math.PI / 2);
      paint.stroke();
      paint.restore();
      for (const y of [-4.55, 4.55]) {
        paint.beginPath();
        paint.moveTo(9.5, y);
        paint.lineTo(10.5, y);
        paint.stroke();
      }
      paint.restore();

      // Hoops at West (-X) and East (+X) ends
      const poleX = cx + side * 10.95;
      const boardX = cx + side * 9.49;
      box(glass, poleX, 1.62, cz, 0.16, 3.24, 0.16);
      box(glass, (poleX + boardX) / 2, 3.14, cz, Math.abs(poleX - boardX), 0.14, 0.13);
      box(cream, boardX, 3.28, cz, 0.09, 0.98, 1.72);
      box(brick, boardX - side * 0.19, 2.99, cz, 0.36, 0.08, 0.12);
      const rimGeo = new T.TorusGeometry(0.25, 0.035, 8, 32).rotateX(Math.PI / 2);
      part(rimGeo, 0xce532b, cx + side * 9.04, 3, cz, 1, 1, 1);
      const faceX = boardX - side * 0.055;
      for (const z of [-0.3, 0.3]) box(glass, faceX, 3.23, cz + z, 0.02, 0.43, 0.035);
      for (const y of [3.02, 3.44]) box(glass, faceX, y, cz, 0.02, 0.035, 0.63);
      box(glass, poleX, 0.28, cz, 0.55, 0.38, 0.58);
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6;
        for (const twist of [-0.38, 0.38]) {
          addWire(
            cx, cz,
            side * 9.04 + 0.25 * Math.cos(angle), 2.99, 0.25 * Math.sin(angle),
            side * 9.04 + 0.14 * Math.cos(angle + twist), 2.65, 0.14 * Math.sin(angle + twist),
            whiteNet
          );
        }
      }
      obstacle(poleX, cz, 0.55, 0.58);
    }

    addSurface(cx, cz, 22, 11, canvas);
    encloseCourt(cx, cz, 11.0, 5.45, 2.8, -4.5, false);
    for (const x of [-6.2, 0, 6.2]) addBenchX(cx + x, cz + 5.05, 4.1);

    // Basketball resting on court
    ball(0xcf612a, cx - 1.7, 0.29, cz + 0.85, 0.19, 0.19, 0.19);
    for (const angle of [0, Math.PI / 2]) {
      const seam = new T.TorusGeometry(0.189, 0.007, 5, 32).rotateY(angle);
      part(seam, 0x513524, cx - 1.7, 0.29, cz + 0.85, 1, 1, 1);
    }
  }

  // Merge wire line segments
  for (const [segments, color, opacity] of [
    [fencing, steel, 0.3],
    [whiteNet, 0xfff3de, 0.92],
    [darkNet, 0x263133, 0.72],
  ]) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(segments, 3));
    scene.add(
      new T.LineSegments(
        geometry,
        new T.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
      )
    );
  }
}
