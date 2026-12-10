import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { createCampusDirectory } from '../src/shared/campus-directory.js';
import { askCampusAI, DEFAULT_AI_CONFIG, normalizeAiConfig } from './campus-ai-engine.mjs';
import { CampusStoreError, createCampusStore } from './campus-store.mjs';

import { ROOM_LAYOUTS, isModeledClassroom } from '../src/shared/room-layouts.js';

const STOREY_HEIGHT = 2.5 * 1.45; // Matches main.js (3.625)

// =========================================================================
// STUDENT AUTH (existing capstone demo flow)
// =========================================================================
const student = { id: 'BCC-DEMO', name: 'Demo Student' };
const timetable = [
  { day: 'Monday', time: '08:00–09:30', subject: 'Introduction to Computing', room: 'DEMO-101' },
  { day: 'Monday', time: '10:00–11:30', subject: 'Purposive Communication', room: 'DEMO-102' },
  { day: 'Wednesday', time: '09:00–11:00', subject: 'Computer Programming', room: 'DEMO-LAB' },
  { day: 'Friday', time: '13:00–14:30', subject: 'Mathematics in the Modern World', room: 'DEMO-103' },
];
const schedules = new Map([[student.id, timetable]]);

// =========================================================================
// DEFAULT SEED DATA (anchored to BCC Ano Campus)
// =========================================================================
function defaultLocationDescription(item) {
  if (item.category === 'classroom') {
    return `Standard lecture classroom on the ${item.floorLabel} (${item.wing}) of the Main Academic Building, equipped with student seating, whiteboard, and natural corridor ventilation.`;
  }
  if (item.id === 'bldg-main') {
    return 'Four-storey central academic hub of Binalatongan Community College (Ano Campus), housing 56 classrooms, administrative offices, three computer laboratories, lounges, and accessible entrances.';
  }
  if (item.id === 'ent-main') {
    return 'Primary pedestrian arrival portico and ceremonial steps leading directly into the Ground Floor Main Lobby.';
  }
  if (item.id.startsWith('ramp-')) {
    return 'Wheelchair-accessible concrete slope with handrails providing step-free access to the Ground Floor portico.';
  }
  if (item.id.startsWith('court-')) {
    return `Outdoor recreational and physical education ${item.name.toLowerCase()} located in the South Sports Area.`;
  }
  if (item.id === 'info-1f') {
    return 'Front-line campus reception and visitor assistance counter in the Main Lobby for inquiries, directions, and student guidance.';
  }
  if (item.id === 'ksk-1f') {
    return 'Interactive self-service portal kiosk inside the Main Lobby for quick student inquiries and campus navigation.';
  }
  if (item.id === 'ssc-455') {
    return 'Supreme Student Council feedback and suggestion station (Code 455) located in the Main Lobby.';
  }
  if (item.id.startsWith('lab-')) {
    return `Dedicated IT and programming computer laboratory on the ${item.floorLabel}, used for hands-on computing coursework and practical exams.`;
  }
  if (item.id.includes('vp')) {
    return `Executive administrative office of the Vice President on the ${item.floorLabel} (${item.wing}).`;
  }
  if (item.id.includes('pr')) {
    return `Executive administrative office of the College President on the ${item.floorLabel} (${item.wing}).`;
  }
  if (item.id.includes('emp')) {
    return `Faculty and staff workspace on the ${item.floorLabel} (${item.wing}).`;
  }
  if (item.id.startsWith('grd-')) {
    return 'Campus security checkpoint stationed beside the front lobby entrance for visitor log-in and campus safety.';
  }
  if (item.id.startsWith('cr-')) {
    return `Restroom and utility facilities serving the ${item.wing} on the ${item.floorLabel}.`;
  }
  if (item.id.startsWith('str-')) {
    return `Multi-floor staircase connecting all four levels of the Main Academic Building (${item.wing}).`;
  }
  if (item.id.startsWith('lob-')) {
    return `Central gathering and circulation hall on the ${item.floorLabel} with seating and corridor access.`;
  }
  if (item.id.startsWith('lng-')) {
    return 'Student and visitor waiting lounge with seating inside the Ground Floor lobby.';
  }
  return `Campus ${item.category} located at ${item.building}, ${item.floorLabel} (${item.wing}).`;
}

function defaultLocationCapacity(item) {
  if (item.category === 'classroom') return 45;
  if (item.id.startsWith('lab-')) return 40;
  if (item.category === 'office') return 12;
  if (item.id.startsWith('court-')) return 60;
  if (item.id === 'bldg-main') return 2500;
  return 25;
}

function defaultLocationHours(item) {
  if (item.id.startsWith('grd-')) return '24/7 Security Post';
  if (item.category === 'office') return 'Mon–Fri, 08:00 AM – 05:00 PM';
  if (item.id.startsWith('lab-')) return 'Mon–Sat, 07:30 AM – 06:00 PM';
  if (item.id.startsWith('court-')) return 'Mon–Sat, 06:30 AM – 07:00 PM';
  return 'Mon–Sat, 07:00 AM – 08:00 PM';
}

