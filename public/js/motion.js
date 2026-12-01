// Choreography: timed "beats" that make characters travel, fly, fight and fall across a scene.  Pure: no DOM, unit-tested in Node.
//
// A character in a scene may carry  acts: [ { at, do, to?, toward?, alt?, hit?, force?, face? }, ... ]
//   at      when the beat starts, 0..1 of the scene (it lasts until the next beat starts)
//   do      what the character does (any pose in anim.js EMOTES: run, fly, strike, kick, block, lie...)
//   to      where it goes while doing it: a named place ("left", "far-right"...) or [x, z] in metres
//   toward  go up to another character (stops about a metre short of it)
//   alt     how high above the ground it is at the end of the beat (flying)
//   hit     the character this beat hits (a punch, kick or slam when it lands; or a flying charge when it arrives)
//   force   "heavy" knocks the victim flying and down; the default is a stagger.  Victims react by themselves.
// Everything is worked out as a pure function of time, so any frame can be drawn on its own (seeking, export).
import { clamp, ease, EMOTES, MOVE_SPEED, defaultFace, isPose, isOneShot } from './anim.js';
import { moveInfo, movesStamp } from './moves.js';

// x: left (-) / right (+), z: towards the camera (+) / away (-), in metres; alt: metres above the ground
export const PLACES = {
  center: [0, 0], left: [-1.2, 0.15], right: [1.2, 0.15], 'far-left': [-5, 0], 'far-right': [5, 0], front: [0, 2.4], back: [0, -3.2],
  'front-left': [-2.2, 2], 'front-right': [2.2, 2], 'back-left': [-2.3, -2.4], 'back-right': [2.3, -2.4],
};
export const PLACE_NAMES = Object.keys(PLACES);
export const BEAT_MAX = 14;
export const BOUNDS = { x: 16, zMin: -10, zMax: 7, alt: 14 };
export const REACT = new Set(['block', 'dodge', 'hit', 'fall', 'lie', 'getup']);   // beats that already are a reaction: no automatic one is added over them
const ATTACK_AT = { strike: 0.3, punch: 0.3, kick: 0.4, slam: 0.5 };                // seconds into the beat when the blow lands
const STAY_UP = new Set(['fly', 'hover', 'strike', 'kick', 'hit', 'block', 'dodge', 'charge', 'punch']);   // beats that keep the height the character already has
let BEAT_ID = 0;
const STOP = 1.0;                                                                   // how far in front of a character "toward" stops
const num = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? clamp(v, a, b) : d; };
const r3 = (v) => Math.round(v * 1000) / 1000;

// ------------------------------------------------------------------------------------------------ sanitising
/** Cleans a character's "acts" from the AI: only known actions and places, targets that exist, times in order.  ids = every character id in the scene. */
export function cleanActs(raw, ids, selfId, faces, extra) {
  if (!Array.isArray(raw)) return undefined;
  const out = [];
  for (const b of raw.slice(0, BEAT_MAX * 2)) {
    if (!b || typeof b !== 'object') continue;
    const act = typeof b.do === 'string' ? b.do.toLowerCase().trim() : '';
    if (!EMOTES.includes(act) && !(extra && extra.has(act))) continue;
    const beat = { at: r3(num(b.at, 0, 1, 0)), do: act };
    if (typeof b.to === 'string' && PLACES[b.to]) beat.to = b.to;
    else if (Array.isArray(b.to) && b.to.length >= 2 && Number.isFinite(Number(b.to[0])) && Number.isFinite(Number(b.to[1]))) beat.to = [r3(num(b.to[0], -BOUNDS.x, BOUNDS.x, 0)), r3(num(b.to[1], BOUNDS.zMin, BOUNDS.zMax, 0))];
    if (typeof b.toward === 'string' && b.toward !== selfId && ids.includes(b.toward)) beat.toward = b.toward;
    if (b.alt !== undefined && b.alt !== null && Number.isFinite(Number(b.alt))) beat.alt = r3(num(b.alt, 0, BOUNDS.alt, 0));
    if (typeof b.hit === 'string' && b.hit !== selfId && ids.includes(b.hit)) beat.hit = b.hit;
    if (b.force === 'heavy' || b.force === 'light') beat.force = b.force;
    if (typeof b.face === 'string' && (!faces || faces.includes(b.face))) beat.face = b.face;
    out.push(beat);
  }
  out.sort((a, b) => a.at - b.at);
  const res = [];
  for (const b of out) { if (res.length && res[res.length - 1].at === b.at) res[res.length - 1] = b; else res.push(b); }   // two beats at the same moment: the later one wins
  return res.length ? res.slice(0, BEAT_MAX) : undefined;
}
export const hasActs = (scene) => !!(scene && Array.isArray(scene.chars) && scene.chars.some((c) => c && Array.isArray(c.acts) && c.acts.length));

