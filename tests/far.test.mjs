// 海外リーグと世界一決定戦
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/modes/career.js';
import * as W from '../src/modes/world.js';
import { FAR, LEAGUES, edgeOf, farHome, farIds, farNow, farSquad, farStr, isFar, isFarClub, leagueStr, stages } from '../src/modes/far.js';
import { FAR_CLUBS, FORMATIONS, overall, teamById } from '../src/data/teams.js';
import { STARS, starById } from '../src/data/stars.js';
import { apt } from '../src/data/roles.js';
import { LEVELS, Match } from '../src/sim/match.js';
import { RNG } from '../src/core/math.js';
const kit = teamById('sak').home, away = teamById('sak').away, make = (seed) => C.createClub({ name: 'テスト', short: 'テスト', kit, away, seed });
const strong = (c, to = 90) => { for (const p of c.squad) { for (let i = 0; i < 80 && overall(p) < to; i++) for (const k in p.st) if (k !== 'gk' || p.pos === 'GK') p.st[k] = Math.min(99, p.st[k] + 1); p.pot = Math.max(p.pot, overall(p)); p.con = 3; p.age = 24; } C.autoPick(c); };
const win = (c, until) => { while (C.nextFixture(c) && !(until != null && c.day >= until)) C.finishMatch(c, { my: 3, op: 0 }); };
// 1部で優勝するところまで進める
const champ = (seed) => { const c = make(seed); for (let y = 0; y < 5; y++) { assert.equal(stages(c).length, 0, '日本一になるまで海外は選べない'); strong(c); win(c); const e = C.endSeason(c); if (e.champ) return c; C.closeSeason(c); } throw new Error('優勝できない'); };
const ok = (c) => {
  assert.equal(new Set(c.order).size, 8); assert.ok(c.order.every((id) => c.squad.some((p) => p.id === id))); assert.ok(c.squad.length <= C.SQUAD_MAX && Number.isFinite(c.money)); assert.equal(new Set(c.squad.map((p) => p.num)).size, c.squad.length);
  for (const d of [1, 2, 3, 4, 5]) assert.equal(Object.values(c.w.div).filter((x) => x === d).length + (c.div === d ? 1 : 0), d === 1 && isFar(c.div) ? 7 : 8, d + '部のクラブ数');
};

