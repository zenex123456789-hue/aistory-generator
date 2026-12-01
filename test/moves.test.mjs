// Custom moves (keyframe animations the AI writes): validation, playing, flips about the body's middle, integration with poses and choreography.
// Run: node test/moves.test.mjs   (no browser needed)
import assert from 'node:assert';
import fs from 'node:fs';
import { cleanMoves, setMoves, getMoves, movesStamp, moveInfo, movePose, MOVE_LIMITS } from '../public/js/moves.js';
import { EMOTES, pose, poseOf, blendPose, isPose, isOneShot, defaultFace } from '../public/js/anim.js';
import { cleanActs, buildMotion, stateAt, motionOf, impactsAt } from '../public/js/motion.js';
import { sanitizeScript } from '../public/js/ai.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const near = (a, b, e, m) => { assert.ok(Math.abs(a - b) <= e, `${m}: got ${a}, wanted ${b} ± ${e}`); n++; };
const RESERVED = new Set(EMOTES);
const lib = JSON.parse(fs.readFileSync(new URL('../public/data/library.json', import.meta.url), 'utf8'));

const FLIP = { len: 0.9, pivot: 0.5, keys: [
  { t: 0, y: -0.3, lean: 0.3, lL: [0.9, 0], lR: [0.8, 0] },
  { t: 0.3, y: 0.8, pitch: -1.9, aL: [1.8, 0.4, 1.4] },
  { t: 0.65, y: 0.9, pitch: -4.7 },
  { t: 1, y: 0, pitch: -6.28, lean: 0, lL: [0, 0], lR: [0, 0], aL: [0, 0.08, 0] }] };

// ---- cleaning
{
  const m = cleanMoves({ Backflip: FLIP, 'Spin Kick!': { len: 0.7, keys: [{ yaw: 3 }, { yaw: 6.3 }] }, walk: FLIP, 'x': FLIP, '9lives': FLIP, '': FLIP, 'ok-one': { keys: [] }, 'bad': { keys: 'nope' }, 'nokeys': {} }, RESERVED, lib.faces);
  ok(Object.keys(m).join() === 'backflip,spin-kick,x' || Object.keys(m).join() === 'backflip,spin-kick', 'names are tidied; reserved, empty and malformed moves are dropped: ' + Object.keys(m));
  ok(!m.walk && !m['9lives'] && !m['ok-one'] && !m.bad && !m.nokeys, 'a built-in name, a name starting with a digit, no keys and bad keys are all refused');
  const b = m.backflip;
  ok(b.len === 0.9 && b.pivot === 0.5 && b.keys.length === 4 && b.hitAt === 0.5, 'a good move is kept: len, pivot, keys, default hitAt');
  ok(b.keys[1].lL[0] === 0.9 && b.keys[1].lR[0] === 0.8 && b.keys[1].y === 0.8 && b.keys[1].lean === 0.3, 'a field a key leaves out keeps the previous key\'s value');
  ok(b.keys[0].aL[1] === 0.08 && b.keys[0].pitch === 0 && b.keys[0].aR.length === 3 && b.keys[0].lR.length === 2, 'the first key starts from standing and every key is complete');
  const sk = m['spin-kick']; ok(sk.keys[0].t === 0 && sk.keys[1].t === 1, 'keys without times are spread evenly');
  // idempotent: cleaning a cleaned move changes nothing
  ok(JSON.stringify(cleanMoves(m, RESERVED, lib.faces)) === JSON.stringify(m), 'cleaning twice changes nothing');
}
{
  const wild = cleanMoves({ wild: { len: 99, pivot: 7, hitAt: -4, loop: 'yes', air: 1, face: 'not-a-face', keys: [
    { t: 5, y: 999, pitch: -999, yaw: 'x', aL: [99, -99, 99], aR: { sw: 1, sp: 1, el: 1 }, lL: 'no', hx: NaN },
    { t: -2, y: -999, roll: Infinity }, null, 7, 'k', { t: 0.5 }, { t: 0.5001, y: 1 }] } }, RESERVED, lib.faces).wild;
  ok(wild.len === MOVE_LIMITS.len[1] && wild.pivot === 1 && wild.hitAt === 0.05, 'len, pivot and hitAt are clamped');
  ok(!wild.loop && !wild.air && !wild.face, 'flags must be real booleans and faces real faces');
  ok(wild.keys.length === 3 && wild.keys[0].t === 0 && wild.keys[1].t === 0.5 && wild.keys[2].t === 1, 'times are clamped, junk keys dropped, near-duplicate times merged');
  const all = wild.keys.flatMap((k) => [k.y, k.pitch, k.roll, k.yaw, k.hx, ...k.aL, ...k.aR, ...k.lL, ...k.lR]);
  ok(all.every(Number.isFinite), 'every number is finite after cleaning');
  const k1 = wild.keys[2]; ok(k1.y === 4 && k1.pitch === -13 && k1.aL[0] === 3.4 && k1.aL[1] === 0 && k1.aL[2] === 2.6, 'values are clamped to what a body can do');
  ok(wild.keys[2].aR[0] === 1 && wild.keys[2].aR[1] === 1 && wild.keys[2].aR[2] === 1, 'an arm can also be written as { sw, sp, el }');
}
for (const bad of [null, undefined, 5, 'x', [], [1, 2], { a: null }, { a: { keys: [{}] } }, { a: { keys: [[1, 2]] } }]) { const r = cleanMoves(bad, RESERVED); ok(r && typeof r === 'object' && Object.values(r).every((m) => Array.isArray(m.keys) && m.keys.length), 'odd input never throws and never yields a broken move'); }
{ const many = {}; for (let i = 0; i < 30; i++) many['mv' + i] = { keys: [{ t: 0 }, { t: 1, y: 1 }] }; ok(Object.keys(cleanMoves(many, RESERVED)).length === MOVE_LIMITS.moves, 'at most ' + MOVE_LIMITS.moves + ' moves'); }
{ const long = { keys: Array.from({ length: 40 }, (_, i) => ({ t: i / 39, y: i / 39 })) }; ok(cleanMoves({ a: long }, RESERVED).a.keys.length === MOVE_LIMITS.keys, 'at most ' + MOVE_LIMITS.keys + ' keys'); }

