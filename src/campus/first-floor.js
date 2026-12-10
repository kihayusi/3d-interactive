import { furnishRoomLayout } from '../rooms/room-furniture.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STAIRWELLS, addWalkableStairGeometry } from '../shared/stairs.js';

// Builds the full Ground / First Floor interior (Grids A-U, Rows 2-8)
// inside the 82.5m x 24m building footprint, with batched geometry,
// collision obstacles, furniture, walkable staircases, and room signage.
export function buildFirstFloor(scene, obstacle, storeyHeight = 3.625, rooms = new Map()) {
  const cube = new T.BoxGeometry();
  const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 10);
  const batches = new Map();
  const materials = new Map();

  const CEIL_Y = 3.52;
  const WALL_H = 3.48;
  const WALL_T = 0.18;
  const FLOOR_Y = 0.04;
  const DOOR_H = 2.25;
  const DOOR_W = 1.6;

  // Color palette matching the warm campus aesthetic
  const C = {
    wall: 0xf4eee0,
    wallTrim: 0xd9cdb4,
    corridorFloor: 0xe6decb,
    lobbyFloor: 0xded3bc,
    lobbyAccent: 0xcab894,
    classroomFloor: 0xdccbb0,
    officeFloor: 0xd5ccb8,
    restroomFloor: 0xcfdad8,
    wood: 0x9b6b43,
    woodDark: 0x6b472b,
    deskTop: 0xc99c68,
    metal: 0x454f52,
    board: 0x264b3b,
    boardFrame: 0x8b623f,
    sofa: 0x3b5f5c,
    sofaCushion: 0x4c7772,
    chairSeat: 0x496873,
    stair: 0xd1c7b2,
    concreteStair: 0x8f8e88,
    stairRail: 0x525a5d,
    glass: 0x8fb5ba,
    porcelain: 0xf7f7f5,
    stall: 0x7e9496,
    plantPot: 0xa66144,
    plantLeaf: 0x4f7c58,
    elecPanel: 0x697478,
    lightPanel: 0xfffaf0,
    guardDesk: 0x5d4a3a,
    infoDesk: 0x2d1e19,
    kioskGreen: 0x92c83e,
    robotMetal: 0x9aa0a6,
    robotDark: 0x3b4045,
    waterJug: 0x1a5db5,
    whitePlaster: 0xf6f6f3,
    column: 0xf4f3ee,
  };

  function getMaterial(color, opts = {}) {
    const key = `${color}_${opts.emissive ? 1 : 0}_${opts.roughness ?? 0.88}_${opts.opacity ?? 1}`;
    if (!materials.has(key)) {
      const params = {
        color,
        roughness: opts.roughness ?? 0.88,
      };
      if (opts.emissive) {
        params.emissive = new T.Color(color);
        params.emissiveIntensity = 0.75;
      }
      if (opts.opacity !== undefined && opts.opacity < 1) {
        params.transparent = true;
        params.opacity = opts.opacity;
      }
      materials.set(key, new T.MeshStandardMaterial(params));
    }
    return key;
  }

  const m4 = new T.Matrix4();
  const pos = new T.Vector3();
  const quat = new T.Quaternion();
  const scl = new T.Vector3();

  function addGeo(geo, color, x, y, z, w, h, d, opts) {
    const key = getMaterial(color, opts);
    pos.set(x, y, z);
    scl.set(w, h, d);
    m4.compose(pos, quat, scl);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(geo.clone().applyMatrix4(m4));
  }

  const box = (color, x, y, z, w, h, d, opts) => addGeo(cube, color, x, y, z, w, h, d, opts);
  const cyl = (color, x, y, z, r, h, opts) => addGeo(cylinder, color, x, y, z, r * 2, h, r * 2, opts);

  // Horizontal (X-aligned) wall with optional doorway openings: doors = [centerX, ...]
  function wallX(x1, x2, z, doors = [], doorW = DOOR_W) {
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const sorted = [...doors].sort((a, b) => a - b);
    let cursor = minX;

    for (const dx of sorted) {
      const dLeft = Math.max(minX, dx - doorW / 2);
      const dRight = Math.min(maxX, dx + doorW / 2);
      if (dLeft - cursor > 0.05) {
        const w = dLeft - cursor;
        const cx = cursor + w / 2;
        box(C.wall, cx, FLOOR_Y + WALL_H / 2, z, w, WALL_H, WALL_T);
        obstacle(cx, z, w, WALL_T);
      }
      // Transom above doorway
      const tw = dRight - dLeft;
      const th = WALL_H - DOOR_H;
      if (tw > 0.05 && th > 0.05) {
        box(C.wall, (dLeft + dRight) / 2, FLOOR_Y + DOOR_H + th / 2, z, tw, th, WALL_T);
        // Door frame trim
        box(C.woodDark, dLeft + 0.03, FLOOR_Y + DOOR_H / 2, z, 0.06, DOOR_H, WALL_T + 0.04);
        box(C.woodDark, dRight - 0.03, FLOOR_Y + DOOR_H / 2, z, 0.06, DOOR_H, WALL_T + 0.04);
        box(C.woodDark, (dLeft + dRight) / 2, FLOOR_Y + DOOR_H - 0.03, z, tw, 0.06, WALL_T + 0.04);
      }
      cursor = dRight;
    }

    if (maxX - cursor > 0.05) {
      const w = maxX - cursor;
      const cx = cursor + w / 2;
      box(C.wall, cx, FLOOR_Y + WALL_H / 2, z, w, WALL_H, WALL_T);
      obstacle(cx, z, w, WALL_T);
    }
  }

  // Depth (Z-aligned) wall with optional doorway openings: doors = [centerZ, ...]
  function wallZ(x, z1, z2, doors = [], doorW = DOOR_W) {
    const minZ = Math.min(z1, z2);
    const maxZ = Math.max(z1, z2);
    const sorted = [...doors].sort((a, b) => a - b);
    let cursor = minZ;

    for (const dz of sorted) {
      const dStart = Math.max(minZ, dz - doorW / 2);
      const dEnd = Math.min(maxZ, dz + doorW / 2);
      if (dStart - cursor > 0.05) {
        const d = dStart - cursor;
        const cz = cursor + d / 2;
        box(C.wall, x, FLOOR_Y + WALL_H / 2, cz, WALL_T, WALL_H, d);
        obstacle(x, cz, WALL_T, d);
      }
      const td = dEnd - dStart;
      const th = WALL_H - DOOR_H;
      if (td > 0.05 && th > 0.05) {
        box(C.wall, x, FLOOR_Y + DOOR_H + th / 2, (dStart + dEnd) / 2, WALL_T, th, td);
        box(C.woodDark, x, FLOOR_Y + DOOR_H / 2, dStart + 0.03, WALL_T + 0.04, DOOR_H, 0.06);
        box(C.woodDark, x, FLOOR_Y + DOOR_H / 2, dEnd - 0.03, WALL_T + 0.04, DOOR_H, 0.06);
        box(C.woodDark, x, FLOOR_Y + DOOR_H - 0.03, (dStart + dEnd) / 2, WALL_T + 0.04, 0.06, td);
      }
      cursor = dEnd;
    }

    if (maxZ - cursor > 0.05) {
      const d = maxZ - cursor;
      const cz = cursor + d / 2;
      box(C.wall, x, FLOOR_Y + WALL_H / 2, cz, WALL_T, WALL_H, d);
      obstacle(x, cz, WALL_T, d);
    }
  }

  // Room signage above doorways or on walls
  const signGroup = new T.Group();
  scene.add(signGroup);
  function roomSign(text, x, y, z, rotY = 0, width = 1.6, height = 0.36) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 116;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#26383a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#d9be82';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
    ctx.fillStyle = '#f8f3e6';
    ctx.font = 'bold 40px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2, canvas.width - 42);

    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshBasicMaterial({ map: tex })
    );
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    signGroup.add(mesh);
  }

  // =========================================================================
  // GRID COORDINATES (Meters, matching floor plan A-U and Rows 2-8)
  // =========================================================================
  const X = {
    A: -40.82,
    B: -36.75,
    C: -32.25,
    D: -27.75,
    E: -23.25,
    F: -18.75,
    G: -14.25,
    H: -9.75,
    I: -5.25,
    J: -2.25,
    K: 0.0,
    L: 2.25,
    M: 5.25,
    N: 9.75,
    O: 14.25,
    P: 18.75,
    Q: 23.25,
    R: 27.75,
    S: 32.25,
    T: 36.75,
    U: 40.82,
  };

  const Z = {
    front: -0.45,     // Row 2 (inner face of front exterior wall)
    guard: -2.85,     // Row 2' (guard booths)
    midFront: -5.2,   // Row 3
    corrS: -9.8,      // Row 4 (south corridor wall)
    corrN: -13.6,     // Row 5 (north corridor wall)
    empN: -17.0,      // Row 6 (Employee's Area north wall)
    stairN: -19.2,    // Row 7 (rear stairwell south boundary)
    back: -23.35,     // Row 8 (inner face of back exterior wall)
  };

  // =========================================================================
  // 1. FLOOR FINISHES & CEILING LIGHTS
  // =========================================================================
  // Corridor full-length floor
  box(C.corridorFloor, 0, FLOOR_Y - 0.015, (Z.corrS + Z.corrN) / 2, X.U - X.A, 0.03, Z.corrS - Z.corrN);
  // Central Lobby & Lounge floor
  box(C.lobbyFloor, 0, FLOOR_Y - 0.015, (Z.front + Z.corrS) / 2, X.M - X.I, 0.03, Z.front - Z.corrS);
  // Lobby decorative carpet/tile runner
  box(C.lobbyAccent, 0, FLOOR_Y - 0.008, (Z.front + Z.corrS) / 2, 3.4, 0.015, Z.front - Z.corrS - 0.6);
  // Employee's Area & Offices floor
  box(C.officeFloor, 0, FLOOR_Y - 0.015, (Z.corrN + Z.back) / 2, X.M - X.I, 0.03, Z.corrN - Z.back);
  // Classroom wing floors (West & East, North & South)
  box(C.classroomFloor, (X.A + X.I) / 2, FLOOR_Y - 0.015, (Z.corrN + Z.back) / 2, X.I - X.A, 0.03, Z.corrN - Z.back);
  box(C.classroomFloor, (X.M + X.U) / 2, FLOOR_Y - 0.015, (Z.corrN + Z.back) / 2, X.U - X.M, 0.03, Z.corrN - Z.back);
  box(C.classroomFloor, (X.C + X.I) / 2, FLOOR_Y - 0.015, (Z.front + Z.corrS) / 2, X.I - X.C, 0.03, Z.front - Z.corrS);
  box(C.classroomFloor, (X.M + X.S) / 2, FLOOR_Y - 0.015, (Z.front + Z.corrS) / 2, X.S - X.M, 0.03, Z.front - Z.corrS);
  // Restroom & end-wing floors
  box(C.restroomFloor, (X.A + X.C) / 2, FLOOR_Y - 0.015, (Z.front + Z.corrS) / 2, X.C - X.A, 0.03, Z.front - Z.corrS);
  box(C.restroomFloor, (X.S + X.U) / 2, FLOOR_Y - 0.015, (Z.front + Z.corrS) / 2, X.U - X.S, 0.03, Z.front - Z.corrS);

  // Corridor ceiling light panels
  for (let lx = -38; lx <= 38; lx += 6.3) {
    box(C.lightPanel, lx, CEIL_Y, (Z.corrS + Z.corrN) / 2, 1.5, 0.05, 0.45, { emissive: true });
  }

  // Structural columns in the Lobby / Lounge area
  for (const cx of [X.J, X.L]) {
    for (const cz of [Z.guard, Z.midFront]) {
      box(C.column, cx, FLOOR_Y + WALL_H / 2, cz, 0.38, WALL_H, 0.38);
      obstacle(cx, cz, 0.38, 0.38);
    }
  }
  // Wide white structural pillars flanking the Main Central Staircase (matching ground floor photo)
  for (const side of [-1, 1]) {
    const px = side * 2.18;
    const pz = -9.65;
    box(C.whitePlaster, px, FLOOR_Y + WALL_H / 2, pz, 0.72, WALL_H, 0.72);
    obstacle(px, pz, 0.72, 0.72);
  }

  // =========================================================================
  // 2. CLASSROOMS (14 total: 8 North + 6 South)
  // =========================================================================
  function furnishClassroom(x1, x2, z1, z2, number, isNorth) {
    const room = rooms.get(`rm-${number}`);
    const label = room?.name || `Classroom ${number}`;
    const cx = (x1 + x2) / 2;
    const minZ = Math.min(z1, z2);
    const maxZ = Math.max(z1, z2);
    const width = x2 - x1;

    // Ceiling light strips (2 rows)
    for (const lz of [minZ + 2.8, maxZ - 2.8]) {
      for (const lx of [cx - 2.1, cx + 2.1]) {
        box(C.lightPanel, lx, CEIL_Y, lz, 1.6, 0.05, 0.4, { emissive: true });
      }
    }

    if (isNorth) {
      roomSign(label, cx, 2.68, Z.corrN + 0.12, 0, 1.85, 0.34);
    } else {
      roomSign(label, cx, 2.68, Z.corrS - 0.12, Math.PI, 1.85, 0.34);
    }

    if (room?.roomLayout && room.roomLayout !== 'classroom') {
      furnishRoomLayout(room.roomLayout, box, obstacle, cx, FLOOR_Y, (minZ + maxZ) / 2, width);
      return;
    }

    // Chalkboard mounted on the left (west) interior wall of each classroom
    const boardX = x1 + 0.14;
    const boardZ = (minZ + maxZ) / 2;
    box(C.boardFrame, boardX, 1.75, boardZ, 0.06, 1.38, 4.3);
    box(C.board, boardX + 0.025, 1.75, boardZ, 0.04, 1.24, 4.12);
    // Chalk tray
    box(C.boardFrame, boardX + 0.07, 1.07, boardZ, 0.12, 0.05, 4.2);

    // Teacher's desk & chair near the board (leaving doorway clearances along corridor wall)
    const tdX = x1 + 1.45;
    const tdZ = isNorth ? minZ + 2.4 : maxZ - 2.4;
    box(C.wood, tdX, 0.74, tdZ, 0.72, 0.07, 1.45);
    box(C.woodDark, tdX - 0.3, 0.37, tdZ - 0.65, 0.07, 0.74, 0.07);
    box(C.woodDark, tdX + 0.3, 0.37, tdZ - 0.65, 0.07, 0.74, 0.07);
    box(C.woodDark, tdX - 0.3, 0.37, tdZ + 0.65, 0.07, 0.74, 0.07);
    box(C.woodDark, tdX + 0.3, 0.37, tdZ + 0.65, 0.07, 0.74, 0.07);
    box(C.wood, tdX + 0.32, 0.44, tdZ, 0.05, 0.56, 1.35);
    obstacle(tdX, tdZ, 0.75, 1.45);

    // Student desk-chair rows (4 columns x 2 blocks = 32-40 seats visual feel,
    // with wide walkable aisles around doors and down the center)
    const startX = x1 + 3.0;
    const colCount = width > 8.7 ? 4 : 3;
    const colStep = 1.45;
    const blockZs = [minZ + 2.1, minZ + 3.15, maxZ - 3.15, maxZ - 2.1];

    for (let c = 0; c < colCount; c++) {
      const dx = startX + c * colStep;
      for (const dz of blockZs) {
        // Desk top + legs
        box(C.deskTop, dx, 0.71, dz, 0.52, 0.05, 0.76);
        box(C.metal, dx - 0.22, 0.35, dz - 0.33, 0.04, 0.7, 0.04);
        box(C.metal, dx + 0.22, 0.35, dz - 0.33, 0.04, 0.7, 0.04);
        box(C.metal, dx - 0.22, 0.35, dz + 0.33, 0.04, 0.7, 0.04);
        box(C.metal, dx + 0.22, 0.35, dz + 0.33, 0.04, 0.7, 0.04);
        // Chair behind desk (facing west toward board)
        const chX = dx + 0.44;
        box(C.chairSeat, chX, 0.43, dz, 0.36, 0.05, 0.4);
        box(C.chairSeat, chX + 0.16, 0.68, dz, 0.05, 0.45, 0.38);
        box(C.metal, chX - 0.14, 0.21, dz - 0.16, 0.035, 0.42, 0.035);
        box(C.metal, chX + 0.14, 0.21, dz - 0.16, 0.035, 0.42, 0.035);
        box(C.metal, chX - 0.14, 0.21, dz + 0.16, 0.035, 0.42, 0.035);
        box(C.metal, chX + 0.14, 0.21, dz + 0.16, 0.035, 0.42, 0.035);
      }
    }

    // Two compact collision zones for the two student seating blocks (leaves center + perimeter aisles open)
    const blockW = (colCount - 1) * colStep + 0.9;
    const blockCenterX = startX + ((colCount - 1) * colStep) / 2 + 0.12;
    obstacle(blockCenterX, minZ + 2.62, blockW, 1.85);
    obstacle(blockCenterX, maxZ - 2.62, blockW, 1.85);


  }

  // North Classrooms (Row 5 to Row 8): A-C, C-E, E-G, G-I, M-O, O-Q, Q-S, S-U
  const northRooms = [
    [X.A, X.C, 101],
    [X.C, X.E, 102],
    [X.E, X.G, 103],
    [X.G, X.I, 104],
    [X.M, X.O, 105],
    [X.O, X.Q, 106],
    [X.Q, X.S, 107],
    [X.S, X.U, 108],
  ];

  // Build north corridor wall with 2 doors per classroom
  const northWestDoors = [];
  const northEastDoors = [];
  for (const [x1, x2, number] of northRooms) {
    const d1 = x1 + 1.35;
    const d2 = x2 - 1.35;
    if (x2 <= X.I + 0.01) northWestDoors.push(d1, d2);
    else northEastDoors.push(d1, d2);
    furnishClassroom(x1, x2, Z.back, Z.corrN, number, true);
  }
  wallX(X.A, X.I, Z.corrN, northWestDoors);
  wallX(X.M, X.U, Z.corrN, northEastDoors);

  // North classroom divider walls (C, E, G, I, M, O, Q, S)
  for (const gx of [X.C, X.E, X.G, X.I, X.M, X.O, X.Q, X.S]) {
    wallZ(gx, Z.back, Z.corrN);
  }

  // South Classrooms (Row 2 to Row 4): C-E, E-G, G-I, M-O, O-Q, Q-S
  const southRooms = [
    [X.C, X.E, 109],
    [X.E, X.G, 110],
    [X.G, X.I, 111],
    [X.M, X.O, 112],
    [X.O, X.Q, 113],
    [X.Q, X.S, 114],
  ];

  const southWestDoors = [];
  const southEastDoors = [];
  for (const [x1, x2, number] of southRooms) {
    const d1 = x1 + 1.35;
    const d2 = x2 - 1.35;
    if (x2 <= X.I + 0.01) southWestDoors.push(d1, d2);
    else southEastDoors.push(d1, d2);
    furnishClassroom(x1, x2, Z.corrS, Z.front, number, false);
  }
  wallX(X.C, X.I, Z.corrS, southWestDoors);
  wallX(X.M, X.S, Z.corrS, southEastDoors);

  // South classroom divider walls (C, E, G, I, M, O, Q, S)
  for (const gx of [X.C, X.E, X.G, X.I, X.M, X.O, X.Q, X.S]) {
    wallZ(gx, Z.corrS, Z.front);
  }

  // =========================================================================
  // 3. CENTRAL CORE: LOBBY, LOUNGES, GUARD AREAS, MAIN STAIRS, EMPLOYEE'S AREA, OFFICES
  // =========================================================================

  // Lobby ceiling lights
  for (const lx of [-3.6, 0, 3.6]) {
    for (const lz of [-2.5, -6.5]) {
      box(C.lightPanel, lx, CEIL_Y, lz, 1.6, 0.05, 0.6, { emissive: true });
    }
  }

  // Signs in Lobby / Lounge / Core
  roomSign('MAIN LOBBY', 0, 3.28, Z.corrS + 0.14, 0, 2.1, 0.34);
  roomSign('LOUNGE AREA', X.I + 0.12, 2.65, -6.2, Math.PI / 2, 1.9, 0.34);
  roomSign('LOUNGE AREA', X.M - 0.12, 2.65, -6.2, -Math.PI / 2, 1.9, 0.34);
  roomSign('GUARD AREA', -3.75, 2.45, Z.guard + 0.14, 0, 1.5, 0.3);
  roomSign('GUARD AREA', 3.75, 2.45, Z.guard + 0.14, 0, 1.5, 0.3);

  // Guard Areas (flanking the front lobby entrance, Row 2 to Row 2')
  for (const side of [-1, 1]) {
    const gx = side * 3.75;
    // Low partition wall with glass window separating Guard Area from Lounge
    box(C.wall, gx, FLOOR_Y + 0.55, Z.guard, 2.7, 1.1, WALL_T);
    box(C.glass, gx, FLOOR_Y + 1.65, Z.guard, 2.5, 1.1, 0.05, { opacity: 0.45, roughness: 0.2 });
    obstacle(gx, Z.guard, 2.7, WALL_T);
    // Guard counter desk facing the Lobby entrance
    const deskX = side * 2.95;
    const deskZ = -1.65;
    box(C.guardDesk, deskX, 0.55, deskZ, 0.7, 1.02, 1.65);
    box(C.deskTop, deskX, 1.08, deskZ, 0.82, 0.07, 1.75);
    obstacle(deskX, deskZ, 0.82, 1.75);
  }

  // Lounge Areas (West: I-J, East: L-M, between Guard Area and Corridor)
  for (const side of [-1, 1]) {
    const wallXPos = side * 4.65;
    const sofaZ = -6.2;
    // Modern 3-seater lounge sofa against the side wall
    box(C.sofa, wallXPos, 0.25, sofaZ, 0.82, 0.42, 2.7);
    box(C.sofaCushion, wallXPos + side * 0.28, 0.62, sofaZ, 0.24, 0.5, 2.7);
    box(C.sofa, wallXPos, 0.45, sofaZ - 1.32, 0.82, 0.42, 0.18);
    box(C.sofa, wallXPos, 0.45, sofaZ + 1.32, 0.82, 0.42, 0.18);
    obstacle(wallXPos, sofaZ, 0.88, 2.8);

    // Coffee table in front of sofa
    const tableX = side * 3.45;
    box(C.wood, tableX, 0.42, sofaZ, 0.65, 0.06, 1.5);
    box(C.metal, tableX - 0.26, 0.21, sofaZ - 0.64, 0.05, 0.42, 0.05);
    box(C.metal, tableX + 0.26, 0.21, sofaZ - 0.64, 0.05, 0.42, 0.05);
    box(C.metal, tableX - 0.26, 0.21, sofaZ + 0.64, 0.05, 0.42, 0.05);
    box(C.metal, tableX + 0.26, 0.21, sofaZ + 0.64, 0.05, 0.42, 0.05);
    obstacle(tableX, sofaZ, 0.68, 1.55);

    // Potted indoor plants flanking the lounge
    for (const pz of [-4.0, -8.5]) {
      const px = side * 4.6;
      cyl(C.plantPot, px, 0.28, pz, 0.24, 0.52);
      cyl(C.plantLeaf, px, 0.82, pz, 0.34, 0.68);
      obstacle(px, pz, 0.5, 0.5);
    }
  }

  // Main Central Staircase (walkable switchback climbing 1F -> 2F, concrete steps on right)
  // Entry open on the Lobby side (z = -9.95); side & back rails keep you inside.
  addWalkableStairGeometry(box, C, STAIRWELLS[0], FLOOR_Y, storeyHeight);
  for (const side of [-1, 1]) {
    obstacle(side * (STAIRWELLS[0].width / 2), (STAIRWELLS[0].zEntry + STAIRWELLS[0].zLanding) / 2, 0.14, Math.abs(STAIRWELLS[0].zLanding - STAIRWELLS[0].zEntry));
  }
  obstacle(0, STAIRWELLS[0].zLanding, STAIRWELLS[0].width, 0.14);

  // --- Ground Floor Lobby Landmarks (matching real lobby photo) ---
  function addCanvasPanel(w, h, x, y, z, rotY, drawFn, cw = 512, ch = 512) {
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    drawFn(canvas.getContext('2d'), cw, ch);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex })
    );
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    signGroup.add(mesh);
  }

  // 1. Information Desk tucked neatly under the left upper stair flight
  const infoX = -0.98, infoZ = -9.68;
  box(C.infoDesk, infoX, FLOOR_Y + 0.48, infoZ, 1.65, 0.96, 0.62);
  box(C.whitePlaster, infoX, FLOOR_Y + 0.98, infoZ, 1.7, 0.06, 0.66);
  // White tent sign "INFORMATION DESK" on top of counter
  box(C.whitePlaster, infoX + 0.18, FLOOR_Y + 1.12, infoZ + 0.12, 0.28, 0.22, 0.12);
  addCanvasPanel(0.26, 0.19, infoX + 0.18, FLOOR_Y + 1.12, infoZ + 0.19, 0, (ctx, w, h) => {
    ctx.fillStyle = '#f8f8f5';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#222';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('INFORMATION', w / 2, h * 0.44);
    ctx.fillText('DESK', w / 2, h * 0.72);
  }, 256, 192);
  obstacle(infoX, infoZ, 1.7, 0.68);

  // Blue 5-gallon water dispenser jugs stored under the stairs behind the info desk
  for (let i = 0; i < 4; i++) {
    cyl(C.waterJug, -0.35 - (i % 2) * 0.34, FLOOR_Y + 0.25, -11.0 - Math.floor(i / 2) * 0.36, 0.14, 0.48);
    cyl(C.whitePlaster, -0.35 - (i % 2) * 0.34, FLOOR_Y + 0.52, -11.0 - Math.floor(i / 2) * 0.36, 0.05, 0.07);
  }

  // 2. Lime-green Self-Service Kiosk on the left of the Information Desk
  const kX = -2.65, kZ = -9.38;
  box(C.kioskGreen, kX, FLOOR_Y + 0.58, kZ, 0.54, 1.16, 0.44);
  box(C.kioskGreen, kX, FLOOR_Y + 1.24, kZ - 0.04, 0.54, 0.36, 0.36);
  box(C.robotDark, kX, FLOOR_Y + 1.05, kZ + 0.22, 0.34, 0.22, 0.04); // touchscreen
  box(C.robotDark, kX, FLOOR_Y + 0.72, kZ + 0.24, 0.18, 0.16, 0.08); // scanner/dispenser
  obstacle(kX, kZ, 0.62, 0.52);

  // Wall-mounted Campus TV Screen on the left white pillar
  box(C.robotDark, -2.28, FLOOR_Y + 2.22, -9.27, 1.14, 0.68, 0.05);
  addCanvasPanel(1.06, 0.6, -2.28, FLOOR_Y + 2.22, -9.24, 0, (ctx, w, h) => {
    ctx.fillStyle = '#eef3f0';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1b6d46';
    ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('BCC CAMPUS PORTAL', 18, 30);
    ctx.fillStyle = '#2c3438';
    ctx.fillRect(18, 64, 290, 180);
    ctx.fillStyle = '#d5e0da';
    ctx.fillRect(322, 64, 172, 180);
    ctx.fillStyle = '#4b5c54';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Announcements', 336, 94);
  }, 512, 288);

  // 3. Framed Portrait Poster on the right white pillar (Hon. Julian V. Resuello)
  box(C.robotDark, 2.18, FLOOR_Y + 2.24, -9.27, 0.94, 1.16, 0.05);
  addCanvasPanel(0.86, 1.08, 2.18, FLOOR_Y + 2.24, -9.24, 0, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#c8d99a');
    grad.addColorStop(0.65, '#86a35e');
    grad.addColorStop(1, '#5d6b47');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // City seal badge top-right
    ctx.fillStyle = '#1e5c38';
    ctx.beginPath();
    ctx.arc(w - 76, 128, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8d27d';
    ctx.lineWidth = 5;
    ctx.stroke();
    // Stylized portrait silhouette
    ctx.fillStyle = '#5c3c2e';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.66, 118, 125, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#d8a07a';
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.42, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2d231e';
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.38, 60, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
    // Top header text
    ctx.fillStyle = '#182414';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText("Chief Architect of San Carlos City's", w / 2, 42);
    ctx.fillText('Economic Growth and Development', w / 2, 68);
    // Bottom nameplate
    ctx.fillStyle = '#fff5b8';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('HON. JULIAN V. RESUELLO', w / 2, h - 78);
    ctx.fillStyle = '#f4f7ec';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Former Mayor of San Carlos City, Pangasinan', w / 2, h - 46);
    ctx.fillText('(1998-2001, 2001-2004 and 2004-2007)', w / 2, h - 22);
  }, 440, 560);

  // 4. SSC Robot Suggestion Box ("HI! I'M CODE 455 / FEED ME / PROJECT BY: SSC")
  const rX = 2.18, rZ = -8.98;
  // Legs
  box(C.robotMetal, rX - 0.16, FLOOR_Y + 0.25, rZ, 0.14, 0.5, 0.18);
  box(C.robotMetal, rX + 0.16, FLOOR_Y + 0.25, rZ, 0.14, 0.5, 0.18);
  // Torso box
  box(C.robotMetal, rX, FLOOR_Y + 0.84, rZ, 0.72, 0.68, 0.34);
  // Neck & Head
  box(C.robotDark, rX, FLOOR_Y + 1.22, rZ, 0.18, 0.08, 0.18);
  box(C.robotMetal, rX, FLOOR_Y + 1.42, rZ, 0.48, 0.34, 0.28);
  // Robot eyes & nose
  cyl(C.robotDark, rX - 0.11, FLOOR_Y + 1.45, rZ + 0.145, 0.055, 0.02);
  box(C.robotDark, rX + 0.11, FLOOR_Y + 1.45, rZ + 0.145, 0.1, 0.1, 0.02);
  box(C.robotDark, rX, FLOOR_Y + 1.36, rZ + 0.145, 0.07, 0.07, 0.02);
  // Front graphic panel on robot chest
  addCanvasPanel(0.68, 0.64, rX, FLOOR_Y + 0.84, rZ + 0.175, 0, (ctx, w, h) => {
    ctx.fillStyle = '#aeb4ba';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#1b2024';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText("HI! I'M CODE 455", w / 2, 54);
    ctx.fillStyle = '#23282e';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('FEED ME', w / 2, 126);
    ctx.fillStyle = '#1c242b';
    ctx.fillRect(72, 152, w - 144, 156);
    ctx.fillStyle = '#e8eef2';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('SUGGESTION BOX', w / 2, 224);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Drop your ideas here!', w / 2, 256);
    ctx.fillStyle = '#1c242b';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('PROJECT BY: SSC', w / 2, h - 26);
  }, 420, 400);
  obstacle(rX, rZ, 0.76, 0.42);

  // Decorative rear stairwell helper (between Office Room 1 & Office Room 2)
  function buildRearStaircase(cx, zStart, zEnd, width) {
    const depth = Math.abs(zEnd - zStart);
    const minZ = Math.min(zStart, zEnd);
    const stepsPerFlight = 10;
    const stepH = CEIL_Y / (stepsPerFlight * 2);
    const flightW = width / 2 - 0.08;
    const runD = depth - 0.9;
    const stepD = runD / stepsPerFlight;
    for (let i = 0; i < stepsPerFlight; i++) {
      const h = (i + 1) * stepH;
      box(C.stair, cx - width / 4, FLOOR_Y + h / 2, minZ + depth - (i + 0.5) * stepD, flightW, h, stepD + 0.02);
    }
    box(C.stair, cx, FLOOR_Y + CEIL_Y / 2 - 0.1, minZ + 0.45, width, 0.2, 0.9);
    for (let i = 0; i < stepsPerFlight; i++) {
      const h = CEIL_Y / 2 + (i + 1) * stepH;
      box(C.stair, cx + width / 4, FLOOR_Y + h - stepH / 2, minZ + 0.9 + (i + 0.5) * stepD, flightW, stepH * 1.4, stepD + 0.02);
    }
    obstacle(cx, minZ + depth / 2, width, depth);
  }

  // Employee's Area (I to M, Z.corrN to Z.empN)
  // South wall facing corridor has 2 doors near I-J and L-M
  wallX(X.I, X.M, Z.corrN, [-3.75, 3.75]);
  roomSign("EMPLOYEE'S AREA", 0, 2.7, Z.corrN + 0.12, 0, 2.3, 0.36);

  // Employee's Area ceiling lights & staff workstations
  for (const lx of [-2.4, 2.4]) {
    box(C.lightPanel, lx, CEIL_Y, (Z.corrN + Z.empN) / 2, 1.6, 0.05, 0.45, { emissive: true });
  }
  for (const wx of [-2.2, 0, 2.2]) {
    const wz = -15.35;
    box(C.deskTop, wx, 0.75, wz, 1.35, 0.06, 0.72);
    box(C.metal, wx - 0.6, 0.37, wz - 0.3, 0.05, 0.74, 0.05);
    box(C.metal, wx + 0.6, 0.37, wz - 0.3, 0.05, 0.74, 0.05);
    box(C.metal, wx - 0.6, 0.37, wz + 0.3, 0.05, 0.74, 0.05);
    box(C.metal, wx + 0.6, 0.37, wz + 0.3, 0.05, 0.74, 0.05);
    // Monitor on desk
    box(C.metal, wx, 1.02, wz - 0.2, 0.52, 0.32, 0.04);
    box(C.metal, wx, 0.82, wz - 0.2, 0.1, 0.14, 0.1);
    // Office chair
    box(C.chairSeat, wx, 0.45, wz + 0.52, 0.44, 0.06, 0.44);
    box(C.chairSeat, wx, 0.75, wz + 0.72, 0.42, 0.52, 0.06);
    cyl(C.metal, wx, 0.22, wz + 0.52, 0.04, 0.42);
  }
  obstacle(0, -15.35, 5.7, 1.25);

  // Wall between Employee's Area and Office Room 1 / Rear Stairwell / Office Room 2
  wallX(X.I, X.M, Z.empN, [-3.65, 3.65]);
  roomSign('OFFICE ROOM 1', -3.65, 2.65, Z.empN + 0.12, 0, 1.75, 0.32);
  roomSign('OFFICE ROOM 2', 3.65, 2.65, Z.empN + 0.12, 0, 1.75, 0.32);

  // Rear Stairwell enclosure (between Office Room 1 and Office Room 2, J to L)
  wallZ(-1.85, Z.back, Z.empN);
  wallZ(1.85, Z.back, Z.empN);
  buildRearStaircase(0, Z.empN - 0.3, Z.back + 0.3, 3.3);

  // Furnish Office Room 1 (West) & Office Room 2 (East)
  for (const side of [-1, 1]) {
    const ox = side * 3.55;
    box(C.lightPanel, ox, CEIL_Y, -20.2, 1.4, 0.05, 0.45, { emissive: true });
    // Executive desk
    box(C.wood, ox, 0.75, -21.2, 1.8, 0.08, 0.85);
    box(C.woodDark, ox - 0.72, 0.37, -21.2, 0.32, 0.72, 0.78);
    box(C.woodDark, ox + 0.72, 0.37, -21.2, 0.32, 0.72, 0.78);
    obstacle(ox, -21.2, 1.85, 0.9);
    // Bookshelf against outer wall
    const shelfX = side * 4.88;
    box(C.woodDark, shelfX, 1.15, -19.5, 0.38, 2.2, 1.8);
    obstacle(shelfX, -19.5, 0.42, 1.85);
  }

  // =========================================================================
  // 4. WEST WING END (A-C, South): WEST STAIRWELL & WEST RESTROOMS
  // =========================================================================
  // Corridor wall for B-C (West Stairwell A-B stays wide open to corridor)
  wallX(X.B, X.C, Z.corrS, [-34.5], 1.7);
  roomSign('WEST STAIRS', -38.8, 2.68, Z.corrS - 0.12, Math.PI, 1.7, 0.34);
  roomSign('RESTROOMS', -34.5, 2.68, Z.corrS - 0.12, Math.PI, 1.7, 0.34);

  // Partition between West Stairwell (A-B, Z.midFront to Z.corrS) and Restrooms
  wallZ(X.B, Z.corrS, Z.midFront);
  wallX(X.A, X.B, Z.midFront);
  addWalkableStairGeometry(box, C, STAIRWELLS[1], FLOOR_Y, storeyHeight);

  // West Restroom stalls & sinks (A-C south half, and B-C corridor access)
  for (const lz of [-2.8, -7.2]) {
    box(C.lightPanel, -34.5, CEIL_Y, lz, 1.4, 0.05, 0.4, { emissive: true });
  }
  // Restroom stalls along the front wall (Z.front)
  for (let i = 0; i < 4; i++) {
    const sx = X.A + 0.9 + i * 1.45;
    box(C.stall, sx + 0.72, 1.05, Z.front - 0.95, 0.06, 2.05, 1.8);
    box(C.porcelain, sx, 0.32, Z.front - 0.55, 0.38, 0.42, 0.56);
    box(C.porcelain, sx, 0.68, Z.front - 0.32, 0.4, 0.42, 0.2);
  }
  obstacle((X.A + X.B) / 2 + 1.0, Z.front - 0.95, 6.0, 1.9);
  // Sink counter along east wall of West Restrooms (X.C)
  box(C.porcelain, X.C - 0.42, 0.82, -5.8, 0.62, 0.14, 3.2);
  box(C.wallTrim, X.C - 0.42, 0.4, -5.8, 0.56, 0.76, 3.1);
  obstacle(X.C - 0.42, -5.8, 0.68, 3.25);

  // =========================================================================
  // 5. EAST WING END (S-U, South): ELEC. ROOM, EAST STAIRWELL & EAST RESTROOMS
  // =========================================================================
  wallX(X.S, X.T, Z.corrS, [34.5], 1.7);
  roomSign('ELEC. / RESTROOMS', 34.5, 2.68, Z.corrS - 0.12, Math.PI, 2.1, 0.34);
  roomSign('EAST STAIRS', 38.8, 2.68, Z.corrS - 0.12, Math.PI, 1.7, 0.34);

  // Partition between East Stairwell (T-U, Z.midFront to Z.corrS) and Elec/Restrooms
  wallZ(X.T, Z.corrS, Z.midFront);
  wallX(X.T, X.U, Z.midFront);
  addWalkableStairGeometry(box, C, STAIRWELLS[2], FLOOR_Y, storeyHeight);

  // Electrical Room cabinets along X.S (west wall of S-T)
  for (let i = 0; i < 3; i++) {
    const ez = -6.2 - i * 1.1;
    box(C.elecPanel, X.S + 0.38, 1.1, ez, 0.45, 2.0, 0.85);
  }
  obstacle(X.S + 0.38, -7.3, 0.55, 3.2);

  // East Restrooms (S-U, south half Z.front to Z.midFront)
  for (const lz of [-2.8, -7.2]) {
    box(C.lightPanel, 34.5, CEIL_Y, lz, 1.4, 0.05, 0.4, { emissive: true });
  }
  for (let i = 0; i < 4; i++) {
    const sx = X.U - 0.9 - i * 1.45;
    box(C.stall, sx - 0.72, 1.05, Z.front - 0.95, 0.06, 2.05, 1.8);
    box(C.porcelain, sx, 0.32, Z.front - 0.55, 0.38, 0.42, 0.56);
    box(C.porcelain, sx, 0.68, Z.front - 0.32, 0.4, 0.42, 0.2);
  }
  obstacle((X.T + X.U) / 2 - 1.0, Z.front - 0.95, 6.0, 1.9);

  // Sink counter along X.S south
  box(C.porcelain, X.S + 0.42, 0.82, -3.2, 0.62, 0.14, 2.8);
  box(C.wallTrim, X.S + 0.42, 0.4, -3.2, 0.56, 0.76, 2.7);
  obstacle(X.S + 0.42, -3.2, 0.68, 2.85);

  // =========================================================================
  // 6. MERGE BATCHED GEOMETRY INTO SCENE
  // =========================================================================
  const interiorGroup = new T.Group();
  interiorGroup.name = 'FirstFloorInterior';
  for (const [key, geos] of batches) {
    const merged = mergeGeometries(geos.map(g => (g.index ? g.toNonIndexed() : g)));
    const mesh = new T.Mesh(merged, materials.get(key));
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    interiorGroup.add(mesh);
    geos.forEach(g => g.dispose());
  }
  batches.clear();
  cube.dispose();
  cylinder.dispose();
  scene.add(interiorGroup);

  return interiorGroup;
}
