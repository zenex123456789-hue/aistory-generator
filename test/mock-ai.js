'use strict';
// Tiny local stand-in for an OpenAI-compatible AI endpoint (+ Gemini TTS) so the app can be developed and tested offline.
//   node test/mock-ai.js            -> http://localhost:4010/v1beta/openai
const http = require('node:http');
const PORT = Number(process.env.MOCK_PORT) || 4010;

const STORY = {
  title: 'The Smallest Player',
  cast: [
    { id: 'a', name: 'Huss', skin: '#f2c9a0', hair: '#4a2f1b', hairStyle: 'short', shirt: '#3d5bd9', pants: '#2a3a9c', accessory: 'beanie', shirtText: 'HUSS' },
    { id: 'b', name: 'Mia', skin: '#d9a073', hair: '#2b1a12', hairStyle: 'long', shirt: '#e86fa4', pants: '#4b3a5c', accessory: 'none', shirtText: '' },
    { id: 'c', name: 'Coach', skin: '#8a5a3c', hair: '#1a1a1a', hairStyle: 'bald', shirt: '#e8453c', pants: '#f4f4f4', accessory: 'glasses', shirtText: '21' },
  ],
  scenes: [
    { text: 'Everyone said Huss was too small to play basketball.', setting: 'court', time: 'day', shot: 'wide', camera: 'push', chars: [{ id: 'a', emote: 'dribble', face: 'neutral', pos: 'center', move: 'none' }], props: ['ball'], crowd: false, hud: null, sfx: 'none' },
    { text: 'But every single morning, he showed up before the sun.', setting: 'street', time: 'sunset', shot: 'medium', camera: 'pan', chars: [{ id: 'a', emote: 'run', face: 'smile', pos: 'center', move: 'toward' }], props: [], crowd: false, hud: { label: 'DAY 1', value: '4 km/h', progress: 0.1 }, sfx: 'whoosh' },
    { text: 'Mia watched from the fence and could not believe it.', setting: 'court', time: 'day', shot: 'closeup', camera: 'static', chars: [{ id: 'b', emote: 'think', face: 'shock', pos: 'center', move: 'none' }], props: [], crowd: false, hud: null, sfx: 'pop' },
    { text: 'Then came the big game, and the whole town showed up!', setting: 'court', time: 'day', shot: 'low', camera: 'orbit', chars: [{ id: 'a', emote: 'wave', face: 'laugh', pos: 'left', move: 'none' }, { id: 'c', emote: 'point', face: 'angry', pos: 'right', move: 'none' }], props: [], crowd: true, hud: { label: 'DAY 30', value: '38 km/h', progress: 0.8 }, sfx: 'crowd' },
    { text: 'Three seconds left. He took the shot...', setting: 'court', time: 'sunset', shot: 'closeup', camera: 'push', chars: [{ id: 'a', emote: 'dribble', face: 'shock', pos: 'center', move: 'none' }], props: ['ball'], crowd: true, hud: null, sfx: 'boom' },
    { text: 'And the smallest player in town changed everything.', setting: 'cafe', time: 'sunset', shot: 'wide', camera: 'pull', chars: [{ id: 'a', emote: 'happy', face: 'laugh', pos: 'center', move: 'none' }, { id: 'b', emote: 'dance', face: 'smile', pos: 'right', move: 'none' }], props: ['trophy'], crowd: false, hud: null, sfx: 'ding' },
  ],
};

const elevenStats = { calls: 0, chars: 0, last: null, fail: 0 };

function reply(body) {
  return { id: 'mock', object: 'chat.completion', model: 'mock', choices: [{ index: 0, message: { role: 'assistant', content: JSON.stringify(body) }, finish_reason: 'stop' }] };
}

const server = http.createServer((req, res) => {
  let data = '';
  req.on('data', c => (data += c));
  req.on('end', () => {
    const json = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.url.endsWith('/chat/completions')) {
      if (process.env.MOCK_FAIL) return json(Number(process.env.MOCK_FAIL), { error: { message: 'mock failure' } });
      let b; try { b = JSON.parse(data); } catch { return json(400, { error: 'bad json' }); }
      if (req.headers.authorization !== 'Bearer ' + (process.env.MOCK_KEY || 'test-key')) return json(401, { error: 'bad key' });
      const sys = (b.messages[0] && b.messages[0].content) || '';
      const usr = (b.messages[b.messages.length - 1] && b.messages[b.messages.length - 1].content) || '';
      if (/invent viral/.test(sys)) return json(200, reply({ ideas: ['A kid trains in secret to beat the school champion.', 'Two rivals get stuck in an elevator.', 'A robot learns to dance for the talent show.', 'The last bus home leaves in 60 seconds.', 'A shy cat café owner finds a mysterious customer.', 'A boy races a train to save his dog.'] }));
      if (/EDITING an existing script/.test(sys)) {
        const m = /Current script:\n([\s\S]*)\n\nInstruction:/.exec(usr);
        let s; try { s = JSON.parse(m[1]); } catch { s = STORY; }
        s.title = s.title + ' (revised)';
        return json(200, reply(s));
      }
      const s = JSON.parse(JSON.stringify(STORY));
      if (/2D stick-figure/.test(usr)) s.title += ' (2D)';
      return json(200, reply(s));
    }
    // ElevenLabs text-to-speech stand-in: POST /v1/text-to-speech/<voice>?output_format=pcm_24000 -> raw 16-bit PCM
    if (req.url === '/__eleven_stats') return json(200, elevenStats);
    const fm = /^\/__eleven_fail\?code=(\d+)$/.exec(req.url); if (fm) { elevenStats.fail = Number(fm[1]); return json(200, elevenStats); }
    const em = /^\/v1\/text-to-speech\/([^/?]+)\?(.*)$/.exec(req.url);
    if (em) {
      if (req.headers['xi-api-key'] !== (process.env.MOCK_ELEVEN_KEY || 'eleven-test-key')) return json(401, { detail: { status: 'invalid_api_key' } });
      if (elevenStats.fail || process.env.MOCK_ELEVEN_FAIL) return json(elevenStats.fail || Number(process.env.MOCK_ELEVEN_FAIL), { detail: { status: 'mock_failure' } });
      let b; try { b = JSON.parse(data); } catch { return json(400, {}); }
      elevenStats.calls++; elevenStats.chars += (b.text || '').length; elevenStats.last = { voice: decodeURIComponent(em[1]), query: em[2], model: b.model_id, text: b.text };
      const n = 36000, buf = Buffer.alloc(n * 2); // 1.5s tone
      for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(i / 24000 * 2 * Math.PI * 330) * 3000 * Math.min(1, i / 800, (n - i) / 800)), i * 2);
      res.writeHead(200, { 'Content-Type': 'application/octet-stream' }); return res.end(buf);
    }
    if (/:generateContent$/.test(req.url)) {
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
