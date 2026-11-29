// FLOORS: what the ground of a place is actually made of (roads with lanes and kerbs, pavement slabs, wood planks, tiles,
// carpet, grass, cobbles, sand, snow, a ball court, metal deck plates). One description ("a floor plan": a short list of
// flat rectangles on the ground) is shared by both renderers, so a place looks the same in 2D and in 3D:
//   floorPlan(kind, colour, colour2, options)  -> { base, standH, rects }       (pure data)
//   addFloor3d(builder, plan)                  -> low-poly slabs + patterned quads for the 3D set
//   paintFloor2d(ctx, plan, cam, T, haze)      -> perspective polygons and joints for the flat 2D look
//   paintFloorTexture(ctx, w, h, pat, c1, c2)  -> the small repeating canvas the 3D patterned quads use
// Coordinates are the same world units as the scenery: x sideways, z depth (0 is where the characters stand, negative is
// farther away), so rects have z0 (near edge) > z1 (far edge).

export const FLOOR_KINDS = ['road', 'sidewalk', 'pavement', 'cobble', 'wood', 'tile', 'carpet', 'grass', 'dirt', 'sand', 'snow', 'court', 'metal'];
const FLOOR_SET = new Set(FLOOR_KINDS);
export const isFloorKind = (k) => FLOOR_SET.has(k);

// [main colour, second colour (lines, grout, seams)]
export const FLOOR_DEFAULTS = {
  road: ['#4a4d55', '#f2efe4'], sidewalk: ['#cbc7bc', '#4a4d55'], pavement: ['#bdb9ae', null], cobble: ['#8d8a85', '#5b5853'],
  wood: ['#b07a4e', null], tile: ['#e9e4d8', null], carpet: ['#9a4b4b', null], grass: ['#6fbf5a', '#8fd36f'], dirt: ['#9a7650', '#7d5d3b'],
  sand: ['#e3c488', '#cfae6e'], snow: ['#f1f6fb', '#cfdeef'], court: ['#4a82e0', '#ffffff'], metal: ['#7d8591', '#4a505b'],
};

