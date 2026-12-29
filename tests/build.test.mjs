// クラブ強化: 施設の形とクラブの色、移籍の駆け引き
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/modes/career.js';
import * as D from '../src/modes/deal.js';
import * as W from '../src/modes/world.js';
import { overall, squadOf, teamById } from '../src/data/teams.js';
import { STARS } from '../src/data/stars.js';
import { Match } from '../src/sim/match.js';
const kit = teamById('sak').home, make = (seed = 5) => C.createClub({ name: 'テスト', short: 'テスト', kit, away: kit, seed });
const go = (c, w) => { for (const k in C.FORM) { c.fac[k] = 4; for (const x in C.FORM[k]) if (C.FORM[k][x].w === w) assert.ok(C.setForm(c, k, x)); } };

test('強化: 施設の形は4段目から2つに1つ。初めは無料で、建て替えは有料。どの道にも3つ以上ある', () => {
  const c = make(); c.money = 1e6; assert.equal(C.setForm(c, 'st', 'a'), false, 'まだ選べない'); const n = {};
  for (const k in C.FAC) for (const x of ['a', 'b']) { n[C.FORM[k][x].w] = (n[C.FORM[k][x].w] || 0) + 1; } assert.ok(Object.keys(C.WAY).every((w) => n[w] >= 3)); for (const k in C.FORM) assert.notEqual(C.FORM[k].a.w, C.FORM[k].b.w);
  c.fac.st = 4; const m = c.money; assert.ok(C.setForm(c, 'st', 'a')); assert.equal(c.money, m); const v = C.formCost(c, 'st'); assert.ok(v > 0 && C.setForm(c, 'st', 'b')); assert.equal(c.money, m - v); assert.equal(C.setForm(c, 'st', 'b'), false);
});
test('強化: 部品がそろうほど道が深まり、試合の動きに出る。相手や道のないクラブには何も足さない', () => {
  for (const w in C.WAY) {
    const c = make(); c.money = 1e6; assert.equal(C.wayLv(c, w), 0); assert.deepEqual(C.wayFx(c), {}); go(c, w); const a = C.wayLv(c, w); assert.ok(a >= 1); c.coach.push({ id: 'x', k: C.WAY[w].coach, lv: 1 }); c.spon.k = C.WAY[w].spon[0]; for (const p of c.squad) { p.home = 1; p.star = STARS[0].id; } c.season = 9; c.way.s = [[9, 5]]; assert.equal(C.wayLv(c, w), 3);
    assert.equal(C.canDeepen(c, w), true); assert.ok(C.deepen(c, w) && C.deepen(c, w)); assert.equal(C.wayLv(c, w), 5); assert.equal(C.canDeepen(c, w), false); c.way.f = {}; c.coach = []; c.spon.k = 'x'; for (const p of c.squad) { p.home = 0; delete p.star; p.got = 9; } c.way.s = []; assert.equal(C.wayLv(c, w), 2, '極めた分は残る');
  }
  const c = make(); c.money = 1e6; go(c, 'grow'); const t = C.myTeam(c), op = teamById('sak'), m = new Match({ teams: [{ ...t, players: squadOf(t) }, { ...op, players: squadOf(op) }], user: 0, seed: 1, halfSec: 60 }), o = new Match({ teams: [{ ...t, way: {}, players: squadOf(t) }, { ...op, players: squadOf(op) }], user: 0, seed: 1, halfSec: 60 }); assert.ok(m.fx[0].tire < o.fx[0].tire && m.fx[0].tire >= 0.25); assert.deepEqual(m.fx[1], o.fx[1]);
});
test('移籍: 相手の事情で値段が変わり、半年で入れ替わる。理由が必ず見え、控えめな額でもまとまる', () => {
  const c = make(7); let good = 0, all = 0, moved = 0; const l = C.market(c, { div: 5 }), a = l.map((x) => D.dealRate(c, x.p, x.club));
  for (const x of l) { const y = D.why(c, x.p, x.club), m = D.dealRate(c, x.p, x.club); all++; if (m < 0.95) { good++; assert.ok(y.some((q) => q.good)); } if (m !== 1) assert.ok(y.length); assert.ok(m >= 0.5 && m <= 1.6); } assert.ok(good > 0 && good < all * 0.6, `安い選手 ${good}/${all}`);
  while (c.day < 3) C.finishMatch(c, { my: 1, op: 0 }); l.forEach((x, i) => { if (D.dealRate(c, x.p, x.club) !== a[i]) moved++; }); assert.ok(moved > 0);
});
test('移籍: 交換のオファーは同じ位置の1人が来て、両方のクラブの人数が変わらない。売るほど次は安くなる', () => {
  let n = 0; for (let s = 1; s < 40 && n < 4; s++) { const c = make(s), p = c.squad.find((q) => !c.order.includes(q.id) && q.pos !== 'GK'); C.setSale(c, p, true); const o = C.offersFor(c, p).find((x) => x.q); if (!o) continue; n++; const q = C.swapOf(c, o), k = c.squad.length, m = c.money, g = D.glut(c); assert.equal(q.ro, p.ro); assert.ok(C.acceptOffer(c, o)); assert.equal(c.squad.length, k); assert.equal(c.money, m + o.fee); assert.ok(c.squad.some((x) => x.name === q.name)); assert.equal(c.w.sq[o.club].length, 7); assert.ok(D.glut(c) < g); assert.deepEqual(JSON.parse(JSON.stringify(c)), c); }
  assert.ok(n >= 3, '交換の数 ' + n);
});
test('強化: 前の版のセーブでも続けられ、増える保存量は小さい', () => {
  const c = make(); delete c.way; c.fac.tr = 5; const d = C.upgrade(JSON.parse(JSON.stringify(c))); assert.ok(d.way); assert.equal(C.formOf(d, 'tr'), undefined); assert.match(C.tip({ ...d, spon: { ...d.spon, k: 'calm' }, wd: { ...d.wd, rep: null } }).t, /.+/); assert.ok(JSON.stringify(d.way).length < 300);
});
