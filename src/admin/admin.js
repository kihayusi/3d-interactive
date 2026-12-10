// BCC Ano Campus · Administrator Dashboard Controller

import { ROOM_LAYOUTS, isModeledClassroom } from '../shared/room-layouts.js';

const state = {
  admin: null,
  activeView: 'overview',
  activeCampusTab: 'locations',
  activeKbTab: 'articles',
  overview: null,
  campusInfo: null,
  buildings: [],
  locations: [],
  kbEntries: [],
  aiConfig: null,
  aiStats: null,
  aiLogs: [],
  pendingConfirm: null,
};

// =========================================================================
// DOM REFERENCES
// =========================================================================
const loginScreen = document.querySelector('#admin-login-screen');
const loginForm = document.querySelector('#admin-login-form');
const loginIdInput = document.querySelector('#admin-id');
const loginPwInput = document.querySelector('#admin-password');
const togglePwBtn = document.querySelector('#admin-toggle-pw');
const loginSubmitBtn = document.querySelector('#admin-login-submit');
const loginErrorBox = document.querySelector('#admin-login-error');
const loginErrorText = document.querySelector('#admin-login-error-text');

const appShell = document.querySelector('#admin-app');
const sidebar = document.querySelector('#admin-sidebar');
const sidebarBackdrop = document.querySelector('#sidebar-backdrop');
const topbarEyebrow = document.querySelector('#topbar-eyebrow');
const topbarTitle = document.querySelector('#topbar-title');
const toastRegion = document.querySelector('#toast-region');

// Dialogs
const locationDialog = document.querySelector('#location-dialog');
const locationForm = document.querySelector('#location-form');
const buildingDialog = document.querySelector('#building-dialog');
const buildingForm = document.querySelector('#building-form');
const kbDialog = document.querySelector('#kb-dialog');
const kbForm = document.querySelector('#kb-form');
const confirmDialog = document.querySelector('#confirm-dialog');
const confirmTitle = document.querySelector('#confirm-title');
const confirmMessage = document.querySelector('#confirm-message');
const confirmProceedBtn = document.querySelector('#confirm-proceed-btn');

