// Unit tests for the superpowers (powers.js): structure, every power at many moments and poses, the signature powers of the story-pack
// characters, how a script's "power" fields are validated, and that the library file, the AI guide and the screen effects agree.
// node test/powers.test.mjs
import fs from 'node:fs';
import { POWER_IDS, POWER_INFO, POWER_FX, SIGNATURE, powerState, powerFrame, isPower, resolvePower, recoloured, partsOn } from '../public/js/powers.js';
import { TEMPLATES, PACK_INFO } from '../public/js/packs.js';
import { sanitizeScript } from '../public/js/ai.js';

const lib = JSON.parse(fs.readFileSync(new URL('../public/data/library.json', import.meta.url), 'utf8'));
const fx = JSON.parse(fs.readFileSync(new URL('../public/data/effects.json', import.meta.url), 'utf8'));
const serverSrc = fs.readFileSync(new URL('../server.js', import.meta.url), 'utf8');
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL', m); } else if (process.env.VERBOSE) console.log('PASS', m); };
const HEX = /^#[0-9a-f]{6}$/i, finite = (xs) => xs.every((v) => typeof v === 'number' && Number.isFinite(v));
const ANCHORS = new Set(['head', 'torso', 'hips', 'handL', 'handR', 'root']), SHAPES = new Set(['sph', 'box', 'cyl', 'cone', 'prism', 'flat', 'fring', 'ring']);

// ---- structure ----
ok(POWER_IDS.length >= 30, `${POWER_IDS.length} powers (want 30+)`);
ok(new Set(POWER_IDS).size === POWER_IDS.length && POWER_IDS.every((id) => /^[a-z]+$/.test(id)), 'power ids are unique lowercase words');
ok(POWER_INFO.length === POWER_IDS.length && POWER_INFO.every((p) => p.name && p.note && p.note.length > 20 && p.fx), 'every power has a name, a description and a screen effect');
ok(POWER_IDS.every(isPower) && !isPower('nope') && !isPower('') && !isPower(null) && !isPower('toString') && !isPower('__proto__'), 'isPower accepts only real powers');
ok(JSON.stringify(lib.powers) === JSON.stringify(POWER_INFO), 'library.json lists exactly these powers (run npm run sync:library if this fails)');
ok(POWER_INFO.every((p) => fx.presets[p.fx] && fx.presets[p.fx].layers.length >= 3), 'every power has a ready-made screen-effect preset in effects.json');
ok(Object.keys(POWER_FX).every((id) => POWER_IDS.includes(id)), 'POWER_FX only names real powers');
ok(powerFrame('giant') > 1 && powerFrame('shrink') < 1 && powerFrame('fire') === 1 && powerFrame('nope') === 1, 'giant and shrink change the camera framing, nothing else does');
ok(serverSrc.includes('SUPERPOWERS') && serverSrc.includes('LIB_POWERS') && serverSrc.includes('allowedBlock'), 'the AI guide has a superpowers section');

// ---- every power, many moments and poses ----
const TIMES = [0, 0.05, 0.3, 0.9, 1.7, 2.9, 3.3, 3.5, 5.2, 11.8, 40];
const EMOTES = ['idle', 'talk', 'walk', 'run', 'dance', 'sit', 'wave', 'cheer', 'think', 'point'];
let maxParts = 0, bad = [];
for (const id of POWER_IDS) {
  let seenParts = 0;
  for (const t of TIMES) for (const em of EMOTES) {
    let s;
    try { s = powerState(id, t, em); } catch (e) { bad.push(`${id}@${t}/${em}: threw ${e.message}`); continue; }
    if (!s || s.id !== id || !Array.isArray(s.parts) || !s.mod) { bad.push(`${id}@${t}/${em}: no state`); continue; }
    seenParts = Math.max(seenParts, s.parts.length); maxParts = Math.max(maxParts, s.parts.length);
    for (const q of s.parts) {
      if (!ANCHORS.has(q.on)) bad.push(`${id}: bad anchor ${q.on}`);
      else if (!SHAPES.has(q.shape)) bad.push(`${id}: bad shape ${q.shape}`);
      else if (!Array.isArray(q.size) || q.size.length !== 3 || !finite(q.size) || q.size.some((v) => v < 0)) bad.push(`${id}@${t}: bad size ${JSON.stringify(q.size)}`);
      else if (!Array.isArray(q.pos) || q.pos.length !== 3 || !finite(q.pos)) bad.push(`${id}@${t}: bad pos ${JSON.stringify(q.pos)}`);
      else if (q.rot !== undefined && (!Array.isArray(q.rot) || q.rot.length !== 3 || !finite(q.rot))) bad.push(`${id}@${t}: bad rot`);
      else if (typeof q.color !== 'string' || !HEX.test(q.color)) bad.push(`${id}: bad colour ${q.color}`);
      else if (q.a !== undefined && !(q.a >= 0 && q.a <= 1)) bad.push(`${id}@${t}: bad alpha ${q.a}`);
      else if (q.glow !== undefined && typeof q.glow !== 'boolean') bad.push(`${id}: glow must be true or false`);
    }
    const m = s.mod;
    if (!finite([m.sx, m.sy, m.sz, m.lift, m.dx, m.alpha, m.lean, m.roll]) || m.sx <= 0 || m.sy <= 0 || m.sz <= 0 || m.alpha < 0 || m.alpha > 1) bad.push(`${id}@${t}: bad body modifiers ${JSON.stringify({ ...m, pose: !!m.pose })}`);
    if (m.pose !== null && typeof m.pose !== 'function') bad.push(`${id}: pose must be a function or null`);
    if (m.copies) for (const c of m.copies) if (!finite([c.dx, c.dz === undefined ? 0 : c.dz, c.a, c.dt]) || c.a < 0 || c.a > 1) bad.push(`${id}@${t}: bad afterimage ${JSON.stringify(c)}`);
    if (m.recolor) for (const k of ['skin', 'shirt', 'pants', 'hair', 'tint']) if (m.recolor[k] !== undefined && !HEX.test(m.recolor[k])) bad.push(`${id}: bad recolour ${k}`);
  }
  ok(seenParts >= 1 || ['invisible'].includes(id), `${id}: draws at least one glowing piece (${seenParts})`);
}
ok(bad.length === 0, `all ${POWER_IDS.length} powers x ${TIMES.length} moments x ${EMOTES.length} poses produce valid pieces and body changes: ${bad.slice(0, 4).join(' | ')}`);
ok(maxParts <= 120, `no power needs more than 120 pieces at once (max ${maxParts}), so frames stay fast`);

