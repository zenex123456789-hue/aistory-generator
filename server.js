'use strict';
/**
 * AI Story Studio server (zero dependencies, Node 18+).
 *
 *  - serves the web app in ./public (installable PWA for phones and PCs)
 *  - holds the AI key SERVER-SIDE so every user of the app gets the built-in AI
 *    without the key ever reaching the browser
 *  - exposes a small, locked-down API (ideas / script / revise / tts) instead of a
 *    generic chat proxy, so the shared key can't be used as a free general chatbot
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = __dirname;
const PUB = path.join(ROOT, 'public');

// ---------- config ----------
function loadEnvFile() {
  try {
    const txt = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
    for (const line of txt.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!m || line.trim().startsWith('#')) continue;
      if (process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  } catch { /* no .env file: use real environment variables */ }
}
loadEnvFile();

const CFG = {
  base: (process.env.OPENAI_COMPAT_BASE_URL || '').replace(/\/+$/, ''),
  model: process.env.OPENAI_COMPAT_MODEL || '',
  key: process.env.OPENAI_COMPAT_API_KEY || '',
  port: Number(process.env.PORT) || 3000,
  host: process.env.HOST || '0.0.0.0',
  ttsModel: process.env.TTS_MODEL || 'gemini-2.5-flash-preview-tts',
  ttsEnabled: process.env.TTS_ENABLED !== '0',
  elevenKey: process.env.ELEVENLABS_API_KEY || '',
  elevenModel: process.env.ELEVENLABS_MODEL || 'eleven_flash_v2_5',
  elevenBase: (process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io').replace(/\/+$/, ''),
  elevenCharsPerHour: Number(process.env.ELEVEN_CHARS_PER_HOUR) || 40000, // protects your ElevenLabs credits
  perIp10min: Number(process.env.AI_RATE_PER_IP_10MIN) || 25,
  globalPerHour: Number(process.env.AI_GLOBAL_PER_HOUR) || 400,
};
CFG.ttsBase = (process.env.TTS_BASE_URL || CFG.base.replace(/\/openai$/, '')).replace(/\/+$/, '');
CFG.aiReady = Boolean(CFG.base && CFG.model && CFG.key);
CFG.elevenReady = Boolean(CFG.elevenKey);

const LIB = JSON.parse(fs.readFileSync(path.join(PUB, 'data', 'library.json'), 'utf8'));

function redact(s) {
  s = String(s);
  if (CFG.key) s = s.split(CFG.key).join('***');
  if (CFG.elevenKey) s = s.split(CFG.elevenKey).join('***');
  return s;
}

// ---------- prompts ----------
const LENGTHS = {
  short: { scenes: 6, label: 'about 20-25 seconds' },
  medium: { scenes: 10, label: 'about 40 seconds' },
  long: { scenes: 14, label: 'about 60 seconds' },
};

const SHAPE = `{
  "title": "short catchy title",
  "cast": [ { "id": "a", "name": "Name", "skin": "#f1c7a0", "hair": "#3b2a1e", "hairStyle": "short", "shirt": "#3b5bdb", "pants": "#243b9e", "accessory": "none", "shirtText": "" } ],
  "scenes": [ {
    "text": "narration for this scene (also shown as captions)",
    "setting": "street", "time": "day", "shot": "medium", "camera": "push",
    "chars": [ { "id": "a", "emote": "talk", "face": "smile", "pos": "center", "move": "none" } ],
    "props": [], "crowd": false, "shadowTwin": false, "hud": null, "sfx": "none"
  } ]
}`;

function allowedBlock() {
  const L = LIB;
  return [
    `setting: ${L.settings.join(' | ')}`,
    `time: ${L.times.join(' | ')}`,
    `shot: ${L.shots.join(' | ')}`,
    `camera: ${L.cameras.join(' | ')}`,
    `emote: ${L.emotes.join(' | ')}`,
    `face: ${L.faces.join(' | ')}`,
    `pos: ${L.positions.join(' | ')}`,
    `move: ${L.moves.join(' | ')}`,
    `hairStyle: ${L.hairStyles.join(' | ')}`,
    `accessory: ${L.accessories.join(' | ')}`,
    `props: any of ${L.props.join(', ')}`,
    `sfx: ${L.sfx.join(' | ')}`,
  ].join('\n');
}

function scriptSystemPrompt(sceneCount, lengthLabel) {
  return `You are a viral short-form video director. Turn the user's idea into a vertical story video script (TikTok / Reels / Shorts) as ONE JSON object and nothing else - no markdown, no commentary.

The videos are narrated stories played over simple animated characters: a punchy hook in the first line, a scene change every 2-5 seconds, an escalation, and a twist or satisfying payoff at the end. Narration is what the narrator says out loud and what appears as on-screen captions: one or two short sentences per scene, 6-18 words, conversational, no stage directions, no emojis, no scene numbers.

JSON shape (example values):
${SHAPE}

Allowed values (use ONLY these):
${allowedBlock()}

Rules:
- Exactly ${sceneCount} scenes (${lengthLabel}).
- 1 to 4 characters in "cast"; every chars[].id must exist in the cast; at most 3 characters in one scene; give each character distinct colors; "hair", "skin", "shirt", "pants" are #rrggbb.
- "shirtText" is optional, up to 5 letters printed on the shirt (e.g. a name or number), otherwise "".
- Vary shots and camera moves. Use closeup for emotional beats, wide to establish a new location.
- Match emote and face to the narration (shock for surprises, happy for wins, sad for losses, run/walk for travelling, talk when someone is speaking).
- "move" only makes sense with walk or run; otherwise "none".
- "hud" is only for stories with a counter or progression (days, speed, score, money): {"label":"DAY 3","value":"160 km/h","progress":0.3}. Otherwise null.
- "crowd" true only for stadiums, busy streets, parties.
- "shadowTwin" true only for a mysterious or dance moment in a "cafe" or "room" scene: the character's shadow on the wall moves on its own. Use it at most once or twice, otherwise false.
- "props" are small held or nearby objects; keep it to 0-2 per scene. Use "sfx" sparingly.
- Write the narration in the same language as the user's idea.`;
}

function ideasSystemPrompt() {
  return `You invent viral short-form story video ideas (TikTok / Reels / Shorts): a clear hook, a relatable or surprising situation, and a twist. Return ONE JSON object: {"ideas":["...", "...", "...", "...", "...", "..."]} with exactly 6 different one-sentence ideas (max 28 words each) covering different genres (funny, wholesome, mystery, sports, school, survival). No markdown.`;
}

// ---------- helpers ----------
function parseJsonLoose(text) {
  if (typeof text !== 'string') throw new Error('empty');
  let t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  try { return JSON.parse(t); } catch { /* fall through */ }
  const a = t.indexOf('{'); const b = t.lastIndexOf('}');
  if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
  throw new Error('no json');
}

class HttpError extends Error {
  constructor(status, msg, code) { super(msg); this.status = status; this.code = code || 'error'; }
}

async function chat(messages, { json = true, temperature = 0.9, maxTokens = 4096 } = {}) {
  if (!CFG.aiReady) throw new HttpError(503, 'The AI is not configured on this server yet.', 'ai_not_configured');
  const url = CFG.base + '/chat/completions';
  const bodyBase = { model: CFG.model, messages, temperature, max_tokens: maxTokens };
  let useFormat = json;
  for (let attempt = 0; attempt < 3; attempt++) {
    const body = useFormat ? { ...bodyBase, response_format: { type: 'json_object' } } : bodyBase;
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + CFG.key },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(75000),
      });
    } catch (e) {
      console.error('[ai] network error:', redact(e && e.message));
      throw new HttpError(502, 'Could not reach the AI service. Try again in a moment.', 'ai_unreachable');
    }
    if (res.ok) {
      const data = await res.json();
      const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (!text) throw new HttpError(502, 'The AI returned an empty answer. Try again.', 'ai_empty');
      return text;
    }
    const errText = redact(await res.text().catch(() => '')).slice(0, 400);
    console.error('[ai] upstream', res.status, errText);
    if (res.status === 400 && useFormat) { useFormat = false; continue; }          // model without JSON mode
    if ((res.status === 429 || res.status >= 500) && attempt < 2) { await new Promise(r => setTimeout(r, 1200 * (attempt + 1))); continue; }
    if (res.status === 401 || res.status === 403) throw new HttpError(502, 'The AI service rejected the server key. The app owner needs to check the key.', 'ai_auth');
    if (res.status === 429) throw new HttpError(429, 'The AI is busy right now. Wait a few seconds and try again.', 'ai_busy');
    throw new HttpError(502, 'The AI service returned an error. Try again.', 'ai_error');
  }
  throw new HttpError(502, 'The AI service returned an error. Try again.', 'ai_error');
}

