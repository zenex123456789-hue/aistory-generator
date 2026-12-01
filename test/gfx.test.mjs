// Unit test for the on-screen graphics validator (pure Node, no browser).  Run: node test/gfx.test.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { sanitizeScript } from '../public/js/ai.js';
import { cleanGraphic, cleanSceneGraphics, resolveGraphic, primaryOf, cleanBanner, cleanEmphasis, emphasisIndex, typeName, GFX_LIMITS } from '../public/js/gfx-schema.js';
import { specOf, cleanParam } from '../public/js/fx-schema.js';

const schema = JSON.parse(readFileSync(new URL('../public/data/graphics.json', import.meta.url), 'utf8'));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// --- the shipped data is self-consistent
ok(Object.keys(schema.types).length >= 12, 'at least 12 graphic types');
for (const [name, T] of Object.entries(schema.types)) {
  ok(typeof T.desc === 'string' && T.desc.length > 20, `${name}: has a description for the AI`);
  ok(T.params && typeof T.params === 'object', `${name}: has params`);
  if (T.primary) ok(Object.prototype.hasOwnProperty.call(T.params, T.primary), `${name}: primary ${T.primary} is one of its params`);
  for (const [k, def] of Object.entries(T.params)) ok(specOf(def), `${name}.${k}: spec is understood`);
}
for (const k of Object.keys(schema.common)) ok(specOf(schema.common[k]), `common.${k}: spec is understood`);

// --- list specs
ok(specOf('nums:4').t === 'na' && specOf('strs:4:12').t === 'sa' && specOf('cols:3').t === 'ca', 'list specs are recognised');
ok(JSON.stringify(cleanParam([1, '2', NaN, 'x', 4], specOf('nums:3'))) === '[1,2]', 'numbers: junk dropped, cut to the limit');
ok(JSON.stringify(cleanParam(['abcdefghijkl', 7, null], specOf('strs:3:5'))) === '["abcde","7",""]', 'strings: cut to length, positions kept');
ok(JSON.stringify(cleanParam(['#FF0000', 'red', '#00ff00'], specOf('cols:3'))) === '["#ff0000","","#00ff00"]', 'colours: invalid ones become empty, positions kept');
ok(cleanParam('x', specOf('nums:3')) === undefined, 'a list setting needs a list');

// --- a normal element
const c1 = cleanGraphic({ type: 'counter', label: 'ROOF FALLS IN', from: 5, to: 0, decimals: 1, unit: 's', alert: 3 }, schema);
ok(c1 && c1.type === 'counter' && c1.from === 5 && c1.to === 0 && c1.unit === 's' && c1.alert === 3 && c1.decimals === 1, 'counter keeps its settings');
const r1 = resolveGraphic(c1, schema);
ok(r1.p.start === 0 && r1.p.end === 1 && r1.p.anim === 'pop' && r1.p.style === 'pill' && r1.p.size === 1, 'defaults fill the rest');

// --- numbers clamp, junk is dropped, names are forgiving
const c2 = cleanGraphic({ type: 'COUNTER', label: 'x'.repeat(200), from: '7', to: 1e99, decimals: 9, size: 50, start: -3, end: 7, evil: 'x', style: 'nope' }, schema);
ok(c2.label.length === 28 && c2.from === 7 && c2.to === 1e9 && c2.decimals === 3 && c2.size === 3 && c2.start === 0 && c2.end === 1 && !('evil' in c2) && !('style' in c2), 'counter: clamps numbers, cuts text, drops unknown / invalid settings');
ok(typeName('Countdown', schema) === 'counter' && typeName('progress-bar', schema) === 'meter' && typeName('bar chart', schema) === 'chart' && typeName('Choose One', schema) === 'choices', 'common alternative names are understood');
ok(typeName('exec', schema) === '' && typeName('', schema) === '' && typeName(5, schema) === '' && typeName('__proto__', schema) === '' && typeName('constructor', schema) === '', 'unknown names are rejected');
ok(cleanGraphic(null, schema) === null && cleanGraphic('title', schema) === null && cleanGraphic([], schema) === null && cleanGraphic({}, schema) === null && cleanGraphic({ type: 'virus' }, schema) === null, 'junk is rejected');
const al = cleanGraphic({ type: 'timer', label: 'GO', colour: '#FF0000', fromValue: 9, toValue: 3 }, schema);
ok(al.type === 'counter' && al.color === '#ff0000' && al.from === 9 && al.to === 3, 'setting aliases (colour, fromValue, toValue) work');
const reversed = resolveGraphic(cleanGraphic({ type: 'title', text: 'HI', start: 0.8, end: 0.2 }, schema), schema);
ok(reversed.p.end > reversed.p.start, 'an end before the start is repaired');

