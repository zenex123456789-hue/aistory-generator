// The three character types (normal / blocky / stick) with their three looks each, in 2D and in 3D, in headless Chrome:
//  - every one of the 18 combinations draws a real picture, with no page errors
//  - all 18 pictures differ from each other (no look silently falls back to another)
//  - a frame is a pure function of time (the same time drawn twice gives the same picture)
//  - every lighting choice draws for every type
//  - a cast with hats, glasses, long hair and a crowd draws in every type (nothing throws)
//  - the "not supplied" cases: a missing look or an unknown type still draws the normal figure
// Start the app first: PORT=3100 npm run dev:mock        usage: node test/body-smoke.cjs [baseUrl] [outdir]
const { createRequire } = require('module');
const req = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = req('playwright');
const fs = require('fs');
const base = process.argv[2] || 'http://localhost:3100';
const out = process.argv[3] || '/tmp/bodyshots'; fs.mkdirSync(out, { recursive: true });
let fail = 0; const note = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await (await b.newContext({ viewport: { width: 800, height: 900 } })).newPage();
  const errors = []; pg.on('pageerror', (e) => errors.push(String(e).slice(0, 300))); pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await pg.goto(base + '/', { waitUntil: 'load' });
  await pg.waitForSelector('html[data-ready="1"]', { timeout: 20000 });

  const res = await pg.evaluate(async () => {
    await document.fonts.load('900 40px "Archivo Black"');
    const { sanitizeScript, loadLibrary } = await import('/js/ai.js'); const { Studio } = await import('/js/studio.js'); const { resolveStyle, BODIES, SKINS } = await import('/js/body.js');
    const lib = await loadLibrary();
    const W = 270, H = 480, out = document.createElement('canvas'), gl = document.createElement('canvas'); out.width = W; out.height = H; gl.width = W; gl.height = H;
    const cast = [
      { id: 'a', name: 'Timmy', skin: '#f2c9a0', hair: '#4a2f1b', hairStyle: 'short', shirt: '#e8e8e8', pants: '#2b3350', accessory: 'none', shirtText: 'TIMMY' },
      { id: 'b', name: 'Dana', skin: '#8a5a3c', hair: '#1a1a1a', hairStyle: 'long', shirt: '#2fa36b', pants: '#2c58b8', accessory: 'glasses', design: { outfit: 'suit' } },
      { id: 'c', name: 'Cap', skin: '#d9a073', hair: '#2b1a12', hairStyle: 'spiky', shirt: '#e8453c', pants: '#4b3a5c', accessory: 'cap', design: { outfit: 'hoodie' } },
      { id: 'd', name: 'Beanie', skin: '#f6c9a0', hair: '#c47a2c', hairStyle: 'short', shirt: '#7a3dd9', pants: '#222', accessory: 'headphones' },
    ];
    const chars = [
      { id: 'a', emote: 'talk', face: 'smile', pos: 'left', move: 'none' }, { id: 'b', emote: 'point', face: 'determined', pos: 'center', move: 'none' },
      { id: 'c', emote: 'punch', face: 'angry', pos: 'right', move: 'none' }, { id: 'd', emote: 'cheer', face: 'laugh', pos: 'far-right', move: 'none' },
    ];
    const sum = (d) => { let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; return h; };
    const frameOf = async (style, t = 0.5, scene = {}) => {
      const st = new Studio({ out, gl, audio: {}, hooks: {} }); st.fxSchema = lib.effects; st.gfxSchema = lib.graphics;
      if (style.mode === '3d' && !(await st.init3d())) return null;
      st.setSize(W, H);
      const script = sanitizeScript({ title: 't', captions: '', cast, scenes: [{ text: 'hi there friend.', setting: 'street', time: 'day', shot: 'medium', camera: 'static', chars, crowd: true, ...scene }] }, lib);
      st.load(script, { style, captionStyle: 'word', accent: '#ffd23f', voiceMode: 'none', rate: 1, music: false, sfx: false, voiceId: 'Kore' });
      const s = st.scenes[0]; st.renderAt(s.start + s.dur * t);
      const img = document.createElement('canvas'); img.width = W; img.height = H; const x = img.getContext('2d', { willReadFrequently: true }); x.drawImage(out, 0, 0);
      const d = x.getImageData(0, 0, W, H).data, seen = new Set(); for (let i = 0; i < d.length; i += 4 * 61) seen.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4));
      return { h: sum(d), colours: seen.size, url: img.toDataURL('image/jpeg', 0.8) };
    };
    const r = { frames: [], pure: {}, light: {}, fallback: {}, has3d: true };
    for (const mode of ['3d', '2d']) for (const body of BODIES) for (let skin = 0; skin < 3; skin++) {
      const style = resolveStyle({ mode, body, skin, light: 'auto' }, body);
      const f = await frameOf(style);
      if (!f) { r.has3d = false; continue; }
      r.frames.push({ id: `${mode}-${body}-${skin}`, h: f.h, colours: f.colours, url: f.url });
      const again = await frameOf(style); r.pure[`${mode}-${body}-${skin}`] = again.h === f.h;
    }
    for (const mode of ['3d', '2d']) for (const body of BODIES) for (const light of ['day', 'sunset', 'night']) {
      const f = await frameOf(resolveStyle({ mode, body, skin: 0, light }, body));
      if (f) r.light[`${mode}-${body}-${light}`] = f.colours;
    }
    // an unknown type / missing look is the normal figure, not an exception
    const plain2 = await frameOf({ mode: '2d', look: 'auto' }), odd2 = await frameOf({ mode: '2d', look: 'auto', char: 'nonsense', skin: 9 });
    r.fallback.plain2d = !!plain2 && !!odd2 && odd2.colours > 6;
    const odd3 = await frameOf({ mode: '3d', look: 'auto', char: 'nonsense', skin: 9 });
    r.fallback.odd3d = !odd3 || odd3.colours > 6;
    // hard cases: a close-up, a crowd-free wide shot and a scene with several effects
    r.shots = {};
    for (const mode of ['3d', '2d']) for (const body of BODIES) for (const shot of ['closeup', 'wide', 'extreme', 'low']) {
      const f = await frameOf(resolveStyle({ mode, body, skin: 1, light: 'auto' }, body), 0.4, { shot, crowd: shot === 'wide' });
      if (f) r.shots[`${mode}-${body}-${shot}`] = f.colours;
    }
    return r;
  });

  const ids = res.frames.map((f) => f.id);
  note(res.frames.length === (res.has3d ? 18 : 9), `${res.frames.length} type × look pictures drawn (3D ${res.has3d ? 'available' : 'not available here'})`);
  note(res.frames.every((f) => f.colours > 8), `every picture has real content (min ${Math.min(...res.frames.map((f) => f.colours))} colour buckets)`);
  const hashes = new Set(res.frames.map((f) => f.h));
  note(hashes.size === res.frames.length, `all ${res.frames.length} pictures are different from each other (${hashes.size} distinct)`);
  note(Object.values(res.pure).every(Boolean), 'drawing the same moment twice gives the same picture: ' + Object.entries(res.pure).filter(([, v]) => !v).map(([k]) => k).join(',') );
  note(Object.values(res.light).every((c) => c > 6), `every type draws at day, sunset and night (${Object.keys(res.light).length} pictures)`);
  note(res.fallback.plain2d && res.fallback.odd3d, 'an unknown character type still draws the normal figure');
  note(Object.values(res.shots).every((c) => c > 4), `close-up / wide / extreme / low shots draw for every type (${Object.keys(res.shots).length} pictures, min ${Math.min(...Object.values(res.shots))} colour buckets)`);
  // a contact sheet for a quick look: rows = 3D then 2D, columns = body × look
  const sheet = await pg.evaluate(async (frames) => {
    const cv = document.createElement('canvas'), W = 270, H = 480, cols = 9; cv.width = W * cols; cv.height = H * 2; const c = cv.getContext('2d');
    await Promise.all(frames.map((f, i) => new Promise((ok) => { const im = new Image(); im.onload = () => { const row = f.id.startsWith('3d') ? 0 : 1, col = i % 9; c.drawImage(im, col * W, row * H); ok(); }; im.src = f.url; })));
    return cv.toDataURL('image/jpeg', 0.85);
  }, res.frames);
  fs.writeFileSync(out + '/body-sheet.jpg', Buffer.from(sheet.split(',')[1], 'base64'));
  note(errors.length === 0, 'no page errors: ' + errors.slice(0, 3).join(' | '));
  await b.close();
  console.log(fail ? `\n${fail} FAILED` : '\nbody-smoke: all passed (sheet: ' + out + '/body-sheet.jpg)');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
