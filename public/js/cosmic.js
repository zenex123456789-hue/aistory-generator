// Procedural space art (starfield, black hole, planet, nebula) drawn with the 2D canvas API.
// The 2D renderer blits these sprites directly; the 3D engine uploads the very same pictures as glowing
// textures on billboards, so a black hole looks the same in both styles. Everything is generated from
// a few colours and a seed: no image files, nothing downloaded.
// The draw functions paint around the origin (0, 0) inside a square of side S (the stars fill a w x h rect).

export const COSMIC_TYPES = ['blackhole', 'planet', 'nebula'];
/** Width in world units at s = 1 (shared by the 2D and 3D renderers so they agree). */
export const COSMIC_SIZE = { blackhole: 24, planet: 14, nebula: 40 };
export const COSMIC_DEFAULTS = {
  blackhole: ['#ffe6b8', '#ff7a1f'],
  planet: ['#2f6fd0', '#4a9a4a'],
  nebula: ['#7a3cff', '#ff4fa0'],
};

const rgb = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const rgba = (c, a) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; };
const mix = (a, b, k) => {
  const A = rgb(a), B = rgb(b), f = (i) => Math.round(A[i] + (B[i] - A[i]) * k);
  return '#' + [f(0), f(1), f(2)].map((v) => v.toString(16).padStart(2, '0')).join('');
};
function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const tmp = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** Dense starfield: many dim stars, a few bright ones with a soft glow. Transparent background. */
export function drawStarfield(ctx, w, h, seed = 1) {
  const r = rng(seed), k = Math.max(0.6, Math.min(w, h) / 900);
  const n = Math.round((w * h) / 650);
  const tints = ['#ffffff', '#ffffff', '#cfe0ff', '#ffe9c8', '#bcd2ff'];
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, m = r() ** 3;          // most stars are dim
    const rad = (0.45 + 1.5 * m) * k, col = tints[Math.floor(r() * tints.length)];
    ctx.fillStyle = rgba(col, 0.3 + 0.7 * m);
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    if (m > 0.86) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad * 6);
      g.addColorStop(0, rgba(col, 0.35)); g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g; ctx.fillRect(x - rad * 6, y - rad * 6, rad * 12, rad * 12);
    }
  }
}

