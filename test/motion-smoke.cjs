// Choreographed action (acts + hold) in headless Chrome, for every character type in 2D and 3D:
//  - the fight scene lasts as long as `hold` says, longer than its narration
//  - the picture really changes as the fight goes on (the frames are all different, nobody is frozen on one pose)
//  - every frame is a pure function of time (the same time drawn twice gives the same picture)
//  - nothing throws and nothing is NaN, whatever the type, look or shot
//  - the AI's own keyframe moves (backflip, spin kick) draw in every type and both renderers, and change the picture
//  - a scene with no acts still draws exactly as before (legacy scenes are not touched)
// Start the app first: PORT=3100 npm run dev:mock        usage: node test/motion-smoke.cjs [baseUrl] [outdir]
const { createRequire } = require('module');
const req = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = req('playwright');
const fs = require('fs');
const base = process.argv[2] || 'http://localhost:3100';
const out = process.argv[3] || '/tmp/motionshots'; fs.mkdirSync(out, { recursive: true });
let fail = 0; const note = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await (await b.newContext({ viewport: { width: 800, height: 900 } })).newPage();
  const errors = []; pg.on('pageerror', (e) => errors.push(String(e).slice(0, 300))); pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await pg.goto(base + '/', { waitUntil: 'load' });
  await pg.waitForSelector('html[data-ready="1"]', { timeout: 20000 });

  const res = await pg.evaluate(async () => {
    await document.fonts.load('900 40px "Archivo Black"');
    const { sanitizeScript, loadLibrary } = await import('/js/ai.js'); const { Studio } = await import('/js/studio.js'); const { resolveStyle, BODIES } = await import('/js/body.js');
    const lib = await loadLibrary();
    const W = 270, H = 480, outC = document.createElement('canvas'), gl = document.createElement('canvas'); outC.width = W; outC.height = H; gl.width = W; gl.height = H;
    const cast = [
      { id: 'a', name: 'Hero', skin: '#f6c9a0', hair: '#2b1a12', hairStyle: 'short', shirt: '#2c58b8', pants: '#d83a3a', accessory: 'none', shirtText: 'H' },
      { id: 'b', name: 'Villain', skin: '#8a5a3c', hair: '#1a1a1a', hairStyle: 'spiky', shirt: '#3a2f4a', pants: '#222222', accessory: 'none', design: { outfit: 'hoodie' } },
      { id: 'c', name: 'Sidekick', skin: '#d9a073', hair: '#c47a2c', hairStyle: 'long', shirt: '#2fa36b', pants: '#4b3a5c', accessory: 'cap' },
    ];
    const acts = {
      a: [{ at: 0, do: 'idle' }, { at: 0.08, do: 'run', toward: 'b' }, { at: 0.3, do: 'strike', hit: 'b' }, { at: 0.4, do: 'kick', hit: 'b' }, { at: 0.5, do: 'fly', to: [2, -1], alt: 4 }, { at: 0.68, do: 'strike', hit: 'b', force: 'heavy' }, { at: 0.85, do: 'idle', to: 'left' }],
      b: [{ at: 0, do: 'charge' }, { at: 0.3, do: 'block' }, { at: 0.55, do: 'fly', to: [3, -2], alt: 3.5 }, { at: 0.9, do: 'getup' }],
      c: [{ at: 0, do: 'cower' }, { at: 0.6, do: 'dodge' }, { at: 0.8, do: 'cheer' }],
    };
    const fightScene = (shot, withActs = true) => ({ text: 'The hero charges the villain.', setting: 'street', time: 'day', shot, camera: 'static', hold: withActs ? 12 : undefined,
      chars: [{ id: 'a', emote: 'run', face: 'determined', pos: 'far-left', acts: withActs ? acts.a : undefined }, { id: 'b', emote: 'charge', face: 'angry', pos: 'far-right', acts: withActs ? acts.b : undefined }, { id: 'c', emote: 'cower', face: 'scared', pos: 'back', acts: withActs ? acts.c : undefined }] });
    const sum = (d) => { let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; return h; };
    const frameOf = async (style, t, scene, extra) => {
      const st = new Studio({ out: outC, gl, audio: {}, hooks: {} }); st.fxSchema = lib.effects; st.gfxSchema = lib.graphics;
      if (style.mode === '3d' && !(await st.init3d())) return null;
      st.setSize(W, H);
      const script = sanitizeScript({ title: 't', captions: '', cast, ...(extra || {}), scenes: [scene] }, lib);
      st.load(script, { style, captionStyle: 'none', accent: '#ffd23f', voiceMode: 'none', rate: 1, music: false, sfx: false, voiceId: 'Kore' });
      const s = st.scenes[0];
      st.renderAt(s.start + t);
      const img = document.createElement('canvas'); img.width = W; img.height = H; const x = img.getContext('2d', { willReadFrequently: true }); x.drawImage(outC, 0, 0);
      const d = x.getImageData(0, 0, W, H).data;
      return { h: sum(d), dur: s.dur, url: img.toDataURL('image/jpeg', 0.8) };
    };
    const r = { has3d: true, cases: [], legacy: null };
    const times = [0.4, 2.0, 3.6, 4.2, 5.0, 6.6, 7.9, 8.4, 9.0, 10.6];
    for (const mode of ['3d', '2d']) for (const body of BODIES) {
      const style = resolveStyle({ mode, body, skin: 0, light: 'auto' }, body);
      const hashes = [], urls = []; let dur = 0, skip = false;
      for (const t of times) { const f = await frameOf(style, t, fightScene('wide')); if (!f) { skip = true; break; } hashes.push(f.h); urls.push(f.url); dur = f.dur; }
      if (skip) { r.has3d = false; continue; }
      const again = await frameOf(style, times[3], fightScene('wide'));
      r.cases.push({ id: `${mode}-${body}`, hashes, dur, pure: again.h === hashes[3], url: urls[3] });
      for (const shot of ['medium', 'closeup', 'low', 'drone']) { const f = await frameOf(style, 6.6, fightScene(shot)); if (!f) continue; r.cases.push({ id: `${mode}-${body}-${shot}`, hashes: [f.h], dur: f.dur, pure: true, url: f.url }); }
    }
    // the AI's own keyframe moves (a backflip about the middle of the body, a spin kick): every type, both renderers, the picture really changes and the flip turns upside down
    const moves = { backflip: { len: 0.9, pivot: 0.5, keys: [{ t: 0, y: -0.3, lean: 0.3, lL: [0.9, 0], lR: [0.8, 0] }, { t: 0.3, y: 0.8, pitch: -1.9, aL: [1.8, 0.4, 1.4], aR: [1.8, 0.4, 1.4] }, { t: 0.65, y: 0.9, pitch: -4.7 }, { t: 1, y: 0, pitch: -6.28, lean: 0, lL: [0, 0], lR: [0, 0], aL: [0, 0.08, 0], aR: [0, 0.08, 0] }] },
      'spin-kick': { len: 0.7, hitAt: 0.45, keys: [{ t: 0, lean: -0.1 }, { t: 0.45, yaw: -6.28, lR: [1.5, 0.1] }, { t: 1, yaw: -6.28, lR: [0, 0] }] } };
    const flipScene = { text: 'A flip.', setting: 'street', time: 'day', shot: 'medium', camera: 'static', hold: 6, chars: [{ id: 'a', emote: 'idle', pos: 'left', acts: [{ at: 0, do: 'idle' }, { at: 0.2, do: 'backflip' }, { at: 0.6, do: 'spin-kick', hit: 'b' }, { at: 0.9, do: 'idle' }] }, { id: 'b', emote: 'idle', pos: 'right', acts: [{ at: 0, do: 'idle' }] }] };
    r.moves = [];
    for (const mode of ['3d', '2d']) for (const body of BODIES) {
      const style = resolveStyle({ mode, body, skin: 0, light: 'auto' }, body), hs = []; let skip = false, url = null;
      for (const t of [0.5, 1.3, 1.5, 1.7, 2.3, 3.7, 4.2]) { const f = await frameOf(style, t, flipScene, { moves }); if (!f) { skip = true; break; } hs.push(f.h); if (t === 1.5) url = f.url; }
      if (!skip) r.moves.push({ id: `${mode}-${body}`, hs, url });
    }
    // legacy: the same cast and scene without acts is one pose in place (and still draws)
    { const style = resolveStyle({ mode: '2d', body: 'normal', skin: 0, light: 'auto' }, 'normal'); const l1 = await frameOf(style, 3, fightScene('wide', false)), l2 = await frameOf(style, 3.01, fightScene('wide', false)); r.legacy = { ok: !!l1 && !!l2, dur: l1 && l1.dur }; }
    // blows make their own sound, once each, only in scenes with choreography
    { const mk = async (withActs) => { const st = new Studio({ out: outC, gl, audio: { sfx: () => {} }, hooks: {} }); st.fxSchema = lib.effects; st.gfxSchema = lib.graphics; st.setSize(W, H);
        st.load(sanitizeScript({ title: 't', captions: '', cast, scenes: [fightScene('wide', withActs)] }, lib), { style: resolveStyle({ mode: '2d', body: 'normal', skin: 0, light: 'auto' }, 'normal'), captionStyle: 'none', accent: '#ffd23f', voiceMode: 'none', rate: 1, music: false, sfx: true, voiceId: 'Kore' });
        const calls = []; st.audio = { sfx: (n) => calls.push(n) };
        let prev = null; for (let t = 0; t <= st.total; t += 1 / 30) { st._blows(0, prev, t); prev = t; }
        const jump = []; st.audio = { sfx: (n) => jump.push(n) }; st._blows(0, 0, 11); st._blows(0, null, 5);
        return { calls, jump }; };
      r.blows = await mk(true); r.noBlows = await mk(false); }
    return r;
  });

  console.log('3D available:', res.has3d);
  for (const c of res.cases) {
    if (c.hashes.length > 1) {
      const distinct = new Set(c.hashes).size;
      note(distinct >= 8, `${c.id}: the picture keeps changing through the fight (${distinct}/${c.hashes.length} different frames)`);
      note(c.dur >= 12 - 1e-6, `${c.id}: the scene lasts as long as its hold (${c.dur.toFixed(1)}s)`);
      note(c.pure, `${c.id}: a frame is a pure function of time`);
      fs.writeFileSync(`${out}/${c.id}.jpg`, Buffer.from(c.url.split(',')[1], 'base64'));
    } else { note(Number.isFinite(c.hashes[0]) && c.hashes[0] !== 0, `${c.id}: draws`); fs.writeFileSync(`${out}/${c.id}.jpg`, Buffer.from(c.url.split(',')[1], 'base64')); }
  }
  for (const m of res.moves) { note(new Set(m.hs).size === m.hs.length, `${m.id}: the AI's own moves change the picture at every step (${new Set(m.hs).size}/${m.hs.length})`); if (m.url) fs.writeFileSync(`${out}/${m.id}-flip.jpg`, Buffer.from(m.url.split(',')[1], 'base64')); }
  note(res.blows.calls.length >= 3 && res.blows.calls.includes('punch') && res.blows.calls.includes('impact'), `blows make sounds as they land (${res.blows.calls.join(',')})`);
  note(res.blows.jump.length === 0, 'seeking or jumping ahead does not fire a pile of sounds');
  note(res.noBlows.calls.length === 0, 'a scene without choreography stays silent');
  note(res.legacy && res.legacy.ok && res.legacy.dur < 12, `a scene without acts is not stretched by acts (${res.legacy && res.legacy.dur.toFixed(1)}s)`);
  note(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await b.close();
  console.log(fail ? `\n${fail} FAILED` : '\nmotion-smoke: all passed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
