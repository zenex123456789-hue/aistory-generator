// Unit test for the scenery assets, ambient life, held props and custom builds (pure Node, no browser).  Run: node test/assets.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sanitizeScenery, sanitizeProp, expandScenery, DESIGN_DEFAULTS } from '../public/js/design.js';
import { lifeAt, profileOf, isLive, LIFE_KINDS, AUTO, TIMED } from '../public/js/life.js';
import { HELD_PROPS, LEGACY_PROPS, propParts, propParts2d, propName } from '../public/js/props.js';
import { ambientScenery } from '../public/js/ambient.js';
import { sanitizeScript } from '../public/js/ai.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const lib = JSON.parse(fs.readFileSync(new URL('../public/data/library.json', import.meta.url), 'utf8'));
const mk = (objects, extra = {}) => sanitizeScenery({ name: 't', light: 'day', sky: ['#3b8be0', '#cfeaff'], ground: { color: '#6fbf5a' }, objects, ...extra }, lib);

// --- the library the server shows the AI matches the code
ok(JSON.stringify(lib.design.sceneryTypes) === JSON.stringify(DESIGN_DEFAULTS.sceneryTypes), 'library.json lists the same scenery types as the code (run npm run sync:library)');
ok(JSON.stringify(lib.props) === JSON.stringify(HELD_PROPS), 'library.json lists the same props as the code (run npm run sync:library)');
ok(DESIGN_DEFAULTS.sceneryTypes.length >= 90 && new Set(DESIGN_DEFAULTS.sceneryTypes).size === DESIGN_DEFAULTS.sceneryTypes.length, 'there are 90+ scenery types and no duplicates');
ok(HELD_PROPS.length >= 40 && new Set(HELD_PROPS).size === HELD_PROPS.length, 'there are 40+ held props and no duplicates');

// --- every new type survives the validator and gets sensible defaults
for (const type of DESIGN_DEFAULTS.sceneryTypes) {
  const sc = mk([{ type, parts: type === 'build' ? [{ shape: 'box', size: [1, 1, 1], pos: [0, 0.5, 0], color: '#ff0000' }] : undefined }]);
  ok(sc && sc.objects.length === 1 && sc.objects[0].type === type, type + ' is kept by the validator');
}
ok(mk([{ type: 'definitely-not-a-type' }]).objects.length === 0, 'an unknown type is dropped');

// --- life fields are clamped and checked
const life = mk([{ type: 'tree', life: 'sway', speed: 99, span: 1, dir: 5 }, { type: 'car', life: 'nonsense', speed: -3, span: 9999 }]).objects;
ok(life[0].life === 'sway' && life[0].speed === 6 && life[0].span === 2 && life[0].dir === 1, 'speed, span and dir are clamped');
ok(life[1].life === undefined || life[1].life === 'auto', 'an unknown life kind falls back to automatic');
ok(life[1].speed === 0.1 && life[1].span === 240, 'a negative speed and a huge span are clamped');
ok(LIFE_KINDS.includes('patrol') && LIFE_KINDS.includes('none'), 'the life kinds include patrol and none');

// --- text on signs
ok(mk([{ type: 'neon', text: 'OPEN 24 HOURS EVERY DAY OK' }]).objects[0].text.length <= 16, 'sign text is capped at 16 characters');

