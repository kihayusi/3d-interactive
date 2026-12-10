// Comprehensive directory of every modeled classroom, office, building, and facility
// across the BCC Ano Campus grounds and all 4 floors of the Main Academic Building.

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
  front: -0.45,
  corrS: -9.8,
  corrMid: -11.7,
  corrN: -13.6,
  empN: -17.0,
  back: -23.35,
};

const FLOOR_LABELS = ['Ground Floor (1F)', '2nd Floor (2F)', '3rd Floor (3F)', '4th Floor (4F)'];
const FLOOR_SHORT = ['1F', '2F', '3F', '4F'];

const SCHEDULE_ALIASES = {
  101: ['DEMO-101'],
  102: ['DEMO-102'],
  103: ['DEMO-103'],
};

function makeClassroom(floorIndex, num, x1, x2, isNorth, storeyHeight) {
  const floorNum = floorIndex + 1;
  const codeNum = floorNum * 100 + num;
  const cx = (x1 + x2) / 2;
  const wing = cx < 0 ? 'West Wing' : 'East Wing';
  const side = isNorth ? 'North' : 'South';
  const baseY = floorIndex * storeyHeight;

  // Walkable center aisle between the two seating blocks
  const roomZ = isNorth ? (Z.back + Z.corrN) / 2 : (Z.corrS + Z.front) / 2;
  // Doorway closest to the central corridor
  const doorX = cx < 0 ? x2 - 1.35 : x1 + 1.35;
  const doorZ = isNorth ? Z.corrN : Z.corrS;
  const entryZ = isNorth ? Z.corrN - 1.15 : Z.corrS + 1.15;

  return {
    id: `rm-${codeNum}`,
    roomLayout: 'classroom',
    code: `RM-${codeNum}`,
    shortCode: String(codeNum),
    name: `Classroom ${codeNum}`,
    category: 'classroom',
    building: 'Main Academic Building',
    floor: floorIndex,
    floorLabel: FLOOR_LABELS[floorIndex],
    floorShort: FLOOR_SHORT[floorIndex],
    wing: `${wing} · ${side}`,
    indoor: true,
    position: { x: cx, y: baseY, z: roomZ },
    entry: { x: doorX, y: baseY, z: entryZ },
    door: { x: doorX, z: doorZ },
    // Face into the classroom from the doorway
    lookYaw: isNorth ? 0 : Math.PI,
    aliases: [String(codeNum), `room ${codeNum}`, `cr ${codeNum}`, ...(SCHEDULE_ALIASES[codeNum] ?? [])],
    keywords: ['classroom', 'room', 'lecture', wing.toLowerCase(), side.toLowerCase(), FLOOR_SHORT[floorIndex].toLowerCase()],
  };
}

