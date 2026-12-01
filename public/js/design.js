// AI-authored looks: validation for custom character designs and custom scenery.
// The AI only ever returns JSON data. It is clamped and checked here before any renderer sees it,
// so a strange or oversized answer can never crash the app or draw something huge.

import { LIFE_KINDS, profileOf, FLOATERS, SKYLIFE } from './life.js';
import { FLOOR_KINDS, FLOOR_DEFAULTS } from './floors.js';
import { CROWD_LEVELS, crowdEntries } from './crowd.js';
import { proportions, FEATURE_IDS, sizeFeatures } from './sizes.js';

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
  groundKinds: ['plain', 'checker', 'none', ...FLOOR_KINDS], lights: ['day', 'sunset', 'night'],
  sceneryTypes: ['tree', 'pine', 'palm', 'bush', 'rock', 'mountain', 'cloud', 'house', 'building', 'tower', 'castle', 'tent', 'fence', 'lamp', 'crate', 'column', 'arch', 'flag', 'car', 'boat', 'crystal', 'sign', 'moon', 'sun', 'star', 'blackhole', 'planet', 'nebula', 'block',
    'grass', 'flowers', 'cactus', 'mushroom', 'log', 'pond', 'water', 'snowman', 'igloo', 'windmill', 'barn', 'volcano', 'pyramid',
    'birds', 'butterfly', 'firefly', 'leaf', 'snow', 'bubble', 'ember', 'smoke', 'plane', 'balloon', 'ufo', 'rainbow', 'aurora',
    'bench', 'table', 'chair', 'sofa', 'bed', 'desk', 'tv', 'bookshelf', 'window', 'door', 'plant', 'trafficlight', 'lighthouse', 'bridge', 'stall', 'billboard', 'neon', 'fountain', 'statue', 'ferris', 'hoop', 'goal', 'stage', 'spotlight', 'banner', 'campfire', 'torch', 'lantern', 'vending',
    'bus', 'train', 'bike', 'rocket', 'helicopter', 'person', 'dog', 'cow', 'build',
    'stander', 'sitter', 'chatters', 'jogger', 'kid', 'huddle',
    'mailbox', 'hydrant', 'trashcan', 'cone', 'barrier', 'busstop', 'phonebooth', 'fridge', 'stove', 'sink', 'bathtub', 'rug', 'floorlamp', 'wallclock', 'painting', 'piano', 'fireplace', 'counter', 'wardrobe', 'whiteboard', 'lockers', 'umbrella', 'sandcastle', 'swing', 'slide', 'haystack', 'well', 'scarecrow', 'pool', 'chest', 'portal', 'robot', 'hologram', 'server', 'icecream', 'signpost', 'arcade'],
};
const SKY_TYPES = new Set(['cloud', 'moon', 'sun', 'star', 'blackhole', 'planet', 'nebula', ...SKYLIFE]);
const COSMIC = new Set(['blackhole', 'planet', 'nebula']);
export const DEFAULT_Z = { cloud: -60, moon: -110, sun: -110, star: -130, mountain: -90, blackhole: -110, planet: -100, nebula: -125, birds: -40, plane: -80, balloon: -45, ufo: -45, rainbow: -115, aurora: -120, helicopter: -40, volcano: -70, pyramid: -60, ferris: -40, lighthouse: -40, windmill: -25 };
export const DEFAULT_S = { mountain: 4, cloud: 3, star: 1.5, sun: 1.5, moon: 1.5, blackhole: 2, planet: 4, nebula: 2, birds: 1.5, plane: 1.4, balloon: 1.2, ufo: 1.2, rainbow: 2, aurora: 1.5, butterfly: 0.9, firefly: 1, leaf: 1, snow: 1, bubble: 1, ember: 1, smoke: 1 };
export const DEFAULT_Y = { cloud: 22, moon: 38, sun: 34, star: 50, blackhole: 12, planet: 0, nebula: 22, birds: 14, plane: 20, balloon: 9, ufo: 11, aurora: 22, helicopter: 8, butterfly: 1.4, firefly: 1.5, leaf: 0.2, snow: 0.2, bubble: 0.3, ember: 0.5, smoke: 2.6, window: 2.2, wallclock: 2.6, painting: 2.3, door: 0, lantern: 4, banner: 0, neon: 2.5, billboard: 0 };
const ANCHOR_ALIAS = { back: 'torso', chest: 'torso', body: 'torso', tail: 'hips', hip: 'hips', hand: 'handR', handr: 'handR', handl: 'handL', 'hand-l': 'handL', 'hand-r': 'handR', hat: 'head' };