async function chatJson(messages, opts) {
  let text = await chat(messages, opts);
  try { return parseJsonLoose(text); } catch { /* retry once with a nudge */ }
  text = await chat([...messages, { role: 'assistant', content: String(text).slice(0, 2000) }, { role: 'user', content: 'That was not valid JSON. Reply again with ONLY the JSON object.' }], opts);
  try { return parseJsonLoose(text); } catch { throw new HttpError(502, 'The AI answer could not be read. Try again.', 'ai_bad_json'); }
}

// ---------- rate limiting (best effort, in memory) ----------
const hits = new Map();
let globalHits = [];
function allow(ip, bucket) {
  const now = Date.now();
  globalHits = globalHits.filter(t => now - t < 3600e3);
  if (globalHits.length >= CFG.globalPerHour) return false;
  const k = ip + '|' + bucket;
  const arr = (hits.get(k) || []).filter(t => now - t < 600e3);
  if (arr.length >= CFG.perIp10min * (bucket === 'tts' ? 4 : 1)) { hits.set(k, arr); return false; }
  arr.push(now); hits.set(k, arr); globalHits.push(now);
  if (hits.size > 5000) for (const [key, v] of hits) if (!v.length || now - v[v.length - 1] > 600e3) hits.delete(key);
  return true;
}

