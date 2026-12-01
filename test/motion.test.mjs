// Choreography ("beats"): characters that travel, fly, fight and fall.  Run: node test/motion.test.mjs
import assert from 'node:assert';
import fs from 'node:fs';
import { sanitizeScript } from '../public/js/ai.js';
import { EMOTES, pose, poseOf, blendPose, ONE_SHOT, MOVE_SPEED } from '../public/js/anim.js';
import { PLACES, BOUNDS, BEAT_MAX, cleanActs, hasActs, buildMotion, stateAt, framesAt, trailAt, impactsAt, shakeAt, motionOf } from '../public/js/motion.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const near = (a, b, e, m) => { assert.ok(Math.abs(a - b) <= e, `${m}: got ${a}, wanted ${b} ± ${e}`); n++; };
const D = 10;

// ---- the poses
for (const e of EMOTES) for (const t of [0, 0.05, 0.2, 0.5, 1, 3, 20]) {
  const P = pose(e, t);
  for (const k of ['y', 'yaw', 'lean', 'roll', 'pitch', 'hx', 'hy']) ok(Number.isFinite(P[k]), `${e}@${t}.${k} is a number`);
  for (const a of ['aL', 'aR', 'lL', 'lR']) for (const j of Object.keys(P[a])) ok(Number.isFinite(P[a][j]), `${e}@${t}.${a}.${j} is a number`);
}
ok(pose('fly', 0).pitch > 1 && pose('lie', 0).pitch < -1, 'flying is face down, lying is on the back');
ok(pose('strike', 0.26).aR.sw > pose('strike', 0).aR.sw + 0.4, 'a strike thrusts the arm forward');
ok(pose('kick', 0.33).lR.sw > pose('kick', 0).lR.sw + 0.8, 'a kick swings the leg out');
ok(pose('hit', 0.18).lean < -0.4, 'a hit throws the body back');
const bl = blendPose(pose('idle', 0), pose('fly', 0), 0.5); near(bl.pitch, 0.69, 0.01, 'blending halves the pitch'); ok(typeof bl.sit === 'boolean', 'blend keeps flags');
ok(poseOf({ emote: 'fly', blend: { emote: 'idle', t: 0, k: 0.5 } }, 1).pitch < pose('fly', 1).pitch, 'poseOf eases out of the previous action');
ok(poseOf({ emote: 'fly' }, 1).pitch === pose('fly', 1).pitch, 'no blend, no change');
ok(['strike', 'kick', 'hit', 'fall', 'getup', 'leap', 'slam'].every((e) => ONE_SHOT.has(e)), 'one-shot poses are flagged');

// ---- cleaning what the AI sends
const ids = ['a', 'b', 'c'];
const c1 = cleanActs([{ at: 0.5, do: 'run', to: 'left' }, { at: 0, do: 'idle' }, { at: 0.5, do: 'fly', to: [3, -2], alt: 4 }, { at: 0.8, do: 'nonsense' }, null, 5, { at: 2, do: 'kick', hit: 'b' }, { at: -1, do: 'wave', hit: 'a' }], ids, 'a');
ok(c1.length === 3 && c1[0].do === 'wave' && c1[0].at === 0 && !c1[0].hit, 'sorted by time, bad actions dropped, hitting yourself dropped; two at the same time keep the later: ' + JSON.stringify(c1));
ok(c1[1].do === 'fly' && c1[1].to[0] === 3 && c1[1].alt === 4, 'the later beat at 0.5 wins and keeps its place and height');
ok(c1[2].at === 1 && c1[2].hit === 'b', 'times clamp to 0..1, a real target is kept');
ok(cleanActs('x', ids, 'a') === undefined && cleanActs([], ids, 'a') === undefined && cleanActs([{ do: 'zzz' }], ids, 'a') === undefined, 'nothing usable gives no acts');
const c2 = cleanActs([{ at: 0, do: 'run', to: [999, -999], toward: 'zzz', alt: 99, hit: 'q', force: 'enormous', face: 'angry' }], ids, 'a', ['angry']);
ok(c2[0].to[0] === BOUNDS.x && c2[0].to[1] === BOUNDS.zMin && c2[0].alt === BOUNDS.alt && c2[0].toward === undefined && c2[0].hit === undefined && c2[0].force === undefined && c2[0].face === 'angry', 'places, heights clamp; unknown targets / force dropped');
ok(cleanActs([{ at: 0, do: 'run', to: 'nowhere' }], ids, 'a')[0].to === undefined, 'unknown place dropped');
ok(cleanActs(Array.from({ length: 60 }, (_, i) => ({ at: i / 60, do: 'idle' })), ids, 'a').length === BEAT_MAX, 'beats are capped');
ok(cleanActs([{ at: 0, do: 'run', toward: 'a' }], ids, 'a')[0].toward === undefined, 'cannot go toward yourself');
ok(hasActs({ chars: [{ id: 'a' }, { id: 'b', acts: [{ at: 0, do: 'run' }] }] }) && !hasActs({ chars: [{ id: 'a', acts: [] }] }) && !hasActs({}), 'hasActs');

