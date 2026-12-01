// 3D recipes for the extra scenery objects the AI can place (see design.js for the list).
// Each recipe builds one object at its own origin: base centre at (0,0,0), +y up, the front (and the way a
// vehicle drives) is +z. Recipes get the clock in o.t, so spinning blades, flames and water can animate.
const TAU = Math.PI * 2, H = Math.PI / 2;

export const sh = (c, k) => {
  const n = parseInt(c.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k)));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map(v => v.toString(16).padStart(2, '0')).join('');
};
const T = (o) => o.t || 0, PH = (o) => o.ph || 0, SP = (o) => o.speed || 1;
const flick = (o, f = 13) => 0.78 + 0.22 * Math.sin(T(o) * f + PH(o)) * Math.sin(T(o) * f * 0.53 + PH(o) * 2.1);
const PAL = ['#e8453c', '#3d5bd9', '#f2b632', '#2f9e6e', '#e86fa4', '#7a5cd6', '#f08a3c', '#37b6c9'];
const SKIN = ['#f2c9a0', '#d9a073', '#8a5a3c', '#f6d7b8', '#b9784f', '#5e3b26'];
const HAIR = ['#2b1a12', '#4a2f1b', '#1a1a1a', '#b9892b', '#7a3b1b', '#d9d2c0'];
const at = (list, v) => list[Math.floor((v || 0) * list.length) % list.length];


// ---------- background people ----------
const PANTS = ['#2f3a5c', '#3b3b44', '#51493e', '#2f4a6b', '#5a3b3b', '#3f5a3f'];
const CAPS = ['#e8453c', '#2d3b8f', '#222222', '#f2b632', '#ffffff'];
/** Builder proxy that moves and turns everything a recipe adds (used to put several people in one object). */
function sub3d(b, ox, oz, yaw, fn) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const add = (k, x, y, z, sx, sy, sz, col, op = {}) => b.add(k, ox + x * c + z * s, y, oz - x * s + z * c, sx, sy, sz, col, yaw ? { ...op, ry: (op.ry || 0) + yaw } : op);
  fn({ add, box: (...a) => add('box', ...a), cyl: (...a) => add('cyl', ...a), sph: (...a) => add('sph', ...a), cone: (...a) => add('cone', ...a), prism: (...a) => add('prism', ...a) });
}
/**
 * One blocky person, standing on the origin and facing +z. mode: walk | jog | run | idle | talk | cheer | sit. k = overall size.
 * o.v (0..1) picks a look: skin, hair, clothes, and a cap / long hair / dress / backpack / scarf; o.c and o.c2 override shirt and trousers.
 */
function npc3d(b, o, mode, k = 1, vv = o.v) {
  const v = vv || 0, f = (m) => (v * m) % 1, t = T(o) * SP(o) + PH(o);
  const sk = at(SKIN, f(3.7)), hr = at(HAIR, f(5.3)), top = o.c || at(PAL, v), pa = o.c2 || at(PANTS, f(9.1)), style = Math.floor(f(11.3) * 6), phone = f(7.7) > 0.55;
  const walk = mode === 'walk' || mode === 'jog' || mode === 'run';
  const sw = Math.sin(t * (mode === 'walk' ? 5.2 : 9)) * (mode === 'walk' ? 0.6 : 0.9), lean = mode === 'jog' || mode === 'run' ? 0.12 : 0;
  const hop = mode === 'cheer' ? Math.abs(Math.sin(t * 4.5)) * 0.14 : 0, calm = Math.sin(t * 1.3) * 0.06;
  const B = (x, y, z, w, h, d, c, op) => b.box(x * k, (y + hop) * k, z * k, w * k, h * k, d * k, c, op);
  const sit = mode === 'sit', dy = sit ? -0.12 : 0;
  b.cyl(0, 0.012, 0, 0.8 * k, 0.02, 0.55 * k, '#000000', { alpha: 0.2 });   // soft shadow so the extras do not float
  // legs
  if (sit) { for (const s of [-1, 1]) { B(s * 0.13, 0.64 + dy, 0.28, 0.2, 0.2, 0.62, pa, { pk: 'blob' }); B(s * 0.13, 0.32 + dy, 0.58, 0.18, 0.6, 0.2, style === 3 ? sk : pa, { pk: 'blob' }); } }
  else if (style === 3) {
    for (const s of [-1, 1]) B(s * 0.12, 0.22, 0, 0.14, 0.44, 0.16, sk, { rx: walk ? s * sw : 0, pk: 'leg' });
    b.cone(0, 0.62 * k, 0, 0.7 * k, 0.56 * k, 0.5 * k, top);    // dress skirt
  } else for (const s of [-1, 1]) B(s * 0.13, 0.4, 0, 0.2, 0.8, 0.22, pa, { rx: walk ? s * sw : 0, pk: 'leg' });
  // torso, arms, head
  const arm = style === 5 ? top : sk;
  const T0 = 1.2 + dy;
  B(0, T0, 0, 0.5, 0.7, 0.3, top, { rx: lean, pk: 'torso' });
  const armR = mode === 'cheer' ? -2.7 + Math.sin(t * 5) * 0.4 : mode === 'talk' ? -0.9 + Math.sin(t * 4.1) * 0.55 : phone && mode === 'idle' ? -1.15 : walk ? sw * 0.8 : calm;
  const armL = mode === 'cheer' ? -2.7 - Math.sin(t * 5 + 1) * 0.4 : mode === 'talk' ? -0.15 + Math.sin(t * 2.3) * 0.2 : walk ? -sw * 0.8 : -calm;
  B(0.31, T0 - 0.02, 0, 0.14, 0.62, 0.18, arm, { rx: armR, pk: 'arm' }); B(-0.31, T0 - 0.02, 0, 0.14, 0.62, 0.18, arm, { rx: armL, pk: 'arm' });
  if (phone && mode === 'idle') B(0.31, T0 + 0.3, 0.34, 0.1, 0.18, 0.04, '#1b1b1f');
  B(0, T0 + 0.52, 0, 0.36, 0.38, 0.36, sk, { pk: 'head' });
  B(0, T0 + 0.72, -0.02, 0.4, 0.14, 0.4, hr, { pk: 'hair' });
  if (style === 1) { const cc = at(CAPS, f(2.9)); B(0, T0 + 0.76, 0.02, 0.42, 0.1, 0.44, cc); B(0, T0 + 0.7, 0.27, 0.36, 0.04, 0.2, cc); }
  if (style === 2) B(0, T0 + 0.46, -0.19, 0.4, 0.55, 0.1, hr, { pk: 'blob' });
  if (style === 4) B(0, T0 + 0.05, -0.25, 0.36, 0.5, 0.2, at(PAL, f(4.1)));
  if (style === 5) B(0, T0 + 0.32, 0, 0.4, 0.1, 0.34, '#f2f2f2');
  void sh;
}

