// Unit test for the effects validator (pure Node, no browser).  Run: node test/fx.test.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { paceAt } from '../public/js/anim.js';
import { sanitizeScript, cleanPace } from '../public/js/ai.js';
import { cleanLayer, cleanSceneFx, cleanProjectEffects, expandSceneFx, resolveLayer, suggestedSfx, effectLabel, FX_LIMITS, specOf, cleanParam } from '../public/js/fx-schema.js';

const schema = JSON.parse(readFileSync(new URL('../public/data/effects.json', import.meta.url), 'utf8'));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// --- the shipped data is self-consistent
ok(Object.keys(schema.types).length >= 30, 'at least 30 building blocks');
ok(Object.keys(schema.presets).length >= 45, 'at least 45 presets');
for (const [name, p] of Object.entries(schema.presets)) {
  ok(p.layers.length >= 1 && p.layers.length <= FX_LIMITS.layersPerEffect, `${name}: layer count`);
  for (const l of p.layers) {
    const c = cleanLayer(l, schema);
    ok(c, `${name}: ${l.type} is a known type`);
    // nothing the preset author wrote may be silently dropped or clamped
    for (const [k, v] of Object.entries(l)) ok(JSON.stringify(c[k]) === JSON.stringify(typeof v === 'string' && v[0] === '#' ? v.toLowerCase() : v), `${name}.${l.type}.${k} survives validation (${JSON.stringify(v)} -> ${JSON.stringify(c[k])})`);
  }
  ok(['none', 'whoosh', 'pop', 'boom', 'ding', 'crowd', 'sad', 'riser', 'zap', 'glitch', 'impact', 'shimmer', 'rumble', 'laser'].includes(p.sfx), `${name}: sfx ${p.sfx} is a known sound`);
}

// --- numbers clamp, junk is dropped
let l = cleanLayer({ type: 'shake', amp: 99, rate: -5, evil: 'x', __proto__: { a: 1 } }, schema);
ok(l.amp === 1 && l.rate === 1 && !('evil' in l), 'numbers clamp and unknown keys vanish');
ok(cleanLayer({ type: 'constructor' }, schema) === null && cleanLayer({ type: '__proto__' }, schema) === null, 'prototype names are not effect types');
ok(cleanLayer({ type: 'nope' }, schema) === null && cleanLayer(null, schema) === null && cleanLayer([], schema) === null, 'unknown / empty layers are dropped');
l = cleanLayer({ type: 'tint', color: 'red', mode: 'MULTIPLY', amount: '0.5' }, schema);
ok(!('color' in l) && l.mode === 'multiply' && l.amount === 0.5, 'bad colours dropped, enums case-folded, numeric strings accepted');
l = cleanLayer({ type: 'flash', intensity: 3, from: 0.2, to: 0.4 }, schema);
ok(l.i === 2 && l.start === 0.2 && l.end === 0.4, 'friendly aliases (intensity, from, to) work');
l = cleanLayer({ type: 'text', text: '  HELLO\u0000WORLD ' + 'x'.repeat(80) }, schema);
ok(l.text.length <= 30 && !/\u0000/.test(l.text), 'text is trimmed and capped');

