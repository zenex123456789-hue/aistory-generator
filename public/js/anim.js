// Procedural character poses shared by the 2D and 3D renderers.
// Limb convention: sw = swing forward (+) / back (-) in radians, sp = spread outward (+) in radians.
// Arms may also bend at the elbow: el = how far the forearm folds forward/up (radians, 0 = straight). Hands can now reach the face.
import { movePose, moveInfo } from './moves.js';
const sin = Math.sin, abs = Math.abs;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = x => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

export const MOVE_SPEED = { walk: 1.5, run: 4.2 };

/**
 * A scene's "pace" = [start, end] cadence multipliers for walking / running (1 = normal), changing steadily over the scene.
 * Returns { phase: the clock to feed the walk/run animation, frac: how far along the journey the character is (0..1), mean: average pace }.
 */
export function paceAt(pace, t, dur) {
  const D = Math.max(0.1, dur), tt = clamp(t, 0, D), k = tt / D;
  if (!pace) return { phase: t, frac: k, mean: 1 };
  const [a, b] = pace, phase = a * tt + ((b - a) * tt * k) / 2, total = a * D + ((b - a) * D) / 2;
  return { phase, frac: total > 0 ? clamp(phase / total, 0, 1) : k, mean: total / D };
}
const isStride = (emote) => emote === 'walk' || emote === 'run';
export { isStride };
export const EMOTE_FACE = { shock: 'shock', happy: 'laugh', sad: 'sad', fall: 'shock', dance: 'laugh', wave: 'smile', point: 'neutral', think: 'neutral', dribble: 'neutral', run: 'neutral', walk: 'smile', talk: 'smile', idle: 'neutral', sit: 'neutral',
  flinch: 'strained', cover: 'scared', shrug: 'smirk', facepalm: 'worried', panic: 'scared', clap: 'smile', cower: 'scared', brace: 'determined', punch: 'determined', jump: 'laugh', lookup: 'wow',
  fly: 'determined', hover: 'determined', strike: 'angry', kick: 'angry', slam: 'angry', block: 'strained', dodge: 'determined', hit: 'strained', lie: 'strained', getup: 'strained', leap: 'determined', crouch: 'determined', charge: 'angry' };

/** every pose the renderers can draw (the library lists these as "emotes"; the choreography uses the same names for its "do") */
export const EMOTES = ['idle', 'talk', 'walk', 'run', 'wave', 'dance', 'sit', 'shock', 'happy', 'sad', 'point', 'dribble', 'think', 'fall', 'flinch', 'cover', 'shrug', 'facepalm', 'panic', 'clap', 'cower', 'brace', 'punch', 'jump', 'lookup',
  'fly', 'hover', 'strike', 'kick', 'slam', 'block', 'dodge', 'hit', 'lie', 'getup', 'leap', 'crouch', 'charge'];
/** poses that play once from their start (the clock is "seconds since this action began") instead of looping */
export const ONE_SHOT = new Set(['strike', 'kick', 'slam', 'hit', 'fall', 'getup', 'leap', 'dodge', 'shock', 'flinch', 'cover', 'cower', 'brace', 'lookup', 'facepalm', 'shrug']);

export function defaultFace(emote) { const mv = moveInfo(emote); return EMOTE_FACE[emote] || (mv && mv.face) || (mv ? 'determined' : 'neutral'); }
/** is this a pose we can draw: a built-in one or a custom move the script defined */
export const isPose = (name) => EMOTES.includes(name) || !!moveInfo(name);
/** does it play once from its start (the clock is "seconds since this action began") rather than loop? A custom move plays once unless it says "loop" */
export function isOneShot(name) { const mv = moveInfo(name); return mv ? !mv.loop : ONE_SHOT.has(name); }

function base() {
  return { y: 0, fz: 0, yaw: 0, lean: 0, roll: 0, pitch: 0, hx: 0, hy: 0, sit: false, aL: { sw: 0, sp: 0.08, el: 0 }, aR: { sw: 0, sp: 0.08, el: 0 }, lL: { sw: 0, sp: 0 }, lR: { sw: 0, sp: 0 } };
}

