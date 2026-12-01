// On-screen graphics, part 1: validation (pure, no DOM, unit-tested in Node).
//
// A scene can carry "graphics": a list of small infographic elements the AI describes in plain JSON, e.g.
//   { "type": "counter", "label": "ROOF FALLS IN", "from": 5, "to": 0, "decimals": 1, "unit": "s", "alert": 3 }
//   { "type": "choices", "title": "CHOOSE ONE", "items": ["Time stop", "Flight"], "icons": ["⏱", "🪽"], "pick": 1 }
// The AI never runs code: every element is checked against /data/graphics.json, unknown types and settings are
// dropped, numbers / colours / texts are clamped, and there is a hard cap on how many a scene may have.
import { specOf, cleanParam } from './fx-schema.js';

export const GFX_LIMITS = { perScene: 8 };
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const TYPE_ALIAS = {
  headline: 'title', heading: 'title', caption: 'title', banner: 'title', card: 'title',
  tag: 'label', callout: 'label', pointer: 'label', annotation: 'label',
  timer: 'counter', countdown: 'counter', number: 'counter', stat: 'counter', score: 'counter',
  progress: 'meter', bar: 'meter', progressbar: 'meter', 'progress-bar': 'meter',
  speedometer: 'gauge', dial: 'gauge',
  picker: 'choices', choose: 'choices', 'choose-one': 'choices', choice: 'choices', menu: 'choices',
  path: 'arrow', trajectory: 'arrow',
  viewfinder: 'frame', hud: 'frame',
  graph: 'chart', diagram: 'chart', barchart: 'chart', 'bar-chart': 'chart', 'line-chart': 'chart',
  emoji: 'sticker', icon: 'sticker', symbol: 'sticker',
  checklist: 'list', steps: 'list', ranking: 'list', rules: 'list',
  ghost: 'hologram', projection: 'hologram', blueprint: 'hologram', scan: 'hologram', preview: 'hologram', 'ghost-object': 'hologram',
};
const PARAM_ALIAS = { colour: 'color', colour2: 'color2', fromValue: 'from', toValue: 'to', text2: 'sub', subtitle: 'sub', labels: 'labels' };

const specFor = (schema, type, key) => {
  const T = schema.types[type];
  const def = has(T.params, key) ? T.params[key] : has(schema.common, key) ? schema.common[key] : undefined;
  return specOf(def);
};
const keysOf = (schema, type) => [...Object.keys(schema.types[type].params), ...Object.keys(schema.common)];

/** Which type name does this mean?  '' if none. */
export function typeName(raw, schema) {
  const t = typeof raw === 'string' ? raw.trim().toLowerCase().replace(/[\s_]+/g, '-') : '';
  if (has(schema.types, t)) return t;
  const a = has(TYPE_ALIAS, t) ? TYPE_ALIAS[t] : '';
  return a && has(schema.types, a) ? a : '';
}

/** One element: {type, ...only the valid settings}; null if it is not a known type. */
export function cleanGraphic(raw, schema) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  raw = { ...raw };
  for (const [a, k] of Object.entries(PARAM_ALIAS)) if (a !== k && raw[a] !== undefined && raw[k] === undefined) raw[k] = raw[a];
  const type = typeName(raw.type, schema); if (!type) return null;
  const out = { type };
  for (const k of keysOf(schema, type)) {
    if (raw[k] === undefined) continue;
    const v = cleanParam(raw[k], specFor(schema, type, k));
    if (v !== undefined) out[k] = v;
  }
  // an element with nothing to show is useless: drop it instead of drawing an empty box
  const primary = schema.types[type].primary;
  const needs = type === 'choices' ? (out.items || []).some(Boolean) : type === 'chart' ? (out.values || []).length > 0 : type === 'list' ? (out.items || []).some(Boolean) : ['title', 'label'].includes(type) ? !!(out.text || out.sub) : true;
  if (!needs && primary !== undefined) return null;
  return out;
}

/** scene.graphics as written by the AI (one object or a list) -> a clean list of at most 8. */
export function cleanSceneGraphics(raw, schema) {
  if (!schema || raw === undefined || raw === null) return [];
  const list = Array.isArray(raw) ? raw : [raw];
  const out = [];
  for (const r of list.slice(0, GFX_LIMITS.perScene * 2)) { const g = cleanGraphic(r, schema); if (g) out.push(g); if (out.length >= GFX_LIMITS.perScene) break; }
  return out;
}

/** An element with every setting filled in (defaults applied) and a usable time window. */
export function resolveGraphic(g, schema) {
  const p = {};
  for (const k of keysOf(schema, g.type)) { const spec = specFor(schema, g.type, k), v = cleanParam(g[k], spec); p[k] = v !== undefined ? v : spec.d; }
  if (p.end <= p.start) p.end = Math.min(1, p.start + 0.05);
  return { type: g.type, p };
}

/** The setting an editor shows as the element's main text, or null. */
export function primaryOf(g, schema) {
  const t = schema.types[g.type]; return t && t.primary && has(t.params, t.primary) ? t.primary : null;
}

/** Project-level headline pill that stays on every scene ("What If You Could Stop Time?"), optionally with a small second line ("Part 3"). */
export function cleanBanner(raw) {
  const clean = (s, n) => (typeof s === 'string' || typeof s === 'number' ? String(s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n) : '');
  if (typeof raw === 'string') { const text = clean(raw, 70); return text ? { text } : null; }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const text = clean(raw.text || raw.title, 70), sub = clean(raw.sub || raw.part || raw.subtitle, 24);
  return text ? { text, ...(sub ? { sub } : {}) } : null;
}

/** Words of the narration to colour in the captions (red / yellow, like the videos this app copies the look of). */
export function cleanEmphasis(raw) {
  if (typeof raw === 'string') raw = raw.split(/[,;]+/);
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const w of raw.slice(0, 16)) {
    const t = typeof w === 'string' ? w.toLowerCase().replace(/[^\p{L}\p{N}'’-]/gu, '').slice(0, 24) : '';
    if (t && !out.includes(t)) out.push(t);
    if (out.length >= 8) break;
  }
  return out;
}

/** Colour index for a narration word (0 = first emphasis colour, 1 = second) or -1 for a normal word. */
export function emphasisIndex(word, emphasis) {
  if (!emphasis || !emphasis.length) return -1;
  const t = String(word).toLowerCase().replace(/[^\p{L}\p{N}'’-]/gu, '');
  const i = emphasis.indexOf(t);
  return i < 0 ? -1 : i % 2;
}
