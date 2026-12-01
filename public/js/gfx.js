// On-screen graphics, part 2: the renderer.  Draws resolved elements (see gfx-schema.js) on top of a finished frame:
// headlines, tags with pointers, countdowns, meters, gauges, "CHOOSE ONE" cards, charts, clocks, stickers, lists.
// Like the effects, everything is a pure function of (settings, time): nothing is remembered between frames, so
// scrubbing, pausing and video export look identical.
import { resolveGraphic } from './gfx-schema.js';

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, k) => a + (b - a) * k;
const easeOut = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
const easeInOut = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const backOut = (x) => { x = clamp(x, 0, 1); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

const HEAD = '"Archivo Black", Impact, "Arial Black", sans-serif';
const UI = 'Poppins, "Segoe UI", Roboto, Arial, sans-serif';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const RED = '#ff4d4d', GREEN = '#5bd66f';
const TILE_COLORS = ['#ff4d4d', '#3da9ff', '#ffd23f', '#5bd66f'];

/** The top banner takes this much of the height; the HUD pill and phrase captions move down to make room. */
export const BANNER_BOTTOM = 0.125;

const rgba = (hex, a) => { const h = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#ffffff'; return `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${clamp(a, 0, 1)})`; };
const lum = (hex) => { const h = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#ffffff'; return (0.299 * parseInt(h.slice(1, 3), 16) + 0.587 * parseInt(h.slice(3, 5), 16) + 0.114 * parseInt(h.slice(5, 7), 16)) / 255; };
const inkOn = (hex) => (lum(hex) > 0.6 ? '#14141a' : '#ffffff');

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
function fit(ctx, text, family, size, maxW, weight = '') {
  ctx.font = `${weight}${size}px ${family}`;
  const w = ctx.measureText(text).width;
  const s = w > maxW ? size * maxW / w : size;
  ctx.font = `${weight}${s}px ${family}`;
  return s;
}
function wrap(ctx, text, maxW) {
  const out = []; let cur = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const test = cur ? cur + ' ' + word : word;
    if (cur && ctx.measureText(test).width > maxW) { out.push(cur); cur = word; } else cur = test;
  }
  if (cur) out.push(cur);
  return out;
}
function outlined(ctx, text, x, y, fill, strokeW, stroke = '#000') {
  ctx.lineJoin = 'round'; ctx.miterLimit = 2; ctx.lineWidth = strokeW; ctx.strokeStyle = stroke; ctx.strokeText(text, x, y);
  ctx.fillStyle = fill; ctx.fillText(text, x, y);
}
function fmt(v, dec, thousands = true) {
  const s = Math.abs(v).toFixed(dec), [i, f] = s.split('.');
  const body = thousands ? i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : i;
  return (v < 0 && Number(s) !== 0 ? '-' : '') + body + (f ? '.' + f : '');
}
function panel(ctx, x, y, w, h, r, fill = 'rgba(18,18,24,0.86)', line) {
  rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  if (line) { ctx.lineWidth = Math.max(1.5, r * 0.12); ctx.strokeStyle = line; ctx.stroke(); }
}
function shadowed(ctx, W, fn) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = W * 0.02; ctx.shadowOffsetY = W * 0.006; fn(); ctx.restore(); }

// ------------------------------------------------------------------------------------------------ element renderers
// anchor(p, W, H) -> [x, y] the element grows from;  draw(ctx, o) draws it (o = {p, W, H, U, ax, ay, t, tin, prog, lt}).
const R = {
  title: {
    anchor(p, W, H) {
      const X = p.x >= 0 ? p.x : 0.5;
      const Y = p.y >= 0 ? p.y : { card: 0.3, pill: 0.2, lower: 0.8, stamp: 0.42 }[p.style] || 0.3;
      return [p.style === 'lower' && p.x < 0 ? 0.05 * W : X * W, Y * H];
    },
    draw(ctx, o) {
      const { p, W, U, ax, ay } = o, text = p.text || '', sub = p.sub || '';
      ctx.textBaseline = 'middle';
      if (p.style === 'pill') {
        ctx.textAlign = 'center';
        const maxW = W * 0.84, s = fit(ctx, text, HEAD, U * 0.058, maxW - U * 0.08), pad = U * 0.04;
        const tw = ctx.measureText(text).width, h = s * 1.75, w = tw + pad * 2;
        shadowed(ctx, W, () => { rr(ctx, ax - w / 2, ay - h / 2, w, h, h / 2); ctx.fillStyle = '#ffffff'; ctx.fill(); });
        ctx.fillStyle = '#15151b'; ctx.fillText(text, ax, ay + s * 0.03);
        if (sub) { ctx.font = `700 ${U * 0.03}px ${UI}`; const sw = ctx.measureText(sub).width + U * 0.05, sh = U * 0.052; rr(ctx, ax - sw / 2, ay + h / 2 + U * 0.012, sw, sh, sh / 2); ctx.fillStyle = p.color; ctx.fill(); ctx.fillStyle = inkOn(p.color); ctx.fillText(sub, ax, ay + h / 2 + U * 0.012 + sh / 2); }
      } else if (p.style === 'lower') {
        ctx.textAlign = 'left';
        const s = fit(ctx, text, HEAD, U * 0.05, W * 0.8), th = s * 1.2, sh = sub ? U * 0.036 : 0;
        ctx.font = `700 ${sh}px ${UI}`; const sw = sub ? ctx.measureText(sub).width : 0;
        ctx.font = `${s}px ${HEAD}`; const tw = ctx.measureText(text).width;
        const w = Math.max(tw, sw) + U * 0.07, h = th + sh * 1.3 + U * 0.03, x = ax, y = ay - h / 2;
        shadowed(ctx, W, () => panel(ctx, x, y, w, h, U * 0.012, 'rgba(14,14,20,0.88)'));
        ctx.fillStyle = p.color; ctx.fillRect(x, y, U * 0.014, h);
        ctx.fillStyle = '#fff'; ctx.font = `${s}px ${HEAD}`; ctx.fillText(text, x + U * 0.04, y + th * 0.62 + U * 0.01);
        if (sub) { ctx.fillStyle = p.color; ctx.font = `700 ${sh}px ${UI}`; ctx.fillText(sub, x + U * 0.04, y + h - sh * 0.9); }
      } else if (p.style === 'stamp') {
        ctx.textAlign = 'center';
        const s = fit(ctx, text.toUpperCase(), HEAD, U * 0.15, W * 0.8), bw = ctx.measureText(text.toUpperCase()).width + U * 0.08, bh = s * 1.5;
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(-0.13);
        ctx.lineWidth = s * 0.1; ctx.strokeStyle = p.color; rr(ctx, -bw / 2, -bh / 2, bw, bh, s * 0.12); ctx.stroke();
        ctx.fillStyle = p.color; ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = W * 0.015; ctx.fillText(text.toUpperCase(), 0, s * 0.04);
        ctx.restore();
      } else {
        ctx.textAlign = 'center';
        const maxW = W * 0.88; ctx.font = `${U * 0.1}px ${HEAD}`;
        let size = U * 0.1, lines = wrap(ctx, text, maxW);
        while (lines.length > 3 && size > U * 0.05) { size *= 0.88; ctx.font = `${size}px ${HEAD}`; lines = wrap(ctx, text, maxW); }
        lines = lines.slice(0, 4); const lh = size * 1.12;
        lines.forEach((ln, i) => outlined(ctx, ln, ax, ay + (i - (lines.length - 1) / 2) * lh, i === lines.length - 1 && sub ? '#fff' : '#fff', size * 0.2));
        if (sub) { ctx.font = `${size * 0.52}px ${HEAD}`; outlined(ctx, sub, ax, ay + (lines.length / 2) * lh + size * 0.4, p.color, size * 0.12); }
      }
    },
  },

  label: {
    anchor(p, W, H) { return [p.x * W, p.y * H]; },
    draw(ctx, o) {
      const { p, W, H, U, ax, ay, prog } = o, text = p.text || '';
      ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      const s = fit(ctx, text, UI, U * 0.044, W * 0.66, '800 '), tw = ctx.measureText(text).width, h = s * 1.9, w = tw + s * 1.6;
      const [bg, fg] = p.style === 'light' ? ['#ffffff', '#15151b'] : p.style === 'accent' ? [p.color, inkOn(p.color)] : ['rgba(18,18,24,0.9)', '#ffffff'];
      const tx = p.tx * W, ty = p.ty * H;
      if (p.pointer !== 'none') {
        const g = easeOut(prog * 5), ex = mix(ax, tx, g), ey = mix(ay, ty, g), ang = Math.atan2(ty - ay, tx - ax);
        const sx = ax + Math.cos(ang) * Math.min(w / 2, Math.abs((w / 2) / (Math.cos(ang) || 1e-6))) * 0.6, sy = ay + Math.sin(ang) * (h / 2) * 0.6;
        ctx.strokeStyle = p.style === 'dark' ? '#ffffff' : bg; ctx.lineWidth = Math.max(2, U * 0.006); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        if (p.pointer === 'arrow' && g > 0.9) { const a = U * 0.022; ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - Math.cos(ang - 0.45) * a, ty - Math.sin(ang - 0.45) * a); ctx.lineTo(tx - Math.cos(ang + 0.45) * a, ty - Math.sin(ang + 0.45) * a); ctx.closePath(); ctx.fill(); }
        else if (p.pointer === 'line') { ctx.beginPath(); ctx.arc(ex, ey, U * 0.008, 0, TAU); ctx.fillStyle = ctx.strokeStyle; ctx.fill(); }
      }
      shadowed(ctx, W, () => { rr(ctx, ax - w / 2, ay - h / 2, w, h, h * 0.3); ctx.fillStyle = bg; ctx.fill(); });
      ctx.fillStyle = fg; ctx.font = `800 ${s}px ${UI}`; ctx.fillText(text, ax, ay + s * 0.04);
    },
  },

  counter: {
    anchor(p, W, H) { return [(p.x >= 0 ? p.x : 0.5) * W, (p.y >= 0 ? p.y : p.style === 'big' ? 0.3 : 0.2) * H]; },
    draw(ctx, o) {
      const { p, W, U, ax, ay, prog, lt } = o;
      const v = mix(p.from, p.to, clamp(prog / 0.92, 0, 1)), alertOn = p.alert > 0 && v <= p.alert && p.from > p.to;
      const col = alertOn ? RED : '#ffffff', txt = `${p.prefix}${fmt(v, Math.round(p.decimals))}${p.unit ? (/^[%°]/.test(p.unit) ? '' : ' ') + p.unit : ''}`;
      const beat = alertOn ? 1 + 0.06 * Math.sin(lt * 14) : 1;
      ctx.textBaseline = 'middle';
      if (p.style === 'big') {
        ctx.textAlign = 'center';
        const s = fit(ctx, txt, HEAD, U * 0.2 * beat, W * 0.9);
        if (p.label) { ctx.font = `800 ${U * 0.04}px ${UI}`; ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = W * 0.015; ctx.fillText(p.label.toUpperCase().split('').join(' '), ax, ay - s * 0.72); ctx.shadowBlur = 0; }
        ctx.font = `${s}px ${HEAD}`; outlined(ctx, txt, ax, ay, col, s * 0.12);
      } else {
        const w = W * 0.78, h = U * 0.125, x = ax - w / 2, y = ay - h / 2;
        shadowed(ctx, W, () => panel(ctx, x, y, w, h, h * 0.3, 'rgba(18,18,24,0.9)', alertOn ? rgba(RED, 0.9) : undefined));
        ctx.textAlign = 'left'; const ls = fit(ctx, p.label.toUpperCase(), HEAD, U * 0.046, w * 0.5); ctx.fillStyle = alertOn ? RED : p.color; ctx.fillText(p.label.toUpperCase(), x + h * 0.4, ay);
        ctx.textAlign = 'right'; const vs = fit(ctx, txt, HEAD, U * 0.07 * beat, w * 0.5); ctx.fillStyle = col; ctx.fillText(txt, x + w - h * 0.4, ay + vs * 0.02);
      }
    },
  },

  meter: {
    anchor(p, W, H) { return [p.x * W, p.y * H]; },
    draw(ctx, o) {
      const { p, W, H, U, ax, ay, prog } = o, v = mix(p.from, p.to, easeInOut(prog / 0.9));
      const hit = p.target > 0 && v >= p.target;
      ctx.textBaseline = 'middle';
      if (p.orient === 'v') {
        const bw = U * 0.075, bh = H * 0.42, x = ax - bw / 2, y = ay - bh / 2;
        shadowed(ctx, W, () => panel(ctx, x, y, bw, bh, bw * 0.4, 'rgba(18,18,24,0.88)'));
        const pad = bw * 0.14, ih = (bh - pad * 2) * clamp(v, 0, 1);
        rr(ctx, x + pad, y + bh - pad - ih, bw - pad * 2, Math.max(0, ih), bw * 0.3); ctx.fillStyle = hit ? GREEN : p.color; ctx.fill();
        if (p.target > 0) { const ty = y + bh - pad - (bh - pad * 2) * p.target; ctx.fillStyle = '#fff'; ctx.fillRect(x - bw * 0.2, ty - 1.5, bw * 1.4, 3); }
        ctx.textAlign = 'center'; if (p.label) { ctx.font = `800 ${U * 0.032}px ${UI}`; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = W * 0.012; ctx.fillText(p.label.toUpperCase(), ax, y - U * 0.04); ctx.fillText(p.text || `${Math.round(v * 100)}%`, ax, y + bh + U * 0.04); }
      } else {
        const bw = W * 0.76, bh = U * 0.085, x = ax - bw / 2, y = ay - bh / 2;
        ctx.textAlign = 'left'; ctx.font = `${U * 0.048}px ${HEAD}`; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = W * 0.015;
        if (p.label) ctx.fillText(p.label.toUpperCase(), x, y - bh * 0.85);
        ctx.textAlign = 'right'; ctx.fillStyle = hit ? GREEN : '#fff'; ctx.fillText(p.text || `${Math.round(v * 100)}%`, x + bw, y - bh * 0.85); ctx.shadowBlur = 0;
        shadowed(ctx, W, () => panel(ctx, x, y, bw, bh, bh / 2, 'rgba(18,18,24,0.88)'));
        const pad = bh * 0.16, iw = (bw - pad * 2) * clamp(v, 0, 1);
        if (iw > 0.5) { rr(ctx, x + pad, y + pad, Math.max(bh - pad * 2, iw), bh - pad * 2, (bh - pad * 2) / 2); ctx.fillStyle = hit ? GREEN : p.color; ctx.fill(); }
        if (p.target > 0) { const tx = x + pad + (bw - pad * 2) * p.target; ctx.fillStyle = '#fff'; ctx.fillRect(tx - 1.5, y - bh * 0.25, 3, bh * 1.5); }
      }
    },
  },

  gauge: {
    anchor(p, W, H) { return [p.x * W, p.y * H]; },
    draw(ctx, o) {
      const { p, W, U, ax, ay, prog } = o, r = U * 0.19;
      const span = (p.max - p.min) || 1, v = mix(p.from, p.to, easeInOut(prog / 0.9)), k = clamp((v - p.min) / span, 0, 1);
      const a0 = Math.PI * 0.75, sweep = Math.PI * 1.5, ang = a0 + sweep * k;
      shadowed(ctx, W, () => { ctx.beginPath(); ctx.arc(ax, ay, r * 1.14, 0, TAU); ctx.fillStyle = 'rgba(18,18,24,0.9)'; ctx.fill(); });
      ctx.lineCap = 'round'; ctx.lineWidth = r * 0.14;
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.arc(ax, ay, r * 0.86, a0, a0 + sweep); ctx.stroke();
      const hot = k > 0.78 ? RED : p.color; ctx.strokeStyle = hot; ctx.beginPath(); ctx.arc(ax, ay, r * 0.86, a0, ang); ctx.stroke();
      ctx.lineWidth = Math.max(1.5, r * 0.025); ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i <= 10; i++) { const a = a0 + sweep * i / 10, r1 = r * 0.68, r2 = r * (i % 5 === 0 ? 0.6 : 0.64); ctx.beginPath(); ctx.moveTo(ax + Math.cos(a) * r1, ay + Math.sin(a) * r1); ctx.lineTo(ax + Math.cos(a) * r2, ay + Math.sin(a) * r2); ctx.stroke(); }
      ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 0.05; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + Math.cos(ang) * r * 0.78, ay + Math.sin(ang) * r * 0.78); ctx.stroke();
      ctx.beginPath(); ctx.arc(ax, ay, r * 0.07, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `${r * 0.34}px ${HEAD}`; ctx.fillStyle = '#fff'; ctx.fillText(fmt(v, Math.abs(span) <= 10 ? 1 : 0, false), ax, ay + r * 0.42);
      if (p.unit) { ctx.font = `700 ${r * 0.14}px ${UI}`; ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText(p.unit.toUpperCase(), ax, ay + r * 0.64); }
      if (p.label) { ctx.font = `800 ${U * 0.036}px ${UI}`; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = W * 0.012; ctx.fillText(p.label.toUpperCase(), ax, ay + r * 1.14 + U * 0.045); }
    },
  },

  choices: {
    anchor(p, W, H) { return [p.x * W, p.y * H]; },
    draw(ctx, o) {
      const { p, W, U, ax, ay, tin, prog } = o, items = p.items.map((s, i) => ({ s, i })).filter(e => e.s);
      const n = items.length; if (!n) return;
      const cols = n === 4 ? 2 : n, rows = n === 4 ? 2 : 1, gap = U * 0.03;
      const tw = n === 1 ? U * 0.5 : n === 2 ? U * 0.4 : n === 3 ? U * 0.27 : U * 0.36, th = n === 4 ? U * 0.3 : n === 3 ? U * 0.4 : U * 0.42;
      const gw = cols * tw + (cols - 1) * gap, gh = rows * th + (rows - 1) * gap, head = U * 0.1;
      const top = ay - (gh + head) / 2;
      // which tile is lit: the highlight hops round the tiles, slows down and lands on pick
      let lit = -1, locked = false;
      const sp = clamp(prog / 0.62, 0, 1);
      if (p.pick > 0 && p.pick <= 4) {
        const idx = items.findIndex(e => e.i === p.pick - 1);
        if (idx >= 0) {
          if (sp >= 1) { lit = idx; locked = true; }
          else { const total = n * 2 + idx; lit = Math.round(easeOut(sp) * total) % n; }
        }
      } else if (tin > 0.5) lit = Math.floor(prog * n * 6) % n;
      shadowed(ctx, W, () => panel(ctx, ax - gw / 2 - gap * 1.5, top - gap * 0.4, gw + gap * 3, head + gh + gap * 2.4, U * 0.03, 'rgba(14,14,20,0.82)'));
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff'; fit(ctx, (p.title || 'CHOOSE ONE').toUpperCase(), HEAD, U * 0.06, gw); ctx.fillText((p.title || 'CHOOSE ONE').toUpperCase(), ax, top + head * 0.4);
      items.forEach((e, k) => {
        const c = k % cols, r = Math.floor(k / cols);
        const x = ax - gw / 2 + c * (tw + gap), y = top + head + r * (th + gap), colr = p.colors[e.i] || TILE_COLORS[e.i % 4];
        const on = k === lit, dim = locked && !on, grow = on && locked ? 1.06 : 1;
        ctx.save(); ctx.globalAlpha *= dim ? 0.38 : 1; ctx.translate(x + tw / 2, y + th / 2); ctx.scale(grow, grow);
        rr(ctx, -tw / 2, -th / 2, tw, th, U * 0.026); ctx.fillStyle = on ? colr : rgba(colr, 0.55); ctx.fill();
        if (on) { ctx.lineWidth = U * 0.012; ctx.strokeStyle = '#fff'; ctx.stroke(); }
        const ic = p.icons[e.i];
        if (ic) { ctx.font = `${th * 0.38}px ${EMOJI}`; ctx.fillStyle = '#fff'; ctx.fillText(ic, 0, -th * 0.14); }
        ctx.fillStyle = inkOn(colr); const ls = fit(ctx, e.s.toUpperCase(), HEAD, U * 0.04, tw * 0.9); ctx.fillText(e.s.toUpperCase(), 0, ic ? th * 0.24 : 0);
        ctx.restore();
      });
    },
  },

  arrow: {
    anchor(p, W, H) { return [p.x * W, p.y * H]; },
    draw(ctx, o) {
      const { p, W, H, U, ax, ay, tin } = o, tx = p.tx * W, ty = p.ty * H, g = easeOut(tin / 0.6);
      const cx = (ax + tx) / 2 - (ty - ay) * 0.28, cy = (ay + ty) / 2 + (tx - ax) * 0.28;
      const at = (k) => p.style === 'curve' ? [(1 - k) * (1 - k) * ax + 2 * (1 - k) * k * cx + k * k * tx, (1 - k) * (1 - k) * ay + 2 * (1 - k) * k * cy + k * k * ty] : [mix(ax, tx, k), mix(ay, ty, k)];
      const w = p.width * U / 720 * 1.6;
      ctx.strokeStyle = p.color; ctx.fillStyle = p.color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = W * 0.01;
      if (p.style === 'dotted') ctx.setLineDash([w * 0.1, w * 2.2]);
      ctx.beginPath(); const N = 36; for (let i = 0; i <= N; i++) { const [x, y] = at(g * i / N); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); ctx.setLineDash([]);
      if (g > 0.98) { const [bx, by] = at(0.96), ang = Math.atan2(ty - by, tx - bx), a = w * 3.2; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - Math.cos(ang - 0.45) * a, ty - Math.sin(ang - 0.45) * a); ctx.lineTo(tx - Math.cos(ang + 0.45) * a, ty - Math.sin(ang + 0.45) * a); ctx.closePath(); ctx.fill(); }
    },
  },

  frame: {
    anchor(p, W, H) { return [W / 2, H / 2]; },
    draw(ctx, o) {
      const { p, W, H, U, lt, prog } = o, m = W * 0.05, L = W * 0.1, top = H * (o.banner ? BANNER_BOTTOM + 0.015 : 0.05), bot = H * 0.95;
      ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(3, U * 0.008); ctx.lineCap = 'square';
      const corner = (x, y, dx, dy) => { ctx.beginPath(); ctx.moveTo(x, y + dy * L); ctx.lineTo(x, y); ctx.lineTo(x + dx * L, y); ctx.stroke(); };
      corner(m, top, 1, 1); corner(W - m, top, -1, 1); corner(m, bot, 1, -1); corner(W - m, bot, -1, -1);
      if (p.style === 'scan') { const y = top + ((lt * 0.7) % 1) * (bot - top); const g = ctx.createLinearGradient(0, y - H * 0.05, 0, y); g.addColorStop(0, rgba(p.color, 0)); g.addColorStop(1, rgba(p.color, 0.38)); ctx.fillStyle = g; ctx.fillRect(m, y - H * 0.05, W - m * 2, H * 0.05); ctx.fillStyle = rgba(p.color, 0.9); ctx.fillRect(m, y - 1.5, W - m * 2, 3); }
      const text = p.text || (p.style === 'rec' ? 'REC' : ''); if (!text) return;
      ctx.textBaseline = 'middle'; ctx.font = `800 ${U * 0.034}px ${MONO}`;
      const tw = ctx.measureText(text).width, dot = p.style === 'rec' ? U * 0.05 : 0, w = tw + U * 0.06 + dot, h = U * 0.07, x = p.style === 'rec' ? m : (W - w) / 2, y = top + U * 0.03;
      panel(ctx, x, y, w, h, h * 0.25, 'rgba(10,10,14,0.78)');
      if (p.style === 'rec') { ctx.beginPath(); ctx.arc(x + U * 0.04, y + h / 2, U * 0.014, 0, TAU); ctx.fillStyle = Math.floor(lt * 2) % 2 ? 'rgba(255,60,60,0.25)' : RED; ctx.fill(); }
      ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.fillText(text, x + U * 0.03 + dot, y + h / 2 + 1);
    },
  },

  chart: {
    anchor(p, W, H) { return [p.x * W, p.y * H]; },
    draw(ctx, o) {
      const { p, W, U, ax, ay, tin } = o, vals = p.values; if (!vals.length) return;
      const w = W * 0.84, h = U * 0.54, x = ax - w / 2, y = ay - h / 2, head = p.title ? U * 0.085 : U * 0.02, padB = U * 0.08, pad = U * 0.04;
      shadowed(ctx, W, () => panel(ctx, x, y, w, h, U * 0.03, 'rgba(14,14,20,0.9)'));
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      if (p.title) { const s = fit(ctx, p.title.toUpperCase(), HEAD, U * 0.05, w - pad * 2); ctx.fillStyle = '#fff'; ctx.fillText(p.title.toUpperCase(), x + pad, y + head * 0.55); }
      const cx0 = x + pad, cw = w - pad * 2, cy0 = y + head, ch = h - head - padB;
      const lo = Math.min(0, ...vals), hi = Math.max(...vals, lo + 1e-9), rng = hi - lo || 1;
      const Y = (v) => cy0 + ch - ((v - lo) / rng) * ch, base = Y(0), n = vals.length, slot = cw / n;
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx0, base); ctx.lineTo(cx0 + cw, base); ctx.stroke();
      const grow = (i) => easeOut((tin - 0.15 - i * 0.09) / 0.5);
      ctx.textAlign = 'center';
      if (p.style === 'line') {
        const pts = vals.map((v, i) => [cx0 + slot * (i + 0.5), Y(v)]), reveal = clamp((tin - 0.1) / (0.35 + n * 0.09), 0, 1) * (n - 1);
        ctx.strokeStyle = p.color; ctx.lineWidth = U * 0.011; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath();
        for (let i = 0; i < n; i++) { if (i > reveal + 1e-6) break; let [px, py] = pts[i]; if (i > reveal - 1 && i > Math.floor(reveal)) { const f = reveal - Math.floor(reveal), [qx, qy] = pts[i - 1]; px = mix(qx, px, f); py = mix(qy, py, f); } i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        ctx.stroke();
        pts.forEach(([px, py], i) => { if (i > reveal) return; ctx.beginPath(); ctx.arc(px, py, U * 0.016, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); });
      } else {
        vals.forEach((v, i) => {
          const g = grow(i), bw = slot * 0.62, bx = cx0 + slot * i + (slot - bw) / 2, top = mix(base, Y(v), g);
          rr(ctx, bx, Math.min(top, base), bw, Math.max(1, Math.abs(base - top)), bw * 0.16); ctx.fillStyle = i === vals.indexOf(Math.max(...vals)) ? p.color : rgba(p.color, 0.62); ctx.fill();
          if (g > 0.85) { ctx.font = `800 ${U * 0.034}px ${UI}`; ctx.fillStyle = '#fff'; ctx.fillText(fmt(v, Number.isInteger(v) ? 0 : 1), bx + bw / 2, Math.min(top, base) - U * 0.025); }
        });
      }
      ctx.font = `700 ${U * 0.032}px ${UI}`; ctx.fillStyle = 'rgba(255,255,255,0.8)';
      vals.forEach((v, i) => { const lb = p.labels[i]; if (lb) ctx.fillText(lb, cx0 + slot * (i + 0.5), y + h - padB * 0.45, slot * 0.96); });
    },
  },

  clock: {
    anchor(p, W, H) { return [p.x * W, p.y * H]; },
    draw(ctx, o) {
      const { p, W, U, ax, ay, prog } = o, r = U * 0.17, h = mix(p.from, p.to, easeInOut(prog / 0.92));
      shadowed(ctx, W, () => { ctx.beginPath(); ctx.arc(ax, ay, r, 0, TAU); ctx.fillStyle = 'rgba(14,14,20,0.9)'; ctx.fill(); });
      ctx.strokeStyle = p.color; ctx.lineWidth = r * 0.07; ctx.beginPath(); ctx.arc(ax, ay, r * 0.96, 0, TAU); ctx.stroke();
      ctx.lineCap = 'round';
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU - Math.PI / 2, r1 = r * (i % 3 === 0 ? 0.74 : 0.82), r2 = r * 0.9; ctx.lineWidth = r * (i % 3 === 0 ? 0.055 : 0.03); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.moveTo(ax + Math.cos(a) * r1, ay + Math.sin(a) * r1); ctx.lineTo(ax + Math.cos(a) * r2, ay + Math.sin(a) * r2); ctx.stroke(); }
      const ha = ((h % 12) / 12) * TAU - Math.PI / 2, ma = ((((h * 60) % 60) + 60) % 60 / 60) * TAU - Math.PI / 2;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 0.085; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + Math.cos(ha) * r * 0.5, ay + Math.sin(ha) * r * 0.5); ctx.stroke();
      ctx.lineWidth = r * 0.055; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + Math.cos(ma) * r * 0.72, ay + Math.sin(ma) * r * 0.72); ctx.stroke();
      ctx.beginPath(); ctx.arc(ax, ay, r * 0.07, 0, TAU); ctx.fillStyle = p.color; ctx.fill();
      if (p.label) { ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${U * 0.036}px ${UI}`; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = W * 0.012; ctx.fillText(p.label.toUpperCase(), ax, ay + r + U * 0.05); }
    },
  },

  sticker: {
    anchor(p, W, H) { return [p.x * W, p.y * H]; },
    draw(ctx, o) {
      const { p, W, U, ax, ay, tin, lt } = o, size = U * 0.3;
      ctx.translate(ax, ay + Math.sin(lt * 3) * U * 0.008); ctx.rotate(p.spin * lt * Math.PI + Math.sin(lt * 2.2) * 0.04);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${size}px ${EMOJI}`; ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = W * 0.02; ctx.shadowOffsetY = W * 0.008;
      ctx.fillText(p.icon, 0, 0);
    },
  },

  list: {
    anchor(p, W, H) { return [p.x * W, p.y * H]; },
    draw(ctx, o) {
      const { p, W, U, ax, ay, tin, prog } = o, items = p.items.filter(Boolean), n = items.length; if (!n) return;
      const w = W * 0.86, lh = U * 0.1, head = p.title ? U * 0.11 : U * 0.03, h = head + n * lh + U * 0.04, x = ax - w / 2, y = ay - h / 2;
      shadowed(ctx, W, () => panel(ctx, x, y, w, h, U * 0.03, 'rgba(14,14,20,0.9)'));
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      if (p.title) { fit(ctx, p.title.toUpperCase(), HEAD, U * 0.058, w - U * 0.08); ctx.fillStyle = p.color; ctx.fillText(p.title.toUpperCase(), x + U * 0.04, y + head * 0.55); }
      const stagger = Math.min(0.5, 0.9 / n);
      items.forEach((s, i) => {
        const a = easeOut((tin - 0.2 - i * stagger) / 0.35); if (a <= 0) return;
        const iy = y + head + (i + 0.5) * lh;
        ctx.save(); ctx.globalAlpha *= a; ctx.translate((1 - a) * -U * 0.05, 0);
        const mark = p.style === 'number' ? `${i + 1}` : p.style === 'check' ? '✓' : '•';
        ctx.fillStyle = p.style === 'check' ? GREEN : p.color; ctx.font = `${U * 0.058}px ${HEAD}`; ctx.fillText(mark, x + U * 0.04, iy);
        ctx.fillStyle = '#fff'; fit(ctx, s, UI, U * 0.05, w - U * 0.17, '700 '); ctx.fillText(s, x + U * 0.11, iy);
        ctx.restore();
      });
    },
  },

  // A ghost copy of an object standing on a projector base: translucent fill, glowing outline, scanlines that
  // crawl upwards, a bright sweep, rings under it, and a tag chip.  Everything is a function of time `lt`.
  hologram: {
    anchor(p, W, H) { return [p.x * W, p.y * H]; },
    draw(ctx, o) {
      const { p, W, U, ax, ay, tin, lt } = o, h = U * 0.5, glitch = p.style === 'glitch', scan = p.style !== 'solid';
      const a = easeOut(tin / 0.5), col = p.color;
      // slow flicker (stronger when "glitch"): a few dips in brightness and the odd sideways jump
      const fl = 0.86 + 0.14 * Math.sin(lt * 23) * Math.sin(lt * 7.3 + 1) + (glitch && Math.sin(lt * 31) * Math.sin(lt * 13) > 0.9 ? -0.35 : 0);
      const jump = glitch && (lt * 2.3) % 1 < 0.07 ? Math.sin(lt * 90) * h * 0.04 : 0;
      ctx.translate(ax, ay);
      const bob = Math.sin(lt * 2.1) * h * 0.012;
      const gy = h * 0.5 + h * 0.07;                         // y of the base disc (shapes stand on y = h/2)

      // base: two ellipses and a pulsing ring, plus the beam of light going up
      ctx.save(); ctx.globalAlpha *= a * fl;
      const beam = ctx.createLinearGradient(0, gy, 0, -h * 0.5);
      beam.addColorStop(0, rgba(col, 0.32)); beam.addColorStop(1, rgba(col, 0));
      ctx.beginPath(); ctx.moveTo(-h * 0.33, gy); ctx.lineTo(-h * 0.2, -h * 0.52); ctx.lineTo(h * 0.2, -h * 0.52); ctx.lineTo(h * 0.33, gy); ctx.closePath(); ctx.fillStyle = beam; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, gy, h * 0.4, h * 0.09, 0, 0, TAU); ctx.fillStyle = rgba(col, 0.2); ctx.fill();
      ctx.lineWidth = Math.max(1.5, h * 0.012); ctx.strokeStyle = rgba(col, 0.95); ctx.stroke();
      const pr = (lt * 0.8) % 1;
      ctx.beginPath(); ctx.ellipse(0, gy, h * (0.18 + 0.3 * pr), h * (0.04 + 0.055 * pr), 0, 0, TAU); ctx.strokeStyle = rgba(col, 0.8 * (1 - pr)); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, gy, h * 0.27, h * 0.06, 0, 0, TAU); ctx.strokeStyle = rgba(col, 0.5); ctx.stroke();
      ctx.restore();

      // the ghost itself
      ctx.save(); ctx.translate(jump, bob); ctx.globalAlpha *= a * fl;
      ctx.shadowColor = col; ctx.shadowBlur = h * 0.08;
      holoPath(ctx, p.shape, h);
      const body = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
      body.addColorStop(0, rgba(col, 0.16)); body.addColorStop(1, rgba(col, 0.4));
      ctx.fillStyle = 'rgba(4,14,26,0.34)'; ctx.fill();          // a dark under-layer keeps the ghost readable on pale backgrounds
      ctx.fillStyle = body; ctx.fill();
      ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, h * 0.016); ctx.strokeStyle = rgba(col, 0.98); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.save(); holoPath(ctx, p.shape, h); ctx.clip();
      if (scan) {
        // horizontal scanlines drifting upwards, and one brighter band sweeping up and down
        const gap = Math.max(3, h * 0.026), off = (lt * h * 0.22) % gap;
        ctx.fillStyle = rgba(col, 0.26);
        for (let y = h * 0.5 - off; y > -h * 0.55; y -= gap) ctx.fillRect(-h * 0.6, y, h * 1.2, Math.max(1, gap * 0.34));
        const sy = -h * 0.5 + ((lt * 0.55) % 1) * h, band = ctx.createLinearGradient(0, sy - h * 0.09, 0, sy + h * 0.09);
        band.addColorStop(0, rgba(col, 0)); band.addColorStop(0.5, rgba('#ffffff', 0.55)); band.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = band; ctx.fillRect(-h * 0.6, sy - h * 0.09, h * 1.2, h * 0.18);
      }
      ctx.restore();
      // inner wireframe lines
      ctx.beginPath(); holoInner(ctx, p.shape, h); ctx.lineWidth = Math.max(1.2, h * 0.009); ctx.strokeStyle = rgba(col, 0.7); ctx.stroke();
      if (glitch && (lt * 1.7) % 1 < 0.1) {        // a stripe of the picture shifted sideways
        const sy = -h * 0.35 + ((lt * 5.1) % 1) * h * 0.7;
        ctx.save(); ctx.beginPath(); ctx.rect(-h, sy, h * 2, h * 0.07); ctx.clip(); ctx.translate(h * 0.06, 0);
        holoPath(ctx, p.shape, h); ctx.fillStyle = rgba(col, 0.45); ctx.fill(); ctx.restore();
      }
      ctx.restore();

      // tag chip above the ghost, with a small line down to it
      if (p.tag) {
        const k = easeOut((tin - 0.15) / 0.4); if (k <= 0) return;
        ctx.save(); ctx.globalAlpha *= k;
        const fs = U * 0.04, ty = -h * 0.5 - U * 0.1 * (0.6 + 0.4 * k);
        ctx.font = `700 ${fs}px ${MONO}`; const tw = ctx.measureText(p.tag.toUpperCase()).width, w = tw + fs * 2.3, hh = fs * 1.9;
        ctx.beginPath(); ctx.moveTo(0, ty + hh / 2); ctx.lineTo(0, -h * 0.5 - h * 0.02); ctx.lineWidth = Math.max(1.5, fs * 0.08); ctx.strokeStyle = rgba(col, 0.8); ctx.stroke();
        shadowed(ctx, W, () => panel(ctx, -w / 2, ty - hh / 2, w, hh, hh * 0.3, 'rgba(8,16,24,0.88)', rgba(col, 0.95)));
        ctx.beginPath(); ctx.arc(-w / 2 + fs * 0.85, ty, fs * 0.2, 0, TAU); ctx.fillStyle = (lt * 2.5) % 1 < 0.6 ? col : rgba(col, 0.25); ctx.fill();
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = col; ctx.fillText(p.tag.toUpperCase(), -w / 2 + fs * 1.35, ty + fs * 0.04);
        ctx.restore();
      }
    },
  },
};

