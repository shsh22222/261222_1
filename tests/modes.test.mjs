import { apt } from '../src/data/roles.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/modes/career.js';
import * as K from '../src/modes/cup.js';
import { CHALLENGES, ChallengeJudge, starText, unlockedCount } from '../src/modes/challenge.js';
import { Match } from '../src/sim/match.js';
import { FORMATIONS, teamById, squadOf, overall, NATIONS, CLUBS } from '../src/data/teams.js';
import { RNG } from '../src/core/math.js';
import { condUp } from '../src/data/traits.js';
import { Bot } from './bot.mjs';
const kit = teamById('sak').home, away = teamById('sak').away;
// 国内に残って次の年へ（海外は far.test.mjs で見る）
const stay = (c) => { if (c.rv.far.list.length) c.rv.far.next = 1; return C.closeSeason(c); };
const ok = (c) => {
  for (const p of c.squad) assert.ok(p.gt && p.tr && p.cond >= -1 && p.cond <= 2, `${p.name}の特技・成長・調子`);
  assert.equal(new Set(c.order).size, 7); assert.ok(c.squad.length <= C.SQUAD_MAX && c.squad.length >= 8, '人数 ' + c.squad.length); assert.ok(c.order.every((id) => c.squad.some((p) => p.id === id)), '先発が登録にいる');
  assert.equal(new Set(c.squad.map((p) => p.num)).size, c.squad.length, '背番号が重ならない'); assert.ok(c.squad.some((p) => p.pos === 'GK')); assert.ok(Number.isFinite(c.money));
  for (const d of [1, 2, 3, 4, 5]) assert.equal(Object.values(c.w.div).filter((x) => x === d).length + (c.div === d ? 1 : 0), 8, d + '部は8クラブ');
  for (const id in c.w.sq) assert.equal(c.w.sq[id].length, 7);
};
test('クラブ経営: 24年続けても壊れず、昇格でき、世界の強さも崩れない', () => {
  const c = C.createClub({ name: 'テスト', short: 'テスト', kit, away, seed: 5 }), r = new RNG(1), log = [];
  for (let s = 0; s < 24; s++) {
    let games = 0, cups = 0;
    for (let f; (f = C.nextFixture(c)); ) {
      C.autoPick(c); ok(c);
      if (C.windowOpen(c)) for (const { p, club } of C.market(c).filter((x) => C.willing(c, x.p, x.club)).slice(0, 25)) { const w = c.order.map((id) => c.squad.find((q) => q.id === id)).filter((q) => q.pos === p.pos).sort((a, b) => overall(a) - overall(b))[0], v = C.askFor(c, p, club); if (w && overall(p) > overall(w) + 2 && v < c.money - 100 && c.squad.length < 19) { const m = c.money; assert.equal(C.offer(c, p.id, v).k, 'ok'); assert.equal(c.money, m - v); C.autoPick(c); } }
      if (c.bid) C.answerBid(c, c.squad.length > 13); ok(c);
      while (c.squad.length > 15) { const o = c.squad.filter((p) => C.canRelease(c, p)).sort((a, b) => overall(a) - overall(b))[0]; if (!o) break; assert.ok(C.release(c, o.id)); }
      for (const k in C.FAC) if (c.money > (C.FAC[k].cost[c.fac[k]] || 1e9) * 2) assert.ok(C.build(c, k));
      f = C.nextFixture(c); assert.ok(f.op !== 'me' && c.w.sq[f.op]); const [a, b] = C.simScore(r, C.strength(c) + 4, C.teamStr(c, f.op)); games++; if (f.cup) cups++;
      const o = C.finishMatch(c, { my: a, op: b, pens: f.cup && a === b ? [4, 3] : null }); assert.equal(o.done, !C.nextFixture(c));
    }
    assert.equal(games - cups, 7); assert.ok(cups >= 1 && cups <= 4); for (const t of c.teams) assert.equal(c.table[t].w + c.table[t].d + c.table[t].l, 7);
    const goals = c.teams.reduce((x, t) => x + c.table[t].gf, 0); assert.equal(Object.values(c.sc).reduce((x, o) => x + o.g, 0), goals, '得点ランキングと総得点が合う');
    const e = C.endSeason(c); log.push(`${e.from}部${e.rank}位`); assert.equal(C.nextFixture(c), null); assert.deepEqual(JSON.parse(JSON.stringify(c)), c, 'まとめの途中でも保存できる'); stay(c); ok(c); assert.equal(c.teams.length, 8);
  }
  console.log('経過', log.join(' '), '強さ', C.strength(c), '資金', c.money);
  assert.ok(c.peak <= 2, '昇格できる'); const av = (d) => { const l = C.market(c, { div: d }); return l.reduce((a, x) => a + overall(x.p), 0) / l.length; };
  assert.ok(av(1) > av(2) + 6 && av(2) > av(3) + 5 && av(3) > av(4) + 5 && av(4) > av(5) + 4, '部ごとの強さの差が残る'); assert.ok(JSON.stringify(c).length < 115000, '保存が大きくなりすぎない');
});
test('クラブ経営: 何もせず負け続けても、人数がそろい続ける', () => { const c = C.createClub({ name: 'テスト', short: 'テスト', kit, away, seed: 9 }); for (let s = 0; s < 25; s++) { while (C.nextFixture(c)) C.finishMatch(c, { my: 0, op: 3 }); C.endSeason(c); c.rv.keep = []; c.rv.join = []; stay(c); ok(c); } assert.equal(c.div, 5); });
test('クラブ経営: 結果だけ見るでも1年が終わる', () => { const c = C.createClub({ name: 'テスト', short: 'テスト', kit, away, seed: 3 }); let n = 0; while (C.nextFixture(c)) { const o = C.simulate(c); assert.ok(o.score.every((x) => x >= 0)); assert.ok(++n <= 11); } assert.ok(n >= 8); });
test('クラブ経営: 交渉は、相場より低いと決裂し、惜しい額なら条件が出る', () => {
  const c = C.createClub({ name: 'テスト', short: 'テスト', kit, away, seed: 4 }); c.money = 99999; const L = C.market(c, { div: 5 }).filter((x) => C.willing(c, x.p, x.club)), [a, b] = L;
  assert.equal(C.offer(c, a.p.id, 10).k, 'no'); assert.equal(C.offer(c, a.p.id, 90000).k, 'no', '決裂した節は話せない');
  const ask = C.askFor(c, b.p, b.club), o = C.offer(c, b.p.id, Math.ceil(ask * 0.85)); assert.equal(o.k, 'ask'); assert.equal(C.offer(c, b.p.id, o.ask).k, 'ok'); assert.ok(!C.market(c).some((x) => x.p.id === b.p.id)); ok(c);
  const far = C.market(c, { div: 1 })[0]; assert.equal(C.offer(c, far.p.id, 90000).k, 'will', '5部に1部のスターは来ない');
  c.day = 2; assert.ok(!C.windowOpen(c)); assert.equal(C.offer(c, L[3].p.id, 90000).k, 'no', '期間外は移籍できない');
});
test('クラブ経営: 前の版のセーブを、途中からそのまま続けられる', () => {
  for (const div of [4, 3, 1]) { // 5部ができる前のセーブ
    const n = C.createClub({ name: '旧', short: '旧', kit, away, seed: 6 }), old = {}; for (const k of ['name', 'short', 'kit', 'away', 'form', 'season', 'seed', 'order', 'uid', 'history', 'peak', 'days', 'results']) old[k] = n[k];
    old.div = div; old.day = 0; old.squad = n.squad.map(({ id, name, num, pos, st, look, age }) => ({ id, name, num, pos, st, look, age, xp: 0 })); const ids = CLUBS.filter((t) => t.div === div).sort((a, b) => b.str - a.str).slice(0, 7).map((t) => t.id); old.teams = ['me', ...ids]; const map = Object.fromEntries(n.teams.map((t, i) => [t, old.teams[i]])); old.days = n.days.map((d) => d.map((g) => g.map((t) => map[t]))); old.table = Object.fromEntries(old.teams.map((t) => [t, { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 }])); old.scout = n.scout.map(({ name, num, pos, st, look, age }) => ({ name, num, pos, st, look, age, xp: 0 }));
    const c = C.upgrade(JSON.parse(JSON.stringify(old))); ok(c); assert.ok(old.teams.slice(1).every((t) => c.w.div[t] === div)); let k = 0; while (C.nextFixture(c)) { C.finishMatch(c, { my: 1, op: 0 }); k++; } assert.equal(k, 7); C.endSeason(c); stay(c); ok(c); assert.ok(c.nc, '次の年から全国杯がある');
  }
});
test('クラブ経営: 宿敵・出来事・重圧・夢がないv2のセーブも続けられ、相手の強さが賞金に効く', () => {
  const c0 = C.createClub({ name: 'テスト', short: 'テスト', kit, away, seed: 8 }); C.simulate(c0); for (const k of ['heat', 'foe', 'ev', 'vow', 'hall', 'dream', 'crown', 'lvs', 'hw']) delete c0[k]; let c = C.upgrade(JSON.parse(JSON.stringify(c0))), ev = 0;
  for (let y = 0; y < 8; y++) {
    if (C.canBold(c) && y % 2) assert.ok(C.boldGoal(c) && !C.boldGoal(c));
    while (C.nextFixture(c)) { C.autoPick(c); ok(c); C.tip(c); if (c.ev) { assert.ok(!/undefined/.test(JSON.stringify(C.eventText(c)))); assert.ok(C.answerEvent(c, ev++ % 2 ? 'a' : 'b')); assert.equal(c.ev, null); } C.finishMatch(c, { my: 3, op: 1, level: 3 }); c = C.upgrade(JSON.parse(JSON.stringify(c))); }
    C.endSeason(c); assert.equal(c.rv.lv, 3); assert.equal(c.rv.ask, 1); assert.equal(c.rv.extra, Math.round((c.rv.prize * (C.LV_PRIZE[3] - 1)) / 10) * 10); stay(c); assert.ok(c.foe.w + c.foe.l > 0 || y < 1);
  }
  assert.ok(ev > 5); assert.ok(c.heat > 0 && c.crown[3] > 0 && c.dream.first && c.dream.run3 && c.dream.lv4 && !c.dream.lv7);
});
test('カップ: どの国でも決勝まで進め、負けても閉じる', () => { for (const n of NATIONS) { const c = K.createCup(n.id, 9); assert.equal(new Set(c.rounds[0]).size, 16); for (let i = 0; i < 4; i++) { assert.notEqual(K.opponent(c), n.id); K.advance(c, 1, 1, [4, 2]); } assert.ok(c.champ); const d = K.createCup(n.id, 3); K.advance(d, 0, 1); assert.ok(d.out); assert.ok(K.playOut(d)); } });
test('チャレンジ: 全24種が始まり、必ず決着する', () => {
  const log = []; const mk = (id) => { const t = teamById(id); return { ...t, players: squadOf(t) }; };
  for (const c of CHALLENGES) {
    assert.ok(starText(c.s2) && starText(c.s3), c.id); let clear = 0;
    for (let i = 0; i < 3; i++) {
      const m = new Match({ teams: c.t.map(mk), user: 0, level: c.lv, seed: 40 + i, halfSec: c.sec || 60, half: 2, score: c.score, gauge: [c.gauge || 0, 0], missing: c.missing, setup: c.setup, noClock: c.so }); m.recording = false; const j = new ChallengeJudge(c), b = new Bot(m, { save: 0.95, draw: 0.95 }); m.start(); let k = 0;
      for (; k < 60 * 400 && j.done === null; k++) { b.step(1 / 60); m.advance(1 / 60); for (const e of m.events.splice(0)) { j.event(e, m); if (e.type === 'fulltime') j.timeUp(m); if (e.type === 'pen' && e.team === 0 && !e.scored) j.soMiss = 1; if (e.type === 'soend') { j.so = m.pens.map((x) => x.reduce((p, q) => p + q, 0)); j.soMiss ??= 0; j.finish(e.w === 0, m); } } j.tick(1 / 60, m); if (m.phase === 'goal' && m.pt > 1 && m.goalInfo) m.afterGoal(); }
      assert.notEqual(j.done, null, `${c.id} ${c.name} が終わらない phase=${m.phase}`); if (j.done) clear++;
    }
    log.push(c.id + ':' + clear);
  }
  console.log('ボットの達成', log.join(' '));
});
test('チャレンジは少しずつ解放される', () => { assert.equal(unlockedCount({}), 6); assert.equal(unlockedCount(Object.fromEntries(CHALLENGES.map((c) => [c.id, 3]))), 24); });
test('チャレンジ: PKを止められなければ失敗になる', () => {
  const mk = (id) => { const t = teamById(id); return { ...t, players: squadOf(t) }; };
  for (const id of ['c06', 'c14']) {
    const c = CHALLENGES.find((q) => q.id === id), m = new Match({ teams: c.t.map(mk), user: 0, level: c.lv, seed: 3, halfSec: c.sec, half: 2, setup: c.setup }); m.recording = false; const j = new ChallengeJudge(c); m.start(); let n = 0;
    for (let k = 0; k < 60 * 120 && j.done === null; k++) {
      if (m.special?.cross) m.saveAim = { x: m.special.cross.x > 0 ? -3 : 3, y: 1 }; m.advance(1 / 60); for (const e of m.events.splice(0)) { if (e.type === 'goal') n++; j.event(e, m); }
      if (m.phase === 'goal' && m.pt > 1) { m.afterGoal(); if (j.done === null) c.setup(m); } else j.tick(1 / 60, m);
    }
    assert.equal(j.done, false, id); assert.ok(n <= (c.pks || 1), `${id} 失点 ${n}`);
  }
});
test('クラブ経営: 売った選手は、その年は買い戻せない', () => { const c = C.createClub({ name: 'テスト', short: 'テスト', kit, away, seed: 8 }); c.money = 99999; const p = c.squad.find((q) => !c.order.includes(q.id) && q.pos !== 'GK'), club = Object.keys(c.w.sq)[25]; c.bid = { id: p.id, club, fee: 300 }; assert.equal(C.answerBid(c, true), p); const q = c.w.sq[club].find((x) => x.name === p.name && c.sold.includes(x.id)); assert.ok(q); assert.equal(C.offer(c, q.id, 90000).k, 'will'); });

