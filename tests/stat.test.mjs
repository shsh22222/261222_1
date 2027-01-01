// 細かい能力: 1つずつが試合の別の場面で効く。上限があるので、特訓を続けても99ばかりにはならない
import test from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../src/modes/career.js'; import { FAM, PARENT, SUB, capOf, famsOf, keysOf, own, raise, shown, stepOf, sub, sync } from '../src/data/stat.js';
import { overall, squadOf, teamById } from '../src/data/teams.js'; import { STARS } from '../src/data/stars.js'; import { starPlayer } from '../src/modes/world.js'; import { F } from '../src/sim/match.js'; import { newMatch } from './balance.mjs'; import { SCENES, flat } from './hero-lab.mjs';
const kit = teamById('sak').home, club = (seed) => C.createClub({ name: 'テスト', short: 'テスト', kit, away: kit, seed });
const mk = (k, d) => { const p = flat(75); for (const f of famsOf(p)) for (const x of FAM[f]) p.st[x] = Math.round(sub(p, x)); p.st.phy = 75; p.st[k] += d; return p; };
test('能力: どの項目にも名前と使い道があり、画面の値は110まで', () => {
  for (const k in PARENT) assert.ok(SUB[k][0].length >= 2 && SUB[k][1].length > 6); assert.equal(shown(60), 60); assert.equal(shown(115), 99); assert.equal(shown(132), 110); assert.equal(shown(200), 110); assert.ok(shown(99) < 90);
  assert.equal(keysOf({ pos: 'FW' }).length, 13); assert.equal(keysOf({ pos: 'GK' }).length, 6);
});
test('能力: 前の版の選手に持たせても総合は変わらず、同じ選手はいつも同じ', () => {
  for (const id of ['jpn', 'bra', 'fra', 'sak']) for (const q of squadOf(teamById(id))) { const p = own({ ...q, st: { ...q.st }, pot: overall(q) + 5 }), o = keysOf(p).map((k) => p.st[k]); assert.ok(Math.abs(overall(p) - overall(q)) <= 1); assert.deepEqual(o, keysOf(p).map((k) => own({ ...q, st: { ...q.st }, pot: 80 }).st[k])); for (const k of keysOf(p)) assert.ok(capOf(p, k) >= p.st[k] - 3); }
});
for (const [k, s] of [['acc', '裏へ競走'], ['top', '裏へ競走'], ['fin', '中距離17m'], ['pow', '中距離17m'], ['tec', '囲まれて持つ'], ['bod', '囲まれて持つ'], ['fnt', 'かわす'], ['tac', '奪う'], ['rea', 'パスを切る'], ['air', '競り合い'], ['lon', '長いパス']])
  test(`能力: ${SUB[k][0]}だけを上げ下げすると、${s}の結果が変わる`, () => { const N = s === '長いパス' ? 500 : 160, f = (d) => { let v = 0; for (let i = 0; i < N; i++) v += SCENES[s](mk(k, d), 75, 1000 + i * 7); return v / N; }, a = f(-20), b = f(20); assert.ok(b > a + 0.06, `${a} ${b}`); });
