'use strict';
// Tiny local stand-in for an OpenAI-compatible AI endpoint (+ Gemini TTS) so the app can be developed and tested offline.
//   node test/mock-ai.js            -> http://localhost:4010/v1beta/openai
const http = require('node:http');
const PORT = Number(process.env.MOCK_PORT) || 4010;

const STORY = {
  title: 'The Smallest Player',
  cast: [
    { id: 'a', name: 'Huss', skin: '#f2c9a0', hair: '#4a2f1b', hairStyle: 'short', shirt: '#3d5bd9', pants: '#2a3a9c', accessory: 'beanie', shirtText: 'HUSS',
      design: { height: 0.72, build: 0.9, headSize: 1.35, outfit: 'hoodie', bottoms: 'shorts', accent: '#ffd23f', shoes: '#e8453c', parts: [{ on: 'torso', shape: 'box', size: [0.5, 0.6, 0.25], pos: [0, 0, -0.34], color: '#2f9e6e' }] } },
    { id: 'b', name: 'Mia', skin: '#d9a073', hair: '#2b1a12', hairStyle: 'long', shirt: '#e86fa4', pants: '#4b3a5c', accessory: 'none', shirtText: '' },
    { id: 'c', name: 'Coach', skin: '#8a5a3c', hair: '#1a1a1a', hairStyle: 'bald', shirt: '#e8453c', pants: '#f4f4f4', accessory: 'glasses', shirtText: '21',
      design: { height: 1.15, build: 1.3, outfit: 'suit', accent: '#ffd23f', parts: [{ on: 'handR', shape: 'cyl', size: [0.06, 0.5, 0.06], pos: [0, 0.2, 0.1], color: '#ffffff' }] } },
  ],
  places: {
    p1: { name: 'Sunny gym yard', light: 'day', sky: ['#3b8be0', '#cfeaff'], ground: { color: '#6fbf5a', kind: 'plain' }, objects: [
      { type: 'mountain', x: -30, z: -95, s: 4, color: '#7f8fb0', color2: '#ffffff' }, { type: 'tree', count: 8, xr: [-22, 22], zr: [-6, -35], sr: [0.9, 1.6], seed: 3 },
      { type: 'fence', x: 0, z: -9, count: 3, xr: [-10, 10], color: '#a1744b' }, { type: 'cloud', count: 3, xr: [-40, 40], yr: [20, 32], z: -60, seed: 4 } ] },
    p2: { name: 'Golden hour field', light: 'sunset', sky: ['#7a3a8c', '#ffb36b'], glow: '#ff9a4a', ground: { color: '#c9a45a' }, objects: [
      { type: 'sun', x: 25, y: 10, z: -110, s: 2.4 }, { type: 'palm', count: 5, xr: [-20, 20], zr: [-6, -26], sr: [1, 1.6], seed: 6 }, { type: 'rock', count: 5, xr: [-18, 18], zr: [-4, -20], seed: 9 } ] },
  },
  scenes: [
    { text: 'Everyone said Huss was too small to play basketball.', place: 'p1', setting: 'court', time: 'day', shot: 'wide', camera: 'push', chars: [{ id: 'a', emote: 'dribble', face: 'neutral', pos: 'center', move: 'none' }], props: ['ball'], crowd: false, hud: null, sfx: 'none' },
    { text: 'But every single morning, he showed up before the sun.', place: 'p2', setting: 'street', time: 'sunset', shot: 'medium', camera: 'pan', chars: [{ id: 'a', emote: 'run', face: 'smile', pos: 'center', move: 'toward' }], props: [], crowd: false, hud: { label: 'DAY 1', value: '4 km/h', progress: 0.1 }, sfx: 'whoosh' },
    { text: 'Mia watched from the fence and could not believe it.', place: 'p1', setting: 'court', time: 'day', shot: 'closeup', camera: 'static', chars: [{ id: 'b', emote: 'think', face: 'shock', pos: 'center', move: 'none' }], props: [], crowd: false, hud: null, sfx: 'pop' },
    { text: 'Then came the big game, and the whole town showed up!', setting: 'court', time: 'day', shot: 'low', camera: 'orbit', chars: [{ id: 'a', emote: 'wave', face: 'laugh', pos: 'left', move: 'none' }, { id: 'c', emote: 'point', face: 'angry', pos: 'right', move: 'none' }], props: [], crowd: true, hud: { label: 'DAY 30', value: '38 km/h', progress: 0.8 }, sfx: 'crowd' },
    { text: 'Three seconds left. He took the shot...', setting: 'court', time: 'sunset', shot: 'closeup', camera: 'push', chars: [{ id: 'a', emote: 'dribble', face: 'shock', pos: 'center', move: 'none' }], props: ['ball'], crowd: true, hud: null, sfx: 'boom' },
    { text: 'And the smallest player in town changed everything.', setting: 'cafe', time: 'sunset', shot: 'wide', camera: 'pull', chars: [{ id: 'a', emote: 'happy', face: 'laugh', pos: 'center', move: 'none' }, { id: 'b', emote: 'dance', face: 'smile', pos: 'right', move: 'none' }], props: ['trophy'], crowd: false, hud: null, sfx: 'ding' },
  ],
};

