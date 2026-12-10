export const AVATAR_STYLES = {
  style: ['short', 'bob', 'bun'],
  top: ['polo', 'tshirt', 'hoodie', 'jacket', 'sweater'],
  bottom: ['trousers', 'shorts', 'skirt'],
  hat: ['none', 'cap', 'beanie'],
  bag: ['backpack', 'satchel', 'none'],
  glasses: ['none', 'round', 'shades'],
};

const DEFAULT_APPEARANCE = {
  style: 'short', top: 'polo', bottom: 'trousers', hat: 'none', bag: 'backpack', glasses: 'none',
  hair: '#44382e', skin: '#dba77f', shirt: '#296550', accent: '#f9edd4',
  pants: '#3a4d55', shoes: '#3d3630', accessory: '#9b6849',
};

export function normalizeAvatarAppearance(appearance) {
  const normalized = { ...DEFAULT_APPEARANCE };
  for (const key of Object.keys(normalized)) {
    const value = appearance?.[key];
    if (typeof value !== 'string') continue;
    const options = AVATAR_STYLES[key];
    if (options ? options.includes(value) : /^#[0-9a-f]{6}$/i.test(value)) normalized[key] = value;
  }
  return normalized;
}
