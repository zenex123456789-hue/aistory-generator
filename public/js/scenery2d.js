// Flat 2D version of the AI-authored scenery (see design.js). Objects are drawn as layered silhouettes
// with parallax and perspective so the same JSON works in both the 2D and 3D styles.
import { expandScenery, DEFAULT_Y } from './design.js';
import { COSMIC_SIZE, cosmicSprite, starCanvas } from './cosmic.js';
import { drawAsset } from './assets2d.js';
import { lifeAt, isLive, SKYLIFE } from './life.js';
import { floorPlan, paintFloor2d } from './floors.js';
const COSMIC = new Set(['blackhole', 'planet', 'nebula']);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rgb = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export function mixHex(a, b, k) {
  const A = rgb(a), B = rgb(b), f = i => Math.round(A[i] + (B[i] - A[i]) * k);
  return '#' + [f(0), f(1), f(2)].map(v => v.toString(16).padStart(2, '0')).join('');
}
export const shade2 = (c, k) => (k < 1 ? mixHex(c, '#000000', 1 - k) : mixHex(c, '#ffffff', k - 1));

// recolour a palette written for one time of day so it also works under another
function retint(col, from, to) {
  if (from === to) return col;
  if (to === 'night') return mixHex(col, '#1a2256', 0.58);
  if (to === 'sunset') return mixHex(col, '#ff9a5a', from === 'night' ? 0.4 : 0.22);
  return from === 'night' ? mixHex(col, '#ffffff', 0.35) : mixHex(col, '#fff3dc', 0.12);
}

const rrect = (ctx, x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
const poly = (ctx, pts, fill) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
const ell = (ctx, x, y, rx, ry, fill) => { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); };
const box = (ctx, x, y, w, h, fill) => { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); };

