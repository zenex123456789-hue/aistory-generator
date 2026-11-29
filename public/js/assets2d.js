// Flat 2D drawings for the extra scenery objects (the 3D recipes live in assets3d.js). Same sizes, same names.
// Drawn around the middle of the object's base: x to the right, y up (the helpers flip it for the canvas).
const TAU = Math.PI * 2, H = Math.PI / 2;
const rgb = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const sh = (c, k) => { const a = rgb(c), f = (v) => Math.max(0, Math.min(255, Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1)))); return '#' + a.map((v) => f(v).toString(16).padStart(2, '0')).join(''); };
const PAL = ['#e8453c', '#3d5bd9', '#f2b632', '#2f9e6e', '#e86fa4', '#7a5cd6', '#f08a3c', '#37b6c9'];
const SKIN = ['#f2c9a0', '#d9a073', '#8a5a3c', '#f6d7b8', '#b9784f', '#5e3b26'];
const HAIR = ['#2b1a12', '#4a2f1b', '#1a1a1a', '#b9892b', '#7a3b1b', '#d9d2c0'];
const at = (list, v) => list[Math.floor((v || 0) * list.length) % list.length];

/** Drawing toolkit bound to one context + scale (u = pixels per world unit). */
function kit(ctx, u) {
  return {
    r(cx, yb, w, h, f) { ctx.fillStyle = f; ctx.fillRect((cx - w / 2) * u, -(yb + h) * u, w * u, h * u); },
    rr(cx, yb, w, h, rad, f) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect((cx - w / 2) * u, -(yb + h) * u, w * u, h * u, rad * u); else ctx.rect((cx - w / 2) * u, -(yb + h) * u, w * u, h * u); ctx.fillStyle = f; ctx.fill(); },
    e(cx, cy, rx, ry, f, a = 0) { ctx.beginPath(); ctx.ellipse(cx * u, -cy * u, Math.max(0.5, rx * u), Math.max(0.5, ry * u), a, 0, TAU); ctx.fillStyle = f; ctx.fill(); },
    p(pts, f) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * u, -y * u) : ctx.moveTo(x * u, -y * u))); ctx.closePath(); ctx.fillStyle = f; ctx.fill(); },
    l(x1, y1, x2, y2, w, f) { ctx.beginPath(); ctx.moveTo(x1 * u, -y1 * u); ctx.lineTo(x2 * u, -y2 * u); ctx.lineWidth = Math.max(1, w * u); ctx.lineCap = 'round'; ctx.strokeStyle = f; ctx.stroke(); },
    glow(cx, cy, rad, f, a = 0.5) { const g = ctx.createRadialGradient(cx * u, -cy * u, 0, cx * u, -cy * u, rad * u); g.addColorStop(0, f); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = g; ctx.fillRect((cx - rad) * u, -(cy + rad) * u, rad * 2 * u, rad * 2 * u); ctx.restore(); },
  };
}
const T = (o) => o.t || 0, PH = (o) => o.ph || 0, SP = (o) => o.speed || 1;
const flick = (o, f = 13) => 0.78 + 0.22 * Math.sin(T(o) * f + PH(o)) * Math.sin(T(o) * f * 0.53 + PH(o) * 2.1);

/**
 * A2[type](ctx, o, u, col, night, k): col(c, default) tints a colour for the time of day and distance haze.
 * Returns nothing; unknown types are simply not drawn.
 */
