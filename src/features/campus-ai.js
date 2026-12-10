// =========================================================================
// BCC ANO CAMPUS · DEDICATED CAMPUS AI ASSISTANT DRAWER
// Multi-turn conversational AI, spatial awareness, turn-by-turn walking
// directions, 3D wayfinding actions (Guide me / Go there), and live sync
// with administrator-configured prompts and authorized knowledge base.
// =========================================================================

import { findLocationByRoomCode } from '../shared/campus-directory.js';

const FLOOR_LABELS = ['Ground Floor (1F)', '2nd Floor (2F)', '3rd Floor (3F)', '4th Floor (4F)'];

const DEFAULT_PUBLIC_CONFIG = {
  assistantName: 'BCC Campus AI',
  welcomeMessage:
    "Hi! I'm your BCC Ano Campus AI. Ask me for step-by-step room directions, nearest facilities, your class schedule, office hours, or campus guidelines.",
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
};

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

export function setupCampusAI({
  directory,
  getAvatarContext,
  getActiveDestination,
  onNavigate,
  onTravel,
  onStopWalking,
}) {
  const triggerBtn = document.querySelector('#ai-button');
  const fabBtn = document.querySelector('#ai-fab');
  const drawer = document.querySelector('#campus-ai-drawer');
  const titleEl = document.querySelector('#ai-drawer-title');
  const spatialPill = document.querySelector('#ai-spatial-pill');
  const threadEl = document.querySelector('#ai-thread');
  const form = document.querySelector('#ai-form');
  const input = document.querySelector('#ai-input');
  const submitBtn = document.querySelector('#ai-submit');
  const clearBtn = document.querySelector('#ai-clear-btn');
  const closeBtn = document.querySelector('#ai-close-btn');

  let config = { ...DEFAULT_PUBLIC_CONFIG };
  let isOpen = false;
  let isBusy = false;
  let lastLocationCode = null;
  const history = []; // { role: 'user'|'assistant', text, resolvedLocationCode? }

  function findNearestLabel(avatar) {
    if (!avatar || !directory?.length) return 'Outdoor Grounds';
    const zone = avatar.inside ? FLOOR_LABELS[avatar.floor] || 'Main Building' : 'Outdoor Grounds';
    let best = null;
    let bestDist = Infinity;
    for (const loc of directory) {
      if (Boolean(loc.indoor) !== Boolean(avatar.inside)) continue;
      if (avatar.inside && Number(loc.floor) !== Number(avatar.floor)) continue;
      if (loc.id === 'bldg-main') continue;
      const dx = (loc.entry?.x ?? loc.position.x) - avatar.x;
      const dz = (loc.entry?.z ?? loc.position.z) - avatar.z;
      const d = Math.hypot(dx, dz);
      if (d < bestDist) {
        bestDist = d;
        best = loc;
      }
    }
    if (best && bestDist < 28) {
      return `${zone} · Near ${best.shortCode || best.code}`;
    }
    return zone;
  }

  function refreshSpatialPill() {
    if (!spatialPill) return;
    const ctx = getAvatarContext?.();
    spatialPill.textContent = findNearestLabel(ctx);
  }

  function scrollThreadToBottom() {
    if (!threadEl) return;
    requestAnimationFrame(() => {
      threadEl.scrollTop = threadEl.scrollHeight;
    });
  }

  function renderFormattedBody(text) {
    const container = el('div', { className: 'ai-msg-body' });
    const lines = String(text || '').split('\n');
    let currentList = null;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        currentList = null;
        continue;
      }
      if (line.startsWith('•') || line.startsWith('- ')) {
        if (!currentList) {
          currentList = el('ul', { className: 'ai-bullet-list' });
          container.append(currentList);
        }
        currentList.append(el('li', {}, line.replace(/^[•-]\s*/, '')));
      } else {
        currentList = null;
        container.append(el('p', {}, line));
      }
    }
    return container;
  }

  function renderWelcomeCard() {
    threadEl.replaceChildren();
    const prompts = (config.quickPrompts || DEFAULT_PUBLIC_CONFIG.quickPrompts).slice(0, 6);
    const chipsWrap = el(
      'div',
      { className: 'ai-prompt-grid', role: 'group', 'aria-label': 'Suggested questions' },
      ...prompts.map(q =>
        el(
          'button',
          {
            type: 'button',
            className: 'ai-prompt-chip',
            onClick: () => submitQuestion(q),
          },
          q
        )
      )
    );

    const welcomeCard = el(
      'div',
      { className: 'ai-welcome-card' },
      el(
        'div',
        { className: 'ai-welcome-head' },
        el('img', { className: 'ai-welcome-logo', src: '/campus-ai-logo.svg', alt: 'Code 455 Campus AI mascot' }),
        el(
          'div',
          { className: 'ai-welcome-meta' },
          el('span', { className: 'ai-welcome-eyebrow' }, 'Code 455 · Grounded Campus Guide'),
          el('strong', {}, config.assistantName || DEFAULT_PUBLIC_CONFIG.assistantName)
        )
      ),
      el('p', { className: 'ai-welcome-copy' }, config.welcomeMessage),
      chipsWrap
    );
    threadEl.append(welcomeCard);
  }

  function removeStaleFollowUps() {
    for (const old of threadEl.querySelectorAll('.ai-followups')) {
      old.remove();
    }
  }

  function appendUserBubble(text) {
    removeStaleFollowUps();
    const bubble = el('div', { className: 'ai-msg ai-msg-user' }, el('p', {}, text));
    threadEl.append(bubble);
    scrollThreadToBottom();
  }

  function resolveDirectoryPlace(code) {
    return findLocationByRoomCode(directory, code);
  }

  function triggerGuide(code, btnEl = null) {
    const place = resolveDirectoryPlace(code);
    if (!place) return false;
    onNavigate?.(place);
    if (btnEl) {
      btnEl.textContent = 'Guiding ✓';
      btnEl.classList.add('is-active');
    }
    return true;
  }

  function triggerTravel(code) {
    const place = resolveDirectoryPlace(code);
    if (!place) return false;
    onNavigate?.(place);
    onTravel?.(place);
    refreshSpatialPill();
    if (window.matchMedia('(max-width: 720px)').matches) {
      close();
    }
    return true;
  }

  function buildLocationCard(loc) {
    const status = loc.status || 'open';
    const metaParts = [loc.floorLabel, loc.wing];
    if (loc.distanceMeters !== null && loc.distanceMeters !== undefined) {
      metaParts.push(`${loc.distanceMeters} m away`);
    }

    const guideBtn = el(
      'button',
      {
        type: 'button',
        className: 'ai-loc-btn ai-loc-btn-guide',
        onClick: event => triggerGuide(loc.code, event.currentTarget),
      },
      'Guide me'
    );

    const goBtn = el(
      'button',
      {
        type: 'button',
        className: 'ai-loc-btn ai-loc-btn-go',
        onClick: () => triggerTravel(loc.code),
      },
      'Go there'
    );

    const statusBadge =
      status !== 'open'
        ? el(
            'span',
            { className: `ai-loc-status is-${status}` },
            status === 'maintenance' ? 'Maintenance' : 'Restricted'
          )
        : null;

    return el(
      'div',
      { className: 'ai-loc-card' },
      el(
        'div',
        { className: 'ai-loc-top' },
        el('span', { className: `ai-loc-code cat-${loc.category || 'facility'}` }, loc.code),
        el(
          'div',
          { className: 'ai-loc-info' },
          el('strong', {}, loc.name),
          el('small', {}, metaParts.filter(Boolean).join(' · '))
        ),
        statusBadge
      ),
      el('div', { className: 'ai-loc-actions' }, guideBtn, goBtn)
    );
  }

  function renderAssistantReply(container, data) {
    container.replaceChildren();
    container.classList.remove('is-thinking');

    // Auto-triggered 3D wayfinding banner
    let autoBanner = null;
    if (data.suggestedAction?.code) {
      const code = data.suggestedAction.code;
      if (data.suggestedAction.type === 'travel') {
        if (triggerTravel(code)) {
          autoBanner = el('div', { className: 'ai-action-banner' }, `Moved directly to ${code} · 3D Guide active`);
        }
      } else if (data.suggestedAction.type === 'navigate') {
        if (triggerGuide(code)) {
          autoBanner = el('div', { className: 'ai-action-banner' }, `3D Wayfinding Guide activated → ${code}`);
        }
      }
    }
    if (autoBanner) container.append(autoBanner);

    // Core text body
    container.append(renderFormattedBody(data.answer || 'No authorized campus record found.'));

    // Step-by-step walking route
    if (Array.isArray(data.directions) && data.directions.length) {
      const routeCard = el(
        'div',
        { className: 'ai-route-card' },
        el('div', { className: 'ai-route-title' }, 'Walking Route'),
        el(
          'ol',
          { className: 'ai-route-steps' },
          ...data.directions.map(step => el('li', {}, step))
        )
      );
      container.append(routeCard);
    }

    // Interactive matched location cards (Guide me / Go there)
    if (Array.isArray(data.matchedLocations) && data.matchedLocations.length) {
      const cardsWrap = el(
        'div',
        { className: 'ai-loc-list' },
        ...data.matchedLocations.slice(0, 3).map(buildLocationCard)
      );
      container.append(cardsWrap);
    }

    // Verified authorized sources
    if (Array.isArray(data.sources) && data.sources.length) {
      const srcWrap = el(
        'div',
        { className: 'ai-sources' },
        el('span', { className: 'ai-sources-label' }, 'Verified:'),
        ...data.sources.map(s => el('span', { className: 'ai-source-chip' }, s.title))
      );
      container.append(srcWrap);
    }

    // Contextual follow-up chips
    if (Array.isArray(data.followUps) && data.followUps.length) {
      const followUps = el(
        'div',
        { className: 'ai-followups', role: 'group', 'aria-label': 'Follow-up suggestions' },
        ...data.followUps.slice(0, 3).map(prompt =>
          el(
            'button',
            {
              type: 'button',
              className: 'ai-followup-chip',
              onClick: () => submitQuestion(prompt),
            },
            prompt
          )
        )
      );
      threadEl.append(followUps);
    }

    scrollThreadToBottom();
  }

  async function submitQuestion(rawText) {
    const question = String(rawText ?? '').trim();
    if (!question || isBusy) return;

    if (!isOpen) open(false);
    refreshSpatialPill();
    appendUserBubble(question);

    isBusy = true;
    if (submitBtn) submitBtn.disabled = true;

    const replyCard = el(
      'div',
      { className: 'ai-msg ai-msg-assistant is-thinking' },
      el('div', { className: 'ai-thinking' }, el('i'), el('i'), el('i'), el('span', {}, 'Checking campus records…'))
    );
    threadEl.append(replyCard);
    scrollThreadToBottom();

    const avatarCtx = getAvatarContext?.() || null;
    const activeDest = getActiveDestination?.() || null;

    try {
      const res = await fetch('/api/public/assistant/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          history: history.slice(-6),
          context: {
            avatar: avatarCtx,
            lastLocationCode,
            activeDestination: activeDest ? { code: activeDest.code, name: activeDest.name } : null,
          },
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      history.push({ role: 'user', text: question });
      history.push({
        role: 'assistant',
        text: data.answer || '',
        resolvedLocationCode: data.resolvedLocationCode || null,
      });
      if (history.length > 16) history.splice(0, history.length - 16);
      if (data.resolvedLocationCode) {
        lastLocationCode = data.resolvedLocationCode;
      }

      renderAssistantReply(replyCard, data);
    } catch {
      replyCard.classList.remove('is-thinking');
      replyCard.replaceChildren(
        el(
          'div',
          { className: 'ai-msg-body' },
          el('p', {}, 'Could not reach the Campus AI service right now. Please try again in a moment.')
        )
      );
    } finally {
      isBusy = false;
      if (submitBtn) submitBtn.disabled = false;
      scrollThreadToBottom();
    }
  }

  function open(focusInput = true) {
    onStopWalking?.();
    isOpen = true;
    drawer.hidden = false;
    requestAnimationFrame(() => drawer.classList.add('is-open'));
    triggerBtn?.classList.add('is-active');
    triggerBtn?.setAttribute('aria-expanded', 'true');
    fabBtn?.classList.add('is-hidden');
    fabBtn?.setAttribute('aria-expanded', 'true');
    refreshSpatialPill();
    if (focusInput) {
      setTimeout(() => input?.focus(), 60);
    }
  }

  function close() {
    isOpen = false;
    drawer.classList.remove('is-open');
    triggerBtn?.classList.remove('is-active');
    triggerBtn?.setAttribute('aria-expanded', 'false');
    fabBtn?.classList.remove('is-hidden');
    fabBtn?.setAttribute('aria-expanded', 'false');
    setTimeout(() => {
      if (!isOpen) drawer.hidden = true;
    }, 180);
  }

  function toggle() {
    if (isOpen) close();
    else open(true);
  }

  function resetConversation() {
    history.length = 0;
    lastLocationCode = null;
    renderWelcomeCard();
    refreshSpatialPill();
  }

  function applyConfig(nextConfig) {
    if (!nextConfig || typeof nextConfig !== 'object') return;
    config = { ...DEFAULT_PUBLIC_CONFIG, ...nextConfig };
    if (titleEl) titleEl.textContent = config.assistantName || DEFAULT_PUBLIC_CONFIG.assistantName;
    if (history.length === 0) {
      renderWelcomeCard();
    }
  }

  // Event wiring
  triggerBtn?.addEventListener('click', toggle);
  fabBtn?.addEventListener('click', () => open(true));
  closeBtn?.addEventListener('click', close);
  clearBtn?.addEventListener('click', () => {
    resetConversation();
    input?.focus();
  });

  form?.addEventListener('submit', event => {
    event.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    input.value = '';
    submitQuestion(q);
  });

  input?.addEventListener('focus', () => onStopWalking?.());
  input?.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      input.blur();
      close();
    }
    event.stopPropagation();
  });

  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isOpen && !document.querySelector('dialog[open]')) {
      close();
      return;
    }
    if (
      event.key?.toLowerCase() === 'k' &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !document.querySelector('#world')?.inert &&
      !document.querySelector('dialog[open]')
    ) {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      event.preventDefault();
      toggle();
    }
  });

  // Initialize welcome state
  renderWelcomeCard();

  return {
    open,
    close,
    toggle,
    ask: submitQuestion,
    reset: resetConversation,
    applyConfig,
    refreshSpatialPill,
    isOpen: () => isOpen,
  };
}