export const R3 = {
  // ---------- nature ----------
  grass: (b, o) => { const c = o.c || '#5fbf4f'; for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.12 * (i % 4) + 0.05, h = 0.6 + 0.16 * (i % 4); b.cone(Math.cos(a) * r * 2, h / 2, Math.sin(a) * r * 2, 0.13, h, 0.13, sh(c, 0.85 + 0.07 * (i % 3)), { rz: Math.cos(a) * 0.12 }); } },
  flowers: (b, o) => {
    const c = o.c || '#ff6fa5', c2 = o.c2 || '#ffd23f';
    for (let i = 0; i < 8; i++) { const x = Math.cos(i * 2.1) * (0.25 + 0.15 * (i % 4)) * 2, z = Math.sin(i * 2.1) * 0.5, h = 0.5 + 0.12 * (i % 3);
      b.cyl(x, h / 2, z, 0.05, h, 0.05, '#3f9a46'); b.sph(x, h + 0.05, z, 0.24, 0.2, 0.24, i % 2 ? c : sh(c, 1.18)); b.sph(x, h + 0.1, z, 0.1, 0.1, 0.1, c2); }
  },
  cactus: (b, o) => {
    const c = o.c || '#3f9a55';
    b.cyl(0, 1.2, 0, 0.75, 2.4, 0.75, c); b.sph(0, 2.4, 0, 0.75, 0.55, 0.75, c);
    for (const s of [-1, 1]) { b.box(s * 0.62, 1.1 + (s > 0 ? 0 : 0.35), 0, 0.5, 0.3, 0.3, c); b.cyl(s * 0.85, 1.55 + (s > 0 ? 0 : 0.35), 0, 0.32, 0.9, 0.32, c); b.sph(s * 0.85, 2.0 + (s > 0 ? 0 : 0.35), 0, 0.32, 0.22, 0.32, c); }
    b.sph(0.1, 2.62, 0.3, 0.2, 0.2, 0.2, o.c2 || '#ff6fa5');
  },
  mushroom: (b, o) => {
    const c = o.c || '#e8453c', c2 = o.c2 || '#ffffff';
    b.cyl(0, 0.5, 0, 0.55, 1.0, 0.55, '#f4efe4'); b.sph(0, 1.05, 0, 1.7, 0.95, 1.7, c);
    for (const [x, y, z, r] of [[0.45, 1.42, 0.25, 0.22], [-0.4, 1.4, -0.3, 0.2], [0.05, 1.52, 0, 0.18], [-0.35, 1.32, 0.4, 0.15]]) b.sph(x, y, z, r, r * 0.6, r, c2);
  },
  log: (b, o) => { const c = o.c || '#7a5230'; b.cyl(0, 0.42, 0, 0.84, 3.2, 0.84, c, { rz: H, shadow: true }); b.cyl(1.62, 0.42, 0, 0.7, 0.05, 0.7, o.c2 || '#d9b583', { rz: H }); b.cyl(-0.2, 0.9, 0.1, 0.5, 0.05, 0.5, sh(c, 0.8), { rz: 0.2 }); },
  pond: (b, o) => {
    b.cyl(0, 0.03, 0, 7.4, 0.06, 5.2, '#9aa3a0'); b.add('cyl12', 0, 0.06, 0, 6.8, 0.06, 4.7, o.c || '#4aa8e0', { em: 0.15 });
    for (let i = 0; i < 3; i++) { const k = (T(o) * 0.35 * SP(o) + i / 3 + PH(o) / TAU) % 1; b.add('cyl12', 0, 0.1, 0, 0.8 + k * 5.4, 0.02, 0.5 + k * 3.7, '#ffffff', { alpha: 0.28 * (1 - k) }); }
    for (const [x, z, r] of [[-3.4, 0.5, 0.5], [3.3, -0.8, 0.45], [0.5, 2.5, 0.4], [-1.6, -2.4, 0.4]]) b.sph(x, 0.15, z, r * 2, r * 1.2, r * 1.8, '#8e9099');
  },
  water: (b, o) => {
    const c = o.c || '#3f9fe0';
    b.box(0, 0.02, 0, 26, 0.08, 12, c, { em: 0.12 });
    for (let i = 0; i < 9; i++) { const z = -5 + i * 1.25, x = ((T(o) * 0.9 * SP(o) + i * 5.3 + PH(o)) % 26) - 13; b.box(x, 0.09, z, 2.6 + (i % 3), 0.02, 0.1, '#ffffff', { alpha: 0.4, em: 0.5 }); }
  },
  snowman: (b, o) => {
    const c = o.c || '#ffffff';
    b.sph(0, 0.7, 0, 1.5, 1.4, 1.5, c); b.sph(0, 1.8, 0, 1.1, 1.0, 1.1, c); b.sph(0, 2.65, 0, 0.8, 0.8, 0.8, c);
    b.sph(-0.14, 2.75, 0.34, 0.1, 0.1, 0.1, '#222'); b.sph(0.14, 2.75, 0.34, 0.1, 0.1, 0.1, '#222'); b.cone(0, 2.62, 0.5, 0.12, 0.45, 0.12, '#ff8a3c', { rx: H });
    b.cyl(0, 3.08, 0, 0.85, 0.08, 0.85, '#222'); b.cyl(0, 3.35, 0, 0.5, 0.5, 0.5, o.c2 || '#222');
    for (const s of [-1, 1]) b.box(s * 0.95, 1.95, 0, 0.9, 0.07, 0.07, '#6b4a2c', { rz: s * 0.5 });
    for (const y of [1.6, 1.95]) b.sph(0, y, 0.52, 0.1, 0.1, 0.1, '#222');
  },
  igloo: (b, o) => {
    const c = o.c || '#eef6fb';
    b.sph(0, 0, 0, 4.6, 4.2, 4.6, c); b.cyl(0, 0.65, 2.15, 1.5, 1.3, 1.8, c); b.box(0, 0.55, 3.02, 0.9, 1.1, 0.08, '#1b2230');
    for (const y of [0.9, 1.7, 2.3]) b.box(0, y, 2.0 - y * 0.05, 4.2 - y * 1.3, 0.04, 0.04, sh(c, 0.85), { alpha: 0.5 });
  },
  windmill: (b, o) => {
    const c = o.c || '#e9dfc8', bl = o.c2 || '#f7f3ea', a0 = T(o) * 0.9 * SP(o);
    b.cone(0, 2.6, 0, 3.4, 5.2, 3.4, c); b.cyl(0, 5.35, 0, 2.2, 0.5, 2.2, '#7a5a3a'); b.cone(0, 6.4, 0, 2.7, 1.7, 2.7, '#a8402f');
    b.box(0, 0.95, 1.45, 0.9, 1.9, 0.1, '#6b4a2c'); b.cyl(0, 4.6, 1.5, 0.55, 0.5, 0.55, '#4b3524', { rx: H });
    for (let k = 0; k < 4; k++) { const a = a0 + k * H, cx = -Math.sin(a) * 1.95, cy = Math.cos(a) * 1.95; b.box(cx, 4.6 + cy, 1.85, 0.55, 3.9, 0.08, bl, { rz: a, shadow: true }); b.box(cx, 4.6 + cy, 1.9, 0.12, 3.9, 0.06, '#8a6a4a', { rz: a }); }
  },
  barn: (b, o) => {
    const c = o.c || '#b33a3a', roof = o.c2 || '#5a4a40';
    b.box(0, 1.8, 0, 6, 3.6, 5, c, { shadow: true }); b.prism(0, 4.5, 0, 6.8, 1.9, 5.6, roof, { shadow: true });
    b.box(0, 1.35, 2.53, 2.4, 2.7, 0.1, '#f4efe4'); b.box(0, 1.35, 2.6, 0.1, 2.7, 0.05, c); b.box(-0.6, 1.35, 2.6, 0.1, 3.0, 0.05, c, { rz: 0.8 }); b.box(0.6, 1.35, 2.6, 0.1, 3.0, 0.05, c, { rz: -0.8 });
    b.box(0, 4.15, 2.56, 0.9, 0.7, 0.05, '#f4efe4');
  },
  volcano: (b, o) => {
    const c = o.c || '#6b5a52', e = 0.55 + 0.45 * flick(o, 5);
    b.cone(0, 3.6, 0, 15, 7.2, 15, c, { shadow: false }); b.cyl(0, 7.0, 0, 3.4, 0.5, 3.4, '#2a1a14'); b.cone(0, 7.45, 0, 2.6, 0.8, 2.6, o.c2 || '#ff6a1f', { em: e });
    for (const [x, z, k] of [[0.6, 2.4, 1], [-1.3, 1.9, 0.8], [1.6, -1.4, 0.8]]) b.box(x * 1.2, 4.2 - k * 0.3, z * 1.15, 0.5, 3.4 * k, 0.4, '#ff7a2f', { em: e, rx: 0.5 * (z > 0 ? 1 : -1) * 0.8 });
  },
  pyramid: (b, o) => { const c = o.c || '#e2c47a'; for (let i = 0; i < 6; i++) { const w = 8 - i * 1.25; b.box(0, 0.5 + i, 0, w, 1, w, sh(c, 1 - i * 0.025), { shadow: i < 2 }); } b.box(0, 6.4, 0, 1.0, 0.5, 1.0, o.c2 || '#ffd23f', { em: 0.3 }); },

  // ---------- things that live in the sky ----------
  birds: (b, o) => {
    // wings are upright planes facing the camera so the flock reads as a flock of "M" shapes from the front
    const c = o.c || '#2b2f3a', t = T(o) * SP(o);
    [[0, 0, 0], [-1.3, 0.1, -0.6], [1.3, -0.1, -0.6], [-2.6, 0.2, -1.2], [2.6, 0, -1.2]].forEach(([x, y, z], i) => {
      const f = Math.sin(t * 9 + i * 1.3 + PH(o)) * 0.7;
      b.sph(x, y, z, 0.3, 0.24, 0.34, c);
      for (const s of [-1, 1]) b.box(x + s * 0.5 * Math.cos(f), y + 0.5 * Math.sin(f) + 0.05, z, 1.0, 0.16, 0.06, c, { rz: s * f });
    });
  },
  butterfly: (b, o) => {
    // upright wings that open and close, seen from the front (the 2D drawing does the same)
    const c = o.c || '#ff9a3c', c2 = o.c2 || '#ffe08a', f = 0.3 + Math.abs(Math.sin(T(o) * 15 * SP(o) + PH(o) * 3)) * 0.7;
    b.cyl(0, 0, 0, 0.07, 0.4, 0.07, '#2b2b2b');
    for (const s of [-1, 1]) {
      b.box(s * 0.26 * f, 0.2, 0.02, 0.46 * f, 0.5, 0.025, c, { rz: s * -0.45 });
      b.box(s * 0.17 * f, -0.08, 0.03, 0.26 * f, 0.3, 0.025, c2, { rz: s * 0.4 });
    }
  },
  firefly: (b, o) => { const k = 0.5 + 0.5 * Math.sin(T(o) * 3.1 * SP(o) + PH(o) * 5), c = o.c || '#e8ff7a'; b.sph(0, 0, 0, 0.2, 0.2, 0.2, c, { em: 1, alpha: 0.35 + 0.65 * k }); b.sph(0, 0, 0, 0.6, 0.6, 0.6, c, { em: 1, alpha: 0.14 * k }); },
  leaf: (b, o) => { b.box(0, 0, 0, 0.36, 0.03, 0.22, o.c || '#e0953a', { ry: T(o) * 1.7 + PH(o), rx: Math.sin(T(o) * 2 + PH(o)) * 0.6 }); },
  snow: (b, o) => { b.sph(0, 0, 0, 0.17, 0.17, 0.17, o.c || '#ffffff', { em: 0.9 }); },
  bubble: (b, o) => { b.sph(0, 0, 0, 0.55, 0.55, 0.55, o.c || '#bfe8ff', { alpha: 0.35, em: 0.5 }); b.sph(-0.13, 0.13, 0.2, 0.11, 0.11, 0.11, '#ffffff', { em: 1, alpha: 0.7 }); },
  ember: (b, o) => { b.sph(0, 0, 0, 0.15, 0.15, 0.15, o.c || '#ffb347', { em: 1 }); },
  smoke: (b, o) => { const c = o.c || '#a4aab4'; b.sph(0, 0, 0, 1.0, 0.85, 1.0, c, { alpha: 0.5 }); b.sph(0.35, 0.3, 0.1, 0.7, 0.6, 0.7, sh(c, 1.08), { alpha: 0.45 }); b.sph(-0.3, 0.2, -0.1, 0.6, 0.5, 0.6, sh(c, 0.92), { alpha: 0.45 }); },
  plane: (b, o) => {
    const c = o.c || '#f4f6fa', c2 = o.c2 || '#d9453c';
    b.cyl(0, 0, 0, 0.7, 5.6, 0.7, c, { rx: H }); b.cone(0, 0, 3.1, 0.7, 0.9, 0.7, c2, { rx: H }); b.box(0, 0, -0.2, 7, 0.12, 1.3, c); b.box(0, 0.05, -2.4, 2.6, 0.1, 0.8, c); b.box(0, 0.6, -2.4, 0.1, 1.1, 0.9, c2);
    for (let i = 0; i < 6; i++) b.box(0.36, 0.15, 1.9 - i * 0.55, 0.04, 0.16, 0.22, '#3a5a80');
    for (const s of [-1, 1]) b.cyl(s * 1.6, -0.25, 0.2, 0.4, 1.1, 0.4, '#8f96a3', { rx: H });
  },
  balloon: (b, o) => {
    const c = o.c || '#e8453c', c2 = o.c2 || '#f2b632';
    b.sph(0, 3.2, 0, 4.2, 4.6, 4.2, c); b.sph(0, 3.3, 0, 4.25, 1.2, 4.25, c2); b.sph(0, 2.5, 0, 4.24, 0.7, 4.24, c2); b.cone(0, 0.55, 0, 1.5, 1.2, 1.5, c, { rx: Math.PI });
    b.box(0, -0.45, 0, 0.9, 0.6, 0.9, '#8a5a3c'); for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) b.cyl(x, 0.2, z, 0.04, 1.4, 0.04, '#5a4a3a');
  },
  ufo: (b, o) => {
    const c = o.c || '#aab4c4', c2 = o.c2 || '#7fffd4', a = T(o) * 1.6;
    b.sph(0, 0.15, 0, 4.4, 0.9, 4.4, c); b.sph(0, 0.5, 0, 1.9, 1.5, 1.9, c2, { em: 0.55, alpha: 0.9 }); b.cyl(0, -0.1, 0, 3.6, 0.2, 3.6, sh(c, 0.7));
    for (let i = 0; i < 8; i++) { const q = a + i * TAU / 8; b.sph(Math.cos(q) * 1.9, 0.05, Math.sin(q) * 1.9, 0.26, 0.26, 0.26, i % 2 ? '#ffe35a' : '#ff6a6a', { em: 1 }); }
    b.cone(0, -3.3, 0, 3.6, 6.2, 3.6, c2, { rx: Math.PI, em: 1, alpha: 0.14 });
  },
  rainbow: (b, o) => { b.quad(0, 7, 0, 28, 14, 'rainbow', { em: 1, alpha: 0.8 }); },
  aurora: (b, o) => {
    const c = o.c || '#4dffb0', c2 = o.c2 || '#8a5cff', t = T(o) * 0.25 * SP(o);
    for (let i = 0; i < 3; i++) b.quad(Math.sin(t + i * 2.1 + PH(o)) * 4, 0, i * 0.2, 46 + i * 8, 22 - i * 2, 'aurora', { c1: c, c2, seed: i, em: 1, alpha: 0.5 + 0.2 * Math.sin(t * 2 + i) });
  },

  // ---------- structures and furniture ----------
  bench: (b, o) => {
    const c = o.c || '#8a5a3c', m = o.c2 || '#3b3b42';
    b.box(0, 0.52, 0, 2.3, 0.12, 0.7, c, { shadow: true }); b.box(0, 0.98, -0.32, 2.3, 0.6, 0.08, c, { shadow: true });
    for (const s of [-1, 1]) { b.box(s * 1.0, 0.26, 0, 0.1, 0.52, 0.6, m); b.box(s * 1.0, 0.75, -0.32, 0.1, 0.5, 0.1, m); b.box(s * 1.14, 0.78, 0, 0.1, 0.1, 0.6, m); }
  },
  table: (b, o) => {
    const c = o.c || '#a8754a', l = o.c2 || '#6b4a2c';
    b.box(0, 1.0, 0, 2.6, 0.14, 1.5, c, { shadow: true });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * 1.15, 0.5, sz * 0.6, 0.16, 1.0, 0.16, l);
  },
  chair: (b, o) => {
    const c = o.c || '#b07a4a', l = o.c2 || '#6b4a2c';
    b.box(0, 0.58, 0, 0.9, 0.1, 0.9, c, { shadow: true }); b.box(0, 1.15, -0.4, 0.9, 1.0, 0.1, c, { shadow: true });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * 0.36, 0.28, sz * 0.36, 0.1, 0.56, 0.1, l);
  },
  sofa: (b, o) => {
    const c = o.c || '#c0503a', d = sh(c, 0.82);
    b.box(0, 0.42, 0, 3.4, 0.7, 1.3, d, { shadow: true }); b.box(0, 1.15, -0.5, 3.4, 1.0, 0.35, c, { shadow: true });
    for (const s of [-1, 1]) b.box(s * 1.6, 0.85, 0, 0.4, 0.95, 1.3, d);
    for (const s of [-1, 1]) b.box(s * 0.7, 0.9, 0.1, 1.3, 0.3, 1.0, sh(c, 1.12));
    for (const s of [-1, 1]) b.box(s * 1.45, 0.05, 0.5, 0.15, 0.1, 0.15, '#3b3b42');
  },
  bed: (b, o) => {
    const c = o.c || '#4f7fc9', f = o.c2 || '#8a5a3c';
    b.box(0, 0.32, 0, 2.5, 0.45, 3.4, f, { shadow: true }); b.box(0, 0.74, 0.05, 2.3, 0.35, 3.2, '#f4f1e8'); b.box(0, 0.95, 0.55, 2.34, 0.14, 2.0, c);
    b.box(0, 0.98, -1.2, 1.7, 0.24, 0.7, '#ffffff'); b.box(0, 1.0, -1.74, 2.5, 1.3, 0.12, f);
  },
  desk: (b, o) => {
    const c = o.c || '#b9926a', sc = ['#7ab8ff', '#9dffb0', '#ffd27a'][Math.floor(T(o) * 0.5 + PH(o)) % 3];
    b.box(0, 1.0, 0, 3.2, 0.14, 1.5, c, { shadow: true }); for (const sx of [-1, 1]) b.box(sx * 1.45, 0.5, 0, 0.14, 1.0, 1.3, sh(c, 0.8));
    b.box(0, 1.2, -0.2, 0.2, 0.3, 0.2, '#2a2d36'); b.box(0, 1.8, -0.2, 1.5, 0.9, 0.09, '#15171d'); b.box(0, 1.8, -0.15, 1.35, 0.76, 0.04, sc, { em: 0.9 });
    b.box(0, 1.09, 0.35, 1.1, 0.04, 0.35, '#3a3f4b'); b.cyl(1.2, 1.2, 0.2, 0.3, 0.26, 0.3, '#e8453c');
  },
  tv: (b, o) => {
    const sc = ['#7ab8ff', '#ff8fb0', '#9dffb0', '#ffd27a'][Math.floor(T(o) * 1.3 + PH(o)) % 4], k = 0.8 + 0.2 * flick(o, 21);
    b.box(0, 0.5, 0, 2.8, 0.8, 0.9, o.c || '#5a4a3a'); b.box(0, 1.85, 0, 2.5, 1.5, 0.18, '#16161c', { shadow: true }); b.box(0, 1.85, 0.1, 2.3, 1.3, 0.04, sc, { em: k });
    b.box(0, 2.78, 0, 0.1, 0.5, 0.05, '#2a2a30', { rz: 0.5 }); b.box(0.3, 2.78, 0, 0.1, 0.5, 0.05, '#2a2a30', { rz: -0.5 });
  },
  bookshelf: (b, o) => {
    const c = o.c || '#8a5a3c';
    b.box(0, 1.6, -0.2, 2.6, 3.2, 0.1, sh(c, 0.7)); for (const s of [-1, 1]) b.box(s * 1.3, 1.6, 0, 0.12, 3.2, 0.6, c); for (let i = 0; i < 5; i++) b.box(0, 0.05 + i * 0.78, 0, 2.6, 0.1, 0.6, c);
    for (let i = 0; i < 4; i++) { let x = -1.1; for (let j = 0; j < 7; j++) { const w = 0.16 + ((i * 7 + j) % 3) * 0.05, h = 0.5 + ((i + j * 2) % 3) * 0.1; b.box(x + w / 2, 0.1 + i * 0.78 + h / 2 + 0.05, 0, w, h, 0.4, PAL[(i * 3 + j) % 8]); x += w + 0.04; } }
  },
  window: (b, o) => {
    const c = o.c2 || '#f4f1ea', g = o.c || '#bfe4ff';
    b.box(0, 0, -0.05, 2.5, 2.7, 0.14, c); b.box(0, 0, 0.03, 2.1, 2.3, 0.05, g, { em: 0.85 }); b.box(0, 0, 0.08, 0.08, 2.3, 0.05, c); b.box(0, 0, 0.08, 2.1, 0.08, 0.05, c);
    b.box(0, -1.4, 0.12, 2.8, 0.12, 0.35, c);
  },
  door: (b, o) => {
    const c = o.c || '#7a4b2e';
    b.box(0, 1.35, 0, 1.6, 2.7, 0.18, o.c2 || '#e9dcc4'); b.box(0, 1.25, 0.06, 1.3, 2.4, 0.1, c); b.sph(0.48, 1.2, 0.16, 0.14, 0.14, 0.14, '#e6b422'); b.box(0, 1.9, 0.12, 0.9, 0.5, 0.04, sh(c, 0.85)); b.box(0, 0.8, 0.12, 0.9, 0.9, 0.04, sh(c, 0.85));
  },
  plant: (b, o) => {
    const c = o.c || '#3f9a46';
    b.cyl(0, 0.38, 0, 0.8, 0.76, 0.8, o.c2 || '#c0703a'); b.cyl(0, 0.78, 0, 0.9, 0.1, 0.9, sh(o.c2 || '#c0703a', 0.85));
    for (let i = 0; i < 6; i++) { const a = i * 1.05; b.sph(Math.cos(a) * 0.35, 1.3 + (i % 2) * 0.3, Math.sin(a) * 0.35, 0.5, 0.9, 0.3, sh(c, 0.85 + 0.07 * (i % 3)), { ry: -a, rz: 0.35 }); }
  },
  trafficlight: (b, o) => {
    const ph = (T(o) * 0.35 * SP(o) + PH(o)) % 3, on = ph < 1.6 ? 2 : ph < 2.1 ? 1 : 0, cols = ['#ff3b30', '#ffcc00', '#34c759'];
    b.cyl(0, 2.2, 0, 0.16, 4.4, 0.16, '#3b3d46'); b.box(0, 4.25, 0, 0.7, 1.9, 0.5, '#23252c');
    cols.forEach((c, i) => b.sph(0, 4.85 - i * 0.6, 0.27, 0.4, 0.4, 0.2, i === on ? c : sh(c, 0.3), { em: i === on ? 1 : 0 }));
  },
  lighthouse: (b, o) => {
    const c = o.c || '#f4f1e8', c2 = o.c2 || '#d9453c', a = T(o) * 0.9 * SP(o);
    for (let i = 0; i < 4; i++) b.cyl(0, 1.5 + i * 3, 0, 3.4 - i * 0.35, 3, 3.4 - i * 0.35, i % 2 ? c : c2, { shadow: i < 2 });
    b.cyl(0, 12.2, 0, 4.2, 0.4, 4.2, '#3b3d46'); b.cyl(0, 13.1, 0, 2.6, 1.4, 2.6, '#fff6b0', { em: 1, alpha: 0.9 }); b.cone(0, 14.5, 0, 3.2, 1.6, 3.2, c2);
    b.box(Math.cos(a) * 8, 13.1, Math.sin(a) * 8, 16, 0.9, 0.9, '#fff6b0', { em: 1, alpha: 0.22, ry: -a }); b.box(-Math.cos(a) * 8, 13.1, -Math.sin(a) * 8, 16, 0.9, 0.9, '#fff6b0', { em: 1, alpha: 0.22, ry: -a });
  },
  bridge: (b, o) => {
    const c = o.c || '#a8754a', m = o.c2 || '#6b5a4a';
    [[-4, 0.4], [-2, 0.75], [0, 0.95], [2, 0.75], [4, 0.4]].forEach(([x, h]) => { b.box(x, h, 0, 2.1, 0.3, 2.8, c, { shadow: true }); b.box(x, h + 0.55, 1.3, 2.1, 0.1, 0.1, m); b.box(x, h + 0.55, -1.3, 2.1, 0.1, 0.1, m); b.box(x, h + 0.28, 1.3, 0.1, 0.55, 0.1, m); b.box(x, h + 0.28, -1.3, 0.1, 0.55, 0.1, m); });
    for (const s of [-1, 1]) b.box(s * 5.3, 0.2, 0, 1.0, 0.4, 3.0, sh(c, 0.8));
  },
  stall: (b, o) => {
    const c = o.c || '#e8453c', c2 = o.c2 || '#ffffff';
    b.box(0, 0.55, 0.3, 3.2, 1.1, 1.3, '#a8754a', { shadow: true }); for (const s of [-1, 1]) b.cyl(s * 1.5, 1.6, -0.35, 0.12, 3.2, 0.12, '#6b4a2c');
    for (let i = 0; i < 6; i++) b.box(-1.25 + i * 0.5, 3.1 - 0.02, 0.1, 0.5, 0.1, 2.1, i % 2 ? c2 : c, { rx: -0.25 });
    [[-1, '#ff8a3c'], [-0.35, '#e8453c'], [0.3, '#7ad33a'], [0.95, '#f2d03c']].forEach(([x, f]) => { b.sph(x, 1.28, 0.3, 0.38, 0.32, 0.38, f); b.sph(x + 0.15, 1.2, 0.75, 0.34, 0.3, 0.34, f); });
  },
  billboard: (b, o) => {
    b.cyl(-1.8, 2.2, 0, 0.18, 4.4, 0.18, '#3b3d46'); b.cyl(1.8, 2.2, 0, 0.18, 4.4, 0.18, '#3b3d46'); b.box(0, 5.2, 0, 6.2, 3.0, 0.25, '#23252c');
    b.quad(0, 5.2, 0.14, 5.8, 2.6, 'sign', { text: o.text || 'HELLO', bg: o.c || '#244a3a', fg: o.c2 || '#f3e6c4' });
  },
  neon: (b, o) => {
    const k = 0.75 + 0.25 * flick(o, 19), fg = o.c2 || '#ff4fd8';
    b.box(0, 1.5, 0, 3.8, 1.3, 0.12, '#0b0b14'); b.quad(0, 1.5, 0.08, 3.5, 1.05, 'sign', { text: o.text || 'OPEN', bg: o.c || '#0b0b14', fg, em: 1, alpha: k });
  },
  fountain: (b, o) => {
    const c = o.c || '#c9c4b8', w = o.c2 || '#7fc6f0';
    b.add('cyl12', 0, 0.3, 0, 5.4, 0.6, 5.4, c, { shadow: true }); b.add('cyl12', 0, 0.55, 0, 4.7, 0.12, 4.7, w, { em: 0.2 }); b.cyl(0, 1.1, 0, 0.7, 1.4, 0.7, c); b.add('cyl12', 0, 1.9, 0, 2.2, 0.3, 2.2, c); b.add('cyl12', 0, 2.08, 0, 1.9, 0.1, 1.9, w, { em: 0.2 });
    for (let i = 0; i < 12; i++) { const u = (T(o) * 0.8 + i / 12) % 1, a = i * TAU / 12, r = 0.2 + 1.55 * u, y = 2.0 + 1.9 * Math.sin(u * Math.PI) * (0.6 + 0.4 * (i % 2)); b.sph(Math.cos(a) * r, y, Math.sin(a) * r, 0.16, 0.16, 0.16, '#dff3ff', { alpha: 0.85, em: 0.5 }); }
  },
  statue: (b, o) => {
    const c = o.c || '#b8bcc4';
    b.box(0, 0.7, 0, 1.8, 1.4, 1.8, o.c2 || '#8e9099', { shadow: true }); b.box(0, 1.5, 0, 2.0, 0.2, 2.0, sh(o.c2 || '#8e9099', 1.1));
    b.box(-0.2, 2.2, 0, 0.35, 1.2, 0.4, c); b.box(0.2, 2.2, 0, 0.35, 1.2, 0.4, c); b.box(0, 3.3, 0, 1.0, 1.4, 0.55, c); b.sph(0, 4.35, 0, 0.7, 0.75, 0.7, c);
    b.box(0.78, 3.9, 0.1, 0.3, 1.2, 0.3, c, { rz: -0.5 }); b.box(-0.65, 3.2, 0, 0.3, 1.2, 0.3, c, { rz: 0.15 });
  },
  ferris: (b, o) => {
    const a0 = T(o) * 0.22 * SP(o), c = o.c || '#e8e8f0', cy = 6.4, R = 5;
    for (const z of [-0.55, 0.55]) {
      for (let k = 0; k < 16; k++) { const a = a0 + k * TAU / 16; b.box(Math.cos(a) * R, cy + Math.sin(a) * R, z, 1.98, 0.14, 0.14, c, { rz: a + H }); }
      for (let k = 0; k < 4; k++) b.box(0, cy, z, 10, 0.08, 0.08, sh(c, 0.85), { rz: a0 + k * H / 2 });
    }
    for (let k = 0; k < 8; k++) { const a = a0 + k * TAU / 8; b.box(Math.cos(a) * R, cy + Math.sin(a) * R - 0.6, 0, 0.9, 0.8, 1.2, PAL[k % 8], { shadow: false }); b.box(Math.cos(a) * R, cy + Math.sin(a) * R - 0.12, 0, 0.1, 0.25, 0.1, '#444'); }
    for (const s of [-1, 1]) for (const z of [-0.6, 0.6]) b.box(s * 1.7, 3.1, z, 0.2, 6.6, 0.2, '#6b7280', { rz: s * 0.27 });
    b.sph(0, cy, 0, 0.8, 0.8, 0.8, '#444');
  },
  hoop: (b, o) => {
    b.cyl(0, 2.4, -0.6, 0.22, 4.8, 0.22, '#40434d', { shadow: true }); b.box(0, 4.35, 0, 3.1, 1.9, 0.12, '#ffffff', { shadow: true }); b.box(0, 4.0, 0.08, 1.15, 0.85, 0.05, '#e04e43'); b.box(0, 4.0, 0.1, 0.95, 0.65, 0.05, '#ffffff');
    b.add('torus', 0, 3.4, 0.7, 0.95, 0.95, 0.95, o.c || '#f06a2a', { shadow: true }); b.cone(0, 3.0, 0.7, 0.78, 0.7, 0.78, '#f2f2f2', { rx: Math.PI, alpha: 0.7 });
  },
  goal: (b, o) => {
    const c = o.c || '#ffffff';
    for (const s of [-1, 1]) { b.cyl(s * 3.6, 1.2, 0, 0.14, 2.4, 0.14, c); b.box(s * 3.6, 1.2, -1.0, 0.06, 2.3, 2.0, '#f2f2f2', { alpha: 0.3 }); }
    b.box(0, 2.4, 0, 7.4, 0.14, 0.14, c); b.box(0, 1.2, -2.0, 7.2, 2.4, 0.05, '#f2f2f2', { alpha: 0.28 }); b.box(0, 2.35, -1.0, 7.2, 0.05, 2.0, '#f2f2f2', { alpha: 0.28 });
  },
  stage: (b, o) => {
    const c = o.c || '#2a2d3a', k = T(o) * 1.2 + PH(o), cols = ['#ff4fd8', '#4dd0ff', '#ffd23f', '#7aff7a'];
    b.box(0, 0.5, 0, 11, 1.0, 5.5, c, { shadow: true }); b.box(0, 3.6, -2.6, 9, 4.2, 0.2, '#15161d'); b.box(0, 3.6, -2.48, 8.4, 3.6, 0.05, cols[Math.floor(k) % 4], { em: 0.85 });
    for (const s of [-1, 1]) { b.box(s * 5, 3, 0, 0.35, 6, 0.35, '#3b3d46'); b.box(s * 5.5, 1.4, 1.4, 1.2, 2.0, 1.0, '#1a1b22'); }
    b.box(0, 6.0, 0, 10.4, 0.35, 0.35, '#3b3d46');
    for (let i = 0; i < 5; i++) { const ang = Math.sin(k * 0.6 + i) * 0.35; b.cone(-4 + i * 2, 4.4, 0.3, 0.7, 3.4, 0.7, cols[i % 4], { rx: Math.PI, em: 1, alpha: 0.2, rz: ang, ox: 0 }); b.sph(-4 + i * 2, 5.9, 0.2, 0.4, 0.4, 0.4, cols[i % 4], { em: 1 }); }
  },
  spotlight: (b, o) => {
    const ang = Math.sin(T(o) * 0.8 * SP(o) + PH(o)) * 0.55, c = o.c || '#fff8c0';
    b.cyl(0, 0.3, 0, 1.0, 0.6, 1.0, '#3b3d46'); b.box(0, 0.8, 0, 0.8, 0.8, 0.8, '#23252c', { rz: ang });
    b.cone(-Math.sin(ang) * 8, 0.8 + Math.cos(ang) * 8, 0, 3.4, 16, 3.4, c, { rz: Math.PI + ang, em: 1, alpha: 0.2 });
  },
  banner: (b, o) => {
    const n = 10;
    for (const s of [-1, 1]) b.cyl(s * 4.2, 2.2, 0, 0.12, 4.4, 0.12, '#6b4a2c');
    for (let i = 0; i < n; i++) { const x = -4 + i * 8 / (n - 1), y = 4.0 - 0.7 * (1 - (x / 4) ** 2) - 0.12; b.prism(x, y - 0.3, 0, 0.55, 0.6, 0.05, (i % 2 ? o.c2 : o.c) || PAL[i % 8], { rz: Math.PI + Math.sin(T(o) * 2.2 * SP(o) + i * 0.9 + PH(o)) * 0.18 }); }
    for (let i = 0; i < n * 2; i++) { const x = -4.2 + i * 8.4 / (n * 2 - 1); b.box(x, 4.0 - 0.7 * (1 - (x / 4.2) ** 2), 0, 0.5, 0.04, 0.04, '#3b3d46'); }
  },
  campfire: (b, o) => {
    const t = T(o) * SP(o), f = flick(o, 11);
    for (let i = 0; i < 4; i++) b.cyl(0, 0.2, 0, 0.2, 1.6, 0.2, '#6b4a2c', { rz: H - 0.25, ry: i * H * 0.9 + 0.4 });
    for (let i = 0; i < 9; i++) { const a = i * TAU / 9; b.sph(Math.cos(a) * 1.15, 0.15, Math.sin(a) * 1.15, 0.5, 0.35, 0.45, '#8e9099'); }
    b.cone(0, 0.95, 0, 1.0, 1.7 * f, 1.0, '#ff7a1f', { em: 0.9 }); b.cone(0.1, 0.8, 0, 0.6, 1.2 * (0.9 + 0.1 * Math.sin(t * 9)), 0.6, '#ffd23f', { em: 1 }); b.cone(0, 0.6, 0, 0.3, 0.7, 0.3, '#fff2a0', { em: 1 });
    for (let i = 0; i < 4; i++) { const u = (t * 0.8 + i / 4) % 1; b.sph(Math.sin(t + i * 1.7) * 0.4, 1.3 + u * 2.4, Math.cos(t * 1.1 + i) * 0.3, 0.11, 0.11, 0.11, '#ffc060', { em: 1, alpha: 1 - u }); }
  },
  torch: (b, o) => {
    const f = flick(o, 11);
    b.cyl(0, 1.2, 0, 0.14, 2.4, 0.14, '#6b4a2c'); b.cyl(0, 2.5, 0, 0.4, 0.3, 0.4, '#3b3d46'); b.cone(0, 3.05, 0, 0.5, 0.9 * f, 0.5, '#ff7a1f', { em: 0.9 }); b.cone(0, 2.9, 0, 0.3, 0.6 * f, 0.3, '#ffd23f', { em: 1 });
  },
  lantern: (b, o) => {
    const c = o.c || '#ffcf7a', f = 0.85 + 0.15 * flick(o, 9);
    b.cyl(0, -0.55, 0, 0.03, 1.1, 0.03, '#3b3d46'); b.box(0, -1.15, 0, 0.6, 0.12, 0.6, '#3b3d46'); b.box(0, -1.55, 0, 0.46, 0.7, 0.46, c, { em: f, alpha: 0.92 }); b.box(0, -1.95, 0, 0.6, 0.12, 0.6, '#3b3d46'); b.prism(0, -1.0, 0, 0.7, 0.3, 0.7, '#3b3d46');
    b.sph(0, -1.55, 0, 1.2, 1.2, 1.2, c, { em: 1, alpha: 0.12 * f });
  },
  vending: (b, o) => {
    const c = o.c || '#3d5bd9';
    b.box(0, 1.35, 0, 1.5, 2.7, 1.0, c, { shadow: true }); b.box(0, 1.6, 0.52, 1.05, 1.7, 0.04, '#bfe8ff', { em: 0.75 });
    for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) b.box(-0.32 + k * 0.32, 2.15 - r * 0.38, 0.55, 0.18, 0.28, 0.04, PAL[(r * 3 + k) % 8]);
    b.box(0.5, 0.42, 0.52, 0.3, 0.4, 0.04, '#15161d'); b.box(0, 0.35, 0.52, 0.5, 0.35, 0.04, '#2a2d36');
  },

  // ---------- vehicles ----------
  bus: (b, o) => {
    const c = o.c || '#f2b632', c2 = o.c2 || '#7fb7d9', bob = Math.sin(T(o) * 9) * 0.01;
    b.box(0, 1.75 + bob, 0, 2.9, 2.7, 9.4, c, { shadow: true }); b.box(0, 3.12 + bob, 0, 2.7, 0.12, 9.2, sh(c, 0.8)); b.box(0, 0.62, 0, 2.95, 0.3, 9.45, sh(c, 0.65));
    for (const s of [-1, 1]) { b.box(s * 1.46, 2.15, -0.2, 0.05, 0.95, 8.0, c2); b.box(s * 1.47, 1.0, 0, 0.04, 0.12, 9.3, '#e8e8e8'); }
    b.box(0, 2.15, 4.72, 2.5, 1.0, 0.05, c2); b.box(0, 3.0, 4.74, 1.6, 0.35, 0.05, '#15161d'); b.box(0, 3.0, 4.76, 1.1, 0.2, 0.03, '#ffcf7a', { em: 0.8 });
    for (const x of [-0.95, 0.95]) b.box(x, 0.9, 4.74, 0.4, 0.22, 0.05, '#fff2b0', { em: 0.9 });
    for (const [x, z] of [[-1.3, 3.0], [1.3, 3.0], [-1.3, -3.0], [1.3, -3.0]]) b.cyl(x, 0.5, z, 1.0, 0.4, 1.0, '#1b1b1f', { rz: H });
  },
  train: (b, o) => {
    const c = o.c || '#d9453c', c2 = o.c2 || '#f4f1e8';
    [0, 1, 2].forEach((i) => {
      const z = -i * 6.6, col = i ? c2 : c;
      b.box(0, 1.9, z, 2.7, 2.7, 6.2, col, { shadow: true }); b.box(0, 0.6, z, 2.5, 0.5, 6.0, '#2a2d36'); b.box(0, 3.35, z, 2.4, 0.2, 6.0, sh(col, 0.8));
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) b.box(s * 1.36, 2.3, z - 2.2 + k * 1.45, 0.05, 0.9, 1.0, '#9fd0ee');
      for (const zz of [-2, 2]) for (const x of [-1, 1]) b.cyl(x * 1.1, 0.4, z + zz, 0.8, 0.3, 0.8, '#1b1b1f', { rz: H });
      b.box(0, 0.7, z - 3.45, 0.3, 0.2, 0.7, '#666');
    });
    b.box(0, 2.3, 3.18, 1.8, 1.0, 0.06, '#9fd0ee'); for (const x of [-0.9, 0.9]) b.box(x, 1.0, 3.18, 0.4, 0.3, 0.06, '#fff2b0', { em: 0.9 }); b.cyl(0, 3.8, 1.8, 0.5, 0.8, 0.5, '#3b3d46');
  },
  bike: (b, o) => {
    const c = o.c || '#e8453c', c2 = o.c2 || '#3d5bd9', t = T(o) * 5 * SP(o), sw = Math.sin(t);
    for (const z of [-0.85, 0.85]) b.add('torus', 0, 0.55, z, 1.1, 0.5, 1.1, '#1b1b1f', { rz: H });
    b.box(0, 0.95, 0, 0.08, 0.08, 1.5, c, { rx: 0.0 }); b.box(0, 1.1, 0.5, 0.08, 0.9, 0.08, c, { rx: -0.4 }); b.box(0, 0.8, -0.3, 0.08, 0.9, 0.08, c, { rx: 0.35 });
    b.box(0, 1.65, 0.75, 0.7, 0.07, 0.07, '#444'); b.box(0, 1.35, -0.55, 0.26, 0.08, 0.4, '#222');
    b.box(0, 1.85, -0.2, 0.46, 0.8, 0.3, c2, { rx: 0.3 }); b.sph(0, 2.45, 0.05, 0.38, 0.4, 0.38, o.v > 0.5 ? '#d9a073' : '#f2c9a0'); b.box(0, 2.62, 0.02, 0.42, 0.14, 0.42, '#2b1a12');
    for (const s of [-1, 1]) { b.box(s * 0.16, 0.95 + s * sw * 0.18, -0.15 + s * sw * 0.2, 0.14, 0.7, 0.16, '#2a3a6c', { rx: 0.4 * sw * s }); b.box(s * 0.25, 1.9, 0.4, 0.12, 0.12, 0.8, c2, { rx: -0.2 }); }
  },
  rocket: (b, o) => {
    const c = o.c || '#f4f6fa', c2 = o.c2 || '#e8453c', f = flick(o, 17);
    b.cyl(0, 3.2, 0, 2.2, 5.6, 2.2, c, { shadow: true }); b.cone(0, 7.0, 0, 2.2, 2.4, 2.2, c2); b.cyl(0, 0.3, 0, 1.6, 0.5, 1.6, '#3b3d46');
    b.sph(0, 4.2, 1.02, 0.9, 0.9, 0.3, '#7fd3ff', { em: 0.5 }); b.box(0, 2.0, 1.1, 2.1, 0.3, 0.05, c2);
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + H; b.prism(Math.cos(a) * 1.3, 1.0, Math.sin(a) * 1.3, 0.12, 2.0, 1.4, c2, { ry: -a + H }); }
    b.cone(0, -0.8, 0, 1.2, 2.2 * f, 1.2, '#ff9a1f', { rx: Math.PI, em: 1, alpha: 0.85 }); b.cone(0, -0.4, 0, 0.6, 1.4 * f, 0.6, '#fff2a0', { rx: Math.PI, em: 1 });
  },
  helicopter: (b, o) => {
    const c = o.c || '#d9453c', a = T(o) * 22;
    b.sph(0, 1.4, 0.4, 2.2, 1.9, 3.4, c, { shadow: true }); b.sph(0, 1.55, 1.3, 1.7, 1.3, 1.4, '#9fd0ee', { em: 0.3 }); b.box(0, 1.5, -2.6, 0.5, 0.5, 3.6, c); b.box(0, 2.1, -4.3, 0.1, 1.1, 0.8, c);
    b.cyl(0, 2.4, 0.2, 0.2, 0.5, 0.2, '#3b3d46'); b.box(Math.cos(a) * 3.2, 2.7, Math.sin(a) * 3.2, 6.4, 0.06, 0.28, '#2a2d36', { ry: -a, alpha: 0.9 }); b.box(-Math.cos(a) * 3.2, 2.7, -Math.sin(a) * 3.2, 6.4, 0.06, 0.28, '#2a2d36', { ry: -a, alpha: 0.9 });
    b.box(0.12, 2.2, -4.3, 0.06, 0.9, 0.12, '#2a2d36', { rx: a });
    for (const s of [-1, 1]) { b.box(s * 0.9, 0.2, 0.3, 0.08, 0.08, 3.4, '#3b3d46'); b.box(s * 0.9, 0.6, 0.9, 0.08, 0.8, 0.08, '#3b3d46'); b.box(s * 0.9, 0.6, -0.4, 0.08, 0.8, 0.08, '#3b3d46'); }
  },

  // ---------- living things ----------
  // ---------- people (background extras): see npc3d below ----------
  person: (b, o) => npc3d(b, o, 'walk'),
  stander: (b, o) => npc3d(b, o, 'idle'),
  jogger: (b, o) => npc3d(b, o, 'jog'),
  kid: (b, o) => npc3d(b, o, 'run', 0.66),
  chatters: (b, o) => { sub3d(b, -0.62, 0, H, (q) => npc3d(q, o, 'talk', 1, (o.v || 0) + 0.07)); sub3d(b, 0.62, 0, -H, (q) => npc3d(q, { ...o, ph: (o.ph || 0) + 2 }, 'idle', 1, (o.v || 0) + 0.43)); },
  huddle: (b, o) => {
    const N = 6, sp = [[0, 0], [-1.1, 0.35], [1.1, 0.3], [-0.55, -0.9], [0.6, -0.95], [0, 1.0]];
    for (let i = 0; i < N; i++) sub3d(b, sp[i][0], sp[i][1], (i - 2.5) * 0.08, (q) => npc3d(q, { ...o, ph: (o.ph || 0) + i * 1.7 }, 'cheer', 1, ((o.v || 0) + i * 0.173) % 1));
  },
  sitter: (b, o) => {
    const c = o.c || '#8a5a3c';
    b.box(0, 0.5, 0, 2.2, 0.1, 0.62, c, { shadow: true }); b.box(0, 0.95, -0.3, 2.2, 0.55, 0.08, c, { shadow: true });
    for (const s of [-1, 1]) { b.box(s * 1.0, 0.25, 0, 0.1, 0.5, 0.5, '#3b3d46'); b.box(s * 1.08, 0.7, 0, 0.08, 0.1, 0.6, '#3b3d46'); }
    const two = ((o.v || 0) * 3.3) % 1 > 0.45;
    for (const [i, x] of (two ? [-0.5, 0.5] : [0]).entries()) sub3d(b, x, 0.04, 0, (q) => npc3d(q, { ...o, ph: (o.ph || 0) + i * 2 }, 'sit', 1, ((o.v || 0) + i * 0.37) % 1));
  },
  dog: (b, o) => {
    const c = o.c || '#b9843f', t = T(o) * 7 * SP(o) + PH(o), sw = Math.sin(t) * 0.5;
    b.box(0, 0.62, 0, 0.5, 0.45, 1.0, c); b.box(0, 0.88, 0.62, 0.36, 0.36, 0.4, c); b.box(0, 0.8, 0.9, 0.2, 0.18, 0.26, sh(c, 0.7)); b.box(0, 0.7, -0.62, 0.1, 0.1, 0.4, c, { rx: 0.7, rz: Math.sin(t * 2) * 0.5 });
    for (const s of [-1, 1]) { b.box(s * 0.2, 1.1, 0.6, 0.1, 0.22, 0.08, sh(c, 0.7)); }
    for (const [x, z, p] of [[-0.18, 0.4, 1], [0.18, 0.4, -1], [-0.18, -0.4, -1], [0.18, -0.4, 1]]) b.box(x, 0.2, z, 0.12, 0.4, 0.12, sh(c, 0.85), { rx: p * sw });
  },
  cow: (b, o) => {
    const c = o.c || '#ffffff', sp = o.c2 || '#222222';
    b.box(0, 1.2, 0, 1.2, 1.0, 2.2, c, { shadow: true }); b.box(0.61, 1.35, -0.3, 0.04, 0.5, 0.6, sp); b.box(-0.61, 1.1, 0.4, 0.04, 0.5, 0.5, sp); b.box(0.2, 1.72, 0.2, 0.5, 0.04, 0.6, sp);
    b.box(0, 1.55, 1.45, 0.7, 0.7, 0.7, c); b.box(0, 1.35, 1.88, 0.45, 0.32, 0.2, '#f2a6a0'); for (const s of [-1, 1]) { b.box(s * 0.25, 1.95, 1.4, 0.07, 0.25, 0.07, '#e8e0cf', { rz: -s * 0.4 }); b.box(s * 0.42, 1.6, 1.4, 0.3, 0.1, 0.16, sh(c, 0.9)); }
    for (const [x, z] of [[-0.4, 0.8], [0.4, 0.8], [-0.4, -0.8], [0.4, -0.8]]) b.box(x, 0.35, z, 0.22, 0.7, 0.22, c);
    b.box(0, 1.0, -1.2, 0.08, 0.8, 0.08, sh(c, 0.9), { rx: 0.2 });
  },

  // an AI-built asset: any number of primitives, placed together (and scaled, rotated, scattered and animated like any other object)
  build: (b, o) => { for (const p of o.parts || []) b.add(p.shape, p.pos[0], p.pos[1], p.pos[2], p.size[0], p.size[1], p.size[2], p.color, { em: p.glow ? 0.9 : 0, rx: p.rot[0], ry: p.rot[1], rz: p.rot[2], shadow: true }); },
};

