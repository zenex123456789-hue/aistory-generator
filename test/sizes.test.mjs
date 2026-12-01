// Character sizes and creature features: the presets, how numbers and sizes combine, features becoming parts, and the AI sanitizer.
// Run: node test/sizes.test.mjs
import assert from 'node:assert';
import fs from 'node:fs';
import { SIZE_INFO, SIZE_IDS, SIZE_LIMITS, sizeInfo, sizeNumbers, sizeFeatures, proportions, FEATURE_INFO, FEATURE_IDS, featureParts, applyFeatures } from '../public/js/sizes.js';
import { sanitizeDesign } from '../public/js/design.js';
import { sanitizeScript } from '../public/js/ai.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, `${m}: got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`); n++; };
const lib = JSON.parse(fs.readFileSync(new URL('../public/data/library.json', import.meta.url), 'utf8'));
const serverSrc = fs.readFileSync(new URL('../server.js', import.meta.url), 'utf8');

// ---- the presets
eq(SIZE_IDS.length, 13, 'thirteen sizes');
for (const id of ['baby', 'toddler', 'kid', 'teen', 'adult', 'tall', 'brute', 'giant', 'titan', 'tiny', 'goblin', 'troll', 'monster']) ok(SIZE_IDS.includes(id), `has ${id}`);
for (const s of SIZE_INFO) {
  for (const k of Object.keys(SIZE_LIMITS)) ok(s[k] >= SIZE_LIMITS[k][0] && s[k] <= SIZE_LIMITS[k][1], `${s.id}.${k} is inside its limits`);
  ok(typeof s.label === 'string' && s.label && typeof s.hint === 'string' && s.hint, `${s.id} has a label and a hint`);
  for (const f of s.features || []) ok(FEATURE_IDS.includes(f), `${s.id} feature ${f} exists`);
}
eq(sizeNumbers('adult'), { height: 1, build: 1, headSize: 1, legs: 1, arms: 1, eyes: 1 }, 'an adult is all ones');
eq(sizeNumbers('nonsense'), sizeNumbers('adult'), 'an unknown size is an adult');
ok(sizeNumbers('baby').height < sizeNumbers('kid').height && sizeNumbers('kid').height < sizeNumbers('teen').height && sizeNumbers('teen').height < 1, 'baby < kid < teen < adult');
ok(sizeNumbers('giant').height > 2 && sizeNumbers('titan').height > sizeNumbers('giant').height, 'giants are big');
ok(sizeNumbers('kid').headSize > 1 && sizeNumbers('kid').legs < 1, 'a kid has a big head and short legs');
ok(sizeNumbers('brute').build > 1.5, 'a brute is wide');
eq(sizeFeatures('monster'), ['horns', 'fangs'], 'a monster has horns and fangs');
eq(sizeFeatures('troll'), ['tusks'], 'a troll has tusks');
eq(sizeFeatures('goblin'), ['pointy-ears'], 'a goblin has pointy ears');
eq(sizeFeatures('kid'), [], 'a kid has none');
const f1 = sizeFeatures('monster'); f1.push('x'); eq(sizeFeatures('monster'), ['horns', 'fangs'], 'sizeFeatures hands out a copy');
ok(sizeInfo('kid') && sizeInfo('kid').id === 'kid' && sizeInfo('zzz') === null, 'sizeInfo');

