// Client for the built-in AI (served by this app's own server; the key never reaches the browser)
// plus strict validation of whatever the AI returns, and an offline fallback writer.
import { TEMPLATES } from './packs.js';
import { POWER_IDS } from './powers.js';
import { sanitizeDesign, sanitizeScenery, sanitizeProp, sceneryKey } from './design.js';
import { cleanSceneFx, cleanProjectEffects, suggestedSfx } from './fx-schema.js';
import { cleanSceneGraphics, cleanBanner, cleanEmphasis } from './gfx-schema.js';
import { cleanActs, PLACE_NAMES } from './motion.js';
import { cleanMoves } from './moves.js';
import { cleanLines, assignVoices } from './speech.js';
import { SIZE_IDS, applyFeatures } from './sizes.js';

let LIB = null;
export async function loadLibrary() {
  if (!LIB) {
    const get = (u) => fetch(u, { cache: 'no-cache' }).then(r => r.json());
    const [lib, effects, graphics] = await Promise.all([get('/data/library.json'), get('/data/effects.json').catch(() => null), get('/data/graphics.json').catch(() => null)]);
    LIB = { ...lib, effects, graphics };       // effects = the building blocks and presets (public/data/effects.json); graphics = on-screen infographic types (public/data/graphics.json)
  }
  return LIB;
}

async function post(path, body, ms = 90000) {
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), ms);
  let res;
  try {
    res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
  } catch (e) {
    throw new Error(e && e.name === 'AbortError' ? 'The AI took too long. Try again.' : 'Could not reach the app server. Check your connection.');
  } finally { clearTimeout(timer); }
  let data = {};
  try { data = await res.json(); } catch { /* non-JSON error page */ }
  if (!res.ok) { const err = new Error(data.error || `Request failed (${res.status})`); err.code = data.code; err.status = res.status; if (data.retryAfter) err.retryAfter = data.retryAfter; throw err; }
  return data;
}

export async function health() {
  try { const r = await fetch('/api/health', { cache: 'no-store' }); return await r.json(); } catch { return { ok: false, ai: false, tts: false }; }
}
export const fetchIdeas = (topic) => post('/api/ideas', { topic }).then(d => d.ideas);
// refs = { images: [jpeg data URLs], imageNotes: [short labels] } from the reference tray (see refs.js); optional
// ---- long AI requests run as background jobs on the server -------------------------------------------------------
// A phone may put the page to sleep (or throw it away) when the person switches to another app. The server keeps the job
// going, and the job id is saved here, so the app can ask for the result again when it is opened or comes back to the front.
const JOB_KEY = 'ass.job.v1', JOB_MAX_AGE = 38 * 60 * 1000;
export function pendingJob() {
  try { const j = JSON.parse(localStorage.getItem(JOB_KEY) || 'null'); return j && j.id && Date.now() - j.startedAt < JOB_MAX_AGE ? j : null; } catch { return null; }
}
const saveJob = (j) => { try { localStorage.setItem(JOB_KEY, JSON.stringify(j)); } catch { /* storage full or blocked */ } };
export const clearJob = () => { try { localStorage.removeItem(JOB_KEY); } catch { /* ignore */ } };
const jobError = (msg, code, status) => { const e = new Error(msg || 'The AI failed. Try again.'); e.code = code; e.status = status; return e; };

