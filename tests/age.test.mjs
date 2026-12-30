// 年齢と育ち方: 20代前半で伸びきらず、27歳ごろに頂点が来て、30代は脚から落ちる
import test from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../src/modes/career.js'; import { ceil } from '../src/modes/grow.js'; import { later, peakAt, rising, yearly } from '../src/data/age.js'; import { capNow, capOf, keysOf } from '../src/data/stat.js'; import { overall, teamById } from '../src/data/teams.js';
const kit = teamById('sak').home, club = (seed) => C.createClub({ name: 'テスト', short: 'テスト', kit, away: kit, seed });
test('年齢: 特訓を続けても20代前半では伸びきらず、いちばん強い年は20代後半に集まる', () => {
  const q = {}, top = []; for (let s = 1; s <= 5; s++) { const c = club(s * 13), h = {}; for (let y = 0; y < 14; y++) {
    while (C.nextFixture(c)) { for (const p of c.squad) if (p.pick) C.learn(c, p, p.pick[0]); C.autoPick(c); C.simulate(c); for (const id of c.order) { const p = c.squad.find((x) => x.id === id); for (const k of keysOf(p)) { const v = C.trainCost(p, k); if (v && v < c.money * 0.2) { c.money -= v; C.train(p, k); } } } }
    for (const p of c.squad) { const a = (q[p.age] ??= [0, 0]); a[0]++; a[1] += overall(p) >= ceil(p); (h[p.id] ??= []).push([p.age, overall(p)]); } C.endSeason(c); for (const p of c.squad) p.con = 3; C.closeSeason(c); }
    for (const l of Object.values(h)) if (l.length >= 9 && l[0][0] <= 20) { const m = Math.max(...l.map((x) => x[1])); top.push(l.find((x) => x[1] === m)[0]); } }
  const rate = (a, b) => { let n = 0, f = 0; for (let i = a; i <= b; i++) if (q[i]) { n += q[i][0]; f += q[i][1]; } return f / n; }, mid = top.sort((a, b) => a - b)[top.length >> 1];
  console.log('# 伸びきり 20歳まで', rate(16, 20).toFixed(2), '21〜23', rate(21, 23).toFixed(2), '27〜30', rate(27, 30).toFixed(2), '頂点の真ん中', mid, '人数', top.length); assert.ok(rate(16, 20) < 0.08 && rate(21, 23) < 0.4 && rate(27, 30) > 0.7); assert.ok(mid >= 24 && mid <= 28);
});
test('年齢: 特訓の上限は年ごとに上がり、頂点の年にいちばん高くなる。早熟は早く、晩成とキーパーは遅い', () => {
  const p = club(3).squad.find((x) => x.pos === 'MF'); p.gt = 'std'; p.pot = 80; const l = [17, 19, 21, 23, 25, 27, 29].map((a) => { p.age = a; return capNow(p, keysOf(p)[0]); }); for (let i = 1; i < l.length; i++) assert.ok(l[i] >= l[i - 1], l.join()); assert.ok(l[0] < l.at(-1) - 8); assert.equal(l[5], capOf(p, keysOf(p)[0]));
  const at = (o) => peakAt({ pos: 'MF', gt: 'std', ...o }); assert.ok(at({ gt: 'early' }) < at({}) && at({}) < at({ gt: 'late' }) && at({}) < at({ pos: 'GK' })); assert.equal(later({ pos: 'MF', age: 30 }), 0); assert.ok(rising({ pos: 'MF', age: 23 }));
});
test('年齢: 30代は脚から先に落ち、読みとパスは後まで残る', () => {
  const sum = (k, a, b) => { let v = 0; for (let i = a; i <= b; i++) v += yearly({ pos: 'MF', gt: 'std', age: i }, k); return v; }; assert.ok(sum('top', 29, 33) <= -6 && sum('rea', 29, 33) > 0 && sum('tec', 29, 33) > sum('top', 29, 33)); assert.ok(sum('rea', 34, 38) < 0); assert.equal(sum('top', 18, 28), 0);
});
test('年齢: 前の版で伸びきっていた若い選手にも、1度だけ伸びしろが戻る', () => {
  const c = club(5); C.finishMatch(c, { my: 1, op: 0 }); delete c.ag; for (const p of c.squad) { p.age = 21; p.gt = 'std'; p.pot = overall(p); } const o = c.squad.map(overall), n = C.upgrade(JSON.parse(JSON.stringify(c))); n.squad.forEach((p, i) => { assert.equal(overall(p), o[i]); assert.ok(p.pot >= overall(p) + 4); }); const m = C.upgrade(JSON.parse(JSON.stringify(n))); assert.deepEqual(m.squad, n.squad);
});
