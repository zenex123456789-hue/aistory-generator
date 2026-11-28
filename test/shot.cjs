// Renders scene cases in headless Chrome and saves PNGs.  usage: node test/shot.cjs cases.json outdir
const { createRequire } = require('module');
const req = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = req('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.css': 'text/css' };
const srv = http.createServer((q, r) => {
  let p = q.url.split('?')[0]; if (p === '/') p = '/test/harness.html'; else p = '/public' + p;
  const f = path.join(root, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, async () => {
  const port = srv.address().port;
  const cases = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const out = process.argv[3]; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage();
  pg.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log('[page]', m.type(), m.text().slice(0, 300)); });
  pg.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 400)));
  await pg.goto(`http://localhost:${port}/`);
  await pg.waitForFunction('window.ready === true', null, { timeout: 15000 }).catch(() => {});
  console.log('GL ok:', await pg.evaluate('window.glOk'), await pg.evaluate('window.glErr || ""'));
  for (const c of cases) {
    const t0 = Date.now();
    const url = await pg.evaluate(({ scene, cast, t, dur, style, w, h }) => window.renderScene(scene, cast, t, dur, style, w, h), c);
    fs.writeFileSync(path.join(out, c.name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
    console.log('rendered', c.name, (Date.now() - t0) + 'ms');
  }
  await b.close(); srv.close();
});
