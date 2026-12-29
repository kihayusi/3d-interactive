// Shared walkable stairwell definitions and elevation solver for Floors 1-4.
// Each stairwell is a switchback stair:
//   - If rightSideUp is true (matching the real central lobby stairs):
//     Enter on the RIGHT half (x >= cx) at zEntry, climb to the mid-landing (zMid..zLanding),
//     turn LEFT on the mid-landing, and climb the LEFT half (x < cx) back to zEntry.
//   - Otherwise (leftSideUp):
//     Enter on the LEFT half (x < cx), turn RIGHT on the mid-landing, climb the RIGHT half.
export const STEPS_PER_FLIGHT = 10;
export const STAIRWELLS = [
  {
    name: 'central',
    cx: 0,
    width: 3.6,
    zEntry: -9.95,
    zMid: -12.35,
    zLanding: -13.45,
    rightSideUp: true,
  },
  {
    name: 'west',
    cx: -38.8,
    width: 3.2,
    zEntry: -9.55,
    zMid: -6.65,
    zLanding: -5.45,
    rightSideUp: false,
  },
  {
    name: 'east',
    cx: 38.8,
    width: 3.2,
    zEntry: -9.55,
    zMid: -6.65,
    zLanding: -5.45,
    rightSideUp: false,
  },
];

// Find if (x, z) is inside any walkable stairwell shaft
export function findStairwell(x, z) {
  for (const s of STAIRWELLS) {
    const halfW = s.width / 2;
    const minZ = Math.min(s.zEntry, s.zLanding);
    const maxZ = Math.max(s.zEntry, s.zLanding);
    if (x >= s.cx - halfW && x <= s.cx + halfW && z >= minZ && z <= maxZ) {
      return s;
    }
  }
  return null;
}

// Compute the walkable elevation (in meters above ground floor 0) inside a stairwell,
// picking the flight (0->1, 1->2, or 2->3) closest to currentY.
export function resolveStairHeight(stair, x, z, currentY, storeyHeight) {
  const halfW = stair.width / 2 - 0.16;
  if (Math.abs(x - stair.cx) > halfW) return null;

  const dir = Math.sign(stair.zMid - stair.zEntry);
  const runLen = Math.abs(stair.zMid - stair.zEntry);
  const distFromEntry = (z - stair.zEntry) * dir;
  const maxDist = Math.abs(stair.zLanding - stair.zEntry) - 0.2;
  if (distFromEntry < 0 || distFromEntry > maxDist) return null;

  const t = Math.max(0, Math.min(1, distFromEntry / runLen));
  const onLanding = distFromEntry >= runLen;
  const onLowerFlight = stair.rightSideUp ? x >= stair.cx : x < stair.cx;

  let bestY = null;
  let bestDiff = Infinity;
  for (let f = 0; f < 3; f++) {
    let y;
    if (onLanding) {
      y = (f + 0.5) * storeyHeight;
    } else if (onLowerFlight) {
      y = (f + 0.5 * t) * storeyHeight;
    } else {
      y = (f + 1.0 - 0.5 * t) * storeyHeight;
    }
    const diff = Math.abs(y - currentY);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestY = y;
    }
  }

  // Prevent crossing flights mid-air (must walk around the mid-landing)
  if (bestY === null || bestDiff > 0.65) return null;
  return {
    y: bestY,
    floor: Math.max(0, Math.min(3, Math.round(bestY / storeyHeight))),
  };
}

// Build matching 3D switchback staircase geometry for one storey (baseY -> baseY + storeyHeight)
export function addWalkableStairGeometry(box, colors, stair, baseY, storeyHeight) {
  const stepsPerFlight = STEPS_PER_FLIGHT;
  const halfH = storeyHeight / 2;
  const stepH = halfH / stepsPerFlight;
  const flightW = stair.width / 2 - 0.06;
  const dir = Math.sign(stair.zMid - stair.zEntry);
  const runLen = Math.abs(stair.zMid - stair.zEntry);
  const stepD = runLen / stepsPerFlight;

  const lowerX = stair.cx + (stair.rightSideUp ? stair.width / 4 : -stair.width / 4);
  const upperX = stair.cx + (stair.rightSideUp ? -stair.width / 4 : stair.width / 4);
  const stepColor = colors.concreteStair ?? colors.stair;
  const soffitColor = colors.wall ?? 0xf4f4f0;

  // Flight 1 (solid concrete steps rising from zEntry to zMid)
  for (let i = 0; i < stepsPerFlight; i++) {
    const topY = baseY + (i + 1) * stepH;
    const sz = stair.zEntry + dir * (i + 0.5) * stepD;
    const h = topY - baseY;
    box(stepColor, lowerX, baseY + h / 2, sz, flightW, h, stepD + 0.03);
  }

  // Mid-landing (flat platform between zMid and zLanding at baseY + halfH)
  const landZ = (stair.zMid + stair.zLanding) / 2;
  const landD = Math.abs(stair.zLanding - stair.zMid);
  box(stepColor, stair.cx, baseY + halfH - 0.1, landZ, stair.width, 0.2, landD);
  box(soffitColor, stair.cx, baseY + halfH - 0.21, landZ, stair.width, 0.04, landD);

  // Flight 2 (upper flight rising from zMid back to zEntry, with white plastered underside soffit)
  for (let i = 0; i < stepsPerFlight; i++) {
    const topY = baseY + halfH + (i + 1) * stepH;
    const sz = stair.zMid - dir * (i + 0.5) * stepD;
    box(stepColor, upperX, topY - stepH * 0.5, sz, flightW, stepH, stepD + 0.03);
    box(soffitColor, upperX, topY - stepH * 1.15, sz, flightW + 0.02, stepH * 0.65, stepD + 0.06);
  }

  // Side guardrails (left, right, and far back edge at zLanding)
  const totalD = Math.abs(stair.zLanding - stair.zEntry);
  const midZ = (stair.zEntry + stair.zLanding) / 2;
  for (const side of [-1, 1]) {
    box(colors.stairRail, stair.cx + side * (stair.width / 2 - 0.04), baseY + storeyHeight * 0.5, midZ, 0.07, storeyHeight, totalD);
  }
  box(colors.stairRail, stair.cx, baseY + halfH + 0.55, stair.zLanding - dir * 0.04, stair.width, 1.1, 0.08);
}