const mix = (a, b, k) => a + (b - a) * k;
/** a smooth in-between of two poses (k = 0 gives a, 1 gives b): how one action melts into the next */
const TURNS = new Set(['yaw', 'pitch', 'roll']);
const wrapTurn = (d) => d - Math.PI * 2 * Math.round(d / (Math.PI * 2));
export function blendPose(a, b, k) {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const out = {};
  for (const key of Object.keys(a)) {
    const x = a[key], y = b[key];
    if (typeof x === 'number') out[key] = TURNS.has(key) ? mix(x, x + wrapTurn(y - x), k) : mix(x, y, k);   // angles take the short way round (a move that ends a full flip is upright, it must not unwind)
    else if (typeof x === 'boolean') out[key] = k < 0.5 ? x : y;
    else if (x && typeof x === 'object') { out[key] = {}; for (const j of Object.keys(x)) out[key][j] = mix(x[j], y[j], k); }
    else out[key] = y;
  }
  return out;
}
/** In dialogue the one speaking talks (mouth and hands) and the others listen: "talk" belongs to the speaker.
 *  speaking: the cast id being heard right now, '' for a voice that is off screen, null/undefined when nobody in the cast speaks (narration: nothing changes). */
export function withSpeaker(st, id, speaking) {
  if (speaking === null || speaking === undefined) return st;
  if (st.emote === 'talk' && id !== speaking) return { ...st, emote: 'idle' };
  if (st.emote === 'idle' && id === speaking) return { ...st, emote: 'talk' };
  return st;
}
/** the pose of a character state { emote, blend?: { emote, t, k } } at clock t (blend = the previous action, still easing out) */
export function poseOf(st, t) {
  const P = pose(st.emote || 'idle', t);
  return st.blend && st.blend.k < 1 ? blendPose(pose(st.blend.emote || 'idle', st.blend.t), P, st.blend.k) : P;
}

