// The flash drawn over a blow when it lands (a comic-style starburst, a ring and a few sparks).  Drawn on the finished frame, so it looks the same in 2D and 3D.
const TAU = Math.PI * 2;
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** list: [{ sx, sy, size, k, force, seed }]  (screen pixels; size = pixels per metre there; k = 0..1 along the flash) */
export function drawImpacts(ctx, W, H, list) {
  if (!list || !list.length) return;
  for (const im of list) {
    const k = Math.max(0, Math.min(1, im.k)), grow = 1 - Math.pow(1 - Math.min(1, k * 2.2), 3), fade = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
    const heavy = im.force === 'heavy', R = Math.min(W, H) * 0.5, base = Math.min(im.size * (heavy ? 1.05 : 0.7), R * 0.55) * (0.3 + 0.9 * grow);
    ctx.save();
    ctx.translate(im.sx, im.sy);
    ctx.globalAlpha = Math.max(0, fade);
    // ring
    ctx.lineWidth = Math.max(2, base * 0.08 * (1 - k)); ctx.strokeStyle = heavy ? '#ffd23f' : '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, base * (0.7 + 1.2 * grow), 0, TAU); ctx.stroke();
    // starburst
    const n = heavy ? 14 : 10, rot = hash(im.seed || 1) * TAU;
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = rot + (i / (n * 2)) * TAU, r = i % 2 ? base * 0.42 : base * (0.85 + 0.35 * hash(i + (im.seed || 1) * 3));
      i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, base);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#fff2a8'); g.addColorStop(1, heavy ? '#ff5a1f' : '#ff9a2e');
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = Math.max(1.5, base * 0.04); ctx.strokeStyle = 'rgba(120,30,0,0.65)'; ctx.stroke();
    // sparks
    ctx.strokeStyle = '#fff6c8'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.5, base * 0.05);
    for (let i = 0; i < 8; i++) {
      const a = rot * 1.7 + (i / 8) * TAU + hash(i + 9) * 0.5, r0 = base * (0.9 + 1.1 * grow), r1 = r0 + base * (0.25 + 0.3 * hash(i + 2)) * (1 - k * 0.6);
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
    }
    ctx.restore();
  }
}