const rgb = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const hex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const shadeF = (c, k) => { const a = rgb(c); return hex(k < 1 ? a.map((v) => v * k) : a.map((v) => v + (255 - v) * (k - 1))); };
export const mixF = (a, b, k) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * k)); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hs = (i, j) => { let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// world size of one repeat of each pattern (3D texture) and of one cell (2D drawing)
const TILE = { slabs: 3, planks: 2, tiles: 2.4, bricks: 2.4, speckle: 4, grass: 4, panels: 4 };

/**
 * The floor plan for one kind of ground. gc / g2 are the place's ground colours (g2 may be null).
 * o: { room, light, verge, zFar }.  base = colour of the plain earth under and around the plan.
 * standH = height of the surface the characters stand on.
 */
const PLANS = new Map();
export function floorPlan(kind, gc, g2, o = {}) {
  if (!FLOOR_SET.has(kind)) return null;
  const key = [kind, gc, g2, o.room, o.light, o.verge, o.zFar].join('|');
  let plan = PLANS.get(key);
  if (!plan) { if (PLANS.size > 40) PLANS.clear(); plan = buildPlan(kind, gc, g2, o); PLANS.set(key, plan); }
  return plan;
}
function buildPlan(kind, gc, g2, o) {
  const room = !!o.room, X = room ? 14 : 100, zN = room ? 7 : 9, zF = o.zFar ?? (room ? -9 : -100);
  const night = o.light === 'night';
  const verge = o.verge || (night ? '#2f5f3a' : '#6fae5a');
  const R = [], add = (x0, x1, z0, z1, h, c, pat = 'solid', c2) => { R.push({ x0, x1, z0, z1, h, c, pat, c2 }); };
  // a dashed or solid stripe along x at depth z, or across the road (vertical bars) at x
  const dashes = (z, w, len, gap, c, h, from = -48, to = 48) => { for (let x = from; x < to; x += len + gap) add(x, x + len, z + w / 2, z - w / 2, h, c); };
  let base = gc, standH = 0.03;
  switch (kind) {
    case 'road': {
      const asphalt = gc, line = g2 || '#f2efe4';
      base = room ? gc : verge;
      add(-X, X, zN, -9.5, 0.03, asphalt, 'speckle', shadeF(asphalt, 1.22));
      dashes(3.4, 0.14, 2.2, 2.2, line, 0.045); dashes(-4.4, 0.14, 2.2, 2.2, line, 0.045);
      add(-X, X, -8.7, -8.84, 0.045, line, 'solid');
      add(-X, X, -9.5, -9.9, 0.17, '#a9a59b'); add(-X, X, -9.9, -14.5, 0.14, '#cbc7bc', 'slabs', '#aaa69b');
      break;
    }
    case 'sidewalk': {
      const road = g2 || '#4a4d55';
      base = verge; standH = 0.14;
      add(-X, X, -3.35, -10.5, 0.03, road, 'speckle', shadeF(road, 1.22));
      add(-X, X, zN, -3, 0.14, gc, 'slabs', shadeF(gc, 0.82)); add(-X, X, -3, -3.35, 0.17, shadeF(gc, 0.8));
      dashes(-6.9, 0.14, 2.2, 2.2, '#f2c230', 0.045);
      for (let i = 0; i < 6; i++) add(-9.2 + i * 1.0, -8.7 + i * 1.0, -3.5, -10.35, 0.046, '#f4f2ea');
      add(-X, X, -10.5, -10.85, 0.17, shadeF(gc, 0.8)); add(-X, X, -10.85, -16, 0.14, gc, 'slabs', shadeF(gc, 0.82));
      break;
    }
    case 'pavement': add(-X, X, zN, zF, 0.02, gc, 'slabs', g2 || shadeF(gc, 0.8)); break;
    case 'cobble': add(-X, X, zN, zF, 0.03, gc, 'bricks', g2 || shadeF(gc, 0.6)); break;
    case 'wood': base = room ? gc : verge; add(-X, X, zN, zF, 0.03, gc, 'planks', g2 || shadeF(gc, 0.72)); break;
    case 'tile': base = room ? gc : verge; add(-X, X, zN, zF, 0.02, gc, 'tiles', g2 || shadeF(gc, 0.78)); break;
    case 'carpet': base = room ? gc : verge; add(-X, X, zN, zF, 0.03, gc, 'speckle', g2 || shadeF(gc, 1.16)); break;
    case 'grass': add(-X, X, zN, zF, 0.02, gc, 'grass', g2 || shadeF(gc, 1.22)); break;
    case 'dirt': add(-X, X, zN, zF, 0.02, gc, 'speckle', g2 || shadeF(gc, 0.8)); break;
    case 'sand': add(-X, X, zN, zF, 0.02, gc, 'speckle', g2 || shadeF(gc, 0.88)); break;
    case 'snow': add(-X, X, zN, zF, 0.02, gc, 'speckle', g2 || shadeF(gc, 0.9)); break;
    case 'metal': base = room ? gc : '#3b4048'; add(-X, X, zN, zF, 0.03, gc, 'panels', g2 || shadeF(gc, 0.6)); break;
    case 'court': {
      const line = g2 || '#ffffff';
      base = room ? gc : verge; standH = 0.05;
      add(-20, 20, 9, -20, 0.03, shadeF(gc, 0.82));
      add(-14, 14, 5.4, -12.4, 0.05, gc);
      const t = 0.14, x0 = -13.4, x1 = 13.4, zA = 4.8, zB = -11.8;
      add(x0, x1, zA, zA - t, 0.062, line); add(x0, x1, zB + t, zB, 0.062, line); add(x0, x0 + t, zA, zB, 0.062, line); add(x1 - t, x1, zA, zB, 0.062, line);
      add(-t / 2, t / 2, zA, zB, 0.062, line);
      for (const s of [-1, 1]) {   // the two shaded "keys" and their free-throw lines
        const xe = s * x1, xi = s * 8.2;
        add(Math.min(xe, xi), Math.max(xe, xi), -1.9, -1.9 - 5.2, 0.056, shadeF(gc, 0.88));
        add(Math.min(xe, xi), Math.max(xe, xi), -1.9, -1.9 - t, 0.064, line); add(Math.min(xe, xi), Math.max(xe, xi), -7.1 + t, -7.1, 0.064, line);
        add(xi - t / 2, xi + t / 2, -1.9, -7.1, 0.064, line);
      }
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, r = 1.9; add(Math.cos(a) * r - 0.07, Math.cos(a) * r + 0.07, -5.9 + Math.sin(a) * r + 0.07, -5.9 + Math.sin(a) * r - 0.07, 0.064, line); }
      break;
    }
    default: break;
  }
  return { base, standH, rects: R, kind };
}

