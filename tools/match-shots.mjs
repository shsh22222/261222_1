// 試合中のおもな場面を、実際のタッチ操作もまじえて撮影する: node tools/match-shots.mjs <outDir> <w> <h>
import { open, PRELUDE } from './lib.mjs'; import fs from 'fs';
const [dir, w = 390, h = 844] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true }); const W = +w, H = +h;
const { pg, bad, touch, close } = await open({ w: W, h: H }), shot = (n) => pg.screenshot({ path: `${dir}/${n}.png` }), wait = (t) => pg.waitForTimeout(t);
await pg.evaluate(PRELUDE); await pg.evaluate(`import('/src/ui/screens.js').then(m=>{__app.data.tut=true;__app.data.last={me:'jpn',op:'bra',venue:'sunset'};m.startQuick(__app,1)})`);
await pg.waitForFunction(() => window.__play); await wait(1500); await shot('01vs'); await pg.touchscreen.tap(W / 2, H * 0.8); await wait(1200); await shot('02kickoff');
// スティックを倒して走る
await pg.evaluate(() => sim(2)); await touch('touchStart', [[80, H - 150]]); await touch('touchMove', [[95, H - 190]]); await wait(500); await shot('03run'); const st = await pg.evaluate(() => [__play.input.sx, __play.input.sy, __play.m.stick]); console.log('スティック', JSON.stringify(st)); await touch('touchEnd', []);
await pg.evaluate(() => sim(20, (p, m) => m.phase === 'play' && m.owner && m.owner.team === 1 && m.pt > 1)); await wait(150); await shot('04def');
// 一蹴: 線を指で描く
await pg.evaluate(() => { const m = __play.m, p = m.players[5]; m.special = null; m.phase = 'play'; m.set = null; m.pt = 1; p.x = -4; p.z = -15; m.ball.reset(-4, -15); m.owner = p; m.last = p; m.setCtrl(p); p.prot = 2; m.gauge[0] = 1; m.cut(); const g = m.gkOf(1); g.st = { ...g.st, gk: 1 }; }); await wait(250); await shot('05zoneready');
const zb = await pg.locator('.zb').boundingBox(); await pg.touchscreen.tap(zb.x + zb.width / 2, zb.y + zb.height / 2); await wait(450); await shot('06cutin');
await pg.waitForFunction(() => __play.m.special?.stage === 'aim', null, { timeout: 8000 }); await wait(500);
const B = await pg.evaluate(() => { const v = __play.view, r = { ...v.rig.project(__play.m.ball.x, 0.2, __play.m.ball.z) }, g = { ...v.rig.project(2.6, 1.9, -34) }; return [(r.x * 0.5 + 0.5) * innerWidth, (-r.y * 0.5 + 0.5) * innerHeight, (g.x * 0.5 + 0.5) * innerWidth, (-g.y * 0.5 + 0.5) * innerHeight]; }); console.log('球とゴールの位置', B.map(Math.round).join(','));
await touch('touchStart', [[B[0], B[1]]]); for (let i = 1; i <= 14; i++) { const t = i / 14, k = Math.sin(t * Math.PI) * W * 0.09; await touch('touchMove', [[B[0] + (B[2] - B[0]) * t + k, B[1] + (B[3] - B[1]) * t]]); await wait(16); } await wait(120); await shot('07draw'); await touch('touchEnd', []);
await pg.waitForFunction(() => __play.m.special?.stage === 'fly' || __play.m.phase === 'goal', null, { timeout: 8000 }); await wait(250); await shot('08fly');
await pg.evaluate(() => sim(3, (p) => p.state === 'goal')); await wait(900); await shot('09goal'); console.log('スコア', JSON.stringify(await pg.evaluate(() => [__play.m.score, __play.state])));
await pg.evaluate(() => sim(8, (p) => p.state === 'replay', { bot: false })); await wait(900); await shot('10replay'); await pg.touchscreen.tap(W / 2, H / 2); await wait(300);
// 守る
await pg.evaluate(() => { __play.endGoal(); sim(3); const m = __play.m; m.special = null; m.penalty(1); }); await pg.waitForFunction(() => __play.m.special?.stage === 'aim', null, { timeout: 15000 }); await touch('touchStart', [[W * 0.66, H * 0.5]]); await touch('touchMove', [[W * 0.7, H * 0.45]]); await wait(500); await shot('11save'); await touch('touchEnd', []);
await pg.evaluate(() => sim(9, null)); await pg.evaluate(() => __play.pause()); await wait(400); await shot('12pause'); console.log('停止', await pg.evaluate(() => __play.paused));
if (await pg.evaluate(() => __play.paused)) await pg.locator('.dlg .btn').first().tap();
await pg.evaluate(() => { const p = __play; p.m.clock = p.m.halfSec - 1; sim(40, (q) => q.panel); }); await wait(1800); await shot('13half'); await pg.locator('.dlg .btn').last().tap(); await wait(500);
await pg.evaluate(() => { const p = __play; p.m.clock = p.m.halfSec - 1; sim(40, (q, m) => m.phase === 'end' || m.phase === 'break'); }); await pg.waitForFunction(() => __play.panel, null, { timeout: 15000 }); await wait(500); await shot('14result');
console.log('エラー', bad.length, bad.slice(0, 4).join('\n')); await close();
