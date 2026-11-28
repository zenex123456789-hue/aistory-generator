// End-to-end smoke test in headless Chrome. Start the app first: PORT=3100 npm run dev:mock
// usage: node test/e2e.cjs [baseUrl] [outdir]
const { createRequire } = require('module');
const req = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = req('playwright');
const fs = require('fs'), path = require('path');
const base = process.argv[2] || 'http://localhost:3100';
const out = process.argv[3] || '/tmp/e2e'; fs.mkdirSync(out, { recursive: true });
const log = []; const bad = [];
const note = (ok, msg) => { (ok ? log : bad).push(msg); console.log(ok ? 'PASS' : 'FAIL', msg); };

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'light' });
  const pg = await ctx.newPage();
  // keep export blobs reachable (CSP blocks fetch(blob:) from page code, which is correct for the app)
  await pg.addInitScript(() => { const o = URL.createObjectURL.bind(URL); window.__blobs = []; URL.createObjectURL = (b) => { window.__blobs.push(b); return o(b); }; });
  const errors = [];
  pg.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
  pg.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 400)));
  pg.on('requestfailed', (r) => errors.push('reqfail: ' + r.url()));

  await pg.goto(base, { waitUntil: 'load' });
  await pg.waitForSelector('html[data-ready="1"]', { timeout: 15000 });
  await pg.waitForFunction(() => document.getElementById('aiStatus')?.textContent.includes('AI ready'), null, { timeout: 15000 }).then(() => note(true, 'AI status pill shows ready'), () => note(false, 'AI status pill not ready'));
  await pg.waitForTimeout(1500);
  await pg.screenshot({ path: path.join(out, '01-create-light.png') });

  // thumbnails
  const thumbs = await pg.$$eval('#styleGrid canvas', (cs) => cs.map((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 40) s += d[i] + d[i + 1] + d[i + 2]; return s > 0; }));
  note(thumbs.length === 8 && thumbs.every(Boolean), `8 style thumbnails drawn (${thumbs.filter(Boolean).length}/8)`);

  // theme
  const t0 = await pg.getAttribute('html', 'data-theme');
  await pg.click('#themeBtn');
  const t1 = await pg.getAttribute('html', 'data-theme');
  note(t0 === 'light' && t1 === 'dark', `theme toggle ${t0} -> ${t1}`);
  await pg.screenshot({ path: path.join(out, '02-create-dark.png') });
  await pg.reload({ waitUntil: 'load' });
  await pg.waitForSelector('html[data-ready="1"]', { timeout: 15000 });
  note((await pg.getAttribute('html', 'data-theme')) === 'dark', 'dark theme persists after reload');

  // generate story
  await pg.fill('#idea', 'A tiny kid joins the school basketball team and nobody believes in him');
  await pg.click('#generateBtn');
  await pg.waitForFunction(() => document.getElementById('layout').dataset.view === 'preview', null, { timeout: 20000 }).then(() => note(true, 'generate -> switched to preview'), () => note(false, 'generate did not reach preview'));
  await pg.waitForTimeout(800);
  await pg.screenshot({ path: path.join(out, '03-preview-dark.png') });
  const title = await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1') || 'null')?.title);
  note(!!title, 'project saved to localStorage: ' + title);

  // scenes tab
  await pg.click('#nav button[data-view="scenes"]');
  const nScenes = await pg.$$eval('#sceneList .scene', (e) => e.length);
  note(nScenes >= 6, `scenes rendered (${nScenes})`);
  await pg.screenshot({ path: path.join(out, '04-scenes.png') });
  // AI-designed characters and backgrounds
  {
    const MOCKB = 'http://localhost:4010';
    const proj0 = await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1')));
    note(proj0.scenes.filter((s) => s.scenery).length >= 3 && proj0.scenes[0].scenery.name === 'Sunny gym yard' && proj0.scenes[0].scenery.objects.length >= 4, 'AI backgrounds ("places") arrive on the scenes that use them');
    note(!!proj0.cast[0].design && Math.abs(proj0.cast[0].design.height - 0.72) < 0.01 && proj0.cast[0].design.parts.length === 1 && proj0.cast[2].design.outfit === 'suit', 'AI character designs arrive (height, outfit, extra parts)');
    const lp = await (await fetch(MOCKB + '/__last_prompt')).json();
    note(/ART DIRECTION/.test(lp.prompt) && !/\$\{LIB_/.test(lp.prompt) && /castle/.test(lp.prompt) && /armor/.test(lp.prompt), 'story prompt carries the art-direction guide with the full vocabulary');
    note(await pg.isVisible('#sceneList .scene:nth-child(1) [data-act="clearscenery"]'), 'scene card shows the AI background with a switch back to presets');
    await pg.click('#sceneList .scene:nth-child(3) [data-act="clearscenery"]');
    await pg.waitForTimeout(1100);
    note(await pg.evaluate(() => !JSON.parse(localStorage.getItem('ass.project.v1')).scenes[2].scenery), '"Use preset place" removes the AI background');
    await pg.evaluate(() => { const el = document.querySelector('#castList .cast-item:nth-child(1) input[data-df="height"]'); el.value = 130; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await pg.waitForTimeout(1100);
    note(await pg.evaluate(() => Math.abs(JSON.parse(localStorage.getItem('ass.project.v1')).cast[0].design.height - 1.3) < 0.001), 'height slider edits the character design');
    await pg.click('#castList .cast-item:nth-child(1) [data-act="clearparts"]');
    await pg.waitForTimeout(1100);
    note(await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1')).cast[0].design.parts.length === 0), '"Remove extras" clears the AI parts');
    await pg.screenshot({ path: path.join(out, '04b-design-editor.png') });
  }
  await pg.fill('#sceneList .scene:nth-child(2) textarea', 'Edited narration test line for the second scene.');
  await pg.waitForTimeout(1100);
  note(await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1')).scenes[1].text.startsWith('Edited narration')), 'scene text edit saved');
  await pg.selectOption('#sceneList .scene:nth-child(2) select[data-f="setting"]', 'cafe');
  await pg.click('#sceneList .scene:nth-child(2) [data-act="twin"]');
  await pg.waitForTimeout(500);
  note(await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1')).scenes[1].shadowTwin === true), 'shadowTwin toggle saved');
  await pg.click('#sceneList .scene:nth-child(3) [data-act="dup"]');
  note((await pg.$$eval('#sceneList .scene', (e) => e.length)) === nScenes + 1, 'duplicate scene');
  await pg.click('#sceneList .scene:nth-child(4) [data-act="del"]');
  note((await pg.$$eval('#sceneList .scene', (e) => e.length)) === nScenes, 'delete scene');

  // styles: every one must render a non-blank frame
  await pg.click('#nav button[data-view="preview"]');
  await pg.click('#nav button[data-view="create"]');
  for (const id of ['3d-day', '3d-sunset', '3d-night', '3d-auto', '2d-day', '2d-sunset', '2d-night', '2d-auto']) {
    await pg.click(`#styleGrid [data-id="${id}"]`);
    await pg.waitForTimeout(250);
    const ok = await pg.evaluate(() => { const c = document.getElementById('screen'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const seen = new Set(); for (let i = 0; i < d.length; i += 4000) seen.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); return seen.size; });
    note(ok > 6, `style ${id} renders (${ok} colour buckets)`);
  }
  await pg.click('#styleGrid [data-id="3d-sunset"]');
  await pg.click('#nav button[data-view="preview"]');
  await pg.evaluate(() => document.getElementById('scrub').scrollIntoView());
  await pg.waitForTimeout(300);
  await pg.screenshot({ path: path.join(out, '05-3d-sunset.png') });
  await pg.click('#nav button[data-view="create"]');
  await pg.click('#styleGrid [data-id="2d-day"]');
  await pg.click('#nav button[data-view="preview"]');
  await pg.waitForTimeout(300);
  await pg.screenshot({ path: path.join(out, '06-2d.png') });

  // playback
  await pg.click('#voiceMode', { trial: true }).catch(() => {});
  await pg.click('#nav button[data-view="create"]');
  await pg.selectOption('#voiceMode', 'ai');
  await pg.click('#nav button[data-view="preview"]');
  await pg.click('#playBtn');
  await pg.waitForTimeout(2500);
  const playing = await pg.evaluate(() => document.getElementById('playBtn').textContent.trim());
  const tl = await pg.textContent('#timeLabel');
  note(playing === '⏸' && !tl.startsWith('0:00 / 0:00'), `playing (${playing}, ${tl})`);
  await pg.screenshot({ path: path.join(out, '07-playing.png') });
  await pg.click('#playBtn');

  // ElevenLabs voice: offered, picker works, narration is fetched with the chosen voice
  const MOCK = 'http://localhost:4010';
  const stats = async () => (await fetch(MOCK + '/__eleven_stats')).json();
  await pg.click('#nav button[data-view="create"]');
  note(await pg.evaluate(() => !document.querySelector('#voiceMode [value="eleven"]').disabled), 'ElevenLabs option is offered when the server has a key');
  await pg.selectOption('#voiceMode', 'eleven');
  note(await pg.isVisible('#elevenVoiceWrap') && !(await pg.isVisible('#voiceIdWrap')), 'ElevenLabs picker replaces the Gemini picker');
  await pg.selectOption('#elevenVoice', 'JBFqnCBsd6RMkjVDRZzb');
  await pg.click('#nav button[data-view="preview"]');
  await pg.click('#playBtn');
  await pg.waitForFunction(() => document.getElementById('playBtn').textContent.trim() === '⏸', null, { timeout: 20000 }).catch(() => {});
  await pg.waitForTimeout(1500);
  const es = await stats();
  note(es.calls >= 1 && es.last && es.last.voice === 'JBFqnCBsd6RMkjVDRZzb' && es.last.query === 'output_format=pcm_24000', `ElevenLabs narration fetched with chosen voice (${es.calls} calls)`);
  await pg.click('#playBtn');

  // export with ONLY the narration audible (music + sfx off) and check the file really has voice in it
  await pg.click('#nav button[data-view="create"]');
  await pg.evaluate(() => { for (const id of ['musicChk', 'sfxChk']) { const c = document.getElementById(id); if (c.checked) c.click(); } });
  await pg.click('#nav button[data-view="preview"]');

  // export (short story for speed)
  const mime = await pg.evaluate(() => ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].map((m) => m + '=' + (window.MediaRecorder && MediaRecorder.isTypeSupported(m))).join(' | '));
  console.log('MediaRecorder support:', mime);
  await pg.selectOption('#qualitySel', '540');
  await pg.click('#exportBtn');
  const t = Date.now();
  await pg.waitForFunction(() => !document.getElementById('result').hidden, null, { timeout: 150000 }).then(() => note(true, `export finished in ${((Date.now() - t) / 1000).toFixed(1)}s`), () => note(false, 'export did not finish'));
  const b64 = await pg.evaluate(async () => { const bl = window.__blobs[window.__blobs.length - 1]; if (!bl) return ''; const buf = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); return btoa(s); });
  if (b64) { const ext = (await pg.getAttribute('#dlBtn', 'download')).split('.').pop(); fs.writeFileSync(path.join(out, 'export.' + ext), Buffer.from(b64, 'base64')); }
  await pg.waitForTimeout(1500);
  {
    const { spawnSync } = require('child_process'); const f = fs.readdirSync(out).find((n) => n.startsWith('export.'));
    const r = spawnSync('ffmpeg', ['-hide_banner', '-i', path.join(out, f), '-af', 'volumedetect', '-vn', '-f', 'null', '-'], { encoding: 'utf8' });
    const m = /mean_volume: (-?[\d.]+) dB/.exec(r.stderr || '');
    note(!!m && Number(m[1]) > -50, `exported video has audible narration (mean volume ${m ? m[1] : 'n/a'} dB, music+sfx off)`);
  }
  const res = await pg.evaluate(async () => {
    const v = document.getElementById('resultVideo'); const a = document.getElementById('dlBtn');
    if (!a.href) return null;
    const blob = window.__blobs[window.__blobs.length - 1];
    return { size: blob.size, type: blob.type, name: a.download, vw: v.videoWidth, vh: v.videoHeight, dur: v.duration };
  });
  console.log('export result:', JSON.stringify(res));
  note(!!res && res.size > 20000, 'exported file has content: ' + (res && res.size) + ' bytes ' + (res && res.name));
  await pg.screenshot({ path: path.join(out, '08-export.png') });

  // settings dialog
  await pg.click('#settingsBtn');
  await pg.waitForTimeout(300);
  await pg.screenshot({ path: path.join(out, '09-settings.png') });
  note(await pg.evaluate(() => document.getElementById('settingsDlg').open), 'settings dialog opens');
  await pg.click('#closeSettings');

  // ElevenLabs failure -> falls back to the Gemini voice instead of breaking
  await fetch(MOCK + '/__eleven_fail?code=500');
  await pg.click('#nav button[data-view="create"]');
  await pg.selectOption('#elevenVoice', 'pNInz6obpgDQGcFmaJgB'); // a voice nothing has cached yet
  await pg.click('#nav button[data-view="preview"]');
  await pg.click('#playBtn');
  await pg.waitForFunction(() => document.getElementById('voiceMode').value === 'ai', null, { timeout: 20000 }).then(() => note(true, 'ElevenLabs failure falls back to the Gemini voice'), () => note(false, 'no fallback after ElevenLabs failure'));
  await pg.waitForTimeout(800);
  note((await pg.textContent('#playBtn')).trim() === '⏸', 'playback still starts after the fallback');
  await pg.click('#playBtn');
  await fetch(MOCK + '/__eleven_fail?code=0');

  // PWA
  const sw = await pg.evaluate(async () => { try { const r = await navigator.serviceWorker.ready; return !!r.active; } catch { return false; } });
  note(sw, 'service worker active');
  const man = await pg.evaluate(async () => { const r = await fetch('/manifest.webmanifest'); const j = await r.json(); const ok = await Promise.all(j.icons.map((i) => fetch(i.src).then((x) => x.ok))); return ok.every(Boolean); });
  note(man, 'manifest icons all load');

  // desktop layout
  await pg.setViewportSize({ width: 1366, height: 800 });
  await pg.waitForTimeout(400);
  await pg.screenshot({ path: path.join(out, '10-desktop.png') });

  const ign = (e) => /favicon|reqfail: blob:|502 \(Bad Gateway\)/.test(e); /* 502s are the deliberate ElevenLabs-failure test */ void 0; // aborted blob media range requests are normal
  const real = errors.filter((e) => !ign(e));
  note(real.length === 0, 'no console/page errors' + (real.length ? ': ' + real.join(' || ') : ''));
  await b.close();
  console.log(`\n${log.length} passed, ${bad.length} failed`);
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error('E2E crashed', e); process.exit(2); });
