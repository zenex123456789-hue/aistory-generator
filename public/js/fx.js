// Visual effects, part 2: the renderer.  Draws resolved layers (see fx-schema.js) on top of a finished frame.
// Every layer is a pure function of (parameters, time): nothing is remembered between frames, so scrubbing,
// pausing and video export all look identical.  "post" layers change the picture itself (shake, glitch, bend...);
// "over" layers are drawn on top of it (flash, particles, beams...).
import { expandSceneFx } from './fx-schema.js';
import { MORE_POST, MORE_OVER } from './fx-more.js';

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const fract = (x) => x - Math.floor(x);
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const hash = (i, s = 0) => fract(Math.sin(i * 12.9898 + s * 78.233 + 1.2345) * 43758.5453);
const vnoise = (x, s) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return mix(hash(i, s), hash(i + 1, s), u); };
const easeOut = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 2);

const RGB = new Map();
const rgb = (hex) => { let v = RGB.get(hex); if (!v) { v = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; RGB.set(hex, v); } return v; };
const rgba = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${clamp(a, 0, 1)})`; };
const lerpHex = (a, b, k) => { const A = rgb(a), B = rgb(b); return `rgb(${Math.round(mix(A[0], B[0], k))},${Math.round(mix(A[1], B[1], k))},${Math.round(mix(A[2], B[2], k))})`; };
const SERIF = 'Georgia, "Iowan Old Style", "Palatino Linotype", "Times New Roman", serif';
const FONTS = { sans: '800 {s}px Poppins, "Helvetica Neue", Arial, sans-serif', serif: 'italic 700 {s}px ' + SERIF, mono: '700 {s}px ui-monospace, Menlo, Consolas, monospace', impact: '400 {s}px Impact, "Arial Black", Haettenschweiler, sans-serif' };

/** How strong a layer is right now.  null = not active.  f = fraction of the scene that has played. */
export function envelope(L, f) {
  const { start, end, ramp, fade, i } = L.p;
  if (f < start || f > end) return null;
  const p = clamp((f - start) / (end - start), 0, 1);
  const inE = fade > 0 ? clamp(p / fade, 0, 1) : 1, outE = fade > 0 ? clamp((1 - p) / fade, 0, 1) : 1;
  let k;
  if (ramp === 'up') k = p * (end < 0.999 ? outE : 1);
  else if (ramp === 'down') k = (1 - p) * (start > 0.001 ? inE : 1);
  else if (ramp === 'pulse') k = Math.sin(Math.PI * p);
  else if (ramp === 'burst') k = Math.pow(1 - p, 2) * clamp(p / 0.02, 0, 1);
  else k = inE * outE;
  return { p, k: k * i };
}

// ---------------------------------------------------------------------------------------------- picture-changing layers
const POST = {
  shake(L, e, S) {
    const { amp, rate, seed } = L.p, a = amp * e.k, { ctx, W, H } = S, tt = S.t * rate;
    const dx = (vnoise(tt, seed) * 2 - 1) * a * 0.035 * W, dy = (vnoise(tt, seed + 7) * 2 - 1) * a * 0.035 * H, rot = (vnoise(tt, seed + 13) * 2 - 1) * a * 0.02;
    S.snap(); ctx.translate(W / 2 + dx, H / 2 + dy); ctx.rotate(rot); const z = 1 + a * 0.05; ctx.scale(z, z); ctx.drawImage(S.tmp, -W / 2, -H / 2);
  },
  zoom(L, e, S) {
    const { amount, x, y } = L.p, { ctx, W, H } = S, s = Math.max(0.3, 1 + amount * e.k);
    if (Math.abs(s - 1) < 0.002) return;
    S.snap(); if (s < 1) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
    ctx.translate(x * W, y * H); ctx.scale(s, s); ctx.translate(-x * W, -y * H); ctx.drawImage(S.tmp, 0, 0);
  },
  rgbsplit(L, e, S) {
    const { ctx, W, H } = S, d = L.p.amount * e.k * 0.022 * W;
    if (d < 0.3) return;
    S.snap(); const c = S.chan(); const cx = c.getContext('2d');
    for (const [col, off] of [['#ff0000', d], ['#0000ff', -d]]) {
      cx.globalCompositeOperation = 'copy'; cx.drawImage(S.tmp, 0, 0); cx.globalCompositeOperation = 'multiply'; cx.fillStyle = col; cx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = clamp(0.35 + e.k * 0.6, 0, 0.95); ctx.drawImage(c, off, 0);
    }
  },
  glitch(L, e, S) {
    const { amount, seed } = L.p, { ctx, W, H } = S, amt = clamp(amount * e.k, 0, 1.5), q = Math.floor(S.t * 14);
    if (hash(q, seed) > 0.3 + amt * 0.6) return;                      // glitches come in bursts
    S.snap(); const n = Math.round(2 + amt * 9);
    for (let j = 0; j < n; j++) {
      const y0 = hash(j + q * 7, seed) * H, h = (0.008 + hash(j + q * 13, seed + 1) * 0.06) * H, off = (hash(j + q * 3, seed + 2) - 0.5) * 2 * amt * 0.2 * W;
      ctx.drawImage(S.tmp, 0, y0, W, h, off, y0, W, h);
      ctx.drawImage(S.tmp, 0, y0, W, h, off - Math.sign(off || 1) * W, y0, W, h);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 2; j++) { ctx.fillStyle = ['rgba(0,255,255,0.28)', 'rgba(255,0,200,0.28)', 'rgba(60,255,60,0.22)'][(q + j) % 3]; ctx.fillRect(hash(q + j, seed + 4) * W * 0.8, hash(q, seed + j + 5) * H, W * (0.1 + hash(j + q, seed + 6) * 0.4), H * 0.012 * (1 + amt * 3)); }
  },
  wave(L, e, S) {
    const { amp, freq, speed, axis, seed } = L.p, { ctx, W, H } = S, a = amp * e.k * 0.03;
    if (a < 0.0004) return;
    S.snap();
    if (axis === 'y') { const step = Math.max(2, Math.round(W / 160)); for (let x = 0; x < W; x += step) ctx.drawImage(S.tmp, x, 0, step, H, x, Math.sin((x / W) * freq * TAU + S.t * speed + seed) * a * H, step, H); }
    else { const step = Math.max(2, Math.round(H / 200)); for (let y = 0; y < H; y += step) ctx.drawImage(S.tmp, 0, y, W, step, Math.sin((y / H) * freq * TAU + S.t * speed + seed) * a * W, y, W, step); }
  },
  lens(L, e, S) {
    const { r, mag, x, y } = L.p, { ctx, W, H } = S, cx = x * W, cy = y * H, R = r * Math.min(W, H) * Math.min(1, 0.4 + e.k), m = 1 + (mag - 1) * clamp(e.k, 0, 1.5);
    S.snap();
    const c = S.chan(), cc = c.getContext('2d'), x0 = Math.max(0, Math.floor(cx - R)), y0 = Math.max(0, Math.floor(cy - R)), x1 = Math.min(W, Math.ceil(cx + R)), y1 = Math.min(H, Math.ceil(cy + R));
    if (x1 <= x0 || y1 <= y0) return;
    cc.save(); cc.globalCompositeOperation = 'copy'; cc.translate(cx, cy); cc.scale(m, m); cc.translate(-cx, -cy); cc.drawImage(S.tmp, 0, 0); cc.restore();      // the magnified picture...
    cc.save(); cc.globalCompositeOperation = 'destination-in'; const g = cc.createRadialGradient(cx, cy, R * 0.55, cx, cy, R); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); cc.fillStyle = g; cc.fillRect(x0, y0, x1 - x0, y1 - y0); cc.restore();   // ...fading out at the rim, so it bulges instead of looking pasted on
    ctx.drawImage(c, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,255,255,${0.18 * clamp(e.k, 0, 1)})`; ctx.lineWidth = 2 * S.u; ctx.beginPath(); ctx.arc(cx, cy, R * 0.8, 0, TAU); ctx.stroke();
  },
  tint(L, e, S) {
    const { amount, mode, color } = L.p, { ctx, W, H } = S, a = clamp(amount * e.k, 0, 1);
    ctx.globalCompositeOperation = mode === 'wash' ? 'source-over' : mode; ctx.globalAlpha = mode === 'wash' ? a * 0.7 : a; ctx.fillStyle = color; ctx.fillRect(0, 0, W, H);
  },
  invert(L, e, S) { const { ctx, W, H } = S; ctx.globalCompositeOperation = 'difference'; ctx.globalAlpha = clamp(L.p.amount * e.k, 0, 1); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); },
  gray(L, e, S) { const { ctx, W, H } = S; ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = clamp(L.p.amount * e.k, 0, 1); ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H); },
  bloom(L, e, S) {
    const { ctx, W, H } = S, a = clamp(L.p.amount * e.k, 0, 1.4);
    if (a < 0.02) return;
    S.snap(); const s1 = S.small(0, Math.max(8, Math.round(W / 5)), Math.max(8, Math.round(H / 5))), s2 = S.small(1, Math.max(6, Math.round(W / 16)), Math.max(6, Math.round(H / 16)));
    s1.getContext('2d').drawImage(S.tmp, 0, 0, s1.width, s1.height);
    const c2 = s2.getContext('2d'); c2.globalCompositeOperation = 'copy'; c2.drawImage(s1, 0, 0, s2.width, s2.height); c2.globalCompositeOperation = 'multiply'; c2.drawImage(s2, 0, 0);   // squaring keeps only the bright parts
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = clamp(a * 1.1, 0, 1); ctx.drawImage(s2, 0, 0, W, H); ctx.globalAlpha = clamp(a * 0.45, 0, 1); ctx.drawImage(s1, 0, 0, W, H);
  },
  blur(L, e, S) {
    const { ctx, W, H } = S, a = clamp(L.p.amount * e.k, 0, 1);
    if (a < 0.02) return;
    S.snap(); const s1 = S.small(0, Math.max(8, Math.round(W / 4)), Math.max(8, Math.round(H / 4))), s2 = S.small(1, Math.max(6, Math.round(W / 12)), Math.max(6, Math.round(H / 12)));
    s1.getContext('2d').drawImage(S.tmp, 0, 0, s1.width, s1.height); const c2 = s2.getContext('2d'); c2.globalCompositeOperation = 'copy'; c2.drawImage(s1, 0, 0, s2.width, s2.height);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = a; ctx.drawImage(s2, 0, 0, W, H);
  },
  pixelate(L, e, S) {
    const { ctx, W, H } = S, sz = 1 + (L.p.size - 1) * clamp(e.k, 0, 1);
    if (sz < 2) return;
    S.snap(); const w1 = Math.max(4, Math.floor(W / sz)), h1 = Math.max(4, Math.floor(H / sz)), sm = S.small(0, w1, h1);
    sm.getContext('2d').drawImage(S.tmp, 0, 0, w1, h1); ctx.imageSmoothingEnabled = false; ctx.drawImage(sm, 0, 0, w1, h1, 0, 0, W, H);
  },
  mirror(L, e, S) {
    const { axis } = L.p, { ctx, W, H } = S;
    ctx.globalAlpha = clamp(e.k * 2, 0, 1);
    if (axis === 'x' || axis === 'both') { S.snap(); ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1); ctx.drawImage(S.tmp, 0, 0, W / 2, H, 0, 0, W / 2, H); ctx.restore(); }
    if (axis === 'y' || axis === 'both') { S.snap(); ctx.save(); ctx.translate(0, H); ctx.scale(1, -1); ctx.drawImage(S.tmp, 0, 0, W, H / 2, 0, 0, W, H / 2); ctx.restore(); }
  },
  kaleido(L, e, S) {
    const { slices, x, y } = L.p, { ctx, W, H } = S, N = Math.round(slices), cx = x * W, cy = y * H, a = TAU / N, R = Math.hypot(W, H);
    S.snap(); ctx.globalAlpha = clamp(e.k * 2, 0, 1);
    for (let i = 0; i < N; i++) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(i * a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, -a / 2 - 0.004, a / 2 + 0.004); ctx.closePath(); ctx.clip();
      if (i % 2) ctx.scale(1, -1); ctx.rotate(S.t * 0.15); ctx.drawImage(S.tmp, -cx, -cy); ctx.restore();
    }
  },
  echo(L, e, S) {
    const { count, dx, dy, alpha } = L.p, { ctx, W, H } = S;
    S.snap(); const n = Math.round(count), zoomEcho = Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6;
    for (let j = n; j >= 1; j--) {
      ctx.globalAlpha = clamp(alpha * e.k * (1 - (j - 1) / (n + 1)), 0, 1);
      if (zoomEcho) { const s = 1 + 0.025 * j; ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.drawImage(S.tmp, -W / 2, -H / 2); ctx.restore(); }
      else ctx.drawImage(S.tmp, dx * j * W, dy * j * H);
    }
  },
  ripple(L, e, S) {                       // water rings: the picture swells and shrinks in concentric bands around x,y
    const { amp, freq, speed, x, y } = L.p, { ctx, W, H } = S, a = amp * e.k;
    if (a < 0.01) return;
    S.snap();
    const cx = x * W, cy = y * H, R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)), n = clamp(Math.round(freq * 7), 24, 70);
    for (let j = n; j >= 1; j--) {
      const r1 = (R * j) / n, r0 = (R * (j - 1)) / n, s = 1 + Math.sin(((r0 + r1) / 2 / R) * freq * TAU - S.t * speed) * a * 0.02 * (0.35 + 0.65 * ((r0 + r1) / 2 / R > 0.08 ? 1 : 0.4));
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r1 + 1, 0, TAU);
      if (j > 1) { ctx.moveTo(cx + r0, cy); ctx.arc(cx, cy, r0, 0, TAU); ctx.clip('evenodd'); } else ctx.clip();
      ctx.translate(cx, cy); ctx.scale(s, s); ctx.translate(-cx, -cy); ctx.drawImage(S.tmp, 0, 0); ctx.restore();
    }
  },
  duotone(L, e, S) {                      // two-colour print look: dark parts become `color`, light parts `color2`
    const { ctx, W, H } = S, a = clamp(L.p.amount * e.k, 0, 1);
    if (a < 0.02) return;
    const c = S.chan(), cc = c.getContext('2d');
    cc.globalCompositeOperation = 'copy'; cc.globalAlpha = 1; cc.drawImage(ctx.canvas, 0, 0, W, H);
    cc.globalCompositeOperation = 'saturation'; cc.fillStyle = '#808080'; cc.fillRect(0, 0, W, H);
    cc.globalCompositeOperation = 'multiply'; cc.fillStyle = L.p.color2; cc.fillRect(0, 0, W, H);
    cc.globalCompositeOperation = 'lighten'; cc.fillStyle = L.p.color; cc.fillRect(0, 0, W, H);
    ctx.globalAlpha = a; ctx.drawImage(c, 0, 0);
  },
  tiltshift(L, e, S) {                    // miniature look: sharp band at y, blurred above and below
    const { ctx, W, H } = S, a = clamp(L.p.amount * e.k, 0, 1);
    if (a < 0.02) return;
    S.snap(); const s1 = S.small(0, Math.max(8, Math.round(W / 4)), Math.max(8, Math.round(H / 4))), s2 = S.small(1, Math.max(6, Math.round(W / 12)), Math.max(6, Math.round(H / 12)));
    s1.getContext('2d').drawImage(S.tmp, 0, 0, s1.width, s1.height); const c2 = s2.getContext('2d'); c2.globalCompositeOperation = 'copy'; c2.drawImage(s1, 0, 0, s2.width, s2.height);
    const c = S.chan(), cc = c.getContext('2d'); cc.globalCompositeOperation = 'copy'; cc.imageSmoothingEnabled = true; cc.imageSmoothingQuality = 'high'; cc.drawImage(s2, 0, 0, W, H);
    const y0 = clamp(L.p.y - L.p.focus / 2, 0, 1), y1 = clamp(L.p.y + L.p.focus / 2, 0, 1), g = cc.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(clamp(y0 - 0.28, 0, 1), 'rgba(0,0,0,1)'); g.addColorStop(y0, 'rgba(0,0,0,0)'); g.addColorStop(y1, 'rgba(0,0,0,0)'); g.addColorStop(clamp(y1 + 0.28, 0, 1), 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    cc.globalCompositeOperation = 'destination-in'; cc.fillStyle = g; cc.fillRect(0, 0, W, H);
    ctx.globalAlpha = a; ctx.drawImage(c, 0, 0);
  },
  zoomblur(L, e, S) {                     // radial speed blur streaming out of x,y
    const { x, y } = L.p, { ctx, W, H } = S, a = clamp(L.p.amount * e.k, 0, 1.5);
    if (a < 0.02) return;
    S.snap(); const n = 7;
    for (let j = 1; j <= n; j++) {
      const s = 1 + a * 0.05 * j; ctx.save(); ctx.globalAlpha = 1 / (j + 1); ctx.translate(x * W, y * H); ctx.scale(s, s); ctx.translate(-x * W, -y * H); ctx.drawImage(S.tmp, 0, 0); ctx.restore();
    }
  },
  tilt(L, e, S) {                         // tilt the camera (dutch angle) or let it spin
    const { ctx, W, H } = S, deg = L.p.deg * clamp(e.k, 0, 1.5) + L.p.spin * S.t, r = (deg * Math.PI) / 180;
    if (Math.abs(deg) < 0.05) return;
    const s = Math.abs(Math.cos(r)) + Math.abs(Math.sin(r)) * Math.max(W / H, H / W);
    S.snap(); ctx.translate(W / 2, H / 2); ctx.rotate(r); ctx.scale(s, s); ctx.drawImage(S.tmp, -W / 2, -H / 2);
  },
};