// --- scene lists
ok(cleanSceneFx('none', schema).length === 0 && cleanSceneFx(undefined, schema).length === 0 && cleanSceneFx('', schema).length === 0, '"none" means no effects');
ok(JSON.stringify(cleanSceneFx('vortex', schema)) === '["vortex"]', 'legacy single string still works');
ok(JSON.stringify(cleanSceneFx(['Reality Break', 'time_freeze', 'nonsense'], schema)) === '["reality-break","time-freeze"]', 'names are normalised, unknown ones dropped');
let list = cleanSceneFx(['aura', 'aura', 'aura', 'aura', 'aura', 'aura', 'aura'], schema);
ok(list.length === FX_LIMITS.perScene, 'at most 5 effects per scene');
list = cleanSceneFx([{ preset: 'aura', color: '#FF3030', i: 1.5, bogus: 1 }], schema);
ok(list[0].preset === 'aura' && list[0].color === '#ff3030' && list[0].i === 1.5 && !('bogus' in list[0]), 'preset with changes');
list = cleanSceneFx([{ name: 'my power', layers: [{ type: 'rings' }, { type: 'bogus' }, { type: 'shake', amp: 0.2 }] }], schema);
ok(list[0].layers.length === 2 && list[0].name === 'my power', 'an invented effect keeps only valid layers');
list = cleanSceneFx({ type: 'bloom', amount: 0.9 }, schema);
ok(list.length === 1 && list[0].layers[0].type === 'bloom', 'a single layer object becomes an effect');
ok(cleanSceneFx([{ layers: [] }, { layers: [{ type: 'x' }] }, 5, null, {}], schema).length === 0, 'empty / garbage entries vanish');
ok(cleanSceneFx([{ layers: Array.from({ length: 40 }, () => ({ type: 'shake' })) }], schema)[0].layers.length === FX_LIMITS.layersPerEffect, 'at most 10 layers per effect');

// --- the script's own effects
const eff = cleanProjectEffects({ 'Void Pulse': { desc: 'a dark pulse', layers: [{ type: 'rings', color: '#220033' }, { type: 'vignette' }] }, bad: { layers: [{ type: 'nope' }] }, '': { layers: [{ type: 'shake' }] } }, schema);
ok(Object.keys(eff).join() === 'void-pulse' && eff['void-pulse'].layers.length === 2 && eff['void-pulse'].desc === 'a dark pulse', 'project effects are cleaned and named');
ok(Object.keys(cleanProjectEffects(Object.fromEntries(Array.from({ length: 20 }, (_, i) => ['e' + i, { layers: [{ type: 'shake' }] }])), schema)).length === FX_LIMITS.projectEffects, 'at most 8 project effects');
ok(JSON.stringify(cleanSceneFx(['void-pulse', 'Void Pulse'], schema, eff)) === '["void-pulse","void-pulse"]', 'a scene can use the script\'s own effect by name');
ok(cleanSceneFx(['void-pulse'], schema, {}).length === 0, '...but only if it exists');
const shadow = cleanProjectEffects({ shockwave: { layers: [{ type: 'bloom' }] } }, schema);
ok(expandSceneFx(['shockwave'], schema, shadow).length === 1 && expandSceneFx(['shockwave'], schema, {}).length === schema.presets.shockwave.layers.length, 'the script can override a preset by reusing its name');

// --- expansion: defaults, ordering, caps, changes
let ex = expandSceneFx(cleanSceneFx(['reality-break'], schema), schema);
ok(ex.length === schema.presets['reality-break'].layers.length, 'preset expands to its layers');
ok(ex.every(L => Object.values(L.p).every(v => v !== undefined && !Number.isNaN(v))), 'every parameter is filled in');
ok(ex.findIndex(L => !L.post) > ex.map(L => L.post).lastIndexOf(true), 'picture-changing layers come before overlays');
ex = expandSceneFx(cleanSceneFx([{ preset: 'shockwave', start: 0.5, end: 1, i: 0.5 }], schema), schema);
ok(ex.every(L => L.p.start >= 0.5 - 1e-9 && L.p.end <= 1 + 1e-9), 'start/end move the whole preset into a window of the scene');
ok(ex.find(L => L.type === 'flash').p.i === 0.35, 'i scales the preset (0.7 * 0.5)');
ex = expandSceneFx(cleanSceneFx([{ preset: 'speedlines', dir: 0 }], schema), schema);
ok(ex[0].p.dir === 0, 'dir turns speed lines around');
ex = expandSceneFx(cleanSceneFx(Array(5).fill('reality-break'), schema), schema);
ok(ex.filter(L => L.post).length <= FX_LIMITS.postLayers && ex.filter(L => !L.post).length <= FX_LIMITS.overLayers, 'the work per scene is capped');
ok(expandSceneFx(undefined, schema).length === 0 && expandSceneFx([], schema).length === 0, 'no effects -> nothing to draw');
const r = resolveLayer({ type: 'particles', start: 0.9, end: 0.1 }, schema);
ok(r.p.end > r.p.start, 'an upside-down window is repaired');

