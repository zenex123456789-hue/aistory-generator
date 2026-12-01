// 2D cartoon characters: front-facing flat-vector people with big expressive faces, hands, hair, outfits and
// "see inside" overlays (lungs, heart, brain, skeleton, stomach). Used by Renderer2D when the style asks for "cartoon".
// Arms use the same pose numbers as the 3D characters (anim.js: sw = swing forward, sp = spread, el = elbow bend),
// projected onto the flat screen, so one pose list drives both looks.
import { shade2 } from './scenery2d.js';
import { propParts2d } from './props.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const MOUTH = '#6b2a2a', MOUTH_IN = '#5a1f2b', TONGUE = '#e8697a', TEETH = '#fbf7f0', LINE = '#2b2230';

// Comic look: while OUT > 0 every shape gets a bold dark outline (set per figure by cartoonBody; switched off for faces and organs)
let OUT = 0;
const outline = (ctx) => { if (OUT > 0) { ctx.lineWidth = OUT; ctx.strokeStyle = LINE; ctx.lineJoin = 'round'; ctx.stroke(); } };
function ell(ctx, x, y, rx, ry, fill, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); outline(ctx); }
function rrect(ctx, x, y, w, h, r, fill) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); ctx.fillStyle = fill; ctx.fill(); outline(ctx); }
function line(ctx, x1, y1, x2, y2, w, color) {
  if (OUT > 0 && w > OUT * 4) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineWidth = w + OUT * 2; ctx.lineCap = 'round'; ctx.strokeStyle = LINE; ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.strokeStyle = color; ctx.stroke();
}
function poly(ctx, pts, fill) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); outline(ctx); }

// ---------- faces ----------
// eye: openness (1 = normal) or 'happy' / 'squeeze' / 'cry';  pup: pupil size;  br: brows up (+) / down (-);  bt: brow tilt (+ = inner ends down = angry, - = inner ends up = sad)
const FACE = {
  smile: { eye: 1, pup: 1, br: 0.05, bt: 0, mouth: 'smile', blush: 1 },
  neutral: { eye: 1, pup: 1, br: 0, bt: 0, mouth: 'flat' },
  shock: { eye: 1.18, pup: 0.6, br: 0.42, bt: 0, mouth: 'o', big: 1 },
  sad: { eye: 0.85, pup: 1, br: 0.12, bt: -0.45, mouth: 'frown' },
  angry: { eye: 0.72, pup: 1, br: -0.12, bt: 0.55, mouth: 'frownflat' },
  laugh: { eye: 'happy', pup: 1, br: 0.28, bt: 0, mouth: 'laugh', blush: 1.5 },
  worried: { eye: 0.95, pup: 0.9, br: 0.22, bt: -0.42, mouth: 'wavy' },
  smirk: { eye: 0.9, pup: 1, br: 0.1, bt: 0, asym: 1, mouth: 'smirk' },
  sleepy: { eye: 0.38, pup: 1, br: -0.05, bt: -0.15, mouth: 'osmall' },
  strained: { eye: 'squeeze', pup: 1, br: -0.15, bt: 0.55, mouth: 'grit' },
  scared: { eye: 1.2, pup: 0.5, br: 0.4, bt: -0.3, mouth: 'wobble', sweat: 1 },
  determined: { eye: 0.7, pup: 1, br: -0.1, bt: 0.3, mouth: 'flatup' },
  wow: { eye: 1.2, pup: 0.85, br: 0.48, bt: 0, mouth: 'owow' },
  cry: { eye: 'cry', pup: 1, br: 0.1, bt: -0.5, mouth: 'cry', tears: 1 },
};

