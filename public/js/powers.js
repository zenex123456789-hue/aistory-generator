// SUPERPOWERS: 30 original powers that can be put on ANY character in ANY place, in the 2D and the 3D picture alike.
// A power is one shared description, like a character's design parts: a list of glowing pieces fixed to the hands, head, torso, hips or the
// ground, plus a few "body tweaks" (hover, grow, shrink, see-through, recolour, afterimages).  Everything is a pure function of the time `t`
// (seconds into the scene), so scrubbing, pausing and video export all look the same.
//
// Piece format = the character-design part format (see design.js) with two extras:
//   a: opacity 0..1      on: also 'root' = the spot on the ground under the feet (flat shapes 'flat' and 'fring' lie on the ground, 'ring' faces the camera)
// Hand space: origin at the fist, +y runs up the arm, -y is "beyond the fist" (so a held ball sits at about y -0.2), +z comes toward the camera.
// Torso space: origin at the middle of the chest (feet at y -1.2, top of the head at y +1.05).  Head space: origin at the middle of the head.

const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const fr = (x) => x - Math.floor(x);
const sm = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const hh = (i, s = 0) => fr(Math.sin(i * 12.9898 + s * 78.233 + 1.2345) * 43758.5453);
const mixp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * k];

/** one piece */
const q = (on, shape, size, pos, color, o = {}) => ({ on, shape, size, pos, rot: o.r || [0, 0, 0], color, glow: !!o.g, a: o.a === undefined ? 1 : o.a });
/** a thin straight bar from point a to point b (in the x-y plane) */
const seg = (on, a, b, w, color, o = {}) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 0.001;
  return q(on, 'box', [w, len, o.d || 0.05], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, o.z === undefined ? 0.1 : o.z], color, { ...o, r: [0, 0, Math.atan2(-dx, dy)] });
};
/** a jagged bolt from a to b that re-rolls `rate` times a second */
const bolt = (on, a, b, t, id, w, color, o = {}) => {
  const rate = o.rate || 14, f = Math.floor(t * rate), n = o.n || 5, j = o.j || 0.2, pts = [a];
  for (let i = 1; i < n; i++) { const p = mixp(a, b, i / n); pts.push([p[0] + (hh(f * 3 + id, i) - 0.5) * 2 * j, p[1] + (hh(f * 3 + id, i + 9) - 0.5) * 2 * j, o.z === undefined ? 0.1 : o.z]); }
  pts.push(b);
  const out = [];
  for (let i = 1; i < pts.length; i++) out.push(seg(on, pts[i - 1], pts[i], w, color, { g: true, a: o.a, z: o.z }));
  return out;
};
const spin = (t, sp, i, n) => t * sp + (i * TAU) / n;           // angle of the i-th of n things going round
const flat = (r, a = 1) => [r, 0.03, r];
const ball = (r) => [r, r, r];

