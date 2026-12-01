// Blocky (Roblox-like) 3D characters built from boxes, drawn with the GL3D engine.
import { Stack, hex } from './gl3d.js';
import { pose, poseOf } from './anim.js';
import { propParts } from './props.js';
import { powerState, recoloured } from './powers.js';
import { drawSmooth, drawStick, drawExtraSmooth, drawExtraStick } from './bodies3d.js';

const S = new Stack();
const EYE = '#17171c', MOUTH = '#3b1f24', BROW = '#17171d';      // BROW is a separate colour so the normal 3D people can give their eyebrows the hair colour

export function luminance(c) { const [r, g, b] = hex(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
export function shade(c, k) { const [r, g, b] = hex(c); const f = v => Math.max(0, Math.min(1, v * k)); return [f(r), f(g), f(b)]; }

function decal(g, text, color, w = 256, h = 128) {
  const font = '900 ' + Math.round(h * 0.62) + 'px "Archivo Black", Impact, sans-serif';
  return g.texture(`decal:${text}:${color}`, w, h, (ctx) => {
    ctx.clearRect(0, 0, w, h);
    ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let size = Math.round(h * 0.62);
    while (ctx.measureText(text).width > w * 0.92 && size > 12) { size -= 4; ctx.font = `900 ${size}px "Archivo Black", Impact, sans-serif`; }
    ctx.fillStyle = color; ctx.fillText(text, w / 2, h / 2 + 4);
  });
}

function limb(g, w, h, d, topColor, botColor, split) {
  // pivot at the top of the limb; origin is expected to be the pivot
  const th = h * split, bh = h - th;
  S.push(); S.translate(0, -th / 2, 0); g.box(S.m, w, th, d, topColor); S.pop();
  S.push(); S.translate(0, -th - bh / 2, 0); g.box(S.m, w * 0.98, bh, d * 0.98, botColor); S.pop();
}

/**
 * The face on a head. fc = null: flat features on the front of a box head (the blocky body).
 * fc = {k, R, sclera, eye, mouth, em}: features laid on a round head of radius R, as round lozenges (k = size of the head compared with the box one).
 */
function face(g, face, t, blinkPhase, talk, fc) {
  const z = 0.322, o = { noShadow: true };
  const blink = ((t + blinkPhase) % 3.6) < 0.12;
  const flat = (x, y, w, h, rot, col, dz) => { S.push(); S.translate(x, y, z + dz); S.rotZ(rot); g.box(S.m, w, h, 0.02, col, o); S.pop(); };
  const round = (x, y, w, h, rot, col, dz) => {
    const k = fc.k, R = fc.R, X = x * k, Y = y * k, es = fc.es || 1;
    const a = Math.asin(Math.max(-0.92, Math.min(0.92, X / R))), b = Math.asin(Math.max(-0.92, Math.min(0.92, Y / R)));
    const c2 = col === EYE && fc.eye ? fc.eye : col === MOUTH && fc.mouth ? fc.mouth : col === BROW ? (fc.brow || fc.eye || EYE) : col;
    const oo = fc.em ? { noShadow: true, em: fc.em } : o;
    const big = (col === EYE && h >= 0.06) || (col === '#ffffff' && h >= 0.14);        // an open eye (and the white of a wide one) follows the character's eye size
    if (big) { w *= es; h *= es; }
    S.push(); S.rotY(a); S.rotX(-b); S.translate(0, 0, R + 0.006 + dz); S.rotZ(rot);
    if (fc.sclera && col === EYE && h >= 0.06) {
      g.prim('ssph', S.m, w * k * 1.9, h * k * 1.3, 0.03, '#ffffff', o); S.translate(0, 0, 0.004);
      if (fc.iris) {                                                   // a coloured iris, a smaller pupil and a glint of light: a real-looking eye
        g.prim('ssph', S.m, w * k * 1.3, h * k * 1.12, 0.03, fc.iris, o); S.translate(0, 0, 0.004);
        g.prim('ssph', S.m, w * k * 0.62, h * k * 0.62, 0.03, c2, oo); S.translate(w * k * 0.2, h * k * 0.22, 0.004);
        g.prim('ssph', S.m, w * k * 0.34, w * k * 0.34, 0.03, '#ffffff', { noShadow: true, em: 0.9 });
        S.pop(); return;
      }
      S.translate(0, 0, 0.003);
    }
    g.prim('ssph', S.m, w * k, h * k, 0.03, c2, oo);
    S.pop();
  };
  const eye = (x, y, w, h, rot = 0, col = EYE, dz = 0) => (fc ? round(x, y, w, h, rot, col, dz) : flat(x, y, w, h, rot, col, dz));
  const brow = (x, y, rot) => eye(x, y, 0.13, 0.032 * (fc && fc.browK || 1), rot, BROW);
  const ey = 0.06;
  // while a character talks the mouth opens and closes (a few syllables per second)
  const open = talk ? 0.2 + 0.8 * Math.abs(Math.sin(t * 9.1) * Math.sin(t * 3.7 + 1)) : 0;
  const talking = (x = 0, w = 0.15) => { eye(x, -0.145 + 0.01 * (1 - open), w + 0.05 * open, 0.03 + 0.11 * open, 0, MOUTH); if (open > 0.55) eye(x, -0.1, w * 0.8, 0.03, 0, '#ffffff', 0.002); };
  const wide = (dx = 0.14, h = 0.16, pup = 0.045) => { for (const sx of [-1, 1]) { eye(sx * dx, ey, 0.11, h, 0, '#ffffff'); eye(sx * dx, ey, pup, pup * 1.2, 0, EYE, 0.004); } };
  if (face === 'laugh') {
    eye(-0.14, ey, 0.12, 0.035, 0.5); eye(0.14, ey, 0.12, 0.035, -0.5);
    eye(-0.2, ey - 0.02, 0.07, 0.03, -0.5); eye(0.2, ey - 0.02, 0.07, 0.03, 0.5);
    eye(0, -0.13, 0.24, 0.15, 0, MOUTH); eye(0, -0.075, 0.2, 0.04, 0, '#ffffff');
    return;
  }
  if (face === 'worried') {
    const eh = blink ? 0.02 : 0.1; eye(-0.14, ey, 0.075, eh); eye(0.14, ey, 0.075, eh);
    brow(-0.14, 0.19, -0.3); brow(0.14, 0.19, 0.3);
    if (talk) talking(0, 0.12); else { eye(-0.045, -0.15, 0.08, 0.03, 0.35, MOUTH); eye(0.045, -0.15, 0.08, 0.03, -0.35, MOUTH); }
    return;
  }
  if (face === 'smirk') {
    const eh = blink ? 0.02 : 0.09; eye(-0.14, ey, 0.075, eh); eye(0.14, ey, 0.075, eh);
    brow(-0.14, 0.2, 0.12); brow(0.14, 0.165, -0.12);
    if (talk) talking(0.03, 0.13); else { eye(0.03, -0.135, 0.14, 0.03, 0.18, MOUTH); eye(0.115, -0.112, 0.05, 0.03, 0.9, MOUTH); }
    return;
  }
  if (face === 'sleepy') {
    eye(-0.14, ey - 0.025, 0.09, 0.03); eye(0.14, ey - 0.025, 0.09, 0.03);
    brow(-0.14, 0.12, -0.12); brow(0.14, 0.12, 0.12);
    if (talk) talking(0, 0.1); else eye(0, -0.15, 0.07, 0.055 + 0.02 * Math.sin(t * 1.6), 0, MOUTH);
    return;
  }
  if (face === 'strained') {   // eyes squeezed shut, teeth gritted
    for (const sx of [-1, 1]) { eye(sx * 0.15, ey + 0.022, 0.1, 0.03, sx * 0.5); eye(sx * 0.15, ey - 0.022, 0.1, 0.03, -sx * 0.5); }
    brow(-0.14, 0.17, 0.4); brow(0.14, 0.17, -0.4);
    eye(0, -0.14, 0.25, 0.11, 0, '#ffffff'); eye(0, -0.085, 0.25, 0.022, 0, MOUTH); eye(0, -0.195, 0.25, 0.022, 0, MOUTH); eye(0, -0.14, 0.25, 0.018, 0, MOUTH);
    for (const x of [-0.11, 0, 0.11]) eye(x, -0.14, 0.014, 0.11, 0, MOUTH);
    return;
  }
  if (face === 'scared') {
    wide(0.14, 0.17, 0.04);
    brow(-0.14, 0.23, -0.22); brow(0.14, 0.23, 0.22);
    const sh = Math.sin(t * 34) * 0.004;
    eye(sh, -0.15, 0.14, 0.1, 0, MOUTH); eye(sh, -0.112, 0.1, 0.025, 0, '#ffffff', 0.002);
    return;
  }
  if (face === 'determined') {
    const eh = blink ? 0.02 : 0.07; eye(-0.14, ey, 0.085, eh); eye(0.14, ey, 0.085, eh);
    brow(-0.14, 0.15, 0.3); brow(0.14, 0.15, -0.3);
    if (talk) talking(0, 0.14); else { eye(0, -0.14, 0.15, 0.035, 0, MOUTH); eye(0.085, -0.125, 0.04, 0.03, 0.5, MOUTH); }
    return;
  }
  if (face === 'wow') {
    wide(0.14, 0.15, 0.06);
    brow(-0.14, 0.235, 0.05); brow(0.14, 0.235, -0.05);
    eye(0, -0.15, 0.09, 0.11, 0, MOUTH);
    return;
  }
  if (face === 'cry') {
    eye(-0.14, ey, 0.11, 0.03); eye(0.14, ey, 0.11, 0.03);
    brow(-0.14, 0.17, -0.38); brow(0.14, 0.17, 0.38);
    const k = (t * 0.9) % 1;
    for (const sx of [-1, 1]) eye(sx * 0.17, ey - 0.07 - 0.1 * k, 0.034, 0.1, 0, '#6fc3ff', 0.003);
    eye(0, -0.15, 0.2, 0.1, 0, MOUTH);
    return;
  }
  const eh = blink ? 0.02 : (face === 'shock' ? 0.15 : 0.1), ew = face === 'shock' ? 0.1 : 0.075;
  eye(-0.14, ey, ew, eh); eye(0.14, ey, ew, eh);
  if (face === 'shock') { brow(-0.14, 0.2, 0.15); brow(0.14, 0.2, -0.15); eye(0, -0.14, 0.13, 0.17, 0, MOUTH); }
  else if (face === 'sad') { brow(-0.14, 0.17, -0.38); brow(0.14, 0.17, 0.38); eye(0, -0.15, 0.14, 0.03, 0, MOUTH); eye(-0.085, -0.175, 0.06, 0.03, -0.5, MOUTH); eye(0.085, -0.175, 0.06, 0.03, 0.5, MOUTH); }
  else if (face === 'angry') { brow(-0.14, 0.17, 0.42); brow(0.14, 0.17, -0.42); eye(0, -0.14, 0.17, 0.035, 0, MOUTH); }
  else if (talk) talking(0, face === 'smile' ? 0.17 : 0.15);
  else if (face === 'smile') { eye(0, -0.135, 0.15, 0.032, 0, MOUTH); eye(-0.095, -0.11, 0.06, 0.032, -0.55, MOUTH); eye(0.095, -0.11, 0.06, 0.032, 0.55, MOUTH); }
  else { eye(0, -0.135, 0.17, 0.03, 0, MOUTH); }
}

/**
 * The face of a blocky character for flat (2D) bodies: calls put(x, y, rot, w, h, color) once per feature, in head units
 * (the head is 0.64 wide, y points up). This way the 2D blocky and stickman faces are the same 14 faces as the 3D ones.
 */
export function faceTo(put, name, t, phase, talk) {
  S.reset();
  face({ box: (m, w, h, d, col) => put(m[12], m[13], Math.atan2(m[1], m[0]), w, h, col) }, name, t, phase, talk, null);
}

function hairAndHat(g, ch) {
  const hc = ch.hair, o = {};
  const style = ch.hairStyle || 'short';
  const acc = ch.accessory || 'none';
  const hatColor = shade(ch.shirt, 0.9);
  if (acc !== 'beanie' && acc !== 'cap') {
    if (style === 'short') {
      S.push(); S.translate(0, 0.3, -0.02); g.box(S.m, 0.66, 0.14, 0.66, hc, o); S.pop();
      S.push(); S.translate(0, 0.1, -0.33); g.box(S.m, 0.64, 0.4, 0.07, hc, o); S.pop();
      S.push(); S.translate(0, 0.27, 0.3); g.box(S.m, 0.64, 0.1, 0.1, hc, o); S.pop();
    } else if (style === 'spiky') {
      S.push(); S.translate(0, 0.3, -0.02); g.box(S.m, 0.66, 0.1, 0.66, hc, o); S.pop();
      for (const [x, z, h] of [[-0.22, 0.12, 0.3], [0, 0.0, 0.38], [0.22, 0.12, 0.3], [-0.12, -0.2, 0.3], [0.14, -0.2, 0.3]]) {
        S.push(); S.translate(x, 0.34 + h / 2, z); g.prim('cone', S.m, 0.22, h, 0.22, hc, o); S.pop();
      }
      S.push(); S.translate(0, 0.1, -0.33); g.box(S.m, 0.64, 0.4, 0.07, hc, o); S.pop();
    } else if (style === 'long') {
      S.push(); S.translate(0, 0.3, -0.02); g.box(S.m, 0.68, 0.14, 0.68, hc, o); S.pop();
      S.push(); S.translate(0, -0.12, -0.34); g.box(S.m, 0.68, 0.86, 0.1, hc, o); S.pop();
      S.push(); S.translate(-0.34, -0.02, -0.06); g.box(S.m, 0.07, 0.62, 0.54, hc, o); S.pop();
      S.push(); S.translate(0.34, -0.02, -0.06); g.box(S.m, 0.07, 0.62, 0.54, hc, o); S.pop();
      S.push(); S.translate(0, 0.25, 0.31); g.box(S.m, 0.66, 0.14, 0.08, hc, o); S.pop();
    }
  } else {
    // keep a little hair showing under hats
    S.push(); S.translate(0, 0.1, -0.33); g.box(S.m, 0.64, 0.4, 0.07, style === 'bald' ? ch.skin : hc, o); S.pop();
  }
  if (acc === 'beanie') {
    S.push(); S.translate(0, 0.37, -0.01); g.box(S.m, 0.7, 0.3, 0.7, hatColor, o); S.pop();
    S.push(); S.translate(0, 0.25, 0.0); g.box(S.m, 0.73, 0.09, 0.73, shade(ch.shirt, 0.7), o); S.pop();
    S.push(); S.translate(0, 0.58, 0); g.prim('sph', S.m, 0.2, 0.2, 0.2, shade(ch.shirt, 1.1), o); S.pop();
    const letter = (ch.shirtText || ch.name || '').trim().charAt(0).toUpperCase();
    if (letter) {
      S.push(); S.translate(0, 0.38, 0.36); g.quad(S.m, 0.22, 0.22, decal(g, letter, luminance(hatColor) > 0.5 ? '#1b1b1f' : '#ffd23f', 128, 128)); S.pop();
    }
  } else if (acc === 'cap') {
    S.push(); S.translate(0, 0.36, -0.01); g.box(S.m, 0.68, 0.22, 0.68, hatColor, o); S.pop();
    S.push(); S.translate(0, 0.27, 0.42); g.box(S.m, 0.5, 0.04, 0.3, shade(ch.shirt, 0.7), o); S.pop();
  } else if (acc === 'glasses') {
    const f = '#15151a', z = 0.325;
    for (const sx of [-1, 1]) {
      const cx = sx * 0.14;
      for (const [dx, dy, w, h] of [[0, 0.075, 0.24, 0.028], [0, -0.075, 0.24, 0.028], [-0.12, 0, 0.028, 0.15], [0.12, 0, 0.028, 0.15]]) {
        S.push(); S.translate(cx + dx, 0.06 + dy, z); g.box(S.m, w, h, 0.03, f, { noShadow: true }); S.pop();
      }
    }
    S.push(); S.translate(0, 0.07, z); g.box(S.m, 0.06, 0.028, 0.03, f, { noShadow: true }); S.pop();
  } else if (acc === 'headphones') {
    const c = '#222833';
    S.push(); S.translate(0, 0.33, 0); g.box(S.m, 0.74, 0.06, 0.1, c, o); S.pop();
    for (const sx of [-1, 1]) {
      S.push(); S.translate(sx * 0.36, 0.13, 0); g.box(S.m, 0.05, 0.4, 0.08, c, o); S.pop();
      S.push(); S.translate(sx * 0.38, -0.02, 0); g.box(S.m, 0.14, 0.26, 0.26, shade(ch.shirt, 1.0), o); S.pop();
    }
  }
}


// multi-segment limb: segs = [[fraction, color], ...] from the pivot downwards
function limbSegs(g, w, h, d, segs) {
  let y = 0;
  segs.forEach(([f, col], i) => {
    const sh = h * f, k = 1 - i * 0.01;
    S.push(); S.translate(0, -y - sh / 2, 0); g.box(S.m, w * k, sh, d * k, col); S.pop();
    y += sh;
  });
}

// AI-designed extra parts (horns, wings, tails, swords...) attached to an anchor of the body
function drawParts(g, parts, anchor) {
  if (!parts) return;
  for (const p of parts) {
    if (p.on !== anchor) continue;
    S.push(); S.translate(p.pos[0], p.pos[1], p.pos[2]); S.rotY(p.rot[1]); S.rotX(p.rot[0]); S.rotZ(p.rot[2]);
    g.prim(p.shape, S.m, p.size[0], p.size[1], p.size[2], p.color, p.glow ? { em: 0.9 } : undefined);
    S.pop();
  }
}

// clothing extras, drawn in torso-local space (centre of the 0.78 x 0.8 x 0.42 torso box)
function outfitExtras(g, D, ch) {
  const shirt = ch.shirt, acc = D.accent;
  switch (D.outfit) {
    case 'hoodie':
      S.push(); S.translate(0, 0.46, -0.2); g.box(S.m, 0.56, 0.24, 0.24, shade(shirt, 0.82)); S.pop();
      S.push(); S.translate(0, -0.08, 0.215); g.box(S.m, 0.5, 0.18, 0.03, shade(shirt, 0.8)); S.pop();
      for (const sx of [-1, 1]) { S.push(); S.translate(sx * 0.08, 0.3, 0.215); g.box(S.m, 0.025, 0.2, 0.03, '#f4f1e8'); S.pop(); }
      break;
    case 'dress':
      S.push(); S.translate(0, -0.52, 0); g.box(S.m, 0.9, 0.24, 0.5, shirt); S.pop();
      S.push(); S.translate(0, -0.7, 0); g.box(S.m, 1.06, 0.2, 0.62, shade(shirt, 1.06)); S.pop();
      S.push(); S.translate(0, -0.26, 0); g.box(S.m, 0.8, 0.09, 0.46, acc); S.pop();
      break;
    case 'suit':
      S.push(); S.translate(0, 0.14, 0.214); g.box(S.m, 0.2, 0.52, 0.03, '#f4f4f4'); S.pop();
      S.push(); S.translate(0, 0.1, 0.23); g.box(S.m, 0.075, 0.42, 0.03, acc); S.pop();
      for (const sx of [-1, 1]) { S.push(); S.translate(sx * 0.17, 0.2, 0.222); S.rotZ(sx * -0.28); g.box(S.m, 0.1, 0.46, 0.03, shade(shirt, 0.75)); S.pop(); }
      break;
    case 'armor':
      S.push(); S.translate(0, 0.05, 0.02); g.box(S.m, 0.84, 0.52, 0.48, '#9aa3b2'); S.pop();
      S.push(); S.translate(0, 0.0, 0.255); g.box(S.m, 0.3, 0.3, 0.03, acc, { em: 0.35 }); S.pop();
      S.push(); S.translate(0, -0.33, 0.0); g.box(S.m, 0.8, 0.12, 0.46, shade(acc, 0.85)); S.pop();
      for (const sx of [-1, 1]) { S.push(); S.translate(sx * 0.5, 0.4, 0); g.box(S.m, 0.36, 0.17, 0.46, '#8892a3'); S.pop(); }
      break;
    case 'robe':
      S.push(); S.translate(0, -0.74, 0); g.box(S.m, 0.98, 0.72, 0.58, shade(shirt, 0.92)); S.pop();
      S.push(); S.translate(0, -0.28, 0); g.box(S.m, 0.82, 0.1, 0.46, acc); S.pop();
      S.push(); S.translate(0, 0.46, -0.04); g.box(S.m, 0.86, 0.1, 0.5, shade(shirt, 0.8)); S.pop();
      break;
    case 'overalls':
      S.push(); S.translate(0, -0.1, 0.214); g.box(S.m, 0.54, 0.46, 0.03, ch.pants); S.pop();
      for (const sx of [-1, 1]) { S.push(); S.translate(sx * 0.2, 0.26, 0.214); g.box(S.m, 0.1, 0.4, 0.03, ch.pants); S.pop(); S.push(); S.translate(sx * 0.2, 0.0, 0.232); g.box(S.m, 0.07, 0.07, 0.02, acc); S.pop(); }
      break;
    default: break;
  }
}

function heldProp(g, kind) {
  // origin = hand (bottom of arm), arm hangs along -y
  S.push();
  switch (kind) {
    case 'ball': S.translate(0, -0.1, 0.22); g.prim('sph', S.m, 0.32, 0.32, 0.32, '#e8742a'); break;
    case 'book': S.translate(0, -0.06, 0.16); S.rotX(-0.3); g.box(S.m, 0.3, 0.05, 0.4, '#c0392b'); S.translate(0, 0.03, 0); g.box(S.m, 0.27, 0.025, 0.37, '#f5efe0'); break;
    case 'phone': S.translate(0, -0.08, 0.14); S.rotX(-0.9); g.box(S.m, 0.11, 0.2, 0.02, '#111'); S.translate(0, 0, 0.012); g.box(S.m, 0.09, 0.17, 0.01, '#8fd3ff', { em: 1 }); break;
    case 'box': S.translate(0, -0.1, 0.26); g.box(S.m, 0.38, 0.34, 0.38, '#b98250'); S.translate(0, 0.17, 0); g.box(S.m, 0.4, 0.03, 0.12, '#e7d3a6'); break;
    case 'trophy': S.translate(0, 0.1, 0.1); g.prim('cyl', S.m, 0.14, 0.05, 0.14, '#b8860b'); S.translate(0, 0.14, 0); g.prim('cyl', S.m, 0.05, 0.24, 0.05, '#e6b422'); S.translate(0, 0.2, 0); g.prim('cone', S.m, 0.3, 0.26, 0.3, '#f5c518', {}); break;
    case 'bag': S.translate(0, -0.2, 0.0); g.box(S.m, 0.3, 0.34, 0.14, '#2f9e6e'); break;
    default: break;
  }
  S.pop();
}

// ---- superpowers (see powers.js) -------------------------------------------------------------------------------------
const PKIND = { flat: 'cyl', fring: 'torus', ring: 'torus', box: 'box', sph: 'sph', cyl: 'cyl', cone: 'cone', prism: 'prism' };
/** a view of the renderer that draws everything see-through and flat (no face, no shadow): used for afterimages, clones and ghosts */
/** blocky looks: 1 Voxel = every block is made of little pixel squares   2 Brick = glossy plastic with a stud on the head */
function skinView(g) {
  const sk = g.body ? g.body.skin | 0 : 0;
  if (!sk) return g;
  const v = Object.create(g), add = sk === 1 ? { vox: 0.065 } : { gloss: 0.5 };
  v.prim = (kind, m, sx, sy, sz, color, o) => g.prim(kind, m, sx, sy, sz, color, o && o.noShadow ? o : { ...add, ...(o || {}) });
  v.box = (m, sx, sy, sz, color, o) => v.prim('box', m, sx, sy, sz, color, o);
  v.quad = (...a) => g.quad(...a);       // the renderer tracks its current shader on itself, so it must be called as itself
  return v;
}
function ghostView(g, a) {
  const v = Object.create(g);
  v.prim = (kind, m, sx, sy, sz, color, o) => g.prim(kind, m, sx, sy, sz, color, { ...(o || {}), alpha: a, noShadow: true });
  v.box = (m, sx, sy, sz, color, o) => v.prim('box', m, sx, sy, sz, color, o);
  v.quad = () => {};
  return v;
}
/** remember a power piece with the matrix of the anchor it is fixed to (drawn after the body, see flushPower) */
function queuePower(late, parts, anchor) {
  for (const p of parts) {
    if (p.on !== anchor) continue;
    S.push(); S.translate(p.pos[0], p.pos[1] + (p.shape === 'flat' || p.shape === 'fring' ? 0.02 : 0), p.pos[2]); S.rotY(p.rot[1]); S.rotX(p.rot[0]); S.rotZ(p.rot[2]);
    if (p.shape === 'ring') S.rotX(Math.PI / 2);
    const [x, y, z] = p.size;
    late.push({ kind: PKIND[p.shape] || 'box', m: S.m.slice(), sx: x, sy: p.shape === 'ring' ? x * 0.5 : p.shape === 'fring' ? 0.5 : y, sz: p.shape === 'ring' ? x : z, color: p.color, glow: p.glow, a: p.a });
    S.pop();
  }
}
function flushPower(g, late) {
  if (!late.length || !g.mode.visible) return;
  const gl = g.gl;
  for (const p of late) if (p.a >= 1) g.prim(p.kind, p.m, p.sx, p.sy, p.sz, p.color, { em: p.glow ? 0.9 : 0, noShadow: true });
  if (gl) gl.depthMask(false);
  for (const p of late) if (p.a < 1) g.prim(p.kind, p.m, p.sx, p.sy, p.sz, p.color, { em: p.glow ? 0.9 : 0, alpha: Math.max(0.01, p.a), noShadow: true });
  if (gl) gl.depthMask(true);
}

// what the other bodies (bodies3d.js) borrow from here
const HELP = { S, pose, poseOf, face, shade, luminance, drawParts, propParts, queuePower, heldProp, decal };

/**
 * Draw one character.
 *  ch: cast entry   st: {emote, face}   at: {x,y,z,yaw}   t: seconds   prop: held prop name or null
 *  pw: { id, t } = a superpower (powers.js) and the real scene time, or null
 */
export function drawCharacter(g, ch0, st, at, t, prop, pw) {
  const emote = st.emote || 'idle';
  const PW = pw ? powerState(pw.id, pw.t, emote) : null, M = PW ? PW.mod : null;
  const ch = M && M.recolor ? recoloured(ch0, M.recolor) : ch0;
  const late = PW ? [] : null;
  if (PW) {
    // afterimages and clones: the same character again, see-through, beside or behind it
    if (M.copies) for (const c of M.copies) {
      const yaw = at.yaw || 0, dx = c.dx || 0, dz = c.dz || 0;
      const at2 = { x: at.x + dx * Math.cos(yaw) + dz * Math.sin(yaw), y: at.y, z: at.z - dx * Math.sin(yaw) + dz * Math.cos(yaw), yaw };
      drawCharacter(ghostView(g, c.a), recoloured(ch0, { tint: c.tint }), st, at2, t + (c.dt || 0), prop, null);
    }
    S.reset(); S.translate(at.x, at.y, at.z); S.rotY(at.yaw || 0);
    queuePower(late, PW.parts, 'root');
  }
  if (!(M && M.hide)) {
    const gg = M && M.alpha < 0.995 ? ghostView(g, Math.max(0.04, M.alpha)) : g, kind = g.body ? g.body.kind : 'blocky';
    if (kind === 'smooth') drawSmooth(gg, HELP, ch, st, at, t, prop, PW, late);
    else if (kind === 'stick') drawStick(gg, HELP, ch, st, at, t, prop, PW, late);
    else drawBody(skinView(gg), ch, st, at, t, prop, PW, late);
  }
  if (PW) flushPower(g, late);
}

function drawBody(g, ch, st, at, t, prop, PW, late) {
  const emote = st.emote || 'idle';
  const P = poseOf(st, t), M = PW ? PW.mod : null;
  if (M && M.pose) M.pose(P, PW.t, emote);
  const D = ch.design || null;
  const skin = ch.skin, shirt = ch.shirt, pants = ch.pants;
  const shoe = (D && D.shoes) || (luminance(pants) > 0.55 ? '#2a2a30' : '#f2f2f2');
  const covered = D && (D.outfit === 'dress' || D.outfit === 'robe');
  const legSegs = D && D.bottoms === 'shorts' && !covered ? [[0.34, pants], [0.5, skin], [0.16, shoe]] : (covered ? [[0.84, skin], [0.16, shoe]] : [[0.84, pants], [0.16, shoe]]);
  const pp = (anchor) => { if (late) queuePower(late, PW.parts, anchor); };
  S.reset(); S.translate(at.x + (M ? M.dx : 0), at.y + P.y + (M ? M.lift : 0), at.z); S.rotY((at.yaw || 0) + P.yaw); if (P.fz) S.translate(0, 0, P.fz); S.rotX(P.pitch); S.rotZ(P.roll + (M ? M.roll : 0));
  if (M && (M.sx !== 1 || M.sy !== 1 || M.sz !== 1)) S.scale(M.sx, M.sy, M.sz);
  if (D) { const bw = D.build; S.scale(D.height * bw, D.height, D.height * (0.55 + 0.45 * bw)); }

  // legs
  if (!(M && M.hideLegs)) for (const sx of [-1, 1]) {
    const L = sx < 0 ? P.lL : P.lR;
    S.push(); S.translate(sx * 0.19, 0.8, 0); S.rotZ(sx * L.sp); S.rotX(-L.sw);
    limbSegs(g, 0.35, 0.8, 0.36, legSegs);
    S.pop();
  }
  // upper body pivots at the hips
  S.push(); S.translate(0, 0.8, 0); S.rotX(P.lean + (M ? M.lean : 0));
  if (D && D.parts.length) drawParts(g, D.parts, 'hips');
  pp('hips');
  S.push(); S.translate(0, 0.4, 0); g.box(S.m, 0.78, 0.8, 0.42, shirt);
  if (D) outfitExtras(g, D, ch);
  if (D && D.parts.length) drawParts(g, D.parts, 'torso');
  pp('torso');
  const t1 = ch.shirtText && ch.shirtText.trim();
  if (t1 && !(D && (D.outfit === 'armor' || D.outfit === 'suit' || D.outfit === 'overalls'))) {
    S.translate(0, 0.08, 0.214);
    g.quad(S.m, 0.66, 0.33, decal(g, t1.toUpperCase().slice(0, 6), luminance(shirt) > 0.55 ? '#1b1b1f' : '#ffd23f'));
  }
  S.pop();
  // arms
  for (const sx of [-1, 1]) {
    const A = sx < 0 ? P.aL : P.aR;
    S.push(); S.translate(sx * 0.545, 0.8, 0); S.rotZ(sx * A.sp); S.rotX(-A.sw);
    S.push(); S.translate(0, -0.155, 0); g.box(S.m, 0.3, 0.31, 0.32, shirt); S.pop();               // upper arm
    S.push(); S.translate(0, -0.31, 0); S.rotX(-(A.el || 0));                                          // elbow
    S.push(); S.translate(0, -0.157, 0); g.box(S.m, 0.297, 0.314, 0.317, shirt); S.pop();               // forearm
    S.translate(0, -0.49, 0);                                                                           // now at the hand
    S.push(); S.translate(0, 0.088, 0); g.box(S.m, 0.294, 0.176, 0.314, skin); S.pop();
    S.push();
    if (D && D.parts.length) drawParts(g, D.parts, sx > 0 ? 'handR' : 'handL');
    if (sx > 0 && prop) { const pp2 = propParts(prop); if (pp2) drawParts(g, pp2, 'handR'); else if (typeof prop === 'string' && !(emote === 'dribble' && prop === 'ball')) heldProp(g, prop); }
    pp(sx > 0 ? 'handR' : 'handL');
    S.pop();   // hand attachments
    S.pop();   // elbow
    S.pop();   // shoulder
  }
  // head
  S.push(); S.translate(0, 0.8, 0); S.rotX(P.hx); S.rotY(P.hy); S.translate(0, 0.33 + (D ? 0.32 * (D.headSize - 1) : 0), 0);
  if (D && D.headSize !== 1) S.scale(D.headSize, D.headSize, D.headSize);
  g.box(S.m, 0.64, 0.64, 0.64, skin);
  face(g, st.face || 'neutral', t, (ch.id || 'a').charCodeAt(0) * 0.37, emote === 'talk');
  hairAndHat(g, ch);
  if (g.body && g.body.skin === 2 && (!ch.accessory || ch.accessory === 'none' || ch.accessory === 'glasses' || ch.accessory === 'headphones') && ch.hairStyle !== 'spiky') {
    S.push(); S.translate(0, 0.44, 0); g.prim('cyl12', S.m, 0.3, 0.14, 0.3, ch.hairStyle === 'bald' ? skin : ch.hair, { gloss: 0.7 }); S.pop();   // the stud on top of a brick figure's head
  }
  if (D && D.parts.length) drawParts(g, D.parts, 'head');
  pp('head');
  S.pop();
  S.pop();

  // dribbled ball bounces beside the character (world space of the character root)
  if (emote === 'dribble' && prop === 'ball') {
    S.reset(); S.translate(at.x, at.y, at.z); S.rotY((at.yaw || 0) + P.yaw);
    const d = t * 7;
    S.translate(0.62, 0.18 + Math.abs(Math.sin(d + 0.6)) * 0.85, 0.38);
    g.prim('sph', S.m, 0.34, 0.34, 0.34, '#e8742a');
  }
}

/** A small, cheap crowd member (for stands and street scenes). */
export function drawExtra(g, x, y, z, yaw, c, t, cheer) {
  const kind = g.body ? g.body.kind : 'blocky';
  if (kind === 'smooth') return drawExtraSmooth(g, HELP, x, y, z, yaw, c, t, cheer);
  if (kind === 'stick') return drawExtraStick(g, HELP, x, y, z, yaw, c, t, cheer);
  S.reset(); S.translate(x, y + (cheer ? Math.abs(Math.sin(t * 6 + c.ph)) * 0.18 : Math.sin(t * 2 + c.ph) * 0.01), z); S.rotY(yaw);
  S.push(); S.translate(0, 0.35, 0); g.box(S.m, 0.34, 0.7, 0.26, c.pants); S.pop();
  S.push(); S.translate(0, 0.98, 0); g.box(S.m, 0.46, 0.55, 0.28, c.shirt); S.pop();
  const a = cheer ? 2.4 + Math.sin(t * 6 + c.ph) * 0.4 : 0.1;
  for (const sx of [-1, 1]) {
    S.push(); S.translate(sx * 0.3, 1.2, 0); S.rotZ(sx * a); S.translate(0, -0.24, 0); g.box(S.m, 0.14, 0.5, 0.14, c.skin); S.pop();
  }
  S.push(); S.translate(0, 1.5, 0); g.box(S.m, 0.4, 0.4, 0.4, c.skin);
  S.translate(0, 0.19, -0.02); g.box(S.m, 0.42, 0.1, 0.42, c.hair);
  S.translate(0, -0.12, 0.2); g.box(S.m, 0.07, 0.05, 0.02, EYE, { noShadow: true });
  S.pop();
}

export function drawBench(g, x, y, z, yaw = 0) {
  S.reset(); S.translate(x, y, z); S.rotY(yaw);
  const wood = '#8a5a3c', dark = '#3b3b42';
  S.push(); S.translate(0, 0.33, 0); g.box(S.m, 1.5, 0.08, 0.55, wood); S.pop();
  S.push(); S.translate(0, 0.72, -0.27); g.box(S.m, 1.5, 0.34, 0.06, wood); S.pop();
  for (const sx of [-1, 1]) { S.push(); S.translate(sx * 0.65, 0.17, 0); g.box(S.m, 0.08, 0.34, 0.5, dark); S.pop(); S.push(); S.translate(sx * 0.65, 0.5, -0.27); g.box(S.m, 0.08, 0.5, 0.06, dark); S.pop(); }
}
