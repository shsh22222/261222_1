// ストア用の画像を撮る（1290x2796）: node tools/store-shots.mjs [a|b|c]（省略すると全部）
import { open, PRELUDE, root } from './lib.mjs';
const part = process.argv[2] || 'abc', { pg, bad, close } = await open({ w: 430, h: 932, dpr: 3 }), wait = (t) => pg.waitForTimeout(t), shot = (n) => pg.screenshot({ path: `${root}/docs/store/${n}.jpg`, type: 'jpeg', quality: 86, timeout: 60000 });
await pg.evaluate(PRELUDE); await pg.evaluate(() => { __app.R.setQuality('high'); });
const start = async (me, op, venue) => { await pg.evaluate(async ([me, op, venue]) => { const s = await import('/src/ui/screens.js'); __app.data.tut = true; __app.data.last = { me, op, venue }; s.startQuick(__app, 1); }, [me, op, venue]); await pg.waitForFunction(() => window.__play && !__play.dead && __play.t > 0, null, { timeout: 20000 }); await pg.evaluate(() => { __play.begin(); sim(2); }); };
const freeze = () => pg.evaluate(() => { const p = __play; p.__f = p.frame; p.frame = () => {}; }), step = (n) => pg.evaluate((n) => { for (let i = 0; i < n; i++) (__play.__f || __play.frame).call(__play, 1 / 60); }, n);
const pose = (x, z) => pg.evaluate(([x, z]) => { const m = __play.m, p = m.players[5]; m.special = null; m.set = null; m.phase = 'play'; m.pt = 1; p.x = x; p.z = z; m.ball.reset(x, z); m.owner = p; m.last = p; m.setCtrl(p); p.prot = 3; m.gauge[0] = 1; m.cut(); const g = m.gkOf(1); g.st = { ...g.st, gk: 1 }; }, [x, z]);
if (part.includes('a')) {
await start('jpn', 'bra', 'sunset'); await freeze(); await pose(-5, -14); await step(3); await pg.evaluate(() => { __play.m.press('zone'); }); await step(130);
await pg.evaluate(() => { const v = __play.view, P = (x, y, z) => { const r = v.rig.project(x, y, z); return [(r.x * 0.5 + 0.5) * innerWidth, (-r.y * 0.5 + 0.5) * innerHeight]; }, a = P(__play.m.ball.x, 0.2, __play.m.ball.z), b = P(2.7, 2, -34), pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24, k = Math.sin(t * Math.PI) * 44; pts.push([a[0] + (b[0] - a[0]) * t + k, a[1] + (b[1] - a[1]) * t]); } __play.input.stroke = { id: 0, pts, t: performance.now() - 300 }; __play.input.preview(); }); await step(2); await wait(400); await shot('01-draw');
await pg.evaluate(() => { for (const q of __play.m.players) if (q.team === 1 && !q.gk) { q.x = -14; q.z = -6; } __play.input.shootStroke(); }); for (let i = 0; i < 60; i++) { await step(4); if (await pg.evaluate(() => __play.state === 'goal')) break; } await step(100); await wait(700); await shot('02-goal');
await pg.evaluate(() => { const p = __play; p.frame = p.__f; });
}
if (part.includes('b')) {
await start('hao', 'tei', 'day'); await pg.evaluate(() => sim(30, (p, m) => m.phase === 'play' && m.owner?.team === 0 && m.owner.z < -6 && m.owner.z > -18 && m.pt > 2)); await freeze(); await step(2); await wait(300); await shot('03-play');
await pg.evaluate(() => { __play.m.special = null; __play.m.penalty(1); }); await step(110); await pg.evaluate(() => { __play.m.saveAim = { x: 1.9, y: 1.5 }; }); await step(6); await wait(300); await shot('04-save'); await pg.evaluate(() => { __play.frame = __play.__f; });
}
if (part.includes('c')) {
await pg.evaluate(async () => { const C = await import('/src/modes/career.js'), d = __app.data; d.coins = 5230; d.club = C.createClub({ name: '港南ウェーブ', short: '港南', kit: { pat: 'sash', c1: '#1d8a54', c2: '#ffffff', shorts: '#ffffff', socks: '#1d8a54', num: '#ffffff' }, away: { pat: 'plain', c1: '#f7f7f3', c2: '#1d8a54', shorts: '#f7f7f3', socks: '#1d8a54', num: '#17181c' }, seed: 5 }); C.finishDay(d.club, 2, 1, null); C.finishDay(d.club, 1, 1, null); __app.go('home'); }); await wait(1500); await shot('05-club');
await start('fra', 'ger', 'rain'); await pg.evaluate(() => sim(40, (p, m) => m.phase === 'play' && m.owner?.team === 0 && m.owner.z < -4 && m.pt > 2)); await freeze(); await step(2); await wait(300); await shot('06-night');
}
console.log('エラー', bad.length, bad.slice(0, 3).join('\n')); await close();