function clientIp(req) {
  const xf = req.headers['x-forwarded-for'];
  return (xf ? String(xf).split(',')[0].trim() : req.socket.remoteAddress) || 'unknown';
}

// ---------- ElevenLabs voice (optional) ----------
// Output is raw 16-bit mono PCM @24kHz, the same shape the Gemini voice returns, so the client treats both alike.
const elevenSpend = [];            // [{t, n}] characters spent in the last hour
const elevenCache = new Map();     // key -> base64 PCM (small LRU, avoids paying twice for a replay)
let elevenCacheBytes = 0;
const ELEVEN_CACHE_MAX = 40 * 1024 * 1024;

function elevenBudgetLeft() {
  const now = Date.now();
  while (elevenSpend.length && now - elevenSpend[0].t > 3600e3) elevenSpend.shift();
  return CFG.elevenCharsPerHour - elevenSpend.reduce((a, e) => a + e.n, 0);
}

async function elevenSpeak(text, voice) {
  const ckey = crypto.createHash('sha1').update(`${CFG.elevenModel}|${voice}|${text}`).digest('hex');
  if (elevenCache.has(ckey)) { const v = elevenCache.get(ckey); elevenCache.delete(ckey); elevenCache.set(ckey, v); return v; }
  if (text.length > elevenBudgetLeft()) throw new HttpError(429, 'The ElevenLabs voice budget is used up for now.', 'eleven_budget');
  let r;
  try {
    r = await fetch(`${CFG.elevenBase}/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=pcm_24000`, {
      method: 'POST',
      headers: { 'xi-api-key': CFG.elevenKey, 'Content-Type': 'application/json', Accept: 'application/octet-stream' },
      body: JSON.stringify({ text, model_id: CFG.elevenModel }),
      signal: AbortSignal.timeout(60000),
    });
  } catch (e) {
    console.error('[eleven] network error:', redact(e && e.message));
    throw new HttpError(502, 'ElevenLabs voice unreachable.', 'eleven_unreachable');
  }
  if (!r.ok) {
    console.error('[eleven] upstream', r.status, redact(await r.text().catch(() => '')).slice(0, 300));
    throw new HttpError(502, 'ElevenLabs voice failed.', 'eleven_error');
  }
  const pcm = Buffer.from(await r.arrayBuffer());
  if (pcm.length < 2000) throw new HttpError(502, 'ElevenLabs voice returned no audio.', 'eleven_empty');
  elevenSpend.push({ t: Date.now(), n: text.length }); // only successful (billed) calls count
  const b64 = pcm.toString('base64');
  elevenCache.set(ckey, b64); elevenCacheBytes += b64.length;
  while (elevenCacheBytes > ELEVEN_CACHE_MAX && elevenCache.size) { const [k, v] = elevenCache.entries().next().value; elevenCache.delete(k); elevenCacheBytes -= v.length; }
  return b64;
}