// --- sound suggestion + labels
ok(suggestedSfx(['reality-break'], schema) === 'impact' && suggestedSfx(['vignette'], schema) === 'none', 'presets can suggest a sound');
ok(effectLabel('aura') === 'aura' && effectLabel({ preset: 'aura' }) === 'aura' && effectLabel({ layers: [{ type: 'rings' }, { type: 'shake' }] }) === 'rings +1', 'chip labels');
ok(specOf([0, 1, 0.5]).t === 'n' && specOf(['a', 'b']).d === 'a' && cleanParam('#ABCDEF', specOf('#000000')) === '#abcdef', 'spec parsing');


// --- pace: running faster and faster
ok(cleanPace([1, 3]).join() === '1,3' && cleanPace([1, 1]) === null && cleanPace(undefined) === null && cleanPace('fast') === null, 'pace: [1,3] kept, "no change" and junk dropped');
ok(cleanPace([0, 99]).join() === '0.4,4' && cleanPace(2).join() === '2,2' && cleanPace({ from: 1, to: 2.5 }).join() === '1,2.5' && cleanPace([NaN, 2]) === null, 'pace is clamped to 0.4-4; a single number or {from,to} also works');
{
  const D = 3, p0 = paceAt(null, 1.2, D);
  ok(p0.phase === 1.2 && Math.abs(p0.frac - 0.4) < 1e-9 && p0.mean === 1, 'no pace = the old behaviour exactly');
  const q = [0, 0.5, 1, 1.5, 2, 2.5, 3].map(t => paceAt([1, 3], t, D));
  ok(q.every((v, i) => i === 0 || (v.phase > q[i - 1].phase && v.frac > q[i - 1].frac)), 'pace: phase and progress only ever move forward');
  ok(Math.abs(q[6].frac - 1) < 1e-9 && q[0].frac === 0 && Math.abs(q[6].phase - 6) < 1e-9 && Math.abs(q[0].mean - 2) < 1e-9, 'pace [1,3] over 3 s: ends at the finish line, 6 s of strides, average 2x');
  const cad = (t) => (paceAt([1, 3], t + 1e-4, D).phase - paceAt([1, 3], t, D).phase) / 1e-4;
  ok(Math.abs(cad(0.001) - 1) < 0.01 && Math.abs(cad(2.999) - 3) < 0.01, 'the stride rate really goes from 1x to 3x');
  ok(paceAt([2, 2], 1, 3).frac === 1 / 3, 'a constant pace covers ground at a constant rate');
}

// --- a whole script through the sanitizer (what the app does with the AI's answer)
{
  const lib = JSON.parse(readFileSync(new URL('../public/data/library.json', import.meta.url), 'utf8')); lib.effects = schema;
  ok(lib.sfx.includes('impact') && lib.sfx.includes('riser') && lib.sfx.includes('shimmer'), 'the new sounds are in the library');
  const raw = {
    title: 'T', effects: { 'Big Bang': { layers: [{ type: 'flash' }, { type: 'rings', n: 99 }] } },
    cast: [{ id: 'a', name: 'A' }],
    scenes: [
      { text: 'one', fx: ['reality-break', 'bad name'] },                                          // no sfx -> the preset's sound
      { text: 'two', sfx: 'none', fx: ['reality-break'] },                                         // the AI chose silence: keep it
      { text: 'three', fx: 'vortex', pace: [1, 2.5] },                                              // old one-word style + pace
      { text: 'four', fx: [{ preset: 'big-bang', i: 1.2 }, 'Big Bang'] },
      { text: 'five', fx: 'none' }, { text: 'six' },
    ],
  };
  const out = sanitizeScript(JSON.parse(JSON.stringify(raw)), lib), sc = out.scenes;
  ok(JSON.stringify(sc[0].fx) === '["reality-break"]' && sc[0].sfx === 'impact', 'script: effect kept, bad name dropped, sound suggested');
  ok(sc[1].sfx === 'none', 'script: an explicit "none" sound is respected');
  ok(JSON.stringify(sc[2].fx) === '["vortex"]' && sc[2].pace.join() === '1,2.5', 'script: legacy single-word fx and pace');
  ok(out.effects['big-bang'].layers[1].n === 8 && sc[3].fx.length === 2 && sc[3].fx[0].preset === 'big-bang' && sc[3].fx[0].i === 1.2, 'script: its own effect is named, clamped and usable by scenes');
  ok(!('fx' in sc[4]) && !('fx' in sc[5]) && !('pace' in sc[5]), 'script: scenes without effects stay clean');
  const noSchema = sanitizeScript(JSON.parse(JSON.stringify(raw)), { ...lib, effects: null });
  ok(noSchema.scenes.every(x => !('fx' in x)) && !('effects' in noSchema), 'script: if the effects file could not be loaded, effects are simply left out');
  const again = sanitizeScript(JSON.parse(JSON.stringify(out)), lib);
  ok(JSON.stringify(again.scenes.map(x => x.fx)) === JSON.stringify(sc.map(x => x.fx)) && JSON.stringify(again.effects) === JSON.stringify(out.effects), 'script: sanitising twice changes nothing (revise round-trips safely)');
}