function mouth(ctx, kind, cx, cy, q, open, t) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = MOUTH;
  const lw = q * 0.04;
  const dark = (rx, ry, tongue = true, teeth = false) => {
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = MOUTH_IN; ctx.fill(); ctx.clip();
    if (teeth) { ctx.fillStyle = TEETH; ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 0.5); }
    if (tongue && ry > q * 0.07) ell(ctx, cx, cy + ry * 0.75, rx * 0.65, ry * 0.5, TONGUE);
    ctx.restore();
  };
  switch (kind) {
    case 'open': dark(q * (0.09 + 0.05 * open), q * (0.02 + 0.115 * open), open > 0.45, open > 0.55); break;   // talking
    case 'smile': ctx.beginPath(); ctx.arc(cx, cy - q * 0.1, q * 0.15, 0.2 * Math.PI, 0.8 * Math.PI); ctx.lineWidth = lw; ctx.stroke(); break;
    case 'flat': line(ctx, cx - q * 0.1, cy, cx + q * 0.1, cy, lw, MOUTH); break;
    case 'flatup': line(ctx, cx - q * 0.1, cy + q * 0.01, cx + q * 0.08, cy + q * 0.01, lw, MOUTH); line(ctx, cx + q * 0.08, cy + q * 0.01, cx + q * 0.13, cy - q * 0.03, lw, MOUTH); break;
    case 'frown': ctx.beginPath(); ctx.arc(cx, cy + q * 0.12, q * 0.13, 1.2 * Math.PI, 1.8 * Math.PI); ctx.lineWidth = lw; ctx.stroke(); break;
    case 'frownflat': ctx.beginPath(); ctx.moveTo(cx - q * 0.11, cy + q * 0.02); ctx.lineTo(cx - q * 0.04, cy - q * 0.01); ctx.lineTo(cx + q * 0.04, cy - q * 0.01); ctx.lineTo(cx + q * 0.11, cy + q * 0.02); ctx.lineWidth = lw; ctx.stroke(); break;
    case 'laugh': {
      ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy - q * 0.06, q * 0.21, q * 0.19, 0, 0, Math.PI); ctx.closePath(); ctx.fillStyle = MOUTH_IN; ctx.fill(); ctx.clip();
      ctx.fillStyle = TEETH; ctx.fillRect(cx - q * 0.22, cy - q * 0.07, q * 0.44, q * 0.07);
      ell(ctx, cx, cy + q * 0.1, q * 0.12, q * 0.06, TONGUE); ctx.restore(); break;
    }
    case 'o': dark(q * (0.1 + 0.02 * Math.sin(t * 5)), q * 0.14, true); break;
    case 'owow': dark(q * 0.075, q * 0.095, false); break;
    case 'osmall': dark(q * 0.06, q * (0.065 + 0.012 * Math.sin(t * 1.6)), false); break;
    case 'wavy': ctx.beginPath(); for (let i = 0; i <= 4; i++) { const x = cx - q * 0.12 + i * q * 0.06, y = cy + (i % 2 ? -1 : 1) * q * 0.022; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.lineWidth = lw; ctx.stroke(); break;
    case 'smirk': ctx.beginPath(); ctx.moveTo(cx - q * 0.08, cy + q * 0.01); ctx.quadraticCurveTo(cx + q * 0.05, cy + q * 0.05, cx + q * 0.14, cy - q * 0.05); ctx.lineWidth = lw; ctx.stroke(); break;
    case 'grit': {
      const w = q * 0.3, h = q * 0.15;
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(cx - w / 2, cy - h / 2, w, h, q * 0.04); else ctx.rect(cx - w / 2, cy - h / 2, w, h); ctx.fillStyle = TEETH; ctx.fill(); ctx.lineWidth = q * 0.028; ctx.stroke();
      line(ctx, cx - w / 2, cy, cx + w / 2, cy, q * 0.018, MOUTH); for (const k of [-1, 0, 1]) line(ctx, cx + k * w * 0.25 + (k === 0 ? 0 : 0), cy - h / 2, cx + k * w * 0.25, cy + h / 2, q * 0.016, MOUTH); break;
    }
    case 'wobble': { const j = Math.sin(t * 30) * q * 0.006; ctx.save(); ctx.translate(j, 0); dark(q * 0.09, q * 0.075, false, true); ctx.restore(); break; }
    case 'cry': {
      ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy + q * 0.07, q * 0.15, q * 0.1, 0, Math.PI, 2 * Math.PI); ctx.closePath(); ctx.fillStyle = MOUTH_IN; ctx.fill(); ctx.clip();
      ell(ctx, cx, cy + q * 0.07, q * 0.1, q * 0.05, TONGUE); ctx.restore(); break;
    }
    default: line(ctx, cx - q * 0.1, cy, cx + q * 0.1, cy, lw, MOUTH);
  }
}