// ---- a character with no acts: the old behaviour
{
  const M = buildMotion([{ id: 'a', emote: 'walk', move: 'toward', pos: 'center' }], D);
  const s0 = stateAt(M, 0, 0), s1 = stateAt(M, 0, D);
  near(s1.x, 0, 1e-6, 'a walker ends at its slot x'); near(s1.z, 0, 1e-6, 'a walker ends at its slot z'); ok(s0.z < -5, 'a walker "toward" starts far away: z=' + s0.z.toFixed(2));
  near(s1.yaw, 0, 1e-6, 'facing the camera'); ok(s1.emote === 'walk' || s1.emote === 'run', 'still walking');
  const M2 = buildMotion([{ id: 'a', emote: 'dance', pos: 'left' }, { id: 'b', emote: 'idle', pos: 'right' }], D);
  const a = stateAt(M2, 0, 3), b = stateAt(M2, 1, 3);
  ok(a.x === PLACES.left[0] && b.x === PLACES.right[0] && a.emote === 'dance' && a.alt === 0 && a.dir === 1 && b.dir === -1, 'a still character stays at its slot, facing the other one');
  const M3 = buildMotion([{ id: 'a' }, { id: 'b' }, { id: 'c' }], D);
  near(stateAt(M3, 0, 0).x, -2.2, 1e-9, 'with no slots, characters are spread out'); near(stateAt(M3, 2, 0).x, 2.2, 1e-9, '...evenly');
}

// ---- running somewhere
{
  const chars = [{ id: 'a', pos: 'left', emote: 'idle', acts: [{ at: 0, do: 'idle' }, { at: 0.2, do: 'run', to: 'far-right' }, { at: 0.8, do: 'idle' }] }];
  const M = buildMotion(chars, D);
  near(stateAt(M, 0, 0).x, PLACES.left[0], 1e-9, 'starts at its place');
  near(stateAt(M, 0, 2).x, PLACES.left[0], 1e-9, 'waits until the beat starts');
  const mid = stateAt(M, 0, 5), end = stateAt(M, 0, 8);
  ok(mid.x > PLACES.left[0] + 1 && mid.x < 5, 'moves across the scene: x=' + mid.x.toFixed(2));
  near(end.x, 5, 1e-9, 'arrives where it was sent'); near(stateAt(M, 0, 10).x, 5, 1e-9, 'and stays there');
  ok(mid.emote === 'run' || mid.emote === 'walk', 'moving = a stride');
  near(mid.yaw, Math.PI / 2, 0.05, 'faces the way it runs (right)');
  ok(end.emote === 'idle' && end.alt === 0, 'then stands');
  // the feet keep pace with the ground: the stride clock grows with distance
  const c1 = stateAt(M, 0, 4).clock, c2 = stateAt(M, 0, 6).clock; ok(c2 > c1, 'the stride clock advances');
  // a long run in a short beat is faster, so it stays a run; a short walk in a long beat becomes a stroll
  const fast = buildMotion([{ id: 'a', pos: 'far-left', acts: [{ at: 0, do: 'run', to: 'far-right' }] }], 2);
  ok(stateAt(fast, 0, 1).emote === 'run', 'ten metres in two seconds is a run');
  const slow = buildMotion([{ id: 'a', pos: 'left', acts: [{ at: 0, do: 'run', to: 'right' }] }], 8);
  ok(stateAt(slow, 0, 4).emote === 'walk', 'a "run" of two metres in eight seconds is drawn as a walk');
  const treadmill = buildMotion([{ id: 'a', pos: 'center', acts: [{ at: 0, do: 'run' }] }], 5);
  ok(stateAt(treadmill, 0, 2).emote === 'run' && !stateAt(treadmill, 0, 2).moving, 'running on the spot stays a run');
}

