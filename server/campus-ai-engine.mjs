// =========================================================================
// BCC ANO CAMPUS · LOCAL SMART NLU & GROUNDED RAG AI ENGINE
// Zero external API keys required: fuzzy matching, intent classification,
// multi-turn follow-up resolution, live spatial walking directions,
// student schedule awareness, and strict authorized KB grounding.
// =========================================================================

import { STAIRWELLS } from '../src/shared/stairs.js';

export const DEFAULT_AI_CONFIG = {
  assistantName: 'BCC Campus AI',
  welcomeMessage:
    "Hi! I'm your BCC Ano Campus AI. Ask me for step-by-step room directions, nearest facilities, your class schedule, office hours, or campus guidelines.",
  responseStyle: 'friendly', // 'concise' | 'friendly' | 'detailed'
  autoNavigateOnDirections: true,
  enableScheduleAwareness: true,
  enableSpatialDirections: true,
  quickPrompts: [
    'Where is my next class?',
    'Nearest restroom from here',
    'Directions to LAB-2F',
    'Campus & office hours',
    'What is on the 2nd floor?',
    'Where are the PWD ramps?',
  ],
  fallbackMessage:
    "I don't have an authorized campus record specifically matching that question. Try asking about a room code (e.g., 101, 204, LAB-2F), nearest facilities, walking directions, office hours, sports courts, or your class schedule — or visit the Information Desk (INFO-1F).",
};

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'for', 'to', 'in', 'of',
  'are', 'be', 'by', 'with', 'about', 'can', 'i', 'me', 'my', 'you', 'your', 'do',
  'does', 'how', 'what', 'when', 'where', 'who', 'please', 'tell', 'find', 'show',
  'get', 'there', 'any', 'this', 'that', 'it', 'its', 'from', 'as', 'we', 'our',
  'need', 'want', 'would', 'could', 'should', 'like', 'know', 'just', 'some', 'im',
  'am', 'are', 'was', 'were', 'has', 'have', 'had', 'will', 'go', 'going', 'take',
  'give', 'let', 'see', 'look', 'looking', 'here', 'now', 'currently', 'right',
]);

const SYNONYM_MAP = new Map([
  // Restrooms
  ['cr', 'restroom'],
  ['wc', 'restroom'],
  ['toilet', 'restroom'],
  ['toilets', 'restroom'],
  ['bathroom', 'restroom'],
  ['bathrooms', 'restroom'],
  ['washroom', 'restroom'],
  ['washrooms', 'restroom'],
  ['comfort', 'restroom'],
  ['restrooms', 'restroom'],
  ['loo', 'restroom'],
  // Computer labs
  ['comlab', 'computer'],
  ['complab', 'computer'],
  ['itlab', 'computer'],
  ['pc', 'computer'],
  ['pcs', 'computer'],
  ['coding', 'computer'],
  ['programming', 'computer'],
  ['computers', 'computer'],
  ['laboratories', 'lab'],
  ['laboratory', 'lab'],
  ['labs', 'lab'],
  // Accessibility
  ['wheelchair', 'pwd'],
  ['handicap', 'pwd'],
  ['handicapped', 'pwd'],
  ['disabled', 'pwd'],
  ['accessibility', 'pwd'],
  ['accessible', 'pwd'],
  ['ramps', 'ramp'],
  // Sports
  ['bball', 'basketball'],
  ['hoops', 'basketball'],
  ['hoop', 'basketball'],
  ['vball', 'volleyball'],
  ['badmin', 'badminton'],
  ['courts', 'court'],
  ['gym', 'sports'],
  ['athletic', 'sports'],
  ['athletics', 'sports'],
  // Offices / People
  ['pres', 'president'],
  ['presidents', 'president'],
  ['vp', 'vice'],
  ['prof', 'employee'],
  ['professor', 'employee'],
  ['faculty', 'employee'],
  ['teacher', 'employee'],
  ['teachers', 'employee'],
  ['staff', 'employee'],
  ['employees', 'employee'],
  ['offices', 'office'],
  ['admin', 'office'],
  // Lobby / Info / Kiosk / SSC
  ['reception', 'info'],
  ['frontdesk', 'info'],
  ['helpdesk', 'info'],
  ['inquiry', 'info'],
  ['inquiries', 'info'],
  ['information', 'info'],
  ['council', 'ssc'],
  ['suggestion', 'ssc'],
  ['feedback', 'ssc'],
  ['kiosks', 'kiosk'],
  ['lounges', 'lounge'],
  ['waiting', 'lounge'],
  // Stairs & Navigation
  ['stairs', 'stair'],
  ['staircase', 'stair'],
  ['staircases', 'stair'],
  ['stairwell', 'stair'],
  ['stairwells', 'stair'],
  ['upstairs', 'stair'],
  ['downstairs', 'stair'],
  ['entrance', 'entrance'],
  ['portico', 'entrance'],
  ['gate', 'entrance'],
  ['door', 'entrance'],
  // Security
  ['guards', 'guard'],
  ['security', 'guard'],
  ['safety', 'guard'],
  ['lost', 'guard'],
  ['found', 'guard'],
  // Classrooms & Buildings
  ['classrooms', 'classroom'],
  ['rooms', 'room'],
  ['rm', 'room'],
  ['bldg', 'building'],
  ['buildings', 'building'],
  // Schedule
  ['sched', 'schedule'],
  ['schedules', 'schedule'],
  ['timetable', 'schedule'],
  ['classes', 'class'],
  ['subjects', 'subject'],
  ['courses', 'subject'],
  ['course', 'subject'],
  // Proximity
  ['closest', 'nearest'],
  ['nearby', 'nearest'],
  ['near', 'nearest'],
  // Hours
  ['opening', 'hours'],
  ['closing', 'hours'],
  ['close', 'hours'],
  ['closes', 'hours'],
  ['opens', 'hours'],
  ['time', 'hours'],
  ['hour', 'hours'],
]);

const FLOOR_NAMES = ['Ground Floor (1F)', '2nd Floor (2F)', '3rd Floor (3F)', '4th Floor (4F)'];
const FLOOR_SHORTS = ['1F', '2F', '3F', '4F'];

const STAIR_META = {
  central: { code: 'STR-CTR', label: 'Main Central Staircase' },
  west: { code: 'STR-W', label: 'West Wing Stairwell' },
  east: { code: 'STR-E', label: 'East Wing Stairwell' },
};