// ---------- more props and furniture ----------
// street and playground things, rooms (kitchen, bath, living room), school, beach, farm and fantasy / sci-fi set dressing
Object.assign(R3, {
  mailbox: (b, o) => { const c = o.c || '#2f5fd0'; b.cyl(0, 0.5, 0, 0.14, 1.0, 0.14, '#5b4a3a'); b.box(0, 1.15, 0, 0.52, 0.4, 0.9, c, { shadow: true }); b.cyl(0, 1.35, 0, 0.5, 0.9, 0.5, c, { rx: H }); b.box(0.3, 1.32, 0.1, 0.05, 0.36, 0.05, '#e8453c'); b.box(0, 1.1, 0.46, 0.3, 0.04, 0.02, '#16161c'); },
  hydrant: (b, o) => { const c = o.c || '#e8453c', c2 = o.c2 || '#d8d8e0'; b.cyl(0, 0.4, 0, 0.34, 0.8, 0.34, c, { shadow: true }); b.sph(0, 0.86, 0, 0.34, 0.26, 0.34, c); b.cyl(0, 1.02, 0, 0.14, 0.1, 0.14, c2); for (const s of [-1, 1]) b.cyl(s * 0.26, 0.55, 0, 0.16, 0.2, 0.16, c2, { rz: H }); b.cyl(0, 0.08, 0, 0.44, 0.16, 0.44, sh(c, 0.8)); },
  trashcan: (b, o) => { const c = o.c || '#3f6f55'; b.cyl(0, 0.45, 0, 0.6, 0.9, 0.6, c, { shadow: true }); b.cyl(0, 0.94, 0, 0.68, 0.08, 0.68, sh(c, 0.8)); for (const y of [0.25, 0.65]) b.cyl(0, y, 0, 0.62, 0.05, 0.62, sh(c, 0.75)); },
  cone: (b, o) => { b.box(0, 0.03, 0, 0.62, 0.06, 0.62, '#2a2a2e'); b.cone(0, 0.42, 0, 0.5, 0.8, 0.5, o.c || '#ff7a1f'); b.cyl(0, 0.5, 0, 0.2, 0.1, 0.2, o.c2 || '#ffffff'); },
  barrier: (b, o) => { b.box(0, 0.75, 0, 2.4, 0.34, 0.12, '#f4f4f4', { shadow: true }); for (let i = 0; i < 6; i++) b.box(-1.0 + i * 0.4, 0.75, 0.01, 0.2, 0.34, 0.13, i % 2 ? '#f4f4f4' : (o.c || '#e8453c')); for (const s of [-1, 1]) { b.box(s * 1.0, 0.36, 0, 0.1, 0.72, 0.1, '#6b6f7a'); b.box(s * 1.0, 0.04, 0, 0.1, 0.08, 0.7, '#6b6f7a'); } },
  busstop: (b, o) => { const c = o.c || '#3b4a5a'; b.box(0, 2.45, 0, 3.4, 0.12, 1.5, c, { shadow: true }); for (const s of [-1, 1]) b.box(s * 1.6, 1.2, -0.65, 0.1, 2.4, 0.1, '#8e9099'); b.box(0, 1.25, -0.7, 3.1, 2.2, 0.05, '#9fc8e8', { alpha: 0.5 }); b.box(0, 0.5, -0.35, 2.6, 0.1, 0.5, '#8a5a3c', { shadow: true }); for (const s of [-1, 1]) b.box(s * 1.1, 0.25, -0.35, 0.08, 0.5, 0.4, '#3b3d46'); b.cyl(2.0, 1.5, 0.2, 0.1, 3.0, 0.1, '#8e9099'); b.box(2.0, 2.95, 0.2, 0.7, 0.7, 0.06, o.c2 || '#2f6bd9'); b.box(2.0, 2.95, 0.24, 0.4, 0.4, 0.04, '#ffffff'); },
  phonebooth: (b, o, night) => { const c = o.c || '#d9322a'; for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * 0.5, 1.2, sz * 0.5, 0.1, 2.4, 0.1, c, { shadow: true }); b.box(0, 2.45, 0, 1.2, 0.2, 1.2, c); b.box(0, 0.08, 0, 1.1, 0.16, 1.1, c); for (const [x, z, w, d] of [[0, 0.5, 0.9, 0.04], [0, -0.5, 0.9, 0.04], [0.5, 0, 0.04, 0.9], [-0.5, 0, 0.04, 0.9]]) b.box(x, 1.25, z, w, 2.0, d, '#bfe4f0', { alpha: 0.45 }); b.box(0, 1.1, -0.42, 0.3, 0.5, 0.1, '#2a2d36'); b.box(0, 2.2, 0.0, 0.9, 0.12, 0.9, night ? '#fff2b0' : '#f4efe0', { em: night ? 1 : 0 }); },
  fridge: (b, o) => { const c = o.c || '#e9edf2'; b.box(0, 1.0, 0, 1.0, 2.0, 0.9, c, { shadow: true }); b.box(0, 1.45, 0.46, 0.98, 0.03, 0.02, sh(c, 0.7)); for (const y of [1.7, 1.05]) b.box(0.38, y, 0.5, 0.06, 0.5, 0.06, '#8e9099'); b.box(-0.2, 1.9, 0.46, 0.3, 0.1, 0.02, '#e8453c'); },
  stove: (b, o) => { const c = o.c || '#cfd3d9'; b.box(0, 0.45, 0, 1.0, 0.9, 0.9, c, { shadow: true }); b.box(0, 0.92, 0, 1.02, 0.04, 0.92, '#2a2d36'); for (const [x, z] of [[-0.25, -0.2], [0.25, -0.2], [-0.25, 0.2], [0.25, 0.2]]) b.cyl(x, 0.96, z, 0.3, 0.03, 0.3, '#16161c'); b.box(0, 0.4, 0.46, 0.8, 0.5, 0.03, '#2a2d36'); b.box(0, 0.4, 0.48, 0.55, 0.3, 0.02, '#4a5060'); for (let i = 0; i < 4; i++) b.cyl(-0.3 + i * 0.2, 0.82, 0.47, 0.08, 0.04, 0.08, '#16161c', { rx: H }); b.box(0, 0.7, 0.5, 0.8, 0.04, 0.05, '#8e9099'); },
  sink: (b, o) => { const c = o.c || '#e6dcc8'; b.box(0, 0.45, 0, 1.4, 0.9, 0.7, c, { shadow: true }); b.box(0, 0.92, 0, 1.5, 0.06, 0.78, '#b9b4aa'); b.box(0, 0.95, 0.02, 0.7, 0.04, 0.4, '#8e9aa8'); b.cyl(0, 1.1, -0.22, 0.06, 0.3, 0.06, '#d8d8e0'); b.box(0, 1.24, -0.12, 0.06, 0.06, 0.24, '#d8d8e0'); for (const s of [-1, 1]) b.box(s * 0.35, 0.45, 0.36, 0.6, 0.7, 0.02, sh(c, 0.88)); },
  bathtub: (b, o) => { const c = o.c || '#f4f6f8'; b.box(0, 0.45, 0, 2.1, 0.8, 0.95, c, { shadow: true }); b.box(0, 0.86, 0, 1.9, 0.04, 0.75, '#9fd3ee', { em: 0.15 }); for (const s of [-1, 1]) b.sph(s * 0.5, 0.95, 0, 0.5, 0.18, 0.4, '#ffffff', { alpha: 0.9 }); b.cyl(-0.95, 0.9, -0.3, 0.07, 0.4, 0.07, '#d8d8e0'); for (const sx of [-1, 1]) b.cyl(sx * 0.85, 0.04, 0.3, 0.14, 0.08, 0.14, '#c9a64a'); },
  rug: (b, o) => { const c = o.c || '#c8554b'; b.box(0, 0.015, 0, 3.8, 0.03, 2.6, c); b.box(0, 0.032, 0, 3.4, 0.02, 2.2, o.c2 || '#e0786b'); b.box(0, 0.045, 0, 2.4, 0.02, 1.3, sh(c, 0.92)); },
  floorlamp: (b, o, night) => { b.cyl(0, 0.04, 0, 0.5, 0.08, 0.5, '#2a2d36'); b.cyl(0, 0.9, 0, 0.07, 1.8, 0.07, '#2a2d36', { shadow: true }); b.cone(0, 1.95, 0, 0.8, 0.55, 0.8, o.c || '#f4e6bf', { em: night ? 0.95 : 0.3, rx: Math.PI }); b.sph(0, 1.9, 0, 0.2, 0.2, 0.2, '#fff6d0', { em: 1 }); },
  wallclock: (b, o) => { const t = T(o) * 0.05 + 3, ring = o.c2 || '#2a2d36'; b.cyl(0, 0, 0, 1.0, 0.1, 1.0, ring, { rx: H }); b.cyl(0, 0, 0.04, 0.86, 0.06, 0.86, o.c || '#f4f1e8', { rx: H }); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; b.box(Math.sin(a) * 0.36, Math.cos(a) * 0.36, 0.09, 0.04, 0.08, 0.02, '#2a2d36', { rz: -a }); } b.box(Math.sin(t) * 0.14, Math.cos(t) * 0.14, 0.1, 0.05, 0.3, 0.02, '#16161c', { rz: -t }); const m = t * 12; b.box(Math.sin(m) * 0.19, Math.cos(m) * 0.19, 0.11, 0.035, 0.42, 0.02, '#16161c', { rz: -m }); },
  painting: (b, o) => { b.box(0, 0, 0, 1.7, 1.2, 0.08, o.c2 || '#7a5230'); b.box(0, 0, 0.03, 1.5, 1.0, 0.06, o.c || '#8fcdf2'); b.box(-0.1, -0.2, 0.07, 1.5, 0.45, 0.02, '#58a84a'); b.cone(0.3, -0.05, 0.08, 0.8, 0.5, 0.02, '#8a93a8'); b.sph(-0.4, 0.25, 0.08, 0.26, 0.26, 0.02, '#ffd23f', { em: 0.5 }); },
  piano: (b, o) => { const c = o.c || '#1b1b22'; b.box(0, 0.85, -0.1, 2.0, 1.1, 0.7, c, { shadow: true }); b.box(0, 1.45, -0.05, 2.0, 0.06, 0.8, c); b.box(0, 1.0, 0.36, 1.9, 0.08, 0.3, '#f4f4f4'); for (let i = 0; i < 8; i++) b.box(-0.8 + i * 0.23, 1.06, 0.4, 0.12, 0.06, 0.18, '#16161c'); for (const s of [-1, 1]) b.box(s * 0.9, 0.35, 0.2, 0.12, 0.7, 0.12, c); b.box(0, 0.5, 0.95, 1.0, 0.1, 0.4, '#2a2a2e'); for (const s of [-1, 1]) b.box(s * 0.4, 0.25, 0.95, 0.06, 0.5, 0.06, '#2a2a2e'); },
  fireplace: (b, o) => { const c = o.c || '#8a5a4a', f = 0.8 + 0.2 * Math.sin(T(o) * 11 + PH(o)) * Math.sin(T(o) * 6.3); b.box(0, 1.1, 0, 2.4, 2.2, 0.6, c, { shadow: true }); b.box(0, 0.55, 0.31, 1.2, 1.0, 0.06, '#1b1410'); b.box(0, 2.28, 0.1, 2.8, 0.14, 0.85, sh(c, 0.75)); for (const s of [-1, 1]) b.box(s * 0.7, 0.55, 0.32, 0.12, 1.0, 0.06, sh(c, 0.85)); b.cone(0, 0.4, 0.32, 0.6, 0.75 * f, 0.2, '#ff8a2f', { em: 1 }); b.cone(0.18, 0.32, 0.33, 0.35, 0.5 * f, 0.15, '#ffd23f', { em: 1 }); b.cyl(0, 0.1, 0.32, 0.12, 0.9, 0.12, '#5a3a22', { rz: H }); },
  counter: (b, o) => { const c = o.c || '#8a5a3c'; b.box(0, 0.5, 0, 3.2, 1.0, 0.85, c, { shadow: true }); b.box(0, 1.04, 0.02, 3.3, 0.08, 0.95, o.c2 || '#d8cdb8'); for (const x of [-1.0, 0, 1.0]) b.box(x, 0.5, 0.44, 0.9, 0.8, 0.02, sh(c, 0.85)); for (const x of [-0.8, 0.8]) { b.cyl(x, 0.62, 1.05, 0.42, 0.1, 0.42, '#2f2f38'); b.cyl(x, 0.3, 1.05, 0.08, 0.6, 0.08, '#8e9099'); } },
  wardrobe: (b, o) => { const c = o.c || '#8a5a3c'; b.box(0, 1.2, 0, 1.7, 2.4, 0.75, c, { shadow: true }); b.box(0, 1.2, 0.39, 0.03, 2.3, 0.02, sh(c, 0.7)); for (const s of [-1, 1]) { b.box(s * 0.4, 1.2, 0.4, 0.7, 2.1, 0.02, sh(c, 0.92)); b.box(s * 0.1, 1.2, 0.42, 0.05, 0.3, 0.05, '#e6b422'); } b.box(0, 2.45, 0, 1.8, 0.1, 0.85, sh(c, 0.8)); },
  whiteboard: (b, o) => { b.box(0, 2.0, 0, 2.8, 1.5, 0.1, o.c2 || '#9aa3ad'); b.box(0, 2.0, 0.05, 2.6, 1.3, 0.04, o.c || '#f8fafc'); b.box(0, 1.22, 0.1, 1.4, 0.07, 0.12, '#9aa3ad'); for (const [x, y, w, c] of [[-0.5, 2.3, 1.2, '#2f6bd9'], [-0.3, 2.1, 1.5, '#2f6bd9'], [0.4, 1.8, 0.8, '#e8453c'], [-0.6, 1.7, 0.6, '#2f9e6e']]) b.box(x, y, 0.08, w, 0.05, 0.02, c); for (const s of [-1, 1]) b.box(s * 1.2, 0.6, -0.05, 0.08, 1.2, 0.08, '#6b6f7a'); },
  lockers: (b, o) => { const c = o.c || '#3d6fd0'; for (let i = 0; i < 4; i++) { const x = -1.35 + i * 0.9, cc = i % 2 ? sh(c, 0.88) : c; b.box(x, 1.0, 0, 0.84, 2.0, 0.55, cc, { shadow: true }); for (let j = 0; j < 3; j++) b.box(x, 1.75 - j * 0.1, 0.285, 0.5, 0.03, 0.02, '#16161c'); b.box(x + 0.25, 1.0, 0.3, 0.05, 0.25, 0.04, '#d8d8e0'); } },
  umbrella: (b, o) => { b.cyl(0, 1.15, 0, 0.07, 2.3, 0.07, '#f4f4f4', { shadow: true }); b.cone(0, 2.35, 0, 2.6, 0.7, 2.6, o.c || '#e8453c', { shadow: true }); b.cone(0, 2.37, 0, 1.4, 0.74, 1.4, o.c2 || '#ffffff'); b.sph(0, 2.75, 0, 0.12, 0.12, 0.12, '#f4f4f4'); },
  sandcastle: (b, o) => { const c = o.c || '#e3c488'; b.box(0, 0.3, 0, 1.8, 0.6, 1.8, c, { shadow: true }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.cyl(sx * 0.8, 0.8, sz * 0.8, 0.5, 1.0, 0.5, sh(c, 0.94)); b.cone(sx * 0.8, 1.45, sz * 0.8, 0.5, 0.45, 0.5, sh(c, 1.05)); } b.box(0, 1.0, 0, 0.8, 0.8, 0.8, sh(c, 1.04)); b.cone(0, 1.6, 0, 0.9, 0.5, 0.9, sh(c, 1.08)); b.box(0, 2.05, 0, 0.03, 0.5, 0.03, '#6b4a2c'); b.box(0.15, 2.2, 0, 0.3, 0.18, 0.02, '#e8453c'); },
  swing: (b, o) => { const c = o.c || '#c9c9d4', a = Math.sin(T(o) * 1.7 * SP(o) + PH(o)) * 0.5; b.cyl(0, 2.5, 0, 0.1, 3.8, 0.1, c, { rz: H, shadow: true }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(sx * 1.85, 1.25, sz * 0.6, 0.1, 2.7, 0.1, c, { rx: -sz * 0.24 }); for (const [i, x] of [-0.7, 0.7].entries()) { const A = a * (i ? 0.85 : 1), L = 1.9, sx = Math.sin(A) * L, sy = -Math.cos(A) * L; b.cyl(x + sx / 2, 2.5 + sy / 2, 0, 0.05, L, 0.05, '#6b6f7a', { rz: A }); b.box(x + sx, 2.5 + sy - 0.05, 0, 0.7, 0.08, 0.34, i ? '#e8453c' : '#2f6bd9', { rz: A }); } },
  slide: (b, o) => { const c = o.c || '#f2b632'; b.box(-1.1, 1.0, 0, 0.9, 2.0, 0.9, c, { shadow: true }); b.box(-1.1, 2.05, 0, 1.0, 0.08, 1.0, sh(c, 0.85)); b.box(0.4, 1.12, 0, 3.3, 0.1, 0.75, o.c2 || '#3d9be0', { rz: -0.52, shadow: true }); for (const s of [-1, 1]) b.box(0.4, 1.2, s * 0.4, 3.3, 0.16, 0.05, sh(o.c2 || '#3d9be0', 0.8), { rz: -0.52 }); for (let i = 0; i < 5; i++) b.box(-1.62, 0.25 + i * 0.4, 0.2, 0.05, 0.05, 0.5, '#6b6f7a'); b.box(-1.62, 0.9, 0.0, 0.05, 1.8, 0.05, '#6b6f7a'); },
  haystack: (b, o) => { const c = o.c || '#d9b44a'; b.cyl(0, 0.55, 0, 2.2, 1.1, 2.2, c, { shadow: true }); b.cone(0, 1.65, 0, 2.2, 1.3, 2.2, sh(c, 1.05)); for (const [x, y, z] of [[0.7, 0.5, 1.0], [-0.6, 0.9, 1.0], [0.1, 1.5, 0.8]]) b.box(x, y, z, 0.7, 0.04, 0.04, sh(c, 0.8), { rz: 0.3 }); },
  well: (b, o) => { const c = o.c || '#8e9099'; b.cyl(0, 0.5, 0, 1.7, 1.0, 1.7, c, { shadow: true }); b.cyl(0, 1.01, 0, 1.3, 0.04, 1.3, '#1b2a3a'); for (const s of [-1, 1]) b.box(s * 0.78, 1.7, 0, 0.12, 1.5, 0.12, '#6b4a2c'); b.box(0, 2.35, 0, 0.1, 0.1, 1.0, '#6b4a2c', { rz: 0 }); b.prism(0, 2.65, 0, 2.2, 0.8, 1.7, o.c2 || '#8a4a2f'); b.cyl(0, 1.75, 0, 0.35, 0.3, 0.35, '#7a5230'); },
  scarecrow: (b, o) => { b.box(0, 1.2, 0, 0.12, 2.4, 0.12, '#6b4a2c', { shadow: true }); b.box(0, 1.85, 0, 1.9, 0.12, 0.12, '#6b4a2c'); b.box(0, 1.55, 0, 0.7, 0.85, 0.3, o.c || '#c0503a'); b.box(0, 0.95, 0, 0.55, 0.5, 0.26, '#3b5bd0'); b.sph(0, 2.35, 0, 0.5, 0.5, 0.5, '#e0b878'); b.cyl(0, 2.62, 0, 0.8, 0.08, 0.8, o.c2 || '#5a4030'); b.cyl(0, 2.78, 0, 0.45, 0.3, 0.45, o.c2 || '#5a4030'); for (const s of [-1, 1]) b.box(s * 1.0, 1.8, 0, 0.25, 0.3, 0.1, '#d9b44a'); },
  pool: (b, o) => { b.box(0, 0.05, 0, 8.0, 0.1, 5.0, '#d9d4c8'); b.box(0, 0.11, 0, 7.0, 0.04, 4.0, o.c || '#3fb6e8', { em: 0.25 }); for (let i = 0; i < 4; i++) { const x = ((T(o) * 0.35 + i * 1.8 + PH(o)) % 7) - 3.5; b.box(x, 0.14, -1.2 + i * 0.8, 1.2, 0.02, 0.05, '#ffffff', { alpha: 0.5 }); } for (const s of [-1, 1]) { b.cyl(3.7, 0.5, s * 0.5, 0.07, 1.0, 0.07, '#d8d8e0'); } b.box(3.7, 0.95, 0, 0.07, 0.07, 1.0, '#d8d8e0'); },
  chest: (b, o) => { const c = o.c || '#8a5a2c', g = o.c2 || '#e6b422'; b.box(0, 0.4, 0, 1.4, 0.8, 0.85, c, { shadow: true }); b.cyl(0, 0.82, 0, 0.85, 1.4, 0.85, c, { rz: H }); for (const x of [-0.5, 0.5]) { b.box(x, 0.45, 0, 0.12, 0.85, 0.9, g); b.cyl(x, 0.82, 0, 0.9, 0.12, 0.9, g, { rz: H }); } b.box(0, 0.7, 0.45, 0.2, 0.22, 0.05, g); b.sph(0.35, 0.86, 0.1, 0.3, 0.14, 0.3, g, { em: 0.7 }); },
  portal: (b, o) => { const c = o.c || '#7a5cff', pulse = 0.5 + 0.25 * Math.sin(T(o) * 3 + PH(o)); for (let i = 0; i < 16; i++) { const a = i * TAU / 16; b.box(Math.sin(a) * 1.7, 1.95 + Math.cos(a) * 1.7, 0, 0.45, 0.45, 0.3, i % 2 ? c : sh(c, 1.25), { rz: -a, em: 0.9 }); } b.add('cyl12', 0, 1.95, 0, 3.1, 0.06, 3.1, o.c2 || '#c8b6ff', { rx: H, alpha: pulse, em: 1 }); b.add('cyl12', 0, 1.95, 0.05, 2.0, 0.06, 2.0, '#ffffff', { rx: H, alpha: pulse * 0.6, em: 1 }); b.box(0, 0.1, 0, 2.0, 0.2, 1.0, '#3b3d46'); },
  robot: (b, o) => { const c = o.c || '#9aa3b2', e = o.c2 || '#46e0ff'; b.box(0, 1.2, 0, 0.9, 1.0, 0.6, c, { shadow: true }); b.box(0, 2.0, 0, 0.7, 0.55, 0.55, sh(c, 1.08)); for (const s of [-1, 1]) { b.box(s * 0.16, 2.02, 0.28, 0.14, 0.14, 0.04, e, { em: 1 }); b.box(s * 0.62, 1.2, 0, 0.22, 0.9, 0.22, sh(c, 0.85)); b.box(s * 0.25, 0.4, 0, 0.28, 0.8, 0.3, sh(c, 0.8)); b.box(s * 0.25, 0.04, 0.08, 0.34, 0.08, 0.46, '#2a2d36'); } b.cyl(0, 2.45, 0, 0.05, 0.35, 0.05, '#2a2d36'); b.sph(0, 2.66, 0, 0.14, 0.14, 0.14, '#e8453c', { em: 1 }); b.box(0, 1.3, 0.31, 0.4, 0.3, 0.03, e, { em: 0.8 }); },
  hologram: (b, o) => { const c = o.c || '#46e0ff', t = T(o), bob = Math.sin(t * 1.8 + PH(o)) * 0.12; b.cyl(0, 0.1, 0, 1.3, 0.2, 1.3, '#2a2d36'); b.cyl(0, 0.22, 0, 0.9, 0.04, 0.9, c, { em: 1 }); b.cone(0, 1.3, 0, 1.0, 2.1, 1.0, c, { alpha: 0.2, em: 1, rx: Math.PI }); b.box(0, 1.55 + bob, 0, 0.7, 0.7, 0.7, c, { ry: t * 1.3, rx: 0.4, alpha: 0.55, em: 1 }); b.box(0, 1.55 + bob, 0, 0.4, 0.4, 0.4, '#ffffff', { ry: -t * 1.7, rz: 0.6, alpha: 0.5, em: 1 }); },
  server: (b, o) => { const t = T(o); b.box(0, 1.1, 0, 1.0, 2.2, 0.8, '#2a2d36', { shadow: true }); for (let i = 0; i < 8; i++) { const y = 0.3 + i * 0.24; b.box(0, y, 0.41, 0.86, 0.18, 0.03, '#3b4150'); for (let j = 0; j < 3; j++) { const on = Math.sin(t * (3 + j * 2) + i * 1.7 + j + PH(o)) > -0.2; b.box(-0.3 + j * 0.1, y, 0.43, 0.05, 0.05, 0.02, on ? (j === 2 ? '#e8453c' : o.c || '#46e08a') : '#1b1b22', { em: on ? 1 : 0 }); } b.box(0.2, y, 0.43, 0.4, 0.04, 0.02, '#16171d'); } },
  icecream: (b, o) => { const c = o.c || '#f7c6d9', c2 = o.c2 || '#ffffff'; b.box(0, 0.95, 0, 2.0, 1.0, 1.2, c, { shadow: true }); b.box(0, 1.5, 0.0, 2.1, 0.1, 1.3, c2); for (const s of [-1, 1]) b.cyl(s * 0.8, 0.4, 0.62, 0.7, 0.14, 0.7, '#2a2d36', { rz: H }); b.cyl(0, 2.2, 0, 0.07, 1.6, 0.07, '#f4f4f4'); b.cone(0, 3.0, 0, 2.6, 0.5, 2.6, c2); b.cone(0, 3.02, 0, 1.4, 0.52, 1.4, o.c3 || '#e8453c'); b.cone(0.5, 1.9, 0.62, 0.3, 0.5, 0.3, '#d9a95a', { rx: Math.PI }); b.sph(0.5, 2.25, 0.62, 0.34, 0.3, 0.34, '#f7a8c8'); b.box(-0.4, 1.0, 0.62, 0.8, 0.5, 0.03, '#fff6d0'); },
  signpost: (b, o) => { b.cyl(0, 1.5, 0, 0.14, 3.0, 0.14, '#6b4a2c', { shadow: true }); for (const [y, ry, c, w] of [[2.7, 0.15, o.c || '#c9a064', 1.7], [2.2, -0.2, o.c2 || '#d9b87a', 1.5], [1.7, 0.1, '#b8905a', 1.6]]) { b.box(0.15, y, 0, w, 0.36, 0.08, c, { ry }); b.prism(0.15 + w / 2 + 0.1, y, 0, 0.3, 0.36, 0.08, c, { ry, rz: -H }); } },
  arcade: (b, o) => { const c = o.c || '#3d2b8f', f = 0.8 + 0.2 * Math.sin(T(o) * 13 + PH(o)) * Math.sin(T(o) * 5.1), sc = ['#46e0ff', '#ff4fd8', '#9dffb0', '#ffd23f'][Math.floor(T(o) * 0.9 + PH(o)) % 4]; b.box(0, 1.0, -0.05, 0.95, 2.0, 0.9, c, { shadow: true }); b.box(0, 1.6, 0.46, 0.7, 0.55, 0.04, '#0b0b14'); b.box(0, 1.6, 0.49, 0.62, 0.47, 0.03, sc, { em: f }); b.box(0, 1.15, 0.5, 0.95, 0.12, 0.5, sh(c, 0.8)); b.cyl(-0.2, 1.3, 0.62, 0.05, 0.22, 0.05, '#e8453c'); b.sph(-0.2, 1.43, 0.62, 0.14, 0.14, 0.14, '#e8453c'); for (const [i, x] of [0.05, 0.22, 0.38].entries()) b.cyl(x, 1.23, 0.66, 0.1, 0.04, 0.1, ['#ffd23f', '#2f9e6e', '#e86fa4'][i]); b.box(0, 2.05, 0.2, 0.95, 0.3, 0.6, sh(c, 1.25), { em: 0.7 }); },
});