/** Asks for a job's result until it is ready. Being offline or asleep is not a failure: it keeps asking (and asks again at once when the app comes back). */
export function waitForJob(id, startedAt = Date.now(), onTick) {
  return new Promise((resolve, reject) => {
    let stopped = false, timer = null, busyAt = 0, polls = 0;
    const finish = (fn, v) => {
      if (stopped) return; stopped = true; clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); window.removeEventListener('pageshow', wake);
      fn(v);
    };
    const poll = async () => {
      if (stopped || (busyAt && Date.now() - busyAt < 20000)) return;
      busyAt = Date.now(); clearTimeout(timer); polls++;
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 15000);
      try {
        const res = await fetch('/api/job/' + encodeURIComponent(id), { cache: 'no-store', signal: ctl.signal });
        let d = {}; try { d = await res.json(); } catch { /* not JSON */ }
        if (res.status === 404 || d.status === 'gone') return finish(reject, jobError(d.error || 'The video was lost. Try again.', 'job_gone', 404));
        if (res.ok && d.status === 'done') return finish(resolve, d.script);
        if (res.ok && d.status === 'error') return finish(reject, jobError(d.error, d.code, d.http));
        if (onTick) onTick(Math.round((Date.now() - startedAt) / 1000));
      } catch { /* offline, or the page was asleep: ask again */ }
      finally { clearTimeout(to); busyAt = 0; }
      if (stopped) return;
      if (Date.now() - startedAt > JOB_MAX_AGE) return finish(reject, jobError('This took too long. Try again.', 'timeout'));
      timer = setTimeout(poll, document.hidden ? 6000 : Math.min(2000, 500 + polls * 400));   // quick at first, then every 2 s
    };
    const wake = () => { if (!document.hidden) poll(); };
    document.addEventListener('visibilitychange', wake); window.addEventListener('online', wake); window.addEventListener('pageshow', wake);
    poll();
  });
}
/** Waits for a job that was already started (also used to pick one up again after the page was reloaded). */
export async function finishJob(id, startedAt, onTick) {
  try { const script = await waitForJob(id, startedAt, onTick); return sanitizeScript(script, await loadLibrary()); }
  finally { clearJob(); }
}
async function runJob(path, body, kind, meta, onTick) {
  const d = await post(path, { ...body, job: true }, 60000);
  if (!d.job) return sanitizeScript(d.script, await loadLibrary());     // an older server answered straight away
  const startedAt = Date.now();
  saveJob({ id: d.job, kind, startedAt, ...meta });
  return finishJob(d.job, startedAt, onTick);
}
const refPart = (refs) => (refs && refs.images && refs.images.length ? refs : {});
// refs = { images: [jpeg data URLs], imageNotes: [short labels] } from the reference tray (see refs.js); optional
// how = { mode: '3d' | '2d' | 'cartoon', figure: 'normal' | 'blocky' | 'stick' }: how the video will be drawn, so the AI writes a script that suits it
const howPart = (how) => (how && typeof how === 'object' ? { ...(how.mode ? { mode: how.mode } : {}), ...(how.figure ? { figure: how.figure } : {}) } : {});
export const writeScript = (idea, length, how, refs, meta, onTick) => runJob('/api/script', { idea, length, ...howPart(how), ...refPart(refs) }, 'script', meta, onTick);
export const reviseScript = (script, instruction, refs, meta, onTick, how) => runJob('/api/revise', { script: stripForAI(script), instruction, ...howPart(how), ...refPart(refs) }, 'revise', meta, onTick);
export const fetchTts = (text, voice, provider = 'gemini') => post('/api/tts', { text, voice, provider }, 60000);

// The AI sees each distinct background once (as "places") instead of repeating it in every scene.
function stripForAI(s) {
  const places = {}, keys = new Map();
  const scenes = s.scenes.map(({ id, scenery, ...r }) => {
    if (scenery) {
      const k = sceneryKey(scenery);
      if (!keys.has(k)) { const pid = 'p' + (keys.size + 1); keys.set(k, pid); places[pid] = scenery; }
      r.place = keys.get(k);
    }
    return r;
  });
  const cast = s.cast.map((c) => (c.design && c.design.parts && c.design.parts.some((p) => p.gen) ? { ...c, design: { ...c.design, parts: c.design.parts.filter((p) => !p.gen) } } : c));   // pieces made from features are rebuilt, not sent back
  const out = { title: s.title, cast, scenes };
  if (keys.size) out.places = places;
  if (s.effects && Object.keys(s.effects).length) out.effects = s.effects;     // the script's own invented effects
  if (s.moves && Object.keys(s.moves).length) out.moves = s.moves;           // the script's own keyframe animations
  if (s.captions) out.captions = s.captions;
  if (s.narrator === false) out.narrator = false;
  if (s.banner) out.banner = s.banner;
  return out;
}

