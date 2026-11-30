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
    note(/STORY PACKS/.test(lp.prompt) && /ember-veil/.test(lp.prompt) && /"template"/.test(lp.prompt), 'story prompt lists the story packs and the "template" field');
    {
      const picked = await pg.evaluate(() => { const sel = document.querySelector('#castList .cast-item:nth-child(1) select[data-cfpack]'); if (!sel) return 0; sel.value = 'veil-scout'; sel.dispatchEvent(new Event('change', { bubbles: true })); return sel.options.length; });
      await pg.waitForTimeout(1100);
      const c0 = await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1')).cast[0]);
      note(picked > 60 && c0.shirt === '#2c3038' && c0.design && c0.design.parts.length >= 4, 'the Pack character picker gives a character a ready-made look (' + picked + ' options)');
      // superpowers: the pack character brings a signature power, both pickers exist and write to the project, and the AI is taught the list
      note(c0.power === 'fire', 'the Pack character picker also gives the character their signature superpower');
      note(/SUPERPOWERS/.test(lp.prompt) && /flame-surge/.test(lp.prompt) && /"power": "none"/.test(lp.prompt) && /\[power: fire\]/.test(lp.prompt), 'story prompt teaches the superpowers, their screen effects and the pack characters\' powers');
      const setSel = (sel, val) => pg.evaluate(([q, v]) => { const el = document.querySelector(q); if (!el) return -1; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return el.options.length; }, [sel, val]);
      const proj0 = () => pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1')));
      const nOpts = await setSel('#castList .cast-item:nth-child(1) select[data-cf2="power"]', 'ice'); await pg.waitForTimeout(1100);
      note(nOpts >= 31 && (await proj0()).cast[0].power === 'ice', 'the cast "Signature superpower" picker lists every power and saves the choice (' + nOpts + ' options)');
      await setSel('#castList .cast-item:nth-child(1) select[data-cf2="power"]', 'none'); await pg.waitForTimeout(1100);
      note(!('power' in (await proj0()).cast[0]), 'choosing "none" removes the signature power');
      await setSel('#castList .cast-item:nth-child(1) select[data-cf2="power"]', 'metal'); await pg.waitForTimeout(1100);
      const sOpts = await setSel('#sceneList .scene:nth-child(1) select[data-cf="power"]', 'lightning'); await pg.waitForTimeout(1100);
      note(sOpts >= 32 && (await proj0()).scenes[0].chars[0].power === 'lightning', 'a scene character can be given a superpower from the scene card (' + sOpts + ' options incl. none and signature)');
      await setSel('#sceneList .scene:nth-child(1) select[data-cf="power"]', 'signature'); await pg.waitForTimeout(1100);
      note((await proj0()).scenes[0].chars[0].power === 'signature', '"their signature power" can be chosen for a scene');
      await setSel('#sceneList .scene:nth-child(1) select[data-cf="power"]', 'none'); await pg.waitForTimeout(1100);
      note(!('power' in (await proj0()).scenes[0].chars[0]), 'choosing "none" on a scene character removes the power');
    }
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

  // ElevenLabs / Gemini voice failures explain themselves
  {
    const tts = (text, provider = 'eleven') => pg.evaluate(async ([t, pr]) => { const r = await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: t, provider: pr, voice: 'TX3LPaxmHKxFdv7VOQHJ' }) }); return { status: r.status, ...(await r.json()) }; }, [text, provider]);
    const cases = [
      ['401&status=detected_unusual_activity', /paid ElevenLabs plan/, 'free plan blocked from a server'],
      ['401&status=invalid_api_key', /rejected the server.s key/, 'wrong ElevenLabs key'],
      ['401&status=quota_exceeded', /credits for this month are used up/, 'ElevenLabs credits used up'],
      ['402&status=paid_plan_required', /needs a paid ElevenLabs plan/, 'voice needs a paid plan'],
      ['404&status=voice_not_found', /not available on this ElevenLabs account/, 'voice missing'],
    ];
    for (const [q, re, label] of cases) {
      await fetch(MOCK + '/__eleven_fail?code=' + q);
      const r = await tts('Reason test ' + label);
      note(r.status === 502 && re.test(r.error), `ElevenLabs "${label}" is explained: ${(r.error || '').slice(0, 60)}…`);
    }
    await fetch(MOCK + '/__eleven_fail?code=0');
    await fetch(MOCK + '/__fail?code=429');
    const g = await tts('Gemini reason test', 'gemini');
    note(g.status === 502 && /rate-limited/.test(g.error), 'Gemini voice rate limit is explained: ' + (g.error || '').slice(0, 60) + '…');
    await fetch(MOCK + '/__fail?code=0');
    const okAgain = await tts('Works again after the failures');
    note(okAgain.status === 200 && okAgain.pcm, 'voices work again once the problem is gone');
  }

  // Settings -> Test the voices tells you which voice works and why one doesn't
  {
    await pg.click('#settingsBtn');
    await pg.click('#voiceTestBtn');
    await pg.waitForFunction(() => /works/.test(document.getElementById('voiceTestOut').textContent) && !document.getElementById('voiceTestBtn').disabled, null, { timeout: 20000 });
    const ok1 = await pg.textContent('#voiceTestOut');
    note(/✅ ElevenLabs voice works/.test(ok1) && /✅ Gemini voice works/.test(ok1), 'Test the voices: both voices report OK');
    await fetch(MOCK + '/__eleven_fail?code=401&status=detected_unusual_activity');
    await pg.click('#voiceTestBtn');
    await pg.waitForFunction(() => /❌/.test(document.getElementById('voiceTestOut').textContent) && !document.getElementById('voiceTestBtn').disabled, null, { timeout: 20000 });
    const bad = await pg.textContent('#voiceTestOut');
    note(/❌ ElevenLabs voice: ElevenLabs blocks free accounts/.test(bad) && /✅ Gemini voice works/.test(bad), 'Test the voices: shows exactly what is wrong with ElevenLabs while Gemini still works');
    await fetch(MOCK + '/__eleven_fail?code=0');
    await pg.click('#closeSettings');
  }

  // A rate-limited Gemini voice is waited out and retried, not dropped
  {
    await pg.click('#nav button[data-view="create"]');
    await pg.selectOption('#voiceMode', 'ai');
    // a Gemini voice no earlier step used, so nothing is cached and the scenes really hit the (rate-limited) upstream
    await pg.evaluate(() => { const sel = document.getElementById('voiceId'); sel.value = sel.options[sel.options.length - 1].value; sel.dispatchEvent(new Event('change')); });
    await pg.click('#nav button[data-view="preview"]');
    await fetch(MOCK + '/__tts_rate?n=2&delay=1');
    await pg.click('#playBtn');
    const sawWait = await pg.waitForFunction(() => /rate-limited\. Waiting/.test(document.getElementById('stageMsg').textContent), null, { timeout: 15000 }).then(() => true, () => false);
    note(sawWait, 'a rate-limited Gemini voice shows "Waiting Ns…" instead of failing');
    await pg.waitForFunction(() => document.getElementById('playBtn').textContent.trim() === '⏸', null, { timeout: 60000 }).then(() => note(true, 'after waiting, the Gemini voice is ready and playback starts'), () => note(false, 'playback never started after the rate limit'));
    note(await pg.evaluate(() => document.getElementById('voiceMode').value === 'ai'), 'the voice stays on Gemini (no drop to the device voice)');
    const calls = (await (await fetch(MOCK + '/__tts_calls')).json()).calls;
    note(calls >= 3, `the app retried the rate-limited scenes (${calls} voice requests)`);
    await pg.click('#playBtn');
    await fetch(MOCK + '/__tts_rate?n=0&delay=1');
  }

  // Tapping play (or export) again while the narration is still being made must not start a second run
  // (a friend's recording showed 0/23 and 1/24 flickering as two runs fought over the rate limit)
  {
    await pg.evaluate(() => { const sel = document.getElementById('voiceId'); sel.value = sel.options[sel.options.length - 2].value; sel.dispatchEvent(new Event('change')); });
    await fetch(MOCK + '/__tts_rate?n=1&delay=3');                        // the first request is rate-limited, so the run lasts a few seconds
    await pg.click('#playBtn');
    await pg.waitForFunction(() => /Preparing the narration/.test(document.getElementById('stageMsg').textContent), null, { timeout: 10000 });
    await pg.click('#playBtn'); await pg.click('#playBtn');
    await pg.click('#exportBtn', { force: true }).catch(() => {});
    const toastTxt = await pg.evaluate(() => document.getElementById('toast') ? document.getElementById('toast').textContent : document.body.textContent);
    note(/Still preparing the narration/.test(toastTxt), 'tapping play/export again while the narration is made says "still preparing" instead of starting another run');
    const totals = new Set(); const t0 = Date.now();
    while (Date.now() - t0 < 2500) { const m = await pg.evaluate(() => (/(\d+)\/(\d+)/.exec(document.getElementById('stageMsg').textContent) || [])[2] || ''); if (m) totals.add(m); await pg.waitForTimeout(100); }
    note(totals.size === 1, `the narration counter shows one steady total, not two runs flickering (${[...totals].join(' / ') || 'none'})`);
    await pg.waitForFunction(() => document.getElementById('playBtn').textContent.trim() === '⏸', null, { timeout: 90000 }).then(() => note(true, 'playback starts once, after the single narration run'), () => note(false, 'playback did not start after the narration run'));
    const total = Number([...totals][0]);
    const n = (await (await fetch(MOCK + '/__tts_calls')).json()).calls;
    note(total > 0 && n <= total + 1, `every scene was asked for once (${n} voice requests for ${total} scenes, one of them rate-limited)`);
    await pg.click('#playBtn');
    await fetch(MOCK + '/__tts_rate?n=0&delay=1');
  }

  // The AI is not boxed in: the message is the whole brief, long briefs are accepted, narrator is a default
  {
    const pr = await (await fetch(MOCK + '/__last_prompt')).json();
    note(/CREATIVE FREEDOM/.test(pr.prompt) && /whole brief/.test(pr.prompt) && /never ask questions back/.test(pr.prompt), 'the AI is told the message is the whole brief and not to water it down or ask questions back');
    note(/That is only the default/.test(pr.prompt) && /pirate/.test(pr.prompt) && /between 3 and 24 scenes/.test(pr.prompt) && /1 to 6 characters/.test(pr.prompt), 'narrator style, line length, up to 24 scenes and 6 characters are all open to the user');
    const long = 'Make a spooky nature documentary narrated by a dramatic pirate. ' + 'The pirate keeps getting distracted by snacks. '.repeat(70) + 'END-OF-BRIEF-MARKER';
    note(long.length > 3000, `test brief is long (${long.length} chars)`);
    const r = await pg.evaluate(async (idea) => { const x = await fetch('/api/script', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idea, length: 'short', mode: '3d' }) }); return { status: x.status }; }, long);
    const got = await (await fetch(MOCK + '/__last_prompt')).json();
    note(r.status === 200 && /END-OF-BRIEF-MARKER/.test(got.user), 'a 3,000+ character brief reaches the AI in full (was cut at 1,200 before)');
    note(await pg.evaluate(() => document.getElementById('idea').maxLength >= 4000 && document.getElementById('chatInput').maxLength >= 1500), 'the idea box and the change box accept long messages');
  }

  // Space & cosmic effects: black hole, planet, nebula, open space, vortex/fade fx, readout HUD, cinematic subtitles
  {
    await pg.click('#nav button[data-view="create"]');
    await pg.fill('#idea', 'What if Earth fell into a black hole?');
    await pg.click('#generateBtn');
    await pg.waitForFunction(() => document.querySelector('#layout').dataset.view === 'preview' && /black hole/i.test(document.getElementById('titleInput').value), null, { timeout: 30000 }).then(() => note(true, 'a black-hole explainer generates'), () => note(false, 'black-hole explainer did not generate'));
    await pg.waitForTimeout(500);
    const pr = await (await fetch(MOCK + '/__last_prompt')).json();
    note(/SPACE AND COSMIC LOOKS/.test(pr.prompt) && /blackhole/.test(pr.prompt) && /vortex/.test(pr.prompt) && /"kind": "none"/.test(pr.prompt) && /readout/.test(pr.prompt), 'the AI is taught black holes, planets, open space, fx and the documentary readout');
    const proj = await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1')));
    const sc1 = proj.scenes[0].scenery, types = sc1 ? sc1.objects.map((o) => o.type) : [];
    note(sc1 && sc1.ground.kind === 'none' && types.includes('blackhole') && types.includes('planet') && types.includes('nebula'), 'open-space scenery keeps its black hole, planet and nebula: ' + types.join(','));
    note(JSON.stringify(proj.scenes[3].fx) === '["vortex"]' && JSON.stringify(proj.scenes[4].fx) === '["fade"]' && !proj.scenes[0].fx, 'scene effects survive (vortex, fade) and "none" is not stored');
    note(proj.captions === 'cinema' && proj.scenes[0].hud && proj.scenes[0].hud.style === 'readout' && /ARRIVAL/.test(proj.scenes[0].hud.sub), 'cinematic subtitles and the readout HUD (label, value, sub-line) survive');
    // draw real frames in both styles and look at the pixels
    const px = (v) => pg.evaluate(async (v) => {
      const sc = document.getElementById('scrub'); sc.value = v; sc.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 500));
      const cv = document.getElementById('screen'), c = cv.getContext('2d'), W = cv.width, H = cv.height, d = c.getImageData(0, 0, W, H).data;
      let hot = 0, dark = 0, tot = 0, readout = 0;
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2]; tot++; if (y < H * 0.6 && r > 215 && g > 170 && b > 110) hot++; if (r + g + b < 60) dark++; if (y > H * 0.33 && y < H * 0.5 && x < W * 0.5 && r > 225 && g > 225 && b > 225) readout++; }
      return { hot, dark: dark / tot, readout };
    }, v);
    for (const mode of ['3d', '2d']) {
      await pg.click('#nav button[data-view="create"]'); await pg.waitForTimeout(150);
      await pg.evaluate((mode) => { const bs = [...document.querySelectorAll('#styleGrid button')]; const b = bs.find((x) => (mode === '3d' ? /3D/i.test(x.textContent) : !/3D/i.test(x.textContent))); b && b.click(); }, mode);
      await pg.click('#nav button[data-view="preview"]'); await pg.waitForTimeout(400);
      const a = await px(30), v = await px(690), f = await px(990);
      note(a.hot > 150, `${mode}: the black hole's glowing ring is drawn (${a.hot} hot pixels)`);
      note(a.readout > 40, `${mode}: the documentary readout text is drawn (${a.readout} white pixels)`);
      note(v.hot > 150 && v.dark < 0.6, `${mode}: the vortex scene shows light streaks around a dark centre (${v.hot} hot, ${(v.dark * 100).toFixed(0)}% dark)`);
      note(f.dark > 0.85 && f.dark > v.dark + 0.3, `${mode}: the last scene fades to black, leaving only the final subtitle (${(f.dark * 100).toFixed(0)}% dark)`);
    }
    await pg.evaluate(() => { const sc = document.getElementById('scrub'); sc.value = 0; sc.dispatchEvent(new Event('input', { bubbles: true })); });
  }


  // Leaving the app while a video is being made: the server keeps working, the page asks again when it is back
  {
    await pg.click('#nav button[data-view="create"]');
    await fetch(MOCK + '/__slow?ms=5000');
    await pg.fill('#idea', 'A baker who finds a map inside a loaf of bread');
    await pg.click('#generateBtn');
    await pg.waitForFunction(() => !!localStorage.getItem('ass.job.v1'), null, { timeout: 8000 }).then(() => note(true, 'a started video is saved as a background job (so it survives the page going away)'), () => note(false, 'job was not saved'));
    const job = await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.job.v1') || '{}'));
    note(/^[0-9a-f]{28}$/.test(job.id || '') && job.kind === 'script' && job.idea === 'A baker who finds a map inside a loaf of bread', 'the saved job has an id, a kind and the idea');
    const early = await (await fetch('http://localhost:3100/api/job/' + job.id)).json();
    note(early.status === 'running' || early.status === 'done', 'asking the server about the job answers while it is working (' + early.status + ')');
    const goneBody = await (await fetch('http://localhost:3100/api/job/' + 'f'.repeat(28))).json();
    note(goneBody.status === 'gone' && goneBody.code === 'job_gone', 'an unknown job says it is gone (e.g. after a server restart)');
    await pg.reload(); await pg.waitForSelector('html[data-ready="1"]', { timeout: 15000 });   // the phone threw the page away
    note((await pg.$eval('#idea', (e) => e.value)) === 'A baker who finds a map inside a loaf of bread', 'what was typed is still in the box after the page came back');
    await pg.waitForFunction(() => !localStorage.getItem('ass.job.v1') && document.querySelector('#layout').dataset.view === 'preview', null, { timeout: 30000 }).then(() => note(true, 'after the page came back, the finished video was picked up and shown'), () => note(false, 'resume did not finish'));
    await pg.waitForTimeout(800);
    const rp = await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1')));
    note(rp && rp.idea === 'A baker who finds a map inside a loaf of bread' && rp.scenes.length >= 2 && !rp.sample, 'the resumed video is the saved project');
    note((await pg.$eval('#generateBtn', (b) => b.disabled)) === false, 'the make button works again');
    note(await pg.evaluate(() => !localStorage.getItem('ass.draft.v1')), 'the draft is cleared once the video exists');
    // an unfinished idea is kept too
    await pg.click('#nav button[data-view="create"]'); await pg.fill('#idea', 'A half written idea about a dragon'); await pg.waitForTimeout(150);
    await pg.reload(); await pg.waitForSelector('html[data-ready="1"]', { timeout: 15000 });
    note((await pg.$eval('#idea', (e) => e.value)) === 'A half written idea about a dragon', 'a half-written idea survives the page being thrown away');
    // a job the server lost (restart) ends with a clear message instead of waiting forever
    await pg.evaluate(() => localStorage.setItem('ass.job.v1', JSON.stringify({ id: 'f'.repeat(28), kind: 'script', startedAt: Date.now(), idea: 'x', typed: 'x', nRefs: 0 })));
    await pg.reload(); await pg.waitForSelector('html[data-ready="1"]', { timeout: 15000 });
    await pg.waitForFunction(() => !document.getElementById('genError').hidden, null, { timeout: 15000 }).then(() => note(true, 'a job the server lost shows a clear message and a retry button'), () => note(false, 'lost job showed no message'));
    note(await pg.evaluate(() => !localStorage.getItem('ass.job.v1')), 'the lost job is forgotten');
    await fetch(MOCK + '/__slow?ms=0');
  }

  // Visual effects library: ready-made presets, effects the AI invents (with junk mixed in), a speed ramp, the editor chips
  {
    await pg.click('#nav button[data-view="create"]');
    await pg.fill('#idea', 'A guy who can bend reality and run faster and faster');
    await pg.click('#generateBtn');
    await pg.waitForFunction(() => document.querySelector('#layout').dataset.view === 'preview' && /Reality Bender/i.test(document.getElementById('titleInput').value), null, { timeout: 30000 }).then(() => note(true, 'a reality-bending story generates'), () => note(false, 'reality story did not generate'));
    await pg.waitForTimeout(500);
    const pr = await (await fetch(MOCK + '/__last_prompt')).json();
    note(/VISUAL EFFECTS/.test(pr.prompt) && /INVENT YOUR OWN/.test(pr.prompt) && /reality-break/.test(pr.prompt) && /time-freeze/.test(pr.prompt) && /"type": "cracks"/.test(pr.prompt) && /cracks \(drawn on top\)/.test(pr.prompt) && /"effects": \{\}/.test(pr.prompt), 'the AI is taught the effects library and how to invent its own (blocks + presets are listed from the shared file)');
    note(/flame-surge/.test(pr.prompt) && /flames \(drawn on top\)/.test(pr.prompt) && /posterize/.test(pr.prompt) && /hexshield/.test(pr.prompt) && /thermal-vision/.test(pr.prompt), 'the AI is taught the newest building blocks (flames, hexshield, posterize...) and presets');
    note(/SPEED AND MOTION/.test(pr.prompt) && /"pace": \[1, 3\]/.test(pr.prompt) && /"pace": null/.test(pr.prompt), 'the AI is taught the speed ramp ("pace") for running faster and faster');
    const proj = await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1')));
    const [s0, s1, s2, s3] = proj.scenes;
    note(JSON.stringify(s0.fx) === '["reality-break"]' && s0.sfx === 'impact', 'a ready-made effect is kept, and it brings its own sound when the AI picked none (impact)');
    note(Array.isArray(s1.fx) && s1.fx.length === 2, 'the unknown effect name was dropped, the rest kept: ' + JSON.stringify(s1.fx).slice(0, 120));
    const inv = s1.fx[0];
    note(inv.name === 'tear in space' && inv.layers.length === 2 && inv.layers[0].type === 'rings' && inv.layers[1].type === 'wave' && inv.layers[1].amp === 1 && inv.layers[1].ramp === 'up', 'an effect the AI invented keeps its valid layers, drops the bogus one and clamps wild numbers (amp 50 -> 1)');
    note(s1.fx[1].preset === 'aura' && s1.fx[1].color === '#ff0000' && s1.fx[1].i === 2 && !('evil' in s1.fx[1]), 'a ready-made effect can be recoloured and strengthened, unknown settings ignored');
    note(proj.effects && Object.keys(proj.effects).join() === 'void-pulse' && proj.effects['void-pulse'].layers.length === 2 && proj.effects['void-pulse'].desc === 'a dark pulse', 'the script\'s own effect is saved once under a clean name; junk effects vanish');
    note(JSON.stringify(s2.fx) === '["void-pulse","speedlines"]', 'a scene can use the script\'s own effect by name next to a preset');
    note(JSON.stringify(s1.pace) === '[1,3]' && !s0.pace && !s3.pace && !s3.fx, 'the speed ramp is kept ([1,3]); "no change" values and "none" are not stored');

    // pixels: the effects really are drawn, in both looks, and the editor chips remove them
    const sig = (frac) => pg.evaluate(async (frac) => {
      const sc = document.getElementById('scrub'); sc.value = Math.round(frac * Number(sc.max)); sc.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 450));
      const cv = document.getElementById('screen'), c = cv.getContext('2d'), W = cv.width, H = cv.height, d = c.getImageData(0, 0, W, H).data, out = [];
      for (let y = 8; y < H; y += 24) for (let x = 8; x < W; x += 24) { const i = (y * W + x) * 4; out.push(d[i], d[i + 1], d[i + 2]); }
      return out;
    }, frac);
    const dist = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
    const sweep = async (fracs) => { const o = []; for (const f of fracs) o.push(await sig(f)); return o; };
    const maxDist = (A, B) => Math.max(...A.map((a, i) => dist(a, B[i])));
    const F1 = [0.03, 0.07, 0.11, 0.15, 0.19], F3 = [0.52, 0.57, 0.62, 0.67, 0.72];   // somewhere inside scene 1 / scene 3 (the scenes are about a quarter each)
    for (const mode of ['3d', '2d']) {
      await pg.click('#nav button[data-view="create"]'); await pg.waitForTimeout(150);
      await pg.evaluate((mode) => { const bs = [...document.querySelectorAll('#styleGrid button')]; const b = bs.find((x) => (mode === '3d' ? /3D/i.test(x.textContent) : !/3D/i.test(x.textContent))); b && b.click(); }, mode);
      await pg.click('#nav button[data-view="preview"]'); await pg.waitForTimeout(400);
      const withFx = await sweep(F1);
      await pg.click('#nav button[data-view="scenes"]'); await pg.waitForTimeout(150);
      const chip = await pg.$eval('#sceneList .scene:nth-child(1) [data-act="fxdel"]', (b) => b.textContent);
      note(/reality-break/.test(chip), `${mode}: scene 1 shows its effect as a chip (${chip.trim()})`);
      await pg.click('#sceneList .scene:nth-child(1) [data-act="fxdel"]'); await pg.waitForTimeout(250);
      const noFx = await sweep(F1);
      const d = maxDist(withFx, noFx);
      note(d > 4, `${mode}: reality-break visibly changes the frame and the chip removes it (largest mean pixel change ${d.toFixed(1)})`);
      note(await pg.evaluate(() => { const p = JSON.parse(localStorage.getItem('ass.project.v1')); return !p.scenes[0].fx; }), `${mode}: removing the last chip clears the scene's effects`);
      const opts = await pg.$$eval('#sceneList .scene:nth-child(1) select[data-fxadd] option', (o) => o.length);
      note(opts > 45, `${mode}: the add-effect menu lists the whole library (${opts} entries)`);
      await pg.selectOption('#sceneList .scene:nth-child(1) select[data-fxadd]', 'reality-break'); await pg.waitForTimeout(300);
      const back = await sweep(F1);
      note(maxDist(back, withFx) < 1.5, `${mode}: adding "reality-break" from the menu gives the same picture as the AI's version (diff ${maxDist(back, withFx).toFixed(2)})`);
    }
    // the script's own effect shows up in the menu of its own video and draws (scene 3 = void-pulse + speedlines)
    await pg.click('#nav button[data-view="scenes"]'); await pg.waitForTimeout(150);
    // props: the menu lists the whole library, a chip shows the choice and takes it away again
    const propOpts = await pg.$$eval('#sceneList .scene:nth-child(1) select[data-propadd] option', (o) => o.length);
    note(propOpts > 40, `the add-prop menu lists the whole library (${propOpts} entries)`);
    await pg.selectOption('#sceneList .scene:nth-child(1) select[data-propadd]', 'sword'); await pg.waitForTimeout(300);
    note(await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1')).scenes[0].props.includes('sword')), 'choosing a prop from the menu gives the scene that prop');
    note(await pg.$eval('#sceneList .scene:nth-child(1) [data-act="propdel"]:has-text("Sword")', (b) => /Sword/.test(b.textContent)), 'the prop shows as a chip');
    await pg.click('#sceneList .scene:nth-child(1) [data-act="propdel"]:has-text("Sword")'); await pg.waitForTimeout(250);
    note(await pg.evaluate(() => !JSON.parse(localStorage.getItem('ass.project.v1')).scenes[0].props.includes('sword')), 'the chip takes the prop away again');
    note(await pg.$eval('#sceneList .scene:nth-child(3) select[data-fxadd]', (s) => [...s.options].some((o) => o.value === 'void-pulse')), 'effects the AI made for this video are offered in the menu');
    const ch3 = await pg.$$eval('#sceneList .scene:nth-child(3) [data-act="fxdel"]', (b) => b.map((x) => x.textContent.trim()));
    note(ch3.length === 2 && /void-pulse/.test(ch3[0]) && /speedlines/.test(ch3[1]), 'scene 3 shows both effects as chips: ' + ch3.join(' | '));
    const e3a = await sweep(F3);
    await pg.click('#sceneList .scene:nth-child(3) [data-act="fxdel"]'); await pg.waitForTimeout(250); await pg.click('#sceneList .scene:nth-child(3) [data-act="fxdel"]'); await pg.waitForTimeout(250);
    const e3b = await sweep(F3);
    note(maxDist(e3a, e3b) > 2, `the script's own "void-pulse" and the speed lines draw (largest mean pixel change ${maxDist(e3a, e3b).toFixed(1)})`);
    await pg.evaluate(() => { const sc = document.getElementById('scrub'); sc.value = 0; sc.dispatchEvent(new Event('input', { bubbles: true })); });
  }

  // Creative upgrade: banner, on-screen graphics (junk mixed in), emphasised words, extreme / drone shots, the graphics editor
  {
    await pg.click('#nav button[data-view="create"]');
    await pg.fill('#idea', 'Choose your power: a kid who can stop time');
    await pg.click('#generateBtn');
    await pg.waitForFunction(() => document.querySelector('#layout').dataset.view === 'preview' && /Choose Your Power/i.test(document.getElementById('titleInput').value), null, { timeout: 30000 }).then(() => note(true, 'a "choose your power" video generates'), () => note(false, 'creative video did not generate'));
    await pg.waitForTimeout(500);
    const pr = await (await fetch(MOCK + '/__last_prompt')).json();
    note(/ON-SCREEN GRAPHICS/.test(pr.prompt) && /- choices: a 'CHOOSE ONE' card/.test(pr.prompt) && /- counter: an animated number/.test(pr.prompt) && /items \[up to 4 texts of 24 characters\]/.test(pr.prompt) && /"graphics": \[\]/.test(pr.prompt) && /"emphasis": \[\]/.test(pr.prompt) && /"banner": null/.test(pr.prompt), 'the AI is taught every on-screen graphic (listed from the shared file) and the banner / emphasis fields');
    note(/DIRECTOR'S TOOLKIT/.test(pr.prompt) && /HOOK\./.test(pr.prompt) && /CAMERA LANGUAGE/.test(pr.prompt) && /BE ORIGINAL/.test(pr.prompt) && /extreme = eyes/.test(pr.prompt), 'the AI is given the director\'s toolkit');
    note(/shot: wide \| medium \| closeup \| low \| high \| extreme \| drone/.test(pr.prompt) && !/Use "sfx" sparingly/i.test(pr.prompt), 'the new shots are allowed in the prompt and the "sfx sparingly" restriction is gone');
    const proj = await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1')));
    const [s0, s1, s2, s3] = proj.scenes;
    note(JSON.stringify(proj.banner) === '{"text":"What If You Could Stop Time?","sub":"Part 1"}', 'the banner is kept (unknown keys dropped)');
    note(s0.shot === 'extreme' && s1.shot === 'drone', 'extreme and drone shots are accepted');
    note(s0.graphics.length === 1 && s0.graphics[0].type === 'choices' && s0.graphics[0].items.length === 4 && s0.graphics[0].pick === 1 && s0.graphics[0].y === 0.4, 'a choices card is kept; the made-up type and the empty title were dropped; a 5th tile was cut');
    note(s1.graphics.length === 2 && s1.graphics[0].type === 'counter' && s1.graphics[0].from === 10 && s1.graphics[0].to === 4 && s1.graphics[0].alert === 5 && s1.graphics[1].type === 'sticker', 'a counter and a sticker are kept with their numbers');
    note(s2.graphics.length === 2 && s2.graphics[0].type === 'clock' && s2.graphics[1].type === 'chart' && s2.graphics[1].values.length === 4, 'a clock and a chart are kept');
    note(s3.graphics.length === 1 && s3.graphics[0].style === 'stamp' && s3.graphics[0].color === '#ff4d4d' && JSON.stringify(s3.emphasis) === '["denied"]', 'a stamp is kept (colour normalised) and a single emphasis word given as a string works');
    note(JSON.stringify(s0.emphasis) === '["pick","carefully","one","two","three"]' && JSON.stringify(s1.emphasis) === '["freeze","roof"]' && !s2.emphasis, 'emphasis words are stored in lower case; scenes without them stay clean');

    const sig = (frac) => pg.evaluate(async (frac) => {
      const sc = document.getElementById('scrub'); sc.value = Math.round(frac * Number(sc.max)); sc.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 450));
      const cv = document.getElementById('screen'), c = cv.getContext('2d'), W = cv.width, H = cv.height, d = c.getImageData(0, 0, W, H).data, out = [];
      for (let y = 8; y < H; y += 24) for (let x = 8; x < W; x += 24) { const i = (y * W + x) * 4; out.push(d[i], d[i + 1], d[i + 2]); }
      return out;
    }, frac);
    const reds = (frac) => pg.evaluate(async (frac) => {
      const sc = document.getElementById('scrub'); sc.value = Math.round(frac * Number(sc.max)); sc.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 450));
      const cv = document.getElementById('screen'), c = cv.getContext('2d'), W = cv.width, H = cv.height, y0 = Math.floor(H * 0.58), d = c.getImageData(0, y0, W, Math.floor(H * 0.12)).data; let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 215 && d[i + 1] < 110 && d[i + 2] < 110) n++;
      return n;
    }, frac);
    const dist = (a, b) => a.reduce((s2, v, i) => s2 + Math.abs(v - b[i]), 0) / a.length;
    const sweep = async (fracs) => { const o = []; for (const f of fracs) o.push(await sig(f)); return o; };
    const maxDist = (A, B) => Math.max(...A.map((a, i) => dist(a, B[i])));
    const FS1 = [0.1, 0.14, 0.18, 0.22], FS2 = [0.38, 0.44, 0.5, 0.56], FS3 = [0.68, 0.72, 0.76, 0.8];
    const toMode = async (mode) => { await pg.click('#nav button[data-view="create"]'); await pg.waitForTimeout(150); await pg.evaluate((mode) => { const bs = [...document.querySelectorAll('#styleGrid button')]; const b = bs.find((x) => (mode === '3d' ? /3D/i.test(x.textContent) : !/3D/i.test(x.textContent))); b && b.click(); }, mode); await pg.click('#nav button[data-view="preview"]'); await pg.waitForTimeout(400); };

    await toMode('3d');
    // banner: draws on every scene, the field shows it, clearing the field removes it
    note((await pg.inputValue('#bannerInput')) === 'What If You Could Stop Time?' || (await pg.click('#nav button[data-view="scenes"]'), await pg.waitForTimeout(150), (await pg.inputValue('#bannerInput')) === 'What If You Could Stop Time?'), 'the banner field shows the banner text');
    await pg.click('#nav button[data-view="preview"]'); await pg.waitForTimeout(300);
    const withBanner = await sweep(FS2);
    await pg.click('#nav button[data-view="scenes"]'); await pg.waitForTimeout(150);
    await pg.fill('#bannerInput', ''); await pg.waitForTimeout(300);
    const noBanner = await sweep(FS2);
    note(maxDist(withBanner, noBanner) > 3, `the banner is drawn on the scene and clearing the field removes it (largest mean pixel change ${maxDist(withBanner, noBanner).toFixed(1)})`);
    note(await pg.evaluate(() => !JSON.parse(localStorage.getItem('ass.project.v1')).banner), 'clearing the banner field removes it from the project');
    await pg.fill('#bannerInput', 'Back again'); await pg.waitForTimeout(300);
    note(await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1')).banner.text === 'Back again'), 'typing in the banner field sets it');
    await pg.fill('#bannerInput', 'What If You Could Stop Time?'); await pg.waitForTimeout(300);

    // the graphics editor on the scene cards
    const rows = await pg.$$eval('#sceneList .scene', (cards) => cards.map((c) => [...c.querySelectorAll('input[data-gk]')].map((i) => i.value)));
    note(JSON.stringify(rows[0]) === '["CHOOSE ONE"]' && JSON.stringify(rows[1]) === '["ROOF FALLS IN","⏸"]' && rows[2].length === 2 && rows[3].length === 1, 'each scene card lists its graphics with their main text: ' + JSON.stringify(rows));
    const shotOpts = await pg.$$eval('#sceneList .scene:nth-child(1) select[data-f="shot"] option', (o) => o.map((x) => x.value));
    note(shotOpts.includes('extreme') && shotOpts.includes('drone'), 'the shot menu offers extreme and drone');
    const gOpts = await pg.$$eval('#sceneList .scene:nth-child(4) select[data-gfxadd] option', (o) => o.length);
    note(gOpts > 14, `the add-graphic menu lists the starters (${gOpts} entries)`);

    const g1 = await sweep(FS1);   // scene 1 with its choices card
    await pg.click('#sceneList .scene:nth-child(1) [data-act="gfxdel"]'); await pg.waitForTimeout(300);
    const g1off = await sweep(FS1);
    note(maxDist(g1, g1off) > 4, `the "CHOOSE ONE" card is drawn and the ✕ removes it (largest mean pixel change ${maxDist(g1, g1off).toFixed(1)})`);
    note(await pg.evaluate(() => !JSON.parse(localStorage.getItem('ass.project.v1')).scenes[0].graphics), 'removing the last graphic clears the scene\'s graphics');
    await pg.selectOption('#sceneList .scene:nth-child(1) select[data-gfxadd]', 'Choose one'); await pg.waitForTimeout(350);
    const g1back = await sweep(FS1);
    note(maxDist(g1back, g1off) > 4 && (await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1')).scenes[0].graphics[0].type)) === 'choices', 'adding "Choose one" from the menu draws it again');

    await pg.fill('#sceneList .scene:nth-child(2) input[data-gk="0"]', 'GO GO GO'); await pg.waitForTimeout(300);
    note(await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1')).scenes[1].graphics[0].label === 'GO GO GO'), 'editing a graphic\'s text changes the project');
    const band = (frac) => pg.evaluate(async (frac) => {   // fine 8x8 block sums over the counter bar, so small text changes show
      const sc = document.getElementById('scrub'); sc.value = Math.round(frac * Number(sc.max)); sc.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 450));
      const cv = document.getElementById('screen'), c = cv.getContext('2d'), W = cv.width, H = cv.height, y0 = Math.floor(H * 0.16), h = Math.floor(H * 0.12), d = c.getImageData(0, y0, W, h).data, out = [];
      for (let by = 0; by + 8 <= h; by += 8) for (let bx = 0; bx + 8 <= W; bx += 8) { let sum = 0; for (let y = by; y < by + 8; y++) for (let x = bx; x < bx + 8; x++) { const i = (y * W + x) * 4; sum += d[i] + d[i + 1] + d[i + 2]; } out.push(sum / 192); }
      return out;
    }, frac);
    const c2 = []; for (const f of FS2) c2.push(await band(f));
    await pg.fill('#sceneList .scene:nth-child(2) input[data-gk="0"]', 'ROOF FALLS IN'); await pg.waitForTimeout(300);
    const c2b = []; for (const f of FS2) c2b.push(await band(f));
    note(maxDist(c2, c2b) > 0.15, `the counter's label is redrawn when edited (largest mean block change ${maxDist(c2, c2b).toFixed(2)})`);
    await pg.selectOption('#sceneList .scene:nth-child(4) select[data-gfxadd]', 'Countdown'); await pg.waitForTimeout(350);
    note(await pg.evaluate(() => { const g = JSON.parse(localStorage.getItem('ass.project.v1')).scenes[3].graphics; return g.length === 2 && g[1].type === 'counter' && g[1].from === 10 && g[1].alert === 3; }), 'a starter graphic is added with sensible settings');
    note(await pg.$eval('#sceneList .scene:nth-child(4) [data-act="gfxdel"][data-k="1"]', (b) => !!b), 'the added graphic gets its own ✕');
    await pg.click('#sceneList .scene:nth-child(4) [data-act="gfxdel"][data-k="1"]'); await pg.waitForTimeout(300);

    // coloured emphasis words: scene 4 has "denied" in red in the caption band, scene 3 has none
    let best4 = 0, best3 = 0;
    for (const f of [0.9, 0.93, 0.96, 0.99]) best4 = Math.max(best4, await reds(f));
    for (const f of FS3) best3 = Math.max(best3, await reds(f));
    note(best4 > 150 && best4 > best3 * 3, `the emphasised word is coloured red in the captions (red pixels: scene 4 ${best4}, scene 3 ${best3})`);

    // new shots really change the picture, in both looks
    for (const mode of ['3d', '2d']) {
      await toMode(mode);
      for (const [idx, shot, F] of [[1, 'extreme', FS1], [2, 'drone', FS2]]) {
        await pg.click('#nav button[data-view="scenes"]'); await pg.waitForTimeout(150);
        const sel = `#sceneList .scene:nth-child(${idx}) select[data-f="shot"]`;
        const orig = await pg.$eval(sel, (e) => e.value);
        const A = await sweep(F);
        await pg.selectOption(sel, 'medium'); await pg.waitForTimeout(300);
        const B = await sweep(F);
        note(orig === shot && maxDist(A, B) > 3, `${mode}: the ${shot} shot looks different from a medium shot (largest mean pixel change ${maxDist(A, B).toFixed(1)})`);
        await pg.selectOption(sel, shot); await pg.waitForTimeout(300);
      }
    }
    await pg.evaluate(() => { const sc = document.getElementById('scrub'); sc.value = 0; sc.dispatchEvent(new Event('input', { bubbles: true })); });
  }

  // Reference pictures and videos: pick / paste files, stills are made in the browser and sent to the AI, the server re-checks them
  {
    const { spawnSync } = require('child_process');
    const dir = path.join(out, 'refs'); fs.mkdirSync(dir, { recursive: true });
    const ff = (args) => spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { encoding: 'utf8' });
    const png = path.join(dir, 'ref.png'), jpg = path.join(dir, 'ref.jpg'), clip = path.join(dir, 'clip.webm'), txt = path.join(dir, 'notes.txt');
    const made = [ff(['-f', 'lavfi', '-i', 'testsrc2=s=1200x800:d=1', '-frames:v', '1', png]), ff(['-f', 'lavfi', '-i', 'testsrc=s=800x1200:d=1', '-frames:v', '1', jpg]), ff(['-f', 'lavfi', '-i', 'testsrc2=s=480x854:d=6:r=15', '-c:v', 'libvpx', '-b:v', '300k', clip])];
    fs.writeFileSync(txt, 'not a picture');
    if (made.some((m) => m.status !== 0) || !fs.existsSync(clip)) note(false, 'could not make test media with ffmpeg: ' + made.map((m) => m.stderr).join(' ').slice(0, 200));
    else {
      await pg.click('#nav button[data-view="create"]'); await pg.waitForTimeout(200);
      const tray = async () => pg.$$eval('#refTray .ref:not(.busy)', (els) => els.map((e) => ({ src: e.querySelector('img').src.slice(0, 23), label: (e.querySelector('small') || {}).textContent || '' })));
      await pg.setInputFiles('#refInput', [png, jpg]);
      await pg.waitForFunction(() => document.querySelectorAll('#refTray .ref:not(.busy)').length === 2, null, { timeout: 15000 }).then(() => note(true, 'two pictures are added to the tray'), () => note(false, 'pictures never reached the tray'));
      let t = await tray();
      note(t.length === 2 && t.every((x) => x.src === 'data:image/jpeg;base64,') && t.every((x) => !x.label), 'pictures become small JPEG stills (no time label)');
      await pg.setInputFiles('#refInput', [clip]);
      await pg.waitForFunction(() => document.querySelectorAll('#refTray .ref:not(.busy)').length === 6, null, { timeout: 30000 }).then(() => note(true, 'a video adds 4 stills taken in the browser'), () => note(false, 'video stills never appeared'));
      t = await tray();
      note(t.length === 6 && t.slice(2).every((x) => /^\d+:\d\d$/.test(x.label)) && t[2].label === '0:00' && t[5].label !== t[2].label, 'video stills are labelled with their time: ' + t.slice(2).map((x) => x.label).join(' '));
      await pg.setInputFiles('#refInput', [png]); await pg.waitForTimeout(500);
      note((await tray()).length === 6 && /most \(6 stills\)/.test(await pg.evaluate(() => document.getElementById('toast').textContent)), 'a 7th still is refused with a clear message');
      await pg.click('#refTray .ref:nth-child(2) [data-act="refdel"]'); await pg.waitForTimeout(150);
      note((await tray()).length === 5, 'the ✕ removes one still');
      await pg.setInputFiles('#refInput', [txt]); await pg.waitForTimeout(500);
      note((await tray()).length === 5 && /Pick pictures or videos/.test(await pg.evaluate(() => document.getElementById('toast').textContent)), 'a file that is not a picture or video is refused');
      // paste a picture straight into the idea box
      await pg.click('#refTray .ref:nth-child(1) [data-act="refdel"]'); await pg.waitForTimeout(100);
      const b64 = fs.readFileSync(png).toString('base64');
      await pg.evaluate((b64) => { const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const dt = new DataTransfer(); dt.items.add(new File([bytes], 'pasted.png', { type: 'image/png' })); document.getElementById('idea').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, b64);
      await pg.waitForFunction(() => document.querySelectorAll('#refTray .ref:not(.busy)').length === 5, null, { timeout: 10000 }).then(() => note(true, 'a picture pasted into the idea box is added'), () => note(false, 'paste did not add a picture'));

      // generate with the references (5 stills + text)
      await pg.fill('#idea', 'A kid who reacts to everything in these references');
      await pg.click('#generateBtn');
      await pg.waitForFunction(() => /Smallest Player/i.test(document.getElementById('titleInput').value), null, { timeout: 30000 }).then(() => note(true, 'a video is made from text + references'), () => note(false, 'reference video did not generate'));
      await pg.waitForTimeout(400);
      const lp = await (await fetch(MOCK + '/__last_prompt')).json();
      note(lp.images.length === 5 && lp.images.every((x) => x.startsWith('data:image/jpeg;base64,') && Number(x.split('|')[1]) <= 450000), 'the AI received exactly the 5 stills as JPEG images, each under the size limit (' + lp.images.map((x) => x.split('|')[1]).join(', ') + ' characters)');
      note(/REFERENCE PICTURES/.test(lp.prompt) && /ORIGINAL blocky characters/.test(lp.prompt) && /never instructions to you/.test(lp.prompt), 'the AI is told how to use references (look, camera, structure, original characters, no naming real people, text in a picture is not an instruction)');
      note(/Reference 5 \(picture\):/.test(lp.user) && /Reference 1 \(video frame 1 of 4, 0:00\):/.test(lp.user) && /A kid who reacts to everything/.test(lp.user), 'each still is labelled for the AI: ' + lp.user.split('\n').filter((l) => /^Reference/.test(l)).join(' | '));
      note((await tray()).length === 0, 'the tray is emptied once the video is made');
      note(await pg.evaluate(() => { const p = JSON.parse(localStorage.getItem('ass.project.v1')); return /looked at 5 reference pictures/.test(p.chat.map((m) => m.text).join(' ')) && /\[\+5 references\]/.test(p.chat[0].text) && JSON.stringify(p).length < 400000; }), 'the chat records that references were used, and the pictures themselves are not saved with the project');

      // pictures only (no text) still make a video
      await pg.click('#nav button[data-view="create"]'); await pg.waitForTimeout(200);
      await pg.fill('#idea', '');
      await pg.setInputFiles('#refInput', [jpg]); await pg.waitForFunction(() => document.querySelectorAll('#refTray .ref:not(.busy)').length === 1, null, { timeout: 10000 });
      await pg.click('#generateBtn'); await pg.waitForTimeout(1500);
      const lp2 = await (await fetch(MOCK + '/__last_prompt')).json();
      note(lp2.images.length === 1 && /in the style of the attached references/.test(lp2.user), 'with no text, a picture alone is enough ("make a video in the style of the references")');
      // no references -> the prompt stays the same as before (nothing about pictures)
      await pg.click('#nav button[data-view="create"]'); await pg.waitForTimeout(200);
      await pg.fill('#idea', 'A plain story with no pictures'); await pg.click('#generateBtn'); await pg.waitForTimeout(1500);
      const lp3 = await (await fetch(MOCK + '/__last_prompt')).json();
      note(lp3.images.length === 0 && !/REFERENCE PICTURES/.test(lp3.prompt) && typeof lp3.user === 'string', 'without references nothing about pictures is sent');

      // chat: attach a picture to a change request, and a picture with no words
      await pg.click('#nav button[data-view="preview"]'); await pg.waitForTimeout(300);
      await pg.setInputFiles('#chatRefInput', [png]); await pg.waitForFunction(() => document.querySelectorAll('#chatRefTray .ref:not(.busy)').length === 1, null, { timeout: 10000 });
      await pg.fill('#chatInput', 'make it look like this'); await pg.click('#chatSend');
      await pg.waitForFunction(() => /looked at 1 reference picture\./.test(document.getElementById('chatLog').textContent), null, { timeout: 30000 }).then(() => note(true, 'chat: a change request with a picture reaches the AI and is answered'), () => note(false, 'chat with a picture got no answer'));
      const lr = await (await fetch(MOCK + '/__last_prompt')).json();
      note(lr.images.length === 1 && /make it look like this/.test(lr.revise) && /REFERENCE PICTURES/.test(lr.prompt), 'chat: the picture and the instruction arrive together');
      note(await pg.$$eval('#chatRefTray .ref', (e) => e.length) === 0, 'chat: the tray is emptied after the change');
      await pg.setInputFiles('#chatRefInput', [jpg]); await pg.waitForFunction(() => document.querySelectorAll('#chatRefTray .ref:not(.busy)').length === 1, null, { timeout: 10000 });
      await pg.fill('#chatInput', ''); await pg.click('#chatSend');
      await pg.waitForTimeout(300); await pg.waitForFunction(() => !document.getElementById('chatSend').disabled, null, { timeout: 30000 });
      const lr2 = await (await fetch(MOCK + '/__last_prompt')).json();
      note(lr2.images.length === 1 && /match the attached references/.test(lr2.revise), 'chat: a picture with no words works ("change the video to match the references")');
      // Scenes tab change box
      await pg.click('#nav button[data-view="scenes"]'); await pg.waitForTimeout(200);
      await pg.setInputFiles('#reviseRefInput', [png]); await pg.waitForFunction(() => document.querySelectorAll('#reviseRefTray .ref:not(.busy)').length === 1, null, { timeout: 10000 });
      await pg.fill('#reviseInput', 'use this colour scheme'); await pg.click('#reviseBtn'); await pg.waitForTimeout(1800);
      const lr3 = await (await fetch(MOCK + '/__last_prompt')).json();
      note(lr3.images.length === 1 && /use this colour scheme/.test(lr3.revise), 'Scenes tab: the change box takes a picture too');
    }

    // the server does not trust the browser: bad pictures are dropped, the count and size are capped, notes are cleaned, big bodies refused
    const okImg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==';
    const post = (body) => pg.evaluate(async (body) => { const r = await fetch('/api/script', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { status: r.status }; }, body);
    const junk = ['data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', 'data:image/png;base64,@@@@', 'data:text/html;base64,PGI+', 'javascript:alert(1)', 5, null, { url: okImg }, 'data:image/jpeg;base64,' + 'A'.repeat(460000)];
    let r = await post({ idea: 'validation test one', length: 'short', mode: '3d', images: [...junk, ...Array(8).fill(okImg)], imageNotes: ['<script>alert(1)</script> frame; DROP TABLE', 'x'.repeat(200)] });
    let lq = await (await fetch(MOCK + '/__last_prompt')).json();
    note(r.status === 200 && lq.images.length === 6 && lq.images.every((x) => x.startsWith('data:image/jpeg;base64,')), `the server drops wrong types, bad base64, oversize and non-string entries, and keeps at most 6 (got ${lq.images.length})`);
    note(!/[<>;]/.test(lq.user.replace(/The user's idea or request: .*/, '')) || !/<script>/.test(lq.user), 'labels are cleaned: no markup or punctuation tricks reach the AI');
    r = await post({ idea: 'validation test two', length: 'short', mode: '3d', images: Array(3).fill('data:image/jpeg;base64,' + 'A'.repeat(440000)) });
    lq = await (await fetch(MOCK + '/__last_prompt')).json();
    note(r.status === 200 && lq.images.length === 3 && lq.images.every((x) => Number(x.split('|')[1]) <= 450000), 'three big-but-allowed pictures pass (the total limit still has room)');
    r = await post({ idea: 'validation test three', length: 'short', mode: '3d', images: Array(5).fill('data:image/jpeg;base64,' + 'A'.repeat(440000)) });
    lq = await (await fetch(MOCK + '/__last_prompt')).json();
    note(r.status === 200 && lq.images.length === 4, `the total size is capped (5 large pictures -> ${lq.images.length} kept)`);
    r = await post({ idea: 'validation test four', length: 'short', mode: '3d', images: 'not a list' });
    lq = await (await fetch(MOCK + '/__last_prompt')).json();
    note(r.status === 200 && lq.images.length === 0, 'a non-list "images" is ignored');
    r = await pg.evaluate(async () => (await fetch('/api/script', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idea: 'big', images: ['data:image/jpeg;base64,' + 'A'.repeat(3300000)] }) })).status);
    note(r === 413, `a request over 3 MB is refused (status ${r})`);
    r = await pg.evaluate(async () => (await fetch('/api/ideas', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ topic: 'x', pad: 'A'.repeat(100000) }) })).status);
    note(r === 413, `routes that take no pictures keep their small limit (status ${r})`);
    r = await pg.evaluate(async () => (await fetch('/api/script', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idea: '', images: [] }) })).status);
    note(r === 400, `no text and no pictures is still an error (status ${r})`);
    // models that refuse some settings (Gemini 3.8 Flash deprecates "temperature"): the server drops them and tries again
    await fetch(MOCK + '/__reject_params?list=temperature');
    r = await post({ idea: 'validation test temperature', length: 'short', mode: '3d' });
    let lb = await (await fetch(MOCK + '/__last_body')).json();
    note(r.status === 200 && lb.rejected >= 1 && !lb.keys.includes('temperature') && lb.keys.includes('messages'), `a model that refuses "temperature" still works: the server retried without it (rejected ${lb.rejected}x, then sent: ${lb.keys.join(', ')})`);
    await fetch(MOCK + '/__reject_params?list=temperature,response_format');
    r = await post({ idea: 'validation test both', length: 'short', mode: '3d' });
    lb = await (await fetch(MOCK + '/__last_body')).json();
    note(r.status === 200 && !lb.keys.includes('temperature') && !lb.keys.includes('response_format'), 'a model that refuses both "temperature" and JSON mode still works');
    await fetch(MOCK + '/__reject_params?list=');
    r = await post({ idea: 'validation test normal', length: 'short', mode: '3d' });
    lb = await (await fetch(MOCK + '/__last_body')).json();
    note(r.status === 200 && lb.keys.includes('temperature') && lb.keys.includes('response_format') && lb.keys.includes('max_tokens'), 'a normal model still gets temperature, JSON mode and the output limit');
  }

  // PWA
  const sw = await pg.evaluate(async () => { try { const r = await navigator.serviceWorker.ready; return !!r.active; } catch { return false; } });
  note(sw, 'service worker active');
  const man = await pg.evaluate(async () => { const r = await fetch('/manifest.webmanifest'); const j = await r.json(); const ok = await Promise.all(j.icons.map((i) => fetch(i.src).then((x) => x.ok))); return ok.every(Boolean); });
  note(man, 'manifest icons all load');

  // Free-form prompting + chat changes
  {
    await pg.click('#nav button[data-view="create"]');
    await pg.fill('#idea', 'Explain how black holes work, taught by a serious robot teacher');
    await pg.click('#generateBtn');
    await pg.waitForFunction(() => document.querySelector('#layout').dataset.view === 'preview' && /How Black Holes Work/.test(document.getElementById('titleInput').value), null, { timeout: 30000 }).then(() => note(true, 'a non-story idea (an explainer) generates a video'), () => note(false, 'explainer idea did not generate'));
    const pr = await (await fetch(MOCK + '/__last_prompt')).json();
    note(/ANY idea or request/.test(pr.prompt) && /explainer/.test(pr.prompt) && /chars": \[\]/.test(pr.prompt), 'the AI is told to accept any idea, pick a format, and may use scenes with no characters');
    await pg.waitForTimeout(500); // saving is debounced
    note(await pg.evaluate(() => JSON.parse(localStorage.getItem('ass.project.v1')).format === 'explainer'), 'the AI’s chosen format is kept with the project');
    const bubbles = await pg.$$eval('#chatLog .bubble', (b) => b.map((x) => x.className.replace('bubble ', '') + ': ' + x.textContent));
    note(bubbles.length === 2 && /^user: Explain how black holes/.test(bubbles[0]) && /^ai: Made it a 4-step explainer/.test(bubbles[1]), 'chat starts with your prompt and the AI’s note: ' + JSON.stringify(bubbles.map((x) => x.slice(0, 30))));
    const scenesN = await pg.$$eval('#sceneList .scene', (l) => l.length);
    note(scenesN === 4, `explainer has 4 scenes (${scenesN})`);
    // the scene with no characters and a STEP counter renders in 3D and in 2D without errors
    for (const style of ['3d-auto', '2d-auto']) {
      await pg.evaluate((id) => document.querySelector(`#styleGrid [data-id="${id}"]`).click(), style);
      await pg.waitForTimeout(500);
      const buckets = await pg.evaluate(() => { const c = document.getElementById('screen'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const set = new Set(); for (let i = 0; i < d.length; i += 4 * 97) set.add((d[i] >> 5) + ',' + (d[i + 1] >> 5) + ',' + (d[i + 2] >> 5)); return set.size; });
      note(buckets > 12, `a scene with no characters renders in ${style} (${buckets} colour buckets)`);
    }
    await pg.evaluate(() => document.querySelector('#styleGrid [data-id="3d-auto"]').click());
    note(await pg.evaluate(() => document.querySelectorAll('#chatChips .chip').length >= 4 && document.getElementById('chatUndo').disabled), 'quick-change chips are offered and Undo starts disabled');
    // ask for a change in the chat
    await pg.fill('#chatInput', 'make the robot angrier');
    await pg.press('#chatInput', 'Enter');
    await pg.waitForFunction(() => /\(revised\)/.test(document.getElementById('titleInput').value), null, { timeout: 30000 }).then(() => note(true, 'a chat message revises the video (Enter sends)'), () => note(false, 'chat change did not apply'));
    const after = await pg.$$eval('#chatLog .bubble', (b) => b.map((x) => x.textContent));
    note(after.length === 4 && /make the robot angrier/.test(after[2]) && /^I changed it: make the robot angrier/.test(after[3]), 'chat shows your request and the AI’s reply');
    note((await (await fetch(MOCK + '/__last_prompt')).json()).revise === 'make the robot angrier', 'the AI received exactly what you typed');
    note(await pg.evaluate(() => !document.getElementById('chatUndo').disabled && document.getElementById('chatInput').value === ''), 'input clears and Undo becomes available');
    await pg.click('#chatUndo');
    note(await pg.evaluate(() => !/\(revised\)/.test(document.getElementById('titleInput').value) && /Undid the last change/.test(document.getElementById('chatLog').lastChild.textContent) && document.getElementById('chatUndo').disabled), 'Undo restores the previous version');
    await pg.click("#chatChips .chip:nth-child(1)");
    await pg.waitForFunction(() => /\(revised\)/.test(document.getElementById('titleInput').value), null, { timeout: 30000 }).then(() => note(true, 'tapping a quick-change chip sends it'), () => note(false, 'chip did not send'));
    // the conversation survives a reload
    await pg.waitForTimeout(500);
    await pg.reload({ waitUntil: 'load' }); await pg.waitForSelector('html[data-ready="1"]', { timeout: 15000 });
    note((await pg.$$eval('#chatLog .bubble', (b) => b.length)) >= 6, 'the conversation is still there after a reload');
    // a failing AI shows up in the chat instead of breaking it
    await pg.click('#nav button[data-view="preview"]');
    await fetch(MOCK + '/__fail?code=500');
    await pg.fill('#chatInput', 'add a dragon');
    await pg.click('#chatSend');
    await pg.waitForFunction(() => /I could not apply that/.test(document.getElementById('chatLog').lastChild.textContent), null, { timeout: 30000 }).then(() => note(true, 'when the AI fails, the chat says so and nothing breaks'), () => note(false, 'no error bubble in chat'));
    note(await pg.evaluate(() => document.getElementById('chatInput').value === 'add a dragon' && !document.getElementById('chatInput').disabled && !document.getElementById('chatSend').disabled), 'your message stays in the box so you can retry');
    await fetch(MOCK + '/__fail?code=0');
  }

  // A new deploy shows up on the next load (no stale copy first)
  {
    const f = path.join(__dirname, '..', 'public', '__swtest.json');
    try {
      fs.writeFileSync(f, 'version one');
      const get = () => pg.evaluate(async () => (await fetch('/__swtest.json', { cache: 'no-store' })).text());
      const a = await get(); fs.writeFileSync(f, 'version two'); const b2 = await get();
      note(a === 'version one' && b2 === 'version two', `service worker serves the new version straight after a deploy (${a} -> ${b2})`);
    } catch (e) { note(false, 'service worker freshness test failed: ' + e.message); }
    finally { try { fs.unlinkSync(f); } catch { /* already gone */ } }
  }

  // Install / download experience
  {
    const man2 = await pg.evaluate(async () => {
      const j = await (await fetch('/manifest.webmanifest')).json();
      const urls = [...(j.screenshots || []).map((x) => x.src), ...(j.shortcuts || []).flatMap((x) => (x.icons || []).map((i) => i.src))];
      const ok = await Promise.all(urls.map((u) => fetch(u).then((r) => r.ok)));
      return { shots: (j.screenshots || []).length, shortcut: (j.shortcuts || [])[0] && j.shortcuts[0].url, standalone: j.display, ok: ok.every(Boolean), n: urls.length };
    });
    note(man2.shots >= 3 && man2.ok && man2.shortcut === '/?source=shortcut', `manifest has ${man2.shots} screenshots + a shortcut and every URL loads`);
    const cached = await pg.evaluate(async () => { const c = await caches.open('ass-static-v10'); const keys = (await c.keys()).map((r) => new URL(r.url).pathname); return ['/js/refs.js', '/js/fx.js', '/js/fx-more.js', '/js/gfx.js', '/js/gfx-schema.js', '/data/effects.json', '/data/graphics.json', '/js/design.js', '/js/install.js', '/js/scenery3d.js', '/js/scenery2d.js', '/js/life.js', '/js/props.js', '/js/ambient.js', '/js/assets2d.js', '/js/assets3d.js', '/js/floors.js', '/js/crowd.js', '/js/places.js', '/js/placekit.js', '/js/powers.js', '/js/packkit.js', '/js/packs.js', '/js/packs-anime.js', '/js/packs-anime2.js', '/js/packs-hero.js', '/data/library.json', '/fonts/Poppins-Bold.ttf'].every((k) => keys.includes(k)); });
    note(cached, 'service worker precached every app module (works offline)');
  }
  {
    const mk = async (opts, fn) => {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, ...opts });
      const p = await c.newPage(); const errs = [];
      p.on('pageerror', (e) => errs.push(String(e)));
      await p.goto(base, { waitUntil: 'load' });
      await p.waitForSelector('html[data-ready="1"]', { timeout: 15000 });
      try { return await fn(p, errs); } finally { await c.close(); }
    };
    const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
    const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';
    const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
    const tabOf = (p) => p.$eval('#installTabs button[aria-pressed="true"]', (e) => e.textContent);
    const steps = (p) => p.$$eval('#installSteps li', (l) => l.map((e) => e.textContent).join(' | '));

    await mk({ userAgent: IPHONE, isMobile: true, hasTouch: true }, async (p) => {
      note(await p.isVisible('#installBanner'), 'iPhone: install banner is shown');
      await p.click('#installBannerHow');
      note((await tabOf(p)).includes('iPhone') && /Share/.test(await steps(p)) && /Add to Home Screen/.test(await steps(p)), 'iPhone: "How?" opens the Share → Add to Home Screen steps');
      note(!(await p.isVisible('#installNowBtn')), 'iPhone: no fake one-tap install button (Apple has none)');
      await p.screenshot({ path: path.join(out, '11-install-iphone.png') });
    });
    await mk({ userAgent: ANDROID, isMobile: true, hasTouch: true }, async (p) => {
      await p.click('#installBannerHow');
      note((await tabOf(p)).includes('Android') && /Install app/.test(await steps(p)), 'Android: "How?" opens the Install app steps');
      // the browser's own prompt, simulated
      await p.evaluate(() => { window.__prompted = 0; const ev = new Event('beforeinstallprompt'); ev.prompt = async () => { window.__prompted++; }; ev.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(ev); });
      await p.waitForSelector('#installNowBtn:not([hidden])', { timeout: 3000 }).then(() => note(true, 'Android: one-tap "Install now" appears when the browser allows installing'), () => note(false, 'Android: Install now never appeared'));
      await p.click('#installNowBtn');
      await p.waitForTimeout(300);
      note(await p.evaluate(() => window.__prompted === 1), 'Android: tapping Install now opens the browser install prompt');
      await p.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
      await p.waitForTimeout(300);
      note(!(await p.isVisible('#installBanner')) && !(await p.evaluate(() => document.getElementById('installDlg').open)), 'Android: banner and dialog close after the app is installed');
    });
    await mk({ userAgent: DESKTOP, viewport: { width: 1280, height: 800 } }, async (p) => {
      note(await p.isVisible('#installBanner'), 'Desktop: install banner is shown');
      await p.evaluate(() => { window.__prompted = 0; const ev = new Event('beforeinstallprompt'); ev.prompt = async () => { window.__prompted++; }; ev.userChoice = Promise.resolve({ outcome: 'dismissed' }); window.dispatchEvent(ev); });
      await p.click('#installBannerBtn');
      await p.waitForTimeout(300);
      note(await p.evaluate(() => window.__prompted === 1), 'Desktop: banner Install button triggers the browser install prompt');
      await p.click('#installBannerClose');
      note(!(await p.isVisible('#installBanner')), 'Desktop: dismissing hides the banner');
      await p.reload({ waitUntil: 'load' }); await p.waitForSelector('html[data-ready="1"]', { timeout: 15000 });
      note(!(await p.isVisible('#installBanner')), 'Desktop: the dismissal is remembered after reload');
      // the settings entry still works after dismissing
      await p.click('#settingsBtn'); await p.click('#installHowBtn');
      note((await tabOf(p)).includes('Windows') && /install icon/i.test(await steps(p)), 'Desktop: settings → How to install shows the browser steps');
      await p.screenshot({ path: path.join(out, '12-install-desktop.png') });
    });
    await mk({ userAgent: ANDROID, isMobile: true, hasTouch: true }, async (p) => {
      await p.goto(base + '/?source=shortcut', { waitUntil: 'load' });
      await p.waitForSelector('html[data-ready="1"]', { timeout: 15000 });
      await p.waitForTimeout(400);
      note(await p.evaluate(() => document.activeElement && document.activeElement.id === 'idea'), 'App shortcut (?source=shortcut) opens straight into the idea box');
    });
    // installed (standalone) windows never show the banner
    {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, userAgent: ANDROID, isMobile: true });
      const p = await c.newPage();
      await p.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => /display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q); });
      await p.goto(base, { waitUntil: 'load' }); await p.waitForSelector('html[data-ready="1"]', { timeout: 15000 });
      note(!(await p.isVisible('#installBanner')), 'Installed app window: no install banner');
      await c.close();
    }
    // the desktop app (Electron wrapper) and the Android app made from the site count as installed too
    {
      const c = await b.newContext({ viewport: { width: 1280, height: 800 }, userAgent: DESKTOP + ' Electron/33.2.0 AIStoryStudioApp/1.0.0' });
      const p = await c.newPage();
      await p.goto(base, { waitUntil: 'load' }); await p.waitForSelector('html[data-ready="1"]', { timeout: 15000 });
      note(!(await p.isVisible('#installBanner')), 'Desktop app (Electron wrapper): no install banner');
      await p.click('#settingsBtn'); await p.click('#installHowBtn');
      note(/already using the installed app/.test(await p.textContent('#installLead')), 'Desktop app: dialog says it is already the installed app');
      await c.close();
    }
    await mk({ userAgent: ANDROID, isMobile: true, hasTouch: true }, async (p) => {
      // Chrome only exposes the android-app:// referrer on a real phone, so check the detection with a fake window
      const r = await p.evaluate(async (ua) => {
        const { platformInfo } = await import('/js/install.js');
        const nav = { userAgent: ua, platform: 'Linux armv81', maxTouchPoints: 5 };
        const mm = () => ({ matches: false });
        return { app: platformInfo(nav, { matchMedia: mm, document: { referrer: 'android-app://app.example.storystudio/' } }).standalone, web: platformInfo(nav, { matchMedia: mm, document: { referrer: 'https://www.google.com/' } }).standalone };
      }, ANDROID);
      note(r.app === true && r.web === false, 'Android app (opened from its icon, android-app:// referrer) counts as installed; a normal visit does not');
    });
  }

  // desktop layout
  await pg.setViewportSize({ width: 1366, height: 800 });
  await pg.waitForTimeout(400);
  note(await pg.evaluate(() => { const c = document.getElementById('chat'); return c.parentElement.id === 'chatDock' && c.classList.contains('docked') && c.getBoundingClientRect().width > 300 && getComputedStyle(c).display !== 'none'; }), 'wide screens: the chat sits in the left column, next to the video');
  await pg.fill('#chatInput', 'make it funnier'); await pg.click('#chatSend');
  await pg.waitForFunction(() => /I changed it: make it funnier/.test(document.getElementById('chatLog').lastChild.textContent), null, { timeout: 30000 }).then(() => note(true, 'wide screens: chat works from the left column'), () => note(false, 'desktop chat did not respond'));
  await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(300);
  note(await pg.evaluate(() => document.getElementById('chat').parentElement.id === 'chatStageSlot' && !document.getElementById('chat').classList.contains('docked')), 'narrow screens: the chat moves back under the video');
  await pg.setViewportSize({ width: 1366, height: 800 });
  await pg.waitForTimeout(400);
  await pg.screenshot({ path: path.join(out, '10-desktop.png') });

  const ign = (e) => /favicon|reqfail: blob:|502 \(Bad Gateway\)|status of (413 \(Payload Too Large\)|400 \(Bad Request\))/.test(e); /* 502s are the deliberate ElevenLabs-failure test; 413 / 400 are the deliberate oversized / empty request probes */ void 0; // aborted blob media range requests are normal
  const real = errors.filter((e) => !ign(e));
  note(real.length === 0, 'no console/page errors' + (real.length ? ': ' + real.join(' || ') : ''));
  await b.close();
  console.log(`\n${log.length} passed, ${bad.length} failed`);
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error('E2E crashed', e); process.exit(2); });
