// Character types: which body does a prompt ask for, and how do the user's picks become a style.  Run: node test/body.test.mjs
import assert from 'node:assert';
import { BODIES, SKINS, detectBody, bodyAsked, cleanChoice, choiceFromLegacy, choiceFromSettings, resolveStyle } from '../public/js/body.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.strictEqual(a, b, `${m}: got ${a}, wanted ${b}`); n++; };

// blocky: roblox / blocky / minecraft(y)
for (const p of ['A roblox story about a noob who finds a secret', 'make it in roblox style', 'Blocky characters at a party', 'a minecraft video about a creeper', 'minecrafty people in a village', 'a blocky world with block people', 'Roblox obby gone wrong', 'voxel heroes fight', 'lego city chase', 'bloxburg house tour'])
  eq(detectBody(p), 'blocky', `blocky: ${p}`);
// stick
for (const p of ['a stickman fights a giant', 'Stick figure animation of a heist', 'stick figures race a train', 'draw it as a stick man comedy', 'stickmen at war', 'a stick-figure story', 'Stick people dance'])
  eq(detectBody(p), 'stick', `stick: ${p}`);
// normal: nothing about the body
for (const p of ['What if a 12 year old got super speed?', 'A news report about a superhero battle in New York', 'a story about a lonely robot', 'A man sticks a note on the door', 'he got stuck in traffic', 'a brick wall falls', 'a block of ice melts', 'Play with the blocks of time', 'the minecart ride at the fair', '', null, undefined, 42])
  eq(detectBody(p), 'normal', `normal: ${JSON.stringify(p)}`);
// negation
eq(detectBody('a story, not blocky, with smooth people'), 'normal', 'not blocky is normal');
eq(detectBody('no stickman please, just a normal city story'), 'normal', 'no stickman is normal');
eq(detectBody('without roblox style, a detective story'), 'normal', 'without roblox is normal');
eq(detectBody('not roblox but a stickman fight'), 'stick', 'a negated one is skipped, the next is used');
// both: the first mentioned wins
eq(detectBody('a roblox noob meets a stickman'), 'blocky', 'roblox first');
eq(detectBody('a stickman in a minecraft world'), 'stick', 'stickman first');
// follow-up messages
eq(bodyAsked('make it a stickman'), 'stick', 'follow-up stickman');
eq(bodyAsked('turn them into roblox characters'), 'blocky', 'follow-up roblox');
eq(bodyAsked('make the ending funnier'), null, 'follow-up with no body');
eq(bodyAsked('go back to normal people'), 'normal', 'follow-up normal');

// choices
const c0 = cleanChoice(null); eq(c0.mode, '3d', 'default 3D'); eq(c0.body, 'auto', 'default auto'); eq(c0.skin, 0, 'default skin'); eq(c0.light, 'auto', 'default light');
const c1 = cleanChoice({ mode: 'x', body: 'robot', skin: 9, light: 'dawn' }); ok(c1.mode === '3d' && c1.body === 'auto' && c1.skin === 2 && c1.light === 'auto', 'junk is repaired');
ok(cleanChoice({ skin: -4 }).skin === 0 && cleanChoice({ skin: '1' }).skin === 1 && cleanChoice({ skin: NaN }).skin === 0, 'skin is clamped');
// legacy ids
const l1 = choiceFromLegacy('3d-night'); ok(l1.mode === '3d' && l1.light === 'night' && l1.body === 'auto', 'legacy 3d-night');
const l2 = choiceFromLegacy('toon-auto'); ok(l2.mode === '2d' && l2.skin === 1 && l2.light === 'auto', 'legacy toon-auto is the cartoon look');
const l3 = choiceFromLegacy('2d-sunset'); ok(l3.mode === '2d' && l3.skin === 0 && l3.light === 'sunset', 'legacy 2d-sunset is the classic look');
ok(choiceFromLegacy('nonsense') === null && choiceFromLegacy(undefined) === null, 'unknown legacy id is null');

// resolving
const r = (c, d) => resolveStyle(c, d);
eq(r({ mode: '3d' }, 'normal').char, 'smooth', '3D normal is smooth');
eq(r({ mode: '3d' }, 'blocky').char, 'blocky', 'auto picks blocky in 3D');
eq(r({ mode: '2d' }, 'blocky').char, 'blocky', 'auto picks blocky in 2D too');
eq(r({ mode: '2d' }, 'stick').char, 'stick', 'auto picks stick in 2D');
eq(r({ mode: '3d' }, 'stick').char, 'stick', 'auto picks stick in 3D');
eq(r({ mode: '2d', skin: 0 }, 'normal').char, undefined, '2D normal skin 0 is the classic figure');
eq(r({ mode: '2d', skin: 1 }, 'normal').char, 'cartoon', '2D normal skin 1 is cartoon');
eq(r({ mode: '2d', skin: 2 }, 'normal').char, 'cartoon', '2D normal skin 2 is comic (cartoon with outlines)');
eq(r({ mode: '2d', body: 'stick', skin: 1 }, 'blocky').body, 'stick', 'the user\'s own pick beats the prompt');
eq(r({ mode: '3d', body: 'auto' }, 'robot').body, 'normal', 'unknown detection falls back to normal');
eq(r({ mode: '3d', light: 'night' }, 'normal').look, 'night', 'lighting goes to look');
// every type has 3 looks in 2D and 3D, with a name and a hint
for (const b of BODIES) for (const m of ['2d', '3d']) { ok(SKINS[b][m].length === 3, `${b} ${m}: three looks`); for (const s of SKINS[b][m]) ok(s.name && s.hint.length > 20, `${b} ${m} ${s.name}: has a name and a hint`); }
for (const b of BODIES) for (const m of ['2d', '3d']) for (let k = 0; k < 3; k++) { const s = r({ mode: m, body: b, skin: k }, 'normal'); ok(s.label.includes(SKINS[b][m][k].name) && s.skin === k, `${b} ${m} ${k}: label`); }

// saved settings: new fields win, old single id still works, nothing at all gives the defaults
{
  const d = choiceFromSettings({}); ok(d.mode === '3d' && d.body === 'auto' && d.skin === 0 && d.light === 'auto', 'fresh install: 3D, Auto, first look, AI lighting');
  const n1 = choiceFromSettings({ dim: '2d', body: 'stick', skin: 2, light: 'night', styleId: '3d-day' }); ok(n1.mode === '2d' && n1.body === 'stick' && n1.skin === 2 && n1.light === 'night', 'new fields beat an old styleId');
  const o1 = choiceFromSettings({ styleId: 'toon-night' }); ok(o1.mode === '2d' && o1.skin === 1 && o1.light === 'night' && o1.body === 'auto', 'old Cartoon Night');
  const o2 = choiceFromSettings({ styleId: 'garbage' }); ok(o2.mode === '3d' && o2.body === 'auto', 'unknown old id falls back to the defaults');
  ok(choiceFromSettings(null).mode === '3d' && choiceFromSettings('x').skin === 0, 'junk settings do not throw');
  const w = choiceFromSettings({ dim: 'vr', body: 'robot', skin: 9, light: 'dusk' }); ok(w.mode === '3d' && w.body === 'auto' && w.skin === 2 && w.light === 'auto', 'bad values are repaired');
}

console.log(`body.test: ${n} checks passed`);