/**
 * Custom character appearance (all fields optional). Returns null when nothing was designed.
 * sizeId (optional): the character's size name (sizes.js). Its proportions are the starting point; numbers in `raw` win.
 * `features` (horns, fangs, a tail...) are kept as names; ai.js / applyFeatures (sizes.js) turn them into parts coloured for the character.
 */
export function sanitizeDesign(raw, lib, sizeId) {
  if (!raw || typeof raw !== 'object') raw = sizeId && sizeId !== 'adult' ? {} : null;
  if (!raw) return null;
  const D = (lib && lib.design) || DESIGN_DEFAULTS;
  const parts = [];
  for (const p of (Array.isArray(raw.parts) ? raw.parts : []).slice(0, 22)) {
    if (!p || typeof p !== 'object' || typeof p.gen === 'string') continue;       // pieces made from "features" are rebuilt, never kept
    if (parts.length >= 14) break;
    const on = pick(ANCHOR_ALIAS[String(p.on).toLowerCase()] || p.on, D.partAnchors, null);
    if (!on) continue;
    parts.push({
      on, shape: pick(p.shape, D.partShapes, 'box'),
      size: vec(p.size, 3, 0.02, 2.2, [0.2, 0.2, 0.2]), pos: vec(p.pos, 3, -2, 2, [0, 0, 0]), rot: vec(p.rot, 3, -3.2, 3.2, [0, 0, 0]),
      color: col(p.color, '#cccccc'), glow: p.glow === true,
    });
  }
  const feats = Array.isArray(raw.features) ? [...new Set(raw.features.map((f) => String(f).trim().toLowerCase()).filter((f) => FEATURE_IDS.includes(f)))].slice(0, 8) : sizeFeatures(sizeId);
  const d = {
    ...proportions(raw, sizeId),
    outfit: pick(raw.outfit, D.outfits, 'tee'), bottoms: pick(raw.bottoms, D.bottoms, 'pants'),
    accent: col(raw.accent, '#ffd23f'), shoes: col(raw.shoes, null), parts, ...(feats.length || Array.isArray(raw.features) ? { features: feats } : {}), ...(raw.freckles === true ? { freckles: true } : {}),
  };
  const plain = d.height === 1 && d.build === 1 && d.headSize === 1 && d.legs === 1 && d.arms === 1 && d.eyes === 1 && d.outfit === 'tee' && d.bottoms === 'pants' && !d.shoes && !parts.length && !feats.length && !d.freckles;
  return plain ? null : d;
}

/** A prop in a scene: a known name, or an AI-built { name, parts } (up to 10 simple shapes held in the hand). Returns null when unusable. */
export function sanitizeProp(raw, lib) {
  const known = (lib && lib.props) || [];
  if (typeof raw === 'string') { const n = raw.trim().toLowerCase(); return known.includes(n) ? n : null; }
  if (!raw || typeof raw !== 'object') return null;
  const D = (lib && lib.design) || DESIGN_DEFAULTS;
  const parts = [];
  for (const q of (Array.isArray(raw.parts) ? raw.parts : []).slice(0, 10)) {
    if (!q || typeof q !== 'object') continue;
    parts.push({
      on: 'handR', shape: pick(q.shape, D.partShapes, 'box'),
      size: vec(q.size, 3, 0.02, 1.6, [0.15, 0.15, 0.15]), pos: vec(q.pos, 3, -1.6, 1.8, [0, 0.2, 0.3]), rot: vec(q.rot, 3, -3.2, 3.2, [0, 0, 0]),
      color: col(q.color, '#cccccc'), glow: q.glow === true,
    });
  }
  if (!parts.length) { const n = typeof raw.name === 'string' ? raw.name.trim().toLowerCase() : ''; return known.includes(n) ? n : null; }
  return { name: txt(raw.name, 24) || 'custom', parts };
}

