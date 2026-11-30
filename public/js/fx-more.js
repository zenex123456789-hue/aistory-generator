// Visual effects, part 3: more building blocks (elemental, energy, sci-fi, nature and picture looks).
// Same rules as fx.js: every layer is a pure function of (parameters, time) and remembers nothing between frames.
// fx.js merges MORE_POST / MORE_OVER into its own tables.  Nothing here touches the DOM until a layer is drawn,
// so the module can also be imported by the Node tests.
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
const hexMix = (a, b, k) => { const A = rgb(a), B = rgb(b); return '#' + [0, 1, 2].map((i) => Math.round(mix(A[i], B[i], k)).toString(16).padStart(2, '0')).join(''); };
const lerpHex = (a, b, k) => { const A = rgb(a), B = rgb(b); return `rgb(${Math.round(mix(A[0], B[0], k))},${Math.round(mix(A[1], B[1], k))},${Math.round(mix(A[2], B[2], k))})`; };

function jag(x0, y0, x1, y1, segs, amp, s) {                   // a jagged line, the same for the same seed
  const pts = [[x0, y0]], dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  for (let i = 1; i < segs; i++) { const f = i / segs, o = (hash(i, s) - 0.5) * 2 * amp * Math.sin(Math.PI * f); pts.push([x0 + dx * f + nx * o, y0 + dy * f + ny * o]); }
  pts.push([x1, y1]); return pts;
}
function strokePts(ctx, pts, upto = pts.length) { ctx.beginPath(); for (let i = 0; i < upto; i++) i ? ctx.lineTo(pts[i][0], pts[i][1]) : ctx.moveTo(pts[i][0], pts[i][1]); ctx.stroke(); }

/** Run fn once for each screen edge in a frame where x runs along the edge and -y points into the picture.
 *  fn(len, ref, name): len = edge length, ref = the picture size across it. */
function forEdges(ctx, W, H, style, fn) {
  const E = [['bottom', 0, H, 0, W, H], ['top', W, 0, Math.PI, W, H], ['left', 0, 0, Math.PI / 2, H, W], ['right', W, H, -Math.PI / 2, H, W]];
  for (const [name, tx, ty, rot, len, ref] of E) {
    if (style === 'bottom' && name !== 'bottom') continue;
    if (style === 'sides' && name !== 'left' && name !== 'right') continue;
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(rot); fn(len, ref, name); ctx.restore();
  }
}

/** Per-pixel look on a reduced copy of the picture (cheap enough for video), then scaled back up over the frame. */
function pixelPass(S, alpha, fn) {
  const { ctx, W, H } = S, k = Math.min(1, 480 / W), w = Math.max(16, Math.round(W * k)), h = Math.max(16, Math.round(H * k));
  const c = S.small(5, w, h), cc = c.getContext('2d', { willReadFrequently: true });
  cc.globalCompositeOperation = 'copy'; cc.globalAlpha = 1; cc.imageSmoothingEnabled = true; cc.drawImage(ctx.canvas, 0, 0, w, h);
  const im = cc.getImageData(0, 0, w, h); fn(im.data, w, h); cc.putImageData(im, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = clamp(alpha, 0, 1); ctx.drawImage(c, 0, 0, W, H);
}

const LUTS = {};
function lut(name, stops) {                                    // 256 colours blended between the stops
  if (LUTS[name]) return LUTS[name];
  const out = new Uint8Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    const f = (i / 255) * (stops.length - 1), j = Math.min(stops.length - 2, Math.floor(f)), k = f - j, A = rgb(stops[j]), B = rgb(stops[j + 1]);
    for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round(mix(A[c], B[c], k));
  }
  return (LUTS[name] = out);
}

function gearPath(ctx, r, teeth, depth) {                      // a toothed wheel centred on the origin
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU, w = TAU / teeth, pts = [[a - w * 0.28, r - depth], [a - w * 0.18, r], [a + w * 0.18, r], [a + w * 0.28, r - depth]];
    for (const [ang, rad] of pts) { const x = Math.cos(ang) * rad, y = Math.sin(ang) * rad; (i === 0 && ang === pts[0][0]) ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
  }
  ctx.closePath();
}