// ------------------------------------------------------------------------------------------------------------------ the powers
const POW = {
  fire: {
    name: 'Fire', note: 'flames in both hands, a crown of fire and embers rising off the body',
    parts(t, k) {
      const o = [];
      for (const [on, sg] of [['handL', -1], ['handR', 1]]) {
        const p = (0.3 + 0.07 * sin(t * 9 + sg)) * k + 0.04;
        o.push(q(on, 'sph', ball(p), [0, -0.16, 0.05], '#ff5a14', { g: 1, a: 0.9 }), q(on, 'sph', ball(p * 0.6), [0, -0.16, 0.08], '#ffd23f', { g: 1 }));
        for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1 + sg; o.push(q(on, 'cone', [0.14, (0.34 + 0.12 * sin(t * 11 + i * 2)) * k + 0.03, 0.14], [cos(a) * 0.1, 0.12 + 0.1 * abs(sin(t * 7 + i)), sin(a) * 0.1], i % 2 ? '#ff9a2a' : '#ff5a14', { g: 1, a: 0.85 })); }
      }
      for (let i = 0; i < 9; i++) {                       // embers rising round the body
        const f = fr(t * (0.5 + hh(i) * 0.5) + hh(i, 3)), ang = spin(t, 0.8, i, 9);
        o.push(q('torso', 'sph', ball((0.12 - 0.09 * f) * k + 0.01), [cos(ang) * (0.62 + 0.1 * hh(i, 5)), -0.6 + f * 1.9, sin(ang) * 0.4], i % 2 ? '#ffb02e' : '#ff5a14', { g: 1, a: 1 - f }));
      }
      for (let i = 0; i < 6; i++) { const a = spin(t, 1.6, i, 6); o.push(q('torso', 'cone', [0.28, (0.85 + 0.3 * sin(t * 9 + i * 1.7)) * k + 0.03, 0.28], [cos(a) * 0.72, -0.1 + 0.1 * sin(t * 6 + i), sin(a) * 0.5], i % 2 ? '#ff7a1a' : '#ffb02e', { g: 1, a: 0.7 })); }
      for (let i = 0; i < 5; i++) o.push(q('head', 'cone', [0.2, (0.5 + 0.22 * sin(t * 10 + i * 1.9)) * k + 0.03, 0.2], [(i - 2) * 0.15, 0.5 + 0.06 * abs(sin(t * 8 + i)), 0], i % 2 ? '#ffd23f' : '#ff7a1a', { g: 1, a: 0.9 }));
      o.push(q('root', 'flat', flat(2.0 * k + 0.1), [0, 0, 0], '#ff4a10', { g: 1, a: 0.32 + 0.1 * sin(t * 8) }));
      for (let i = 0; i < 7; i++) { const a = spin(t, 0.5, i, 7), r = 0.95 + 0.1 * sin(t * 3 + i); o.push(q('root', 'cone', [0.28, (0.5 + 0.25 * sin(t * 8 + i * 2)) * k + 0.03, 0.28], [cos(a) * r, 0.25, sin(a) * r], i % 2 ? '#ff9a2a' : '#ff5a14', { g: 1, a: 0.8 })); }
      return o;
    },
  },

  ice: {
    name: 'Ice', note: 'frost crystals, orbiting ice shards, a frozen floor and falling snow',
    parts(t, k) {
      const o = [];
      for (const [on, sg] of [['handL', -1], ['handR', 1]]) {
        o.push(q(on, 'sph', ball(0.26 * k + 0.03), [0, -0.14, 0.05], '#bff0ff', { g: 1, a: 0.7 }));
        for (let i = -1; i <= 1; i++) o.push(q(on, 'prism', [0.13, (0.5 + 0.08 * sin(t * 4 + i)) * k + 0.03, 0.13], [i * 0.1, 0.1, 0.06], i === 0 ? '#e8fbff' : '#7fd6ff', { r: [0, 0, i * 0.5 * sg], g: 1, a: 0.88 }));
      }
      for (let i = 0; i < 7; i++) {
        const ang = spin(t, 0.9, i, 7), y = -0.45 + 0.9 * hh(i, 2) + 0.07 * sin(t * 2 + i);
        o.push(q('torso', 'prism', [0.17, (0.46 + 0.1 * hh(i)) * k + 0.03, 0.17], [cos(ang) * 0.82, y, sin(ang) * 0.6], i % 2 ? '#cfefff' : '#6cc8ff', { r: [0.3 * sin(t + i), -ang, 0.7 + i], a: 0.88, g: i % 2 === 0 }));
      }
      for (let i = 0; i < 3; i++) o.push(q('head', 'prism', [0.15, (0.4 + 0.1 * i % 2) * k + 0.03, 0.15], [(i - 1) * 0.2, 0.5, 0], '#d8f6ff', { r: [0, 0, (i - 1) * 0.35], g: 1, a: 0.9 }));
      o.push(q('root', 'flat', flat(2.2 * k + 0.1), [0, 0, 0], '#d6f3ff', { a: 0.5 }), q('root', 'fring', flat(2.2 * k + 0.1), [0, 0.02, 0], '#ffffff', { g: 1, a: 0.6 }));
      for (let i = 0; i < 8; i++) { const a = spin(0, 0, i, 8) + 0.2, r = 1.0 + 0.3 * hh(i), grow = sm(0, 0.8, t - i * 0.06); o.push(q('root', 'prism', [0.2, (0.45 + 0.5 * hh(i, 4)) * grow * k + 0.02, 0.2], [cos(a) * r, 0.2 * grow, sin(a) * r], i % 2 ? '#bfeaff' : '#7fd0ff', { a: 0.9, g: i % 3 === 0 })); }
      for (let i = 0; i < 10; i++) { const f = fr(t * 0.35 + hh(i)), ang = hh(i, 1) * TAU; o.push(q('torso', 'sph', ball(0.05), [cos(ang) * (0.5 + 0.7 * hh(i, 2)), 1.0 - f * 2.4, sin(ang) * 0.5], '#ffffff', { g: 1, a: 0.9 })); }
      return o;
    },
  },

  lightning: {
    name: 'Lightning', note: 'electric arcs crawling over the body, a spark in each hand, hair standing up',
    parts(t, k) {
      const o = [], f = Math.floor(t * 14);
      for (let i = 0; i < 5; i++) {
        if (hh(f, i) < 0.22) continue;
        const a0 = hh(f + i, 7) * TAU, a1 = a0 + (hh(f, i + 4) - 0.5) * 2.4;
        o.push(...bolt('torso', [cos(a0) * 0.35, -0.5 + hh(f, i + 2) * 1.3, 0.1], [cos(a1) * (0.8 + 0.35 * k), -0.9 + hh(f, i + 3) * 2.0, sin(a1) * 0.4 + 0.15], t, i * 5, 0.05, i % 2 ? '#fff35c' : '#bff4ff', { z: 0.3 }));
      }
      for (const [on, sg] of [['handL', -1], ['handR', 1]]) {
        o.push(q(on, 'sph', ball(0.2 * k + 0.03), [0, -0.12, 0.06], '#fff35c', { g: 1, a: 0.85 }), q(on, 'sph', ball(0.1 * k + 0.02), [0, -0.12, 0.08], '#ffffff', { g: 1 }));
        if (hh(f, 11 + sg) > 0.3) o.push(...bolt(on, [0, -0.12, 0], [sg * 0.55, -0.3 + hh(f, 12) * 0.7, 0.2], t, 40 + sg, 0.04, '#fff9a8', { n: 3, j: 0.1, z: 0.2 }));
      }
      for (let i = 0; i < 4; i++) o.push(q('head', 'box', [0.04, (0.35 + 0.2 * hh(f, i)) * k + 0.02, 0.04], [(i - 1.5) * 0.16, 0.45, 0], '#fff35c', { r: [0, 0, (i - 1.5) * 0.3 + (hh(f, i + 20) - 0.5) * 0.4], g: 1 }));
      o.push(q('root', 'fring', flat((1.3 + 0.3 * sin(t * 12)) * k + 0.1), [0, 0.02, 0], '#fff35c', { g: 1, a: 0.7 }));
      for (let i = 0; i < 3; i++) if (hh(f, 30 + i) > 0.35) { const a = hh(f, 31 + i) * TAU; o.push(q('root', 'flat', [1.1, 0.03, 0.05], [cos(a) * 0.8, 0.02, sin(a) * 0.8], '#fff35c', { r: [0, -a, 0], g: 1, a: 0.9 })); }
      return o;
    },
    mod(t, k) { return { dx: (hh(Math.floor(t * 24)) - 0.5) * 0.03 * k }; },
  },

  telekinesis: {
    name: 'Telekinesis', note: 'glowing eyes and hands, rubble and objects floating around in orbit',
    parts(t, k) {
      const o = [], pink = '#e86bff';
      for (const on of ['handL', 'handR']) {
        o.push(q(on, 'sph', ball(0.26 * k + 0.03), [0, -0.14, 0.05], pink, { g: 1, a: 0.75 }), q(on, 'ring', ball(0.55 * (0.6 + 0.4 * fr(t * 1.3)) * k + 0.05), [0, -0.14, 0.1], '#f2b5ff', { g: 1, a: 1 - fr(t * 1.3) }));
      }
      for (const sx of [-1, 1]) o.push(q('head', 'sph', [0.1, 0.07, 0.05], [sx * 0.17, 0.12, 0.33], '#ffb5ff', { g: 1 }));
      const junk = ['#8a8f9c', '#c0392b', '#f4d35e', '#6e7482', '#3d8f6a', '#b98250'];
      for (let i = 0; i < 8; i++) {
        const ang = spin(t, 0.55 + 0.12 * hh(i), i, 8), r = 0.95 + 0.25 * hh(i, 2), y = -0.5 + 1.5 * hh(i, 3) + 0.12 * sin(t * 1.7 + i);
        o.push(q('torso', i % 3 === 0 ? 'sph' : 'box', ball(0.2 + 0.18 * hh(i, 4)), [cos(ang) * r, y, sin(ang) * r * 0.7], junk[i % 6], { r: [t + i, t * 0.7, t * 0.5 + i], a: 1 }));
      }
      o.push(q('torso', 'fring', flat(1.9 * k + 0.1), [0, -0.1, 0], pink, { r: [0.5, 0, t * 0.8], g: 1, a: 0.55 }), q('torso', 'fring', flat(1.5 * k + 0.1), [0, 0.1, 0], '#a97bff', { r: [-0.4, 0, -t * 0.6], g: 1, a: 0.5 }));
      o.push(q('root', 'flat', flat(1.8 * k + 0.1), [0, 0, 0], pink, { g: 1, a: 0.22 }));
      return o;
    },
  },

  blast: {
    name: 'Energy blast', note: 'both hands push forward: an energy ball charges, then fires a beam',
    parts(t, k) {
      const o = [], T = 2.6, c = fr(t / T) * T, charge = sm(0, 1.5, c), fire = c > 1.6 && c < 2.4 ? sin(Math.PI * (c - 1.6) / 0.8) : 0;
      const r = (0.12 + 0.4 * charge) * k + 0.03;
      for (const on of ['handL', 'handR']) {
        o.push(q(on, 'sph', ball(r * 0.9), [0, -0.3, 0.03], '#6fd3ff', { g: 1, a: 0.8 }), q(on, 'sph', ball(r * 0.5), [0, -0.3, 0.05], '#ffffff', { g: 1 }));
        if (fire > 0.02) o.push(q(on, 'cyl', [0.3 * fire + 0.05, 5.5, 0.3 * fire + 0.05], [0, -3.1, 0], '#9be4ff', { g: 1, a: 0.75 }), q(on, 'cyl', [0.14 * fire + 0.02, 5.5, 0.14 * fire + 0.02], [0, -3.1, 0], '#ffffff', { g: 1, a: 0.95 }));
        for (let i = 0; i < 3; i++) { const a = spin(t, -4, i, 3), rr = (0.5 - 0.3 * charge) + 0.1; o.push(q(on, 'sph', ball(0.05), [cos(a) * rr, -0.3 + sin(a) * rr * 0.6, 0.1], '#bff4ff', { g: 1, a: 0.9 })); }
      }
      o.push(q('torso', 'sph', [1.5 + charge * 0.4, 2.2, 1.0 + charge * 0.3], [0, 0, 0], '#6fd3ff', { g: 1, a: 0.13 + 0.1 * charge }));
      const ring = fr(t / 1.1);
      o.push(q('root', 'fring', flat((1.8 - 1.4 * ring) * k + 0.1), [0, 0.02, 0], '#9be4ff', { g: 1, a: 0.8 * ring }), q('root', 'flat', flat(1.8 * k + 0.1), [0, 0, 0], '#6fd3ff', { g: 1, a: 0.2 + 0.15 * charge }));
      return o;
    },
    mod(t, k) { const T = 2.6, c = fr(t / T) * T, fire = c > 1.6 && c < 2.4 ? 1 : 0; return { lean: -0.06 * fire, pose: (P) => { const r = 1.5 * k; P.aR.sw = r; P.aL.sw = r; P.aR.sp = 0.1; P.aL.sp = 0.1; P.hy *= 0.3; }, calm: true }; },
  },

  flight: {
    name: 'Flight', note: 'hovers above the ground, tilts forward like a superhero in flight; streaks of air',
    parts(t, k) {
      const o = [];
      for (let i = 0; i < 8; i++) {
        const f = fr(t * 1.6 + hh(i)), a = hh(i, 2) * TAU, r = 0.35 + 0.35 * hh(i, 3);
        o.push(q('hips', 'box', [0.03, 0.9 + 0.5 * hh(i, 4), 0.03], [cos(a) * r, -0.7 - f * 1.5, sin(a) * r * 0.5], '#ffffff', { a: 0.6 * (1 - f) }));
      }
      o.push(q('hips', 'cone', [0.55, 1.5 * k + 0.1, 0.4], [0, -1.1, -0.1], '#bff0ff', { r: [0, 0, Math.PI], g: 1, a: 0.28 }));
      for (const on of ['handL', 'handR']) o.push(q(on, 'sph', ball(0.2 * k + 0.02), [0, -0.1, 0.05], '#bff0ff', { g: 1, a: 0.6 }));
      for (let i = 0; i < 3; i++) { const f = fr(t * 0.8 + i / 3); o.push(q('root', 'fring', flat((0.5 + 1.8 * f) * k + 0.05), [0, 0.02, 0], '#ffffff', { a: 0.4 * (1 - f) })); }
      o.push(q('root', 'flat', flat(1.0 * k + 0.05), [0, 0, 0], '#000000', { a: 0.22 }));
      return o;
    },
    mod(t, k) { return { lift: (1.15 + 0.12 * sin(t * 2)) * k, pose: (P) => { P.pitch = 0.7 * k; P.aR.sw = 3.05 * k; P.aR.sp = 0.05; P.aL.sw = 0.5 * k; P.aL.sp = 0.15; P.lL.sw = -0.55 * k; P.lR.sw = -0.2 * k; P.hx = -0.3 * k; }, calm: true }; },
  },

  speed: {
    name: 'Super speed', note: 'a blur of afterimages and speed streaks, legs pumping at an impossible pace',
    parts(t, k) {
      const o = [];
      for (let i = 0; i < 9; i++) { const f = fr(t * 2.2 + hh(i)), y = -1.0 + 2.2 * hh(i, 3); o.push(q('torso', 'box', [0.03, 0.03, 1.8 + hh(i, 5)], [(hh(i, 6) - 0.5) * 1.4, y, -1.0 - f * 2.0], i % 2 ? '#ffffff' : '#ffe36b', { a: 0.7 * (1 - f) * k, g: 1 })); }
      for (let i = 0; i < 3; i++) o.push(q('root', 'fring', flat((0.6 + 1.5 * fr(t * 1.5 + i / 3)) * k + 0.05), [0, 0.02, 0], '#ffe36b', { a: 0.5 * (1 - fr(t * 1.5 + i / 3)) }));
      return o;
    },
    mod(t, k) {
      return { copies: [1, 2, 3].map((i) => ({ dz: -0.6 * i * k, dx: (i % 2 ? 0.32 : -0.32) * i * k, trail: true, a: 0.34 / i, dt: -0.07 * i, tint: i % 2 ? '#7fe3ff' : '#ffe36b' })), pose: (P, tt) => { const w = tt * 17; P.lL.sw = sin(w) * 1.25; P.lR.sw = -sin(w) * 1.25; P.aL.sw = -sin(w) * 1.1; P.aR.sw = sin(w) * 1.1; P.lean = 0.35; P.y = abs(sin(w)) * 0.12; }, calm: true };
    },
  },

  invisible: {
    name: 'Invisibility', note: 'the character fades to a shimmering outline and flickers back into view',
    parts(t, k) {
      const o = [];
      for (let i = 0; i < 6; i++) { const a = spin(t, 0.7, i, 6); o.push(q('torso', 'box', [0.025, 1.6 + 0.4 * hh(i), 0.025], [cos(a) * 0.5, -0.1, sin(a) * 0.3], '#ffffff', { a: 0.14 + 0.12 * sin(t * 3 + i) })); }
      for (let i = 0; i < 9; i++) { const f = fr(t * 0.6 + hh(i)), a = hh(i, 1) * TAU; o.push(q('torso', 'sph', ball(0.05 + 0.04 * hh(i, 2)), [cos(a) * 0.6, -0.9 + f * 2.0, sin(a) * 0.35], '#d8f0ff', { g: 1, a: 0.8 * sin(Math.PI * f) })); }
      o.push(q('root', 'fring', flat(1.2 + 0.2 * sin(t * 2)), [0, 0.02, 0], '#d8f0ff', { a: 0.3 }));
      return o;
    },
    mod(t) { return { alpha: 0.07 + 0.15 * (0.5 + 0.5 * sin(t * 1.6)) + 0.03 * sin(t * 11), shimmer: true }; },
  },

  strength: {
    name: 'Super strength', note: 'a bigger, heavier body with glowing fists, cracked ground and flying rubble',
    parts(t, k) {
      const o = [], wave = fr(t / 1.7);
      for (const on of ['handL', 'handR']) {
        o.push(q(on, 'sph', ball(0.4 * k + 0.05), [0, -0.1, 0.05], '#ff9a3a', { g: 1, a: 0.5 }));
        o.push(q(on, 'box', [0.04, 0.5 * k + 0.02, 0.04], [0.1, 0.15, 0.2], '#ff6a1a', { g: 1, r: [0, 0, 0.3] }), q(on, 'box', [0.04, 0.4 * k + 0.02, 0.04], [-0.1, 0.1, 0.2], '#ff6a1a', { g: 1, r: [0, 0, -0.3] }));
      }
      for (let i = 0; i < 4; i++) o.push(seg('torso', [(i - 1.5) * 0.18, 0.3], [(i - 1.5) * 0.22, -0.1 - 0.1 * hh(i)], 0.03, '#ff6a1a', { g: 1, z: 0.23, a: 0.5 + 0.4 * sin(t * 4 + i) }));
      o.push(q('root', 'fring', flat((0.5 + 2.2 * wave) * k + 0.05), [0, 0.02, 0], '#d9c7a0', { a: 0.7 * (1 - wave) }), q('root', 'flat', flat(1.5 * k + 0.05), [0, 0, 0], '#5a4636', { a: 0.5 }));
      for (let i = 0; i < 6; i++) { const a = hh(i) * TAU; o.push(q('root', 'flat', [1.0 + 0.5 * hh(i, 2), 0.03, 0.06], [cos(a) * 0.9, 0.02, sin(a) * 0.9], '#2a2018', { r: [0, -a, 0], a: 0.8 })); }
      for (let i = 0; i < 6; i++) { const f = fr(t * 0.9 + hh(i)), a = hh(i, 1) * TAU, r = 0.7 + 0.6 * hh(i, 2); o.push(q('root', 'box', ball(0.1 + 0.1 * hh(i, 3)), [cos(a) * r, sin(Math.PI * f) * 1.0 * hh(i, 4) + 0.1, sin(a) * r], '#8a7a66', { r: [t * 3 + i, t * 2, 0] })); }
      return o;
    },
    mod(t, k) { return { sx: 1 + 0.2 * k, sy: 1 + 0.04 * k, sz: 1 + 0.12 * k, pose: (P) => { P.aL.sp = 0.55 * k; P.aR.sp = 0.55 * k; P.aL.sw = 0.1; P.aR.sw = 0.1; P.lL.sp = 0.12 * k; P.lR.sp = 0.12 * k; }, calm: true }; },
  },

  shrink: {
    frame: 0.75,
    name: 'Shrinking', note: 'the character becomes tiny (about a third of its size) in a puff of sparkles',
    parts(t, k) {
      const o = [];
      for (let i = 0; i < 8; i++) { const a = spin(t, 2.0, i, 8), f = fr(t * 0.9 + hh(i)); o.push(q('root', 'sph', ball(0.1 + 0.04 * hh(i, 1)), [cos(a) * (0.5 + 0.5 * f), 0.2 + f * 1.2, sin(a) * (0.5 + 0.5 * f)], i % 2 ? '#c9a8ff' : '#ffffff', { g: 1, a: 1 - f })); }
      o.push(q('root', 'fring', flat(1.0 + 0.2 * sin(t * 4)), [0, 0.02, 0], '#c9a8ff', { g: 1, a: 0.8 }), q('root', 'flat', flat(1.0), [0, 0, 0], '#c9a8ff', { g: 1, a: 0.25 }));
      for (let i = 0; i < 4; i++) { const f = fr(t * 0.7 + i / 4); o.push(q('root', 'fring', flat(2.0 - 1.6 * f), [0, 0.02, 0], '#ffffff', { a: 0.5 * f })); }
      return o;
    },
    mod(t, k) { const s = 1 - 0.65 * sm(0, 0.8, t); return { sx: s, sy: s, sz: s, calm: false }; },
  },

  giant: {
    frame: 1.4,
    name: 'Giant size', note: 'the character towers at nearly double size; each step kicks up dust and rings',
    parts(t, k) {
      const o = [], w = fr(t / 1.4);
      o.push(q('root', 'fring', flat((1.2 + 3.2 * w) * k + 0.1), [0, 0.02, 0], '#e3d3b0', { a: 0.75 * (1 - w) }), q('root', 'flat', flat(3.0 * k + 0.1), [0, 0, 0], '#4a3a2c', { a: 0.4 }));
      for (let i = 0; i < 8; i++) { const a = spin(0, 0, i, 8) + 0.3, f = fr(t * 0.5 + hh(i)), r = 1.4 + 1.6 * f; o.push(q('root', 'sph', ball((0.35 + 0.5 * f) * k + 0.05), [cos(a) * r, 0.25 + 0.5 * f, sin(a) * r], '#b8a98e', { a: 0.55 * (1 - f) })); }
      return o;
    },
    mod(t, k) { const s = 1 + 0.85 * sm(0, 0.8, t); return { sx: s, sy: s, sz: s }; },
  },

  forcefield: {
    name: 'Force field', note: 'a glowing energy bubble with hexagon glints and ripples where it is hit',
    parts(t, k) {
      const o = [];
      o.push(q('torso', 'sph', [2.3 * k + 0.1, 3.3 * k + 0.1, 1.9 * k + 0.1], [0, -0.1, 0], '#5fd0ff', { g: 1, a: 0.2 + 0.05 * sin(t * 3) }));
      for (const [y, d] of [[-0.75, 2.0], [0.1, 2.3], [0.95, 1.9]]) o.push(q('torso', 'fring', flat(d * k + 0.1), [0, y, 0], '#bfefff', { g: 1, a: 0.5 }));
      for (let i = 0; i < 12; i++) {
        const th = hh(i) * Math.PI, ph = hh(i, 1) * TAU + t * 0.3, tw = 0.5 + 0.5 * sin(t * 3 + i * 1.9);
        o.push(q('torso', 'cyl', [0.2, 0.2, 0.04], [cos(ph) * sin(th) * 1.1, cos(th) * 1.5 - 0.1, sin(ph) * sin(th) * 0.9], '#bfefff', { r: [Math.PI / 2, 0, 0], g: 1, a: 0.5 * tw }));
      }
      const hit = fr(t / 1.9), hx = (hh(Math.floor(t / 1.9)) - 0.5) * 1.6, hy = (hh(Math.floor(t / 1.9), 3) - 0.5) * 1.8;
      o.push(q('torso', 'ring', ball((0.2 + 0.8 * hit) * k + 0.02), [hx, hy, 0.85], '#ffffff', { g: 1, a: 0.9 * (1 - hit) }));
      o.push(q('root', 'fring', flat(2.2 * k + 0.1), [0, 0.02, 0], '#5fd0ff', { g: 1, a: 0.7 }), q('root', 'flat', flat(2.2 * k + 0.1), [0, 0, 0], '#5fd0ff', { g: 1, a: 0.18 }));
      return o;
    },
  },

  shadow: {
    name: 'Shadow', note: 'a black silhouette with glowing eyes, writhing dark tendrils and a spreading pool of darkness',
    parts(t, k) {
      const o = [];
      for (const sx of [-1, 1]) o.push(q('head', 'sph', [0.13, 0.09, 0.05], [sx * 0.17, 0.12, 0.33], '#f2e6ff', { g: 1 }));
      for (let i = 0; i < 6; i++) {
        const base = (i - 2.5) * 0.28;
        for (let j = 0; j < 4; j++) { const w = sin(t * 2.2 + i * 1.3 + j * 0.7) * 0.2 * (j + 1); o.push(q('torso', 'sph', ball((0.22 - j * 0.04) * k + 0.02), [base + w, 0.1 - j * 0.35 + 0.1 * (j % 2), -0.35 - j * 0.12], '#1b1030', { a: 0.85 - j * 0.12 })); }
      }
      for (let i = 0; i < 8; i++) { const f = fr(t * 0.5 + hh(i)), a = hh(i, 1) * TAU; o.push(q('root', 'sph', ball(0.18 * (1 - f) + 0.03), [cos(a) * (0.5 + 0.5 * hh(i, 2)), 0.1 + f * 2.0, sin(a) * 0.5], '#2a1648', { a: 0.7 * (1 - f) })); }
      o.push(q('root', 'flat', flat((2.4 + 0.2 * sin(t * 2)) * k + 0.1), [0, 0, 0], '#120a22', { a: 0.6 }), q('root', 'fring', flat(2.4 * k + 0.1), [0, 0.02, 0], '#7a4cff', { g: 1, a: 0.4 }));
      return o;
    },
    mod() { return { recolor: { skin: '#241a38', shirt: '#150f26', pants: '#0f0a1e', hair: '#0a0714' } }; },
  },

  healing: {
    name: 'Healing light', note: 'a golden halo, rising green crosses and a glowing rune circle on the ground',
    parts(t, k) {
      const o = [];
      o.push(q('head', 'ring', ball(0.75 * k + 0.05), [0, 0.7, 0], '#ffe27a', { r: [1.2, 0, 0], g: 1, a: 0.95 }));
      o.push(q('torso', 'sph', [1.7 * k + 0.1, 2.6 * k + 0.1, 1.2 * k + 0.1], [0, 0, 0], '#c8ffd0', { g: 1, a: 0.14 }));
      for (let i = 0; i < 7; i++) {
        const f = fr(t * 0.45 + i / 7), a = hh(i) * TAU, x = cos(a) * (0.5 + 0.35 * hh(i, 2)), z = sin(a) * 0.4, y = -1.1 + f * 2.4, s = 0.28 - 0.1 * hh(i, 3), al = sin(Math.PI * f);
        o.push(q('torso', 'box', [s, s * 0.3, 0.05], [x, y, z + 0.1], i % 2 ? '#9bf5a6' : '#ffffff', { g: 1, a: al }), q('torso', 'box', [s * 0.3, s, 0.05], [x, y, z + 0.1], i % 2 ? '#9bf5a6' : '#ffffff', { g: 1, a: al }));
      }
      for (const on of ['handL', 'handR']) o.push(q(on, 'sph', ball(0.22 * k + 0.02), [0, -0.12, 0.05], '#9bf5a6', { g: 1, a: 0.8 }));
      o.push(q('root', 'fring', flat(2.0 * k + 0.1), [0, 0.02, 0], '#ffe27a', { g: 1, a: 0.85 }), q('root', 'fring', flat(1.35 * k + 0.1), [0, 0.02, 0], '#9bf5a6', { g: 1, a: 0.8 }), q('root', 'flat', flat(2.0 * k + 0.1), [0, 0, 0], '#ffe27a', { g: 1, a: 0.2 }));
      for (let i = 0; i < 6; i++) { const a = spin(t, 0.6, i, 6); o.push(q('root', 'box', [0.1, 0.03, 0.2], [cos(a) * 1.68, 0.02, sin(a) * 1.68], '#ffe27a', { r: [0, -a, 0], g: 1, a: 0.9 })); }
      return o;
    },
  },

  teleport: {
    name: 'Teleport', note: 'beams away in a pillar of light, is gone for a moment, then flashes back in',
    parts(t, k) {
      const o = [], T = 3.4, c = fr(t / T) * T, st = tpState(c);
      if (st.pillar > 0.02) o.push(q('root', 'cyl', [0.9 * st.pillar + 0.05, 7, 0.9 * st.pillar + 0.05], [0, 3.5, 0], '#d6f0ff', { g: 1, a: 0.6 * st.pillar }), q('root', 'cyl', [0.4 * st.pillar + 0.02, 7, 0.4 * st.pillar + 0.02], [0, 3.5, 0], '#ffffff', { g: 1, a: 0.9 * st.pillar }));
      for (let i = 0; i < 10; i++) { const f = fr(t * 0.8 + hh(i)), a = hh(i, 1) * TAU; o.push(q('root', 'sph', ball(0.06), [cos(a) * (0.9 - 0.6 * f), f * 2.4, sin(a) * (0.9 - 0.6 * f)], '#9fd8ff', { g: 1, a: 1 - f })); }
      o.push(q('root', 'fring', flat(1.2 + 0.8 * st.pillar), [0, 0.02, 0], '#9fd8ff', { g: 1, a: 0.8 }), q('root', 'flat', flat(1.2), [0, 0, 0], '#9fd8ff', { g: 1, a: 0.25 }));
      return o;
    },
    mod(t) { const st = tpState(fr(t / 3.4) * 3.4); return { sx: st.sx, sy: st.sy, sz: st.sx, hide: st.hide, alpha: st.alpha }; },
  },

  laser: {
    name: 'Laser eyes', note: 'red beams burst from the eyes with a hot spot where they land',
    parts(t, k) {
      const o = [], T = 2.4, c = fr(t / T) * T, b = c < 1.4 ? sin(Math.PI * c / 1.4) : 0, L = 6;
      for (const sx of [-1, 1]) {
        o.push(q('head', 'sph', [0.12 + 0.1 * b, 0.09 + 0.08 * b, 0.06], [sx * 0.17, 0.12, 0.33], '#ff3b30', { g: 1 }));
        if (b > 0.02) {
          o.push(q('head', 'box', [0.1 * b + 0.02, 0.1 * b + 0.02, L], [sx * 0.17, 0.12, 0.33 + L / 2], '#ff3b30', { g: 1, a: 0.75, r: [0, sx * 0.07, 0] }), q('head', 'box', [0.04 * b, 0.04 * b, L], [sx * 0.17, 0.12, 0.33 + L / 2], '#ffffff', { g: 1, r: [0, sx * 0.07, 0] }));
          o.push(q('head', 'sph', ball(0.35 * b), [sx * 0.17 + sx * 0.07 * L, 0.12, 0.33 + L], '#ffb02e', { g: 1, a: 0.9 }));
        }
      }
      o.push(q('torso', 'sph', ball(1.4 * k + 0.1), [0, 0.4, 0], '#ff3b30', { g: 1, a: 0.06 + 0.05 * b }));
      return o;
    },
  },

  timestop: {
    name: 'Time stop', note: 'a golden clock face with spinning hands, frozen debris hanging in the air',
    parts(t, k) {
      const o = [], gold = '#ffd86b';
      o.push(q('torso', 'ring', ball(2.0 * k + 0.1), [0, 0.1, -0.2], gold, { g: 1, a: 0.85 }), q('torso', 'ring', ball(1.7 * k + 0.1), [0, 0.1, -0.2], '#fff0b8', { a: 0.5 }));
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; o.push(seg('torso', [sin(a) * 0.82 * k, 0.1 + cos(a) * 0.82 * k], [sin(a) * 0.98 * k, 0.1 + cos(a) * 0.98 * k], i % 3 === 0 ? 0.07 : 0.035, gold, { g: 1, z: -0.2 })); }
      const m = -t * 3.2, h = -t * 0.27;
      o.push(seg('torso', [0, 0.1], [sin(m) * 0.78 * k, 0.1 + cos(m) * 0.78 * k], 0.045, '#ffffff', { g: 1, z: -0.15 }), seg('torso', [0, 0.1], [sin(h) * 0.5 * k, 0.1 + cos(h) * 0.5 * k], 0.07, gold, { g: 1, z: -0.15 }));
      for (let i = 0; i < 7; i++) o.push(q('torso', i % 2 ? 'box' : 'prism', ball(0.14 + 0.1 * hh(i)), [(hh(i, 1) - 0.5) * 2.2, -0.7 + 1.9 * hh(i, 2) + 0.02 * sin(t * 2 + i), (hh(i, 3) - 0.5) * 1.0], '#aab8c6', { r: [i, i * 1.3, i * 0.6], a: 0.9 }));
      o.push(q('torso', 'sph', [2.1, 2.9, 1.5], [0, 0, 0], '#cfe3ff', { g: 1, a: 0.1 }), q('root', 'fring', flat(1.8 * k + 0.1), [0, 0.02, 0], gold, { g: 1, a: 0.8 }));
      return o;
    },
  },

  earth: {
    name: 'Earth', note: 'rock spikes burst from the ground, boulders orbit, stone fists with glowing cracks',
    parts(t, k) {
      const o = [];
      for (let i = 0; i < 8; i++) { const a = spin(0, 0, i, 8) + 0.25, r = 1.0 + 0.5 * hh(i), g = sm(0, 0.7, t - i * 0.07); o.push(q('root', 'cone', [0.42, (0.7 + 0.8 * hh(i, 3)) * g * k + 0.02, 0.42], [cos(a) * r, (0.35 + 0.4 * hh(i, 3)) * g * k, sin(a) * r], i % 2 ? '#7d6a58' : '#5d4e41', { r: [0, 0, (hh(i, 5) - 0.5) * 0.3] })); }
      o.push(q('root', 'flat', flat(2.6 * k + 0.1), [0, 0, 0], '#4a3a2c', { a: 0.55 }));
      for (let i = 0; i < 4; i++) { const a = spin(t, 0.7, i, 4); o.push(q('torso', i % 2 ? 'sph' : 'box', ball(0.34 + 0.12 * hh(i)), [cos(a) * 1.1, -0.1 + 0.25 * sin(t * 1.6 + i * 2), sin(a) * 0.8], '#8a7a66', { r: [t + i, t * 0.6, i] })); }
      for (const on of ['handL', 'handR']) {
        o.push(q(on, 'box', [0.46 * k + 0.05, 0.46 * k + 0.05, 0.46 * k + 0.05], [0, -0.1, 0.04], '#6e6254'), q(on, 'box', [0.05, 0.4 * k, 0.05], [0.08, -0.1, 0.28], '#ff9a2a', { g: 1, r: [0, 0, 0.4] }));
      }
      for (let i = 0; i < 6; i++) { const f = fr(t * 0.6 + hh(i)), a = hh(i, 1) * TAU; o.push(q('root', 'sph', ball((0.16 + 0.3 * f) * k + 0.02), [cos(a) * (0.6 + f), 0.2 + f * 0.6, sin(a) * (0.6 + f)], '#a8977f', { a: 0.5 * (1 - f) })); }
      return o;
    },
  },

  water: {
    name: 'Water', note: 'orbs and a spiral ribbon of water around the body, a puddle and ripples underfoot',
    parts(t, k) {
      const o = [];
      for (let i = 0; i < 14; i++) { const a = t * 2.6 + i * 0.55, y = -0.75 + i * 0.13, r = (0.75 + 0.1 * sin(t * 2 + i)) * k + 0.1; o.push(q('torso', 'sph', ball(0.2 - i * 0.006), [cos(a) * r, y, sin(a) * r * 0.75], i % 3 ? '#3fa9ff' : '#8fd4ff', { g: i % 3 === 0, a: 0.78 })); }
      for (let i = 0; i < 3; i++) { const a = spin(t, -1.1, i, 3); o.push(q('torso', 'sph', ball(0.3 + 0.04 * sin(t * 3 + i)), [cos(a) * 1.1, 0.3 + 0.2 * sin(t * 1.8 + i), sin(a) * 0.85], '#4db3ff', { a: 0.7 })); }
      for (const on of ['handL', 'handR']) o.push(q(on, 'sph', ball(0.34 * k + 0.04), [0, -0.14, 0.05], '#4db3ff', { a: 0.75, g: 1 }), q(on, 'sph', ball(0.12 * k + 0.02), [0.06, -0.08, 0.2], '#e8f8ff', { g: 1, a: 0.9 }));
      o.push(q('root', 'flat', flat(2.2 * k + 0.1), [0, 0, 0], '#3fa9ff', { a: 0.5 }));
      for (let i = 0; i < 3; i++) { const f = fr(t * 0.7 + i / 3); o.push(q('root', 'fring', flat((0.5 + 2.0 * f) * k + 0.05), [0, 0.02, 0], '#ffffff', { a: 0.7 * (1 - f) })); }
      return o;
    },
  },

  wind: {
    name: 'Wind', note: 'a swirling cyclone of air streaks and leaves wraps around the character',
    parts(t, k) {
      const o = [];
      for (let i = 0; i < 16; i++) {
        const a = t * (2.6 + 0.4 * hh(i)) + i * 1.3, f = (i % 8) / 8, y = -1.0 + f * 2.1, r = (0.55 + 0.45 * f) * k + 0.05;
        o.push(q('torso', 'box', [0.035, 0.03, 0.55 + 0.3 * hh(i, 2)], [cos(a) * r, y, sin(a) * r * 0.8], '#ffffff', { r: [0, -a, 0], a: 0.7 }));
      }
      for (let i = 0; i < 6; i++) { const a = t * 3 + i * 1.1, f = fr(t * 0.35 + i / 6); o.push(q('torso', 'prism', [0.14, 0.1, 0.03], [cos(a) * (0.8 + 0.3 * f), -1.0 + f * 2.2, sin(a) * 0.7], i % 2 ? '#7cc05a' : '#b5d96a', { r: [t * 3 + i, t * 2, 0], a: 0.95 })); }
      for (let i = 0; i < 3; i++) o.push(q('root', 'fring', flat((0.9 + 0.6 * i) * k + 0.1), [0, 0.02 + i * 0.5, 0], '#e9fbff', { r: [0, t * (2 + i), 0], a: 0.5 }));
      o.push(q('root', 'cone', [1.9 * k + 0.1, 2.4 * k + 0.1, 1.9 * k + 0.1], [0, 1.2, 0], '#e9fbff', { r: [0, 0, Math.PI], a: 0.1 }));
      return o;
    },
    mod(t, k) { return { lift: 0.18 * k * (0.5 + 0.5 * sin(t * 2)) }; },
  },

  plant: {
    name: 'Plant', note: 'vines and flowers grow around the character; a flower crown, pollen in the air',
    parts(t, k) {
      const o = [];
      for (let i = 0; i < 6; i++) {
        const a = spin(0, 0, i, 6) + 0.4, grow = sm(0, 1.0, t - i * 0.1);
        for (let j = 0; j < 5; j++) { const h = (j + 1) * 0.28 * grow, sw = sin(t * 1.6 + i + j * 0.5) * 0.12 * (j + 1) * 0.3; o.push(q('root', 'cyl', [0.09 - j * 0.01, 0.34, 0.09 - j * 0.01], [cos(a) * (0.95 + sw), h - 0.1, sin(a) * (0.95 + sw)], '#3f9d4a', { r: [0, 0, sw * 1.5] })); }
        const th = 5 * 0.28 * grow;
        o.push(q('root', 'sph', ball(0.2 * grow + 0.01), [cos(a) * 0.95, th, sin(a) * 0.95], i % 2 ? '#ff7ab8' : '#ffd23f', { g: 1 }), q('root', 'prism', [0.22, 0.12, 0.03], [cos(a) * 0.95 + 0.2, th - 0.3, sin(a) * 0.95], '#58c160', { r: [0, 0, -0.6] }));
      }
      o.push(q('root', 'flat', flat(2.4 * k + 0.1), [0, 0, 0], '#3f9d4a', { a: 0.5 }));
      for (let i = 0; i < 6; i++) { const a = spin(0, 0, i, 6); o.push(q('head', 'sph', ball(0.14 * k + 0.02), [cos(a) * 0.4, 0.38, sin(a) * 0.4], i % 2 ? '#ff7ab8' : '#fff2a8'), q('head', 'prism', [0.14, 0.1, 0.02], [cos(a) * 0.4, 0.34, sin(a) * 0.4], '#58c160', { r: [0, 0, 0.5] })); }
      for (const on of ['handL', 'handR']) { o.push(q(on, 'sph', ball(0.14 * k + 0.02), [0, -0.1, 0.05], '#ffd23f', { g: 1 })); for (let i = 0; i < 5; i++) { const a = spin(t, 0.8, i, 5); o.push(q(on, 'cone', [0.1, 0.22 * k + 0.02, 0.1], [cos(a) * 0.17, -0.1 - sin(a) * 0.17, 0.05], '#ff7ab8', { r: [0, 0, a + Math.PI / 2] })); } }
      for (let i = 0; i < 9; i++) { const f = fr(t * 0.3 + hh(i)), a = hh(i, 1) * TAU; o.push(q('torso', 'sph', ball(0.05), [cos(a) * 0.9, -1.0 + f * 2.4, sin(a) * 0.6], '#fff2a8', { g: 1, a: sin(Math.PI * f) })); }
      return o;
    },
  },

  gravity: {
    name: 'Gravity', note: 'a dark core with a spinning ring, rubble spiralling in, the character floats; ground cracks',
    parts(t, k) {
      const o = [];
      o.push(q('torso', 'sph', ball(0.5 * k + 0.05), [0, 0.05, -0.1], '#12041f', { g: 0 }), q('torso', 'sph', ball(0.62 * k + 0.05), [0, 0.05, -0.1], '#a64dff', { g: 1, a: 0.3 }));
      o.push(q('torso', 'fring', flat(1.9 * k + 0.1), [0, 0.05, -0.1], '#d596ff', { r: [0.4, 0, 0.25 + 0.1 * sin(t)], g: 1, a: 0.85 }), q('torso', 'fring', flat(1.4 * k + 0.1), [0, 0.05, -0.1], '#ff9af0', { r: [0.4, 0, 0.25 + 0.1 * sin(t)], g: 1, a: 0.7 }));
      for (let i = 0; i < 9; i++) { const f = fr(t * 0.32 + i / 9), a = t * 2.4 * (1 + f) + i * 1.9, r = 1.9 * (1 - f) + 0.35; o.push(q('torso', i % 2 ? 'box' : 'sph', ball((0.2 + 0.1 * hh(i)) * (1 - 0.5 * f)), [cos(a) * r, -0.6 + 1.2 * hh(i, 2) * (1 - f) + 0.1, sin(a) * r * 0.7], '#6e6a78', { r: [t + i, t * 0.8, 0], a: 1 - 0.6 * f })); }
      const c = fr(t / 1.6);
      o.push(q('root', 'fring', flat((2.6 - 2.1 * c) * k + 0.1), [0, 0.02, 0], '#a64dff', { g: 1, a: 0.7 * c }), q('root', 'flat', flat(2.6 * k + 0.1), [0, 0, 0], '#1a0830', { a: 0.55 }));
      for (let i = 0; i < 6; i++) { const a = hh(i) * TAU; o.push(q('root', 'flat', [1.2 + 0.6 * hh(i, 2), 0.03, 0.05], [cos(a) * 1.0, 0.02, sin(a) * 1.0], '#080212', { r: [0, -a, 0], a: 0.9 })); }
      return o;
    },
    mod(t, k) { return { lift: (0.5 + 0.08 * sin(t * 1.8)) * k, roll: 0.04 * sin(t * 0.9) }; },
  },

  sonic: {
    name: 'Sonic scream', note: 'rings of sound roll out from the mouth, the ground ripples, the body trembles',
    parts(t, k) {
      const o = [];
      for (let i = 0; i < 5; i++) { const f = fr(t * 0.9 + i / 5); o.push(q('head', 'ring', ball((0.2 + 1.4 * f) * k + 0.03), [0, -0.12, 0.4 + 2.6 * f], i % 2 ? '#ff5fd2' : '#5fe3ff', { g: 1, a: 0.9 * (1 - f) })); }
      for (let i = 0; i < 3; i++) { const f = fr(t * 0.7 + i / 3); o.push(q('root', 'fring', flat((0.6 + 2.6 * f) * k + 0.05), [0, 0.02, 0], i % 2 ? '#ff5fd2' : '#5fe3ff', { g: 1, a: 0.8 * (1 - f) })); }
      o.push(q('head', 'sph', [0.2, 0.14 * (0.6 + 0.4 * abs(sin(t * 9))), 0.05], [0, -0.14, 0.33], '#1b0a1f'));
      for (let i = 0; i < 4; i++) { const f = fr(t * 1.4 + i / 4); o.push(q('torso', 'ring', ball((0.9 + 0.8 * f) * k + 0.05), [0, 0.1, 0], '#ffffff', { a: 0.3 * (1 - f) })); }
      return o;
    },
    mod(t, k) { return { dx: sin(t * 55) * 0.012 * k, pose: (P) => { P.hx = -0.15 * k; P.lean = -0.08 * k; }, calm: true }; },
  },

  cosmic: {
    name: 'Cosmic', note: 'a starry nebula aura with twinkling stars, small orbiting planets and a star above the head',
    parts(t, k) {
      const o = [];
      o.push(q('torso', 'sph', [2.2 * k + 0.1, 3.0 * k + 0.1, 1.5 * k + 0.1], [0, -0.05, 0], '#6a3dd6', { g: 1, a: 0.16 }), q('torso', 'sph', [1.5 * k + 0.1, 2.2 * k + 0.1, 1.0 * k + 0.1], [0, 0, 0], '#2f7be0', { g: 1, a: 0.12 }));
      for (let i = 0; i < 16; i++) { const th = hh(i) * Math.PI, ph = hh(i, 1) * TAU, tw = 0.4 + 0.6 * abs(sin(t * 2.2 + i * 1.7)); o.push(q('torso', 'sph', ball(0.06 * tw + 0.01), [cos(ph) * sin(th) * 1.15, cos(th) * 1.5 - 0.1, sin(ph) * sin(th) * 0.8], i % 3 ? '#ffffff' : '#ffe9a6', { g: 1, a: tw })); }
      const cols = ['#ff9a5a', '#5ac8ff', '#c9a8ff'];
      for (let i = 0; i < 3; i++) { const a = spin(t, 0.9 + 0.3 * i, i, 3); o.push(q('torso', 'sph', ball(0.2 - 0.03 * i), [cos(a) * (1.0 + 0.1 * i), -0.2 + 0.5 * i - 0.4, sin(a) * (0.8 + 0.1 * i)], cols[i], { g: 1 })); }
      o.push(q('torso', 'fring', flat(1.1 * k + 0.1), [0, -0.1, 0], '#c9a8ff', { r: [0.3, 0, t * 0.5], g: 1, a: 0.5 }));
      const sp = 0.5 + 0.5 * sin(t * 3);
      o.push(q('head', 'box', [0.06, 0.55 * k + 0.05, 0.04], [0, 0.72, 0], '#ffe9a6', { g: 1 }), q('head', 'box', [0.55 * k + 0.05, 0.06, 0.04], [0, 0.72, 0], '#ffe9a6', { g: 1 }), q('head', 'sph', ball(0.14 + 0.05 * sp), [0, 0.72, 0], '#ffffff', { g: 1 }));
      o.push(q('root', 'flat', flat(2.2 * k + 0.1), [0, 0, 0], '#3a1f7a', { g: 1, a: 0.4 }), q('root', 'fring', flat(2.2 * k + 0.1), [0, 0.02, 0], '#c9a8ff', { g: 1, a: 0.7 }));
      return o;
    },
  },

  metal: {
    name: 'Metal body', note: 'the whole body turns to polished steel; glints slide across it and sparks fly',
    parts(t, k) {
      const o = [], g = fr(t * 0.6);
      o.push(q('torso', 'box', [0.1, 1.5, 0.05], [-0.8 + g * 1.6, -0.1, 0.25], '#ffffff', { r: [0, 0, 0.5], g: 1, a: 0.85 * sin(Math.PI * g) }));
      for (const on of ['handL', 'handR']) o.push(q(on, 'sph', ball(0.1 + 0.04 * sin(t * 6)), [0.05, 0.1, 0.2], '#ffffff', { g: 1, a: 0.7 }));
      for (let i = 0; i < 6; i++) { const f = fr(t * 1.5 + hh(i)), a = hh(i, 1) * TAU; o.push(q('torso', 'sph', ball(0.04), [cos(a) * 0.5 * (1 + f), 0.4 - f * 0.7 + hh(i, 2), sin(a) * 0.4 + 0.2], '#ffe9a6', { g: 1, a: (1 - f) * (hh(Math.floor(t * 3), i) > 0.5 ? 1 : 0) })); }
      o.push(q('head', 'box', [0.05, 0.5, 0.04], [-0.3 + fr(t * 0.6 + 0.3) * 0.6, 0.0, 0.34], '#ffffff', { r: [0, 0, 0.4], g: 1, a: 0.6 }));
      o.push(q('root', 'fring', flat(1.3 * k + 0.1), [0, 0.02, 0], '#dfe6ee', { g: 1, a: 0.5 }));
      return o;
    },
    mod() { return { recolor: { skin: '#b9c2cf', shirt: '#8d98a8', pants: '#6b7585', hair: '#dfe6ee' } }; },
  },

  ghost: {
    name: 'Spirit', note: 'a pale, see-through spirit that floats and trails wisps instead of legs',
    parts(t, k) {
      const o = [];
      for (let i = 0; i < 6; i++) { const f = i / 5; o.push(q('hips', 'sph', ball(0.5 - 0.3 * f), [sin(t * 2 + i * 0.8) * 0.2 * f, -0.7 - i * 0.28, -0.05], '#bfe6ff', { a: 0.4 * (1 - f * 0.8), g: 1 })); }
      for (const sx of [-1, 1]) o.push(q('head', 'sph', [0.12, 0.1, 0.05], [sx * 0.17, 0.12, 0.33], '#9fd8ff', { g: 1 }));
      for (let i = 0; i < 8; i++) { const f = fr(t * 0.4 + hh(i)), a = hh(i, 1) * TAU; o.push(q('torso', 'sph', ball(0.06), [cos(a) * 0.8, -0.8 + f * 2.2, sin(a) * 0.5], '#e8f6ff', { g: 1, a: sin(Math.PI * f) * 0.9 })); }
      o.push(q('torso', 'sph', [1.5, 2.4, 1.0], [0, -0.05, 0], '#bfe6ff', { g: 1, a: 0.1 }));
      return o;
    },
    mod(t, k) { return { lift: (0.45 + 0.12 * sin(t * 1.7)) * k, alpha: 0.5 + 0.08 * sin(t * 2.3), recolor: { skin: '#dff1ff', shirt: '#bcd9ee', pants: '#a9c8e0', hair: '#ffffff' }, hideLegs: true }; },
  },

  clone: {
    name: 'Clones', note: 'two see-through copies stand beside the character, moving out of step with it',
    parts(t, k) {
      const o = [];
      for (const s of [-1, 1]) {
        o.push(q('root', 'fring', flat(1.1 + 0.15 * sin(t * 3 + s)), [s * 1.35 * k, 0.02, 0], '#ffe27a', { g: 1, a: 0.5 }));
        for (let i = 0; i < 4; i++) { const f = fr(t * 0.6 + i / 4 + s * 0.1); o.push(q('root', 'sph', ball(0.06), [s * 1.35 * k + (hh(i, s + 3) - 0.5) * 0.7, f * 2.0, 0], '#ffe27a', { g: 1, a: 1 - f })); }
      }
      return o;
    },
    mod(t, k) { return { copies: [{ dx: -1.35, a: 0.55, dt: 0.5, tint: '#ffe27a' }, { dx: 1.35, a: 0.55, dt: 1.1, tint: '#ffe27a' }].map((c) => ({ ...c, dx: c.dx * k })) }; },
  },

  rage: {
    name: 'Rage aura', note: 'a roaring red-white aura, hair on end, glowing eyes, steam, trembling ground',
    parts(t, k) {
      const o = [];
      for (let i = 0; i < 9; i++) { const a = spin(t, 0.6, i, 9), h = 0.9 + 0.5 * hh(i) + 0.3 * sin(t * 10 + i * 2); o.push(q('torso', 'cone', [0.34, h * k + 0.04, 0.34], [cos(a) * 0.62, -0.1 + h / 2 - 0.3, sin(a) * 0.45], i % 2 ? '#ff4a2a' : '#ffd0a0', { g: 1, a: 0.5 })); }
      for (const sx of [-1, 1]) o.push(q('head', 'sph', [0.15, 0.1, 0.05], [sx * 0.17, 0.12, 0.33], '#ffffff', { g: 1 }));
      for (let i = 0; i < 4; i++) { const f = fr(t * 0.9 + i / 4); o.push(q('head', 'sph', ball(0.14 + 0.2 * f), [(i - 1.5) * 0.1, 0.5 + f * 0.9, 0], '#d9d9d9', { a: 0.5 * (1 - f) })); }
      for (const on of ['handL', 'handR']) o.push(q(on, 'sph', ball(0.3 * k + 0.03), [0, -0.1, 0.05], '#ff4a2a', { g: 1, a: 0.55 }));
      for (let i = 0; i < 4; i++) o.push(seg('head', [(i - 1.5) * 0.12, 0.3], [(i - 1.5) * 0.12 + 0.03, 0.02], 0.025, '#8a0f0f', { z: 0.33 }));
      o.push(q('root', 'flat', flat(2.4 * k + 0.1), [0, 0, 0], '#ff4a2a', { g: 1, a: 0.3 }));
      for (let i = 0; i < 7; i++) { const a = hh(i) * TAU; o.push(q('root', 'flat', [1.1 + 0.6 * hh(i, 2), 0.03, 0.06], [cos(a) * 1.0, 0.02, sin(a) * 1.0], '#2a0a0a', { r: [0, -a, 0], a: 0.85 })); }
      return o;
    },
    mod(t, k) { return { dx: (hh(Math.floor(t * 30)) - 0.5) * 0.04 * k, sx: 1 + 0.08 * k, sy: 1 + 0.03 * k, sz: 1 + 0.06 * k, recolor: { skin: '#e8806a', hairStyle: 'spiky' }, pose: (P) => { P.aL.sp = 0.5 * k; P.aR.sp = 0.5 * k; P.lL.sp = 0.1 * k; P.lR.sp = 0.1 * k; P.hx = 0.18 * k; }, calm: true }; },
  },

  slash: {
    name: 'Blade waves', note: 'glowing crescent slashes sweep outward one after another',
    parts(t, k) {
      const o = [];
      for (let n = 0; n < 3; n++) {
        const f = fr(t * 0.9 + n / 3), s = 0.45 + 1.1 * f, a = (1 - f) * (f > 0.04 ? 1 : f / 0.04), zc = 0.6 + 3.6 * f, tilt = (n - 1) * 0.5 + 0.4;
        let prev = null;
        for (let j = 0; j <= 8; j++) {
          const ph = -0.95 + (1.9 * j) / 8, x = sin(ph) * s * 1.5, y = (1 - cos(ph)) * s * 0.55 - 0.1;
          const px = x * cos(tilt) - y * sin(tilt), py = x * sin(tilt) + y * cos(tilt), p = [px, py + 0.1, zc];
          if (prev) o.push(seg('torso', prev, p, 0.12 * (1 - Math.abs(ph) * 0.6) * (0.6 + 0.4 * a), j % 2 ? '#ffffff' : '#9bf0ff', { g: 1, a, z: zc, d: 0.06 }));
          prev = p;
        }
      }
      o.push(q('handR', 'sph', ball(0.2 * k + 0.02), [0, -0.1, 0.05], '#9bf0ff', { g: 1, a: 0.8 }));
      o.push(q('root', 'fring', flat(1.4 * k + 0.1), [0, 0.02, 0], '#9bf0ff', { g: 1, a: 0.5 }));
      return o;
    },
    mod(t, k) { return { pose: (P, tt) => { const s = sin(tt * 3.4); P.aR.sw = (1.6 + 0.9 * s) * k; P.aR.sp = 0.1; P.aL.sw = 0.3; P.lean = 0.1 + 0.08 * s; }, calm: true }; },
  },

  magnet: {
    name: 'Magnetism', note: 'a red and a blue pole in the hands, metal scraps and field lines swirling between them',
    parts(t, k) {
      const o = [];
      o.push(q('handL', 'sph', ball(0.3 * k + 0.03), [0, -0.12, 0.05], '#e03a3a', { g: 1, a: 0.85 }), q('handR', 'sph', ball(0.3 * k + 0.03), [0, -0.12, 0.05], '#3a6fe0', { g: 1, a: 0.85 }));
      for (let i = 0; i < 3; i++) o.push(q('torso', 'fring', flat((1.3 + 0.35 * i) * k + 0.1), [0, -0.05, 0], i % 2 ? '#e03a3a' : '#3a6fe0', { r: [1.35, 0, i * 1.0 + t * (0.8 + 0.2 * i)], g: 1, a: 0.55 }));
      for (let i = 0; i < 10; i++) { const a = t * (1.6 + hh(i)) + i * 1.7, r = 0.8 + 0.4 * hh(i, 2); o.push(q('torso', i % 2 ? 'box' : 'prism', [0.16 + 0.1 * hh(i, 3), 0.06, 0.1], [cos(a) * r, 0.1 + 0.5 * sin(a * 1.3 + i), sin(a) * r * 0.6], '#aeb6c2', { r: [t * 2 + i, a, 0] })); }
      o.push(q('root', 'fring', flat(1.7 * k + 0.1), [0, 0.02, 0], '#c9d2e0', { g: 1, a: 0.4 }));
      return o;
    },
  },
};