// ---- the registry and the pose system
const moves = cleanMoves({ backflip: FLIP, 'spin-kick': { len: 0.7, hitAt: 0.45, face: 'angry', keys: [{ t: 0, lean: -0.1 }, { t: 0.45, yaw: -6.28, lR: [1.5, 0.1] }, { t: 1, yaw: -6.28, lR: [0, 0] }] },
  'dance-step': { len: 1, loop: true, keys: [{ t: 0, y: 0, aL: [0, 2, 0] }, { t: 0.5, y: 0.3, aL: [0, 2.8, 0] }] }, 'sky-spin': { len: 1, air: true, keys: [{ t: 0 }, { t: 1, yaw: 6.28 }] }, 'roll-away': { len: 0.6, evade: true, keys: [{ t: 0 }, { t: 1, roll: 6 }] } }, RESERVED, lib.faces);
ok(Object.keys(moves).length === 5, 'five test moves');
setMoves(moves);
ok(getMoves() === moves && !!movesStamp() && !!moveInfo('backflip') && !moveInfo('nothing') && !moveInfo('toString') && !moveInfo('__proto__'), 'the registry finds moves by name and nothing else');
const stamp1 = movesStamp(); setMoves(JSON.parse(JSON.stringify(moves))); ok(movesStamp() === stamp1, 'setting the same moves again changes nothing'); setMoves(undefined); ok(!moveInfo('backflip') && movesStamp() !== stamp1, 'clearing the moves forgets them'); setMoves(moves);
ok(isPose('backflip') && isPose('idle') && !isPose('moonwalk'), 'isPose knows built-in poses and custom moves');
ok(isOneShot('backflip') && !isOneShot('dance-step') && isOneShot('strike') && !isOneShot('walk'), 'a custom move plays once unless it loops');
ok(defaultFace('spin-kick') === 'angry' && defaultFace('backflip') === 'determined' && defaultFace('idle') === 'neutral', 'a move can pick its own face');

// every pose is finite and complete, at every time, including odd ones
for (const name of Object.keys(moves)) for (let t = -1; t < 12; t += 0.07) {
  const P = pose(name, t);
  for (const k of ['y', 'fz', 'yaw', 'lean', 'roll', 'pitch', 'hx', 'hy']) ok(Number.isFinite(P[k]), `${name}@${t.toFixed(2)}.${k} is a number`);
  for (const a of ['aL', 'aR']) for (const j of ['sw', 'sp', 'el']) ok(Number.isFinite(P[a][j]), `${name}.${a}.${j}`);
  for (const a of ['lL', 'lR']) for (const j of ['sw', 'sp']) ok(Number.isFinite(P[a][j]), `${name}.${a}.${j}`);
}
const idleKeys = Object.keys(pose('idle', 0)).join(), flipKeys = Object.keys(pose('backflip', 0.3)).join(); ok(idleKeys === flipKeys, 'a custom pose has exactly the fields a built-in one has (so it blends)');
{ const mid = blendPose(pose('idle', 0), pose('backflip', 0.3), 0.5); ok(Number.isFinite(mid.fz) && Number.isFinite(mid.pitch), 'a custom move blends with a built-in one'); const st = poseOf({ emote: 'backflip', blend: { emote: 'run', t: 1, k: 0.3 } }, 0.3); ok(Number.isFinite(st.y), 'poseOf blends from the previous action into a custom move'); }