// --- empty elements are dropped
ok(cleanGraphic({ type: 'title' }, schema) === null && cleanGraphic({ type: 'title', text: '   ' }, schema) === null, 'a title with no words is dropped');
ok(cleanGraphic({ type: 'choices', title: 'PICK', items: ['', ''] }, schema) === null, 'choices with no items are dropped');
ok(cleanGraphic({ type: 'chart', title: 'x', values: ['a', 'b'] }, schema) === null, 'a chart with no numbers is dropped');
ok(cleanGraphic({ type: 'list', title: 'x', items: [] }, schema) === null, 'a list with no lines is dropped');
ok(cleanGraphic({ type: 'sticker', icon: '💀' }, schema).icon === '💀', 'a sticker keeps its emoji');
ok(cleanGraphic({ type: 'gauge', label: 'POWER' }, schema) !== null && cleanGraphic({ type: 'clock' }, schema) !== null && cleanGraphic({ type: 'arrow' }, schema) !== null, 'elements that need no text are kept');

// --- lists
const ch = cleanGraphic({ type: 'choices', title: 'CHOOSE ONE', items: ['Time stop', 'Flight', 'Invisible', 'Strength', 'sixth'], icons: ['⏱', '🪽'], colors: ['#ff0000', 'blue'], pick: 2 }, schema);
ok(ch.items.length === 4 && ch.icons.length === 2 && ch.colors[1] === '' && ch.pick === 2, 'choices: at most 4 tiles, bad colours blanked');
const chart = cleanGraphic({ type: 'chart', style: 'line', values: [1, '3', 'x', 5, 6, 7, 8, 9, 10, 11], labels: ['a', 'b'] }, schema);
ok(chart.values.length === 7 && chart.values[1] === 3 && chart.values.every(Number.isFinite), 'chart: the first 8 entries are read, junk among them is dropped');

// --- scene lists
const many = Array.from({ length: 30 }, (_, i) => ({ type: 'sticker', icon: '⭐' }));
ok(cleanSceneGraphics(many, schema).length === GFX_LIMITS.perScene, `a scene has at most ${GFX_LIMITS.perScene} graphics`);
ok(cleanSceneGraphics({ type: 'title', text: 'ONE' }, schema).length === 1, 'a single object is accepted instead of a list');
ok(cleanSceneGraphics(undefined, schema).length === 0 && cleanSceneGraphics('lol', schema).length === 0 && cleanSceneGraphics([null, 5, 'x'], schema).length === 0, 'junk gives an empty list');
ok(primaryOf({ type: 'counter' }, schema) === 'label' && primaryOf({ type: 'arrow' }, schema) === null && primaryOf({ type: 'sticker' }, schema) === 'icon', 'primaryOf names the main text setting');

// --- banner and emphasis
ok(cleanBanner('What If You Could Stop Time?').text === 'What If You Could Stop Time?', 'banner: a plain string works');
const b = cleanBanner({ text: 'x'.repeat(200), sub: 'PART 3 OF A VERY LONG SERIES NAME', junk: 1 });
ok(b.text.length === 70 && b.sub.length === 24 && !('junk' in b), 'banner: cut to size, unknown keys dropped');
ok(cleanBanner(null) === null && cleanBanner({}) === null && cleanBanner(5) === null && cleanBanner('   ') === null && cleanBanner([]) === null, 'banner: junk gives none');
ok(JSON.stringify(cleanEmphasis('Danger, DEATH; time')) === '["danger","death","time"]', 'emphasis: a comma list works');
ok(cleanEmphasis(['A', 'a', '!!', 'b'.repeat(40), 5, null]).length === 2 && cleanEmphasis(7).length === 0, 'emphasis: duplicates and junk dropped');
ok(cleanEmphasis(Array.from({ length: 30 }, (_, i) => 'w' + i)).length === 8, 'emphasis: at most 8 words');
ok(emphasisIndex('Danger!', ['danger', 'time']) === 0 && emphasisIndex('TIME,', ['danger', 'time']) === 1 && emphasisIndex('hello', ['danger']) === -1 && emphasisIndex('x', []) === -1, 'emphasis: punctuation and case are ignored, colours alternate');

