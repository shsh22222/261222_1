// 異能: 自動で作る選手の一芸。足した名前、位置を頼むスカウト、図鑑
import test from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../src/modes/career.js'; import * as W from '../src/modes/world.js'; import { ARCS, arcNick, arcOf, quirk } from '../src/data/arc.js'; import { MORE } from '../src/data/names.js';
import { RNG } from '../src/core/math.js'; import { ROLES, detail } from '../src/data/roles.js'; import { STARS } from '../src/data/stars.js'; import { TRAITS } from '../src/data/traits.js'; import { makePlayer, overall, squadOf, teamById, CLUBS } from '../src/data/teams.js';
const kit = teamById('sak').home, club = (seed = 5) => C.createClub({ name: 'テスト', short: 'テスト', kit, away: kit, seed });
const gen = (i, region = 'jp') => { const r = new RNG(i * 77 + 5); return detail(makePlayer(r, { pos: ['GK', 'DF', 'MF', 'FW'][i % 4], str: 60 + (i % 30), region, num: 1 + (i % 40) })); };

test('異能: 48種あり、8つの位置のそれぞれに6種以上。呼び名は144個すべて違う', () => {
  assert.equal(ARCS.length, 48); assert.equal(new Set(ARCS.map((a) => a.id)).size, 48); const n = ARCS.flatMap((a) => a.nicks); assert.equal(new Set(n).size, 144); for (const s of STARS) assert.ok(!n.includes(s.nick), s.nick);
  for (const k in ROLES) assert.ok(ARCS.filter((a) => a.ro.includes(k)).length >= 6, k); for (const a of ARCS) for (const t of a.tr) for (const k of a.ro) assert.ok(ROLES[k].pos.some((x) => TRAITS[t].pos.includes(x)), `${a.id} ${t} ${k}`);
});
test('異能: 総合は変えず、得意なほうへ能力の形が動く。付くのは2割ほどで、いつも同じ', () => {
  let n = 0, moved = 0; for (let i = 0; i < 2000; i++) { const p = gen(i), o = overall(p), st = { ...p.st }; quirk(p); if (!p.arc) { assert.deepEqual(p.st, st); continue; } n++; const a = arcOf(p); assert.equal(overall(p), o); assert.ok(a.ro.includes(p.ro) && a.nicks.includes(arcNick(p))); assert.equal(quirk(gen(i)).arc, p.arc);
    if (a.tilt) { const k = a.tilt.indexOf(Math.max(...a.tilt)), s = ['spd', 'sht', 'pas', 'dri', 'def'][k]; moved += p.st[s] > st[s]; } else moved++; }
  assert.ok(n > 340 && n < 540, '人数 ' + n); assert.ok(moved > n * 0.93, `${moved}/${n}`);
});
test('異能: 経営の中で出会え、特技を持ち、迎えると図鑑に残る。セーブにも残る', () => {
  const c = club(3); let seen = 0, all = 0; for (let y = 0; y < 2; y++) { while (C.nextFixture(c)) { C.finishMatch(c, { my: 1, op: 1 }); for (const p of c.scout) if (p) { all++; if (p.arc) { seen++; assert.ok(p.tr.includes(arcOf(p).tr[0])); } } } C.endSeason(c); C.closeSeason(c); } assert.ok(seen > all * 0.1 && seen < all * 0.4, `${seen}/${all}`);
  const i = [0, 1, 2].find((k) => c.scout[k]), p = c.scout[i], b = W.arcs(c); p.arc = ARCS.find((a) => !W.hadArc(c, a.id)).id; if (c.squad.length >= C.SQUAD_MAX) c.squad.pop(); C.sign(c, i); assert.equal(W.arcs(c), b + 1); const u = C.upgrade(JSON.parse(JSON.stringify(c))); assert.equal(W.arcs(u), b + 1); assert.equal(u.squad.at(-1).arc, p.arc);
});
test('スカウト: 位置を頼むと、その位置の選手を連れてくる', () => {
  for (const k of Object.keys(ROLES)) { const c = club(7); c.money = 1e6; assert.ok(W.sendTrip(c, 'eu', k)); while (c.wd.trip) C.finishMatch(c, { my: 1, op: 1 }); const l = c.wd.rep.list.filter((x) => x.p); assert.ok(l.length && l.every((x) => x.p.ro === k), k); }
});
test('名前: 足した姓は重ならず、固定のクラブの顔ぶれは変わらない', () => {
  for (const k in MORE) assert.equal(new Set(MORE[k]).size, MORE[k].length, k); const extra = new Set(Object.values(MORE).flat()); for (const t of CLUBS) for (const p of squadOf(t)) assert.ok(!extra.has(p.name), p.name);
  let n = 0; for (let i = 0; i < 400; i++) n += extra.has(gen(i).name); assert.ok(n > 60, '足した名前が出る ' + n);
});
test('前の版のセーブ: 名前を改めた名手は新しい名前になり、力は変わらない。便りは1度だけ', () => {
  const c = club(6), s = STARS.find((x) => x.id === 'gal'); C.finishMatch(c, { my: 1, op: 0 }); C.join(c, W.starPlayer(s), 3).name = '前の名前'; c.cx = 1; const v = c.squad.map(overall), n = C.upgrade(JSON.parse(JSON.stringify(c))); assert.equal(n.squad.at(-1).name, s.name); assert.deepEqual(n.squad.map(overall), v);
  const hit = (x) => x.news.filter((e) => e.t.includes('200人に増えた')).length; assert.equal(hit(n), 1); assert.equal(hit(C.upgrade(JSON.parse(JSON.stringify(n)))), 1);
});