/** teleport cycle (seconds into one 3.4 s loop): present -> stretches into a beam -> gone -> flashes back */
function tpState(c) {
  if (c < 1.9) return { sx: 1, sy: 1, hide: false, alpha: 1, pillar: 0 };
  if (c < 2.35) { const f = (c - 1.9) / 0.45; return { sx: Math.max(0.03, 1 - f), sy: 1 + 0.7 * f, hide: false, alpha: 1 - 0.4 * f, pillar: f }; }
  if (c < 2.9) { const f = (c - 2.35) / 0.55; return { sx: 0.03, sy: 0.03, hide: true, alpha: 0, pillar: 1 - 0.3 * f }; }
  const f = (c - 2.9) / 0.5; return { sx: Math.max(0.03, f), sy: 1 + 0.7 * (1 - f), hide: f < 0.05, alpha: 0.6 + 0.4 * f, pillar: 0.7 * (1 - f) };
}

// ------------------------------------------------------------------------------------------------------------------ public API
export const POWER_IDS = Object.keys(POW);
/** a screen-wide effect preset (effects.json) that goes with each power for the big moments */
export const POWER_FX = {
  fire: 'flame-surge', ice: 'frostbite', lightning: 'static-storm', telekinesis: 'mind-storm', blast: 'beam-clash', flight: 'sky-rush', speed: 'speed-force',
  invisible: 'cloak-shimmer', strength: 'earth-shatter', shrink: 'tiny-world', giant: 'giant-steps', forcefield: 'shield-dome', shadow: 'shadow-creep',
  healing: 'healing-light', teleport: 'warp-jump', laser: 'laser-burn', timestop: 'clockwork', earth: 'rockfall', water: 'tidal-wave', wind: 'twister',
  plant: 'overgrowth', gravity: 'black-hole', sonic: 'sonic-boom', cosmic: 'deep-space', metal: 'chrome-flash', ghost: 'spirit-haze', clone: 'mirror-split',
  rage: 'rage-burst', slash: 'slash-cut', magnet: 'magnetic-field',
};
/** what the AI and the editor are told: id, name, note, fx */
export const POWER_INFO = POWER_IDS.map((id) => ({ id, name: POW[id].name, note: POW[id].note, fx: POWER_FX[id] }));
/** how much bigger than a normal character the power makes it on screen (the camera makes room for it) */
export const powerFrame = (id) => (POW[id] && POW[id].frame) || 1;
export const isPower = (id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(POW, id);

/** each story-pack character's signature power (scene "power": "signature" uses it) */
export const SIGNATURE = {
  'veil-scout': 'fire', 'clan-elder': 'earth', 'mist-rogue': 'slash',
  'sky-challenger': 'rage', 'tide-monk': 'forcefield', 'starforged-rival': 'blast',
  'rim-scout': 'wind', 'garrison-captain': 'strength', 'stoneside-giant': 'giant',
  'tide-captain': 'water', 'bosk-quartermaster': 'strength', 'fenn-navigator': 'wind',
  'dusk-courier': 'ghost', 'veiled-elder': 'telekinesis', 'mournful-wisp': 'ghost',
  'camp-striker': 'blast', 'rival-playmaker': 'speed', 'coach-brisk': 'sonic',
  'rookie-luminary': 'lightning', 'veteran-beacon': 'flight', 'rescue-medic': 'healing',
  'moonblade-initiate': 'slash', 'veteran-hunter': 'ice', 'shrine-guide': 'forcefield',
  'hexwork-student': 'telekinesis', 'mirror-mentor': 'timestop', 'whisper-curse': 'shadow',
  'gildwright-apprentice': 'magnet', 'sigil-marshal': 'gravity', 'brass-automaton': 'metal',
  'licensed-wayfarer': 'plant', 'prodigy-drifter': 'shadow', 'exam-proctor': 'telekinesis',
  'sigil-mage': 'fire', 'guild-brawler': 'strength', 'tome-keeper': 'cosmic',
  'starter-avatar': 'teleport', 'raid-knight': 'slash', 'healer-sprite': 'healing',
  'deadpan-champion': 'strength', 'eager-disciple': 'clone', 'rival-brute': 'rage',
  'starlane-drifter': 'blast', 'freighter-pilot': 'laser', 'gadget-kid': 'magnet',
  'ace-pilot': 'speed', 'iron-frame': 'metal', 'chief-engineer': 'lightning',
  'agent-quill': 'invisible', 'cake-shop-owner': 'slash', 'nosy-kid-reporter': 'shrink',
  'voltcourier': 'lightning', 'bulwark-bronze': 'strength', 'gale-harrow': 'wind', 'prism-kestrel': 'flight',
  'sunwarden': 'laser', 'nightfinch': 'shadow', 'tideheart-queen': 'water', 'pulse-sprinter': 'speed',
  'fledgling-hero': 'flight', 'elder-sentinel': 'laser', 'envoy-invader': 'gravity',
};

/** a scene character's "power" value + the cast member -> a power id or null.  "signature" = the cast member's own power. */
export function resolvePower(spec, ch) {
  if (spec === 'signature') spec = (ch && ch.power) || null;
  return isPower(spec) ? spec : null;
}

/** emotes that leave the arms free, so a power may take over the pose */
const CALM = new Set(['idle', 'talk', 'think', 'point']);
const intro = (t) => 0.2 + 0.8 * sm(0, 0.9, t);

/**
 * Everything a renderer needs for one character at time t.
 *  parts: the glowing pieces (see the top of this file)
 *  mod:   { sx, sy, sz, lift, dx, alpha, lean, roll, hide, recolor, copies, pose(P, t, emote), pk }
 */
export function powerState(id, t, emote) {
  const def = POW[id];
  if (!def) return null;
  const k = intro(t);
  const m = def.mod ? def.mod(t, k) : {};
  const mod = { sx: 1, sy: 1, sz: 1, lift: 0, dx: 0, alpha: 1, lean: 0, roll: 0, hide: false, hideLegs: false, recolor: null, copies: null, pose: null, ...m };
  if (!CALM.has(emote || 'idle') && m.calm) mod.pose = null;      // walking, sitting, dancing... keep their own motion
  return { id, k, t, parts: def.parts(t, k), mod };
}

/** the character with its colours changed by a power (metal, shadow...) */
export function recoloured(ch, rc) {
  if (!rc) return ch;
  const out = { ...ch };
  for (const key of ['skin', 'shirt', 'pants', 'hair', 'hairStyle']) if (rc[key]) out[key] = rc[key];
  if (rc.tint) for (const key of ['skin', 'shirt', 'pants', 'hair']) out[key] = rc.tint;
  return out;
}

/** parts of one anchor */
export const partsOn = (parts, anchor) => parts.filter((p) => p.on === anchor);
