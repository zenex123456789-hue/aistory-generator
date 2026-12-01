// Two more 3D character bodies besides the blocky one (chars3d.js):
//   smooth - rounded, toy-like people: big head, round eyes, tube limbs, mitten hands, round shoes (the news-report / "Captain Timmy" look)
//   stick  - a stick figure made of tubes and balls
// They use the same pose numbers (anim.js), the same hand / head / torso attachment points (props, AI parts, superpowers),
// and the same faces as the blocky body, so every emote, face, prop and power works on all three.
// chars3d.js hands us its helpers in `H` (no import back, so there is no cycle).

const TAU = Math.PI * 2;
export const INK = '#15151b';

// ---------------------------------------------------------------------------------------------------------------- colours
const hex3 = (c) => { const h = /^#[0-9a-f]{6}$/i.test(c) ? c : '#888888'; return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; };
const toHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export function punch(c, sat = 1.25, lift = 0) {      // a stronger version of a colour (for neon / marker lines)
  const [r, g, b] = hex3(c), l = 0.3 * r + 0.59 * g + 0.11 * b;
  return toHex(l + (r - l) * sat + lift, l + (g - l) * sat + lift, l + (b - l) * sat + lift);
}
const lumOf = (c) => { const [r, g, b] = hex3(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
const satOf = (c) => { const [r, g, b] = hex3(c), mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx ? (mx - mn) / mx : 0; };
/** the colour a stick figure is drawn in: Ink is always black pen; Neon and Marker use the most colourful of the character's colours */
export function stickColor(ch, skin) {
  if (skin === 0) return INK;
  const cands = [ch.shirt, ch.pants, ch.hair].filter(Boolean);
  let best = cands[0] || '#3d5bd9', score = -1;
  cands.forEach((c, i) => { const l = lumOf(c); const sc = satOf(c) * (l > 0.9 ? 0.2 : l < 0.12 ? 0.3 : 1) + (i === 0 ? 0.08 : 0); if (sc > score) { score = sc; best = c; } });
  return skin === 1 ? punch(best, 1.5, 70) : punch(best, 1.15, 0);
}

// ---------------------------------------------------------------------------------------------------------------- setup shared by both bodies
function place(H, g, at, P, M, D) {
  const S = H.S;
  S.reset(); S.translate(at.x + (M ? M.dx : 0), at.y + P.y + (M ? M.lift : 0), at.z); S.rotY((at.yaw || 0) + P.yaw); if (P.fz) S.translate(0, 0, P.fz); S.rotX(P.pitch); S.rotZ(P.roll + (M ? M.roll : 0));
  if (M && (M.sx !== 1 || M.sy !== 1 || M.sz !== 1)) S.scale(M.sx, M.sy, M.sz);
  if (D) { const bw = D.build; S.scale(D.height * bw, D.height, D.height * (0.55 + 0.45 * bw)); }
}

// ================================================================================================================ SMOOTH
/** where the face sits on the round head */
export const SMOOTH_FACE = { k: 1.2, R: 0.385, sclera: true };
const HEAD_K = 0.8;                                                   // the head is smaller than a toy's: closer to a real person's proportions
const EYE_COLOURS = ['#4a2c17', '#5b3a24', '#2f5d8a', '#4f7a46', '#7a5a2a', '#35353b'];
const irisOf = (ch) => { let h = 7; for (const c of String(ch.id || 'a') + String(ch.name || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return EYE_COLOURS[h % EYE_COLOURS.length]; };
const LONG_SLEEVES = new Set(['hoodie', 'suit', 'armor', 'robe']);

export function drawSmooth(g, H, ch, st, at, t, prop, PW, late) {
  const { S, poseOf, face, shade, luminance, drawParts, propParts, queuePower, heldProp, decal } = H;
  const emote = st.emote || 'idle';
  const P = poseOf(st, t), M = PW ? PW.mod : null;
  if (M && M.pose) M.pose(P, PW.t, emote);
  const D = ch.design || null, skin = ch.skin, shirt = ch.shirt, pants = ch.pants;
  const Lg = D ? D.legs || 1 : 1, Ar = D ? D.arms || 1 : 1, Ey = D ? D.eyes || 1 : 1, hs = D ? D.headSize : 1;      // body proportions (sizes.js)
  const sk = g.body.skin | 0, ink = sk === 2 ? { c: INK, w: 0.024 } : undefined;
  const cloth = { gloss: sk === 0 ? 0.1 : sk === 1 ? 0.04 : 0, rim: sk === 2 ? 0 : 0.32, outline: ink };
  const flesh = { gloss: sk === 0 ? 0.12 : sk === 1 ? 0.08 : 0, skin: 1, rim: sk === 2 ? 0 : 0.5, outline: ink };
  const hairM = { gloss: sk === 0 ? 0.32 : sk === 1 ? 0.22 : 0, rim: sk === 2 ? 0 : 0.45, outline: ink };
  const shoeM = { gloss: sk === 2 ? 0 : 0.3, rim: sk === 2 ? 0 : 0.2, outline: ink };
  const mat = cloth;
  const shoe = (D && D.shoes) || (luminance(pants) > 0.55 ? '#2a2a30' : '#f4f4f4'), sole = luminance(shoe) > 0.5 ? '#cfcfd4' : '#eeeeee';
  const covered = D && (D.outfit === 'dress' || D.outfit === 'robe');
  const shorts = D && D.bottoms === 'shorts' && !covered;
  const longSleeves = !!D && LONG_SLEEVES.has(D.outfit);
  const pp = (anchor) => { if (late) queuePower(late, PW.parts, anchor); };
  const ball = (x, y, z, sx, sy, sz, col, o) => { S.push(); S.translate(x, y, z); g.prim('ssph', S.m, sx, sy, sz, col, o || mat); S.pop(); };
  // a limb piece that is wide at the top (diameter `top`) and narrower at the bottom, hanging down from the origin
  const taper = (top, len, col, o) => { S.push(); S.translate(0, -len / 2, 0); g.prim('staper', S.m, top, len, top, col, o || mat); S.pop(); };
  // a soft dark spot under the feet (the sun's shadow is drawn separately): it ties the person to the floor
  {
    const lift = P.y + (M ? M.lift : 0), air = emote === 'fly' || emote === 'hover', a = air ? 0 : 0.36 * Math.max(0, 1 - lift * 1.7);
    if (a > 0.02) {
      const k = D ? D.height : 1, wd = D ? D.build : 1;
      S.reset(); S.translate(at.x, at.y + 0.012, at.z); S.rotY(at.yaw || 0); S.rotX(-Math.PI / 2);
      g.quad(S.m, 1.55 * k * (0.75 + 0.25 * wd), 1.25 * k * (0.85 + 0.15 * wd), g.texture('blob', 64, 64, (ctx, w, h) => { const r = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(0,0,0,0.95)'); r.addColorStop(0.5, 'rgba(0,0,0,0.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = r; ctx.fillRect(0, 0, w, h); }), { tint: '#000000', alpha: a });
    }
  }
  place(H, g, at, P, M, D);

  const hipY = 0.8 * Lg, shoeH = 0.16 * (Lg < 1 ? 0.55 + 0.45 * Lg : 1), legLen = hipY - shoeH * 0.5;
  // legs: tapered, with a knee and a shoe with a sole
  if (!(M && M.hideLegs)) for (const sx of [-1, 1]) {
    const L = sx < 0 ? P.lL : P.lR;
    S.push(); S.translate(sx * 0.155, hipY, 0); S.rotZ(sx * L.sp); S.rotX(-L.sw);
    ball(0, 0, 0, 0.25, 0.25, 0.25, covered ? skin : pants, covered ? flesh : cloth);
    if (covered) { taper(0.2, legLen, skin, flesh); }
    else if (shorts) { taper(0.225, 0.36, pants); S.push(); S.translate(0, -0.33, 0); taper(0.17, legLen - 0.33, skin, flesh); S.pop(); }
    else taper(0.225, legLen, pants);
    ball(0, -legLen * 0.52, 0.015, 0.165, 0.165, 0.17, covered || shorts ? skin : pants, covered || shorts ? flesh : cloth);      // the knee
    S.push(); S.translate(0, -legLen, 0);
    ball(0, shoeH * 0.04, 0.075, 0.2, shoeH * 0.95, 0.39, shoe, shoeM);                      // the shoe
    ball(0, -shoeH * 0.4, 0.08, 0.205, shoeH * 0.3, 0.41, sole, shoeM);                      // its sole
    S.pop();
    S.pop();
  }
  // upper body (pivots at the hips)
  S.push(); S.translate(0, hipY, 0); S.rotX(P.lean + (M ? M.lean : 0));
  if (D && D.parts.length) drawParts(g, D.parts, 'hips');
  pp('hips');
  ball(0, -0.03, 0, 0.58, 0.34, 0.4, covered ? shirt : pants);                                  // hips
  // torso: a waist, a chest and shoulders, not a balloon
  S.push(); S.translate(0, 0.4, 0);
  const tw = D && D.outfit === 'armor' ? 0.74 : 0.7;
  S.push(); S.translate(0, -0.18, 0); g.prim('scyl', S.m, tw * 0.8, 0.38, 0.38, shirt, mat); S.pop();       // waist
  ball(0, 0.12, 0, tw, 0.62, 0.42, shirt);                                                                    // chest
  ball(0, 0.33, -0.02, tw * 1.06, 0.2, 0.3, shirt);                                                          // shoulders: only widens the line, never pokes out the front
  if (!covered && !(D && D.outfit === 'overalls')) { S.push(); S.translate(0, -0.355, 0); g.prim('scyl', S.m, tw * 0.84, 0.05, 0.4, '#2b2622', cloth); S.pop(); }   // belt
  outfitSmooth(g, H, D, ch, mat);
  if (D && D.parts.length) drawParts(g, D.parts, 'torso');
  pp('torso');
  const t1 = ch.shirtText && ch.shirtText.trim();
  if (t1 && !(D && (D.outfit === 'armor' || D.outfit === 'suit' || D.outfit === 'overalls'))) {
    S.translate(0, 0.1, 0.228);
    g.quad(S.m, 0.46, 0.23, decal(g, t1.toUpperCase().slice(0, 6), luminance(shirt) > 0.55 ? '#1b1b1f' : '#ffd23f'));
  }
  S.pop();
  // arms: a shoulder, a tapered upper arm and forearm (bare below a short sleeve), a hand with fingers and a thumb
  for (const sx of [-1, 1]) {
    const A = sx < 0 ? P.aL : P.aR, ua = 0.31 * Ar, fa = 0.314 * Ar, sleeveLen = longSleeves ? ua : ua * 0.5;
    S.push(); S.translate(sx * 0.395, 0.76, 0); S.rotZ(sx * A.sp); S.rotX(-A.sw);
    ball(0, 0, 0, 0.17, 0.17, 0.17, shirt);
    taper(0.175, sleeveLen, shirt);
    if (!longSleeves) { S.push(); S.translate(0, -sleeveLen + 0.02, 0); taper(0.15, ua - sleeveLen + 0.02, skin, flesh); S.pop(); }
    S.push(); S.translate(0, -ua, 0); S.rotX(-(A.el || 0));
    ball(0, 0, 0, 0.14, 0.14, 0.14, longSleeves ? shirt : skin, longSleeves ? cloth : flesh);
    taper(0.135, fa, longSleeves ? shirt : skin, longSleeves ? cloth : flesh);
    if (longSleeves) { S.push(); S.translate(0, -fa + 0.02, 0); g.prim('scyl', S.m, 0.115, 0.05, 0.115, shade(shirt, 0.82), cloth); S.pop(); }   // a cuff
    S.translate(0, -(fa + 0.176), 0);                                                              // now at the hand (props and powers are fixed here)
    const no = { ...flesh, noShadow: true };
    ball(0, 0.14, 0.0, 0.16, 0.17, 0.095, skin, flesh);                                            // the palm
    S.push(); S.translate(0, 0.05, 0.03); S.rotX(0.5); g.prim('ssph', S.m, 0.15, 0.15, 0.08, skin, no); S.pop();       // the fingers together, curling a little
    S.push(); S.translate(sx * -0.075, 0.13, 0.03); S.rotZ(sx * 0.6); S.rotX(0.25); g.prim('ssph', S.m, 0.055, 0.12, 0.055, skin, no); S.pop();   // the thumb
    S.push();
    if (D && D.parts.length) drawParts(g, D.parts, sx > 0 ? 'handR' : 'handL');
    if (sx > 0 && prop) { const pp2 = propParts(prop); if (pp2) drawParts(g, pp2, 'handR'); else if (typeof prop === 'string' && !(emote === 'dribble' && prop === 'ball')) heldProp(g, prop); }
    pp(sx > 0 ? 'handR' : 'handL');
    S.pop(); S.pop(); S.pop();
  }
  // neck and head
  S.push(); S.translate(0, 0.86, 0); g.prim('scyl', S.m, 0.19, 0.22, 0.19, skin, flesh); S.pop();
  S.push(); S.translate(0, 0.82, 0); S.rotX(P.hx); S.rotY(P.hy); S.translate(0, 0.12 + 0.3 * hs, 0);
  const hk = HEAD_K * hs; S.scale(hk, hk, hk);
  g.prim('ssph', S.m, 0.78, 0.8, 0.76, skin, flesh);                                                  // skull
  ball(-0.385, -0.02, 0, 0.1, 0.17, 0.1, skin, flesh); ball(0.385, -0.02, 0, 0.1, 0.17, 0.1, skin, flesh);     // ears
  ball(0, 0.0, 0.352, 0.058, 0.17, 0.06, shade(skin, 0.97), flesh);                                    // the bridge and
  ball(0, -0.065, 0.378, 0.1, 0.075, 0.08, shade(skin, 0.95), flesh);                                  // tip of the nose
  for (const nx of [-1, 1]) ball(nx * 0.042, -0.07, 0.355, 0.05, 0.05, 0.05, shade(skin, 0.93), flesh);        // and its wings
  const brow = ch.hairStyle === 'bald' || !ch.hair ? shade(skin, 0.55) : shade(ch.hair, 0.78);
  face(g, st.face || 'neutral', t, (ch.id || 'a').charCodeAt(0) * 0.37, emote === 'talk', { ...SMOOTH_FACE, es: Ey * 0.9, iris: irisOf(ch), brow, browK: 1.5 });
  hairHatSmooth(g, H, ch, hairM);
  if (D && D.parts.length) drawParts(g, D.parts, 'head');
  pp('head');
  S.pop();
  S.pop();

  if (emote === 'dribble' && prop === 'ball') {
    S.reset(); S.translate(at.x, at.y, at.z); S.rotY((at.yaw || 0) + P.yaw);
    S.translate(0.62, 0.18 + Math.abs(Math.sin(t * 7 + 0.6)) * 0.85, 0.38);
    g.prim('ssph', S.m, 0.34, 0.34, 0.34, '#e8742a', mat);
  }
}

// clothing extras in torso-local space (the torso is an ellipsoid 0.72 x 0.98 x 0.5, centred on the origin)
function outfitSmooth(g, H, D, ch, mat) {
  if (!D) return;
  const { S, shade } = H, shirt = ch.shirt, acc = D.accent;
  const ball = (x, y, z, sx, sy, sz, col, o) => { S.push(); S.translate(x, y, z); g.prim('ssph', S.m, sx, sy, sz, col, o || mat); S.pop(); };
  switch (D.outfit) {
    case 'hoodie':
      ball(0, 0.4, -0.2, 0.5, 0.3, 0.3, shade(shirt, 0.82));
      ball(0, -0.12, 0.2, 0.44, 0.16, 0.1, shade(shirt, 0.8));
      for (const sx of [-1, 1]) { S.push(); S.translate(sx * 0.07, 0.26, 0.225); g.prim('scyl', S.m, 0.03, 0.22, 0.03, '#f4f1e8', mat); S.pop(); }
      break;
    case 'dress': S.push(); S.translate(0, -0.5, 0); g.prim('scone', S.m, 1.02, 0.62, 0.72, shirt, mat); S.pop(); S.push(); S.translate(0, -0.2, 0); g.prim('scyl', S.m, 0.6, 0.08, 0.4, acc, mat); S.pop(); break;
    case 'suit':
      ball(0, 0.18, 0.2, 0.2, 0.5, 0.06, '#f4f4f4');
      for (const sx of [-1, 1]) { S.push(); S.translate(sx * 0.17, 0.2, 0.2); S.rotZ(sx * -0.3); g.prim('ssph', S.m, 0.11, 0.5, 0.06, shade(shirt, 0.72), mat); S.pop(); }
      S.push(); S.translate(0, 0.12, 0.235); S.rotZ(Math.PI); g.prim('scone', S.m, 0.1, 0.4, 0.04, acc, mat); S.pop();
      break;
    case 'armor':
      ball(0, 0.06, 0.03, 0.82, 0.62, 0.54, '#9aa3b2'); ball(0, 0.04, 0.22, 0.3, 0.3, 0.12, acc, { ...mat, em: 0.35 });
      for (const sx of [-1, 1]) ball(sx * 0.46, 0.4, 0, 0.3, 0.26, 0.34, '#8892a3');
      break;
    case 'robe':
      S.push(); S.translate(0, -0.62, 0); g.prim('scone', S.m, 1.0, 0.9, 0.62, shade(shirt, 0.92), mat); S.pop();
      S.push(); S.translate(0, -0.2, 0); g.prim('scyl', S.m, 0.6, 0.08, 0.42, acc, mat); S.pop();
      break;
    case 'overalls':
      ball(0, -0.12, 0.16, 0.5, 0.5, 0.2, ch.pants);
      for (const sx of [-1, 1]) { S.push(); S.translate(sx * 0.2, 0.3, 0.2); g.prim('scyl', S.m, 0.09, 0.4, 0.05, ch.pants, mat); S.pop(); ball(sx * 0.2, 0.06, 0.255, 0.08, 0.08, 0.04, acc); }
      break;
    default: break;
  }
}

// hair, hats and glasses in head-local space (the head is an ellipsoid about 0.78 x 0.8 x 0.76 at the origin)
function hairHatSmooth(g, H, ch, mat) {
  const { S, shade, luminance, decal } = H, hc = ch.hair, style = ch.hairStyle || 'short', acc = ch.accessory || 'none', hatColor = shade(ch.shirt, 0.9);
  const ball = (x, y, z, sx, sy, sz, col, o) => { S.push(); S.translate(x, y, z); g.prim('ssph', S.m, sx, sy, sz, col, o || mat); S.pop(); };
  const R = 0.385, front = (x, y) => Math.sqrt(Math.max(0.01, R * R - x * x - y * y));
  if (acc !== 'beanie' && acc !== 'cap') {
    if (style === 'short') ball(0, 0.12, -0.05, 0.84, 0.74, 0.84, hc);
    else if (style === 'spiky') {
      ball(0, 0.14, -0.05, 0.82, 0.64, 0.82, hc);
      for (const [x, z, h] of [[-0.22, 0.1, 0.3], [0, 0.0, 0.4], [0.22, 0.1, 0.3], [-0.12, -0.2, 0.3], [0.14, -0.2, 0.3]]) { S.push(); S.translate(x, 0.34 + h / 2, z); g.prim('cone', S.m, 0.22, h, 0.22, hc, mat); S.pop(); }
    } else if (style === 'long') {
      ball(0, 0.12, -0.05, 0.84, 0.74, 0.84, hc); ball(0, -0.26, -0.27, 0.82, 1.0, 0.36, hc);
      for (const sx of [-1, 1]) ball(sx * 0.36, -0.14, -0.1, 0.16, 0.7, 0.42, hc);
    }
  } else ball(0, -0.04, -0.22, 0.78, 0.52, 0.5, style === 'bald' ? ch.skin : hc);
  if (acc === 'beanie') {
    ball(0, 0.2, -0.02, 0.88, 0.62, 0.88, hatColor);
    S.push(); S.translate(0, 0.07, -0.02); g.prim('storus', S.m, 0.84, 0.84, 0.84, shade(ch.shirt, 0.7), mat); S.pop();
    ball(0, 0.54, -0.02, 0.18, 0.18, 0.18, shade(ch.shirt, 1.1));
    const letter = (ch.shirtText || ch.name || '').trim().charAt(0).toUpperCase();
    if (letter) { S.push(); S.translate(0, 0.2, 0.425); g.quad(S.m, 0.2, 0.2, decal(g, letter, luminance(hatColor) > 0.5 ? '#1b1b1f' : '#ffd23f', 128, 128)); S.pop(); }
  } else if (acc === 'cap') {
    ball(0, 0.2, -0.02, 0.86, 0.5, 0.86, hatColor);
    S.push(); S.translate(0, 0.1, 0.4); g.prim('scyl', S.m, 0.52, 0.05, 0.4, shade(ch.shirt, 0.7), mat); S.pop();
  } else if (acc === 'glasses') {
    const f = '#15151a';
    for (const sx of [-1, 1]) { const x = sx * 0.17, y = 0.07; S.push(); S.translate(x, y, front(x, y) + 0.012); S.rotX(Math.PI / 2); g.prim('storus', S.m, 0.27, 0.27, 0.27, f, { noShadow: true }); S.pop(); }
    S.push(); S.translate(0, 0.07, front(0, 0.07) + 0.012); g.prim('scyl', S.m, 0.02, 0.07, 0.02, f, { noShadow: true }); S.rotZ(Math.PI / 2); S.pop();
  } else if (acc === 'headphones') {
    const c = '#222833';
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; ball(Math.cos(a) * 0.4, Math.sin(a) * 0.4 + 0.02, 0, 0.07, 0.07, 0.07, c); }
    for (const sx of [-1, 1]) { S.push(); S.translate(sx * 0.42, -0.0, 0); S.rotZ(Math.PI / 2); g.prim('scyl', S.m, 0.28, 0.1, 0.28, shade(ch.shirt, 1.0), mat); S.pop(); }
  }
}

// ================================================================================================================ STICK
/** the face on a stick figure's round head: small dot features */
export function stickFace(skin, col) {
  return { k: 0.74, R: 0.25, sclera: false, ...(skin === 1 ? { eye: col, mouth: col, em: 1 } : {}) };
}

export function drawStick(g, H, ch, st, at, t, prop, PW, late) {
  const { S, poseOf, face, drawParts, propParts, queuePower, heldProp } = H;
  const emote = st.emote || 'idle';
  const P = poseOf(st, t), M = PW ? PW.mod : null;
  if (M && M.pose) M.pose(P, PW.t, emote);
  const D = ch.design || null;
  const sk = g.body.skin | 0, col = stickColor(ch, sk);
  const T = [0.075, 0.06, 0.1][sk];                               // how thick the lines are
  const mat = sk === 1 ? { em: 1 } : sk === 2 ? { gloss: 0.3 } : {};
  const pp = (anchor) => { if (late) queuePower(late, PW.parts, anchor); };
  const seg = (len) => { S.push(); S.translate(0, -len / 2, 0); g.prim('scyl', S.m, T, len, T, col, mat); S.pop(); };
  const dot = (r = T * 1.02, x = 0, y = 0, z = 0) => { S.push(); S.translate(x, y, z); g.prim('ssph', S.m, r, r, r, col, mat); S.pop(); };
  place(H, g, at, P, M, D);

  // legs: two lines from the pelvis, with a small foot
  if (!(M && M.hideLegs)) for (const sx of [-1, 1]) {
    const L = sx < 0 ? P.lL : P.lR;
    S.push(); S.translate(sx * 0.05, 0.8, 0); S.rotZ(sx * (L.sp + 0.12)); S.rotX(-L.sw);
    dot(); seg(0.8); S.translate(0, -0.8, 0); dot();
    S.push(); S.rotX(Math.PI / 2); S.translate(0, -0.08, 0); g.prim('scyl', S.m, T, 0.16, T, col, mat); S.pop();      // foot, pointing forward
    S.pop();
  }
  S.push(); S.translate(0, 0.8, 0); S.rotX(P.lean + (M ? M.lean : 0));
  if (D && D.parts.length) drawParts(g, D.parts, 'hips');
  pp('hips');
  // spine
  S.push(); S.translate(0, 0.4, 0); g.prim('scyl', S.m, T * 1.05, 0.8, T * 1.05, col, mat);
  if (D && D.parts.length) drawParts(g, D.parts, 'torso');
  pp('torso');
  S.pop();
  // arms: from the top of the spine, two lines each (upper arm, forearm), a ball hand
  for (const sx of [-1, 1]) {
    const A = sx < 0 ? P.aL : P.aR;
    S.push(); S.translate(sx * 0.03, 0.74, 0); S.rotZ(sx * (A.sp + 0.2)); S.rotX(-A.sw);
    dot(); seg(0.4);
    S.push(); S.translate(0, -0.4, 0); S.rotX(-(A.el || 0));
    dot(); seg(0.4);
    S.translate(0, -0.8, 0); dot(T * 1.25);                       // the hand
    S.push();
    if (D && D.parts.length) drawParts(g, D.parts, sx > 0 ? 'handR' : 'handL');
    if (sx > 0 && prop) { const pp2 = propParts(prop); if (pp2) drawParts(g, pp2, 'handR'); else if (typeof prop === 'string' && !(emote === 'dribble' && prop === 'ball')) heldProp(g, prop); }
    pp(sx > 0 ? 'handR' : 'handL');
    S.pop(); S.pop(); S.pop();
  }
  // head
  S.push(); S.translate(0, 0.78, 0); S.rotX(P.hx); S.rotY(P.hy); S.translate(0, 0.27 + (D ? 0.3 * (D.headSize - 1) : 0), 0);
  if (D && D.headSize !== 1) S.scale(D.headSize, D.headSize, D.headSize);
  const hf = sk === 0 ? '#fbfaf4' : sk === 1 ? '#0b0b1c' : col;
  g.prim('ssph', S.m, 0.5, 0.5, 0.5, hf, { ...(sk === 2 ? { gloss: 0.3 } : {}), outline: sk === 0 ? { c: INK, w: 0.034 } : sk === 1 ? { c: col, w: 0.03 } : undefined });
  face(g, st.face || 'neutral', t, (ch.id || 'a').charCodeAt(0) * 0.37, emote === 'talk', { ...stickFace(sk, col), ...(sk === 2 ? { eye: '#ffffff', mouth: '#ffffff' } : {}) });
  stickHat(g, H, ch, col, sk);
  if (D && D.parts.length) drawParts(g, D.parts, 'head');
  pp('head');
  S.pop();
  S.pop();
}

function stickHat(g, H, ch, col, sk) {
  const { S } = H, acc = ch.accessory || 'none', f = sk === 0 ? INK : col, mat = sk === 1 ? { em: 1 } : {};
  if (acc === 'glasses') { for (const sx of [-1, 1]) { S.push(); S.translate(sx * 0.105, 0.045, 0.225); S.rotX(Math.PI / 2); g.prim('storus', S.m, 0.17, 0.17, 0.17, sk === 2 ? '#ffffff' : f, { noShadow: true, ...mat }); S.pop(); } }
  else if (acc === 'beanie' || acc === 'cap') { S.push(); S.translate(0, 0.16, -0.01); g.prim('ssph', S.m, 0.54, 0.34, 0.54, f, { ...mat, outline: undefined }); S.pop(); if (acc === 'cap') { S.push(); S.translate(0, 0.1, 0.25); g.prim('scyl', S.m, 0.3, 0.035, 0.24, f, mat); S.pop(); } }
  else if (acc === 'headphones') { for (const sx of [-1, 1]) { S.push(); S.translate(sx * 0.26, 0, 0); S.rotZ(Math.PI / 2); g.prim('scyl', S.m, 0.16, 0.06, 0.16, f, mat); S.pop(); } S.push(); S.translate(0, 0.0, 0); S.rotX(Math.PI / 2); S.rotZ(0); g.prim('storus', S.m, 0.52, 0.52, 0.52, f, { ...mat, noShadow: true }); S.pop(); }
}

// ================================================================================================================ small background people
export function drawExtraSmooth(g, H, x, y, z, yaw, c, t, cheer) {
  const { S } = H, mat = { gloss: (g.body.skin | 0) === 0 ? 0.3 : 0, outline: (g.body.skin | 0) === 2 ? { c: INK, w: 0.018 } : undefined };
  S.reset(); S.translate(x, y + (cheer ? Math.abs(Math.sin(t * 6 + c.ph)) * 0.18 : Math.sin(t * 2 + c.ph) * 0.01), z); S.rotY(yaw);
  const sw = cheer ? 0 : Math.sin(t * 2 + c.ph) * 0.0;
  for (const sx of [-1, 1]) { S.push(); S.translate(sx * 0.1, 0.38, 0); g.prim('scyl', S.m, 0.13, 0.62, 0.13, c.pants, mat); S.pop(); S.push(); S.translate(sx * 0.1, 0.04, 0.05); g.prim('ssph', S.m, 0.15, 0.1, 0.26, '#2a2a30', mat); S.pop(); }
  S.push(); S.translate(0, 0.95, 0); g.prim('ssph', S.m, 0.5, 0.72, 0.34, c.shirt, mat); S.pop();
  const a = cheer ? 2.4 + Math.sin(t * 6 + c.ph) * 0.4 : 0.1 + sw;
  for (const sx of [-1, 1]) { S.push(); S.translate(sx * 0.3, 1.2, 0); S.rotZ(sx * a); S.translate(0, -0.24, 0); g.prim('scyl', S.m, 0.11, 0.5, 0.11, c.shirt, mat); S.translate(0, -0.27, 0); g.prim('ssph', S.m, 0.14, 0.14, 0.14, c.skin, mat); S.pop(); }
  S.push(); S.translate(0, 1.55, 0); g.prim('ssph', S.m, 0.46, 0.48, 0.44, c.skin, mat);
  S.translate(0, 0.1, -0.03); g.prim('ssph', S.m, 0.5, 0.36, 0.48, c.hair, mat);
  S.translate(0, -0.14, 0.2); g.prim('ssph', S.m, 0.1, 0.05, 0.03, '#17171c', { noShadow: true });
  S.pop();
}

export function drawExtraStick(g, H, x, y, z, yaw, c, t, cheer) {
  const { S } = H, sk = g.body.skin | 0, col = sk === 0 ? INK : sk === 1 ? punch(c.shirt, 1.5, 70) : punch(c.shirt, 1.15, 0), T = [0.055, 0.045, 0.075][sk], mat = sk === 1 ? { em: 1 } : {};
  S.reset(); S.translate(x, y + (cheer ? Math.abs(Math.sin(t * 6 + c.ph)) * 0.18 : 0), z); S.rotY(yaw);
  const line = (len) => { S.push(); S.translate(0, -len / 2, 0); g.prim('scyl', S.m, T, len, T, col, mat); S.pop(); };
  for (const sx of [-1, 1]) { S.push(); S.translate(sx * 0.04, 0.72, 0); S.rotZ(sx * 0.12); line(0.72); S.pop(); }
  S.push(); S.translate(0, 1.07, 0); g.prim('scyl', S.m, T, 0.7, T, col, mat); S.pop();
  const a = cheer ? 2.4 + Math.sin(t * 6 + c.ph) * 0.4 : 0.35;
  for (const sx of [-1, 1]) { S.push(); S.translate(sx * 0.02, 1.38, 0); S.rotZ(sx * a); line(0.6); S.pop(); }
  S.push(); S.translate(0, 1.6, 0); g.prim('ssph', S.m, 0.4, 0.4, 0.4, sk === 0 ? '#fbfaf4' : sk === 1 ? '#0b0b1c' : col, { outline: sk === 0 ? { c: INK, w: 0.026 } : sk === 1 ? { c: col, w: 0.024 } : undefined }); S.pop();
}