test('クラブ経営: 全試合に続けて出しても調子は偏らず、体力の値は残らない', () => {
  const n = { '-1': 0, 0: 0, 1: 0, 2: 0 }, b = { ...n }; for (let seed = 1; seed < 9; seed++) { let c = C.createClub({ name: 'テスト', short: 'テスト', kit, away, seed }); c.squad[0].fit = 12; delete c.squad[0].cond; c = C.upgrade(c); const same = c.order.slice(); for (let y = 0; y < 3; y++) { while (C.nextFixture(c)) { C.finishMatch(c, { my: 1, op: 1 }); for (const p of c.squad) { assert.ok(!('fit' in p) && p.cond in n); (same.includes(p.id) ? n : b)[p.cond]++; } } C.endSeason(c); stay(c); } }
  const avg = (o) => Object.entries(o).reduce((a, [k, v]) => a + k * v, 0) / Object.values(o).reduce((a, v) => a + v, 0); console.log('# 調子 出場', JSON.stringify(n), avg(n).toFixed(2), '控え', JSON.stringify(b), avg(b).toFixed(2)); assert.ok(avg(n) >= avg(b) - 0.08, '出つづけても不利にならない'); assert.ok(n[-1] < n[0] && n[2] > 0);
});

test('クラブ経営: おまかせは、総合に差があっても本職を優先する', () => {
  for (let seed = 1; seed < 12; seed++) for (const form in FORMATIONS) for (const star of ['DF', 'MF', 'FW']) {
    const c = C.createClub({ name: 'テスト', short: 'テスト', kit, away, seed }); c.form = form; for (const p of c.squad) if (p.pos === star) for (const k in p.st) p.st[k] = 99; C.autoPick(c); ok(c);
    // 本職（◎か○）で埋められる枠の数は、置き方をすべて試したときの最大と同じになる
    const want = C.slotsOf(c), at = c.order.map((id) => c.squad.find((p) => p.id === id)), owner = new Map();
    const put = (i, seen) => c.squad.some((p) => { if (apt(p, want[i]) < 2 || seen.has(p)) return false; seen.add(p); if (!owner.has(p) || put(owner.get(p), seen)) { owner.set(p, i); return true; } return false; });
    const most = want.filter((_, i) => put(i, new Set())).length, good = at.filter((p, i) => apt(p, want[i]) >= 2).length;
    assert.equal(good, most, `${form} ${star} ${seed}`); assert.equal(at[0].pos, 'GK'); assert.equal(C.lacking(c).length === 0, good === 7);
    // 同じ位置なら、控えに自分より強い選手は残っていない
    const v = (p) => overall(p) + condUp(p); at.forEach((p, i) => { for (const q of c.squad) if (!at.includes(q) && apt(q, want[i]) >= apt(p, want[i])) assert.ok(v(q) <= v(p), `${form} ${q.name}>${p.name}`); });
  }
});