// ---------------------------------------------------------------------------------------------- layers drawn on top
const dirOf = (deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];

function poly(ctx, cx, cy, R, n, rot, star) {
  ctx.beginPath();
  const m = star ? n * 2 : n;
  for (let i = 0; i < m; i++) { const r = star && i % 2 ? R * 0.45 : R, a = rot + (i / m) * TAU - Math.PI / 2; i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  ctx.closePath();
}

function jag(x0, y0, x1, y1, segs, amp, s) {          // a jagged line from (x0,y0) to (x1,y1), same for the same seed
  const pts = [[x0, y0]], dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  for (let i = 1; i < segs; i++) { const f = i / segs, o = (hash(i, s) - 0.5) * 2 * amp * Math.sin(Math.PI * f) ; pts.push([x0 + dx * f + nx * o, y0 + dy * f + ny * o]); }
  pts.push([x1, y1]); return pts;
}
function strokePts(ctx, pts, upto = pts.length) { ctx.beginPath(); for (let i = 0; i < upto; i++) i ? ctx.lineTo(pts[i][0], pts[i][1]) : ctx.moveTo(pts[i][0], pts[i][1]); ctx.stroke(); }

const OVER = {
  vignette(L, e, S) {
    const { ctx, W, H } = S, g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.55);
    g.addColorStop(0, rgba(L.p.color, 0)); g.addColorStop(1, rgba(L.p.color, clamp(L.p.amount * e.k, 0, 1) * 0.85)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  },
  flash(L, e, S) { const { ctx, W, H } = S; ctx.globalAlpha = clamp(e.k, 0, 1); ctx.fillStyle = L.p.color; ctx.fillRect(0, 0, W, H); },
  fade(L, e, S) { const { ctx, W, H } = S; ctx.globalAlpha = clamp(e.k, 0, 1); ctx.fillStyle = L.p.color; ctx.fillRect(0, 0, W, H); },
  bars(L, e, S) { const { ctx, W, H } = S, h = L.p.size * H * clamp(e.k * 3, 0, 1); ctx.fillStyle = L.p.color; ctx.fillRect(0, 0, W, h); ctx.fillRect(0, H - h, W, h); },
  scanlines(L, e, S) {
    const { ctx, W, H, u } = S, gap = Math.max(2, L.p.gap * u), a = clamp(L.p.alpha * e.k, 0, 1), off = (S.t * 18 * u) % gap;
    ctx.fillStyle = rgba(L.p.color === '#ffffff' ? '#000000' : L.p.color, a);
    for (let y = -off; y < H; y += gap) ctx.fillRect(0, y, W, Math.max(1, gap * 0.35));
    const by = ((S.t * 0.25) % 1.4 - 0.2) * H; const g = ctx.createLinearGradient(0, by - H * 0.1, 0, by + H * 0.1); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${0.08 * a * 4})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, by - H * 0.1, W, H * 0.2);
  },
  lines(L, e, S) {
    const P = L.p, { ctx, W, H, u } = S, D = Math.hypot(W, H), cx = P.x * W, cy = P.y * H, vis = clamp(e.k, 0.12, 1), a0 = clamp(e.k, 0, 1);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    if (P.style === 'speed') {
      ctx.translate(W / 2, H / 2); ctx.rotate((P.dir * Math.PI) / 180);
      for (let j = 0; j < P.count; j++) {
        if (hash(j, P.seed + 9) > vis) continue;
        const r1 = hash(j, P.seed), r2 = hash(j, P.seed + 1), r3 = hash(j, P.seed + 2), perp = (r1 - 0.5) * D, ph = fract(S.t * P.speed * (0.5 + e.k * 0.8) * (0.6 + r2 * 0.8) + r3);
        const x = (ph - 0.5) * D * 1.5, len = P.len * D * (0.35 + r2 * 0.9) * (0.5 + 0.5 * vis), mid = smooth(0.04, 0.3, Math.abs(perp) / (D / 2));
        ctx.globalAlpha = a0 * Math.sin(Math.PI * ph) * (0.35 + 0.65 * mid) * 0.8; ctx.strokeStyle = P.color; ctx.lineWidth = P.width * u * (0.5 + r3);
        ctx.beginPath(); ctx.moveTo(x - len, perp); ctx.lineTo(x, perp); ctx.stroke();
      }
    } else if (P.style === 'radial') {
      const reach = D * 0.6, inner = Math.min(W, H) * 0.06; ctx.translate(cx, cy);
      for (let j = 0; j < P.count; j++) {
        if (hash(j, P.seed + 9) > vis) continue;
        const r1 = hash(j, P.seed), r2 = hash(j, P.seed + 1), ang = r1 * TAU, ph = fract(S.t * P.speed * (0.5 + e.k * 0.6) * (0.5 + r2 * 0.7) + hash(j, P.seed + 2)), rad = inner + Math.pow(ph, 1.6) * (reach - inner), len = (0.02 + ph * P.len) * reach;
        ctx.globalAlpha = a0 * Math.sin(Math.PI * ph) * 0.9; ctx.strokeStyle = P.color; ctx.lineWidth = P.width * u * (0.4 + ph * 1.6);
        ctx.beginPath(); ctx.moveTo(Math.cos(ang) * Math.max(inner, rad - len), Math.sin(ang) * Math.max(inner, rad - len)); ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad); ctx.stroke();
      }
    } else {      // burst: lines shoot out of (x, y) once
      const g = easeOut(e.p * 1.4); ctx.translate(cx, cy);
      for (let j = 0; j < P.count; j++) {
        const ang = hash(j, P.seed) * TAU, r2 = hash(j, P.seed + 1), head = D * (0.15 + r2 * 0.6) * g, tail = Math.max(0, head - P.len * D * (0.3 + r2 * 0.7));
        ctx.globalAlpha = a0 * (1 - e.p * 0.6) * 0.9; ctx.strokeStyle = P.color; ctx.lineWidth = P.width * u * (0.6 + r2);
        ctx.beginPath(); ctx.moveTo(Math.cos(ang) * tail, Math.sin(ang) * tail); ctx.lineTo(Math.cos(ang) * head, Math.sin(ang) * head); ctx.stroke();
      }
    }
  },
  particles(L, e, S) {
    const P = L.p, { ctx, W, H, u } = S, cx = P.x * W, cy = P.y * H, mx = Math.max(W, H), a0 = clamp(e.k, 0, 1), n = Math.round(P.n), glyphs = '01ΣΩΔΞπ∑';
    ctx.globalCompositeOperation = P.glow >= 0.5 ? 'lighter' : 'source-over'; ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const r1 = hash(i, P.seed), r2 = hash(i, P.seed + 1), r3 = hash(i, P.seed + 2), r4 = hash(i, P.seed + 3);
      let x, y, dx, dy, al;
      const ang = r3 * TAU, lifeS = P.life * (0.6 + r2 * 0.8), ph = fract(S.t / lifeS + r1), dist = P.speed * lifeS * ph * H;
      if (P.motion === 'burst') {
        const g = easeOut(e.p * 1.2), d = (0.12 + r1 * 0.88) * P.speed * mx * g * (0.5 + P.life * 0.3); dx = Math.cos(ang); dy = Math.sin(ang);
        x = cx + (r2 - 0.5) * P.spread * W + dx * d; y = cy + (r4 - 0.5) * P.spread * H + dy * d + e.p * e.p * 0.15 * H * r2; al = Math.pow(1 - e.p, 1.2) * (0.6 + 0.4 * r3);
      } else if (P.motion === 'out') { dx = Math.cos(ang); dy = Math.sin(ang); x = cx + (r1 - 0.5) * P.spread * W * 0.3 + dx * dist; y = cy + (r4 - 0.5) * P.spread * H * 0.3 + dy * dist; al = Math.sin(Math.PI * ph); }
      else if (P.motion === 'in') { dx = -Math.cos(ang); dy = -Math.sin(ang); const R0 = P.speed * lifeS * H * (0.4 + 0.6 * r4) * (0.5 + P.spread * 0.5); x = cx - dx * R0 * (1 - ph); y = cy - dy * R0 * (1 - ph); al = Math.sin(Math.PI * ph); }
      else if (P.motion === 'up' || P.motion === 'down') { const sg = P.motion === 'up' ? -1 : 1; dx = 0; dy = sg; x = cx + (r3 - 0.5) * P.spread * W + Math.sin(S.t * 1.3 + r1 * 9) * 0.01 * W; y = cy + sg * dist; al = P.motion === 'down' ? Math.min(1, ph * 6) * Math.min(1, (1 - ph) * 6) : Math.sin(Math.PI * ph); }
      else if (P.motion === 'sway') { dx = 0; dy = 1; x = cx + (r3 - 0.5) * P.spread * W + Math.sin(S.t * (1.1 + r2) + r1 * 20) * 0.05 * W * (0.5 + r2); y = cy + dist; al = Math.min(1, ph * 6) * Math.min(1, (1 - ph) * 6); }   // falling leaves / petals / ash: side to side
      else if (P.motion === 'wind') {      // blown across the whole picture along dir (0 right, 90 down, 180 left, 270 up)
        const D = Math.hypot(W, H) * 1.1, vx = Math.cos((P.dir * Math.PI) / 180), vy = Math.sin((P.dir * Math.PI) / 180), along = (ph - 0.5) * D, lat = (r3 - 0.5) * D * Math.max(0.2, P.spread), wob = Math.sin(S.t * 2.2 + r1 * 30) * 0.012 * W * (0.4 + r2);
        dx = vx; dy = vy; x = W / 2 + (P.x - 0.5) * W + vx * along - vy * (lat + wob); y = H / 2 + (P.y - 0.5) * H + vy * along + vx * (lat + wob); al = Math.pow(Math.sin(Math.PI * ph), 0.5);
      }
      else if (P.motion === 'swirl') { const a = ang + ph * 3.2 * (r2 > 0.5 ? 1 : 0.7), rad = (0.04 + ph * P.speed * lifeS) * H * (0.5 + r4 * 0.8) * (0.4 + P.spread); dx = -Math.sin(a); dy = Math.cos(a); x = cx + Math.cos(a) * rad; y = cy + Math.sin(a) * rad; al = Math.sin(Math.PI * ph); }
      else { const a = S.t * 0.4 * (r1 + 0.3) + r2 * TAU; dx = Math.cos(a); dy = Math.sin(a); x = cx + (r3 - 0.5) * P.spread * W + Math.sin(a) * 0.03 * W; y = cy + (r4 - 0.5) * P.spread * H + Math.cos(a * 0.8) * 0.03 * H; al = Math.pow(Math.sin(Math.PI * ph), 0.8); }   // drift
      if (al <= 0.01 || x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
      const s = P.size * u * (0.45 + r4 * 0.9), col = lerpHex(P.color, P.color2, r4); ctx.globalAlpha = clamp(al * a0, 0, 1); ctx.fillStyle = col; ctx.strokeStyle = col;
      if (P.glow > 0 && P.shape !== 'streak' && P.shape !== 'square' && P.shape !== 'bubble' && P.shape !== 'leaf' && P.shape !== 'petal') { ctx.globalAlpha = clamp(al * a0 * 0.16 * P.glow, 0, 1); ctx.beginPath(); ctx.arc(x, y, s * (2 + 2 * P.glow), 0, TAU); ctx.fill(); ctx.globalAlpha = clamp(al * a0, 0, 1); }
      switch (P.shape) {
        case 'spark': ctx.lineWidth = Math.max(1, s * 0.3); ctx.beginPath(); ctx.moveTo(x - s * 1.2, y); ctx.lineTo(x + s * 1.2, y); ctx.moveTo(x, y - s * 1.2); ctx.lineTo(x, y + s * 1.2); ctx.stroke(); break;
        case 'streak': ctx.lineWidth = Math.max(1, s * 0.22); ctx.beginPath(); ctx.moveTo(x - dx * s * 2.4, y - dy * s * 2.4); ctx.lineTo(x, y); ctx.stroke(); break;
        case 'ring': ctx.lineWidth = Math.max(1, s * 0.2); ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.stroke(); break;
        case 'square': ctx.save(); ctx.translate(x, y); ctx.rotate(r2 * TAU + S.t * (r3 - 0.5) * 4); ctx.fillRect(-s / 2, -s / 2, s, s * 0.7); ctx.restore(); break;
        case 'star': poly(ctx, x, y, s, 5, S.t * (r3 - 0.5) * 2, true); ctx.fill(); break;
        case 'heart': { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(S.t * 2 + r2 * 9) * 0.3); const k = s * 0.9; ctx.beginPath(); ctx.moveTo(0, k * 0.9); ctx.bezierCurveTo(-k * 1.6, -k * 0.1, -k * 0.7, -k * 1.3, 0, -k * 0.45); ctx.bezierCurveTo(k * 0.7, -k * 1.3, k * 1.6, -k * 0.1, 0, k * 0.9); ctx.fill(); ctx.restore(); break; }
        case 'petal': { ctx.save(); ctx.translate(x, y); ctx.rotate(r2 * TAU + S.t * (r3 - 0.5) * 3); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.9, s * 0.5 * (0.3 + 0.7 * Math.abs(Math.cos(S.t * 2.2 + r1 * 20))), 0, 0, TAU); ctx.fill(); ctx.restore(); break; }
        case 'leaf': { ctx.save(); ctx.translate(x, y); ctx.rotate(r2 * TAU + S.t * (r3 - 0.5) * 2.4); ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(S.t * 1.7 + r1 * 20))); ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.75, s, 0); ctx.quadraticCurveTo(0, s * 0.75, -s, 0); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = Math.max(1, s * 0.08); ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(s * 0.8, 0); ctx.stroke(); ctx.restore(); break; }
        case 'bubble': { ctx.globalAlpha = clamp(al * a0 * 0.12, 0, 1); ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill(); ctx.globalAlpha = clamp(al * a0 * 0.8, 0, 1); ctx.lineWidth = Math.max(1, s * 0.12); ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.stroke(); ctx.lineWidth = Math.max(1, s * 0.16); ctx.beginPath(); ctx.arc(x, y, s * 0.68, Math.PI * 1.15, Math.PI * 1.55); ctx.stroke(); break; }
        case 'diamond': poly(ctx, x, y, s, 4, S.t * (r3 - 0.5) * 1.5, false); ctx.fill(); break;
        case 'note': ctx.font = `${Math.max(10, s * 2.6)}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(S.t * 1.5 + r1 * 9) * 0.35); ctx.fillText(r2 > 0.5 ? '\u266A' : '\u266B', 0, 0); ctx.restore(); break;
        case 'glyph': ctx.font = `${Math.max(8, s * 2)}px ui-monospace, Menlo, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(glyphs[Math.floor(hash(i + Math.floor(S.t * 3), P.seed) * glyphs.length)], x, y); break;
        default: ctx.beginPath(); ctx.arc(x, y, s * 0.6, 0, TAU); ctx.fill();
      }
    }
  },
  rings(L, e, S) {
    const P = L.p, { ctx, W, H, u } = S, cx = P.x * W, cy = P.y * H, n = Math.round(P.n), a0 = clamp(e.k, 0, 1);
    ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < n; j++) {
      let rad, al;
      if (P.style === 'out') { const pj = clamp((e.p * 1.5 - j * 0.22), 0, 1); rad = easeOut(pj) * P.r * Math.max(W, H); al = (1 - pj) * (pj > 0 ? 1 : 0); }
      else if (P.style === 'in') { const pj = fract(S.t * 0.7 + j / n); rad = (1 - pj) * P.r * Math.max(W, H) * 0.7; al = Math.sin(Math.PI * pj); }
      else { rad = P.r * Math.min(W, H) * (0.85 + 0.15 * Math.sin(S.t * 3.2 + j * 1.3)) * (1 + j * 0.18); al = 0.7 - j * 0.12; }
      if (rad < 1 || al <= 0.01) continue;
      ctx.strokeStyle = lerpHex(P.color, P.color2, n > 1 ? j / (n - 1) : 0); ctx.globalAlpha = clamp(al * a0, 0, 1) * 0.3; ctx.lineWidth = P.width * u * 2.6; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.stroke();
      ctx.globalAlpha = clamp(al * a0, 0, 1) * 0.9; ctx.lineWidth = P.width * u * (P.style === 'out' ? 1.3 - 0.8 * (1 - al) : 1); ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.stroke();
    }
  },
  beam(L, e, S) {
    const P = L.p, { ctx, W, H, u } = S, x0 = P.x * W, y0 = P.y * H, grow = easeOut(e.p * 6), x1 = mix(x0, P.x2 * W, grow), y1 = mix(y0, P.y2 * H, grow), fl = 1 + (vnoise(S.t * 30, P.seed) - 0.5) * P.flicker * 1.2, w = P.width * u * fl * clamp(0.3 + e.k, 0, 1.3), a0 = clamp(e.k * 1.2, 0, 1);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const [col, ww, al] of [[P.color2, 2.4, 0.28], [P.color, 1, 0.65], ['#ffffff', 0.38, 0.95]]) { ctx.strokeStyle = col; ctx.globalAlpha = a0 * al; ctx.lineWidth = Math.max(1, w * ww); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
    const g = ctx.createRadialGradient(x0, y0, 0, x0, y0, w * 2.2); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.4, rgba(P.color, 0.5)); g.addColorStop(1, rgba(P.color, 0)); ctx.globalAlpha = a0; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x0, y0, w * 2.2, 0, TAU); ctx.fill();
  },
  bolts(L, e, S) {
    const P = L.p, { ctx, W, H, u } = S, q = Math.floor(S.t * 14), x0 = P.x * W, y0 = P.y * H, n = Math.round(P.n), a0 = clamp(e.k, 0, 1);
    if (hash(q, P.seed + 3) < 0.22) return;
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let b = 0; b < n; b++) {
      const x1 = P.x2 * W + (hash(b, P.seed + q) - 0.5) * 0.25 * W * (n > 1 ? 1 : 0.2), y1 = P.y2 * H + (hash(b, P.seed + q + 1) - 0.5) * 0.12 * H, len = Math.hypot(x1 - x0, y1 - y0), pts = jag(x0, y0, x1, y1, 14, P.spread * 0.16 * len, P.seed + q * 17 + b * 5);
      for (const [col, ww, al] of [[P.color2, 3.2, 0.35], [P.color, 1, 0.95]]) { ctx.strokeStyle = col; ctx.globalAlpha = a0 * al; ctx.lineWidth = P.width * u * ww; strokePts(ctx, pts); }
      for (const m of [4, 9]) { const [bx, by] = pts[m], ang = (hash(m + b, P.seed + q) - 0.5) * 2.2 + Math.atan2(y1 - y0, x1 - x0), f = jag(bx, by, bx + Math.cos(ang) * len * 0.22, by + Math.sin(ang) * len * 0.22, 5, len * 0.03, P.seed + m + q); ctx.strokeStyle = P.color; ctx.globalAlpha = a0 * 0.7; ctx.lineWidth = P.width * u * 0.55; strokePts(ctx, f); }
    }
  },
  orb(L, e, S) {
    const P = L.p, { ctx, W, H } = S, cx = P.x * W, cy = P.y * H, R = P.r * Math.min(W, H) * (1 + P.pulse * Math.sin(S.t * 4) * 0.5) * clamp(0.4 + e.k, 0, 1.3), a0 = clamp(e.k, 0, 1);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.25, rgba(P.color, 0.75)); g.addColorStop(0.65, rgba(P.color, 0.22)); g.addColorStop(1, rgba(P.color, 0));
    ctx.globalAlpha = a0; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
  },
  shape(L, e, S) {
    const P = L.p, { ctx, W, H, u } = S, cx = P.x * W, cy = P.y * H, n = Math.round(P.n), R0 = P.size * Math.min(W, H) * 0.5, a0 = clamp(e.k, 0, 1);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
    for (let j = 0; j < n; j++) {
      const R = R0 * (1 - (j / Math.max(1, n)) * 0.7), rot = ((P.rot + P.spin * S.t * (j % 2 ? -1 : 1)) * Math.PI) / 180;
      const path = () => { if (P.kind === 'ring' || P.kind === 'circle') { ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); } else poly(ctx, cx, cy, R, P.kind === 'square' ? 4 : P.kind === 'triangle' ? 3 : P.kind === 'hex' ? 6 : 5, rot + (P.kind === 'square' ? Math.PI / 4 : 0), P.kind === 'star'); };
      const f = P.kind === 'circle' ? Math.max(P.fill, 0.5) : P.fill;
      if (f > 0) { path(); ctx.globalAlpha = a0 * f * 0.5; ctx.fillStyle = P.color; ctx.fill(); }
      ctx.strokeStyle = P.color; ctx.globalAlpha = a0 * 0.28; ctx.lineWidth = P.width * u * 2.6; path(); ctx.stroke();
      ctx.globalAlpha = a0 * 0.95; ctx.lineWidth = P.width * u; path(); ctx.stroke();
    }
  },
  cracks(L, e, S) {
    const P = L.p, { ctx, W, H, u } = S, cx = P.x * W, cy = P.y * H, mx = Math.max(W, H), n = Math.round(P.n), g = easeOut(clamp(e.p * 1.8, 0, 1)), a0 = clamp(e.k * 1.4, 0, 1);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const crack = (x0, y0, ang, total, seed, depth) => {
      const segs = 9, pts = [[x0, y0]]; let x = x0, y = y0, a = ang;
      for (let i = 1; i <= segs; i++) { a += (hash(i, seed) - 0.5) * 0.7; x += Math.cos(a) * (total / segs); y += Math.sin(a) * (total / segs); pts.push([x, y]); }
      const upto = Math.max(2, Math.ceil(pts.length * g));
      return { pts, upto, branch: depth ? [] : [3, 6].map((m, k) => ({ at: pts[m], ang: a + (hash(m + k, seed + 3) > 0.5 ? 1 : -1) * (0.5 + hash(m, seed + 4) * 0.7), total: total * (0.28 + hash(m, seed) * 0.2), m })) };
    };
    const all = [];
    for (let j = 0; j < n; j++) {
      const c = crack(cx, cy, (j / n + hash(j, P.seed) * 0.5 / n) * TAU, P.len * mx * (0.55 + hash(j, P.seed + 1) * 0.5), P.seed + j * 11, 0); all.push(c);
      for (const b of c.branch) if (c.upto > b.m) all.push(crack(b.at[0], b.at[1], b.ang, b.total, P.seed + j * 11 + b.m, 1));
    }
    for (const [mode, ww, col, al] of [['source-over', 1.9, '#000000', 0.5], ['lighter', 3.2, P.color, 0.22], ['lighter', 1, P.color, 0.9], ['lighter', 0.35, '#ffffff', 0.9]]) {
      ctx.globalCompositeOperation = mode; ctx.strokeStyle = col; ctx.globalAlpha = a0 * al; ctx.lineWidth = P.width * u * ww;
      for (const c of all) strokePts(ctx, c.pts, c.upto);
    }
  },
  grid(L, e, S) {
    const P = L.p, { ctx, W, H, u } = S, a0 = clamp(e.k, 0, 1), hy = P.y * H, sz = P.size * u;
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = P.color;
    const draw = (lw, al) => {
      ctx.lineWidth = lw * u; ctx.globalAlpha = a0 * al;
      if (P.style === 'floor') {
        ctx.save(); ctx.beginPath(); ctx.rect(0, hy, W, H - hy); ctx.clip();
        ctx.beginPath(); for (let i = -14; i <= 14; i++) { ctx.moveTo(W / 2, hy); ctx.lineTo(W / 2 + i * sz * 2.2 * 3, H); }
        for (let j = 0; j < 16; j++) { const z = fract(S.t * P.speed * 0.3 + j / 16), y = hy + (H - hy) * Math.pow(z, 2.2); ctx.moveTo(0, y); ctx.lineTo(W, y); }
        ctx.stroke(); ctx.restore();
      } else {
        const off = (S.t * P.speed * sz * 0.5) % sz; ctx.beginPath(); for (let x = 0; x <= W; x += sz) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = -sz + off; y <= H; y += sz) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
      }
    };
    draw(3, 0.2); draw(1, 0.6);
    if (P.style === 'floor') { const g = ctx.createLinearGradient(0, hy - 2, 0, hy + (H - hy) * 0.35); g.addColorStop(0, rgba(P.color, 0.5 * a0)); g.addColorStop(1, rgba(P.color, 0)); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, hy, W, (H - hy) * 0.35); }
  },
  code(L, e, S) {
    const P = L.p, { ctx, W, H, u } = S, sz = Math.max(8, P.size * u), cols = Math.ceil(W / (sz * 0.9)), chars = '0123456789ABCDEFｱｲｳｴｵｶｷｸｹｺｻｼｽ', a0 = clamp(e.k, 0, 1);
    ctx.globalCompositeOperation = 'lighter'; ctx.font = `700 ${sz}px ui-monospace, Menlo, Consolas, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let c = 0; c < cols; c++) {
      const sp = 0.5 + hash(c, P.seed) * 1.1, head = fract(S.t * P.speed * sp * 0.22 + hash(c, P.seed + 1)) * (H * 1.5) - H * 0.25, trail = 6 + Math.floor(hash(c, P.seed + 2) * 10);
      for (let r = 0; r < trail; r++) {
        const y = head - r * sz; if (y < -sz || y > H) continue;
        ctx.globalAlpha = a0 * Math.pow(1 - r / trail, 1.5) * 0.9; ctx.fillStyle = r === 0 ? '#ffffff' : P.color;
        ctx.fillText(chars[Math.floor(hash(c * 31 + r * 7 + Math.floor(S.t * (7 + r)), P.seed) * chars.length)], c * sz * 0.9 + sz * 0.45, y);
      }
    }
  },
  text(L, e, S) {
    const P = L.p, { ctx, W, H } = S, str = P.text; if (!str) return;
    const px = Math.max(10, P.size * H * 0.75);
    let shown = str, sc = 1, jx = 0, jy = 0;
    if (P.anim === 'pop') { const k = clamp(e.p * 6, 0, 1); sc = 0.6 + 0.4 * (1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2)); }
    else if (P.anim === 'type') shown = str.slice(0, Math.ceil(str.length * clamp(e.p * 3, 0, 1)));
    else if (P.anim === 'shake' || P.anim === 'glitch') { const q = Math.floor(S.t * 20); jx = (hash(q, P.seed) - 0.5) * px * 0.1; jy = (hash(q, P.seed + 1) - 0.5) * px * 0.1; }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = (FONTS[P.font] || FONTS.sans).replace('{s}', Math.round(px));
    const wmax = W * 0.92, wd = ctx.measureText(str).width; if (wd * sc > wmax) sc = wmax / wd;
    ctx.translate(P.x * W + jx, P.y * H + jy); ctx.scale(sc, sc); ctx.globalAlpha = clamp(e.k * 1.5, 0, 1);
    if (P.anim === 'glitch') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(0,255,255,0.8)'; ctx.fillText(shown, -px * 0.04, 0); ctx.fillStyle = 'rgba(255,0,200,0.8)'; ctx.fillText(shown, px * 0.04, 0); ctx.globalCompositeOperation = 'source-over'; }
    ctx.lineJoin = 'round'; ctx.lineWidth = px * 0.14; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(shown, 0, 0); ctx.fillStyle = P.color; ctx.fillText(shown, 0, 0);
  },
  vortex(L, e, S) {
    const P = L.p, { ctx, W, H, u } = S, cx = P.x * W, cy = P.y * H, reach = Math.hypot(W, H) * 0.62, inner = Math.min(W, H) * P.inner, open = clamp(e.k, 0, 1);
    const bg = ctx.createRadialGradient(cx, cy, inner * 0.9, cx, cy, reach); bg.addColorStop(0, 'rgba(8,3,2,0.96)'); bg.addColorStop(0.35, 'rgba(40,16,8,0.5)'); bg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = open; ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    const cols = [lerpHex(P.color, '#ffffff', 0.7), P.color, P.color2, lerpHex(P.color, '#ffffff', 0.4)];
    for (let i = 0; i < 170; i++) {
      const r1 = hash(i, P.seed), r2 = hash(i, P.seed + 1), ang = r1 * TAU + i * 0.002 * S.t, speed = 0.35 + r2 * 0.7, ph = (S.t * speed + r1 * 3.7) % 1, rad = inner + Math.pow(ph, 1.7) * (reach - inner), len = (0.02 + ph * 0.3) * (reach - inner), a0 = rad - len;
      ctx.strokeStyle = cols[i % 4]; ctx.globalAlpha = open * Math.sin(Math.PI * ph) * 0.85; ctx.lineWidth = (0.6 + ph * 3.4) * u;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(ang) * Math.max(inner, a0), cy + Math.sin(ang) * Math.max(inner, a0)); ctx.lineTo(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad); ctx.stroke();
    }
    ctx.globalAlpha = open; ctx.strokeStyle = rgba(P.color, 0.55); ctx.lineWidth = W * 0.012; ctx.shadowColor = rgba(P.color, 0.9); ctx.shadowBlur = W * 0.04;
    ctx.beginPath(); ctx.arc(cx, cy, inner, 0, TAU); ctx.stroke();
  },
  magic(L, e, S) {
    const P = L.p, { ctx, W, H, u } = S, cx = P.x * W, cy = P.y * H, R = P.r * Math.min(W, H) * clamp(0.3 + e.k, 0, 1.2), n = Math.round(P.n), a0 = clamp(e.k, 0, 1);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.translate(cx, cy); ctx.scale(1, 1 - 0.65 * P.tilt);
    const pass = (lw, al) => {
      ctx.globalAlpha = a0 * al; ctx.lineWidth = lw * u; ctx.strokeStyle = P.color;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, R * 0.9, 0, TAU); ctx.stroke();
      ctx.save(); ctx.rotate(S.t * 0.5);
      ctx.beginPath(); for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU, r0 = R * 0.9, r1 = R * (i % 3 ? 0.95 : 0.99); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); } ctx.stroke();
      const step = Math.max(2, Math.floor(n / 2) - (n % 2 ? 0 : 1)); ctx.strokeStyle = P.color2;
      ctx.beginPath(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU - Math.PI / 2, b = (((i + step) % n) / n) * TAU - Math.PI / 2; ctx.moveTo(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86); ctx.lineTo(Math.cos(b) * R * 0.86, Math.sin(b) * R * 0.86); } ctx.stroke();
      ctx.restore(); ctx.save(); ctx.rotate(-S.t * 1.1); ctx.strokeStyle = P.color;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.52, 0, TAU); ctx.stroke(); poly(ctx, 0, 0, R * 0.52, n, 0, false); ctx.stroke();
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU; ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7, R * (0.035 + 0.01 * Math.sin(S.t * 4 + i)), 0, TAU); ctx.stroke(); }
      ctx.restore();
    };
    pass(5, 0.18); pass(1.6, 0.9);
  },
  grain(L, e, S) {                        // film grain / TV static / colour noise: a few random tiles, re-picked 24 times a second
    const P = L.p, { ctx, W, H, u } = S, tiles = noiseTiles(P.style === 'color'), q = Math.floor(S.t * 24), sz = Math.max(1, P.size * u), ts = 128 * sz, a = clamp(P.amount * e.k, 0, 1);
    if (a < 0.01) return;
    const tile = tiles[Math.floor(hash(q, P.seed) * tiles.length)], ox = -hash(q, P.seed + 1) * ts, oy = -hash(q, P.seed + 2) * ts;
    ctx.imageSmoothingEnabled = false; ctx.globalAlpha = a; ctx.globalCompositeOperation = P.style === 'static' ? 'source-over' : P.style === 'color' ? 'soft-light' : 'overlay';
    for (let y = oy; y < H; y += ts) for (let x = ox; x < W; x += ts) ctx.drawImage(tile, x, y, ts, ts);
    if (P.style === 'static') {           // a bright band rolling down the screen
      const by = ((S.t * 0.35) % 1.3 - 0.15) * H, g = ctx.createLinearGradient(0, by - H * 0.06, 0, by + H * 0.06); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${0.25 * a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, by - H * 0.06, W, H * 0.12);
    }
  },
  fog(L, e, S) {                          // drifting banks of mist around height y
    const P = L.p, { ctx, W, H } = S, a0 = clamp(e.k * P.density, 0, 1);
    const band = ctx.createLinearGradient(0, (P.y - 0.2) * H, 0, (P.y + 0.2) * H); band.addColorStop(0, rgba(P.color, 0)); band.addColorStop(0.5, rgba(P.color, 0.3 * a0)); band.addColorStop(1, rgba(P.color, 0)); ctx.fillStyle = band; ctx.fillRect(0, 0, W, H);
    for (let j = 0; j < 9; j++) {
      const r1 = hash(j, P.seed), r2 = hash(j, P.seed + 1), r3 = hash(j, P.seed + 2), x = (fract(S.t * P.speed * 0.035 * (0.5 + r2) + r1) * 1.7 - 0.35) * W, yy = P.y * H + (r3 - 0.5) * H * 0.3 + Math.sin(S.t * 0.4 + j) * H * 0.01, rx = W * (0.35 + r2 * 0.4), ry = H * (0.05 + r3 * 0.08);
      ctx.save(); ctx.translate(x, yy); ctx.scale(1, ry / rx); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, rgba(P.color, 0.5 * a0)); g.addColorStop(0.6, rgba(P.color, 0.2 * a0)); g.addColorStop(1, rgba(P.color, 0)); ctx.fillStyle = g; ctx.fillRect(-rx, -rx, rx * 2, rx * 2); ctx.restore();
    }
  },
  godrays(L, e, S) {                      // shafts of light fanning out from x,y (a window, the sun, a spotlight)
    const P = L.p, { ctx, W, H } = S, ox = P.x * W, oy = P.y * H, n = Math.round(P.n), R = Math.hypot(W, H) * P.len, base = Math.atan2(H * 0.55 - oy, W * 0.5 - ox), a0 = clamp(e.k, 0, 1);
    ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < n; j++) {
      const r1 = hash(j, P.seed), ang = base + ((j + 0.5) / n - 0.5) * P.spread * TAU + Math.sin(S.t * 0.5 + j * 1.7) * 0.03, w = (0.012 + r1 * 0.035) * (1 + P.spread), tw = 0.35 + 0.65 * (Math.sin(S.t * 0.8 + j * 2.1 + r1 * 6) * 0.5 + 0.5);
      const g = ctx.createLinearGradient(ox, oy, ox + Math.cos(ang) * R, oy + Math.sin(ang) * R); g.addColorStop(0, rgba(P.color, 0.55 * a0 * tw)); g.addColorStop(1, rgba(P.color, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(ang - w) * R, oy + Math.sin(ang - w) * R); ctx.lineTo(ox + Math.cos(ang + w) * R, oy + Math.sin(ang + w) * R); ctx.closePath(); ctx.fill();
    }
    const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, Math.min(W, H) * 0.35); g.addColorStop(0, rgba(P.color, 0.6 * a0)); g.addColorStop(1, rgba(P.color, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  },
  lensflare(L, e, S) {                    // a bright light at x,y with a streak and ghost hexagons across the picture
    const P = L.p, { ctx, W, H, u } = S, a0 = clamp(e.k, 0, 1), lx = (P.x + Math.sin(S.t * 0.3) * 0.02) * W, ly = P.y * H, vx = W / 2 - lx, vy = H / 2 - ly, R = P.size * Math.min(W, H);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, R); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.2, rgba(P.color, 0.6)); g.addColorStop(1, rgba(P.color, 0)); ctx.globalAlpha = a0; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, R, 0, TAU); ctx.fill();
    const sg = ctx.createLinearGradient(lx - W, ly, lx + W, ly); sg.addColorStop(0, rgba(P.color, 0)); sg.addColorStop(0.5, rgba(P.color, 0.55)); sg.addColorStop(1, rgba(P.color, 0)); ctx.globalAlpha = a0 * 0.8; ctx.fillStyle = sg; ctx.fillRect(0, ly - 2 * u, W, 4 * u);
    [[0.4, 0.07, P.color2], [0.75, 0.04, P.color], [1.15, 0.1, P.color2], [1.5, 0.05, P.color], [1.9, 0.14, P.color2]].forEach(([k, sz, col], i) => {
      const gx = lx + vx * k, gy = ly + vy * k, r = sz * Math.min(W, H); ctx.globalAlpha = a0 * 0.35; ctx.fillStyle = col; poly(ctx, gx, gy, r, 6, i, false); ctx.fill(); ctx.globalAlpha = a0 * 0.5; ctx.strokeStyle = col; ctx.lineWidth = 1.5 * u; ctx.stroke();
    });
  },
  spotlight(L, e, S) {                    // everything dark except a circle of light at x,y
    const P = L.p, { ctx, W, H } = S, cx = (P.x + Math.sin(S.t * 0.9) * P.sway * 0.12) * W, cy = P.y * H, R = P.r * Math.min(W, H) * 1.4, a = clamp(P.amount * e.k, 0, 1);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R); g.addColorStop(0, rgba(P.color, 0)); g.addColorStop(0.55, rgba(P.color, 0)); g.addColorStop(1, rgba(P.color, a)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter'; const g2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.6); g2.addColorStop(0, `rgba(255,248,220,${0.16 * clamp(e.k, 0, 1)})`); g2.addColorStop(1, 'rgba(255,248,220,0)'); ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
  },
  aurora(L, e, S) {                       // northern lights: soft green and violet curtains rippling across the sky
    const P = L.p, { ctx, W, H } = S, a0 = clamp(e.k, 0, 1);
    ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 4; j++) {
      const yc = P.y * H + (j - 1.5) * H * 0.045, ph = j * 2.1, step = Math.max(6, W / 70), top = [], bot = [];
      for (let x = 0; x <= W + step; x += step) {
        const f = x / W, y = yc + Math.sin(f * TAU * (1.1 + j * 0.35) + S.t * (0.25 + 0.08 * j) + ph) * H * 0.05 + Math.sin(f * TAU * 2.7 - S.t * 0.4 + ph) * H * 0.02, h = H * (0.16 + 0.09 * Math.sin(f * TAU * 1.7 + S.t * 0.3 + j));
        top.push([x, y]); bot.push([x, y + h]);
      }
      const g = ctx.createLinearGradient(0, yc - H * 0.08, 0, yc + H * 0.3); g.addColorStop(0, rgba(P.color2, 0)); g.addColorStop(0.2, rgba(j % 2 ? P.color2 : P.color, 0.5 * a0)); g.addColorStop(0.55, rgba(P.color, 0.22 * a0)); g.addColorStop(1, rgba(P.color, 0));
      ctx.fillStyle = g; ctx.beginPath(); top.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]); ctx.closePath(); ctx.fill();
    }
  },
  fireworks(L, e, S) {                    // rockets that rise and burst into falling sparks, one after another
    const P = L.p, { ctx, W, H, u } = S, n = Math.round(P.n), cnt = Math.round(P.count), period = 1.9 / P.speed, a0 = clamp(e.k, 0, 1);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let b = 0; b < n; b++) {
      const tt = S.t / period + hash(b, P.seed) * 3, bi = Math.floor(tt), ph = tt - bi, cx = (0.14 + 0.72 * hash(bi * 7 + b, P.seed + 1)) * W, cy = (0.14 + 0.36 * hash(bi * 5 + b, P.seed + 2)) * H, col = lerpHex(P.color, P.color2, hash(bi + b * 3, P.seed + 3)), RISE = 0.2;
      if (ph < RISE) { const k = easeOut(ph / RISE), y = mix(H, cy, k); ctx.strokeStyle = '#ffe9b0'; ctx.globalAlpha = a0 * 0.9; ctx.lineWidth = 2.2 * u; ctx.beginPath(); ctx.moveTo(cx, y + 26 * u); ctx.lineTo(cx, y); ctx.stroke(); continue; }
      const g = (ph - RISE) / (1 - RISE), R = P.r * H;
      if (g < 0.1) { ctx.globalAlpha = a0 * (1 - g * 10); const fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.6); fg.addColorStop(0, 'rgba(255,255,255,0.9)'); fg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(cx, cy, R * 0.6, 0, TAU); ctx.fill(); }
      for (let j = 0; j < cnt; j++) {
        const ang = (j / cnt) * TAU + hash(j, P.seed + bi) * 0.2, sp = 0.65 + 0.35 * hash(j, P.seed + 9 + bi), grav = H * 0.16;
        const at = (gg) => { const d = easeOut(gg) * R * sp; return [cx + Math.cos(ang) * d, cy + Math.sin(ang) * d + gg * gg * grav]; };
        const [x1, y1] = at(g), [x0, y0] = at(Math.max(0, g - 0.07)), al = Math.pow(1 - g, 1.4) * (0.55 + 0.45 * hash(j, P.seed + 4)) * (g > 0.55 ? 0.6 + 0.4 * Math.sin(S.t * 40 + j) : 1);
        ctx.strokeStyle = col; ctx.globalAlpha = a0 * al; ctx.lineWidth = P.size * u * 0.5 * (1 - g * 0.5); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
    }
  },
  rays(L, e, S) {                         // a sunburst of rotating rays (anime focus, divine light, power-up)
    const P = L.p, { ctx, W, H } = S, cx = P.x * W, cy = P.y * H, n = Math.round(P.n), R = Math.hypot(W, H) * 1.1, a0 = clamp(e.k, 0, 1);
    ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.8); g.addColorStop(0, rgba(P.color, 0.6 * a0)); g.addColorStop(0.5, rgba(P.color2, 0.28 * a0)); g.addColorStop(1, rgba(P.color2, 0)); ctx.fillStyle = g;
    ctx.beginPath(); for (let j = 0; j < n; j++) { const a = (j / n) * TAU + S.t * P.spin, b = a + (TAU / n) * 0.5; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.lineTo(cx + Math.cos(b) * R, cy + Math.sin(b) * R); ctx.closePath(); } ctx.fill();
  },
  leak(L, e, S) {                         // warm film light leaks drifting across the picture
    const P = L.p, { ctx, W, H } = S, a0 = clamp(e.k, 0, 1);
    ctx.globalCompositeOperation = 'screen';
    for (let j = 0; j < 3; j++) {
      const r1 = hash(j, P.seed), x = (0.5 + 0.55 * Math.sin(S.t * (0.18 + 0.07 * j) + r1 * 9)) * W, y = (0.5 + 0.5 * Math.sin(S.t * (0.13 + 0.05 * j) + r1 * 5)) * H, R = Math.min(W, H) * (0.7 + 0.4 * r1), col = j % 2 ? P.color2 : P.color;
      const g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, rgba(col, 0.55 * a0)); g.addColorStop(0.5, rgba(col, 0.18 * a0)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
  },
  camcorder(L, e, S) {                    // viewfinder: corner brackets, blinking REC dot, running timecode
    const P = L.p, { ctx, W, H, u } = S, a0 = clamp(e.k * 1.4, 0, 1), m = W * 0.06, px = Math.round(24 * u), arm = W * 0.07, tc = Math.floor(S.t + P.seed);
    ctx.lineCap = 'square'; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.globalAlpha = a0; ctx.lineWidth = 3 * u;
    for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x = m + sx * (W - 2 * m), y = m * 1.6 + sy * (H - 3.2 * m), dx = sx ? -arm : arm, dy = sy ? -arm : arm; ctx.beginPath(); ctx.moveTo(x + dx, y); ctx.lineTo(x, y); ctx.lineTo(x, y + dy); ctx.stroke(); }
    ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(W / 2 - 12 * u, H / 2); ctx.lineTo(W / 2 + 12 * u, H / 2); ctx.moveTo(W / 2, H / 2 - 12 * u); ctx.lineTo(W / 2, H / 2 + 12 * u); ctx.stroke();
    ctx.font = FONTS.mono.replace('{s}', px); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff';
    if (Math.floor(S.t * 1.4) % 2 === 0) { ctx.fillStyle = P.color; ctx.beginPath(); ctx.arc(m * 1.6 + px * 0.5, m * 2.3, px * 0.38, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#ffffff'; ctx.fillText(P.text || 'REC', m * 1.6 + px * 1.3, m * 2.3);
    ctx.textAlign = 'right'; ctx.fillText(`${String(Math.floor(tc / 3600) % 100).padStart(2, '0')}:${String(Math.floor(tc / 60) % 60).padStart(2, '0')}:${String(tc % 60).padStart(2, '0')}`, W - m * 1.6, m * 2.3);
    ctx.strokeRect(W - m * 1.6 - 30 * u, H - m * 2.3 - 7 * u, 28 * u, 14 * u); ctx.fillRect(W - m * 1.6 - 28 * u, H - m * 2.3 - 5 * u, 18 * u, 10 * u);
  },
  hazard(L, e, S) {                       // warning tape bars along the top and bottom
    const P = L.p, { ctx, W, H, u } = S, h = P.size * H, w = h * 0.9, off = (S.t * P.speed * 60 * u) % (w * 2), a0 = clamp(e.k * 3, 0, 1);
    ctx.globalAlpha = a0;
    for (const y0 of [0, H - h]) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, y0, W, h); ctx.clip(); ctx.fillStyle = '#111111'; ctx.fillRect(0, y0, W, h); ctx.fillStyle = P.color;
      for (let x = -h * 2 + off; x < W + h; x += w * 2) { ctx.beginPath(); ctx.moveTo(x, y0 + h); ctx.lineTo(x + w, y0 + h); ctx.lineTo(x + w + h, y0); ctx.lineTo(x + h, y0); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
  },
  halftone(L, e, S) {                     // comic-book dots that grow towards the edges (or the centre)
    const P = L.p, { ctx, W, H, u } = S, sp = P.size * u, a0 = clamp(e.k, 0, 1), cx = P.x * W, cy = P.y * H, far = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
    ctx.fillStyle = P.color; ctx.globalAlpha = clamp(0.85 * a0, 0, 1); ctx.beginPath();
    let row = 0;
    for (let y = -sp; y < H + sp; y += sp * 0.866, row++) for (let x = -sp + (row % 2 ? sp / 2 : 0); x < W + sp; x += sp) {
      const d = Math.hypot(x - cx, y - cy) / far, v = P.style === 'center' ? 1 - smooth(0.0, 0.9, d) : P.style === 'all' ? 0.6 : smooth(0.35, 1, d), r = v * sp * 0.55;
      if (r > 0.5) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
    }
    ctx.fill();
  },
};

// ---------------------------------------------------------------------------------------------- noise tiles (for grain)
const NOISE = {};
function noiseTiles(color) {
  const key = color ? 'c' : 'g';
  if (NOISE[key]) return NOISE[key];
  const out = [];
  for (let k = 0; k < 4; k++) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const cx = c.getContext('2d'), im = cx.createImageData(128, 128), d = im.data;
    for (let i = 0; i < 128 * 128; i++) {
      if (color) { d[i * 4] = hash(i, k * 3 + 1) * 255; d[i * 4 + 1] = hash(i, k * 3 + 2) * 255; d[i * 4 + 2] = hash(i, k * 3 + 3) * 255; }
      else { const v = hash(i, k * 3 + 1) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; }
      d[i * 4 + 3] = 255;
    }
    cx.putImageData(im, 0, 0); out.push(c);
  }
  return (NOISE[key] = out);
}

// ---------------------------------------------------------------------------------------------- the runner
export class FxRunner {
  constructor() { this.cv = {}; this.errors = []; this.cacheKey = ''; this.cacheVal = []; }

  _canvas(key, w, h) {
    let c = this.cv[key];
    if (!c) c = this.cv[key] = document.createElement('canvas');
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return c;
  }

  /** scene.fx + the script's own effects -> resolved layers (cached while neither changes). */
  layersFor(fx, effects, schema) {
    if (typeof fx === 'string') fx = fx === 'none' ? [] : [fx];            // projects saved by an older version stored one word
    if (!Array.isArray(fx) || !fx.length || !schema) return [];
    const key = JSON.stringify(fx) + '|' + (effects ? JSON.stringify(effects) : '');
    if (key !== this.cacheKey) { this.cacheKey = key; this.cacheVal = expandSceneFx(fx, schema, effects || {}); }
    return this.cacheVal;
  }

  /** Draw the layers onto ctx's canvas.  t = seconds into the scene, dur = scene length. */
  render(ctx, W, H, layers, t, dur) {
    if (!layers || !layers.length) return;
    const f = dur > 0 ? t / dur : 0, self = this;
    const S = {
      ctx, W, H, u: W / 720, t, dur, f, tmp: this._canvas('tmp', W, H),
      snap() { const c = S.tmp.getContext('2d'); c.globalCompositeOperation = 'copy'; c.globalAlpha = 1; c.drawImage(ctx.canvas, 0, 0, W, H); },
      chan() { return self._canvas('chan', W, H); },
      small(i, w, h) { return self._canvas('s' + i, w, h); },
    };
    for (const L of layers) {
      const e = envelope(L, f); if (!e || e.k < 0.002) continue;
      const fn = (L.post ? POST : OVER)[L.type]; if (!fn) continue;
      ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      try { fn(L, e, S); } catch (err) { this.errors.push(`${L.type}: ${err && err.message || err}`); }
      ctx.restore();
    }
  }
}

// more building blocks live in fx-more.js (elements, energy, nature, sci-fi, picture looks)
Object.assign(POST, MORE_POST); Object.assign(OVER, MORE_OVER);

export const FX_RENDERERS = { post: Object.keys(POST), over: Object.keys(OVER) };
