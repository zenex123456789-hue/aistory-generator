// Building blocks for the story packs (packs-*.js): character pieces, held-item parts and building parts.
// Everything here produces plain data in the SAME formats the AI writes (design parts, prop parts, `build` parts),
// so a pack character, item or building is drawn by exactly the same code as an AI-designed one, in 2D and in 3D.

export const part = (on, shape, size, pos, color, o = {}) => ({ on, shape, size, pos, rot: o.rot || [0, 0, 0], color, glow: !!o.glow });
const H = (...a) => part('head', ...a), T = (...a) => part('torso', ...a), W = (...a) => part('hips', ...a);
const mirror = (fn, x) => [fn(-x, -1), fn(x, 1)];

// ---- head -------------------------------------------------------------------------------------------------------------
export const hood = (c) => [H('box', [0.76, 0.16, 0.76], [0, 0.34, -0.02], c), H('box', [0.76, 0.7, 0.16], [0, 0.02, -0.34], c), H('box', [0.1, 0.62, 0.5], [-0.36, 0, -0.06], c), H('box', [0.1, 0.62, 0.5], [0.36, 0, -0.06], c)];
export const goggles = (strap, lens) => [H('box', [0.7, 0.09, 0.68], [0, 0.17, 0], strap), ...mirror((x) => H('sph', [0.17, 0.17, 0.1], [x, 0.17, 0.34], lens, { glow: true }), 0.16)];
export const visor = (c, glow = true) => [H('box', [0.64, 0.14, 0.08], [0, 0.1, 0.33], c, { glow })];
export const faceMask = (c) => [H('box', [0.62, 0.3, 0.06], [0, -0.1, 0.33], c)];
export const headband = (c, knot) => [H('box', [0.68, 0.11, 0.68], [0, 0.2, 0], c), ...(knot ? [H('box', [0.12, 0.34, 0.08], [0.12, 0.08, -0.38], c, { rot: [0, 0, 0.3] })] : [])];
export const spikes = (c, n = 3, h = 0.5) => Array.from({ length: n }, (_, i) => { const k = n === 1 ? 0 : i / (n - 1) - 0.5; return H('cone', [0.2, h, 0.2], [k * 0.5, 0.42, -0.02], c, { rot: [0, 0, -k * 0.9] }); });
export const mane = (c, len = 0.9) => [H('box', [0.7, 0.22, 0.7], [0, 0.34, -0.02], c), H('box', [0.68, len, 0.2], [0, 0.34 - len / 2, -0.34], c)];
export const ponytail = (c, len = 0.8) => [H('sph', [0.2, 0.2, 0.2], [0, 0.3, -0.34], c), H('cone', [0.2, len, 0.2], [0, 0.0, -0.46], c, { rot: [2.9, 0, 0] })];
export const topknot = (c) => [H('sph', [0.26, 0.26, 0.26], [0, 0.5, -0.04], c)];
export const horns = (c, h = 0.42) => [H('cone', [0.14, h, 0.14], [-0.2, 0.5, 0], c, { rot: [0, 0, 0.3] }), H('cone', [0.14, h, 0.14], [0.2, 0.5, 0], c, { rot: [0, 0, -0.3] })];
export const earTips = (c) => [H('cone', [0.12, 0.34, 0.1], [-0.4, 0.14, 0], c, { rot: [0, 0, 1.2] }), H('cone', [0.12, 0.34, 0.1], [0.4, 0.14, 0], c, { rot: [0, 0, -1.2] })];
export const brimHat = (c, w = 1.1) => [H('cyl', [w, 0.07, w], [0, 0.33, 0], c), H('cyl', [0.5, 0.28, 0.5], [0, 0.48, 0], c)];
export const cone2 = (c) => [H('cone', [1.0, 0.42, 1.0], [0, 0.5, 0], c)];
export const helmet = (c, strip) => [H('box', [0.78, 0.36, 0.78], [0, 0.26, 0], c), H('box', [0.1, 0.1, 0.84], [0, 0.48, 0], strip || c), H('box', [0.78, 0.5, 0.18], [0, -0.04, -0.34], c)];
export const beard = (c) => [H('box', [0.52, 0.34, 0.14], [0, -0.3, 0.3], c), H('cone', [0.3, 0.4, 0.14], [0, -0.52, 0.3], c, { rot: [3.1416, 0, 0] })];
export const glassesRound = (c) => mirror((x) => H('cyl', [0.2, 0.05, 0.2], [x, 0.08, 0.34], c, { rot: [1.5708, 0, 0] }), 0.16);
export const halo = (c) => [H('cyl', [0.86, 0.05, 0.86], [0, 0.66, 0], c, { glow: true })];
export const antenna = (c, tip) => [H('cyl', [0.05, 0.4, 0.05], [0.2, 0.5, 0], c), H('sph', [0.14, 0.14, 0.14], [0.2, 0.74, 0], tip || c, { glow: true })];

