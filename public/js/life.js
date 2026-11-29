// "Ambient life": gentle motion that makes a background feel alive (trees swaying, clouds drifting, birds
// crossing the sky, cars driving by, leaves falling, smoke rising...). Shared by the 2D and 3D renderers so
// the same scenery JSON moves the same way in both. Everything is a pure function of time, so scrubbing the
// timeline and exporting the video always agree.

export const LIFE_KINDS = ['auto', 'none', 'sway', 'drift', 'bob', 'patrol', 'wander', 'fall', 'rise'];

// motion recipes. sway: lean angle (rad). bob: up/down amount. drift: units per second along x over `span`.
// face: turn to face the way it travels. wander: [x, y, z] radius of a lazy loop. fall / rise: units per second over `span`.
export const KIND = {
  none: null,
  sway: { sway: 0.04 },
  drift: { drift: 1.2, span: 140 },
  bob: { bob: 0.18 },
  patrol: { drift: 4.5, span: 70, face: true },
  wander: { wander: [2.4, 0.9, 1.6] },
  fall: { fall: 1.3, span: 12, lat: 0.9, tumble: 1 },
  rise: { rise: 1.1, span: 7, fade: 0.6, grow: 1.6 },
};

// what each object does by default when the AI does not say (`life: "none"` switches it off)
export const AUTO = {
  tree: { sway: 0.028 }, pine: { sway: 0.018 }, palm: { sway: 0.06 }, bush: { sway: 0.035 }, grass: { sway: 0.1 }, flowers: { sway: 0.08 },
  plant: { sway: 0.05 }, cactus: null, lantern: { sway: 0.06 }, banner: { sway: 0.05 },
  cloud: { drift: 0.8, span: 110 }, birds: { drift: 4, span: 60 }, plane: { drift: 9, span: 90, face: true },
  balloon: { drift: 0.6, span: 80, bob: 0.35 }, ufo: { wander: [4, 1.2, 1], bob: 0.2 }, helicopter: { wander: [3, 0.4, 1], bob: 0.12 },
  bus: { drift: 5, span: 50, face: true, bob: 0.025 }, car: null, train: { drift: 7, span: 60, face: true }, bike: { drift: 2.6, span: 30, face: true, bob: 0.03 },
  person: { drift: 1.1, span: 24, face: true, bob: 0.05 }, jogger: { drift: 1.9, span: 40, face: true, bob: 0.07 }, kid: { wander: [2.6, 0, 1.4], bob: 0.1 }, dog: { drift: 1.9, span: 22, face: true, bob: 0.05 }, cow: { wander: [0.5, 0, 0.3], bob: 0.02 },
  boat: { bob: 0.14 }, fish: { drift: 2.4, span: 14, face: true, bob: 0.12 },
  butterfly: { wander: [2.6, 0.8, 1.8] }, firefly: { wander: [2.2, 1.0, 1.6] },
  leaf: { fall: 1.2, span: 12, lat: 1.0, tumble: 1 }, snow: { fall: 1.0, span: 14, lat: 0.5, tumble: 0 },
  bubble: { rise: 1.0, span: 6, lat: 0.4 }, ember: { rise: 2.2, span: 5, fade: 1, grow: 0.3, lat: 0.5 }, smoke: { rise: 0.9, span: 6, fade: 0.55, grow: 2.2, lat: 0.5 },
  rocket: { bob: 0.05 }, scarecrow: { sway: 0.03 }, robot: { bob: 0.04 }, umbrella: { sway: 0.015 }, signpost: { sway: 0.01 },
};
// objects whose drawing code uses the clock itself (spinning blades, blinking lights, waving cloth, water shine...)
export const TIMED = new Set(['windmill', 'ferris', 'lighthouse', 'trafficlight', 'fountain', 'campfire', 'torch', 'tv', 'neon', 'spotlight', 'water', 'pond',
  'flag', 'rainbow', 'aurora', 'volcano', 'helicopter', 'ufo', 'birds', 'butterfly', 'firefly', 'rocket', 'stage', 'wallclock', 'fireplace', 'swing', 'pool', 'portal', 'hologram', 'server', 'arcade', 'person', 'stander', 'sitter', 'chatters', 'jogger', 'kid', 'huddle', 'dog', 'bus', 'bike', 'lantern', 'banner', 'billboard', 'vending']);