const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function normalizeText(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function stemWord(word) {
  if (word.length <= 3) return word;
  if (word.endsWith('ies') && word.length > 4) return word.slice(0, -3) + 'y';
  if (word.endsWith('es') && /(ches|shes|sses|xes|zes)$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us') && word.length > 3) {
    return word.slice(0, -1);
  }
  return word;
}

function canonicalizeToken(tok) {
  if (SYNONYM_MAP.has(tok)) return SYNONYM_MAP.get(tok);
  const stemmed = stemWord(tok);
  if (SYNONYM_MAP.has(stemmed)) return SYNONYM_MAP.get(stemmed);
  return stemmed;
}

export function tokenize(value) {
  return normalizeText(value)
    .split(/\s+/)
    .filter(tok => tok.length > 1 && !STOP_WORDS.has(tok));
}

function canonicalTokens(value) {
  const raw = tokenize(value);
  const out = new Set();
  for (const tok of raw) {
    out.add(tok);
    out.add(canonicalizeToken(tok));
  }
  return Array.from(out);
}

function hasWholeTerm(text, term) {
  if (!text || !term) return false;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`).test(text);
}

function damerauLevenshtein(a, b, maxDist = 2) {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  const dp = Array.from({ length: la + 1 }, () => new Array(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;

  for (let i = 1; i <= la; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[la][lb];
}

function fuzzyMatchWord(token, candidateWords) {
  if (token.length < 4) return false;
  if (/^\d+$/.test(token)) return false;
  const maxDist = token.length >= 7 ? 2 : 1;
  for (const word of candidateWords) {
    if (word.length < 4) continue;
    if (Math.abs(word.length - token.length) > maxDist) continue;
    if (damerauLevenshtein(token, word, maxDist) <= maxDist) return true;
  }
  return false;
}

export function normalizeAiConfig(raw = {}) {
  const merged = { ...DEFAULT_AI_CONFIG, ...(raw && typeof raw === 'object' ? raw : {}) };
  const style = ['concise', 'friendly', 'detailed'].includes(merged.responseStyle)
    ? merged.responseStyle
    : DEFAULT_AI_CONFIG.responseStyle;
  const prompts = Array.isArray(merged.quickPrompts)
    ? merged.quickPrompts.map(p => String(p ?? '').trim()).filter(Boolean).slice(0, 8)
    : DEFAULT_AI_CONFIG.quickPrompts;

  return {
    assistantName: String(merged.assistantName || DEFAULT_AI_CONFIG.assistantName).trim().slice(0, 80),
    welcomeMessage: String(merged.welcomeMessage || DEFAULT_AI_CONFIG.welcomeMessage).trim().slice(0, 400),
    responseStyle: style,
    autoNavigateOnDirections: Boolean(merged.autoNavigateOnDirections),
    enableScheduleAwareness: Boolean(merged.enableScheduleAwareness),
    enableSpatialDirections: Boolean(merged.enableSpatialDirections),
    quickPrompts: prompts.length ? prompts : DEFAULT_AI_CONFIG.quickPrompts,
    fallbackMessage: String(merged.fallbackMessage || DEFAULT_AI_CONFIG.fallbackMessage).trim().slice(0, 500),
    updatedAt: merged.updatedAt || null,
    updatedBy: merged.updatedBy || null,
  };
}

// =========================================================================
// SPATIAL REASONING & WALKING DIRECTIONS
// =========================================================================
function parseAvatarContext(rawAvatar) {
  if (!rawAvatar || typeof rawAvatar !== 'object') return null;
  const x = Number(rawAvatar.x);
  const z = Number(rawAvatar.z);
  const floor = Math.max(0, Math.min(3, Number(rawAvatar.floor) || 0));
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const inside = rawAvatar.inside !== undefined ? Boolean(rawAvatar.inside) : z < 0 && z > -24 && Math.abs(x) < 41.25;
  return { x, y: Number(rawAvatar.y) || 0, z, floor: inside ? floor : 0, inside };
}

function pickBestStairwellFor(startPos, destPos) {
  let best = STAIRWELLS[0];
  let bestScore = Infinity;
  for (const s of STAIRWELLS) {
    const score =
      Math.hypot(startPos.x - s.cx, startPos.z - s.zEntry) +
      Math.hypot(destPos.x - s.cx, destPos.z - s.zEntry) * 0.85;
    if (score < bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best;
}

export function computeSpatialDistance(avatar, loc) {
  if (!avatar || !loc?.position) return null;
  const target = loc.entry || loc.position;
  const destFloor = loc.indoor ? Number(loc.floor) || 0 : 0;

  if (!avatar.inside && !loc.indoor) {
    return Math.round(Math.hypot(target.x - avatar.x, target.z - avatar.z));
  }

  // Outdoor -> Indoor
  if (!avatar.inside && loc.indoor) {
    const toEntrance = Math.hypot(0 - avatar.x, 4.8 - avatar.z);
    if (destFloor === 0) {
      return Math.round(toEntrance + Math.hypot(target.x - 0, target.z - 4.8));
    }
    const stair = pickBestStairwellFor({ x: 0, z: -5.5 }, target);
    const lobbyToStair = Math.hypot(stair.cx - 0, stair.zEntry - 4.8);
    const stairToDest = Math.hypot(target.x - stair.cx, target.z - stair.zEntry);
    return Math.round(toEntrance + lobbyToStair + destFloor * 14 + stairToDest);
  }

  // Indoor -> Outdoor
  if (avatar.inside && !loc.indoor) {
    const stair = pickBestStairwellFor(avatar, { x: 0, z: -5.5 });
    const toExit =
      avatar.floor === 0
        ? Math.hypot(0 - avatar.x, 4.8 - avatar.z)
        : Math.hypot(stair.cx - avatar.x, stair.zEntry - avatar.z) +
          avatar.floor * 14 +
          Math.hypot(0 - stair.cx, 4.8 - stair.zEntry);
    return Math.round(toExit + Math.hypot(target.x - 0, target.z - 4.8));
  }

  // Both Indoor
  if (avatar.floor === destFloor) {
    return Math.round(Math.hypot(target.x - avatar.x, target.z - avatar.z));
  }

  const stair = pickBestStairwellFor(avatar, target);
  const toStair = Math.hypot(stair.cx - avatar.x, stair.zEntry - avatar.z);
  const floorDiff = Math.abs(destFloor - avatar.floor);
  const fromStair = Math.hypot(target.x - stair.cx, target.z - stair.zEntry);
  return Math.round(toStair + floorDiff * 14 + fromStair);
}

function estimateWalkDuration(meters) {
  if (meters == null) return '';
  if (meters <= 4) return 'right nearby';
  const secs = Math.max(3, Math.round(meters / 4.1));
  if (secs < 60) return `~${secs}s walk`;
  const mins = Math.round(secs / 60);
  return `~${mins} min walk`;
}

export function buildWalkingDirections(avatar, loc) {
  if (!loc) return [];
  const target = loc.entry || loc.position;
  const destFloor = loc.indoor ? Number(loc.floor) || 0 : 0;
  const steps = [];

  if (!avatar) {
    if (!loc.indoor) {
      steps.push(`Head across the Outdoor Grounds toward ${loc.wing} (${loc.building}).`);
      steps.push(`Arrive at ${loc.name} (${loc.code}).`);
    } else {
      steps.push('Enter the Main Academic Building through the Main Entrance & Portico (ENT-01) into the Ground Floor Main Lobby.');
      if (destFloor > 0) {
        const stair = pickBestStairwellFor({ x: 0, z: -5.5 }, target);
        const sMeta = STAIR_META[stair.name] || STAIR_META.central;
        steps.push(
          `Take the ${sMeta.label} (${sMeta.code}) up ${destFloor} ${destFloor === 1 ? 'floor' : 'floors'} to the ${FLOOR_NAMES[destFloor]}.`
        );
      }
      const sideDir = target.x < -5 ? 'left into the West Wing' : target.x > 5 ? 'right into the East Wing' : 'into the Central Core';
      steps.push(`Follow the ${FLOOR_SHORTS[destFloor]} corridor ${sideDir} (${loc.wing}) to reach ${loc.name} (${loc.code}).`);
    }
    return steps;
  }

  const dist = computeSpatialDistance(avatar, loc);
  if (dist !== null && dist <= 4 && avatar.inside === Boolean(loc.indoor) && (!loc.indoor || avatar.floor === destFloor)) {
    return [`You are already right beside ${loc.name} (${loc.code}) on the ${loc.floorLabel}!`];
  }

  // Case 1: Outdoor -> Outdoor
  if (!avatar.inside && !loc.indoor) {
    const dz = target.z - avatar.z;
    const dx = target.x - avatar.x;
    const ns = Math.abs(dz) > 4 ? (dz > 0 ? 'south' : 'north') : '';
    const ew = Math.abs(dx) > 4 ? (dx > 0 ? 'east' : 'west') : '';
    const cardinal = [ns, ew].filter(Boolean).join('-') || 'across the plaza';
    if (loc.id?.startsWith('court-')) {
      steps.push(`Walk ${cardinal} along the outdoor promenade toward the South Sports Area.`);
    } else if (loc.id?.startsWith('ramp-')) {
      steps.push(`Walk ${cardinal} toward the ${loc.wing} front portico side of the Main Academic Building.`);
    } else {
      steps.push(`Walk ${cardinal} across the campus grounds toward ${loc.wing}.`);
    }
    steps.push(`Arrive at ${loc.name} (${loc.code}) — about ${dist} m (${estimateWalkDuration(dist)}).`);
    return steps;
  }

  // Case 2: Outdoor -> Indoor
  if (!avatar.inside && loc.indoor) {
    steps.push('Walk to the Main Entrance & Portico (ENT-01) — or use the West/East PWD Ramps — and enter the Ground Floor Main Lobby.');
    if (destFloor === 0) {
      const wingHint = target.x < -5 ? 'head into the West Wing corridor' : target.x > 5 ? 'head into the East Wing corridor' : 'stay in the Main Lobby / Central Core';
      steps.push(`From the Ground Floor Lobby, ${wingHint} (${loc.wing}).`);
    } else {
      const stair = pickBestStairwellFor({ x: 0, z: -5.5 }, target);
      const sMeta = STAIR_META[stair.name] || STAIR_META.central;
      steps.push(
        `Take the ${sMeta.label} (${sMeta.code}) up ${destFloor} ${destFloor === 1 ? 'floor' : 'floors'} to the ${FLOOR_NAMES[destFloor]}.`
      );
      const wingHint = target.x < -5 ? 'head into the West Wing' : target.x > 5 ? 'head into the East Wing' : 'head toward the Central Core';
      steps.push(`On ${FLOOR_SHORTS[destFloor]}, ${wingHint} (${loc.wing}).`);
    }
    steps.push(`Arrive at ${loc.name} (${loc.code}) — about ${dist} m (${estimateWalkDuration(dist)}).`);
    return steps;
  }

  // Case 3: Indoor -> Outdoor
  if (avatar.inside && !loc.indoor) {
    if (avatar.floor > 0) {
      const stair = pickBestStairwellFor(avatar, { x: 0, z: -5.5 });
      const sMeta = STAIR_META[stair.name] || STAIR_META.central;
      steps.push(
        `Head to the ${sMeta.label} (${sMeta.code}) and go down ${avatar.floor} ${avatar.floor === 1 ? 'floor' : 'floors'} to the Ground Floor (1F).`
      );
    }
    steps.push('Exit south through the Ground Floor Main Lobby and Main Entrance & Portico (ENT-01) onto the outdoor grounds.');
    steps.push(`Walk toward ${loc.wing} to reach ${loc.name} (${loc.code}) — about ${dist} m (${estimateWalkDuration(dist)}).`);
    return steps;
  }

  // Case 4: Indoor -> Indoor
  if (avatar.floor === destFloor) {
    const dx = target.x - avatar.x;
    const dirWord = Math.abs(dx) < 3 ? 'along the central corridor' : dx < 0 ? 'west along the corridor' : 'east along the corridor';
    steps.push(`Stay on the ${FLOOR_NAMES[destFloor]} and walk ${dirWord} toward ${loc.wing}.`);
    steps.push(`Arrive at ${loc.name} (${loc.code}) — about ${dist} m (${estimateWalkDuration(dist)}).`);
    return steps;
  }

  const stair = pickBestStairwellFor(avatar, target);
  const sMeta = STAIR_META[stair.name] || STAIR_META.central;
  const floorDiff = Math.abs(destFloor - avatar.floor);
  const upDown = destFloor > avatar.floor ? 'up' : 'down';
  steps.push(
    `From your spot on ${FLOOR_SHORTS[avatar.floor]}, walk to the ${sMeta.label} (${sMeta.code}).`
  );
  steps.push(
    `Take the stairs ${upDown} ${floorDiff} ${floorDiff === 1 ? 'floor' : 'floors'} to the ${FLOOR_NAMES[destFloor]}.`
  );
  const dxFromStair = target.x - stair.cx;
  const wingMove =
    Math.abs(dxFromStair) < 4
      ? 'stay near the central area'
      : dxFromStair < 0
        ? 'head west along the corridor'
        : 'head east along the corridor';
  steps.push(`On ${FLOOR_SHORTS[destFloor]}, ${wingMove} toward ${loc.wing} to reach ${loc.name} (${loc.code}) — about ${dist} m (${estimateWalkDuration(dist)}).`);
  return steps;
}

function findNearestLandmark(avatar, locations) {
  if (!avatar || !locations?.length) return null;
  let best = null;
  let bestDist = Infinity;
  for (const loc of locations) {
    if (Boolean(loc.indoor) !== avatar.inside) continue;
    if (avatar.inside && Number(loc.floor) !== avatar.floor) continue;
    if (loc.id === 'bldg-main') continue;
    const d = Math.hypot((loc.entry?.x ?? loc.position.x) - avatar.x, (loc.entry?.z ?? loc.position.z) - avatar.z);
    if (d < bestDist) {
      bestDist = d;
      best = { loc, dist: Math.round(d) };
    }
  }
  return best;
}

// =========================================================================
// LOCATION & KNOWLEDGE SCORING
// =========================================================================
function extractFloorFilter(normQ) {
  if (/\b(outdoor|outside|grounds|courtyard|plaza)\b/.test(normQ)) return 'outdoor';
  if (/\b(1f|1st floor|first floor|ground floor|floor 1)\b/.test(normQ)) return 0;
  if (/\b(2f|2nd floor|second floor|floor 2)\b/.test(normQ)) return 1;
  if (/\b(3f|3rd floor|third floor|floor 3)\b/.test(normQ)) return 2;
  if (/\b(4f|4th floor|fourth floor|floor 4)\b/.test(normQ)) return 3;
  return null;
}

function scoreLocations(locations, normQ, rawTokens, canonTokens, floorHint = null) {
  const scored = [];
  for (const loc of locations) {
    const codeNorm = normalizeText(loc.code);
    const shortNorm = normalizeText(loc.shortCode);
    const nameNorm = normalizeText(loc.name);
    const descNorm = normalizeText(loc.description);
    const wingNorm = normalizeText(loc.wing);
    const floorNorm = normalizeText(loc.floorLabel);
    const aliasNorms = (loc.aliases ?? []).map(normalizeText).filter(Boolean);
    const kwNorms = (loc.keywords ?? []).map(normalizeText).filter(Boolean);

    const candidateWords = new Set([
      ...nameNorm.split(/\s+/),
      ...kwNorms.flatMap(k => k.split(/\s+/)),
      ...aliasNorms.flatMap(a => a.split(/\s+/)),
      ...wingNorm.split(/\s+/),
    ]);
    const canonCandidateWords = new Set(Array.from(candidateWords).map(canonicalizeToken));

    let score = 0;

    // Exact phrase / room code matches
    if (codeNorm && hasWholeTerm(normQ, codeNorm)) score += 60;
    if (shortNorm && shortNorm.length >= 3 && hasWholeTerm(normQ, shortNorm)) score += 54;
    if (nameNorm && hasWholeTerm(normQ, nameNorm)) score += 48;
    for (const alias of aliasNorms) {
      if (alias.length >= 2 && hasWholeTerm(normQ, alias)) {
        score += 46;
      }
    }

    // Room number shortcut (e.g. "204" or "room 204" or "rm204")
    const compactQ = normQ.replace(/\s+/g, '');
    const compactCode = codeNorm.replace(/\s+/g, '');
    if (compactCode.length >= 4 && compactQ.includes(compactCode)) score += 50;

    // Token matches (exact, canonical synonym/stem, and fuzzy typo tolerance)
    const matchedTokens = new Set();
    for (const tok of rawTokens) {
      const cTok = canonicalizeToken(tok);
      if (codeNorm === tok || shortNorm === tok) {
        score += 40;
        matchedTokens.add(cTok);
      } else if (hasWholeTerm(nameNorm, tok) || canonCandidateWords.has(cTok)) {
        // Weight specific facility nouns higher than generic words like "room" or "building"
        const generic = ['room', 'building', 'floor', 'campus', 'main', 'area'].includes(cTok);
        score += generic ? 5 : 15;
        matchedTokens.add(cTok);
      } else if (kwNorms.includes(tok) || kwNorms.includes(cTok)) {
        score += 11;
        matchedTokens.add(cTok);
      } else if (tok.length >= 4 && hasWholeTerm(descNorm, tok)) {
        score += 4;
        matchedTokens.add(cTok);
      } else if (fuzzyMatchWord(tok, candidateWords) || fuzzyMatchWord(cTok, canonCandidateWords)) {
        score += 11;
        matchedTokens.add(cTok);
      }
    }

    // Multi-token coverage bonus
    if (matchedTokens.size >= 2) score += matchedTokens.size * 5;

    // Floor filter boost/penalty when user explicitly mentions a floor
    if (floorHint !== null) {
      if (floorHint === 'outdoor') {
        if (!loc.indoor) score += 12;
        else if (score > 0) score -= 8;
      } else if (loc.indoor && Number(loc.floor) === floorHint) {
        score += 14;
      } else if (score > 0 && score < 55) {
        score -= 10;
      }
    }

    // Floor label / wing mentions
    if (floorNorm && hasWholeTerm(normQ, floorNorm)) score += 6;
    if (wingNorm && hasWholeTerm(normQ, wingNorm)) score += 8;

    if (score >= 16) {
      scored.push({ loc, score });
    }
  }

  return scored.sort((a, b) => b.score - a.score);
}

function scoreKnowledgeBase(authorizedEntries, normQ, rawTokens) {
  const scored = [];
  for (const entry of authorizedEntries) {
    const titleNorm = normalizeText(entry.title);
    const catNorm = normalizeText(entry.category);
    const contentNorm = normalizeText(entry.content);
    const kwNorms = (entry.keywords ?? []).map(normalizeText).filter(Boolean);

    const kwWords = new Set(kwNorms.flatMap(k => k.split(/\s+/)));
    const titleWords = new Set(titleNorm.split(/\s+/));
    const canonKwWords = new Set(Array.from(kwWords).map(canonicalizeToken));
    const canonTitleWords = new Set(Array.from(titleWords).map(canonicalizeToken));
    const contentWords = new Set(contentNorm.split(/\s+/).filter(w => w.length >= 4));

    let score = 0;
    if (titleNorm && hasWholeTerm(normQ, titleNorm)) score += 34;
    for (const kw of kwNorms) {
      if (hasWholeTerm(normQ, kw)) score += 18;
    }

    let matchedCount = 0;
    for (const tok of rawTokens) {
      const cTok = canonicalizeToken(tok);
      let hit = false;
      if (kwNorms.some(kw => kw === tok || hasWholeTerm(kw, tok)) || canonKwWords.has(cTok)) {
        score += 12;
        hit = true;
      }
      if (hasWholeTerm(titleNorm, tok) || canonTitleWords.has(cTok)) {
        score += 9;
        hit = true;
      }
      if (hasWholeTerm(catNorm, tok) || hasWholeTerm(catNorm, cTok)) {
        score += 4;
        hit = true;
      }
      if (tok.length >= 4 && (hasWholeTerm(contentNorm, tok) || hasWholeTerm(contentNorm, cTok))) {
        score += 3;
        hit = true;
      }
      if (!hit && (fuzzyMatchWord(tok, kwWords) || fuzzyMatchWord(tok, titleWords) || fuzzyMatchWord(tok, contentWords))) {
        score += 8;
        hit = true;
      }
      if (hit) matchedCount++;
    }

    if (matchedCount >= 2) score += matchedCount * 3;
    if (score >= 11) scored.push({ entry, score });
  }

  return scored.sort((a, b) => b.score - a.score);
}

// =========================================================================
// SCHEDULE RESOLUTION
// =========================================================================
function findLocationForScheduleRoom(locations, roomCode) {
  const norm = normalizeText(roomCode);
  if (!norm) return null;
  const exact = locations.find(
    l =>
      normalizeText(l.code) === norm ||
      normalizeText(l.shortCode) === norm ||
      (l.aliases ?? []).some(a => normalizeText(a) === norm)
  );
  if (exact) return exact;
  // Fallback: DEMO-LAB -> LAB-2F
  if (norm.includes('lab')) {
    return locations.find(l => l.code === 'LAB-2F' || l.id?.startsWith('lab-')) || null;
  }
  return null;
}

function parseStartMinutes(timeRange) {
  const m = /(\d{1,2}):(\d{2})/.exec(String(timeRange || ''));
  if (!m) return 0;
  return Number(m[1]) * 60 + Number(m[2]);
}

function pickNextClass(timetable, nowDate = new Date()) {
  if (!Array.isArray(timetable) || !timetable.length) return null;
  const todayIdx = nowDate.getDay();
  const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();

  let best = null;
  let bestDelta = Infinity;
  for (const item of timetable) {
    const itemDayIdx = DAYS_OF_WEEK.findIndex(d => d.toLowerCase() === String(item.day || '').toLowerCase());
    if (itemDayIdx === -1) continue;
    let dayDiff = (itemDayIdx - todayIdx + 7) % 7;
    const startMin = parseStartMinutes(item.time);
    if (dayDiff === 0 && startMin < nowMinutes - 15) {
      dayDiff = 7;
    }
    const delta = dayDiff * 1440 + (startMin - nowMinutes);
    if (delta < bestDelta) {
      bestDelta = delta;
      best = item;
    }
  }
  return best || timetable[0];
}

// =========================================================================
// FOLLOW-UP & CONVERSATION MEMORY RESOLUTION
// =========================================================================
function resolvePreviousLocationCode(locations, history, context) {
  if (context?.lastLocationCode) {
    const found = locations.find(l => normalizeText(l.code) === normalizeText(context.lastLocationCode));
    if (found) return found;
  }
  if (context?.activeDestination?.code) {
    const found = locations.find(l => normalizeText(l.code) === normalizeText(context.activeDestination.code));
    if (found) return found;
  }
  if (Array.isArray(history)) {
    for (let i = history.length - 1; i >= 0; i--) {
      const turn = history[i];
      if (turn?.resolvedLocationCode) {
        const found = locations.find(l => normalizeText(l.code) === normalizeText(turn.resolvedLocationCode));
        if (found) return found;
      }
      if (turn?.text) {
        const textNorm = normalizeText(turn.text);
        const hit = locations.find(l => l.code && hasWholeTerm(textNorm, normalizeText(l.code)));
        if (hit) return hit;
      }
    }
  }
  return null;
}

function formatLocationCard(loc, avatar) {
  return {
    id: loc.id,
    code: loc.code,
    shortCode: loc.shortCode,
    name: loc.name,
    category: loc.category,
    building: loc.building,
    floor: loc.floor,
    floorLabel: loc.floorLabel,
    wing: loc.wing,
    status: loc.status || 'open',
    hours: loc.hours,
    capacity: loc.capacity,
    distanceMeters: computeSpatialDistance(avatar, loc),
  };
}

function statusSentence(loc) {
  if (loc.status === 'maintenance') return 'Note: This location is currently marked Under Maintenance.';
  if (loc.status === 'restricted') return 'Note: This location currently has Restricted Access.';
  return '';
}

function buildFollowUps(intent, topLoc, hasStudent) {
  if (topLoc) {
    const items = [];
    if (intent !== 'directions') items.push(`Directions to ${topLoc.code}`);
    items.push(`What are ${topLoc.code}'s hours?`);
    if (topLoc.indoor) items.push(`What else is on ${FLOOR_SHORTS[topLoc.floor] || 'this floor'}?`);
    else items.push('Nearest restroom from here');
    return items.slice(0, 3);
  }
  if (intent === 'schedule') {
    return ['Where is my next class?', 'Show my full schedule', 'Nearest restroom from here'];
  }
  const defaults = ['Directions to LAB-2F', 'Nearest restroom from here', 'Campus & office hours'];
  if (hasStudent) defaults.unshift('Where is my next class?');
  return defaults.slice(0, 3);
}

