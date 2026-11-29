// Procedural character poses shared by the 2D and 3D renderers.
// Limb convention: sw = swing forward (+) / back (-) in radians, sp = spread outward (+) in radians.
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
export const EMOTE_FACE = { shock: 'shock', happy: 'laugh', sad: 'sad', fall: 'shock', dance: 'laugh', wave: 'smile', point: 'neutral', think: 'neutral', dribble: 'neutral', run: 'neutral', walk: 'smile', talk: 'smile', idle: 'neutral', sit: 'neutral' };

export function defaultFace(emote) { return EMOTE_FACE[emote] || 'neutral'; }

function base() {
  return { y: 0, yaw: 0, lean: 0, roll: 0, pitch: 0, hx: 0, hy: 0, sit: false, aL: { sw: 0, sp: 0.08 }, aR: { sw: 0, sp: 0.08 }, lL: { sw: 0, sp: 0 }, lR: { sw: 0, sp: 0 } };
}

/** t: seconds into the scene (plus a per-character phase). */
export function pose(emote, t) {
  const P = base();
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
    default: { // idle
      P.y = sin(t * 2) * 0.012;
      P.aL.sw = sin(t * 1.6) * 0.07; P.aR.sw = -sin(t * 1.6) * 0.07;
      P.hy = sin(t * 0.7) * 0.14; P.hx = sin(t * 1.1) * 0.03;
    }
  }
  return P;
}

export { clamp, ease };
