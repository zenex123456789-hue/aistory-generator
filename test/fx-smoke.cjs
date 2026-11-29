// Renders every effect building block and every preset in headless Chrome: no exceptions, every one visibly changes the picture,
// and the heaviest combinations stay fast enough.  Start the app first: PORT=3100 npm run dev:mock
// usage: node test/fx-smoke.cjs [baseUrl] [outdir]
const { createRequire } = require('module');
const req = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = req('playwright');
const fs = require('fs'), path = require('path');
const base = process.argv[2] || 'http://localhost:3100';
const out = process.argv[3] || '/tmp/fxshots'; fs.mkdirSync(out, { recursive: true });
let fail = 0; const note = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await (await b.newContext({ viewport: { width: 800, height: 900 } })).newPage();
  const errors = []; pg.on('pageerror', (e) => errors.push(String(e).slice(0, 300))); pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await pg.goto(base + '/', { waitUntil: 'load' });
  await pg.waitForSelector('html[data-ready="1"]', { timeout: 15000 });

  const res = await pg.evaluate(async () => {
    const { FxRunner } = await import('/js/fx.js');
    const { expandSceneFx } = await import('/js/fx-schema.js');
    const schema = await (await fetch('/data/effects.json')).json();
    const W = 360, H = 640;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d', { willReadFrequently: true });
    const base = () => {   // a busy, asymmetric test picture: sky, hills, a lit window, a figure
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b4a7a'); g.addColorStop(0.6, '#e8a36a'); g.addColorStop(1, '#3d6b3a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1d2b3a'; ctx.beginPath(); ctx.moveTo(0, 420); ctx.lineTo(120, 300); ctx.lineTo(240, 400); ctx.lineTo(360, 260); ctx.lineTo(360, 640); ctx.lineTo(0, 640); ctx.fill();
      ctx.fillStyle = '#fff4c0'; ctx.fillRect(40, 120, 70, 90); ctx.fillStyle = '#e24'; ctx.fillRect(220, 90, 60, 160);
      ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(180, 380, 26, 0, 7); ctx.fill(); ctx.fillStyle = '#3d5bd9'; ctx.fillRect(160, 408, 40, 80); ctx.fillStyle = '#fff'; ctx.fillRect(90, 520, 30, 30);
    };
    const snap = () => ctx.getImageData(0, 0, W, H).data;
    base(); const ref = Uint8ClampedArray.from(snap());
    const diff = (d) => { let n = 0, tot = 0; for (let i = 0; i < d.length; i += 16) { tot++; if (Math.abs(d[i] - ref[i]) + Math.abs(d[i + 1] - ref[i + 1]) + Math.abs(d[i + 2] - ref[i + 2]) > 24) n++; } return n / tot; };
    const run = new FxRunner(); const dur = 3, times = Array.from({ length: 14 }, (_, i) => dur * (0.03 + i * 0.072));
    const maxDiff = (layers) => { let m = 0; for (const t of times) { base(); run.render(ctx, W, H, layers, t, dur); m = Math.max(m, diff(snap())); } return m; };
    const types = {}, presets = {}, slow = {};
    for (const name of Object.keys(schema.types)) types[name] = maxDiff(expandSceneFx([{ layers: [name === 'text' ? { type: name, text: 'HELLO' } : { type: name }] }], schema, {}));
    for (const name of Object.keys(schema.presets)) {
      const layers = expandSceneFx([name], schema, {}); presets[name] = maxDiff(layers);
      base(); const t0 = performance.now(); for (let k = 0; k < 6; k++) run.render(ctx, W, H, layers, dur * (0.3 + k * 0.1), dur); slow[name] = (performance.now() - t0) / 6;
    }
    const legacy = [run.layersFor('vortex', {}, schema).length, run.layersFor('none', {}, schema).length, run.layersFor(undefined, {}, schema).length, run.layersFor(['aura'], {}, null).length];
    // the same frame twice is identical (stateless: scrubbing and export must agree)
    const lay = expandSceneFx(['reality-break', 'aura', 'rain'], schema, {});
    base(); run.render(ctx, W, H, lay, 1.7, dur); const a = Uint8ClampedArray.from(snap()); base(); run.render(ctx, W, H, lay, 0.4, dur); base(); run.render(ctx, W, H, lay, 1.7, dur); const b2 = snap();
    let same = true; for (let i = 0; i < a.length; i++) if (a[i] !== b2[i]) { same = false; break; }
    // a contact sheet of the presets at their best moment, for eyeballing
    const names = Object.keys(schema.presets), cols = 9, tw = 120, th = 213, sheet = document.createElement('canvas'); sheet.width = cols * tw; sheet.height = Math.ceil(names.length / cols) * (th + 14);
    const sc = sheet.getContext('2d'); sc.fillStyle = '#111'; sc.fillRect(0, 0, sheet.width, sheet.height); sc.fillStyle = '#fff'; sc.font = '10px sans-serif';
    names.forEach((n, i) => {
      const layers = expandSceneFx([n], schema, {}); let best = 0.5 * dur, bd = -1;
      for (const t of times) { base(); run.render(ctx, W, H, layers, t, dur); const d = diff(snap()); if (d > bd) { bd = d; best = t; } }
      base(); run.render(ctx, W, H, layers, best, dur);
      const x = (i % cols) * tw, y = Math.floor(i / cols) * (th + 14); sc.drawImage(cv, x, y + 14, tw, th); sc.fillText(n, x + 3, y + 10);
    });
    return { types, presets, slow, same, legacy, errors: run.errors.slice(0, 10), sheet: sheet.toDataURL('image/png') };
  });
  fs.writeFileSync(path.join(out, 'presets.png'), Buffer.from(res.sheet.split(',')[1], 'base64'));
  note(res.errors.length === 0 && errors.length === 0, 'no exceptions while drawing: ' + [...res.errors, ...errors].join(' | '));
  for (const [n, d] of Object.entries(res.types)) note(d > 0.002, `building block "${n}" visibly changes the picture (${(d * 100).toFixed(1)}% of pixels)`);
  for (const [n, d] of Object.entries(res.presets)) note(d > 0.002, `preset "${n}" visibly changes the picture (${(d * 100).toFixed(1)}% of pixels)`);
  note(res.legacy.join() === '1,0,0,0' || (res.legacy[0] > 0 && res.legacy.slice(1).every((n) => n === 0)), 'projects saved with the old one-word effect still draw it (and nothing is drawn for none / missing / no schema)');
  note(res.same, 'a frame renders identically however you got there (scrubbing = playback = export)');
  const worst = Object.entries(res.slow).sort((a, b) => b[1] - a[1]).slice(0, 5); console.log('slowest presets on this (software-rendered) machine:', worst.map(([n, ms]) => `${n} ${ms.toFixed(1)}ms`).join(', '));
  note(worst[0][1] < 90, `even the heaviest preset draws in under 90 ms on the slowest path (${worst[0][0]} ${worst[0][1].toFixed(1)} ms)`);
  await b.close();
  console.log(fail ? `\n${fail} FAILED` : '\nall effect checks passed'); process.exit(fail ? 1 : 0);
})();