export const A2 = {
  grass: (ctx, o, u, col, night, k) => { const c = col(o.c, '#5fbf4f'); for (let i = -4; i <= 4; i++) { const h = 0.55 + 0.18 * ((i + 4) % 3); k.p([[i * 0.11 - 0.07, 0], [i * 0.11 + 0.07, 0], [i * 0.11 + i * 0.03, h]], i % 2 ? c : sh(c, 0.88)); } },
  flowers: (ctx, o, u, col, night, k) => { const c = col(o.c, '#ff6fa5'), c2 = col(o.c2, '#ffd23f'); for (let i = -3; i <= 3; i++) { const h = 0.55 + 0.12 * ((i + 3) % 3), x = i * 0.22; k.l(x, 0, x, h, 0.05, '#3f9a46'); k.e(x, h + 0.05, 0.13, 0.12, i % 2 ? c : sh(c, 1.18)); k.e(x, h + 0.06, 0.05, 0.05, c2); } },
  cactus: (ctx, o, u, col, night, k) => { const c = col(o.c, '#3f9a55'); k.rr(0, 0, 0.75, 2.4, 0.37, c); for (const s of [-1, 1]) { const y = s > 0 ? 1.0 : 1.4; k.r(s * 0.62, y, 0.5, 0.3, c); k.rr(s * 0.85, y, 0.32, 1.0, 0.16, c); } k.e(0.1, 2.5, 0.12, 0.12, col(o.c2, '#ff6fa5')); },
  mushroom: (ctx, o, u, col, night, k) => { k.r(0, 0, 0.55, 1.0, '#f4efe4'); k.e(0, 1.05, 0.85, 0.55, col(o.c, '#e8453c')); k.r(0, 0.98, 1.7, 0.08, sh(col(o.c, '#e8453c'), 0.8)); for (const [x, y, r] of [[0.4, 1.28, 0.16], [-0.35, 1.22, 0.14], [0.02, 1.45, 0.14]]) k.e(x, y, r, r * 0.8, col(o.c2, '#ffffff')); },
  log: (ctx, o, u, col, night, k) => { const c = col(o.c, '#7a5230'); k.rr(0, 0, 3.2, 0.85, 0.4, c); k.e(1.6, 0.42, 0.18, 0.4, col(o.c2, '#d9b583')); k.l(-1.1, 0.5, -0.4, 0.5, 0.04, sh(c, 0.75)); k.l(-0.6, 0.25, 0.7, 0.25, 0.04, sh(c, 0.75)); },
  pond: (ctx, o, u, col, night, k) => {
    k.e(0, 0.05, 3.7, 0.62, '#9aa3a0'); k.e(0, 0.08, 3.4, 0.5, col(o.c, '#4aa8e0'));
    for (let i = 0; i < 3; i++) { const q = (T(o) * 0.35 * SP(o) + i / 3 + PH(o) / TAU) % 1; ctx.save(); ctx.globalAlpha *= 0.4 * (1 - q); ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, 0.04 * u); ctx.beginPath(); ctx.ellipse(0, -0.08 * u, 3.1 * q * u, 0.45 * q * u, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
  },
  water: (ctx, o, u, col, night, k) => {
    k.r(0, 0, 26, 0.9, col(o.c, '#3f9fe0'));
    for (let i = 0; i < 9; i++) { const x = ((T(o) * 0.9 * SP(o) + i * 5.3 + PH(o)) % 26) - 13, y = 0.1 + (i % 3) * 0.22; k.r(x, y, 1.6 + (i % 3), 0.05, 'rgba(255,255,255,0.45)'); }
  },
  snowman: (ctx, o, u, col, night, k) => { const c = col(o.c, '#ffffff'); k.e(0, 0.7, 0.75, 0.7, c); k.e(0, 1.8, 0.55, 0.5, c); k.e(0, 2.65, 0.4, 0.4, c); k.e(-0.13, 2.72, 0.05, 0.05, '#222'); k.e(0.13, 2.72, 0.05, 0.05, '#222'); k.p([[0, 2.62], [0.55, 2.55], [0, 2.5]], '#ff8a3c'); k.r(0, 3.05, 0.85, 0.08, '#222'); k.r(0, 3.12, 0.5, 0.5, col(o.c2, '#222')); for (const s of [-1, 1]) k.l(s * 0.5, 1.9, s * 1.2, 2.4, 0.06, '#6b4a2c'); },
  igloo: (ctx, o, u, col, night, k) => { const c = col(o.c, '#eef6fb'); ctx.beginPath(); ctx.arc(0, 0, 2.3 * u, Math.PI, 0); ctx.fillStyle = c; ctx.fill(); k.rr(1.6, 0, 1.5, 1.3, 0.5, c); k.e(2.0, 0.5, 0.3, 0.5, '#1b2230'); ctx.strokeStyle = sh(c, 0.8); ctx.lineWidth = Math.max(1, 0.04 * u); for (const y of [0.8, 1.5]) { ctx.beginPath(); ctx.moveTo(-Math.sqrt(2.3 * 2.3 - y * y) * u, -y * u); ctx.lineTo(Math.sqrt(2.3 * 2.3 - y * y) * u, -y * u); ctx.stroke(); } },
  windmill: (ctx, o, u, col, night, k) => {
    const c = col(o.c, '#e9dfc8'), bl = col(o.c2, '#f7f3ea'), a0 = T(o) * 0.9 * SP(o);
    k.p([[-1.7, 0], [1.7, 0], [1.0, 5.2], [-1.0, 5.2]], c); k.r(0, 5.1, 2.3, 0.4, '#7a5a3a'); k.p([[-1.4, 5.5], [1.4, 5.5], [0, 7.2]], '#a8402f'); k.rr(0, 0, 0.9, 1.5, 0.4, '#6b4a2c');
    for (let q = 0; q < 4; q++) { const a = a0 + q * H; ctx.save(); ctx.translate(0, -4.6 * u); ctx.rotate(a); ctx.fillStyle = bl; ctx.fillRect(-0.28 * u, -3.9 * u, 0.56 * u, 3.9 * u); ctx.fillStyle = '#8a6a4a'; ctx.fillRect(-0.06 * u, -3.9 * u, 0.12 * u, 3.9 * u); ctx.restore(); }
    k.e(0, 4.6, 0.28, 0.28, '#4b3524');
  },
  barn: (ctx, o, u, col, night, k) => { const c = col(o.c, '#b33a3a'); k.r(0, 0, 6, 3.6, c); k.p([[-3.4, 3.6], [3.4, 3.6], [0, 5.5]], col(o.c2, '#5a4a40')); k.r(0, 0, 2.4, 2.7, '#f4efe4'); k.l(-1.2, 0, 1.2, 2.7, 0.1, c); k.l(1.2, 0, -1.2, 2.7, 0.1, c); k.r(0, 4.0, 0.9, 0.7, '#f4efe4'); },
  volcano: (ctx, o, u, col, night, k) => { const e = 0.55 + 0.45 * flick(o, 5); k.p([[-7.5, 0], [-1.7, 7.0], [1.7, 7.0], [7.5, 0]], col(o.c, '#6b5a52')); k.p([[-1.8, 7.0], [1.8, 7.0], [1.1, 7.8], [-1.1, 7.8]], col(o.c2, '#ff6a1f')); ctx.save(); ctx.globalAlpha *= e; k.p([[-0.6, 7.0], [0.4, 7.0], [1.2, 3.5], [0.2, 3.2]], '#ff7a2f'); ctx.restore(); k.glow(0, 7.7, 3, '#ff8a3c', 0.55 * e); },
  pyramid: (ctx, o, u, col, night, k) => { const c = col(o.c, '#e2c47a'); k.p([[-4, 0], [4, 0], [0, 6.8]], c); k.p([[0, 0], [4, 0], [0, 6.8]], sh(c, 0.85)); for (const y of [1.5, 3, 4.5]) k.l(-4 + y * 0.59, y, 4 - y * 0.59, y, 0.04, sh(c, 0.75)); },

  birds: (ctx, o, u, col, night, k) => {
    const c = col(o.c, '#2b2f3a'), t = T(o) * SP(o);
    [[0, 0], [-1.4, -0.7], [1.4, -0.7], [-2.8, -1.4], [2.8, -1.4]].forEach(([x, y], i) => {
      const f = Math.sin(t * 9 + i * 1.3 + PH(o));   // -1 (wings down) .. 1 (wings up)
      for (const s of [-1, 1]) { k.l(x, y, x + s * 0.6, y + 0.15 + 0.45 * f, 0.17, c); k.l(x + s * 0.6, y + 0.15 + 0.45 * f, x + s * 1.2, y - 0.1 + 0.8 * f, 0.13, c); }
      k.e(x, y, 0.2, 0.15, c);
    });
  },
  butterfly: (ctx, o, u, col, night, k) => { const f = 0.35 + Math.abs(Math.sin(T(o) * 15 * SP(o) + PH(o) * 3)) * 0.65; for (const s of [-1, 1]) { k.e(s * 0.22 * f, 0.12, 0.26 * f, 0.34, col(o.c, '#ff9a3c'), s * 0.5); k.e(s * 0.14 * f, -0.05, 0.14 * f, 0.18, col(o.c2, '#ffe08a'), s * -0.4); } k.r(0, -0.2, 0.06, 0.55, '#2b2b2b'); },
  firefly: (ctx, o, u, col, night, k) => { const q = 0.5 + 0.5 * Math.sin(T(o) * 3.1 * SP(o) + PH(o) * 5), c = col(o.c, '#e8ff7a'); k.glow(0, 0, 0.9, c, 0.8 * q); k.e(0, 0, 0.1, 0.1, c); },
  leaf: (ctx, o, u, col, night, k) => { ctx.save(); ctx.rotate(T(o) * 1.7 + PH(o)); k.e(0, 0, 0.2 * (0.4 + Math.abs(Math.sin(T(o) * 2 + PH(o)))), 0.11, col(o.c, '#e0953a')); ctx.restore(); },
  snow: (ctx, o, u, col, night, k) => { k.e(0, 0, 0.14, 0.14, col(o.c, '#ffffff')); k.e(0, 0, 0.07, 0.07, 'rgba(255,255,255,0.9)'); },
  bubble: (ctx, o, u, col, night, k) => { ctx.save(); ctx.globalAlpha *= 0.55; k.e(0, 0, 0.27, 0.27, col(o.c, '#bfe8ff')); ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, 0.03 * u); ctx.beginPath(); ctx.arc(0, 0, 0.27 * u, 0, TAU); ctx.stroke(); ctx.restore(); k.e(-0.09, 0.09, 0.05, 0.05, '#fff'); },
  ember: (ctx, o, u, col, night, k) => { const c = col(o.c, '#ffb347'); k.glow(0, 0, 0.5, c, 0.7); k.e(0, 0, 0.08, 0.08, c); },
  smoke: (ctx, o, u, col, night, k) => { const c = col(o.c, '#a4aab4'); ctx.save(); ctx.globalAlpha *= 0.6; k.e(0, 0, 0.5, 0.42, c); k.e(0.25, 0.2, 0.36, 0.3, sh(c, 1.08)); k.e(-0.22, 0.12, 0.3, 0.26, sh(c, 0.92)); ctx.restore(); },
  plane: (ctx, o, u, col, night, k) => { const c = col(o.c, '#f4f6fa'), c2 = col(o.c2, '#d9453c'); k.rr(0, -0.35, 5.6, 0.7, 0.35, c); k.p([[2.6, 0.2], [3.2, 0], [2.6, -0.3]], c2); k.p([[-2.2, 0.3], [-2.9, 1.5], [-2.3, 1.5], [-1.4, 0.3]], c2); k.p([[-0.6, 0.2], [0.8, 0.2], [-0.2, -1.3], [-0.8, -1.3]], sh(c, 0.85)); for (let i = 0; i < 6; i++) k.r(1.9 - i * 0.5, 0.05, 0.2, 0.16, '#3a5a80'); },
  balloon: (ctx, o, u, col, night, k) => { const c = col(o.c, '#e8453c'), c2 = col(o.c2, '#f2b632'); k.e(0, 3.2, 2.05, 2.3, c); ctx.save(); ctx.beginPath(); ctx.ellipse(0, -3.2 * u, 2.05 * u, 2.3 * u, 0, 0, TAU); ctx.clip(); k.r(0, 2.7, 4.2, 0.9, c2); k.r(0, 1.7, 4.2, 0.5, c2); ctx.restore(); k.p([[-0.7, 1.2], [0.7, 1.2], [0.4, 0.55], [-0.4, 0.55]], c); k.r(0, -0.1, 0.9, 0.6, '#8a5a3c'); k.l(-0.4, 0.5, -0.4, 0.5, 0.04, '#5a4a3a'); k.l(-0.4, 0.5, -0.4, 0.55, 0.04, '#5a4a3a'); },
  ufo: (ctx, o, u, col, night, k) => { const c = col(o.c, '#aab4c4'), c2 = col(o.c2, '#7fffd4'), a = T(o) * 1.6; k.p([[-1.5, 0.1], [1.5, 0.1], [3.5, -3.8], [-3.5, -3.8]].map(([x, y]) => [x * 0.9, y + 0.1]), 'rgba(127,255,212,0.16)'); k.e(0, 0.5, 0.95, 0.7, c2); k.e(0, 0.1, 2.2, 0.45, c); k.e(0, -0.05, 1.8, 0.1, sh(c, 0.7)); for (let i = 0; i < 6; i++) { const q = a + i * TAU / 6; k.e(Math.cos(q) * 1.85, 0.1, 0.12, 0.12, i % 2 ? '#ffe35a' : '#ff6a6a'); } },
  rainbow: (ctx, o, u, col, night, k) => { const cs = ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#32ade6', '#5e5ce6', '#af52de']; ctx.save(); ctx.globalAlpha *= 0.78; cs.forEach((c, i) => { ctx.beginPath(); ctx.arc(0, 0, (13.5 - i * 0.78) * u, Math.PI, 0); ctx.strokeStyle = c; ctx.lineWidth = 0.82 * u; ctx.stroke(); }); ctx.restore(); },
  aurora: (ctx, o, u, col, night, k) => {
    const c = col(o.c, '#4dffb0'), c2 = col(o.c2, '#8a5cff'), t = T(o) * 0.25 * SP(o);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let q = 0; q < 3; q++) { const w = 22 + q * 4, g = ctx.createLinearGradient(0, -22 * u, 0, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, q % 2 ? c2 : c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = 0.28 + 0.1 * Math.sin(t * 2 + q); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w * u, 0); for (let x = -w; x <= w; x += 2) ctx.lineTo(x * u, (-14 * (1 - Math.abs(x) / w) - 6 + Math.sin(x * 0.3 + t * 3 + q * 2) * 2.2 - q * 1.5) * u); for (let x = w; x >= -w; x -= 2) ctx.lineTo(x * u, (-1 + Math.sin(x * 0.25 + t * 2 + q) * 1.2) * u); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  },

  bench: (ctx, o, u, col, night, k) => { const c = col(o.c, '#8a5a3c'), m = col(o.c2, '#3b3b42'); k.r(0, 0.46, 2.3, 0.12, c); k.r(0, 0.7, 2.3, 0.6, c); for (const s of [-1, 1]) k.r(s * 1.0, 0, 0.1, 0.5, m); },
  table: (ctx, o, u, col, night, k) => { const c = col(o.c, '#a8754a'); k.r(0, 0.95, 2.6, 0.14, c); for (const s of [-1, 1]) k.r(s * 1.15, 0, 0.16, 0.96, col(o.c2, '#6b4a2c')); },
  chair: (ctx, o, u, col, night, k) => { const c = col(o.c, '#b07a4a'); k.r(0, 0.5, 0.9, 0.1, c); k.r(-0.4, 0.6, 0.1, 1.2, c); for (const s of [-1, 1]) k.r(s * 0.36, 0, 0.1, 0.5, col(o.c2, '#6b4a2c')); },
  sofa: (ctx, o, u, col, night, k) => { const c = col(o.c, '#c0503a'), d = sh(c, 0.82); k.rr(0, 0.1, 3.4, 1.15, 0.2, d); k.rr(0, 0.7, 3.4, 1.1, 0.25, c); for (const s of [-1, 1]) { k.rr(s * 1.6, 0.1, 0.4, 1.4, 0.2, d); k.rr(s * 0.7, 0.55, 1.3, 0.35, 0.1, sh(c, 1.12)); } k.r(-1.45, 0, 0.15, 0.1, '#3b3b42'); k.r(1.45, 0, 0.15, 0.1, '#3b3b42'); },
  bed: (ctx, o, u, col, night, k) => { const f = col(o.c2, '#8a5a3c'); k.r(0.1, 0.1, 3.4, 0.6, f); k.r(0.1, 0.5, 3.2, 0.35, '#f4f1e8'); k.r(0.6, 0.8, 2.0, 0.14, col(o.c, '#4f7fc9')); k.rr(-1.1, 0.85, 0.7, 0.24, 0.1, '#fff'); k.r(-1.74, 0, 0.12, 1.6, f); },
  desk: (ctx, o, u, col, night, k) => { const c = col(o.c, '#b9926a'); k.r(0, 0.95, 3.2, 0.14, c); for (const s of [-1, 1]) k.r(s * 1.45, 0, 0.14, 0.96, sh(c, 0.8)); k.r(0, 1.1, 0.2, 0.3, '#2a2d36'); k.r(0, 1.35, 1.5, 0.9, '#15171d'); k.r(0, 1.42, 1.35, 0.76, ['#7ab8ff', '#9dffb0', '#ffd27a'][Math.floor(T(o) * 0.5 + PH(o)) % 3]); k.r(0, 1.09, 1.1, 0.05, '#3a3f4b'); },
  tv: (ctx, o, u, col, night, k) => { const sc = ['#7ab8ff', '#ff8fb0', '#9dffb0', '#ffd27a'][Math.floor(T(o) * 1.3 + PH(o)) % 4]; k.r(0, 0.1, 2.8, 0.8, col(o.c, '#5a4a3a')); k.r(0, 1.1, 2.5, 1.5, '#16161c'); ctx.save(); ctx.globalAlpha *= 0.85 + 0.15 * flick(o, 21); k.r(0, 1.2, 2.3, 1.3, sc); ctx.restore(); k.glow(0, 1.85, 2.2, sc, 0.3 * flick(o, 21)); },
  bookshelf: (ctx, o, u, col, night, k) => { const c = col(o.c, '#8a5a3c'); k.r(0, 0, 2.6, 3.2, sh(c, 0.7)); for (let i = 0; i < 4; i++) { let x = -1.1; for (let j = 0; j < 7; j++) { const w = 0.16 + ((i * 7 + j) % 3) * 0.05, h = 0.5 + ((i + j * 2) % 3) * 0.1; k.r(x + w / 2, 0.15 + i * 0.78, w, h, PAL[(i * 3 + j) % 8]); x += w + 0.04; } } for (let i = 0; i < 5; i++) k.r(0, i * 0.78, 2.6, 0.1, c); for (const s of [-1, 1]) k.r(s * 1.3, 0, 0.12, 3.2, c); },
  window: (ctx, o, u, col, night, k) => { const c = col(o.c2, '#f4f1ea'); k.r(0, -1.35, 2.5, 2.7, c); k.r(0, -1.15, 2.1, 2.3, col(o.c, '#bfe4ff')); k.r(0, -1.35, 0.08, 2.7, c); k.r(0, -0.05, 2.1, 0.08, c); k.r(0, -1.5, 2.8, 0.12, c); },
  door: (ctx, o, u, col, night, k) => { const c = col(o.c, '#7a4b2e'); k.r(0, 0, 1.6, 2.7, col(o.c2, '#e9dcc4')); k.r(0, 0.05, 1.3, 2.4, c); k.r(0, 1.4, 0.9, 0.9, sh(c, 0.85)); k.r(0, 0.3, 0.9, 0.9, sh(c, 0.85)); k.e(0.48, 1.2, 0.07, 0.07, '#e6b422'); },
  plant: (ctx, o, u, col, night, k) => { const c = col(o.c, '#3f9a46'); for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.36; k.e(Math.sin(a) * 0.55, 1.35 + Math.cos(a) * 0.4, 0.2, 0.5, i % 2 ? c : sh(c, 0.82), -a); } k.p([[-0.4, 0], [0.4, 0], [0.45, 0.8], [-0.45, 0.8]], col(o.c2, '#c0703a')); k.r(0, 0.78, 0.95, 0.1, sh(col(o.c2, '#c0703a'), 0.85)); },
  trafficlight: (ctx, o, u, col, night, k) => { const ph = (T(o) * 0.35 * SP(o) + PH(o)) % 3, on = ph < 1.6 ? 2 : ph < 2.1 ? 1 : 0, cs = ['#ff3b30', '#ffcc00', '#34c759']; k.r(0, 0, 0.16, 4.4, '#3b3d46'); k.rr(0, 3.3, 0.7, 1.9, 0.12, '#23252c'); cs.forEach((c, i) => { k.e(0, 4.85 - i * 0.6, 0.2, 0.2, i === on ? c : sh(c, 0.3)); if (i === on) k.glow(0, 4.85 - i * 0.6, 0.8, c, 0.6); }); },
  lighthouse: (ctx, o, u, col, night, k) => { const c = col(o.c, '#f4f1e8'), c2 = col(o.c2, '#d9453c'), a = T(o) * 0.9 * SP(o); for (let i = 0; i < 4; i++) { const w0 = 1.7 - i * 0.18, w1 = 1.7 - (i + 1) * 0.18; k.p([[-w0, i * 3], [w0, i * 3], [w1, i * 3 + 3], [-w1, i * 3 + 3]], i % 2 ? c : c2); } k.r(0, 12, 2.1, 0.4, '#3b3d46'); const sw = Math.cos(a), lit = 0.55 + 0.45 * Math.abs(sw); k.r(0, 12.4, 1.3, 1.4, `rgba(255,${Math.round(220 + 35 * lit)},${Math.round(120 + 90 * lit)},1)`); k.p([[-1.6, 13.8], [1.6, 13.8], [0, 15.5]], c2); k.p([[0, 13.1], [sw * 10, 13.1 + 1.2 * Math.abs(sw)], [sw * 10, 13.1 - 1.2 * Math.abs(sw)]], `rgba(255,246,176,${night ? 0.38 : 0.22})`); },
  bridge: (ctx, o, u, col, night, k) => { const c = col(o.c, '#a8754a'); [[-4, 0.4], [-2, 0.75], [0, 0.95], [2, 0.75], [4, 0.4]].forEach(([x, h]) => { k.r(x, h - 0.15, 2.1, 0.3, c); k.r(x, h + 0.15, 2.1, 0.08, col(o.c2, '#6b5a4a')); for (const s of [-0.9, 0, 0.9]) k.r(x + s, h + 0.15, 0.08, 0.5, col(o.c2, '#6b5a4a')); }); for (const s of [-1, 1]) k.r(s * 5.3, 0, 1.0, 0.4, sh(c, 0.8)); },
  stall: (ctx, o, u, col, night, k) => { const c = col(o.c, '#e8453c'), c2 = col(o.c2, '#ffffff'); k.r(0, 0, 3.2, 1.1, '#a8754a'); for (const s of [-1, 1]) k.r(s * 1.5, 0, 0.12, 3.2, '#6b4a2c'); for (let i = 0; i < 6; i++) k.p([[-1.5 + i * 0.5, 3.1], [-1.0 + i * 0.5, 3.1], [-1.1 + i * 0.5, 2.6], [-1.6 + i * 0.5, 2.6]], i % 2 ? c2 : c); [[-1, '#ff8a3c'], [-0.35, '#e8453c'], [0.3, '#7ad33a'], [0.95, '#f2d03c']].forEach(([x, f]) => k.e(x, 1.3, 0.2, 0.18, f)); },
  billboard: (ctx, o, u, col, night, k) => { k.r(-1.8, 0, 0.18, 4.4, '#3b3d46'); k.r(1.8, 0, 0.18, 4.4, '#3b3d46'); k.r(0, 3.7, 6.2, 3.0, '#23252c'); k.rr(0, 3.9, 5.8, 2.6, 0.1, col(o.c, '#244a3a')); ctx.fillStyle = col(o.c2, '#f3e6c4'); ctx.font = `${Math.round(1.1 * u)}px "Archivo Black", Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.text || 'HELLO', 0, -5.2 * u, 5.4 * u); },
  neon: (ctx, o, u, col, night, k) => { const q = 0.75 + 0.25 * flick(o, 19), fg = col(o.c2, '#ff4fd8'); k.glow(0, 1.5, 3.2, fg, 0.45 * q); k.rr(0, 0.85, 3.8, 1.3, 0.12, '#0b0b14'); ctx.save(); ctx.globalAlpha *= q; ctx.shadowColor = fg; ctx.shadowBlur = u * 0.5; ctx.fillStyle = fg; ctx.font = `${Math.round(0.8 * u)}px "Archivo Black", Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.text || 'OPEN', 0, -1.5 * u, 3.4 * u); ctx.restore(); },
  fountain: (ctx, o, u, col, night, k) => { const c = col(o.c, '#c9c4b8'), w = col(o.c2, '#7fc6f0'); k.rr(0, 0, 5.4, 0.6, 0.2, c); k.r(0, 0.5, 4.7, 0.12, w); k.r(0, 0.6, 0.7, 1.4, c); k.rr(0, 1.9, 2.2, 0.3, 0.15, c); for (let i = 0; i < 14; i++) { const q = (T(o) * 0.8 + i / 14) % 1, s = i % 2 ? 1 : -1, sp = (0.3 + 1.3 * q) * s * (0.4 + (i % 3) * 0.3), y = 2.1 + 1.9 * Math.sin(q * Math.PI) * (0.6 + 0.4 * (i % 2)); k.e(sp, y, 0.1, 0.1, 'rgba(223,243,255,0.9)'); } },
  statue: (ctx, o, u, col, night, k) => { const c = col(o.c, '#b8bcc4'); k.r(0, 0, 1.8, 1.4, col(o.c2, '#8e9099')); k.r(0, 1.4, 2.0, 0.2, sh(col(o.c2, '#8e9099'), 1.1)); k.r(-0.2, 1.6, 0.35, 1.2, c); k.r(0.2, 1.6, 0.35, 1.2, c); k.r(0, 2.7, 1.0, 1.4, c); k.e(0, 4.35, 0.36, 0.38, c); k.l(0.5, 3.8, 1.1, 4.5, 0.3, c); k.l(-0.5, 3.8, -0.8, 3.0, 0.3, c); },
  ferris: (ctx, o, u, col, night, k) => {
    const a0 = T(o) * 0.22 * SP(o), c = col(o.c, '#e8e8f0'), cy = 6.4, R = 5;
    for (const s of [-1, 1]) k.l(s * 1.9, 0, 0, cy, 0.22, '#6b7280');
    ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, 0.14 * u); ctx.beginPath(); ctx.arc(0, -cy * u, R * u, 0, TAU); ctx.stroke();
    for (let q = 0; q < 8; q++) { const a = a0 + q * TAU / 8; k.l(0, cy, Math.cos(a) * R, cy + Math.sin(a) * R, 0.07, sh(c, 0.85)); k.r(Math.cos(a) * R, cy + Math.sin(a) * R - 0.9, 0.9, 0.8, PAL[q % 8]); }
    k.e(0, cy, 0.4, 0.4, '#444');
  },
  hoop: (ctx, o, u, col, night, k) => { k.r(-0.6, 0, 0.22, 4.8, '#40434d'); k.r(0, 3.4, 3.1, 1.9, '#fff'); k.r(0, 3.6, 1.15, 0.85, '#e04e43'); k.r(0, 3.67, 0.95, 0.65, '#fff'); k.e(0.7, 3.4, 0.7, 0.12, col(o.c, '#f06a2a')); k.p([[0, 3.4], [1.4, 3.4], [1.0, 2.7], [0.4, 2.7]], 'rgba(255,255,255,0.6)'); },
  goal: (ctx, o, u, col, night, k) => { const c = col(o.c, '#ffffff'); k.r(0, 0, 7.2, 2.4, 'rgba(240,240,240,0.2)'); for (const s of [-1, 1]) k.r(s * 3.6, 0, 0.14, 2.4, c); k.r(0, 2.3, 7.4, 0.14, c); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; for (let x = -3.4; x <= 3.4; x += 0.45) { ctx.beginPath(); ctx.moveTo(x * u, 0); ctx.lineTo(x * u, -2.3 * u); ctx.stroke(); } for (let y = 0.4; y < 2.4; y += 0.4) { ctx.beginPath(); ctx.moveTo(-3.6 * u, -y * u); ctx.lineTo(3.6 * u, -y * u); ctx.stroke(); } },
  stage: (ctx, o, u, col, night, k) => { const cs = ['#ff4fd8', '#4dd0ff', '#ffd23f', '#7aff7a'], q = T(o) * 1.2 + PH(o); k.r(0, 0, 11, 1.0, col(o.c, '#2a2d3a')); k.r(0, 1.0, 9, 4.2, '#15161d'); k.r(0, 1.3, 8.4, 3.6, cs[Math.floor(q) % 4]); for (const s of [-1, 1]) { k.r(s * 5, 1.0, 0.35, 5, '#3b3d46'); k.r(s * 5.5, 1.0, 1.2, 2.0, '#1a1b22'); } k.r(0, 6.0, 10.4, 0.35, '#3b3d46'); for (let i = 0; i < 5; i++) { const ang = Math.sin(q * 0.6 + i) * 0.4; k.p([[-4 + i * 2, 5.9], [-4 + i * 2 + Math.sin(ang) * 3 - 0.9, 2.2], [-4 + i * 2 + Math.sin(ang) * 3 + 0.9, 2.2]], 'rgba(255,255,255,0.12)'); k.e(-4 + i * 2, 5.9, 0.3, 0.3, cs[i % 4]); } },
  spotlight: (ctx, o, u, col, night, k) => { const ang = Math.sin(T(o) * 0.8 * SP(o) + PH(o)) * 0.55, c = col(o.c, '#fff8c0'); k.r(0, 0, 1.0, 0.6, '#3b3d46'); k.p([[-0.3, 0.8], [0.3, 0.8], [-Math.sin(ang) * 14 + 1.7, 0.8 + Math.cos(ang) * 14], [-Math.sin(ang) * 14 - 1.7, 0.8 + Math.cos(ang) * 14]], c.length ? 'rgba(255,248,192,0.2)' : '#fff'); k.rr(0, 0.5, 0.8, 0.8, 0.1, '#23252c'); },
  banner: (ctx, o, u, col, night, k) => { for (const s of [-1, 1]) k.r(s * 4.2, 0, 0.12, 4.4, '#6b4a2c'); ctx.strokeStyle = '#3b3d46'; ctx.lineWidth = Math.max(1, 0.05 * u); ctx.beginPath(); for (let x = -4.2; x <= 4.2; x += 0.3) { const y = 4.0 - 0.7 * (1 - (x / 4.2) ** 2); x === -4.2 ? ctx.moveTo(x * u, -y * u) : ctx.lineTo(x * u, -y * u); } ctx.stroke(); for (let i = 0; i < 10; i++) { const x = -4 + i * 8 / 9, y = 4.0 - 0.7 * (1 - (x / 4) ** 2), sw = Math.sin(T(o) * 2.2 * SP(o) + i * 0.9 + PH(o)) * 0.12; k.p([[x - 0.27, y], [x + 0.27, y], [x + sw, y - 0.6]], (i % 2 ? col(o.c2, '') : col(o.c, '')) || PAL[i % 8]); } },
  campfire: (ctx, o, u, col, night, k) => { const t = T(o) * SP(o), f = flick(o, 11); k.glow(0, 0.8, night ? 5 : 3, '#ff8a3c', night ? 0.55 : 0.25); for (let i = 0; i < 6; i++) k.e(-1.1 + i * 0.44, 0.15, 0.26, 0.2, '#8e9099'); k.l(-0.8, 0.2, 0.8, 0.6, 0.2, '#6b4a2c'); k.l(0.8, 0.2, -0.8, 0.6, 0.2, '#6b4a2c'); k.p([[-0.55, 0.4], [0.55, 0.4], [0.15, 0.4 + 1.9 * f], [-0.1, 0.4 + 1.2 * f]], '#ff7a1f'); k.p([[-0.3, 0.4], [0.3, 0.4], [0.05, 0.4 + 1.3 * (0.9 + 0.1 * Math.sin(t * 9))]], '#ffd23f'); k.p([[-0.14, 0.4], [0.14, 0.4], [0, 1.0]], '#fff2a0'); for (let i = 0; i < 4; i++) { const q = (t * 0.8 + i / 4) % 1; ctx.save(); ctx.globalAlpha *= 1 - q; k.e(Math.sin(t + i * 1.7) * 0.4, 1.3 + q * 2.4, 0.06, 0.06, '#ffc060'); ctx.restore(); } },
  torch: (ctx, o, u, col, night, k) => { const f = flick(o, 11); k.glow(0, 3.1, night ? 3.4 : 1.8, '#ff8a3c', night ? 0.6 : 0.3); k.r(0, 0, 0.16, 2.5, '#6b4a2c'); k.rr(0, 2.4, 0.8, 0.3, 0.1, '#3b3d46'); k.p([[-0.3, 2.7], [0.3, 2.7], [0.08, 2.7 + 1.1 * f]], '#ff7a1f'); k.p([[-0.17, 2.7], [0.17, 2.7], [0, 2.7 + 0.7 * f]], '#ffd23f'); },
  lantern: (ctx, o, u, col, night, k) => { const c = col(o.c, '#ffcf7a'), f = 0.85 + 0.15 * flick(o, 9); k.glow(0, -1.55, 2.4, c, 0.5 * f); k.l(0, 0, 0, -1.1, 0.04, '#3b3d46'); k.r(0, -1.2, 0.6, 0.12, '#3b3d46'); k.r(0, -1.9, 0.46, 0.7, c); k.r(0, -2.0, 0.6, 0.12, '#3b3d46'); },
  vending: (ctx, o, u, col, night, k) => { const c = col(o.c, '#3d5bd9'); k.r(0, 0, 1.5, 2.7, c); k.r(0, 0.8, 1.05, 1.7, '#bfe8ff'); for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) k.r(-0.32 + q * 0.32, 1.9 - r * 0.38 + 0.2, 0.18, 0.28, PAL[(r * 3 + q) % 8]); k.r(0.5, 0.25, 0.3, 0.4, '#15161d'); k.r(-0.1, 0.2, 0.7, 0.35, '#2a2d36'); if (night) k.glow(0, 1.5, 2.4, '#bfe8ff', 0.3); },

  bus: (ctx, o, u, col, night, k) => { const c = col(o.c, '#f2b632'), c2 = col(o.c2, '#7fb7d9'); k.rr(0, 0.5, 9.4, 2.7, 0.3, c); k.r(0, 0.55, 9.45, 0.3, sh(c, 0.65)); for (let i = 0; i < 6; i++) k.r(-3.6 + i * 1.4, 1.8, 1.1, 0.95, c2); k.r(4.1, 1.8, 1.0, 1.0, c2); k.r(0, 1.0, 9.3, 0.12, '#e8e8e8'); for (const x of [-2.8, 2.8]) { k.e(x, 0.5, 0.52, 0.52, '#1b1b1f'); k.e(x, 0.5, 0.2, 0.2, '#888'); } k.r(4.65, 0.95, 0.12, 0.3, '#fff2b0'); },
  train: (ctx, o, u, col, night, k) => { const c = col(o.c, '#d9453c'), c2 = col(o.c2, '#f4f1e8'); [0, 1, 2].forEach((i) => { const x = 6.6 * (1 - i) - 0.0, cc = i === 0 ? c : c2; k.rr(x, 0.7, 6.2, 2.7, 0.25, cc); k.r(x, 0.6, 6.0, 0.4, '#2a2d36'); for (let q = 0; q < 4; q++) k.r(x - 2.2 + q * 1.45, 1.9, 1.0, 0.9, '#9fd0ee'); for (const dx of [-2, 2]) { k.e(x + dx, 0.4, 0.4, 0.4, '#1b1b1f'); } }); k.r(6.6, 3.4, 0.6, 0.8, '#3b3d46'); },
  bike: (ctx, o, u, col, night, k) => { const c = col(o.c, '#e8453c'), c2 = col(o.c2, '#3d5bd9'), t = T(o) * 5 * SP(o), sw = Math.sin(t); ctx.strokeStyle = '#1b1b1f'; ctx.lineWidth = Math.max(1, 0.09 * u); for (const x of [-0.85, 0.85]) { ctx.beginPath(); ctx.arc(x * u, -0.55 * u, 0.55 * u, 0, TAU); ctx.stroke(); } k.l(-0.85, 0.55, 0, 1.2, 0.08, c); k.l(0, 1.2, 0.6, 1.2, 0.08, c); k.l(0.6, 1.2, 0.85, 0.55, 0.08, c); k.l(0, 1.2, 0.1, 0.55, 0.08, c); k.l(-0.85, 0.55, 0.1, 0.55, 0.08, c); k.l(0.6, 1.2, 0.5, 1.7, 0.08, '#444'); k.r(-0.1, 1.2, 0.5, 0.1, '#222'); k.rr(-0.1, 1.3, 0.46, 0.8, 0.12, c2); k.e(0.05, 2.45, 0.34, 0.36, o.v > 0.5 ? '#d9a073' : '#f2c9a0'); k.l(-0.1, 1.2, 0.1 + sw * 0.25, 0.55 + Math.abs(sw) * 0.1, 0.14, '#2a3a6c'); k.l(0.1, 1.9, 0.5, 1.7, 0.1, c2); },
  rocket: (ctx, o, u, col, night, k) => { const c = col(o.c, '#f4f6fa'), c2 = col(o.c2, '#e8453c'), f = flick(o, 17); k.p([[-0.5, -0.1], [0.5, -0.1], [0.2, -0.1 - 2.2 * f], [0, -0.1 - 1.2 * f]].map(([x, y]) => [x, -y + 0.3 - 0.4]), '#ff9a1f'); k.rr(0, 0.5, 2.2, 5.6, 1.0, c); k.p([[-1.1, 5.6], [1.1, 5.6], [0, 8.4]], c2); k.p([[-1.1, 2.4], [-2.2, 0.5], [-1.1, 0.5]], c2); k.p([[1.1, 2.4], [2.2, 0.5], [1.1, 0.5]], c2); k.e(0, 4.2, 0.45, 0.45, '#7fd3ff'); k.r(0, 0, 1.6, 0.5, '#3b3d46'); },
  helicopter: (ctx, o, u, col, night, k) => { const c = col(o.c, '#d9453c'), a = T(o) * 22; k.e(0, 1.4, 1.7, 1.0, c); k.e(0.7, 1.5, 0.9, 0.65, '#9fd0ee'); k.r(-3.0, 1.2, 3.4, 0.4, c); k.r(-4.4, 1.3, 0.12, 1.2, c); k.r(0, 2.3, 0.2, 0.5, '#3b3d46'); k.r(0, 2.8, 6.4 * Math.abs(Math.cos(a)) + 0.4, 0.07, 'rgba(42,45,54,0.85)'); k.l(-1.2, 0.2, 1.5, 0.2, 0.08, '#3b3d46'); k.l(-0.6, 0.2, -0.6, 0.8, 0.06, '#3b3d46'); k.l(0.7, 0.2, 0.7, 0.8, 0.06, '#3b3d46'); },

  person: (ctx, o, u, col, night, k) => {
    const t = T(o) * 5.2 * SP(o) + PH(o), sw = Math.sin(t), shc = col(o.c, at(PAL, o.v)), pa = col(o.c2, '#2f3a5c'), sk = at(SKIN, (o.v || 0) * 3.7 % 1), hr = at(HAIR, (o.v || 0) * 5.3 % 1);
    for (const s of [-1, 1]) { k.l(0, 0.8, s * sw * 0.35, 0.05, 0.2, pa); k.l(0, 1.45, -s * sw * 0.3, 0.85, 0.14, sk); }
    k.rr(0, 0.8, 0.5, 0.75, 0.1, shc); k.e(0, 1.75, 0.2, 0.21, sk); k.e(0, 1.86, 0.21, 0.12, hr);
  },
  dog: (ctx, o, u, col, night, k) => { const c = col(o.c, '#b9843f'), t = T(o) * 7 * SP(o) + PH(o), sw = Math.sin(t); k.rr(0, 0.42, 1.0, 0.45, 0.15, c); k.rr(0.62, 0.62, 0.4, 0.4, 0.12, c); k.r(0.9, 0.66, 0.26, 0.18, sh(c, 0.7)); k.l(-0.5, 0.8, -0.8, 0.8 + Math.sin(t * 2) * 0.2 + 0.2, 0.09, c); k.e(0.55, 0.98, 0.08, 0.16, sh(c, 0.7)); for (const [x, p] of [[-0.35, 1], [-0.1, -1], [0.3, -1], [0.5, 1]]) k.l(x, 0.45, x + p * sw * 0.18, 0.02, 0.11, sh(c, 0.85)); },
  cow: (ctx, o, u, col, night, k) => { const c = col(o.c, '#ffffff'), sp = col(o.c2, '#222222'); k.rr(0, 0.7, 2.2, 1.0, 0.3, c); k.e(-0.3, 1.45, 0.3, 0.2, sp); k.e(0.5, 1.15, 0.25, 0.2, sp); k.r(1.45, 1.1, 0.7, 0.7, c); k.r(1.85, 1.1, 0.35, 0.3, '#f2a6a0'); k.l(1.4, 1.75, 1.45, 2.05, 0.07, '#e8e0cf'); for (const x of [-0.8, -0.4, 0.5, 0.9]) k.r(x, 0, 0.2, 0.75, c); k.l(-1.1, 1.5, -1.2, 0.7, 0.07, sh(c, 0.9)); },

  build: (ctx, o, u, col, night, k) => {
    const parts = (o.parts || []).slice().sort((a, b) => a.pos[2] - b.pos[2]);
    for (const p of parts) {
      const f = col(p.color, '#c9c9d4'), w = p.size[0], h = p.size[1];
      ctx.save(); ctx.translate(p.pos[0] * u, -p.pos[1] * u); ctx.rotate(-p.rot[2]);
      if (p.glow) { ctx.shadowColor = f; ctx.shadowBlur = u * 0.4; }
      ctx.fillStyle = f; ctx.beginPath();
      if (p.shape === 'sph') ctx.ellipse(0, 0, Math.max(0.5, w * u / 2), Math.max(0.5, h * u / 2), 0, 0, TAU);
      else if (p.shape === 'cone' || p.shape === 'prism') { ctx.moveTo(-w * u / 2, h * u / 2); ctx.lineTo(w * u / 2, h * u / 2); ctx.lineTo(0, -h * u / 2); ctx.closePath(); }
      else if (p.shape === 'cyl') { if (ctx.roundRect) ctx.roundRect(-w * u / 2, -h * u / 2, w * u, h * u, Math.min(w, h) * u * 0.18); else ctx.rect(-w * u / 2, -h * u / 2, w * u, h * u); }
      else ctx.rect(-w * u / 2, -h * u / 2, w * u, h * u);
      ctx.fill(); ctx.restore();
    }
  },
};

/** Draw one of the extra scenery objects. Returns false when the type is not one of them. */
export function drawAsset(ctx, o, u, col, night) {
  const f = A2[o.type]; if (!f) return false;
  f(ctx, o, u, col, night, kit(ctx, u)); return true;
}
