// クラブの強化: 施設、ファン、スポンサー、コーチ、絆、型の熟練、特別特訓
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/modes/career.js';
import * as W from '../src/modes/world.js';
import { CLUBS, overall, squadOf, teamById } from '../src/data/teams.js';
import { mindOf } from '../src/data/traits.js';
import { apt } from '../src/data/roles.js';
import { Match } from '../src/sim/match.js';
import { farIds, farSquad } from '../src/modes/far.js';
const kit = teamById('sak').home, make = (seed = 5) => C.createClub({ name: 'テスト', short: 'テスト', kit, away: kit, seed }), id = (c, i) => c.squad.find((p) => p.id === i);
const same = (c) => assert.deepEqual(JSON.parse(JSON.stringify(c)), c);

test('強化: 7つの施設は6段目まで広がり、段ごとに効き目が増える', () => {
  const c = make(); c.money = 1e7; assert.equal(Object.keys(C.FAC).length, 7);
  for (const k in C.FAC) { const f = C.FAC[k], seen = new Set([f.fx(1)]); assert.equal(f.cost.length, 6); for (let n = 2; n <= 6; n++) { assert.ok(C.build(c, k)); assert.equal(c.fac[k], n); assert.ok(!seen.has(f.fx(n)) && !/undefined|NaN/.test(f.fx(n)), f.fx(n)); seen.add(f.fx(n)); } assert.equal(C.build(c, k), false); assert.equal(C.facName(c, k), f.top); }
});
test('強化: スポンサーは3社から1社。選ばずに始めると、安定した会社に決まる', () => {
  const c = make(6); assert.equal(c.spon.list.length, 3); assert.equal(c.spon.list[0], 'calm'); const k = c.spon.list[1], m = c.money, v = C.sponPay(c, k); assert.ok(C.pickSpon(c, k)); assert.equal(c.money, m + v.base); assert.equal(C.pickSpon(c, 'calm'), false, '選び直せない');
  const d = make(6); C.finishMatch(d, { my: 1, op: 0 }); assert.equal(d.spon.k, 'calm'); assert.ok(C.sponPay(d, 'calm').base > v.base);
  for (const q in C.SPON) if (q !== 'calm') { const e = make(7); e.spon.list = ['calm', q]; assert.ok(C.pickSpon(e, q)); const g = e.spon.got; for (const i of e.order) Object.assign(id(e, i), { home: 1 }); id(e, e.order[1]).star = 'kan'; while (C.nextFixture(e)) C.finishMatch(e, { my: 4, op: 0, goals: { me: Array(4).fill({ i: 5, a: 4 }), op: [] } }); C.endSeason(e); assert.ok(e.spon.got > g, q); same(e); }
});
test('強化: コーチを雇うと育ちが早まり、席は練習場で増える。引退した選手も候補になる', () => {
  const c = make(8); c.money = 1e6; const l = C.coachPool(c); assert.equal(l.length, 3); assert.deepEqual(C.coachPool(c), l, '同じ年なら同じ顔ぶれ'); assert.ok(C.hire(c, l[0].id)); assert.equal(C.hire(c, l[1].id), false, '席は1つ'); c.fac.tr = 3; assert.ok(C.hire(c, l[1].id)); assert.equal(C.coachPool(c).length, 1); C.fire(c, l[0].id); assert.equal(c.coach.length, 1); assert.equal(C.coachPool(c).length, 1, '別れた先生は、その年は戻らない');
  const xp = (k) => { const q = make(9); q.money = 1e6; q.squad.forEach((p) => { p.pot = 99; p.xp = 0; p.age = 23; }); if (k) q.coach = [{ id: 'x', name: 'x', k, lv: 5 }]; C.finishMatch(q, { my: 1, op: 0, ratings: Array(7).fill(5) }); return q.squad.filter((p) => p.pos === 'FW').reduce((a, p) => a + p.xp, 0); }; assert.ok(xp('atk') > xp() * 1.2); assert.equal(xp('def'), xp());
  const o = make(10), p = id(o, o.order[5]); p.age = 40; p.tot.ap = 80; p.s.ap = 7; while (C.nextFixture(o)) C.finishMatch(o, { my: 1, op: 0 }); C.endSeason(o); assert.ok(o.obs.some((x) => x.name === p.name && x.ob)); C.closeSeason(o); o.money = 1e5; assert.ok(C.coachPool(o).some((x) => x.ob)); assert.ok(C.hire(o, 'ob' + p.id)); same(o);
});
test('強化: いっしょに戦うと絆が深まり、点と助けの2人は早い。試合にも持ちこまれる', () => {
  const c = make(11), [a, b, d] = [4, 5, 1].map((i) => id(c, c.order[i])); for (let y = 0; y < 3; y++) { while (C.nextFixture(c)) C.finishMatch(c, { my: 1, op: 0, goals: { me: [{ i: 5, a: 4 }], op: [] } }); C.endSeason(c); c.squad.forEach((p) => { p.age = 24; p.con = 3; }); C.closeSeason(c); c.order = c.order.slice(); if (![a, b, d].every((p) => c.order.includes(p.id))) break; }
  assert.ok(C.bondPt(c, a.id, b.id) > C.bondPt(c, a.id, d.id)); assert.ok(C.bonds(c).length > 3); const t = C.myTeam(c); assert.ok(Object.keys(t.bond).length > 3 && t.deep >= 1 && t.plus > 0); for (const k in t.bond) assert.match(k, /^[0-6]-[0-6]$/);
  const m = new Match({ teams: [t, teamById('sak')].map((x) => ({ ...x, players: x.squad || squadOf(x) })), user: 0, level: 1, seed: 1 }); const [i, j] = Object.keys(t.bond)[0].split('-').map(Number); assert.ok(m.bondOf(m.players[i], m.players[j]) > 0); assert.equal(m.bondOf(m.players[7], m.players[8]), 0);
  c.squad = c.squad.filter((p) => p !== a); C.autoPick(c); C.tidyDeep(c); assert.ok(!Object.keys(c.bond).some((k) => k.split('-').includes(String(a.id))), 'いなくなった選手の絆は残らない');
});
test('強化: 同じ型で戦うほど熟練が深まり、型を変えると、その型の分だけになる', () => {
  const c = make(12); assert.equal(C.formLv(c), 0); const p0 = C.power(c); for (let i = 0; i < 7; i++) C.finishMatch(c, { my: 1, op: 0 }); assert.ok(C.formLv(c) >= 1 && C.styleLv(c) >= 1); assert.ok(C.plus(c) > 0); const f = c.form; c.form = '3-2-1'; assert.equal(C.formLv(c), 0); c.form = f; assert.ok(C.formLv(c) >= 1); assert.ok(Number.isFinite(p0)); assert.ok(C.masLv(90) === 5 && C.masLv(0) === 0);
});
test('強化: 特別特訓は数節で終わり、効き目が残る', () => {
  for (const k in C.PROJ) for (let seed = 1; seed < 6; seed++) {
    const c = make(20 + seed); c.money = 1e6; const p = c.squad.find((q) => q.pos !== 'GK' && C.PROJ[k].ok(q) && (!C.PROJ[k].list || C.PROJ[k].list(q).length)); if (!p) continue; const x = C.PROJ[k].list?.(p)[0][0], was = { wf: p.wf, pot: p.pot }; assert.ok(C.startProj(c, p, k, x), k); assert.equal(C.startProj(c, p, k, x), false, '同じ選手は1つだけ'); let n = 0, t = [];
    while (!t.length) { const o = C.finishMatch(c, { my: 1, op: 0 }); if (!o.cup) n++; t = o.deep.proj; } assert.equal(n, mindOf(p) === 'craft' ? 2 : 3); assert.equal(c.proj.length, 0); same(c);
    if (k === 'weak') assert.equal(p.wf, was.wf + 1); if (k === 'pot') assert.ok(p.pot >= was.pot + 3 && p.lim === 1); if (k === 'role') assert.equal(apt(p, x), 3); if (k === 'ps') assert.equal(p.ps, x); if (k === 'trait') { assert.ok(p.pick.length >= 1); assert.ok(C.learn(c, p, p.pick[0])); }
  }
});
test('強化: ファンは勝つほど増え、上の部へ行くほど多くなる', () => {
  const c = make(13), f0 = c.fans; for (let y = 0; y < 3; y++) { while (C.nextFixture(c)) C.finishMatch(c, { my: 3, op: 0, show: 3 }); C.endSeason(c); C.closeSeason(c); } assert.ok(c.fans > f0 * 3 && C.fanRank(c) > 2, String(c.fans)); const d = make(13); while (C.nextFixture(d)) C.finishMatch(d, { my: 0, op: 3 }); assert.ok(d.fans > 0 && d.fans < c.fans);
});
test('強化: 強化の仕組みがなかった版（4部まで、施設3つ）のセーブを、そのまま続けられる', () => {
  const c = make(14); while (C.nextFixture(c)) C.finishMatch(c, { my: 2, op: 0 }); C.endSeason(c); C.closeSeason(c); assert.equal(c.div, 4); C.finishMatch(c, { my: 1, op: 0 }); const o = JSON.parse(JSON.stringify(c)); for (const k of ['fans', 'spon', 'coach', 'obs', 'cut', 'bond', 'mas', 'proj']) delete o[k]; for (const k of ['md', 'an', 'sc', 'sh']) delete o.fac[k]; delete o.far.out;
  for (const t of Object.keys(o.w.div)) if (o.w.div[t] === 5) { delete o.w.div[t]; delete o.w.sq[t]; } const gone = CLUBS.filter((t) => !(t.id in o.w.div)); assert.equal(gone.length, 8); const u = C.upgrade(o), w = JSON.stringify(u); C.upgrade(u); assert.equal(JSON.stringify(u), w, '2回かけても変わらない');
  for (const d of [1, 2, 3, 4, 5]) assert.equal(Object.values(u.w.div).filter((x) => x === d).length + (u.div === d ? 1 : 0), 8); assert.ok(gone.every((t) => { const l = u.w.sq[t.id]; return l.length === 7 && l.reduce((a, p) => a + overall(p), 0) / 7 < 47; }), '新しいクラブは5部から'); while (C.nextFixture(u)) C.finishMatch(u, { my: 0, op: 1 }); C.endSeason(u); assert.equal(u.div, 5, '4部からも降格がある'); C.closeSeason(u); same(u); assert.equal(farIds(0).length, 10); assert.equal(farSquad(u, 'k9').length, 7);
});
test('強化: 出来事はどれも、どちらを選んでも結果が出る', () => {
  for (const k in C.EVENTS) for (const s of ['a', 'b']) { const c = make(15); c.season = 3; c.fac.sh = 3; c.money = 5000; const e = C.EVENTS[k]; c.squad.forEach((p, i) => { p.age = i % 2 ? 33 : 19; p.tot.ap = 40; p.con = i % 3 ? 1 : 2; p.cond = -1; for (const q in p.st) if (i % 3 === 0) p.st[q] = Math.min(99, p.st[q] + 8); }); if (k === 'foe') c.foe.id = C.nextFixture(c).op; const l = e.who?.(c); if (l && !l.length) continue; c.ev = { k, id: l ? l[0].id : null }; assert.ok(!/undefined/.test(JSON.stringify(C.eventText(c))), k); const t = C.answerEvent(c, s); assert.ok(typeof t === 'string' && !/undefined/.test(t), k + s); assert.ok(Number.isFinite(c.money) && Number.isFinite(c.fans)); same(c); }
});
test('強化: 名手の望みに、新しい施設とファンの数もある', () => { const c = make(16), a = (k, n) => W.wishText({ wish: [k, n] }); for (const k of ['md', 'an', 'sc', 'sh', 'fan']) { assert.ok(!/undefined/.test(a(k, 3)), k); assert.equal(W.wishOk(c, { wish: [k, 5] }), false); } c.fans = 1e6; assert.ok(W.wishOk(c, { wish: ['fan', 7] })); });