// ---- blending
{
  const M = buildMotion([{ id: 'a', pos: 'center', acts: [{ at: 0, do: 'idle' }, { at: 0.5, do: 'kick' }] }], D);
  const s = stateAt(M, 0, 5.05); ok(s.blend && s.blend.emote === 'idle' && s.blend.k < 0.6, 'an action eases in from the previous one');
  ok(stateAt(M, 0, 5.5).blend === null, '...and is clean afterwards');
  near(stateAt(M, 0, 5).clock, 0, 1e-9, 'one-shot poses start their clock at the beat');
  near(stateAt(M, 0, 5.4).clock, 0.4, 1e-9, 'and run it in real time');
}

// ---- flying
{
  const M = buildMotion([{ id: 'a', pos: 'left', acts: [{ at: 0, do: 'idle' }, { at: 0.2, do: 'fly', to: [4, -3], alt: 5 }, { at: 0.6, do: 'hover' }, { at: 0.8, do: 'idle' }] }], D);
  const a2 = stateAt(M, 0, 2), mid = stateAt(M, 0, 4), top = stateAt(M, 0, 6), land = stateAt(M, 0, 9.9);
  ok(a2.alt === 0, 'on the ground before taking off');
  ok(mid.alt > 0.5 && mid.alt < 5 && mid.emote === 'fly', 'climbing while flying');
  near(top.alt, 5, 1e-6, 'reaches the height it was told'); ok(top.emote === 'hover', 'hovering');
  ok(stateAt(M, 0, 7.5).alt > 4.9, 'keeps its height while hovering');
  ok(stateAt(M, 0, 8.5).alt > 0 && stateAt(M, 0, 8.5).alt < 5, 'comes down at the next ground beat');
  ok(land.alt === 0, 'lands');
  const plain = buildMotion([{ id: 'a', pos: 'center', acts: [{ at: 0, do: 'fly', to: 'far-right' }] }], 4);
  ok(stateAt(plain, 0, 3.95).alt >= 2.5, 'a fly with no height flies at a sensible height');
  const rise = buildMotion([{ id: 'a', pos: 'center', acts: [{ at: 0, do: 'fly', alt: 6 }] }], 4);
  ok(stateAt(rise, 0, 2).emote === 'hover' && stateAt(rise, 0, 4).alt === 6, 'rising straight up is a hover pose');
  const leap = buildMotion([{ id: 'a', pos: 'left', acts: [{ at: 0, do: 'leap', to: 'right' }] }], 2);
  ok(stateAt(leap, 0, 1).alt > 0.5 && stateAt(leap, 0, 0).alt < 0.01 && stateAt(leap, 0, 2).alt < 0.01, 'a leap is an arc that lands');
}