export const MORE_OVER = {
  // ---------------------------------------------------------------- elements
  flames(L, e, S) {                                            // tongues of fire along the bottom, around the frame, or in a column
    const P = L.p, { ctx, W, H, u, t } = S, a0 = clamp(e.k * 1.4, 0, 1), hk = 0.4 + 0.6 * clamp(e.k * 1.5, 0, 1);
    ctx.globalCompositeOperation = 'lighter';
    const row = (x0, len, ref, scale) => {
      const n = Math.max(5, Math.round(len / (46 * u))), hMax = P.height * ref * hk * scale;
      for (let i = 0; i < n; i++) {
        const r1 = hash(i, P.seed), r2 = hash(i, P.seed + 1), cx = x0 + ((i + 0.5 + (r1 - 0.5) * 0.8) / n) * len, w = (len / n) * (1.5 + r2 * 1.1);
        const fl = 0.55 + 0.3 * Math.sin(t * (5 + r1 * 4) + i * 1.9) + 0.25 * vnoise(t * 3 + i * 5.1, P.seed), h = hMax * (0.45 + 0.55 * r2) * fl, lean = Math.sin(t * 2.3 + i * 0.9) * w * 0.35;
        for (const [col, sw, sh, al] of [[P.color, 1, 1, 0.5], [P.color2, 0.62, 0.74, 0.65], ['#fff4c4', 0.3, 0.46, 0.75]]) {
          const ww = w * sw, hh = h * sh;
          ctx.globalAlpha = a0 * al; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(cx - ww / 2, 0);
          ctx.bezierCurveTo(cx - ww / 2, -hh * 0.45, cx - ww * 0.12 + lean * 0.6, -hh * 0.62, cx + lean, -hh);
          ctx.bezierCurveTo(cx + ww * 0.12 + lean * 0.6, -hh * 0.62, cx + ww / 2, -hh * 0.45, cx + ww / 2, 0); ctx.closePath(); ctx.fill();
        }
      }
      const g = ctx.createLinearGradient(0, 0, 0, -hMax * 0.8); g.addColorStop(0, rgba(P.color, 0.45 * a0)); g.addColorStop(1, rgba(P.color, 0));
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(x0, -hMax * 0.8, len, hMax * 0.8);
    };
    if (P.style === 'aura') { const wd = W * 0.42; ctx.translate(0, P.y * H); row(P.x * W - wd / 2, wd, H, 1); }
    else forEdges(ctx, W, H, P.style, (len, ref, name) => row(0, len, ref, name === 'bottom' ? 1 : 0.6));
  },
  frost(L, e, S) {                                             // ice crystals growing in from the screen edges
    const P = L.p, { ctx, W, H, u, t } = S, g = clamp(e.k * 1.5, 0, 1), reach = P.amount * 0.5;
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.hypot(W, H) * 0.55); v.addColorStop(0, rgba(P.color, 0)); v.addColorStop(1, rgba(P.color, 0.6 * P.amount * g));
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    forEdges(ctx, W, H, 'frame', (len, ref, name) => {
      const n = Math.round(len / (34 * u)), seed = P.seed + (name === 'bottom' ? 0 : name === 'top' ? 11 : name === 'left' ? 23 : 37);
      for (let i = 0; i < n; i++) {
        const r1 = hash(i, seed), r2 = hash(i, seed + 1), x = ((i + 0.5 + (r1 - 0.5) * 0.8) / n) * len, w = (len / n) * (0.7 + r2 * 0.7), h = reach * ref * (0.25 + 0.75 * r2) * easeOut(clamp(g * 1.3 - r1 * 0.3, 0, 1)), lean = (r1 - 0.5) * w * 1.2;
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(P.color, 0.5 * g); ctx.beginPath(); ctx.moveTo(x - w / 2, 0); ctx.lineTo(x + lean, -h); ctx.lineTo(x + w / 2, 0); ctx.closePath(); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba('#ffffff', 0.7 * g); ctx.lineWidth = 1.4 * u; ctx.beginPath(); ctx.moveTo(x - w / 2, 0); ctx.lineTo(x + lean, -h); ctx.lineTo(x + w / 2, 0); ctx.stroke();
        ctx.strokeStyle = rgba(P.color, 0.6 * g); ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + lean, -h); ctx.stroke();
        for (const sg of [-1, 1]) { const bx = x + lean * 0.55, by = -h * 0.55; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + sg * w * 0.9, by - h * 0.28); ctx.stroke(); }
      }
    });
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 30; i++) {                             // glints
      const x = hash(i, P.seed + 5) * W, y = hash(i, P.seed + 6) * H, m = Math.min(x, W - x, y, H - y) / Math.min(W, H); if (m > reach) continue;
      const tw = Math.max(0, Math.sin(t * (2 + hash(i, 9) * 3) + i * 3.1)), r = (3 + tw * 7) * u; ctx.globalAlpha = g * tw; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2 * u;
      ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
    }
  },
  arcs(L, e, S) {                                              // crackling electric arcs jumping around x,y
    const P = L.p, { ctx, W, H, u } = S, cx = P.x * W, cy = P.y * H, R = P.r * Math.min(W, H), a0 = clamp(e.k * 1.3, 0, 1), q = Math.floor(S.t * 14), n = Math.round(P.n);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      if (i > 0 && hash(i + q * 7, P.seed) < 0.25) continue;
      const a1 = hash(i + q * 3, P.seed + 1) * TAU, a2 = a1 + (0.6 + hash(i + q, P.seed + 2) * 2.2) * (hash(i, 4) > 0.5 ? 1 : -1), r1 = R * (0.1 + hash(i + q, P.seed + 3) * 0.9), r2 = R * (0.1 + hash(i + q * 2, P.seed + 4) * 0.9);
      const x0 = cx + Math.cos(a1) * r1, y0 = cy + Math.sin(a1) * r1, x1 = cx + Math.cos(a2) * r2, y1 = cy + Math.sin(a2) * r2, d = Math.hypot(x1 - x0, y1 - y0);
      const pts = jag(x0, y0, x1, y1, 9, d * 0.14, P.seed + i * 5 + q * 17), mid = pts[4];
      const fork = jag(mid[0], mid[1], mid[0] + (hash(i + q, 8) - 0.5) * d, mid[1] + (hash(i + q, 9) - 0.5) * d, 5, d * 0.07, P.seed + i + q);
      for (const [col, ww, al] of [[P.color, 7, 0.22], [P.color, 3, 0.7], ['#ffffff', 1.3, 0.95]]) { ctx.strokeStyle = col; ctx.lineWidth = ww * u * P.width; ctx.globalAlpha = a0 * al; strokePts(ctx, pts); ctx.globalAlpha = a0 * al * 0.7; strokePts(ctx, fork); }
    }
    ctx.globalAlpha = a0 * 0.18; const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.8); g.addColorStop(0, rgba(P.color, 0.7)); g.addColorStop(1, rgba(P.color, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  },
  hexshield(L, e, S) {                                         // a honeycomb energy shield with ripples running across it
    const P = L.p, { ctx, W, H, u, t } = S, cx = P.x * W, cy = P.y * H, R = P.r * Math.min(W, H) * (0.6 + 0.4 * clamp(e.k * 1.4, 0, 1)), s = P.size * u, a0 = clamp(e.k * 1.3, 0, 1), full = P.style === 'full';
    const dw = Math.sqrt(3) * s, dh = 1.5 * s;
    ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
    if (!full) { const g = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, R); g.addColorStop(0, rgba(P.color, 0)); g.addColorStop(1, rgba(P.color, 0.3 * a0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill(); }
    const x0 = full ? -dw : cx - R - dw, x1 = full ? W + dw : cx + R + dw, y0 = full ? -dh : cy - R - dh, y1 = full ? H + dh : cy + R + dh;
    for (let row = 0, y = y0; y < y1; row++, y += dh) {
      for (let x = x0 + (row % 2 ? dw / 2 : 0); x < x1; x += dw) {
        const d = full ? Math.hypot(x - cx, y - cy) / (Math.min(W, H) * 0.7) : Math.hypot(x - cx, y - cy) / R; if (d > 1.02) continue;
        const rip = 0.5 + 0.5 * Math.sin(d * 9 - t * 3.2 + hash(row * 31 + Math.round(x / dw), P.seed) * 0.8), rim = full ? 0 : smooth(0.72, 1, d), lit = Math.pow(rip, 4);
        const a = a0 * (0.14 + 0.55 * lit + 0.5 * rim);
        ctx.beginPath(); for (let k = 0; k < 6; k++) { const an = (k / 6) * TAU + Math.PI / 6; k ? ctx.lineTo(x + Math.cos(an) * s * 0.93, y + Math.sin(an) * s * 0.93) : ctx.moveTo(x + Math.cos(an) * s * 0.93, y + Math.sin(an) * s * 0.93); }
        ctx.closePath(); ctx.globalAlpha = a * 0.28 * (0.3 + lit); ctx.fillStyle = P.color; ctx.fill(); ctx.globalAlpha = a; ctx.strokeStyle = lit > 0.5 ? P.color2 : P.color; ctx.lineWidth = 1.6 * u; ctx.stroke();
      }
    }
    if (!full) { for (const [ww, al] of [[10, 0.18], [4, 0.6], [1.5, 0.95]]) { ctx.globalAlpha = a0 * al; ctx.lineWidth = ww * u; ctx.strokeStyle = ww < 2 ? '#ffffff' : P.color; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke(); } }
  },
  vines(L, e, S) {                                             // vines and leaves growing in from the edge
    const P = L.p, { ctx, W, H, u, t } = S, grow = easeOut(clamp(e.p * 2.2, 0, 1)) * clamp(e.k * 2.5, 0, 1), dark = lerpHex(P.color, '#000000', 0.5), n = Math.round(P.n);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    forEdges(ctx, W, H, P.style, (len, ref, name) => {
      const seed = P.seed + (name === 'bottom' ? 0 : name === 'top' ? 7 : name === 'left' ? 13 : 29), cnt = name === 'bottom' || name === 'top' ? n : Math.max(2, Math.round(n * 0.6));
      for (let i = 0; i < cnt; i++) {
        const r1 = hash(i, seed), r2 = hash(i, seed + 1), r3 = hash(i, seed + 2), x0 = ((i + 0.5 + (r1 - 0.5) * 0.7) / cnt) * len, total = P.len * ref * (0.55 + 0.6 * r2), gr = clamp(grow * 1.25 - r3 * 0.25, 0, 1), steps = 30;
        const pos = (s) => [x0 + Math.sin(s * (5 + r1 * 5) + r2 * 6 + t * 1.2) * 0.04 * ref * Math.min(1, s * 3) + (r3 - 0.5) * s * len * 0.12, -s * total];
        let prev = pos(0);
        for (let k = 1; k <= Math.floor(steps * gr); k++) { const s = k / steps, p = pos(s); ctx.strokeStyle = dark; ctx.lineWidth = (7 - 5 * s) * u; ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); ctx.strokeStyle = P.color; ctx.lineWidth = (3.5 - 2.5 * s) * u; ctx.stroke(); prev = p; }
        for (let k = 3; k < 28; k += 2) {
          const s = k / 30; if (s > gr) break; const p = pos(s), sg = k % 4 === 1 ? 1 : -1, sz = (10 + 12 * (1 - s) * (0.6 + r2 * 0.6)) * u * clamp((gr - s) * 7, 0, 1);
          ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(sg * (0.9 + 0.2 * Math.sin(t * 2 + k))); ctx.fillStyle = k % 3 ? P.color : P.color2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sz * 0.7, -sz * 0.5, sz * 1.5, 0); ctx.quadraticCurveTo(sz * 0.7, sz * 0.5, 0, 0); ctx.fill(); ctx.restore();
        }
      }
    });
  },
  tide(L, e, S) {                                              // a wave of water rising from the bottom, with foam and bubbles
    const P = L.p, { ctx, W, H, u, t } = S, a0 = clamp(e.k * 1.3, 0, 1), lvl = P.level * easeOut(clamp(e.k * 1.6, 0, 1)), amp = (10 + 22 * lvl) * u;
    const surf = (x, ph, k) => H * (1 - lvl * k) + Math.sin(x / W * TAU * 1.5 + t * P.speed * 1.6 + ph) * amp + Math.sin(x / W * TAU * 3.7 - t * P.speed * 2.3 + ph * 2) * amp * 0.45;
    for (const [ph, k, al] of [[2.1, 1.03, 0.45], [0, 1, 0.6]]) {
      ctx.beginPath(); ctx.moveTo(0, H + 2); for (let x = 0; x <= W; x += 8 * u) ctx.lineTo(x, surf(x, ph, k)); ctx.lineTo(W, H + 2); ctx.closePath();
      const top = H * (1 - lvl), g = ctx.createLinearGradient(0, top - amp, 0, H); g.addColorStop(0, rgba(P.color, al * a0)); g.addColorStop(1, rgba(hexMix(P.color, '#001838', 0.65), Math.min(1, (al + 0.25) * a0)));
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fill();
    }
    ctx.strokeStyle = P.color2; ctx.lineWidth = 4 * u; ctx.globalAlpha = a0 * 0.85; ctx.beginPath(); for (let x = 0; x <= W; x += 8 * u) x ? ctx.lineTo(x, surf(x, 0, 1)) : ctx.moveTo(x, surf(x, 0, 1)); ctx.stroke();
    ctx.fillStyle = P.color2; for (let i = 0; i < 26; i++) { const x = hash(i, P.seed) * W, ph = fract(t * 0.25 * (0.5 + hash(i, P.seed + 1)) + hash(i, P.seed + 2)), y0 = surf(x, 0, 1), y = H - (H - y0) * ph; ctx.globalAlpha = a0 * 0.45 * Math.sin(Math.PI * ph); ctx.beginPath(); ctx.arc(x + Math.sin(t * 2 + i) * 6 * u, y, (2 + hash(i, 3) * 5) * u, 0, TAU); ctx.fill(); }
    for (let i = 0; i < 22; i++) { const x = hash(i, P.seed + 7) * W; ctx.globalAlpha = a0 * 0.8; ctx.beginPath(); ctx.arc(x, surf(x, 0, 1) + (hash(i, 2) - 0.5) * 6 * u, (1.5 + hash(i, 5) * 3.5) * u, 0, TAU); ctx.fill(); }
  },
  tornado(L, e, S) {                                           // a swirling funnel of wind and debris whose tip touches down at x,y
    const P = L.p, { ctx, W, H, u, t } = S, a0 = clamp(e.k * 1.3, 0, 1), cx = P.x * W, tipY = P.y * H, top = Math.max(-0.05 * H, tipY - H * 1.0), wTop = P.width * W * 0.5;
    const cxAt = (f) => cx + Math.sin(t * 1.5 + f * 5) * W * 0.03 * (1 - f * 0.4), rAt = (f) => mix(wTop, W * 0.015, Math.pow(f, 0.75)), yAt = (f) => mix(top, tipY, f), m = 36;
    ctx.beginPath(); for (let j = 0; j <= m; j++) { const f = j / m; j ? ctx.lineTo(cxAt(f) - rAt(f), yAt(f)) : ctx.moveTo(cxAt(f) - rAt(f), yAt(f)); } for (let j = m; j >= 0; j--) { const f = j / m; ctx.lineTo(cxAt(f) + rAt(f), yAt(f)); } ctx.closePath();
    const g = ctx.createLinearGradient(0, top, 0, tipY); g.addColorStop(0, rgba(P.color, 0.45 * a0)); g.addColorStop(1, rgba(P.color, 0.2 * a0)); ctx.fillStyle = g; ctx.fill();
    ctx.lineCap = 'round';
    for (let j = 0; j <= m; j++) {
      const f = j / m, rx = rAt(f), ry = rx * 0.2, ph = t * P.speed * 2.2 + f * 7, c = cxAt(f), y = yAt(f);
      ctx.strokeStyle = j % 2 ? '#ffffff' : P.color; ctx.globalAlpha = a0 * (0.3 + 0.25 * Math.sin(f * 20 + t * 3)); ctx.lineWidth = (2 + 4 * (1 - f)) * u;
      ctx.beginPath(); ctx.ellipse(c, y, rx, ry, 0, ph, ph + Math.PI * 0.85); ctx.stroke();
    }
    ctx.fillStyle = '#2a2a2e';
    for (let i = 0; i < 46; i++) {
      const f = 0.05 + hash(i, P.seed) * 0.95, ang = t * P.speed * (1.6 + hash(i, P.seed + 1)) + hash(i, P.seed + 2) * TAU, rx = rAt(f) * (1.05 + hash(i, 5) * 0.3), x = cxAt(f) + Math.cos(ang) * rx, y = yAt(f) + Math.sin(ang) * rx * 0.2;
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang * 2 + i); ctx.globalAlpha = a0 * (Math.sin(ang) > 0 ? 0.95 : 0.5); const sz = (3 + hash(i, 7) * 6) * u; ctx.fillRect(-sz, -sz * 0.4, sz * 2, sz * 0.8); ctx.restore();
    }
    ctx.globalAlpha = a0 * 0.35; const gg = ctx.createRadialGradient(cx, tipY, 0, cx, tipY, W * 0.3); gg.addColorStop(0, rgba(P.color, 0.8)); gg.addColorStop(1, rgba(P.color, 0)); ctx.fillStyle = gg; ctx.fillRect(0, tipY - W * 0.15, W, W * 0.3);
  },
  radar(L, e, S) {                                             // a radar screen: rings, a sweeping beam and blips that glow when it passes
    const P = L.p, { ctx, W, H, u, t } = S, cx = P.x * W, cy = P.y * H, R = P.r * Math.min(W, H), a0 = clamp(e.k * 1.3, 0, 1), sweep = t * 2.4 + P.seed;
    ctx.fillStyle = 'rgba(0,24,8,0.4)'; ctx.globalAlpha = a0; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = P.color; ctx.lineWidth = 1.5 * u;
    for (let i = 1; i <= 4; i++) { ctx.globalAlpha = a0 * (i === 4 ? 0.9 : 0.4); ctx.beginPath(); ctx.arc(cx, cy, (R * i) / 4, 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = a0 * 0.35; ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); for (let i = 0; i < 36; i++) { const a = (i / 36) * TAU, r0 = R * (i % 3 ? 0.95 : 0.9); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); } ctx.stroke();
    for (let i = 0; i < 26; i++) { const a = sweep - (i / 26) * 1.2; ctx.globalAlpha = a0 * 0.5 * Math.pow(1 - i / 26, 1.5); ctx.fillStyle = P.color; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a - 0.06, a + 0.01); ctx.closePath(); ctx.fill(); }
    ctx.globalAlpha = a0; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sweep) * R, cy + Math.sin(sweep) * R); ctx.stroke();
    for (let i = 0; i < Math.round(P.blips); i++) {
      const ang = hash(i, P.seed) * TAU, rad = R * (0.2 + hash(i, P.seed + 1) * 0.75), since = fract((sweep - ang) / TAU), al = Math.pow(1 - since, 2.5);
      ctx.globalAlpha = a0 * (0.1 + 0.9 * al); ctx.fillStyle = i % 4 === 0 ? P.color2 : P.color; ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad, (3 + 5 * al) * u, 0, TAU); ctx.fill();
    }
  },
  slashes(L, e, S) {                                           // bright blade cuts slicing across the picture one after another
    const P = L.p, { ctx, W, H, u } = S, n = Math.round(P.n), D = Math.hypot(W, H);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * 0.7, q = (e.p - t0) / 0.3; if (q < 0 || q > 1.8) continue;
      const ang = (hash(i, P.seed) - 0.5) * 2.2 + (i % 2 ? 0.7 : -0.7), mx = W * (P.x + (hash(i, P.seed + 1) - 0.5) * 0.4), my = H * (P.y + (hash(i, P.seed + 2) - 0.5) * 0.3);
      const half = D * P.len * 0.5, dx = Math.cos(ang), dy = Math.sin(ang), head = easeOut(clamp(q * 2.6, 0, 1)), tail = clamp((q - 0.25) * 1.6, 0, 1), fade = 1 - smooth(0.5, 1.8, q);
      const A = mix(-half, half, tail * 0.5), B = mix(-half, half, head), steps = 14;
      for (const [col, wd, al] of [[P.color2, 3.2, 0.3], [P.color, 1, 0.95]]) {
        ctx.fillStyle = col; ctx.globalAlpha = fade * al;
        ctx.beginPath();
        for (let k = 0; k <= steps; k++) { const s = k / steps, w = Math.pow(Math.sin(Math.PI * s), 0.7) * P.width * u * wd, d = mix(A, B, s); k ? ctx.lineTo(mx + dx * d - dy * w, my + dy * d + dx * w) : ctx.moveTo(mx + dx * d, my + dy * d); }
        for (let k = steps; k >= 0; k--) { const s = k / steps, w = Math.pow(Math.sin(Math.PI * s), 0.7) * P.width * u * wd, d = mix(A, B, s); ctx.lineTo(mx + dx * d + dy * w, my + dy * d - dx * w); }
        ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = fade * 0.4 * smooth(0.3, 0.6, q); ctx.strokeStyle = P.color2; ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.moveTo(mx + dx * A, my + dy * A); ctx.lineTo(mx + dx * B, my + dy * B); ctx.stroke();
    }
  },
  smoke(L, e, S) {                                             // billowing smoke that rises, rolls across, or fills the picture
    const P = L.p, { ctx, W, H, t } = S, a0 = clamp(e.k * 1.3, 0, 1), n = Math.round(10 + 22 * P.density);
    for (let i = 0; i < n; i++) {
      const r1 = hash(i, P.seed), r2 = hash(i, P.seed + 1), r3 = hash(i, P.seed + 2), ph = fract(t * (0.1 + r2 * 0.12) + r1), size = (0.14 + 0.2 * r3) * W * (0.6 + ph * 1.1);
      let x, y;
      if (P.style === 'rise') { x = (r1 * 1.2 - 0.1) * W + Math.sin(t * 0.8 + i) * 0.04 * W; y = H * (1.15 - ph * 1.35); }
      else if (P.style === 'roll') { x = W * (-0.2 + ph * 1.4); y = H * (0.2 + 0.7 * r3) + Math.sin(t + i) * 0.03 * H; }
      else { x = (r1 * 1.1 - 0.05) * W + Math.sin(t * 0.5 + i * 2) * 0.05 * W; y = (r3 * 1.1 - 0.05) * H + Math.cos(t * 0.4 + i) * 0.03 * H; }
      const al = a0 * Math.sin(Math.PI * ph) * (0.3 + 0.35 * P.density) * (P.style === 'fill' ? 0.85 : 1), g = ctx.createRadialGradient(x, y, 0, x, y, size);
      g.addColorStop(0, rgba(P.color, al)); g.addColorStop(0.55, rgba(P.color, al * 0.55)); g.addColorStop(1, rgba(P.color, 0)); ctx.fillStyle = g; ctx.fillRect(x - size, y - size, size * 2, size * 2);
    }
  },
  crystals(L, e, S) {                                          // glowing crystals shooting up from the ground
    const P = L.p, { ctx, W, H, u, t } = S, a0 = clamp(e.k * 1.3, 0, 1), n = Math.round(P.n);
    ctx.lineJoin = 'round';
    forEdges(ctx, W, H, P.style, (len, ref, name) => {
      const seed = P.seed + (name === 'bottom' ? 0 : name === 'top' ? 5 : name === 'left' ? 9 : 17), cnt = name === 'bottom' || name === 'top' ? n : Math.max(2, Math.round(n * 0.55));
      for (let i = 0; i < cnt; i++) {
        const r1 = hash(i, seed), r2 = hash(i, seed + 1), x = ((i + 0.5 + (r1 - 0.5) * 0.7) / cnt) * len, h = P.height * ref * (0.35 + 0.65 * r2) * (name === 'bottom' ? 1 : 0.6) * easeOut(clamp(e.p * 3 - r1 * 0.7, 0, 1)) * clamp(e.k * 2, 0, 1), w = Math.min(len / cnt * 1.4, ref * 0.12) * (0.6 + r2 * 0.6), lean = (r1 - 0.5) * w * 1.4;
        if (h < 2) continue;
        const L0 = [x - w / 2, 0], L1 = [x - w * 0.46 + lean * 0.3, -h * 0.72], T = [x + lean, -h], R1 = [x + w * 0.46 + lean * 0.3, -h * 0.72], R0 = [x + w / 2, 0], C0 = [x, 0], C1 = [x + lean * 0.15, -h * 0.72];
        const glow = ctx.createLinearGradient(0, 0, 0, -h); glow.addColorStop(0, rgba(P.color, 0.0)); glow.addColorStop(1, rgba(P.color2, 0.3 * a0)); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x + lean * 0.4, -h * 0.5, h * 0.55, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a0 * 0.9;
        ctx.fillStyle = lerpHex(P.color, '#ffffff', 0.35); ctx.beginPath(); ctx.moveTo(...L0); ctx.lineTo(...L1); ctx.lineTo(...T); ctx.lineTo(...C1); ctx.lineTo(...C0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = lerpHex(P.color, '#000000', 0.25); ctx.beginPath(); ctx.moveTo(...C0); ctx.lineTo(...C1); ctx.lineTo(...T); ctx.lineTo(...R1); ctx.lineTo(...R0); ctx.closePath(); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(P.color2, 0.8 * a0); ctx.lineWidth = 1.6 * u; ctx.globalAlpha = 1; ctx.beginPath(); ctx.moveTo(...L0); ctx.lineTo(...L1); ctx.lineTo(...T); ctx.lineTo(...R1); ctx.lineTo(...R0); ctx.stroke();
        const sh = Math.max(0, Math.sin(t * 2.2 + i * 1.7)); ctx.globalAlpha = a0 * sh * 0.8; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x - w * 0.18, -h * 0.25); ctx.lineTo(x - w * 0.1 + lean * 0.4, -h * 0.65); ctx.stroke();
      }
    });
  },
  creep(L, e, S) {                                             // darkness and shadow tendrils crawling in from the edges
    const P = L.p, { ctx, W, H, u, t } = S, g = clamp(e.k * 1.4, 0, 1), grow = easeOut(clamp(e.p * 2, 0, 1)) * clamp(e.k * 2.5, 0, 1);
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.2, W / 2, H / 2, Math.hypot(W, H) * 0.55); v.addColorStop(0, rgba(P.color, 0)); v.addColorStop(1, rgba(P.color, 0.88 * P.amount * g)); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    forEdges(ctx, W, H, 'frame', (len, ref, name) => {
      const seed = P.seed + (name === 'bottom' ? 0 : name === 'top' ? 3 : name === 'left' ? 6 : 12), cnt = name === 'bottom' || name === 'top' ? 5 : 8;
      for (let i = 0; i < cnt; i++) {
        const r1 = hash(i, seed), r2 = hash(i, seed + 1), x0 = ((i + 0.5 + (r1 - 0.5) * 0.6) / cnt) * len, total = ref * P.amount * (0.25 + 0.45 * r2) * grow, steps = 22, pts = [];
        for (let k = 0; k <= steps; k++) { const s = k / steps; pts.push([x0 + Math.sin(s * 6 + t * 1.4 + r1 * 9) * 0.05 * ref * s + (r1 - 0.5) * s * 0.1 * len, -s * total]); }
        for (let k = 1; k <= steps; k++) { ctx.strokeStyle = rgba(P.color, 0.92 * g); ctx.lineWidth = (14 - 12 * (k / steps)) * u * (0.6 + r2 * 0.7); ctx.beginPath(); ctx.moveTo(pts[k - 1][0], pts[k - 1][1]); ctx.lineTo(pts[k][0], pts[k][1]); ctx.stroke(); }
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(P.color2, 0.25 * g); ctx.lineWidth = 1.2 * u; strokePts(ctx, pts); ctx.globalCompositeOperation = 'source-over';
      }
    });
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {                              // eyes that blink in the dark
      const x = hash(i, P.seed + 3) * W, y = hash(i, P.seed + 4) * H, m = Math.min(x, W - x, y, H - y) / Math.min(W, H); if (m > 0.2 * P.amount + 0.04) continue;
      const bl = smooth(0.0, 0.1, Math.abs(Math.sin(t * 0.7 + i * 2.3))), sz = (5 + hash(i, 5) * 6) * u; ctx.fillStyle = P.color2; ctx.globalAlpha = g * 0.9 * bl;
      for (const o of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + o * sz * 1.8, y, sz, sz * 0.45, 0, 0, TAU); ctx.fill(); }
    }
  },
  nebula(L, e, S) {                                            // coloured gas clouds and twinkling stars
    const P = L.p, { ctx, W, H, u, t } = S, a0 = clamp(e.k * 1.2, 0, 1), n = Math.round(6 + 8 * P.density);
    ctx.fillStyle = `rgba(4,0,16,${0.4 * P.density * a0})`; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const r1 = hash(i, P.seed), r2 = hash(i, P.seed + 1), r3 = hash(i, P.seed + 2), x = (r1 + Math.sin(t * 0.17 + i * 2) * 0.06) * W, y = (r2 + Math.cos(t * 0.13 + i) * 0.05) * H, R = (0.3 + 0.45 * r3) * W;
      const m = rgb(i % 3 === 0 ? P.color : i % 3 === 1 ? P.color2 : hexMix(P.color, P.color2, 0.5)), g = ctx.createRadialGradient(x, y, 0, x, y, R);
      const al = 0.32 * P.density * a0; g.addColorStop(0, `rgba(${m[0]},${m[1]},${m[2]},${al})`); g.addColorStop(0.5, `rgba(${m[0]},${m[1]},${m[2]},${al * 0.4})`); g.addColorStop(1, `rgba(${m[0]},${m[1]},${m[2]},0)`); ctx.fillStyle = g; ctx.fillRect(x - R, y - R, R * 2, R * 2);
    }
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < Math.round(P.stars); i++) {
      const x = hash(i, P.seed + 5) * W, y = hash(i, P.seed + 6) * H, tw = 0.5 + 0.5 * Math.sin(t * (1 + hash(i, 8) * 3) + i * 5), sz = (0.7 + hash(i, 7) * 1.8) * u;
      ctx.globalAlpha = a0 * (0.25 + 0.75 * tw); ctx.fillRect(x, y, sz, sz);
      if (hash(i, 11) > 0.93) { ctx.globalAlpha = a0 * tw * 0.7; ctx.fillRect(x - sz * 4, y + sz * 0.3, sz * 9, sz * 0.4); ctx.fillRect(x + sz * 0.3, y - sz * 4, sz * 0.4, sz * 9); }
    }
  },
  shards(L, e, S) {                                            // glass or crystal splinters flying out of x,y
    const P = L.p, { ctx, W, H, u } = S, cx = P.x * W, cy = P.y * H, mn = Math.min(W, H), n = Math.round(P.n), go = easeOut(clamp(e.p * 1.5, 0, 1));
    ctx.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      const r1 = hash(i, P.seed), r2 = hash(i, P.seed + 1), r3 = hash(i, P.seed + 2), ang = r1 * TAU, d = go * P.speed * mn * (0.25 + r2 * 0.9), x = cx + Math.cos(ang) * d, y = cy + Math.sin(ang) * d + e.p * e.p * 0.22 * H * r3;
      const al = (1 - smooth(0.55, 1, e.p)) * clamp(e.k * 3, 0, 1), sz = P.size * mn * (0.4 + r3 * 0.9), rot = ang + e.p * (r2 - 0.5) * 14;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = al * 0.5; ctx.fillStyle = P.color; ctx.beginPath(); ctx.moveTo(sz, 0); ctx.lineTo(-sz * 0.55, sz * 0.42); ctx.lineTo(-sz * 0.35, -sz * 0.5); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * 0.9; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5 * u; ctx.stroke();
      ctx.globalAlpha = al * 0.4; ctx.fillStyle = P.color2; ctx.beginPath(); ctx.moveTo(sz, 0); ctx.lineTo(-sz * 0.1, sz * 0.1); ctx.lineTo(-sz * 0.35, -sz * 0.5); ctx.closePath(); ctx.fill(); ctx.restore();
    }
  },
  pillar(L, e, S) {                                            // a column of light standing on the ground at x,y
    const P = L.p, { ctx, W, H, u, t } = S, cx = P.x * W, base = P.y * H, a0 = clamp(e.k * 1.4, 0, 1), w = P.width * W * (0.5 + 0.5 * easeOut(clamp(e.k * 2, 0, 1))) * (1 + 0.06 * Math.sin(t * 9));
    ctx.globalCompositeOperation = 'lighter';
    for (const [k, col, al] of [[3.2, P.color, 0.16], [1.7, P.color, 0.4], [0.8, hexMix(P.color, '#ffffff', 0.5), 0.8], [0.3, '#ffffff', 0.95]]) {
      const g = ctx.createLinearGradient(cx - w * k, 0, cx + w * k, 0); g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.5, rgba(col, al * a0)); g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g; ctx.fillRect(cx - w * k, 0, w * k * 2, base + 4 * u);
    }
    ctx.strokeStyle = P.color2; ctx.lineWidth = 3 * u;
    for (let i = 0; i < 3; i++) { const ph = fract(t * 0.9 + i / 3); ctx.globalAlpha = a0 * (1 - ph); ctx.beginPath(); ctx.ellipse(cx, base, w * (1.3 + ph * 3), w * (0.36 + ph * 0.9), 0, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 36; i++) { const r1 = hash(i, P.seed), ph = fract(t * (0.25 + hash(i, P.seed + 1) * 0.4) + r1); ctx.globalAlpha = a0 * Math.sin(Math.PI * ph); ctx.beginPath(); ctx.arc(cx + (hash(i, P.seed + 2) - 0.5) * w * 2.2, base - ph * base, (1 + hash(i, 4) * 2.5) * u, 0, TAU); ctx.fill(); }
  },
  clouds(L, e, S) {                                            // puffy clouds rushing past (or streaming up as you fall)
    const P = L.p, { ctx, W, H, t } = S, a0 = clamp(e.k * 1.3, 0, 1), n = Math.round(8 + 12 * P.density), puff = [[-1.1, 0.12, 0.8], [-0.5, -0.3, 0.95], [0.25, -0.42, 1], [0.95, -0.08, 0.85], [0.05, 0.12, 1], [-0.45, 0.2, 0.8], [0.6, 0.2, 0.75]];
    for (let i = 0; i < n; i++) {
      const z = hash(i, P.seed), r2 = hash(i, P.seed + 1), r3 = hash(i, P.seed + 2), R = (0.1 + z * 0.2) * W, sp = (0.03 + z * z * 0.2) * P.speed; let x, y;
      if (P.style === 'rush') { x = r2 * W; y = H * (1.3 - fract(t * sp * 1.5 + r3) * 1.7); } else { x = W * (1.3 - fract(t * sp + r2) * 1.7); y = r3 * H; }
      const al = a0 * (0.35 + 0.5 * z);
      for (const [dy, col, k] of [[0.22, P.color2, 0.8], [0, P.color, 1]]) for (const [px, py, pr] of puff) {
        const cx = x + px * R, cy = y + (py + dy) * R * 0.7, rr = pr * R * 0.8, g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr); g.addColorStop(0, rgba(col, al * k)); g.addColorStop(0.6, rgba(col, al * k * 0.6)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
      }
    }
  },
  burst(L, e, S) {                                             // a power-up burst: hot core, jagged energy star and shock rings
    const P = L.p, { ctx, W, H, u, t } = S, cx = P.x * W, cy = P.y * H, a0 = clamp(e.k * 1.4, 0, 1), R = P.r * Math.min(W, H) * (0.4 + 0.6 * easeOut(clamp(e.p * 2.5, 0, 1))), q = Math.floor(t * 16), n = Math.round(P.spikes);
    ctx.globalCompositeOperation = 'lighter';
    for (const [sc, col, al] of [[1, P.color2, 0.5], [0.66, P.color, 0.7]]) {
      ctx.fillStyle = col; ctx.globalAlpha = a0 * al; ctx.beginPath();
      for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU + t * 0.4 * (sc < 1 ? -1 : 1), r = i % 2 ? R * 0.34 * sc : R * sc * (0.75 + hash(i + q * 5, P.seed) * 0.55); i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      ctx.closePath(); ctx.fill();
    }
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.6); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.35, rgba(P.color, 0.7)); g.addColorStop(1, rgba(P.color, 0)); ctx.globalAlpha = a0; ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    ctx.strokeStyle = P.color2; for (let i = 0; i < 2; i++) { const ph = fract(e.p * 1.6 + i * 0.5); ctx.globalAlpha = a0 * (1 - ph) * 0.9; ctx.lineWidth = (7 - 5 * ph) * u; ctx.beginPath(); ctx.arc(cx, cy, R * (0.5 + ph * 1.1), 0, TAU); ctx.stroke(); }
  },
  strobe(L, e, S) {                                            // hard flicker between two looks, like a strobe light or an impact frame
    const P = L.p, { ctx, W, H } = S, on = Math.floor(S.t * P.rate * 2) % 2 === 0, a = clamp(P.amount * e.k, 0, 1);
    if (!on) return;
    if (P.style === 'invert') { ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#ffffff'; }
    else ctx.fillStyle = P.style === 'black' ? '#000000' : P.style === 'color' ? P.color : '#ffffff';
    ctx.globalAlpha = a; ctx.fillRect(0, 0, W, H);
  },
  field(L, e, S) {                                             // magnetic field lines looping between two poles at x,y
    const P = L.p, { ctx, W, H, u, t } = S, cx = P.x * W, cy = P.y * H, R = P.r * Math.min(W, H), a0 = clamp(e.k * 1.3, 0, 1), ax = (P.angle * Math.PI) / 180, ca = Math.cos(ax), sa = Math.sin(ax), n = Math.round(P.n);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let j = 0; j < n; j++) {
      const Lj = R * (0.25 + 0.75 * ((j + 1) / n)), pts = [];
      for (let k = 1; k < 40; k++) { const th = (k / 40) * Math.PI, r = Lj * Math.pow(Math.sin(th), 2), z = r * Math.cos(th), p = r * Math.sin(th); pts.push([z, p]); }
      for (const sg of [1, -1]) {
        ctx.beginPath(); pts.forEach(([z, p], k) => { const x = cx + z * ca - sg * p * sa, y = cy + z * sa + sg * p * ca; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.setLineDash([12 * u, 9 * u]); ctx.lineDashOffset = -t * 50 * u * (j % 2 ? 1 : -1) * sg;
        ctx.strokeStyle = P.color; ctx.globalAlpha = a0 * 0.25; ctx.lineWidth = 5 * u; ctx.stroke(); ctx.globalAlpha = a0 * 0.85; ctx.lineWidth = 1.8 * u; ctx.strokeStyle = j % 2 ? P.color2 : P.color; ctx.stroke(); ctx.setLineDash([]);
      }
    }
    for (const sg of [1, -1]) { const x = cx + sg * R * 0.1 * ca, y = cy + sg * R * 0.1 * sa, g = ctx.createRadialGradient(x, y, 0, x, y, 24 * u); g.addColorStop(0, rgba(sg > 0 ? P.color2 : P.color, 0.95 * a0)); g.addColorStop(1, rgba(P.color, 0)); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(x - 24 * u, y - 24 * u, 48 * u, 48 * u); }
  },
  clockwork(L, e, S) {                                         // a clock face and meshing gears
    const P = L.p, { ctx, W, H, u, t } = S, cx = P.x * W, cy = P.y * H, R = P.r * Math.min(W, H), a0 = clamp(e.k * 1.3, 0, 1), sp = P.speed;
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (P.style !== 'clock') {
      for (const [gx, gy, gr, teeth, dir] of [[-1.05, 0.55, 0.5, 14, 1], [-0.62, 0.98, 0.36, 10, -1], [1.0, -0.62, 0.42, 12, 1], [0.7, -1.0, 0.3, 9, -1], [1.05, 0.7, 0.34, 11, -1]]) {
        ctx.save(); ctx.translate(cx + gx * R, cy + gy * R); ctx.rotate(dir * t * sp * 0.6 / gr * 0.5);
        gearPath(ctx, gr * R, teeth, gr * R * 0.14); ctx.globalAlpha = a0 * 0.14; ctx.fillStyle = P.color; ctx.fill(); ctx.globalAlpha = a0 * 0.8; ctx.strokeStyle = P.color; ctx.lineWidth = 2.4 * u; ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, gr * R * 0.28, 0, TAU); ctx.stroke(); for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(k * Math.PI / 2) * gr * R * 0.72, Math.sin(k * Math.PI / 2) * gr * R * 0.72); ctx.stroke(); } ctx.restore();
      }
    }
    if (P.style !== 'gears') {
      ctx.strokeStyle = P.color2; for (const [rr, ww, al] of [[1, 5, 0.9], [0.92, 1.5, 0.5], [0.12, 4, 0.9]]) { ctx.globalAlpha = a0 * al; ctx.lineWidth = ww * u; ctx.beginPath(); ctx.arc(cx, cy, R * rr, 0, TAU); ctx.stroke(); }
      for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU - Math.PI / 2, big = i % 5 === 0; ctx.globalAlpha = a0 * (big ? 0.95 : 0.4); ctx.lineWidth = (big ? 3.5 : 1.3) * u; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * (big ? 0.78 : 0.86), cy + Math.sin(a) * R * (big ? 0.78 : 0.86)); ctx.lineTo(cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92); ctx.stroke(); }
      const ma = t * sp * 1.2 - Math.PI / 2, ha = ma / 12 + 0.6; ctx.globalAlpha = a0; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5 * u; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ha) * R * 0.48, cy + Math.sin(ha) * R * 0.48); ctx.stroke();
      ctx.lineWidth = 3 * u; ctx.strokeStyle = P.color2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ma) * R * 0.7, cy + Math.sin(ma) * R * 0.7); ctx.stroke();
      ctx.strokeStyle = P.color; ctx.lineWidth = 1.4 * u; const sa = t * sp * 7 - Math.PI / 2; ctx.beginPath(); ctx.moveTo(cx - Math.cos(sa) * R * 0.12, cy - Math.sin(sa) * R * 0.12); ctx.lineTo(cx + Math.cos(sa) * R * 0.82, cy + Math.sin(sa) * R * 0.82); ctx.stroke();
    }
  },
};

