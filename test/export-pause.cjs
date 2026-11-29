// Switching to another app while exporting: the recording pauses and carries on when the app is back (no frozen gap in the video).
// Start the app first: PORT=3100 npm run dev:mock      usage: node test/export-pause.cjs [baseUrl]
const { createRequire } = require('module');
const { chromium } = createRequire('/opt/npm-tools/node_modules/')('playwright');
const { spawnSync } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
const base = process.argv[2] || 'http://localhost:3100';
let fail = 0; const note = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const pg = await (await b.newContext({ viewport: { width: 420, height: 900 } })).newPage();
  await pg.addInitScript(() => { window.__blobs = []; const o = URL.createObjectURL; URL.createObjectURL = (x) => { if (x instanceof Blob) window.__blobs.push(x); return o.call(URL, x); }; });
  await pg.goto(base + '/'); await pg.waitForSelector('html[data-ready="1"]', { timeout: 15000 });
  await pg.evaluate(() => { for (const id of ['musicChk', 'sfxChk']) { const c = document.getElementById(id); if (c.checked) c.click(); } });
  await pg.click('#nav button[data-view="preview"]'); await pg.selectOption('#qualitySel', '540');
  const total = await pg.evaluate(() => { const t = document.getElementById('timeTxt') || document.getElementById('timeLbl'); return t ? t.textContent : ''; });
  const width = () => pg.$eval('#expProg', (e) => parseFloat(e.firstElementChild.style.width) || 0);
  const setHidden = (h) => pg.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  const t0 = Date.now();
  await pg.click('#exportBtn');
  await pg.waitForFunction(() => !document.getElementById('expProg').hidden, null, { timeout: 15000 });
  await pg.waitForTimeout(2500);
  const w1 = await width(); note(w1 > 0, 'the export is recording (progress ' + w1.toFixed(1) + '%)');
  await setHidden(true); await pg.waitForTimeout(300); const w2 = await width();
  await pg.waitForTimeout(4000); const w3 = await width();
  note(Math.abs(w3 - w2) < 0.5, `progress stands still while the app is in the background (${w2.toFixed(1)}% -> ${w3.toFixed(1)}%)`);
  await setHidden(false); await pg.waitForTimeout(2500); const w4 = await width();
  note(w4 > w3 + 1, `progress carries on when the app is back (${w3.toFixed(1)}% -> ${w4.toFixed(1)}%)`);
  await pg.waitForFunction(() => !document.getElementById('result').hidden, null, { timeout: 150000 }).then(() => note(true, 'the export still finishes'), () => note(false, 'export did not finish'));
  const elapsed = (Date.now() - t0) / 1000;
  const b64 = await pg.evaluate(async () => { const bl = window.__blobs[window.__blobs.length - 1]; if (!bl) return ''; const buf = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); return btoa(s); });
  const ext = (await pg.getAttribute('#dlBtn', 'download')).split('.').pop(); const f = path.join(os.tmpdir(), 'export-pause.' + ext); fs.writeFileSync(f, Buffer.from(b64, 'base64'));
  const r = spawnSync('ffprobe', ['-v', 'error', '-count_packets', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', f], { encoding: 'utf8' });
  let dur = parseFloat(r.stdout); if (!Number.isFinite(dur)) { const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(spawnSync('ffmpeg', ['-hide_banner', '-i', f], { encoding: 'utf8' }).stderr || ''); dur = m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : NaN; }
  const gap = elapsed - dur;
  console.log(`video length ${Number.isFinite(dur) ? dur.toFixed(1) : '?'}s, wall time ${elapsed.toFixed(1)}s (app was hidden for about 4.3s)`);
  note(Number.isFinite(dur) && gap > 3, `the 4 seconds in the background are not in the video (wall ${elapsed.toFixed(1)}s vs video ${Number.isFinite(dur) ? dur.toFixed(1) : '?'}s)`);
  await b.close();
  console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
