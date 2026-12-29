// 実際の画面で各モードを最後まで通す。node tests/e2e.mjs [quick|club|world|cup|pk|challenge1|challenge2|relay|resize]
import { open, PRELUDE } from '../tools/lib.mjs'; import assert from 'node:assert/strict'; import fs from 'fs';
const which = process.argv[2] || 'quick', dir = process.argv[3]; if (dir) fs.mkdirSync(dir, { recursive: true });
const { pg, bad, url, touch, close } = await open({}), wait = (t) => pg.waitForTimeout(t), shot = async (n) => { if (dir) await pg.screenshot({ path: `${dir}/${n}.png` }); };
const tap = (t) => pg.locator(`button:visible:has-text("${t}")`).last().tap({ timeout: 6000 }), data = () => pg.evaluate(() => JSON.parse(JSON.stringify(__app.data)));
await pg.evaluate(PRELUDE); await pg.evaluate(() => { __app.data.tut = true; __app.data.set.half = 60; __app.go('home'); });
const inPlay = () => pg.waitForFunction(() => window.__play && !__play.dead && __play.state !== 'over', null, { timeout: 9000 });
// 試合を最後まで進める。途中の画面は本当にボタンを押す
async function finish(name) {
  await inPlay(); await pg.evaluate(() => { if (__play.state === 'intro') __play.begin(); }); let half = 0;
  for (let i = 0; i < 40; i++) {
    const r = await pg.evaluate(() => { sim(45, (p) => !!p.panel || p.m.phase === 'break' || p.m.phase === 'end' || p.state === 'over' || (p.cfg.knockout && p.m.phase === 'break')); return [__play.state, __play.m.phase, !!__play.panel, __play.m.half]; });
    if (r[0] === 'over') { await pg.waitForFunction(() => __play.panel, null, { timeout: 6000 }); await wait(250); await shot(name); return pg.evaluate(() => ({ score: __play.m.score, half: __play.m.half, pens: __play.pens, title: document.querySelector('.dlg h2').textContent })); }
    if (r[1] === 'break') { await pg.waitForFunction(() => __play.panel || __play.m.special || __play.state === 'over', null, { timeout: 6000 }); if (r[3] === 1 && (await pg.evaluate(() => !!__play.panel))) { half++; await tap('後半へ'); } }
  }
  throw new Error(name + ' が終わらない ' + JSON.stringify(await pg.evaluate(() => [__play.state, __play.m.phase, __play.m.half, __play.busy, __play.paused])));
}
// 選手が覚醒した画面が出ていたら閉じる
const woke = async () => { await wait(150); if (await pg.locator('.rvl:not(.crown)').count()) { await wait(1200); await tap('つぎへ'); await wait(150); } };
const T = {
  async quick() { await tap('クイックマッチ'); await wait(300); await tap('このチームでいく'); await wait(300); await tap('キックオフ'); const r = await finish('quick'); console.log(r); await tap('もう一度'); await inPlay(); await pg.evaluate(() => { __play.begin(); }); await wait(300); await pg.evaluate(() => __play.pause()); await wait(200); await tap('やめて戻る'); await wait(300); const d = await data(); assert.equal(d.rec.match, 1); assert.ok(d.coins > 300); assert.equal(await pg.evaluate(() => __app.name), 'home'); await wait(400); await pg.reload(); await pg.waitForFunction(() => window.__app?.name === 'title'); assert.equal((await data()).rec.match, 1, '再読み込みしても残る'); },
  // 海外リーグの最終節から、世界一決定戦の決勝、式典、来年の舞台選びまで
  async world() {
    await pg.evaluate(async () => {
      const C = await import('/src/modes/career.js'), T = await import('/src/data/teams.js'), kit = T.teamById('sak').home; window.C = C;
      const c = (__app.data.club = C.createClub({ name: '港南ウェーブ', short: '港南', kit: { ...kit, pat: 'sash', c1: '#1d58c9', c2: '#ffffff', shorts: '#ffffff', socks: '#1d58c9', num: '#ffffff' }, away: T.teamById('sak').away, seed: 12 }));
      for (let y = 0; y < 9 && !c.far.open; y++) { for (const p of c.squad) { for (const k in p.st) if (k !== 'gk' || p.pos === 'GK') p.st[k] = 95; p.pot = 97; p.con = 3; p.age = 24; } C.autoPick(c); while (C.nextFixture(c)) C.finishMatch(c, { my: 3, op: 0 }); C.endSeason(c); if (!c.far.open) C.closeSeason(c); }
      __app.go('club');
    });
    await wait(300); assert.ok(/招待状が届いた/.test(await pg.evaluate(() => document.querySelector('.inv').innerText))); await shot('invite'); await pg.locator('.stgs button:has-text("国内の1部")').tap(); await wait(200); assert.equal((await data()).club.rv.far.next, 1); await pg.locator('.foot .btn').tap(); await wait(300); assert.equal((await data()).club.div, 1);
    await pg.locator('.door').tap(); await wait(300); await pg.locator('.stgs button:has-text("黒潮リーグ")').tap(); await wait(150); await shot('stage'); await tap('黒潮リーグに挑戦する'); await wait(300); assert.equal((await data()).club.div, 0);
    await pg.evaluate(() => { const c = __app.data.club; while (c.day < 6) C.finishMatch(c, { my: 3, op: 0 }); c.ev = null; c.bid = null; __app.go('club'); }); await wait(200);
    const big = async (n, edge) => { await tap('試合へ'); await inPlay(); assert.equal(await pg.evaluate(() => __play.m.o.edge), edge); await pg.evaluate(() => { __play.m.score = [9, 0]; }); const r = await finish(n); console.log(n, JSON.stringify(r)); await tap('次へ'); await woke(); return r; };
    await big('last', 0.1); let c = (await data()).club; assert.equal(c.nc.k, 'w'); await wait(200); await shot('finals'); await pg.evaluate(() => { const c = __app.data.club; for (let i = 0; i < 2; i++) C.finishMatch(c, { my: 2, op: 0 }); __app.go('club'); }); await wait(200);
    assert.equal((await big('final', 0.5)).title, '世界一'); await wait(1300); assert.equal(await pg.evaluate(() => __app.name), 'crown'); await shot('crown'); await tap('つぎへ'); await wait(300); const d = await data(); c = d.club; assert.ok(c.rv && c.far.n === 1 && d.ach.world && d.ach.abroad); await shot('year'); await pg.locator('.foot .btn').tap(); await wait(300); if (await pg.locator('.dlg').count()) { await tap('赤字で進む'); await wait(300); } c = (await data()).club; assert.equal(c.div, -1); assert.equal(c.rv, null);
    for (const t of ['編成', '移籍', '育成', 'クラブ']) { await tap(t); await wait(200); } await tap('移籍'); await wait(200); await tap('他クラブ'); await wait(200); assert.ok(await pg.locator('.seg button:has-text("太陽")').count()); await shot('far-market');
  },
  async club() {
    await tap('クラブをつくる'); await wait(300); await pg.locator('input[type=text]').fill('港南ウェーブ'); await tap('このクラブではじめる'); await wait(300); let n = 0, played = 0;
    const greet = async () => { await wait(1300); await pg.locator('.rvl').waitFor(); await tap('クラブに迎える'); await wait(250); };
    for (; n < 11 && !(await data()).club.rv; n++) {
      if (n % 3 !== 2) { await tap('試合へ'); const r = await finish('club' + n); played++; console.log(n + 1, JSON.stringify(r)); await tap('次へ'); await woke(); } else { await tap('結果だけ見る'); await wait(150); await tap('結果を見る'); await wait(150); await tap('次へ'); await woke(); }
      await wait(300);
    }
    let d = await data(); assert.ok(d.club.rv && n >= 8); assert.equal(d.rec.match, played); await shot('season'); await tap('2年目へ'); await wait(300); d = await data(); assert.equal(d.club.rv, null); assert.equal(d.club.season, 2); assert.equal(d.club.day, 0);
    await pg.evaluate(() => { __app.data.club.money = 9999; __app.data.coins = 500; __app.go('club'); }); const n0 = d.club.squad.length;
    await tap('移籍'); await wait(200); await tap('国内'); await wait(200); await pg.locator('button.pl').first().tap(); await wait(200); await pg.locator('.dlg .btn:has-text("獲得")').tap(); await greet(); assert.equal((await data()).club.squad.length, n0 + 1);
    await tap('他クラブ'); await wait(200); const i = await pg.evaluate(() => [...document.querySelectorAll('button.pl')].findIndex((b) => !/来てくれない|決裂/.test(b.innerText))); await pg.locator('button.pl').nth(i).tap(); await wait(200); await pg.locator('.dlg .btn:has-text("満額")').tap(); await wait(300); if (await pg.locator('.dlg').count()) { await pg.locator('.dlg .btn').first().tap(); await wait(300); } await greet(); assert.equal((await data()).club.squad.length, n0 + 2);
    await tap('放出'); await wait(200); await tap('載せる'); await wait(200); { const m = (await data()).club; await tap('売る'); await wait(200); await pg.locator('.dlg .btn:has-text("売る")').tap(); await wait(300); const q = (await data()).club; assert.ok(q.money > m.money && q.squad.length === m.squad.length - 1, '放出'); }
    // 海外: 派遣 → 報告をめくる → 本命を決める → 迎える
    await tap('海外'); await wait(200); await tap('南米'); await wait(200); assert.equal((await data()).club.wd.trip.g, 'sa'); await pg.evaluate(async () => { const C = await import('/src/modes/career.js'), c = __app.data.club; while (c.wd.trip) C.finishMatch(c, { my: 2, op: 0 }); c.ev = null; c.bid = null; __app.go('club', { tab: 'market' }); }); await wait(250);
    await tap('報告を開く'); await wait(300); for (let i = 0; i < 3; i++) { await pg.locator('.rpc').nth(i).tap(); await wait(150); } await wait(700); await shot('report'); assert.equal((await data()).club.wd.rep.open, 1); await tap('移籍の画面へ'); await wait(250);
    await pg.locator('.alb button').first().tap(); await wait(200); await tap('本命にする'); await wait(250); const aim = (await data()).club.wd.aim; assert.ok(aim); await pg.evaluate(() => { const c = __app.data.club; c.wd.st[c.wd.aim].h = 100; c.money = 9999; __app.go('club', { tab: 'market' }); }); await wait(250); await pg.locator('.aim > .btn').tap(); await wait(1500); await shot('star'); await pg.locator('.nmp button').nth(1).tap(); await wait(100); await tap('クラブに迎える'); await wait(250); assert.ok((await data()).club.squad.some((p) => p.star === aim)); const n1 = (await data()).club.squad.length;
    await tap('育成'); await wait(200); await pg.locator('button.pl').first().tap(); await wait(200); const m = (await data()).club.money; await pg.locator('.trn .btn').first().tap(); await wait(100); assert.ok((await data()).club.money < m); await pg.locator('.ply .rnd').tap(); await wait(250);
    await pg.locator('.tabs button').last().tap(); await wait(200); await tap('100コイン'); await wait(200); assert.equal((await data()).coins, 400); await pg.locator('.fac .btn').first().tap(); await wait(200); assert.equal(Object.values((await data()).club.fac).reduce((a, b) => a + b), 4);
    await wait(400); await pg.reload(); await pg.waitForFunction(() => window.__app?.name === 'title'); assert.equal((await data()).club.squad.length, n1, '再読み込みしても残る');
  },
  async cup() { await tap('世界カップ'); await wait(300); await tap('この国で出場する'); await wait(300); 
    await tap('相手の強さ'); await pg.locator('.dlg .lad button').nth(2).tap(); await tap('決定'); await wait(300); assert.equal((await data()).set.level, 2); assert.match(await pg.locator('.lvb').innerText(), /手ごわい/);
    for (let i = 0; i < 4; i++) { await pg.locator('.foot .btn.ink').tap(); await inPlay(); await pg.evaluate((i) => { if (i === 0) { const p = __play; p.cfg.forceDraw = 1; } }, i); const r = await finish('cup' + i); console.log(JSON.stringify(r)); await pg.locator('.dlg .btn').last().tap(); await wait(400); const c = (await data()).cup; if (c.out || c.champ) { assert.equal(c.rounds.at(-1).length, 1); await shot('cupend'); await tap('新しい大会に出る'); return; } assert.equal(c.round, i + 1); } },
  async pk() { await tap('PK戦'); await wait(300); await tap('このチームでいく'); await wait(300); await tap('キックオフ'); await inPlay(); await pg.evaluate(() => __play.begin()); await pg.evaluate(() => sim(14)); await wait(500); await shot('pkmid'); const r = await finish('pk'); console.log(JSON.stringify(r)); assert.ok(r.pens && r.pens[0] !== r.pens[1]); },
  async half(a, b) { const n = await pg.evaluate(() => { for (let i = 1; i <= 24; i++) __app.data.stars['x' + i] = 3; __app.go('challenge'); return document.querySelectorAll('.chs button.ch').length; }); assert.equal(n, 24); for (let i = a; i < b; i++) { await pg.evaluate((i) => { __app.go('challenge'); document.querySelectorAll('.chs button.ch')[i].click(); }, i); await tap('挑戦する'); await inPlay(); await wait(150); if (i % 4 === 0) await shot('ch' + (i + 1)); let ok = 0; for (let k = 0; k < 14 && !ok; k++) { await pg.evaluate(() => sim(40, (p) => !!p.panel || p.state === 'over')); ok = await pg.evaluate(() => __play.state === 'over'); } assert.ok(ok, `${i + 1} が終わらない`); await pg.waitForFunction(() => __play.panel, null, { timeout: 6000 }); if (i % 6 === 0) { await wait(700); await shot('chr' + (i + 1)); } console.log(i + 1, await pg.evaluate(() => document.querySelector('.dlg h2').textContent)); } },
  async challenge1() { await T.half(0, 12); }, async challenge2() { await T.half(12, 24); },
  // 一筆書き: 直接は止められ、味方を通して決め、結果から次へ進む
  async relay() {
    await pg.evaluate(() => __app.go('challenge')); await wait(300); await pg.locator('.rly').tap(); const ready = () => pg.waitForFunction(() => window.__play?.m.special?.stage === 'aim', null, { timeout: 20000 }); await ready(); await wait(400);
    const draw = async (via, end) => { const P = await pg.evaluate(([via, end]) => { const v = __play.view, S = __play.m.special, q = (x, y, z) => { const r = v.rig.project(x, y, z); return [(r.x * 0.5 + 0.5) * innerWidth, (-r.y * 0.5 + 0.5) * innerHeight]; }; return [q(S.bx, 0.2, S.bz), ...via.map((i) => q(S.mates[i].x, 0.7, S.mates[i].z)), q(...end, -34)]; }, [via, end]); await touch('touchStart', [P[0]]); for (let i = 1; i < P.length; i++) for (let k = 1; k <= 8; k++) await touch('touchMove', [[P[i - 1][0] + ((P[i][0] - P[i - 1][0]) * k) / 8, P[i - 1][1] + ((P[i][1] - P[i - 1][1]) * k) / 8]]); await touch('touchEnd', []); };
    await draw([0], [-2.8, -9]); assert.equal(await pg.evaluate(() => __play.m.special.stage), 'aim'); // ゴールまで届かない線では蹴らない
    for (let i = 0; i < 12; i++) { await draw([0], [-2.8, 1.8]); assert.equal(await pg.evaluate(() => __play.m.special.plan.key), 'A'); await pg.waitForFunction(() => __play.state !== 'play' || __play.m.special?.stage === 'aim', null, { timeout: 15000 }); if (await pg.evaluate(() => __play.state !== 'play')) break; await wait(300); }
    for (let i = 0; i < 40 && !(await pg.evaluate(() => !!document.querySelector('.dlg.res'))); i++) { await pg.touchscreen.tap(200, 300); await wait(400); }
    assert.deepEqual((await data()).relay.found, ['A']); await wait(400); await tap('別の道を探す'); await ready(); await shot('relay');
  },
  async resize() { await tap('クイックマッチ'); await wait(200); await tap('このチームでいく'); await wait(200); await tap('キックオフ'); await inPlay(); await pg.evaluate(() => { __play.begin(); sim(6); }); for (const [w, h, n] of [[844, 390, 'land'], [320, 568, 'tiny'], [820, 1180, 'tablet'], [390, 844, 'back']]) { await pg.setViewportSize({ width: w, height: h }); await wait(700); await shot('rs-' + n); assert.ok(['play', 'goal', 'replay'].includes(await pg.evaluate(() => __play.state))); } }, // 途中で点が入ることもある
};
try { await T[which](); assert.deepEqual(bad, []); console.log('OK', which); } catch (e) { console.log('NG', which, e.message.slice(0, 900), bad.slice(0, 3).join('\n')); process.exitCode = 1; await shot('ng-' + which); }
await close();
