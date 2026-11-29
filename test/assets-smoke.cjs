// Renders every extra scenery type (and a few held props) in headless Chrome in both the 2D and 3D styles:
// no exceptions, each one visibly draws something, the picture changes over time for things that should move,
// and the same time always gives the same picture. Also writes contact sheets to look at.
// Start the app first: PORT=3100 npm run dev:mock      usage: node test/assets-smoke.cjs [baseUrl] [outdir]
const { createRequire } = require('module');
const req = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = req('playwright');
const fs = require('fs'), path = require('path');
const base = process.argv[2] || 'http://localhost:3100';
const out = process.argv[3] || '/tmp/assetshots'; fs.mkdirSync(out, { recursive: true });
let fail = 0; const note = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await (await b.newContext({ viewport: { width: 800, height: 900 } })).newPage();
  const errors = []; pg.on('pageerror', (e) => errors.push(String(e).slice(0, 300))); pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await pg.goto(base + '/', { waitUntil: 'load' });
  await pg.waitForSelector('html[data-ready="1"]', { timeout: 15000 });

  const res = await pg.evaluate(async () => {
    const lib = await (await fetch('/data/library.json')).json();
    const { sanitizeScenery, DESIGN_DEFAULTS } = await import('/js/design.js');
    const { Renderer2D } = await import('/js/render2d.js');
    const { Renderer3D } = await import('/js/render3d.js');
    const OLD = new Set(['tree', 'pine', 'palm', 'bush', 'rock', 'mountain', 'cloud', 'house', 'building', 'tower', 'castle', 'tent', 'fence', 'lamp', 'crate', 'column', 'arch', 'flag', 'car', 'boat', 'crystal', 'sign', 'moon', 'sun', 'star', 'blackhole', 'planet', 'nebula', 'block']);
    const types = lib.design.sceneryTypes.filter((t) => !OLD.has(t));
    const W = 200, H = 356;
    const cv2 = document.createElement('canvas'); cv2.width = W; cv2.height = H;
    const cv3 = document.createElement('canvas'); cv3.width = W; cv3.height = H;
    let r2, r3, has3 = true; r2 = new Renderer2D(cv2); try { r3 = new Renderer3D(cv3); } catch { has3 = false; }
    // each type is shown on its own, in a plain day place; sky and floating things use their own default height and distance
    const TINY = new Set(['birds', 'butterfly', 'firefly', 'leaf', 'snow', 'bubble', 'ember', 'smoke']);
    const SKYISH = new Set(['birds', 'plane', 'balloon', 'ufo', 'rainbow', 'aurora', 'helicopter', 'volcano', 'pyramid', 'lighthouse', 'ferris', 'windmill']);
    const place = (type, extra) => {
      const night = type === 'aurora' || type === 'firefly' || type === 'neon' || type === 'campfire' || type === 'lighthouse' || type === 'spotlight' || type === 'lantern';
      const o = { type, ...(extra || {}) };
      if (!SKYISH.has(type) && o.z === undefined) o.z = type === 'train' || type === 'water' || type === 'bridge' || type === 'stage' ? -14 : -7;
      if (o.x === undefined && !SKYISH.has(type)) o.x = 0;
      if (TINY.has(type)) Object.assign(o, { count: 8, xr: [-5, 5], zr: [-5, -9], yr: [0.5, 6], seed: 4 });   // one speck is hard to see: use a handful
      if (type === 'build') o.parts = [{ shape: 'box', size: [3, 1.2, 1.6], pos: [0, 0.6, 0], color: '#6b7280' }, { shape: 'cone', size: [1.2, 1.4, 1.2], pos: [0, 1.9, 0], color: '#ff8a3c', glow: true }, { shape: 'sph', size: [0.8, 0.8, 0.8], pos: [-1.6, 0.4, 0], color: '#222' }];
      const sc = sanitizeScenery({ name: type, light: night ? 'night' : 'day', sky: night ? ['#050922', '#1d2c64'] : ['#3b8be0', '#cfeaff'], ground: { color: night ? '#1f3a2a' : '#6fbf5a' }, objects: [o] }, lib);
      return sc;
    };
    const frame = (rend, scene, t) => { rend.resize(W, H); rend.render(scene, new Map(), t, 6, { look: 'auto' }); };
    const px = (cv) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(cv, 0, 0); return x; };
    const sheet = (n, cols) => { const c = document.createElement('canvas'); c.width = cols * W; c.height = Math.ceil(n / cols) * (H + 18); const x = c.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height); return c; };
    const diff = (a, b) => { const A = a.getImageData(0, 0, W, H).data, B = b.getImageData(0, 0, W, H).data; let n = 0; for (let i = 0; i < A.length; i += 16) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 30) n++; return n / (A.length / 16); };
    const sig = (x) => { const d = x.getImageData(0, 0, W, H).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) | 0; return h; };
    const COLS = 8, per = 32, sheets = [];
    const out = { types, per: {}, errs: [], has3 };
    const mk = (n) => { const s = sheet(n, COLS); return { c: s, x: s.getContext('2d') }; };
    const nSheets = Math.ceil(types.length / per);
    const S2 = Array.from({ length: nSheets }, () => mk(per));
    const S3 = Array.from({ length: nSheets }, () => mk(per));
    const EMPTY2 = (() => { frame(r2, { chars: [], scenery: sanitizeScenery({ light: 'day', sky: ['#3b8be0', '#cfeaff'], ground: { color: '#6fbf5a' }, objects: [] }, lib), shot: 'wide', camera: 'static' }, 1); return px(cv2); })();
    for (let i = 0; i < types.length; i++) {
      const type = types[i], sc = place(type);
      const scene = { chars: [], scenery: sc, shot: 'wide', camera: 'static' };
      const rec = { kept: !!sc && sc.objects.length === 1 };
      try {
        frame(r2, scene, 1.3); const a = px(cv2); frame(r2, scene, 4.1); const b2 = px(cv2); frame(r2, scene, 1.3); const a2 = px(cv2);
        rec.d2 = diff(a, EMPTY2); rec.move2 = diff(a, b2); rec.same2 = sig(a) === sig(a2);
        const k = Math.floor(i / per), j = i % per, x0 = (j % COLS) * W, y0 = Math.floor(j / COLS) * (H + 18);
        S2[k].x.drawImage(a.canvas, x0, y0 + 18); S2[k].x.fillStyle = '#fff'; S2[k].x.font = '13px sans-serif'; S2[k].x.fillText(type, x0 + 4, y0 + 13);
        if (has3) {
          frame(r3, scene, 1.3); const c1 = px(cv3); frame(r3, scene, 4.1); const c2 = px(cv3); frame(r3, scene, 1.3); const c3 = px(cv3);
          rec.move3 = diff(c1, c2); rec.same3 = sig(c1) === sig(c3);
          S3[k].x.drawImage(c1.canvas, x0, y0 + 18); S3[k].x.fillStyle = '#fff'; S3[k].x.font = '13px sans-serif'; S3[k].x.fillText(type, x0 + 4, y0 + 13);
        }
      } catch (e) { out.errs.push(type + ': ' + String(e && e.stack || e).slice(0, 300)); }
      out.per[type] = rec;
    }
    out.s2 = S2.map((s) => s.c.toDataURL('image/png')); out.s3 = has3 ? S3.map((s) => s.c.toDataURL('image/png')) : [];
    return out;
  });

  const MOVING = ['birds', 'butterfly', 'firefly', 'leaf', 'snow', 'bubble', 'ember', 'smoke', 'plane', 'balloon', 'ufo', 'windmill', 'ferris', 'lighthouse', 'trafficlight', 'fountain', 'campfire', 'torch', 'water', 'pond', 'bus', 'train', 'bike', 'person', 'dog', 'helicopter', 'aurora', 'stage', 'spotlight', 'tv', 'banner', 'grass', 'flowers', 'plant', 'rocket'];
  note(res.errs.length === 0, 'no exceptions while rendering every extra type (' + res.types.length + ')' + (res.errs.length ? ' ' + res.errs.join(' | ') : ''));
  for (const t of res.types) {
    const r = res.per[t];
    note(r.kept, t + ': survives the validator');
    note(r.d2 > 0.0015, t + ': 2D draws something (' + (r.d2 * 100).toFixed(2) + '% of pixels)');
    note(r.same2 && (r.same3 !== false), t + ': same time gives the same picture');
    if (MOVING.includes(t)) note(r.move2 > 0.0001 && (!res.has3 || r.move3 > 0.0001), t + ': moves over time (2D ' + (r.move2 * 100).toFixed(2) + '%, 3D ' + ((r.move3 || 0) * 100).toFixed(2) + '%)');
  }
  // ---- held props: a character holding each one, in both styles ----
  const pr = await pg.evaluate(async () => {
    const lib = await (await fetch('/data/library.json')).json();
    const { Renderer2D } = await import('/js/render2d.js');
    const { Renderer3D } = await import('/js/render3d.js');
    const { sanitizeProp } = await import('/js/design.js');
    const W = 160, H = 285;
    const cv2 = document.createElement('canvas'); cv2.width = W; cv2.height = H;
    const cv3 = document.createElement('canvas'); cv3.width = W; cv3.height = H;
    const r2 = new Renderer2D(cv2); let r3, has3 = true; try { r3 = new Renderer3D(cv3); } catch { has3 = false; }
    const cast = new Map([['a', { id: 'a', name: 'A', skin: '#f2c9a0', hair: '#4a2f1b', hairStyle: 'short', shirt: '#3d5bd9', pants: '#2a3a9c', accessory: 'none', shirtText: '' }]]);
    const mkScene = (prop) => ({ chars: [{ id: 'a', emote: 'talk', face: 'smile', pos: 'center', move: 'none' }], props: prop ? [prop] : [], setting: 'park', time: 'day', shot: 'medium', camera: 'static' });
    const draw = (r, cv, scene) => { r.resize(W, H); r.render(scene, cast, 1.2, 6, { look: 'auto' }); const x = document.createElement('canvas'); x.width = W; x.height = H; const c = x.getContext('2d', { willReadFrequently: true }); c.drawImage(cv, 0, 0); return c; };
    const diff = (a, b) => { const A = a.getImageData(0, 0, W, H).data, B = b.getImageData(0, 0, W, H).data; let n = 0; for (let i = 0; i < A.length; i += 16) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 30) n++; return n / (A.length / 16); };
    const custom = sanitizeProp({ name: 'lollipop', parts: [{ shape: 'cyl', size: [0.05, 0.6, 0.05], pos: [0, 0.3, 0.12], color: '#eeeeee' }, { shape: 'sph', size: [0.4, 0.4, 0.1], pos: [0, 0.8, 0.12], color: '#ff3d9a' }] }, lib);
    const names = [...lib.props, custom];
    const base2 = draw(r2, cv2, mkScene(null)), base3 = has3 ? draw(r3, cv3, mkScene(null)) : null;
    const COLS = 8, rows = Math.ceil(names.length / COLS);
    const sheet = (n) => { const c = document.createElement('canvas'); c.width = COLS * W; c.height = rows * (H + 16); const x = c.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height); return { c, x }; };
    const S2 = sheet(), S3 = sheet(); const per = [];
    names.forEach((p, i) => {
      const x0 = (i % COLS) * W, y0 = Math.floor(i / COLS) * (H + 16), nm = typeof p === 'object' ? p.name : p;
      const a = draw(r2, cv2, mkScene(p)); S2.x.drawImage(a.canvas, x0, y0 + 16); S2.x.fillStyle = '#fff'; S2.x.font = '12px sans-serif'; S2.x.fillText(nm, x0 + 4, y0 + 12);
      const rec = { name: nm, d2: diff(a, base2) };
      if (has3) { const b = draw(r3, cv3, mkScene(p)); S3.x.drawImage(b.canvas, x0, y0 + 16); S3.x.fillStyle = '#fff'; S3.x.font = '12px sans-serif'; S3.x.fillText(nm, x0 + 4, y0 + 12); rec.d3 = diff(b, base3); }
      per.push(rec);
    });
    const bad = ['', 'nope', 42, {}, { name: 'x', parts: [] }, { name: 'x', parts: [{ shape: 'zzz', size: [99, -5, 'a'], pos: [50, 50, 50], color: 'red' }] }].map((v) => sanitizeProp(v, lib));
    return { per, has3, bad: JSON.stringify(bad), nLib: lib.props.length, s2: S2.c.toDataURL('image/png'), s3: has3 ? S3.c.toDataURL('image/png') : null };
  });
  note(pr.nLib >= 40, 'library lists ' + pr.nLib + ' held props');
  for (const r of pr.per) note(r.d2 > 0.0008 && (!pr.has3 || r.d3 > 0.0008), 'prop ' + r.name + ' is drawn (2D ' + (r.d2 * 100).toFixed(2) + '%, 3D ' + ((r.d3 || 0) * 100).toFixed(2) + '%)');
  note(pr.bad.startsWith('[null,null,null,null,null,{"name":"x","parts":[{"on":"handR","shape":"box"'), 'bad props are cleaned up: ' + pr.bad.slice(0, 160));
  fs.writeFileSync(path.join(out, 'props2d.png'), Buffer.from(pr.s2.split(',')[1], 'base64'));
  if (pr.s3) fs.writeFileSync(path.join(out, 'props3d.png'), Buffer.from(pr.s3.split(',')[1], 'base64'));
  res.s2.forEach((d, i) => fs.writeFileSync(path.join(out, `sheet2d-${i}.png`), Buffer.from(d.split(',')[1], 'base64')));
  res.s3.forEach((d, i) => fs.writeFileSync(path.join(out, `sheet3d-${i}.png`), Buffer.from(d.split(',')[1], 'base64')));
  note(errors.length === 0, 'no console/page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await b.close();
  console.log(`\n${fail ? fail + ' FAILED' : 'all passed'}; sheets in ${out}`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
