// 確認用: node tools/shot.mjs <url> <out.png> [w] [h] [waitMs] [js]
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const [url, out, w = 390, h = 844, wait = 1500, js] = process.argv.slice(2);
const root = path.resolve(new URL('..', import.meta.url).pathname), extra = process.env.EXTRA || '';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; let f = path.join(root, p); if (!fs.existsSync(f) && extra) f = path.join(extra, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DPR || 1), hasTouch: true });
pg.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) console.log('[' + m.type() + ']', m.text().slice(0, 600)); }); pg.on('pageerror', (e) => console.log('[pageerror]', e.stack.slice(0, 900)));
await pg.goto(`http://localhost:${srv.address().port}${url}`); await pg.waitForTimeout(+wait);
if (js) { const r = await pg.evaluate(js); if (r !== undefined) console.log(typeof r === 'string' ? r : JSON.stringify(r)); await pg.waitForTimeout(300); }
await pg.screenshot({ path: out }); await b.close(); srv.close();
