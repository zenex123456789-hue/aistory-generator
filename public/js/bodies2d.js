// Two more flat (2D) character bodies besides the classic and cartoon ones:
//   blocky - the same boxy people as the 3D blocky body (Roblox / Minecraft / toy-brick style), seen from the front
//   stick  - a real stick figure: a head, a spine, two-piece arms and legs
// They use the same pose numbers as every other body (anim.js: sw = swing forward, sp = spread, el = elbow bend) and the
// same 14 faces as the 3D characters (chars3d.js faceTo), so every emote, face, prop and superpower works with both.
import { shade2 } from './scenery2d.js';
import { propParts2d } from './props.js';
import { faceTo } from './chars3d.js';
import { insideTorso, insideHead } from './cartoon2d.js';
import { stickColor } from './bodies3d.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const INK = '#15151b', K = 0.86;                  // K: blocky figures are drawn in 3D body units, scaled to fit the 2D frame
const lum = (c) => { const h = /^#[0-9a-f]{6}$/i.test(c) ? c : '#888888'; return (0.299 * parseInt(h.slice(1, 3), 16) + 0.587 * parseInt(h.slice(3, 5), 16) + 0.114 * parseInt(h.slice(5, 7), 16)) / 255; };
const hash = (i, j, s) => { const v = Math.sin(i * 12.9898 + j * 78.233 + s * 37.719) * 43758.5453; return v - Math.floor(v); };

function line(ctx, x1, y1, x2, y2, w, color) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.strokeStyle = color; ctx.stroke(); }
function ring(ctx, x, y, r, w, color) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke(); }
function disc(ctx, x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
function tri(ctx, pts, fill) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }

// ============================================================================================================ BLOCKY
/**
 * One box, drawn centred on the origin. skin 0 Blocks: flat with a darker side and a light top edge;
 * 1 Voxel: the same, covered in little pixel squares;  2 Brick: outlined, glossy plastic.
 */
function box(ctx, w, h, col, skin, seed = 1, b = 1) {
  ctx.fillStyle = col; ctx.fillRect(-w / 2, -h / 2, w, h);
  if (skin === 1) {                                               // pixel-art texture: every little square gets its own shade
    const cell = 0.075 * b, nx = Math.max(1, Math.round(w / cell)), ny = Math.max(1, Math.round(h / cell)), cw = w / nx, ch = h / ny;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const v = hash(i, j, seed) - 0.5;
      ctx.fillStyle = v > 0 ? `rgba(255,255,255,${(v * 0.32).toFixed(3)})` : `rgba(0,0,0,${(-v * 0.4).toFixed(3)})`;
      ctx.fillRect(-w / 2 + i * cw, -h / 2 + j * ch, cw + 0.4, ch + 0.4);
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(w * 0.26, -h / 2, w * 0.24, h);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(-w / 2, -h / 2, w, Math.min(h, w) * 0.08);
  if (skin === 2) {
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(-w / 2 + w * 0.08, -h / 2 + h * 0.06, w * 0.14, h * 0.88);
    ctx.lineWidth = 0.035 * b; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineJoin = 'round'; ctx.strokeRect(-w / 2, -h / 2, w, h);
  }
}
/** a box lying along the line from (x1,y1) to (x2,y2) */
function bar(ctx, x1, y1, x2, y2, w, col, skin, seed, b) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 0.01;
  ctx.save(); ctx.translate((x1 + x2) / 2, (y1 + y2) / 2); ctx.rotate(Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2);
  box(ctx, w, len, col, skin, seed, b);
  ctx.restore();
}
/** a limb made of coloured pieces along its length: segs = [[fraction, colour], ...] from the start */
function segLimb(ctx, x1, y1, x2, y2, w, segs, skin, seed, b) {
  let f = 0;
  segs.forEach(([k, col], i) => { bar(ctx, x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, x1 + (x2 - x1) * (f + k), y1 + (y2 - y1) * (f + k), w * (1 - i * 0.012), col, skin, seed + i, b); f += k; });
}