export function createCampusDirectory(storeyHeight = 3.625) {
  const items = [];

  // =========================================================================
  // 1. BUILDINGS & OUTDOOR FACILITIES
  // =========================================================================
  items.push(
    {
      id: 'bldg-main',
      code: 'BLDG-MAIN',
      shortCode: 'MAIN',
      name: 'Main Academic Building',
      category: 'building',
      building: 'BCC Ano Campus',
      floor: 0,
      floorLabel: 'Outdoor Grounds',
      floorShort: 'Grounds',
      wing: 'Central Campus',
      indoor: false,
      position: { x: 0, y: 0, z: 5.5 },
      entry: { x: 0, y: 0, z: 8.5 },
      lookYaw: 0,
      aliases: ['main building', 'academic building', 'bcc', 'school building', 'main'],
      keywords: ['building', 'campus', 'four-storey', 'facade', 'academic'],
    },
    {
      id: 'ent-main',
      code: 'ENT-01',
      shortCode: 'ENT',
      name: 'Main Entrance & Portico',
      category: 'facility',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: 'Outdoor Grounds',
      floorShort: 'Grounds',
      wing: 'Front Facade',
      indoor: false,
      position: { x: 0, y: 0, z: 4.8 },
      entry: { x: 0, y: 0, z: 6.2 },
      lookYaw: 0,
      aliases: ['front entrance', 'portico', 'entrance', 'steps', 'gate'],
      keywords: ['entrance', 'door', 'steps', 'welcome', 'banner', 'front'],
    },
    {
      id: 'ramp-west',
      code: 'RAMP-W',
      shortCode: 'RAMP-W',
      name: 'PWD Access Ramp (West)',
      category: 'facility',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: 'Outdoor Grounds',
      floorShort: 'Grounds',
      wing: 'Front West',
      indoor: false,
      position: { x: -18.8, y: 0, z: 4.5 },
      entry: { x: -19.2, y: 0, z: 6.4 },
      lookYaw: -0.4,
      aliases: ['west ramp', 'pwd ramp west', 'wheelchair ramp west'],
      keywords: ['accessible', 'accessibility', 'pwd', 'wheelchair', 'ramp', 'west'],
    },
    {
      id: 'ramp-east',
      code: 'RAMP-E',
      shortCode: 'RAMP-E',
      name: 'PWD Access Ramp (East)',
      category: 'facility',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: 'Outdoor Grounds',
      floorShort: 'Grounds',
      wing: 'Front East',
      indoor: false,
      position: { x: 18.8, y: 0, z: 4.5 },
      entry: { x: 19.2, y: 0, z: 6.4 },
      lookYaw: 0.4,
      aliases: ['east ramp', 'pwd ramp east', 'wheelchair ramp east'],
      keywords: ['accessible', 'accessibility', 'pwd', 'wheelchair', 'ramp', 'east'],
    },
    {
      id: 'court-bdm',
      code: 'COURT-BDM',
      shortCode: 'BDM',
      name: 'Badminton Court',
      category: 'facility',
      building: 'Campus Sports Grounds',
      floor: 0,
      floorLabel: 'Outdoor Grounds',
      floorShort: 'Grounds',
      wing: 'South Sports Area',
      indoor: false,
      position: { x: 0, y: 0, z: 40.5 },
      entry: { x: -4.5, y: 0, z: 34.4 },
      lookYaw: Math.PI,
      aliases: ['badminton', 'bdm court'],
      keywords: ['sports', 'court', 'badminton', 'gym', 'recreation', 'outdoor'],
    },
    {
      id: 'court-vbl',
      code: 'COURT-VBL',
      shortCode: 'VBL',
      name: 'Volleyball Court',
      category: 'facility',
      building: 'Campus Sports Grounds',
      floor: 0,
      floorLabel: 'Outdoor Grounds',
      floorShort: 'Grounds',
      wing: 'South Sports Area',
      indoor: false,
      position: { x: 0, y: 0, z: 54.0 },
      entry: { x: -4.5, y: 0, z: 47.4 },
      lookYaw: Math.PI,
      aliases: ['volleyball', 'vbl court'],
      keywords: ['sports', 'court', 'volleyball', 'gym', 'recreation', 'outdoor'],
    },
    {
      id: 'court-bkb',
      code: 'COURT-BKB',
      shortCode: 'BKB',
      name: 'Basketball Court',
      category: 'facility',
      building: 'Campus Sports Grounds',
      floor: 0,
      floorLabel: 'Outdoor Grounds',
      floorShort: 'Grounds',
      wing: 'South Sports Area',
      indoor: false,
      position: { x: 0, y: 0, z: 68.5 },
      entry: { x: -4.5, y: 0, z: 61.8 },
      lookYaw: Math.PI,
      aliases: ['basketball', 'bkb court', 'hoops'],
      keywords: ['sports', 'court', 'basketball', 'gym', 'recreation', 'outdoor'],
    }
  );

  // =========================================================================
  // 2. GROUND FLOOR (1F) OFFICES & FACILITIES
  // =========================================================================
  items.push(
    {
      id: 'lob-1f',
      code: 'LOB-1F',
      shortCode: 'LOBBY',
      name: 'Main Lobby',
      category: 'facility',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'Central Core',
      indoor: true,
      position: { x: 0, y: 0, z: -5.5 },
      entry: { x: 0, y: 0, z: -4.2 },
      lookYaw: 0,
      aliases: ['lobby', '1f lobby', 'ground lobby', 'main hall'],
      keywords: ['lobby', 'entrance', 'hall', 'central', 'ground'],
    },
    {
      id: 'info-1f',
      code: 'INFO-1F',
      shortCode: 'INFO',
      name: 'Information Desk',
      category: 'office',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'Main Lobby',
      indoor: true,
      position: { x: -0.98, y: 0, z: -8.6 },
      entry: { x: -0.98, y: 0, z: -7.8 },
      lookYaw: 0,
      aliases: ['info desk', 'help desk', 'front desk', 'reception'],
      keywords: ['information', 'desk', 'help', 'inquiry', 'lobby', 'office'],
    },
    {
      id: 'ksk-1f',
      code: 'KSK-1F',
      shortCode: 'KIOSK',
      name: 'Self-Service Kiosk',
      category: 'facility',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'Main Lobby',
      indoor: true,
      position: { x: -2.65, y: 0, z: -8.4 },
      entry: { x: -2.65, y: 0, z: -7.6 },
      lookYaw: 0,
      aliases: ['kiosk', 'portal kiosk', 'campus kiosk'],
      keywords: ['kiosk', 'self-service', 'touchscreen', 'portal', 'lobby'],
    },
    {
      id: 'ssc-455',
      code: 'SSC-455',
      shortCode: 'SSC',
      name: 'SSC Suggestion Box (Code 455)',
      category: 'facility',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'Main Lobby',
      indoor: true,
      position: { x: 2.18, y: 0, z: -8.0 },
      entry: { x: 2.18, y: 0, z: -7.2 },
      lookYaw: 0,
      aliases: ['code 455', 'robot', 'suggestion box', 'ssc'],
      keywords: ['ssc', 'student council', 'suggestion', 'robot', 'code 455', 'lobby'],
    },
    {
      id: 'lng-1w',
      code: 'LNG-1W',
      shortCode: 'LNG-W',
      name: 'West Lounge Area',
      category: 'facility',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'Central West',
      indoor: true,
      position: { x: -2.3, y: 0, z: -6.2 },
      entry: { x: -2.0, y: 0, z: -6.2 },
      lookYaw: Math.PI / 2,
      aliases: ['west lounge', 'lounge'],
      keywords: ['lounge', 'sofa', 'seating', 'waiting', 'west', 'lobby'],
    },
    {
      id: 'lng-1e',
      code: 'LNG-1E',
      shortCode: 'LNG-E',
      name: 'East Lounge Area',
      category: 'facility',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'Central East',
      indoor: true,
      position: { x: 2.3, y: 0, z: -6.2 },
      entry: { x: 2.0, y: 0, z: -6.2 },
      lookYaw: -Math.PI / 2,
      aliases: ['east lounge', 'lounge'],
      keywords: ['lounge', 'sofa', 'seating', 'waiting', 'east', 'lobby'],
    },
    {
      id: 'grd-1w',
      code: 'GRD-1W',
      shortCode: 'GRD-W',
      name: 'Guard Area (West)',
      category: 'office',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'Front Lobby West',
      indoor: true,
      position: { x: -1.65, y: 0, z: -1.65 },
      entry: { x: -1.4, y: 0, z: -1.65 },
      lookYaw: Math.PI / 2,
      aliases: ['guard', 'security', 'west guard'],
      keywords: ['guard', 'security', 'desk', 'entrance', 'west'],
    },
    {
      id: 'grd-1e',
      code: 'GRD-1E',
      shortCode: 'GRD-E',
      name: 'Guard Area (East)',
      category: 'office',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'Front Lobby East',
      indoor: true,
      position: { x: 1.65, y: 0, z: -1.65 },
      entry: { x: 1.4, y: 0, z: -1.65 },
      lookYaw: -Math.PI / 2,
      aliases: ['guard', 'security', 'east guard'],
      keywords: ['guard', 'security', 'desk', 'entrance', 'east'],
    },
    {
      id: 'off-1f-emp',
      code: 'OFF-1EMP',
      shortCode: '1F-EMP',
      name: "Employee's Area (1F)",
      category: 'office',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'Central North',
      indoor: true,
      position: { x: -3.75, y: 0, z: -15.0 },
      entry: { x: -3.75, y: 0, z: -14.7 },
      door: { x: -3.75, z: Z.corrN },
      lookYaw: -Math.PI / 4,
      aliases: ['1f employee area', 'staff room', 'faculty', 'employees area'],
      keywords: ['office', 'employee', 'staff', 'admin', 'faculty', '1f'],
    },
    {
      id: 'off-101',
      code: 'OFF-101',
      shortCode: 'OFF-1',
      name: 'Office Room 1',
      category: 'office',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'Central North-West',
      indoor: true,
      position: { x: -3.55, y: 0, z: -18.8 },
      entry: { x: -3.65, y: 0, z: -18.2 },
      door: { x: -3.75, z: Z.corrN },
      lookYaw: 0,
      aliases: ['office 1', 'office room 1'],
      keywords: ['office', 'admin', 'room 1', '1f', 'west'],
    },
    {
      id: 'off-102',
      code: 'OFF-102',
      shortCode: 'OFF-2',
      name: 'Office Room 2',
      category: 'office',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'Central North-East',
      indoor: true,
      position: { x: 3.55, y: 0, z: -18.8 },
      entry: { x: 3.65, y: 0, z: -18.2 },
      door: { x: 3.75, z: Z.corrN },
      lookYaw: 0,
      aliases: ['office 2', 'office room 2'],
      keywords: ['office', 'admin', 'room 2', '1f', 'east'],
    },
    {
      id: 'cr-1w',
      code: 'CR-1W',
      shortCode: 'CR-1W',
      name: 'West Restrooms (1F)',
      category: 'facility',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'West Wing · South',
      indoor: true,
      position: { x: -34.5, y: 0, z: -7.6 },
      entry: { x: -34.5, y: 0, z: -8.6 },
      door: { x: -34.5, z: Z.corrS },
      lookYaw: Math.PI,
      aliases: ['1f west cr', 'west restroom', 'comfort room', 'toilet', 'bathroom'],
      keywords: ['restroom', 'cr', 'toilet', 'bathroom', 'washroom', 'west', '1f'],
    },
    {
      id: 'cr-1e',
      code: 'CR-1E',
      shortCode: 'CR-1E',
      name: 'East Restrooms & Electrical Room (1F)',
      category: 'facility',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'East Wing · South',
      indoor: true,
      position: { x: 34.5, y: 0, z: -7.6 },
      entry: { x: 34.5, y: 0, z: -8.6 },
      door: { x: 34.5, z: Z.corrS },
      lookYaw: Math.PI,
      aliases: ['1f east cr', 'east restroom', 'electrical room', 'comfort room'],
      keywords: ['restroom', 'cr', 'toilet', 'bathroom', 'electrical', 'east', '1f'],
    },
    {
      id: 'str-c',
      code: 'STR-C',
      shortCode: 'STAIRS-C',
      name: 'Main Central Staircase',
      category: 'facility',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'Central Core',
      indoor: true,
      position: { x: 0.85, y: 0, z: -9.3 },
      entry: { x: 0.85, y: 0, z: -8.6 },
      lookYaw: 0,
      aliases: ['central stairs', 'main stairs', 'staircase'],
      keywords: ['stairs', 'stairwell', 'staircase', 'central', 'upstairs'],
    },
    {
      id: 'str-w',
      code: 'STR-W',
      shortCode: 'STAIRS-W',
      name: 'West Stairwell',
      category: 'facility',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'West Wing',
      indoor: true,
      position: { x: -38.8, y: 0, z: -10.5 },
      entry: { x: -38.8, y: 0, z: -11.2 },
      lookYaw: Math.PI,
      aliases: ['west stairs', 'west stairwell'],
      keywords: ['stairs', 'stairwell', 'staircase', 'west'],
    },
    {
      id: 'str-e',
      code: 'STR-E',
      shortCode: 'STAIRS-E',
      name: 'East Stairwell',
      category: 'facility',
      building: 'Main Academic Building',
      floor: 0,
      floorLabel: FLOOR_LABELS[0],
      floorShort: '1F',
      wing: 'East Wing',
      indoor: true,
      position: { x: 38.8, y: 0, z: -10.5 },
      entry: { x: 38.8, y: 0, z: -11.2 },
      lookYaw: Math.PI,
      aliases: ['east stairs', 'east stairwell'],
      keywords: ['stairs', 'stairwell', 'staircase', 'east'],
    }
  );

  // =========================================================================
  // 3. ALL 56 CLASSROOMS (14 per floor × 4 floors: 101-114, 201-214, 301-314, 401-414)
  // =========================================================================
  const northBays = [
    [1, X.A, X.C],
    [2, X.C, X.E],
    [3, X.E, X.G],
    [4, X.G, X.I],
    [5, X.M, X.O],
    [6, X.O, X.Q],
    [7, X.Q, X.S],
    [8, X.S, X.U],
  ];
  const southBays = [
    [9, X.C, X.E],
    [10, X.E, X.G],
    [11, X.G, X.I],
    [12, X.M, X.O],
    [13, X.O, X.Q],
    [14, X.Q, X.S],
  ];

  for (let floorIndex = 0; floorIndex < 4; floorIndex++) {
    for (const [num, x1, x2] of northBays) {
      items.push(makeClassroom(floorIndex, num, x1, x2, true, storeyHeight));
    }
    for (const [num, x1, x2] of southBays) {
      items.push(makeClassroom(floorIndex, num, x1, x2, false, storeyHeight));
    }
  }

  // =========================================================================
  // 4. UPPER FLOORS (2F, 3F, 4F) OFFICES, COMPUTER LABS & FACILITIES
  // =========================================================================
  for (let floorNum = 2; floorNum <= 4; floorNum++) {
    const floorIndex = floorNum - 1;
    const baseY = floorIndex * storeyHeight;
    const fShort = `${floorNum}F`;

    items.push(
      {
        id: `lab-${floorNum}f`,
        code: `LAB-${fShort}`,
        shortCode: `LAB-${floorNum}`,
        name: `${fShort} Computer Room`,
        category: 'facility',
        building: 'Main Academic Building',
        floor: floorIndex,
        floorLabel: FLOOR_LABELS[floorIndex],
        floorShort: fShort,
        wing: 'Central North',
        indoor: true,
        position: { x: 0, y: baseY, z: -17.0 },
        entry: { x: 0, y: baseY, z: -14.8 },
        door: { x: -3.75, z: Z.corrN },
        lookYaw: 0,
        aliases: [
          `computer room ${floorNum}`,
          `${fShort} computer lab`,
          `comp lab ${floorNum}`,
          ...(floorNum === 2 ? ['DEMO-LAB', 'computer lab'] : []),
        ],
        keywords: ['computer', 'lab', 'laboratory', 'pc', 'it', 'programming', fShort.toLowerCase()],
      },
      {
        id: `off-${floorNum}vp`,
        code: `OFF-${floorNum}VP`,
        shortCode: `${fShort}-VP`,
        name: `Vice President's Office (${fShort})`,
        category: 'office',
        building: 'Main Academic Building',
        floor: floorIndex,
        floorLabel: FLOOR_LABELS[floorIndex],
        floorShort: fShort,
        wing: 'Central South-West',
        indoor: true,
        position: { x: -3.55, y: baseY, z: -3.4 },
        entry: { x: -3.55, y: baseY, z: -3.8 },
        door: { x: -3.55, z: -4.8 },
        lookYaw: Math.PI,
        aliases: [`vp office ${fShort}`, `vice pres office ${fShort}`, 'vp office'],
        keywords: ['office', 'vice president', 'vp', 'admin', 'executive', fShort.toLowerCase()],
      },
      {
        id: `off-${floorNum}pr`,
        code: `OFF-${floorNum}PR`,
        shortCode: `${fShort}-PR`,
        name: `President's Office (${fShort})`,
        category: 'office',
        building: 'Main Academic Building',
        floor: floorIndex,
        floorLabel: FLOOR_LABELS[floorIndex],
        floorShort: fShort,
        wing: 'Central South-East',
        indoor: true,
        position: { x: 3.55, y: baseY, z: -3.4 },
        entry: { x: 3.55, y: baseY, z: -3.8 },
        door: { x: 3.55, z: -4.8 },
        lookYaw: Math.PI,
        aliases: [`pres office ${fShort}`, `president office ${fShort}`, 'president office'],
        keywords: ['office', 'president', 'admin', 'executive', fShort.toLowerCase()],
      },
      {
        id: `off-${floorNum}emp`,
        code: `OFF-${floorNum}EMP`,
        shortCode: `${fShort}-EMP`,
        name: `Employee's Area (${fShort})`,
        category: 'office',
        building: 'Main Academic Building',
        floor: floorIndex,
        floorLabel: FLOOR_LABELS[floorIndex],
        floorShort: fShort,
        wing: 'Central South',
        indoor: true,
        position: { x: 0, y: baseY, z: -3.4 },
        entry: { x: 0, y: baseY, z: -3.8 },
        door: { x: 0, z: -4.8 },
        lookYaw: Math.PI,
        aliases: [`${fShort} employee area`, `${fShort} staff room`],
        keywords: ['office', 'employee', 'staff', 'faculty', fShort.toLowerCase()],
      },
      {
        id: `lob-${floorNum}f`,
        code: `LOB-${fShort}`,
        shortCode: `LOB-${floorNum}`,
        name: `${fShort} Lobby`,
        category: 'facility',
        building: 'Main Academic Building',
        floor: floorIndex,
        floorLabel: FLOOR_LABELS[floorIndex],
        floorShort: fShort,
        wing: 'Central Core',
        indoor: true,
        position: { x: 0, y: baseY, z: -7.3 },
        entry: { x: 0, y: baseY, z: -7.3 },
        lookYaw: Math.PI,
        aliases: [`${fShort} lobby`, `floor ${floorNum} lobby`],
        keywords: ['lobby', 'seating', 'central', fShort.toLowerCase()],
      },
      {
        id: `cr-${floorNum}w`,
        code: `CR-${floorNum}W`,
        shortCode: `CR-${floorNum}W`,
        name: `West Restrooms & Utility (${fShort})`,
        category: 'facility',
        building: 'Main Academic Building',
        floor: floorIndex,
        floorLabel: FLOOR_LABELS[floorIndex],
        floorShort: fShort,
        wing: 'West Wing · South',
        indoor: true,
        position: { x: -34.5, y: baseY, z: -7.6 },
        entry: { x: -34.5, y: baseY, z: -8.6 },
        door: { x: -34.5, z: Z.corrS },
        lookYaw: Math.PI,
        aliases: [`${fShort} west cr`, `${fShort} west restroom`, `${fShort} storage`],
        keywords: ['restroom', 'cr', 'toilet', 'bathroom', 'electrical', 'storage', 'west', fShort.toLowerCase()],
      },
      {
        id: `cr-${floorNum}e`,
        code: `CR-${floorNum}E`,
        shortCode: `CR-${floorNum}E`,
        name: `East Restrooms & Utility (${fShort})`,
        category: 'facility',
        building: 'Main Academic Building',
        floor: floorIndex,
        floorLabel: FLOOR_LABELS[floorIndex],
        floorShort: fShort,
        wing: 'East Wing · South',
        indoor: true,
        position: { x: 34.5, y: baseY, z: -7.6 },
        entry: { x: 34.5, y: baseY, z: -8.6 },
        door: { x: 34.5, z: Z.corrS },
        lookYaw: Math.PI,
        aliases: [`${fShort} east cr`, `${fShort} east restroom`, `${fShort} storage`],
        keywords: ['restroom', 'cr', 'toilet', 'bathroom', 'electrical', 'storage', 'east', fShort.toLowerCase()],
      }
    );
  }

  return items;
}