// ---- numbers vs size
eq(proportions({}, 'kid'), { ...sizeNumbers('kid') }, 'no numbers: the size decides');
eq(proportions(undefined, 'giant'), sizeNumbers('giant'), 'no design at all');
eq(proportions({ height: 3.1 }, 'giant').height, 3.1, 'a number the AI wrote wins');
eq(proportions({ height: 3.1 }, 'giant').build, sizeNumbers('giant').build, 'the rest comes from the size');
eq(proportions({ height: 1, build: 1, headSize: 1 }, 'kid'), sizeNumbers('kid'), 'a plain 1 is "not set": a copied example does not flatten a kid');
eq(proportions({ height: 1 }, 'adult').height, 1, 'a 1 for an adult is a 1');
eq(proportions({ height: 99, build: -4, legs: 'tall' }, 'adult'), { height: 4, build: 0.5, headSize: 1, legs: 1, arms: 1, eyes: 1 }, 'numbers are clamped and junk is ignored');
ok(Object.values(proportions({ height: NaN, build: Infinity, eyes: {} }, 'kid')).every(Number.isFinite), 'never NaN');
eq(proportions({ height: 2 }, 'kid'), proportions(proportions({ height: 2 }, 'kid'), 'kid'), 'applying twice gives the same numbers');

