// Character sizes (baby ... giant, tiny, ogre, monster) and creature features (horns, fangs, tails, wings ...).  Pure: no DOM, unit-tested in Node.
//
// A size is a set of body proportions, not just a scale: a kid has a big head, big eyes and short legs; a brute is wide with long arms.
//   height   overall height (1 = an adult)       build   how wide the body is       headSize   head compared with the body
//   legs     leg length compared with the body   arms    arm length                  eyes       eye size (3D normal people)
// The AI picks a size by name ("size": "kid") and may still set any number itself: a number the AI wrote wins over the size.
// Features are ready-made pieces (horns, fangs, a tail...) drawn on every body in 2D and 3D; they become ordinary design "parts"
// (see design.js), tagged `gen` so they can be rebuilt whenever the character's colours change.

const num = (v, min, max, def) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };

export const SIZE_LIMITS = {
  height: [0.3, 4], build: [0.5, 2.2], headSize: [0.6, 2], legs: [0.6, 1.5], arms: [0.6, 1.6], eyes: [0.6, 1.8],
};

export const SIZE_INFO = [
  { id: 'baby', label: 'Baby', hint: 'knee-high with a huge head and tiny limbs', height: 0.42, build: 0.95, headSize: 1.5, legs: 0.62, arms: 0.68, eyes: 1.35 },
  { id: 'toddler', label: 'Toddler', hint: 'about waist-high, round and chubby', height: 0.52, build: 1.0, headSize: 1.42, legs: 0.7, arms: 0.75, eyes: 1.3 },
  { id: 'kid', label: 'Kid', hint: 'a child of 6-10: big head and eyes, short legs', height: 0.68, build: 0.9, headSize: 1.28, legs: 0.82, arms: 0.85, eyes: 1.2 },
  { id: 'teen', label: 'Teen', hint: 'a bit shorter than an adult, slim, slightly big head', height: 0.9, build: 0.9, headSize: 1.08, legs: 1.02, arms: 1.0, eyes: 1.05 },
  { id: 'adult', label: 'Adult', hint: 'the normal size', height: 1, build: 1, headSize: 1, legs: 1, arms: 1, eyes: 1 },
  { id: 'tall', label: 'Tall adult', hint: 'tall and lean with long legs', height: 1.18, build: 0.9, headSize: 0.92, legs: 1.12, arms: 1.06, eyes: 1 },
  { id: 'brute', label: 'Brute', hint: 'a huge strong person: very wide, long arms, small head', height: 1.28, build: 1.75, headSize: 0.85, legs: 0.95, arms: 1.15, eyes: 0.9 },
  { id: 'giant', label: 'Giant', hint: 'two and a half times a person', height: 2.5, build: 1.4, headSize: 0.85, legs: 1.0, arms: 1.05, eyes: 0.95 },
  { id: 'titan', label: 'Titan', hint: 'building-sized, four times a person', height: 4, build: 1.45, headSize: 0.8, legs: 1.0, arms: 1.05, eyes: 0.9 },
  { id: 'tiny', label: 'Tiny', hint: 'a fairy or bug: a third of a person', height: 0.32, build: 0.8, headSize: 1.25, legs: 0.9, arms: 0.9, eyes: 1.25 },
  { id: 'goblin', label: 'Goblin', hint: 'small, big-headed and long-armed, with pointy ears', height: 0.62, build: 0.82, headSize: 1.22, legs: 0.8, arms: 1.15, eyes: 1.3, features: ['pointy-ears'] },
  { id: 'troll', label: 'Troll', hint: 'a big, wide, long-armed brute with tusks', height: 1.9, build: 1.95, headSize: 0.82, legs: 0.82, arms: 1.25, eyes: 0.85, features: ['tusks'] },
  { id: 'monster', label: 'Monster', hint: 'a big beast with horns and fangs', height: 2.1, build: 1.6, headSize: 1.0, legs: 0.9, arms: 1.25, eyes: 1.05, features: ['horns', 'fangs'] },
];
export const SIZE_IDS = SIZE_INFO.map((s) => s.id);
const BY_ID = Object.fromEntries(SIZE_INFO.map((s) => [s.id, s]));
export const sizeInfo = (id) => BY_ID[id] || null;

/** The numbers of a size ({ height, build, headSize, legs, arms, eyes }); an unknown id gives the adult. */
export function sizeNumbers(id) {
  const s = BY_ID[id] || BY_ID.adult;
  return { height: s.height, build: s.build, headSize: s.headSize, legs: s.legs, arms: s.arms, eyes: s.eyes };
}
export const sizeFeatures = (id) => (BY_ID[id] && BY_ID[id].features ? BY_ID[id].features.slice() : []);

/**
 * Body proportions from what the AI (or the editor) wrote and the size it named:
 * numbers the AI wrote win; a plain 1 counts as "not set", so a "design" copied from the example does not flatten a kid into an adult.
 */