function createInitialStore(adminId) {
  const now = new Date().toISOString();
  const baseLocations = createCampusDirectory(STOREY_HEIGHT).map(item => ({
    ...item,
    description: defaultLocationDescription(item),
    capacity: defaultLocationCapacity(item),
    hours: defaultLocationHours(item),
    status: 'open', // open | maintenance | restricted
    isDefault: true,
    updatedAt: now,
  }));

  const buildings = [
    {
      id: 'bldg-main-record',
      code: 'BLDG-MAIN',
      name: 'Main Academic Building',
      floors: 4,
      wingCount: 2,
      status: 'open',
      hours: 'Mon–Sat, 07:00 AM – 08:00 PM',
      accessibility: 'Step-free PWD Access Ramps on both West and East front portico sides; central and wing stairwells serve 1F–4F.',
      description: 'Primary four-storey academic and administrative edifice of BCC Ano Campus containing 56 lecture classrooms (101–414), executive offices, employee work areas, and three computer laboratories (2F–4F).',
      updatedAt: now,
    },
    {
      id: 'bldg-sports-grounds',
      code: 'GROUNDS-SPORTS',
      name: 'Campus Sports Grounds',
      floors: 1,
      wingCount: 1,
      status: 'open',
      hours: 'Mon–Sat, 06:30 AM – 07:00 PM',
      accessibility: 'Level outdoor walkways from the main promenade to the South Sports Area.',
      description: 'Open-air athletic complex south of the Main Academic Building featuring full-size Badminton, Volleyball, and Basketball courts for PE classes and student athletics.',
      updatedAt: now,
    },
    {
      id: 'bldg-front-plaza',
      code: 'GROUNDS-PLAZA',
      name: 'Front Portico & Campus Grounds',
      floors: 1,
      wingCount: 1,
      status: 'open',
      hours: 'Daily, 06:00 AM – 08:30 PM',
      accessibility: 'Paved central plaza with dual PWD ramps and shaded bench seating.',
      description: 'Landscaped campus approach leading to the Main Entrance & Portico, framed by shaded benches, greenery, and campus signage.',
      updatedAt: now,
    },
  ];

  const campusInfo = {
    campusName: 'BCC Ano Campus',
    institutionName: 'Binalatongan Community College',
    tagline: 'Interactive 3D Wayfinding & Campus Information Hub',
    address: 'Brgy. Ano, San Carlos City, Pangasinan, Philippines',
    operatingHours: 'Monday – Saturday, 07:00 AM – 08:00 PM',
    officeHours: 'Monday – Friday, 08:00 AM – 05:00 PM (Administrative Offices)',
    contactEmail: 'info@bcc-ano.edu.ph',
    contactPhone: '(075) 632-0148 (Demo Directory)',
    emergencyHotline: 'Campus Security Desk · Ground Floor Lobby (GRD-1W / GRD-1E)',
    overview: 'Binalatongan Community College — Ano Campus serves incoming and current college students with four floors of academic classrooms, specialized IT computer laboratories, executive and student service offices, and outdoor athletic courts.',
    announcementEnabled: true,
    announcementTitle: 'Campus Explorer Notice',
    announcementText: 'Welcome to BCC Ano Campus! Use Find Room (/) or ask the AI Campus Assistant to get verified room directions and campus information.',
    updatedAt: now,
    updatedBy: adminId,
  };

  const knowledgeBase = [
    {
      id: 'kb-campus-hours',
      title: 'Campus & Administrative Office Hours',
      category: 'Campus Facilities',
      audience: 'All',
      status: 'authorized',
      keywords: ['hours', 'open', 'schedule', 'time', 'office hours', 'closing', 'opening'],
      content: 'BCC Ano Campus grounds and academic classrooms are open Monday to Saturday from 7:00 AM to 8:00 PM. Administrative offices (Information Desk, Office Rooms 1 & 2, Employee Areas, and Executive Offices) operate Monday to Friday from 8:00 AM to 5:00 PM. Security Guard Posts at the front lobby are manned 24/7.',
      updatedAt: now,
      updatedBy: adminId,
    },
    {
      id: 'kb-floor-directory',
      title: 'Main Academic Building Floor Guide (1F–4F)',
      category: 'Wayfinding & Rooms',
      audience: 'All',
      status: 'authorized',
      keywords: ['floors', 'building', 'layout', 'where', 'rooms', 'classrooms', 'map', 'stairs'],
      content: 'The Main Academic Building has 4 floors with 14 classrooms per floor: Ground Floor (1F) has Rooms 101–114, Main Lobby, Information Desk, Self-Service Kiosk, SSC Suggestion Box (Code 455), Guard Areas, and Office Rooms 1 & 2. Floors 2F, 3F, and 4F each feature Rooms 201–214, 301–314, and 401–414 respectively, plus a Central North Computer Room (LAB-2F, LAB-3F, LAB-4F), Executive Offices, and West/East Restrooms. Access upper floors via the Main Central Staircase, West Stairwell, or East Stairwell.',
      updatedAt: now,
      updatedBy: adminId,
    },
    {
      id: 'kb-computer-labs',
      title: 'Computer Laboratories & IT Rooms',
      category: 'Campus Facilities',
      audience: 'Students',
      status: 'authorized',
      keywords: ['computer', 'lab', 'laboratory', 'programming', 'pc', 'it', 'demo-lab'],
      content: 'Computer Rooms are located in the Central North section of the 2nd Floor (LAB-2F), 3rd Floor (LAB-3F), and 4th Floor (LAB-4F) of the Main Academic Building. They are open Monday to Saturday, 7:30 AM – 6:00 PM for scheduled IT and Computer Programming classes. Please observe lab guidelines: no food or drinks inside, and log out of workstations after use.',
      updatedAt: now,
      updatedBy: adminId,
    },
    {
      id: 'kb-accessibility',
      title: 'PWD Accessibility & Step-Free Entrances',
      category: 'Policies & Guidelines',
      audience: 'All',
      status: 'authorized',
      keywords: ['pwd', 'wheelchair', 'ramp', 'accessible', 'accessibility', 'entrance'],
      content: 'Step-free access into the Main Academic Building is available via two PWD Access Ramps located along the front facade: West PWD Ramp (RAMP-W) and East PWD Ramp (RAMP-E). Students or visitors needing ground-floor assistance can coordinate directly with the Information Desk (INFO-1F) or Guard Areas inside the Main Lobby.',
      updatedAt: now,
      updatedBy: adminId,
    },
    {
      id: 'kb-student-services',
      title: 'Student Services, Inquiries & SSC Code 455',
      category: 'Student Services',
      audience: 'Students',
      status: 'authorized',
      keywords: ['inquiry', 'help', 'info desk', 'kiosk', 'ssc', 'suggestion', 'code 455', 'student council'],
      content: 'For general inquiries, room directions, and campus assistance, visit the Information Desk (INFO-1F) or use the Self-Service Kiosk (KSK-1F) in the Ground Floor Main Lobby. Student feedback and suggestions can be submitted at the Supreme Student Council Suggestion Box (SSC-455) right beside the lobby counter.',
      updatedAt: now,
      updatedBy: adminId,
    },
    {
      id: 'kb-sports-courts',
      title: 'Outdoor Sports Courts & Recreation Guidelines',
      category: 'Campus Facilities',
      audience: 'Students',
      status: 'authorized',
      keywords: ['sports', 'basketball', 'volleyball', 'badminton', 'court', 'pe', 'recreation'],
      content: 'BCC Ano Campus features three outdoor sports courts in the South Sports Area: the Badminton Court (COURT-BDM), Volleyball Court (COURT-VBL), and Basketball Court (COURT-BKB). Courts are open Monday to Saturday from 6:30 AM to 7:00 PM, with priority given to scheduled Physical Education classes and recognized student varsity practices.',
      updatedAt: now,
      updatedBy: adminId,
    },
    {
      id: 'kb-visitor-security',
      title: 'Campus Safety, ID Policy & Visitor Entry',
      category: 'Policies & Guidelines',
      audience: 'All',
      status: 'authorized',
      keywords: ['security', 'guard', 'id', 'visitor', 'guest', 'safety', 'emergency'],
      content: 'All students should wear their official BCC ID while on campus. Guests and visitors must check in at the West or East Guard Area (GRD-1W / GRD-1E) upon entering the Main Entrance & Portico. For emergencies or lost-and-found items, report immediately to the Ground Floor Guard Desk or Information Desk.',
      updatedAt: now,
      updatedBy: adminId,
    },
    {
      id: 'kb-draft-orientation',
      title: 'Upcoming Semester Orientation Draft Notes',
      category: 'Schedules & Events',
      audience: 'Students',
      status: 'draft',
      keywords: ['orientation', 'freshmen', 'welcome week', 'registration'],
      content: 'Draft placeholder for upcoming freshmen orientation schedule. Pending final date confirmation from the Office of Student Affairs before authorizing for the AI Campus Assistant.',
      updatedAt: now,
      updatedBy: adminId,
    },
  ];

  const auditLog = [
    {
      id: `aud-${Date.now()}`,
      timestamp: now,
      actor: 'SYSTEM',
      action: 'INITIALIZE',
      module: 'Campus Store',
      summary: `Initialized BCC Ano Campus directory (${baseLocations.length} locations), ${buildings.length} buildings, and ${knowledgeBase.length} AI knowledge base entries.`,
    },
  ];

  return {
    version: 1,
    campusInfo,
    buildings,
    locations: baseLocations,
    knowledgeBase,
    aiConfig: {
      ...DEFAULT_AI_CONFIG,
      updatedAt: now,
      updatedBy: adminId,
    },
    aiLogs: [],
    auditLog,
  };
}

