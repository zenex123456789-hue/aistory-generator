// Custom moves: keyframe animations the AI writes for a story when none of the built-in poses fits (a backflip, a spin kick, a victory pose...).
// Plain numbers only (no code), validated and clamped here, and drawn by the same pose system as every built-in move.
//
//   "moves": { "backflip": { "len": 0.9, "pivot": 0.5, "keys": [
//       { "t": 0,   "y": 0, "pitch": 0, "lL": [0.4, 0], "lR": [0.4, 0] },
//       { "t": 0.5, "y": 1.4, "pitch": -3.1, "lL": [1.6, 0], "lR": [1.6, 0], "aL": [1.2, 0.3, 1.4], "aR": [1.2, 0.3, 1.4] },
//       { "t": 1,   "y": 0, "pitch": -6.28 } ] } }
//
//   len    seconds the move takes (0.2..6); after that a one-shot move holds its last key until the next beat
//   loop   true: repeat forever (a dance step, a spin) instead of playing once
//   keys   up to 10 snapshots at "t" (0..1 of the move). A field a key leaves out keeps the previous key's value; the first key starts from standing (before the first key and after the last, a one-shot move holds still)
//   pivot  0 = turn about the feet, 0.5 = about the middle of the body (what a flip needs), 1 = about the head
//   air    true: keeps the height the character already has (a flying move) instead of landing
//   hitAt  0..1 of the move when a blow in it lands (default 0.5); evade: true counts as dodging (the victim is not hit automatically)
//   face   the face to wear while doing it
//
// Pose fields (radians unless noted, forward = the way the character faces):
//   y lift (m)  pitch lean/flip forward + / backward -  roll cartwheel sideways  yaw spin about the vertical  lean bend forward +  hx nod down +  hy turn the head
//   aL aR arms [swing forward +, spread outward +, elbow bend]   lL lR legs [swing forward +, spread outward +]
// This module imports nothing: anim.js uses it to draw, motion.js to time it, ai.js to clean it.

const R = (v) => Math.round(v * 1000) / 1000;
const num = (v, lo, hi, dflt) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };

export const MOVE_LIMITS = { moves: 8, keys: 10, len: [0.2, 6], nameLen: 24 };
// [name, lo, hi, standing value]
const SCALARS = [['y', -0.8, 4, 0], ['yaw', -13, 13, 0], ['lean', -1.2, 1.2, 0], ['roll', -13, 13, 0], ['pitch', -13, 13, 0], ['hx', -1, 1, 0], ['hy', -1.4, 1.4, 0]];
const LIMBS = [['aL', [[-3.4, 3.4], [0, 3.2], [0, 2.6]], [0, 0.08, 0]], ['aR', [[-3.4, 3.4], [0, 3.2], [0, 2.6]], [0, 0.08, 0]], ['lL', [[-2.2, 2.2], [-0.6, 1.6]], [0, 0]], ['lR', [[-2.2, 2.2], [-0.6, 1.6]], [0, 0]]];
const BODY_H = 1.8;      // metres: how tall the body is when "pivot" turns it about a point on it

/** the standing key every move starts from */
const standing = () => { const k = {}; for (const [n, , , d] of SCALARS) k[n] = d; for (const [n, , d] of LIMBS) k[n] = d.slice(); return k; };

/** one key: fields it leaves out (or gets wrong) keep the previous key's value */
function cleanKey(raw, prev, t) {
  const k = { t: R(t) };
  for (const [n, lo, hi] of SCALARS) k[n] = R(num(raw && raw[n], lo, hi, prev[n]));
  for (const [n, ranges] of LIMBS) {
    let src = raw && raw[n];
    if (src && !Array.isArray(src) && typeof src === 'object') src = [src.sw, src.sp, src.el];
    k[n] = ranges.map(([lo, hi], j) => R(num(Array.isArray(src) ? src[j] : undefined, lo, hi, prev[n][j])));
  }
  return k;
}

