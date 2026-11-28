// Offline checks for the desktop wrapper and the Android asset-links endpoint. No Electron, no network.
// usage: node test/packaging.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const http = require('http');
const root = path.join(__dirname, '..');
const el = path.join(root, 'packaging', 'electron');
let n = 0; const ok = (m) => { n++; console.log('PASS', m); };

// --- config helpers
const { normalizeAppUrl, resolveAppUrl, sameOrigin, isSafeExternal, isPermissionAllowed } = require(path.join(el, 'config.js'));
assert.strictEqual(normalizeAppUrl('https://story.example.com'), 'https://story.example.com/'); ok('https site accepted');
assert.strictEqual(normalizeAppUrl('http://localhost:3000/x#y'), 'http://localhost:3000/x'); ok('http allowed only for localhost');
for (const bad of ['http://story.example.com', 'ftp://x.com', 'javascript:alert(1)', 'file:///etc/passwd', 'https://user:pw@x.com', 'not a url', '', null, undefined, 42]) assert.strictEqual(normalizeAppUrl(bad), null, String(bad));
ok('rejects http, file:, javascript:, credentials in URL and junk');
assert.strictEqual(resolveAppUrl({ AI_STORY_STUDIO_URL: 'https://a.example' }, { url: 'https://b.example' }), 'https://a.example/'); ok('env var beats the built-in address');
assert.strictEqual(resolveAppUrl({}, { url: 'https://b.example' }), 'https://b.example/'); ok('built-in address used when no env var');
assert.strictEqual(resolveAppUrl({ AI_STORY_STUDIO_URL: 'nope' }, { url: 'https://b.example' }), 'https://b.example/'); ok('bad env var falls back to the built-in address');
assert.strictEqual(resolveAppUrl({}, {}), null); ok('unconfigured build resolves to null (shows the setup page)');
assert.ok(sameOrigin('https://a.example/x', 'https://a.example/y') && !sameOrigin('https://a.example', 'https://evil.example') && !sameOrigin('https://a.example', 'http://a.example')); ok('same-origin check');
assert.ok(isSafeExternal('https://x.com') && isSafeExternal('mailto:a@b.c') && !isSafeExternal('file:///x') && !isSafeExternal('javascript:1') && !isSafeExternal('ms-msdt:/x')); ok('only web/mail links may open in the system browser');
assert.ok(isPermissionAllowed('fullscreen') && isPermissionAllowed('clipboard-sanitized-write') && !['media', 'geolocation', 'notifications', 'camera', 'microphone'].some(isPermissionAllowed)); ok('permissions: only fullscreen + copy allowed');

