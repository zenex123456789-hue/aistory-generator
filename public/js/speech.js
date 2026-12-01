// Dialogue: characters speak their own lines.  Pure (no imports), so it is unit-tested in Node.
//
//   scene.lines    [ { who: <cast id>, text } ]  spoken in order, after the narration
//   project.narrator  false switches the narrator off: only the lines are spoken (and captioned)
//   cast[].voice   the id of one of the library's "castVoices" (a voice type that maps to a Gemini voice, an ElevenLabs voice and a device pitch)
//
// A scene is played as a list of "segments": the narration (if the narrator is on), then each line.

export const MAX_LINES = 8;
export const LINE_MAX = 240;

const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Tidies what an AI (or an editor) wrote: only real cast members speak, empty lines go, "Name: " prefixes and wrapping quotes are removed. */
export function cleanLines(raw, cast) {
  if (!Array.isArray(raw) || !Array.isArray(cast)) return [];
  const out = [];
  for (const l of raw) {
    if (!l || typeof l !== 'object') continue;
    const key = typeof l.who === 'string' ? l.who : typeof l.id === 'string' ? l.id : typeof l.name === 'string' ? l.name : typeof l.speaker === 'string' ? l.speaker : '';
    const c = cast.find((x) => x.id === key) || cast.find((x) => norm(x.name) && norm(x.name) === norm(key));   // the AI sometimes writes the name instead of the id
    if (!c || typeof l.text !== 'string') continue;
    let text = l.text.replace(/\s+/g, ' ').trim();
    for (const nm of [c.name, c.id]) if (nm && text.toLowerCase().startsWith(String(nm).toLowerCase() + ':')) text = text.slice(String(nm).length + 1).trim();
    text = text.replace(/^["“”«»]+|["“”«»]+$/g, '').trim().slice(0, LINE_MAX);
    if (!text) continue;
    out.push({ who: c.id, text });
    if (out.length >= MAX_LINES) break;
  }
  return out;
}

/** What is spoken in a scene, in order. who: null = the narrator. */
export function segmentsOf(scene, narrator = true) {
  const out = [];
  if (!scene) return out;
  const t = typeof scene.text === 'string' ? scene.text.trim() : '';
  if (narrator !== false && t) out.push({ who: null, text: t });
  if (Array.isArray(scene.lines)) for (const l of scene.lines) if (l && typeof l.text === 'string' && l.text.trim() && l.who) out.push({ who: l.who, text: l.text.trim() });
  return out;
}

/** The segment being spoken at time t (seconds into the scene): { index, seg }, or null before / after. segs: [{ start, dur }] */
export function segAt(segs, t) {
  if (!segs || !segs.length) return null;
  for (let i = 0; i < segs.length; i++) if (t >= segs[i].start && t < segs[i].start + segs[i].dur) return { index: i, seg: segs[i] };
  return null;
}

/** The voice type of a cast member (the library's castVoices entry), or null. */
export const profileOf = (profiles, voiceId) => (Array.isArray(profiles) && profiles.find((p) => p.id === voiceId)) || null;

/** Gives every cast member without a voice the next unused voice type (the library lists them so that neighbours sound different). Returns the cast it was given. */
export function assignVoices(cast, profiles) {
  if (!Array.isArray(cast) || !Array.isArray(profiles) || !profiles.length) return cast;
  const ids = new Set(profiles.map((p) => p.id)), used = new Set(cast.map((c) => c.voice).filter((v) => ids.has(v)));
  cast.forEach((c, i) => {
    if (ids.has(c.voice)) return;
    const free = profiles.find((p) => !used.has(p.id)) || profiles[i % profiles.length];
    c.voice = free.id; used.add(free.id);
  });
  return cast;
}

/** Does anyone in the project speak (any scene has lines)? */
export const hasDialogue = (project) => !!(project && Array.isArray(project.scenes) && project.scenes.some((s) => Array.isArray(s.lines) && s.lines.some((l) => l && l.text)));
