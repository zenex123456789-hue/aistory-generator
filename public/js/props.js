// Held props. Every prop is a short list of simple parts (box / sph / cyl / cone / prism) in the hand's own space:
// the origin is the fist, +y is up along the arm, +z is toward the camera. Both renderers draw the same list, so a prop
// looks the same in 2D and 3D, and an AI-built prop ({ name, parts }) uses exactly the same format as the built-in ones.
// The six oldest props (ball, book, box, trophy, phone, bag) keep their hand-made drawings in the renderers.

import { PACK_PROPS } from './packs.js';

export const LEGACY_PROPS = ['ball', 'book', 'box', 'trophy', 'phone', 'bag'];

// Hand space: the arm is a 0.32-deep box above the fist, so the default depth (Z) puts a prop just in front of it; a z given
// in the table below is measured from the front face of the arm (ARM_FRONT) so small offsets still clear the arm.
const Z = 0.3, ARM_FRONT = 0.16;
const p = (shape, size, pos, color, o = {}) => ({ on: 'handR', shape, size, pos: [pos[0], pos[1], pos[2] === undefined ? Z : pos[2] + ARM_FRONT], rot: o.rot || [0, 0, 0], color, glow: !!o.glow });

// tilt: lean the whole prop sideways (radians, negative = away from the body)
const DEFS = {
  sword: { tilt: -0.3, parts: [
    p('sph', [0.12, 0.12, 0.12], [0, -0.1], '#d4a72c'), p('cyl', [0.07, 0.3, 0.07], [0, 0.05], '#6b3b1f'), p('box', [0.42, 0.08, 0.1], [0, 0.24], '#d4a72c'),
    p('box', [0.13, 1.0, 0.04], [0, 0.78], '#dfe5ee'), p('prism', [0.13, 0.22, 0.04], [0, 1.39], '#dfe5ee')] },
  shield: { tilt: 0, parts: [
    p('box', [0.64, 0.7, 0.06], [0.05, 0.1, 0.25], '#cfd6e0'), p('box', [0.55, 0.62, 0.07], [0.05, 0.1, 0.26], '#3b6fd9'), p('sph', [0.2, 0.2, 0.12], [0.05, 0.1, 0.32], '#e6c44b')] },
  wand: { tilt: -0.35, parts: [p('cyl', [0.05, 0.62, 0.05], [0, 0.3], '#3a2a22'), p('sph', [0.17, 0.17, 0.17], [0, 0.68], '#fff3a0', { glow: true })] },
  staff: { tilt: -0.12, parts: [
    p('cyl', [0.07, 1.7, 0.07], [0, 0.8], '#6b4a2b'), p('box', [0.06, 0.32, 0.06], [-0.17, 1.62], '#6b4a2b', { rot: [0, 0, -0.4] }), p('box', [0.06, 0.32, 0.06], [0.17, 1.62], '#6b4a2b', { rot: [0, 0, 0.4] }),
    p('sph', [0.28, 0.28, 0.28], [0, 1.74], '#6fe0ff', { glow: true })] },
  bow: { tilt: -0.1, parts: [
    p('box', [0.07, 0.55, 0.05], [-0.06, 0.3], '#8a5a2b'), p('box', [0.07, 0.45, 0.05], [0.02, 0.72], '#8a5a2b', { rot: [0, 0, -0.45] }), p('box', [0.07, 0.45, 0.05], [0.02, -0.12], '#8a5a2b', { rot: [0, 0, 0.45] }),
    p('box', [0.015, 1.0, 0.015], [0.1, 0.3], '#ece8dc')] },
  umbrella: { tilt: -0.15, parts: [p('cyl', [0.04, 0.8, 0.04], [0, 0.38], '#2a2a33'), p('cone', [1.15, 0.5, 1.15], [0, 1.0], '#e8453c'), p('sph', [0.07, 0.07, 0.07], [0, 1.27], '#2a2a33')] },
  flashlight: { tilt: -0.5, parts: [p('cyl', [0.14, 0.42, 0.14], [0, 0.2], '#3b3f4a'), p('cyl', [0.22, 0.14, 0.22], [0, 0.48], '#555a66'), p('sph', [0.18, 0.06, 0.18], [0, 0.56], '#fffbd0', { glow: true })] },
  torch: { tilt: -0.15, parts: [p('cyl', [0.1, 0.62, 0.1], [0, 0.3], '#6b4a2b'), p('cone', [0.28, 0.42, 0.28], [0, 0.82], '#ff8a2a', { glow: true }), p('cone', [0.15, 0.26, 0.15], [0, 0.8, 0.18], '#ffe27a', { glow: true })] },
  guitar: { tilt: -0.35, parts: [
    p('box', [0.08, 0.9, 0.06], [0, 1.0], '#5a3a1e'), p('box', [0.14, 0.22, 0.06], [0, 1.55], '#2a1a10'), p('sph', [0.4, 0.42, 0.16], [0, 0.4], '#c8742a'), p('sph', [0.56, 0.58, 0.17], [0, 0.0], '#c8742a'), p('sph', [0.17, 0.17, 0.03], [0, 0.14, 0.26], '#1f130b')] },
  mic: { tilt: -0.3, parts: [p('cyl', [0.05, 0.4, 0.05], [0, 0.2], '#222222'), p('sph', [0.2, 0.2, 0.2], [0, 0.5], '#9aa3b2')] },
  camera: { tilt: 0, parts: [
    p('box', [0.42, 0.28, 0.2], [0, 0.1, 0.15], '#23252d'), p('box', [0.14, 0.07, 0.1], [-0.1, 0.28, 0.15], '#555a66'), p('sph', [0.22, 0.22, 0.12], [0, 0.1, 0.26], '#101218'), p('sph', [0.1, 0.1, 0.06], [0, 0.1, 0.31], '#6fb7ff', { glow: true }), p('box', [0.07, 0.05, 0.04], [0.14, 0.2, 0.26], '#ffffff', { glow: true })] },
  balloon: { tilt: -0.1, parts: [p('cyl', [0.012, 1.0, 0.012], [0, 0.5], '#ece8dc'), p('sph', [0.55, 0.68, 0.55], [0, 1.3], '#e8453c'), p('cone', [0.1, 0.1, 0.1], [0, 0.94], '#e8453c', { rot: [0, 0, 3.1416] })] },
  flower: { tilt: -0.15, parts: [
    p('cyl', [0.04, 0.6, 0.04], [0, 0.3], '#3a9a4a'), p('box', [0.2, 0.07, 0.04], [0.1, 0.25], '#3a9a4a', { rot: [0, 0, -0.5] }),
    p('sph', [0.16, 0.16, 0.1], [-0.12, 0.66], '#ff8fb8'), p('sph', [0.16, 0.16, 0.1], [0.12, 0.66], '#ff8fb8'), p('sph', [0.16, 0.16, 0.1], [0, 0.8], '#ff8fb8'), p('sph', [0.16, 0.16, 0.1], [0, 0.54], '#ff8fb8'), p('sph', [0.13, 0.13, 0.12], [0, 0.66, 0.17], '#ffd23f')] },
  coffee: { tilt: 0, parts: [p('cyl', [0.22, 0.26, 0.22], [0, 0.14, 0.14], '#f2f2f2'), p('box', [0.06, 0.14, 0.05], [0.14, 0.14, 0.14], '#f2f2f2'), p('cyl', [0.18, 0.02, 0.18], [0, 0.27, 0.14], '#4a2a18')] },
  burger: { tilt: 0, parts: [
    p('cyl', [0.38, 0.08, 0.38], [0, 0.08, 0.15], '#d9a05b'), p('cyl', [0.4, 0.08, 0.4], [0, 0.16, 0.15], '#5a3320'), p('box', [0.42, 0.03, 0.42], [0, 0.215, 0.15], '#f2c230'), p('cyl', [0.42, 0.03, 0.42], [0, 0.245, 0.15], '#4cae4f'), p('sph', [0.4, 0.26, 0.4], [0, 0.35, 0.15], '#d9a05b')] },
  pizza: { tilt: -0.1, parts: [
    p('prism', [0.5, 0.46, 0.06], [0, 0.3, 0.14], '#f2b84a', { rot: [0, 0, 3.1416] }), p('box', [0.52, 0.08, 0.08], [0, 0.55, 0.14], '#c98a3d'),
    p('sph', [0.11, 0.11, 0.04], [-0.1, 0.42, 0.18], '#d4382c'), p('sph', [0.11, 0.11, 0.04], [0.1, 0.42, 0.18], '#d4382c'), p('sph', [0.11, 0.11, 0.04], [0, 0.27, 0.18], '#d4382c')] },
  icecream: { tilt: -0.1, parts: [
    p('cone', [0.26, 0.5, 0.26], [0, 0.27, 0.14], '#e0b070', { rot: [0, 0, 3.1416] }), p('sph', [0.38, 0.34, 0.38], [0, 0.6, 0.14], '#ff9ccd'), p('sph', [0.3, 0.28, 0.3], [0, 0.84, 0.14], '#fff1d0'), p('sph', [0.09, 0.09, 0.09], [0, 1.0, 0.14], '#d4382c')] },
  hammer: { tilt: -0.35, parts: [p('cyl', [0.07, 0.72, 0.07], [0, 0.36], '#7a4f2a'), p('box', [0.44, 0.22, 0.22], [0, 0.8], '#6e7685')] },
  wrench: { tilt: -0.3, parts: [
    p('box', [0.1, 0.8, 0.04], [0, 0.4], '#a9b0bd'), p('box', [0.3, 0.14, 0.04], [0, 0.88], '#a9b0bd'), p('box', [0.09, 0.16, 0.04], [-0.105, 1.0], '#a9b0bd'), p('box', [0.09, 0.16, 0.04], [0.105, 1.0], '#a9b0bd')] },
  shovel: { tilt: -0.1, parts: [
    p('box', [0.18, 0.06, 0.06], [0, -0.1], '#7a4f2a'), p('cyl', [0.06, 1.0, 0.06], [0, 0.4], '#7a4f2a'), p('box', [0.32, 0.4, 0.04], [0, 1.1], '#9aa3b2'), p('prism', [0.32, 0.16, 0.04], [0, 1.38], '#9aa3b2')] },
  magnifier: { tilt: -0.35, parts: [p('cyl', [0.06, 0.45, 0.06], [0, 0.2], '#3a2a22'), p('sph', [0.52, 0.52, 0.05], [0, 0.7], '#c9a227'), p('sph', [0.42, 0.42, 0.06], [0, 0.7, 0.15], '#bfe6ff', { glow: true })] },
  laptop: { tilt: 0, parts: [p('box', [0.55, 0.36, 0.04], [0, 0.26, 0.06], '#2a2f3a'), p('box', [0.55, 0.05, 0.38], [0, 0.06, 0.16], '#aeb4c0'), p('box', [0.48, 0.3, 0.02], [0, 0.26, 0.09], '#7fd0ff', { glow: true })] },
  controller: { tilt: 0, parts: [
    p('sph', [0.2, 0.26, 0.16], [-0.24, 0.04, 0.15], '#2b2f3a'), p('sph', [0.2, 0.26, 0.16], [0.24, 0.04, 0.15], '#2b2f3a'), p('box', [0.52, 0.2, 0.16], [0, 0.12, 0.15], '#2b2f3a'),
    p('sph', [0.08, 0.08, 0.06], [-0.14, 0.2, 0.24], '#8a93a3'), p('sph', [0.06, 0.06, 0.05], [0.14, 0.2, 0.24], '#e8453c'), p('sph', [0.06, 0.06, 0.05], [0.24, 0.14, 0.24], '#3b6fd9')] },
  cash: { tilt: -0.05, parts: [p('box', [0.46, 0.24, 0.2], [0, 0.12, 0.14], '#4cae5a'), p('box', [0.12, 0.25, 0.21], [0, 0.12, 0.14], '#f2efe0')] },
  key: { tilt: -0.25, parts: [
    p('box', [0.07, 0.5, 0.04], [0, 0.28], '#e6c44b'), p('box', [0.14, 0.07, 0.04], [0.07, 0.08], '#e6c44b'), p('box', [0.1, 0.07, 0.04], [0.05, 0.2], '#e6c44b'), p('sph', [0.28, 0.28, 0.05], [0, 0.64], '#e6c44b'), p('sph', [0.12, 0.12, 0.06], [0, 0.64, 0.15], '#9a7a14')] },
  potion: { tilt: -0.1, parts: [p('sph', [0.38, 0.38, 0.38], [0, 0.2, 0.14], '#a04bff', { glow: true }), p('cyl', [0.13, 0.22, 0.13], [0, 0.45, 0.14], '#cfe9ff'), p('cyl', [0.14, 0.08, 0.14], [0, 0.6, 0.14], '#8a5a2b'), p('sph', [0.09, 0.09, 0.05], [-0.07, 0.28, 0.34], '#e5c8ff', { glow: true })] },
  lantern: { tilt: 0, parts: [
    p('box', [0.04, 0.16, 0.04], [0, 0.64], '#2a2a33'), p('box', [0.3, 0.06, 0.3], [0, 0.5], '#2a2a33'), p('sph', [0.22, 0.3, 0.22], [0, 0.28], '#ffd06a', { glow: true }), p('box', [0.3, 0.06, 0.3], [0, 0.07], '#2a2a33')] },
  flag: { tilt: -0.1, parts: [
    p('cyl', [0.04, 1.5, 0.04], [0, 0.75], '#d9d3c0'), p('sph', [0.09, 0.09, 0.09], [0, 1.52], '#d4a72c'), p('box', [0.62, 0.38, 0.03], [0.33, 1.28], '#e8453c'), p('box', [0.62, 0.12, 0.035], [0.33, 1.28], '#f6f2e6')] },
  telescope: { tilt: -0.5, parts: [
    p('cyl', [0.17, 0.55, 0.17], [0, 0.28], '#c9a227'), p('cyl', [0.24, 0.04, 0.24], [0, 0.52], '#8a6a10'), p('cyl', [0.22, 0.4, 0.22], [0, 0.74], '#6b3b1f'), p('sph', [0.2, 0.05, 0.2], [0, 0.94], '#9ad7ff', { glow: true })] },
  glowstick: { tilt: -0.3, parts: [p('cyl', [0.07, 0.7, 0.07], [0, 0.35], '#5dffa0', { glow: true }), p('cyl', [0.08, 0.06, 0.08], [0, 0.03], '#e8fff2', { glow: true })] },
  dumbbell: { tilt: 0, parts: [
    p('box', [0.62, 0.07, 0.07], [0, 0.12], '#9aa3b2'), p('box', [0.1, 0.34, 0.3], [-0.27, 0.12], '#2b2f3a'), p('box', [0.1, 0.34, 0.3], [0.27, 0.12], '#2b2f3a'), p('box', [0.1, 0.24, 0.22], [-0.37, 0.12], '#2b2f3a'), p('box', [0.1, 0.24, 0.22], [0.37, 0.12], '#2b2f3a')] },
  bat: { tilt: -0.45, parts: [
    p('sph', [0.1, 0.08, 0.1], [0, -0.04], '#d9b27a'), p('cyl', [0.07, 0.55, 0.07], [0, 0.25], '#d9b27a'), p('cyl', [0.14, 0.5, 0.14], [0, 0.78], '#d9b27a'), p('sph', [0.14, 0.1, 0.14], [0, 1.04], '#d9b27a')] },
  cake: { tilt: 0, parts: [
    p('cyl', [0.52, 0.2, 0.52], [0, 0.12, 0.14], '#ff9ccd'), p('cyl', [0.38, 0.18, 0.38], [0, 0.31, 0.14], '#fff1e0'), p('cyl', [0.04, 0.16, 0.04], [0, 0.48, 0.14], '#6fb7ff'), p('cone', [0.07, 0.12, 0.07], [0, 0.62, 0.14], '#ffb02e', { glow: true })] },
  bomb: { tilt: -0.05, parts: [
    p('sph', [0.42, 0.42, 0.42], [0, 0.24, 0.14], '#1c1c22'), p('cyl', [0.14, 0.07, 0.14], [0, 0.5, 0.14], '#555a66'), p('cyl', [0.02, 0.18, 0.02], [0.05, 0.62, 0.14], '#c9b27a', { rot: [0, 0, -0.4] }), p('sph', [0.11, 0.11, 0.11], [0.12, 0.74, 0.14], '#ffcf3a', { glow: true }), p('sph', [0.1, 0.1, 0.04], [-0.1, 0.36, 0.34], '#555a66')] },
  gift: { tilt: -0.05, parts: [
    p('box', [0.4, 0.34, 0.4], [0, 0.19, 0.14], '#e8453c'), p('box', [0.09, 0.35, 0.41], [0, 0.19, 0.14], '#ffd23f'), p('box', [0.41, 0.09, 0.41], [0, 0.19, 0.14], '#ffd23f'), p('sph', [0.15, 0.1, 0.08], [-0.09, 0.4, 0.14], '#ffd23f'), p('sph', [0.15, 0.1, 0.08], [0.09, 0.4, 0.14], '#ffd23f')] },
  heart: { tilt: 0, parts: [p('prism', [0.42, 0.4, 0.14], [0, 0.22, 0.14], '#ff4d7d', { rot: [0, 0, 3.1416] }), p('sph', [0.24, 0.24, 0.14], [-0.1, 0.42, 0.14], '#ff4d7d'), p('sph', [0.24, 0.24, 0.14], [0.1, 0.42, 0.14], '#ff4d7d')] },
  gem: { tilt: 0, parts: [p('prism', [0.42, 0.34, 0.12], [0, 0.2, 0.14], '#6fe8ff', { glow: true, rot: [0, 0, 3.1416] }), p('prism', [0.42, 0.16, 0.12], [0, 0.45, 0.14], '#b8f6ff', { glow: true })] },
  soda: { tilt: -0.05, parts: [p('cyl', [0.22, 0.4, 0.22], [0, 0.2, 0.14], '#e8453c'), p('cyl', [0.24, 0.04, 0.24], [0, 0.42, 0.14], '#f6f2e6'), p('cyl', [0.03, 0.3, 0.03], [0.05, 0.6, 0.14], '#ffd23f', { rot: [0, 0, -0.2] })] },
};