/** Draw one scenery object. (0,0) is the middle of its base; u = pixels per world unit at its depth, y up is negative. */
function drawObject(ctx, o, u, T, night, haze) {
  const col = (c, d) => haze(T(c || d));
  const sc = o.s, c1 = o.c, c2 = o.c2;
  switch (o.type) {
    case 'tree': { box(ctx, -0.14 * u, -1.2 * u, 0.28 * u, 1.2 * u, col(c2, '#7a5230')); ell(ctx, 0, -1.9 * u, 0.9 * u, 0.8 * u, col(c1, '#4aa84a')); ell(ctx, 0.15 * u, -2.7 * u, 0.58 * u, 0.5 * u, col(c1, '#4aa84a')); break; }
    case 'pine': { box(ctx, -0.11 * u, -0.8 * u, 0.22 * u, 0.8 * u, col(c2, '#6b4a2c')); const g = col(c1, '#2f7a4a'); poly(ctx, [[-0.85 * u, -0.7 * u], [0.85 * u, -0.7 * u], [0, -2.3 * u]], g); poly(ctx, [[-0.65 * u, -1.7 * u], [0.65 * u, -1.7 * u], [0, -3.1 * u]], g); break; }
    case 'palm': {
      const tr = col(c2, '#9a6b3a'), lf = col(c1, '#3fa046');
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(0.2 * u, -2.6 * u, 1.1 * u, -5.2 * u); ctx.lineWidth = 0.34 * u; ctx.lineCap = 'round'; ctx.strokeStyle = tr; ctx.stroke();
      for (const a of [-2.7, -2.1, -1.5, -0.9, -0.3, 0.3]) { ctx.beginPath(); ctx.moveTo(1.1 * u, -5.2 * u); ctx.quadraticCurveTo(1.1 * u + Math.cos(a) * 0.8 * u, -5.2 * u + Math.sin(a) * 0.7 * u - 0.4 * u, 1.1 * u + Math.cos(a) * 1.5 * u, -5.2 * u + Math.sin(a) * 0.35 * u + 0.6 * u); ctx.lineWidth = 0.24 * u; ctx.strokeStyle = lf; ctx.stroke(); }
      break;
    }
    case 'bush': { const g = col(c1, '#4aa84a'); ell(ctx, 0, -0.45 * u, 0.65 * u, 0.45 * u, g); ell(ctx, 0.5 * u, -0.35 * u, 0.45 * u, 0.35 * u, haze(shade2(T(c1 || '#4aa84a'), 1.1))); break; }
    case 'rock': { const g = col(c1, '#8e9099'); poly(ctx, [[-0.7 * u, 0], [-0.5 * u, -0.6 * u], [0.1 * u, -0.8 * u], [0.6 * u, -0.45 * u], [0.75 * u, 0]], g); poly(ctx, [[0.3 * u, 0], [0.5 * u, -0.45 * u], [1.0 * u, -0.1 * u], [1.0 * u, 0]], haze(shade2(T(c1 || '#8e9099'), 0.85))); break; }
    case 'mountain': {
      const g = col(c1, '#8a93a8');
      poly(ctx, [[2.1 * u, 0], [4.6 * u, -4.4 * u], [7.5 * u, 0]], haze(shade2(T(c1 || '#8a93a8'), 0.88)));
      poly(ctx, [[-5 * u, 0], [0, -7 * u], [5 * u, 0]], g);
      poly(ctx, [[-1.86 * u, -4.4 * u], [0, -7 * u], [1.86 * u, -4.4 * u], [0.8 * u, -4.0 * u], [0, -4.5 * u], [-0.8 * u, -4.0 * u]], col(c2, '#ffffff'));
      break;
    }
    case 'cloud': { const g = col(c1, night ? '#9aa4d0' : '#ffffff'); for (const [dx, dy, r] of [[0, 0, 1.0], [1.4, 0.1, 0.8], [-1.4, 0.15, 0.85], [0.6, -0.5, 0.75], [-0.5, -0.45, 0.7]]) ell(ctx, dx * u, dy * u, r * 1.3 * u, r * 0.85 * u, g); break; }
    case 'house': { box(ctx, -2.5 * u, -3.4 * u, 5 * u, 3.4 * u, col(c1, '#ffd9a0')); poly(ctx, [[-3 * u, -3.4 * u], [3 * u, -3.4 * u], [0, -5.3 * u]], col(c2, '#c0503a')); box(ctx, -0.45 * u, -1.9 * u, 0.9 * u, 1.9 * u, '#7a4b2e'); for (const x of [-1.8, 1.0]) box(ctx, x * u, -2.7 * u, 0.8 * u, 0.9 * u, night ? '#ffd57a' : haze(T('#8ec5ea'))); break; }
    case 'building': {
      const w = 6 * u, h = 14 * u; box(ctx, -w / 2, -h, w, h, col(c1, '#c4cfdc')); box(ctx, -w / 2 - 0.2 * u, -h - 0.5 * u, w + 0.4 * u, 0.6 * u, col(c2, shade2(T(c1 || '#c4cfdc'), 0.85)));
      const cols = 4, rows = Math.max(3, Math.round(14 * 0.55));
      for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) { const on = night && ((a * 7 + b * 13) % 5 > 1); box(ctx, -w / 2 + (a + 0.22) * w / cols, -h + (b + 0.25) * h / rows, w / cols * 0.56, h / rows * 0.48, on ? '#ffe08a' : haze(night ? '#1b2748' : '#6f94bd')); }
      break;
    }
    case 'tower': { const g = col(c1, '#b9b4a8'); box(ctx, -1.5 * u, -12 * u, 3 * u, 12 * u, g); box(ctx, -1.8 * u, -12.5 * u, 3.6 * u, 0.5 * u, haze(shade2(T(c1 || '#b9b4a8'), 0.85))); poly(ctx, [[-1.9 * u, -12.5 * u], [1.9 * u, -12.5 * u], [0, -16 * u]], col(c2, '#b33a3a')); for (const y of [4.5, 8.5]) box(ctx, -0.25 * u, -y * u - 0.5 * u, 0.5 * u, 1 * u, '#2a2f3a'); break; }
    case 'castle': {
      const g = col(c1, '#b8b3a6'), roof = col(c2, '#a8402f');
      box(ctx, -5 * u, -5 * u, 10 * u, 5 * u, g); box(ctx, -2.5 * u, -11 * u, 5 * u, 6 * u, haze(shade2(T(c1 || '#b8b3a6'), 1.06))); poly(ctx, [[-2.8 * u, -11 * u], [2.8 * u, -11 * u], [0, -13.6 * u]], roof);
      for (const sx of [-1, 1]) { box(ctx, sx * 5 * u - 1.15 * u, -8.4 * u, 2.3 * u, 8.4 * u, haze(shade2(T(c1 || '#b8b3a6'), 0.94))); poly(ctx, [[sx * 5 * u - 1.5 * u, -8.4 * u], [sx * 5 * u + 1.5 * u, -8.4 * u], [sx * 5 * u, -10.9 * u]], roof); }
      for (let i = -4; i <= 4; i += 2) box(ctx, i * u - 0.45 * u, -5.9 * u, 0.9 * u, 0.9 * u, g);
      rrect(ctx, -1.1 * u, -3 * u, 2.2 * u, 3 * u, 1.1 * u); ctx.fillStyle = '#4b3524'; ctx.fill();
      break;
    }
    case 'tent': { poly(ctx, [[-2.1 * u, 0], [0, -2.5 * u], [2.1 * u, 0]], col(c1, '#e8453c')); poly(ctx, [[-0.55 * u, 0], [0, -1.4 * u], [0.55 * u, 0]], '#3a2a2a'); break; }
    case 'fence': { const g = col(c1, '#a1744b'); for (let i = -4; i <= 4; i++) box(ctx, (i * 0.62 - 0.11) * u, -1 * u, 0.22 * u, 1 * u, g); box(ctx, -2.7 * u, -0.78 * u, 5.4 * u, 0.1 * u, g); box(ctx, -2.7 * u, -0.34 * u, 5.4 * u, 0.1 * u, g); break; }
    case 'lamp': { const g = col(c1, '#3b3d46'); box(ctx, -0.07 * u, -4.2 * u, 0.14 * u, 4.2 * u, g); box(ctx, -0.3 * u, -4.35 * u, 0.6 * u, 0.2 * u, g); if (night) { const gl = ctx.createRadialGradient(0, -4.1 * u, 0, 0, -4.1 * u, 1.6 * u); gl.addColorStop(0, 'rgba(255,233,168,0.7)'); gl.addColorStop(1, 'rgba(255,233,168,0)'); ctx.fillStyle = gl; ctx.fillRect(-1.7 * u, -5.8 * u, 3.4 * u, 3.4 * u); } ell(ctx, 0, -4.1 * u, 0.2 * u, 0.12 * u, night ? '#ffe9a8' : '#e9e6dc'); break; }
    case 'crate': { const g = col(c1, '#b98250'), b = col(c2, '#8a5a3c'); box(ctx, -0.6 * u, -1.2 * u, 1.2 * u, 1.2 * u, g); box(ctx, -0.62 * u, -1.2 * u, 1.24 * u, 0.14 * u, b); box(ctx, -0.62 * u, -0.14 * u, 1.24 * u, 0.14 * u, b); box(ctx, -0.62 * u, -0.67 * u, 1.24 * u, 0.14 * u, b); break; }
    case 'column': { const g = col(c1, '#e8e2d4'); box(ctx, -0.85 * u, -0.4 * u, 1.7 * u, 0.4 * u, g); box(ctx, -0.5 * u, -5.8 * u, 1.0 * u, 5.4 * u, haze(shade2(T(c1 || '#e8e2d4'), 0.94))); box(ctx, -0.85 * u, -6.1 * u, 1.7 * u, 0.4 * u, g); break; }
    case 'arch': { const g = col(c1, '#e8e2d4'); for (const sx of [-1, 1]) box(ctx, sx * 2.2 * u - 0.5 * u, -5.2 * u, 1.0 * u, 5.2 * u, g); box(ctx, -3.1 * u, -5.8 * u, 6.2 * u, 0.8 * u, g); box(ctx, -3.4 * u, -6.4 * u, 6.8 * u, 0.4 * u, col(c2, '#c0503a')); break; }
    case 'flag': { box(ctx, -0.05 * u, -4.2 * u, 0.1 * u, 4.2 * u, '#cfcfd6'); const f = col(c1, '#e8453c'); poly(ctx, [[0.05 * u, -4.0 * u], [1.7 * u, -3.8 * u], [1.6 * u, -3.1 * u], [0.05 * u, -3.0 * u]], f); box(ctx, 0.05 * u, -3.65 * u, 1.6 * u, 0.28 * u, col(c2, '#ffffff')); break; }
    case 'car': { const g = col(c1, '#e8453c'); rrect(ctx, -2.1 * u, -1.1 * u, 4.2 * u, 0.8 * u, 0.2 * u); ctx.fillStyle = g; ctx.fill(); rrect(ctx, -1.1 * u, -1.8 * u, 2.2 * u, 0.8 * u, 0.25 * u); ctx.fillStyle = col(c2, '#8fb8d9'); ctx.fill(); ell(ctx, -1.4 * u, -0.3 * u, 0.38 * u, 0.38 * u, '#1b1b1f'); ell(ctx, 1.4 * u, -0.3 * u, 0.38 * u, 0.38 * u, '#1b1b1f'); break; }
    case 'boat': { poly(ctx, [[-3.2 * u, -0.9 * u], [3.2 * u, -0.9 * u], [2.5 * u, 0], [-2.5 * u, 0]], col(c1, '#8a5a3c')); box(ctx, -1.2 * u, -1.9 * u, 1.6 * u, 1.0 * u, col(c2, '#f4f1e8')); box(ctx, 1.0 * u, -4.5 * u, 0.12 * u, 3.6 * u, '#6b4a2c'); poly(ctx, [[1.15 * u, -4.4 * u], [2.8 * u, -1.1 * u], [1.15 * u, -1.1 * u]], '#f4f1e8'); break; }
    case 'crystal': { const g = col(c1, '#7ad7ff'); const gl = ctx.createRadialGradient(0, -1.6 * u, 0, 0, -1.6 * u, 2.2 * u); gl.addColorStop(0, 'rgba(160,230,255,0.28)'); gl.addColorStop(1, 'rgba(160,230,255,0)'); ctx.fillStyle = gl; ctx.fillRect(-2.3 * u, -3.9 * u, 4.6 * u, 4.6 * u); poly(ctx, [[-0.5 * u, 0], [-0.3 * u, -2.6 * u], [0, -3.5 * u], [0.3 * u, -2.6 * u], [0.5 * u, 0]], g); poly(ctx, [[0.45 * u, 0], [0.8 * u, -1.8 * u], [1.3 * u, -2.2 * u], [1.35 * u, 0]], haze(shade2(T(c1 || '#7ad7ff'), 1.1))); poly(ctx, [[-0.45 * u, 0], [-0.9 * u, -1.5 * u], [-1.3 * u, -1.8 * u], [-1.3 * u, 0]], haze(shade2(T(c1 || '#7ad7ff'), 0.88))); break; }
    case 'sign': { const bg = col(c1, '#244a3a'), fg = col(c2, '#f3e6c4'); box(ctx, -0.08 * u, -2.4 * u, 0.16 * u, 2.4 * u, '#6b4a2c'); rrect(ctx, -1.7 * u, -3.4 * u, 3.4 * u, 1.0 * u, 0.1 * u); ctx.fillStyle = bg; ctx.fill(); ctx.fillStyle = fg; ctx.font = `${Math.round(0.55 * u)}px "Archivo Black", Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.text || 'HELLO', 0, -2.9 * u, 3.1 * u); break; }
    case 'moon': { const g = col(c1, '#f4f1d8'); ctx.save(); ctx.shadowColor = 'rgba(255,250,210,0.8)'; ctx.shadowBlur = u * 2; ell(ctx, 0, 0, 3 * u, 3 * u, g); ctx.restore(); ell(ctx, 1.2 * u, -0.8 * u, 0.7 * u, 0.7 * u, shade2(T(c1 || '#f4f1d8'), 0.88)); break; }
    case 'sun': { const g = c1 || '#ffd23f'; const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, 7 * u); gl.addColorStop(0, 'rgba(255,230,160,0.55)'); gl.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = gl; ctx.fillRect(-7 * u, -7 * u, 14 * u, 14 * u); ell(ctx, 0, 0, 4 * u, 4 * u, g); break; }
    case 'blackhole': case 'planet': case 'nebula': {
      const w = COSMIC_SIZE[o.type] * u * 0.65 * (1 + (o.grow || 0) * (o.t || 0)); // 0.65: matches how large the 3D billboards look
      ctx.drawImage(cosmicSprite(o.type, c1, c2, o.seed || 0, o.type === 'planet' ? 1024 : 512), -w / 2, -w / 2, w, w); break;
    }
    case 'star': { const g = c1 || '#fffbe0'; ctx.fillStyle = g; const r = Math.max(1.1, 0.3 * u); ctx.fillRect(-r, -r, r * 2, r * 2); break; }
    case 'block': {
      const z = o.size || [1, 1, 1], f = col(c1, '#c9c9d4'), w = z[0] * u, h = z[1] * u;
      if (o.shape === 'sph') ell(ctx, 0, -h / 2, w / 2, h / 2, f);
      else if (o.shape === 'cone' || o.shape === 'prism') poly(ctx, [[-w / 2, 0], [0, -h], [w / 2, 0]], f);
      else if (o.shape === 'cyl') { rrect(ctx, -w / 2, -h, w, h, Math.min(w, h) * 0.18); ctx.fillStyle = f; ctx.fill(); }
      else box(ctx, -w / 2, -h, w, h, f);
      break;
    }
    default: drawAsset(ctx, o, u, (c, d) => haze(T(c || d)), night); break;
  }
  void sc;
}

// how far an object reaches sideways (in world units at scale 1); used to skip ones that are off screen
const REACH = { water: 14, rainbow: 14, aurora: 26, train: 20, bus: 5, bridge: 7, stage: 6, pond: 4, goal: 4, banner: 5, billboard: 4, ferris: 6, volcano: 8, pyramid: 5, barn: 4, igloo: 4, windmill: 4, balloon: 3, plane: 4, birds: 4, helicopter: 5, ufo: 4, build: 14, sofa: 2.5, bed: 2.5, desk: 2.5, table: 2.5, tv: 2, stall: 2.5, spotlight: 8, pool: 5, rug: 2.6, busstop: 3, slide: 3, swing: 2.6, portal: 3, icecream: 3, counter: 2.6, lockers: 2.6, whiteboard: 2.4, barrier: 1.8, signpost: 2.6, piano: 2.2, fireplace: 2.2, haystack: 1.8, chatters: 1.6, huddle: 2.4, sitter: 1.8 };
const GROUND_FLAT = new Set(['water', 'pond', 'pool', 'rug']); // lie on the floor: always drawn after the ground

/**
 * Paint the whole custom background. c = camera info from Renderer2D (W, H, ppu, gy, x, t, pal, time).
 * fixedLook: the user forced day/sunset/night, so the sky follows the style palette and the AI colours are re-tinted.
 */
export function drawCustomScenery(ctx, c, sc, fixedLook, only) {
  const { W, H, ppu: p, gy, pal } = c;
  const room = !!sc.room, K = room ? 0.04 : 0.1;
  const hz = room ? gy - H * 0.07 : gy - H * 0.14;
  const time = c.time, night = time === 'night';
  const T = (col) => (fixedLook ? retint(col, sc.light, time) : col);
  const skyTop = fixedLook ? pal.top : sc.sky[0], skyBot = fixedLook ? pal.bot : sc.sky[1];
  const hazeCol = sc.fog && !fixedLook ? sc.fog : skyBot;

  // sky
  if (!only) {
  const sg = ctx.createLinearGradient(0, 0, 0, hz + 2); sg.addColorStop(0, skyTop); sg.addColorStop(1, skyBot);
  ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
  const glowCol = fixedLook ? (time === 'sunset' ? '#ffb070' : null) : sc.glow;
  if (glowCol) {
    const gg = ctx.createRadialGradient(W * 0.7, hz - p * 0.3, 10, W * 0.7, hz - p * 0.3, W * 0.9);
    gg.addColorStop(0, glowCol + 'cc'); gg.addColorStop(1, glowCol + '00'); ctx.fillStyle = gg; ctx.fillRect(0, 0, W, hz + 2);
  }
  }

  const space = sc.ground.kind === 'none';
  if (space && !only) ctx.drawImage(starCanvas(W, H, 11), 0, 0, W, H);
  const objs = expandScenery(sc);
  const proj = (o) => { const d = -o.z, ps = 1 / (1 + K * d); return { ps, sx: W / 2 + (o.x - c.x) * p * ps, base: hz + (gy - hz) * ps }; };

  const paintObjects = (list) => {
    for (const o of list) {
      const L = isLive(o) ? lifeAt(o, c.t) : null;              // ambient life: sway, drift, fall, rise...
      let { ps, sx, base } = proj(L && L.dz ? { ...o, z: Math.min(o.z + L.dz, 4) } : o);   // walking towards / away from the camera changes the depth
      if (COSMIC.has(o.type)) sx = W / 2 + (sx - W / 2) * 0.66; // flat 2D spreads far things 1.5x wider than the 3D camera does
      if (L) sx += L.dx * p * ps;
      const u = p * ps * o.s * (L ? L.grow : 1), extent = (COSMIC.has(o.type) ? COSMIC_SIZE[o.type] * 0.5 * (1 + (o.grow || 0) * (c.t || 0)) : o.type === 'mountain' ? 8 : o.type === 'castle' || o.type === 'building' ? 6 : (REACH[o.type] || 3.4)) * u;
      if (sx + extent < 0 || sx - extent > W) continue;
      let lift = (o.y !== undefined ? o.y : (DEFAULT_Y[o.type] ?? 0)) + (L ? L.dy : 0);
      if (COSMIC.has(o.type)) lift *= 0.66;
      if (o.type === 'block' && o.size) lift -= o.size[1] / 2; // 3D blocks are positioned by their centre
      const k = clamp(-o.z / 220, 0, 0.55);
      const haze = (col) => (k > 0.02 ? mixHex(col, hazeCol, k) : col);
      ctx.save(); ctx.translate(sx, base - lift * p * ps);
      if (L) { if (L.rot || L.roll) ctx.rotate(L.rot + L.roll); if (L.flip) ctx.scale(-1, 1); if (L.alpha < 1) ctx.globalAlpha *= Math.max(0, L.alpha); }
      drawObject(ctx, { ...o, t: c.t }, u, T, night, haze);
      ctx.restore();
    }
  };

  // ground (drawn after far sky objects, before nearer scenery so mountains rise from the horizon)
  const skyObjs = objs.filter(o => ['sun', 'moon', 'star', 'cloud', ...COSMIC, ...SKYLIFE].includes(o.type));
  paintObjects(skyObjs);
  const farObjs = objs.filter(o => !skyObjs.includes(o) && o.z <= -45 && !GROUND_FLAT.has(o.type));
  const nearObjs = objs.filter(o => !skyObjs.includes(o) && (o.z > -45 || GROUND_FLAT.has(o.type)));
  paintObjects(farObjs);

  if (!only) {
  const plan = floorPlan(sc.ground.kind, sc.ground.color, sc.ground.color2, { room, light: sc.light, verge: sc.ground.verge, zFar: -160 });
  const gcol = T(plan ? plan.base : sc.ground.color), g2 = T(sc.ground.color2 || shade2(sc.ground.color, 0.82));
  if (room) {
    box(ctx, 0, 0, W, hz, T(sc.room.wall)); box(ctx, 0, hz - p * 0.28, W, p * 0.28, shade2(T(sc.room.wall), 0.9));
  }
  if (!space) { const gg2 = ctx.createLinearGradient(0, hz, 0, H); gg2.addColorStop(0, mixHex(gcol, hazeCol, room ? 0 : 0.35)); gg2.addColorStop(0.4, gcol); gg2.addColorStop(1, shade2(gcol, 0.9));
  ctx.fillStyle = gg2; ctx.fillRect(0, hz, W, H - hz); }
  if (plan) paintFloor2d(ctx, plan, { W, H, p, hz, gy, K, x: c.x }, T, (col, z) => { const k = room ? 0 : clamp(-z / 190, 0, 0.55); return k > 0.02 ? mixHex(col, hazeCol, k) : col; });
  else if (sc.ground.kind === 'checker') {
    const step = 1.5, zs = [];
    for (let z = 6; z > -30; z -= step) zs.push(z);
    for (let z = -30; z > -160; z -= 6) zs.push(z);
    const ypos = (z) => hz + (gy - hz) / (1 + K * (-z));
    for (let j = 0; j < zs.length - 1; j++) {
      const za = zs[j], zb = zs[j + 1], ya = ypos(za), yb = ypos(zb);
      if (yb > H || ya < hz) continue;
      const psa = 1 / (1 + K * (-za)), psb = 1 / (1 + K * (-zb));
      const i0 = Math.floor(((c.x - W / 2 / (p * psb)) / step)) - 1, i1 = Math.ceil((c.x + W / 2 / (p * psb)) / step) + 1;
      for (let i = i0; i <= i1; i++) {
        if ((i + j) & 1) continue; // only paint the alternate squares; the base fill is the other colour
        const xa0 = W / 2 + (i * step - c.x) * p * psa, xa1 = W / 2 + ((i + 1) * step - c.x) * p * psa, xb0 = W / 2 + (i * step - c.x) * p * psb, xb1 = W / 2 + ((i + 1) * step - c.x) * p * psb;
        const kk = clamp(-zb / 190, 0, 0.6);
        poly(ctx, [[xa0, ya], [xa1, ya], [xb1, yb], [xb0, yb]], kk > 0.02 ? mixHex(g2, hazeCol, kk) : g2);
      }
    }
  }
  }
  paintObjects(nearObjs);
  if (room && !only) box(ctx, 0, hz, W, Math.max(2, p * 0.05), shade2(T(sc.room.wall), 0.78));
  return { hz };
}