function drawFace(ctx, E, q, fx, fy, hc) {
  const { ch, t, dir, P } = E;
  const key = E.st.face && FACE[E.st.face] ? E.st.face : 'neutral', F = FACE[key];
  const phase = (ch.id || 'a').charCodeAt(0) * 0.3;
  const blink = (t + phase) % 3.8 < 0.12;
  const gx = clamp(dir * 0.42 + Math.sin(t * 0.7 + phase) * 0.1 + P.hy * 0.5, -0.8, 0.8), gy = clamp(P.hx * 0.5 + Math.sin(t * 0.5 + phase) * 0.05, -0.6, 0.6);
  const brow = shade2(hc, 0.8);
  const ex = q * 0.225, ey = q * 0.04 + fy;

  // cheeks first (under the eyes)
  if (F.blush !== undefined || key === 'smile' || key === 'neutral' || key === 'shock' || key === 'wow' || key === 'scared' || key === 'sad' || key === 'worried') {
    const k = (F.blush || 0.8) * (key === 'shock' || key === 'scared' ? 0.6 : 1);
    ctx.globalAlpha = 0.42 * Math.min(1.6, k);
    for (const s of [-1, 1]) ell(ctx, fx + s * q * 0.36, q * 0.2 + fy, q * 0.1, q * 0.062, '#ff8a8a');
    ctx.globalAlpha = 1;
  }
  if (ch.design && ch.design.freckles) {
    ctx.fillStyle = shade2(ch.skin, 0.72);
    for (const s of [-1, 1]) for (const [dx, dy] of [[0.3, 0.14], [0.38, 0.19], [0.27, 0.22]]) { ctx.beginPath(); ctx.arc(fx + s * q * dx, dy * q + fy, q * 0.015, 0, Math.PI * 2); ctx.fill(); }
  }
  // eyes
  for (const s of [-1, 1]) {
    const cx = fx + s * ex;
    if (F.eye === 'happy') { ctx.beginPath(); ctx.arc(cx, ey + q * 0.05, q * 0.1, 1.15 * Math.PI, 1.85 * Math.PI); ctx.lineWidth = q * 0.045; ctx.lineCap = 'round'; ctx.strokeStyle = LINE; ctx.stroke(); continue; }
    if (F.eye === 'cry') { ctx.beginPath(); ctx.arc(cx, ey - q * 0.02, q * 0.1, 0.15 * Math.PI, 0.85 * Math.PI); ctx.lineWidth = q * 0.045; ctx.lineCap = 'round'; ctx.strokeStyle = LINE; ctx.stroke(); continue; }
    if (F.eye === 'squeeze') { const o = -s * q * 0.02; ctx.beginPath(); ctx.moveTo(cx - s * q * 0.09 + o, ey - q * 0.07); ctx.lineTo(cx + s * q * 0.07 + o, ey); ctx.lineTo(cx - s * q * 0.09 + o, ey + q * 0.07); ctx.lineWidth = q * 0.045; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = LINE; ctx.stroke(); continue; }
    const open = blink ? 0.08 : F.eye, rx = q * 0.125, ry = q * 0.155 * open;
    ctx.beginPath(); ctx.ellipse(cx, ey, rx, Math.max(q * 0.012, ry), 0, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = q * 0.014; ctx.strokeStyle = 'rgba(43,34,48,0.55)'; ctx.stroke();
    if (!blink) {
      const pr = q * 0.062 * F.pup * (open < 0.6 ? 1.15 : 1), px = cx + gx * rx * 0.5, py = ey + gy * ry * 0.5;
      ctx.save(); ctx.beginPath(); ctx.ellipse(cx, ey, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
      ell(ctx, px, py, pr, Math.min(pr, ry * 0.95), LINE);
      ell(ctx, px - pr * 0.3, py - pr * 0.3, pr * 0.26, pr * 0.26, 'rgba(255,255,255,0.85)');
      // heavy lids (sleepy, angry, determined): the skin covers the top of the eye
      if (open < 0.9) { ctx.fillStyle = ch.skin; ctx.fillRect(cx - rx - 1, ey - ry - 1, rx * 2 + 2, ry * 2 * (1 - open) * 0.5 + 1); }
      ctx.restore();
    }
  }
  // brows
  const bAsym = F.asym ? 0.05 : 0;
  for (const s of [-1, 1]) {
    const bx = fx + s * ex, by = ey - q * 0.235 - F.br * q * 0.11 - (s > 0 ? bAsym * q : 0);
    const inner = bx - s * q * 0.12, outer = bx + s * q * 0.12, tilt = F.bt * q * 0.09;
    line(ctx, inner, by + tilt, outer, by - tilt, q * 0.052, brow);
  }
  // nose + mouth
  ctx.beginPath(); ctx.arc(fx + dir * q * 0.015, q * 0.16 + fy, q * 0.045, 0.1 * Math.PI, 0.9 * Math.PI); ctx.lineWidth = q * 0.018; ctx.strokeStyle = shade2(ch.skin, 0.62); ctx.lineCap = 'round'; ctx.stroke();
  const talk = E.talk && !['shock', 'scared', 'wow', 'cry', 'laugh', 'strained', 'grit'].includes(key);
  const open = talk ? 0.2 + 0.8 * Math.abs(Math.sin(t * 9.1) * Math.sin(t * 3.7 + 1)) : 0;
  mouth(ctx, talk ? 'open' : F.mouth, fx + dir * q * 0.015, q * 0.33 + fy, q, open, t);
  if (F.sweat) { const k = (t * 0.7) % 1; ctx.fillStyle = '#7cc8ff'; ctx.beginPath(); const sx = fx + q * 0.46, sy = -q * 0.18 + k * q * 0.22; ctx.moveTo(sx, sy - q * 0.08); ctx.quadraticCurveTo(sx + q * 0.06, sy, sx, sy + q * 0.04); ctx.quadraticCurveTo(sx - q * 0.06, sy, sx, sy - q * 0.08); ctx.fill(); }
  if (F.tears) { const k = (t * 0.9) % 1; for (const s of [-1, 1]) { ctx.fillStyle = 'rgba(111,195,255,0.9)'; ctx.beginPath(); ctx.ellipse(fx + s * ex * 1.18, ey + q * 0.12 + k * q * 0.2, q * 0.025, q * 0.07, 0, 0, Math.PI * 2); ctx.fill(); } }
}

// ---------- hair, hats, glasses ----------
function hairBack(ctx, ch, q, hc) {
  if (ch.hairStyle === 'long' && ch.accessory !== 'beanie' && ch.accessory !== 'cap') {
    rrect(ctx, -0.64 * q, -0.15 * q, 1.28 * q, 1.08 * q, 0.3 * q, hc);
  }
}
function hairFront(ctx, ch, q, hc, dir) {
  const acc = ch.accessory, hatCol = ch.shirt;
  const topCap = (rx, ry, y0) => { ctx.beginPath(); ctx.ellipse(0, y0, rx, ry, 0, Math.PI, 2 * Math.PI); };
  if (acc === 'beanie') {
    topCap(0.63 * q, 0.6 * q, -0.1 * q); ctx.closePath(); ctx.fillStyle = shade2(hatCol, 0.95); ctx.fill();
    rrect(ctx, -0.65 * q, -0.22 * q, 1.3 * q, 0.2 * q, 0.07 * q, shade2(hatCol, 0.75));
    ell(ctx, 0, -0.72 * q, 0.13 * q, 0.13 * q, '#f4f4f4'); return;
  }
  if (acc === 'cap') {
    topCap(0.62 * q, 0.56 * q, -0.1 * q); ctx.closePath(); ctx.fillStyle = shade2(hatCol, 0.95); ctx.fill();
    ctx.beginPath(); ctx.ellipse(dir * 0.12 * q, -0.1 * q, 0.62 * q, 0.1 * q, 0, 0, Math.PI * 2); ctx.fillStyle = shade2(hatCol, 0.7); ctx.fill();
    return;
  }
  if (ch.hairStyle === 'bald') { ctx.globalAlpha = 0.22; ell(ctx, -0.2 * q, -0.36 * q, 0.16 * q, 0.07 * q, '#ffffff', -0.5); ctx.globalAlpha = 1; return; }
  ctx.fillStyle = hc;
  if (ch.hairStyle === 'spiky') {
    // cap with a zig-zag fringe, then spikes on top
    ctx.beginPath(); ctx.ellipse(0, -0.02 * q, 0.6 * q, 0.56 * q, 0, Math.PI, 2 * Math.PI);
    const fr = [[0.58, -0.02], [0.46, -0.22], [0.31, -0.11], [0.13, -0.3], [-0.05, -0.13], [-0.22, -0.29], [-0.37, -0.1], [-0.5, -0.2], [-0.58, -0.02]];
    for (const [x, y] of fr) ctx.lineTo(x * q, y * q);
    ctx.closePath(); ctx.fill();
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.24 * q, by = -Math.sqrt(Math.max(0.05, 1 - (x / (0.6 * q)) ** 2)) * 0.56 * q - 0.02 * q + 0.07 * q;
      poly(ctx, [[x - 0.13 * q, by], [x + 0.13 * q, by], [x + i * 0.06 * q, by - (0.3 + (2 - Math.abs(i)) * 0.045) * q]], hc);
    }
    return;
  }
  if (ch.hairStyle === 'long') {
    ctx.beginPath(); ctx.ellipse(0, -0.02 * q, 0.62 * q, 0.57 * q, 0, Math.PI, 2 * Math.PI);
    ctx.lineTo(0.58 * q, -0.02 * q); ctx.quadraticCurveTo(0.3 * q, -0.3 * q, dir * 0.12 * q, -0.3 * q); ctx.quadraticCurveTo(-0.3 * q, -0.22 * q, -0.58 * q, -0.02 * q); ctx.closePath(); ctx.fill();
    for (const s of [-1, 1]) rrect(ctx, s * 0.5 * q - 0.1 * q, -0.1 * q, 0.2 * q, 0.62 * q, 0.1 * q, hc);
    return;
  }
  // short
  ctx.beginPath(); ctx.ellipse(0, -0.02 * q, 0.6 * q, 0.55 * q, 0, Math.PI, 2 * Math.PI);
  ctx.lineTo(0.58 * q, -0.02 * q); ctx.quadraticCurveTo(0.4 * q, -0.28 * q, 0.02 * q, -0.3 * q); ctx.quadraticCurveTo(-0.38 * q, -0.28 * q, -0.58 * q, -0.02 * q); ctx.closePath(); ctx.fill();
}
function glasses(ctx, q, fx, fy, dir) {
  ctx.strokeStyle = '#1c1c24'; ctx.lineWidth = q * 0.028;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(fx + s * q * 0.225, q * 0.04 + fy, q * 0.175, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = 'rgba(190,225,255,0.18)'; ctx.fill(); }
  line(ctx, fx - q * 0.05, q * 0.03 + fy, fx + q * 0.05, q * 0.03 + fy, q * 0.025, '#1c1c24');
}
function headphones(ctx, q) {
  ctx.strokeStyle = '#8fa0c8'; ctx.lineWidth = q * 0.09; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, -0.02 * q, 0.66 * q, Math.PI * 1.04, Math.PI * 1.96); ctx.stroke();
  for (const s of [-1, 1]) rrect(ctx, s * 0.68 * q - 0.1 * q, -0.12 * q, 0.2 * q, 0.34 * q, 0.08 * q, '#8fa0c8');
}

