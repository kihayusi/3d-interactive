import * as T from 'three';
import { STAIRWELLS, findStairwell, STEPS_PER_FLIGHT } from '../shared/stairs.js';

const CORRIDOR_Z = -11.7;
const FRONT_ENTRANCE_OUT = { x: 0, z: 5.2 };
const FRONT_WALKWAY_Z = 9.5;
const LOBBY_HUB = { x: 0, z: -5.5 };
const LOBBY_PASS_Z = -8.1;
const LOBBY_PASS_X = 3.75;
const COURT_GATE_X = -4.5;

const MAX_RIBBON_SAMPLES = 240;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Surface-hugging elevation for floor 0 (indoor lobby, raised white porch,
// front entrance steps, portico pad, and outdoor walkways) and upper floors.
function samplePathY(x, z, floor, storeyHeight) {
  if (floor > 0) {
    return floor * storeyHeight + 0.14;
  }
  const absX = Math.abs(x);
  // Indoor ground floor (FLOOR_Y = 0.04)
  if (z < -0.55) {
    return 0.10;
  }
  // Entrance threshold transition between indoor lobby and raised porch (0.32)
  if (z < 0.15 && absX < 4.5) {
    return 0.10 + (0.38 - 0.10) * smoothstep(-0.55, 0.15, z);
  }
  // Raised white entrance porch deck (top at y = 0.32)
  if (z <= 3.55 && absX < 12.4) {
    return 0.38;
  }
  // Four wide white entrance steps descending from y = 0.32 to portico pad
  if (z <= 5.05 && absX < 3.5) {
    return 0.38 + (0.22 - 0.38) * smoothstep(3.55, 5.05, z);
  }
  // Front portico pad (top at y = 0.165), smoothly blending into outer walkways
  if (z <= 8.6 && absX < 4.5) {
    const padBlend = smoothstep(8.6, 7.2, z) * smoothstep(4.5, 3.8, absX);
    return 0.175 + (0.22 - 0.175) * padBlend;
  }
  // Campus walkways (top at y = 0.11 / 0.08) and outdoor grounds
  return 0.175;
}

// Choose the stairwell closest to the combined avatar -> destination path
function pickBestStairwell(avatarPos, destPos) {
  let best = STAIRWELLS[0];
  let bestScore = Infinity;
  for (const s of STAIRWELLS) {
    const score =
      Math.hypot(avatarPos.x - s.cx, avatarPos.z - s.zEntry) +
      Math.hypot(destPos.x - s.cx, destPos.z - s.zEntry) * 0.7;
    if (score < bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best;
}

// The central shaft interrupts the corridor on every floor. Use the open
// lobby side whenever a route enters, leaves or crosses the shaft area.
function connectFloor(pts, target, y) {
  const from = pts.at(-1);
  const lobby = p => Math.abs(p.x) < 5 && p.z > STAIRWELLS[0].zEntry;
  const add = (x, z) => pts.push({ x, z, y });
  if (lobby(from) !== lobby(target)) {
    const pass = ((lobby(from) ? target : from).x < 0 ? -1 : 1) * LOBBY_PASS_X;
    if (lobby(from)) {
      add(pass, LOBBY_PASS_Z);
      add(pass, CORRIDOR_Z);
    } else {
      add(from.x, CORRIDOR_Z);
      add(pass, CORRIDOR_Z);
      add(pass, LOBBY_PASS_Z);
    }
  } else if (!lobby(from) && Math.abs(from.x - target.x) > 0.5) {
    add(from.x, CORRIDOR_Z);
    if (from.x * target.x < 0) {
      const pass = Math.sign(from.x) * LOBBY_PASS_X;
      add(pass, CORRIDOR_Z);
      add(pass, LOBBY_PASS_Z);
      add(-pass, LOBBY_PASS_Z);
      add(-pass, CORRIDOR_Z);
    }
  }
  add(target.x, target.z);
}

function appendRoomPath(pts, dest, y) {
  const from = pts.at(-1);
  const door = dest.door;
  const target = dest.position;
  if (door && Math.hypot(from.x - target.x, from.z - target.z) > 2.6) {
    const inRoom = (from.z - door.z) * (target.z - door.z) >= 0 &&
      Math.hypot(from.x - target.x, from.z - target.z) < 5.5;
    if (!inRoom) {
      if (Math.hypot(from.x - door.x, from.z - door.z) > 2.2) {
        connectFloor(pts, { x: door.x, z: door.z > -9 ? -6 : CORRIDOR_Z }, y);
      }
      pts.push({ ...door, y });
    }
  } else if (!door) {
    connectFloor(pts, target, y);
    return;
  }
  pts.push({ ...target, y });
}

// Round sharp waypoint corners with quadratic Bezier fillets and subdivide
// segments so the ribbon flows smoothly around turns and over steps.
function buildSmoothPath(rawPoints, floor, storeyHeight, inside) {
  const cleaned = [];
  for (const p of rawPoints) {
    const prev = cleaned[cleaned.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.z - prev.z) > 0.08) {
      cleaned.push({ x: p.x, y: p.y, z: p.z });
    }
  }
  if (cleaned.length < 2) return cleaned;

  const cornerRadius = inside ? 1.05 : 1.75;
  const cornerSteps = 7;
  const filleted = [cleaned[0]];

  for (let i = 1; i < cleaned.length - 1; i++) {
    const prev = cleaned[i - 1];
    const curr = cleaned[i];
    const next = cleaned[i + 1];

    const inDx = prev.x - curr.x;
    const inDz = prev.z - curr.z;
    const inLen = Math.hypot(inDx, inDz);

    const outDx = next.x - curr.x;
    const outDz = next.z - curr.z;
    const outLen = Math.hypot(outDx, outDz);

    if (prev.y !== curr.y || curr.y !== next.y || inLen < 0.25 || outLen < 0.25) {
      filleted.push(curr);
      continue;
    }

    const dot = (inDx * outDx + inDz * outDz) / (inLen * outLen);
    // Nearly straight: no fillet needed
    if (dot < -0.985) {
      filleted.push(curr);
      continue;
    }

    const r = Math.min(cornerRadius, inLen * 0.42, outLen * 0.42);
    const ax = curr.x + (inDx / inLen) * r;
    const az = curr.z + (inDz / inLen) * r;
    const bx = curr.x + (outDx / outLen) * r;
    const bz = curr.z + (outDz / outLen) * r;

    for (let step = 0; step <= cornerSteps; step++) {
      const t = step / cornerSteps;
      const omt = 1 - t;
      const x = omt * omt * ax + 2 * omt * t * curr.x + t * t * bx;
      const z = omt * omt * az + 2 * omt * t * curr.z + t * t * bz;
      filleted.push({ x, y: curr.y, z });
    }
  }

  filleted.push(cleaned[cleaned.length - 1]);

  // Subdivide segments so surface elevation changes (steps/porch) stay smooth
  const sampled = [];
  const pushSample = (x, z, y) => {
    const prev = sampled[sampled.length - 1];
    if (prev && Math.hypot(x - prev.x, z - prev.z) < 0.04) return;
    sampled.push({
      x,
      y: z > -0.55 && y < 0.5 ? samplePathY(x, z, 0, storeyHeight) : y,
      z,
    });
  };

  pushSample(filleted[0].x, filleted[0].z, filleted[0].y);
  for (let i = 0; i < filleted.length - 1; i++) {
    const a = filleted[i];
    const b = filleted[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    if (segLen < 0.04) continue;

    // Use finer spacing across the front entrance porch & steps on ground floor
    const crossesEntrance =
      floor === 0 &&
      Math.min(a.z, b.z) < 6.0 &&
      Math.max(a.z, b.z) > -1.0;
    const maxStep = crossesEntrance ? 0.45 : inside ? 1.15 : 1.75;
    const steps = Math.max(1, Math.ceil(segLen / maxStep));

    for (let s = 1; s <= steps; s++) {
      const f = s / steps;
      pushSample(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f, a.y + (b.y - a.y) * f);
    }
  }

  // Cap sample count cleanly if a path is unusually long
  if (sampled.length > MAX_RIBBON_SAMPLES) {
    const reduced = [];
    for (let i = 0; i < MAX_RIBBON_SAMPLES; i++) {
      const idx = Math.round((i / (MAX_RIBBON_SAMPLES - 1)) * (sampled.length - 1));
      reduced.push(sampled[idx]);
    }
    return reduced;
  }

  return sampled;
}

function makeLabelTexture(code, name) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');

  // Rounded pill card
  const r = 26;
  ctx.fillStyle = 'rgba(20, 51, 43, 0.92)';
  ctx.beginPath();
  ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, r);
  ctx.fill();
  ctx.strokeStyle = '#e8c468';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Room code badge
  ctx.fillStyle = '#e8c468';
  ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, canvas.width / 2, 46);

  // Room name
  ctx.fillStyle = '#fffdf6';
  ctx.font = '600 32px system-ui, -apple-system, sans-serif';
  const clipped = name.length > 26 ? `${name.slice(0, 25)}â€¦` : name;
  ctx.fillText(clipped, canvas.width / 2, 96);

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

const RIBBON_VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;
#include <fog_pars_vertex>

void main() {
  vUv = uv;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const RIBBON_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uTotalLen;
uniform float uRibbonWidth;
uniform float uChevronSpacing;
uniform float uFlowSpeed;
uniform float uStartOffset;
uniform float uStartFade;
uniform float uEndFade;
uniform float uInside;
uniform vec3 uColorCoreDark;
uniform vec3 uColorCoreBright;
uniform vec3 uColorBorder;
uniform vec3 uColorChevron;
uniform vec3 uColorShadow;

varying vec2 vUv;
#include <fog_pars_fragment>

void main() {
  float across = abs(vUv.x - 0.5) * 2.0;
  float s = vUv.y;

  float aaAcross = clamp(fwidth(across) * 1.15, 0.012, 0.09);

  // Smooth rounded start/end taper so the ribbon begins gracefully ahead of the avatar
  float startOffset = min(uStartOffset, uTotalLen * 0.18);
  float startFadeLen = min(uStartFade, uTotalLen * 0.25);
  float endFadeLen = min(uEndFade, uTotalLen * 0.25);
  float capInset = across * across * (uRibbonWidth * 0.26);

  float startAlpha = smoothstep(startOffset + capInset, startOffset + startFadeLen + capInset, s);
  float endAlpha = smoothstep(uTotalLen - 0.06 - capInset, uTotalLen - 0.06 - endFadeLen - capInset, s);
  float lengthMask = startAlpha * endAlpha;
  if (lengthMask <= 0.002) discard;

  // Cross-section bands:
  //   0.00..0.54 : luminous emerald-teal track
  //   0.54..0.67 : crisp warm cream-gold border rails
  //   0.67..1.00 : soft deep-pine outer contact halo for high contrast on all surfaces
  float coreMask = 1.0 - smoothstep(0.54 - aaAcross, 0.54 + aaAcross, across);
  float bodyMask = 1.0 - smoothstep(0.67 - aaAcross, 0.67 + aaAcross, across);
  float borderMask = clamp(bodyMask - coreMask, 0.0, 1.0);

  float haloFalloff = 1.0 - smoothstep(0.60, 1.0, across);
  float haloAlpha = haloFalloff * haloFalloff * 0.38;

  // Base emerald track with subtle centerline lift and travelling shimmer wave
  float spineGlow = 1.0 - smoothstep(0.0, 0.54, across);
  vec3 coreColor = mix(uColorCoreDark, uColorCoreBright, 0.24 + 0.76 * spineGlow);
  float wave = 0.5 + 0.5 * sin((s - uTime * (uFlowSpeed * 1.35)) * 1.15);
  coreColor += vec3(0.05, 0.13, 0.08) * wave * spineGlow;

  // Anti-aliased animated directional chevrons pointing forward (+s)
  float chevronSlope = uRibbonWidth * 0.62;
  float scrollCoord = (s + across * chevronSlope - uTime * uFlowSpeed) / uChevronSpacing;
  float cell = fract(scrollCoord);
  float distToStroke = abs(cell - 0.5);

  float aaCell = clamp(fwidth(scrollCoord) * 1.15, 0.015, 0.12);
  float strokeHalf = 0.085;
  float chevronStroke = 1.0 - smoothstep(strokeHalf - aaCell, strokeHalf + aaCell, distToStroke);
  float chevronGlow = 1.0 - smoothstep(strokeHalf, strokeHalf + 0.20, distToStroke);

  float chevronWidthMask = 1.0 - smoothstep(0.36, 0.48, across);
  float chevronMask = chevronStroke * chevronWidthMask;
  float chevronHalo = chevronGlow * chevronWidthMask * 0.36;

  float ripple = 0.78 + 0.22 * sin((s - uTime * (uFlowSpeed * 1.55)) * 1.35);
  vec3 chevronCol = mix(uColorBorder, uColorChevron, 0.65 + 0.35 * ripple);

  vec3 trackColor = coreColor;
  trackColor = mix(trackColor, chevronCol, chevronHalo * 0.45);
  trackColor = mix(trackColor, chevronCol, chevronMask * 0.97);

  vec3 borderCol = uColorBorder * (0.94 + 0.10 * wave);
  vec3 innerColor = mix(trackColor, borderCol, borderMask);

  float bodyAlpha = mix(0.90, 0.98, max(borderMask, chevronMask)) * bodyMask;
  float finalAlpha = max(bodyAlpha, haloAlpha);
  vec3 finalColor = mix(uColorShadow, innerColor, clamp(bodyMask / max(finalAlpha, 0.001), 0.0, 1.0));

  float opacityScale = mix(0.96, 0.90, uInside);
  gl_FragColor = vec4(finalColor, finalAlpha * lengthMask * opacityScale);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export function createDestinationGuide(scene, storeyHeight = 3.625) {
  let destination = null;
  let arrived = false;

  const root = new T.Group();
  root.name = 'DestinationGuide';
  root.visible = false;
  scene.add(root);

  // --- 1. 3D Destination Beacon ---
  const beaconGroup = new T.Group();
  root.add(beaconGroup);

  const ringMat = new T.MeshBasicMaterial({
    color: 0xe8b949,
    transparent: true,
    opacity: 0.88,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const outerRing = new T.Mesh(new T.RingGeometry(0.62, 0.86, 36), ringMat);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.16;
  beaconGroup.add(outerRing);

  const pulseRingMat = new T.MeshBasicMaterial({
    color: 0x26a67b,
    transparent: true,
    opacity: 0.5,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const pulseRing = new T.Mesh(new T.RingGeometry(0.42, 0.62, 36), pulseRingMat);
  pulseRing.rotation.x = -Math.PI / 2;
  pulseRing.position.y = 0.15;
  beaconGroup.add(pulseRing);

  // Vertical glowing light pillar (tall outdoors, compact indoors)
  const beamMat = new T.MeshBasicMaterial({
    color: 0x25a176,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const beam = new T.Mesh(new T.CylinderGeometry(0.35, 0.55, 1, 20, 1, true), beamMat);
  beaconGroup.add(beam);

  // Floating diamond pin
  const pinMat = new T.MeshStandardMaterial({
    color: 0xe8b949,
    emissive: 0xc97b2b,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.3,
  });
  const pin = new T.Mesh(new T.OctahedronGeometry(0.36, 0), pinMat);
  beaconGroup.add(pin);

  // Floating 3D sprite label
  const labelMat = new T.SpriteMaterial({ transparent: true, depthTest: false });
  const labelSprite = new T.Sprite(labelMat);
  labelSprite.renderOrder = 10;
  beaconGroup.add(labelSprite);

  // --- 2. Smooth Luminous 3D Guided Wayfinding Ribbon ---
  const ribbonPositions = new Float32Array(MAX_RIBBON_SAMPLES * 2 * 3);
  const ribbonUvs = new Float32Array(MAX_RIBBON_SAMPLES * 2 * 2);
  const ribbonIndices = new Uint16Array((MAX_RIBBON_SAMPLES - 1) * 6);
  for (let i = 0; i < MAX_RIBBON_SAMPLES - 1; i++) {
    const base = i * 2;
    const out = i * 6;
    ribbonIndices[out] = base;
    ribbonIndices[out + 1] = base + 1;
    ribbonIndices[out + 2] = base + 3;
    ribbonIndices[out + 3] = base;
    ribbonIndices[out + 4] = base + 3;
    ribbonIndices[out + 5] = base + 2;
  }

  const ribbonGeo = new T.BufferGeometry();
  ribbonGeo.setAttribute('position', new T.BufferAttribute(ribbonPositions, 3).setUsage(T.DynamicDrawUsage));
  ribbonGeo.setAttribute('uv', new T.BufferAttribute(ribbonUvs, 2).setUsage(T.DynamicDrawUsage));
  ribbonGeo.setIndex(new T.BufferAttribute(ribbonIndices, 1));
  ribbonGeo.setDrawRange(0, 0);

  const ribbonMat = new T.ShaderMaterial({
    vertexShader: RIBBON_VERTEX_SHADER,
    fragmentShader: RIBBON_FRAGMENT_SHADER,
    uniforms: T.UniformsUtils.merge([
      T.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uTotalLen: { value: 1 },
        uRibbonWidth: { value: 0.9 },
        uChevronSpacing: { value: 1.45 },
        uFlowSpeed: { value: 2.35 },
        uStartOffset: { value: 0.56 },
        uStartFade: { value: 0.9 },
        uEndFade: { value: 0.85 },
        uInside: { value: 0 },
        uColorCoreDark: { value: new T.Color(0x138462) },
        uColorCoreBright: { value: new T.Color(0x27c491) },
        uColorBorder: { value: new T.Color(0xf6df9b) },
        uColorChevron: { value: new T.Color(0xfff9e2) },
        uColorShadow: { value: new T.Color(0x0d362a) },
      },
    ]),
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    fog: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const ribbonMesh = new T.Mesh(ribbonGeo, ribbonMat);
  ribbonMesh.frustumCulled = false;
  ribbonMesh.renderOrder = 2;
  root.add(ribbonMesh);

  // Subtle glowing origin halo beneath the avatar (outdoors)
  const originRingMat = new T.MeshBasicMaterial({
    color: 0x24b987,
    transparent: true,
    opacity: 0.42,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const originRing = new T.Mesh(new T.RingGeometry(0.46, 0.62, 32), originRingMat);
  originRing.rotation.x = -Math.PI / 2;
  originRing.visible = false;
  originRing.renderOrder = 2;
  root.add(originRing);

  // Intermediate stairwell beacon when navigating across floors indoors
  const stairMarker = new T.Group();
  stairMarker.visible = false;
  root.add(stairMarker);

  const stairRingMat = new T.MeshBasicMaterial({
    color: 0xe8b949,
    transparent: true,
    opacity: 0.82,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const stairRing = new T.Mesh(new T.RingGeometry(0.36, 0.54, 28), stairRingMat);
  stairRing.rotation.x = -Math.PI / 2;
  stairRing.renderOrder = 2;
  stairMarker.add(stairRing);

  const stairArrowMat = new T.MeshStandardMaterial({
    color: 0xf0c75e,
    emissive: 0xc97b2b,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.25,
  });
  const stairArrow = new T.Mesh(new T.ConeGeometry(0.22, 0.42, 4), stairArrowMat);
  stairMarker.add(stairArrow);

  const camForward = new T.Vector3();

  const stairClearance = storeyHeight / (2 * STEPS_PER_FLIGHT) + 0.065;

  function computeWaypoints(avatarPos, currentFloor, inside) {
    const dest = destination;
    const pts = [];
    const curY = samplePathY(avatarPos.x, avatarPos.z, currentFloor, storeyHeight);
    const destY = samplePathY(dest.position.x, dest.position.z, dest.floor, storeyHeight);

    pts.push({ x: avatarPos.x, y: curY, z: avatarPos.z });

    if (inside) {
      const stair = findStairwell(avatarPos.x, avatarPos.z);
      const height = Math.round((avatarPos.y - 0.13) / storeyHeight * 1e6) / 1e6;
      const moving = stair && Math.abs(height - currentFloor) > 1e-6;
      const goal = dest.indoor ? dest.floor : 0;
      if (moving || currentFloor !== goal) {
        if (moving) pts[0].y = avatarPos.y - 0.13 + stairClearance;
        return viaStairs(pts, stair ?? pickBestStairwell(avatarPos, dest.indoor ? dest.position : LOBBY_HUB),
          moving ? height : currentFloor, moving);
      }
    }

    if (!dest.indoor) {
      // Destination is outdoors
      if (!inside) {
        if (avatarPos.z < FRONT_WALKWAY_Z - 1.0 && Math.abs(avatarPos.x) > 4.2 && dest.position.z > 14) {
          pts.push({ x: avatarPos.x, y: curY, z: FRONT_WALKWAY_Z });
          pts.push({ x: 0, y: curY, z: FRONT_WALKWAY_Z });
        }
        // Route through the aligned west court gates instead of cutting across fences
        if (dest.id?.startsWith('court-') && dest.entry && avatarPos.z < dest.entry.z - 1.0) {
          if (avatarPos.z < 31.5) {
            pts.push({ x: 0, y: curY, z: 32.0 });
          }
          if (avatarPos.z < 34.0) {
            pts.push({ x: COURT_GATE_X, y: curY, z: 34.4 });
          }
          pts.push({ x: dest.entry.x, y: destY, z: dest.entry.z });
        }
        pts.push({ x: dest.position.x, y: destY, z: dest.position.z });
        return { points: pts, hint: null, nextTarget: pts[1] ?? dest.position, stairTarget: null };
      }
      // Currently inside -> head to ground floor then front entrance
      // On 1F heading outside: route around central staircase through side lobby arch
      if (Math.abs(avatarPos.x) > 5.2 && Math.abs(avatarPos.z - CORRIDOR_Z) > 2.2) {
        pts.push({ x: avatarPos.x, y: curY, z: CORRIDOR_Z });
      }
      if (avatarPos.z < -9.2) {
        const passX = avatarPos.x < 0 ? -LOBBY_PASS_X : LOBBY_PASS_X;
        pts.push({ x: passX, y: curY, z: CORRIDOR_Z });
        pts.push({ x: passX, y: curY, z: LOBBY_PASS_Z });
      }
      if (avatarPos.z < LOBBY_HUB.z - 0.6) {
        pts.push({ x: LOBBY_HUB.x, y: curY, z: LOBBY_HUB.z });
      }
      pts.push({ x: FRONT_ENTRANCE_OUT.x, y: 0.22, z: FRONT_ENTRANCE_OUT.z });
      pts.push({ x: dest.position.x, y: destY, z: dest.position.z });
      return {
        points: pts,
        hint: 'Head out through the Main Entrance',
        nextTarget: pts[1] ?? dest.position,
        stairTarget: null,
      };
    }

    // Destination is indoors
    if (!inside) {
      // Outdoors -> Main Entrance -> Lobby -> destination or stairs
      const alreadyOnPorch = Math.abs(avatarPos.x) <= 3.5 && avatarPos.z <= FRONT_ENTRANCE_OUT.z + 0.2;
      if (!alreadyOnPorch) {
        if (Math.abs(avatarPos.x) > 4.2 && avatarPos.z < FRONT_WALKWAY_Z - 0.8) {
          pts.push({ x: avatarPos.x, y: curY, z: FRONT_WALKWAY_Z });
          pts.push({ x: 0, y: curY, z: FRONT_WALKWAY_Z });
        }
        pts.push({ x: FRONT_ENTRANCE_OUT.x, y: 0.22, z: FRONT_ENTRANCE_OUT.z });
      }
      pts.push({ x: LOBBY_HUB.x, y: 0.10, z: LOBBY_HUB.z });
      if (dest.floor > 0) {
        return viaStairs(pts, STAIRWELLS[0], 0, false);
      }
      if (dest.door) {
        const passX = dest.door.x < 0 ? -LOBBY_PASS_X : LOBBY_PASS_X;
        pts.push({ x: passX, y: 0.10, z: LOBBY_PASS_Z });
        pts.push({ x: passX, y: 0.10, z: CORRIDOR_Z });
        pts.push({ x: dest.door.x, y: 0.10, z: CORRIDOR_Z });
        pts.push({ x: dest.door.x, y: 0.10, z: dest.door.z });
      }
      pts.push({ x: dest.position.x, y: 0.10, z: dest.position.z });
      return {
        points: pts,
        hint: 'Enter through the Main Entrance',
        nextTarget: alreadyOnPorch ? LOBBY_HUB : FRONT_ENTRANCE_OUT,
        stairTarget: null,
      };
    }

    appendRoomPath(pts, dest, curY);
    return { points: pts, hint: null, nextTarget: pts[1], stairTarget: null };
  }

  function viaStairs(pts, stair, level, onStairs) {
    const dest = destination;
    const goal = dest.indoor ? dest.floor : 0;
    const direction = Math.sign(goal - level);
    const { cx, width, rightSideUp, zEntry, zMid, zLanding } = stair;
    const offset = direction * (rightSideUp ? 1 : -1) * width / 4;
    const startX = cx + offset;
    const endX = cx - offset;
    const turnZ = (zMid + zLanding) / 2;
    const approachZ = zEntry - Math.sign(zMid - zEntry) * 0.85;
    const outside = pts.length > 1;
    const from = pts.at(-1);
    const start = { x: startX, z: approachZ, y: from.y };
    const atEntry = Math.abs(from.x - startX) < width / 4 &&
      Math.abs(from.z - zEntry) <= Math.abs(approachZ - zEntry);
    if (!onStairs && !atEntry) {
      connectFloor(pts, start, from.y);
    }
    // The movement solver rounds to the next floor halfway up. Keep following
    // the current switchback until the avatar actually clears the second flight.
    let f = direction > 0 ? Math.floor(level) : Math.ceil(level);
    for (; f !== goal; f += direction) {
      const mid = f + direction * 0.5;
      // Clear the leading edge of each tread.
      const add = (x, z, h) => pts.push({ x, z, y: h * storeyHeight + stairClearance });
      const progress = (level - mid) * direction;
      if (progress < 0) {
        if ((level - f) * direction <= 0) add(startX, zEntry, f);
        add(startX, zMid, mid);
        add(startX, turnZ, mid);
      }
      if (progress <= 0) {
        add(endX, turnZ, mid);
        add(endX, zMid, mid);
      }
      add(endX, zEntry, f + direction);
      const y = samplePathY(endX, approachZ, f + direction, storeyHeight);
      pts.push({ x: endX, z: approachZ, y });
      if (f + direction !== goal) pts.push({ x: startX, z: approachZ, y });
    }
    const exit = pts.at(-1);
    if (dest.indoor) appendRoomPath(pts, dest, exit.y);
    else {
      connectFloor(pts, LOBBY_HUB, exit.y);
      pts.push({ ...FRONT_ENTRANCE_OUT, y: 0.22 }, { ...dest.position, y: samplePathY(dest.position.x, dest.position.z, 0, storeyHeight) });
    }
    const target = dest.indoor ? dest.floorLabel : 'Ground Floor (1F)';
    return {
      points: pts,
      hint: outside ? `Enter Main Building, then take stairs up to ${target}` :
        `Take ${stair.name} stairs ${direction > 0 ? 'up' : 'down'} to ${target}`,
      nextTarget: pts.find(p => Math.hypot(p.x - pts[0].x, p.z - pts[0].z) > 0.35),
      stairTarget: onStairs || outside || atEntry ? null : { ...start, direction },
    };
  }

  function updateRibbonGeometry(samples, ribbonWidth) {
    const n = samples.length;
    if (n < 2) {
      ribbonGeo.setDrawRange(0, 0);
      return 0;
    }

    const halfW = ribbonWidth * 0.5;
    let totalLen = 0;

    for (let i = 0; i < n; i++) {
      const p = samples[i];
      if (i > 0) {
        const prev = samples[i - 1];
        totalLen += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z);
      }

      // Compute smooth horizontal tangent and mitered perpendicular right vector
      let inX = 0;
      let inZ = 0;
      let outX = 0;
      let outZ = 0;
      let hasIn = false;
      let hasOut = false;

      if (i > 0) {
        const prev = samples[i - 1];
        const dx = p.x - prev.x;
        const dz = p.z - prev.z;
        const len = Math.hypot(dx, dz);
        if (len > 1e-4) {
          inX = dx / len;
          inZ = dz / len;
          hasIn = true;
        }
      }
      if (i < n - 1) {
        const next = samples[i + 1];
        const dx = next.x - p.x;
        const dz = next.z - p.z;
        const len = Math.hypot(dx, dz);
        if (len > 1e-4) {
          outX = dx / len;
          outZ = dz / len;
          hasOut = true;
        }
      }

      let tx = (hasIn ? inX : 0) + (hasOut ? outX : 0);
      let tz = (hasIn ? inZ : 0) + (hasOut ? outZ : 0);
      let tLen = Math.hypot(tx, tz);
      if (tLen < 1e-4) {
        tx = hasOut ? outX : hasIn ? inX : 0;
        tz = hasOut ? outZ : hasIn ? inZ : -1;
        tLen = Math.hypot(tx, tz) || 1;
      }
      tx /= tLen;
      tz /= tLen;

      // Gentle miter compensation keeps uniform ribbon width through curves
      let miter = 1;
      if (hasIn && hasOut) {
        const dot = Math.max(0.74, inX * tx + inZ * tz);
        miter = 1 / dot;
      }

      const rx = -tz * halfW * miter;
      const rz = tx * halfW * miter;

      const vLeft = i * 2;
      const vRight = vLeft + 1;

      ribbonPositions[vLeft * 3] = p.x - rx;
      ribbonPositions[vLeft * 3 + 1] = p.y;
      ribbonPositions[vLeft * 3 + 2] = p.z - rz;

      ribbonPositions[vRight * 3] = p.x + rx;
      ribbonPositions[vRight * 3 + 1] = p.y;
      ribbonPositions[vRight * 3 + 2] = p.z + rz;

      ribbonUvs[vLeft * 2] = 0;
      ribbonUvs[vLeft * 2 + 1] = totalLen;

      ribbonUvs[vRight * 2] = 1;
      ribbonUvs[vRight * 2 + 1] = totalLen;
    }

    for (const attribute of [ribbonGeo.attributes.position, ribbonGeo.attributes.uv]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, n * 2 * attribute.itemSize);
      attribute.needsUpdate = true;
    }
    ribbonGeo.setDrawRange(0, (n - 1) * 6);
    return totalLen;
  }

  let route;
  const routeOrigin = new T.Vector3();

  function setDestination(place) {
    route = null;
    destination = place;
    arrived = false;
    if (!place) {
      root.visible = false;
      return;
    }

    root.visible = true;
    beaconGroup.position.set(place.position.x, place.floor * storeyHeight, place.position.z);

    const localRingY =
      samplePathY(place.position.x, place.position.z, place.floor, storeyHeight) -
      place.floor * storeyHeight;
    outerRing.position.y = localRingY + 0.015;
    pulseRing.position.y = localRingY + 0.008;

    // Adjust beacon scale for indoor vs outdoor visibility
    if (place.indoor) {
      beam.scale.set(0.65, 3.1, 0.65);
      beam.position.y = 1.6;
      pin.scale.setScalar(0.72);
      labelSprite.scale.set(2.3, 0.65, 1);
      labelSprite.position.set(0, 2.55, 0);
    } else {
      beam.scale.set(1.3, 14, 1.3);
      beam.position.y = 7.0;
      pin.scale.setScalar(1.45);
      labelSprite.scale.set(6.2, 1.75, 1);
      labelSprite.position.set(0, 5.2, 0);
    }

    if (labelMat.map) labelMat.map.dispose();
    labelMat.map = makeLabelTexture(place.code, place.name);
    labelMat.needsUpdate = true;
  }

  function clearDestination() {
    setDestination(null);
  }

  function update(time, dt, avatarPos, currentFloor, inside, activeCamera) {
    if (!destination) return null;

    const t = time * 0.001;
    const sameFloor = !destination.indoor ? !inside && currentFloor === 0 : currentFloor === destination.floor;
    const dx = destination.position.x - avatarPos.x;
    const dz = destination.position.z - avatarPos.z;
    const horizontalDist = Math.hypot(dx, dz);
    const totalDist = Math.hypot(dx, destination.position.y - (avatarPos.y - 0.13), dz);

    const arrivalRadius = destination.indoor ? 2.6 : 4.2;
    if (sameFloor && Math.abs(avatarPos.y - 0.13 - currentFloor * storeyHeight) < 0.2 && horizontalDist <= arrivalRadius) {
      arrived = true;
    } else if (horizontalDist > arrivalRadius + 1.5 || !sameFloor) {
      arrived = false;
    }

    // Animate beacon
    const basePinY = destination.indoor ? 1.85 : 3.2;
    pin.position.y = basePinY + Math.sin(t * 2.8) * 0.18;
    pin.rotation.y = t * 1.4;

    const pulse = (t * 0.85) % 1;
    pulseRing.scale.setScalar(1 + pulse * (destination.indoor ? 1.4 : 2.6));
    pulseRingMat.opacity = (1 - pulse) * 0.62;
    ringMat.color.setHex(arrived ? 0x26a67b : 0xe8b949);

    // Hide label when right inside the beacon so it doesn't clutter first-person view
    labelSprite.visible = !(inside && horizontalDist < 3.2);

    // Camera rotation and animated chevrons don't change the route geometry.
    if (!route || !routeOrigin.equals(avatarPos) || route.floor !== currentFloor || route.inside !== inside) {
      routeOrigin.copy(avatarPos);
      route = { ...computeWaypoints(avatarPos, currentFloor, inside), floor: currentFloor, inside };
    }
    const { points, hint, nextTarget, stairTarget } = route;

    if (arrived || points.length < 2) {
      ribbonGeo.setDrawRange(0, 0);
      originRing.visible = false;
      stairMarker.visible = false;
    } else {
      const camDist = activeCamera.position.distanceTo(avatarPos);
      const ribbonWidth = inside
        ? 0.48
        : T.MathUtils.clamp(0.76 + (camDist - 18) * 0.006, 0.76, 1.32);

      if (route.width === undefined || Math.abs(route.width - ribbonWidth) > 0.0001) {
        route.samples ??= buildSmoothPath(points, currentFloor, storeyHeight, inside);
        route.totalLen = updateRibbonGeometry(route.samples, ribbonWidth);
        route.width = ribbonWidth;
      }
      const totalLen = route.totalLen;

      const u = ribbonMat.uniforms;
      u.uTime.value = t;
      u.uTotalLen.value = Math.max(totalLen, 0.01);
      u.uRibbonWidth.value = ribbonWidth;
      u.uChevronSpacing.value = inside ? 0.92 : Math.max(1.35, ribbonWidth * 1.55);
      u.uFlowSpeed.value = inside ? 1.85 : 2.55;
      u.uStartOffset.value = inside ? 0.14 : 0.56;
      u.uStartFade.value = inside ? 0.45 : 0.65;
      u.uEndFade.value = stairTarget ? 0.55 : inside ? 0.75 : 1.05;
      u.uInside.value = inside ? 1.0 : 0.0;

      // Grounded luminous origin halo beneath the avatar outdoors
      if (!inside && totalLen > 1.2) {
        originRing.visible = true;
        const originY = samplePathY(avatarPos.x, avatarPos.z, currentFloor, storeyHeight);
        originRing.position.set(avatarPos.x, originY + 0.005, avatarPos.z);
        const breath = 1 + Math.sin(t * 3.0) * 0.08;
        originRing.scale.setScalar(breath);
        originRingMat.opacity = 0.34 + Math.sin(t * 3.0) * 0.08;
      } else {
        originRing.visible = false;
      }

      // Highlight the target stairwell entry when guiding across floors indoors
      if (stairTarget && inside) {
        const stairY = samplePathY(stairTarget.x, stairTarget.z, currentFloor, storeyHeight);
        stairMarker.visible = true;
        stairMarker.position.set(stairTarget.x, stairY, stairTarget.z);
        stairRing.scale.setScalar(1 + Math.sin(t * 3.4) * 0.12);
        stairArrow.position.y = 0.78 + Math.sin(t * 3.6) * 0.14;
        stairArrow.rotation.z = stairTarget.direction > 0 ? 0 : Math.PI;
        stairArrow.rotation.y = t * 1.6;
      } else {
        stairMarker.visible = false;
      }
    }

    // Compute camera-relative bearing to the immediate next waypoint
    activeCamera.getWorldDirection(camForward);
    const camAngle = Math.atan2(camForward.x, camForward.z);
    const steer = nextTarget ?? destination.position;
    const targetAngle = Math.atan2(steer.x - avatarPos.x, steer.z - avatarPos.z);
    const bearingRad = camAngle - targetAngle;

    return {
      destination,
      distance: Math.round(totalDist),
      arrived,
      floorDiff: destination.floor - currentFloor,
      hint: arrived ? `You've arrived at ${destination.name}` : hint,
      bearingRad,
    };
  }

  return {
    setDestination,
    clearDestination,
    getDestination: () => destination,
    update,
  };
}