// playing: exact on the keys, still before and after, smooth between
{
  const b = moves.backflip, key = (i) => b.keys[i];
  for (let i = 0; i < b.keys.length; i++) { const P = pose('backflip', key(i).t * b.len); near(P.pitch, key(i).pitch, 1e-6, 'the pose lands on key ' + i); }
  const end = pose('backflip', 5); near(end.pitch, -6.28, 1e-9, 'after the move it holds the last key'); near(end.y, 0, 1e-4, 'and stays landed'); near(pose('backflip', 0).pitch, 0, 1e-9, 'before it starts it holds the first key');
  let prev = pose('backflip', 0), maxStep = 0;
  for (let t = 1 / 120; t <= b.len; t += 1 / 120) { const P = pose('backflip', t); maxStep = Math.max(maxStep, Math.abs(P.pitch - prev.pitch), Math.abs(P.y - prev.y)); prev = P; }
  ok(maxStep < 0.15, 'a backflip turns smoothly, no jumps (biggest step per 1/120 s: ' + maxStep.toFixed(3) + ')');
  let mono = true, last = 0; for (let t = 0.05; t < b.len; t += 0.02) { const p = pose('backflip', t).pitch; if (p > last + 0.05) mono = false; last = p; } ok(mono, 'the flip keeps turning one way (no wobble backwards)');
  // the point the flip turns about stays put: pivot 0.5 means the middle of the body (0.9 m up) does not drift sideways
  for (let t = 0; t <= b.len; t += 0.03) { const P = pose('backflip', t), h = 0.5 * 1.8, z = P.fz + h * Math.sin(P.pitch), up = P.y + h * Math.cos(P.pitch); near(z, 0, 1e-9, 'the middle of the body does not drift forward or back at ' + t.toFixed(2)); ok(up >= h - 0.9, 'and the flip does not dig into the ground'); }
  const spin = pose('spin-kick', 0.45 * 0.7); near(spin.yaw, -6.28, 1e-6, 'a spin turns a full circle'); ok(pose('spin-kick', 0.3).fz === 0, 'no pivot means no shift');
  const d0 = pose('dance-step', 0.2), d1 = pose('dance-step', 1.2); near(d0.y, d1.y, 1e-9, 'a looping move repeats'); near(d0.aL.sp, d1.aL.sp, 1e-9, '...in every limb');
  const wrap = pose('dance-step', 0.999), start = pose('dance-step', 0); near(wrap.aL.sp, start.aL.sp, 0.01, 'a loop joins up at the seam');
}