// ---------- the repeating canvas for 3D patterned quads ----------
export function paintFloorTexture(c, w, h, pat, c1, c2) {
  let a = 1234567; const rnd = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
  c.fillStyle = c1; c.fillRect(0, 0, w, h);
  if (pat === 'slabs' || pat === 'tiles' || pat === 'panels') {
    const n = 2, sw = w / n, g = pat === 'tiles' ? 5 : pat === 'panels' ? 6 : 4;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      c.fillStyle = shadeF(c1, 0.95 + rnd() * 0.1); c.fillRect(i * sw, j * sw, sw, sw);
      if (pat === 'tiles') { c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(i * sw + g, j * sw + g, sw - g * 2, 4); }
      if (pat === 'panels') { c.fillStyle = c2; for (const [dx, dy] of [[14, 14], [sw - 14, 14], [14, sw - 14], [sw - 14, sw - 14]]) { c.beginPath(); c.arc(i * sw + dx, j * sw + dy, 3.5, 0, 6.2832); c.fill(); } }
    }
    c.fillStyle = c2; for (let i = 0; i <= n; i++) { c.fillRect(i * sw - g / 2, 0, g, h); c.fillRect(0, i * sw - g / 2, w, g); }
    c.fillRect(0, 0, g / 2, h); c.fillRect(w - g / 2, 0, g / 2, h); c.fillRect(0, 0, w, g / 2); c.fillRect(0, h - g / 2, w, g / 2);
  } else if (pat === 'planks') {
    const rows = 4, rh = h / rows;
    for (let j = 0; j < rows; j++) {
      c.fillStyle = shadeF(c1, 0.92 + rnd() * 0.16); c.fillRect(0, j * rh, w, rh);
      c.fillStyle = 'rgba(0,0,0,0.1)'; for (let k = 0; k < 4; k++) c.fillRect(rnd() * w, j * rh + 6 + rnd() * (rh - 12), 40 + rnd() * 90, 1.5);
      c.fillStyle = c2; c.fillRect(0, j * rh, w, 2.5); const jx = (j * 97 + 31) % w; c.fillRect(jx, j * rh, 2.5, rh);
    }
  } else if (pat === 'bricks') {
    c.fillStyle = c2; c.fillRect(0, 0, w, h);
    const rows = 4, rh = h / rows, bw = w / 4;
    for (let j = 0; j < rows; j++) for (let i = -1; i < 4; i++) {
      const x = i * bw + (j % 2 ? bw / 2 : 0) + 2, y = j * rh + 2;
      c.fillStyle = shadeF(c1, 0.82 + rnd() * 0.3); c.beginPath(); if (c.roundRect) c.roundRect(x, y, bw - 4, rh - 4, 9); else c.rect(x, y, bw - 4, rh - 4); c.fill();
    }
  } else if (pat === 'grass') {
    for (let i = 0; i < 1100; i++) {
      const x = rnd() * w, y = rnd() * h, l = 5 + rnd() * 8, lean = (rnd() - 0.5) * 5;
      c.strokeStyle = rnd() < 0.5 ? c2 : shadeF(c1, 0.84); c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + lean, y - l); c.stroke();
    }
  } else {   // speckle: sand, snow, dirt, carpet, asphalt
    for (let i = 0; i < 1500; i++) { c.globalAlpha = 0.25 + rnd() * 0.5; c.fillStyle = rnd() < 0.7 ? c2 : shadeF(c1, 0.88); const s = 1.5 + rnd() * 2.5; c.fillRect(rnd() * w, rnd() * h, s, s); }
    c.globalAlpha = 1;
  }
}

// ---------- 3D ----------
/** Add the plan's slabs to a set builder (mk() from sets3d.js). Patterned rects get a textured quad on top of their slab. */
export function addFloor3d(b, plan) {
  for (const r of plan.rects) {
    const w = r.x1 - r.x0, d = r.z0 - r.z1, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    b.box(cx, r.h / 2, cz, w, r.h, d, r.c);
    if (r.pat !== 'solid') { const S = TILE[r.pat] || 3; b.quad(cx, r.h + 0.004, cz, w, d, 'floor', { rx: -Math.PI / 2, u: w / S, v: d / S, pat: r.pat, c1: r.c, c2: r.c2 }); }
  }
}

// ---------- 2D ----------
const CELL = { slabs: [1.5, 1.5], tiles: [1.2, 1.2], panels: [2, 2], bricks: [0.9, 0.45], planks: [3, 0.5] };

/**
 * Paint the plan in flat perspective. cam: { W, H, p (pixels per unit at z 0), hz (horizon y), gy (y of z 0), K (depth squash), x (camera x) }.
 * T(col) re-tints a colour for the time of day, haze(col, z) fades it into the distance.
 */
