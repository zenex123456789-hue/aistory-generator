// Captions, HUD counter pill and transition dip drawn on top of the rendered frame (2D canvas).
import { clamp } from './anim.js';

export const CAPTION_FONT = '"Archivo Black", Impact, "Arial Black", sans-serif';
const UI_FONT = 'Poppins, "Segoe UI", Roboto, Arial, sans-serif';
const SERIF = 'Georgia, "Iowan Old Style", "Palatino Linotype", "Times New Roman", serif';

/** Rough per-word timing (seconds relative to scene start) so captions follow the narration. */
export function timeWords(text, total, lead = 0.08, tail = 0.3) {
  const toks = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!toks.length) return [];
  const wt = toks.map(w => Math.max(2.2, w.replace(/[^\p{L}\p{N}]/gu, '').length) + (/[,;:]$/.test(w) ? 2.5 : 0) + (/[.!?…]$/.test(w) ? 5 : 0));
  const sum = wt.reduce((a, b) => a + b, 0);
  const span = Math.max(0.5, total - lead - tail);
  let at = lead;
  return toks.map((w, i) => { const d = (wt[i] / sum) * span; const o = { w, start: at, end: at + d }; at += d; return o; });
}

/** Seconds a narration line needs at normal speaking speed. */
export function estimateDuration(text, rate = 1) {
  const n = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  const punct = (String(text).match(/[,;:.!?…]/g) || []).length;
  return Math.max(2.2, (n / 2.7 + punct * 0.12) / Math.max(0.5, rate) + 0.55);
}

function groupPhrases(words) {
  const groups = []; let cur = [];
  words.forEach((w, i) => {
    cur.push(i);
    if (cur.length >= 4 || /[.!?…,;:]$/.test(w.w) && cur.length >= 2) { groups.push(cur); cur = []; }
  });
  if (cur.length) { if (groups.length && cur.length === 1) groups[groups.length - 1].push(cur[0]); else groups.push(cur); }
  return groups;
}

function isAccent(w, i) {
  const clean = w.replace(/[^\p{L}\p{N}]/gu, '');
  return /[!?]$/.test(w) || (clean.length > 1 && clean === clean.toUpperCase() && /\p{L}/u.test(clean)) || clean.length >= 7 || i % 4 === 1 && clean.length >= 4;
}

function strokeText(ctx, text, x, y, size, fill, strokeW) {
  ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  ctx.lineWidth = strokeW; ctx.strokeStyle = '#000'; ctx.strokeText(text, x, y);
  ctx.fillStyle = fill; ctx.fillText(text, x, y);
}

export function drawCaptions(ctx, W, H, words, t, opts) {
  const mode = opts.captionStyle || 'word';
  if (mode === 'off' || !words.length) return;
  let idx = words.findIndex(w => t >= w.start && t < w.end);
  if (idx < 0) idx = t < words[0].start ? 0 : words.length - 1;
  const accent = opts.accent || '#ffd23f';
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (mode === 'cinema') {
    // documentary subtitles: the whole line in an elegant italic serif, fading in as the scene opens
    const line = words.map((w) => w.w).join(' '), size = W * 0.041, maxW = W * 0.84;
    ctx.font = `italic ${size}px ${SERIF}`;
    const rows = []; let cur = '';
    for (const word of line.split(' ')) { const test = cur ? cur + ' ' + word : word; if (cur && ctx.measureText(test).width > maxW) { rows.push(cur); cur = word; } else cur = test; }
    if (cur) rows.push(cur);
    const a = clamp((t - words[0].start) / 0.45, 0, 1), lh = size * 1.32, y0 = H * 0.665 - ((rows.length - 1) * lh) / 2;
    ctx.globalAlpha = a; ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = size * 0.35;
    rows.forEach((r, i) => ctx.fillText(r, W / 2, y0 + i * lh));
  } else if (mode === 'word') {
    const w = words[idx];
    const age = clamp((t - w.start) / 0.12, 0, 1);
    let size = W * 0.135;
    ctx.font = `${size}px ${CAPTION_FONT}`;
    const maxW = W * 0.9; const mw = ctx.measureText(w.w).width;
    if (mw > maxW) { size *= maxW / mw; ctx.font = `${size}px ${CAPTION_FONT}`; }
    const pop = 1 + 0.16 * (1 - age) * (1 - age);
    ctx.translate(W / 2, H * 0.64); ctx.scale(pop, pop);
    strokeText(ctx, w.w, 0, 0, size, isAccent(w.w, idx) ? accent : '#fff', size * 0.2);
  } else {
    const groups = groupPhrases(words);
    const g = groups.find(gr => gr.includes(idx)) || groups[0];
    let size = W * 0.082;
    ctx.font = `${size}px ${CAPTION_FONT}`;
    const space = ctx.measureText(' ').width;
    const measure = ids => ids.reduce((a, i) => a + ctx.measureText(words[i].w).width, 0) + space * (ids.length - 1);
    let lines = [g];
    if (measure(g) > W * 0.9) { const h = Math.ceil(g.length / 2); lines = [g.slice(0, h), g.slice(h)]; }
    const lh = size * 1.25, y0 = H * 0.13;
    lines.forEach((ids, li) => {
      let x = W / 2 - measure(ids) / 2; const y = y0 + li * lh;
      ctx.textAlign = 'left';
      ids.forEach(i => {
        const cur = i === idx; const ww = ctx.measureText(words[i].w).width;
        strokeText(ctx, words[i].w, x, y, size, cur ? accent : '#fff', size * 0.2);
        x += ww + space;
      });
    });
  }
  ctx.restore();
}

