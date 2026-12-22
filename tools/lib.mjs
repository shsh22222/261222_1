// 確認ツール共通: ローカルサーバーとブラウザ
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
export const root = path.resolve(new URL('..', import.meta.url).pathname);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
export async function open({ w = 390, h = 844, dpr = 1, dir = root } = {}) {
  const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dir, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true }), pg = await ctx.newPage(), bad = [];
  pg.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) bad.push(m.text().slice(0, 500)); }); pg.on('pageerror', (e) => bad.push(e.stack.slice(0, 800)));
  const url = `http://localhost:${srv.address().port}/`; await pg.goto(url); await pg.waitForFunction(() => window.__app?.name === 'title', null, { timeout: 15000 });
  const cdp = await ctx.newCDPSession(pg), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id = 0]) => ({ x, y, id })) });
  return { pg, bad, url, touch, ctx, close: async () => { await b.close(); srv.close(); } };
}
// ページの中で時間を早送りする（描画なし）。ボットが操作する
export const PRELUDE = `(async()=>{const {Bot}=await import('/tests/bot.mjs');window.sim=(sec,until,o={})=>{const p=__play;p.__bot=p.__bot&&p.__bot.m===p.m?p.__bot:new Bot(p.m,o);const n=sec*60;__app.play=null;try{for(let i=0;i<n;i++){if(until&&until(p,p.m))return i/60;if(p.dead||p.state==='over'&&p.panel)return i/60;if(!p.busy&&!p.paused&&p.state==='play'&&o.bot!==false)p.__bot.step(1/60);p.input.update=()=>{};p.frame(1/60);}}finally{delete p.input.update;if(!p.dead)__app.play=p;}return sec;};})()`;
