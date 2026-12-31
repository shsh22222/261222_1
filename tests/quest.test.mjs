// やり込み: 縛りと重さ、技の段、記録、2つ目のクラブ
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/modes/career.js';
import { overall, teamById } from '../src/data/teams.js';
import { Match } from '../src/sim/match.js';
import { squadOf } from '../src/data/teams.js';
const kit = teamById('sak').home, away = teamById('sak').away, make = (seed) => C.createClub({ name: 'テスト', short: 'テスト', kit, away, seed });
const games = (c, my = 2, op = 0, o = {}) => { while (C.nextFixture(c)) { const f = C.nextFixture(c); C.finishMatch(c, { my, op, level: 3, ...o, ...(o.at?.(f) || {}) }); } };
const next = (c, ...a) => { games(c, ...a); C.endSeason(c); const v = c.rv; C.closeSeason(c); return v; };
const second = (seed) => { const c = make(seed); next(c); return c; };

test('縛り: 2年目の開幕前だけ選べ、守って優勝すると重さが記録に残る', () => {
  const c = make(5); assert.ok(!C.canYoke(c)); next(c); assert.ok(C.canYoke(c)); assert.ok(C.setYoke(c, ['same', 'many', 'form', 'nolose'])); assert.deepEqual(c.q.on, ['same', 'form', 'nolose'], '両立しない縛りは1つだけ'); assert.equal(c.form, c.q.f); C.pickQ(c, C.autoPick);
  const m = c.money; C.finishMatch(c, { my: 1, op: 0, level: 3 }); assert.ok(!C.canYoke(c) && !C.setYoke(c, [])); games(c); const d = c.div; C.endSeason(c); assert.deepEqual(c.rv.q.k, ['same', 'form', 'nolose']); assert.equal(c.q.best[d].w, 1 + 1 + 4 + 4); assert.ok(c.rv.q.coins > 0 && c.rv.q.add > 0 && c.money > m); assert.deepEqual(JSON.parse(JSON.stringify(c)), c); C.closeSeason(c); assert.deepEqual(c.q.on, []); assert.notEqual(c.q.f, undefined);
});
test('縛り: 外れても、その重さが消えるだけで、ほかは変わらない', () => {
  const a = second(6), b = JSON.parse(JSON.stringify(a)); C.setYoke(b, ['nolose']); for (const c of [a, b]) { C.finishMatch(c, { my: 0, op: 2 }); } assert.deepEqual(b.q.y.bad.nolose != null, true); assert.equal(C.weight(b), 0); for (const c of [a, b]) { games(c, 2, 1); C.endSeason(c); } assert.equal(a.money, b.money); assert.equal(a.trust, b.trust); assert.deepEqual(a.squad, b.squad); assert.equal(b.rv.q.add, 0); assert.deepEqual(b.rv.q.lost, ['nolose']);
});
test('縛り: おまかせは縛りを守る先発を選び、全国杯では外れない', () => {
  const c = second(7); for (const p of c.squad) p.age = 28; c.squad.filter((p) => p.pos !== 'GK').slice(0, 9).forEach((p) => { p.age = 20; }); for (const p of c.squad) if (p.age === 20) for (const k in p.st) p.st[k] = Math.max(12, p.st[k] - 9);
  C.setYoke(c, ['young']); C.autoPick(c); const free = C.power(c); C.pickQ(c, C.autoPick); assert.deepEqual(C.risk(c), []); assert.ok(C.power(c) <= free); assert.equal(c.q.l, undefined);
  const cup = c.order.slice(); let seen = 0; while (C.nextFixture(c)) { const f = C.nextFixture(c); if (f.cup) { for (const p of c.squad) p.tmp = p.age; for (const p of c.squad) p.age = 30; seen++; } C.finishMatch(c, { my: 1, op: 0 }); if (f.cup) for (const p of c.squad) { p.age = p.tmp; delete p.tmp; } } assert.ok(seen > 0 && cup.length === 8); assert.ok(!('young' in c.q.y.bad), '全国杯は自由');
});
test('縛り: 試合の中の縛りが、本当に試合に入る。結果だけ見ると外れる', () => {
  const c = second(8); C.setYoke(c, ['one', 'six', 'nozone']); const f = C.nextFixture(c), o = C.yokeMatch(c, f, overall), t = (id) => ({ ...teamById(id), players: squadOf(teamById(id)) }), m = new Match({ teams: [t('jpn'), t('usa')], user: 0, level: 1, seed: 3, halfSec: 30, ...o }); m.recording = false; m.start();
  assert.deepEqual(m.score, [0, 1]); assert.equal(m.players.filter((p) => p.team === 0 && p.out).length, 1); m.addGauge(0, 1); m.addGauge(1, 0.3); assert.equal(m.gauge[0], 0); assert.ok(m.gauge[1] > 0); for (let i = 0; i < 1200; i++) m.advance(1 / 60);
  C.finishMatch(c, { my: 1, op: 1, level: 2 }); assert.equal(C.kept(c).length, 3); while (C.nextFixture(c).cup) C.finishMatch(c, { my: 1, op: 0, level: 2 }); C.simulate(c); assert.equal(C.kept(c).length, 0); assert.deepEqual(C.yokeMatch(c, C.nextFixture(c), overall), {});
});
test('縛り: 前の版の途中のセーブも、次の年から選べる。追加の保存は6KB以内', () => {
  const c = second(9); C.finishMatch(c, { my: 1, op: 0 }); delete c.q; const u = C.upgrade(JSON.parse(JSON.stringify(c))); assert.equal(C.kept(u).length, 0); next(u); assert.ok(C.setYoke(u, ['nolose'])); for (let i = 0; i < 12; i++) { if (C.canYoke(u)) C.setYoke(u, C.YOKES); next(u); } assert.ok(JSON.stringify(u.q).length < 3000, '保存 ' + JSON.stringify(u.q).length);
});
test('夢: 縛りで戦った中身から、夢がかなう', () => {
  const c = second(10); c.div = 1; C.newSeason(c); c.style = 'pass'; C.setYoke(c, ['nolose']); games(c); C.endSeason(c); assert.ok(c.rv.dream.includes('qpass')); assert.ok(c.rv.rank === 1);
});
import { WAZA, danOf, kiwaLv, setWaza, wazaAim, wazaStep } from '../src/modes/waza.js';
import { CHALLENGES } from '../src/modes/challenge.js';
test('技の段: 1試合で決めた強さがそのまま段になり、負けや回数の積み上げでは上がらない', () => {
  const d = { rec: { match: 0 }, coins: 0 }, res = (n, diff = 1) => ({ score: [2, 2 - diff], diff, goals: Array.from({ length: n }, () => ({ team: 0, how: ['core'] })), log: [] });
  wazaStep(d, res(2, -1), 2); assert.equal(danOf(d, 'core'), 0); for (let i = 0; i < 5; i++) wazaStep(d, res(1), 2); assert.equal(danOf(d, 'core'), 0); const l = wazaStep(d, res(2), 3); assert.equal(danOf(d, 'core'), 4, '強い相手なら一気に上がる'); assert.equal(l.length, 1); assert.equal(d.coins, 300); assert.equal(wazaStep(d, res(2), 1).length, 0); assert.equal(wazaStep(d, res(2), 4).length, 1);
  setWaza(d, 'air'); assert.equal(wazaAim(d, 2).id, 'air'); for (const w of WAZA) d.wz.dan[w.id] = 3; assert.equal(wazaAim(d, 2), null); assert.ok(wazaAim(d, 3)); for (const c of CHALLENGES) assert.ok(kiwaLv(c) > c.lv && kiwaLv(c) < 6);
});

test('もう1つのクラブ: 日本一のあとに始められ、入れ替えても両方がそのまま残る', () => {
  const a = second(20), d = { club: a, alt: null }, n = make(21); assert.ok(!C.newAlt(d, n, 'nobuy')); a.dream.first = 1; const was = JSON.stringify(a); assert.ok(C.newAlt(d, n, 'nobuy')); assert.equal(d.club, n); assert.deepEqual(C.kept(n), ['nobuy']); assert.ok(!C.newAlt(d, make(22), ''), '3つ目は作れない');
  next(n); assert.deepEqual(n.q.on, ['nobuy'], '家訓は次の年も付く'); C.setYoke(n, ['nolose']); assert.deepEqual(n.q.on.slice().sort(), ['nobuy', 'nolose']); C.sign(n, 0); C.finishMatch(n, { my: 1, op: 0 }); assert.ok('nobuy' in n.q.y.bad);
  const e = JSON.parse(JSON.stringify(d)); C.swapClub(e); assert.equal(JSON.stringify(e.club), was); assert.equal(e.alt.name, n.name); C.upgrade(e.club); C.upgrade(e.alt); next(e.club); assert.equal(e.alt.season, 2); C.swapClub(e); next(e.club); assert.equal(e.club.season, 3);
});