test('海外: 4リーグに37クラブあり、毎年7つずつが戦う。上のリーグほど強く、先発は本職がそろう', () => {
  const c = make(3); for (const d of FAR) { assert.equal(farIds(d).length, d === -3 ? 7 : 10); assert.equal(farNow(c, d).length, 7); for (const id of farIds(d)) { const l = farSquad(c, id), t = teamById(id); assert.equal(l.length, 8); assert.equal(new Set(l.map((p) => p.num)).size, 8, t.name + 'の背番号'); ['GK', ...FORMATIONS[t.form].map((f) => f[3])].forEach((role, i) => assert.ok(apt(l[i], role) >= 2, `${t.name}の${role}`)); for (const p of l) assert.ok(p.tr && p.gt && p.age >= 16 && p.age <= 38 && p.c && Object.values(p.st).every((v) => v >= 12 && v <= 132)); } }
  assert.ok(leagueStr(c, -3) > leagueStr(c, -2) && leagueStr(c, -2) > leagueStr(c, -1) && leagueStr(c, -1) > leagueStr(c, 0) && leagueStr(c, 0) >= 82); assert.equal(new Set(FAR_CLUBS.map((t) => t.name)).size, 37);
});
test('海外: 同じ年なら何度作っても同じ顔ぶれで、翌年は1つ年を取る', () => {
  const c = make(4), a = JSON.stringify(farSquad(c, 'o1')); assert.equal(JSON.stringify(farSquad(JSON.parse(JSON.stringify(c)), 'o1')), a); const l = farSquad(c, 'k2').filter((p) => !p.star); c.season++; const m = farSquad(c, 'k2'); let same = 0; for (const p of l) { const q = m.find((x) => x.id === p.id); if (q) { same++; assert.equal(q.name, p.name); assert.equal(q.age, p.age + 1); } } assert.ok(same >= 4, '急に全員が入れ替わらない ' + same);
});
test('海外: 日本一で招待状が届き、選ぶと海外の1年が始まる。開幕前なら選び直せる', () => {
  const c = champ(5); assert.equal(c.rv.far.news, 'open'); assert.deepEqual(c.rv.far.list, [1, 0]); assert.equal(c.rv.far.next, 0); assert.deepEqual(JSON.parse(JSON.stringify(c)), c); C.closeSeason(c); assert.equal(c.div, 0); ok(c);
  assert.equal(c.nc, null, '全国杯はない'); assert.ok(c.teams.slice(1).every((id) => isFarClub(id))); assert.ok(c.far.go === c.season);
  const m = c.money, day = JSON.stringify(c.w.div); assert.ok(C.travel(c, 1)); assert.equal(c.div, 1); ok(c); assert.ok(c.nc); assert.ok(C.travel(c, 0)); assert.equal(c.money, m, '行き来してもお金は変わらない'); assert.equal(JSON.stringify(c.w.div), day); assert.ok(!C.travel(c, -1), '太陽はまだ選べない');
  C.finishMatch(c, { my: 1, op: 0 }); assert.ok(!C.canTravel(c) && !C.travel(c, 1), '始まったら変えられない');
  const s = champ(5); s.rv.far.next = 1; C.closeSeason(s); assert.equal(s.div, 1); ok(s); assert.ok(C.canTravel(s), '国内に残っても、招待状はなくならない');
});
test('海外: リーグの上位で世界一決定戦に進み、3つ勝つと世界一', () => {
  const c = champ(6); C.closeSeason(c); strong(c, 92); const dream0 = Object.keys(c.dream).length; let n = 0; while (c.day < 7) { const o = C.finishMatch(c, { my: 2, op: 0, level: 2 }); assert.equal(!!o.fin, c.day === 7); n++; }
  assert.equal(n, 7); assert.equal(c.nc.k, 'w'); const f = c.nc.rounds[0]; assert.equal(new Set(f).size, 8); assert.ok(f.includes('me')); for (const d of FAR) assert.equal(f.filter((id) => (id === 'me' ? 0 : teamById(id).div) === d).length, LEAGUES[d].fin);
  assert.deepEqual(JSON.parse(JSON.stringify(c)), c); let e = 0; const rd = []; for (let x; (x = C.nextFixture(c)); ) { assert.ok(x.cup); rd.push(C.fixtureName(x, c)); const g = edgeOf(c, x); assert.ok(g > e && g <= 0.5, '決勝へ向けて手ごわくなる'); e = g; const o = C.finishMatch(c, { my: 1, op: 1, pens: [4, 3], level: 2 }); assert.equal(o.cup.k, 'w'); assert.equal(o.done, !C.nextFixture(c)); }
  assert.deepEqual(rd, ['世界一決定戦 準々決勝', '世界一決定戦 準決勝', '世界一決定戦 決勝']); const r = C.endSeason(c); assert.ok(r.world && c.far.n === 1 && c.far.first === c.season - 1); assert.ok(c.honor.some((h) => h.t === '世界一') && c.honor.some((h) => h.t === '黒潮リーグ 優勝')); assert.ok(c.dream.world && c.dream.far0 && Object.keys(c.dream).length > dream0); assert.equal(c.rv.wtop, 'me'); assert.equal(c.history.at(-1).w, 7, '戦績は勝ち数のまま'); assert.equal(c.history.at(-1).top, 1); assert.equal(c.rv.far.news, 'up'); assert.equal(c.rv.far.next, -1); C.closeSeason(c); assert.equal(c.div, -1); ok(c);
});
test('海外: 負ければ決定戦には出られず、最下位なら下の舞台へ戻る', () => {
  const c = champ(7); C.closeSeason(c); while (C.nextFixture(c)) C.finishMatch(c, { my: 0, op: 3 }); assert.equal(c.day, 7); const e = C.endSeason(c); assert.equal(e.rank, 8); assert.equal(c.rv.world, null); assert.ok(isFarClub(c.rv.wtop), 'ほかのクラブが世界一になる'); assert.equal(c.rv.far.news, 'down'); assert.equal(c.rv.far.next, 1); assert.equal(c.far.open, 0); C.closeSeason(c); assert.equal(c.div, 1); ok(c); assert.ok(!C.canTravel(c));
  const d = champ(8); C.closeSeason(d); win(d, 7); C.finishMatch(d, { my: 0, op: 1 }); assert.ok(d.nc.out && !C.nextFixture(d)); C.endSeason(d); assert.equal(d.rv.world.champ, false); assert.ok(isFarClub(d.rv.wtop) && d.far.n === 0);
});
test('海外: リーグの中で選手を獲れる。上のリーグの選手は来ない', () => {
  const c = champ(9); C.closeSeason(c); c.money = 99999; strong(c, 88); while (c.squad.length > 14) assert.ok(C.release(c, c.squad.filter((p) => C.canRelease(c, p))[0].id)); const l = C.market(c, { div: 0 }); assert.ok(l.length > 40 && l.every((x) => !x.p.star)); const x = l.find((q) => C.willing(c, q.p, q.club)), before = farStr(c, x.club);
  assert.equal(C.offer(c, x.p.id, C.askFor(c, x.p, x.club)).k, 'ok'); assert.ok(!farSquad(c, x.club).some((p) => p.id === x.p.id)); assert.equal(farSquad(c, x.club).length, 8); assert.ok(Math.abs(farStr(c, x.club) - before) <= 1, '抜けた分は、すぐ補強される'); c.money = 99999; assert.equal(C.offer(c, C.market(c, { div: -2 }).at(-1).p.id, 90000).k, 'will'); assert.equal(C.offer(c, 'f.zz.0.0.0', 90000).k, 'no'); ok(c); assert.deepEqual(JSON.parse(JSON.stringify(c)), c);
});
test('海外: 名手は出身の地域のクラブにいて、戦うと名鑑に載り、迎えるといなくなる', () => {
  const c = champ(10); C.closeSeason(c); const at = STARS.filter((s) => farHome(c, s.id)); assert.ok(at.length >= 14, '名手の数 ' + at.length); for (const s of at) { const id = farHome(c, s.id), l = farSquad(c, id); assert.ok(LEAGUES[teamById(id).div].g.includes(s.g)); assert.equal(l.filter((p) => p.star === s.id).length, 1); assert.ok(l.filter((p) => p.star).length <= 2); }
  const id = c.teams.slice(1).find((t) => farSquad(c, t).some((p) => p.star)), star = farSquad(c, id).find((p) => p.star).star; delete c.wd.st[star]; while (!W.stateOf(c, star).f) C.finishMatch(c, { my: 1, op: 0 }); C.join(c, W.starPlayer(starById(star)), 3); assert.equal(farHome(c, star), null); assert.ok(!farSquad(c, id).some((p) => p.star === star));
});
test('海外: 30年続けても壊れず、保存も大きくならない', () => {
  const c = make(11), r = new RNG(2), seen = new Set(), log = []; let world = 0;
  for (let y = 0; y < 30; y++) {
    for (let f; (f = C.nextFixture(c)); ) {
      C.autoPick(c); ok(c); if (C.windowOpen(c)) for (const { p, club } of [...(isFar(c.div) ? C.market(c, { div: c.div }) : []), ...C.market(c)].filter((x) => C.willing(c, x.p, x.club)).slice(0, 25)) { const w = c.order.map((id) => c.squad.find((q) => q.id === id)).filter((q) => q.pos === p.pos).sort((a, b) => overall(a) - overall(b))[0], v = C.askFor(c, p, club); if (w && overall(p) >= overall(w) + 3 && v < c.money * 0.6 && c.squad.length < 17) { C.offer(c, p.id, v); C.autoPick(c); } }
      if (c.bid) C.answerBid(c, c.squad.length > 13); while (c.squad.length > 15) { const o = c.squad.filter((p) => C.canRelease(c, p)).sort((a, b) => overall(a) - overall(b))[0]; if (!o) break; C.release(c, o.id); }
      const [a, b] = C.simScore(r, C.strength(c) + 5, C.teamStr(c, f.op)); C.finishMatch(c, { my: a, op: b, pens: f.cup && a === b ? [4, 3] : null });
    }
    const e = C.endSeason(c); seen.add(e.from); world += e.world; log.push(`${C.DIV_NAME[e.from]}${e.rank}`); assert.deepEqual(JSON.parse(JSON.stringify(c)), c); C.closeSeason(c); ok(c); assert.equal(c.teams.length, 8);
  }
  console.log('海外の経過', log.join(' '), '世界一', world, '資金', c.money, '保存', JSON.stringify(c).length); assert.ok(seen.has(0)); assert.ok(JSON.stringify(c).length < 115000);
});
test('海外: 前の版で日本一になったセーブは、招待状を持って始まる。まだなら持たない', () => {
  const c = champ(12); C.closeSeason(c); C.travel(c, 1); const old = JSON.parse(JSON.stringify(c)); delete old.far; assert.equal(C.upgrade(old).far.open, 1); assert.ok(C.canTravel(old)); const n = JSON.parse(JSON.stringify(make(13))); delete n.far; assert.equal(C.upgrade(n).far.open, 0);
  const rv = champ(14); delete rv.far; delete rv.rv.far; delete rv.rv.wtop; const u = C.upgrade(JSON.parse(JSON.stringify(rv))); C.closeSeason(u); assert.equal(u.div, 1, 'まとめの途中のセーブも続けられる'); ok(u); assert.ok(C.canTravel(u));
});
test('海外: 舞台の手ごわさは、選んだ強さと一段上のあいだに収まる', () => {
  const T = ['jpn', 'usa'].map((id) => ({ ...teamById(id), players: farSquad(make(15), 'k1') })), at = (level, edge) => new Match({ teams: T, user: 0, level, edge, seed: 1 }); assert.equal(at(2, 0).foe, LEVELS[2]); const e = at(2, 0.5); assert.ok(e.foe.keeper > LEVELS[2].keeper && e.foe.keeper < LEVELS[3].keeper); assert.equal(e.aid, LEVELS[2].aid, '手助けは減らない'); assert.equal(at(6, 0.5).foe, LEVELS[6]);
});
test('海外: 毎年2クラブが入れ替わり、決定戦には天空リーグから出ない', () => {
  const c = champ(16), seen = new Set(); for (let y = 0; y < 6; y++) { const a = farNow(c, -1); a.forEach((id) => seen.add(id)); if (c.rv) C.closeSeason(c); strong(c, 90); win(c); C.endSeason(c); const b = farNow(c, -1); assert.equal(b.length, 7); assert.equal(b.filter((id) => !a.includes(id)).length, 2); }
  assert.ok(seen.size >= 9, '顔ぶれが変わる ' + seen.size);
});
test('海外: 世界一になると天空リーグへ招かれ、最下位でも降格しない', () => {
  const c = champ(17); c.far.open = 3; c.rv.far.next = -2; C.closeSeason(c); strong(c, 96); win(c); const e = C.endSeason(c); assert.ok(e.world); assert.equal(c.rv.far.news, 'sky'); assert.equal(c.rv.far.next, -3); assert.deepEqual(c.rv.far.list, [1, 0, -1, -2, -3]);
  C.closeSeason(c); assert.equal(c.div, -3); ok(c); assert.ok(edgeOf(c, null) > 0.3); while (C.nextFixture(c)) C.finishMatch(c, { my: 0, op: 2 }); assert.ok(!c.nc, '決定戦には出ない'); C.endSeason(c); assert.equal(c.rv.rank, 8); assert.equal(c.rv.far.next, -3); assert.equal(c.far.open, 4);
  const o = JSON.parse(JSON.stringify(c)); C.closeSeason(o); o.far.open = 3; delete o.far.out; C.upgrade(o); assert.equal(o.far.open, 4, '前の版で世界一になったセーブにも招待状が届く');
});