// =========================================================================
// MAIN ENGINE ENTRYPOINT
// =========================================================================
export function askCampusAI(store, rawQuestion, options = {}) {
  const startedAt = Date.now();
  const aiConfig = normalizeAiConfig(store.aiConfig);
  const question = String(rawQuestion ?? '').trim();
  const normQ = normalizeText(question);
  const rawTokens = tokenize(question);
  const canonToks = canonicalTokens(question);
  const avatar = parseAvatarContext(options.context?.avatar);
  const history = Array.isArray(options.history) ? options.history.slice(-8) : [];
  const student = options.student || null;
  const timetable = Array.isArray(options.timetable) ? options.timetable : null;

  const authorizedEntries = store.knowledgeBase.filter(e => e.status === 'authorized');
  const excludedDraftCount = store.knowledgeBase.length - authorizedEntries.length;

  const finalize = payload => ({
    answer: payload.answer,
    intent: payload.intent || 'knowledge',
    directions: payload.directions || [],
    matchedLocations: payload.matchedLocations || [],
    scheduleItems: payload.scheduleItems || [],
    sources: payload.sources || [],
    suggestedAction: payload.suggestedAction || null,
    followUps: payload.followUps || buildFollowUps(payload.intent, payload._topLoc, Boolean(student)),
    resolvedLocationCode: payload._topLoc?.code || payload.resolvedLocationCode || null,
    excludedDraftCount,
    fallback: Boolean(payload.fallback),
    latencyMs: Math.max(1, Date.now() - startedAt),
  });

  // 0. Empty input
  if (!question) {
    return finalize({
      intent: 'greeting',
      answer: aiConfig.welcomeMessage,
      followUps: aiConfig.quickPrompts.slice(0, 4),
      fallback: false,
    });
  }

  // 1. Greeting / Capabilities / Help
  if (
    /^(hi|hello|hey|yo|good morning|good afternoon|good evening|kumusta|mabuhay|greetings)\b/.test(normQ) &&
    rawTokens.length <= 4
  ) {
    const greetName = student?.name ? ` ${student.name}` : '';
    return finalize({
      intent: 'greeting',
      answer: `Hello${greetName}! ${aiConfig.welcomeMessage}`,
      followUps: aiConfig.quickPrompts.slice(0, 4),
    });
  }

  if (/\b(what can you do|how do you work|help me|capabilities|commands)\b/.test(normQ) && rawTokens.length <= 6) {
    return finalize({
      intent: 'greeting',
      answer:
        `I'm ${aiConfig.assistantName}, grounded in BCC Ano Campus's live directory and authorized knowledge base. I can:\n` +
        '• Find any classroom, office, lab, or sports court and activate the 3D navigation guide\n' +
        '• Give step-by-step walking & stairwell directions from your current spot\n' +
        '• Locate the nearest restroom, stairwell, lab, or entrance\n' +
        '• Answer questions about your class schedule, campus hours, PWD ramps, and policies',
      followUps: aiConfig.quickPrompts.slice(0, 4),
    });
  }

  // 2. "Where am I?" spatial self-location
  if (/\b(where am i|my location|current location|what floor am i on|where i am)\b/.test(normQ)) {
    if (!avatar) {
      return finalize({
        intent: 'where_am_i',
        answer:
          'I can detect your campus location once you are exploring the 3D grounds. Right now, try asking for directions to any room (like RM-101 or LAB-2F)!',
      });
    }
    const landmark = findNearestLandmark(avatar, store.locations);
    const zoneLabel = avatar.inside ? FLOOR_NAMES[avatar.floor] : 'Outdoor Grounds';
    const answer = landmark
      ? `You are currently on the ${zoneLabel}, about ${landmark.dist} m from ${landmark.loc.name} (${landmark.loc.code}, ${landmark.loc.wing}).`
      : `You are currently exploring the ${zoneLabel} of BCC Ano Campus.`;
    return finalize({
      intent: 'where_am_i',
      answer,
      matchedLocations: landmark ? [formatLocationCard(landmark.loc, avatar)] : [],
      sources: landmark ? [{ type: 'location', id: landmark.loc.id, title: `${landmark.loc.name} (${landmark.loc.code})` }] : [],
      _topLoc: landmark?.loc || null,
      followUps: ['Nearest restroom from here', 'Nearest stairs from here', `What is on ${avatar.inside ? FLOOR_SHORTS[avatar.floor] : '1F'}?`],
    });
  }

  // Detect navigation / direction verbs & follow-up references
  const wantsTeleport = /\b(teleport|warp|jump to|go directly|bring me directly|instant)\b/.test(normQ);
  const wantsDirections =
    wantsTeleport ||
    /\b(how do i get|how to get|directions|direction|route|navigate|guide me|take me|bring me|walk to|path to|way to|go to|lead me)\b/.test(
      normQ
    );
  const isFollowUpRef =
    /\b(there|it|its|that room|that place|that office|that lab|same place)\b/.test(normQ) ||
    /^(directions|how far|what floor|hours|is it open|take me|go there|navigate|tell me more)$/.test(normQ);

  // 3. Student Schedule & Timetable Awareness
  const mentionsSchedule =
    /\b(my schedule|schedule|timetable|my classes|my class|next class|what class|when is my|classes today|today s class|monday|tuesday|wednesday|thursday|friday|saturday|computing|purposive|programming|mathematics|math)\b/.test(
      normQ
    );
  const scheduleExplicitlyAboutClass =
    /\b(my schedule|timetable|my classes|my class|next class|what class|when is my|classes on|class on|class today|computing|purposive|mathematics|modern world)\b/.test(
      normQ
    ) ||
    (/\b(monday|wednesday|friday|programming)\b/.test(normQ) && /\b(class|classes|schedule|where|time|what|room)\b/.test(normQ));

  if (aiConfig.enableScheduleAwareness && scheduleExplicitlyAboutClass) {
    if (!student || !timetable) {
      return finalize({
        intent: 'schedule',
        answer:
          'You are currently exploring as a guest, so no personal timetable is linked to this session. Sign in with your Student ID (for the capstone demo: ID `BCC-DEMO`) to ask about your classes and locate them automatically — or ask me directly for any room like `RM-101` or `LAB-2F`.',
        followUps: ['Directions to RM-101', 'Directions to LAB-2F', 'Campus & office hours'],
      });
    }

    const askedDay = DAYS_OF_WEEK.find(d => hasWholeTerm(normQ, d.toLowerCase()));
    const askedNext = /\b(next|upcoming|now|today)\b/.test(normQ);
    const subjectMatches = timetable.filter(item => {
      const subjNorm = normalizeText(item.subject);
      return rawTokens.some(t => t.length >= 4 && hasWholeTerm(subjNorm, t));
    });

    let selected = [];
    let headerText = '';
    if (subjectMatches.length) {
      selected = subjectMatches;
      headerText = `Here is your scheduled class for ${subjectMatches[0].subject}:`;
    } else if (askedDay) {
      selected = timetable.filter(item => item.day.toLowerCase() === askedDay.toLowerCase());
      headerText = selected.length
        ? `Your ${askedDay} class schedule (${student.name}):`
        : `You have no classes scheduled on ${askedDay} in your demo timetable.`;
    } else if (askedNext) {
      const nextCls = pickNextClass(timetable);
      if (nextCls) {
        selected = [nextCls];
        headerText = `Your next scheduled class is ${nextCls.subject}:`;
      }
    } else {
      selected = timetable;
      headerText = `Here is your weekly capstone demo timetable (${student.name}):`;
    }

    const lines = [headerText];
    const matchedLocs = [];
    const seenIds = new Set();
    let primaryLoc = null;

    for (const item of selected) {
      const loc = findLocationForScheduleRoom(store.locations, item.room);
      const locNote = loc ? ` → ${loc.name} (${loc.code}, ${loc.floorLabel})` : ` (${item.room})`;
      lines.push(`• ${item.day} · ${item.time} — ${item.subject}${locNote}`);
      if (loc && !seenIds.has(loc.id)) {
        seenIds.add(loc.id);
        matchedLocs.push(formatLocationCard(loc, avatar));
        if (!primaryLoc) primaryLoc = loc;
      }
    }

    const directions =
      primaryLoc && selected.length === 1 && aiConfig.enableSpatialDirections
        ? buildWalkingDirections(avatar, primaryLoc)
        : [];
    const suggestedAction =
      primaryLoc && selected.length === 1 && (wantsDirections || /\bwhere\b/.test(normQ)) && aiConfig.autoNavigateOnDirections
        ? { type: wantsTeleport ? 'travel' : 'navigate', code: primaryLoc.code }
        : null;

    return finalize({
      intent: 'schedule',
      answer: lines.join('\n'),
      directions,
      matchedLocations: matchedLocs,
      scheduleItems: selected,
      sources: [
        { type: 'schedule', id: `sched-${student.id}`, title: `Student Timetable (${student.id})` },
        ...(primaryLoc ? [{ type: 'location', id: primaryLoc.id, title: `${primaryLoc.name} (${primaryLoc.code})` }] : []),
      ],
      suggestedAction,
      _topLoc: primaryLoc,
    });
  }

  // 4. Nearest / Closest Facility Spatial Query
  const asksNearest = /\b(nearest|closest|nearby|around here|close to me)\b/.test(normQ);
  if (asksNearest) {
    const typeMatchers = [
      { key: 'restroom', label: 'restroom', test: l => l.id?.startsWith('cr-') || /\b(restroom|cr|toilet)\b/.test(normalizeText(l.name)) },
      { key: 'stair', label: 'stairwell', test: l => l.id?.startsWith('str-') || /\bstair/.test(normalizeText(l.name)) },
      { key: 'lab', label: 'computer lab', test: l => l.id?.startsWith('lab-') || /\bcomputer\b/.test(normalizeText(l.name)) },
      { key: 'ramp', label: 'PWD access ramp', test: l => l.id?.startsWith('ramp-') || /\bramp\b/.test(normalizeText(l.name)) },
      { key: 'guard', label: 'security guard post', test: l => l.id?.startsWith('grd-') || /\bguard\b/.test(normalizeText(l.name)) },
      { key: 'lounge', label: 'student lounge', test: l => l.id?.startsWith('lng-') || /\blounge\b/.test(normalizeText(l.name)) },
      { key: 'court', label: 'sports court', test: l => l.id?.startsWith('court-') || /\bcourt\b/.test(normalizeText(l.name)) },
      { key: 'office', label: 'office', test: l => l.category === 'office' },
      { key: 'classroom', label: 'classroom', test: l => l.category === 'classroom' },
    ];

    const matchedType = typeMatchers.find(m => canonToks.includes(m.key) || hasWholeTerm(normQ, m.label));
    const candidates = (matchedType ? store.locations.filter(matchedType.test) : store.locations.filter(l => l.id !== 'bldg-main'))
      .map(loc => ({ loc, dist: computeSpatialDistance(avatar || { x: 0, z: 9.5, floor: 0, inside: false }, loc) ?? 999 }))
      .sort((a, b) => {
        // Prefer open locations unless all are non-open
        const aClosed = a.loc.status && a.loc.status !== 'open' ? 1 : 0;
        const bClosed = b.loc.status && b.loc.status !== 'open' ? 1 : 0;
        if (aClosed !== bClosed) return aClosed - bClosed;
        return a.dist - b.dist;
      });

    if (candidates.length) {
      const top = candidates[0];
      const runnerUp = candidates[1];
      const kindLabel = matchedType ? matchedType.label : 'campus location';
      const directions = aiConfig.enableSpatialDirections ? buildWalkingDirections(avatar, top.loc) : [];
      const answerParts = [
        `The closest ${kindLabel} is ${top.loc.name} (${top.loc.code}) on the ${top.loc.floorLabel} (${top.loc.wing}), about ${top.dist} m away (${estimateWalkDuration(top.dist)}).`,
      ];
      if (runnerUp && matchedType) {
        answerParts.push(`Next closest option: ${runnerUp.loc.name} (${runnerUp.loc.code}, ~${runnerUp.dist} m).`);
      }
      const note = statusSentence(top.loc);
      if (note) answerParts.push(note);

      return finalize({
        intent: 'nearest',
        answer: answerParts.join(' '),
        directions,
        matchedLocations: candidates.slice(0, 3).map(c => formatLocationCard(c.loc, avatar)),
        sources: [{ type: 'location', id: top.loc.id, title: `${top.loc.name} (${top.loc.code})` }],
        suggestedAction: aiConfig.autoNavigateOnDirections ? { type: wantsTeleport ? 'travel' : 'navigate', code: top.loc.code } : null,
        _topLoc: top.loc,
      });
    }
  }

  // 5. Follow-up resolution (e.g., "how do i get there?", "what are its hours?", "take me there")
  const prevLoc = isFollowUpRef ? resolvePreviousLocationCode(store.locations, history, options.context) : null;
  if (prevLoc && (wantsDirections || /\b(hours|open|status|floor|where|far|distance|capacity|more|info|details)\b/.test(normQ))) {
    const dist = computeSpatialDistance(avatar, prevLoc);
    const directions = aiConfig.enableSpatialDirections && (wantsDirections || /\b(where|far|distance)\b/.test(normQ))
      ? buildWalkingDirections(avatar, prevLoc)
      : [];

    let answer = '';
    if (/\b(hours|open|closing|opening)\b/.test(normQ)) {
      answer = `${prevLoc.name} (${prevLoc.code}) operating hours: ${prevLoc.hours}. Current status: ${prevLoc.status || 'open'}.`;
    } else if (/\b(capacity|seats|big|many people)\b/.test(normQ)) {
      answer = `${prevLoc.name} (${prevLoc.code}) has a listed capacity of ${prevLoc.capacity || 'N/A'} persons and is located on the ${prevLoc.floorLabel} (${prevLoc.wing}).`;
    } else {
      const distStr = dist != null ? ` (~${dist} m, ${estimateWalkDuration(dist)})` : '';
      answer = `${prevLoc.name} (${prevLoc.code}) is on the ${prevLoc.floorLabel} (${prevLoc.wing})${distStr}. ${prevLoc.description}`;
      const note = statusSentence(prevLoc);
      if (note) answer += ` ${note}`;
    }

    return finalize({
      intent: wantsDirections ? 'directions' : 'location',
      answer,
      directions,
      matchedLocations: [formatLocationCard(prevLoc, avatar)],
      sources: [{ type: 'location', id: prevLoc.id, title: `${prevLoc.name} (${prevLoc.code})` }],
      suggestedAction:
        wantsDirections && aiConfig.autoNavigateOnDirections
          ? { type: wantsTeleport ? 'travel' : 'navigate', code: prevLoc.code }
          : null,
      _topLoc: prevLoc,
    });
  }

  // 6. Directory Listing / Floor Summary / Status Audit Queries
  const floorFilter = extractFloorFilter(normQ);
  const asksListOrSummary =
    /\b(what is on|whats on|list|all|how many|show me all|what rooms|which rooms|under maintenance|maintenance|restricted|closed)\b/.test(
      normQ
    );

  if (asksListOrSummary) {
    // Status queries (maintenance / restricted)
    if (/\b(maintenance|restricted|closed|unavailable)\b/.test(normQ)) {
      const wantedStatus = /\brestricted\b/.test(normQ) ? 'restricted' : /\bmaintenance\b/.test(normQ) ? 'maintenance' : 'non-open';
      const flagged = store.locations.filter(l =>
        wantedStatus === 'non-open' ? l.status && l.status !== 'open' : l.status === wantedStatus
      );
      if (!flagged.length) {
        return finalize({
          intent: 'directory',
          answer: `All ${store.locations.length} listed BCC Ano Campus locations are currently open and operating normally — none are marked ${wantedStatus === 'non-open' ? 'under maintenance or restricted' : wantedStatus}.`,
          sources: [{ type: 'campus_info', id: 'campus-directory', title: 'Live Campus Directory' }],
        });
      }
      const listText = flagged
        .slice(0, 8)
        .map(l => `• ${l.name} (${l.code}, ${l.floorLabel}) — ${l.status}`)
        .join('\n');
      return finalize({
        intent: 'directory',
        answer: `Found ${flagged.length} location(s) with special status:\n${listText}`,
        matchedLocations: flagged.slice(0, 4).map(l => formatLocationCard(l, avatar)),
        sources: [{ type: 'campus_info', id: 'campus-directory', title: 'Live Campus Directory' }],
      });
    }

    // Floor overview (e.g. "What is on the 2nd floor?")
    if (floorFilter !== null && !/\b(classroom \d|rm \d|\d{3})\b/.test(normQ)) {
      const floorLocs = store.locations.filter(l =>
        floorFilter === 'outdoor' ? !l.indoor : l.indoor && Number(l.floor) === floorFilter
      );
      const classrooms = floorLocs.filter(l => l.category === 'classroom');
      const offices = floorLocs.filter(l => l.category === 'office');
      const facilities = floorLocs.filter(l => l.category === 'facility' || l.category === 'building');
      const label = floorFilter === 'outdoor' ? 'Outdoor Grounds' : FLOOR_NAMES[floorFilter];

      const summaryLines = [`Here is what's on the ${label} (${floorLocs.length} locations):`];
      if (classrooms.length) {
        const first = classrooms[0].shortCode;
        const last = classrooms[classrooms.length - 1].shortCode;
        summaryLines.push(`• Classrooms (${classrooms.length}): Rooms ${first}–${last}`);
      }
      if (offices.length) {
        summaryLines.push(`• Offices (${offices.length}): ${offices.map(o => `${o.name} (${o.code})`).join(', ')}`);
      }
      if (facilities.length) {
        summaryLines.push(
          `• Facilities (${facilities.length}): ${facilities
            .slice(0, 6)
            .map(f => `${f.name} (${f.code})`)
            .join(', ')}${facilities.length > 6 ? '…' : ''}`
        );
      }

      const highlightLocs = [...offices.slice(0, 2), ...facilities.slice(0, 2)].slice(0, 3);
      return finalize({
        intent: 'directory',
        answer: summaryLines.join('\n'),
        matchedLocations: highlightLocs.map(l => formatLocationCard(l, avatar)),
        sources: [{ type: 'campus_info', id: `floor-${floorFilter}`, title: `${label} Directory` }],
        followUps: highlightLocs.slice(0, 2).map(l => `Directions to ${l.code}`),
      });
    }

    // Category summary ("how many classrooms", "list all offices", "all computer labs")
    if (/\b(how many|list|all|show)\b/.test(normQ)) {
      if (canonToks.includes('lab') || canonToks.includes('computer')) {
        const labs = store.locations.filter(l => l.id?.startsWith('lab-') || /\bcomputer\b/i.test(l.name));
        return finalize({
          intent: 'directory',
          answer:
            `BCC Ano Campus has ${labs.length} Computer Laboratories:\n` +
            labs.map(l => `• ${l.name} (${l.code}) — ${l.floorLabel}, ${l.wing} · ${l.hours}`).join('\n'),
          matchedLocations: labs.map(l => formatLocationCard(l, avatar)),
          sources: [{ type: 'campus_info', id: 'dir-labs', title: 'Live Campus Directory · Computer Labs' }],
          _topLoc: labs[0] || null,
        });
      }
      if (canonToks.includes('office')) {
        const offices = store.locations.filter(l => l.category === 'office');
        return finalize({
          intent: 'directory',
          answer:
            `There are ${offices.length} offices in the Main Academic Building:\n` +
            offices
              .slice(0, 8)
              .map(o => `• ${o.name} (${o.code}) — ${o.floorLabel}`)
              .join('\n') +
            (offices.length > 8 ? `\n…and ${offices.length - 8} more (use Find Room to browse all).` : ''),
          matchedLocations: offices.slice(0, 3).map(l => formatLocationCard(l, avatar)),
          sources: [{ type: 'campus_info', id: 'dir-offices', title: 'Live Campus Directory · Offices' }],
        });
      }
      if (canonToks.includes('classroom')) {
        const classrooms = store.locations.filter(l => l.category === 'classroom');
        return finalize({
          intent: 'directory',
          answer: `BCC Ano Campus has ${classrooms.length} lecture classrooms across 4 floors of the Main Academic Building: 1F (101–114), 2F (201–214), 3F (301–314), and 4F (401–414). Ask for any room number (like "Directions to 204") and I'll guide you straight there.`,
          sources: [{ type: 'campus_info', id: 'dir-classrooms', title: 'Live Campus Directory · Classrooms' }],
          followUps: ['Directions to 101', 'Directions to 204', 'What is on the 3rd floor?'],
        });
      }
    }
  }

  // 7. Grounded RAG Scoring: Locations + Authorized KB + Campus Info + Buildings
  const locScored = scoreLocations(store.locations, normQ, rawTokens, canonToks, floorFilter).slice(0, 3);
  const kbScored = scoreKnowledgeBase(authorizedEntries, normQ, rawTokens).slice(0, 3);

  const infoHits = [];
  const ci = store.campusInfo || {};
  if (/\b(address|located|location|where is bcc|san carlos|pangasinan)\b/.test(normQ)) {
    infoHits.push(`${ci.institutionName} (${ci.campusName}) is located at ${ci.address}.`);
  }
  if (/\b(contact|email|phone|call|number|reach)\b/.test(normQ)) {
    infoHits.push(`Official contact: ${ci.contactEmail} · Phone: ${ci.contactPhone}.`);
  }
  if (/\b(emergency|hotline|urgent)\b/.test(normQ)) {
    infoHits.push(`Emergency & security contact: ${ci.emergencyHotline}.`);
  }
  if (/\b(announcement|notice|advisory|news)\b/.test(normQ) && ci.announcementEnabled && ci.announcementText) {
    infoHits.push(`Active Campus Notice (${ci.announcementTitle}): ${ci.announcementText}`);
  }
  if (/\b(overview|about bcc|about this campus|tell me about the campus)\b/.test(normQ) && ci.overview) {
    infoHits.push(ci.overview);
  }

  const bldgHits = (store.buildings || [])
    .filter(b => {
      const bName = normalizeText(b.name);
      return (bName && normQ.includes(bName)) || rawTokens.some(t => t.length >= 4 && bName.includes(t));
    })
    .slice(0, 2);

  // Compose grounded response
  const parts = [];
  const sources = [];
  let directions = [];
  let topLoc = null;
  let intent = 'knowledge';

  const hasStrongLocation =
    locScored.length > 0 && (locScored[0].score >= 30 || wantsDirections || kbScored.length === 0);

  if (hasStrongLocation) {
    topLoc = locScored[0].loc;
    intent = wantsDirections ? 'directions' : 'location';
    const dist = computeSpatialDistance(avatar, topLoc);
    const distText = dist != null ? ` (~${dist} m, ${estimateWalkDuration(dist)})` : '';
    const statusLabel =
      topLoc.status === 'maintenance'
        ? 'Under Maintenance'
        : topLoc.status === 'restricted'
          ? 'Restricted Access'
          : 'Open';

    if (aiConfig.responseStyle === 'concise') {
      parts.push(
        `${topLoc.name} (${topLoc.code}) — ${topLoc.floorLabel}, ${topLoc.wing}${distText}. Hours: ${topLoc.hours}. Status: ${statusLabel}.`
      );
    } else if (aiConfig.responseStyle === 'detailed') {
      parts.push(
        `${topLoc.name} (${topLoc.code}) is located on the ${topLoc.floorLabel} (${topLoc.wing}, ${topLoc.building})${distText}. ${topLoc.description} Capacity: ${topLoc.capacity || 'N/A'} persons. Operating Hours: ${topLoc.hours}. Status: ${statusLabel}.`
      );
    } else {
      parts.push(
        `${topLoc.name} (${topLoc.code}) is on the ${topLoc.floorLabel} (${topLoc.wing}, ${topLoc.building})${distText}. ${topLoc.description} Hours: ${topLoc.hours} · Status: ${statusLabel}.`
      );
    }

    sources.push({ type: 'location', id: topLoc.id, title: `${topLoc.name} (${topLoc.code})` });

    if (aiConfig.enableSpatialDirections && (wantsDirections || locScored[0].score >= 34)) {
      directions = buildWalkingDirections(avatar, topLoc);
    }
  }

  if (kbScored.length > 0) {
    const primaryKb = kbScored[0].entry;
    if (aiConfig.responseStyle === 'concise' && parts.length > 0) {
      // Keep concise when a location already answered the core question
      const firstSentence = primaryKb.content.split(/(?<=[.!?])\s+/)[0];
      parts.push(firstSentence);
    } else {
      parts.push(primaryKb.content);
    }
    sources.push({ type: 'kb', id: primaryKb.id, title: primaryKb.title, category: primaryKb.category });

    if (
      aiConfig.responseStyle !== 'concise' &&
      kbScored.length > 1 &&
      kbScored[1].score >= kbScored[0].score * 0.78 &&
      parts.length < 3
    ) {
      parts.push(kbScored[1].entry.content);
      sources.push({
        type: 'kb',
        id: kbScored[1].entry.id,
        title: kbScored[1].entry.title,
        category: kbScored[1].entry.category,
      });
    }
  }

  if (infoHits.length > 0) {
    parts.push(infoHits.join(' '));
    sources.push({ type: 'campus_info', id: 'campus-profile', title: 'Official Campus Profile' });
  }

  if (bldgHits.length > 0 && parts.length === 0) {
    const b = bldgHits[0];
    parts.push(
      `${b.name} (${b.floors} ${b.floors === 1 ? 'level' : 'floors'}): ${b.description} Hours: ${b.hours}. Accessibility: ${b.accessibility}`
    );
    sources.push({ type: 'building', id: b.id, title: b.name });
  }

  const matchedLocations = locScored.map(({ loc }) => formatLocationCard(loc, avatar));

  if (parts.length === 0) {
    return finalize({
      intent: 'fallback',
      answer: aiConfig.fallbackMessage,
      sources: [],
      matchedLocations: [],
      followUps: aiConfig.quickPrompts.slice(0, 3),
      fallback: true,
    });
  }

  const suggestedAction =
    topLoc && wantsDirections && aiConfig.autoNavigateOnDirections
      ? { type: wantsTeleport ? 'travel' : 'navigate', code: topLoc.code }
      : null;

  return finalize({
    intent,
    answer: parts.join('\n\n'),
    directions,
    matchedLocations,
    sources,
    suggestedAction,
    _topLoc: topLoc,
    fallback: false,
  });
}