/** t: seconds into the scene (plus a per-character phase). */
export function pose(emote, t) {
  const P = base();
  if (moveInfo(emote) && movePose(emote, t, P)) return P;    // a move the script defined
  switch (emote) {
    case 'talk': {
      P.y = sin(t * 2) * 0.01;
      P.aR.sw = 0.9 + sin(t * 5.5) * 0.35; P.aR.sp = 0.1;
      P.aL.sw = sin(t * 1.7) * 0.15;
      P.hx = sin(t * 4) * 0.06; P.hy = sin(t * 0.9) * 0.15;
      break;
    }
    case 'walk': {
      const w = t * 7;
      P.lL.sw = sin(w) * 0.75; P.lR.sw = -sin(w) * 0.75;
      P.aL.sw = -sin(w) * 0.6; P.aR.sw = sin(w) * 0.6;
      P.y = abs(sin(w)) * 0.07; P.lean = 0.05; P.hy = sin(w * 0.5) * 0.08;
      break;
    }
    case 'run': {
      const w = t * 11;
      P.lL.sw = sin(w) * 1.15; P.lR.sw = -sin(w) * 1.15;
      P.aL.sw = -sin(w) * 1.0; P.aR.sw = sin(w) * 1.0;
      P.y = abs(sin(w)) * 0.16; P.lean = 0.24;
      break;
    }
    case 'wave': {
      P.aR.sp = 2.7 + sin(t * 9) * 0.35; P.aR.sw = 0.1;
      P.aL.sw = sin(t * 1.6) * 0.06; P.hy = sin(t * 2) * 0.12; P.roll = sin(t * 2) * 0.03;
      break;
    }
    case 'dance': {
      const b = t * 6;
      P.y = abs(sin(b)) * 0.13; P.yaw = sin(b * 0.5) * 0.55; P.roll = sin(b) * 0.09;
      P.aL.sp = 2.0 + sin(b) * 0.8; P.aR.sp = 2.0 - sin(b) * 0.8;
      P.lL.sw = sin(b) * 0.5; P.lR.sw = -sin(b) * 0.5; P.hy = sin(b) * 0.3;
      break;
    }
    case 'sit': {
      P.sit = true; P.y = -0.42;
      P.lL.sw = 1.5; P.lR.sw = 1.5;
      P.aL.sw = 0.5 + sin(t * 1.3) * 0.05; P.aR.sw = 0.5 + sin(t * 1.3 + 1) * 0.05;
      P.hy = sin(t * 0.7) * 0.2; P.hx = sin(t * 1.1) * 0.04;
      break;
    }
    case 'shock': {
      const k = ease(clamp(t * 5, 0, 1));
      P.y = sin(clamp(t * 8, 0, Math.PI)) * 0.28;
      P.lean = -0.18 * k; P.hx = -0.22 * k;
      P.aL.sp = 1.15 * k + sin(t * 22) * 0.03; P.aR.sp = 1.15 * k + sin(t * 22 + 1) * 0.03;
      P.aL.sw = 0.45 * k; P.aR.sw = 0.45 * k;
      P.lL.sp = 0.1 * k; P.lR.sp = 0.1 * k;
      break;
    }
    case 'happy': {
      P.y = abs(sin(t * 7)) * 0.36;
      P.aL.sp = 2.6 + sin(t * 7) * 0.3; P.aR.sp = 2.6 - sin(t * 7) * 0.3;
      P.lL.sw = 0.2; P.lR.sw = -0.2; P.hy = sin(t * 3.5) * 0.2;
      break;
    }
    case 'sad': {
      P.hx = 0.55; P.lean = 0.12; P.y = -0.01;
      P.aL.sw = 0.14; P.aR.sw = 0.14; P.aL.sp = 0.02; P.aR.sp = 0.02;
      P.roll = sin(t * 1.2) * 0.025; P.hy = sin(t * 0.6) * 0.1;
      break;
    }
    case 'point': {
      P.aR.sw = 1.55; P.aR.sp = 0.02; P.hy = 0.22; P.aL.sw = sin(t * 1.6) * 0.06;
      P.y = sin(t * 2) * 0.01;
      break;
    }
    case 'dribble': {
      const d = t * 7;
      P.aR.sw = 0.45 + sin(d) * 0.4; P.aR.sp = 0.1; P.aL.sw = -0.1; P.lean = 0.08;
      P.y = -abs(sin(d)) * 0.04; P.lL.sw = 0.12; P.lR.sw = -0.12; P.hy = sin(t * 1.2) * 0.1;
      break;
    }
    case 'think': {
      P.aR.sw = 2.15; P.aR.sp = -0.25; P.aL.sw = 0.85; P.hx = 0.12; P.hy = sin(t * 0.8) * 0.2;
      P.y = sin(t * 2) * 0.01;
      break;
    }
    case 'fall': {
      const f = ease(clamp(t / 0.7, 0, 1));
      P.pitch = -f * 1.45; P.y = f * 0.12;
      P.aL.sp = 1.4 * f; P.aR.sp = 1.4 * f; P.aL.sw = -0.4 * f; P.aR.sw = -0.4 * f;
      P.lL.sw = 0.3 * f; P.lR.sw = -0.2 * f;
      break;
    }
    case 'flinch': {   // one hand up by the head, squinting, shaking a little
      const k = ease(clamp(t * 6, 0, 1));
      P.y = -0.04 * k; P.lean = -0.1 * k; P.hx = -0.12 * k + sin(t * 24) * 0.012; P.roll = sin(t * 26) * 0.015;
      P.aR.sw = 1.2 * k; P.aR.sp = 0.2; P.aR.el = 1.9 * k;
      P.aL.sw = 0.25 * k; P.aL.sp = 0.55 * k; P.aL.el = 0.6 * k;
      P.lL.sp = 0.12 * k; P.lR.sp = 0.12 * k;
      break;
    }
    case 'cover': {    // both arms up over the face
      const k = ease(clamp(t * 6, 0, 1));
      P.y = -0.05 * k; P.lean = 0.1 * k; P.hx = 0.18 * k;
      for (const A of [P.aL, P.aR]) { A.sw = 1.35 * k; A.sp = 0.05; A.el = 2.1 * k; }
      P.roll = sin(t * 22) * 0.012;
      break;
    }
    case 'shrug': {
      const k = ease(clamp(t * 4, 0, 1));
      for (const A of [P.aL, P.aR]) { A.sw = 0.15 * k; A.sp = 0.75 * k; A.el = 1.5 * k; }
      P.hx = -0.06 * k; P.roll = sin(t * 2) * 0.03 * k; P.hy = sin(t * 1.4) * 0.12; P.y = sin(t * 3) * 0.012 + 0.03 * k;
      break;
    }
    case 'facepalm': {
      const k = ease(clamp(t * 4, 0, 1));
      P.hx = 0.32 * k; P.lean = 0.08 * k; P.aR.sw = 1.25 * k; P.aR.sp = 0.02; P.aR.el = 1.75 * k; P.aL.sw = 0.08; P.aL.sp = 0.1;
      P.y = -0.02 * k;
      break;
    }
    case 'panic': {
      const b = t * 16;
      P.y = abs(sin(b)) * 0.09; P.roll = sin(b * 0.5) * 0.08; P.hy = sin(b * 0.7) * 0.3;
      P.aL.sw = 1.2 + sin(b) * 0.8; P.aL.sp = 1.1 + sin(b + 1) * 0.5; P.aL.el = 0.9 + sin(b + 2) * 0.6;
      P.aR.sw = 1.2 - sin(b) * 0.8; P.aR.sp = 1.1 - sin(b + 1) * 0.5; P.aR.el = 0.9 - sin(b + 2) * 0.6;
      P.lL.sw = sin(b) * 0.5; P.lR.sw = -sin(b) * 0.5;
      break;
    }
    case 'clap': {
      const b = sin(t * 11) * 0.5 + 0.5;
      P.aL.sw = 0.85; P.aR.sw = 0.85; P.aL.sp = 0.05 + b * 0.38; P.aR.sp = 0.05 + b * 0.38; P.aL.el = 1.25; P.aR.el = 1.25;
      P.y = abs(sin(t * 5.5)) * 0.03; P.hy = sin(t * 2) * 0.1;
      break;
    }
    case 'cower': {
      const k = ease(clamp(t * 5, 0, 1));
      P.y = -0.12 * k; P.lean = 0.28 * k; P.hx = 0.42 * k; P.roll = sin(t * 20) * 0.02;
      for (const A of [P.aL, P.aR]) { A.sw = 1.0 * k; A.sp = 0.45 * k; A.el = 2.25 * k; }
      P.lL.sp = 0.2 * k; P.lR.sp = 0.2 * k;
      break;
    }
    case 'brace': {    // leaning into a wind / bracing for a hit
      const k = ease(clamp(t * 4, 0, 1));
      P.lean = 0.3 * k; P.y = -0.05 * k; P.hx = 0.1 * k; P.roll = sin(t * 9) * 0.015;
      P.aL.sw = 0.9 * k; P.aR.sw = 0.9 * k; P.aL.sp = 0.55 * k; P.aR.sp = 0.55 * k; P.aL.el = 1.3 * k; P.aR.el = 1.3 * k;
      P.lL.sp = 0.2 * k; P.lR.sp = 0.2 * k; P.lL.sw = 0.35 * k; P.lR.sw = -0.25 * k;
      break;
    }
    case 'punch': {
      const j = abs(sin(t * 5)), k = j * j;
      P.lean = 0.12 + 0.12 * k; P.yaw = 0.2; P.y = -0.03;
      P.aR.sw = 0.3 + 1.25 * k; P.aR.sp = 0.05; P.aR.el = 1.8 * (1 - k);
      P.aL.sw = 0.9; P.aL.sp = 0.25; P.aL.el = 1.8;
      P.lL.sw = 0.35; P.lR.sw = -0.3; P.lL.sp = 0.1; P.lR.sp = 0.1;
      break;
    }
    case 'jump': {
      const j = abs(sin(t * 4));
      P.y = j * 0.48; P.aL.sp = 2.45; P.aR.sp = 2.45; P.aL.sw = 0.1; P.aR.sw = 0.1;
      P.lL.sw = 0.5; P.lR.sw = -0.35; P.hx = -0.1;
      break;
    }
    case 'lookup': {
      const k = ease(clamp(t * 3, 0, 1));
      P.hx = -0.55 * k; P.lean = -0.05 * k; P.hy = sin(t * 0.8) * 0.1;
      P.aL.sw = sin(t * 1.6) * 0.05; P.aR.sw = -sin(t * 1.6) * 0.05; P.y = sin(t * 2) * 0.01;
      break;
    }
    case 'fly': {      // superhero flight: body flat, one arm out in front, legs trailing
      P.pitch = 1.38; P.y = 0.8; P.hx = -0.95; P.roll = sin(t * 1.3) * 0.05;
      P.aR.sw = 3.0; P.aR.sp = 0.05; P.aL.sw = 0.25 + sin(t * 2) * 0.05; P.aL.sp = 0.1;
      P.lL.sw = -0.22 + sin(t * 9) * 0.05; P.lR.sw = -0.42 + sin(t * 9 + 1) * 0.05;
      break;
    }
    case 'hover': {     // floating upright, arms a little out, feet dangling
      P.y = 0.5 + sin(t * 2.2) * 0.05; P.roll = sin(t * 1.1) * 0.03; P.hy = sin(t * 0.9) * 0.2;
      P.aL.sp = 0.65 + sin(t * 2) * 0.05; P.aR.sp = 0.65 - sin(t * 2) * 0.05; P.aL.sw = 0.15; P.aR.sw = 0.15;
      P.lL.sw = 0.14; P.lR.sw = -0.1; P.lL.sp = 0.08; P.lR.sp = 0.08;
      break;
    }
    case 'strike': {    // one punch: wind up, thrust, recover (about half a second)
      const k1 = ease(clamp(t / 0.18, 0, 1)), k2 = ease(clamp((t - 0.18) / 0.1, 0, 1)), k3 = ease(clamp((t - 0.34) / 0.3, 0, 1));
      const wind = k1 * (1 - k2), ext = k2 * (1 - k3);
      P.yaw = -0.3 * wind + 0.3 * ext; P.lean = 0.1 + 0.22 * ext - 0.08 * wind; P.y = -0.03;
      P.aR.sw = 0.7 - 1.1 * wind + 0.95 * ext; P.aR.sp = 0.05; P.aR.el = 1.9 * (1 - ext);
      P.aL.sw = 0.9; P.aL.sp = 0.25; P.aL.el = 1.8;
      P.lL.sw = 0.2 + 0.25 * ext; P.lR.sw = -0.2 - 0.3 * ext; P.lL.sp = 0.1; P.lR.sp = 0.1;
      break;
    }
    case 'kick': {      // one kick: knee up, leg out, back down (about 0.6 seconds)
      const k1 = ease(clamp(t / 0.2, 0, 1)), k2 = ease(clamp((t - 0.2) / 0.12, 0, 1)), k3 = ease(clamp((t - 0.38) / 0.3, 0, 1));
      const up = k1 * (1 - k3), ext = k2 * (1 - k3);
      P.lean = -0.12 * up; P.y = 0.04 * up; P.yaw = 0.25 * up;
      P.lR.sw = 1.0 * up + 0.6 * ext; P.lL.sw = -0.1 * up; P.lR.sp = 0.1;
      P.aL.sp = 0.9 * up + 0.08; P.aR.sp = 0.9 * up + 0.08; P.aL.sw = 0.3 * up; P.aR.sw = -0.2 * up;
      break;
    }
    case 'slam': {      // jump up with both fists overhead, crash down, stay crouched on the impact
      const rise = ease(clamp(t / 0.3, 0, 1)), drop = ease(clamp((t - 0.3) / 0.14, 0, 1));
      P.y = 0.5 * rise * (1 - drop) - 0.2 * drop; P.lean = -0.1 * rise * (1 - drop) + 0.4 * drop;
      for (const A of [P.aL, P.aR]) { A.sw = 2.9 * rise * (1 - drop) + 1.4 * drop; A.sp = 0.2; A.el = 0.3 + 1.2 * drop; }
      P.lL.sw = 0.7 * drop; P.lR.sw = 0.5 * drop; P.hx = 0.2 * drop;
      break;
    }
    case 'block': {     // both forearms up in front of the face
      P.lean = 0.12; P.y = -0.06; P.hx = 0.18; P.roll = sin(t * 30) * 0.008;
      for (const A of [P.aL, P.aR]) { A.sw = 1.35; A.sp = -0.1; A.el = 2.15; }
      P.lL.sw = 0.3; P.lR.sw = -0.25; P.lL.sp = 0.2; P.lR.sp = 0.2;
      break;
    }
    case 'dodge': {     // a quick lean out of the way
      const b = sin(clamp(t / 0.5, 0, 1) * Math.PI);
      P.roll = -0.42 * b; P.lean = 0.2 * b; P.y = -0.1 * b; P.aL.sp = 1.0 * b + 0.08; P.aR.sp = 1.0 * b + 0.08; P.lL.sp = 0.3 * b; P.lR.sp = 0.3 * b;
      break;
    }
    case 'hit': {       // knocked back by a blow
      const k = sin(clamp(t / 0.18, 0, 1) * Math.PI / 2) * (1 - 0.35 * clamp((t - 0.18) / 0.3, 0, 1));
      P.lean = -0.5 * k; P.hx = -0.5 * k; P.y = 0.05 * k; P.roll = sin(t * 30) * 0.02 * (1 - k * 0.5);
      P.aL.sp = 1.2 * k + 0.08; P.aR.sp = 1.0 * k + 0.08; P.aL.sw = -0.4 * k; P.aR.sw = -0.2 * k;
      P.lL.sw = 0.35 * k; P.lR.sw = -0.25 * k;
      break;
    }
    case 'lie': {       // flat on the back
      P.pitch = -1.5; P.y = 0.14; P.hx = -0.2; P.roll = sin(t * 1.6) * 0.012;
      P.aL.sp = 0.55; P.aR.sp = 0.75; P.aL.sw = -0.1; P.aR.sw = -0.15; P.lL.sw = 0.1; P.lR.sw = -0.05; P.lL.sp = 0.12; P.lR.sp = 0.18;
      break;
    }
    case 'getup': {     // from lying to standing
      const k = ease(clamp(t / 0.9, 0, 1)), L = pose('lie', 0), I = pose('crouch', 0), W = pose('idle', t);
      return blendPose(k < 0.55 ? L : I, k < 0.55 ? I : W, k < 0.55 ? ease(k / 0.55) : ease((k - 0.55) / 0.45));
    }
    case 'leap': {      // the arc itself comes from the choreography; this is the body in the air
      P.aL.sp = 2.2; P.aR.sp = 2.2; P.aL.sw = 0.4; P.aR.sw = 0.4; P.lL.sw = 0.7; P.lR.sw = -0.3; P.lean = -0.08;
      break;
    }
    case 'crouch': {
      const k = ease(clamp(t * 5, 0, 1));
      P.y = -0.3 * k; P.lean = 0.35 * k; P.hx = -0.2 * k; P.lL.sw = 0.95 * k; P.lR.sw = 0.8 * k; P.aL.sw = 1.0 * k; P.aR.sw = 1.15 * k; P.aL.sp = 0.2; P.aR.sp = 0.2;
      break;
    }
    case 'charge': {    // powering up: feet apart, fists clenched, shaking
      P.y = abs(sin(t * 3)) * 0.02; P.roll = sin(t * 40) * 0.02; P.hx = -0.15; P.lean = -0.04;
      P.aL.sp = 0.55; P.aR.sp = 0.55; P.aL.sw = 0.2; P.aR.sw = 0.2; P.aL.el = 1.4; P.aR.el = 1.4; P.lL.sp = 0.3; P.lR.sp = 0.3;
      break;
    }
    default: { // idle
      P.y = sin(t * 2) * 0.012;
      P.aL.sw = sin(t * 1.6) * 0.07; P.aR.sw = -sin(t * 1.6) * 0.07;
      P.hy = sin(t * 0.7) * 0.14; P.hx = sin(t * 1.1) * 0.03;
    }
  }
  return P;
}

export { clamp, ease };
