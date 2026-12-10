import { searchDirectory } from '../shared/campus-directory.js';

const CATEGORY_LABELS = {
  classroom: 'Classroom',
  office: 'Office',
  building: 'Building',
  facility: 'Facility',
};

export function setupRoomFinder({ directory, guide, getAvatarState, onTravel, onStopWalking }) {
  const triggerBtn = document.querySelector('#finder-button');
  const dialog = document.querySelector('#finder-dialog');
  const closeBtn = dialog.querySelector('.finder-close');
  const searchInput = dialog.querySelector('#finder-search');
  const clearSearchBtn = dialog.querySelector('#finder-clear-search');
  const categoryBar = dialog.querySelector('#finder-categories');
  const floorBar = dialog.querySelector('#finder-floors');
  const countEl = dialog.querySelector('#finder-count');
  const resultsEl = dialog.querySelector('#finder-results');
  const emptyEl = dialog.querySelector('#finder-empty');

  // Active destination HUD
  const hud = document.querySelector('#destination-hud');
  const hudArrow = hud.querySelector('.dest-arrow');
  const hudCode = hud.querySelector('#dest-code');
  const hudName = hud.querySelector('#dest-name');
  const hudMeta = hud.querySelector('#dest-meta');
  const hudGoBtn = hud.querySelector('#dest-go');
  const hudChangeBtn = hud.querySelector('#dest-change');
  const hudClearBtn = hud.querySelector('#dest-clear');

  let activeCategory = 'all';
  let activeFloor = 'all';
  let currentMatches = [];
  let highlightedIndex = 0;

  function computeDistance(place) {
    const { position } = getAvatarState();
    const dx = place.position.x - position.x;
    const dy = place.position.y - (position.y - 0.13);
    const dz = place.position.z - position.z;
    return Math.round(Math.hypot(dx, dy, dz));
  }

  function renderResults() {
    const query = searchInput.value.trim();
    clearSearchBtn.hidden = !query;

    currentMatches = searchDirectory(directory, query, {
      category: activeCategory,
      floor: activeFloor,
    });

    const activeDestId = guide.getDestination()?.id ?? null;
    highlightedIndex = Math.min(highlightedIndex, Math.max(0, currentMatches.length - 1));

    const total = currentMatches.length;
    countEl.textContent =
      total === 1 ? '1 location found' : `${total} locations found`;

    resultsEl.replaceChildren();
    emptyEl.hidden = total > 0;

    if (!total) return;

    const fragment = document.createDocumentFragment();
    currentMatches.forEach((place, idx) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'finder-item';
      btn.dataset.index = String(idx);
      if (idx === highlightedIndex) btn.classList.add('is-highlighted');
      if (place.id === activeDestId) btn.classList.add('is-selected');

      const badge = document.createElement('span');
      badge.className = `finder-code cat-${place.category}`;
      badge.textContent = place.shortCode;

      const copy = document.createElement('span');
      copy.className = 'finder-copy';
      const title = document.createElement('strong');
      title.textContent = place.name;
      const sub = document.createElement('small');
      sub.textContent = `${place.code} · ${place.floorLabel} · ${place.wing}`;
      copy.append(title, sub);
      if (place.description) {
        const desc = document.createElement('small');
        desc.className = 'finder-desc';
        desc.textContent = place.description;
        copy.append(desc);
      }

      const right = document.createElement('span');
      right.className = 'finder-right';
      const dist = document.createElement('span');
      dist.className = 'finder-dist';
      dist.textContent = `${computeDistance(place)} m`;
      const tag = document.createElement('span');
      tag.className = 'finder-tag';
      if (place.status && place.status !== 'open') {
        tag.classList.add(`finder-status-${place.status}`);
        tag.textContent = place.status === 'maintenance' ? 'Maintenance' : 'Restricted';
      } else {
        tag.textContent = place.id === activeDestId ? 'Selected' : CATEGORY_LABELS[place.category];
      }
      right.append(dist, tag);

      btn.append(badge, copy, right);
      btn.addEventListener('click', () => selectDestination(place));
      btn.addEventListener('mouseenter', () => setHighlight(idx, false));
      li.append(btn);
      fragment.append(li);
    });

    resultsEl.append(fragment);
  }

  function setHighlight(index, scrollIntoView = true) {
    if (!currentMatches.length) return;
    highlightedIndex = (index + currentMatches.length) % currentMatches.length;
    const buttons = resultsEl.querySelectorAll('.finder-item');
    buttons.forEach((b, i) => {
      const active = i === highlightedIndex;
      b.classList.toggle('is-highlighted', active);
      if (active && scrollIntoView) {
        b.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function open() {
    onStopWalking?.();
    highlightedIndex = 0;
    if (!dialog.open) dialog.showModal();
    renderResults();
    searchInput.focus();
    searchInput.select();
  }

  function close() {
    if (dialog.open) dialog.close();
  }

  function selectDestination(place) {
    if (!place) return;
    guide.setDestination(place);
    hudCode.textContent = place.code;
    hudName.textContent = place.name;
    hudMeta.textContent = `${place.floorLabel} · ${place.wing}`;
    hud.classList.remove('is-arrived');
    hud.hidden = false;
    close();
  }

  function clearDestination() {
    guide.clearDestination();
    hud.hidden = true;
    hud.classList.remove('is-arrived');
  }

  let lastMetaText = '';
  function updateHud(navStatus) {
    if (!navStatus || hud.hidden) return;
    const { destination, distance, arrived, hint, bearingRad } = navStatus;
    hud.classList.toggle('is-arrived', arrived);
    if (!arrived) {
      const deg = (bearingRad * 180) / Math.PI;
      hudArrow.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    } else {
      hudArrow.style.transform = 'rotate(0deg)';
    }

    const nextMeta = arrived
      ? `Arrived · ${destination.floorLabel}`
      : hint
        ? `${distance} m · ${hint}`
        : `${distance} m · ${destination.floorLabel} · ${destination.wing}`;

    if (nextMeta !== lastMetaText) {
      hudMeta.textContent = nextMeta;
      lastMetaText = nextMeta;
    }
  }

  // Event wiring
  triggerBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) close();
  });

  searchInput.addEventListener('input', () => {
    highlightedIndex = 0;
    renderResults();
  });

  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    highlightedIndex = 0;
    renderResults();
    searchInput.focus();
  });

  searchInput.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlight(highlightedIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlight(highlightedIndex - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = currentMatches[highlightedIndex];
      if (target) selectDestination(target);
    }
  });

  categoryBar.addEventListener('click', event => {
    const btn = event.target.closest('button[data-category]');
    if (!btn) return;
    activeCategory = btn.dataset.category;
    for (const chip of categoryBar.querySelectorAll('button[data-category]')) {
      const isActive = chip === btn;
      chip.classList.toggle('is-active', isActive);
      chip.setAttribute('aria-pressed', String(isActive));
    }
    highlightedIndex = 0;
    renderResults();
    searchInput.focus();
  });

  floorBar.addEventListener('click', event => {
    const btn = event.target.closest('button[data-floor]');
    if (!btn) return;
    activeFloor = btn.dataset.floor;
    for (const chip of floorBar.querySelectorAll('button[data-floor]')) {
      const isActive = chip === btn;
      chip.classList.toggle('is-active', isActive);
      chip.setAttribute('aria-pressed', String(isActive));
    }
    highlightedIndex = 0;
    renderResults();
    searchInput.focus();
  });

  hudGoBtn.addEventListener('click', () => {
    const dest = guide.getDestination();
    if (dest) onTravel?.(dest);
  });
  hudChangeBtn.addEventListener('click', open);
  hudClearBtn.addEventListener('click', clearDestination);

  // Global quick-open shortcut: `/` or `Ctrl+K` / `Cmd+K`
  window.addEventListener('keydown', event => {
    const world = document.querySelector('#world');
    if (world.inert) return;
    const activeTag = document.activeElement?.tagName;
    const typing = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';

    if ((event.ctrlKey || event.metaKey) && event.key?.toLowerCase() === 'k') {
      event.preventDefault();
      if (dialog.open) close();
      else open();
      return;
    }

    if (event.key === '/' && !typing && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      open();
    }
  });

  return {
    open,
    close,
    selectDestination,
    clearDestination,
    updateHud,
  };
}
