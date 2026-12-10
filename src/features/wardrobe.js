import * as T from 'three';
import { applyAvatarAppearance } from './avatar-clothes.js';
import { normalizeAvatarAppearance } from '../shared/avatar-appearance.js';

const OUTFIT_PRESETS = {
  uniform: {
    top: 'polo',
    shirt: '#296550',
    accent: '#f9edd4',
    bottom: 'trousers',
    pants: '#3a4d55',
    shoes: '#3d3630',
    hat: 'none',
    bag: 'backpack',
    accessory: '#9b6849',
    glasses: 'none',
  },
  hoodie: {
    top: 'hoodie',
    shirt: '#3b5878',
    accent: '#eef1f5',
    bottom: 'trousers',
    pants: '#2f343b',
    shoes: '#e6e3dc',
    hat: 'beanie',
    bag: 'backpack',
    accessory: '#c45b43',
    glasses: 'none',
  },
  varsity: {
    top: 'jacket',
    shirt: '#7e2a35',
    accent: '#f4ead7',
    bottom: 'skirt',
    pants: '#2c3645',
    shoes: '#2b2826',
    hat: 'cap',
    bag: 'satchel',
    accessory: '#7e2a35',
    glasses: 'round',
  },
  summer: {
    top: 'tshirt',
    shirt: '#d98c45',
    accent: '#fff7e8',
    bottom: 'shorts',
    pants: '#4c6773',
    shoes: '#f2ede4',
    hat: 'cap',
    bag: 'satchel',
    accessory: '#2c5f4e',
    glasses: 'shades',
  },
};

export function setupWardrobe(avatar, materials, stopWalking) {
  const dialog = document.querySelector('#wardrobe');
  const form = dialog.querySelector('form');
  const portrait = document.querySelector('#portrait');
  const presetButtons = [...dialog.querySelectorAll('.preset-chip')];
  const defaultStorageKey = 'bcc-ano.avatar.v1';
  let storageKey = defaultStorageKey;
  const fields = [...form.querySelectorAll('[name]')];
  const defaults = new FormData(form);
  let appearance;

  const studio = new T.Scene();
  studio.background = new T.Color(0xdce8db);
  const model = avatar.clone();
  model.position.set(0, 0, 0);
  model.rotation.set(0, 0.25, 0);
  studio.add(model, new T.HemisphereLight(0xfff9ed, 0xccd6be, 2));
  const light = new T.DirectionalLight(0xfff5db, 2);
  light.position.set(-3, 5, 4);
  studio.add(light);

  const camera = new T.OrthographicCamera(-1, 1, 1.35, -1.35, 0.1, 20);
  camera.position.set(0, 1.32, 5);
  camera.lookAt(0, 1.08, 0);

  let renderer;
  function draw() {
    if (!dialog.open || !renderer) return;
    const w = portrait.clientWidth;
    const h = portrait.clientHeight;
    if (!w || !h) return;
    const halfH = 1.34;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.left = (-halfH * w) / h;
    camera.right = -camera.left;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.render(studio, camera);
  }

  function syncPresetHighlight() {
    for (const btn of presetButtons) {
      const preset = OUTFIT_PRESETS[btn.dataset.preset];
      const active =
        preset &&
        Object.entries(preset).every(
          ([k, v]) => form.elements[k]?.value.toLowerCase() === v.toLowerCase()
        );
      btn.classList.toggle('is-active', Boolean(active));
    }
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(appearance));
    } catch {}
  }

  function apply() {
    appearance = normalizeAvatarAppearance(Object.fromEntries(new FormData(form)));
    applyAvatarAppearance([avatar, model], materials, appearance);
    syncPresetHighlight();
    draw();
  }

  function loadAppearance(student) {
    storageKey = student?.avatarStyle ? `${defaultStorageKey}.${student.id}` : defaultStorageKey;
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(storageKey)) ?? {};
    } catch {}

    if (!saved.top && saved.sleeves === 'long') saved.top = 'sweater';

    for (const field of fields) {
      const fallback = (field.name === 'style' ? student?.avatarStyle :
        field.name === 'bottom' ? student?.avatarBottom : undefined) ?? defaults.get(field.name);
      const value = saved[field.name] ?? fallback;
      const valid = field.type === 'color'
        ? /^#[0-9a-f]{6}$/i.test(value)
        : [...field.options].some(option => option.value === value);
      field.value = valid ? value : fallback;
    }
    apply();
  }

  loadAppearance();

  form.addEventListener('input', () => {
    apply();
    save();
  });

  for (const btn of presetButtons) {
    btn.addEventListener('click', () => {
      const preset = OUTFIT_PRESETS[btn.dataset.preset];
      if (!preset) return;
      for (const [key, val] of Object.entries(preset)) {
        if (form.elements[key]) form.elements[key].value = val;
      }
      apply();
      save();
    });
  }

  // Drag-to-rotate avatar preview
  let dragX = 0;
  portrait.addEventListener('pointerdown', e => {
    portrait.setPointerCapture(e.pointerId);
    portrait.classList.add('is-dragging');
    dragX = e.clientX;
  });
  portrait.addEventListener('pointermove', e => {
    if (!portrait.hasPointerCapture(e.pointerId)) return;
    const dx = e.clientX - dragX;
    dragX = e.clientX;
    model.rotation.y += dx * 0.014;
    draw();
  });
  const endDrag = () => portrait.classList.remove('is-dragging');
  portrait.addEventListener('pointerup', endDrag);
  portrait.addEventListener('pointercancel', endDrag);
  portrait.addEventListener('lostpointercapture', endDrag);

  document.querySelector('#edit-avatar').addEventListener('click', () => {
    stopWalking();
    dialog.showModal();
    if (!renderer) {
      renderer = new T.WebGLRenderer({ antialias: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      portrait.append(renderer.domElement);
    }
    draw();
  });

  new ResizeObserver(draw).observe(portrait);
  return { loadAppearance, getAppearance: () => appearance };
}