// --- main.js against a fake Electron (catches wiring mistakes without needing Electron installed)
const calls = { loadURL: [], loadFile: [], external: [], perm: null, check: null, winOpen: null, nav: null, fail: null, opts: null, ready: null, menu: 0 };
function makeFake() {
  class BW {
    constructor(o) { calls.opts = o; this.webContents = { setWindowOpenHandler: (f) => { calls.winOpen = f; }, on: (ev, f) => { if (ev === 'will-navigate') calls.nav = f; if (ev === 'did-fail-load') calls.fail = f; } }; }
    once() {} loadURL(u) { calls.loadURL.push(u); return Promise.resolve(); } loadFile(f, o) { calls.loadFile.push([f, o]); return Promise.resolve(); }
    show() {} isMinimized() { return false; } focus() {}
    static getAllWindows() { return [1]; }
  }
  return {
    app: { userAgentFallback: 'Mozilla/5.0 Chrome', getVersion: () => '1.0.0', requestSingleInstanceLock: () => true, quit() {}, on() {}, whenReady: () => ({ then: (f) => { calls.ready = f; } }) },
    BrowserWindow: BW, Menu: { buildFromTemplate: (t) => t, setApplicationMenu: () => { calls.menu++; } },
    shell: { openExternal: (u) => calls.external.push(u) },
    session: { defaultSession: { setPermissionRequestHandler: (f) => { calls.perm = f; }, setPermissionCheckHandler: (f) => { calls.check = f; } } },
  };
}
const fake = makeFake();
const origLoad = Module._load;
Module._load = function (req, ...r) { return req === 'electron' ? fake : origLoad.call(this, req, ...r); };
process.env.AI_STORY_STUDIO_URL = 'https://story.example.com';
delete require.cache[path.join(el, 'main.js')];
require(path.join(el, 'main.js'));
calls.ready();
Module._load = origLoad;
assert.ok(/AIStoryStudioApp\/1\.0\.0/.test(fake.app.userAgentFallback)); ok('user agent carries the AIStoryStudioApp token');
assert.deepStrictEqual(calls.loadURL, ['https://story.example.com/']); ok('window loads the configured site');
assert.ok(calls.opts.webPreferences.contextIsolation === true && calls.opts.webPreferences.nodeIntegration === false && calls.opts.webPreferences.sandbox === true); ok('window is sandboxed (contextIsolation on, nodeIntegration off)');
assert.strictEqual(calls.winOpen({ url: 'https://other.example/p' }).action, 'deny'); assert.deepStrictEqual(calls.external, ['https://other.example/p']); ok('window.open links go to the system browser');
calls.winOpen({ url: 'file:///C:/Windows/system32/calc.exe' }); assert.strictEqual(calls.external.length, 1); ok('file: links are never opened');
let prevented = 0; const ev = { preventDefault: () => prevented++ };
calls.nav(ev, 'https://story.example.com/#x'); assert.strictEqual(prevented, 0); ok('navigation inside the site is allowed');
calls.nav(ev, 'https://evil.example/'); assert.strictEqual(prevented, 1); assert.strictEqual(calls.external.length, 2); ok('navigation to another site is blocked and sent to the browser');
calls.nav(ev, 'file:///etc/passwd'); assert.strictEqual(prevented, 2); assert.strictEqual(calls.external.length, 2); ok('a page cannot navigate the app to local files');
calls.fail({}, -105, 'ERR_NAME_NOT_RESOLVED', 'https://story.example.com/', true);
assert.ok(calls.loadFile.length === 1 && /offline\.html$/.test(calls.loadFile[0][0]) && calls.loadFile[0][1].query.url === 'https://story.example.com/'); ok('network failure shows the offline page with a retry address');
calls.fail({}, -3, 'ERR_ABORTED', 'https://story.example.com/', true); calls.fail({}, -105, 'x', 'https://story.example.com/img.png', false); assert.strictEqual(calls.loadFile.length, 1); ok('aborted loads and sub-resource failures do not trigger the offline page');
let granted; calls.perm({}, 'media', (g) => { granted = g; }); assert.strictEqual(granted, false); calls.perm({}, 'fullscreen', (g) => { granted = g; }); assert.strictEqual(granted, true); assert.strictEqual(calls.check({}, 'geolocation'), false); ok('permission handlers refuse camera/mic/location');
for (const f of ['pages/offline.html', 'pages/setup.html', 'build/icon.png']) assert.ok(fs.existsSync(path.join(el, f)), f); ok('page and icon files exist');

// unconfigured build -> setup page
{
  const calls2 = []; const fake2 = makeFake(); let ready2;
  fake2.app.whenReady = () => ({ then: (f) => { ready2 = f; } });
  fake2.BrowserWindow.prototype.loadFile = function (f) { calls2.push(f); return Promise.resolve(); };
  Module._load = function (req, ...r) { return req === 'electron' ? fake2 : origLoad.call(this, req, ...r); };
  delete process.env.AI_STORY_STUDIO_URL; delete require.cache[path.join(el, 'main.js')];
  require(path.join(el, 'main.js')); ready2(); Module._load = origLoad;
  assert.ok(calls2.length === 1 && /setup\.html$/.test(calls2[0])); ok('unconfigured build opens the setup page instead of a blank window');
}