/** Cleans the script's "moves": { name: { len, loop, keys, ... } }. `reserved` = the built-in pose names (a custom move cannot reuse one). Returns {} when there is nothing usable. */
export function cleanMoves(raw, reserved, faces) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [rawName, m] of Object.entries(raw)) {
    if (Object.keys(out).length >= MOVE_LIMITS.moves) break;
    const name = String(rawName).toLowerCase().trim().replace(/[\s_]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '').slice(0, MOVE_LIMITS.nameLen);
    if (!/^[a-z][a-z0-9-]*$/.test(name) || (reserved && reserved.has && reserved.has(name)) || out[name] || !m || typeof m !== 'object' || !Array.isArray(m.keys)) continue;
    const list = m.keys.filter((k) => k && typeof k === 'object').slice(0, MOVE_LIMITS.keys);
    if (!list.length) continue;
    // times: as given, else spread evenly; kept in order; the first key is the start of the move
    const timed = list.map((k, i) => ({ k, t: num(k.t, 0, 1, list.length > 1 ? i / (list.length - 1) : 0) })).sort((a, b) => a.t - b.t);
    const keys = []; let prev = standing();
    for (const { k, t } of timed) {
      if (keys.length && Math.abs(keys[keys.length - 1].t - t) < 0.01) continue;   // two keys at the same moment: the first stays
      const ck = cleanKey(k, prev, t); keys.push(ck); prev = ck;
    }
    const mv = { len: R(num(m.len, MOVE_LIMITS.len[0], MOVE_LIMITS.len[1], 1)), keys };
    if (m.loop === true) mv.loop = true;
    if (m.air === true) mv.air = true;
    if (m.evade === true) mv.evade = true;
    const pivot = num(m.pivot, 0, 1, 0); if (pivot > 0) mv.pivot = R(pivot);
    mv.hitAt = R(num(m.hitAt, 0.05, 1, 0.5));
    if (typeof m.face === 'string' && (!faces || faces.includes(m.face))) mv.face = m.face;
    out[name] = mv;
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ the registry (what the renderers look names up in)
let MOVES = {}, STAMP = '';
/** use these moves for drawing (called when a project is loaded) */
export function setMoves(moves) {
  const next = moves && typeof moves === 'object' ? moves : {};
  const stamp = JSON.stringify(next);
  if (stamp !== STAMP) { MOVES = next; STAMP = stamp; }
}
export const getMoves = () => MOVES;
/** changes whenever the set of moves changes (so cached motion is rebuilt) */
export const movesStamp = () => STAMP;
export const moveInfo = (name) => (Object.prototype.hasOwnProperty.call(MOVES, name) ? MOVES[name] : undefined);

// ------------------------------------------------------------------------------------------------ playing
const flat = (k) => [k.y, k.yaw, k.lean, k.roll, k.pitch, k.hx, k.hy, ...k.aL, ...k.aR, ...k.lL, ...k.lR];
/** smooth curve through the keys (Hermite with finite-difference tangents: no stop-start at each key, still lands exactly on every key) */
function hermite(p0, p1, m0, m1, k) { const k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * p0 + (k3 - 2 * k2 + k) * m0 + (-2 * k3 + 3 * k2) * p1 + (k3 - k2) * m1; }

/** the move's values (the 17 numbers of flat()) at `t` seconds since it began */
function sample(mv, t) {
  const keys = mv.keys, n = keys.length, loop = !!mv.loop;
  const u = loop ? (((t / mv.len) % 1) + 1) % 1 : Math.min(1, Math.max(0, t / mv.len));
  if (n === 1) return flat(keys[0]);
  // the keys as a list that may wrap: a looping move runs from its last key back to its first
  const K = keys.map((k) => ({ t: k.t, v: flat(k) }));
  if (loop) K.push({ t: 1 + K[0].t, v: K[0].v });
  const uu = loop && u < K[0].t ? u + 1 : u;
  if (!loop && uu <= K[0].t) return K[0].v;
  if (!loop && uu >= K[K.length - 1].t) return K[K.length - 1].v;
  let i = 0; while (i < K.length - 2 && uu >= K[i + 1].t) i++;
  const a = K[i], b = K[i + 1], span = Math.max(1e-6, b.t - a.t), k = Math.min(1, Math.max(0, (uu - a.t) / span));
  const pa = i > 0 ? K[i - 1] : (loop ? { t: K[K.length - 2].t - 1, v: K[K.length - 2].v } : null), nb = i + 2 < K.length ? K[i + 2] : (loop ? { t: K[1 % (K.length - 1)].t + 1, v: K[1 % (K.length - 1)].v } : null);
  return a.v.map((p0, j) => {
    const p1 = b.v[j];
    const s0 = pa ? (p1 - pa.v[j]) / Math.max(1e-6, b.t - pa.t) : (p1 - p0) / span, s1 = nb ? (nb.v[j] - p0) / Math.max(1e-6, nb.t - a.t) : (p1 - p0) / span;
    // a segment's end tangents are scaled by its length, and an end of the move (no neighbour) eases out so the move starts and stops cleanly
    const m0 = (pa ? s0 : 0) * span, m1 = (nb ? s1 : 0) * span;
    return hermite(p0, p1, m0, m1, k);
  });
}

/** Writes the move's pose into P (a pose from anim.js's base) at t seconds since the move began. Returns false when there is no such move. */
export function movePose(name, t, P) {
  const mv = moveInfo(name); if (!mv) return false;
  const v = sample(mv, Math.max(0, t));
  // clamp again: the curve can overshoot a little between keys, which is fine, but never past what a body can do
  const c = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  let i = 0;
  for (const [n, lo, hi] of SCALARS) P[n] = c(v[i++], lo, hi);
  for (const [n, ranges] of LIMBS) for (let j = 0; j < ranges.length; j++) P[n][['sw', 'sp', 'el'][j]] = c(v[i++], ranges[j][0], ranges[j][1]);
  if (mv.pivot) { const h = mv.pivot * BODY_H; P.fz = -h * Math.sin(P.pitch); P.y += h * (1 - Math.cos(P.pitch)); }   // turn about a point on the body, not about the feet
  return true;
}