// ---------- validation ----------
const HEX = /^#[0-9a-fA-F]{6}$/;
const rid = () => Math.random().toString(36).slice(2, 9);
const INSIDES = ['lungs', 'heart', 'brain', 'skeleton', 'stomach'];
const pick = (v, list, def) => (list.includes(v) ? v : def);
const col = (v, def) => (typeof v === 'string' && HEX.test(v.trim()) ? v.trim() : def);
const txt = (v, max, def = '') => (typeof v === 'string' ? v.trim().slice(0, max) : def);
const SHIRT_DEFAULTS = ['#3d5bd9', '#e86fa4', '#e8453c', '#2f9e6e', '#f2b632', '#7a5cd6'];
const PANTS_DEFAULTS = ['#2a3a9c', '#4b3a5c', '#2b3350', '#3b3b44', '#51493e', '#2f4a6b'];
const SKIN_DEFAULTS = ['#f2c9a0', '#d9a073', '#8a5a3c', '#f6d7b8', '#b9784f'];
const HAIR_DEFAULTS = ['#4a2f1b', '#2b1a12', '#1a1a1a', '#b9892b', '#7a3b1b'];

export function newCastMember(lib, i = 0, name = 'Character') {
  return { id: 'c' + rid(), name, skin: SKIN_DEFAULTS[i % 5], hair: HAIR_DEFAULTS[i % 5], hairStyle: lib.hairStyles[i % lib.hairStyles.length], shirt: SHIRT_DEFAULTS[i % 6], pants: PANTS_DEFAULTS[i % 6], accessory: 'none', shirtText: '' };
}
export function newScene(lib, castId, text = '') {
  return { id: rid(), text, setting: 'street', time: 'day', shot: 'medium', camera: 'static', chars: castId ? [{ id: castId, emote: 'talk', face: 'smile', pos: 'center', move: 'none' }] : [], props: [], crowd: false, hud: null, sfx: 'none', shadowTwin: false };
}