// Hologram shapes, drawn in units of h (the height; they stand on y = +0.5h and are centred on x = 0).
function sub(ctx, x, y, w, h, r) { if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
function holoPath(ctx, shape, h) {
  const c = ctx; c.beginPath();
  const X = (v) => v * h;
  switch (shape) {
    case 'ball': c.moveTo(X(0.34), 0.0); c.arc(0, 0.0, X(0.34), 0, TAU); break;
    case 'cube': { const s = X(0.34); c.moveTo(0, -s * 1.12); c.lineTo(s * 0.97, -s * 0.56); c.lineTo(s * 0.97, s * 0.56); c.lineTo(0, s * 1.12); c.lineTo(-s * 0.97, s * 0.56); c.lineTo(-s * 0.97, -s * 0.56); c.closePath(); break; }
    case 'house': c.moveTo(X(-0.38), X(-0.04)); c.lineTo(0, X(-0.38)); c.lineTo(X(0.38), X(-0.04)); c.lineTo(X(0.3), X(-0.04)); c.lineTo(X(0.3), X(0.5)); c.lineTo(X(-0.3), X(0.5)); c.lineTo(X(-0.3), X(-0.04)); c.closePath(); break;
    case 'car':
      sub(c, X(-0.46), X(0.2), X(0.92), X(0.22), X(0.07));
      c.moveTo(X(-0.28), X(0.2)); c.lineTo(X(-0.17), X(0.02)); c.lineTo(X(0.17), X(0.02)); c.lineTo(X(0.32), X(0.2)); c.closePath();
      c.moveTo(X(-0.24) + X(0.09), X(0.42)); c.arc(X(-0.26), X(0.42), X(0.09), 0, TAU);
      c.moveTo(X(0.26) + X(0.09), X(0.42)); c.arc(X(0.26), X(0.42), X(0.09), 0, TAU); break;
    case 'rocket':
      c.moveTo(0, X(-0.5)); c.bezierCurveTo(X(0.22), X(-0.3), X(0.21), X(0.1), X(0.14), X(0.3)); c.lineTo(X(-0.14), X(0.3)); c.bezierCurveTo(X(-0.21), X(0.1), X(-0.22), X(-0.3), 0, X(-0.5)); c.closePath();
      c.moveTo(X(0.15), X(0.08)); c.lineTo(X(0.32), X(0.4)); c.lineTo(X(0.14), X(0.3)); c.closePath();
      c.moveTo(X(-0.15), X(0.08)); c.lineTo(X(-0.32), X(0.4)); c.lineTo(X(-0.14), X(0.3)); c.closePath();
      c.moveTo(X(-0.08), X(0.3)); c.lineTo(0, X(0.5)); c.lineTo(X(0.08), X(0.3)); c.closePath(); break;
    case 'star': { const R0 = X(0.44), r0 = X(0.18); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? r0 : R0; i ? c.lineTo(Math.cos(a) * r, X(0.04) + Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, X(0.04) + Math.sin(a) * r); } c.closePath(); break; }
    default: // figure
      c.moveTo(X(0.11), X(-0.36)); c.arc(0, X(-0.36), X(0.11), 0, TAU);
      sub(c, X(-0.15), X(-0.22), X(0.3), X(0.3), X(0.06));
      sub(c, X(-0.23), X(-0.2), X(0.07), X(0.28), X(0.035)); sub(c, X(0.16), X(-0.2), X(0.07), X(0.28), X(0.035));
      sub(c, X(-0.13), X(0.07), X(0.12), X(0.43), X(0.04)); sub(c, X(0.01), X(0.07), X(0.12), X(0.43), X(0.04));
  }
}
function holoInner(ctx, shape, h) {
  const c = ctx, X = (v) => v * h;
  switch (shape) {
    case 'ball': c.moveTo(X(0.34), 0); c.ellipse(0, 0, X(0.34), X(0.1), 0, 0, TAU); c.moveTo(X(0.12), 0); c.ellipse(0, 0, X(0.12), X(0.34), 0, 0, TAU); c.moveTo(X(0.24), 0); c.ellipse(0, 0, X(0.24), X(0.34), 0, 0, TAU); break;
    case 'cube': { const s = X(0.34); c.moveTo(0, 0); c.lineTo(s * 0.97, -s * 0.56); c.moveTo(0, 0); c.lineTo(-s * 0.97, -s * 0.56); c.moveTo(0, 0); c.lineTo(0, s * 1.12); break; }
    case 'house': c.rect(X(-0.07), X(0.24), X(0.14), X(0.26)); c.rect(X(-0.22), X(0.04), X(0.1), X(0.1)); c.rect(X(0.12), X(0.04), X(0.1), X(0.1)); c.moveTo(X(-0.3), X(-0.04)); c.lineTo(X(0.3), X(-0.04)); break;
    case 'car': c.moveTo(X(-0.02), X(0.03)); c.lineTo(X(-0.02), X(0.2)); c.moveTo(X(-0.23), X(0.2)); c.lineTo(X(0.3), X(0.2)); c.moveTo(X(-0.26) + X(0.04), X(0.42)); c.arc(X(-0.26), X(0.42), X(0.04), 0, TAU); c.moveTo(X(0.26) + X(0.04), X(0.42)); c.arc(X(0.26), X(0.42), X(0.04), 0, TAU); break;
    case 'rocket': c.moveTo(X(0.08), X(-0.14)); c.arc(0, X(-0.14), X(0.08), 0, TAU); c.moveTo(X(-0.17), X(0.02)); c.lineTo(X(0.17), X(0.02)); break;
    case 'star': c.moveTo(0, X(0.04)); c.lineTo(0, X(-0.4)); c.moveTo(0, X(0.04)); c.lineTo(X(0.42), X(-0.09)); c.moveTo(0, X(0.04)); c.lineTo(X(-0.42), X(-0.09)); c.moveTo(0, X(0.04)); c.lineTo(X(0.26), X(0.4)); c.moveTo(0, X(0.04)); c.lineTo(X(-0.26), X(0.4)); break;
    default: c.moveTo(X(-0.15), X(0.08)); c.lineTo(X(0.15), X(0.08)); c.moveTo(0, X(0.08)); c.lineTo(0, X(0.5)); c.moveTo(X(-0.04), X(-0.37)); c.lineTo(X(0.04), X(-0.37));
  }
}