// ---- body -------------------------------------------------------------------------------------------------------------
export const cape = (c, len = 1.5) => [T('box', [0.78, len, 0.08], [0, 0.4 - len / 2, -0.3], c)];
export const shortCape = (c) => cape(c, 0.9);
export const scarf = (c, tail = 0.9) => [T('box', [0.88, 0.18, 0.52], [0, 0.4, 0], c), T('box', [0.18, tail, 0.06], [0.26, 0.4 - tail / 2, -0.28], c, { rot: [0, 0, 0.1] })];
export const mantle = (c) => [T('box', [1.0, 0.2, 0.56], [0, 0.36, 0], c), T('box', [0.34, 0.5, 0.5], [-0.58, 0.18, 0], c), T('box', [0.34, 0.5, 0.5], [0.58, 0.18, 0], c)];
export const shoulderPads = (c, glow) => [T('box', [0.34, 0.2, 0.5], [-0.56, 0.36, 0], c, { glow }), T('box', [0.34, 0.2, 0.5], [0.56, 0.36, 0], c, { glow })];
export const chestPlate = (c, trim) => [T('box', [0.8, 0.5, 0.1], [0, 0.1, 0.23], c), T('box', [0.8, 0.07, 0.11], [0, 0.34, 0.23], trim || c)];
export const emblem = (c, glow = true, shape = 'sph') => [T(shape, [0.2, 0.2, 0.08], [0, 0.08, 0.24], c, { glow })];
export const sash = (c) => [T('box', [0.1, 1.0, 0.46], [0.05, 0, 0], c, { rot: [0, 0, 0.6] })];
export const apron = (c) => [T('box', [0.62, 0.78, 0.06], [0, -0.04, 0.23], c), W('box', [0.62, 0.5, 0.06], [0, -0.2, 0.25], c)];
export const belt = (c, buckle) => [W('box', [0.84, 0.12, 0.48], [0, 0.12, 0], c), ...(buckle ? [W('box', [0.16, 0.16, 0.06], [0, 0.12, 0.26], buckle, { glow: true })] : [])];
export const backpack = (c) => [T('box', [0.56, 0.66, 0.3], [0, 0.02, -0.36], c)];
export const backBlade = (c, glow) => [T('box', [0.1, 1.2, 0.08], [0.16, 0.34, -0.3], c, { rot: [0, 0, 0.7], glow }), T('box', [0.14, 0.2, 0.1], [-0.18, -0.12, -0.3], '#4a3a30', { rot: [0, 0, 0.7] })];
export const quiver = (c) => [T('cyl', [0.16, 0.7, 0.16], [0.2, 0.2, -0.3], c, { rot: [0, 0, 0.5] })];
export const wings = (c, glow, span = 1.4) => [T('prism', [span, 1.1, 0.06], [-0.95, 0.35, -0.3], c, { rot: [0, 0.4, 0.5], glow }), T('prism', [span, 1.1, 0.06], [0.95, 0.35, -0.3], c, { rot: [0, -0.4, -0.5], glow })];
export const fins = (c) => [T('prism', [0.5, 0.9, 0.06], [-0.54, 0.1, -0.1], c, { rot: [0, 0.5, 0.4] }), T('prism', [0.5, 0.9, 0.06], [0.54, 0.1, -0.1], c, { rot: [0, -0.5, -0.4] })];
export const tail = (c, len = 1.3) => [W('cone', [0.3, len, 0.3], [0, -0.2, -0.7], c, { rot: [-1.2, 0, 0] })];
export const flare = (c, n = 4) => Array.from({ length: n }, (_, i) => { const k = i / (n - 1) - 0.5; return T('cone', [0.26, 0.9, 0.12], [k * 1.5, 0.1 + Math.abs(k) * 0.3, -0.5], c, { rot: [0.2, 0, -k * 1.4], glow: true }); });
export const rocks = (c, c2) => [T('box', [0.4, 0.34, 0.3], [-0.5, 0.3, 0.02], c), T('box', [0.36, 0.3, 0.3], [0.52, 0.2, 0.02], c2 || c), T('box', [0.5, 0.3, 0.1], [0, 0.3, 0.22], c2 || c), W('box', [0.36, 0.28, 0.3], [-0.3, 0.0, 0.1], c)];
export const eyesGlow = (c, n = 2) => Array.from({ length: n }, (_, i) => H('sph', [0.1, 0.1, 0.06], [(n === 1 ? 0 : (i / (n - 1) - 0.5) * 0.4), 0.06 + (i % 2) * 0.12, 0.33], c, { glow: true }));
export const bracers = (c, glow) => [part('handL', 'cyl', [0.3, 0.3, 0.3], [0, 0.18, 0], c, { glow }), part('handR', 'cyl', [0.3, 0.3, 0.3], [0, 0.18, 0], c, { glow })];
export const gauntletR = (c, glow) => [part('handR', 'box', [0.36, 0.4, 0.36], [0, 0.18, 0], c, { glow })];
export const lanternHip = (c = '#9fd8ff') => [W('box', [0.22, 0.28, 0.22], [0.5, -0.1, 0.05], '#3a3040'), W('sph', [0.2, 0.2, 0.2], [0.5, -0.1, 0.05], c, { glow: true })];
export const bandage = (c) => [part('handL', 'cyl', [0.28, 0.5, 0.28], [0, 0.2, 0], c), part('handR', 'cyl', [0.28, 0.5, 0.28], [0, 0.2, 0], c)];