// --- the second wave of effects: more building blocks, presets, particle shapes and motions
{
  const NEW_TYPES = ['ripple', 'duotone', 'tiltshift', 'zoomblur', 'tilt', 'grain', 'fog', 'godrays', 'lensflare', 'spotlight', 'aurora', 'fireworks', 'rays', 'leak', 'camcorder', 'hazard', 'halftone'];
  ok(Object.keys(schema.types).length >= 47 && Object.keys(schema.presets).length >= 100, '47+ building blocks and 100+ presets');
  ok(NEW_TYPES.every((t) => schema.types[t] && schema.types[t].desc && ['post', 'over'].includes(schema.types[t].kind)), 'every new building block is described');
  ok(['ripple', 'duotone', 'tiltshift', 'zoomblur', 'tilt'].every((t) => schema.types[t].kind === 'post') && ['grain', 'fog', 'godrays', 'lensflare', 'spotlight', 'aurora', 'fireworks', 'rays', 'leak', 'camcorder', 'hazard', 'halftone'].every((t) => schema.types[t].kind === 'over'), 'picture-changing and drawn-on-top blocks are sorted correctly');
  const g = resolveLayer(cleanLayer({ type: 'grain', amount: 9, style: 'STATIC', size: 'x' }, schema), schema).p;
  ok(g.amount === 1 && g.style === 'static' && g.size === 2, 'grain: clamps numbers, reads styles, ignores junk');
  const t = resolveLayer(cleanLayer({ type: 'tilt', deg: 99, spin: -1000 }, schema), schema).p;
  ok(t.deg === 45 && t.spin === -360, 'tilt: degrees and spin are clamped');
  const c = resolveLayer(cleanLayer({ type: 'camcorder', text: 'CAM 02 \u0007 extra long label here' }, schema), schema).p;
  ok(c.text.length <= 12 && !/[\u0000-\u001f]/.test(c.text), 'camcorder: the label is cut and cleaned');
  const sh = (name) => resolveLayer(cleanLayer({ type: 'particles', shape: name, motion: name === 'x' ? 'wind' : 'sway' }, schema), schema).p;
  ok(['heart', 'petal', 'leaf', 'bubble', 'diamond', 'note'].every((x) => sh(x).shape === x) && sh('x').motion === 'wind' && sh('heart').motion === 'sway', 'particles: new shapes and the sway / wind motions are accepted');
  ok(resolveLayer(cleanLayer({ type: 'particles', motion: 'wind', dir: 400 }, schema), schema).p.dir === 360, 'wind direction is clamped');
  const wind = expandSceneFx([{ preset: 'blizzard', dir: 90 }], schema, {}), parts = wind.find((l) => l.type === 'particles');
  ok(parts && parts.p.dir === 90 && parts.p.motion === 'wind', 'a preset’s wind direction can be changed from the scene');
  ok(resolveLayer(cleanLayer({ type: 'bars', size: 0.5 }, schema), schema).p.size === 0.5, 'bars can close completely (a blink)');
  for (const name of ['underwater', 'fireworks', 'found-footage', 'cctv', 'blizzard', 'golden-hour', 'comic-impact', 'cyberpunk', 'inferno', 'blink']) {
    ok(schema.presets[name] && schema.presets[name].layers.length >= 1 && expandSceneFx([name], schema, {}).length === schema.presets[name].layers.length, `preset "${name}" expands to all its layers`);
  }
  ok(suggestedSfx(['fireworks'], schema) === 'boom' && suggestedSfx(['found-footage'], schema) === 'none', 'new presets bring (or skip) their sound');
}

