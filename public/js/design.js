// AI-authored looks: validation for custom character designs and custom scenery.
// The AI only ever returns JSON data. It is clamped and checked here before any renderer sees it,
// so a strange or oversized answer can never crash the app or draw something huge.

const HEX = /^#[0-9a-fA-F]{6}$/;
const col = (v, def) => (typeof v === 'string' && HEX.test(v.trim()) ? v.trim().toLowerCase() : def);
const num = (v, min, max, def) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };
const pick = (v, list, def) => (list.includes(v) ? v : def);
const txt = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const vec = (v, n, min, max, def) => Array.from({ length: n }, (_, i) => num(Array.isArray(v) ? v[i] : undefined, min, max, def[i]));
const range = (v, min, max, def) => {
  if (!Array.isArray(v) || v.length < 2) return def;
  const a = num(v[0], min, max, def[0]), b = num(v[1], min, max, def[1]);
  return a <= b ? [a, b] : [b, a];
};

export const DESIGN_DEFAULTS = {
  outfits: ['tee', 'hoodie', 'dress', 'suit', 'armor', 'robe', 'overalls'], bottoms: ['pants', 'shorts'],
  partShapes: ['box', 'sph', 'cone', 'cyl', 'prism'], partAnchors: ['head', 'torso', 'hips', 'handL', 'handR'],
  groundKinds: ['plain', 'checker', 'none'], lights: ['day', 'sunset', 'night'],
  sceneryTypes: ['tree', 'pine', 'palm', 'bush', 'rock', 'mountain', 'cloud', 'house', 'building', 'tower', 'castle', 'tent', 'fence', 'lamp', 'crate', 'column', 'arch', 'flag', 'car', 'boat', 'crystal', 'sign', 'moon', 'sun', 'star', 'blackhole', 'planet', 'nebula', 'block'],
};
const SKY_TYPES = new Set(['cloud', 'moon', 'sun', 'star', 'blackhole', 'planet', 'nebula']);
const COSMIC = new Set(['blackhole', 'planet', 'nebula']);
export const DEFAULT_Z = { cloud: -60, moon: -110, sun: -110, star: -130, mountain: -90, blackhole: -110, planet: -100, nebula: -125 };
export const DEFAULT_S = { mountain: 4, cloud: 3, star: 1.5, sun: 1.5, moon: 1.5, blackhole: 2, planet: 4, nebula: 2 };
export const DEFAULT_Y = { cloud: 22, moon: 38, sun: 34, star: 50, blackhole: 12, planet: 0, nebula: 22 };
const ANCHOR_ALIAS = { back: 'torso', chest: 'torso', body: 'torso', tail: 'hips', hip: 'hips', hand: 'handR', handr: 'handR', handl: 'handL', 'hand-l': 'handL', 'hand-r': 'handR', hat: 'head' };

/** Custom character appearance (all fields optional). Returns null when nothing was designed. */
export function sanitizeDesign(raw, lib) {
  if (!raw || typeof raw !== 'object') return null;
  const D = (lib && lib.design) || DESIGN_DEFAULTS;
  const parts = [];
  for (const p of (Array.isArray(raw.parts) ? raw.parts : []).slice(0, 14)) {
    if (!p || typeof p !== 'object') continue;
    const on = pick(ANCHOR_ALIAS[String(p.on).toLowerCase()] || p.on, D.partAnchors, null);
    if (!on) continue;
    parts.push({
      on, shape: pick(p.shape, D.partShapes, 'box'),
      size: vec(p.size, 3, 0.02, 2.2, [0.2, 0.2, 0.2]), pos: vec(p.pos, 3, -2, 2, [0, 0, 0]), rot: vec(p.rot, 3, -3.2, 3.2, [0, 0, 0]),
      color: col(p.color, '#cccccc'), glow: p.glow === true,
    });
  }
  const d = {
    height: num(raw.height, 0.55, 1.6, 1), build: num(raw.build, 0.65, 1.7, 1), headSize: num(raw.headSize, 0.7, 1.8, 1),
    outfit: pick(raw.outfit, D.outfits, 'tee'), bottoms: pick(raw.bottoms, D.bottoms, 'pants'),
    accent: col(raw.accent, '#ffd23f'), shoes: col(raw.shoes, null), parts,
  };
  const plain = d.height === 1 && d.build === 1 && d.headSize === 1 && d.outfit === 'tee' && d.bottoms === 'pants' && !d.shoes && !parts.length;
  return plain ? null : d;
}