function normalize(str) {
  return String(str ?? '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function searchDirectory(directory, query, { category = 'all', floor = 'all' } = {}) {
  const raw = String(query ?? '').trim();
  const norm = normalize(raw);
  const tokens = norm ? norm.split(/\s+/) : [];

  const results = [];
  for (const item of directory) {
    if (category !== 'all' && item.category !== category) continue;
    if (floor !== 'all') {
      if (floor === 'outdoor' && item.indoor) continue;
      if (floor !== 'outdoor' && (!item.indoor || item.floor !== Number(floor))) continue;
    }

    if (!tokens.length) {
      results.push({ item, score: 1 });
      continue;
    }

    const codeNorm = normalize(item.code);
    const shortNorm = normalize(item.shortCode);
    const nameNorm = normalize(item.name);
    const aliasNorms = (item.aliases ?? []).map(normalize);
    const haystack = [
      codeNorm,
      shortNorm,
      nameNorm,
      normalize(item.building),
      normalize(item.wing),
      normalize(item.floorLabel),
      normalize(item.category),
      ...aliasNorms,
      ...(item.keywords ?? []).map(normalize),
    ].join(' ');

    // Every token must match somewhere in the searchable text
    if (!tokens.every(tok => haystack.includes(tok))) continue;

    let score = 40;
    if (codeNorm === norm || shortNorm === norm || aliasNorms.includes(norm)) {
      score = 100;
    } else if (codeNorm.startsWith(norm) || shortNorm.startsWith(norm) || aliasNorms.some(a => a.startsWith(norm))) {
      score = 88;
    } else if (nameNorm === norm) {
      score = 95;
    } else if (nameNorm.startsWith(norm)) {
      score = 80;
    } else if (nameNorm.includes(norm)) {
      score = 68;
    } else if (tokens.every(tok => nameNorm.includes(tok) || codeNorm.includes(tok))) {
      score = 60;
    }

    results.push({ item, score });
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.item.floor !== b.item.floor) return a.item.floor - b.item.floor;
    return a.item.code.localeCompare(b.item.code, undefined, { numeric: true });
  });

  return results.map(r => r.item);
}

export function findLocationByRoomCode(directory, roomCode) {
  const norm = normalize(roomCode);
  if (!norm) return null;
  return (
    directory.find(
      item =>
        normalize(item.code) === norm ||
        normalize(item.shortCode) === norm ||
        (item.aliases ?? []).some(a => normalize(a) === norm)
    ) ?? null
  );
}
