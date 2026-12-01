// The 2D cartoon character style, the gestures / faces shared by 2D and 3D, and the "inside" overlays, in headless Chrome:
//  - every emote and face in the library is kept by the script sanitizer (nothing silently falls back to "talk" / "neutral")
//  - the cartoon style draws something different from the plain 2D style, with no exceptions
//  - a frame is a pure function of time (rendering the same time twice gives the same picture)
//  - each new gesture changes the picture compared with standing still, in 2D cartoon and in 3D
//  - lungs / heart / brain / skeleton / stomach overlays change the picture
// Start the app first: PORT=3100 npm run dev:mock        usage: node test/cartoon-smoke.cjs [baseUrl] [outdir]
const { createRequire } = require('module');
const req = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = req('playwright');
const fs = require('fs');
const base = process.argv[2] || 'http://localhost:3100';
const out = process.argv[3] || '/tmp/cartoonshots'; fs.mkdirSync(out, { recursive: true });
let fail = 0; const note = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await (await b.newContext({ viewport: { width: 800, height: 900 } })).newPage();
  const errors = []; pg.on('pageerror', (e) => errors.push(String(e).slice(0, 300))); pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await pg.goto(base + '/', { waitUntil: 'load' });
  await pg.waitForSelector('html[data-ready="1"]', { timeout: 20000 });

  const res = await pg.evaluate(async () => {
    await document.fonts.load('900 40px "Archivo Black"');
    const { sanitizeScript, loadLibrary } = await import('/js/ai.js'); const { Studio } = await import('/js/studio.js'); const lib = await loadLibrary();
    const W = 270, H = 480, out = document.createElement('canvas'), gl = document.createElement('canvas'); out.width = W; out.height = H; gl.width = W; gl.height = H;
    const NEW = ['flinch', 'cover', 'shrug', 'facepalm', 'panic', 'clap', 'cower', 'brace', 'punch', 'jump', 'lookup'];
    const FACES = ['worried', 'smirk', 'sleepy', 'strained', 'scared', 'determined', 'wow', 'cry'];
    const INSIDES = ['lungs', 'heart', 'brain', 'skeleton', 'stomach'];
    const cast = [{ id: 'a', name: 'Kid', skin: '#f6c9a0', hair: '#5a3418', hairStyle: 'spiky', shirt: '#2fa36b', pants: '#2c58b8', design: { outfit: 'hoodie', freckles: true } }];
    const one = (chars, extra = {}) => ({ title: 't', captions: '', cast, scenes: [{ text: 'hi there friend.', setting: 'lab', time: 'day', shot: 'medium', chars, ...extra }] });
    const res = { kept: {}, errs: [] };
    // 1) sanitizer keeps every new emote / face / inside
    const sp = sanitizeScript(one([{ id: 'a', emote: 'idle', face: 'neutral', pos: 'center' }]), lib);
    const kept = (c) => sanitizeScript(one([{ id: 'a', pos: 'center', ...c }]), lib).scenes[0].chars[0];
    res.kept.emotes = NEW.filter((e) => kept({ emote: e }).emote !== e);
    res.kept.faces = FACES.filter((f) => kept({ face: f }).face !== f);
    res.kept.insides = INSIDES.filter((i) => kept({ inside: i }).inside !== i);
    res.kept.badInside = kept({ inside: 'nonsense' }).inside === undefined;

    const sum = (d) => { let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; return h; };
    const frameOf = async (mode, chars, t = 0.5, extra = {}) => {
      const st = new Studio({ out, gl, audio: {}, hooks: {} }); st.fxSchema = lib.effects; st.gfxSchema = lib.graphics;
      if (mode === '3d' && !(await st.init3d())) return null;
      st.setSize(W, H);
      st.load(sanitizeScript(one(chars, extra), lib), { style: mode === 'toon' ? { mode: '2d', look: 'auto', char: 'cartoon' } : { mode, look: 'auto' }, captionStyle: 'word', accent: '#ffd23f', voiceMode: 'none', rate: 1 });
      const s = st.scenes[0]; st.renderAt(s.start + s.dur * t);
      const c = out.getContext('2d', { willReadFrequently: true }) || null;
      const img = document.createElement('canvas'); img.width = W; img.height = H; const x = img.getContext('2d', { willReadFrequently: true }); x.drawImage(out, 0, 0);
      return { h: sum(x.getImageData(0, 0, W, H).data), url: null, cv: img, errs: [...(st.fx && st.fx.errors || []), ...(st.gfx && st.gfx.errors || [])] };
    };
    const idle = [{ id: 'a', emote: 'idle', face: 'neutral', pos: 'center' }];
    const dif = (a, b) => { const x = a.cv.getContext('2d').getImageData(0, 0, W, H).data, y = b.cv.getContext('2d').getImageData(0, 0, W, H).data; let n = 0; for (let i = 0; i < x.length; i += 16) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 30) n++; return n / (x.length / 16); };

    // 2) cartoon differs from plain 2D, and is pure
    const flat = await frameOf('2d', idle), toon = await frameOf('toon', idle), toon2 = await frameOf('toon', idle);
    res.toonDiffers = dif(flat, toon); res.pure = toon.h === toon2.h; res.errs.push(...toon.errs);
    // 3) each new gesture changes the picture, in 2D cartoon and in 3D
    res.gest2d = {}; res.gest3d = {}; const sheet = document.createElement('canvas'); sheet.width = W * 6; sheet.height = H * 2; const sc = sheet.getContext('2d');
    const has3d = !!(await frameOf('3d', idle));
    const t3idle = has3d ? await frameOf('3d', idle, 0.5) : null;
    let k = 0;
    for (const e of NEW) {
      const c = [{ id: 'a', emote: e, face: 'neutral', pos: 'center' }];
      const f2 = await frameOf('toon', c, 0.45); res.gest2d[e] = dif(toon, f2); res.errs.push(...f2.errs);
      if (has3d) { const f3 = await frameOf('3d', c, 0.45); res.gest3d[e] = dif(t3idle, f3); res.errs.push(...f3.errs); }
      if (k < 12) sc.drawImage(f2.cv, (k % 6) * W, Math.floor(k / 6) * H); k++;
    }
    // 4) inside overlays
    res.inside = {};
    for (const i of INSIDES) { const f = await frameOf('toon', [{ id: 'a', emote: 'talk', face: 'smile', pos: 'center', inside: i }]), g = await frameOf('toon', [{ id: 'a', emote: 'talk', face: 'smile', pos: 'center' }]); res.inside[i] = dif(f, g); }
    res.has3d = has3d; res.sheet = sheet.toDataURL('image/png');
    return res;
  });

  note(res.kept.emotes.length === 0, `sanitizer keeps all new emotes ${res.kept.emotes.length ? '(lost: ' + res.kept.emotes.join(', ') + ')' : ''}`);
  note(res.kept.faces.length === 0, `sanitizer keeps all new faces ${res.kept.faces.length ? '(lost: ' + res.kept.faces.join(', ') + ')' : ''}`);
  note(res.kept.insides.length === 0 && res.kept.badInside, 'sanitizer keeps the inside overlays and drops unknown ones');
  note(res.toonDiffers > 0.01, `cartoon style looks different from plain 2D (${(res.toonDiffers * 100).toFixed(1)}% of pixels)`);
  note(res.pure, 'cartoon frame is a pure function of time');
  for (const [e, d] of Object.entries(res.gest2d)) note(d > 0.002, `2D cartoon: ${e} changes the picture (${(d * 100).toFixed(1)}%)`);
  if (res.has3d) for (const [e, d] of Object.entries(res.gest3d)) note(d > 0.002, `3D: ${e} changes the picture (${(d * 100).toFixed(1)}%)`);
  else console.log('SKIP 3D gestures: WebGL not available here');
  for (const [i, d] of Object.entries(res.inside)) note(d > 0.002, `inside overlay "${i}" is drawn (${(d * 100).toFixed(1)}%)`);
  note(res.errs.length === 0, `no renderer errors ${res.errs.slice(0, 3).join(' | ')}`);
  note(errors.length === 0, `no page errors ${errors.slice(0, 3).join(' | ')}`);
  fs.writeFileSync(out + '/gestures.png', Buffer.from(res.sheet.split(',')[1], 'base64'));
  await b.close();
  console.log(fail ? `\n${fail} FAILED` : `\nALL PASSED - contact sheet: ${out}/gestures.png`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