// ------------------------------------------------------------------------------------------------ the runner
export class GfxRunner {
  constructor() { this.errors = []; this.cacheKey = ''; this.cacheVal = []; }

  /** scene.graphics -> resolved elements (cached while the list and the schema do not change). */
  elementsFor(graphics, schema) {
    if (!Array.isArray(graphics) || !graphics.length || !schema) return [];
    const key = JSON.stringify(graphics);
    if (key !== this.cacheKey || this.cacheSchema !== schema) { this.cacheKey = key; this.cacheSchema = schema; this.cacheVal = graphics.map(g => { try { return schema.types[g.type] ? resolveGraphic(g, schema) : null; } catch { return null; } }).filter(Boolean); }
    return this.cacheVal;
  }

  /** t = seconds into the scene, dur = scene length.  banner = true when the project has a top banner (some things make room). */
  render(ctx, W, H, els, t, dur, banner = false) {
    if (!els || !els.length) return;
    const f = dur > 0 ? t / dur : 0;
    for (const el of els) {
      const p = el.p, impl = R[el.type]; if (!impl) continue;
      if (f < p.start || f > p.end) continue;
      const startT = p.start * dur, endT = p.end * dur, win = Math.max(0.05, endT - startT), tin = t - startT, tout = endT - t;
      const inD = Math.min(0.4, win * 0.45), outD = Math.min(0.28, win * 0.3);
      const aIn = p.anim === 'none' ? 1 : clamp(tin / (inD * 0.6), 0, 1), aOut = p.anim === 'none' ? 1 : clamp(tout / outD, 0, 1), alpha = Math.min(aIn, aOut);
      if (alpha <= 0.002) continue;
      const U = W * p.size, [ax, ay] = impl.anchor(p, W, H), k = clamp(tin / inD, 0, 1), ko = clamp(tout / outD, 0, 1);
      ctx.save();
      try {
        ctx.globalAlpha = alpha; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0; ctx.setLineDash([]);
        if (p.anim === 'pop') {
          const s = (p.style === 'stamp' ? 1 + 1.4 * (1 - easeOut(k)) : backOut(k)) * (ko < 1 ? 0.9 + 0.1 * ko : 1);
          ctx.translate(ax, ay); ctx.scale(s, s); ctx.translate(-ax, -ay);
        } else if (p.anim === 'slide') {
          const from = el.type === 'title' && p.style === 'lower' ? [-W * 0.35, 0] : [0, H * 0.07];
          const e = 1 - easeOut(k), eo = 1 - ko;
          ctx.translate(from[0] * e - from[0] * eo * 0.4, from[1] * e + from[1] * eo * 0.4);
        }
        impl.draw(ctx, { p, W, H, U, ax, ay, t, tin, prog: clamp(tin / win, 0, 1), lt: Math.max(0, tin), banner });
      } catch (err) { this.errors.push(`${el.type}: ${err && err.message || err}`); }
      ctx.restore();
    }
  }
}