// ---- fighting
{
  // a flies at b and punches it; b is given no reaction on purpose
  const chars = [
    { id: 'a', pos: 'left', acts: [{ at: 0, do: 'idle' }, { at: 0.2, do: 'run', toward: 'b' }, { at: 0.5, do: 'strike', hit: 'b' }, { at: 0.9, do: 'idle' }] },
    { id: 'b', pos: 'right', acts: [{ at: 0, do: 'idle' }] },
  ];
  const M = buildMotion(chars, D);
  const arrive = stateAt(M, 0, 5);
  near(Math.hypot(arrive.x - 1.2, arrive.z - 0.15), 1.0, 0.01, 'stops a metre from its target (' + arrive.x.toFixed(2) + ')');
  near(arrive.yaw, Math.PI / 2, 0.1, 'and faces it');
  ok(M.impacts.length === 1 && Math.abs(M.impacts[0].t - 5.3) < 1e-6 && M.impacts[0].force === 'light', 'one blow lands 0.3s into the strike');
  const b0 = stateAt(M, 1, 5.2), b1 = stateAt(M, 1, 5.31), b2 = stateAt(M, 1, 5.9), b3 = stateAt(M, 1, 7);
  ok(b0.emote === 'idle' && b1.emote === 'hit', 'the victim reacts when the blow lands, by itself');
  ok(b2.x > 1.2 + 0.3, 'and is knocked away from the attacker: x=' + b2.x.toFixed(2));
  ok(b3.emote === 'idle' && b3.x > 1.6 && b3.alt === 0, 'then stands again, a step back');
  near(stateAt(M, 1, 5.6).yaw, -Math.PI / 2, 0.3, 'facing the attacker as it staggers');
  ok(impactsAt(M, 5.35).length === 1 && impactsAt(M, 5.0).length === 0 && impactsAt(M, 5.8).length === 0, 'the flash is only there at the moment of impact');
  ok(shakeAt(M, 5.31) > 0.3 && shakeAt(M, 5.0) === 0 && shakeAt(M, 6.5) === 0, 'the camera shakes only on impact');
  near(impactsAt(M, 5.35)[0].y, 1.05, 1e-9, 'the flash is at chest height');
}
{
  // a heavy blow knocks the victim down, and it stays down until its next beat
  const chars = [
    { id: 'a', pos: 'left', acts: [{ at: 0, do: 'strike', hit: 'b', force: 'heavy' }] },
    { id: 'b', pos: [0, 0].length && 'center', acts: [{ at: 0, do: 'idle' }, { at: 0.7, do: 'getup' }] },
  ];
  const M = buildMotion(chars, D);
  ok(stateAt(M, 1, 0.4).emote === 'fall' && stateAt(M, 1, 1.5).emote === 'lie', 'fall, then lie');
  ok(stateAt(M, 1, 0.68).alt > 0.3, 'flung through the air');
  ok(stateAt(M, 1, 3).emote === 'lie' && stateAt(M, 1, 6.9).emote === 'lie' && stateAt(M, 1, 7.2).emote === 'getup', 'stays down until its own next beat');
  ok(stateAt(M, 1, 3).x > 2.5, 'thrown several metres: x=' + stateAt(M, 1, 3).x.toFixed(2));
  ok(shakeAt(M, 0.31) > 0.7, 'heavy blows shake the camera harder');
  const slam = buildMotion([{ id: 'a', pos: 'left', acts: [{ at: 0, do: 'slam', hit: 'b' }] }, { id: 'b', pos: 'center', acts: [{ at: 0, do: 'idle' }] }], D);
  ok(slam.impacts[0].force === 'heavy' && slam.impacts[0].t > 0.45, 'a slam is heavy by default and lands late');
}
{
  // the victim already blocks / dodges: no extra reaction
  const base = (act) => buildMotion([{ id: 'a', pos: 'left', acts: [{ at: 0, do: 'strike', hit: 'b' }] }, { id: 'b', pos: 'center', acts: [{ at: 0, do: act }] }], D);
  const blk = base('block'); ok(stateAt(blk, 1, 0.4).emote === 'block' && stateAt(blk, 1, 3).x === 0, 'a blocker stays put');
  ok(blk.impacts.length === 1, '...but the blow still lands (sparks)');
  ok(stateAt(base('lie'), 1, 3).emote === 'lie', 'someone already down stays down');
  const run = buildMotion([{ id: 'a', pos: 'left', acts: [{ at: 0, do: 'strike', hit: 'b' }] }, { id: 'b', pos: 'right', acts: [{ at: 0, do: 'run', to: 'far-right' }] }], D);
  ok(stateAt(run, 1, 0.4).emote === 'hit', 'a runner is staggered...');
  ok(stateAt(run, 1, 2).emote === 'run' || stateAt(run, 1, 2).emote === 'walk', '...and carries on');
  near(stateAt(run, 1, D).x, 5, 1e-9, 'to where it was going');
}
{
  // two blows at once land; a blow that was still coming is knocked out by an earlier one
  const both = buildMotion([{ id: 'a', pos: 'left', acts: [{ at: 0, do: 'strike', hit: 'b' }] }, { id: 'b', pos: 'right', acts: [{ at: 0, do: 'strike', hit: 'a' }] }], D);
  ok(both.impacts.length === 2, 'both blows of a trade land when they are simultaneous');
  const first = buildMotion([{ id: 'a', pos: 'left', acts: [{ at: 0, do: 'strike', hit: 'b' }] }, { id: 'b', pos: 'right', acts: [{ at: 0, do: 'idle' }, { at: 0.02, do: 'kick', hit: 'a' }] }], D);
  ok(first.impacts.filter((i) => i.from === 'b').length === 0 && first.impacts.length === 1, 'whoever hits first stops the other blow: ' + JSON.stringify(first.impacts.map((i) => i.from)));
  const flyin = buildMotion([{ id: 'a', pos: 'far-left', acts: [{ at: 0, do: 'fly', toward: 'b', hit: 'b', force: 'heavy' }] }, { id: 'b', pos: 'far-right', acts: [{ at: 0, do: 'idle' }] }], 4);
  ok(flyin.impacts.length === 1 && flyin.impacts[0].t > 3.5, 'a flying charge lands when it arrives');
  ok(stateAt(flyin, 1, 3.9).emote === 'fall' || stateAt(flyin, 1, 3.9).emote === 'idle', 'and the victim goes down after');
}

