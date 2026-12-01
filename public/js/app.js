// AI Story Studio - UI wiring.
import { AudioEngine } from './audio.js';
import { Studio } from './studio.js';
import { Renderer2D } from './render2d.js';
import { effectLabel, suggestedSfx } from './fx-schema.js';
import { cleanGraphic, primaryOf } from './gfx-schema.js';
import { RefTray } from './refs.js';
import { health, fetchTts, fetchIdeas, writeScript, reviseScript, pendingJob, finishJob, clearJob, localScript, loadLibrary, newCastMember, newScene } from './ai.js';
import { SAMPLE, IDEA_FALLBACKS } from './sample.js';
import { initInstall } from './install.js';
import { propName } from './props.js';
import { PACKS, TEMPLATES } from './packs.js';
import { POWER_INFO } from './powers.js';
import { SIZE_INFO, SIZE_LIMITS, sizeNumbers, sizeFeatures, FEATURE_INFO, applyFeatures } from './sizes.js';
import { assignVoices, hasDialogue, MAX_LINES } from './speech.js';
import { BODIES, BODY_LABEL, SKINS, detectBody, bodyAsked, choiceFromSettings, resolveStyle } from './body.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pretty = (s) => String(s).replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
const fmt = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const clone = (o) => JSON.parse(JSON.stringify(o));

// ---------- constants ----------
const LIGHT_LABEL = { auto: 'AI picks', day: 'Day', sunset: 'Golden hour', night: 'Night' };
const ACCENTS = ['#ffd23f', '#ffffff', '#7be7ff', '#ff7ab8', '#9dff7a', '#ff9a3d'];
const DEFAULTS = { theme: 'system', length: 'medium', dim: '3d', body: 'auto', skin: 0, light: 'auto', captionStyle: 'word', accent: '#ffd23f', voiceMode: 'ai', voiceId: 'Kore', elevenVoice: 'TX3LPaxmHKxFdv7VOQHJ', voiceChosen: false, deviceVoice: '', rate: 1, music: true, sfx: true, quality: '720' };
const KEY_S = 'ass.settings.v1', KEY_P = 'ass.project.v1';

// ---------- state ----------
const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };
let settings = { ...DEFAULTS, ...(load(KEY_S) || {}) };
{   // the old single "design" id (3d-night, toon-auto...) became four separate choices
  const c = choiceFromSettings(load(KEY_S));
  settings.dim = c.mode; settings.body = c.body; settings.skin = c.skin; settings.light = c.light; delete settings.styleId;
}
let project = null, lib = null, info = { ok: false, ai: false, tts: false };
let activeScene = 0;
const saveSettings = () => store(KEY_S, settings);
let saveTimer = null;
const saveProject = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => store(KEY_P, project), 250); };
// The studio only needs one voiceId: the one that belongs to the active voice mode.
const S = () => ({ ...settings, voiceId: settings.voiceMode === 'eleven' ? settings.elevenVoice : settings.voiceId, style: resolveStyle({ mode: settings.dim, body: settings.body, skin: settings.skin, light: settings.light }, project && project.body) });

// What kind of people the video is about: the Characters pick, or (on Auto) whatever the idea asks for.
const figureFor = (text) => (settings.body === 'auto' ? detectBody(text) : settings.body);
// How the video will be drawn, said to the AI so the script suits it.
const howFor = (figure) => ({ mode: settings.dim === '2d' ? (figure === 'normal' && settings.skin >= 1 ? 'cartoon' : '2d') : '3d', figure });

// ---------- toast ----------
let toastTimer = null;
function toast(msg, kind = '') {
  const t = $('toast'); t.textContent = msg; t.className = 'toast show' + (kind ? ' ' + kind : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = 'toast'; }, kind === 'err' ? 6000 : 3200);
}

// ---------- theme ----------
const mqDark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
const effectiveDark = () => settings.theme === 'dark' || (settings.theme === 'system' && !!(mqDark && mqDark.matches));
function applyTheme() {
  const dark = effectiveDark();
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', dark ? '#0e0f17' : '#f4f3fa');
  $('themeBtn').textContent = dark ? '☀️' : '🌙';
  document.querySelectorAll('#themeSeg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === settings.theme)));
}
if (mqDark && mqDark.addEventListener) mqDark.addEventListener('change', () => { if (settings.theme === 'system') applyTheme(); });

// ---------- engine ----------
const audio = new AudioEngine();
let studio;
function sizeFor(q) { return q === '1080' ? [1080, 1920] : q === '540' ? [540, 960] : [720, 1280]; }

function refresh() {
  if (!project) return;
  assignVoices(project.cast, lib.castVoices);      // every character has a voice, whatever way the story came in
  studio.load(project, S());
  document.querySelectorAll('#sceneList .scene').forEach((card) => { const d = card.querySelector('[data-dur]'), i = sceneIndex(card.dataset.sid); if (d && studio.scenes[i]) d.textContent = `· ${studio.scenes[i].dur.toFixed(1)}s`; });   // the length shown on each scene card follows the script, voice and "hold"
  updateTimeUI(studio.time, studio.total);
  studio.renderAt(studio.time);
  saveProject();
}
function updateTimeUI(time, total) {
  $('timeLabel').textContent = `${fmt(time)} / ${fmt(total)}`;
  if (!scrubbing) $('scrub').value = total ? String(Math.round((time / total) * 1000)) : '0';
}
let scrubbing = false;

function showStageMsg(html) { const m = $('stageMsg'); m.innerHTML = html; m.hidden = false; }
function hideStageMsg() { $('stageMsg').hidden = true; }

// ---------- navigation ----------
const desktop = window.matchMedia('(min-width: 960px)');
function setView(v) {
  if (desktop.matches && v === 'preview') v = 'create';
  $('layout').dataset.view = v;
  document.querySelectorAll('#nav button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.view === v)));
  if (v === 'preview') requestAnimationFrame(() => studio && studio.renderAt(studio.time));
  window.scrollTo({ top: 0 });
}
// The chat sits under the video on phones, and in the left column (beside the always-visible video) on wide screens.
function placeChat() {
  const chat = $('chat'), dock = desktop.matches ? $('chatDock') : $('chatStageSlot');
  if (chat && dock && chat.parentElement !== dock) dock.appendChild(chat);
  if (chat) chat.classList.toggle('docked', desktop.matches);
}
desktop.addEventListener && desktop.addEventListener('change', () => { placeChat(); setView($('layout').dataset.view); });

// ---------- Create tab ----------
function segSync(id, value) { document.querySelectorAll(`#${id} button`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === value))); }
function bindSeg(id, key, after) {
  $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; settings[key] = b.dataset.v; segSync(id, settings[key]); saveSettings(); after && after(); });
}

function renderAccent() {
  $('accentRow').innerHTML = ACCENTS.map((c) => `<button type="button" class="swatch" data-c="${c}" style="background:${c}" aria-label="Highlight colour ${c}" aria-pressed="${settings.accent === c}"></button>`).join('');
}

function syncVoiceUI() {
  $('voiceMode').value = settings.voiceMode;
  $('voiceIdWrap').hidden = settings.voiceMode !== 'ai';
  $('elevenVoiceWrap').hidden = settings.voiceMode !== 'eleven';
  $('deviceVoiceWrap').hidden = settings.voiceMode !== 'device';
  $('rateVal').textContent = Number(settings.rate).toFixed(2).replace(/0$/, '') + '×';
  $('rate').value = settings.rate;
}

function fillDeviceVoices() {
  const vs = audio.voices();
  const sel = $('deviceVoice');
  if (!vs.length) { sel.innerHTML = '<option value="">Default device voice</option>'; return; }
  const lang = (navigator.language || 'en').slice(0, 2);
  const sorted = [...vs].sort((a, b) => (b.lang.startsWith(lang) - a.lang.startsWith(lang)) || a.name.localeCompare(b.name));
  sel.innerHTML = sorted.map((v) => `<option value="${esc(v.name)}">${esc(v.name)} (${esc(v.lang)})</option>`).join('');
  if (!settings.deviceVoice || !vs.some((v) => v.name === settings.deviceVoice)) settings.deviceVoice = sorted[0].name;
  sel.value = settings.deviceVoice;
}

let chipIdeas = [];
function renderChips() {
  $('ideaChips').innerHTML = chipIdeas.map((t, i) => `<button type="button" class="chip" data-i="${i}">${esc(t)}</button>`).join('');
}

async function surprise() {
  const btn = $('surpriseBtn'); btn.disabled = true; btn.textContent = '🎲 Thinking…';
  try {
    const topic = $('idea').value.trim();
    chipIdeas = await fetchIdeas(topic.length > 3 && topic.length < 120 ? topic : '');
  } catch {
    chipIdeas = [...IDEA_FALLBACKS].sort(() => Math.random() - 0.5).slice(0, 6);
  }
  btn.disabled = false; btn.textContent = '🎲 Surprise me';
  renderChips();
}