export function drawHud(ctx, W, H, hud, accentHud = '#ffb347') {
  if (!hud || !(hud.label || hud.value)) return;
  if (hud.style === 'readout') return drawReadout(ctx, W, H, hud);
  const x = W * 0.04, y = H * 0.045, h = H * 0.052, pad = W * 0.03;
  ctx.save();
  ctx.font = `${W * 0.034}px ${CAPTION_FONT}`;
  const lw = ctx.measureText(String(hud.label || '')).width;
  ctx.font = `700 ${W * 0.028}px ${UI_FONT}`;
  const vw = ctx.measureText(String(hud.value || '')).width;
  const w = Math.max(W * 0.3, lw + vw + pad * 3);
  ctx.fillStyle = 'rgba(22,22,28,0.82)';
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, h * 0.28) : ctx.rect(x, y, w, h); ctx.fill();
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.font = `${W * 0.034}px ${CAPTION_FONT}`; ctx.fillStyle = accentHud; ctx.fillText(String(hud.label || ''), x + pad, y + h * 0.4);
  ctx.textAlign = 'right'; ctx.font = `700 ${W * 0.028}px ${UI_FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(String(hud.value || ''), x + w - pad, y + h * 0.4);
  const p = clamp(Number(hud.progress) || 0, 0, 1), bx = x + pad, bw = w - pad * 2, by = y + h * 0.78, bh = Math.max(3, h * 0.1);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = '#ff8a3d'; ctx.fillRect(bx, by, bw * p, bh);
  ctx.restore();
}

/** Minimal documentary readout: small spaced caps label, a big serif value, a tiny caption underneath. */
function drawReadout(ctx, W, H, hud) {
  const x = W * 0.06, y = H * 0.36;
  const spaced = (txt) => String(txt || '').toUpperCase().split('').join('\u200A');
  ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = W * 0.018;
  ctx.fillStyle = 'rgba(255,255,255,0.78)'; ctx.font = `600 ${W * 0.022}px ${UI_FONT}`; ctx.fillText(spaced(hud.label), x, y);
  ctx.fillStyle = '#fff'; ctx.font = `${W * 0.074}px ${SERIF}`; ctx.fillText(String(hud.value || ''), x, y + W * 0.082);
  if (hud.sub) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = `500 ${W * 0.016}px ${UI_FONT}`; ctx.fillText(spaced(hud.sub), x, y + W * 0.123); }
  ctx.restore();
}

/** Full-screen scene effects drawn over the picture: vortex | flash | fade | vignette. t = seconds into the scene. */
export function drawFx(ctx, W, H, fx, t, dur) {
  if (!fx || fx === 'none') return;
  ctx.save();
  if (fx === 'vignette') {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.55);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.7)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else if (fx === 'flash') {
    const a = Math.pow(1 - clamp(t / 0.55, 0, 1), 2);
    if (a > 0) { ctx.fillStyle = `rgba(255,255,255,${0.92 * a})`; ctx.fillRect(0, 0, W, H); }
  } else if (fx === 'fade') {
    const k = clamp((t - dur * 0.5) / Math.max(0.2, dur * 0.5), 0, 1);
    if (k > 0) { ctx.fillStyle = `rgba(0,0,0,${k})`; ctx.fillRect(0, 0, W, H); }
  } else if (fx === 'vortex') {
    // streaks of light rushing outwards from a dark centre: falling into a black hole / hyperspace
    const cx = W / 2, cy = H * 0.58, reach = Math.hypot(W, H) * 0.62, inner = Math.min(W, H) * 0.2;
    const open = clamp(t / 0.7, 0, 1);
    ctx.globalAlpha = open;
    const bg = ctx.createRadialGradient(cx, cy, inner * 0.9, cx, cy, reach); bg.addColorStop(0, 'rgba(8,3,2,0.96)'); bg.addColorStop(0.35, 'rgba(40,16,8,0.5)'); bg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    const cols = ['#fff1d0', '#ffc27a', '#ff8a3d', '#ffe3b0'];
    for (let i = 0; i < 170; i++) {
      const h1 = Math.sin(i * 12.9898) * 43758.5453, r1 = h1 - Math.floor(h1), h2 = Math.sin(i * 78.233) * 12345.678, r2 = h2 - Math.floor(h2);
      const ang = r1 * Math.PI * 2 + i * 0.002 * t, speed = 0.35 + r2 * 0.7, ph = (t * speed + r1 * 3.7) % 1;
      const rad = inner + Math.pow(ph, 1.7) * (reach - inner), len = (0.02 + ph * 0.3) * (reach - inner);
      const a0 = rad - len, ca = Math.cos(ang), sa = Math.sin(ang);
      ctx.strokeStyle = cols[i % cols.length]; ctx.globalAlpha = open * Math.sin(Math.PI * ph) * 0.85;
      ctx.lineWidth = (0.6 + ph * 3.4) * (W / 700);
      ctx.beginPath(); ctx.moveTo(cx + ca * Math.max(inner, a0), cy + sa * Math.max(inner, a0)); ctx.lineTo(cx + ca * rad, cy + sa * rad); ctx.stroke();
    }
    ctx.globalAlpha = open; ctx.strokeStyle = 'rgba(255,200,120,0.55)'; ctx.lineWidth = W * 0.012; ctx.shadowColor = 'rgba(255,170,80,0.9)'; ctx.shadowBlur = W * 0.04;
    ctx.beginPath(); ctx.arc(cx, cy, inner, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

export function drawDip(ctx, W, H, t) {
  const a = 1 - clamp(t / 0.16, 0, 1);
  if (a <= 0) return;
  ctx.fillStyle = `rgba(0,0,0,${0.55 * a})`; ctx.fillRect(0, 0, W, H);
}