/** Black hole: dark shadow, bright photon ring, a tilted glowing accretion disk and a lens glow. */
export function drawBlackHole(ctx, S, c1 = COSMIC_DEFAULTS.blackhole[0], c2 = COSMIC_DEFAULTS.blackhole[1]) {
  const R = S / 2, hot = mix(c1, '#ffffff', 0.45), deep = mix(c2, '#3a0a00', 0.55);
  // accretion disk (squashed ring, brighter on the right as if spinning towards us), drawn once on its own layer
  const disk = tmp(S, S), d = disk.getContext('2d');
  d.translate(R, R); d.rotate(-0.1); d.scale(1, 0.2);
  const dg = d.createRadialGradient(0, 0, R * 0.3, 0, 0, R * 0.98);
  dg.addColorStop(0, rgba(hot, 0)); dg.addColorStop(0.1, rgba(hot, 0.85)); dg.addColorStop(0.22, rgba(c1, 0.9));
  dg.addColorStop(0.42, rgba(c2, 0.78)); dg.addColorStop(0.75, rgba(deep, 0.34)); dg.addColorStop(1, rgba(deep, 0));
  d.fillStyle = dg; d.beginPath(); d.arc(0, 0, R * 0.98, 0, Math.PI * 2); d.fill();
  d.setTransform(1, 0, 0, 1, 0, 0);
  d.globalCompositeOperation = 'destination-in';
  const side = d.createLinearGradient(0, 0, S, 0); side.addColorStop(0, 'rgba(0,0,0,0.45)'); side.addColorStop(0.55, 'rgba(0,0,0,1)'); side.addColorStop(1, 'rgba(0,0,0,1)');
  d.fillStyle = side; d.fillRect(0, 0, S, S);
  const back = tmp(S, S), front = tmp(S, S);                // the disk passes behind and in front of the hole
  back.getContext('2d').drawImage(disk, 0, 0); front.getContext('2d').drawImage(disk, 0, 0);
  const cut = (cv, keep) => { const x = cv.getContext('2d'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = '#000'; x.fillRect(0, keep === 'top' ? 0 : R, S, R); };
  cut(back, 'top'); cut(front, 'bottom');
  { // keep the shadow clean: the front half of the disk only shows outside it
    const x = front.getContext('2d'), gg = x.createRadialGradient(R, R, R * 0.28, R, R, R * 0.42);
    x.globalCompositeOperation = 'destination-out'; gg.addColorStop(0, 'rgba(0,0,0,1)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gg; x.fillRect(0, 0, S, S);
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  let g = ctx.createRadialGradient(0, 0, R * 0.12, 0, 0, R);                  // wide lens glow
  g.addColorStop(0, rgba(c2, 0.5)); g.addColorStop(0.35, rgba(c2, 0.2)); g.addColorStop(1, rgba(c2, 0));
  ctx.fillStyle = g; ctx.fillRect(-R, -R, S, S);
  ctx.drawImage(back, -R, -R);
  ctx.globalCompositeOperation = 'source-over';                                 // the shadow itself
  g = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 0.275);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.82, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 0.275, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba(c2, 0.3); ctx.lineWidth = R * 0.11; ctx.beginPath(); ctx.arc(0, 0, R * 0.3, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = rgba(hot, 0.95); ctx.lineWidth = R * 0.03; ctx.shadowColor = rgba(c1, 0.9); ctx.shadowBlur = R * 0.06;
  ctx.beginPath(); ctx.arc(0, 0, R * 0.295, 0, Math.PI * 2); ctx.stroke(); ctx.shadowBlur = 0;
  ctx.strokeStyle = rgba(c2, 0.28); ctx.lineWidth = R * 0.03;                   // lensed arc of the disk bending over the top
  ctx.beginPath(); ctx.ellipse(0, -R * 0.03, R * 0.52, R * 0.36, 0, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
  ctx.drawImage(front, -R, -R);
  ctx.restore();
}

/** Planet: shaded sphere, continents and clouds, a thin bright atmosphere. `base` = ocean/surface, `land` = continents. */
export function drawPlanet(ctx, S, base = COSMIC_DEFAULTS.planet[0], land = COSMIC_DEFAULTS.planet[1], seed = 3) {
  const R = S / 2, r = R * 0.8, atm = mix(base, '#9fd2ff', 0.55), r_ = rng(seed);
  let g = ctx.createRadialGradient(0, 0, r * 0.94, 0, 0, R);                       // atmosphere haze
  g.addColorStop(0, rgba(atm, 0.5)); g.addColorStop(0.35, rgba(atm, 0.16)); g.addColorStop(1, rgba(atm, 0));
  ctx.fillStyle = g; ctx.fillRect(-R, -R, S, S);
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
  g = ctx.createRadialGradient(-r * 0.38, -r * 0.42, r * 0.08, 0, 0, r * 1.15);
  g.addColorStop(0, mix(base, '#ffffff', 0.3)); g.addColorStop(0.5, base); g.addColorStop(1, mix(base, '#000010', 0.72));
  ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2);
  for (let i = 0; i < 6; i++) {                                                   // continents: smooth blobs
    const a = r_() * Math.PI * 2, dist = Math.sqrt(r_()) * r * 0.78, cx = Math.cos(a) * dist, cy = Math.sin(a) * dist, br = r * (0.18 + r_() * 0.26);
    const pts = 9, v = Array.from({ length: pts }, (_, j) => { const aa = (j / pts) * Math.PI * 2, rr = br * (0.55 + r_() * 0.75); return [cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr * 0.78]; });
    const blob = (k) => {
      const P = v.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
      ctx.beginPath(); const m0 = [(P[0][0] + P[pts - 1][0]) / 2, (P[0][1] + P[pts - 1][1]) / 2]; ctx.moveTo(m0[0], m0[1]);
      for (let j = 0; j < pts; j++) { const n = P[(j + 1) % pts], m = [(P[j][0] + n[0]) / 2, (P[j][1] + n[1]) / 2]; ctx.quadraticCurveTo(P[j][0], P[j][1], m[0], m[1]); }
      ctx.closePath();
    };
    ctx.fillStyle = rgba(land, 0.92); blob(1); ctx.fill();
    ctx.fillStyle = rgba(mix(land, '#e6d9a0', 0.45), 0.4); blob(0.55); ctx.fill();
  }
  for (let i = 0; i < 9; i++) {                                                   // soft cloud bands
    const a = r_() * Math.PI * 2, dist = Math.sqrt(r_()) * r * 0.85, cr = r * (0.18 + r_() * 0.3);
    ctx.save(); ctx.translate(Math.cos(a) * dist, Math.sin(a) * dist); ctx.rotate((r_() - 0.5) * 1.2); ctx.scale(1, 0.18 + r_() * 0.1);
    const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, cr); cg.addColorStop(0, `rgba(255,255,255,${0.3 + r_() * 0.2})`); cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg; ctx.fillRect(-cr, -cr, cr * 2, cr * 2); ctx.restore();
  }
  g = ctx.createRadialGradient(r * 0.42, r * 0.46, r * 0.35, r * 0.32, r * 0.36, r * 1.25);   // night side
  g.addColorStop(0, 'rgba(0,0,12,0)'); g.addColorStop(0.55, 'rgba(0,0,12,0.5)'); g.addColorStop(1, 'rgba(0,0,12,0.88)');
  ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
  ctx.strokeStyle = rgba(atm, 0.55); ctx.lineWidth = r * 0.02; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
}

/** Nebula: soft overlapping clouds of two colours. */
export function drawNebula(ctx, S, c1 = COSMIC_DEFAULTS.nebula[0], c2 = COSMIC_DEFAULTS.nebula[1], seed = 5) {
  const R = S / 2, r = rng(seed);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2, dist = Math.sqrt(r()) * R * 0.62, x = Math.cos(a) * dist, y = Math.sin(a) * dist * 0.6, rad = R * (0.2 + r() * 0.34), c = i % 3 === 0 ? mix(c1, c2, 0.5) : i % 2 ? c1 : c2;
    ctx.save(); ctx.translate(x, y); ctx.rotate(r() * 3.14); ctx.scale(1, 0.45 + r() * 0.4);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
    g.addColorStop(0, rgba(c, 0.26)); g.addColorStop(0.55, rgba(c, 0.1)); g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g; ctx.fillRect(-rad, -rad, rad * 2, rad * 2); ctx.restore();
  }
  ctx.restore();
}

/** One call for the 3D engine: paints `kind` into a w x h texture canvas. */
export function drawCosmicTexture(ctx, w, h, kind, c1, c2, seed) {
  if (kind === 'stars') return drawStarfield(ctx, w, h, seed || 1);
  ctx.save(); ctx.translate(w / 2, h / 2);
  if (kind === 'blackhole') drawBlackHole(ctx, w, c1, c2);
  else if (kind === 'planet') drawPlanet(ctx, w, c1, c2, seed || 3);
  else if (kind === 'nebula') drawNebula(ctx, w, c1, c2, seed || 5);
  ctx.restore();
}

// ---- cached sprites for the 2D renderer (drawing them every frame would be far too slow) ----
const SPRITES = new Map();
export function cosmicSprite(kind, c1, c2, seed = 0, size = 512) {
  const a = c1 || COSMIC_DEFAULTS[kind][0], b = c2 || COSMIC_DEFAULTS[kind][1];
  const key = `${kind}|${a}|${b}|${seed}|${size}`;
  let cv = SPRITES.get(key);
  if (!cv) {
    if (SPRITES.size > 24) SPRITES.delete(SPRITES.keys().next().value);
    cv = tmp(size, size); drawCosmicTexture(cv.getContext('2d'), size, size, kind, a, b, seed); SPRITES.set(key, cv);
  }
  return cv;
}
const FIELDS = new Map();
/** A full-frame starfield for the 2D renderer, cached per size. */
export function starCanvas(w, h, seed = 1) {
  w = Math.round(w); h = Math.round(h);
  const key = `${w}x${h}|${seed}`;
  let cv = FIELDS.get(key);
  if (!cv) {
    if (FIELDS.size > 4) FIELDS.delete(FIELDS.keys().next().value);
    cv = tmp(w, h); drawStarfield(cv.getContext('2d'), w, h, seed); FIELDS.set(key, cv);
  }
  return cv;
}