// Reference pictures / videos waiting to be sent with the next request (see refs.js). Three trays: Create tab, chat, Scenes-tab change box.
let createRefs = null, chatRefs = null, reviseRefs = null;
function initRefs() {
  const mk = (host, button, input) => new RefTray({ host: $(host), button: $(button), input: $(input), toast });
  createRefs = mk('refTray', 'refAdd', 'refInput'); createRefs.bindDrop($('idea'));
  chatRefs = mk('chatRefTray', 'chatAttach', 'chatRefInput'); chatRefs.bindDrop($('chatInput'));
  reviseRefs = mk('reviseRefTray', 'reviseAttach', 'reviseRefInput'); reviseRefs.bindDrop($('reviseInput'));
}
const refLabel = (n) => (n ? ` [+${n} reference${n > 1 ? 's' : ''}]` : '');

async function generate() {
  const typed = $('idea').value.trim();
  const err = $('genError'); err.hidden = true;
  if (createRefs && createRefs.busy) { toast('Still reading your files. One moment.', 'err'); return; }
  const refs = createRefs ? createRefs.payload() : { images: [], imageNotes: [] };
  if (typed.length < 3 && !refs.images.length) { toast('Type your idea first, or add a picture or video.', 'err'); $('idea').focus(); return; }
  const idea = typed.length >= 3 ? typed : 'A video in the style of my references';
  const btn = $('generateBtn'); btn.disabled = true;
  btn.innerHTML = '<span class="spin"></span> Making your video…';
  try {
    studio.pause(); audio.ensure();
    toast('Making your video. You can switch to another app: it keeps going and will be here when you come back.');
    const figure = figureFor(typed);
    const meta = { idea, typed: typed.slice(0, 400), nRefs: refs.images.length, body: figure };
    const script = await writeScript(typed.length >= 3 ? typed : '', settings.length, howFor(figure), refs, meta, genTick);
    if (createRefs) createRefs.clear();
    showGenerated(script, meta);
  } catch (e) { genFailed(e, idea); }
  finally { btn.disabled = false; btn.textContent = '✨ Make my video'; }
}

// Shows how long the video has been in the making (the work itself happens on the server).
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function genTick(sec) { const b = $('generateBtn'); if (b && b.disabled) b.innerHTML = `<span class="spin"></span> Making your video… ${clock(sec)}`; }

function showGenerated(script, meta) {
  const { idea, typed, nRefs } = meta;
  undoStack = [];
  project = { ...script, idea, body: BODIES.includes(meta.body) ? meta.body : figureFor(typed), chat: [{ role: 'user', text: (typed || '(from the attached references)').slice(0, 400) + refLabel(nRefs) }, { role: 'ai', text: script.note || `Here is your ${script.format || 'video'}: “${script.title}”. Press play, or tell me what to change.` }] };
  activeScene = 0; studio.time = 0; studio.voiceBuffers.clear();
  clearDraft();
  renderAll(); refresh();
  toast(`“${script.title}” is ready. Press play!`);
  setView('preview');
}
function genFailed(e, idea) {
  const err = $('genError');
  err.hidden = false;
  err.innerHTML = `<b>Couldn’t make the video.</b> ${esc(e.message)}<div class="row"><button class="btn small" id="retryGen" type="button">Try again</button><button class="btn small" id="offlineGen" type="button">Make a basic draft offline</button></div>`;
  $('retryGen').onclick = generate;
  $('offlineGen').onclick = () => { undoStack = []; project = { ...localScript(idea, lib), idea, body: figureFor(idea), chat: [{ role: 'user', text: idea.slice(0, 400) }, { role: 'ai', text: 'The AI could not be reached, so this is a basic draft built from your words. Edit the scenes, or ask me for changes once the AI is back.' }] }; activeScene = 0; studio.time = 0; err.hidden = true; renderAll(); refresh(); toast('Basic draft created. Edit the scenes to improve it.'); setView('scenes'); };
}

// What was typed but not yet sent is kept, so leaving the app (or the phone closing the page) never loses it.
const KEY_D = 'ass.draft.v1';
const saveDraft = (idea) => { try { idea ? localStorage.setItem(KEY_D, JSON.stringify({ idea })) : localStorage.removeItem(KEY_D); } catch { /* storage full or blocked */ } };
const clearDraft = () => saveDraft('');
const loadDraft = () => { const d = load(KEY_D); return d && typeof d.idea === 'string' ? d.idea : ''; };

// If the page was closed or thrown away while a video was being made, the server kept working: pick the result up again.
async function resumeJobs() {
  const job = pendingJob(); if (!job) return;
  if (job.kind === 'script') {
    const btn = $('generateBtn'); btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Finishing your video…';
    toast('Welcome back! Your video was still being made, picking it up now.');
    try { const script = await finishJob(job.id, job.startedAt, genTick); showGenerated(script, { idea: job.idea || 'My video', typed: job.typed || '', nRefs: job.nRefs || 0, body: job.body }); }
    catch (e) { genFailed(e, job.idea || $('idea').value.trim() || 'My video'); }
    finally { btn.disabled = false; btn.textContent = '✨ Make my video'; }
  } else if (job.kind === 'revise' && project && !project.sample) {
    chatBusy = true; renderChat('Updating your video…');
    const before = clone(project);
    try { applyRevision(await finishJob(job.id, job.startedAt), before, BODIES.includes(job.asked) ? job.asked : null); addChat('ai', 'Done. I updated the video.'); }
    catch (e) { addChat('ai', `I could not apply that: ${e.message} Try again, or word it differently.`); }
    chatBusy = false; renderChat();
  } else clearJob();
}

// ---------- style picker: Design (3D/2D) · Characters · three Looks · Lighting ----------
const thumbCanvases = [];
// The people the picker shows: the pick, or on Auto whatever the idea says, so typing "roblox" changes the previews.
const pickerBody = () => (settings.body === 'auto' ? detectBody($('idea') ? $('idea').value : '') : settings.body);
let shownBody = '';
function renderStyleGrid(draw = true) {
  const body = pickerBody(), skins = SKINS[body][settings.dim];
  shownBody = body;
  segSync('dimSeg', settings.dim); segSync('bodySeg', settings.body); segSync('lightSeg', settings.light);
  const d3 = $('dimSeg').querySelector('[data-v="3d"]'); d3.disabled = !studio.has3d; d3.title = studio.has3d ? '' : '3D is not supported on this device';
  $('bodyHint').textContent = settings.body === 'auto'
    ? `Auto follows your idea: say “Roblox”, “Minecraft” or “blocky” for blocky people, “stickman” for stick figures, or nothing for normal people. Right now: ${BODY_LABEL[body]}.`
    : `${BODY_LABEL[body]} people are used for every new video, whatever the idea says.`;
  $('styleGrid').innerHTML = skins.map((k, i) => `<button type="button" class="style-card" data-i="${i}" aria-pressed="${settings.skin === i}"><canvas width="216" height="384"></canvas><span class="cap">${esc(k.name)}</span></button>`).join('');
  skins.forEach((_, i) => { thumbCanvases[i] = $('styleGrid').querySelector(`[data-i="${i}"] canvas`); });
  $('styleHint').textContent = skins[settings.skin].hint;
  if (draw) drawThumbs();
}
function drawThumbs() {
  const body = pickerBody();
  const cast = new Map([['t', { id: 't', skin: '#f2c9a0', hair: '#4a2f1b', hairStyle: 'short', shirt: '#3d5bd9', pants: '#2a3a9c', accessory: 'beanie', shirtText: 'AI' }]]);
  const chars = [{ id: 't', emote: 'wave', face: 'smile', pos: 'center', move: 'none' }];
  const time = settings.light === 'auto' ? 'day' : settings.light;
  SKINS[body][settings.dim].forEach((_, i) => {
    const cv = thumbCanvases[i]; if (!cv) return;
    const style = resolveStyle({ mode: settings.dim, body, skin: i, light: settings.light }, body);
    const demo = { setting: settings.dim === '3d' ? (time === 'sunset' ? 'cafe' : 'street') : (time === 'sunset' ? 'desert' : 'street'), time, shot: 'medium', camera: 'static', chars, props: [], crowd: false };
    try {
      if (settings.dim === '3d') { if (!studio.has3d) return; studio.r3d.resize(216, 384); studio.r3d.render(demo, cast, 0.8, 4, style); cv.getContext('2d').drawImage(studio.glCanvas, 0, 0, 216, 384); }
      else new Renderer2D(cv).render(demo, cast, 0.8, 4, style);
    } catch { /* thumbnail is cosmetic */ }
  });
  studio.renderAt(studio.time);
}
/** One of the four design choices changed. */
function pickStyle(key, value) {
  settings[key] = key === 'skin' ? Number(value) : value; saveSettings();
  renderStyleGrid(); refresh();
}

// ---------- Scenes tab ----------
const opt = (list, val) => list.map((v) => `<option value="${esc(v)}"${v === val ? ' selected' : ''}>${esc(pretty(v))}</option>`).join('');
const field = (label, f, list, val) => `<div><label class="mini">${label}</label><select data-f="${f}">${opt(list, val)}</select></div>`;
const castName = (id) => (project.cast.find((c) => c.id === id) || {}).name || id;