export function blockyBody(R, ctx, E, skin) {
  const { ch, P, D, u, dir, t, PD, prop, st } = E;
  const b = u * K, hs = D ? D.headSize : 1, q = b * hs;
  const shirt = ch.shirt, sk = ch.skin, pants = ch.pants, hc = ch.hair || '#4a2f1b', emote = st.emote;
  const outfit = (D && D.outfit) || 'tee', accent = (D && D.accent) || '#ffd23f';
  const style = ch.hairStyle || 'short', acc = ch.accessory || 'none';
  const hipY = -0.8 * b, shY = hipY - 0.78 * b, headY = hipY - 0.8 * b - 0.33 * b * (D ? 1 + 0.97 * (hs - 1) : 1);
  const hatCol = shade2(shirt, 0.9);
  const shoe = E.shoeCol || '#f2f2f2';
  const legSegs = E.shorts ? [[0.34, pants], [0.5, sk], [0.16, shoe]] : (E.covered ? [[0.84, sk], [0.16, shoe]] : [[0.84, pants], [0.16, shoe]]);
  const X = (c) => c;                                              // colours are used as they are in every look
  ctx.save();

  // ---- legs ----
  if (!E.hideLegs) for (const [A, s] of [[P.lR, 1], [P.lL, -1]]) {
    const L = 0.8 * b, x0 = s * 0.19 * b, ang = s * A.sp * 0.9 + s * 0.04;
    const lift = clamp(A.sw, 0, 1.4) * 0.3, back = clamp(-A.sw, 0, 1) * 0.06;
    const ex = x0 + Math.sin(ang) * L, ey = hipY + Math.cos(ang) * L * (1 - lift) * (1 + back);
    segLimb(ctx, x0, hipY, ex, ey, 0.35 * b, legSegs.map(([k, c]) => [k, X(c)]), skin, 11 + s, b);
  }

  // ---- torso (pivots a little with the body's roll) ----
  ctx.save(); ctx.translate(0, hipY); ctx.rotate(P.roll * 0.9);
  if (E.hasParts) { R.parts2d(ctx, D, 'hips', 0, 0, u, dir, 'back'); R.parts2d(ctx, D, 'torso', 0, -0.4 * b, u, dir, 'back'); }
  if (PD) { R.parts2d(ctx, PD, 'hips', 0, 0, u, dir, 'back'); R.parts2d(ctx, PD, 'torso', 0, -0.4 * b, u, dir, 'back'); }
  if (outfit === 'hoodie') { ctx.save(); ctx.translate(0, -0.86 * b); box(ctx, 0.56 * b, 0.24 * b, shade2(shirt, 0.82), skin, 3, b); ctx.restore(); }
  if (outfit === 'robe') { ctx.save(); ctx.translate(0, 0.34 * b); box(ctx, 0.98 * b, 0.72 * b, shade2(shirt, 0.92), skin, 4, b); ctx.restore(); }
  ctx.save(); ctx.translate(0, -0.4 * b); box(ctx, 0.78 * b, 0.8 * b, outfit === 'armor' ? shirt : shirt, skin, 5, b);
  // outfit details (torso-local: origin = middle of the torso, y down)
  const rect = (x, y, w, h, c) => { ctx.save(); ctx.translate(x * b, -y * b); box(ctx, w * b, h * b, c, skin, 6 + Math.round(x * 10 + y * 7), b); ctx.restore(); };
  switch (outfit) {
    case 'hoodie': rect(0, -0.08, 0.5, 0.18, shade2(shirt, 0.8)); for (const s of [-1, 1]) rect(s * 0.08, 0.3, 0.03, 0.2, '#f4f1e8'); break;
    case 'dress': rect(0, -0.52, 0.9, 0.24, shirt); rect(0, -0.7, 1.06, 0.2, shade2(shirt, 1.06)); rect(0, -0.26, 0.8, 0.09, accent); break;
    case 'suit': rect(0, 0.14, 0.2, 0.52, '#f4f4f4'); rect(0, 0.1, 0.075, 0.42, accent); for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * 0.17 * b, -0.2 * b); ctx.rotate(s * 0.28); box(ctx, 0.1 * b, 0.46 * b, shade2(shirt, 0.75), skin, 7, b); ctx.restore(); } break;
    case 'armor': rect(0, 0.05, 0.84, 0.52, '#9aa3b2'); rect(0, 0, 0.3, 0.3, accent); rect(0, -0.33, 0.8, 0.12, shade2(accent, 0.85)); for (const s of [-1, 1]) rect(s * 0.5, 0.4, 0.36, 0.17, '#8892a3'); break;
    case 'robe': rect(0, -0.28, 0.82, 0.1, accent); rect(0, 0.46, 0.86, 0.1, shade2(shirt, 0.8)); break;
    case 'overalls': rect(0, -0.1, 0.54, 0.46, pants); for (const s of [-1, 1]) { rect(s * 0.2, 0.26, 0.1, 0.4, pants); rect(s * 0.2, 0.0, 0.07, 0.07, accent); } break;
    default: break;
  }
  const t1 = ch.shirtText && String(ch.shirtText).trim();
  if (t1 && !['armor', 'suit', 'overalls'].includes(outfit)) { ctx.fillStyle = lum(shirt) > 0.55 ? '#1b1b1f' : '#ffd23f'; ctx.font = `${Math.round(b * 0.2)}px "Archivo Black", Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t1.toUpperCase().slice(0, 6), 0, -0.07 * b, b * 0.62); }
  ctx.restore();
  if (E.hasParts) { R.parts2d(ctx, D, 'hips', 0, 0, u, dir, 'front'); R.parts2d(ctx, D, 'torso', 0, -0.4 * b, u, dir, 'front'); }
  if (PD) { R.parts2d(ctx, PD, 'hips', 0, 0, u, dir, 'front'); R.parts2d(ctx, PD, 'torso', 0, -0.4 * b, u, dir, 'front'); }
  if (E.inside && E.inside !== 'brain') insideTorso(ctx, E.inside, u, t);
  ctx.restore();

  // ---- arms: upper arm, elbow, forearm, a skin-coloured hand block ----
  for (const [A, s] of [[P.aR, 1], [P.aL, -1]]) {
    const L1 = 0.31 * b, L2 = 0.314 * b, phi = s * A.sp;
    const vec = (a, L) => { let c = Math.cos(a); if (Math.abs(c) < 0.3) c = 0.3 * (c < 0 ? -1 : 1); return [c * Math.sin(phi) * L, c * Math.cos(phi) * L]; };
    const sx = s * 0.545 * b, sy = shY + 0.0 * b;
    const [ax, ay] = vec(A.sw, L1), ex = sx + ax, ey = sy + ay;
    const [bx, by] = vec(A.sw + (A.el || 0), L2), fx = ex + bx, fy = ey + by;
    const sleeve = outfit === 'armor' ? '#9aa3b2' : shirt;
    bar(ctx, sx, sy, ex, ey, 0.3 * b, sleeve, skin, 21 + s, b);
    bar(ctx, ex, ey, fx, fy, 0.297 * b, sleeve, skin, 23 + s, b);
    const hl = 0.176 * b, hx = fx + (fx - ex) / (Math.hypot(fx - ex, fy - ey) || 1) * hl, hy = fy + (fy - ey) / (Math.hypot(fx - ex, fy - ey) || 1) * hl;
    bar(ctx, fx, fy, hx, hy, 0.294 * b, sk, skin, 25 + s, b);
    if (prop && s === 1) { const pp = propParts2d(prop); if (pp) { const PP = { parts: pp }; R.parts2d(ctx, PP, 'handR', hx, hy, u, dir, 'back', 1, 0); R.parts2d(ctx, PP, 'handR', hx, hy, u, dir, 'front', 1, 0); } else if (typeof prop === 'string') R.prop(ctx, prop, hx, hy, u, dir, emote, t); }
    if (E.hasParts) { const an = s > 0 ? 'handR' : 'handL'; R.parts2d(ctx, D, an, hx, hy, u, dir, 'back', 1, 0); R.parts2d(ctx, D, an, hx, hy, u, dir, 'front', 1, 0); }
    if (PD) { const an = s > 0 ? 'handR' : 'handL'; R.parts2d(ctx, PD, an, hx, hy, u, dir, 'back', 1, 0); R.parts2d(ctx, PD, an, hx, hy, u, dir, 'front', 1, 0); }
  }

  // ---- head ----
  ctx.save(); ctx.translate(0, hipY); ctx.rotate(P.roll * 0.9); ctx.translate(0, headY - hipY); ctx.rotate(P.hy * 0.05 + P.roll * 0.4);
  if (E.hasParts) R.parts2d(ctx, D, 'head', 0, 0, u, dir, 'back', hs * 1.2);
  if (PD) R.parts2d(ctx, PD, 'head', 0, 0, u, dir, 'back', hs * 1.2);
  const hb = (x, y, w, h, c, seed = 40) => { ctx.save(); ctx.translate(x * q, -y * q); box(ctx, w * q, h * q, c, skin, seed, q); ctx.restore(); };   // a box in head units, y up
  if (style === 'long' && acc !== 'beanie' && acc !== 'cap') hb(0, -0.12, 0.68, 0.86, hc, 41);               // hair hanging down behind the head
  box(ctx, 0.64 * q, 0.64 * q, sk, skin, 42, q);
  if (!(E.inside === 'brain' || E.inside === 'skeleton')) {
    const phase = (ch.id || 'a').charCodeAt(0) * 0.37, face = st.face || 'neutral';
    faceTo((x, y, rot, w, h, col) => { ctx.save(); ctx.translate(x * q, -y * q); ctx.rotate(-rot); ctx.fillStyle = col; ctx.fillRect(-w * q / 2, -h * q / 2, w * q, h * q); ctx.restore(); }, face, t, phase, !!E.talk);
  } else insideHead(ctx, E.inside, q * 0.6, t);
  if (acc !== 'beanie' && acc !== 'cap') {
    if (style === 'short') { hb(0, 0.3, 0.66, 0.14, hc); hb(0, 0.27, 0.64, 0.1, hc); }
    else if (style === 'spiky') { hb(0, 0.3, 0.66, 0.1, hc); for (const [x, h] of [[-0.22, 0.3], [0, 0.38], [0.22, 0.3], [-0.12, 0.3], [0.14, 0.3]]) tri(ctx, [[(x - 0.11) * q, -0.35 * q], [(x + 0.11) * q, -0.35 * q], [x * q, -(0.34 + h) * q]], hc); }
    else if (style === 'long') { hb(0, 0.3, 0.68, 0.14, hc); hb(-0.34, -0.02, 0.07, 0.62, hc); hb(0.34, -0.02, 0.07, 0.62, hc); hb(0, 0.25, 0.66, 0.14, hc); }
  } else {
    // a little hair shows under hats (the sides)
  }
  if (acc === 'beanie') { hb(0, 0.37, 0.7, 0.3, hatCol, 43); hb(0, 0.25, 0.73, 0.09, shade2(shirt, 0.7), 44); disc(ctx, 0, -0.58 * q, 0.1 * q, shade2(shirt, 1.1)); const letter = (ch.shirtText || ch.name || '').trim().charAt(0).toUpperCase(); if (letter) { ctx.fillStyle = lum(hatCol) > 0.5 ? '#1b1b1f' : '#ffd23f'; ctx.font = `${Math.round(q * 0.22)}px "Archivo Black", Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(letter, 0, -0.38 * q); } }
  else if (acc === 'cap') { hb(0, 0.36, 0.68, 0.22, hatCol, 45); hb(0, 0.27, 0.5, 0.04, shade2(shirt, 0.7), 46); }
  else if (acc === 'glasses') { ctx.strokeStyle = '#15151a'; ctx.lineWidth = 0.028 * q; for (const s of [-1, 1]) ctx.strokeRect((s * 0.14 - 0.12) * q, -(0.06 + 0.075) * q, 0.24 * q, 0.15 * q); line(ctx, -0.03 * q, -0.07 * q, 0.03 * q, -0.07 * q, 0.028 * q, '#15151a'); }
  else if (acc === 'headphones') { hb(0, 0.33, 0.74, 0.06, '#222833', 47); for (const s of [-1, 1]) { hb(s * 0.36, 0.13, 0.05, 0.4, '#222833', 48); hb(s * 0.38, -0.02, 0.14, 0.26, shade2(shirt, 1.0), 49); } }
  if (skin === 2 && (acc === 'none' || acc === 'glasses' || acc === 'headphones') && style !== 'spiky') { ctx.save(); ctx.translate(0, -0.44 * q); box(ctx, 0.3 * q, 0.14 * q, style === 'bald' ? sk : hc, 2, 50, q); ctx.restore(); }   // the stud on a brick figure's head
  if (E.hasParts) R.parts2d(ctx, D, 'head', 0, 0, u, dir, 'front', hs * 1.2);
  if (PD) R.parts2d(ctx, PD, 'head', 0, 0, u, dir, 'front', hs * 1.2);
  ctx.restore();
  ctx.restore();
}

