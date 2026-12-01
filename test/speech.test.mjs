// Dialogue: cleaning the lines, what a scene speaks and in what order, voice assignment, who is shown talking, and the sanitizer.
// Run: node test/speech.test.mjs   (no browser needed)
import assert from 'node:assert';
import fs from 'node:fs';
import { cleanLines, segmentsOf, segAt, profileOf, assignVoices, hasDialogue, MAX_LINES, LINE_MAX } from '../public/js/speech.js';
import { withSpeaker } from '../public/js/anim.js';
import { estimateDuration, timeWords } from '../public/js/overlay.js';
import { sanitizeScript } from '../public/js/ai.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const lib = JSON.parse(fs.readFileSync(new URL('../public/data/library.json', import.meta.url), 'utf8'));
const cast = [{ id: 'a', name: 'Huss' }, { id: 'b', name: 'Mia' }, { id: 'c', name: 'Coach Kim' }];

// ---- the voice types in the library
{
  const V = lib.castVoices;
  ok(Array.isArray(V) && V.length >= 6, 'the library has voice types');
  ok(new Set(V.map((v) => v.id)).size === V.length, 'their ids are unique');
  for (const v of V) {
    ok(lib.voices.some((x) => x.id === v.ai), `${v.id}: a real Gemini voice`);
    ok(lib.elevenVoices.some((x) => x.id === v.eleven), `${v.id}: a real ElevenLabs voice`);
    ok(v.pitch >= 0.5 && v.pitch <= 1.6 && v.label, `${v.id}: a device pitch and a label`);
  }
  ok(new Set(V.slice(0, 5).map((v) => v.ai)).size === 5, 'the first few voices handed out are all different');
}

// ---- cleaning lines
{
  const L = cleanLines([
    { who: 'a', text: 'Hello there.' }, { who: 'Mia', text: 'By name.' }, { who: 'coach kim', text: 'Name with other case.' },
    { who: 'a', text: 'Huss: Label in front.' }, { who: 'b', text: '"Quoted."' }, { who: 'zz', text: 'Nobody.' }, { who: 'a', text: '   ' }, { who: 'a' }, null, 5, { text: 'no who' },
    { id: 'b', text: 'Written as id.' }, { speaker: 'a', text: 'Written as speaker.' },
  ], cast);
  ok(L.map((l) => l.who + ':' + l.text).join('|') === 'a:Hello there.|b:By name.|c:Name with other case.|a:Label in front.|b:Quoted.|b:Written as id.|a:Written as speaker.', 'cleaned: ' + L.map((l) => l.who + ':' + l.text).join('|'));
  ok(cleanLines('nope', cast).length === 0 && cleanLines(undefined, cast).length === 0 && cleanLines([{ who: 'a', text: 'x' }], null).length === 0, 'junk in, no lines out');
  const many = cleanLines(Array.from({ length: 20 }, (_, i) => ({ who: 'a', text: 'line ' + i })), cast); ok(many.length === MAX_LINES, 'at most ' + MAX_LINES + ' lines');
  ok(cleanLines([{ who: 'a', text: 'x'.repeat(1000) }], cast)[0].text.length === LINE_MAX, 'long lines are cut');
  ok(JSON.stringify(cleanLines(L, cast)) === JSON.stringify(L), 'cleaning twice changes nothing');
}

// ---- what a scene speaks
{
  const sc = { text: 'The narration.', lines: [{ who: 'a', text: 'One.' }, { who: 'b', text: 'Two.' }] };
  ok(segmentsOf(sc, true).map((g) => (g.who || 'N') + ':' + g.text).join('|') === 'N:The narration.|a:One.|b:Two.', 'narrator first, then the lines');
  ok(segmentsOf(sc, false).map((g) => g.who).join() === 'a,b', 'narrator off: only the characters');
  ok(segmentsOf({ text: 'Only narration.' }, true).length === 1 && segmentsOf({ text: 'Only narration.' }, false).length === 0, 'no lines: the narrator is all there is (or silence)');
  ok(segmentsOf({ text: '', lines: [{ who: 'a', text: 'Hi' }] }, true).length === 1, 'a scene with no narration text speaks just its lines');
  ok(segmentsOf(null).length === 0 && segmentsOf({}).length === 0, 'nothing in, nothing out');
  ok(hasDialogue({ scenes: [{ text: 'x' }, sc] }) && !hasDialogue({ scenes: [{ text: 'x' }] }) && !hasDialogue(null), 'a project has dialogue when any scene has lines');
  const segs = [{ start: 0, dur: 2 }, { start: 2, dur: 1.5 }];
  ok(segAt(segs, 0).index === 0 && segAt(segs, 1.99).index === 0 && segAt(segs, 2).index === 1 && segAt(segs, 3.49).index === 1, 'finds the segment at a time');
  ok(segAt(segs, 3.5) === null && segAt(segs, -1) === null && segAt([], 1) === null, 'before and after: none');
}