/** the Superpower picker: none, the character's own signature power (if it has one) and every power */
const powerOpts = (val, cm) => `<option value="none"${val === 'none' ? ' selected' : ''}>None</option>${cm && cm.power ? `<option value="signature"${val === 'signature' ? ' selected' : ''}>★ Signature (${esc((POWER_INFO.find((p) => p.id === cm.power) || {}).name || cm.power)})</option>` : ''}${POWER_INFO.map((p) => `<option value="${p.id}"${p.id === val ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}`;

/** every pose a character can be given: the built-in ones plus the moves the AI made up for this story */
const emoteChoices = () => [...lib.emotes, ...Object.keys((project && project.moves) || {})];

function sceneHtml(s, i) {
  const castOpts = (sel) => project.cast.map((c) => `<option value="${esc(c.id)}"${c.id === sel ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
  const chars = s.chars.map((c, ci) => `<div class="charrow" data-ci="${ci}">
      <div><label class="mini">Who</label><select data-cf="id">${castOpts(c.id)}</select></div>
      <div><label class="mini">Action</label><select data-cf="emote">${opt(emoteChoices(), c.emote)}</select></div>
      <div><label class="mini">Face</label><select data-cf="face">${opt(lib.faces, c.face)}</select></div>
      <div><label class="mini">Position</label><select data-cf="pos">${opt(lib.positions, c.pos)}</select></div>
      <div><label class="mini">Moves</label><select data-cf="move">${opt(lib.moves, c.move)}</select></div>
      <div><label class="mini">Superpower</label><select data-cf="power">${powerOpts(c.power || 'none', project.cast.find((x) => x.id === c.id))}</select></div>
      ${Array.isArray(c.acts) && c.acts.length ? `<div class="toggle-line" style="grid-column:1/-1;margin:0"><span class="mini" style="display:inline-flex;align-items:center;gap:6px;margin:0" title="${esc(c.acts.map((b) => Math.round(b.at * 100) + '% ' + pretty(b.do)).join(' → '))}">🎬 <b>${c.acts.length} moves</b> played out across the scene</span><button type="button" class="tgl" data-act="clearacts" data-ci="${ci}" title="Go back to one simple action for this character">Clear moves</button></div>` : ''}
      ${s.chars.length > 1 ? `<button class="btn small danger" data-act="delchar" data-ci="${ci}" type="button" style="grid-column:1/-1">Remove ${esc(castName(c.id))} from this scene</button>` : ''}
    </div>`).join('');
  const acting = s.chars.some((c) => Array.isArray(c.acts) && c.acts.length);
  const holdOpts = [...new Set([4, 6, 8, 10, 12, 15, 20, 25, 30, Math.round(Number(s.hold) || 0)])].filter((v) => v > 0).sort((a, b) => a - b);
  const holdRow = acting ? `<div class="toggle-line" style="margin:2px 0 8px"><label class="mini" style="margin:0;display:flex;align-items:center;gap:6px">🎬 Action scene, at least <select data-f="hold" style="width:auto;padding:6px 8px">${holdOpts.map((v) => `<option value="${v}"${v === Math.round(Number(s.hold) || 0) ? ' selected' : ''}>${v}s</option>`).join('')}</select> long</label></div>` : '';
  const propChips = s.props.map((p, k) => `<button type="button" class="tgl" data-act="propdel" data-k="${k}" aria-pressed="true" title="Take this prop away">🎒 ${esc(pretty(propName(p)))} ✕</button>`).join('');
  const propAdd = s.props.length >= 3 ? '' : `<select data-propadd aria-label="Give a character a prop" style="width:auto;padding:6px 8px"><option value="">＋ Add prop…</option>${lib.props.map((p) => `<option value="${esc(p)}">${esc(pretty(p))}</option>`).join('')}</select>`;
  const props = propChips + propAdd;
  const hud = s.hud ? `<div class="grid2" style="margin-top:8px"><div><label class="mini">Counter label</label><input type="text" data-hf="label" maxlength="14" value="${esc(s.hud.label)}"></div><div><label class="mini">Counter value</label><input type="text" data-hf="value" maxlength="18" value="${esc(s.hud.value)}"></div><div style="grid-column:1/-1"><label class="mini">Bar progress ${Math.round((s.hud.progress || 0) * 100)}%</label><input type="range" min="0" max="100" data-hf="progress" value="${Math.round((s.hud.progress || 0) * 100)}"></div></div>` : '';
  const dur = studio.scenes[i] ? studio.scenes[i].dur : 0;
  return `<div class="scene${i === activeScene ? ' active' : ''}" data-sid="${s.id}">
    <div class="scene-head"><b>Scene ${i + 1} <span class="mini" style="display:inline" data-dur>· ${dur.toFixed(1)}s</span></b>
      <div class="tools"><button class="btn small" data-act="play" type="button" aria-label="Preview scene">▶</button><button class="btn small" data-act="up" type="button" aria-label="Move up">↑</button><button class="btn small" data-act="down" type="button" aria-label="Move down">↓</button><button class="btn small" data-act="dup" type="button" aria-label="Duplicate">⧉</button><button class="btn small danger" data-act="del" type="button" aria-label="Delete scene">🗑</button></div></div>
    <label class="mini" style="margin:0 0 3px">${project.narrator === false ? 'Scene note <small>(not spoken: the narrator is off)</small>' : '🎙 Narrator says'}</label>
    <textarea data-f="text" rows="2" maxlength="400" aria-label="Narration for scene ${i + 1}"${project.narrator === false ? ' class="muted-text"' : ''}>${esc(s.text)}</textarea>
    ${linesHtml(s)}
    ${s.scenery ? `<div class="toggle-line" style="margin:2px 0 8px"><span class="mini" style="display:inline-flex;align-items:center;gap:6px;margin:0">🎨 AI background: <b>${esc(s.scenery.name || 'custom')}</b></span><button type="button" class="tgl" data-act="clearscenery" title="Go back to the built-in place chosen below">Use preset place</button></div>` : ''}
    <div class="fields">${field('Place', 'setting', lib.settings, s.setting)}${field('Time', 'time', lib.times, s.scenery ? s.scenery.light : s.time)}${field('Shot', 'shot', lib.shots, s.shot)}${field('Camera', 'camera', lib.cameras, s.camera)}</div>
    ${holdRow}${chars}
    <div class="toggle-line">${s.chars.length < 3 ? '<button type="button" class="tgl" data-act="addchar">＋ Character</button>' : ''}${props}</div>
    <div class="toggle-line">
      <button type="button" class="tgl" data-act="crowd" aria-pressed="${s.crowd}">👥 Crowd</button>
      <button type="button" class="tgl" data-act="twin" aria-pressed="${!!s.shadowTwin}" title="3D only: the wall shadow dances by itself (works in café and room scenes)">👤 Dancing shadow</button>
      <button type="button" class="tgl" data-act="hud" aria-pressed="${!!s.hud}">⏱ Counter</button>
      <label class="mini" style="margin:0 0 0 6px;display:flex;align-items:center;gap:6px">Sound <select data-f="sfx" style="width:auto;padding:6px 8px">${opt(lib.sfx, s.sfx)}</select></label>
    </div>${fxRow(s)}${gfxRow(s)}${hud}
  </div>`;
}