// ---------- API ----------
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

async function handleApi(req, res, pathname) {
  if (pathname === '/api/health' && req.method === 'GET') {
    return send(res, 200, { ok: true, ai: CFG.aiReady, model: CFG.aiReady ? CFG.model : null, tts: CFG.aiReady && CFG.ttsEnabled, eleven: CFG.elevenReady });
  }
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const ip = clientIp(req);
  const body = await readJson(req);

  if (pathname === '/api/ideas') {
    if (!allow(ip, 'ai')) throw new HttpError(429, 'Too many requests. Try again in a few minutes.', 'rate');
    const seed = str(body.topic, 200);
    const out = await chatJson([
      { role: 'system', content: ideasSystemPrompt() },
      { role: 'user', content: seed ? `Give 6 ideas related to: ${seed}` : 'Give 6 fresh ideas.' },
    ], { temperature: 1, maxTokens: 900 });
    const ideas = (Array.isArray(out.ideas) ? out.ideas : []).map(s => str(s, 220)).filter(Boolean).slice(0, 6);
    if (!ideas.length) throw new HttpError(502, 'No ideas came back. Try again.', 'ai_empty');
    return send(res, 200, { ideas });
  }

  if (pathname === '/api/script') {
    if (!allow(ip, 'ai')) throw new HttpError(429, 'Too many requests. Try again in a few minutes.', 'rate');
    const idea = str(body.idea, 1200);
    if (idea.length < 3) throw new HttpError(400, 'Type your story idea first.');
    const len = LENGTHS[body.length] || LENGTHS.medium;
    const mode = body.mode === '2d' ? 'The video will be a flat 2D stick-figure animation.' : 'The video will be a 3D low-poly blocky-character animation.';
    const script = await chatJson([
      { role: 'system', content: scriptSystemPrompt(len.scenes, len.label) },
      { role: 'user', content: `${mode}\nStory idea: ${idea}` },
    ], { temperature: 0.95, maxTokens: 6000 });
    return send(res, 200, { script });
  }

  if (pathname === '/api/revise') {
    if (!allow(ip, 'ai')) throw new HttpError(429, 'Too many requests. Try again in a few minutes.', 'rate');
    const instruction = str(body.instruction, 600);
    if (instruction.length < 2) throw new HttpError(400, 'Tell the AI what to change.');
    let current;
    try { current = JSON.stringify(body.script); } catch { current = ''; }
    if (!current || current.length > 40000) throw new HttpError(400, 'Script is missing or too large.');
    const n = Array.isArray(body.script && body.script.scenes) ? body.script.scenes.length : 8;
    const script = await chatJson([
      { role: 'system', content: scriptSystemPrompt(n, 'keep the current length unless asked otherwise') + '\n\nYou are EDITING an existing script. Apply the user\'s instruction and return the FULL updated script in the same JSON shape. Keep everything the instruction does not mention. The scene count may change only if the instruction asks for it.' },
      { role: 'user', content: `Current script:\n${current}\n\nInstruction: ${instruction}` },
    ], { temperature: 0.7, maxTokens: 6000 });
    return send(res, 200, { script });
  }

  if (pathname === '/api/tts' && body.provider === 'eleven') {
    if (!CFG.elevenReady) throw new HttpError(503, 'ElevenLabs voice is not available.', 'eleven_off');
    if (!allow(ip, 'tts')) throw new HttpError(429, 'Too many voice requests. Try again in a few minutes.', 'rate');
    const text = str(body.text, 600);
    if (!text) throw new HttpError(400, 'No text to speak.');
    const voice = LIB.elevenVoices.some(v => v.id === body.voice) ? body.voice : LIB.elevenVoices[0].id;
    return send(res, 200, { pcm: await elevenSpeak(text, voice), sampleRate: 24000 });
  }

  if (pathname === '/api/tts') {
    if (!CFG.aiReady || !CFG.ttsEnabled) throw new HttpError(503, 'AI voice is not available.', 'tts_off');
    if (!allow(ip, 'tts')) throw new HttpError(429, 'Too many voice requests. Try again in a few minutes.', 'rate');
    const text = str(body.text, 600);
    if (!text) throw new HttpError(400, 'No text to speak.');
    const voice = LIB.voices.some(v => v.id === body.voice) ? body.voice : 'Kore';
    let r;
    try {
      r = await fetch(`${CFG.ttsBase}/models/${encodeURIComponent(CFG.ttsModel)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': CFG.key },
        body: JSON.stringify({
          contents: [{ parts: [{ text }] }],
          generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
        }),
        signal: AbortSignal.timeout(60000),
      });
    } catch (e) {
      console.error('[tts] network error:', redact(e && e.message));
      throw new HttpError(502, 'AI voice unreachable.', 'tts_unreachable');
    }
    if (!r.ok) {
      console.error('[tts] upstream', r.status, redact(await r.text().catch(() => '')).slice(0, 300));
      throw new HttpError(502, 'AI voice failed.', 'tts_error');
    }
    const data = await r.json();
    const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    const inline = parts && parts.find(p => p.inlineData && p.inlineData.data);
    if (!inline) throw new HttpError(502, 'AI voice returned no audio.', 'tts_empty');
    const mime = inline.inlineData.mimeType || 'audio/L16;rate=24000';
    const rate = Number((/rate=(\d+)/.exec(mime) || [])[1]) || 24000;
    return send(res, 200, { pcm: inline.inlineData.data, sampleRate: rate });
  }

  throw new HttpError(404, 'Not found');
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 80 * 1024) { reject(new HttpError(413, 'Request too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(new HttpError(400, 'Invalid JSON')); } });
    req.on('error', reject);
  });
}

function send(res, status, obj) {
  const b = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(b);
}

// ---------- static files ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
};

function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed');
  let rel;
  try { rel = decodeURIComponent(pathname); } catch { throw new HttpError(400, 'Bad path'); }
  if (rel.includes('\0')) throw new HttpError(400, 'Bad path');
  let file = path.normalize(path.join(PUB, rel));
  if (file !== PUB && !file.startsWith(PUB + path.sep)) throw new HttpError(403, 'Forbidden');
  let st;
  try { st = fs.statSync(file); if (st.isDirectory()) { file = path.join(file, 'index.html'); st = fs.statSync(file); } }
  catch { throw new HttpError(404, 'Not found'); }
  const ext = path.extname(file).toLowerCase();
  const etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
  const heavy = ext === '.ttf' || ext === '.png' || ext === '.ico';
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': heavy ? 'public, max-age=604800' : 'no-cache',
    ETag: etag,
  };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
  res.writeHead(200, { ...headers, 'Content-Length': st.size });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}

const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'",
};

const server = http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries(SECURITY)) res.setHeader(k, v);
  try {
    const { pathname } = new URL(req.url, 'http://x');
    if (pathname.startsWith('/api/')) await handleApi(req, res, pathname);
    else serveStatic(req, res, pathname);
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (!(e instanceof HttpError)) console.error('[server]', redact(e && e.stack || e));
    if (res.headersSent) return res.end();
    const isApi = String(req.url).startsWith('/api/');
    if (isApi) send(res, status, { error: e instanceof HttpError ? e.message : 'Server error', code: e.code || 'error' });
    else { res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(status === 404 ? 'Not found' : 'Error'); }
  }
});

if (require.main === module) {
  server.listen(CFG.port, CFG.host, () => {
    console.log(`AI Story Studio running on http://localhost:${CFG.port}`);
    console.log(CFG.aiReady ? `AI ready (model: ${CFG.model})` : 'AI NOT configured - set OPENAI_COMPAT_BASE_URL, OPENAI_COMPAT_MODEL and OPENAI_COMPAT_API_KEY');
  });
}
module.exports = { server, CFG };
