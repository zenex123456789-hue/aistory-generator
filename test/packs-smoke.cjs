// Draws every story-pack character and held item in the 2D and the 3D look (headless Chrome): the template must visibly change the
// picture compared with a plain character, an item must be visible in the hand, nothing may throw, and the whole set of looks must
// be distinct. Start the app first: PORT=3100 npm run dev:mock
// usage: node test/packs-smoke.cjs [baseUrl] [outdir]
const { createRequire } = require('module');
const req = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = req('playwright');
const fs = require('fs'), path = require('path');
const base = process.argv[2] || 'http://localhost:3100';
const out = process.argv[3] || '/tmp/packshots'; fs.mkdirSync(out, { recursive: true });
let fail = 0, n = 0; const note = (ok, msg) => { n++; if (!ok) fail++; if (!ok || process.env.VERBOSE) console.log(ok ? 'PASS' : 'FAIL', msg); };

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await (await b.newContext({ viewport: { width: 800, height: 900 } })).newPage();
  const errors = []; pg.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  await pg.goto(base + '/', { waitUntil: 'load' });
  await pg.waitForSelector('html[data-ready="1"]', { timeout: 15000 });

  const res = await pg.evaluate(async () => {
    const lib = await (await fetch('/data/library.json')).json();
    const { TEMPLATES, PACK_PROPS } = await import('/js/packs.js');
    const { sanitizeScript } = await import('/js/ai.js');
    const { Renderer2D } = await import('/js/render2d.js');
    const { Renderer3D } = await import('/js/render3d.js');
    const W = 180, H = 320;
    const cv2 = document.createElement('canvas'), cv3 = document.createElement('canvas'); cv2.width = cv3.width = W; cv2.height = cv3.height = H;
    const r2 = new Renderer2D(cv2); let r3 = null; try { r3 = new Renderer3D(cv3); } catch { /* no WebGL */ }
    const px = (cv) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(cv, 0, 0); return x.getImageData(0, 0, W, H).data; };
    const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) n++; return n / (a.length / 4); };
    const plain = { id: 'a', name: 'A', skin: '#f2c9a0', hair: '#4a2f1b', hairStyle: 'short', shirt: '#808080', pants: '#606060', accessory: 'none', shirtText: '' };
    const draw = (rend, cv, cast, props) => { rend.resize(W, H); rend.render({ setting: 'room', time: 'day', shot: 'medium', camera: 'static', chars: [{ id: 'a', pos: 'center', emote: 'idle' }], props: props || [], crowd: false }, new Map([['a', cast]]), 1.2, 5, { look: 'auto' }); return px(cv); };
    const ids = Object.keys(TEMPLATES), items = Object.keys(PACK_PROPS), errs = [], tp = {}, ip = {}, sigs = new Set();
    const sheet = document.createElement('canvas'); const cols = 20, rows = Math.ceil((ids.length * 2) / cols); sheet.width = cols * W; sheet.height = rows * H; const sx = sheet.getContext('2d'); let k = 0;
    const base2 = [r2, cv2], base3 = [r3, cv3];
    const bare = {}; for (const [m, [rend, cv]] of [['2d', base2], ['3d', base3]]) if (rend) bare[m] = draw(rend, cv, plain);
    for (const id of ids) {
      const cast = sanitizeScript({ cast: [{ id: 'a', name: TEMPLATES[id].name, template: id }], scenes: [{ text: 'x', chars: [{ id: 'a' }] }] }, lib).cast[0];
      tp[id] = {};
      for (const [m, [rend, cv]] of [['2d', base2], ['3d', base3]]) {
        if (!rend) { k++; continue; }
        try { const d = draw(rend, cv, cast); tp[id][m] = diff(d, bare[m]); sx.drawImage(cv, (k % cols) * W, Math.floor(k / cols) * H); if (m === '3d') sigs.add(Array.from(d.filter((_, i) => i % 97 === 0)).join(',')); } catch (e) { errs.push(id + ' ' + m + ': ' + String(e && e.stack || e).slice(0, 200)); }
        k++;
      }
    }
    for (const it of items) {
      ip[it] = {};
      for (const [m, [rend, cv]] of [['2d', base2], ['3d', base3]]) {
        if (!rend) continue;
        try { ip[it][m] = diff(draw(rend, cv, plain, [it]), bare[m]); } catch (e) { errs.push(it + ' ' + m + ': ' + String(e && e.stack || e).slice(0, 200)); }
      }
    }
    return { ids, items, tp, ip, errs, distinct3: sigs.size, has3: !!r3, sheet: sheet.toDataURL('image/png') };
  });
  fs.writeFileSync(path.join(out, 'characters.png'), Buffer.from(res.sheet.split(',')[1], 'base64'));
  note(res.errs.length === 0 && errors.length === 0, 'no exceptions while drawing every pack character and item: ' + [...res.errs, ...errors].slice(0, 4).join(' | '));
  note(res.ids.length >= 60 && res.items.length >= 55, `${res.ids.length} characters, ${res.items.length} items`);
  for (const id of res.ids) for (const m of ['2d', '3d']) { if (m === '3d' && !res.has3) continue; const v = res.tp[id][m]; note(v > 0.012, `${id} (${m}): the look visibly differs from a plain character (${(v * 100).toFixed(1)}%)`); }
  for (const it of res.items) for (const m of ['2d', '3d']) { if (m === '3d' && !res.has3) continue; const v = res.ip[it][m]; note(v > 0.0004, `${it} (${m}): the item shows in the hand (${(v * 100).toFixed(2)}%)`); }
  if (res.has3) note(res.distinct3 >= res.ids.length * 0.97, `${res.distinct3} of ${res.ids.length} characters draw differently in 3D`);
  await b.close();
  console.log(fail ? `\n${fail} of ${n} FAILED` : `\nall ${n} checks passed; sheet in ${out}`);
  process.exit(fail ? 1 : 0);
})();