// ---- choreography integration
{
  const chars = [{ id: 'a', emote: 'idle', pos: 'left', acts: [{ at: 0, do: 'idle' }, { at: 0.2, do: 'backflip' }, { at: 0.5, do: 'spin-kick', hit: 'b' }, { at: 0.8, do: 'dance-step' }] }, { id: 'b', emote: 'idle', pos: 'right', acts: [{ at: 0, do: 'idle' }] }];
  const clean = cleanActs([{ at: 0.2, do: 'backflip' }, { at: 0.4, do: 'moonwalk' }, { at: 0.6, do: 'Spin-Kick' }], ['a', 'b'], 'a', lib.faces, new Set(Object.keys(moves)));
  ok(clean && clean.length === 2 && clean[0].do === 'backflip' && clean[1].do === 'spin-kick', 'cleanActs accepts the script\'s own moves (any case) and still refuses unknown ones');
  ok(!cleanActs([{ at: 0, do: 'backflip' }], ['a'], 'a', lib.faces), 'without the move being defined, the beat is dropped');
  const D = 8, M = buildMotion(chars, D);
  const A = (t) => stateAt(M, 0, t);
  ok(A(2.0).emote === 'backflip' && A(4.5).emote === 'spin-kick' && A(7).emote === 'dance-step', 'a character does the custom moves at the right times');
  ok(Math.abs(A(2.4).clock - 0.8) < 0.01, 'a one-shot move is timed from its start');
  const poses = [2.2, 2.6, 4.5].map((t) => poseOf(A(t), A(t).clock)); ok(poses.every((P) => Number.isFinite(P.y) && Number.isFinite(P.pitch)), 'and draws at those moments');
  const hit = M.impacts.find((im) => true); ok(!!hit, 'a blow in a custom move lands'); near(hit.t, 0.5 * D + 0.45 * 0.7, 0.02, 'at the move\'s own hitAt (' + hit.t.toFixed(2) + ')');
  ok(stateAt(M, 1, hit.t + 0.2).emote === 'hit', 'and the victim reacts by themselves');
  // continuity of the world position through custom moves
  for (let t = 0; t < D - 0.02; t += 1 / 60) { const a = stateAt(M, 0, t), b = stateAt(M, 0, t + 1 / 60); assert.ok(Math.hypot(b.x - a.x, b.z - a.z, b.alt - a.alt) < 0.45); n++; }
  // air: keeps the height a flyer has; evade: not hit automatically
  const sky = buildMotion([{ id: 'a', pos: 'center', acts: [{ at: 0, do: 'fly', alt: 4 }, { at: 0.4, do: 'sky-spin' }] }], 6); near(stateAt(sky, 0, 4).alt, 4, 0.01, 'an "air" move keeps its height');
  const land = buildMotion([{ id: 'a', pos: 'center', acts: [{ at: 0, do: 'fly', alt: 4 }, { at: 0.4, do: 'dance-step' }] }], 6); ok(stateAt(land, 0, 5.5).alt < 0.5, 'other moves land');
  const ev = buildMotion([{ id: 'a', pos: 'left', acts: [{ at: 0, do: 'strike', hit: 'b' }] }, { id: 'b', pos: 'right', acts: [{ at: 0, do: 'roll-away' }] }], 4);
  ok(!['hit', 'fall'].includes(stateAt(ev, 1, 1.5).emote), 'an "evade" move is not knocked down automatically');
  ok(ev.impacts.length === 0, 'a dodged blow leaves no impact flash or sound');
  const hitB = buildMotion([{ id: 'a', pos: 'left', acts: [{ at: 0, do: 'strike', hit: 'b' }] }, { id: 'b', pos: 'right', acts: [{ at: 0, do: 'idle' }] }], 4);
  ok(hitB.impacts.length === 1, 'a blow that lands still flashes');
  // angles blend the short way: a move that ends on a full turn does not unwind into the next action
  { const a = { ...pose('idle', 0), pitch: -6.28, yaw: 6.28 }, b = pose('idle', 0), c = blendPose(a, b, 0.5); ok(Math.abs(c.pitch + 6.28) < 0.01 && Math.abs(c.yaw - 6.28) < 0.01, 'blending from a full turn to upright stays upright'); const d = blendPose({ ...b, pitch: -1 }, { ...b, pitch: 1 }, 0.5); near(d.pitch, 0, 1e-9, 'ordinary angles still mix'); }
  // the cache is rebuilt when the moves change
  const scene = { chars: JSON.parse(JSON.stringify(chars)) }, m1 = motionOf(scene, D); ok(motionOf(scene, D) === m1, 'cached'); setMoves({ ...moves, backflip: { ...moves.backflip, len: 1.5 } }); ok(motionOf(scene, D) !== m1, 'rebuilt when a move changes'); setMoves(moves);
}

// ---- the sanitizer
{
  const raw = { title: 'T', cast: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }],
    moves: { Backflip: FLIP, walk: FLIP, junk: 5 },
    scenes: [{ text: 'A flip.', hold: 6, chars: [{ id: 'a', emote: 'Backflip', pos: 'left', acts: [{ at: 0.1, do: 'backflip' }, { at: 0.5, do: 'strike', hit: 'b' }, { at: 0.7, do: 'unknown-move' }] }, { id: 'b', emote: 'idle', pos: 'right' }] }, { text: 'Next.', chars: [{ id: 'a', emote: 'nonsense' }] }] };
  const out = sanitizeScript(JSON.parse(JSON.stringify(raw)), lib);
  ok(Object.keys(out.moves).join() === 'backflip', 'the project keeps the cleaned moves');
  ok(out.scenes[0].chars[0].emote === 'backflip' && out.scenes[1].chars[0].emote === 'talk', 'a character can use a custom move as its emote; junk still falls back');
  ok(out.scenes[0].chars[0].acts.map((b) => b.do).join() === 'backflip,strike', 'beats use custom moves; unknown ones are dropped');
  ok(!sanitizeScript({ ...raw, moves: undefined }, lib).moves, 'no moves in the script: none in the project');
  ok(sanitizeScript({ ...raw, moves: undefined }, lib).scenes[0].chars[0].emote === 'talk', 'without the definition the name is just an unknown emote');
  const again = sanitizeScript(JSON.parse(JSON.stringify(out)), lib); ok(JSON.stringify(again.moves) === JSON.stringify(out.moves) && again.scenes[0].chars[0].emote === 'backflip', 'sanitizing twice changes nothing');
}
console.log(`moves.test: ${n} checks passed`);