// Dialogue: what each character says in this scene, in order. (Spoken after the narration, if the narrator is on.)
function linesHtml(s) {
  const lines = Array.isArray(s.lines) ? s.lines : [];
  const who = (sel) => project.cast.map((c) => `<option value="${esc(c.id)}"${c.id === sel ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
  const rows = lines.map((l, k) => `<div class="lrow" data-li="${k}"><select data-lf="who" aria-label="Who says line ${k + 1}">${who(l.who)}</select><input type="text" data-lf="text" maxlength="240" value="${esc(l.text)}" placeholder="What they say…" aria-label="Line ${k + 1}"><button type="button" class="btn small danger" data-act="delline" data-li="${k}" aria-label="Remove this line">✕</button></div>`).join('');
  return `<div class="lines"><label class="mini" style="margin:0 0 3px">💬 Dialogue <small>${lines.length ? 'characters speak these in order' : 'let characters speak their own lines'}</small></label>${rows}${lines.length >= MAX_LINES ? '' : '<button type="button" class="tgl" data-act="addline">＋ Line</button>'}</div>`;
}

// Visual effects on a scene: removable chips + a menu to add any ready-made effect (or one the AI invented for this video).
function fxRow(s) {
  const schema = lib.effects; if (!schema) return '';
  const items = Array.isArray(s.fx) ? s.fx : [];
  const chips = items.map((it, k) => `<button type="button" class="tgl" data-act="fxdel" data-k="${k}" aria-pressed="true" title="Remove this effect">✨ ${esc(effectLabel(it))} ✕</button>`).join('');
  const own = Object.keys((project && project.effects) || {});
  const add = items.length >= 5 ? '' : `<select data-fxadd aria-label="Add a visual effect" style="width:auto;padding:6px 8px"><option value="">＋ Add effect…</option>${own.length ? `<optgroup label="Made for this video">${own.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</optgroup>` : ''}<optgroup label="Ready-made">${Object.entries(schema.presets).map(([n, p]) => `<option value="${esc(n)}" title="${esc(p.desc)}">${esc(n)}</option>`).join('')}</optgroup></select>`;
  return `<div class="toggle-line" style="margin-top:6px">${chips}${add}</div>`;
}

// On-screen graphics on a scene (countdowns, charts, headlines...): one row per element with its main text editable, plus a menu of starters.
const GFX_ICON = { title: '🔤', label: '🏷', counter: '⏱', meter: '📶', gauge: '🎛', choices: '🔀', arrow: '➡', frame: '🎞', chart: '📊', clock: '🕘', sticker: '⭐', list: '📋', hologram: '🔮' };
const GFX_STARTERS = {
  'Headline bar': { type: 'title', style: 'pill', text: 'WHAT IF…?', end: 0.7 },
  'Big title': { type: 'title', style: 'card', text: 'TITLE', sub: '', end: 0.7 },
  'Name tag': { type: 'title', style: 'lower', text: 'NAME', sub: 'who they are', start: 0.05, end: 0.8 },
  'Stamp': { type: 'title', style: 'stamp', text: 'DENIED', color: '#ff4d4d', start: 0.3, end: 0.9 },
  'Tag + pointer': { type: 'label', text: 'LOOK HERE', pointer: 'arrow', x: 0.3, y: 0.3, tx: 0.68, ty: 0.5 },
  'Countdown': { type: 'counter', label: 'TIME LEFT', from: 10, to: 0, unit: 's', decimals: 1, alert: 3, style: 'pill', end: 1 },
  'Big number': { type: 'counter', label: 'SPEED', from: 0, to: 300, unit: 'km/h', style: 'big', end: 1 },
  'Progress bar': { type: 'meter', label: 'POWER', from: 0, to: 1, end: 1 },
  'Dial': { type: 'gauge', label: 'POWER LEVEL', unit: 'kW', from: 0, to: 90, end: 1 },
  'Choose one': { type: 'choices', title: 'CHOOSE ONE', items: ['Option A', 'Option B'], icons: ['🔥', '❄️'], pick: 1, end: 1 },
  'Bar chart': { type: 'chart', style: 'bars', title: 'COMPARE', values: [3, 7, 5, 9], labels: ['A', 'B', 'C', 'D'], end: 1 },
  'Line chart': { type: 'chart', style: 'line', title: 'GROWTH', values: [1, 2, 2, 5, 9], labels: ['', '', '', '', ''], end: 1 },
  'Clock': { type: 'clock', label: 'TIME', from: 9, to: 12, end: 1 },
  'Checklist': { type: 'list', title: 'RULES', items: ['First rule', 'Second rule', 'Third rule'], style: 'check', end: 1 },
  'Emoji sticker': { type: 'sticker', icon: '❗', start: 0.1, end: 0.6 },
  'Viewfinder': { type: 'frame', text: 'LIVE', style: 'rec', end: 1 },
  'Arrow': { type: 'arrow', x: 0.2, y: 0.7, tx: 0.7, ty: 0.45, style: 'curve', start: 0.1, end: 0.8 },
  'Hologram': { type: 'hologram', shape: 'house', tag: 'FUTURE VERSION', style: 'scan', x: 0.5, y: 0.42, start: 0.1, end: 1 },
};
function gfxRow(s) {
  const schema = lib.graphics; if (!schema) return '';
  const items = Array.isArray(s.graphics) ? s.graphics : [];
  const rows = items.map((g, k) => {
    const pk = primaryOf(g, schema), val = pk ? (Array.isArray(g[pk]) ? g[pk].join(', ') : g[pk] || '') : '';
    return `<div class="row" style="flex-wrap:nowrap;gap:6px;margin-top:6px;align-items:center"><span title="${esc(g.type)}" style="min-width:22px;text-align:center">${GFX_ICON[g.type] || '▫'}</span>${pk ? `<input type="text" data-gk="${k}" data-gp="${pk}" maxlength="60" value="${esc(val)}" aria-label="${esc(g.type)} text" style="flex:1">` : `<span class="mini" style="flex:1;margin:0">${esc(g.type)}</span>`}<button type="button" class="tgl" data-act="gfxdel" data-k="${k}" title="Remove this graphic" aria-label="Remove ${esc(g.type)}">✕</button></div>`;
  }).join('');
  const add = items.length >= 8 ? '' : `<select data-gfxadd aria-label="Add an on-screen graphic" style="width:auto;padding:6px 8px"><option value="">＋ Add graphic…</option>${Object.keys(GFX_STARTERS).map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select>`;
  return `<div style="margin-top:6px"><div class="toggle-line">${add}${items.length ? `<span class="mini" style="margin:0">${items.length} graphic${items.length > 1 ? 's' : ''} on this scene</span>` : ''}</div>${rows}</div>`;
}

// "Pack character…" picker: every ready-made character from the story packs (packs.js), grouped by pack.
const PACK_SELECT = `<select data-cfpack aria-label="Give this character a ready-made look from a story pack" style="margin-top:6px"><option value="">Pack character…</option>${PACKS.map((p) => `<optgroup label="${esc(p.name)}">${p.characters.map((ch) => `<option value="${esc(ch.id)}">${esc(ch.name)}</option>`).join('')}</optgroup>`).join('')}</select>`;

function castHtml(c) {
  return `<div class="cast-item" data-cid="${esc(c.id)}">
    <div class="row" style="flex-wrap:nowrap"><input type="text" data-cf2="name" maxlength="24" value="${esc(c.name)}" aria-label="Character name"><button class="btn small danger" data-act="delcast" type="button" aria-label="Delete character">🗑</button></div>
    ${PACK_SELECT}
    <div style="margin-top:6px"><label class="mini">Voice (when this character speaks)</label><select data-cf2="voice">${(lib.castVoices || []).map((v) => `<option value="${esc(v.id)}"${v.id === c.voice ? ' selected' : ''}>${esc(v.label)}</option>`).join('')}</select></div>
    <div style="margin-top:6px"><label class="mini">Signature superpower (pick "★ Signature" in a scene to use it)</label><select data-cf2="power"><option value="none"${c.power ? '' : ' selected'}>None</option>${POWER_INFO.map((p) => `<option value="${p.id}"${p.id === c.power ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
    <div class="grid2"><div><label class="mini">Hair style</label><select data-cf2="hairStyle">${opt(lib.hairStyles, c.hairStyle)}</select></div><div><label class="mini">Accessory</label><select data-cf2="accessory">${opt(lib.accessories, c.accessory)}</select></div></div>
    <div class="colors"><label>Shirt <input type="color" data-cf2="shirt" value="${esc(c.shirt)}"></label><label>Pants <input type="color" data-cf2="pants" value="${esc(c.pants)}"></label><label>Hair <input type="color" data-cf2="hair" value="${esc(c.hair)}"></label><label>Skin <input type="color" data-cf2="skin" value="${esc(c.skin)}"></label></div>
    <div style="margin-top:8px"><label class="mini">Text on shirt (up to 5 letters)</label><input type="text" data-cf2="shirtText" maxlength="5" value="${esc(c.shirtText)}"></div>
    ${designHtml(c)}
  </div>`;
}

const blankDesign = () => ({ height: 1, build: 1, headSize: 1, legs: 1, arms: 1, eyes: 1, outfit: 'tee', bottoms: 'pants', accent: '#ffd23f', shoes: null, parts: [], features: [] });
const SLIDER_LABEL = { height: 'Height', build: 'Build', headSize: 'Head size', legs: 'Legs', arms: 'Arms', eyes: 'Eyes' };
function designHtml(c) {
  const D = c.design || {}, pct = (v) => Math.round((v || 1) * 100), n = D.parts ? D.parts.filter((p) => !(p && p.gen)).length : 0, L = lib.design || { outfits: ['tee'], bottoms: ['pants'] };
  const slider = (k) => `<div><label class="mini">${SLIDER_LABEL[k]} ${pct(D[k])}%</label><input type="range" min="${Math.round(SIZE_LIMITS[k][0] * 100)}" max="${Math.round(SIZE_LIMITS[k][1] * 100)}" data-df="${k}" value="${pct(D[k])}"></div>`;
  const feats = Array.isArray(D.features) ? D.features : [], size = c.size || 'adult';
  return `<details class="design"${c.design || c.size ? ' open' : ''}><summary>Size, body &amp; outfit${c.design ? ' · AI designed' : ''}</summary>
    <div style="margin-top:4px"><label class="mini">Size (baby, kid, giant, troll, monster…)</label><select data-sizesel aria-label="Character size">${SIZE_INFO.map((z) => `<option value="${z.id}"${z.id === size ? ' selected' : ''}>${esc(z.label)} · ${esc(z.hint)}</option>`).join('')}</select></div>
    <div class="grid2" style="margin-top:6px">${slider('height')}${slider('build')}${slider('headSize')}${slider('legs')}${slider('arms')}${slider('eyes')}
      <div><label class="mini">Trim colour</label><input type="color" data-df="accent" value="${esc(D.accent || '#ffd23f')}"></div>
      <div><label class="mini">Outfit</label><select data-df="outfit">${opt(L.outfits, D.outfit || 'tee')}</select></div>
      <div><label class="mini">Bottoms</label><select data-df="bottoms">${opt(L.bottoms, D.bottoms || 'pants')}</select></div></div>
    <div style="margin-top:8px"><label class="mini">Creature features</label><div class="toggle-line" style="margin-top:4px">${FEATURE_INFO.map((f) => `<button type="button" class="tgl" data-feat="${f.id}" aria-pressed="${feats.includes(f.id)}">${esc(f.label)}</button>`).join('')}</div></div>
    ${n ? `<div class="toggle-line"><span class="mini" style="margin:0;display:inline-flex;align-items:center">✨ AI extras: ${n} part${n > 1 ? 's' : ''} (capes, armour, glowing bits…)</span><button type="button" class="tgl" data-act="clearparts">Remove extras</button></div>` : ''}
  </details>`;
}

function syncNarrator() {
  if (!project) return;
  const on = project.narrator !== false, n = project.scenes.filter((s) => Array.isArray(s.lines) && s.lines.length).length;
  $('narratorChk').checked = on;
  $('narratorHint').textContent = on
    ? (n ? `The narrator reads each scene, then the characters speak their lines (${n} of ${project.scenes.length} scenes have dialogue).` : 'The narrator reads each scene. Add dialogue lines to a scene to let characters speak too.')
    : (n ? `Only the characters speak (${n} of ${project.scenes.length} scenes have dialogue). Scenes with no lines stay silent.` : 'Nobody speaks yet: add dialogue lines to the scenes, or switch the narrator back on.');
}

function renderScenes() {
  $('scenesEmpty').hidden = !!project;
  $('scenesWrap').hidden = !project;
  if (!project) return;
  $('titleInput').value = project.title;
  $('bannerInput').value = (project.banner && project.banner.text) || '';
  assignVoices(project.cast, lib.castVoices);
  $('castList').innerHTML = project.cast.map(castHtml).join('');
  syncNarrator();
  const mv = Object.keys(project.moves || {});
  $('movesCard').hidden = !mv.length;
  $('movesList').innerHTML = mv.map((n) => `<button type="button" class="tgl" data-movedel="${esc(n)}" aria-pressed="true" title="Remove this move: characters using it go back to a simple action">✨ ${esc(pretty(n))} · ${Number(project.moves[n].len).toFixed(1)}s ✕</button>`).join('');
  $('sceneList').innerHTML = project.scenes.map(sceneHtml).join('');
}
function renderAll() { renderScenes(); renderChat(); }

const sceneById = (sid) => project.scenes.find((s) => s.id === sid);
const sceneIndex = (sid) => project.scenes.findIndex((s) => s.id === sid);
function seekScene(i, off = 0.6) {
  if (!studio.scenes[i]) return;
  activeScene = i;
  studio.seek(studio.scenes[i].start + Math.min(off, studio.scenes[i].dur * 0.5));
  document.querySelectorAll('#sceneList .scene').forEach((el, k) => el.classList.toggle('active', k === i));
}

let textTimer = null;
function wireScenes() {
  const list = $('sceneList');
  $('narratorChk').addEventListener('change', (e) => {      // the narrator on or off: only the characters' own lines are spoken when it is off
    if (!project) return;
    if (e.target.checked) delete project.narrator; else project.narrator = false;
    renderScenes(); refresh(); seekScene(Math.min(activeScene, project.scenes.length - 1));
  });
  list.addEventListener('input', (e) => {
    const card = e.target.closest('.scene'); if (!card) return; const s = sceneById(card.dataset.sid); if (!s) return;
    if (e.target.dataset.lf === 'text') {
      const row = e.target.closest('.lrow'), l = (s.lines || [])[Number(row.dataset.li)]; if (!l) return;
      l.text = e.target.value;
      clearTimeout(textTimer); textTimer = setTimeout(() => { refresh(); syncNarrator(); const i = sceneIndex(s.id); seekScene(i, 0.5); }, 350);
    } else if (e.target.dataset.f === 'text') {
      s.text = e.target.value;
      clearTimeout(textTimer); textTimer = setTimeout(() => { refresh(); const i = sceneIndex(s.id); const d = card.querySelector('[data-dur]'); if (d && studio.scenes[i]) d.textContent = `· ${studio.scenes[i].dur.toFixed(1)}s`; seekScene(i, 0.5); }, 350);
    } else if (e.target.dataset.gk !== undefined) {
      const g = (s.graphics || [])[Number(e.target.dataset.gk)], pk = e.target.dataset.gp;
      if (g && pk) { g[pk] = Array.isArray(g[pk]) ? e.target.value.split(/\s*,\s*/).slice(0, 6) : e.target.value; refresh(); }
    } else if (e.target.dataset.hf) {
      const k = e.target.dataset.hf; s.hud = s.hud || { label: '', value: '', progress: 0 };
      s.hud[k] = k === 'progress' ? Number(e.target.value) / 100 : e.target.value;
      if (k === 'progress') e.target.previousElementSibling.textContent = `Bar progress ${e.target.value}%`;
      refresh();
    }
  });
  list.addEventListener('change', (e) => {
    const card = e.target.closest('.scene'); if (!card) return; const s = sceneById(card.dataset.sid); if (!s) return;
    const i = sceneIndex(s.id);
    if (e.target.dataset.lf === 'who') {
      const row = e.target.closest('.lrow'), l = (s.lines || [])[Number(row.dataset.li)]; if (l) l.who = e.target.value;
      refresh(); seekScene(i, 0.5); return;
    }
    if (e.target.dataset.fxadd !== undefined) {
      const v = e.target.value;
      if (v) { s.fx = [...(Array.isArray(s.fx) ? s.fx : []), v].slice(0, 5); if (s.sfx === 'none') { const sg = suggestedSfx([v], lib.effects); if (lib.sfx.includes(sg)) s.sfx = sg; } }
      renderScenes(); refresh(); seekScene(i, 99); return;   // jump to the middle of the scene so the new effect is on screen
    }
    if (e.target.dataset.propadd !== undefined) {
      const v = e.target.value;
      if (v && lib.props.includes(v)) s.props = [...s.props, v].slice(0, 3);
      renderScenes(); refresh(); seekScene(i); return;
    }
    if (e.target.dataset.gfxadd !== undefined) {
      const g = GFX_STARTERS[e.target.value] && cleanGraphic(clone(GFX_STARTERS[e.target.value]), lib.graphics);
      if (g) s.graphics = [...(Array.isArray(s.graphics) ? s.graphics : []), g].slice(0, 8);
      renderScenes(); refresh(); seekScene(i, 99); return;   // jump to the middle of the scene so the new graphic is on screen
    }
    if (e.target.dataset.f === 'time' && s.scenery) { s.scenery.light = e.target.value; s.time = e.target.value; }
    else if (e.target.dataset.f === 'setting' && s.scenery) { delete s.scenery; s.setting = e.target.value; toast('Switched to the built-in place.'); renderScenes(); }
    else if (e.target.dataset.f === 'hold') s.hold = Math.max(1, Math.min(30, Number(e.target.value) || 1));
    else if (e.target.dataset.f && e.target.dataset.f !== 'text') s[e.target.dataset.f] = e.target.value;
    else if (e.target.dataset.cf) { const row = e.target.closest('.charrow'), ch = s.chars[Number(row.dataset.ci)]; if (e.target.dataset.cf === 'power' && e.target.value === 'none') delete ch.power; else ch[e.target.dataset.cf] = e.target.value; if (ch.acts && ['emote', 'pos', 'move', 'id'].includes(e.target.dataset.cf)) { delete ch.acts; toast('Went back to one simple action for ' + castName(ch.id) + '.'); renderScenes(); } if (e.target.dataset.cf === 'id') renderScenes(); }
    refresh(); seekScene(i);
  });
  list.addEventListener('focusin', (e) => { const card = e.target.closest('.scene'); if (card && !e.target.matches('button')) { const i = sceneIndex(card.dataset.sid); if (i !== activeScene) seekScene(i); } });
  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const card = b.closest('.scene'); const s = sceneById(card.dataset.sid); const i = sceneIndex(s.id);
    const act = b.dataset.act;
    if (act === 'play') { seekScene(i, 0); setView('preview'); togglePlay(true); return; }
    if (act === 'up' && i > 0) { [project.scenes[i - 1], project.scenes[i]] = [project.scenes[i], project.scenes[i - 1]]; activeScene = i - 1; }
    else if (act === 'down' && i < project.scenes.length - 1) { [project.scenes[i + 1], project.scenes[i]] = [project.scenes[i], project.scenes[i + 1]]; activeScene = i + 1; }
    else if (act === 'dup') { const c = clone(s); c.id = Math.random().toString(36).slice(2, 9); project.scenes.splice(i + 1, 0, c); activeScene = i + 1; }
    else if (act === 'del') { if (project.scenes.length <= 1) return toast('A story needs at least one scene.', 'err'); project.scenes.splice(i, 1); activeScene = Math.max(0, i - 1); }
    else if (act === 'addchar') { const used = new Set(s.chars.map((c) => c.id)); const next = project.cast.find((c) => !used.has(c.id)) || project.cast[0]; s.chars.push({ id: next.id, emote: 'talk', face: 'smile', pos: s.chars.length ? 'right' : 'center', move: 'none' }); }
    else if (act === 'delchar') s.chars.splice(Number(b.dataset.ci), 1);
    else if (act === 'addline') {      // the next line is said by someone other than the last speaker (a conversation goes back and forth)
      s.lines = Array.isArray(s.lines) ? s.lines : [];
      const last = s.lines.length ? s.lines[s.lines.length - 1].who : null, pool = [...s.chars.map((c) => c.id), ...project.cast.map((c) => c.id)];
      s.lines.push({ who: pool.find((id) => id !== last) || pool[0], text: '' });
      renderScenes(); refresh(); seekScene(Math.min(activeScene, project.scenes.length - 1));
      const rows = document.querySelectorAll(`#sceneList .scene[data-sid="${s.id}"] .lrow input`); if (rows.length) rows[rows.length - 1].focus();
      return;
    }
    else if (act === 'delline') { s.lines = (s.lines || []).filter((_, k) => k !== Number(b.dataset.li)); if (!s.lines.length) delete s.lines; }
    else if (act === 'clearacts') { const ch = s.chars[Number(b.dataset.ci)]; if (ch) delete ch.acts; if (!s.chars.some((c) => c.acts && c.acts.length)) delete s.hold; }
    else if (act === 'propdel') s.props = s.props.filter((_, k) => k !== Number(b.dataset.k));
    else if (act === 'crowd') s.crowd = !s.crowd;
    else if (act === 'clearscenery') { delete s.scenery; toast('Using the built-in place “' + pretty(s.setting) + '”.'); }
    else if (act === 'twin') { s.shadowTwin = !s.shadowTwin; if (s.shadowTwin && !['cafe', 'room'].includes(s.setting)) { s.setting = 'cafe'; toast('Dancing shadows need a wall, so the place was set to Café.'); } if (s.shadowTwin && settings.dim === '2d') toast('Dancing shadows only show in the 3D designs.'); }
    else if (act === 'hud') s.hud = s.hud ? null : { label: 'DAY 1', value: '10 km/h', progress: 0.1 };
    else if (act === 'gfxdel') { s.graphics = (s.graphics || []).filter((_, k) => k !== Number(b.dataset.k)); if (!s.graphics.length) delete s.graphics; }
    else if (act === 'fxdel') { s.fx = (s.fx || []).filter((_, k) => k !== Number(b.dataset.k)); if (!s.fx.length) delete s.fx; }
    renderScenes(); refresh(); seekScene(Math.min(activeScene, project.scenes.length - 1));
  });
  $('castList').addEventListener('input', (e) => {
    const el0 = e.target.closest('[data-cid]');
    if (el0 && e.target.dataset.df) {
      const c = project.cast.find((x) => x.id === el0.dataset.cid); if (!c) return;
      c.design = c.design || blankDesign();
      const k = e.target.dataset.df, v = e.target.value;
      c.design[k] = e.target.type === 'range' ? Number(v) / 100 : v;
      if (e.target.type === 'range') e.target.previousElementSibling.textContent = `${SLIDER_LABEL[k]} ${v}%`;
      if (k === 'accent') applyFeatures(c);
      refresh(); return;
    }
    const el = e.target.closest('[data-cid]'); if (!el || !e.target.dataset.cf2) return;
    const c = project.cast.find((x) => x.id === el.dataset.cid); if (!c) return;
    if (e.target.dataset.cf2 === 'power') { if (e.target.value === 'none') delete c.power; else c.power = e.target.value; renderScenes(); refresh(); return; }
    c[e.target.dataset.cf2] = e.target.value; if (e.target.dataset.cf2 === 'skin') applyFeatures(c); refresh();
    if (e.target.dataset.cf2 === 'name') { /* names appear in scene pickers; refreshed on next full render */ }
  });
  $('castList').addEventListener('change', (e) => {      // a size preset: all the body numbers and the creature features that go with it
    if (e.target.dataset.sizesel === undefined) return;
    const c = project.cast.find((x) => x.id === e.target.closest('[data-cid]').dataset.cid); if (!c) return;
    const id = e.target.value; if (id === 'adult') delete c.size; else c.size = id;
    c.design = c.design || blankDesign();
    Object.assign(c.design, sizeNumbers(id)); c.design.features = sizeFeatures(id); applyFeatures(c);
    renderScenes(); refresh();
  });
  $('castList').addEventListener('change', (e) => {
    if (e.target.dataset.cfpack === undefined || !e.target.value) return;
    const c = project.cast.find((x) => x.id === e.target.closest('[data-cid]').dataset.cid), t = TEMPLATES[e.target.value]; if (!c || !t) return;
    for (const k of ['skin', 'hair', 'hairStyle', 'shirt', 'pants', 'accessory', 'shirtText']) c[k] = t[k];
    c.design = JSON.parse(JSON.stringify(t.design)); delete c.size; applyFeatures(c);
    if (t.power) c.power = t.power; else delete c.power;
    if (/^Character \d+$/.test(c.name)) c.name = t.name;
    renderScenes(); refresh();
  });
  $('castList').addEventListener('change', (e) => { if (e.target.dataset.cf2 === 'name') { const sc = $('sceneList').scrollTop; renderScenes(); } });
  $('movesList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-movedel]'); if (!b || !project || !project.moves) return;
    const name = b.dataset.movedel; delete project.moves[name]; if (!Object.keys(project.moves).length) delete project.moves;
    for (const s of project.scenes) {      // whoever used it goes back to something simple
      let had = false;
      for (const c of s.chars) {
        if (c.emote === name) c.emote = 'idle';
        if (c.acts) { const n0 = c.acts.length; c.acts = c.acts.filter((x) => x.do !== name); had = had || c.acts.length !== n0; if (!c.acts.length) delete c.acts; }
      }
      if (had && !s.chars.some((c) => c.acts && c.acts.length)) delete s.hold;      // an action scene that lost all its moves is just a scene again
    }
    toast('Removed the “' + pretty(name) + '” move.'); renderScenes(); refresh();
  });
  $('castList').addEventListener('click', (e) => {
    const ft = e.target.closest('[data-feat]');
    if (ft) {
      const c = project.cast.find((x) => x.id === ft.closest('[data-cid]').dataset.cid); if (!c) return;
      c.design = c.design || blankDesign();
      const cur = Array.isArray(c.design.features) ? c.design.features : [], id = ft.dataset.feat;
      c.design.features = cur.includes(id) ? cur.filter((f) => f !== id) : [...cur, id].slice(0, 8);
      applyFeatures(c); renderScenes(); refresh(); return;
    }
    const cp = e.target.closest('[data-act="clearparts"]');
    if (cp) { const c = project.cast.find((x) => x.id === cp.closest('[data-cid]').dataset.cid); if (c && c.design) { c.design.parts = c.design.parts.filter((p) => p && p.gen); renderScenes(); refresh(); } return; }
    const b = e.target.closest('[data-act="delcast"]'); if (!b) return;
    if (project.cast.length <= 1) return toast('Keep at least one character.', 'err');
    const id = b.closest('[data-cid]').dataset.cid;
    project.cast = project.cast.filter((c) => c.id !== id);
    project.scenes.forEach((s) => { if (s.lines) { s.lines = s.lines.filter((l) => l.who !== id); if (!s.lines.length) delete s.lines; } s.chars = s.chars.filter((c) => c.id !== id); if (!s.chars.length) s.chars = [{ id: project.cast[0].id, emote: 'talk', face: 'smile', pos: 'center', move: 'none' }]; });
    renderScenes(); refresh();
  });
  $('addCastBtn').onclick = () => { if (project.cast.length >= 6) return toast('Up to 6 characters.', 'err'); project.cast.push(newCastMember(lib, project.cast.length, 'Character ' + (project.cast.length + 1))); assignVoices(project.cast, lib.castVoices); renderScenes(); refresh(); };
  $('addSceneBtn').onclick = () => { project.scenes.push(newScene(lib, project.cast[0].id, 'New scene. Type what the narrator says.')); activeScene = project.scenes.length - 1; renderScenes(); refresh(); seekScene(activeScene); document.querySelector('#sceneList .scene:last-child textarea').focus(); };
  $('titleInput').addEventListener('input', (e) => { project.title = e.target.value; saveProject(); });
  $('bannerInput').addEventListener('input', (e) => { const t = e.target.value.trim(); if (t) project.banner = { ...(project.banner || {}), text: t.slice(0, 70) }; else delete project.banner; refresh(); });
  $('reviseBtn').onclick = async () => {
    const b = $('reviseBtn'); b.disabled = true; b.innerHTML = '<span class="spin"></span>';
    const ok = await applyChange($('reviseInput').value, reviseRefs);
    if (ok) { $('reviseInput').value = ''; const last = (project.chat || []).slice(-1)[0]; toast(last ? last.text : 'Updated.'); }
    b.disabled = false; b.textContent = 'Apply';
  };
}

