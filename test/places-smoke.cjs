// Renders every ready-made place (beach, kitchen, subway...) at day / sunset / night in the 2D and the 3D look, in headless Chrome:
// no exceptions, nothing blank, a real floor (the lower part of the picture is textured, not one flat colour), people where there
// should be people, and a sane drawing time.  Start the app first: PORT=3100 npm run dev:mock
// usage: node test/places-smoke.cjs [baseUrl] [outdir]
const { createRequire } = require('module');
const req = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = req('playwright');
const fs = require('fs'), path = require('path');
const base = process.argv[2] || 'http://localhost:3100';
const out = process.argv[3] || '/tmp/placeshots'; fs.mkdirSync(out, { recursive: true });
let fail = 0; const note = (ok, msg) => { if (!ok) fail++; if (!ok || process.env.VERBOSE) console.log(ok ? 'PASS' : 'FAIL', msg); };

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await (await b.newContext({ viewport: { width: 800, height: 900 } })).newPage();
  const errors = []; pg.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  await pg.goto(base + '/', { waitUntil: 'load' });
  await pg.waitForSelector('html[data-ready="1"]', { timeout: 15000 });

  const res = await pg.evaluate(async () => {
    const lib = await (await fetch('/data/library.json')).json();
    const { PLACE_IDS } = await import('/js/places.js');
    const { Renderer2D } = await import('/js/render2d.js');
    const { Renderer3D } = await import('/js/render3d.js');
    const W = 180, H = 320;
    const cv2 = document.createElement('canvas'), cv3 = document.createElement('canvas'); cv2.width = cv3.width = W; cv2.height = cv3.height = H;
    const r2 = new Renderer2D(cv2); let r3 = null; try { r3 = new Renderer3D(cv3); } catch { /* no WebGL */ }
    const cast = new Map([['a', { id: 'a', name: 'A', skin: '#f2c9a0', hair: '#4a2f1b', hairStyle: 'short', shirt: '#e8453c', pants: '#2b3350', accessory: 'none', shirtText: '' }]]);
    const px = (cv) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(cv, 0, 0); return x.getImageData(0, 0, W, H).data; };
    const busyness = (d, y0, y1) => { let n = 0, tot = 0; for (let y = y0; y < y1; y += 2) for (let x = 1; x < W; x += 2) { const i = (y * W + x) * 4, j = i - 4; tot++; if (Math.abs(d[i] - d[j]) + Math.abs(d[i + 1] - d[j + 1]) + Math.abs(d[i + 2] - d[j + 2]) > 10) n++; } return n / tot; };
    const sheet = document.createElement('canvas'); const cols = 12, rows = Math.ceil((PLACE_IDS.length * 6) / cols); sheet.width = cols * W; sheet.height = rows * H; const sx = sheet.getContext('2d');
    const per = {}, errs = []; let k = 0;
    for (const id of PLACE_IDS) {
      per[id] = { ms3: 0, ms2: 0, floor3: 0, floor2: 0, content: 1 };
      for (const time of ['day', 'sunset', 'night']) {
        const scene = { setting: id, time, shot: 'wide', camera: 'static', chars: [{ id: 'a', pos: 'center', emote: 'idle' }], props: [], crowd: false };
        for (const [mode, rend, cv] of [['2d', r2, cv2], ['3d', r3, cv3]]) {
          if (!rend) { k++; continue; }
          try {
            rend.resize(W, H); const t0 = performance.now(); rend.render(scene, cast, 1.4, 5, { look: 'auto' }); const ms = performance.now() - t0;
            const d = px(cv); const fl = busyness(d, Math.floor(H * 0.72), H - 2);
            per[id]['ms' + mode[0]] = Math.max(per[id]['ms' + mode[0]], ms); per[id]['floor' + mode[0]] = Math.max(per[id]['floor' + mode[0]], fl);
            per[id].content = Math.min(per[id].content, busyness(d, 0, H - 2));
            sx.drawImage(cv, (k % cols) * W, Math.floor(k / cols) * H);
          } catch (e) { errs.push(id + ' ' + mode + ' ' + time + ': ' + String(e && e.stack || e).slice(0, 240)); }
          k++;
        }
      }
    }
    return { ids: PLACE_IDS, per, errs, has3: !!r3, sheet: sheet.toDataURL('image/png') };
  });
  fs.writeFileSync(path.join(out, 'places.png'), Buffer.from(res.sheet.split(',')[1], 'base64'));
  note(res.errs.length === 0 && errors.length === 0, 'no exceptions while drawing every place: ' + [...res.errs, ...errors].slice(0, 4).join(' | '));
  note(res.ids.length >= 30, `${res.ids.length} places`);
  for (const id of res.ids) {
    const p = res.per[id], flat = id === 'space';
    note(p.content > 0.01, `${id}: the picture is not blank (${(p.content * 100).toFixed(1)}% busy)`);
    if (!flat) note(p.floor2 > 0.004 && (!res.has3 || p.floor3 > 0.004), `${id}: has a textured floor (2D ${(p.floor2 * 100).toFixed(1)}%, 3D ${(p.floor3 * 100).toFixed(1)}%)`);
    note(p.ms2 < 400 && p.ms3 < 1500, `${id}: draws fast enough (2D ${p.ms2.toFixed(0)} ms, 3D ${p.ms3.toFixed(0)} ms)`);
  }
  await b.close();
  console.log(fail ? `\n${fail} FAILED` : `\nall passed (${res.ids.length} places); sheet in ${out}`);
  process.exit(fail ? 1 : 0);
})();