export function sanitizeScript(raw, lib) {
  if (!raw || typeof raw !== 'object') throw new Error('The AI answer was empty. Try again.');
  const cast = [];
  const seen = new Set(), voiceIds = (lib.castVoices || []).map((v) => v.id);
  (Array.isArray(raw.cast) ? raw.cast : []).slice(0, 6).forEach((c, i) => {
    if (!c || typeof c !== 'object') return;
    let id = txt(c.id, 12) || ('c' + i);
    while (seen.has(id)) id += 'x';
    seen.add(id);
    // "template": one of the story packs' ready-made characters (packs.js). It supplies the whole look; any field the AI also writes wins.
    const tpl = typeof c.template === 'string' ? TEMPLATES[c.template.trim().toLowerCase()] || null : null, T = tpl || {};
    cast.push({
      id, name: txt(c.name, 24, tpl ? tpl.name : 'Character ' + (i + 1)),
      skin: col(c.skin, T.skin || SKIN_DEFAULTS[i % 5]), hair: col(c.hair, T.hair || HAIR_DEFAULTS[i % 5]),
      hairStyle: pick(c.hairStyle, lib.hairStyles, T.hairStyle || 'short'), shirt: col(c.shirt, T.shirt || SHIRT_DEFAULTS[i % 6]), pants: col(c.pants, T.pants || PANTS_DEFAULTS[i % 6]),
      accessory: pick(c.accessory, lib.accessories, T.accessory || 'none'), shirtText: txt(c.shirtText, 5, T.shirtText || ''),
      voice: pick(c.voice, voiceIds, null) ? c.voice : undefined,      // how this character sounds when it speaks (a library "castVoices" id)
    });
    const sig = pick(typeof c.power === 'string' ? c.power.trim().toLowerCase() : '', POWER_IDS, T.power || null); if (sig) cast[cast.length - 1].power = sig;   // the character's signature power (a scene's "power": "signature" uses it)
    const mine = c.design && typeof c.design === 'object' ? c.design : null;
    const sz = typeof c.size === 'string' ? c.size.trim().toLowerCase() : '', size = SIZE_IDS.includes(sz) && sz !== 'adult' ? sz : null;      // "kid", "giant", "monster"... (sizes.js): proportions, not just a scale
    const design = sanitizeDesign(tpl ? { ...tpl.design, ...(mine || {}) } : mine, lib, size);
    if (size) cast[cast.length - 1].size = size;
    if (design) { cast[cast.length - 1].design = design; applyFeatures(cast[cast.length - 1]); }    // horns, fangs, tails... as pieces coloured for this character
  });
  if (!cast.length) cast.push(newCastMember(lib, 0, 'Hero'));
  assignVoices(cast, lib.castVoices);      // anyone the AI gave no voice gets the next unused one, so characters do not all sound alike
  const ids = cast.map(c => c.id);
  const places = {};
  if (raw.places && typeof raw.places === 'object') for (const [k, v] of Object.entries(raw.places).slice(0, 12)) { const sc = sanitizeScenery(v, lib); if (sc) places[k] = sc; }
  const schema = lib.effects || null;
  const effects = schema ? cleanProjectEffects(raw.effects, schema) : {};
  const moves = cleanMoves(raw.moves, new Set(lib.emotes || []), lib.faces), moveNames = new Set(Object.keys(moves));   // the AI's own keyframe animations (moves.js)
  const scenes = (Array.isArray(raw.scenes) ? raw.scenes : []).slice(0, 24).map((s) => {
    s = s && typeof s === 'object' ? s : {};
    const used = new Set();
    const chars = (Array.isArray(s.chars) ? s.chars : []).slice(0, 3).map((c, i) => {
      c = c && typeof c === 'object' ? c : {};
      let id = ids.includes(c.id) ? c.id : ids[i % ids.length];
      if (used.has(id)) id = ids.find(x => !used.has(x)) || id;
      used.add(id);
      const pw = typeof c.power === 'string' ? c.power.trim().toLowerCase() : '';
      return { id, emote: typeof c.emote === 'string' && moveNames.has(c.emote.toLowerCase().trim()) ? c.emote.toLowerCase().trim() : pick(c.emote, lib.emotes, 'talk'), face: pick(c.face, lib.faces, 'neutral'), pos: pick(c.pos, lib.positions, 'center'), move: pick(c.move, lib.moves, 'none'), ...(pick(c.inside, lib.insides || INSIDES, null) ? { inside: c.inside } : {}), ...(pw === 'signature' || POWER_IDS.includes(pw) ? { power: pw } : {}) };
    });
    const sceneIds = chars.map((c) => c.id);        // choreography: timed beats that make characters travel, fly and fight (motion.js)
    chars.forEach((c, i) => { const rawChar = Array.isArray(s.chars) ? s.chars[i] : null; const acts = rawChar && cleanActs(rawChar.acts, sceneIds, c.id, lib.faces, moveNames); if (acts) c.acts = acts; });
    const readout = s.hud && s.hud.style === 'readout';   // minimal documentary readout: a small label, a big value, a tiny line under it
    const hud = s.hud && typeof s.hud === 'object' && (s.hud.label || s.hud.value)
      ? { label: txt(s.hud.label, readout ? 26 : 14), value: txt(s.hud.value, readout ? 22 : 18), progress: Math.max(0, Math.min(1, Number(s.hud.progress) || 0)), ...(readout ? { style: 'readout', sub: txt(s.hud.sub, 42) } : {}) } : null;
    const scenery = (typeof s.place === 'string' && places[s.place] ? JSON.parse(JSON.stringify(places[s.place])) : null) || sanitizeScenery(s.scenery, lib);
    const lines = cleanLines(s.lines, cast);      // what the characters say (dialogue.js / speech.js)
    const out = {
      id: rid(), text: txt(s.text, 600), setting: pick(s.setting, lib.settings, 'street'), time: pick(s.time, lib.times, 'day'), shot: pick(s.shot, lib.shots, 'medium'),
      camera: pick(s.camera, lib.cameras, 'static'), chars, props: (Array.isArray(s.props) ? s.props : []).map(p => sanitizeProp(p, lib)).filter(Boolean).slice(0, 3),
      crowd: s.crowd === true, hud, sfx: pick(s.sfx, lib.sfx, 'none'), shadowTwin: s.shadowTwin === true,
    };
    if (lines.length) out.lines = lines;
    const fx = schema ? cleanSceneFx(s.fx, schema, effects) : [];
    if (fx.length) {
      out.fx = fx;
      if (s.sfx === undefined) { const sg = suggestedSfx(fx, schema); if (lib.sfx.includes(sg)) out.sfx = sg; }   // a preset can bring its own sound
    }
    const pace = cleanPace(s.pace); if (pace) out.pace = pace;
    const hold = Number(s.hold); if (Number.isFinite(hold) && hold >= 1) out.hold = Math.min(30, Math.round(hold * 10) / 10);   // an action scene may run longer than its narration
    const graphics = lib.graphics ? cleanSceneGraphics(s.graphics, lib.graphics) : []; if (graphics.length) out.graphics = graphics;
    const emphasis = cleanEmphasis(s.emphasis); if (emphasis.length) out.emphasis = emphasis;
    if (scenery) out.scenery = scenery;
    return out;
  }).filter(s => s.text || (s.lines && s.lines.length));
  if (!scenes.length) throw new Error('The AI did not return any scenes. Try again.');
  const format = String(raw.format || '').toLowerCase().replace(/[^a-z\- ]/g, '').trim().slice(0, 24);
  const banner = cleanBanner(raw.banner);
  return { title: txt(raw.title, 80, 'My video'), format, note: txt(raw.note, 240), ...(raw.captions === 'cinema' ? { captions: 'cinema' } : {}), ...(banner ? { banner } : {}), ...(Object.keys(effects).length ? { effects } : {}), ...(moveNames.size ? { moves } : {}), ...(raw.narrator === false || raw.narrator === 'off' || raw.narrator === 'none' ? { narrator: false } : {}), cast, scenes };
}