export const necklace = (c, n = 5) => Array.from({ length: n }, (_, i) => { const k = i / (n - 1) - 0.5; return T('sph', [0.13, 0.13, 0.13], [k * 0.5, 0.32 - (1 - Math.abs(k * 2)) * 0.18, 0.24], c); });
export const eyepatch = (c) => [H('box', [0.2, 0.18, 0.06], [0.15, 0.1, 0.33], c), H('box', [0.7, 0.04, 0.68], [0, 0.2, 0], c)];
export const jerseyBand = (c) => [T('box', [0.8, 0.12, 0.44], [0, -0.2, 0], c)];
export const kneePads = (c) => [W('box', [0.3, 0.2, 0.34], [-0.2, -0.78, 0.02], c), W('box', [0.3, 0.2, 0.34], [0.2, -0.78, 0.02], c)];
export const whistle = (c) => [T('cyl', [0.08, 0.14, 0.08], [0.1, 0.2, 0.26], c, { rot: [1.5708, 0, 0] })];

export const collar = (c) => [T('box', [0.92, 0.3, 0.52], [0, 0.42, 0], c)];
export const holster = (c) => [W('box', [0.16, 0.4, 0.22], [0.5, -0.3, 0.05], c)];
export const floatMark = (c) => [H('prism', [0.22, 0.22, 0.04], [0, 0.98, 0], c, { glow: true, rot: [0, 0, 3.1416] })];

// ---- a character in a pack --------------------------------------------------------------------------------------------
/** A ready-made character: the same fields as a cast member (skin, hair, ... plus an optional `design`). A pack character can go into ANY place. */
export const hero = (id, name, note, c, d = {}) => ({
  id, name, note,
  skin: c.skin || '#f2c9a0', hair: c.hair || '#2b1a12', hairStyle: c.style || 'short', shirt: c.shirt || '#3d5bd9', pants: c.pants || '#2b3350', accessory: c.acc || 'none', shirtText: c.text || '',
  design: { height: d.h || 1, build: d.b || 1, headSize: d.hs || 1, outfit: d.outfit || 'tee', bottoms: d.bottoms || 'pants', accent: d.accent || '#ffd23f', shoes: d.shoes || null, parts: (d.parts || []).flat().slice(0, 14) },
});

