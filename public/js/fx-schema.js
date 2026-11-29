// Visual effects, part 1: validation and expansion.  Pure data in, pure data out (no DOM), so it is unit-tested in Node.
//
// The AI never runs code.  It writes plain JSON built from the building blocks listed in /data/effects.json:
//   scene.fx = [ "shockwave",                                   <- a ready-made preset (or one of the script's own effects)
//                { "preset": "aura", "color": "#ff3030" },      <- a preset with a few changes
//                { "name": "my-power", "layers": [ {type:"rings", ...}, {type:"shake", ...} ] },   <- invented on the spot
//                { "type": "bloom", "amount": 0.8 } ]           <- a single layer
//   script.effects = { "my-power": { "layers": [ ... ] } }       <- invented once, reused by name in many scenes
// Everything below clamps every number, drops anything it does not know and caps the amount of work per scene.

export const FX_LIMITS = { perScene: 5, layersPerEffect: 10, projectEffects: 8, postLayers: 8, overLayers: 22 };

const HEX = /^#[0-9a-fA-F]{6}$/;
const ALIAS = { intensity: 'i', strength: 'i', from: 'start', to: 'end', colour: 'color', colour2: 'color2', direction: 'dir', angle: 'dir' };
const OVERRIDE_KEYS = ['i', 'start', 'end', 'x', 'y', 'color', 'color2', 'seed', 'dir', 'ramp', 'fade'];

/** Turn the compact spec from effects.json into {t:'n'|'e'|'c'|'s', ...}. */
export function specOf(def) {
  if (Array.isArray(def)) return typeof def[0] === 'number' ? { t: 'n', lo: def[0], hi: def[1], d: def[2] } : { t: 'e', opts: def, d: def[0] };
  if (typeof def === 'string') {
    if (def.startsWith('str:')) return { t: 's', max: Number(def.slice(4)) || 30, d: '' };
    if (def.startsWith('nums:')) return { t: 'na', max: Number(def.slice(5)) || 8, d: [] };                 // a list of up to N numbers
    if (def.startsWith('strs:')) { const [, n, l] = def.split(':'); return { t: 'sa', max: Number(n) || 4, len: Number(l) || 24, d: [] }; }   // up to N short texts
    if (def.startsWith('cols:')) return { t: 'ca', max: Number(def.slice(5)) || 4, d: [] };                // up to N colours
    return { t: 'c', d: def };
  }
  return null;
}

/** Validate one value against a spec; undefined means "not usable, fall back to the default". */
export function cleanParam(v, spec) {
  if (!spec) return undefined;
  if (spec.t === 'n') {
    if (typeof v === 'string' && v.trim() !== '') v = Number(v);
    return typeof v === 'number' && isFinite(v) ? Math.min(spec.hi, Math.max(spec.lo, v)) : undefined;
  }
  if (spec.t === 'e') { const s = typeof v === 'string' ? v.trim().toLowerCase() : v; return spec.opts.includes(s) ? s : undefined; }
  if (spec.t === 'c') return typeof v === 'string' && HEX.test(v.trim()) ? v.trim().toLowerCase() : undefined;
  if (spec.t === 's') return typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, spec.max) : undefined;
  if (spec.t === 'na') return Array.isArray(v) ? v.slice(0, spec.max).map(x => (typeof x === 'string' && x.trim() !== '' ? Number(x) : x)).filter(x => typeof x === 'number' && isFinite(x)).map(x => Math.min(1e9, Math.max(-1e9, x))) : undefined;
  if (spec.t === 'sa') return Array.isArray(v) ? v.slice(0, spec.max).map(x => (typeof x === 'string' || typeof x === 'number' ? String(x).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, spec.len) : '')) : undefined;
  if (spec.t === 'ca') return Array.isArray(v) ? v.slice(0, spec.max).map(x => (typeof x === 'string' && HEX.test(x.trim()) ? x.trim().toLowerCase() : '')) : undefined;
  return undefined;
}