// ---------- see-inside overlays ----------
function lobe(ctx, s, u) {
  ctx.beginPath(); ctx.moveTo(s * 0.04 * u, -0.1 * u);
  ctx.bezierCurveTo(s * 0.3 * u, -0.16 * u, s * 0.36 * u, 0.18 * u, s * 0.2 * u, 0.26 * u);
  ctx.bezierCurveTo(s * 0.09 * u, 0.3 * u, s * 0.04 * u, 0.2 * u, s * 0.04 * u, 0.1 * u); ctx.closePath();
}
/** organs drawn on the body (torso-local, origin at the hips); 'brain' and the skull are drawn in the head frame by the caller */
export function insideTorso(ctx, kind, u, t) {
  const cy = -0.46 * u;
  ctx.save(); ctx.translate(0, cy); ctx.scale(1.22, 1.22);
  if (kind === 'lungs') {
    const br = 1 + 0.07 * Math.sin(t * 2.3);
    ctx.save(); ctx.scale(br, br);
    line(ctx, 0, -0.34 * u, 0, -0.14 * u, 0.045 * u, '#f0b7c0');
    for (const s of [-1, 1]) { lobe(ctx, s, u); ctx.fillStyle = '#e08f9c'; ctx.fill(); ctx.lineWidth = 0.018 * u; ctx.strokeStyle = '#f7ccd2'; ctx.stroke();
      line(ctx, s * 0.04 * u, -0.14 * u, s * 0.2 * u, 0.02 * u, 0.014 * u, '#f7ccd2'); line(ctx, s * 0.11 * u, -0.06 * u, s * 0.2 * u, -0.02 * u, 0.011 * u, '#f7ccd2'); line(ctx, s * 0.12 * u, 0.0 * u, s * 0.24 * u, 0.1 * u, 0.011 * u, '#f7ccd2'); }
    line(ctx, 0, -0.14 * u, -0.05 * u, -0.1 * u, 0.025 * u, '#f0b7c0'); line(ctx, 0, -0.14 * u, 0.05 * u, -0.1 * u, 0.025 * u, '#f0b7c0');
    ctx.restore();
  } else if (kind === 'heart') {
    const k = 1 + 0.14 * Math.max(0, Math.sin(t * 6.5)) ** 2;
    ctx.save(); ctx.translate(-0.07 * u, 0); ctx.scale(k, k); ctx.beginPath(); ctx.moveTo(0, 0.2 * u);
    ctx.bezierCurveTo(-0.3 * u, -0.02 * u, -0.2 * u, -0.26 * u, 0, -0.1 * u); ctx.bezierCurveTo(0.2 * u, -0.26 * u, 0.3 * u, -0.02 * u, 0, 0.2 * u); ctx.closePath();
    ctx.fillStyle = '#d93a4a'; ctx.fill(); ctx.lineWidth = 0.02 * u; ctx.strokeStyle = '#ff8f9a'; ctx.stroke(); ctx.restore();
  } else if (kind === 'stomach') {
    ctx.beginPath(); ctx.moveTo(-0.14 * u, -0.1 * u); ctx.bezierCurveTo(0.2 * u, -0.22 * u, 0.34 * u, 0.08 * u, 0.12 * u, 0.2 * u); ctx.bezierCurveTo(-0.06 * u, 0.28 * u, -0.22 * u, 0.1 * u, -0.1 * u, 0.0 * u); ctx.closePath();
    ctx.fillStyle = '#e8a08a'; ctx.fill(); ctx.lineWidth = 0.02 * u; ctx.strokeStyle = '#f7cfc2'; ctx.stroke();
  } else if (kind === 'skeleton') {
    ctx.fillStyle = 'rgba(70,150,230,0.28)'; ctx.fillRect(-0.4 * u, -0.34 * u, 0.8 * u, 0.82 * u);
    const bone = '#eef6ff';
    line(ctx, 0, -0.34 * u, 0, 0.32 * u, 0.055 * u, bone);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, (-0.24 + i * 0.1) * u); ctx.quadraticCurveTo(s * 0.34 * u, (-0.28 + i * 0.1) * u, s * (0.3 - i * 0.03) * u, (-0.06 + i * 0.1) * u); ctx.lineWidth = 0.034 * u; ctx.lineCap = 'round'; ctx.strokeStyle = bone; ctx.stroke(); }
    line(ctx, -0.26 * u, -0.34 * u, 0.26 * u, -0.34 * u, 0.04 * u, bone);
    ctx.beginPath(); ctx.ellipse(0, 0.4 * u, 0.28 * u, 0.1 * u, 0, 0, Math.PI * 2); ctx.fillStyle = bone; ctx.fill();
  }
  ctx.restore();
}
export function insideHead(ctx, kind, q, t) {
  if (kind === 'brain') {
    ctx.save(); ctx.translate(0, -0.14 * q); const k = 1 + 0.03 * Math.sin(t * 3);
    ctx.scale(k, k); ctx.beginPath(); ctx.ellipse(0, 0, 0.46 * q, 0.34 * q, 0, 0, Math.PI * 2); ctx.fillStyle = '#f0a0b4'; ctx.fill(); ctx.lineWidth = q * 0.02; ctx.strokeStyle = '#fbd0da'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -0.34 * q); ctx.bezierCurveTo(-0.06 * q, -0.1 * q, 0.06 * q, 0.1 * q, 0, 0.34 * q);
    for (const [x, y] of [[-0.3, -0.12], [0.3, -0.12], [-0.28, 0.1], [0.28, 0.1]]) { ctx.moveTo(x * q - 0.1 * q, y * q); ctx.quadraticCurveTo(x * q, (y - 0.12) * q, x * q + 0.1 * q, y * q); }
    ctx.lineWidth = q * 0.02; ctx.strokeStyle = '#fbd0da'; ctx.stroke(); ctx.restore();
  } else if (kind === 'skeleton') {
    ctx.save(); ctx.fillStyle = 'rgba(70,150,230,0.3)'; ctx.beginPath(); ctx.ellipse(0, 0, 0.56 * q, 0.5 * q, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ell(ctx, 0, -0.06 * q, 0.34 * q, 0.34 * q, '#eef6ff'); rrect(ctx, -0.18 * q, 0.2 * q, 0.36 * q, 0.2 * q, 0.06 * q, '#eef6ff');
    for (const s of [-1, 1]) ell(ctx, s * 0.14 * q, -0.04 * q, 0.09 * q, 0.1 * q, '#2b3550'); ell(ctx, 0, 0.12 * q, 0.03 * q, 0.04 * q, '#2b3550');
    for (const x of [-0.1, -0.03, 0.03, 0.1]) line(ctx, x * q, 0.26 * q, x * q, 0.38 * q, q * 0.014, '#2b3550');
  }
}