// ------------------------------------------------------------------------------------------------ building
const norm2 = (x, z) => { const l = Math.hypot(x, z); return l > 1e-6 ? [x / l, z / l] : [0, 0]; };
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const lerpAng = (a, b, k) => a + angDiff(a, b) * k;
const LEGACY_DIR = { toward: [0, 1], away: [0, -1], right: [1, 0], left: [-1, 0] };
const LEGACY_YAW = { toward: 0, away: Math.PI, right: Math.PI / 2, left: -Math.PI / 2 };

function startOf(c, i, n) {
  const p = PLACES[c.pos];
  const base = p ? [p[0], p[1]] : [(i - (n - 1) / 2) * 2.2, 0];
  return { x: base[0], z: base[1], yaw: n > 1 ? (base[0] < 0 ? 1 : base[0] > 0 ? -1 : 0) * 0.38 : 0 };
}

/** One character's beats as { s, e, do, ... } in seconds, plus where it starts.  Characters without acts are one beat of their own emote (walk / run with a "move" included). */
function normaliseTrack(c, i, n, D) {
  const st = startOf(c, i, n);
  const tr = { id: c.id, i, ph: i * 1.7, start: { ...st }, beats: [], segs: [] };
  const acts = Array.isArray(c.acts) && c.acts.length ? c.acts : null;
  if (!acts) {
    const emote = isPose(c.emote) ? c.emote : 'idle';
    const mv = (emote === 'walk' || emote === 'run') && c.move && c.move !== 'none' ? c.move : null;
    const beat = { id: ++BEAT_ID, s: 0, e: D, do: emote, face: c.face };
    if (mv) {
      const L = Math.min(MOVE_SPEED[emote] * D, mv === 'toward' ? 11 : mv === 'away' ? 6 : 3.4), d = LEGACY_DIR[mv];
      beat.to = [st.x, st.z]; tr.start = { x: st.x - d[0] * L, z: st.z - d[1] * L, yaw: LEGACY_YAW[mv] };
    }
    tr.beats.push(beat); return tr;
  }
  const list = acts.map((a) => ({ ...a })).sort((a, b) => a.at - b.at);
  if (list[0].at > 0.001) list.unshift({ at: 0, do: isPose(c.emote) ? c.emote : 'idle', face: c.face });
  list[0].at = 0;
  let prev = null;
  for (const a of list) {
    const b = { id: ++BEAT_ID, s: clamp(a.at, 0, 1) * D, do: a.do, to: a.to, toward: a.toward, alt: a.alt, hit: a.hit, force: a.force, face: a.face };
    if (prev && b.s - prev.s < 0.06) { b.s = prev.s; tr.beats[tr.beats.length - 1] = b; prev = b; continue; }   // too close together: the later one takes over
    tr.beats.push(b); prev = b;
  }
  tr.beats.forEach((b, k) => { b.e = k + 1 < tr.beats.length ? tr.beats[k + 1].s : D; });
  return tr;
}