/** Custom background. Returns null when the input is not a usable scenery description. */
export function sanitizeScenery(raw, lib) {
  if (!raw || typeof raw !== 'object') return null;
  const D = (lib && lib.design) || DESIGN_DEFAULTS;
  const g = raw.ground && typeof raw.ground === 'object' ? raw.ground : {};
  const sky = Array.isArray(raw.sky) ? raw.sky : [];
  const light = pick(raw.light, D.lights, 'day');
  const out = {
    name: txt(raw.name, 40),
    sky: [col(sky[0], '#2f86e6'), col(sky[1], '#bfe4ff')],
    glow: col(raw.glow, null), light, fog: col(raw.fog, null),
    ground: { color: col(g.color, '#7ec850'), color2: col(g.color2, null), kind: pick(g.kind, D.groundKinds, 'plain') },
    room: raw.room ? { wall: col(raw.room && raw.room.wall, '#e9dcc4') } : null,
    objects: [],
  };
  let budget = 160; // total instances across all scatter groups
  for (const o of (Array.isArray(raw.objects) ? raw.objects : []).slice(0, 48)) {
    if (!o || typeof o !== 'object' || budget <= 0) continue;
    const type = pick(o.type, D.sceneryTypes, null); if (!type) continue;
    const sky_ = SKY_TYPES.has(type);
    const e = {
      type, s: num(o.s, 0.2, type === 'mountain' ? 80 : 30, DEFAULT_S[type] ?? 1),
      x: num(o.x, -120, 120, 0), y: num(o.y, COSMIC.has(type) ? -120 : -2, 120, NaN), z: num(o.z, -170, 6, NaN),
      color: col(o.color !== undefined ? o.color : o.c, null), color2: col(o.color2 !== undefined ? o.color2 : o.c2, null), ry: num(o.ry, -3.2, 3.2, 0), count: Math.round(num(o.count, 1, 24, 1)),
    };
    if (type === 'sign') e.text = txt(o.text, 16) || 'HELLO';
    if (COSMIC.has(type)) e.grow = num(o.grow, 0, 0.6, 0); // swells over the scene (per second), so the viewer seems to fall towards it
    if (type === 'block') {
      e.shape = pick(o.shape, D.partShapes, 'box'); e.size = vec(o.size, 3, 0.05, 80, [1, 1, 1]);
      e.glow = o.glow === true; e.s = 1;
      if (Number.isNaN(e.y)) e.y = e.size[1] / 2;
    }
    if (Number.isNaN(e.y)) delete e.y;
    if (Number.isNaN(e.z)) e.z = DEFAULT_Z[type] ?? -10;
    if (e.count > 1) {
      e.xr = range(o.xr, -120, 120, [e.x - 10, e.x + 10]); e.zr = range(o.zr, -170, 6, [e.z - 6, e.z + 6]);
      if (Array.isArray(o.yr)) e.yr = range(o.yr, -2, 120, [0, 0]);
      e.sr = range(o.sr, 0.2, 30, [e.s * 0.8, e.s * 1.2]); e.seed = Math.round(num(o.seed, 0, 99999, out.objects.length * 37 + 5));
      e.count = Math.min(e.count, budget);
    }
    budget -= e.count;
    // keep the middle of the frame clear so characters are never hidden behind scenery
    const flat = type === 'block' && e.size[1] < 0.2;
    if (!sky_ && !flat && e.count === 1 && Math.abs(e.x) < 2.8 && e.z > -1.4) e.z = -1.8;
    if (!sky_ && !flat && e.count > 1) e.zr = [Math.min(e.zr[0], -1.8), Math.min(e.zr[1], -1.8)];
    out.objects.push(e);
  }
  return out;
}

/** Stable text key for a scenery (used to share one "place" between scenes). */
export const sceneryKey = (s) => (s ? JSON.stringify(s) : '');

// ---- scatter expansion shared by the 2D and 3D renderers ----
function rngSeed(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ROW_TYPES = new Set(['fence', 'lamp', 'column', 'flag']); // spaced evenly along x instead of scattered
const lerp = (a, b, t) => a + (b - a) * t;

/** Flatten scatter groups into single instances, sorted far to near. y is undefined when not set (renderers pick a default). */
export function expandScenery(sc) {
  const out = [];
  sc.objects.forEach((o, idx) => {
    const base = { type: o.type, c: o.color, c2: o.color2, text: o.text, shape: o.shape, size: o.size, glow: o.glow, grow: o.grow, seed: o.seed ?? (idx * 13 + 3) };
    if (o.count > 1 && o.xr) {
      const rr = rngSeed((o.seed || 1) + idx * 101), row = ROW_TYPES.has(o.type);
      for (let i = 0; i < o.count; i++) {
        let x, z;
        if (row) { x = lerp(o.xr[0], o.xr[1], i / (o.count - 1)); z = (o.zr[0] + o.zr[1]) / 2; }
        else { x = lerp(o.xr[0], o.xr[1], rr()); z = lerp(o.zr[0], o.zr[1], rr()); }
        const s = o.sr ? lerp(o.sr[0], o.sr[1], rr()) : o.s;
        const y = o.yr ? lerp(o.yr[0], o.yr[1], rr()) : o.y;
        out.push({ ...base, x, y, z, s, ry: row ? o.ry : rr() * 6.283 });
      }
    } else out.push({ ...base, x: o.x, y: o.y, z: o.z, s: o.s, ry: o.ry });
  });
  return out.sort((a, b) => a.z - b.z);
}