const elevenStats = { calls: 0, chars: 0, last: null, fail: 0 };
let rejectParams = [], lastBodyKeys = [], rejectedCount = 0;
let slowMs = 0;   // /__slow?ms=N makes story answers take N ms (to test leaving the app while a video is being made)
let lastRevise = '', lastPrompt = '', lastUser = '', lastImages = [], failCode = 0, ttsRate = { n: 0, delay: 1 }, ttsCalls = 0;

function reply(body) {
  return { id: 'mock', object: 'chat.completion', model: 'mock', choices: [{ index: 0, message: { role: 'assistant', content: JSON.stringify(body) }, finish_reason: 'stop' }] };
}

// A non-story answer (an explainer), used when the idea asks to "explain" something. Includes a scene with no characters.
const EXPLAINER = (() => {
  const s = JSON.parse(JSON.stringify(STORY));
  s.title = 'How Black Holes Work'; s.format = 'explainer'; s.note = 'Made it a 4-step explainer with a robot teacher. Want it simpler or funnier?';
  s.scenes = s.scenes.slice(0, 4);
  s.scenes[0].chars = []; s.scenes[0].hud = { label: 'STEP 1', value: 'Gravity', progress: 0.25 };
  s.scenes[0].text = 'What happens when gravity wins? Step one: squeeze a star.';
  return s;
})();
STORY.format = 'story'; STORY.note = 'Here is your story. Want me to change anything?';

// "What if Earth fell into a black hole?": open space, planets, a black hole, light-streak vortex, documentary readouts
const COSMIC = (() => {
  const s = JSON.parse(JSON.stringify(STORY)), tpl = JSON.parse(JSON.stringify(STORY.scenes[0]));
  s.title = 'What if Earth fell into a black hole?'; s.format = 'explainer'; s.captions = 'cinema'; s.note = 'A 5-scene space explainer with a black hole. Want it longer?';
  s.cast = [s.cast[0]];
  s.places = {
    sp1: { name: 'Orbit', light: 'night', sky: ['#000004', '#0b0b1f'], ground: { color: '#000000', kind: 'none' }, objects: [
      { type: 'planet', x: 0, y: -48, z: -100, s: 10 }, { type: 'blackhole', x: 6, y: 14, z: -110, s: 2, grow: 0.05 }, { type: 'nebula', x: -14, y: 24, z: -125, s: 2, color: '#3c6cff', color2: '#ff4fa0' }, { type: 'moon', x: -16, y: 16, z: -100, s: 1 }] },
    sp2: { name: 'Falling', light: 'night', sky: ['#000004', '#0a0508'], ground: { color: '#000000', kind: 'none' }, objects: [
      { type: 'blackhole', x: 0, y: 14, z: -105, s: 3, grow: 0.15 }, { type: 'planet', x: 0, y: -60, z: -95, s: 12, color: '#b5651d', color2: '#d9a066' }] },
  };
  const mk = (text, place, extra) => Object.assign(JSON.parse(JSON.stringify(tpl)), { text, place, chars: [], hud: null }, extra);
  s.scenes = [
    mk('You are on a spacewalk outside the station.', 'sp1', { shot: 'wide', camera: 'static', hud: { label: 'BLACK HOLE', value: '23,109,700 mi', sub: 'ARRIVAL IN 9 DAYS', style: 'readout', progress: 0.1 } }),
    mk('Its gravity is already flooding the coasts.', 'sp1', { camera: 'push', fx: 'vignette', hud: { label: 'OCEAN TIDE', value: '1,219 ft', sub: '15,253,939 MILES AWAY', style: 'readout' } }),
    mk('It swallows your crewmate first.', 'sp2', { camera: 'push', hud: { label: 'EARTH GRIP', value: '71 %', sub: '1,198,558 MILES AWAY', style: 'readout' } }),
    mk('You cross the event horizon.', 'sp2', { fx: 'vortex', hud: { label: 'EVENT HORIZON', value: 'HERE', style: 'readout' } }),
    mk('And then, nothing.', 'sp2', { fx: 'fade' }),
  ];
  return s;
})();