// small things that may float in front of the characters, and flying things that live in the sky (no "keep the middle clear" rule)
export const FLOATERS = new Set(['butterfly', 'firefly', 'leaf', 'snow', 'ember']);
export const SKYLIFE = new Set(['birds', 'plane', 'balloon', 'ufo', 'rainbow', 'aurora', 'helicopter']);

export const profileOf = (type, life) => {
  if (life && life !== 'auto') return KIND[life] || null;
  return AUTO[type] || null;
};
export const isLive = (o) => !!o.prof || TIMED.has(o.type);

const wrap = (v, span) => ((v % span) + span) % span;
const TAU = Math.PI * 2;

/** Motion of one object at time t (seconds). Offsets are in world units; rot is radians. */
export function lifeAt(o, t) {
  const L = { dx: 0, dy: 0, dz: 0, rot: 0, roll: 0, alpha: 1, grow: 1, face: 0, faceZ: 0, flip: false };
  const P = o.prof; if (!P) return L;
  const sp = o.speed || 1, ph = o.ph || 0, p01 = o.p01 ?? ph / TAU;   // p01: where in its loop it starts
  if (P.sway) L.rot = P.sway * (Math.sin(t * 1.5 * sp + ph) + 0.45 * Math.sin(t * 0.7 * sp + ph * 2.3));
  if (P.bob) { L.dy += P.bob * Math.sin(t * 1.7 * sp + ph); L.roll += P.bob * 0.25 * Math.sin(t * 1.3 * sp + ph * 1.7); }
  if (P.drift) {
    const span = o.span || P.span || 60, dir = o.dir || 1;
    const d = wrap(t * P.drift * sp * dir + p01 * span, span) - span / 2;
    if (o.axis === 'z') { L.dz = d; if (P.face) L.faceZ = dir; }   // walking towards (dir 1) or away from (dir -1) the camera
    else { L.dx = d; if (P.face) { L.face = dir; L.flip = dir < 0; } }
  }
  if (P.wander) {
    const w = P.wander;
    L.dx += Math.sin(t * 0.8 * sp + ph) * w[0] + Math.sin(t * 1.9 * sp + ph * 3) * w[0] * 0.3;
    L.dy += (Math.sin(t * 1.1 * sp + ph * 2) * 0.5 + 0.5) * w[1] + Math.sin(t * 2.7 * sp + ph) * w[1] * 0.2;
    L.dz += Math.cos(t * 0.6 * sp + ph * 2) * w[2];
    L.roll += Math.sin(t * 1.4 * sp + ph) * 0.2;
  }
  if (P.fall) {
    const span = o.span || P.span || 12, f = wrap(t * P.fall * sp + p01 * span, span);
    L.dy = span - f;
    L.dx += Math.sin(t * 0.9 * sp + ph) * (P.lat || 0);
    if (P.tumble) L.roll += Math.sin(t * 2.2 * sp + ph) * 0.9;
    const k = f / span; L.alpha = Math.min(1, k * 8) * Math.min(1, (1 - k) * 8);   // fade in at the top, out at the bottom
  }
  if (P.rise) {
    const span = o.span || P.span || 6, f = wrap(t * P.rise * sp + p01 * span, span), k = f / span;
    L.dy = f; L.dx += Math.sin(t * 0.9 * sp + ph) * (P.lat || 0.3) * (0.3 + k);
    L.alpha = Math.min(1, k * 10) * (1 - (P.fade || 0.5) * k);
    L.grow = 1 + (P.grow || 0) * k;
  }
  return L;
}