// ---- a frame depends only on time ----
const ser = (s) => JSON.stringify({ ...s, mod: { ...s.mod, pose: !!s.mod.pose } });
let same = true;
for (const id of POWER_IDS) for (const t of [0.4, 2.2, 7.7]) { powerState(id, 9.9, 'run'); if (ser(powerState(id, t, 'idle')) !== ser(powerState(id, t, 'idle'))) same = false; }
ok(same, 'a power is a pure function of time (scrubbing, playing and exporting look the same)');
let moves = 0;
for (const id of POWER_IDS) if (ser(powerState(id, 0.6, 'idle')) !== ser(powerState(id, 1.9, 'idle'))) moves++;
ok(moves >= POWER_IDS.length - 1, `${moves} of ${POWER_IDS.length} powers animate over time`);
ok(powerState('fire', 0, 'idle').k < powerState('fire', 1.5, 'idle').k && powerState('fire', 1.5, 'idle').k === 1, 'a power eases in over its first second');
ok(powerState('nope', 1, 'idle') === null, 'unknown power -> no state');

// ---- body powers ----
const at = (id, t = 1.6, em = 'idle') => powerState(id, t, em).mod;
ok(at('giant').sy > 1.5 && at('shrink').sy < 0.6, 'giant grows, shrink shrinks');
ok(at('flight').lift > 0.3, 'flight lifts the character off the ground');
ok(at('invisible').alpha < 0.4 && at('ghost').alpha < 1, 'invisible and ghost fade the body');
ok(at('metal').recolor && at('shadow').recolor, 'metal and shadow recolour the character');
ok(at('clone').copies && at('clone').copies.length >= 2 && at('speed').copies && at('speed').copies.length >= 2, 'clone and speed leave copies');
ok(powerState('flight', 1.6, 'idle').mod.pose && !powerState('flight', 1.6, 'run').mod.pose, 'a pose-changing power gives way when the character is running (calm poses only)');
ok(at('fire').sy === 1 && at('fire').lift === 0 && !at('fire').recolor, 'glow-only powers leave the body alone');
const rc = recoloured({ id: 'a', skin: '#111111', shirt: '#222222', pants: '#333333', hair: '#444444', hairStyle: 'short', accessory: 'none' }, { tint: '#abcdef' });
ok(rc.skin === '#abcdef' && rc.shirt === '#abcdef' && rc.accessory === 'none' && recoloured({ a: 1 }, null).a === 1, 'recoloured: a tint repaints the body, nothing else; no recolour = same character');
ok(partsOn(powerState('fire', 1.2, 'idle').parts, 'handR').every((q) => q.on === 'handR') && partsOn(powerState('fire', 1.2, 'idle').parts, 'handR').length >= 1, 'fire puts flames on the hands');
ok(powerState('earth', 1.5, 'idle').parts.some((q) => q.on === 'root') && powerState('forcefield', 1.5, 'idle').parts.some((q) => q.shape === 'ring' || q.shape === 'sph'), 'ground and bubble powers use root / sphere pieces');
ok(powerState('teleport', 0.5, 'idle').mod.alpha === 1 && POWER_IDS.some((id) => [0.2, 1.1, 1.7, 2.5, 3.1].some((t) => powerState(id, t, 'idle').mod.alpha < 0.5)), 'some powers fade or hide the body at moments of the cycle (teleport)');