export const MORE_POST = {
  posterize(L, e, S) {                                         // a few flat bands of colour, like a screen-printed poster
    const a = clamp(L.p.amount * e.k, 0, 1); if (a < 0.02) return;
    const lv = Math.round(L.p.levels), step = 255 / (lv - 1);
    pixelPass(S, a, (d) => { for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) { const v = clamp((d[i + c] - 128) * 1.15 + 128, 0, 255); d[i + c] = Math.round((v / 255) * (lv - 1)) * step; } });
  },
  thermal(L, e, S) {                                           // heat camera, night vision or x-ray: the picture mapped through a palette
    const a = clamp(L.p.amount * e.k, 0, 1); if (a < 0.02) return;
    const T = L.p.style === 'night' ? lut('night', ['#000a02', '#0c4a1a', '#37ff6a', '#d8ffe0']) : L.p.style === 'xray' ? lut('xray', ['#02060f', '#0a3a78', '#5fb6ff', '#f2fbff']) : lut('heat', ['#06000f', '#3a0a78', '#d4261c', '#ffb01a', '#ffffe6']), inv = L.p.style === 'xray';
    pixelPass(S, a, (d) => { for (let i = 0; i < d.length; i += 4) { let l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; l = clamp((l - 128) * 1.25 + 128, 0, 255); if (inv) l = 255 - l; const k = Math.round(l) * 3; d[i] = T[k]; d[i + 1] = T[k + 1]; d[i + 2] = T[k + 2]; } });
  },
  edges(L, e, S) {                                             // glowing outlines of everything, like a neon blueprint
    const a = clamp(L.p.amount * e.k, 0, 1); if (a < 0.02) return;
    const [r, g, b] = rgb(L.p.color), keep = L.p.keep;
    pixelPass(S, a, (d, w, h) => {
      const l = new Float32Array(w * h); for (let i = 0; i < w * h; i++) l[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, x0 = x > 0 ? i - 1 : i, x1 = x < w - 1 ? i + 1 : i, y0 = y > 0 ? i - w : i, y1 = y < h - 1 ? i + w : i;
        const m = smooth(10, 60, Math.hypot(l[x1] - l[x0], l[y1] - l[y0])), o = i * 4;
        d[o] = clamp(d[o] * keep + r * m + 255 * m * m * 0.35, 0, 255); d[o + 1] = clamp(d[o + 1] * keep + g * m + 255 * m * m * 0.35, 0, 255); d[o + 2] = clamp(d[o + 2] * keep + b * m + 255 * m * m * 0.35, 0, 255);
      }
    });
  },
  swirl(L, e, S) {                                             // twist the picture around x,y like a whirlpool
    const P = L.p, { ctx, W, H } = S, cx = P.x * W, cy = P.y * H, R = P.r * Math.min(W, H), ang = P.angle * clamp(e.k, 0, 1.5), n = 16;
    if (Math.abs(ang) < 0.02) return;
    S.snap();
    for (let i = 0; i < n; i++) {
      const r0 = (R * i) / n, r1 = (R * (i + 1)) / n + 2, th = ang * Math.pow(1 - (i + 0.5) / n, 2);
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r1, 0, TAU); if (r0 > 0) ctx.arc(cx, cy, r0, 0, TAU, true); ctx.clip();
      ctx.translate(cx, cy); ctx.rotate(th); ctx.translate(-cx, -cy); ctx.drawImage(S.tmp, 0, 0); ctx.restore();
    }
  },
  slice(L, e, S) {                                             // cut the picture along a line and slide the halves apart
    const P = L.p, { ctx, W, H, u } = S, cx = P.x * W, cy = P.y * H, ang = (P.angle * Math.PI) / 180, d = [Math.cos(ang), Math.sin(ang)], nr = [-d[1], d[0]], off = P.gap * 0.12 * Math.min(W, H) * easeOut(clamp(e.k * 1.6, 0, 1)), big = Math.hypot(W, H) * 1.5;
    if (off < 0.5) return;
    S.snap(); ctx.fillStyle = P.color2; ctx.fillRect(0, 0, W, H);
    for (const sg of [1, -1]) {
      ctx.save(); ctx.translate(sg * (nr[0] * off * 0.3 + d[0] * off), sg * (nr[1] * off * 0.3 + d[1] * off));
      ctx.beginPath(); ctx.moveTo(cx - d[0] * big, cy - d[1] * big); ctx.lineTo(cx + d[0] * big, cy + d[1] * big); ctx.lineTo(cx + d[0] * big + sg * nr[0] * big, cy + d[1] * big + sg * nr[1] * big); ctx.lineTo(cx - d[0] * big + sg * nr[0] * big, cy - d[1] * big + sg * nr[1] * big); ctx.closePath(); ctx.clip();
      ctx.drawImage(S.tmp, 0, 0); ctx.restore();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(cx, cy); ctx.rotate(ang);
    const gw = off * 0.6 + 5 * u, g = ctx.createLinearGradient(0, -gw, 0, gw); g.addColorStop(0, rgba(P.color, 0)); g.addColorStop(0.5, rgba(P.color, 0.95)); g.addColorStop(1, rgba(P.color, 0)); ctx.fillStyle = g; ctx.fillRect(-big, -gw, big * 2, gw * 2);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(-big, 0); ctx.lineTo(big, 0); ctx.stroke(); ctx.restore();
  },
  bleach(L, e, S) {                                             // bleach bypass: washed-out colour, hard contrast, gritty
    const { ctx, W, H } = S, a = clamp(L.p.amount * e.k, 0, 1); if (a < 0.02) return;
    const c = S.chan(), cc = c.getContext('2d'); cc.globalCompositeOperation = 'copy'; cc.globalAlpha = 1; cc.drawImage(ctx.canvas, 0, 0, W, H); cc.globalCompositeOperation = 'saturation'; cc.fillStyle = '#808080'; cc.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = a * 0.65; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = a; ctx.drawImage(c, 0, 0);
  },
  motionblur(L, e, S) {                                         // a straight smear along a direction, like a fast pan
    const { ctx, W, H } = S, len = L.p.amount * e.k * 0.09 * Math.max(W, H); if (len < 1) return;
    const r = (L.p.dir * Math.PI) / 180, dx = Math.cos(r), dy = Math.sin(r), n = 9; S.snap();
    for (let j = 0; j <= n; j++) { const o = (j / n - 0.5) * len; ctx.globalAlpha = 1 / (j + 1); ctx.drawImage(S.tmp, dx * o, dy * o); }
  },
};
