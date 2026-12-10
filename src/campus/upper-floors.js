import { furnishRoomLayout } from '../rooms/room-furniture.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STAIRWELLS, addWalkableStairGeometry } from '../shared/stairs.js';

// Builds Floors 2, 3, and 4 matching the upper-floor plan (Grids A-U, Rows 2-8):
// - North: 8 classrooms + central Computer Room (I-M)
// - Center: full-length corridor + walkable Main Central Staircase
// - South: West Stairs / Elec / Storage / Restrooms, 6 classrooms,
//          Upper Lobby, Vice Pres. Office, Employee's Area, Pres. Office,
//          East Elec / Storage / Restrooms / East Stairs
export function buildUpperFloors(scene, registerFloorObstacle, storeyHeight, rooms = new Map()) {
  const floorGroups = [];

  for (let floorNum = 2; floorNum <= 4; floorNum++) {
    const levelIndex = floorNum - 1; // 1, 2, 3
    const baseY = levelIndex * storeyHeight;
    const obstacle = (x, z, w, d) => registerFloorObstacle(levelIndex, x, z, w, d);
    floorGroups.push(buildUpperFloor(scene, obstacle, floorNum, baseY, storeyHeight, rooms));
  }

  return floorGroups;
}

function buildUpperFloor(scene, obstacle, floorNum, baseY, storeyHeight, rooms) {
  const cube = new T.BoxGeometry();
  const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 10);
  const batches = new Map();
  const materials = new Map();

  const FLOOR_Y = baseY + 0.08;
  const WALL_H = 3.4;
  const CEIL_Y = FLOOR_Y + WALL_H - 0.03;
  const WALL_T = 0.18;
  const DOOR_H = 2.25;
  const DOOR_W = 1.6;

  const C = {
    wall: 0xf4eee0,
    wallTrim: 0xd9cdb4,
    corridorFloor: 0xe6decb,
    lobbyFloor: 0xded3bc,
    lobbyAccent: 0xcab894,
    classroomFloor: 0xdccbb0,
    computerFloor: 0xcfd6dc,
    officeFloor: 0xd5ccb8,
    restroomFloor: 0xcfdad8,
    wood: 0x9b6b43,
    woodDark: 0x6b472b,
    deskTop: 0xc99c68,
    labTable: 0xe4e7ea,
    metal: 0x454f52,
    screen: 0x253844,
    board: 0x264b3b,
    whiteboard: 0xf6f8fa,
    boardFrame: 0x8b623f,
    sofa: 0x3b5f5c,
    sofaCushion: 0x4c7772,
    chairSeat: 0x496873,
    stair: 0xd1c7b2,
    stairRail: 0x525a5d,
    porcelain: 0xf7f7f5,
    stall: 0x7e9496,
    plantPot: 0xa66144,
    plantLeaf: 0x4f7c58,
    elecPanel: 0x697478,
    storageRack: 0x7a6a58,
    lightPanel: 0xfffaf0,
    column: 0xeae1cd,
  };

  function getMaterial(color, opts = {}) {
    const key = `${color}_${opts.emissive ? 1 : 0}_${opts.roughness ?? 0.88}`;
    if (!materials.has(key)) {
      const params = { color, roughness: opts.roughness ?? 0.88 };
      if (opts.emissive) {
        params.emissive = new T.Color(color);
        params.emissiveIntensity = 0.75;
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
      const tw = dRight - dLeft;
      const th = WALL_H - DOOR_H;
      if (tw > 0.05 && th > 0.05) {
        box(C.wall, (dLeft + dRight) / 2, FLOOR_Y + DOOR_H + th / 2, z, tw, th, WALL_T);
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

  const floorGroup = new T.Group();
  floorGroup.name = `Floor${floorNum}Interior`;
  scene.add(floorGroup);

  function roomSign(text, x, yOffset, z, rotY = 0, width = 1.75, height = 0.34) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 112;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#26383a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#d9be82';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
    ctx.fillStyle = '#f8f3e6';
    ctx.font = 'bold 38px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2, canvas.width - 42);

    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshBasicMaterial({ map: tex })
    );
    mesh.position.set(x, FLOOR_Y + yOffset, z);
    mesh.rotation.y = rotY;
    floorGroup.add(mesh);
  }

  // Grid Coordinates (matching Floor 1 A-U, Rows 2-8)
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
    front: -0.45,     // Row 2
    officeN: -4.8,    // North wall of Vice Pres / Employee's Area / Pres Office
    midFront: -5.2,   // Row 3 (restroom / stairwell split)
    corrS: -9.8,      // Row 4 (south corridor wall)
    corrN: -13.6,     // Row 5 (north corridor wall)
    back: -23.35,     // Row 8
  };

  // Solid front exterior wall collision for upper floors (no ground-level exit door)
  obstacle(0, -0.15, 82.5, 0.54);

  // =========================================================================
  // 1. FLOOR FINISHES (with cutouts for the 3 stairwell shafts) & CORRIDOR LIGHTS
  // =========================================================================
  // Corridor split left & right of Central Stairwell (-1.85 to +1.85)
  box(C.corridorFloor, (X.A - 1.85) / 2, FLOOR_Y - 0.015, (Z.corrS + Z.corrN) / 2, -1.85 - X.A, 0.03, Z.corrS - Z.corrN);
  box(C.corridorFloor, (1.85 + X.U) / 2, FLOOR_Y - 0.015, (Z.corrS + Z.corrN) / 2, X.U - 1.85, 0.03, Z.corrS - Z.corrN);
  box(C.lobbyFloor, 0, FLOOR_Y - 0.015, (Z.officeN + Z.corrS) / 2, X.M - X.I, 0.03, Z.officeN - Z.corrS);
  box(C.lobbyAccent, 0, FLOOR_Y - 0.008, (Z.officeN + Z.corrS) / 2, 3.4, 0.015, Z.officeN - Z.corrS - 0.6);
  box(C.officeFloor, 0, FLOOR_Y - 0.015, (Z.front + Z.officeN) / 2, X.M - X.I, 0.03, Z.front - Z.officeN);
  box(C.computerFloor, 0, FLOOR_Y - 0.015, (Z.corrN + Z.back) / 2, X.M - X.I, 0.03, Z.corrN - Z.back);

  // Classroom wing floors
  box(C.classroomFloor, (X.A + X.I) / 2, FLOOR_Y - 0.015, (Z.corrN + Z.back) / 2, X.I - X.A, 0.03, Z.corrN - Z.back);
  box(C.classroomFloor, (X.M + X.U) / 2, FLOOR_Y - 0.015, (Z.corrN + Z.back) / 2, X.U - X.M, 0.03, Z.corrN - Z.back);
  box(C.classroomFloor, (X.C + X.I) / 2, FLOOR_Y - 0.015, (Z.front + Z.corrS) / 2, X.I - X.C, 0.03, Z.front - Z.corrS);
  box(C.classroomFloor, (X.M + X.S) / 2, FLOOR_Y - 0.015, (Z.front + Z.corrS) / 2, X.S - X.M, 0.03, Z.front - Z.corrS);

  // Restroom & utility wing floors (leaving open shafts for West A-B and East T-U stairs)
  box(C.restroomFloor, (X.A + X.C) / 2, FLOOR_Y - 0.015, (Z.front + Z.midFront) / 2, X.C - X.A, 0.03, Z.front - Z.midFront);
  box(C.restroomFloor, (X.B + X.C) / 2, FLOOR_Y - 0.015, (Z.midFront + Z.corrS) / 2, X.C - X.B, 0.03, Z.midFront - Z.corrS);
  box(C.restroomFloor, (X.S + X.U) / 2, FLOOR_Y - 0.015, (Z.front + Z.midFront) / 2, X.U - X.S, 0.03, Z.front - Z.midFront);
  box(C.restroomFloor, (X.S + X.T) / 2, FLOOR_Y - 0.015, (Z.midFront + Z.corrS) / 2, X.T - X.S, 0.03, Z.midFront - Z.corrS);

  for (let lx = -38; lx <= 38; lx += 6.3) {
    box(C.lightPanel, lx, CEIL_Y, (Z.corrS + Z.corrN) / 2, 1.5, 0.05, 0.45, { emissive: true });
  }

  // =========================================================================
  // 2. CLASSROOMS (14 per floor: x01-x14)
  // =========================================================================
  function furnishClassroom(x1, x2, z1, z2, number, isNorth) {
    const room = rooms.get(`rm-${number}`);
    const label = room?.name || `Classroom ${number}`;
    const cx = (x1 + x2) / 2;
    const minZ = Math.min(z1, z2);
    const maxZ = Math.max(z1, z2);
    const width = x2 - x1;

    for (const lz of [minZ + 2.8, maxZ - 2.8]) {
      for (const lx of [cx - 2.1, cx + 2.1]) {
        box(C.lightPanel, lx, CEIL_Y, lz, 1.6, 0.05, 0.4, { emissive: true });
      }
    }

    if (isNorth) {
      roomSign(label, cx, 2.62, Z.corrN + 0.12, 0, 1.85, 0.34);
    } else {
      roomSign(label, cx, 2.62, Z.corrS - 0.12, Math.PI, 1.85, 0.34);
    }

    if (room?.roomLayout && room.roomLayout !== 'classroom') {
      furnishRoomLayout(room.roomLayout, box, obstacle, cx, FLOOR_Y, (minZ + maxZ) / 2, width);
      return;
    }

    const boardX = x1 + 0.14;
    const boardZ = (minZ + maxZ) / 2;
    box(C.boardFrame, boardX, FLOOR_Y + 1.71, boardZ, 0.06, 1.38, 4.3);
    box(C.board, boardX + 0.025, FLOOR_Y + 1.71, boardZ, 0.04, 1.24, 4.12);
    box(C.boardFrame, boardX + 0.07, FLOOR_Y + 1.03, boardZ, 0.12, 0.05, 4.2);

    const tdX = x1 + 1.45;
    const tdZ = isNorth ? minZ + 2.4 : maxZ - 2.4;
    box(C.wood, tdX, FLOOR_Y + 0.7, tdZ, 0.72, 0.07, 1.45);
    box(C.woodDark, tdX - 0.3, FLOOR_Y + 0.35, tdZ - 0.65, 0.07, 0.7, 0.07);
    box(C.woodDark, tdX + 0.3, FLOOR_Y + 0.35, tdZ - 0.65, 0.07, 0.7, 0.07);
    box(C.woodDark, tdX - 0.3, FLOOR_Y + 0.35, tdZ + 0.65, 0.07, 0.7, 0.07);
    box(C.woodDark, tdX + 0.3, FLOOR_Y + 0.35, tdZ + 0.65, 0.07, 0.7, 0.07);
    box(C.wood, tdX + 0.32, FLOOR_Y + 0.4, tdZ, 0.05, 0.56, 1.35);
    obstacle(tdX, tdZ, 0.75, 1.45);

    const startX = x1 + 3.0;
    const colCount = width > 8.7 ? 4 : 3;
    const colStep = 1.45;
    const blockZs = [minZ + 2.1, minZ + 3.15, maxZ - 3.15, maxZ - 2.1];

    for (let c = 0; c < colCount; c++) {
      const dx = startX + c * colStep;
      for (const dz of blockZs) {
        box(C.deskTop, dx, FLOOR_Y + 0.67, dz, 0.52, 0.05, 0.76);
        box(C.metal, dx - 0.22, FLOOR_Y + 0.33, dz - 0.33, 0.04, 0.66, 0.04);
        box(C.metal, dx + 0.22, FLOOR_Y + 0.33, dz - 0.33, 0.04, 0.66, 0.04);
        box(C.metal, dx - 0.22, FLOOR_Y + 0.33, dz + 0.33, 0.04, 0.66, 0.04);
        box(C.metal, dx + 0.22, FLOOR_Y + 0.33, dz + 0.33, 0.04, 0.66, 0.04);
        const chX = dx + 0.44;
        box(C.chairSeat, chX, FLOOR_Y + 0.39, dz, 0.36, 0.05, 0.4);
        box(C.chairSeat, chX + 0.16, FLOOR_Y + 0.64, dz, 0.05, 0.45, 0.38);
      }
    }

    const blockW = (colCount - 1) * colStep + 0.9;
    const blockCenterX = startX + ((colCount - 1) * colStep) / 2 + 0.12;
    obstacle(blockCenterX, minZ + 2.62, blockW, 1.85);
    obstacle(blockCenterX, maxZ - 2.62, blockW, 1.85);


  }

  const pfx = floorNum * 100;
  const northRooms = [
    [X.A, X.C, pfx + 1],
    [X.C, X.E, pfx + 2],
    [X.E, X.G, pfx + 3],
    [X.G, X.I, pfx + 4],
    [X.M, X.O, pfx + 5],
    [X.O, X.Q, pfx + 6],
    [X.Q, X.S, pfx + 7],
    [X.S, X.U, pfx + 8],
  ];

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
  for (const gx of [X.C, X.E, X.G, X.I, X.M, X.O, X.Q, X.S]) {
    wallZ(gx, Z.back, Z.corrN);
  }

  const southRooms = [
    [X.C, X.E, pfx + 9],
    [X.E, X.G, pfx + 10],
    [X.G, X.I, pfx + 11],
    [X.M, X.O, pfx + 12],
    [X.O, X.Q, pfx + 13],
    [X.Q, X.S, pfx + 14],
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
  for (const gx of [X.C, X.E, X.G, X.I, X.M, X.O, X.Q, X.S]) {
    wallZ(gx, Z.corrS, Z.front);
  }

  // =========================================================================
  // 3. CENTRAL CORE NORTH (I-M): COMPUTER ROOM
  // =========================================================================
  wallX(X.I, X.M, Z.corrN, [-3.75, 3.75]);
  roomSign(`${floorNum}F COMPUTER ROOM`, 0, 2.65, Z.corrN + 0.12, 0, 2.5, 0.36);

  for (const lx of [-2.4, 2.4]) {
    for (const lz of [-16.2, -20.5]) {
      box(C.lightPanel, lx, CEIL_Y, lz, 1.8, 0.05, 0.45, { emissive: true });
    }
  }

  // Large whiteboard on back wall (Z.back)
  box(C.boardFrame, 0, FLOOR_Y + 1.75, Z.back + 0.12, 4.8, 1.36, 0.06);
  box(C.whiteboard, 0, FLOOR_Y + 1.75, Z.back + 0.15, 4.62, 1.22, 0.04);

  // 3 rows of dual computer lab benches (left and right of center aisle)
  for (const side of [-1, 1]) {
    const bx = side * 2.75;
    for (const bz of [-16.0, -18.4, -20.8]) {
      box(C.labTable, bx, FLOOR_Y + 0.72, bz, 3.2, 0.06, 0.75);
      box(C.metal, bx - 1.45, FLOOR_Y + 0.36, bz, 0.06, 0.72, 0.68);
      box(C.metal, bx + 1.45, FLOOR_Y + 0.36, bz, 0.06, 0.72, 0.68);
      // 3 desktop workstations per bench
      for (const ox of [-1.05, 0, 1.05]) {
        const mx = bx + ox;
        box(C.screen, mx, FLOOR_Y + 1.02, bz - 0.16, 0.54, 0.34, 0.04);
        box(C.metal, mx, FLOOR_Y + 0.8, bz - 0.16, 0.09, 0.16, 0.09);
        box(C.metal, mx, FLOOR_Y + 0.76, bz + 0.12, 0.38, 0.02, 0.14);
        // Lab chair
        box(C.chairSeat, mx, FLOOR_Y + 0.44, bz + 0.55, 0.4, 0.06, 0.4);
        box(C.chairSeat, mx, FLOOR_Y + 0.72, bz + 0.72, 0.38, 0.46, 0.06);
      }
      obstacle(bx, bz + 0.1, 3.25, 1.15);
    }
  }

  // =========================================================================
  // 4. CENTRAL STAIRCASE & UPPER LOBBY + FRONT OFFICES (I-M, South)
  // =========================================================================
  // Main Central Staircase (walkable switchback on 2F & 3F; top arrival railing on 4F)
  const centralStair = STAIRWELLS[0];
  if (floorNum < 4) {
    addWalkableStairGeometry(box, C, centralStair, baseY, storeyHeight);
  } else {
    const midZ = (centralStair.zEntry + centralStair.zLanding) / 2;
    const totalD = Math.abs(centralStair.zLanding - centralStair.zEntry);
    for (const side of [-1, 1]) {
      box(C.stairRail, side * (centralStair.width / 2 - 0.04), FLOOR_Y + 0.55, midZ, 0.08, 1.1, totalD);
    }
    box(C.stairRail, 0, FLOOR_Y + 0.55, centralStair.zLanding + 0.04, centralStair.width, 1.1, 0.08);
    // Guard rail blocking only the open drop half of the 4F shaft; arrival side stays open
    box(C.stairRail, centralStair.width / 4, FLOOR_Y + 0.55, centralStair.zEntry, centralStair.width / 2, 1.1, 0.08);
  }
  for (const side of [-1, 1]) {
    obstacle(side * (centralStair.width / 2), (centralStair.zEntry + centralStair.zLanding) / 2, 0.14, Math.abs(centralStair.zLanding - centralStair.zEntry));
  }
  obstacle(0, centralStair.zLanding, centralStair.width, 0.14);

  // Upper Lobby lights, benches & signage
  for (const lx of [-2.8, 0, 2.8]) {
    box(C.lightPanel, lx, CEIL_Y, -7.3, 1.5, 0.05, 0.5, { emissive: true });
  }
  roomSign(`${floorNum}F LOBBY`, 0, 2.8, Z.corrS + 0.14, 0, 2.1, 0.38);

  for (const side of [-1, 1]) {
    const bx = side * 4.55;
    box(C.sofa, bx, FLOOR_Y + 0.25, -7.3, 0.72, 0.42, 2.2);
    box(C.sofaCushion, bx + side * 0.25, FLOOR_Y + 0.58, -7.3, 0.2, 0.44, 2.2);
    obstacle(bx, -7.3, 0.8, 2.25);

    const px = side * 4.65;
    cyl(C.plantPot, px, FLOOR_Y + 0.26, -5.5, 0.22, 0.5);
    cyl(C.plantLeaf, px, FLOOR_Y + 0.78, -5.5, 0.32, 0.62);
    obstacle(px, -5.5, 0.46, 0.46);
  }

  // Front Offices along Row 2 to Z.officeN:
  // Vice Pres. Office (I to -1.85), Employee's Area (-1.85 to +1.85), Pres. Office (+1.85 to M)
  wallX(X.I, X.M, Z.officeN, [-3.55, 0, 3.55]);
  wallZ(-1.85, Z.officeN, Z.front);
  wallZ(1.85, Z.officeN, Z.front);

  roomSign('VICE PRES. OFFICE', -3.55, 2.6, Z.officeN - 0.12, Math.PI, 1.9, 0.32);
  roomSign("EMPLOYEE'S AREA", 0, 2.6, Z.officeN - 0.12, Math.PI, 1.9, 0.32);
  roomSign('PRES. OFFICE', 3.55, 2.6, Z.officeN - 0.12, Math.PI, 1.75, 0.32);

  // Furnish Vice Pres. Office & Pres. Office
  for (const side of [-1, 1]) {
    const ox = side * 3.55;
    box(C.lightPanel, ox, CEIL_Y, -2.6, 1.4, 0.05, 0.45, { emissive: true });
    box(C.wood, ox, FLOOR_Y + 0.72, -2.1, 1.65, 0.08, 0.8);
    box(C.woodDark, ox - 0.65, FLOOR_Y + 0.35, -2.1, 0.3, 0.7, 0.74);
    box(C.woodDark, ox + 0.65, FLOOR_Y + 0.35, -2.1, 0.3, 0.7, 0.74);
    obstacle(ox, -2.1, 1.7, 0.85);
    // Bookshelf
    const sx = side * 4.88;
    box(C.woodDark, sx, FLOOR_Y + 1.1, -2.8, 0.36, 2.1, 1.5);
    obstacle(sx, -2.8, 0.4, 1.55);
  }

  // Furnish Employee's Area (center front)
  box(C.lightPanel, 0, CEIL_Y, -2.6, 1.5, 0.05, 0.45, { emissive: true });
  for (const wx of [-0.75, 0.75]) {
    box(C.deskTop, wx, FLOOR_Y + 0.72, -1.75, 1.15, 0.06, 0.68);
    box(C.metal, wx - 0.5, FLOOR_Y + 0.36, -1.75, 0.05, 0.72, 0.6);
    box(C.metal, wx + 0.5, FLOOR_Y + 0.36, -1.75, 0.05, 0.72, 0.6);
    box(C.screen, wx, FLOOR_Y + 0.98, -1.58, 0.48, 0.3, 0.04);
  }
  obstacle(0, -1.75, 2.5, 0.8);

  // =========================================================================
  // 5. WEST END (A-C, South): WEST STAIRS, ELEC. ROOM, STORAGE & RESTROOMS
  // =========================================================================
  wallX(X.B, X.C, Z.corrS, [-34.5], 1.7);
  roomSign('WEST STAIRS', -38.8, 2.62, Z.corrS - 0.12, Math.PI, 1.7, 0.34);
  roomSign('ELEC. / RESTROOMS', -34.5, 2.62, Z.corrS - 0.12, Math.PI, 2.1, 0.34);

  wallZ(X.B, Z.corrS, Z.midFront);
  wallX(X.A, X.B, Z.midFront);
  if (floorNum < 4) {
    addWalkableStairGeometry(box, C, STAIRWELLS[1], baseY, storeyHeight);
  } else {
    const ws = STAIRWELLS[1];
    box(C.stairRail, ws.cx - ws.width / 4, FLOOR_Y + 0.55, ws.zEntry, ws.width / 2, 1.1, 0.08);
  }

  // Elec Room + Storage along X.B (B-C north)
  for (let i = 0; i < 2; i++) {
    box(C.elecPanel, X.B + 0.36, FLOOR_Y + 1.05, -8.3 + i * 1.1, 0.42, 1.9, 0.8);
  }
  box(C.storageRack, X.B + 0.38, FLOOR_Y + 1.0, -5.9, 0.45, 1.9, 1.4);
  obstacle(X.B + 0.38, -7.2, 0.52, 3.4);

  // West Restrooms (A-C south)
  for (const lz of [-2.8, -7.2]) {
    box(C.lightPanel, -34.5, CEIL_Y, lz, 1.4, 0.05, 0.4, { emissive: true });
  }
  for (let i = 0; i < 4; i++) {
    const sx = X.A + 0.9 + i * 1.45;
    box(C.stall, sx + 0.72, FLOOR_Y + 1.02, Z.front - 0.95, 0.06, 2.0, 1.8);
    box(C.porcelain, sx, FLOOR_Y + 0.3, Z.front - 0.55, 0.38, 0.42, 0.56);
  }
  obstacle((X.A + X.B) / 2 + 1.0, Z.front - 0.95, 6.0, 1.9);
  box(C.porcelain, X.C - 0.42, FLOOR_Y + 0.78, -5.8, 0.62, 0.14, 3.0);
  box(C.wallTrim, X.C - 0.42, FLOOR_Y + 0.38, -5.8, 0.56, 0.74, 2.9);
  obstacle(X.C - 0.42, -5.8, 0.68, 3.05);

  // =========================================================================
  // 6. EAST END (S-U, South): ELEC. ROOM, STORAGE, RESTROOMS & EAST STAIRS
  // =========================================================================
  wallX(X.S, X.T, Z.corrS, [34.5], 1.7);
  roomSign('ELEC. / RESTROOMS', 34.5, 2.62, Z.corrS - 0.12, Math.PI, 2.1, 0.34);
  roomSign('EAST STAIRS', 38.8, 2.62, Z.corrS - 0.12, Math.PI, 1.7, 0.34);

  wallZ(X.T, Z.corrS, Z.midFront);
  wallX(X.T, X.U, Z.midFront);
  if (floorNum < 4) {
    addWalkableStairGeometry(box, C, STAIRWELLS[2], baseY, storeyHeight);
  } else {
    const es = STAIRWELLS[2];
    box(C.stairRail, es.cx - es.width / 4, FLOOR_Y + 0.55, es.zEntry, es.width / 2, 1.1, 0.08);
  }

  for (let i = 0; i < 2; i++) {
    box(C.elecPanel, X.S + 0.36, FLOOR_Y + 1.05, -8.3 + i * 1.1, 0.42, 1.9, 0.8);
  }
  box(C.storageRack, X.S + 0.38, FLOOR_Y + 1.0, -5.9, 0.45, 1.9, 1.4);
  obstacle(X.S + 0.38, -7.2, 0.52, 3.4);

  for (const lz of [-2.8, -7.2]) {
    box(C.lightPanel, 34.5, CEIL_Y, lz, 1.4, 0.05, 0.4, { emissive: true });
  }
  for (let i = 0; i < 4; i++) {
    const sx = X.U - 0.9 - i * 1.45;
    box(C.stall, sx - 0.72, FLOOR_Y + 1.02, Z.front - 0.95, 0.06, 2.0, 1.8);
    box(C.porcelain, sx, FLOOR_Y + 0.3, Z.front - 0.55, 0.38, 0.42, 0.56);
  }
  obstacle((X.T + X.U) / 2 - 1.0, Z.front - 0.95, 6.0, 1.9);
  box(C.porcelain, X.S + 0.42, FLOOR_Y + 0.78, -3.2, 0.62, 0.14, 2.8);
  box(C.wallTrim, X.S + 0.42, FLOOR_Y + 0.38, -3.2, 0.56, 0.74, 2.7);
  obstacle(X.S + 0.42, -3.2, 0.68, 2.85);

  // =========================================================================
  // 7. MERGE BATCHED GEOMETRY
  // =========================================================================
  for (const [key, geos] of batches) {
    const merged = mergeGeometries(geos.map(g => (g.index ? g.toNonIndexed() : g)));
    const mesh = new T.Mesh(merged, materials.get(key));
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    floorGroup.add(mesh);
    geos.forEach(g => g.dispose());
  }
  batches.clear();
  cube.dispose();
  cylinder.dispose();

  return floorGroup;
}
