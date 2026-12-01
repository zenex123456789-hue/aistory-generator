// Renders every on-screen graphic type (and the banner) in headless Chrome: no exceptions, each one visibly draws
// something, each one is invisible outside its time window, and the result is identical when rendered twice (pure function of time).
// Also writes a contact sheet to look at.  Start the app first: PORT=3100 npm run dev:mock
// usage: node test/gfx-smoke.cjs [baseUrl] [outdir]
const { createRequire } = require('module');
const req = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = req('playwright');
const fs = require('fs'), path = require('path');
const base = process.argv[2] || 'http://localhost:3100';
const out = process.argv[3] || '/tmp/gfxshots'; fs.mkdirSync(out, { recursive: true });
let fail = 0; const note = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await (await b.newContext({ viewport: { width: 800, height: 900 } })).newPage();
  const errors = []; pg.on('pageerror', (e) => errors.push(String(e).slice(0, 300))); pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await pg.goto(base + '/', { waitUntil: 'load' });
  await pg.waitForSelector('html[data-ready="1"]', { timeout: 15000 });

  const res = await pg.evaluate(async () => {
    const { GfxRunner, drawBanner } = await import('/js/gfx.js');
    const { cleanGraphic } = await import('/js/gfx-schema.js');
    const schema = await (await fetch('/data/graphics.json')).json();
    const W = 360, H = 640, dur = 4;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d', { willReadFrequently: true });
    const base = () => { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2b4a7a'); g.addColorStop(0.6, '#e8a36a'); g.addColorStop(1, '#3d6b3a'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(180, 380, 26, 0, 7); ctx.fill(); ctx.fillStyle = '#3d5bd9'; ctx.fillRect(160, 408, 40, 80); };
    base(); const ref = Uint8ClampedArray.from(ctx.getImageData(0, 0, W, H).data);
    const snap = () => ctx.getImageData(0, 0, W, H).data;
    const diff = (d) => { let n = 0, tot = 0; for (let i = 0; i < d.length; i += 16) { tot++; if (Math.abs(d[i] - ref[i]) + Math.abs(d[i + 1] - ref[i + 1]) + Math.abs(d[i + 2] - ref[i + 2]) > 24) n++; } return n / tot; };
    const run = new GfxRunner();
    const SAMPLES = {
      title_card: { type: 'title', style: 'card', text: 'WHAT WOULD YOU DO?', sub: 'think fast' },
      title_pill: { type: 'title', style: 'pill', text: 'What If You Could Stop Time?', sub: 'PART 2' },
      title_lower: { type: 'title', style: 'lower', text: 'DR. MIA', sub: 'physicist' },
      title_stamp: { type: 'title', style: 'stamp', text: 'DENIED', color: '#ff4d4d' },
      label: { type: 'label', text: 'THE BUTTON', pointer: 'arrow', x: 0.3, y: 0.3, tx: 0.55, ty: 0.55 },
      counter_pill: { type: 'counter', label: 'ROOF FALLS IN', from: 5, to: 0, decimals: 1, unit: 's', alert: 3 },
      counter_big: { type: 'counter', label: 'SPEED', from: 0, to: 1200, unit: 'km/h', style: 'big', prefix: '' },
      meter_h: { type: 'meter', label: 'POWER', from: 0.1, to: 0.9, target: 0.75, text: 'LEVEL 9' },
      meter_v: { type: 'meter', label: 'HP', from: 1, to: 0.2, orient: 'v', x: 0.85, y: 0.5 },
      gauge: { type: 'gauge', label: 'POWER LEVEL', unit: 'kW', from: 0, to: 90 },
      choices: { type: 'choices', title: 'CHOOSE ONE', items: ['Time stop', 'Flight', 'Invisible', 'Strength'], icons: ['⏱', '🪽', '👻', '💪'], pick: 2 },
      choices2: { type: 'choices', title: 'PICK', items: ['Red', 'Blue'], pick: 0 },
      arrow: { type: 'arrow', x: 0.2, y: 0.75, tx: 0.7, ty: 0.45, style: 'curve' },
      frame: { type: 'frame', text: 'PAUSED - ANALYSIS', style: 'scan' },
      frame_rec: { type: 'frame', style: 'rec' },
      chart_bars: { type: 'chart', style: 'bars', title: 'CITY POPULATION', values: [3, 8, 5, 12], labels: ['A', 'B', 'C', 'D'] },
      chart_line: { type: 'chart', style: 'line', title: 'GROWTH', values: [1, 2, 2, 5, 9], labels: ['1', '2', '3', '4', '5'] },
      clock: { type: 'clock', label: 'TIME STOPS', from: 9, to: 12 },
      sticker: { type: 'sticker', icon: '💀', spin: 1 },
      hologram: { type: 'hologram', shape: 'rocket', tag: 'LAUNCH PLAN', style: 'glitch', x: 0.5, y: 0.5 },
      hologramHouse: { type: 'hologram', shape: 'house', tag: 'FUTURE VERSION', style: 'scan', x: 0.5, y: 0.5 },
      list: { type: 'list', title: 'RULES', items: ['Never look back', 'Trust nobody', 'Run'], style: 'check' },
    };
    const times = Array.from({ length: 12 }, (_, i) => dur * (0.06 + i * 0.08));
    const results = {}, errs = [];
    for (const [name, raw] of Object.entries(SAMPLES)) {
      const g = cleanGraphic(raw, schema); if (!g) { results[name] = { clean: false }; continue; }
      const els = run.elementsFor([g], schema);
      let m = 0; for (const t of times) { base(); run.render(ctx, W, H, els, t, dur); m = Math.max(m, diff(snap())); }
      // pure: the same time gives the same picture twice
      base(); run.render(ctx, W, H, els, dur * 0.5, dur); const a = Uint8ClampedArray.from(snap()); base(); run.render(ctx, W, H, els, dur * 0.5, dur); const b2 = snap(); let same = true; for (let i = 0; i < a.length; i += 4) if (a[i] !== b2[i]) { same = false; break; }
      // windowed: nothing is drawn outside start..end
      const win = cleanGraphic({ ...raw, start: 0.4, end: 0.6 }, schema), wels = run.elementsFor([win], schema);
      base(); run.render(ctx, W, H, wels, dur * 0.2, dur); const before = diff(snap()); base(); run.render(ctx, W, H, wels, dur * 0.9, dur); const after = diff(snap()); base(); run.render(ctx, W, H, wels, dur * 0.5, dur); const during = diff(snap());
      results[name] = { clean: true, max: m, same, before, after, during };
    }
    // banner
    base(); drawBanner(ctx, W, H, { text: 'What If You Could Stop Time?', sub: 'Part 1' }, 99); const banner = diff(snap());
    base(); drawBanner(ctx, W, H, null, 99); const noBanner = diff(snap());
    // a crowded, hostile scene must not throw
    const stress = ['title', 'label', 'counter', 'meter', 'gauge', 'choices', 'arrow', 'frame', 'chart', 'clock', 'sticker', 'list'].map(type => cleanGraphic({ type, text: 'x'.repeat(80), title: 'y'.repeat(80), label: 'z'.repeat(80), icon: '🔥', items: ['a'.repeat(60), 'b', 'c', 'd'], values: [-5, 0, 1e9], size: 3 }, schema)).filter(Boolean);
    const sels = run.elementsFor(stress, schema); for (const t of times) { base(); run.render(ctx, W, H, sels, t, dur, true); }
    // contact sheet: each sample at its best moment
    const names = Object.keys(SAMPLES), cols = 5, rows = Math.ceil(names.length / cols), sheet = document.createElement('canvas'); sheet.width = cols * 220; sheet.height = rows * 390; const sc = sheet.getContext('2d'); sc.fillStyle = '#111'; sc.fillRect(0, 0, sheet.width, sheet.height);
    names.forEach((name, i) => { const g = cleanGraphic(SAMPLES[name], schema); base(); run.render(ctx, W, H, run.elementsFor([g], schema), dur * 0.8, dur); if (name.startsWith('title_pill')) drawBanner(ctx, W, H, { text: 'What If You Could Stop Time?', sub: 'Part 1' }, 99); const x = (i % cols) * 220, y = Math.floor(i / cols) * 390; sc.drawImage(cv, x + 5, y + 5, 210, 373); sc.fillStyle = '#fff'; sc.font = '12px sans-serif'; sc.fillText(name, x + 8, y + 18); });
    return { results, banner, noBanner, errors: run.errors.slice(0, 5), sheet: sheet.toDataURL('image/png') };
  });

  for (const [name, r] of Object.entries(res.results)) {
    if (!r.clean) { note(false, `${name}: sample was rejected by the validator`); continue; }
    note(r.max > 0.004, `${name}: draws something visible (max ${(r.max * 100).toFixed(1)}% of pixels)`);
    note(r.same, `${name}: same time -> same picture`);
    note(r.before < 0.0005 && r.after < 0.0005 && r.during > 0.002, `${name}: only inside its time window (before ${(r.before * 100).toFixed(2)}%, during ${(r.during * 100).toFixed(1)}%, after ${(r.after * 100).toFixed(2)}%)`);
  }
  note(res.banner > 0.02 && res.noBanner === 0, `banner draws (${(res.banner * 100).toFixed(1)}%) and nothing is drawn without one`);
  note(res.errors.length === 0, `no renderer errors ${res.errors.join(' | ')}`);
  note(errors.length === 0, `no page errors ${errors.join(' | ')}`);
  fs.writeFileSync(path.join(out, 'graphics.png'), Buffer.from(res.sheet.split(',')[1], 'base64'));
  console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED', '- contact sheet:', path.join(out, 'graphics.png'));
  await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