// ---- a held item ------------------------------------------------------------------------------------------------------
// Same hand space as props.js: the origin is the fist, +y runs up the arm, +z comes toward the camera.
export const hp = (shape, size, pos, color, o = {}) => ({ on: 'handR', shape, size, pos: [pos[0], pos[1], pos[2] === undefined ? 0.3 : pos[2] + 0.16], rot: o.rot || [0, 0, 0], color, glow: !!o.glow });
/** { tilt, parts } — see props.js */
export const item = (tilt, ...parts) => ({ tilt, parts: parts.flat() });
export const blade = (len, wid, c, edge, glow) => [hp('box', [wid, len, 0.04], [0, 0.3 + len / 2], c, { glow }), hp('prism', [wid, wid * 1.5, 0.04], [0, 0.3 + len + wid * 0.75], edge || c, { glow }), hp('box', [0.4, 0.07, 0.1], [0, 0.26], '#caa64a'), hp('cyl', [0.07, 0.3, 0.07], [0, 0.08], '#3a2a24')];

// ---- buildings and scenery parts (for the `build` scenery type: up to 24 parts, y measured from the ground) ----------------
export const bp = (shape, size, pos, color, o = {}) => ({ shape, size, pos, rot: o.rot || [0, 0, 0], color, ...(o.glow ? { glow: true } : {}) });
/** A tiered tower: each tier is a box with a pointed roof; tiers shrink as they rise. */
export const tiers = (n, w, wall, roof, o = {}) => {
  const out = [], th = o.th || 1.2, rh = o.rh || 0.55;
  for (let i = 0; i < n; i++) {
    const k = 1 - i * (o.shrink || 0.18), y = i * (th + rh * 0.4);
    out.push(bp('box', [w * k, th, w * k], [0, y + th / 2, 0], wall), bp('prism', [w * k * 1.3, rh, w * k * 1.3], [0, y + th + rh / 2, 0], roof));
  }
  return out;
};
/** A wall with a row of windows (lit when `lit`). */
export const facade = (w, h, wall, win, lit, cols = 3, rows = 3) => {
  const out = [bp('box', [w, h, w * 0.7], [0, h / 2, 0], wall)];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push(bp('box', [w / cols * 0.45, h / rows * 0.4, 0.08], [(c - (cols - 1) / 2) * (w / cols), h * (0.2 + 0.6 * (r + 0.5) / rows), w * 0.35 + 0.02], win, { glow: lit }));
  return out;
};
export const dome = (r, c, base) => [bp('cyl', [r * 2, r * 0.5, r * 2], [0, r * 0.25, 0], base || c), bp('sph', [r * 2, r * 1.4, r * 2], [0, r * 0.55, 0], c)];
export const pillarRow = (n, gap, h, c) => Array.from({ length: n }, (_, i) => bp('cyl', [0.5, h, 0.5], [(i - (n - 1) / 2) * gap, h / 2, 0], c));
export const gateArch = (w, h, c, glow) => [bp('box', [0.7, h, 0.7], [-w / 2, h / 2, 0], c), bp('box', [0.7, h, 0.7], [w / 2, h / 2, 0], c), bp('box', [w + 1.6, 0.6, 0.9], [0, h + 0.3, 0], c), bp('box', [w + 2.2, 0.3, 1.1], [0, h + 0.75, 0], c), ...(glow ? [bp('box', [w - 0.4, 0.3, 0.2], [0, h - 0.3, 0.1], glow, { glow: true })] : [])];
export const ring = (r, h, c, n = 10) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return bp('box', [r * 0.7, h, 0.8], [Math.cos(a) * r, h / 2, Math.sin(a) * r], c, { rot: [0, -a + Math.PI / 2, 0] }); });

/** A pack: a named toolbox of characters, held items and home places in the style of one genre. */
export const pack = (id, name, genre, blurb, characters, items, places) => ({ id, name, genre, blurb, characters, items, places });