export function proportions(raw, sizeId) {
  const base = sizeNumbers(sizeId), r = raw && typeof raw === 'object' ? raw : {}, out = {};
  for (const k of Object.keys(SIZE_LIMITS)) {
    const v = Number(r[k]), lim = SIZE_LIMITS[k];
    out[k] = Number.isFinite(v) && (v !== 1 || !BY_ID[sizeId] || sizeId === 'adult') ? num(v, lim[0], lim[1], base[k]) : base[k];
    out[k] = Math.round(out[k] * 1000) / 1000;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------- features
export const FEATURE_INFO = [
  { id: 'horns', label: 'Horns' },
  { id: 'fangs', label: 'Fangs' },
  { id: 'tusks', label: 'Tusks' },
  { id: 'pointy-ears', label: 'Pointy ears' },
  { id: 'tail', label: 'Tail' },
  { id: 'wings', label: 'Wings' },
  { id: 'spikes', label: 'Back spikes' },
  { id: 'antenna', label: 'Antenna' },
];
export const FEATURE_IDS = FEATURE_INFO.map((f) => f.id);

const HEX = /^#[0-9a-fA-F]{6}$/;
const rgb = (c) => { const h = HEX.test(c) ? c : '#888888'; return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const toHex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const dark = (c, k) => toHex(rgb(c).map((v) => v * k));

/** The `parts` (design.js format) for a list of feature ids, coloured to suit the character. Mirrored pieces come as a left and a right. */
export function featureParts(ids, ch) {
  const skin = (ch && ch.skin) || '#cccccc', accent = (ch && ch.design && ch.design.accent) || '#ffd23f';
  const out = [], seen = new Set();
  const add = (gen, on, shape, size, pos, rot, color, glow) => out.push({ on, shape, size, pos, rot, color, glow: !!glow, gen });
  for (const id of Array.isArray(ids) ? ids : []) {
    if (!FEATURE_IDS.includes(id) || seen.has(id)) continue; seen.add(id);
    switch (id) {
      case 'horns':
        for (const s of [-1, 1]) add(id, 'head', 'cone', [0.14, 0.46, 0.14], [s * 0.2, 0.52, 0.0], [0, 0, -s * 0.36], '#e6dcc3');
        break;
      case 'fangs':
        for (const s of [-1, 1]) add(id, 'head', 'cone', [0.07, 0.15, 0.06], [s * 0.085, -0.2, 0.33], [0, 0, Math.PI], '#ffffff');
        break;
      case 'tusks':
        for (const s of [-1, 1]) add(id, 'head', 'cone', [0.1, 0.3, 0.1], [s * 0.15, -0.14, 0.31], [0.55, 0, -s * 0.2], '#efe6c8');
        break;
      case 'pointy-ears':
        for (const s of [-1, 1]) add(id, 'head', 'cone', [0.13, 0.44, 0.1], [s * 0.42, 0.06, 0], [0, 0, -s * 1.2], skin);
        break;
      case 'tail':
        add(id, 'hips', 'cone', [0.3, 1.3, 0.3], [0, -0.2, -0.7], [-1.2, 0, 0], dark(skin, 0.82));
        break;
      case 'wings':
        for (const s of [-1, 1]) add(id, 'torso', 'prism', [1.4, 1.1, 0.06], [s * 0.95, 0.35, -0.3], [0, s * 0.4, -s * 0.5], dark(skin, 0.55));
        break;
      case 'spikes':
        for (let i = 0; i < 4; i++) add(id, 'torso', 'cone', [0.15, 0.36 - i * 0.03, 0.15], [0, 0.3 - i * 0.2, -0.27], [-1.1, 0, 0], '#d9d2c0');
        break;
      case 'antenna':
        add(id, 'head', 'cyl', [0.06, 0.4, 0.06], [0, 0.55, 0], [0, 0, 0], '#555a66');
        add(id, 'head', 'sph', [0.17, 0.17, 0.17], [0, 0.8, 0], [0, 0, 0], accent, true);
        break;
      default: break;
    }
  }
  return out;
}

/**
 * Rebuild the generated feature pieces on a character: `ch.design.parts` keeps the pieces the AI wrote and gets the pieces of
 * `ch.design.features` (tagged gen).  Safe to call again and again (it replaces the old generated pieces).  Returns ch.
 */
export function applyFeatures(ch) {
  const D = ch && ch.design; if (!D || !Array.isArray(D.parts)) return ch;
  const own = D.parts.filter((p) => !(p && typeof p.gen === 'string'));
  const feats = Array.isArray(D.features) ? D.features.filter((f) => FEATURE_IDS.includes(f)).slice(0, 8) : [];
  const gen = featureParts(feats, ch);
  const next = [...own, ...gen];
  if (next.length !== D.parts.length || gen.some((p, i) => JSON.stringify(p) !== JSON.stringify(D.parts[own.length + i]))) D.parts = next;
  return ch;
}
