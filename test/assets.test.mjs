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
ok(ambientScenery('room', 'night') === null, 'a bedroom has no ambient life');
ok(ambientScenery('cafe', 'day').objects.every((o) => !['cloud', 'birds'].includes(o.type)) && ambientScenery('cafe', 'day').objects.some((o) => o.type === 'person'), 'the cafe has people but no sky');
// background people
for (const place of ['street', 'city', 'park', 'court', 'cafe']) for (const mode of ['3d', '2d']) {
  const pe = ambientScenery(place, 'day', mode, 'people');
  ok(pe && pe.objects.some((o) => ['person', 'stander', 'chatters', 'huddle'].includes(o.type)), `${place} has background people in ${mode}`);
}
ok(ambientScenery('desert', 'day', '3d', 'people') === null, 'a desert has no crowd');
ok(ambientScenery('street', 'day', '3d', 'sky').objects.every((o) => !['person', 'stander'].includes(o.type)), 'the sky layer holds no people');
ok(ambientScenery('park', 'day').objects.some((o) => o.type === 'butterfly') && ambientScenery('park', 'night').objects.some((o) => o.type === 'firefly'), 'the park has butterflies by day and fireflies by night');
ok(ambientScenery('park', 'day') === ambientScenery('park', 'day'), 'ambient scenery is cached');