Object.assign(DEFS, PACK_PROPS);   // the story packs' held items (packs.js) are drawn exactly like the built-in ones
export const HELD_PROPS = [...LEGACY_PROPS, ...Object.keys(DEFS)];

function tilted(parts, a) {
  if (!a) return parts;
  const c = Math.cos(a), s = Math.sin(a);
  return parts.map((q) => ({ ...q, pos: [q.pos[0] * c - q.pos[1] * s, q.pos[0] * s + q.pos[1] * c, q.pos[2]], rot: [q.rot[0], q.rot[1], q.rot[2] + a] }));
}

const cache = new Map();
/** Parts to draw in the right hand for a prop (a name or an AI-built {name, parts}); null for the six hand-drawn legacy props. */
export function propParts(prop) {
  if (!prop) return null;
  if (typeof prop === 'object') return Array.isArray(prop.parts) && prop.parts.length ? prop.parts.map((q) => ({ ...q, on: 'handR' })) : null;
  if (LEGACY_PROPS.includes(prop) || !DEFS[prop]) return null;
  if (!cache.has(prop)) cache.set(prop, tilted(DEFS[prop].parts, DEFS[prop].tilt));
  return cache.get(prop);
}

const cache2 = new Map();
/** The same parts for the flat renderer: the depth offset is mostly dropped (it would only push the prop sideways there). */
export function propParts2d(prop) {
  const pp = propParts(prop); if (!pp) return null;
  if (typeof prop === 'object') return pp.map((q) => ({ ...q, pos: [q.pos[0], q.pos[1], q.pos[2] * 0.3] }));
  if (!cache2.has(prop)) cache2.set(prop, pp.map((q) => ({ ...q, pos: [q.pos[0], q.pos[1], q.pos[2] * 0.3] })));
  return cache2.get(prop);
}

export const propName = (prop) => (!prop ? '' : typeof prop === 'object' ? String(prop.name || 'custom') : String(prop));
export const isBall = (prop) => prop === 'ball';
