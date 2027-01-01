// 世界の名手、特技、覚醒、スカウトの派遣
import { PLAY, ROLES } from '../src/data/roles.js';
import test from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../src/modes/career.js'; import * as W from '../src/modes/world.js';
import { move } from '../src/data/stat.js'; import { STARS, starById } from '../src/data/stars.js'; import { TRAITS, GROW, traitFx } from '../src/data/traits.js';
import { NATIONS, CLUBS, overall, teamById } from '../src/data/teams.js';
const kit = teamById('sak').home, club = (seed = 5) => C.createClub({ name: 'テスト', short: 'テスト', kit, away: kit, seed });

test('名手: 120人の値がそろい、名前も異名も重ならない', () => {
  assert.equal(STARS.length, 120); for (const k of ['id', 'name', 'nick', 't']) assert.equal(new Set(STARS.map((s) => s[k])).size, 120, k);
  const used = new Set([...NATIONS, ...CLUBS].flatMap((t) => (t.players || []).map((p) => p.name)));
  for (const s of STARS) { const p = W.starPlayer(s); assert.equal(overall(p), s.ov, s.name); assert.ok(s.pot >= s.ov && s.pot <= (s.g === 'le' ? 110 : 104) && GROW[s.gt] && !used.has(s.name)); assert.ok(W.wishText(s).length > 5); for (const t of s.tr) assert.ok(TRAITS[t].pos.includes(s.pos), s.name + t); assert.ok(ROLES[s.ro].pos.includes(s.pos) && PLAY[s.ps].ro.includes(s.ro) && /^[RL]$/.test(s.ft) && s.wf >= 1 && s.wf <= 4 && s.r2.every((k) => ROLES[k] && k !== s.ro), s.name); }
});
test('名手: 望みがかなうまでは80で止まり、かなうと100まで進み、迎えると在籍する', () => {
  const c = club(); const s = STARS.find((x) => x.id === 'ped'); c.wd.st = { ped: { f: 1, h: 0 } }; c.money = 999999; c.fac.tr = 1; assert.equal(W.setAim(c, 'ped'), false, '力の差が大きすぎるうちは、相手にされない'); for (const p of c.squad) move(p, 8); assert.ok(W.setAim(c, 'ped'));
  for (let i = 0; i < 30; i++) W.tickWorld(c, { win: true }); assert.equal(c.wd.st.ped.h, 80); assert.equal(W.signStar(c), null);
  c.fac.tr = 2; for (let i = 0; i < 5; i++) W.tickWorld(c, { win: true }); assert.equal(c.wd.st.ped.h, 100); assert.ok(W.dineCost(s) > 0);
  const p = W.signStar(c); assert.equal(p.star, 'ped'); assert.equal(W.whereIs(c, 'ped'), 'me'); assert.equal(W.album(c), 1); assert.equal(c.wd.aim, null);
  p.st.spd = 1; assert.notEqual(W.starPlayer(s).st.spd, 1, '元のデータは変わらない');
  c.squad = c.squad.filter((q) => q !== p); C.autoPick(c); assert.equal(W.canAim(c, s), false, '手放した名手は取り直せない');
});
test('名手: 食事は1節に1回で、負けても気持ちは下がらない', () => { const c = club(); c.money = 9999; const id = Object.keys(c.wd.st)[0]; assert.ok(W.setAim(c, id)); const a = W.dine(c); assert.ok(a.to > a.from); assert.equal(W.dine(c), null); const b = W.tickWorld(c, { win: false, draw: false }); assert.ok(b.aim.to >= a.to); assert.ok(W.dine(c)); });
test('派遣: 2節で3人の報告が届き、最初の派遣では必ず名手に会える', () => {
  for (const g of ['sa', 'eu', 'af', 'ap', 'jp']) for (let seed = 1; seed < 8; seed++) { const c = club(seed); c.money = 99999; const n = W.found(c); assert.ok(W.sendTrip(c, g)); assert.equal(W.sendTrip(c, 'eu'), false); C.finishMatch(c, { my: 1, op: 0 }); assert.ok(c.wd.trip); while (c.wd.trip) C.finishMatch(c, { my: 1, op: 0 }); assert.equal(c.wd.rep.list.length, 3); assert.ok(c.wd.rep.list.some((x) => x.star)); assert.ok(W.found(c) > n);
    const i = c.wd.rep.list.findIndex((x) => x.p); if (i >= 0) { const k = c.squad.length; assert.ok(W.signFound(c, i)); assert.equal(c.squad.length, k + 1); assert.equal(W.signFound(c, i), null); assert.equal(new Set(c.squad.map((p) => p.num)).size, k + 1); } assert.deepEqual(JSON.parse(JSON.stringify(c)), c); }
});
test('成長: 節目で特技を選べ、覚醒は1年に1人まで', () => {
  let woke = 0, learned = 0; for (let seed = 1; seed < 9; seed++) { const c = club(seed); for (let y = 0; y < 4; y++) { let n = 0; while (C.nextFixture(c)) { const o = C.finishMatch(c, { my: 3, op: 0, ratings: Array(7).fill(8) }); if (o.wake) { n++; woke++; const p = c.squad.find((q) => q.id === o.wake.id); assert.equal(overall(p), o.wake.to); assert.ok(o.wake.to > o.wake.from && p.pot >= o.wake.to && p.tr.length <= 3); } for (const p of c.squad) if (p.pick) { assert.ok(!C.learn(c, p, 'none')); const t = p.pick[0]; assert.ok(C.learn(c, p, t) && p.tr.includes(t) && !p.pick); learned++; } } assert.ok(n <= 1); C.endSeason(c); C.closeSeason(c); } } assert.ok(woke > 8 && learned > 20, `${woke} ${learned}`);
});
test('特技: 効き目は重なり、ない選手は変わらない', () => { const z = traitFx(undefined); assert.equal(z.run, 1); assert.equal(z.gk, 0); const f = traitFx(['gun', 'dash']); assert.ok(f.power > 1 && f.run > 1 && f.sig === 1); for (const t in TRAITS) if (!['cap', 'mood', 'idol'].includes(t)) assert.notDeepEqual(traitFx([t]), z, t); });
test('背番号: 空いている番号だけに変えられる', () => { const c = club(), [a, b] = c.squad; assert.equal(C.setNum(c, a, b.num), false); const n = C.freeNums(c, a).find((x) => x !== a.num); assert.ok(C.setNum(c, a, n)); assert.equal(a.num, n); });