function appendAudit(store, actor, action, moduleName, summary) {
  store.auditLog.unshift({
    id: `aud-${Date.now()}-${randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
    actor,
    action,
    module: moduleName,
    summary,
  });
  if (store.auditLog.length > 60) {
    store.auditLog.length = 60;
  }
}

function appendAiLog(store, entry) {
  if (!Array.isArray(store.aiLogs)) store.aiLogs = [];
  store.aiLogs.unshift({
    id: `ailog-${Date.now()}-${randomBytes(2).toString('hex')}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (store.aiLogs.length > 60) {
    store.aiLogs.length = 60;
  }
}

function computeAiAnalytics(store) {
  const logs = Array.isArray(store.aiLogs) ? store.aiLogs : [];
  const total = logs.length;
  const fallbacks = logs.filter(l => l.fallback).length;
  const grounded = total - fallbacks;
  const intentCounts = {};
  for (const log of logs) {
    const key = log.intent || 'knowledge';
    intentCounts[key] = (intentCounts[key] || 0) + 1;
  }
  const topIntents = Object.entries(intentCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([intent, count]) => ({ intent, count }));
  return {
    totalQueries: total,
    groundedCount: grounded,
    fallbackCount: fallbacks,
    groundedRate: total > 0 ? Math.round((grounded / total) * 100) : 100,
    topIntents,
  };
}

function getPublicAiConfig(store) {
  const cfg = normalizeAiConfig(store.aiConfig);
  return {
    assistantName: cfg.assistantName,
    welcomeMessage: cfg.welcomeMessage,
    responseStyle: cfg.responseStyle,
    autoNavigateOnDirections: cfg.autoNavigateOnDirections,
    enableScheduleAwareness: cfg.enableScheduleAwareness,
    enableSpatialDirections: cfg.enableSpatialDirections,
    quickPrompts: cfg.quickPrompts,
  };
}

// =========================================================================
// HTTP HELPERS
// =========================================================================
async function readJsonBody(req, maxBytes = 65536) {
  if (req.headers['content-type']?.split(';')[0]?.trim() !== 'application/json') {
    return { errorCode: 415 };
  }
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > maxBytes) return { errorCode: 413 };
  }
  try {
    return { data: JSON.parse(body || '{}') };
  } catch {
    return { errorCode: 400 };
  }
}