// --- whole-script sanitising
{
  const lib = JSON.parse(readFileSync(new URL('../public/data/library.json', import.meta.url), 'utf8')); lib.graphics = schema;
  ok(lib.shots.includes('extreme') && lib.shots.includes('drone'), 'library has the extreme and drone shots');
  const raw = {
    title: 'T', banner: { text: 'What If You Could Stop Time?', sub: 'Part 1' },
    cast: [{ id: 'a', name: 'Mia' }],
    scenes: [
      { text: 'Three seconds left.', shot: 'extreme', chars: [{ id: 'a' }], emphasis: ['seconds', 'LEFT'], graphics: [{ type: 'counter', label: 'TIME', from: 3, to: 0, alert: 2 }, { type: 'bogus' }, { type: 'title', text: 'GO', style: 'stamp' }] },
      { text: 'Plain scene.', shot: 'drone', chars: [{ id: 'a' }] },
      { text: 'Junk.', graphics: 'rm -rf', emphasis: { a: 1 }, chars: [{ id: 'a' }] },
    ],
  };
  const out = sanitizeScript(JSON.parse(JSON.stringify(raw)), lib), sc = out.scenes;
  ok(out.banner && out.banner.text === 'What If You Could Stop Time?' && out.banner.sub === 'Part 1', 'script: banner kept');
  ok(sc[0].shot === 'extreme' && sc[1].shot === 'drone', 'script: new shots accepted');
  ok(sc[0].graphics.length === 2 && sc[0].graphics[0].type === 'counter' && sc[0].graphics[1].style === 'stamp', 'script: valid graphics kept, bogus one dropped');
  ok(JSON.stringify(sc[0].emphasis) === '["seconds","left"]', 'script: emphasis kept');
  ok(!('graphics' in sc[1]) && !('emphasis' in sc[1]) && !('graphics' in sc[2]) && !('emphasis' in sc[2]), 'script: scenes without valid graphics stay clean');
  const noSchema = sanitizeScript(JSON.parse(JSON.stringify(raw)), { ...lib, graphics: null });
  ok(noSchema.scenes.every(x => !('graphics' in x)), 'script: if the graphics file could not be loaded, graphics are simply left out');
  const again = sanitizeScript(JSON.parse(JSON.stringify(out)), lib);
  ok(JSON.stringify(again.scenes.map(x => x.graphics)) === JSON.stringify(sc.map(x => x.graphics)) && JSON.stringify(again.banner) === JSON.stringify(out.banner) && JSON.stringify(again.scenes.map(x => x.emphasis)) === JSON.stringify(sc.map(x => x.emphasis)), 'script: sanitising twice changes nothing (revise round-trips safely)');
  const plain = sanitizeScript({ title: 'x', cast: [{ id: 'a' }], scenes: [{ text: 'hi', chars: [{ id: 'a' }] }] }, lib);
  ok(!('banner' in plain), 'script: no banner unless asked for');
}

// hologram: ghost copy of an object
{
  const hg = cleanGraphic({ type: 'ghost', shape: 'rocket', tag: 'LAUNCH PLAN IN THE FUTURE OK', style: 'glitch', color: '#FF00AA', x: 3, evil: 1 }, schema);
  ok(hg && hg.type === 'hologram' && hg.shape === 'rocket' && hg.style === 'glitch' && hg.color === '#ff00aa' && hg.tag.length === 24 && hg.x === 1 && !('evil' in hg), 'hologram: alias "ghost" works, settings kept and clamped');
  const bad = resolveGraphic(cleanGraphic({ type: 'hologram', shape: 'dragon', style: 'rainbow' }, schema), schema);
  ok(bad.p.shape === 'figure' && bad.p.style === 'scan' && bad.p.color === '#5ee7ff' && bad.p.tag === '', 'hologram: unknown shape / style fall back to defaults');
  ok(typeName('Blueprint', schema) === 'hologram' && typeName('projection', schema) === 'hologram', 'hologram: alternative names are understood');
}

console.log(`gfx.test: ${n} checks passed`);
