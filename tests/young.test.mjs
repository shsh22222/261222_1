// 名手と若手の基準: 若手は年齢なりの力から始まって大きく伸び、名手はふつうの選手よりはっきり強い
import test from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../src/modes/career.js'; import * as W from '../src/modes/world.js'; import { fitAge, sprout } from '../src/modes/young.js'; import { ageTop, later } from '../src/data/age.js'; import { RNG } from '../src/core/math.js';
import { STARS } from '../src/data/stars.js'; import { makePlayer, overall, teamById } from '../src/data/teams.js'; import { move } from '../src/data/stat.js';
const kit = teamById('sak').home, club = (seed) => C.createClub({ name: 'テスト', short: 'テスト', kit, away: kit, seed }), avg = (l) => l.reduce((a, b) => a + b, 0) / l.length;
test('若手: どんなに強いクラブでも、16〜18歳の力は年齢なりで、伸びしろが大きく残る', () => {
  const r = new RNG(5), pots = []; for (let i = 0; i < 300; i++) { const p = makePlayer(r, { pos: r.pick(['GK', 'DF', 'MF', 'FW']), str: r.int(76, 92), num: 20 }); p.age = r.int(16, 18); sprout(r, p, overall(p) + r.int(10, 30)); assert.ok(overall(p) <= ageTop(p) + 4, `${p.age}歳 ${overall(p)}`); assert.ok(p.pot - overall(p) >= 14); pots.push(p.pot); }
  assert.ok(Math.max(...pots) - Math.min(...pots) >= 9, '才能に開きがある'); const q = makePlayer(r, { pos: 'MF', str: 42, num: 20 }), o = overall(q); q.age = 17; sprout(r, q, o + 15); assert.equal(overall(q), o, '弱い部の若手は変わらない');
});
test('若手: 1部で何年戦っても、クラブに入る10代が完成していることはない', () => {
  for (let seed = 1; seed <= 3; seed++) { const c = club(seed * 7); c.div = 1; c.fac.yt = c.fac.sc = 5; for (const p of c.squad) move(p, 42); let n = 0; for (let y = 0; y < 3; y++) { c.money = 1e5; while (C.nextFixture(c)) { if (!c.wd.trip) W.sendTrip(c, 'eu'); C.finishMatch(c, { my: 1, op: 0 }); for (const p of [...c.scout, ...(c.wd.rep?.list || []).map((x) => x.p)]) if (p && p.age <= 19) { n++; assert.ok(overall(p) <= 82 && C.room(p) !== 'なし', `${p.age}歳 ${overall(p)}/${p.pot}`); } }
    C.endSeason(c); for (const p of c.rv.youth) { n++; assert.ok(overall(p) <= 75 && p.pot - overall(p) >= 12, `下部組織 ${p.age}歳 ${overall(p)}/${p.pot}`); } for (const p of c.squad) p.con = 3; C.closeSeason(c); for (const id in c.w.sq) for (const p of c.w.sq[id]) if (!p.star && p.age <= 19) assert.ok(overall(p) <= 80, `${id} ${p.age}歳 ${overall(p)}`); } assert.ok(n > 10); }
  const p = { age: 18, pos: 'MF' }; fitAge(p, 90); assert.ok(p.age >= 23 && p.age <= 26);
});
test('名手: 大人は全員が力を持ち、若い名手も同じ年のふつうの選手より上。伸びきると90前後から104', () => {
  const old = STARS.filter((s) => s.age >= 23), top = old.filter((s) => s.ov >= 90); assert.ok(Math.min(...old.map((s) => s.ov)) >= 73 && avg(old.map((s) => s.ov)) >= 85 && top.length >= 18); for (const s of STARS) assert.ok(s.pot >= 88 && s.pot <= (s.g === 'le' ? 110 : 104) && s.ov <= s.pot);
  for (const s of STARS.filter((x) => x.age >= 19 && x.age < 23)) assert.ok(s.ov >= ageTop({ age: s.age }) - 4, s.name); assert.ok(new Set(STARS.map((s) => s.pot)).size >= 8);
  for (let seed = 1; seed < 12; seed++) { const c = club(seed); assert.ok(STARS.filter((s) => W.canAim(c, s)).length >= 1, '最初のクラブでも、口説ける名手がいる'); }
});
test('前の版のセーブ: 名手は新しい基準のぶん強くなり、自分の若手は弱くならず、2度は上がらない', () => {
  const c = club(4); C.finishMatch(c, { my: 1, op: 0 }); const s = STARS.find((x) => x.id === 'kum'), p = C.join(c, W.starPlayer(s), 3), q = c.squad[3]; move(p, s.ov0 - s.ov); p.pot = 74; q.age = 17; q.gt = 'std'; move(q, 84 - overall(q)); q.pot = 96; delete q.pre; c.ag = 1; const a = overall(p), b = overall(q);
  const n = C.upgrade(JSON.parse(JSON.stringify(c))), P = n.squad.find((x) => x.id === p.id), Q = n.squad.find((x) => x.id === q.id); assert.ok(Math.abs(overall(P) - a - (s.ov - s.ov0)) <= 1 && P.pot >= 96); assert.equal(overall(Q), b); assert.ok(ageTop(Q) >= b && later(Q) > 0); assert.deepEqual(C.upgrade(JSON.parse(JSON.stringify(n))).squad, n.squad);
});