test('クラブ経営: 放出リストに載せると、移籍期間中にオファーが届き、選んだ額で売れる', () => {
  let n = 0;
  for (let i = 0; i < 12; i++) {
    const c = C.createClub({ name: 'テスト', short: 'テスト', kit, away, seed: 40 + i }), p = c.squad.find((q) => !c.order.includes(q.id) && q.pos !== 'GK');
    assert.deepEqual(C.offersFor(c, p), []); assert.ok(C.setSale(c, p, true));
    const l = C.offersFor(c, p); assert.ok(l.length >= 1 && l.length <= 3); n += l.length;
    for (const o of l) { assert.ok(C.worth(c, o) > C.sellPrice(p), 'すぐ手放すより高い'); assert.ok(C.worth(c, o) <= C.price(p) * 1.4); assert.ok(c.w.sq[o.club]); }
    C.setSale(c, p, false); C.setSale(c, p, true); assert.deepEqual(C.offersFor(c, p), l, '載せ直しても変わらない');
    C.refuse(c, l[0]); assert.equal(C.offersFor(c, p).length, l.length - 1); assert.equal(C.acceptOffer(c, l[0]), null, '断った話は戻らない');
    while (c.day < 2) C.finishMatch(c, { my: 1, op: 0 }); assert.equal(C.windowOpen(c), false); assert.deepEqual(C.offersFor(c, p), [], '期間外は来ない');
    while (c.day < 3) C.finishMatch(c, { my: 1, op: 0 }); const o = C.offersFor(c, p)[0], m = c.money, k = c.squad.length; assert.ok(o);
    assert.equal(C.acceptOffer(c, o), p); assert.equal(c.money, m + o.fee); assert.equal(c.squad.length, k - (o.q ? 0 : 1)); assert.ok(c.w.sq[o.club].some((q) => q.name === p.name));
  }
  assert.ok(n > 14, `${n}`);
});
test('クラブ経営: 加入した年の選手と、足りなくなるキーパーは放出リストに載せられない', () => {
  const c = C.createClub({ name: 'テスト', short: 'テスト', kit, away, seed: 5 }); c.money = 99999; const q = C.sign(c, 0); assert.equal(C.setSale(c, q, true), false);
  const g = c.squad.filter((p) => p.pos === 'GK'); if (g.length === 1) assert.equal(C.setSale(c, g[0], true), false);
  while (c.squad.length > 8) c.squad.pop(); assert.ok(c.squad.every((p) => !C.setSale(c, p, true)));
});