// --- the build asset
const b = mk([{ type: 'build', parts: [...Array(40)].map((_, i) => ({ shape: i % 2 ? 'sph' : 'zzz', size: [9, -1, 'x'], pos: [99, 99, 99], color: 'red', glow: i === 0 })) }]).objects[0];
ok(b.parts.length === 24, 'a build keeps at most 24 parts');
ok(b.parts.every((q) => ['box', 'sph', 'cone', 'cyl', 'prism'].includes(q.shape) && q.size.every((v) => v > 0 && v < 100) && q.pos.every((v) => Math.abs(v) <= 60) && /^#[0-9a-f]{6}$/.test(q.color)), 'build parts are clamped and have valid shapes and colours');
ok(mk([{ type: 'build', parts: [] }]).objects.length === 0, 'a build with no parts is dropped');
ok(mk([{ type: 'build' }]).objects.length === 0, 'a build without parts is dropped');

// --- motion is a pure function of time and stays inside the world
const E = (o) => expandScenery(mk([o])).map((x) => x);
for (const [type, o] of [['tree', {}], ['cloud', {}], ['bus', {}], ['person', {}], ['birds', {}], ['leaf', { count: 6 }], ['smoke', {}], ['butterfly', { count: 3 }]]) {
  for (const inst of E({ type, ...o })) {
    const a = lifeAt(inst, 3.7), a2 = lifeAt(inst, 3.7);
    ok(JSON.stringify(a) === JSON.stringify(a2), type + ': same time gives the same motion');
    for (const t of [0, 1.3, 9.9, 120, 3600]) { const L = lifeAt(inst, t); ok([L.dx, L.dy, L.dz, L.rot, L.alpha, L.grow].every(Number.isFinite) && L.alpha >= 0 && L.alpha <= 1 && L.grow > 0, type + ': motion at t=' + t + ' is finite'); }
  }
}
const bus = E({ type: 'bus' })[0];
ok(Math.abs(lifeAt(bus, 0).dx) <= (bus.span || AUTO.bus.span) / 2 + 1 && lifeAt(bus, 0).dx !== lifeAt(bus, 4).dx, 'a bus travels along its span');
ok(lifeAt({ ...bus, prof: null }, 5).dx === 0, 'an object without a life profile does not move');
const still = E({ type: 'bus', life: 'none' })[0];
ok(!isLive(still) || lifeAt(still, 5).dx === 0, 'life: none keeps a bus parked');
ok(profileOf('tree') && profileOf('cloud') && profileOf('bus') && profileOf('person') && profileOf('smoke'), 'trees, clouds, buses, people and smoke are alive by default');
ok(!profileOf('rock') && !profileOf('house'), 'rocks and houses stay still');
ok(isLive({ type: 'windmill' }) && TIMED.has('campfire') && Object.keys(AUTO).length > 20, 'turning and flickering things are timed');
const lt = E({ type: 'leaf', count: 5 }); ok(new Set(lt.map((x) => x.ph)).size === 5, 'every scattered leaf gets its own phase');
const e1 = JSON.stringify(expandScenery(mk([{ type: 'tree', count: 8, xr: [-20, 20], zr: [-5, -30], seed: 3 }])).map((x) => [x.x, x.z, x.s]));
const e2 = JSON.stringify(expandScenery(mk([{ type: 'tree', count: 8, xr: [-20, 20], zr: [-5, -30], seed: 3 }])).map((x) => [x.x, x.z, x.s]));
ok(e1 === e2, 'scatter layouts are repeatable');

// --- birds and butterflies keep facing the camera in a scatter
ok(expandScenery(mk([{ type: 'birds', count: 5 }])).every((x) => x.ry === 0), 'a flock of birds is not turned sideways');

// --- held props
for (const name of HELD_PROPS) {
  const pp = propParts(name);
  if (LEGACY_PROPS.includes(name)) { ok(pp === null, name + ' is a hand-drawn legacy prop'); continue; }
  ok(pp && pp.length >= 2 && pp.length <= 10, name + ' has 2-10 parts');
  ok(pp.every((q) => q.on === 'handR' && ['box', 'sph', 'cone', 'cyl', 'prism'].includes(q.shape) && [...q.size, ...q.pos, ...q.rot].every(Number.isFinite) && /^#[0-9a-f]{6}$/i.test(q.color)), name + ' parts are valid');
  ok(pp.every((q) => q.pos[2] >= 0.2), name + ' sits in front of the arm (z >= 0.2)');
  const p2 = propParts2d(name); ok(p2.length === pp.length && p2.every((q) => q.pos[2] <= 0.3), name + ' has a flat version');
}
const custom = sanitizeProp({ name: 'Lollipop Of Doom And Extremely Long Name', parts: [{ shape: 'cyl', size: [0.05, 0.6, 0.05], pos: [0, 0.3, 0.3], color: '#eeeeee' }, { shape: 'nope', size: [5, 5, 5], pos: [9, 9, 9], color: 'x', glow: true }] }, lib);
ok(custom && custom.parts.length === 2 && custom.name.length <= 24 && custom.parts.every((q) => q.on === 'handR'), 'a custom prop is kept and capped');
ok(custom.parts[1].size.every((v) => v <= 1.6) && custom.parts[1].pos.every((v) => Math.abs(v) <= 1.8) && custom.parts[1].glow === true, 'custom prop parts are clamped');
ok(propParts(custom).length === 2 && propParts2d(custom).length === 2 && propName(custom).startsWith('Lollipop'), 'a custom prop draws and has a name');
ok(sanitizeProp('sword', lib) === 'sword' && sanitizeProp('SWORD', lib) === 'sword' && sanitizeProp('lightsaber-x', lib) === null && sanitizeProp(7, lib) === null && sanitizeProp(null, lib) === null, 'prop names are matched, others dropped');
ok(sanitizeProp({ name: 'sword', parts: [] }, lib) === 'sword' && sanitizeProp({ name: 'nothing', parts: [] }, lib) === null, 'a part-less prop falls back to its known name or is dropped');
ok(sanitizeProp({ parts: [...Array(30)].map(() => ({ shape: 'box' })) }, lib).parts.length === 10, 'a custom prop has at most 10 parts');

// --- scripts: props and places travel through the sanitizer
const script = sanitizeScript({ cast: [{ id: 'a', name: 'A' }], scenes: [{ text: 'Hello', chars: [{ id: 'a' }], props: ['sword', 'nope', { name: 'orb', parts: [{ shape: 'sph', size: [0.3, 0.3, 0.3], pos: [0, 0.5, 0.3], color: '#33ccff', glow: true }] }, 'guitar', 'camera'], scenery: { name: 'x', light: 'night', objects: [{ type: 'campfire', x: 4, z: -6 }, { type: 'person', life: 'patrol' }, { type: 'build', parts: [{ shape: 'box', size: [1, 1, 1], pos: [0, 0.5, 0], color: '#aa00aa' }] }] } }] }, lib);
const sc0 = script.scenes[0];
ok(sc0.props.length === 3 && sc0.props[0] === 'sword' && typeof sc0.props[1] === 'object' && sc0.props[1].name === 'orb' && sc0.props[2] === 'guitar', 'a scene keeps up to three props, known names and custom ones');
ok(sc0.scenery.objects.length === 3 && sc0.scenery.objects[1].life === 'patrol', 'a scene keeps its living scenery objects');

// --- ambient life for the built-in places
for (const place of ['street', 'court', 'park', 'desert', 'city']) for (const time of ['day', 'sunset', 'night']) {
  const am = ambientScenery(place, time);
  ok(am && am.objects.length >= 1 && am.objects.some((o) => o.type === 'cloud' || o.type === 'plane' || o.type === 'firefly'), `${place} at ${time} has ambient life`);
}
ok(ambientScenery('cafe', 'day') === null && ambientScenery('room', 'night') === null, 'indoor places have no ambient life');
ok(ambientScenery('park', 'day').objects.some((o) => o.type === 'butterfly') && ambientScenery('park', 'night').objects.some((o) => o.type === 'firefly'), 'the park has butterflies by day and fireflies by night');
ok(ambientScenery('park', 'day') === ambientScenery('park', 'day'), 'ambient scenery is cached');

console.log(`assets: ${n} checks passed`);