// ============================================================================================================ STICKMAN
/**
 * A stick figure. skin 0 Ink: black pen on paper, white head;  1 Neon: glowing lines, dark head;  2 Marker: fat coloured lines, coloured head.
 * The colour of the lines is the character's shirt colour (stickColor) in Neon and Marker.
 */
export function stickBody(R, ctx, E, skin) {
  const { ch, P, D, u, dir, t, PD, prop, st } = E;
  const col = stickColor(ch, skin), emote = st.emote;
  const lw = u * [0.07, 0.055, 0.115][skin];
  const hs = D ? D.headSize : 1, hr = 0.25 * u * hs, hipY = -0.8 * u, neckY = -1.4 * u, headY = neckY - hr + 0.04 * u;
  const fill = skin === 0 ? '#fdfcf6' : skin === 1 ? '#0a0b22' : col, faceCol = skin === 0 ? INK : skin === 1 ? col : '#1d1d26';
  const glow = (on) => { if (skin === 1) { ctx.shadowColor = col; ctx.shadowBlur = on ? u * 0.13 : 0; } };
  ctx.save();
  glow(true);
  const seg = (x1, y1, x2, y2, w = lw) => line(ctx, x1, y1, x2, y2, w, col);

  // legs: a line from the hip, a small foot
  if (!E.hideLegs) for (const [A, s] of [[P.lR, 1], [P.lL, -1]]) {
    const L = 0.8 * u, x0 = s * 0.04 * u, ang = s * A.sp * 0.9 + s * 0.1;
    const lift = clamp(A.sw, 0, 1.4) * 0.3, back = clamp(-A.sw, 0, 1) * 0.06;
    const ex = x0 + Math.sin(ang) * L, ey = hipY + Math.cos(ang) * L * (1 - lift) * (1 + back);
    seg(x0, hipY, ex, ey); seg(ex, ey, ex + s * 0.13 * u, ey + 0.01 * u);
  }
  // spine, leaning with the body
  ctx.save(); ctx.translate(0, hipY); ctx.rotate(P.roll * 0.9);
  if (E.hasParts) { R.parts2d(ctx, D, 'hips', 0, 0, u, dir, 'back'); R.parts2d(ctx, D, 'torso', 0, -0.39 * u, u, dir, 'back'); }
  if (PD) { R.parts2d(ctx, PD, 'hips', 0, 0, u, dir, 'back'); R.parts2d(ctx, PD, 'torso', 0, -0.39 * u, u, dir, 'back'); }
  seg(0, 0, 0, neckY - hipY);
  if (E.inside && E.inside !== 'brain') { ctx.shadowBlur = 0; insideTorso(ctx, E.inside, u, t); glow(true); }
  if (E.hasParts) { R.parts2d(ctx, D, 'hips', 0, 0, u, dir, 'front'); R.parts2d(ctx, D, 'torso', 0, -0.39 * u, u, dir, 'front'); }
  if (PD) { R.parts2d(ctx, PD, 'hips', 0, 0, u, dir, 'front'); R.parts2d(ctx, PD, 'torso', 0, -0.39 * u, u, dir, 'front'); }
  ctx.restore();

  // arms: two lines from the top of the spine, a small ball for a hand
  for (const [A, s] of [[P.aR, 1], [P.aL, -1]]) {
    const L1 = 0.38 * u, L2 = 0.38 * u, phi = s * (A.sp + 0.12);
    const vec = (a, L) => { let c = Math.cos(a); if (Math.abs(c) < 0.3) c = 0.3 * (c < 0 ? -1 : 1); return [c * Math.sin(phi) * L, c * Math.cos(phi) * L]; };
    const sx = s * 0.02 * u, sy = neckY + 0.1 * u;
    const [ax, ay] = vec(A.sw, L1), ex = sx + ax, ey = sy + ay;
    const [bx, by] = vec(A.sw + (A.el || 0), L2), hx = ex + bx, hy = ey + by;
    seg(sx, sy, ex, ey); seg(ex, ey, hx, hy);
    disc(ctx, hx, hy, lw * 0.75, col);
    if (prop && s === 1) { ctx.shadowBlur = 0; const pp = propParts2d(prop); if (pp) { const PP = { parts: pp }; R.parts2d(ctx, PP, 'handR', hx, hy, u, dir, 'back', 1, 0); R.parts2d(ctx, PP, 'handR', hx, hy, u, dir, 'front', 1, 0); } else if (typeof prop === 'string') R.prop(ctx, prop, hx, hy, u, dir, emote, t); glow(true); }
    if (E.hasParts) { const an = s > 0 ? 'handR' : 'handL'; R.parts2d(ctx, D, an, hx, hy, u, dir, 'back', 1, 0); R.parts2d(ctx, D, an, hx, hy, u, dir, 'front', 1, 0); }
    if (PD) { const an = s > 0 ? 'handR' : 'handL'; R.parts2d(ctx, PD, an, hx, hy, u, dir, 'back', 1, 0); R.parts2d(ctx, PD, an, hx, hy, u, dir, 'front', 1, 0); }
  }

  // head: a circle with the same faces as everyone else
  ctx.save(); ctx.translate(0, hipY); ctx.rotate(P.roll * 0.9); ctx.translate(0, headY - hipY); ctx.rotate(P.hy * 0.05 + P.roll * 0.4);
  if (E.hasParts) R.parts2d(ctx, D, 'head', 0, 0, u, dir, 'back', hs * 1.1);
  if (PD) R.parts2d(ctx, PD, 'head', 0, 0, u, dir, 'back', hs * 1.1);
  disc(ctx, 0, 0, hr, fill); ring(ctx, 0, 0, hr, lw * 0.9, col);
  ctx.shadowBlur = 0;
  const acc = ch.accessory || 'none';
  if (E.inside === 'brain' || E.inside === 'skeleton') insideHead(ctx, E.inside, hr * 1.75, t);
  else {
    const k = hr * 2 * 0.8 / 0.64, phase = (ch.id || 'a').charCodeAt(0) * 0.37, face = st.face || 'neutral';
    const map = (c) => (c === '#17171c' || c === '#17171d' || c === '#3b1f24' ? faceCol : c);
    faceTo((x, y, rot, w, h, c) => { ctx.save(); ctx.translate(x * k, -y * k); ctx.rotate(-rot); ctx.fillStyle = map(c); ctx.fillRect(-w * k / 2, -h * k / 2, w * k, h * k); ctx.restore(); }, face, t, phase, !!E.talk);
    if (acc === 'glasses') { for (const s of [-1, 1]) ring(ctx, s * 0.36 * hr, -0.1 * hr, 0.3 * hr, lw * 0.4, faceCol); }
  }
  glow(true);
  if (acc === 'beanie' || acc === 'cap') {
    ctx.beginPath(); ctx.arc(0, -0.1 * hr, hr * 1.03, Math.PI, 0); ctx.closePath();
    if (skin === 1) { ctx.lineWidth = lw * 0.7; ctx.strokeStyle = col; ctx.stroke(); } else { ctx.fillStyle = skin === 0 ? INK : shade2(col, 0.8); ctx.fill(); }
    if (acc === 'cap') line(ctx, dir * 0.05 * hr, -0.1 * hr, dir * 1.3 * hr, -0.1 * hr, lw * 0.8, skin === 0 ? INK : col);
    else disc(ctx, 0, -1.1 * hr, hr * 0.17, skin === 1 ? col : '#f4f4f4');
  } else if (acc === 'headphones') {
    ctx.beginPath(); ctx.arc(0, 0, hr * 1.12, Math.PI, 0); ctx.lineWidth = lw * 0.8; ctx.strokeStyle = skin === 0 ? INK : col; ctx.stroke();
    for (const s of [-1, 1]) disc(ctx, s * hr * 1.12, 0.05 * hr, hr * 0.22, skin === 0 ? INK : col);
  }
  if (E.hasParts) R.parts2d(ctx, D, 'head', 0, 0, u, dir, 'front', hs * 1.1);
  if (PD) R.parts2d(ctx, PD, 'head', 0, 0, u, dir, 'front', hs * 1.1);
  ctx.restore();
  ctx.restore();
}
