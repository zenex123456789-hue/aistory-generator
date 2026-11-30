// Draws every superpower in the 2D and the 3D look (headless Chrome): the power must visibly change the picture compared with the same
// character without it, nothing may throw, a frame must not depend on what was drawn before, signature powers must resolve, and the
// slowest frame must stay reasonable. Also saves a contact sheet. Start the app first: PORT=3100 npm run dev:mock
// usage: node test/powers-smoke.cjs [baseUrl] [outdir]
const { createRequire } = require('module');
const req = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = req('playwright');
const fs = require('fs'), path = require('path');
const base = process.argv[2] || 'http://localhost:3100';
const out = process.argv[3] || '/tmp/powershots'; fs.mkdirSync(out, { recursive: true });
let fail = 0, n = 0; const note = (ok, msg) => { n++; if (!ok) fail++; if (!ok || process.env.VERBOSE) console.log(ok ? 'PASS' : 'FAIL', msg); };

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await (await b.newContext({ viewport: { width: 800, height: 900 } })).newPage();
  const errors = []; pg.on('pageerror', (e) => errors.push(String(e).slice(0, 300))); pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await pg.goto(base + '/', { waitUntil: 'load' });
  await pg.waitForSelector('html[data-ready="1"]', { timeout: 15000 });

  const res = await pg.evaluate(async () => {
    const lib = await (await fetch('/data/library.json')).json();
    const { POWER_IDS } = await import('/js/powers.js');
    const { sanitizeScript } = await import('/js/ai.js');
    const { Renderer2D } = await import('/js/render2d.js');
    const { Renderer3D } = await import('/js/render3d.js');
    const W = 180, H = 320, DUR = 6, TIMES = [0.7, 1.9, 3.1, 4.4];
    const cv2 = document.createElement('canvas'), cv3 = document.createElement('canvas'); cv2.width = cv3.width = W; cv2.height = cv3.height = H;
    const r2 = new Renderer2D(cv2); let r3 = null; try { r3 = new Renderer3D(cv3); } catch { /* no WebGL */ }
    const px = (cv) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(cv, 0, 0); return x.getImageData(0, 0, W, H).data; };
    const diff = (a, b) => { let k = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) k++; return k / (a.length / 4); };
    const cast = sanitizeScript({ cast: [{ id: 'a', name: 'Hero', skin: '#e8b48a', hair: '#2b1a12', hairStyle: 'short', shirt: '#3d5bd9', pants: '#2b3350' }, { id: 'b', name: 'Sig', template: 'veil-scout' }], scenes: [{ text: 'x', chars: [{ id: 'a' }] }] }, lib).cast;
    const wide = new Set(['flight', 'giant', 'shrink', 'clone', 'earth', 'speed', 'gravity', 'water', 'wind', 'plant']);
    const draw = (rend, cv, power, t, who = 'a', shot = 'medium') => { rend.resize(W, H); rend.render({ setting: 'park', time: 'day', shot, camera: 'static', chars: [{ id: who, pos: 'center', emote: 'idle', ...(power ? { power } : {}) }], props: [], crowd: false }, new Map(cast.map((c) => [c.id, c])), t, DUR, { look: 'auto' }); return px(cv); };
    const modes = [['2d', r2, cv2], ...(r3 ? [['3d', r3, cv3]] : [])], errs = [], dif = {}, ms = {}, same = {};
    const cols = POWER_IDS.length, sheet = document.createElement('canvas'); sheet.width = 15 * W; sheet.height = Math.ceil(POWER_IDS.length / 15) * H * modes.length; const sx = sheet.getContext('2d');
    POWER_IDS.forEach((id, i) => {
      dif[id] = {}; ms[id] = {}; same[id] = {};
      modes.forEach(([m, rend, cv], mi) => {
        try {
          const shot = wide.has(id) ? 'wide' : 'medium'; let best = 0, slow = 0;
          for (const t of TIMES) { const bare = draw(rend, cv, null, t, 'a', shot); const t0 = performance.now(); const d = draw(rend, cv, id, t, 'a', shot); slow = Math.max(slow, performance.now() - t0); best = Math.max(best, diff(d, bare)); }
          dif[id][m] = best; ms[id][m] = slow;
          const a = Array.from(draw(rend, cv, id, 2.2).filter((_, k) => k % 61 === 0)).join(','); draw(rend, cv, 'fire', 0.3); const c2 = Array.from(draw(rend, cv, id, 2.2).filter((_, k) => k % 61 === 0)).join(','); same[id][m] = a === c2;
          draw(rend, cv, id, 1.9, 'a', wide.has(id) ? 'wide' : 'medium'); sx.drawImage(cv, (i % 15) * W, (Math.floor(i / 15) * modes.length + mi) * H);
        } catch (e) { errs.push(id + ' ' + m + ': ' + String(e && e.stack || e).slice(0, 240)); }
      });
    });
    // a character's signature power: "signature" in the scene resolves through the cast member
    const sigDiff = {};
    for (const [m, rend, cv] of modes) { const bare = draw(rend, cv, null, 1.9, 'b'), withSig = draw(rend, cv, 'signature', 1.9, 'b'); sigDiff[m] = diff(withSig, bare); const none = draw(rend, cv, 'signature', 1.9, 'a'), plain = draw(rend, cv, null, 1.9, 'a'); sigDiff[m + '-none'] = diff(none, plain); }
    return { ids: POWER_IDS, dif, ms, same, errs, sigDiff, has3: !!r3, sheet: sheet.toDataURL('image/png') };
  });
  fs.writeFileSync(path.join(out, 'powers.png'), Buffer.from(res.sheet.split(',')[1], 'base64'));
  note(res.errs.length === 0 && errors.length === 0, 'no exceptions while drawing every power: ' + [...res.errs, ...errors].slice(0, 4).join(' | '));
  note(res.ids.length >= 30, `${res.ids.length} powers`);
  for (const id of res.ids) for (const m of ['2d', '3d']) {
    if (m === '3d' && !res.has3) continue;
    note(res.dif[id][m] > 0.004, `${id} (${m}): visibly changes the picture (${(res.dif[id][m] * 100).toFixed(1)}%)`);
    note(res.same[id][m] === true, `${id} (${m}): a frame looks the same however you got there`);
  }
  for (const m of ['2d', '3d']) {
    if (m === '3d' && !res.has3) continue;
    const slow = Object.entries(res.ms).map(([id, o]) => [id, o[m]]).sort((a, b) => b[1] - a[1]);
    console.log(`slowest ${m} powers on this (software-rendered) machine:`, slow.slice(0, 4).map(([id, v]) => `${id} ${v.toFixed(0)}ms`).join(', '));
    note(slow[0][1] < 400, `even the heaviest power draws a ${m} frame quickly (${slow[0][0]} ${slow[0][1].toFixed(0)} ms)`);
    note(res.sigDiff[m] > 0.004, `"signature" gives a pack character their own power (${m}, ${(res.sigDiff[m] * 100).toFixed(1)}%)`);
    note(res.sigDiff[m + '-none'] < 0.001, `"signature" on a character with no signature power changes nothing (${m})`);
  }
  await b.close();
  console.log(fail ? `\n${fail} of ${n} FAILED` : `\nall ${n} power checks passed; sheet in ${out}`);
  process.exit(fail ? 1 : 0);
})();