/** Blows land, and the characters hit react (by themselves, unless the script already gave them a reaction there). */
function addReactions(tracks, byId, D, impacts) {
  const list = [];
  for (const tr of tracks) for (const b of tr.beats) {
    if (!b.hit || b.hit === tr.id || !byId[b.hit]) continue;
    const travel = !!(b.to || b.toward);
    const mv = moveInfo(b.do), T = travel ? b.s + (b.e - b.s) * 0.92 : b.s + Math.min(ATTACK_AT[b.do] || (mv ? mv.hitAt * mv.len : 0.3), (b.e - b.s) * 0.7);
    list.push({ t: T, bid: b.id, from: tr.id, to: b.hit, force: b.force === 'heavy' || (b.do === 'slam' && b.force !== 'light') ? 'heavy' : 'light' });
  }
  list.sort((a, b) => a.t - b.t);
  for (const im of list) {
    if (im.dead) continue;
    const v = byId[im.to], T = im.t;
    const idx = v.beats.findIndex((b) => b.s <= T + 1e-6 && T < b.e - 1e-6);
    const cur = idx < 0 ? null : v.beats[idx];
    if (cur && moveInfo(cur.do) && moveInfo(cur.do).evade) continue;                                           // dodged by a move of its own: the blow misses, no flash, no sound
    impacts.push({ t: T, from: im.from, to: im.to, force: im.force });
    if (!cur) continue;
    if (REACT.has(cur.do)) continue;                                                                           // already reacting (blocking, dodging, down)
    for (const o of list) if (o.bid === cur.id && o.t > T + 0.08) o.dead = true;   // a blow that was still on its way is knocked out of the victim's hands
    const push = { from: im.from, dist: im.force === 'heavy' ? 3.4 : 0.6, arc: im.force === 'heavy' ? 0.45 : 0 };
    const parts = [];
    if (T - cur.s > 0.05) parts.push({ ...cur, e: T, frac: (T - cur.s) / (cur.e - cur.s) });
    if (im.force === 'heavy') {
      const next = v.beats[idx + 1], downEnd = next ? next.s : D, fallEnd = Math.min(T + 0.75, downEnd);
      parts.push({ s: T, e: fallEnd, do: 'fall', push, face: 'shock', auto: true });
      if (downEnd - fallEnd > 0.05) parts.push({ s: fallEnd, e: downEnd, do: 'lie', face: 'strained', auto: true });
    } else {
      const end = Math.min(T + 0.45, cur.e);
      parts.push({ s: T, e: end, do: 'hit', push, face: 'strained', auto: true });
      if (cur.e - end > 0.12) parts.push({ ...cur, s: end, hit: undefined, frac: undefined, resumed: true });
    }
    v.beats.splice(idx, 1, ...parts);
  }
}

const posOnSeg = (g, k) => [g.P[0] + (g.Q[0] - g.P[0]) * k, g.P[1] + (g.Q[1] - g.P[1]) * k];
function profile(g, u) {
  switch (g.prof) {
    case 'ease': return ease(u);
    case 'push': return 1 - Math.pow(1 - u, 2.5);
    default: return u;
  }
}
function altOf(g, u) {
  let a;
  if (g.A1 >= g.A0) a = g.A0 + (g.A1 - g.A0) * ease(u);
  else {                                                      // coming down is a fall: quick, speeding up, never longer than the beat
    const len = g.e - g.s, drop = Math.min(len, Math.max(0.3, Math.sqrt((2 * (g.A0 - g.A1)) / 9.8) * 1.2)), k = clamp((u * len) / drop, 0, 1);
    a = g.A0 + (g.A1 - g.A0) * k * k;
  }
  if (g.arc) a += g.arc * Math.sin(Math.PI * u);
  return a;
}
function segAt(tr, t) {
  const segs = tr.segs;
  if (!segs.length) return null;
  if (t >= segs[segs.length - 1].s) return segs[segs.length - 1];
  let lo = 0, hi = segs.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (segs[mid].s <= t) lo = mid; else hi = mid - 1; }
  return segs[lo];
}
function posAtTrack(tr, t) {
  const g = segAt(tr, t);
  if (!g) return { x: tr.start.x, z: tr.start.z, alt: 0 };
  const u = clamp((t - g.s) / Math.max(1e-6, g.e - g.s), 0, 1), p = posOnSeg(g, profile(g, u));
  return { x: p[0], z: p[1], alt: altOf(g, u) };
}

/**
 * The whole scene's movement, ready to be asked "where is everyone at time t?".
 * chars: the scene's chars (with or without acts), dur: the scene's length in seconds.
 */