/** "pace": how fast a walking or running character moves over the scene, as [start, end] multipliers (1 = normal). [1, 3] = speeds up to triple. */
export function cleanPace(v) {
  const n = (x) => Math.max(0.4, Math.min(4, Number(x)));
  let a, b;
  if (Array.isArray(v)) { a = n(v[0]); b = n(v.length > 1 ? v[1] : v[0]); }
  else if (v && typeof v === 'object') { a = n(v.from !== undefined ? v.from : 1); b = n(v.to !== undefined ? v.to : a); }
  else if (typeof v === 'number') { a = b = n(v); }
  else return null;
  if (!isFinite(a) || !isFinite(b) || (Math.abs(a - 1) < 0.05 && Math.abs(b - 1) < 0.05)) return null;
  return [Math.round(a * 100) / 100, Math.round(b * 100) / 100];
}

// ---------- offline fallback (used only if the AI can't be reached) ----------
export function localScript(idea, lib) {
  const cleaned = String(idea || '').replace(/\s+/g, ' ').trim();
  let parts = cleaned.split(/(?<=[.!?…])\s+/).filter(Boolean);
  const out = [];
  for (const p of parts) { const w = p.split(' '); for (let i = 0; i < w.length; i += 14) out.push(w.slice(i, i + 14).join(' ')); }
  if (out.length < 3) { const w = cleaned.split(' '); out.length = 0; for (let i = 0; i < w.length; i += Math.max(5, Math.ceil(w.length / 4))) out.push(w.slice(i, i + Math.max(5, Math.ceil(w.length / 4))).join(' ')); }
  // A very short idea gives one line: add placeholder beats so there is something to edit.
  const filler = ['But then something unexpected happens.', 'Nobody saw it coming.', 'In the end, everything changes.'];
  for (let k = 0; out.length < 4 && k < filler.length; k++) out.push(filler[k]);
  const cast = [newCastMember(lib, 0, 'Hero'), newCastMember(lib, 1, 'Friend')];
  const shots = ['wide', 'medium', 'closeup', 'medium', 'low'], cams = ['push', 'pan', 'static', 'pull', 'orbit'], emotes = ['talk', 'walk', 'shock', 'think', 'happy'];
  const sets = ['street', 'park', 'cafe', 'court', 'city'];
  return {
    title: cleaned.slice(0, 40) || 'My story', cast,
    scenes: out.slice(0, 10).map((t, i) => {
      const s = newScene(lib, cast[0].id, t);
      Object.assign(s, { setting: sets[i % sets.length], shot: shots[i % shots.length], camera: cams[i % cams.length] });
      s.chars[0].emote = emotes[i % emotes.length];
      if (i % 3 === 1) s.chars.push({ id: cast[1].id, emote: 'talk', face: 'smile', pos: 'right', move: 'none' });
      return s;
    }),
  };
}