test('能力: 短いパスは足元のずれに、スタミナは全力で走れる時間に効く', () => {
  const miss = (v) => { let e = 0; for (let i = 0; i < 80; i++) { const m = newMatch({ seed: i + 1 }), p = m.players[5], q = m.players[6]; for (const x of m.players) if (x !== p && x !== q) x.out = true; Object.assign(p, { x: 0, z: 5, h: Math.PI }); Object.assign(q, { x: 0, z: -5, vx: 0, vz: 0 }); p.st = { ...p.st, sho: v }; m.owner = m.last = p; m.ball.reset(0, 4.6); m.pass(p, 0, -1, 'ground', q); e += Math.abs(m.ball.vx / m.ball.vz); } return e / 80; };
  assert.ok(miss(50) > miss(90) * 1.25, `${miss(50)} ${miss(90)}`);
  const run = (v) => { const m = newMatch({ seed: 3 }), p = m.players[5]; m.phase = 'play'; m.set = null; for (const x of m.players) if (x !== p) { x.out = true; x.x = x.z = -99; } p.st = { ...p.st, sta: v }; let t = 0; p.z = 30; m.setCtrl(p); m.ball.reset(15, 0); while (p.en > 0.1 && t < 30) { m.ball.reset(15, 0); m.owner = null; m.setStick(0, p.z > 25 ? -1 : p.z < -25 ? 1 : m.stick.z || -1); m.advance(1 / 60); t += 1 / 60; } return t; };
  assert.ok(run(90) > run(45) * 1.15, `${run(45)} ${run(90)}`);
});
test('能力: キーパーの反応、守備範囲、捕球は、止める数と、つかむ数に分かれて効く', () => {
  const f = (o) => { let goal = 0, hold = 0; for (let i = 0; i < 160; i++) { const m = newMatch({ seed: i + 1, level: 3, user: -1 }), p = m.players[5], g = m.players[8]; for (const x of m.players) if (x !== p && x !== g) { x.out = true; x.x = x.z = -99; } g.st = { ...g.st, ref: 70, ran: 70, hnd: 70, ...o }; Object.assign(p, { x: ((i % 5) - 2) * 2, z: -F.HL + 15, h: Math.PI, prot: 9 }); Object.assign(g, { x: 0, z: -F.HL + 2 }); m.owner = m.last = p; m.ball.reset(p.x, p.z - 0.4); m.phase = 'play'; m.shoot(p, 0.6, i % 2 ? 0.6 : -0.6, -1); for (let t = 0; t < 150; t++) { m.advance(1 / 60); const e = m.events.splice(0); if (e.some((x) => x.type === 'goal')) { goal++; break; } const s = e.find((x) => x.type === 'save'); if (s) { if (s.k === 'catch') hold++; break; } if (e.some((x) => ['miss', 'out', 'claim'].includes(x.type))) break; } } return [goal, hold]; };
  const r = [f({ ref: 40 }), f({ ref: 98 }), f({ ran: 40 }), f({ ran: 98 }), f({ hnd: 40 }), f({ hnd: 98 })]; console.log('# 反応', r[0], r[1], '範囲', r[2], r[3], '捕球', r[4], r[5]); assert.ok(r[0][0] > r[1][0] + 6 && r[2][0] > r[3][0] + 2 && r[5][1] > r[4][1] + 6);
});
test('能力: 上限があるので、お金をつぎこんで15年続けても、99より上は長所にだけ付く', () => {
  let n = 0, top = 0, most = 0; for (const seed of [1, 2, 3, 4]) { const c = club(seed * 13); for (let y = 0; y < 15; y++) { while (C.nextFixture(c)) { C.finishMatch(c, { my: 3, op: 1, goals: { me: [{ i: 5, a: 4 }, { i: 6, a: 4 }], op: [] } }); for (const p of c.squad) if (p.pick) C.learn(c, p, p.pick[0]); } for (const id of c.order) { const p = c.squad.find((q) => q.id === id); for (const k of keysOf(p)) for (let g = 0; g < 40 && stepOf(p, k) > 0; g++) { const v = p.st[k]; C.train(p, k); assert.ok(p.st[k] > v && p.st[k] <= capOf(p, k)); } } C.endSeason(c); for (const p of c.squad) p.con = 3; C.closeSeason(c); } for (const id of c.order) { const p = c.squad.find((q) => q.id === id), v = keysOf(p).filter((k) => shown(p.st[k]) >= 99).length; n += keysOf(p).length; top += v; most = Math.max(most, v); } }
  console.log('# 99の数', top, '/', n, '1人で最も多い', most); assert.ok(top < n * 0.1 && most <= 4);
});
test('能力: 上限は、限界突破で伸びしろが広がれば上がる。名手にも短所が残る', () => {
  const p = own({ ...squadOf(teamById('sak'))[6], st: { ...squadOf(teamById('sak'))[6].st }, pot: 70 }), k = keysOf(p)[0], a = capOf(p, k); p.pot += 3; assert.equal(capOf(p, k), a + 3); raise(p, k, 99); assert.equal(p.st[k], a + 3); sync(p);
  for (const s of STARS) if (s.pos !== 'GK') { const q = starPlayer(s), v = keysOf(q).map((x) => shown(sub(q, x))); assert.ok(v.filter((x) => x >= 99).length <= 4 && Math.min(...v) < 84, `${s.id} ${v}`); }
});
test('能力: 前の版のセーブは、総合を変えずに13項目へ分かれ、便りで1度だけ知らせる', () => {
  const c = club(9); C.finishMatch(c, { my: 2, op: 1 }); const o = c.squad.map(overall); for (const p of c.squad) { delete p.cap; for (const k of [...Object.keys(PARENT), 'phy']) delete p.st[k]; }
  const b = c.squad.map(overall), n = C.upgrade(JSON.parse(JSON.stringify(c))), hit = (x) => x.news.filter((e) => e.t.includes('13項目')).length; n.squad.forEach((p, i) => assert.ok(Math.abs(overall(p) - b[i]) <= 1, `${b[i]} ${overall(p)}`)); assert.ok(o.length); assert.equal(hit(n), 1); assert.equal(hit(C.upgrade(JSON.parse(JSON.stringify(n)))), 1); assert.equal(hit(C.upgrade(club(9))), 0);
});