// --- the third wave: elemental, energy, nature and sci-fi building blocks, picture looks, and a screen effect for every superpower
{
  const { FX_RENDERERS } = await import('../public/js/fx.js');
  const { POWER_INFO } = await import('../public/js/powers.js');
  const NEW_OVER = ['flames', 'frost', 'arcs', 'hexshield', 'vines', 'tide', 'tornado', 'radar', 'slashes', 'smoke', 'crystals', 'creep', 'nebula', 'shards', 'pillar', 'clouds', 'burst', 'strobe', 'field', 'clockwork'];
  const NEW_POST = ['posterize', 'thermal', 'edges', 'swirl', 'slice', 'bleach', 'motionblur'];
  ok(Object.keys(schema.types).length >= 77 && Object.keys(schema.presets).length >= 167, '77+ building blocks and 167+ presets');
  ok(NEW_OVER.every((t) => schema.types[t] && schema.types[t].desc && schema.types[t].kind === 'over') && NEW_POST.every((t) => schema.types[t] && schema.types[t].desc && schema.types[t].kind === 'post'), 'every new building block is described and has the right kind');
  ok(Object.entries(schema.types).every(([name, t]) => FX_RENDERERS[t.kind].includes(name)), 'every building block in effects.json has a renderer of the same kind');
  ok([...FX_RENDERERS.post, ...FX_RENDERERS.over].every((name) => schema.types[name]), 'every renderer is described in effects.json (so the AI and the editor know it)');
  ok(Object.keys(schema.presets).every((name) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) && schema.presets[name].desc.length > 10), 'preset names are tidy kebab-case words with a description');
  ok(POWER_INFO.length >= 30 && POWER_INFO.every((p) => p.fx && schema.presets[p.fx]), 'every superpower points at a screen-effect preset that exists');
  ok(new Set(POWER_INFO.map((p) => p.fx)).size === POWER_INFO.length, 'no two superpowers share a screen effect');
  for (const p of POWER_INFO) ok(expandSceneFx([p.fx], schema, {}).length === schema.presets[p.fx].layers.length, `power effect "${p.fx}" expands to all its layers`);
  const f = resolveLayer(cleanLayer({ type: 'flames', style: 'LAVA', height: 9 }, schema), schema).p;
  ok(f.style === 'bottom' && f.height === 1, 'flames: unknown style falls back to the first one, numbers are clamped');
  const sw = resolveLayer(cleanLayer({ type: 'swirl', angle: -99, r: 0 }, schema), schema).p;
  ok(sw.angle === -8 && sw.r === 0.1, 'swirl: angle and radius are clamped');
  const st = resolveLayer(cleanLayer({ type: 'strobe', style: 'Invert', rate: 500 }, schema), schema).p;
  ok(st.style === 'invert' && st.rate === 30, 'strobe: reads styles, clamps the rate');
  ok(expandSceneFx(['thermal-vision', 'neon-outline'], schema, {}).filter((l) => l.post).length >= 2, 'picture-changing presets expand into post layers');
  ok(suggestedSfx(['sonic-boom'], schema) === 'boom' && suggestedSfx(['healing-light'], schema) === 'ding', 'power presets bring a fitting sound');
}

console.log(`fx.test: ${n} checks passed`);