const paramSpec = (schema, type, key) => {
  const T = schema.types[type];
  const def = T && Object.prototype.hasOwnProperty.call(T.params, key) ? T.params[key] : Object.prototype.hasOwnProperty.call(schema.common, key) ? schema.common[key] : undefined;
  return specOf(def);
};
const knownKeys = (schema, type) => [...Object.keys(schema.types[type].params), ...Object.keys(schema.common)];

function unalias(raw) {
  const o = { ...raw };
  for (const [a, k] of Object.entries(ALIAS)) if (o[a] !== undefined && o[k] === undefined) o[k] = o[a];
  return o;
}

/** One building block: {type, ...only the parameters that were valid}.  null if the type is unknown. */
export function cleanLayer(raw, schema) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  raw = unalias(raw);
  const type = typeof raw.type === 'string' ? raw.type.trim().toLowerCase() : '';
  if (!Object.prototype.hasOwnProperty.call(schema.types, type)) return null;
  const out = { type };
  for (const k of knownKeys(schema, type)) {
    if (raw[k] === undefined) continue;
    const v = cleanParam(raw[k], paramSpec(schema, type, k));
    if (v !== undefined) out[k] = v;
  }
  return out;
}

const nameKey = (s) => (typeof s === 'string' ? s.trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/[^a-z0-9-]/g, '').slice(0, 24) : '');

/** Settings that can accompany a preset / custom effect and change all its layers at once. */
function cleanOverrides(raw, schema) {
  raw = unalias(raw);
  const out = {};
  for (const k of OVERRIDE_KEYS) {
    if (raw[k] === undefined) continue;
    const spec = k === 'dir' ? specOf([0, 360, 180]) : specOf(schema.common[k]);
    const v = cleanParam(raw[k], spec);
    if (v !== undefined) out[k] = v;
  }
  return out;
}

/** Project-level "effects": { name: {layers:[...]} } invented by the AI once and reused by name. */
export function cleanProjectEffects(raw, schema) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw).slice(0, FX_LIMITS.projectEffects * 2)) {
    const name = nameKey(k); if (!name || Object.keys(out).length >= FX_LIMITS.projectEffects) continue;
    const list = Array.isArray(v) ? v : v && Array.isArray(v.layers) ? v.layers : v && v.type ? [v] : [];
    const layers = list.slice(0, FX_LIMITS.layersPerEffect).map(l => cleanLayer(l, schema)).filter(Boolean);
    if (!layers.length) continue;
    const e = { layers };
    const desc = v && typeof v.desc === 'string' ? v.desc.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 80) : '';
    if (desc) e.desc = desc;
    out[name] = e;
  }
  return out;
}

/** Is `name` something a scene may refer to?  The script's own effects win over presets of the same name. */
function resolveName(raw, schema, effects) {
  const n = nameKey(raw); if (!n) return '';
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  if (has(effects, n) || has(schema.presets, n)) return n;
  return '';
}

/** One entry of scene.fx -> string | {preset,...changes} | {name?, layers, ...changes}; null if useless. */
export function cleanEffectItem(raw, schema, effects = {}) {
  if (typeof raw === 'string') return resolveName(raw, schema, effects) || null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const ov = cleanOverrides(raw, schema);
  if (typeof raw.preset === 'string' || typeof raw.effect === 'string' || typeof raw.use === 'string') {
    const name = resolveName(raw.preset || raw.effect || raw.use, schema, effects);
    if (!name) return null;
    return Object.keys(ov).length ? { preset: name, ...ov } : name;
  }
  if (Array.isArray(raw.layers)) {
    const layers = raw.layers.slice(0, FX_LIMITS.layersPerEffect).map(l => cleanLayer(l, schema)).filter(Boolean);
    if (!layers.length) return null;
    const out = { layers, ...ov };
    const name = typeof raw.name === 'string' ? raw.name.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 24) : '';
    if (name) out.name = name;
    return out;
  }
  if (raw.type) { const l = cleanLayer(raw, schema); return l ? { layers: [l] } : null; }
  return null;
}