// "A guy who can bend reality": ready-made effects, one invented on the spot (with junk mixed in), a script-level effect, a speed ramp
const REALITY = (() => {
  const s = JSON.parse(JSON.stringify(STORY)), tpl = JSON.parse(JSON.stringify(STORY.scenes[0]));
  s.title = 'The Reality Bender'; s.format = 'story'; s.note = 'A 4-scene reality-bending story. Want more chaos?';
  s.cast = [s.cast[0]];
  s.effects = {
    'Void Pulse': { desc: 'a dark pulse', layers: [{ type: 'rings', color: '#220033', width: 12 }, { type: 'vignette', amount: 0.8 }, { type: 'nope' }] },
    'Junk': { layers: [{ type: 'definitely-not-real' }] },
  };
  const mk = (text, extra) => Object.assign(JSON.parse(JSON.stringify(tpl)), { text, chars: [{ id: s.cast[0].id, emote: 'talk', face: 'smile', pos: 'center', move: 'none' }], hud: null }, extra);
  s.scenes = [
    mk('He looked at the sky and it cracked.', { shot: 'medium', fx: ['reality-break'], sfx: undefined }),
    mk('Then he ran, faster with every step.', { shot: 'wide', chars: [{ id: s.cast[0].id, emote: 'run', face: 'smile', pos: 'center', move: 'right' }], pace: [1, 3],
      fx: [{ name: 'tear in space', layers: [{ type: 'rings', n: 3, color: '#7ad7ff' }, { type: 'wave', amp: 50, ramp: 'up' }, { type: 'bogus-layer' }] }, 'not-a-real-effect', { preset: 'aura', color: '#FF0000', i: 9, evil: 1 }] }),
    mk('The world bent around him.', { fx: ['void-pulse', 'speedlines'] }),
    mk('And then everything was calm.', { fx: 'none', pace: [1, 1] }),
  ];
  return s;
})();

// "Choose your power": a banner, extreme / drone shots, emphasised words, on-screen graphics (some of them junk), a continuing countdown
const CREATIVE = (() => {
  const s = JSON.parse(JSON.stringify(STORY)), tpl = JSON.parse(JSON.stringify(STORY.scenes[0]));
  s.title = 'Choose Your Power'; s.format = 'story'; s.note = 'A 4-scene power-choice video. Want a darker ending?';
  s.cast = [s.cast[0]]; s.banner = { text: 'What If You Could Stop Time?', sub: 'Part 1', junk: 1 };
  const mk = (text, extra) => Object.assign(JSON.parse(JSON.stringify(tpl)), { text, chars: [{ id: s.cast[0].id, emote: 'talk', face: 'shock', pos: 'center', move: 'none' }], hud: null, sfx: 'none' }, extra);
  s.scenes = [
    mk('Pick one power, but only one. Choose carefully.', { shot: 'extreme', emphasis: ['Pick', 'CAREFULLY', 'one', 'two', 'three'],
      graphics: [{ type: 'choices', title: 'CHOOSE ONE', items: ['Time stop', 'Flight', 'Invisible', 'Strength', 'sixth'], icons: ['⏱', '🪽', '👻', '💪'], pick: 1, y: 0.4 }, { type: 'definitely-not-real' }, { type: 'title', text: '' }] }),
    mk('You freeze the world. Ten seconds before the roof falls in.', { shot: 'drone', camera: 'pull', emphasis: ['freeze', 'roof'],
      graphics: [{ type: 'counter', label: 'ROOF FALLS IN', from: 10, to: 4, decimals: 1, unit: 's', alert: 5, y: 0.22 }, { type: 'sticker', icon: '⏸', start: 0.1, end: 0.5, y: 0.42 }] }),
    mk('But the clock keeps going without you.', { shot: 'low', graphics: [{ type: 'clock', label: 'TIME', from: 9, to: 12, y: 0.4 }, { type: 'chart', style: 'bars', title: 'ENERGY', values: [9, 6, 3, 1], labels: ['1', '2', '3', '4'], y: 0.78, size: 0.8 }] }),
    mk('Access denied.', { shot: 'closeup', graphics: [{ type: 'title', style: 'stamp', text: 'DENIED', color: '#FF4D4D', start: 0.2, end: 0.9 }], emphasis: 'denied' }),
  ];
  return s;
})();