export function buildMotion(chars, dur) {
  const D = Math.max(0.5, Number(dur) || 4);
  const list = (chars || []).slice(0, 4);
  const tracks = list.map((c, i) => normaliseTrack(c, i, list.length, D));
  const byId = {}; tracks.forEach((t) => { if (!(t.id in byId)) byId[t.id] = t; });
  const impacts = [];
  addReactions(tracks, byId, D, impacts);

  // work out where every beat starts and ends, in the order they happen (a beat that goes "toward" someone needs to know where they are by then)
  const queue = [];
  tracks.forEach((tr) => tr.beats.forEach((b, k) => queue.push({ tr, b, k })));
  queue.sort((a, b) => a.b.s - b.b.s || a.tr.i - b.tr.i);
  const cursor = new Map(tracks.map((tr) => [tr, { x: tr.start.x, z: tr.start.z, alt: 0, yaw: tr.start.yaw, act: null, clock: 0, stride: false }]));
  for (const { tr, b } of queue) {
    const cur = cursor.get(tr);
    const P = [cur.x, cur.z], dur_ = Math.max(0.05, b.e - b.s);
    let Q = [cur.x, cur.z], face = null;                         // face: a point to look at
    if (b.push) {
      const from = byId[b.push.from] && posAtTrack(byId[b.push.from], b.s);
      const d = from ? norm2(P[0] - from.x, P[1] - from.z) : [0, 1];
      Q = [P[0] + d[0] * b.push.dist, P[1] + d[1] * b.push.dist];
      if (from) face = [from.x, from.z];
    } else if (b.toward && byId[b.toward]) {
      const o = posAtTrack(byId[b.toward], b.s), d = norm2(o.x - P[0], o.z - P[1]), L = Math.hypot(o.x - P[0], o.z - P[1]);
      Q = L > STOP ? [o.x - d[0] * STOP, o.z - d[1] * STOP] : P.slice();
      face = [o.x, o.z];
    } else if (b.to) {
      const p = Array.isArray(b.to) ? b.to : PLACES[b.to];
      if (p) Q = [p[0], p[1]];
    }
    if (b.frac !== undefined && !b.push) Q = [P[0] + (Q[0] - P[0]) * b.frac, P[1] + (Q[1] - P[1]) * b.frac];
    Q = [clamp(Q[0], -BOUNDS.x, BOUNDS.x), clamp(Q[1], BOUNDS.zMin, BOUNDS.zMax)];
    if (b.hit && byId[b.hit] && !face) { const o = posAtTrack(byId[b.hit], b.s); face = [o.x, o.z]; }
    // height
    const A0 = cur.alt;
    let A1 = b.alt !== undefined ? clamp(b.alt, 0, BOUNDS.alt) : (b.do === 'fly' ? Math.max(A0, 2.6) : b.do === 'hover' ? Math.max(A0, 2.2) : (STAY_UP.has(b.do) || (moveInfo(b.do) && moveInfo(b.do).air)) ? A0 : 0);
    if (b.push && b.push.arc && A0 > 0) A1 = 0;
    const dist = Math.hypot(Q[0] - P[0], Q[1] - P[1]), speed = dist / dur_;
    // the pose actually drawn: a "run" that is really a stroll is a walk, a "fly" that is really floating is a hover
    let act = b.do, stride = false, prof = 'lin';
    if (act === 'run' && dist > 0.2 && speed < 2.4) act = 'walk';
    else if (act === 'walk' && speed > 3.0) act = 'run';
    if (act === 'fly' && speed < 1.0) act = 'hover';
    if (act === 'fly' || act === 'hover' || act === 'leap') prof = 'ease';
    if (b.push) prof = 'push';
    if ((act === 'walk' || act === 'run') && dist > 0.2) stride = true;
    let arc = b.push ? b.push.arc : 0;
    if (act === 'leap') arc = 0.7 + Math.min(2.6, dist * 0.2 + Math.abs(A1 - A0) * 0.2);
    // which way it faces: at what it hits / goes toward / the way it travels / where it was
    let yaw1 = cur.yaw;
    if (face) yaw1 = Math.atan2(face[0] - P[0], face[1] - P[1]);
    else if (dist > 0.15) yaw1 = Math.atan2(Q[0] - P[0], Q[1] - P[1]);
    if (act === 'hit' || act === 'fall') yaw1 = face ? yaw1 : cur.yaw;
    const sameStride = stride && cur.stride && cur.act === act;
    const seg = { s: b.s, e: b.e, do: b.do, act, P, Q, A0, A1, yaw0: cur.yaw, yaw1, prof, arc, stride, dist, speed,
      c0: sameStride ? cur.clock : 0, face: b.face || null, prev: cur.act ? { emote: cur.act, t: cur.clock } : null, auto: !!b.auto };
    tr.segs.push(seg);
    // the clock at the end of this beat (what the next beat blends from)
    const endClock = stride ? seg.c0 + dist / MOVE_SPEED[act] : (isOneShot(act) ? dur_ : dur_ + tr.ph);
    cursor.set(tr, { x: Q[0], z: Q[1], alt: A1, yaw: yaw1, act, clock: endClock, stride });
  }

  // blows land: where and when (for the sparks and the camera shake)
  for (const im of impacts) {
    const v = byId[im.to], p = posAtTrack(v, im.t);
    im.x = p.x; im.y = p.alt + 1.05; im.z = p.z;
  }
  impacts.sort((a, b) => a.t - b.t);
  return { dur: D, tracks, impacts, byId };
}