// --- builder config and workflow sanity
const pkg = JSON.parse(fs.readFileSync(path.join(el, 'package.json'), 'utf8'));
for (const f of pkg.build.files.filter((x) => !/\*|app-config/.test(x))) assert.ok(fs.existsSync(path.join(el, f)), 'build.files lists missing ' + f);
assert.notStrictEqual(pkg.build.nsis.artifactName, pkg.build.portable.artifactName); ok('installer and portable .exe get different file names');
const wf = fs.readFileSync(path.join(root, '.github', 'workflows', 'build-apps.yml'), 'utf8');
const runLines = wf.split('\n').filter((l) => /^\s*(- )?run:/.test(l));
assert.ok(runLines.length >= 3 && runLines.every((l) => !/\$\{\{\s*inputs\./.test(l)) && /APP_URL: \$\{\{ inputs\.app_url \}\}/.test(wf) && /write-config\.js "\$APP_URL"/.test(wf)); ok('workflow passes the site address through an env var (no shell injection)');
{ // write-config rejects junk
  const { spawnSync } = require('child_process');
  const bad = spawnSync('node', [path.join(el, 'scripts', 'write-config.js'), 'javascript:alert(1)'], { encoding: 'utf8' });
  assert.notStrictEqual(bad.status, 0); assert.ok(!fs.existsSync(path.join(el, 'app-config.json'))); ok('write-config refuses a bad address and writes nothing');
  const good = spawnSync('node', [path.join(el, 'scripts', 'write-config.js'), 'https://story.example.com'], { encoding: 'utf8' });
  assert.strictEqual(good.status, 0); assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(el, 'app-config.json'), 'utf8')), { url: 'https://story.example.com/' }); fs.unlinkSync(path.join(el, 'app-config.json')); ok('write-config writes the normalised address');
}

// --- /.well-known/assetlinks.json
const FP = Array.from({ length: 32 }, (_, i) => (i * 7 % 256).toString(16).toUpperCase().padStart(2, '0')).join(':');
function get(port, p, method = 'GET') { return new Promise((res, rej) => { const r = http.request({ host: '127.0.0.1', port, path: p, method }, (x) => { let b = ''; x.on('data', (c) => (b += c)); x.on('end', () => res({ status: x.statusCode, headers: x.headers, body: b })); }); r.on('error', rej); r.end(); }); }
(async () => {
  const run = async (env, fn) => {
    const { spawn } = require('child_process'); const port = 3200 + Math.floor(Math.random() * 500);
    const child = spawn('node', [path.join(root, 'server.js')], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', ...env }, stdio: 'ignore' });
    try { for (let i = 0; i < 50; i++) { try { await get(port, '/api/health'); break; } catch { await new Promise((r) => setTimeout(r, 100)); } } await fn(port); } finally { child.kill(); }
  };
  const clean = { ANDROID_APP_ID: '', ANDROID_SHA256_FINGERPRINTS: '' };
  await run(clean, async (p) => { assert.strictEqual((await get(p, '/.well-known/assetlinks.json')).status, 404); ok('assetlinks.json is 404 until you set the Android env vars'); });
  await run({ ANDROID_APP_ID: 'app.example.storystudio', ANDROID_SHA256_FINGERPRINTS: FP.toLowerCase() + ' , ' + FP }, async (p) => {
    const r = await get(p, '/.well-known/assetlinks.json');
    assert.strictEqual(r.status, 200); assert.ok(/application\/json/.test(r.headers['content-type']));
    const j = JSON.parse(r.body);
    assert.deepStrictEqual(j, [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: 'app.example.storystudio', sha256_cert_fingerprints: [FP, FP] } }]);
    ok('assetlinks.json serves the Digital Asset Links format Android expects');
    assert.strictEqual((await get(p, '/.well-known/assetlinks.json', 'POST')).status, 405); ok('assetlinks.json is read-only');
    assert.strictEqual((await get(p, '/.well-known/assetlinks.json', 'HEAD')).status, 200); ok('assetlinks.json answers HEAD');
  });
  await run({ ANDROID_APP_ID: 'not a package', ANDROID_SHA256_FINGERPRINTS: FP }, async (p) => { assert.strictEqual((await get(p, '/.well-known/assetlinks.json')).status, 404); ok('invalid package name is refused (nothing served)'); });
  await run({ ANDROID_APP_ID: 'app.example.storystudio', ANDROID_SHA256_FINGERPRINTS: 'AA:BB' }, async (p) => { assert.strictEqual((await get(p, '/.well-known/assetlinks.json')).status, 404); ok('invalid fingerprint is refused (nothing served)'); });
  console.log(`\n${n} passed`);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