// =========================================================================
// UTILITIES
// =========================================================================
function showToast(message, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast${type === 'error' ? ' toast-error' : ''}`;
  el.textContent = message;
  toastRegion.append(el);
  setTimeout(() => el.remove(), 3800);
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function apiFetch(url, options = {}) {
  const init = { ...options };
  if (init.body && typeof init.body === 'object') {
    init.headers = { 'Content-Type': 'application/json', ...(init.headers || {}) };
    init.body = JSON.stringify(init.body);
  }
  const res = await fetch(url, init);
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (res.status === 401 && !url.endsWith('/login') && !url.endsWith('/session')) {
    window.location.replace('/');
    throw new Error('Unauthorized');
  }
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs)) {
    if (key === 'className') node.className = val;
    else if (key.startsWith('on') && typeof val === 'function') node.addEventListener(key.slice(2).toLowerCase(), val);
    else if (val !== undefined && val !== null) node.setAttribute(key, String(val));
  }
  for (const child of children) {
    if (child !== null && child !== undefined) {
      node.append(typeof child === 'string' ? document.createTextNode(child) : child);
    }
  }
  return node;
}

// =========================================================================
// AUTHENTICATION FLOW (LOG IN & LOG OUT)
// =========================================================================
function setPasswordVisible(visible) {
  loginPwInput.type = visible ? 'text' : 'password';
  togglePwBtn.setAttribute('aria-pressed', String(visible));
  togglePwBtn.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
  togglePwBtn.classList.toggle('is-visible', visible);
}

function showLoginError(message) {
  loginErrorText.textContent = message;
  loginErrorBox.hidden = !message;
  if (message) {
    loginErrorBox.classList.remove('shake');
    void loginErrorBox.offsetWidth;
    loginErrorBox.classList.add('shake');
  }
}

function setLoginBusy(busy) {
  loginSubmitBtn.disabled = busy;
  loginSubmitBtn.classList.toggle('is-loading', busy);
  loginSubmitBtn.querySelector('.btn-label').textContent = busy ? 'Signing in…' : 'Sign in to Dashboard';
}

function setAuthenticated(admin) {
  state.admin = admin;
  const signedIn = Boolean(admin);
  document.body.classList.toggle('admin-signed-out', !signedIn);
  loginScreen.hidden = signedIn;
  appShell.hidden = !signedIn;
  setPasswordVisible(false);

  if (signedIn) {
    document.querySelector('#sidebar-admin-name').textContent = admin.name || 'Campus Administrator';
    document.querySelector('#sidebar-admin-id').textContent = admin.id || 'BCC-ADMIN';
    loginForm.reset();
    showLoginError('');
    refreshAllData();
  } else {
    for (const dlg of document.querySelectorAll('dialog[open]')) dlg.close();
    closeMobileSidebar();
    loginIdInput.focus();
  }
}

async function checkAdminSession() {
  try {
    const res = await fetch('/api/admin/session');
    if (res.ok) {
      setAuthenticated(await res.json());
    } else {
      window.location.replace('/');
    }
  } catch {
    setAuthenticated(null);
    showLoginError('Could not connect to the campus server.');
  }
}

async function handleAdminLogout(triggerBtn) {
  if (triggerBtn) triggerBtn.disabled = true;
  try {
    await fetch('/api/admin/logout', { method: 'POST' });
    window.location.replace('/');
  } catch {
    showToast('Could not log out. Please try again.', 'error');
    if (triggerBtn) triggerBtn.disabled = false;
  }
}

togglePwBtn.addEventListener('click', () => {
  setPasswordVisible(loginPwInput.type === 'password');
  loginPwInput.focus();
});

for (const inp of [loginIdInput, loginPwInput]) {
  inp.addEventListener('input', () => {
    if (!loginErrorBox.hidden) showLoginError('');
  });
}

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (loginSubmitBtn.disabled) return;
  const id = loginIdInput.value.trim();
  const password = loginPwInput.value;
  if (!id) {
    showLoginError('Please enter your Administrator ID.');
    loginIdInput.focus();
    return;
  }
  if (!password) {
    showLoginError('Please enter your administrator password.');
    loginPwInput.focus();
    return;
  }

  setLoginBusy(true);
  showLoginError('');
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showLoginError(data.error || 'Invalid Administrator ID or password.');
      loginPwInput.focus();
      loginPwInput.select();
      return;
    }
    setAuthenticated(data);
    showToast(`Welcome back, ${data.name}.`);
  } catch {
    showLoginError('Unable to reach the campus server. Please retry.');
  } finally {
    setLoginBusy(false);
  }
});

for (const btnId of ['#sidebar-logout', '#topbar-logout']) {
  const btn = document.querySelector(btnId);
  btn?.addEventListener('click', () => handleAdminLogout(btn));
}

window.addEventListener('focus', () => {
  if (!state.admin) return;
  fetch('/api/admin/session')
    .then(res => {
      if (res.status === 401) {
        window.location.replace('/');
      }
    })
    .catch(() => {});
});

// =========================================================================
// NAVIGATION & SIDEBAR
// =========================================================================
const VIEW_META = {
  overview: {
    eyebrow: 'Administrator Dashboard',
    title: 'Campus Operations Overview',
  },
  campus: {
    eyebrow: 'Campus Management Module',
    title: 'Manage Campus Information',
  },
  kb: {
    eyebrow: 'AI Governance Module',
    title: 'AI Campus Assistant Knowledge Base',
  },
};

function switchView(viewName, campusSubTab = null) {
  state.activeView = viewName;
  const meta = VIEW_META[viewName] || VIEW_META.overview;
  topbarEyebrow.textContent = meta.eyebrow;
  topbarTitle.textContent = meta.title;

  for (const btn of document.querySelectorAll('.nav-item[data-view]')) {
    const active = btn.dataset.view === viewName;
    btn.classList.toggle('is-active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  }

  for (const section of document.querySelectorAll('.view-panel')) {
    section.hidden = section.id !== `view-${viewName}`;
  }

  if (viewName === 'campus' && campusSubTab) {
    switchCampusTab(campusSubTab);
  }
  closeMobileSidebar();
}

function switchCampusTab(tabName) {
  state.activeCampusTab = tabName;
  for (const tab of document.querySelectorAll('[data-campus-tab]')) {
    const active = tab.dataset.campusTab === tabName;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  }
  for (const panel of document.querySelectorAll('#view-campus .subtab-panel')) {
    panel.hidden = panel.id !== `campus-tab-${tabName}`;
  }
}

function switchKbTab(tabName) {
  state.activeKbTab = tabName;
  for (const tab of document.querySelectorAll('[data-kb-tab]')) {
    const active = tab.dataset.kbTab === tabName;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  }
  for (const panel of document.querySelectorAll('#view-kb .kb-subtab-panel')) {
    panel.hidden = panel.id !== `kb-tab-${tabName}`;
  }
  if (tabName === 'analytics') {
    refreshAiConfigAndLogs();
  }
}

function openMobileSidebar() {
  sidebar.classList.add('is-open');
  sidebarBackdrop.hidden = false;
}
function closeMobileSidebar() {
  sidebar.classList.remove('is-open');
  sidebarBackdrop.hidden = true;
}

document.querySelector('#open-sidebar')?.addEventListener('click', openMobileSidebar);
document.querySelector('#close-sidebar')?.addEventListener('click', closeMobileSidebar);
sidebarBackdrop.addEventListener('click', closeMobileSidebar);

for (const navBtn of document.querySelectorAll('.nav-item[data-view]')) {
  navBtn.addEventListener('click', () => switchView(navBtn.dataset.view));
}

for (const jumpBtn of document.querySelectorAll('[data-jump-view]')) {
  jumpBtn.addEventListener('click', () => {
    switchView(jumpBtn.dataset.jumpView, jumpBtn.dataset.jumpTab || null);
  });
}

for (const subtab of document.querySelectorAll('[data-campus-tab]')) {
  subtab.addEventListener('click', () => switchCampusTab(subtab.dataset.campusTab));
}

for (const kbTab of document.querySelectorAll('[data-kb-tab]')) {
  kbTab.addEventListener('click', () => switchKbTab(kbTab.dataset.kbTab));
}

// =========================================================================
// DATA LOADING & SYNCHRONIZATION
// =========================================================================
async function refreshAllData() {
  try {
    const [overview, campus, kb, aiData] = await Promise.all([
      apiFetch('/api/admin/overview'),
      apiFetch('/api/admin/campus'),
      apiFetch('/api/admin/kb'),
      apiFetch('/api/admin/ai/config'),
    ]);
    state.overview = overview;
    state.campusInfo = campus.campusInfo;
    state.buildings = campus.buildings;
    state.locations = campus.locations;
    state.kbEntries = kb.entries;
    state.aiConfig = aiData.config;
    state.aiStats = aiData.stats;
    state.aiLogs = aiData.logs || [];

    renderOverview();
    renderLocationsTable();
    renderBuildingsGrid();
    populateCampusProfileForm();
    renderKbList();
    populateAiConfigForm();
    renderAiAnalytics();
  } catch (err) {
    if (err.message !== 'Unauthorized') {
      showToast(err.message || 'Failed to load dashboard data.', 'error');
    }
  }
}

async function refreshAiConfigAndLogs() {
  try {
    const aiData = await apiFetch('/api/admin/ai/config');
    state.aiConfig = aiData.config;
    state.aiStats = aiData.stats;
    state.aiLogs = aiData.logs || [];
    populateAiConfigForm();
    renderAiAnalytics();
  } catch {
    // ignore secondary refresh error
  }
}

async function refreshOverviewOnly() {
  try {
    state.overview = await apiFetch('/api/admin/overview');
    renderOverview();
  } catch {
    // ignore secondary refresh error
  }
}

// =========================================================================
// RENDER: OVERVIEW MODULE
// =========================================================================
function renderOverview() {
  const ov = state.overview;
  if (!ov) return;
  const { stats, recentAudit } = ov;

  document.querySelector('#nav-campus-count').textContent = String(stats.totalLocations);
  document.querySelector('#nav-kb-count').textContent = `${stats.kbCounts.authorized}/${stats.kbCounts.total}`;

  document.querySelector('#kpi-locations').textContent = String(stats.totalLocations);
  document.querySelector('#kpi-locations-sub').textContent =
    `${stats.countsByCategory.classroom} classrooms · ${stats.countsByCategory.office} offices · ${stats.countsByCategory.facility} facilities`;

  document.querySelector('#kpi-buildings').textContent = String(stats.totalBuildings);
  document.querySelector('#kpi-buildings-sub').textContent =
    `${state.campusInfo?.campusName || 'BCC Ano Campus'} structures & grounds`;

  document.querySelector('#kpi-kb-auth').textContent = String(stats.kbCounts.authorized);
  document.querySelector('#kpi-kb-sub').textContent =
    `${stats.kbCounts.draft} draft · ${stats.kbCounts.archived} archived (excluded from AI)`;

  document.querySelector('#kpi-open').textContent = `${stats.countsByStatus.open}/${stats.totalLocations}`;
  document.querySelector('#kpi-status-sub').textContent =
    `${stats.countsByStatus.maintenance} maintenance · ${stats.countsByStatus.restricted} restricted`;

  const floorLabels = ['Grounds', '1F', '2F', '3F', '4F'];
  const counts = ['outdoor', 0, 1, 2, 3].map(key => stats.countsByFloor[key] || 0);
  const tickStep = Math.max(1, Math.ceil(Math.max(...counts) / 4));
  const points = counts.map((count, i) => `${10 + i * 20},${100 - count / (tickStep * 4) * 100}`).join(' ');
  document.querySelector('#coverage-line').setAttribute('points', points);
  document.querySelector('#coverage-area').setAttribute('points', `10,100 ${points} 90,100`);
  document.querySelector('#coverage-axis').replaceChildren(
    ...[4, 3, 2, 1, 0].map(i => el('span', {}, String(i * tickStep)))
  );
  document.querySelector('#coverage-labels').replaceChildren(
    ...floorLabels.map((label, i) => el('span', {}, label, el('strong', {}, String(counts[i]))))
  );

  // Category pills
  const catContainer = document.querySelector('#category-summary');
  catContainer.replaceChildren(
    el('span', { className: 'cat-pill' }, 'Classrooms', el('span', {}, String(stats.countsByCategory.classroom))),
    el('span', { className: 'cat-pill' }, 'Offices', el('span', {}, String(stats.countsByCategory.office))),
    el('span', { className: 'cat-pill' }, 'Facilities', el('span', {}, String(stats.countsByCategory.facility))),
    el('span', { className: 'cat-pill' }, 'Buildings', el('span', {}, String(stats.countsByCategory.building)))
  );

  // Recent Audit Log
  const auditEl = document.querySelector('#audit-list');
  auditEl.replaceChildren();
  if (!recentAudit?.length) {
    auditEl.append(el('li', { className: 'muted-meta' }, 'No recorded activity yet.'));
    return;
  }
  for (const entry of recentAudit) {
    auditEl.append(
      el(
        'li',
        { className: 'audit-item' },
        el('span', { className: `audit-badge act-${entry.action}` }, entry.action),
        el(
          'div',
          { className: 'audit-copy' },
          el('strong', {}, entry.summary),
          el('small', {}, `${entry.module} · ${entry.actor} · ${formatDateTime(entry.timestamp)}`)
        )
      )
    );
  }
}

// =========================================================================
// MODULE: MANAGE CAMPUS INFORMATION — LOCATIONS
// =========================================================================
const locSearch = document.querySelector('#loc-search');
const locFilterCat = document.querySelector('#loc-filter-cat');
const locFilterFloor = document.querySelector('#loc-filter-floor');
const locFilterStatus = document.querySelector('#loc-filter-status');

function getFilteredLocations() {
  const q = locSearch.value.trim().toLowerCase();
  const cat = locFilterCat.value;
  const fl = locFilterFloor.value;
  const st = locFilterStatus.value;

  return state.locations.filter(loc => {
    if (cat !== 'all' && loc.category !== cat) return false;
    if (st !== 'all' && (loc.status || 'open') !== st) return false;
    if (fl !== 'all') {
      if (fl === 'outdoor' && loc.indoor) return false;
      if (fl !== 'outdoor' && (!loc.indoor || loc.floor !== Number(fl))) return false;
    }
    if (q) {
      const hay = [
        loc.code,
        loc.shortCode,
        loc.name,
        loc.description,
        loc.building,
        loc.wing,
        loc.floorLabel,
        ...(loc.aliases || []),
        ...(loc.keywords || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderLocationsTable() {
  const filtered = getFilteredLocations();
  const tbody = document.querySelector('#locations-tbody');
  const countLabel = document.querySelector('#loc-count-label');
  countLabel.textContent = `Showing ${filtered.length} of ${state.locations.length} campus locations`;

  tbody.replaceChildren();
  if (!filtered.length) {
    tbody.append(
      el(
        'tr',
        {},
        el('td', { colspan: '7', className: 'muted-meta', style: 'text-align:center;padding:28px' }, 'No campus locations match your current filters.')
      )
    );
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const loc of filtered) {
    const status = loc.status || 'open';
    const statusText = status === 'maintenance' ? 'Maintenance' : status === 'restricted' ? 'Restricted' : 'Open';
    const tr = el(
      'tr',
      {},
      el('td', {}, el('span', { className: 'code-chip' }, loc.code)),
      el(
        'td',
        {},
        el('span', { className: 'loc-cell-title' }, loc.name),
        el('span', { className: 'loc-cell-desc' }, loc.description || 'No facility description yet.')
      ),
      el('td', {}, el('span', { className: `cat-badge cat-${loc.category}` }, loc.category)),
      el(
        'td',
        {},
        el('strong', { style: 'font-weight:600;font-size:13px' }, loc.floorLabel || 'Grounds'),
        el('span', { className: 'cell-sub' }, `${loc.wing || ''} · ${loc.building || ''}`)
      ),
      el(
        'td',
        {},
        el('span', {}, loc.capacity ? `${loc.capacity} cap` : '—'),
        el('span', { className: 'cell-sub' }, loc.hours || 'Standard campus hours')
      ),
      el('td', {}, el('span', { className: `status-badge status-${status}` }, statusText)),
      el(
        'td',
        { className: 'col-actions' },
        el(
          'div',
          { className: 'row-actions' },
          el('button', { type: 'button', className: 'btn btn-outline btn-sm', onClick: () => openLocationModal(loc) }, 'Edit'),
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-ghost btn-sm',
              style: 'color:var(--danger)',
              onClick: () =>
                askConfirm(
                  `Delete "${loc.name}" (${loc.code})?`,
                  'This will remove the location from the Campus Directory and 3D Room Finder immediately.',
                  () => deleteLocation(loc.id)
                ),
            },
            'Delete'
          )
        )
      )
    );
    fragment.append(tr);
  }
  tbody.append(fragment);
}

for (const ctrl of [locSearch, locFilterCat, locFilterFloor, locFilterStatus]) {
  ctrl.addEventListener('input', renderLocationsTable);
  ctrl.addEventListener('change', renderLocationsTable);
}

const roomLayoutSelect = locationForm.elements.roomLayout;
for (const [value, label] of Object.entries(ROOM_LAYOUTS)) {
  roomLayoutSelect.add(new Option(label, value));
}

function openLocationModal(loc = null) {
  locationForm.reset();
  document.querySelector('#loc-dialog-title').textContent = loc ? `Edit ${loc.code}` : 'Add Campus Location';
  locationForm.elements.id.value = loc?.id || '';
  locationForm.elements.code.value = loc?.code || '';
  locationForm.elements.shortCode.value = loc?.shortCode || '';
  locationForm.elements.name.value = loc?.name || '';
  const modeled = isModeledClassroom(loc?.id);
  document.querySelector('#loc-layout-field').hidden = !modeled;
  roomLayoutSelect.disabled = !modeled;
  roomLayoutSelect.value = loc?.roomLayout || 'classroom';
  locationForm.elements.category.value = loc?.category || 'classroom';
  locationForm.elements.status.value = loc?.status || 'open';
  locationForm.elements.building.value = loc?.building || 'Main Academic Building';
  locationForm.elements.floorMode.value = loc ? (loc.indoor ? String(loc.floor) : 'outdoor') : '0';
  locationForm.elements.wing.value = loc?.wing || '';
  locationForm.elements.capacity.value = loc?.capacity ?? 40;
  locationForm.elements.hours.value = loc?.hours || 'Mon–Sat, 07:00 AM – 08:00 PM';
  locationForm.elements.description.value = loc?.description || '';
  locationForm.elements.aliases.value = (loc?.aliases || []).join(', ');
  locationForm.elements.keywords.value = (loc?.keywords || []).join(', ');
  locationDialog.showModal();
  locationForm.elements.code.focus();
}

document.querySelector('#btn-add-location').addEventListener('click', () => openLocationModal(null));

locationForm.addEventListener('submit', async event => {
  event.preventDefault();
  const f = locationForm.elements;
  const id = f.id.value.trim();
  const floorMode = f.floorMode.value;
  const payload = {
    code: f.code.value.trim(),
    shortCode: f.shortCode.value.trim(),
    name: f.name.value.trim(),
    category: f.category.value,
    ...(!roomLayoutSelect.disabled && { roomLayout: roomLayoutSelect.value }),
    status: f.status.value,
    building: f.building.value.trim(),
    indoor: floorMode !== 'outdoor',
    floor: floorMode === 'outdoor' ? 0 : Number(floorMode),
    wing: f.wing.value.trim(),
    capacity: Number(f.capacity.value) || 0,
    hours: f.hours.value.trim(),
    description: f.description.value.trim(),
    aliases: f.aliases.value,
    keywords: f.keywords.value,
  };

  try {
    if (id) {
      const updated = await apiFetch(`/api/admin/locations/${encodeURIComponent(id)}`, { method: 'PUT', body: payload });
      const idx = state.locations.findIndex(l => l.id === id);
      if (idx !== -1) state.locations[idx] = updated;
      showToast(`Updated ${updated.name} (${updated.code}).`);
    } else {
      const created = await apiFetch('/api/admin/locations', { method: 'POST', body: payload });
      state.locations.push(created);
      showToast(`Added ${created.name} (${created.code}) to directory.`);
    }
    locationDialog.close();
    renderLocationsTable();
    refreshOverviewOnly();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

async function deleteLocation(id) {
  try {
    await apiFetch(`/api/admin/locations/${encodeURIComponent(id)}`, { method: 'DELETE' });
    state.locations = state.locations.filter(l => l.id !== id);
    renderLocationsTable();
    refreshOverviewOnly();
    showToast('Location removed from campus directory.');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// =========================================================================
// MODULE: MANAGE CAMPUS INFORMATION — BUILDINGS
// =========================================================================
function renderBuildingsGrid() {
  const grid = document.querySelector('#buildings-grid');
  grid.replaceChildren();
  if (!state.buildings.length) {
    grid.append(el('div', { className: 'empty-state' }, 'No campus buildings recorded yet. Click "+ Add Building" to create one.'));
    return;
  }

  for (const b of state.buildings) {
    const status = b.status || 'open';
    const card = el(
      'article',
      { className: 'building-card' },
      el(
        'div',
        { className: 'building-card-head' },
        el(
          'div',
          {},
          el('span', { className: 'code-chip' }, b.code),
          el('h4', {}, b.name)
        ),
        el('span', { className: `status-badge status-${status}` }, status)
      ),
      el('p', { className: 'kb-content' }, b.description || 'No description provided.'),
      el(
        'div',
        { className: 'building-meta' },
        el('div', {}, el('strong', {}, 'Structure: '), `${b.floors} ${b.floors === 1 ? 'level' : 'floors'} · ${b.wingCount} ${b.wingCount === 1 ? 'zone' : 'wings'}`),
        el('div', {}, el('strong', {}, 'Hours: '), b.hours || '—'),
        el('div', {}, el('strong', {}, 'Accessibility: '), b.accessibility || '—')
      ),
      el(
        'div',
        { className: 'building-card-foot' },
        el('button', { type: 'button', className: 'btn btn-outline btn-sm', onClick: () => openBuildingModal(b) }, 'Edit Building'),
        el(
          'button',
          {
            type: 'button',
            className: 'btn btn-ghost btn-sm',
            style: 'color:var(--danger)',
            onClick: () =>
              askConfirm(
                `Remove building "${b.name}"?`,
                'This deletes the building overview record from campus information.',
                () => deleteBuilding(b.id)
              ),
          },
          'Delete'
        )
      )
    );
    grid.append(card);
  }
}

function openBuildingModal(b = null) {
  buildingForm.reset();
  document.querySelector('#bldg-dialog-title').textContent = b ? `Edit ${b.name}` : 'Add Campus Building';
  buildingForm.elements.id.value = b?.id || '';
  buildingForm.elements.code.value = b?.code || '';
  buildingForm.elements.name.value = b?.name || '';
  buildingForm.elements.status.value = b?.status || 'open';
  buildingForm.elements.floors.value = b?.floors ?? 1;
  buildingForm.elements.wingCount.value = b?.wingCount ?? 1;
  buildingForm.elements.hours.value = b?.hours || 'Mon–Sat, 07:00 AM – 08:00 PM';
  buildingForm.elements.accessibility.value = b?.accessibility || '';
  buildingForm.elements.description.value = b?.description || '';
  buildingDialog.showModal();
  buildingForm.elements.code.focus();
}

document.querySelector('#btn-add-building').addEventListener('click', () => openBuildingModal(null));

buildingForm.addEventListener('submit', async event => {
  event.preventDefault();
  const f = buildingForm.elements;
  const id = f.id.value.trim();
  const payload = {
    code: f.code.value.trim(),
    name: f.name.value.trim(),
    status: f.status.value,
    floors: Number(f.floors.value) || 1,
    wingCount: Number(f.wingCount.value) || 1,
    hours: f.hours.value.trim(),
    accessibility: f.accessibility.value.trim(),
    description: f.description.value.trim(),
  };

  try {
    if (id) {
      const updated = await apiFetch(`/api/admin/buildings/${encodeURIComponent(id)}`, { method: 'PUT', body: payload });
      const idx = state.buildings.findIndex(b => b.id === id);
      if (idx !== -1) state.buildings[idx] = updated;
      showToast(`Updated building "${updated.name}".`);
    } else {
      const created = await apiFetch('/api/admin/buildings', { method: 'POST', body: payload });
      state.buildings.push(created);
      showToast(`Added building "${created.name}".`);
    }
    buildingDialog.close();
    renderBuildingsGrid();
    refreshOverviewOnly();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

async function deleteBuilding(id) {
  try {
    await apiFetch(`/api/admin/buildings/${encodeURIComponent(id)}`, { method: 'DELETE' });
    state.buildings = state.buildings.filter(b => b.id !== id);
    renderBuildingsGrid();
    refreshOverviewOnly();
    showToast('Building record deleted.');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// =========================================================================
// MODULE: MANAGE CAMPUS INFORMATION — GENERAL PROFILE & NOTICES
// =========================================================================
const profileForm = document.querySelector('#campus-profile-form');

function populateCampusProfileForm() {
  const ci = state.campusInfo;
  if (!ci) return;
  const f = profileForm.elements;
  f.campusName.value = ci.campusName || '';
  f.institutionName.value = ci.institutionName || '';
  f.tagline.value = ci.tagline || '';
  f.address.value = ci.address || '';
  f.operatingHours.value = ci.operatingHours || '';
  f.officeHours.value = ci.officeHours || '';
  f.contactEmail.value = ci.contactEmail || '';
  f.contactPhone.value = ci.contactPhone || '';
  f.emergencyHotline.value = ci.emergencyHotline || '';
  f.overview.value = ci.overview || '';
  f.announcementEnabled.checked = Boolean(ci.announcementEnabled);
  f.announcementTitle.value = ci.announcementTitle || '';
  f.announcementText.value = ci.announcementText || '';
  document.querySelector('#profile-updated-meta').textContent = `Last updated ${formatDateTime(ci.updatedAt)}`;
}

profileForm.addEventListener('submit', async event => {
  event.preventDefault();
  const f = profileForm.elements;
  const payload = {
    campusName: f.campusName.value.trim(),
    institutionName: f.institutionName.value.trim(),
    tagline: f.tagline.value.trim(),
    address: f.address.value.trim(),
    operatingHours: f.operatingHours.value.trim(),
    officeHours: f.officeHours.value.trim(),
    contactEmail: f.contactEmail.value.trim(),
    contactPhone: f.contactPhone.value.trim(),
    emergencyHotline: f.emergencyHotline.value.trim(),
    overview: f.overview.value.trim(),
    announcementEnabled: f.announcementEnabled.checked,
    announcementTitle: f.announcementTitle.value.trim(),
    announcementText: f.announcementText.value.trim(),
  };

  try {
    state.campusInfo = await apiFetch('/api/admin/campus/info', { method: 'PUT', body: payload });
    populateCampusProfileForm();
    refreshOverviewOnly();
    showToast('Campus profile and advisory notice saved.');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

// =========================================================================
// MODULE: AI CAMPUS ASSISTANT KNOWLEDGE BASE
// =========================================================================
const kbSearch = document.querySelector('#kb-search');
const kbFilterStatus = document.querySelector('#kb-filter-status');
const kbFilterCat = document.querySelector('#kb-filter-cat');

function getFilteredKbEntries() {
  const q = kbSearch.value.trim().toLowerCase();
  const st = kbFilterStatus.value;
  const cat = kbFilterCat.value;

  return state.kbEntries.filter(entry => {
    if (st !== 'all' && entry.status !== st) return false;
    if (cat !== 'all' && entry.category !== cat) return false;
    if (q) {
      const hay = [entry.title, entry.category, entry.audience, entry.content, ...(entry.keywords || [])]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderKbList() {
  const filtered = getFilteredKbEntries();
  const authCount = state.kbEntries.filter(e => e.status === 'authorized').length;
  document.querySelector('#kb-count-label').textContent =
    `Showing ${filtered.length} of ${state.kbEntries.length} entries (${authCount} Authorized)`;

  const container = document.querySelector('#kb-list');
  container.replaceChildren();
  if (!filtered.length) {
    container.append(el('div', { className: 'empty-state' }, 'No knowledge base entries match your filter.'));
    return;
  }

  for (const entry of filtered) {
    const isAuth = entry.status === 'authorized';
    const nextStatus = isAuth ? 'draft' : 'authorized';
    const toggleLabel = isAuth ? 'Move to Draft' : 'Authorize Live';
    const statusLabel = isAuth ? 'Authorized' : entry.status === 'draft' ? 'Draft' : 'Archived';

    const kwNodes = (entry.keywords || []).map(k => el('span', { className: 'kw-tag' }, k));

    const card = el(
      'article',
      { className: `kb-card is-${entry.status}` },
      el(
        'div',
        { className: 'kb-card-top' },
        el(
          'div',
          {},
          el('h3', {}, entry.title),
          el(
            'div',
            { className: 'kb-meta-row' },
            el('span', {}, entry.category),
            el('span', {}, '·'),
            el('span', {}, `Audience: ${entry.audience}`),
            el('span', {}, '·'),
            el('span', {}, `Updated ${formatDateTime(entry.updatedAt)}`)
          )
        ),
        el('span', { className: `status-badge status-${entry.status}` }, statusLabel)
      ),
      el('p', { className: 'kb-content' }, entry.content),
      kwNodes.length ? el('div', { className: 'kb-keywords' }, ...kwNodes) : null,
      el(
        'div',
        { className: 'kb-card-actions' },
        el(
          'button',
          {
            type: 'button',
            className: `btn btn-sm ${isAuth ? 'btn-outline' : 'btn-primary'}`,
            onClick: () => toggleKbStatus(entry.id, nextStatus),
          },
          toggleLabel
        ),
        el(
          'div',
          { className: 'row-actions' },
          el('button', { type: 'button', className: 'btn btn-outline btn-sm', onClick: () => openKbModal(entry) }, 'Edit'),
          el(
            'button',
            {
              type: 'button',
              className: 'btn btn-ghost btn-sm',
              style: 'color:var(--danger)',
              onClick: () =>
                askConfirm(
                  `Delete "${entry.title}"?`,
                  'The AI Campus Assistant will no longer be able to reference this article.',
                  () => deleteKbEntry(entry.id)
                ),
            },
            'Delete'
          )
        )
      )
    );
    container.append(card);
  }
}

for (const ctrl of [kbSearch, kbFilterStatus, kbFilterCat]) {
  ctrl.addEventListener('input', renderKbList);
  ctrl.addEventListener('change', renderKbList);
}

function openKbModal(entry = null) {
  kbForm.reset();
  document.querySelector('#kb-dialog-title').textContent = entry ? 'Edit Knowledge Entry' : 'New Authorized Knowledge Entry';
  kbForm.elements.id.value = entry?.id || '';
  kbForm.elements.title.value = entry?.title || '';
  kbForm.elements.category.value = entry?.category || 'Campus Facilities';
  kbForm.elements.audience.value = entry?.audience || 'All';
  kbForm.elements.status.value = entry?.status || 'authorized';
  kbForm.elements.keywords.value = (entry?.keywords || []).join(', ');
  kbForm.elements.content.value = entry?.content || '';
  kbDialog.showModal();
  kbForm.elements.title.focus();
}

document.querySelector('#btn-add-kb').addEventListener('click', () => openKbModal(null));
document.querySelector('#quick-new-kb').addEventListener('click', () => {
  switchView('kb');
  openKbModal(null);
});

kbForm.addEventListener('submit', async event => {
  event.preventDefault();
  const f = kbForm.elements;
  const id = f.id.value.trim();
  const payload = {
    title: f.title.value.trim(),
    category: f.category.value,
    audience: f.audience.value,
    status: f.status.value,
    keywords: f.keywords.value,
    content: f.content.value.trim(),
  };

  try {
    if (id) {
      const updated = await apiFetch(`/api/admin/kb/${encodeURIComponent(id)}`, { method: 'PUT', body: payload });
      const idx = state.kbEntries.findIndex(k => k.id === id);
      if (idx !== -1) state.kbEntries[idx] = updated;
      showToast(`Updated "${updated.title}".`);
    } else {
      const created = await apiFetch('/api/admin/kb', { method: 'POST', body: payload });
      state.kbEntries.unshift(created);
      showToast(`Created "${created.title}" (${created.status}).`);
    }
    kbDialog.close();
    renderKbList();
    refreshOverviewOnly();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

async function toggleKbStatus(id, nextStatus) {
  try {
    const updated = await apiFetch(`/api/admin/kb/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: { status: nextStatus },
    });
    const idx = state.kbEntries.findIndex(k => k.id === id);
    if (idx !== -1) state.kbEntries[idx] = updated;
    renderKbList();
    refreshOverviewOnly();
    showToast(
      nextStatus === 'authorized'
        ? `"${updated.title}" is now Authorized for the AI Assistant.`
        : `"${updated.title}" moved to Draft (excluded from AI Assistant).`
    );
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteKbEntry(id) {
  try {
    await apiFetch(`/api/admin/kb/${encodeURIComponent(id)}`, { method: 'DELETE' });
    state.kbEntries = state.kbEntries.filter(k => k.id !== id);
    renderKbList();
    refreshOverviewOnly();
    showToast('Knowledge base entry deleted.');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Live AI Assistant Sandbox Tester
const kbTestForm = document.querySelector('#kb-test-form');
const kbTestInput = document.querySelector('#kb-test-input');
const kbTestStudent = document.querySelector('#kb-test-student');
const kbTestOutput = document.querySelector('#kb-test-output');

async function runKbTest(question) {
  kbTestOutput.replaceChildren(el('div', { className: 'sandbox-empty' }, 'Querying local Campus AI engine…'));
  try {
    const res = await apiFetch('/api/admin/kb/test', {
      method: 'POST',
      body: {
        question,
        simulateStudent: Boolean(kbTestStudent?.checked),
      },
    });
    kbTestOutput.replaceChildren();

    const metaRow = el(
      'div',
      { className: 'sandbox-meta-pills' },
      el('span', { className: 'source-pill' }, `Intent: ${res.intent || 'knowledge'}`),
      el('span', { className: 'source-pill' }, `${res.latencyMs || 1} ms`),
      res.suggestedAction
        ? el('span', { className: 'source-pill is-action' }, `3D Action: ${res.suggestedAction.type} → ${res.suggestedAction.code}`)
        : null
    );
    kbTestOutput.append(metaRow);
    kbTestOutput.append(el('div', { className: 'sandbox-answer' }, res.answer));

    if (res.directions?.length) {
      const dirList = el(
        'ol',
        { className: 'sandbox-directions' },
        ...res.directions.map(step => el('li', {}, step))
      );
      kbTestOutput.append(el('div', { className: 'sandbox-directions-wrap' }, el('strong', {}, 'Generated Walking Route:'), dirList));
    }

    const sourcesWrap = el('div', { className: 'sandbox-sources' });
    if (res.sources?.length) {
      sourcesWrap.append(
        el('strong', {}, 'Cited Authorized Sources:'),
        el(
          'div',
          { className: 'sandbox-source-list' },
          ...res.sources.map(s => el('span', { className: 'source-pill' }, s.title))
        )
      );
    } else {
      sourcesWrap.append(el('strong', { style: 'color:var(--warn)' }, 'No Authorized Match (Fallback Returned)'));
    }
    sourcesWrap.append(
      el(
        'span',
        { className: 'sandbox-note' },
        `${res.excludedDraftCount || 0} draft/archived KB article(s) strictly excluded from AI retrieval.`
      )
    );
    kbTestOutput.append(sourcesWrap);
  } catch (err) {
    kbTestOutput.replaceChildren(el('div', { className: 'sandbox-empty', style: 'color:var(--danger)' }, err.message));
  }
}

kbTestForm.addEventListener('submit', event => {
  event.preventDefault();
  const q = kbTestInput.value.trim();
  if (!q) return;
  runKbTest(q);
});

for (const chip of document.querySelectorAll('[data-test-q]')) {
  chip.addEventListener('click', () => {
    kbTestInput.value = chip.dataset.testQ;
    runKbTest(chip.dataset.testQ);
  });
}

// =========================================================================
// MODULE: AI CONFIGURATION & QUERY ANALYTICS
// =========================================================================
const aiConfigForm = document.querySelector('#ai-config-form');

function populateAiConfigForm() {
  const cfg = state.aiConfig;
  if (!cfg || !aiConfigForm) return;
  const f = aiConfigForm.elements;
  f.assistantName.value = cfg.assistantName || '';
  f.responseStyle.value = cfg.responseStyle || 'friendly';
  f.welcomeMessage.value = cfg.welcomeMessage || '';
  f.fallbackMessage.value = cfg.fallbackMessage || '';
  f.quickPrompts.value = (cfg.quickPrompts || []).join('\n');
  f.autoNavigateOnDirections.checked = Boolean(cfg.autoNavigateOnDirections);
  f.enableSpatialDirections.checked = Boolean(cfg.enableSpatialDirections);
  f.enableScheduleAwareness.checked = Boolean(cfg.enableScheduleAwareness);
  const meta = document.querySelector('#ai-config-updated-meta');
  if (meta) meta.textContent = cfg.updatedAt ? `Last updated ${formatDateTime(cfg.updatedAt)}` : 'Default configuration';
}

aiConfigForm?.addEventListener('submit', async event => {
  event.preventDefault();
  const f = aiConfigForm.elements;
  const payload = {
    assistantName: f.assistantName.value.trim(),
    responseStyle: f.responseStyle.value,
    welcomeMessage: f.welcomeMessage.value.trim(),
    fallbackMessage: f.fallbackMessage.value.trim(),
    quickPrompts: f.quickPrompts.value,
    autoNavigateOnDirections: f.autoNavigateOnDirections.checked,
    enableSpatialDirections: f.enableSpatialDirections.checked,
    enableScheduleAwareness: f.enableScheduleAwareness.checked,
  };
  try {
    const res = await apiFetch('/api/admin/ai/config', { method: 'PUT', body: payload });
    state.aiConfig = res.config;
    populateAiConfigForm();
    refreshOverviewOnly();
    showToast('Campus AI configuration saved and synced live.');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

function renderAiAnalytics() {
  const stats = state.aiStats || { totalQueries: 0, groundedRate: 100, fallbackCount: 0, topIntents: [] };
  const logs = state.aiLogs || [];

  const totalEl = document.querySelector('#ai-stat-total');
  const rateEl = document.querySelector('#ai-stat-rate');
  const fbEl = document.querySelector('#ai-stat-fallbacks');
  const topEl = document.querySelector('#ai-stat-top-intent');
  if (totalEl) totalEl.textContent = String(stats.totalQueries);
  if (rateEl) rateEl.textContent = `${stats.groundedRate}%`;
  if (fbEl) fbEl.textContent = String(stats.fallbackCount);
  if (topEl) topEl.textContent = stats.topIntents?.[0]?.intent || '—';

  const tbody = document.querySelector('#ai-logs-tbody');
  if (!tbody) return;
  tbody.replaceChildren();

  if (!logs.length) {
    tbody.append(
      el('tr', {}, el('td', { colSpan: '6', className: 'empty-cell' }, 'No student or guest AI queries recorded yet.'))
    );
    return;
  }

  for (const log of logs) {
    const createKbBtn = el(
      'button',
      {
        type: 'button',
        className: 'btn btn-outline btn-sm',
        onClick: () => {
          switchKbTab('articles');
          openKbModal({
            title: log.question.slice(0, 90),
            category: 'Student Services',
            audience: 'All',
            status: 'authorized',
            keywords: log.question
              .toLowerCase()
              .replace(/[^a-z0-9\s]+/g, ' ')
              .split(/\s+/)
              .filter(w => w.length >= 4)
              .slice(0, 6),
            content: '',
          });
        },
      },
      '+ Add KB'
    );

    tbody.append(
      el(
        'tr',
        {},
        el('td', { className: 'muted-meta' }, formatDateTime(log.timestamp)),
        el('td', {}, el('span', { className: 'code-chip' }, log.role || 'guest')),
        el('td', {}, el('strong', {}, log.question)),
        el('td', {}, el('span', { className: 'kw-tag' }, log.intent || 'knowledge')),
        el(
          'td',
          {},
          el(
            'span',
            { className: `status-badge ${log.fallback ? 'status-draft' : 'status-authorized'}` },
            log.fallback ? 'Fallback' : `Grounded (${log.sourceCount || 1})`
          )
        ),
        el('td', { className: 'col-actions' }, createKbBtn)
      )
    );
  }
}

document.querySelector('#btn-refresh-ai-logs')?.addEventListener('click', () => {
  refreshAiConfigAndLogs().then(() => showToast('AI query logs refreshed.'));
});

document.querySelector('#btn-clear-ai-logs')?.addEventListener('click', () => {
  askConfirm(
    'Clear Campus AI query logs?',
    'This clears the recent student and guest query analytics history.',
    async () => {
      try {
        const res = await apiFetch('/api/admin/ai/logs', { method: 'DELETE' });
        state.aiStats = res.stats;
        state.aiLogs = res.logs || [];
        renderAiAnalytics();
        refreshOverviewOnly();
        showToast('AI query logs cleared.');
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  );
});

// =========================================================================
// DIALOG HELPERS & CONFIRMATION MODAL
// =========================================================================
function askConfirm(title, message, onProceed) {
  confirmTitle.textContent = title;
  confirmMessage.textContent = message;
  state.pendingConfirm = onProceed;
  confirmDialog.showModal();
}

confirmProceedBtn.addEventListener('click', async () => {
  const fn = state.pendingConfirm;
  state.pendingConfirm = null;
  confirmDialog.close();
  if (fn) await fn();
});

for (const btn of document.querySelectorAll('[data-close-dialog]')) {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.closeDialog)?.close();
  });
}

for (const dlg of document.querySelectorAll('dialog.admin-dialog')) {
  dlg.addEventListener('click', event => {
    if (event.target === dlg) dlg.close();
  });
}

// =========================================================================
// INITIALIZE
// =========================================================================
checkAdminSession();