// ---- voices
{
  const V = lib.castVoices, c = [{ id: 'a' }, { id: 'b' }, { id: 'c', voice: V[3].id }, { id: 'd', voice: 'nope' }];
  assignVoices(c, V);
  ok(c.every((x) => V.some((v) => v.id === x.voice)), 'everyone has a real voice');
  ok(c[2].voice === V[3].id, 'a voice that was chosen is kept');
  ok(new Set(c.map((x) => x.voice)).size === 4, 'those who had none get different ones');
  const again = JSON.stringify(c); assignVoices(c, V); ok(JSON.stringify(c) === again, 'assigning twice changes nothing');
  const big = Array.from({ length: 6 }, (_, i) => ({ id: 'x' + i })); assignVoices(big, V); ok(new Set(big.map((x) => x.voice)).size === 6, 'six characters, six voices');
  ok(profileOf(V, V[0].id) === V[0] && profileOf(V, 'zzz') === null && profileOf(undefined, 'a') === null, 'looking a voice type up');
  ok(assignVoices(null, V) === null && assignVoices(c, []) === c, 'harmless with nothing to work on');
}

// ---- who talks
{
  const talk = { emote: 'talk', face: 'smile' }, idle = { emote: 'idle', face: 'neutral' }, run = { emote: 'run', face: 'angry' };
  ok(withSpeaker(talk, 'a', undefined) === talk && withSpeaker(idle, 'a', null) === idle, 'no dialogue: poses are left alone');
  ok(withSpeaker(talk, 'a', 'a').emote === 'talk' && withSpeaker(idle, 'a', 'a').emote === 'talk', 'the speaker talks');
  ok(withSpeaker(talk, 'b', 'a').emote === 'idle' && withSpeaker(idle, 'b', 'a').emote === 'idle', 'the others listen');
  ok(withSpeaker(talk, 'a', '').emote === 'idle', 'nobody speaking: everyone is quiet');
  ok(withSpeaker(run, 'a', 'a') === run && withSpeaker(run, 'b', 'a') === run, 'a character who is doing something else keeps doing it');
  ok(withSpeaker(talk, 'b', 'a').face === 'smile', 'the face is not changed');
}

// ---- timing helpers
{
  ok(estimateDuration('Hi!', 1, 1.0, 0.3) < estimateDuration('Hi!'), 'a short line is shorter than a narration scene');
  ok(estimateDuration('Hi!', 1, 1.0, 0.3) >= 1.0, 'but not shorter than its minimum');
  ok(estimateDuration('one two three four five six seven eight nine ten', 1, 1, 0.3) > estimateDuration('one two', 1, 1, 0.3), 'longer lines take longer');
  ok(estimateDuration('A line.', 2, 1, 0.3) < estimateDuration('A line.', 1, 1, 0.3), 'faster speech is shorter');
  const w = timeWords('Give it back!', 1.5, 0.08, 0.2); ok(w.length === 3 && w[0].start >= 0.08 && w[2].end <= 1.3 + 1e-9, 'words fill the line');
}

// ---- the sanitizer
{
  const raw = { title: 'T', narrator: false, cast: [{ id: 'a', name: 'Huss', voice: 'deep-man' }, { id: 'b', name: 'Mia' }, { id: 'c', name: 'Coach', voice: 'robot-voice' }],
    scenes: [
      { text: 'Two friends argue.', chars: [{ id: 'a' }, { id: 'b' }], lines: [{ who: 'a', text: 'Huss: "Mine!"' }, { who: 'Mia', text: 'No way.' }, { who: 'zz', text: 'ghost' }, { who: 'a', text: '' }] },
      { text: '', chars: [{ id: 'a' }], lines: [{ who: 'a', text: 'Only a line, no narration.' }] },
      { text: '', chars: [{ id: 'a' }], lines: [{ who: 'zz', text: 'only a ghost' }] },
      { text: 'Plain.', chars: [{ id: 'a' }] }] };
  const out = sanitizeScript(JSON.parse(JSON.stringify(raw)), lib);
  ok(out.narrator === false, 'the narrator can be switched off by the script');
  ok(out.scenes.length === 3, 'a scene with neither narration nor a valid line is dropped: ' + out.scenes.length);
  ok(out.scenes[0].lines.map((l) => l.who + ':' + l.text).join('|') === 'a:Mine!|b:No way.', 'lines are cleaned');
  ok(out.scenes[1].text === '' && out.scenes[1].lines.length === 1, 'a scene of only dialogue is kept');
  ok(!out.scenes[2].lines, 'a scene without dialogue has no lines');
  ok(out.cast[0].voice === 'deep-man', 'a voice the AI chose is kept');
  ok(out.cast.every((c) => lib.castVoices.some((v) => v.id === c.voice)), 'every character ends up with a real voice (an unknown one is replaced)');
  ok(new Set(out.cast.map((c) => c.voice)).size === 3, 'and they are different');
  ok(!sanitizeScript({ ...raw, narrator: undefined }, lib).hasOwnProperty('narrator') && sanitizeScript({ ...raw, narrator: true }, lib).narrator === undefined, 'the narrator is on unless the script says otherwise');
  ok(sanitizeScript({ ...raw, narrator: 'off' }, lib).narrator === false, '"off" works too');
  const again = sanitizeScript(JSON.parse(JSON.stringify(out)), lib);
  ok(JSON.stringify(again.cast.map((c) => c.voice)) === JSON.stringify(out.cast.map((c) => c.voice)) && again.narrator === false && again.scenes[0].lines.length === 2, 'sanitizing twice changes nothing');
}
console.log(`speech.test: ${n} checks passed`);