// ------------------------------------------------------------------------------------------------ asking
/** Everything about character i at time t:  { x, z, alt, yaw, dir, emote, face, clock, blend, speed, moving, auto }. */
export function stateAt(M, i, t) {
  const tr = M.tracks[i];
  t = clamp(t, 0, M.dur);
  const g = segAt(tr, t);
  if (!g) return { x: tr.start.x, z: tr.start.z, alt: 0, yaw: tr.start.yaw, dir: 1, emote: 'idle', face: 'neutral', clock: t, blend: null, speed: 0, moving: false, auto: false };
  const dur = Math.max(1e-6, g.e - g.s), u = clamp((t - g.s) / dur, 0, 1), actT = Math.max(0, t - g.s);
  const k = profile(g, u), p = posOnSeg(g, k);
  const yaw = lerpAng(g.yaw0, g.yaw1, ease(clamp(actT / 0.25, 0, 1)));
  const clock = g.stride ? g.c0 + (g.dist * k) / MOVE_SPEED[g.act] : actT + (isOneShot(g.act) ? 0 : tr.ph);
  const blend = g.prev && actT < 0.2 ? { emote: g.prev.emote, t: g.prev.t, k: ease(actT / 0.2) } : null;
  return { x: p[0], z: p[1], alt: altOf(g, u), yaw, dir: Math.sin(yaw) >= -1e-6 ? 1 : -1, emote: g.act, face: g.face || defaultFace(g.act), clock, blend, speed: g.speed, moving: g.speed > 0.3 && g.dist > 0.2, auto: g.auto };
}

/** all characters at time t */
export const framesAt = (M, t) => M.tracks.map((_, i) => stateAt(M, i, t));

/** where character i has been over the last `win` seconds, averaged: what a camera follows so it glides instead of jerking */
export function trailAt(M, i, t, win = 0.5, n = 5) {
  let x = 0, z = 0, alt = 0;
  for (let j = 0; j < n; j++) { const s = stateAt(M, i, Math.max(0, t - (win * j) / Math.max(1, n - 1))); x += s.x; z += s.z; alt += s.alt; }
  return { x: x / n, z: z / n, alt: alt / n };
}

/** blows landing right now (within `win` seconds): [{ x, y, z, k: 0..1 how far the flash is along, force }] */
export function impactsAt(M, t, win = 0.36) {
  const out = [];
  for (const im of M.impacts) if (t >= im.t && t < im.t + win) out.push({ x: im.x, y: im.y, z: im.z, k: (t - im.t) / win, force: im.force, seed: im.t });
  return out;
}
/** how hard the camera shakes at time t, 0..1 */
export function shakeAt(M, t) {
  let a = 0;
  for (const im of M.impacts) { const k = (t - im.t) / 0.34; if (k >= 0 && k < 1) a += (im.force === 'heavy' ? 1 : 0.5) * (1 - k) * (1 - k); }
  return Math.min(1, a);
}

// ------------------------------------------------------------------------------------------------ caching
const CACHE = new WeakMap();
/** the motion of a scene (rebuilt when the scene's characters or length change) */
export function motionOf(scene, dur) {
  const key = Math.round(dur * 1000) + '|' + movesStamp() + '|' + JSON.stringify((scene.chars || []).slice(0, 4).map((c) => [c.id, c.pos, c.emote, c.move, c.face, c.acts]));
  const hit = CACHE.get(scene);
  if (hit && hit.key === key) return hit.M;
  const M = buildMotion(scene.chars, dur);
  CACHE.set(scene, { key, M });
  return M;
}