// ---- general properties
{
  const chars = [
    { id: 'a', pos: 'left', acts: [{ at: 0, do: 'fly', to: 'far-right', alt: 4 }, { at: 0.4, do: 'strike', hit: 'b' }, { at: 0.6, do: 'kick', hit: 'b', force: 'heavy' }, { at: 0.8, do: 'run', toward: 'b' }] },
    { id: 'b', pos: 'right', acts: [{ at: 0, do: 'dodge' }, { at: 0.3, do: 'run', to: 'far-left' }, { at: 0.7, do: 'getup' }] },
    { id: 'c', pos: 'back-left', emote: 'panic' },
  ];
  const M = buildMotion(chars, D), M2 = buildMotion(JSON.parse(JSON.stringify(chars)), D);
  for (let t = 0; t <= D; t += 0.05) {
    const f = framesAt(M, t), g = framesAt(M2, t);
    ok(JSON.stringify(f) === JSON.stringify(g), 'the same script gives the same motion at ' + t.toFixed(2));
    for (const s of f) {
      ok(Number.isFinite(s.x) && Number.isFinite(s.z) && Number.isFinite(s.alt) && Number.isFinite(s.yaw) && Number.isFinite(s.clock), 'finite state at ' + t.toFixed(2));
      ok(Math.abs(s.x) <= BOUNDS.x + 1e-6 && s.z >= BOUNDS.zMin - 1e-6 && s.z <= BOUNDS.zMax + 1e-6 && s.alt >= -1e-9 && s.alt <= BOUNDS.alt + 1, 'inside the world at ' + t.toFixed(2));
      ok(EMOTES.includes(s.emote), 'a real pose: ' + s.emote);
    }
  }
  // movement is continuous: nobody teleports between two frames 1/60 s apart
  for (let i = 0; i < 3; i++) for (let t = 0; t < D - 0.02; t += 1 / 60) {
    const a = stateAt(M, i, t), b = stateAt(M, i, t + 1 / 60), step = Math.hypot(b.x - a.x, b.z - a.z, b.alt - a.alt);
    assert.ok(step < 0.45, `character ${i} jumps ${step.toFixed(2)} m at ${t.toFixed(2)}`); n++;
  }
  const tr = trailAt(M, 0, 5), now = stateAt(M, 0, 5), before = stateAt(M, 0, 4.5);
  ok(Math.abs(tr.x - now.x) <= Math.abs(before.x - now.x) + 1e-9 && Math.abs(tr.x - now.x) > 0 || now.x === before.x, 'the trail lags behind the character a little');
  // the cache gives the same object until the scene changes
  const scene = { chars: JSON.parse(JSON.stringify(chars)) };
  const m1 = motionOf(scene, D); ok(motionOf(scene, D) === m1, 'cached'); scene.chars[0].acts[0].do = 'run'; ok(motionOf(scene, D) !== m1, 'rebuilt when the acts change'); ok(motionOf(scene, D + 1) !== motionOf(scene, D), 'rebuilt when the length changes');
}
// odd input never throws
for (const bad of [[], [{ id: 'a', acts: [{ at: 0, do: 'run', toward: 'zzz', hit: 'yyy', to: 'qqq' }] }], [{ id: 'a', acts: [{ at: 0.5, do: 'strike', hit: 'a' }] }], [{ id: 'a', pos: 'moon', emote: 'nope', move: 'sideways' }], null]) {
  const M = buildMotion(bad, 0); ok(M.dur >= 0.5, 'a tiny scene still builds');
  for (let i = 0; i < M.tracks.length; i++) ok(Number.isFinite(stateAt(M, i, 0.2).x), 'odd input gives a position');
}