// ---------- chat: describe the video, then keep asking for changes ----------
const CHAT_MAX = 30;
const CHAT_IDEAS = ['Make it funnier', 'Make it shorter', 'Add a twist at the end', 'Change it to night', 'Give everyone new looks', 'Make the first line a stronger hook'];
const chatClean = (a) => (Array.isArray(a) ? a : []).filter((m) => m && (m.role === 'user' || m.role === 'ai') && typeof m.text === 'string' && m.text.trim()).map((m) => ({ role: m.role, text: m.text.slice(0, 1500) })).slice(-CHAT_MAX);
let undoStack = [], chatBusy = false;

function addChat(role, text) {
  project.chat = [...(project.chat || []), { role, text: String(text).slice(0, 1500) }].slice(-CHAT_MAX);
  renderChat(); saveProject();
}
function renderChat(thinking) {
  const log = $('chatLog'); if (!log) return;
  const msgs = (project && project.chat) || [];
  log.innerHTML = msgs.map((m) => `<div class="bubble ${m.role}">${esc(m.text)}</div>`).join('') + (thinking ? `<div class="bubble ai think"><span class="spin"></span>${esc(thinking)}</div>` : '');
  log.scrollTop = log.scrollHeight;
  $('chat').classList.toggle('busy', chatBusy);
  $('chatSend').disabled = $('chatInput').disabled = chatBusy;
  $('chatUndo').disabled = chatBusy || !undoStack.length;
  $('chatChips').hidden = chatBusy;
  if (!$('chatChips').childElementCount) $('chatChips').innerHTML = CHAT_IDEAS.map((t, i) => `<button type="button" class="chip" data-i="${i}">${esc(t)}</button>`).join('');
}

