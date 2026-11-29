// Tapping play again while the narration is being made must not start a second narration run.
// Start the app first: PORT=3100 npm run dev:mock      usage: node test/voice-double-tap.cjs [baseUrl] [mockUrl]
const { createRequire } = require('module');
const { chromium } = createRequire('/opt/npm-tools/node_modules/')('playwright');
const base = process.argv[2] || 'http://localhost:3100', MOCK = process.argv[3] || 'http://localhost:4010';
let fail = 0; const note = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const pg = await (await b.newContext({ viewport: { width: 420, height: 900 } })).newPage();
  await pg.goto(base + '/'); await pg.waitForSelector('html[data-ready="1"]', { timeout: 15000 });
  await pg.click('#nav button[data-view="create"]'); await pg.selectOption('#voiceMode', 'ai');
  await pg.evaluate(() => { const sel = document.getElementById('voiceId'); sel.value = sel.options[sel.options.length - 1].value; sel.dispatchEvent(new Event('change')); });
  await pg.click('#nav button[data-view="preview"]');
  await fetch(MOCK + '/__tts_rate?n=1&delay=3');
  await pg.click('#playBtn');
  await pg.waitForFunction(() => /Preparing the narration/.test(document.getElementById('stageMsg').textContent), null, { timeout: 10000 });
  await pg.click('#playBtn'); await pg.click('#playBtn');
  const seen = new Set(), t0 = Date.now();
  while (Date.now() - t0 < 2500) { const m = await pg.evaluate(() => (/(\d+)\/(\d+)/.exec(document.getElementById('stageMsg').textContent) || [])[2] || ''); if (m) seen.add(m); await pg.waitForTimeout(100); }
  await pg.waitForFunction(() => document.getElementById('playBtn').textContent.trim() === '⏸', null, { timeout: 90000 }).catch(() => {});
  const total = Number([...seen][0]), calls = (await (await fetch(MOCK + '/__tts_calls')).json()).calls;
  note(seen.size === 1, `one steady total on screen (${[...seen].join(' / ') || 'none'})`);
  note(total > 0 && calls <= total + 1, `each scene asked for once: ${calls} voice requests for ${total} scenes (+1 rate-limited)`);
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