export function paintFloor2d(ctx, plan, cam, T, haze) {
  const { W, H, p, hz, gy, K, x: cx } = cam;
  const ps = (z) => 1 / (1 + K * (-z)), yz = (z) => hz + (gy - hz) * ps(z), sx = (x, z) => W / 2 + (x - cx) * p * ps(z);
  const quad = (x0, x1, za, zb, fill) => {
    ctx.beginPath(); ctx.moveTo(sx(x0, za), yz(za)); ctx.lineTo(sx(x1, za), yz(za)); ctx.lineTo(sx(x1, zb), yz(zb)); ctx.lineTo(sx(x0, zb), yz(zb)); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
  };
  for (const r of plan.rects) {
    const zn = Math.min(r.z0, 6), zf = Math.max(r.z1, -160);
    if (zn <= zf) continue;
    const yn = yz(zn), yf = yz(zf);
    if (yf > H + 2 || yn < hz - 1) continue;
    const c1 = T(r.c);
    // body, fading into the haze with distance
    const g = ctx.createLinearGradient(0, yn, 0, yf); g.addColorStop(0, haze(c1, zn)); g.addColorStop(1, haze(c1, zf));
    quad(r.x0, r.x1, zn, zf, g);
    if (r.pat === 'solid') continue;
    const c2 = T(r.c2 || shadeF(r.c, 0.8)), zLim = Math.max(zf, -42);
    const cell = CELL[r.pat], sxw = cell ? cell[0] : 1.1, szh = cell ? cell[1] : 0.4;
    const rowStep = r.pat === 'speckle' || r.pat === 'grass' ? 0.6 : szh;
    for (let k = Math.floor(zn / rowStep); (k) * rowStep > zLim - rowStep; k--) {
      const za = Math.min((k + 1) * rowStep, zn), zb = Math.max(k * rowStep, zLim);
      if (za <= zb) continue;
      const pa = ps(za), pb = ps(zb);
      if (yz(zb) > H + 2) break;
      const half = W / 2 / (p * pb) + sxw * 2, lo = Math.max(r.x0, cx - half), hi = Math.min(r.x1, cx + half);
      const i0 = Math.floor(lo / sxw), i1 = Math.ceil(hi / sxw), fade = clamp(-zb / 190, 0, 0.6);
      const lw = Math.max(0.6, 0.03 * p * pa);
      if (r.pat === 'speckle' || r.pat === 'grass') {
        const n = r.pat === 'grass' ? 5 : 4;
        for (let i = i0; i < i1; i++) for (let q = 0; q < n; q++) {
          const hx = hs(i * 7 + q, k), hy = hs(k * 3 + q, i + 11), x = (i + hx) * sxw, z = zb + (za - zb) * hy;
          if (x < r.x0 || x > r.x1) continue;
          const s = Math.max(0.8, (r.pat === 'grass' ? 0.034 : 0.026) * p * ps(z)), X = sx(x, z), Y = yz(z);
          ctx.fillStyle = haze(hx < 0.7 ? c2 : shadeF(c1, 0.9), z);
          if (r.pat === 'grass') ctx.fillRect(X, Y - s * 3.2, s * 0.8, s * 3.2); else ctx.fillRect(X, Y, s * 1.5, s);
        }
        continue;
      }
      // jointed floors: every cell gets its own slight shade, then the joints are drawn on top
      const stagger = r.pat === 'bricks' ? (k % 2 ? 0.5 : 0) : r.pat === 'planks' ? ((k * 0.37) % 1) : 0;
      for (let i = i0 - 1; i < i1; i++) {
        const xa = (i + stagger) * sxw, xb = xa + sxw, v = hs(i, k);
        const xa_ = Math.max(xa, r.x0), xb_ = Math.min(xb, r.x1); if (xa_ >= xb_) continue;
        quad(xa_, xb_, za, zb, haze(shadeF(c1, r.pat === 'tiles' ? 0.97 + v * 0.06 : 0.9 + v * 0.2), zb));
      }
      ctx.strokeStyle = fade > 0.02 ? mixF(c2, haze(c1, zb), fade) : c2; ctx.lineWidth = lw; ctx.beginPath();
      ctx.moveTo(sx(lo, za), yz(za)); ctx.lineTo(sx(hi, za), yz(za));
      for (let i = i0 - 1; i < i1; i++) { const x = (i + stagger) * sxw; if (x < r.x0 || x > r.x1) continue; ctx.moveTo(sx(x, za), yz(za)); ctx.lineTo(sx(x, zb), yz(zb)); }
      ctx.stroke();
    }
  }
}