// Sends one change request to the AI and swaps in the updated video. Returns true if it worked.
async function applyChange(text, tray) {
  const ins = String(text || '').trim();
  if (tray && tray.busy) { toast('Still reading your files. One moment.', 'err'); return false; }
  const refs = tray ? tray.payload() : { images: [], imageNotes: [] };
  if (ins.length < 2 && !refs.images.length) { toast('Tell the AI what to change.', 'err'); return false; }
  if (!project) return false;
  if (chatBusy) { toast('Still updating your video. One moment.', 'err'); return false; }
  chatBusy = true;
  const before = clone(project);
  addChat('user', (ins || '(use the attached references)') + refLabel(refs.images.length)); renderChat('Updating your video…');
  let ok = false;
  try {
    studio.pause();
    const asked = bodyAsked(ins);          // "make it a stickman": the request wins over the Characters pick
    const next = await reviseScript(project, ins, refs, { instruction: ins.slice(0, 300), asked }, undefined, howFor(asked || project.body || 'normal'));
    if (tray) tray.clear();
    applyRevision(next, before, asked);
    chatBusy = false;
    addChat('ai', next.note || 'Done. I updated the video.');
    ok = true;
  } catch (e) {
    chatBusy = false;
    addChat('ai', `I could not apply that: ${e.message} Try again, or word it differently.`);
  }
  chatBusy = false; renderChat();
  return ok;
}