const server = http.createServer((req, res) => {
  let data = '';
  req.on('data', c => (data += c));
  req.on('end', () => {
    const json = (code, obj) => { const go = () => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); }; if (slowMs && req.url.endsWith('/chat/completions')) setTimeout(go, slowMs); else go(); };
    if (req.url.endsWith('/chat/completions')) {
      if (process.env.MOCK_FAIL || failCode) return json(Number(process.env.MOCK_FAIL || failCode), { error: { message: 'mock failure' } });
      let b; try { b = JSON.parse(data); } catch { return json(400, { error: 'bad json' }); }
      if (req.headers.authorization !== 'Bearer ' + (process.env.MOCK_KEY || 'test-key')) return json(401, { error: 'bad key' });
      const rej = rejectParams.find((k) => Object.prototype.hasOwnProperty.call(b, k));
      if (rej) { rejectedCount++; return json(400, { error: { message: `Unsupported parameter: ${rej} is not supported by this model.` } }); }
      lastBodyKeys = Object.keys(b);
      const sys = (b.messages[0] && b.messages[0].content) || '';
      const lastContent = (b.messages[b.messages.length - 1] && b.messages[b.messages.length - 1].content) || '';
      // a message with pictures is a list of parts; the mock reads the text and counts / records the pictures it was sent
      const usr = Array.isArray(lastContent) ? lastContent.filter((p) => p && p.type === 'text').map((p) => p.text).join('\n') : lastContent;
      const pics = Array.isArray(lastContent) ? lastContent.filter((p) => p && p.type === 'image_url') : [];
      if (/script|creative director/.test(sys)) { lastPrompt = sys; lastUser = usr; lastImages = pics.map((p) => String(p.image_url && p.image_url.url).slice(0, 40) + '|' + String(p.image_url && p.image_url.url).length); }
      if (/suggest prompts for short vertical video/.test(sys)) return json(200, reply({ ideas: ['A kid trains in secret to beat the school champion.', 'Two rivals get stuck in an elevator.', 'A robot learns to dance for the talent show.', 'The last bus home leaves in 60 seconds.', 'A shy cat café owner finds a mysterious customer.', 'A boy races a train to save his dog.'] }));
      if (/EDITING an existing script/.test(sys)) {
        const m = /Current script:\n([\s\S]*)\n\nInstruction:/.exec(usr);
        let s; try { s = JSON.parse(m[1]); } catch { s = STORY; }
        s.title = s.title + ' (revised)';
        s.note = 'I changed it: ' + (usr.split('Instruction:')[1] || '').trim().slice(0, 60);
        lastRevise = (usr.split('Instruction:')[1] || '').trim();
        if (pics.length) s.note = `I looked at ${pics.length} reference picture${pics.length > 1 ? 's' : ''}.`;
        return json(200, reply(s));
      }
      const s = JSON.parse(JSON.stringify(/fell into a black hole/i.test(usr) ? COSMIC : /choose your power/i.test(usr) ? CREATIVE : /bend(s|ing)? reality/i.test(usr) ? REALITY : /explain/i.test(usr) ? EXPLAINER : STORY));
      if (/2D stick-figure/.test(usr)) s.title += ' (2D)';
      if (pics.length) s.note = `I looked at ${pics.length} reference picture${pics.length > 1 ? 's' : ''}.`;
      return json(200, reply(s));
    }
    // ElevenLabs text-to-speech stand-in: POST /v1/text-to-speech/<voice>?output_format=pcm_24000 -> raw 16-bit PCM
    if (req.url === '/__eleven_stats') return json(200, elevenStats);
    { const sl = /^\/__slow\?ms=(\d+)$/.exec(req.url); if (sl) { slowMs = Number(sl[1]); return json(200, { slowMs }); } }
    { const fm2 = /^\/__fail\?code=(\d+)$/.exec(req.url); if (fm2) { failCode = Number(fm2[1]); return json(200, { failCode }); } }
    { const tr = /^\/__tts_rate\?n=(\d+)&delay=(\d+)$/.exec(req.url); if (tr) { ttsRate = { n: Number(tr[1]), delay: Number(tr[2]) }; ttsCalls = 0; return json(200, ttsRate); } }
    if (req.url === '/__tts_calls') return json(200, { calls: ttsCalls });
    { const rp = /^\/__reject_params\?list=([\w,]*)$/.exec(req.url); if (rp) { rejectParams = rp[1].split(',').filter(Boolean); rejectedCount = 0; return json(200, { rejectParams }); } }
    if (req.url === '/__last_body') return json(200, { keys: lastBodyKeys, rejected: rejectedCount });
    if (req.url === '/__last_prompt') return json(200, { prompt: lastPrompt, revise: lastRevise, user: lastUser, images: lastImages });
    const fm = /^\/__eleven_fail\?code=(\d+)(?:&status=(\w+))?$/.exec(req.url); if (fm) { elevenStats.fail = Number(fm[1]); elevenStats.status = fm[2] || ''; return json(200, elevenStats); }
    const em = /^\/v1\/text-to-speech\/([^/?]+)\?(.*)$/.exec(req.url);
    if (em) {
      if (req.headers['xi-api-key'] !== (process.env.MOCK_ELEVEN_KEY || 'eleven-test-key')) return json(401, { detail: { status: 'invalid_api_key' } });
      if (elevenStats.fail || process.env.MOCK_ELEVEN_FAIL) return json(elevenStats.fail || Number(process.env.MOCK_ELEVEN_FAIL), { detail: { status: elevenStats.status || 'mock_failure', message: elevenStats.status ? 'mock ' + elevenStats.status : 'mock' } });
      let b; try { b = JSON.parse(data); } catch { return json(400, {}); }
      elevenStats.calls++; elevenStats.chars += (b.text || '').length; elevenStats.last = { voice: decodeURIComponent(em[1]), query: em[2], model: b.model_id, text: b.text };
      const n = 36000, buf = Buffer.alloc(n * 2); // 1.5s tone
      for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(i / 24000 * 2 * Math.PI * 330) * 3000 * Math.min(1, i / 800, (n - i) / 800)), i * 2);
      res.writeHead(200, { 'Content-Type': 'application/octet-stream' }); return res.end(buf);
    }
    if (/:generateContent$/.test(req.url)) {
      ttsCalls++;
      if (ttsRate.n > 0) { ttsRate.n--; return json(429, { error: { code: 429, message: 'Quota exceeded', status: 'RESOURCE_EXHAUSTED', details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: ttsRate.delay + 's' }] } }); }
      if (failCode) return json(failCode, { error: { message: 'mock failure' } });
      if (req.headers['x-goog-api-key'] !== (process.env.MOCK_KEY || 'test-key')) return json(401, { error: 'bad key' });
      // 1.2s of a soft tone as 16-bit PCM @24kHz
      const n = 28800, buf = Buffer.alloc(n * 2);
      for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(i / 24000 * 2 * Math.PI * 220) * 3000 * Math.min(1, i / 800, (n - i) / 800)), i * 2);
      return json(200, { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: buf.toString('base64') } }] } }] });
    }
    json(404, { error: 'not found' });
  });
});
if (require.main === module) server.listen(PORT, () => console.log('mock AI on http://localhost:' + PORT + '/v1beta/openai (key: ' + (process.env.MOCK_KEY || 'test-key') + ')'));
module.exports = { server };