/** scene.fx as the AI wrote it (a string, an object or a list) -> a clean list of at most 5. */
export function cleanSceneFx(raw, schema, effects = {}) {
  if (raw === undefined || raw === null || raw === 'none' || raw === '') return [];
  const list = Array.isArray(raw) ? raw : [raw];
  const out = [];
  for (const r of list.slice(0, FX_LIMITS.perScene * 2)) {
    const e = cleanEffectItem(r, schema, effects);
    if (e) out.push(e);
    if (out.length >= FX_LIMITS.perScene) break;
  }
  return out;
}

/** A short label for the editor chip. */
export function effectLabel(item) {
  if (typeof item === 'string') return item;
  if (item.preset) return item.preset;
  if (item.name) return item.name;
  return item.layers.length === 1 ? item.layers[0].type : item.layers.map(l => l.type)[0] + ' +' + (item.layers.length - 1);
}

/** Every layer with ALL its parameters filled in (defaults applied, numbers clamped), ready to draw. */
export function resolveLayer(layer, schema) {
  const T = schema.types[layer.type];
  const p = {};
  for (const k of knownKeys(schema, layer.type)) {
    const spec = paramSpec(schema, layer.type, k);
    const v = cleanParam(layer[k], spec);
    p[k] = v !== undefined ? v : spec.d;
  }
  if (p.end <= p.start) p.end = Math.min(1, p.start + 0.02);
  return { type: layer.type, post: T.kind === 'post', p };
}

function withChanges(layer, item, schema) {
  const l = { ...layer };
  const T = schema.types[l.type];
  if (item.start !== undefined || item.end !== undefined) {
    const s0 = item.start !== undefined ? item.start : 0, e0 = item.end !== undefined ? item.end : 1, span = Math.max(0.02, e0 - s0);
    const ls = l.start !== undefined ? l.start : 0, le = l.end !== undefined ? l.end : 1;
    l.start = s0 + ls * span; l.end = s0 + le * span;
  }
  if (item.i !== undefined) l.i = (l.i !== undefined ? l.i : 1) * item.i;
  for (const k of ['x', 'y', 'color', 'color2', 'seed', 'ramp', 'fade']) if (item[k] !== undefined) l[k] = item[k];
  if (item.dir !== undefined && T && Object.prototype.hasOwnProperty.call(T.params, 'dir')) l.dir = item.dir;
  return l;
}

/** scene.fx -> flat list of resolved layers: picture-changing ones first, then the ones drawn on top. */
export function expandSceneFx(fx, schema, effects = {}) {
  if (!Array.isArray(fx)) return [];
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const all = [];
  for (const item of fx.slice(0, FX_LIMITS.perScene)) {
    const it = typeof item === 'string' ? { preset: item } : item;
    if (!it || typeof it !== 'object') continue;
    let layers = it.layers;
    if (it.preset) {
      const src = has(effects, it.preset) ? effects[it.preset] : has(schema.presets, it.preset) ? schema.presets[it.preset] : null;
      layers = src ? src.layers : null;
    }
    if (!Array.isArray(layers)) continue;
    for (const l of layers.slice(0, FX_LIMITS.layersPerEffect)) {
      const c = cleanLayer(l, schema);
      if (c) all.push(resolveLayer(withChanges(c, it, schema), schema));
    }
  }
  const post = all.filter(l => l.post).slice(0, FX_LIMITS.postLayers), over = all.filter(l => !l.post).slice(0, FX_LIMITS.overLayers);
  return [...post, ...over];
}

/** The sound a scene gets when the AI chose effects but no sound: taken from the first preset that has one. */
export function suggestedSfx(fx, schema) {
  for (const item of fx || []) {
    const name = typeof item === 'string' ? item : item && item.preset;
    const p = name && Object.prototype.hasOwnProperty.call(schema.presets, name) ? schema.presets[name] : null;
    if (p && p.sfx && p.sfx !== 'none') return p.sfx;
  }
  return 'none';
}