// Swaps in the AI's updated video (keeping the chat and the idea) and remembers the old one for Undo.
function applyRevision(next, before, asked) {
  undoStack.push(before); if (undoStack.length > 5) undoStack.shift();
  project = { ...next, idea: project.idea, format: next.format || project.format, body: asked || project.body, chat: project.chat };
  if (asked && settings.body !== 'auto') { settings.body = 'auto'; saveSettings(); renderStyleGrid(); }
  activeScene = 0; studio.time = 0; studio.voiceBuffers.clear();
  renderScenes(); refresh();
}

function undoChange() {
  if (chatBusy || !undoStack.length) return;
  const prev = undoStack.pop();
  studio.pause();
  project = { ...prev, chat: project.chat };
  activeScene = 0; studio.time = 0; studio.voiceBuffers.clear();
  renderScenes(); refresh();
  addChat('ai', 'Undid the last change.');
}

function initChat() {
  const input = $('chatInput');
  const grow = () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 112) + 'px'; };
  input.addEventListener('input', grow);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('chatForm').requestSubmit(); } });
  $('chatForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const ok = await applyChange(input.value, chatRefs);
    if (ok) { input.value = ''; grow(); }
  });
  $('chatChips').addEventListener('click', async (e) => { const b = e.target.closest('.chip'); if (!b) return; await applyChange(CHAT_IDEAS[Number(b.dataset.i)]); });
  $('chatUndo').onclick = undoChange;
}

// ---------- playback & export ----------
const VOICE_NAME = { eleven: 'ElevenLabs voice', ai: 'Gemini AI voice' };
const cloudVoice = (m) => m === 'eleven' || m === 'ai';
const voiceAvailable = (m) => (m === 'eleven' ? !!info.eleven : m === 'ai' ? !!info.tts : true);

/** Makes sure narration audio exists for the chosen voice. If a cloud voice fails it falls back
 *  ElevenLabs -> Gemini -> device voice (for this session only, so the saved choice is kept). */
let voicesBusy = false;
async function ensureVoices() {
  voicesBusy = true;
  try { return await ensureVoicesNow(); } finally { voicesBusy = false; }
}
async function ensureVoicesNow() {
  const missing = () => studio.voiceJobs().length > 0;
  let rounds = 0;
  while (cloudVoice(settings.voiceMode)) {
    const mode = settings.voiceMode;
    let reason = 'not available right now';
    if (voiceAvailable(mode)) {
      if (!missing()) return true;
      try {
        const msg = (d, t, note) => showStageMsg(`<div><span class="spin"></span><div>Preparing the ${hasDialogue(project) ? 'voices' : 'narration'}…${t ? ` ${d}/${t}` : ''}${note ? `<br><small>${esc(note)}</small>` : ''}</div></div>`);
        msg(0, 0);
        await studio.prepareVoices(msg);
        hideStageMsg(); updateTimeUI(studio.time, studio.total);
        if (missing() && ++rounds < 3) continue;                            // the story was edited while the narration was being made
        return true;
      } catch (e) { hideStageMsg(); reason = e.message || 'failed'; }
    }
    const next = mode === 'eleven' && info.tts ? 'ai' : 'device';
    settings.voiceMode = next; syncVoiceUI(); refresh();
    toast(`${VOICE_NAME[mode]} isn’t working (${reason}). ` + (next === 'ai' ? 'Trying the Gemini AI voice instead.' : 'Using your device voice for the preview; it can’t be recorded into the exported video.'), 'err');
  }
  return false;
}

const stillPreparing = () => { if (!voicesBusy) return false; toast('Still preparing the narration. One moment.', 'err'); return true; };
async function togglePlay(forcePlay) {
  if (!project) return;
  if (stillPreparing()) return;          // a second tap must not start a second narration run
  if (studio.playing && !forcePlay) { studio.pause(); syncPlay(); return; }
  if (studio.playing) return;
  audio.ensure();
  audio.setVolumes({});
  // Narration lengths replace the estimated lengths once the voice is ready, so keep the
  // viewer on the same scene (and the same spot inside it) instead of the same timestamp.
  const si = studio.sceneAt(studio.time), before = studio.scenes[si];
  const frac = before ? (studio.time - before.start) / Math.max(0.01, before.dur) : 0;
  await ensureVoices();
  const after = studio.scenes[si];
  if (after && before) studio.time = Math.min(after.start + frac * after.dur, Math.max(0, studio.total - 0.2));
  studio.play(); syncPlay();
}
function syncPlay() { const b = $('playBtn'); b.textContent = studio.playing ? '⏸' : '▶'; b.setAttribute('aria-label', studio.playing ? 'Pause' : 'Play'); }