// ------------------------------------------------------------------------------------------------ banner
/** The project-wide headline pill at the top ("What If You Could Stop Time?") with an optional "PART 3" tag. */
export function drawBanner(ctx, W, H, banner, t = 99) {
  if (!banner || !banner.text) return;
  const a = clamp(t / 0.35, 0, 1), e = easeOut(a);
  const U = W, text = banner.text, y = H * 0.036, h = U * 0.092;
  ctx.save(); ctx.globalAlpha = a < 1 ? e : 1; ctx.translate(0, (1 - e) * -U * 0.04); ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  const sub = banner.sub || '';
  ctx.font = `700 ${U * 0.03}px ${UI}`; const subW = sub ? ctx.measureText(sub.toUpperCase()).width + U * 0.05 : 0;
  const maxText = W * 0.92 - U * 0.07 - (subW ? subW + U * 0.015 : 0);
  const s = fit(ctx, text, HEAD, U * 0.046, maxText), tw = ctx.measureText(text).width, w = tw + U * 0.07 + (subW ? subW + U * 0.015 : 0), x = (W - w) / 2;
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = W * 0.022; ctx.shadowOffsetY = W * 0.006;
  rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#15151b'; ctx.font = `${s}px ${HEAD}`; ctx.fillText(text, x + U * 0.035 + tw / 2, y + h / 2 + s * 0.03);
  if (sub) { const sx = x + w - U * 0.015 - subW, sh = h * 0.62; rr(ctx, sx, y + (h - sh) / 2, subW, sh, sh / 2); ctx.fillStyle = RED; ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `800 ${U * 0.03}px ${UI}`; ctx.fillText(sub.toUpperCase(), sx + subW / 2, y + h / 2 + 1); }
  ctx.restore();
}
