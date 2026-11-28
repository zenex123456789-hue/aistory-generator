// Client for the built-in AI (served by this app's own server; the key never reaches the browser)
// plus strict validation of whatever the AI returns, and an offline fallback writer.
let LIB = null;
export async function loadLibrary() {
  if (!LIB) LIB = await (await fetch('/data/library.json', { cache: 'no-cache' })).json();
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
  if (!res.ok) { const err = new Error(data.error || `Request failed (${res.status})`); err.code = data.code; err.status = res.status; throw err; }
  return data;
}

export async function health() {
  try { const r = await fetch('/api/health', { cache: 'no-store' }); return await r.json(); } catch { return { ok: false, ai: false, tts: false }; }
}
export const fetchIdeas = (topic) => post('/api/ideas', { topic }).then(d => d.ideas);
export async function writeScript(idea, length, mode) { const d = await post('/api/script', { idea, length, mode }); return sanitizeScript(d.script, await loadLibrary()); }
export async function reviseScript(script, instruction) { const d = await post('/api/revise', { script: stripForAI(script), instruction }); return sanitizeScript(d.script, await loadLibrary()); }
export const fetchTts = (text, voice, provider = 'gemini') => post('/api/tts', { text, voice, provider }, 60000);

function stripForAI(s) { return { title: s.title, cast: s.cast, scenes: s.scenes.map(({ id, ...r }) => r) }; }

// ---------- validation ----------
const HEX = /^#[0-9a-fA-F]{6}$/;
const rid = () => Math.random().toString(36).slice(2, 9);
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
  const seen = new Set();
  (Array.isArray(raw.cast) ? raw.cast : []).slice(0, 6).forEach((c, i) => {
    if (!c || typeof c !== 'object') return;
    let id = txt(c.id, 12) || ('c' + i);
    while (seen.has(id)) id += 'x';
    seen.add(id);
    cast.push({
      id, name: txt(c.name, 24, 'Character ' + (i + 1)),
      skin: col(c.skin, SKIN_DEFAULTS[i % 5]), hair: col(c.hair, HAIR_DEFAULTS[i % 5]),
      hairStyle: pick(c.hairStyle, lib.hairStyles, 'short'), shirt: col(c.shirt, SHIRT_DEFAULTS[i % 6]), pants: col(c.pants, PANTS_DEFAULTS[i % 6]),
      accessory: pick(c.accessory, lib.accessories, 'none'), shirtText: txt(c.shirtText, 5),
    });
  });
  if (!cast.length) cast.push(newCastMember(lib, 0, 'Hero'));
  const ids = cast.map(c => c.id);
  const scenes = (Array.isArray(raw.scenes) ? raw.scenes : []).slice(0, 24).map((s) => {
    s = s && typeof s === 'object' ? s : {};
    const used = new Set();
    const chars = (Array.isArray(s.chars) ? s.chars : []).slice(0, 3).map((c, i) => {
      c = c && typeof c === 'object' ? c : {};
      let id = ids.includes(c.id) ? c.id : ids[i % ids.length];
      if (used.has(id)) id = ids.find(x => !used.has(x)) || id;
      used.add(id);
      return { id, emote: pick(c.emote, lib.emotes, 'talk'), face: pick(c.face, lib.faces, 'neutral'), pos: pick(c.pos, lib.positions, 'center'), move: pick(c.move, lib.moves, 'none') };
    });
    const hud = s.hud && typeof s.hud === 'object' && (s.hud.label || s.hud.value) ? { label: txt(s.hud.label, 14), value: txt(s.hud.value, 18), progress: Math.max(0, Math.min(1, Number(s.hud.progress) || 0)) } : null;
    return {
      id: rid(), text: txt(s.text, 400), setting: pick(s.setting, lib.settings, 'street'), time: pick(s.time, lib.times, 'day'), shot: pick(s.shot, lib.shots, 'medium'),
      camera: pick(s.camera, lib.cameras, 'static'), chars, props: (Array.isArray(s.props) ? s.props : []).filter(p => lib.props.includes(p)).slice(0, 2),
      crowd: s.crowd === true, hud, sfx: pick(s.sfx, lib.sfx, 'none'), shadowTwin: s.shadowTwin === true,
    };
  }).filter(s => s.text);
  if (!scenes.length) throw new Error('The AI did not return any scenes. Try again.');
  return { title: txt(raw.title, 80, 'My story'), cast, scenes };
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