let lastUrl = null;
async function doExport() {
  if (!project) return toast('Write a story first.', 'err');
  if (studio.exporting) { studio.cancelExport(); return; }
  if (stillPreparing()) return;
  const btn = $('exportBtn'); const prog = $('expProg'), hint = $('expHint');
  audio.ensure();
  btn.disabled = true;
  const ok = await ensureVoices();
  btn.disabled = false;
  const [w, h] = sizeFor($('qualitySel').value);
  btn.textContent = '✖ Cancel export'; prog.hidden = false; prog.firstElementChild.style.width = '0%'; hint.hidden = false;
  hint.textContent = `Recording in real time (about ${Math.ceil(studio.total)}s). If you switch apps it pauses and carries on when you come back.` + (settings.voiceMode === 'device' ? ' Device voice can’t be recorded, so this video will have music and effects only.' : '');
  $('result').hidden = true; syncPlay();
  try {
    const r = await studio.exportVideo({ w, h, onProgress: (p) => { prog.firstElementChild.style.width = (p * 100).toFixed(1) + '%'; } });
    if (lastUrl) URL.revokeObjectURL(lastUrl);
    lastUrl = URL.createObjectURL(r.blob);
    const name = (project.title || 'story').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'story';
    $('resultVideo').src = lastUrl; $('dlBtn').href = lastUrl; $('dlBtn').download = `${name}.${r.ext}`; $('result').hidden = false;
    const file = new File([r.blob], `${name}.${r.ext}`, { type: r.mime });
    const canShare = navigator.canShare && navigator.canShare({ files: [file] });
    $('shareBtn').hidden = !canShare; $('shareBtn').onclick = () => navigator.share({ files: [file], title: project.title }).catch(() => {});
    toast('Video ready!'); $('result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (e) { if (e.message !== 'Export cancelled') toast(e.message, 'err'); }
  finally { btn.textContent = '⬇ Export video'; prog.hidden = true; hint.hidden = true; syncPlay(); }
}

// ---------- settings dialog / PWA ----------
function openSettings() {
  $('aiInfo').textContent = (info.ai ? `Story AI connected (${info.model}). ` : 'The story AI is not connected on this server right now. You can still make basic drafts offline. ') + (info.eleven ? 'ElevenLabs narration is available. ' : '') + 'Everything runs on this app’s server, so nobody needs to enter a key.';
  applyTheme();
  const dlg = $('settingsDlg'); dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
}

// ---------- init ----------
async function init() {
  applyTheme();
  initRefs();
  lib = await loadLibrary();
  // fonts must be ready before canvas text is drawn
  try { await Promise.all([document.fonts.load('900 40px "Archivo Black"'), document.fonts.load('700 20px Poppins')]); } catch { /* fall back to system fonts */ }

  studio = new Studio({ out: $('screen'), gl: $('gl'), audio, hooks: {
    onFrame: (time, total, i) => { updateTimeUI(time, total); if (studio.playing && i !== activeScene) { activeScene = i; document.querySelectorAll('#sceneList .scene').forEach((el, k) => el.classList.toggle('active', k === i)); } },
    onEnd: () => syncPlay(),
  } });
  studio.fxSchema = lib.effects; studio.gfxSchema = lib.graphics; studio.voiceProfiles = lib.castVoices || [];
  await studio.init3d();
  studio.setSize(540, 960);

  // controls
  $('idea').addEventListener('input', () => { $('ideaCount').textContent = `${$('idea').value.length} / 1200`; saveDraft($('idea').value.trim() === (project && project.idea || '').trim() ? '' : $('idea').value); });
  $('surpriseBtn').onclick = surprise;
  $('ideaChips').addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (!c) return; $('idea').value = chipIdeas[Number(c.dataset.i)]; $('idea').dispatchEvent(new Event('input')); $('ideaChips').querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === c)); });
  bindSeg('lengthSeg', 'length'); segSync('lengthSeg', settings.length);
  bindSeg('capSeg', 'captionStyle', () => { studio.settings = S(); refresh(); }); segSync('capSeg', settings.captionStyle);
  renderAccent();
  $('accentRow').addEventListener('click', (e) => { const b = e.target.closest('.swatch'); if (!b) return; settings.accent = b.dataset.c; saveSettings(); renderAccent(); refresh(); });
  $('voiceId').innerHTML = lib.voices.map((v) => `<option value="${esc(v.id)}">${esc(v.label)}</option>`).join(''); $('voiceId').value = settings.voiceId;
  $('elevenVoice').innerHTML = lib.elevenVoices.map((v) => `<option value="${esc(v.id)}">${esc(v.label)}</option>`).join('');
  if (!lib.elevenVoices.some((v) => v.id === settings.elevenVoice)) settings.elevenVoice = lib.elevenVoices[0].id;
  $('elevenVoice').value = settings.elevenVoice;
  $('elevenVoice').onchange = (e) => { settings.elevenVoice = e.target.value; saveSettings(); refresh(); };
  $('voiceMode').onchange = (e) => { settings.voiceMode = e.target.value; settings.voiceChosen = true; saveSettings(); syncVoiceUI(); refresh(); };
  $('voiceId').onchange = (e) => { settings.voiceId = e.target.value; saveSettings(); refresh(); };
  $('deviceVoice').onchange = (e) => { settings.deviceVoice = e.target.value; saveSettings(); };
  $('rate').oninput = (e) => { settings.rate = Number(e.target.value); saveSettings(); syncVoiceUI(); refresh(); };
  $('musicChk').checked = settings.music; $('sfxChk').checked = settings.sfx;
  $('musicChk').onchange = (e) => { settings.music = e.target.checked; saveSettings(); studio.settings = S(); if (studio.playing) { settings.music ? audio.startMusic(studio._look()) : audio.stopMusic(); } };
  $('sfxChk').onchange = (e) => { settings.sfx = e.target.checked; saveSettings(); studio.settings = S(); };
  $('qualitySel').value = settings.quality; $('qualitySel').onchange = (e) => { settings.quality = e.target.value; saveSettings(); };
  if ('speechSynthesis' in window) { fillDeviceVoices(); speechSynthesis.onvoiceschanged = fillDeviceVoices; } else { $('voiceMode').querySelector('[value="device"]').disabled = true; }
  syncVoiceUI();
  $('generateBtn').onclick = generate;
  if (settings.dim === '3d' && !studio.has3d) { settings.dim = '2d'; saveSettings(); toast('3D isn’t supported on this device, so the 2D designs are used.'); }
  renderStyleGrid(false);
  const seg = (id, key) => $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) pickStyle(key, b.dataset.v); });
  seg('dimSeg', 'dim'); seg('bodySeg', 'body'); seg('lightSeg', 'light');
  $('styleGrid').addEventListener('click', (e) => { const b = e.target.closest('.style-card'); if (b) pickStyle('skin', b.dataset.i); });
  let bodyTimer = null;     // on Auto, typing "roblox" or "stickman" changes the previews
  $('idea').addEventListener('input', () => { if (settings.body !== 'auto') return; clearTimeout(bodyTimer); bodyTimer = setTimeout(() => { if (pickerBody() !== shownBody) renderStyleGrid(); }, 300); });
  wireScenes();

  // playback
  $('playBtn').onclick = () => togglePlay();
  $('scrub').addEventListener('input', (e) => { scrubbing = true; if (project) studio.seek((Number(e.target.value) / 1000) * studio.total); });
  $('scrub').addEventListener('change', () => { scrubbing = false; });
  $('exportBtn').onclick = doExport;
  $('screen').addEventListener('click', () => togglePlay());

  // nav + header
  $('nav').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setView(b.dataset.view); });
  $('themeBtn').onclick = () => { settings.theme = effectiveDark() ? 'light' : 'dark'; saveSettings(); applyTheme(); };
  $('settingsBtn').onclick = openSettings;
  $('closeSettings').onclick = () => $('settingsDlg').close();
  $('settingsDlg').addEventListener('click', (e) => { if (e.target === $('settingsDlg')) $('settingsDlg').close(); });
  $('themeSeg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; settings.theme = b.dataset.v; saveSettings(); applyTheme(); });
  $('resetBtn').onclick = () => { if (confirm('Delete your saved story and settings on this device?')) { localStorage.removeItem(KEY_S); localStorage.removeItem(KEY_P); location.reload(); } };
  $('voiceTestBtn').onclick = async () => {
    const out = $('voiceTestOut'), btn = $('voiceTestBtn'); btn.disabled = true; out.innerHTML = '<li>Testing…</li>';
    const lines = [];
    const run = async (label, available, provider, voice) => {
      if (!available) { lines.push(`${label}: not set up on this server.`); return; }
      try { await fetchTts(`Test ${100 + Math.floor(Math.random() * 900)}.`, voice, provider); /* a new phrase each time, so a saved answer can't hide a problem */ lines.push(`✅ ${label} works.`); } catch (e) { lines.push(`❌ ${label}: ${e.message}`); }
    };
    await run('ElevenLabs voice', info.eleven, 'eleven', settings.elevenVoice);
    await run('Gemini voice', info.tts, 'gemini', settings.voiceId);
    out.innerHTML = lines.map((l) => `<li>${esc(l)}</li>`).join(''); btn.disabled = false;
  };
  initInstall({ toast });
  document.addEventListener('keydown', (e) => { if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement.tagName) && project) { e.preventDefault(); togglePlay(); } });

  // project
  const saved = load(KEY_P);
  try { project = saved && saved.scenes && saved.cast ? (await import('./ai.js')).sanitizeScript(saved, lib) : null; if (project) { project.idea = saved.idea; project.chat = chatClean(saved.chat); project.body = BODIES.includes(saved.body) ? saved.body : detectBody(saved.idea); } } catch { project = null; }
  if (!project) project = { ...clone(SAMPLE), sample: true };
  if (project.sample === undefined && project.title === SAMPLE.title && !saved) project.sample = true;
  if (!project.chat || !project.chat.length) project.chat = [{ role: 'ai', text: project.sample ? 'This is a sample video. Describe your own idea on the Create tab, or ask me for a change here, like “make it funnier”.' : 'Ask me to change anything about this video.' }];
  placeChat(); initChat();
  $('idea').value = loadDraft() || project.idea || ''; $('ideaCount').textContent = `${$('idea').value.length} / 1200`;
  renderAll(); refresh();
  if (new URLSearchParams(location.search).get('source') === 'shortcut') { setView('create'); $('idea').focus(); }

  // status pill
  info = await health();
  const pill = $('aiStatus'); pill.querySelector('.dot').className = 'dot ' + (info.ai ? 'ok' : 'bad'); pill.querySelector('span').textContent = info.ai ? 'AI ready' : 'AI offline';
  // ElevenLabs only shows up when the server has a key for it; it is the default until the user picks something else.
  const elevenOpt = $('voiceMode').querySelector('[value="eleven"]'); elevenOpt.hidden = elevenOpt.disabled = !info.eleven;
  if (info.eleven && !settings.voiceChosen) settings.voiceMode = 'eleven';
  if (!info.eleven && settings.voiceMode === 'eleven') settings.voiceMode = 'ai';
  if (!info.tts && settings.voiceMode === 'ai') settings.voiceMode = info.eleven ? 'eleven' : 'device';
  syncVoiceUI(); refresh();
  surprise();
  document.documentElement.dataset.ready = '1';
  renderStyleGrid();
  resumeJobs();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('/sw.js').catch(() => {});
}
init().catch((e) => { console.error(e); toast('Something went wrong starting the app: ' + e.message, 'err'); });