// ---- signature powers of the pack characters ----
const tIds = Object.keys(TEMPLATES), withPower = tIds.filter((id) => TEMPLATES[id].power);
ok(Object.keys(SIGNATURE).every((id) => TEMPLATES[id]), 'every signature power belongs to a real pack character');
ok(Object.values(SIGNATURE).every(isPower), 'every signature is a real power');
ok(withPower.length >= tIds.length - 1 && withPower.every((id) => TEMPLATES[id].power === SIGNATURE[id]), `${withPower.length} of ${tIds.length} pack characters carry their signature power`);
ok(new Set(Object.values(SIGNATURE)).size >= 25, `${new Set(Object.values(SIGNATURE)).size} different powers are used as signatures`);
ok(PACK_INFO.every((p) => p.characters.every((c) => c.power === undefined || isPower(c.power))) && PACK_INFO.some((p) => p.characters.some((c) => c.power)), 'the pack listing shows each character\'s power');
const bySt = { fire: 'veil-scout', lightning: 'voltcourier', speed: 'pulse-sprinter', healing: 'healer-sprite', metal: 'brass-automaton' };
ok(Object.entries(bySt).every(([pw, id]) => SIGNATURE[id] === pw), 'spot-check: signature powers fit their characters');

// ---- resolving ----
ok(resolvePower('fire', {}) === 'fire' && resolvePower('signature', { power: 'ice' }) === 'ice' && resolvePower('signature', {}) === null && resolvePower('signature', null) === null && resolvePower('bogus', { power: 'ice' }) === null && resolvePower(undefined, { power: 'ice' }) === null, 'resolvePower: a named power, "signature", and nothing else');

// ---- scripts ----
const base = (cast, chars) => ({ cast, scenes: [{ text: 'hi', chars: chars || [{ id: 'a' }] }] });
let s = sanitizeScript(base([{ id: 'a' }], [{ id: 'a', power: 'fire' }]), lib);
ok(s.scenes[0].chars[0].power === 'fire', 'script: a scene character can have a power');
s = sanitizeScript(base([{ id: 'a' }], [{ id: 'a', power: '  Ice ' }]), lib);
ok(s.scenes[0].chars[0].power === 'ice', 'script: the power name is trimmed and lowercased');
s = sanitizeScript(base([{ id: 'a' }], [{ id: 'a', power: 'mind-reading' }]), lib);
ok(!('power' in s.scenes[0].chars[0]), 'script: an invented power is dropped (nothing broken, no empty field)');
s = sanitizeScript(base([{ id: 'a' }], [{ id: 'a', power: 42 }]), lib);
ok(!('power' in s.scenes[0].chars[0]), 'script: a non-text power is dropped');
s = sanitizeScript(base([{ id: 'a' }], [{ id: 'a' }]), lib);
ok(!('power' in s.scenes[0].chars[0]), 'script: no power stays no power');
s = sanitizeScript(base([{ id: 'a' }], [{ id: 'a', power: 'signature' }]), lib);
ok(s.scenes[0].chars[0].power === 'signature', 'script: "signature" is kept for the cast member to resolve');
s = sanitizeScript(base([{ id: 'a', power: 'lightning' }]), lib);
ok(s.cast[0].power === 'lightning', 'script: a cast member can have a signature power');
s = sanitizeScript(base([{ id: 'a', power: 'telepathy' }]), lib);
ok(!('power' in s.cast[0]), 'script: an invented signature power is dropped');
s = sanitizeScript(base([{ id: 'a', template: 'veil-scout' }]), lib);
ok(s.cast[0].power === 'fire', 'script: a template brings its signature power');
s = sanitizeScript(base([{ id: 'a', template: 'veil-scout', power: 'ice' }]), lib);
ok(s.cast[0].power === 'ice', 'script: the AI may give a template character a different signature power');
s = sanitizeScript(base([{ id: 'a', template: 'veil-scout', power: 'nonsense' }]), lib);
ok(s.cast[0].power === 'fire', 'script: a bad power on a template character falls back to the template\'s');
s = sanitizeScript(base([{ id: 'a', template: 'campus-friend' }]), lib);
ok(!('power' in s.cast[0]), 'script: a template without a power gives none');
const again = sanitizeScript(JSON.parse(JSON.stringify(s)), lib);
ok(JSON.stringify(again.cast) === JSON.stringify(s.cast), 'script: sanitising twice changes nothing');
s = sanitizeScript(base([{ id: 'a', template: 'veil-scout' }, { id: 'b' }], [{ id: 'a', power: 'signature' }, { id: 'b', power: 'giant' }]), lib);
ok(s.scenes[0].chars.length === 2 && s.scenes[0].chars[0].power === 'signature' && s.scenes[0].chars[1].power === 'giant', 'script: two characters in a scene keep their own powers');

console.log(fail ? `\n${fail} of ${n} FAILED` : `powers.test: all ${n} checks passed (${POWER_IDS.length} powers, ${withPower.length} signature characters)`);
process.exit(fail ? 1 : 0);