function getCookie(req, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|;\\s*)${escaped}=([\\da-f]{64})(?:;|$)`).exec(req.headers.cookie || '')?.[1];
}

function makeCookieHeader(req, name, value, maxAgeSeconds) {
  return `${name}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSeconds}${req.socket.encrypted ? '; Secure' : ''}`;
}

function sanitizeString(value, maxLen = 500) {
  return String(value ?? '').trim().slice(0, maxLen);
}

function sanitizeList(value) {
  if (Array.isArray(value)) {
    return value.map(v => sanitizeString(v, 80)).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value.split(',').map(v => sanitizeString(v, 80)).filter(Boolean);
  }
  return [];
}

// =========================================================================
// MAIN MIDDLEWARE FACTORY
// =========================================================================
export function createCampusApiMiddleware(env = process.env) {
  const adminId = (env.BCC_ADMIN_ID || 'BCC-ADMIN').trim().toUpperCase();
  const adminSalt = randomBytes(16);
  const adminHash = env.BCC_ADMIN_PASSWORD ? scryptSync(env.BCC_ADMIN_PASSWORD, adminSalt, 64) : null;
  const adminProfile = {
    id: adminId,
    name: 'Campus Administrator',
    role: 'System Administrator',
    department: 'Office of Campus Information & Digital Services',
  };
  const openCampusStore = createCampusStore({
    url: env.SUPABASE_URL,
    secretKey: env.SUPABASE_SECRET_KEY,
    createInitialStore: () => createInitialStore(adminId),
  });
  const studentSessions = new Map();
  const adminSessions = new Map();
  const loginAttempts = new Map(); // ip -> { count, resetAt }

  function verifyAdminPassword(candidate) {
    return adminHash && candidate && timingSafeEqual(scryptSync(candidate, adminSalt, 64), adminHash);
  }

  function checkRateLimit(ip) {
    const now = Date.now();
    const record = loginAttempts.get(ip);
    if (!record || record.resetAt <= now) {
      return { blocked: false };
    }
    if (record.count >= 6) {
      return { blocked: true, retryAfterSec: Math.ceil((record.resetAt - now) / 1000) };
    }
    return { blocked: false };
  }

  function recordFailedAttempt(ip) {
    const now = Date.now();
    const record = loginAttempts.get(ip);
    if (!record || record.resetAt <= now) {
      loginAttempts.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 });
    } else {
      record.count += 1;
    }
  }

  function clearFailedAttempts(ip) {
    loginAttempts.delete(ip);
  }

  async function handle(req, res, next) {
    const rawUrl = req.url || '';
    const pathname = rawUrl.split('?')[0];

    // Clean URL routing for /admin -> /admin.html
    if ((req.method === 'GET' || req.method === 'HEAD') && (pathname === '/admin' || pathname === '/admin/')) {
      req.url = '/admin.html';
      return next();
    }

    if (!pathname.startsWith('/api/')) return next();

    const reply = (code, data) => {
      res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    };

    const now = Date.now();

    // -----------------------------------------------------------------------
    // 1. PUBLIC ENDPOINTS (3D Campus Explorer & AI Campus Assistant)
    // -----------------------------------------------------------------------
    if (req.method === 'GET' && pathname === '/api/public/campus') {
      const { store } = await openCampusStore();
      return reply(200, {
        campusInfo: store.campusInfo,
        buildings: store.buildings,
        locations: store.locations,
        authorizedKbCount: store.knowledgeBase.filter(k => k.status === 'authorized').length,
        aiConfig: getPublicAiConfig(store),
      });
    }

    if (req.method === 'POST' && pathname === '/api/public/assistant/ask') {
      const parsed = await readJsonBody(req, 16384);
      if (parsed.errorCode) return reply(parsed.errorCode, { error: 'Invalid request payload' });
      const { store, saveStore } = await openCampusStore();

      // Resolve logged-in student session securely from HttpOnly cookie (if signed in)
      const sToken = getCookie(req, 'bcc_session');
      const sSession = studentSessions.get(sToken);
      if (sSession && sSession.until <= now) studentSessions.delete(sToken);
      const activeStudentId = studentSessions.get(sToken)?.id;
      const activeStudent = activeStudentId ? student : null;
      const activeTimetable = activeStudentId ? schedules.get(activeStudentId) || null : null;

      const question = sanitizeString(parsed.data?.question, 500);
      const result = askCampusAI(store, question, {
        history: Array.isArray(parsed.data?.history) ? parsed.data.history.slice(-8) : [],
        context: parsed.data?.context || {},
        student: activeStudent,
        timetable: activeTimetable,
      });

      if (question) {
        appendAiLog(store, {
          role: activeStudent ? 'student' : 'guest',
          question,
          intent: result.intent,
          fallback: result.fallback,
          matchedLocation: result.resolvedLocationCode || null,
          sourceCount: result.sources?.length || 0,
          latencyMs: result.latencyMs,
        });
        await saveStore();
      }

      return reply(200, result);
    }

    // -----------------------------------------------------------------------
    // 2. STUDENT API (existing behavior preserved)
    // -----------------------------------------------------------------------
    if (pathname.startsWith('/api/student/')) {
      const token = getCookie(req, 'bcc_session');
      const session = studentSessions.get(token);
      if (session && session.until <= now) studentSessions.delete(token);
      const account = studentSessions.get(token)?.id;

      if (req.method === 'POST' && pathname === '/api/student/login') {
        const parsed = await readJsonBody(req, 2048);
        if (parsed.errorCode) return reply(parsed.errorCode, {});
        const credentials = parsed.data;
        const submittedId = sanitizeString(credentials?.id, 64).toUpperCase();
        const submittedPassword = String(credentials?.password ?? '');
        const clientIp = req.socket?.remoteAddress || 'local';

        // Check if this is an Administrator signing in via the unified login screen
        if (submittedId === adminId) {
          const limit = checkRateLimit(clientIp);
          if (limit.blocked) {
            return reply(429, { error: `Too many failed sign-in attempts. Try again in ${limit.retryAfterSec}s.` });
          }
          if (!verifyAdminPassword(submittedPassword)) {
            recordFailedAttempt(clientIp);
            return reply(401, {});
          }
          clearFailedAttempts(clientIp);
          const { store, saveStore } = await openCampusStore();
          appendAudit(store, adminProfile.id, 'LOGIN', 'Authentication', 'Administrator signed in via unified login portal.');
          await saveStore();

          for (const [key, item] of adminSessions) if (item.until <= now) adminSessions.delete(key);
          const prevAdminToken = getCookie(req, 'bcc_admin_session');
          const newAdminToken = randomBytes(32).toString('hex');
          adminSessions.delete(prevAdminToken);
          const expiresAt = now + 4 * 3600000;
          adminSessions.set(newAdminToken, { ...adminProfile, until: expiresAt });

          res.setHeader('Set-Cookie', makeCookieHeader(req, 'bcc_admin_session', newAdminToken, 4 * 3600));
          return reply(200, { ...adminProfile, role: 'admin', redirect: '/admin', expiresAt: new Date(expiresAt).toISOString() });
        }

        if (submittedId !== student.id || submittedPassword !== 'CampusDemo1') {
          return reply(401, {});
        }
        for (const [key, item] of studentSessions) if (item.until <= now) studentSessions.delete(key);
        const key = randomBytes(32).toString('hex');
        studentSessions.delete(token);
        studentSessions.set(key, { id: student.id, until: now + 8 * 3600000 });
        res.setHeader('Set-Cookie', makeCookieHeader(req, 'bcc_session', key, 8 * 3600));
        return reply(200, { ...student, role: 'student' });
      }
      if (req.method === 'POST' && pathname === '/api/student/logout') {
        studentSessions.delete(token);
        res.setHeader('Set-Cookie', makeCookieHeader(req, 'bcc_session', '', 0));
        return reply(200, {});
      }
      if (!account) return reply(401, {});
      if (req.method === 'GET' && pathname === '/api/student/session') return reply(200, student);
      if (req.method === 'GET' && pathname === '/api/student/schedule') return reply(200, schedules.get(account));
      return reply(404, {});
    }

    // -----------------------------------------------------------------------
    // 3. ADMIN AUTHENTICATION & PROTECTED MANAGEMENT API
    // -----------------------------------------------------------------------
    if (pathname.startsWith('/api/admin/')) {
      const token = getCookie(req, 'bcc_admin_session');
      const session = adminSessions.get(token);
      if (session && session.until <= now) adminSessions.delete(token);
      const activeAdmin = adminSessions.get(token);
      const clientIp = req.socket?.remoteAddress || 'local';

      // Login
      if (req.method === 'POST' && pathname === '/api/admin/login') {
        const limit = checkRateLimit(clientIp);
        if (limit.blocked) {
          return reply(429, { error: `Too many failed sign-in attempts. Try again in ${limit.retryAfterSec}s.` });
        }
        const parsed = await readJsonBody(req, 2048);
        if (parsed.errorCode) return reply(parsed.errorCode, { error: 'Invalid JSON request' });

        const submittedId = sanitizeString(parsed.data?.id, 64).toUpperCase();
        const submittedPassword = String(parsed.data?.password ?? '');
        if (submittedId !== adminId || !verifyAdminPassword(submittedPassword)) {
          recordFailedAttempt(clientIp);
          return reply(401, { error: 'Invalid Administrator ID or password.' });
        }

        clearFailedAttempts(clientIp);
        const { store, saveStore } = await openCampusStore();
        appendAudit(store, adminProfile.id, 'LOGIN', 'Authentication', 'Administrator signed in securely.');
        await saveStore();

        for (const [key, item] of adminSessions) if (item.until <= now) adminSessions.delete(key);
        const newToken = randomBytes(32).toString('hex');
        adminSessions.delete(token);
        const expiresAt = now + 4 * 3600000;
        adminSessions.set(newToken, { ...adminProfile, until: expiresAt });

        res.setHeader('Set-Cookie', makeCookieHeader(req, 'bcc_admin_session', newToken, 4 * 3600));
        return reply(200, { ...adminProfile, expiresAt: new Date(expiresAt).toISOString() });
      }

      // Logout
      if (req.method === 'POST' && pathname === '/api/admin/logout') {
        adminSessions.delete(token);
        res.setHeader('Set-Cookie', makeCookieHeader(req, 'bcc_admin_session', '', 0));
        if (activeAdmin) {
          try {
            const { store, saveStore } = await openCampusStore();
            appendAudit(store, activeAdmin.id, 'LOGOUT', 'Authentication', 'Administrator signed out.');
            await saveStore();
          } catch (error) {
            console.error('[campus-api] Could not save logout audit:', error.message);
          }
        }
        return reply(200, { ok: true });
      }

      // Require authenticated admin session for all remaining /api/admin/* endpoints
      if (!activeAdmin) {
        return reply(401, { error: 'Administrator authentication required.' });
      }

      if (req.method === 'GET' && pathname === '/api/admin/session') {
        return reply(200, {
          id: activeAdmin.id,
          name: activeAdmin.name,
          role: activeAdmin.role,
          department: activeAdmin.department,
          expiresAt: new Date(activeAdmin.until).toISOString(),
        });
      }

      const { store, saveStore } = await openCampusStore();

      // Dashboard Overview & Analytics
      if (req.method === 'GET' && pathname === '/api/admin/overview') {
        const countsByCategory = { classroom: 0, office: 0, building: 0, facility: 0 };
        const countsByFloor = { outdoor: 0, 0: 0, 1: 0, 2: 0, 3: 0 };
        const countsByStatus = { open: 0, maintenance: 0, restricted: 0 };

        for (const loc of store.locations) {
          if (countsByCategory[loc.category] !== undefined) countsByCategory[loc.category]++;
          if (!loc.indoor) countsByFloor.outdoor++;
          else if (countsByFloor[loc.floor] !== undefined) countsByFloor[loc.floor]++;
          const st = loc.status || 'open';
          if (countsByStatus[st] !== undefined) countsByStatus[st]++;
        }

        const kbCounts = {
          total: store.knowledgeBase.length,
          authorized: store.knowledgeBase.filter(k => k.status === 'authorized').length,
          draft: store.knowledgeBase.filter(k => k.status === 'draft').length,
          archived: store.knowledgeBase.filter(k => k.status === 'archived').length,
        };

        return reply(200, {
          stats: {
            totalLocations: store.locations.length,
            totalBuildings: store.buildings.length,
            countsByCategory,
            countsByFloor,
            countsByStatus,
            kbCounts,
          },
          campusInfo: store.campusInfo,
          recentAudit: store.auditLog.slice(0, 15),
        });
      }

      // ---- CAMPUS INFORMATION MODULE ----
      if (req.method === 'GET' && pathname === '/api/admin/campus') {
        return reply(200, {
          campusInfo: store.campusInfo,
          buildings: store.buildings,
          locations: store.locations,
        });
      }

      if (req.method === 'PUT' && pathname === '/api/admin/campus/info') {
        const parsed = await readJsonBody(req, 16384);
        if (parsed.errorCode) return reply(parsed.errorCode, { error: 'Invalid payload' });
        const d = parsed.data || {};
        const campusName = sanitizeString(d.campusName, 120);
        const institutionName = sanitizeString(d.institutionName, 160);
        if (!campusName || !institutionName) {
          return reply(400, { error: 'Campus name and institution name are required.' });
        }
        store.campusInfo = {
          ...store.campusInfo,
          campusName,
          institutionName,
          tagline: sanitizeString(d.tagline, 180),
          address: sanitizeString(d.address, 260),
          operatingHours: sanitizeString(d.operatingHours, 160),
          officeHours: sanitizeString(d.officeHours, 160),
          contactEmail: sanitizeString(d.contactEmail, 120),
          contactPhone: sanitizeString(d.contactPhone, 80),
          emergencyHotline: sanitizeString(d.emergencyHotline, 180),
          overview: sanitizeString(d.overview, 1500),
          announcementEnabled: Boolean(d.announcementEnabled),
          announcementTitle: sanitizeString(d.announcementTitle, 100) || 'Campus Notice',
          announcementText: sanitizeString(d.announcementText, 400),
          updatedAt: new Date().toISOString(),
          updatedBy: activeAdmin.id,
        };
        appendAudit(store, activeAdmin.id, 'UPDATE', 'Campus Info', `Updated general campus profile (${campusName}).`);
        await saveStore();
        return reply(200, store.campusInfo);
      }

      // Buildings CRUD
      if (req.method === 'POST' && pathname === '/api/admin/buildings') {
        const parsed = await readJsonBody(req, 16384);
        if (parsed.errorCode) return reply(parsed.errorCode, { error: 'Invalid payload' });
        const d = parsed.data || {};
        const name = sanitizeString(d.name, 140);
        const code = sanitizeString(d.code, 32).toUpperCase();
        if (!name || !code) return reply(400, { error: 'Building name and code are required.' });
        const record = {
          id: `bldg-${Date.now()}-${randomBytes(2).toString('hex')}`,
          code,
          name,
          floors: Math.max(1, Math.min(20, Number(d.floors) || 1)),
          wingCount: Math.max(1, Math.min(10, Number(d.wingCount) || 1)),
          status: ['open', 'maintenance', 'restricted'].includes(d.status) ? d.status : 'open',
          hours: sanitizeString(d.hours, 120) || 'Mon–Sat, 07:00 AM – 08:00 PM',
          accessibility: sanitizeString(d.accessibility, 400),
          description: sanitizeString(d.description, 1200),
          updatedAt: new Date().toISOString(),
        };
        store.buildings.push(record);
        appendAudit(store, activeAdmin.id, 'CREATE', 'Buildings', `Added building ${record.name} (${record.code}).`);
        await saveStore();
        return reply(201, record);
      }

      const bldgMatch = /^\/api\/admin\/buildings\/([^/]+)$/.exec(pathname);
      if (bldgMatch) {
        const id = decodeURIComponent(bldgMatch[1]);
        const idx = store.buildings.findIndex(b => b.id === id);
        if (idx === -1) return reply(404, { error: 'Building not found.' });

        if (req.method === 'PUT') {
          const parsed = await readJsonBody(req, 16384);
          if (parsed.errorCode) return reply(parsed.errorCode, { error: 'Invalid payload' });
          const d = parsed.data || {};
          const name = sanitizeString(d.name, 140);
          const code = sanitizeString(d.code, 32).toUpperCase();
          if (!name || !code) return reply(400, { error: 'Building name and code are required.' });
          store.buildings[idx] = {
            ...store.buildings[idx],
            code,
            name,
            floors: Math.max(1, Math.min(20, Number(d.floors) || 1)),
            wingCount: Math.max(1, Math.min(10, Number(d.wingCount) || 1)),
            status: ['open', 'maintenance', 'restricted'].includes(d.status) ? d.status : 'open',
            hours: sanitizeString(d.hours, 120),
            accessibility: sanitizeString(d.accessibility, 400),
            description: sanitizeString(d.description, 1200),
            updatedAt: new Date().toISOString(),
          };
          appendAudit(store, activeAdmin.id, 'UPDATE', 'Buildings', `Updated building ${name} (${code}).`);
          await saveStore();
          return reply(200, store.buildings[idx]);
        }

        if (req.method === 'DELETE') {
          const [removed] = store.buildings.splice(idx, 1);
          appendAudit(store, activeAdmin.id, 'DELETE', 'Buildings', `Removed building ${removed.name} (${removed.code}).`);
          await saveStore();
          return reply(200, { deleted: removed.id });
        }
      }

      // Locations (Classrooms / Offices / Facilities) CRUD
      if (req.method === 'POST' && pathname === '/api/admin/locations') {
        const parsed = await readJsonBody(req, 16384);
        if (parsed.errorCode) return reply(parsed.errorCode, { error: 'Invalid payload' });
        const d = parsed.data || {};
        const name = sanitizeString(d.name, 140);
        const code = sanitizeString(d.code, 32).toUpperCase();
        if (!name || !code) return reply(400, { error: 'Location name and room/facility code are required.' });
        if (store.locations.some(l => l.code.toUpperCase() === code)) {
          return reply(409, { error: `A campus location with code "${code}" already exists.` });
        }
        const category = ['classroom', 'office', 'building', 'facility'].includes(d.category) ? d.category : 'facility';
        const indoor = d.indoor !== undefined ? Boolean(d.indoor) : category !== 'building';
        const floor = indoor ? Math.max(0, Math.min(3, Number(d.floor) || 0)) : 0;
        const floorLabels = ['Ground Floor (1F)', '2nd Floor (2F)', '3rd Floor (3F)', '4th Floor (4F)'];
        const floorShorts = ['1F', '2F', '3F', '4F'];
        const baseY = floor * STOREY_HEIGHT;
        const px = Number.isFinite(Number(d.posX)) ? Number(d.posX) : 0;
        const pz = Number.isFinite(Number(d.posZ)) ? Number(d.posZ) : (indoor ? -8.5 : 8.0);

        const newLoc = {
          id: `loc-${Date.now()}-${randomBytes(2).toString('hex')}`,
          code,
          shortCode: sanitizeString(d.shortCode, 16).toUpperCase() || code.slice(0, 10),
          name,
          category,
          building: sanitizeString(d.building, 120) || 'Main Academic Building',
          floor,
          floorLabel: indoor ? floorLabels[floor] : 'Outdoor Grounds',
          floorShort: indoor ? floorShorts[floor] : 'Grounds',
          wing: sanitizeString(d.wing, 80) || 'Central Core',
          indoor,
          position: { x: px, y: baseY, z: pz },
          entry: { x: px, y: baseY, z: indoor ? Math.min(-4.2, pz + 1.2) : pz + 2.0 },
          lookYaw: 0,
          aliases: sanitizeList(d.aliases),
          keywords: sanitizeList(d.keywords),
          description: sanitizeString(d.description, 1200) || `Campus ${category} in ${sanitizeString(d.building, 120) || 'Main Academic Building'}.`,
          capacity: Math.max(0, Math.min(5000, Number(d.capacity) || 30)),
          hours: sanitizeString(d.hours, 120) || 'Mon–Sat, 07:00 AM – 08:00 PM',
          status: ['open', 'maintenance', 'restricted'].includes(d.status) ? d.status : 'open',
          isDefault: false,
          updatedAt: new Date().toISOString(),
        };
        store.locations.push(newLoc);
        appendAudit(store, activeAdmin.id, 'CREATE', 'Campus Directory', `Added ${newLoc.category} ${newLoc.name} (${newLoc.code}).`);
        await saveStore();
        return reply(201, newLoc);
      }

      const locMatch = /^\/api\/admin\/locations\/([^/]+)$/.exec(pathname);
      if (locMatch) {
        const id = decodeURIComponent(locMatch[1]);
        const idx = store.locations.findIndex(l => l.id === id);
        if (idx === -1) return reply(404, { error: 'Campus location not found.' });

        if (req.method === 'PUT') {
          const parsed = await readJsonBody(req, 16384);
          if (parsed.errorCode) return reply(parsed.errorCode, { error: 'Invalid payload' });
          const d = parsed.data || {};
          const existing = store.locations[idx];
          if (d.roomLayout !== undefined && (!isModeledClassroom(id) ||
              typeof d.roomLayout !== 'string' || !Object.hasOwn(ROOM_LAYOUTS, d.roomLayout))) {
            return reply(400, { error: 'Choose a supported layout for a modeled classroom.' });
          }
          const name = sanitizeString(d.name, 140);
          const code = sanitizeString(d.code, 32).toUpperCase();
          if (!name || !code) return reply(400, { error: 'Location name and code are required.' });
          if (store.locations.some((l, i) => i !== idx && l.code.toUpperCase() === code)) {
            return reply(409, { error: `Another location already uses code "${code}".` });
          }

          const category = ['classroom', 'office', 'building', 'facility'].includes(d.category) ? d.category : existing.category;
          const indoor = d.indoor !== undefined ? Boolean(d.indoor) : existing.indoor;
          const floor = indoor ? Math.max(0, Math.min(3, Number(d.floor ?? existing.floor))) : 0;
          const floorLabels = ['Ground Floor (1F)', '2nd Floor (2F)', '3rd Floor (3F)', '4th Floor (4F)'];
          const floorShorts = ['1F', '2F', '3F', '4F'];

          store.locations[idx] = {
            ...existing,
            ...(d.roomLayout !== undefined && { roomLayout: d.roomLayout }),
            code,
            shortCode: sanitizeString(d.shortCode, 16).toUpperCase() || existing.shortCode,
            name,
            category,
            building: sanitizeString(d.building, 120) || existing.building,
            floor,
            floorLabel: indoor ? floorLabels[floor] : 'Outdoor Grounds',
            floorShort: indoor ? floorShorts[floor] : 'Grounds',
            wing: sanitizeString(d.wing, 80) || existing.wing,
            indoor,
            description: sanitizeString(d.description, 1200),
            capacity: Math.max(0, Math.min(5000, Number(d.capacity ?? existing.capacity) || 0)),
            hours: sanitizeString(d.hours, 120),
            status: ['open', 'maintenance', 'restricted'].includes(d.status) ? d.status : existing.status,
            aliases: d.aliases !== undefined ? sanitizeList(d.aliases) : existing.aliases,
            keywords: d.keywords !== undefined ? sanitizeList(d.keywords) : existing.keywords,
            updatedAt: new Date().toISOString(),
          };
          appendAudit(store, activeAdmin.id, 'UPDATE', 'Campus Directory', `Updated ${name} (${code}).`);
          await saveStore();
          return reply(200, store.locations[idx]);
        }

        if (req.method === 'DELETE') {
          const [removed] = store.locations.splice(idx, 1);
          appendAudit(store, activeAdmin.id, 'DELETE', 'Campus Directory', `Removed ${removed.name} (${removed.code}).`);
          await saveStore();
          return reply(200, { deleted: removed.id });
        }
      }

      // ---- AI CAMPUS ASSISTANT KNOWLEDGE BASE MODULE ----
      if (req.method === 'GET' && pathname === '/api/admin/kb') {
        return reply(200, {
          entries: store.knowledgeBase,
          counts: {
            total: store.knowledgeBase.length,
            authorized: store.knowledgeBase.filter(k => k.status === 'authorized').length,
            draft: store.knowledgeBase.filter(k => k.status === 'draft').length,
            archived: store.knowledgeBase.filter(k => k.status === 'archived').length,
          },
        });
      }

      if (req.method === 'POST' && pathname === '/api/admin/kb') {
        const parsed = await readJsonBody(req, 32768);
        if (parsed.errorCode) return reply(parsed.errorCode, { error: 'Invalid payload' });
        const d = parsed.data || {};
        const title = sanitizeString(d.title, 180);
        const content = sanitizeString(d.content, 4000);
        if (!title || !content) return reply(400, { error: 'Knowledge entry title and authorized content are required.' });

        const entry = {
          id: `kb-${Date.now()}-${randomBytes(2).toString('hex')}`,
          title,
          category: sanitizeString(d.category, 80) || 'Campus Facilities',
          audience: ['All', 'Students', 'Guests', 'Faculty'].includes(d.audience) ? d.audience : 'All',
          status: ['authorized', 'draft', 'archived'].includes(d.status) ? d.status : 'authorized',
          keywords: sanitizeList(d.keywords),
          content,
          updatedAt: new Date().toISOString(),
          updatedBy: activeAdmin.id,
        };
        store.knowledgeBase.unshift(entry);
        appendAudit(store, activeAdmin.id, 'CREATE', 'AI Knowledge Base', `Added "${entry.title}" (${entry.status}).`);
        await saveStore();
        return reply(201, entry);
      }

      if (req.method === 'POST' && pathname === '/api/admin/kb/test') {
        const parsed = await readJsonBody(req, 8192);
        if (parsed.errorCode) return reply(parsed.errorCode, { error: 'Invalid payload' });
        const result = askCampusAI(store, parsed.data?.question, {
          context: parsed.data?.context || { avatar: { x: 0, z: 9.5, floor: 0, inside: false } },
          student: parsed.data?.simulateStudent ? student : null,
          timetable: parsed.data?.simulateStudent ? timetable : null,
        });
        return reply(200, result);
      }

      // ---- AI CONFIGURATION & ANALYTICS MODULE ----
      if (req.method === 'GET' && pathname === '/api/admin/ai/config') {
        return reply(200, {
          config: normalizeAiConfig(store.aiConfig),
          stats: computeAiAnalytics(store),
          logs: (store.aiLogs || []).slice(0, 40),
        });
      }

      if (req.method === 'PUT' && pathname === '/api/admin/ai/config') {
        const parsed = await readJsonBody(req, 16384);
        if (parsed.errorCode) return reply(parsed.errorCode, { error: 'Invalid payload' });
        const d = parsed.data || {};
        const quickPrompts = Array.isArray(d.quickPrompts)
          ? d.quickPrompts.map(q => sanitizeString(q, 100)).filter(Boolean)
          : typeof d.quickPrompts === 'string'
            ? d.quickPrompts
                .split(/\r?\n/)
                .map(q => sanitizeString(q, 100))
                .filter(Boolean)
            : store.aiConfig?.quickPrompts;

        store.aiConfig = normalizeAiConfig({
          ...store.aiConfig,
          assistantName: sanitizeString(d.assistantName, 80) || DEFAULT_AI_CONFIG.assistantName,
          welcomeMessage: sanitizeString(d.welcomeMessage, 400) || DEFAULT_AI_CONFIG.welcomeMessage,
          responseStyle: d.responseStyle,
          autoNavigateOnDirections: Boolean(d.autoNavigateOnDirections),
          enableScheduleAwareness: Boolean(d.enableScheduleAwareness),
          enableSpatialDirections: Boolean(d.enableSpatialDirections),
          quickPrompts,
          fallbackMessage: sanitizeString(d.fallbackMessage, 500) || DEFAULT_AI_CONFIG.fallbackMessage,
          updatedAt: new Date().toISOString(),
          updatedBy: activeAdmin.id,
        });
        appendAudit(
          store,
          activeAdmin.id,
          'UPDATE',
          'AI Configuration',
          `Updated Campus AI settings (${store.aiConfig.assistantName}, style: ${store.aiConfig.responseStyle}).`
        );
        await saveStore();
        return reply(200, { config: store.aiConfig });
      }

      if (req.method === 'DELETE' && pathname === '/api/admin/ai/logs') {
        store.aiLogs = [];
        appendAudit(store, activeAdmin.id, 'CLEAR', 'AI Analytics', 'Cleared Campus AI query log history.');
        await saveStore();
        return reply(200, { ok: true, stats: computeAiAnalytics(store), logs: [] });
      }

      const kbStatusMatch = /^\/api\/admin\/kb\/([^/]+)\/status$/.exec(pathname);
      if (kbStatusMatch && req.method === 'PATCH') {
        const id = decodeURIComponent(kbStatusMatch[1]);
        const idx = store.knowledgeBase.findIndex(k => k.id === id);
        if (idx === -1) return reply(404, { error: 'Knowledge base entry not found.' });
        const parsed = await readJsonBody(req, 2048);
        if (parsed.errorCode) return reply(parsed.errorCode, { error: 'Invalid payload' });
        const nextStatus = parsed.data?.status;
        if (!['authorized', 'draft', 'archived'].includes(nextStatus)) {
          return reply(400, { error: 'Status must be authorized, draft, or archived.' });
        }
        store.knowledgeBase[idx] = {
          ...store.knowledgeBase[idx],
          status: nextStatus,
          updatedAt: new Date().toISOString(),
          updatedBy: activeAdmin.id,
        };
        appendAudit(store, activeAdmin.id, 'STATUS', 'AI Knowledge Base', `Set "${store.knowledgeBase[idx].title}" to ${nextStatus}.`);
        await saveStore();
        return reply(200, store.knowledgeBase[idx]);
      }

      const kbMatch = /^\/api\/admin\/kb\/([^/]+)$/.exec(pathname);
      if (kbMatch) {
        const id = decodeURIComponent(kbMatch[1]);
        const idx = store.knowledgeBase.findIndex(k => k.id === id);
        if (idx === -1) return reply(404, { error: 'Knowledge base entry not found.' });

        if (req.method === 'PUT') {
          const parsed = await readJsonBody(req, 32768);
          if (parsed.errorCode) return reply(parsed.errorCode, { error: 'Invalid payload' });
          const d = parsed.data || {};
          const title = sanitizeString(d.title, 180);
          const content = sanitizeString(d.content, 4000);
          if (!title || !content) return reply(400, { error: 'Title and content are required.' });
          store.knowledgeBase[idx] = {
            ...store.knowledgeBase[idx],
            title,
            category: sanitizeString(d.category, 80) || store.knowledgeBase[idx].category,
            audience: ['All', 'Students', 'Guests', 'Faculty'].includes(d.audience) ? d.audience : store.knowledgeBase[idx].audience,
            status: ['authorized', 'draft', 'archived'].includes(d.status) ? d.status : store.knowledgeBase[idx].status,
            keywords: sanitizeList(d.keywords),
            content,
            updatedAt: new Date().toISOString(),
            updatedBy: activeAdmin.id,
          };
          appendAudit(store, activeAdmin.id, 'UPDATE', 'AI Knowledge Base', `Updated "${title}" (${store.knowledgeBase[idx].status}).`);
          await saveStore();
          return reply(200, store.knowledgeBase[idx]);
        }

        if (req.method === 'DELETE') {
          const [removed] = store.knowledgeBase.splice(idx, 1);
          appendAudit(store, activeAdmin.id, 'DELETE', 'AI Knowledge Base', `Deleted "${removed.title}".`);
          await saveStore();
          return reply(200, { deleted: removed.id });
        }
      }

      return reply(404, { error: 'Admin endpoint not found.' });
    }

    return next();
  }

  return function campusApiMiddleware(req, res, next) {
    return handle(req, res, next).catch(error => {
      const isStoreError = error instanceof CampusStoreError;
      const status = isStoreError ? error.status : 500;
      if (status >= 500) console.error('[campus-api]', error.message);
      if (res.headersSent) return next(error);
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({
        error: status === 409 ? error.message : status === 503 ? 'Campus data is temporarily unavailable.' : 'Campus API request failed.',
      }));
    });
  };
}