// --- floors and crowds
import { floorPlan, FLOOR_KINDS, FLOOR_DEFAULTS } from '../public/js/floors.js';
import { autoLevel, crowdEntries } from '../public/js/crowd.js';
for (const k of FLOOR_KINDS) {
  const plan = floorPlan(k, FLOOR_DEFAULTS[k][0], FLOOR_DEFAULTS[k][1], {});
  ok(plan && plan.rects.length >= 1 && plan.rects.every((r) => r.z0 > r.z1 && r.x1 > r.x0 && /^#[0-9a-f]{6}$/.test(r.c)), `floor "${k}" builds a valid plan`);
  const g = sanitizeScenery({ ground: { kind: k }, objects: [] }, lib);
  ok(g.ground.kind === k && g.ground.color === FLOOR_DEFAULTS[k][0], `floor "${k}" survives the sanitizer with its own colours`);
}
ok(floorPlan('plain', '#7ec850', null) === null && floorPlan('checker', '#7ec850', null) === null && floorPlan('none', '#000000', null) === null, 'plain, checker and space have no floor plan');
ok(floorPlan('sidewalk', '#cbc7bc', null).standH > 0.1 && floorPlan('road', '#4a4d55', null).rects.some((r) => r.pat === 'solid' && r.h > 0.04), 'sidewalks are raised and roads have lane markings');
const lvl = (o) => autoLevel(sanitizeScenery(o, lib));
ok(lvl({ ground: { kind: 'sidewalk' }, objects: [] }) === 'some' && lvl({ ground: { kind: 'none' }, objects: [] }) === 'none', 'streets get people, space gets none');
ok(lvl({ room: { wall: '#ffffff' }, ground: { kind: 'wood' }, objects: [{ type: 'sofa' }] }) === 'none', 'a room is empty unless asked');
ok(lvl({ ground: { kind: 'plain' }, objects: [{ type: 'tree', count: 3 }] }) === 'none' && lvl({ ground: { kind: 'plain' }, objects: [{ type: 'house' }, { type: 'house', x: 9 }, { type: 'lamp' }] }) === 'few', 'a wild place stays empty, a town with houses gets a few people');
ok(lvl({ light: 'night', ground: { kind: 'cobble' }, objects: [] }) === 'few', 'it is quieter at night');
const busy = sanitizeScenery({ crowd: 'packed', ground: { kind: 'pavement' }, objects: [] }, lib), none = sanitizeScenery({ crowd: 'none', ground: { kind: 'road' }, objects: [] }, lib);
ok(busy.crowd === 'packed' && crowdEntries(busy).reduce((a, e) => a + e.count, 0) > 25 && crowdEntries(none).length === 0, 'the AI can set how busy a place is');
const walk = expandScenery(busy).filter((o) => o.type === 'person');
ok(walk.length > 5 && walk.some((o) => o.dir === 1) && walk.some((o) => o.dir === -1) && new Set(walk.map((o) => o.v.toFixed(3))).size === walk.length, 'background walkers go both ways and each looks different');
const zw = sanitizeScenery({ ground: { kind: 'plain' }, objects: [{ type: 'person', count: 3, xr: [-2, 2], zr: [-20, -18], axis: 'z' }] }, lib);
ok(zw.objects[0].axis === 'z' && lifeAt({ ...expandScenery(zw)[0], t: 1 }, 1).dz !== 0, 'people can walk towards or away from the camera');
// --- ready-made places
import { PLACE_IDS, PLACE_DEFS, placeScenery, isPlace } from '../public/js/places.js';
ok(PLACE_IDS.length >= 30 && new Set(PLACE_IDS).size === PLACE_IDS.length, '30+ ready-made places and no duplicates');
ok(JSON.stringify(lib.settings) === JSON.stringify(['street', 'court', 'cafe', 'park', 'desert', 'city', 'room', ...PLACE_IDS]), 'library.json lists every place (run npm run sync:library)');
ok(PLACE_IDS.every((id) => !['street', 'court', 'cafe', 'park', 'desert', 'city', 'room'].includes(id)), 'places never shadow the original built-in sets');
ok(placeScenery('street', 'day') === null && placeScenery('nonsense', 'day') === null && !isPlace('constructor') && placeScenery('constructor', 'day') === null, 'original sets and unknown names are not places');
for (const id of PLACE_IDS) for (const t of ['day', 'sunset', 'night']) {
  const sc = placeScenery(id, t), raw = PLACE_DEFS[id](t);
  ok(sc && sc.name && sc.objects.length === raw.objects.length, `place "${id}" (${t}) keeps all ${raw.objects.length} of its objects`);
  ok(sc.ground.kind === 'none' || FLOOR_KINDS.includes(sc.ground.kind) || ['plain', 'checker'].includes(sc.ground.kind), `place "${id}" has a real floor`);
  ok(placeScenery(id, t) === sc, `place "${id}" (${t}) is built once and shared`);
  if (t === 'day') {
    const inst = expandScenery(sc);
    ok(inst.length >= 8 && inst.length <= 400 && inst.every((o) => Number.isFinite(o.x) && Number.isFinite(o.z) && Number.isFinite(o.s)), `place "${id}" expands to a sensible number of instances (${inst.length})`);
    ok(sc.light === (raw.light || 'day'), `place "${id}" takes the time of day`);
  }
}
ok(['kitchen', 'bedroom', 'classroom', 'library', 'gym', 'mall', 'subway', 'hospital', 'office', 'lab', 'arcade', 'museum', 'concert', 'garage'].every((id) => placeScenery(id, 'day').room), 'indoor places have walls');
ok(['beach', 'forest', 'snow', 'farm', 'carnival', 'suburb'].every((id) => !placeScenery(id, 'day').room), 'outdoor places have no walls');
ok(placeScenery('space', 'day').ground.kind === 'none' && placeScenery('space', 'day').light === 'night', 'space has no floor and is always night');
ok(placeScenery('beach', 'night').light === 'night' && placeScenery('beach', 'night').sky[0] !== placeScenery('beach', 'day').sky[0], 'a place looks different at night');
const crowdOf = (id) => crowdEntries(placeScenery(id, 'day')).reduce((a, e) => a + e.count, 0);
ok(crowdOf('concert') > 20 && crowdOf('carnival') > 20 && crowdOf('bedroom') === 0 && crowdOf('forest') === 0 && crowdOf('mall') >= 10 && crowdOf('beach') >= 3, 'each place has the right number of background people');
ok(placeScenery('kitchen', 'day').objects.every((o) => Math.abs(o.x) < 10), 'indoor furniture is pulled in where the camera sees it');
const sanitized = sanitizeScript({ title: 'T', cast: [{ id: 'a', name: 'A' }], scenes: [{ text: 'hello there', setting: 'beach', time: 'night', chars: [{ id: 'a' }] }, { text: 'and here', setting: 'kitchen', chars: [{ id: 'a' }] }, { text: 'nowhere', setting: 'atlantis', chars: [{ id: 'a' }] }] }, lib, '');
ok(sanitized.scenes[0].setting === 'beach' && sanitized.scenes[1].setting === 'kitchen' && sanitized.scenes[2].setting === 'street', 'scripts may use the new places; unknown ones fall back to the street');
console.log(`assets: ${n} checks passed`);