// ---------- the whole figure ----------
/**
 * Draws one cartoon character. The origin is the ground point between the feet (Renderer2D has already moved there,
 * applied the power effects and drawn the ground shadow).
 *  E: { ch, P, D, u, dir, t, PW, PD, prop, st, scene, inside, covered, shorts, shoeCol, hasParts }
 */
export function cartoonBody(R, ctx, E, look = 0) {
  const { ch, P, D, u, dir, t, PW, PD, prop, st } = E;
  OUT = look === 2 ? Math.max(1.5, u * 0.03) : 0;
  const emote = st.emote, hs = D ? D.headSize : 1, q = u * hs;
  const hipY = -u * 0.8, shirt = ch.shirt, skin = ch.skin, pants = ch.pants;
  const outfit = (D && D.outfit) || 'tee', accent = (D && D.accent) || '#ffd23f';
  const fullSleeve = outfit !== 'tee' && outfit !== 'dress';
  const sleeveCol = outfit === 'armor' ? '#9aa3b2' : outfit === 'robe' ? shade2(shirt, 0.92) : shirt;
  const hc = ch.hair || '#4a2f1b';
  const squash = clamp(P.y * 0.18, -0.06, 0.1);
  ctx.save(); if (squash) ctx.scale(1 - squash * 0.5, 1 + squash);

  // ---- legs ----
  const legs = () => {
    for (const [A, s] of [[P.lR, 1], [P.lL, -1]]) {
      if (E.hideLegs) break;
      const L = u * 0.8, x0 = s * u * 0.17, ang = s * A.sp * 0.9 + s * 0.05;
      const lift = clamp(A.sw, 0, 1.4) * 0.3, back = clamp(-A.sw, 0, 1) * 0.06;
      const ex = x0 + Math.sin(ang) * L * 0.9, ey = hipY + Math.cos(ang) * L * (1 - lift) * (1 + back);
      const w = u * 0.25;
      if (E.covered) line(ctx, x0, hipY, ex, ey, w * 0.7, skin);
      else if (E.shorts) { line(ctx, x0, hipY, x0 + (ex - x0) * 0.4, hipY + (ey - hipY) * 0.4, w, pants); line(ctx, x0 + (ex - x0) * 0.4, hipY + (ey - hipY) * 0.4, ex, ey, w * 0.78, skin); }
      else { line(ctx, x0, hipY, ex, ey, w, pants); ell(ctx, ex, ey - u * 0.05, w * 0.5, u * 0.05, shade2(pants, 0.8)); }
      // shoe: white upper with a darker sole
      const sx = ex + s * u * 0.035, sy = ey + u * 0.0;
      ell(ctx, sx, sy + u * 0.01, u * 0.17, u * 0.085, shade2(E.shoeCol, 0.72));
      ell(ctx, sx, sy - u * 0.012, u * 0.165, u * 0.075, E.shoeCol);
    }
  };

  // ---- torso ----
  const torsoPath = () => {
    ctx.beginPath(); ctx.moveTo(-0.34 * u, 0.04 * u); ctx.lineTo(0.34 * u, 0.04 * u); ctx.lineTo(0.45 * u, -0.7 * u);
    ctx.quadraticCurveTo(0.46 * u, -0.84 * u, 0.3 * u, -0.84 * u); ctx.lineTo(-0.3 * u, -0.84 * u); ctx.quadraticCurveTo(-0.46 * u, -0.84 * u, -0.45 * u, -0.7 * u); ctx.closePath();
  };
  const torso = () => {
    ctx.save(); ctx.translate(0, hipY); ctx.rotate(P.roll * 0.9);
    if (E.hasParts) { R.parts2d(ctx, D, 'hips', 0, 0, u, dir, 'back'); R.parts2d(ctx, D, 'torso', 0, -0.39 * u, u, dir, 'back'); }
    if (PD) { R.parts2d(ctx, PD, 'hips', 0, 0, u, dir, 'back'); R.parts2d(ctx, PD, 'torso', 0, -0.39 * u, u, dir, 'back'); }
    if (outfit === 'dress') { ctx.beginPath(); ctx.moveTo(-0.34 * u, -0.1 * u); ctx.lineTo(0.34 * u, -0.1 * u); ctx.lineTo(0.62 * u, 0.5 * u); ctx.lineTo(-0.62 * u, 0.5 * u); ctx.closePath(); ctx.fillStyle = shirt; ctx.fill(); }
    else if (outfit === 'robe') { ctx.beginPath(); ctx.moveTo(-0.36 * u, -0.1 * u); ctx.lineTo(0.36 * u, -0.1 * u); ctx.lineTo(0.66 * u, 0.78 * u); ctx.lineTo(-0.66 * u, 0.78 * u); ctx.closePath(); ctx.fillStyle = shade2(shirt, 0.92); ctx.fill(); }
    // the body
    torsoPath(); ctx.fillStyle = outfit === 'armor' ? '#9aa3b2' : shirt; ctx.fill();
    ctx.save(); torsoPath(); ctx.clip();
    const sg = ctx.createLinearGradient(0.05 * u, 0, 0.46 * u, 0); sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.13)');   // soft shading on the far side
    ctx.fillStyle = sg; ctx.fillRect(-0.5 * u, -0.9 * u, 1.0 * u, 1.0 * u);
    const lg = ctx.createLinearGradient(-0.46 * u, 0, -0.2 * u, 0); lg.addColorStop(0, 'rgba(255,255,255,0.11)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lg; ctx.fillRect(-0.5 * u, -0.9 * u, 0.4 * u, 1.0 * u);
    ctx.restore();
    switch (outfit) {
      case 'hoodie': {
        rrect(ctx, -0.27 * u, -0.34 * u, 0.54 * u, 0.2 * u, 0.06 * u, shade2(shirt, 0.82));
        rrect(ctx, -0.34 * u, 0.0 * u, 0.68 * u, 0.06 * u, 0.02 * u, shade2(shirt, 0.88));
        ctx.beginPath(); ctx.ellipse(0, -0.82 * u, 0.3 * u, 0.12 * u, 0, 0, Math.PI); ctx.fillStyle = shade2(shirt, 0.76); ctx.fill();
        for (const s of [-1, 1]) { line(ctx, s * 0.08 * u, -0.76 * u, s * 0.1 * u, -0.5 * u, 0.026 * u, '#f6f2ea'); ell(ctx, s * 0.1 * u, -0.48 * u, 0.025 * u, 0.025 * u, '#f6f2ea'); }
        break;
      }
      case 'tee': ctx.beginPath(); ctx.ellipse(0, -0.82 * u, 0.2 * u, 0.085 * u, 0, 0, Math.PI); ctx.fillStyle = shade2(shirt, 0.78); ctx.fill(); break;
      case 'dress': case 'robe': rrect(ctx, -0.34 * u, -0.3 * u, 0.68 * u, 0.09 * u, 0.03 * u, accent); break;
      case 'suit': poly(ctx, [[-0.16 * u, -0.84 * u], [0.16 * u, -0.84 * u], [0, -0.4 * u]], '#f4f4f4'); poly(ctx, [[-0.05 * u, -0.8 * u], [0.05 * u, -0.8 * u], [0.07 * u, -0.42 * u], [0, -0.32 * u], [-0.07 * u, -0.42 * u]], accent); break;
      case 'armor': rrect(ctx, -0.34 * u, -0.74 * u, 0.68 * u, 0.58 * u, 0.1 * u, '#aab3c2'); ell(ctx, 0, -0.5 * u, 0.1 * u, 0.1 * u, accent); rrect(ctx, -0.34 * u, -0.16 * u, 0.68 * u, 0.1 * u, 0.03 * u, shade2('#9aa3b2', 0.8)); break;
      case 'overalls': rrect(ctx, -0.24 * u, -0.54 * u, 0.48 * u, 0.58 * u, 0.05 * u, pants); for (const s of [-1, 1]) { line(ctx, s * 0.19 * u, -0.54 * u, s * 0.22 * u, -0.84 * u, 0.07 * u, pants); ell(ctx, s * 0.19 * u, -0.54 * u, 0.035 * u, 0.035 * u, accent); } break;
      default: break;
    }
    if (ch.shirtText && !['armor', 'suit', 'overalls', 'hoodie'].includes(outfit)) { ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.font = `${Math.round(u * 0.18)}px "Archivo Black", Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(ch.shirtText).slice(0, 5).toUpperCase(), 0, -0.45 * u); }
    if (E.hasParts) { R.parts2d(ctx, D, 'hips', 0, 0, u, dir, 'front'); R.parts2d(ctx, D, 'torso', 0, -0.39 * u, u, dir, 'front'); }
    if (PD) { R.parts2d(ctx, PD, 'hips', 0, 0, u, dir, 'front'); R.parts2d(ctx, PD, 'torso', 0, -0.39 * u, u, dir, 'front'); }
    if (E.inside && E.inside !== 'brain') { const o = OUT; OUT = 0; insideTorso(ctx, E.inside, u, t); OUT = o; }
    ctx.restore();
  };

  // ---- arms (pose numbers -> flat screen) ----
  const arms = () => {
    for (const [A, s] of [[P.aR, 1], [P.aL, -1]]) {
      const L1 = u * 0.42, L2 = u * 0.4, phi = s * (A.sp + (E.armSpreadBoost || 0));
      const vec = (a, L) => { let c = Math.cos(a); if (Math.abs(c) < 0.3) c = 0.3 * (c < 0 ? -1 : 1); return [c * Math.sin(phi) * L, c * Math.cos(phi) * L]; };
      const sx = s * u * 0.46, sy = hipY - u * 0.7;
      const [ax, ay] = vec(A.sw, L1), ex = sx + ax, ey = sy + ay;
      const [bx, by] = vec(A.sw + (A.el || 0), L2), hx = ex + bx, hy = ey + by;
      const w = u * 0.25;
      const col = sleeveCol;
      line(ctx, sx, sy, ex, ey, w, col);
      line(ctx, ex, ey, hx, hy, w * 0.94, fullSleeve ? col : skin);
      if (fullSleeve) ell(ctx, hx - (hx - ex) * 0.12, hy - (hy - ey) * 0.12, w * 0.5, w * 0.34, shade2(col, 0.8), Math.atan2(hy - ey, hx - ex) + Math.PI / 2);
      ell(ctx, hx, hy, u * 0.125, u * 0.125, skin);
      ell(ctx, hx + s * u * 0.095, hy - u * 0.02, u * 0.05, u * 0.055, skin);
      if (prop && s === 1) { const pp = propParts2d(prop); if (pp) { const PP = { parts: pp }; R.parts2d(ctx, PP, 'handR', hx, hy, u, dir, 'back', 1, 0); R.parts2d(ctx, PP, 'handR', hx, hy, u, dir, 'front', 1, 0); } else if (typeof prop === 'string') R.prop(ctx, prop, hx, hy, u, dir, emote, t); }
      if (E.hasParts) { const an = s > 0 ? 'handR' : 'handL'; R.parts2d(ctx, D, an, hx, hy, u, dir, 'back', 1, 0); R.parts2d(ctx, D, an, hx, hy, u, dir, 'front', 1, 0); }
      if (PD) { const an = s > 0 ? 'handR' : 'handL'; R.parts2d(ctx, PD, an, hx, hy, u, dir, 'back', 1, 0); R.parts2d(ctx, PD, an, hx, hy, u, dir, 'front', 1, 0); }
    }
  };

  // ---- head ----
  const head = () => {
    ctx.save(); ctx.translate(0, hipY); ctx.rotate(P.roll * 0.9);
    // neck
    rrect(ctx, -0.1 * u, -0.9 * u, 0.2 * u, 0.14 * u, 0.04 * u, shade2(skin, 0.88));
    const cy = -0.86 * u - 0.45 * q;
    ctx.translate(0, cy); ctx.rotate(P.hy * 0.05 + P.roll * 0.4);
    const fx = Math.sin(P.hy) * q * 0.2 + dir * q * 0.03, fy = P.hx * q * 0.34;
    if (E.hasParts) R.parts2d(ctx, D, 'head', 0, 0, u, dir, 'back', hs * 1.3);
    if (PD) R.parts2d(ctx, PD, 'head', 0, 0, u, dir, 'back', hs * 1.3);
    hairBack(ctx, ch, q, hc);
    for (const s of [-1, 1]) { ell(ctx, s * 0.55 * q, 0.07 * q, 0.1 * q, 0.12 * q, skin); ell(ctx, s * 0.55 * q, 0.07 * q, 0.05 * q, 0.07 * q, shade2(skin, 0.86)); }
    ell(ctx, 0, 0, 0.57 * q, 0.5 * q, skin);
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, 0.57 * q, 0.5 * q, 0, 0, Math.PI * 2); ctx.clip(); const hg = ctx.createLinearGradient(0.1 * q, 0, 0.57 * q, 0); hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(0,0,0,0.09)'); ctx.fillStyle = hg; ctx.fillRect(-0.6 * q, -0.6 * q, 1.2 * q, 1.2 * q); ctx.restore();
    if (E.inside === 'brain' || (E.inside === 'skeleton')) { const o = OUT; OUT = 0; insideHead(ctx, E.inside, q, t); OUT = o; }
    else { const o = OUT; OUT = 0; drawFace(ctx, E, q, fx, fy, hc); OUT = o; }
    hairFront(ctx, ch, q, hc, dir);
    if (ch.accessory === 'glasses' && !(E.inside === 'brain' || E.inside === 'skeleton')) glasses(ctx, q, fx, fy, dir);
    if (ch.accessory === 'headphones') headphones(ctx, q);
    if (E.hasParts) R.parts2d(ctx, D, 'head', 0, 0, u, dir, 'front', hs * 1.3);
    if (PD) R.parts2d(ctx, PD, 'head', 0, 0, u, dir, 'front', hs * 1.3);
    ctx.restore();
  };

  try { legs(); torso(); arms(); head(); } finally { OUT = 0; }
  ctx.restore();
}
