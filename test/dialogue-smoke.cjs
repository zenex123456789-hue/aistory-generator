// Characters speaking their own lines, with the narrator on or off, in headless Chrome:
//  - a scene is a list of spoken segments (narration, then each line); the narrator switch changes what is spoken and how long the scene is
//  - every line has its own voice (Gemini / ElevenLabs / device) and its own caption with the speaker's name tag
//  - the speaker talks and the others listen: the picture changes with who speaks (2D + 3D, every character type)
//  - voices start in order, once each, at the right moment (also while recording), and a seek into the middle of a line does not replay it
//  - a scene without dialogue draws and plays exactly as before
// Start the app first: PORT=3100 npm run dev:mock        usage: node test/dialogue-smoke.cjs [baseUrl] [outdir]
const { createRequire } = require('module');
const req = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = req('playwright');
const fs = require('fs');
const base = process.argv[2] || 'http://localhost:3100';
const out = process.argv[3] || '/tmp/dialogueshots'; fs.mkdirSync(out, { recursive: true });
let fail = 0; const note = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await (await b.newContext({ viewport: { width: 800, height: 900 } })).newPage();
  const errors = []; pg.on('pageerror', (e) => errors.push(String(e).slice(0, 300))); pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await pg.goto(base + '/', { waitUntil: 'load' });
  await pg.waitForSelector('html[data-ready="1"]', { timeout: 20000 });

  const r = await pg.evaluate(async () => {
    await document.fonts.load('900 40px "Archivo Black"');
    const { sanitizeScript, loadLibrary } = await import('/js/ai.js'); const { Studio } = await import('/js/studio.js'); const { resolveStyle, BODIES } = await import('/js/body.js');
    const lib = await loadLibrary();
    const cast = [
      { id: 'a', name: 'Magenta', skin: '#f6c9a0', hair: '#2b1a12', hairStyle: 'short', shirt: '#ff00ff', pants: '#d83a3a', accessory: 'none', voice: 'deep-man' },
      { id: 'b', name: 'Mia', skin: '#8a5a3c', hair: '#1a1a1a', hairStyle: 'long', shirt: '#ffff00', pants: '#222222', accessory: 'none', voice: 'bright-woman' },
    ];
    const chars = (emA = 'talk', emB = 'talk', shot = 'medium') => [{ id: 'a', emote: emA, face: 'smile', pos: 'left' }, { id: 'b', emote: emB, face: 'smile', pos: 'right' }];
    const scene = (extra) => ({ text: 'The two of them argue.', setting: 'street', time: 'day', shot: 'medium', camera: 'static', chars: chars(), ...extra });
    const LINES = [{ who: 'a', text: 'That slice is mine!' }, { who: 'b', text: 'No way, I called it first.' }];
    const mkStudio = (W, H, audio) => { const o = document.createElement('canvas'), g = document.createElement('canvas'); o.width = W; o.height = H; g.width = W; g.height = H; const st = new Studio({ out: o, gl: g, audio: audio || {}, hooks: {} }); st.fxSchema = lib.effects; st.gfxSchema = lib.graphics; st.voiceProfiles = lib.castVoices; st.setSize(W, H); return st; };
    const SET = (over) => ({ style: { mode: '2d', look: 'auto' }, captionStyle: 'off', accent: '#ffd23f', voiceMode: 'none', rate: 1, music: false, sfx: false, voiceId: 'Kore', elevenVoice: 'TX3LPaxmHKxFdv7VOQHJ', deviceVoice: '', ...over });
    const script = (scenes, extra) => sanitizeScript({ title: 't', cast, ...(extra || {}), scenes }, lib);
    const res = {};

    // ---- timing: the narrator switch
    {
      const st = mkStudio(270, 480), p = script([scene({ lines: LINES }), scene({}), scene({ hold: 6 })]);
      st.load(p, SET());
      const s0 = st.scenes[0];
      res.segsOn = s0.segs.map((g) => (g.who || 'N')).join();
      res.contiguous = s0.segs.every((g, k) => k === 0 ? g.start === 0 : Math.abs(g.start - (s0.segs[k - 1].start + s0.segs[k - 1].dur)) < 1e-9);
      res.durOn = s0.dur; res.sumOn = s0.segs.reduce((a, g) => a + g.dur, 0);
      res.sp = s0.words.filter((w) => w.sp).length > 0 && s0.words.filter((w) => w.sp).every((w) => w.sp.name && w.sp.color) && s0.words.filter((w) => !w.sp).every((w) => w.seg === 0);
      res.segOfWords = [...new Set(s0.words.map((w) => w.seg))].join();
      const total = st.total;
      p.narrator = false; st.load(p, SET());
      res.segsOff = st.scenes[0].segs.map((g) => g.who || 'N').join(); res.durOff = st.scenes[0].dur;
      res.noLines = { segs: st.scenes[1].segs.length, dur: st.scenes[1].dur, words: st.scenes[1].words.length }; res.holdOff = st.scenes[2].dur;
      res.shorter = st.total < total;
      delete p.narrator; st.load(p, SET());
      res.legacyDur = st.scenes[1].dur; res.legacySegs = st.scenes[1].segs.length;
    }

    // ---- voices: one request per (voice, text); characters sound different; narrator off asks for no narration
    {
      const st = mkStudio(270, 480), p = script([scene({ lines: LINES })]);
      st.load(p, SET({ voiceMode: 'ai', voiceId: 'Kore' }));
      const jobs = st.voiceJobs();
      res.jobs = jobs.map((j) => j.voice + ':' + j.text.slice(0, 8));
      st.load(p, SET({ voiceMode: 'eleven', voiceId: 'TX3LPaxmHKxFdv7VOQHJ' }));
      res.jobsEleven = st.voiceJobs().map((j) => j.voice);
      p.narrator = false; st.load(p, SET({ voiceMode: 'ai', voiceId: 'Kore' })); res.jobsOff = st.voiceJobs().map((j) => j.voice);
      delete p.narrator; st.load(p, SET({ voiceMode: 'none' })); res.jobsNone = st.voiceJobs().length;
      st.load(p, SET({ voiceMode: 'device' })); res.jobsDevice = st.voiceJobs().length;
      // buffers decide the timing
      st.load(p, SET({ voiceMode: 'ai', voiceId: 'Kore' }));
      for (const j of st.voiceJobs()) st.voiceBuffers.set(j.key, { duration: 1.5 });
      st.load(p, SET({ voiceMode: 'ai', voiceId: 'Kore' }));
      res.afterJobs = st.voiceJobs().length; res.bufDur = st.scenes[0].segs.map((g) => +g.dur.toFixed(2)).join();
    }

    // ---- who talks: the picture depends on the speaker (every type, both renderers)
    res.pics = [];
    for (const mode of ['2d', '3d']) for (const body of BODIES) {
      const style = resolveStyle({ mode, body, skin: 0, light: 'auto' }, body), st = mkStudio(270, 480);
      if (mode === '3d' && !(await st.init3d())) { res.no3d = true; continue; }
      const grab = (who) => { st.load(script([scene({ lines: [{ who, text: 'Say something long enough to last a little while.' }] })]), SET({ style })); const sc = st.scenes[0], t = sc.segs[1].start + 0.6; st.renderAt(sc.start + t); return st.out.toDataURL('image/png'); };
      const A = grab('a'), B = grab('b'), A2 = grab('a');
      // after the line ends everyone is quiet: the picture is the same as for a scene where both simply stand there
      st.load(script([scene({ lines: [{ who: 'a', text: 'Hi there.' }], hold: 8 })]), SET({ style })); const sc = st.scenes[0]; st.renderAt(sc.start + sc.segs[1].start + 0.4); const during = st.out.toDataURL('image/png'); st.renderAt(sc.start + 6); const after = st.out.toDataURL('image/png');
      st.load(script([scene({ chars: chars('idle', 'idle'), hold: 8 })]), SET({ style })); st.renderAt(6); const calm = st.out.toDataURL('image/png');
      st.load(script([scene({ lines: [{ who: 'a', text: 'Hi there.' }], hold: 8 })]), SET({ style })); st.renderAt(0.2); const narr = st.out.toDataURL('image/png');
      st.load(script([scene({ chars: chars('idle', 'idle'), lines: [{ who: 'a', text: 'Hi there.' }], hold: 8 })]), SET({ style })); st.renderAt(0.2); const narrCalm = st.out.toDataURL('image/png');
      res.pics.push({ key: mode + '/' + body, differ: A !== B, same: A === A2, closes: during !== after, quiet: after === calm, narrQuiet: narr === narrCalm });
    }

    // ---- a scene without dialogue is untouched by all of this (the author's own "talk" poses stay)
    {
      const st = mkStudio(270, 480), plain = scene({});
      st.load(script([plain]), SET()); st.renderAt(1.0); const a = st.out.toDataURL('image/png');
      st.load(script([{ ...plain, lines: undefined }]), SET()); st.renderAt(1.0); const b2 = st.out.toDataURL('image/png');
      st.load(script([{ ...plain, lines: [{ who: 'a', text: 'Now someone talks.' }] }]), SET()); st.renderAt(1.0); const c = st.out.toDataURL('image/png');
      res.plainSame = a === b2; res.plainDiff = a !== c;
    }

    // ---- captions: the speaker's name tag (magenta) shows while Magenta speaks and not during the narration
    {
      const st = mkStudio(540, 960), p = script([scene({ chars: [{ id: 'b', emote: 'talk', face: 'smile', pos: 'center' }], lines: [{ who: 'a', text: 'Mine mine mine mine.' }] })]);   // Magenta speaks from off screen: her shirt colour is only in the name tag
      const count = (t) => { st.renderAt(t); const x = st.out.getContext('2d', { willReadFrequently: true }), W = 540, H = 960, d = x.getImageData(Math.round(W * 0.2), Math.round(H * 0.5), Math.round(W * 0.6), Math.round(H * 0.12)).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] < 40 && d[i + 2] > 230) n++; return n; };
      res.tags = {};
      for (const cap of ['word', 'phrase', 'cinema']) {
        st.load(p, SET({ captionStyle: cap })); const sc = st.scenes[0];
        res.tags[cap] = { narr: 0, line: 0 };
        // the tag sits higher or lower depending on the style: look at the whole picture for it
        const whole = (t) => { st.renderAt(t); const x = st.out.getContext('2d', { willReadFrequently: true }), d = x.getImageData(0, 0, 540, 960).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] < 40 && d[i + 2] > 230) n++; return n; };
        res.tags[cap] = { narr: whole(sc.segs[0].start + 0.5), line: whole(sc.segs[1].start + 0.6) };
      }
      { st.load(script([scene({ lines: [{ who: 'a', text: 'Mine mine mine mine.' }], shot: 'closeup' })]), SET({ captionStyle: 'word' })); const s2 = st.scenes[0]; st.renderAt(s2.segs[1].start + 0.6); res.shot = st.out.toDataURL('image/jpeg', 0.8); }
      // the caption shows only the line being said
      st.load(p, SET({ captionStyle: 'phrase' })); const sc = st.scenes[0];
      const words = sc.words; res.capWords = [words.filter((w) => w.seg === 0).length, words.filter((w) => w.seg === 1).length];
    }

    // ---- playback: voices start in order, once each
    {
      const calls = [], spoke = [], audio = { sfx() {}, playVoice(buf) { calls.push([cur, buf.id]); }, speak(t, o) { spoke.push([cur, t, o]); }, stopAll() {}, stopVoice() {}, stopSpeech() {}, voices() { return []; }, ensure() {} };
      let cur = 0;
      const st = mkStudio(270, 480, audio), p = script([scene({ lines: LINES })]);
      st.load(p, SET({ voiceMode: 'ai' })); let k = 0; for (const j of st.voiceJobs()) st.voiceBuffers.set(j.key, { duration: 1.2, id: 'buf' + k++ });
      st.load(p, SET({ voiceMode: 'ai' }));
      const sc = st.scenes[0];
      for (cur = 0; cur < st.total; cur += 1 / 30) { const i = st.sceneAt(cur); st._follow(i, cur, false); }
      res.played = calls.map((c) => c[1]).join();
      res.startedOnTime = calls.every((c, n) => c[0] >= sc.segs[n].start - 1e-9 && c[0] < sc.segs[n].start + 0.05);
      // recording: even when frames are far apart
      calls.length = 0; st.lastScene = -1; st.lastSeg = -1; for (cur = 0; cur < st.total; cur += 0.5) { const i = st.sceneAt(cur); st._follow(i, cur, true); }
      res.recorded = calls.map((c) => c[1]).join();
      // a seek into the middle of the first line: that line is not played again; the next one is
      calls.length = 0; st.lastScene = -1; st.lastSeg = -1;
      const mid = sc.segs[0].start + 0.8; for (cur = mid; cur < st.total; cur += 1 / 30) { const i = st.sceneAt(cur); st._follow(i, cur, false); }
      res.afterSeek = calls.map((c) => c[1]).join();
      // narrator off
      p.narrator = false; st.load(p, SET({ voiceMode: 'ai' })); k = 0; for (const j of st.voiceJobs()) st.voiceBuffers.set(j.key, { duration: 1.2, id: 'new' + k++ }); st.load(p, SET({ voiceMode: 'ai' }));
      calls.length = 0; st.lastScene = -1; st.lastSeg = -1; for (cur = 0; cur < st.total; cur += 1 / 30) { const i = st.sceneAt(cur); st._follow(i, cur, false); }
      res.offPlayed = calls.length; delete p.narrator;
      // device voice: the text, in order, each character with their own pitch
      st.load(p, SET({ voiceMode: 'device' })); st.lastScene = -1; st.lastSeg = -1; for (cur = 0; cur < st.total; cur += 1 / 30) { const i = st.sceneAt(cur); st._follow(i, cur, false); }
      res.device = spoke.map((s) => s[1].slice(0, 6) + '@' + (s[2].pitch || 1)).join('|');
    }
    return res;
  });

  console.log(JSON.stringify(r).slice(0, 1500));
  note(r.segsOn === 'N,a,b' && r.contiguous, 'a scene is the narration, then each line, back to back (' + r.segsOn + ')');
  note(Math.abs(r.durOn - r.sumOn) < 1e-9, 'its length is the sum of what is said');
  note(r.sp && r.segOfWords === '0,1,2', 'the lines carry the speaker\'s name tag and their own caption words');
  note(r.segsOff === 'a,b' && r.durOff < r.durOn && r.shorter, 'narrator off: only the characters speak, so the scene is shorter (' + r.durOn.toFixed(1) + 's -> ' + r.durOff.toFixed(1) + 's)');
  note(r.noLines.segs === 0 && r.noLines.words === 0 && r.noLines.dur === 2.5, 'narrator off, nobody speaking: a short silent beat with no caption');
  note(r.holdOff === 6, 'a held scene keeps its length');
  note(r.legacySegs === 1 && r.legacyDur >= 2.2, 'narrator back on: the old narration scene is back as it was');
  const [j0, j1, j2] = r.jobs || [];
  note(r.jobs.length === 3 && new Set(r.jobs.map((j) => j.split(':')[0])).size === 3, 'each speaker gets their own Gemini voice (' + r.jobs.join(' | ') + ')');
  note(r.jobs[1].startsWith('Charon:') && r.jobs[2].startsWith('Zephyr:') && r.jobs[0].startsWith('Kore:'), 'the narrator keeps the chosen voice, characters use theirs');
  note(r.jobsEleven.length === 3 && r.jobsEleven[0] === 'TX3LPaxmHKxFdv7VOQHJ' && r.jobsEleven[1] === 'nPczCjzI2devNBz1zQrb', 'ElevenLabs: narrator voice, then each character\'s ElevenLabs voice');
  note(r.jobsOff.length === 2 && !r.jobsOff.includes('Kore'), 'narrator off: no narration is generated');
  note(r.jobsNone === 0 && r.jobsDevice === 0, 'no voice / device voice: nothing to generate');
  note(r.afterJobs === 0 && r.bufDur === '1.95,1.8,1.8', 'once a voice exists, its length sets the timing (' + r.bufDur + ')');
  const pics = r.pics; note(pics.length >= 3, 'speaker pictures were checked for ' + pics.map((p) => p.key).join(', '));
  for (const p of pics) note(p.differ && p.same, p.key + ': the picture depends on who speaks, and is the same every time');
  for (const p of pics) note(p.closes && p.quiet && p.narrQuiet, p.key + ': nobody talks before their line or after it (' + [p.closes, p.quiet, p.narrQuiet].join('/') + ')');
  note(r.plainSame && r.plainDiff, 'a scene without dialogue is untouched; one line changes it');
  for (const cap of ['word', 'phrase', 'cinema']) note(r.tags[cap].line > 40 && r.tags[cap].narr === 0, `${cap} captions: the speaker's name tag shows over their line and not over the narration (${r.tags[cap].narr} / ${r.tags[cap].line} px)`);
  note(r.capWords.join() === '5,4', 'each caption shows only the line being said (' + r.capWords.join('+') + ' words)');
  note(r.played === 'buf0,buf1,buf2' && r.startedOnTime, 'playing: each voice starts once, in order, at its moment (' + r.played + ')');
  note(r.recorded === 'buf0,buf1,buf2', 'recording: every voice starts, even with long gaps between frames (' + r.recorded + ')');
  note(r.afterSeek === 'buf1,buf2', 'seeking into a line does not replay it; the next ones play (' + r.afterSeek + ')');
  note(r.offPlayed === 2, 'narrator off: two voices play, not three');
  note(/^That s@0\.72\|No way@1\.2$/.test(r.device) || (r.device.split('|').length === 3 && r.device.includes('@0.72') && r.device.includes('@1.2')), 'device voice: each character speaks with their own pitch (' + r.device + ')');
  if (r.shot) fs.writeFileSync(out + '/name-tag.jpg', Buffer.from(r.shot.split(',')[1], 'base64'));
  note(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 2).join(' / ') : ''));
  await b.close();
  console.log(fail ? `\n${fail} FAILED` : '\ndialogue-smoke: all passed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