// ---- the sanitizer: acts and hold survive when they are good and are dropped when they are junk
{
  const lib = JSON.parse(fs.readFileSync(new URL('../public/data/library.json', import.meta.url), 'utf8'));
  ok(lib.emotes.includes('strike') && lib.emotes.includes('fly') && lib.positions.includes('far-left'), 'the shared library lists the new poses and places');
  const raw = { title: 'T', cast: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], scenes: [{ text: 'They fight.', hold: 9.5, chars: [
    { id: 'a', emote: 'run', pos: 'far-left', acts: [{ at: 0, do: 'run', toward: 'b' }, { at: 0.3, do: 'strike', hit: 'b', force: 'heavy' }, { at: 0.5, do: 'moonwalk' }, { at: 'x', do: 'idle' }, { at: 0.6, do: 'fly', to: [99, -99], alt: 99 }, { at: 0.2, do: 'strike', hit: 'zzz' }] },
    { id: 'b', emote: 'idle', pos: 'far-right', acts: 'nope' }] },
    { text: 'No acts here.', hold: 500, chars: [{ id: 'a', emote: 'talk' }] }, { text: 'Tiny hold.', hold: -3, chars: [{ id: 'a', emote: 'talk' }] }] };
  const out = sanitizeScript(JSON.parse(JSON.stringify(raw)), lib), A = out.scenes[0].chars[0], B = out.scenes[0].chars[1];
  ok(out.scenes[0].hold === 9.5, 'hold is kept'); ok(out.scenes[1].hold === 30, 'hold is capped at 30 s'); ok(!out.scenes[2].hold, 'a nonsense hold is dropped');
  ok(Array.isArray(A.acts) && A.acts.length >= 3, 'good beats are kept: ' + JSON.stringify(A.acts));
  ok(A.acts.every((b) => EMOTES.includes(b.do) && b.at >= 0 && b.at <= 1), 'every kept beat is a real pose at a real time');
  ok(A.acts.some((b) => b.do === 'strike' && b.hit === 'b' && b.force === 'heavy'), 'hit and force survive');
  ok(!A.acts.some((b) => b.hit === 'zzz'), 'a hit on someone who is not in the scene is dropped');
  const fl = A.acts.find((b) => b.do === 'fly'); ok(!fl || (Math.abs(fl.to[0]) <= BOUNDS.x && fl.alt <= BOUNDS.alt), 'places and heights are held inside the world');
  ok(!B.acts || B.acts.length === 0, 'a junk acts value is dropped');
  const again = sanitizeScript(JSON.parse(JSON.stringify(out)), lib); ok(JSON.stringify(again.scenes[0].chars[0].acts) === JSON.stringify(A.acts), 'sanitizing twice changes nothing');
}
ok(MOVE_SPEED.run > MOVE_SPEED.walk, 'run is faster than walk');
console.log(`motion.test: ${n} checks passed`);