// the ground: a plain colour, a checker board, open space, or one of the real floors (see floors.js)
function groundOf(g, D) {
  const kind = pick(g.kind, D.groundKinds, 'plain'), fd = FLOOR_DEFAULTS[kind];
  const ground = { color: col(g.color, fd ? fd[0] : '#7ec850'), color2: col(g.color2, fd ? fd[1] : null), kind };
  const verge = col(g.verge, null); if (verge && fd) ground.verge = verge;   // the earth around a road, court, deck or room-less floor
  return ground;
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
    ground: groundOf(g, D),
    room: raw.room ? { wall: col(raw.room && raw.room.wall, '#e9dcc4') } : null,
    crowd: pick(typeof raw.crowd === 'string' ? raw.crowd.trim().toLowerCase() : raw.crowd && raw.crowd.density, CROWD_LEVELS, null),   // how many background people (null = chosen from the place)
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
    if (type === 'sign' || type === 'billboard') e.text = txt(o.text, 16) || 'HELLO';
    if (type === 'neon') e.text = txt(o.text, 12) || 'OPEN';
    // ambient life: how the object moves by itself ("auto" = what suits its type; "none" = frozen)
    if (typeof o.life === 'string' && LIFE_KINDS.includes(o.life.toLowerCase()) && o.life.toLowerCase() !== 'auto') e.life = o.life.toLowerCase();
    if (o.speed !== undefined) { const v = num(o.speed, 0.1, 6, 1); if (v !== 1) e.speed = v; }
    if (o.span !== undefined) e.span = num(o.span, 2, 240, 60);
    if (o.dir !== undefined) e.dir = Number(o.dir) < 0 ? -1 : 1;
    if (o.axis === 'z' || o.axis === 'x') { if (o.axis === 'z') e.axis = 'z'; }   // walk towards / away from the camera instead of across
    if (type === 'build') {
      e.parts = [];
      for (const p of (Array.isArray(o.parts) ? o.parts : []).slice(0, 24)) {
        if (!p || typeof p !== 'object') continue;
        const size = vec(p.size, 3, 0.03, 40, [1, 1, 1]);
        e.parts.push({ shape: pick(p.shape, D.partShapes, 'box'), size, pos: vec(p.pos, 3, -60, 60, [0, size[1] / 2, 0]), rot: vec(p.rot, 3, -3.2, 3.2, [0, 0, 0]), color: col(p.color, '#c9c9d4'), glow: p.glow === true });
      }
      if (!e.parts.length) continue;               // nothing to draw
    }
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
    const flat = (type === 'block' && e.size[1] < 0.2) || FLOATERS.has(type) || type === 'water' || type === 'pond' || type === 'grass' || type === 'flowers' || type === 'pool' || type === 'rug';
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
const FIXED_YAW = new Set(['birds', 'butterfly']);
export function expandScenery(sc) {
  const out = [];
  sc.objects.concat(crowdEntries(sc)).forEach((o, idx) => {
    const base = { type: o.type, c: o.color, c2: o.color2, text: o.text, shape: o.shape, size: o.size, glow: o.glow, grow: o.grow, seed: o.seed ?? (idx * 13 + 3), parts: o.parts, speed: o.speed, span: o.span, dir: o.dir, axis: o.axis, prof: profileOf(o.type, o.life) };
    // a separate random stream gives every instance its own phase (so a row of trees does not sway in step) without moving anything
    const rp = rngSeed((o.seed || 7) * 3 + idx * 57 + 11);
    if (o.count > 1 && o.xr) {
      const rr = rngSeed((o.seed || 1) + idx * 101), row = ROW_TYPES.has(o.type);
      for (let i = 0; i < o.count; i++) {
        const ph = rp() * 6.283185, v = rp();
        base.ph = ph; base.v = v; base.p01 = undefined; if (o.dir === undefined) base.dir = i % 2 ? -1 : 1;
        let x, z;
        if (row) { x = lerp(o.xr[0], o.xr[1], i / (o.count - 1)); z = (o.zr[0] + o.zr[1]) / 2; }
        else { x = lerp(o.xr[0], o.xr[1], rr()); z = lerp(o.zr[0], o.zr[1], rr()); }
        const s = o.sr ? lerp(o.sr[0], o.sr[1], rr()) : o.s;
        const y = o.yr ? lerp(o.yr[0], o.yr[1], rr()) : o.y;
        const yaw = rr() * 6.283; out.push({ ...base, x, y, z, s, ry: row || FIXED_YAW.has(o.type) ? o.ry : yaw });   // things drawn facing the camera keep their yaw
      }
    } else { const ph = rp() * 6.283185, v = rp(); out.push({ ...base, ph, v, p01: 0.5, x: o.x, y: o.y, z: o.z, s: o.s, ry: o.ry }); }
  });
  return out.sort((a, b) => a.z - b.z);
}