// ---- features become parts
eq(FEATURE_IDS.length, FEATURE_INFO.length, 'feature ids');
for (const id of ['horns', 'fangs', 'tusks', 'pointy-ears', 'tail', 'wings', 'spikes', 'antenna']) ok(FEATURE_IDS.includes(id), `has ${id}`);
const ch = (extra) => ({ id: 'a', skin: '#8e5bd0', design: { outfit: 'tee', bottoms: 'pants', accent: '#ffd23f', parts: [], features: [] }, ...extra });
for (const id of FEATURE_IDS) {
  const ps = featureParts([id], ch());
  ok(ps.length >= 1 && ps.length <= 6, `${id} makes a few parts`);
  for (const p of ps) { ok(p.gen === id, `${id}: tagged gen`); ok(['head', 'torso', 'hips', 'handL', 'handR'].includes(p.on), `${id}: a real anchor`); ok(/^#[0-9a-f]{6}$/i.test(p.color), `${id}: a real colour`); ok(p.size.every((v) => v > 0 && v < 3), `${id}: a sane size`); }
}
eq(featureParts(['horns', 'horns', 'nope', 7, null], ch()).filter((p) => p.gen === 'horns').length, featureParts(['horns'], ch()).length, 'duplicates and junk are skipped');
eq(featureParts('horns', ch()), [], 'not a list');
// colours follow the skin
const purple = featureParts(['tail'], ch({ skin: '#8e5bd0' })), green = featureParts(['tail'], ch({ skin: '#6aa84f' }));
ok(JSON.stringify(purple) !== JSON.stringify(green), 'a tail takes the skin colour');

// applyFeatures: rebuilds only the generated parts, keeps the character's own, and is idempotent
const own = { on: 'torso', shape: 'box', size: [0.5, 0.6, 0.25], pos: [0, 0, -0.34], color: '#2f9e6e' };
const c1 = ch({ design: { outfit: 'tee', bottoms: 'pants', accent: '#ffd23f', parts: [own], features: ['horns', 'wings', 'bogus'] } });
applyFeatures(c1);
ok(c1.design.parts[0] === own, 'own parts stay first');
ok(c1.design.parts.some((p) => p.gen === 'horns') && c1.design.parts.some((p) => p.gen === 'wings') && !c1.design.parts.some((p) => p.gen === 'bogus'), 'horns and wings, no bogus');
const snap = JSON.stringify(c1.design.parts); applyFeatures(c1); eq(JSON.stringify(c1.design.parts), snap, 'idempotent');
c1.skin = '#6aa84f'; applyFeatures(c1); ok(JSON.stringify(c1.design.parts) !== snap, 'a new skin colour recolours the pieces');
c1.design.features = []; applyFeatures(c1); eq(c1.design.parts, [own], 'removing every feature leaves only the own parts');
ok(applyFeatures({}) && applyFeatures({ design: {} }), 'no design / no parts: no crash');

// ---- the design sanitizer
let d = sanitizeDesign({}, lib, 'kid');
eq([d.height, d.build, d.headSize, d.legs, d.arms, d.eyes], [0.68, 0.9, 1.28, 0.82, 0.85, 1.2], 'a kid design');
d = sanitizeDesign({ height: 3.1 }, lib, 'giant');
eq(d.height, 3.1, 'the AI number wins in the sanitizer too');
d = sanitizeDesign({}, lib, 'monster');
eq(d.features, ['horns', 'fangs'], 'a monster gets horns and fangs by default');
d = sanitizeDesign({ features: ['wings', 'bogus', 'wings'] }, lib, 'monster');
eq(d.features, ['wings'], 'features the AI named replace the size defaults; junk and duplicates go');
d = sanitizeDesign({ features: [] }, lib, 'monster');
eq(d.features, [], 'an empty list means none');
d = sanitizeDesign({ parts: [{ on: 'head', shape: 'cone', size: [0.1, 0.1, 0.1], pos: [0, 0, 0], color: '#ff0000', gen: 'horns' }] }, lib, 'adult');
ok(!d || !d.parts.some((p) => p.gen), 'a gen tag from raw input is never trusted');
const once = sanitizeDesign({ height: 2.2, features: ['tail'], outfit: 'hoodie' }, lib, 'brute'), twice = sanitizeDesign(once, lib, 'brute');
eq(JSON.stringify(twice), JSON.stringify(once), 'the design sanitizer is idempotent');

// ---- the script sanitizer
const story = (cast) => ({ title: 't', cast, scenes: [{ text: 'hi', setting: 'park', shot: 'wide', chars: cast.map((c) => ({ id: c.id, emote: 'idle', face: 'smile', pos: 'center' })) }] });
const base = (o) => ({ name: 'N', skin: '#f2c9a0', hair: '#4a2f1b', hairStyle: 'short', shirt: '#3d5bd9', pants: '#2a3a9c', accessory: 'none', shirtText: '', ...o });
let s = sanitizeScript(story([base({ id: 'a', size: 'kid' }), base({ id: 'b', size: ' MONSTER ' }), base({ id: 'c', size: 'gigantic' }), base({ id: 'd' }), base({ id: 'e', size: 'adult' }), base({ id: 'f', size: 7 })]), lib);
eq(s.cast.map((c) => c.size || null), ['kid', 'monster', null, null, null, null], 'sizes are kept, tidied, and junk or adult are dropped');
eq(s.cast[0].design.height, 0.68, 'a kid is short in the sanitized script');
ok(s.cast[1].design.height > 2 && s.cast[1].design.parts.some((p) => p.gen === 'horns') && s.cast[1].design.parts.some((p) => p.gen === 'fangs'), 'a monster has its horns and fangs as parts');
ok(!s.cast[3].design && !s.cast[3].size, 'an ordinary person gets no design at all');
const again = sanitizeScript(JSON.parse(JSON.stringify(s)), lib);
eq(JSON.stringify(again.cast), JSON.stringify(s.cast), 'the whole cast sanitizes to the same thing twice');
// features are never taken from raw gen parts
s = sanitizeScript(story([base({ id: 'a', design: { parts: [{ on: 'head', shape: 'cone', size: [0.1, 0.4, 0.1], pos: [0, 0.5, 0], color: '#ffffff', gen: 'horns' }] } })]), lib);
ok(!s.cast[0].design || !s.cast[0].design.parts.some((p) => p.gen), 'a forged gen part is dropped');

// ---- the AI is told about all of this, and the library lists it
ok(lib.sizes && lib.sizes.length === SIZE_INFO.length && lib.sizes.every((z, i) => z.id === SIZE_INFO[i].id), 'library.json lists the sizes (run npm run sync:library if this fails)');
ok(lib.features && lib.features.length === FEATURE_INFO.length, 'library.json lists the features');
ok(/SIZE/.test(serverSrc) && /LIB_SIZES/.test(serverSrc) && /LIB_FEATURES/.test(serverSrc), 'the art guide mentions sizes and features');

console.log(`sizes: ${n} checks passed`);
