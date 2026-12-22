import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/modes/career.js';
import * as K from '../src/modes/cup.js';
import { CHALLENGES, ChallengeJudge, starText, unlockedCount } from '../src/modes/challenge.js';
import { Match } from '../src/sim/match.js';
import { teamById, squadOf, overall, NATIONS } from '../src/data/teams.js';
import { RNG } from '../src/core/math.js';
import { Bot } from './bot.mjs';
const kit = teamById('sak').home, away = teamById('sak').away;
test('クラブ: 30シーズン回しても壊れない', () => {
  const c = C.createClub({ name: 'テスト', short: 'テスト', kit, away, seed: 5 }), r = new RNG(1); let coins = 0; const divs = [];
  for (let s = 0; s < 30; s++) {
    for (let d = 0; d < 7; d++) {
      const f = C.nextFixture(c); assert.ok(f && f.op !== 'me'); const [a, b] = C.simScore(r, C.strength(c) + 6, C.teamStr(c, f.op)); const res = C.finishDay(c, a, b, Array(7).fill(6.5)); coins += a > b ? 260 : 100; assert.equal(res.done, d === 6);
      // お金があれば補強と特訓
      c.scout.forEach((p, i) => { if (!p) return; const w = c.order.map((id) => c.squad.find((q) => q.id === id)).filter((q) => q.pos === p.pos).sort((x, y) => overall(x) - overall(y))[0]; if (w && overall(p) > overall(w) + 2 && coins > C.price(p)) { if (c.squad.length >= C.SQUAD_MAX) { const out = c.squad.find((q) => !c.order.includes(q.id)); C.release(c, out.id); } coins -= C.price(p); assert.ok(C.sign(c, i)); C.autoPick(c); } });
      assert.equal(new Set(c.order).size, 7); assert.ok(c.squad.length <= C.SQUAD_MAX);
    }
    for (const t of c.teams) assert.equal(c.table[t].w + c.table[t].d + c.table[t].l, 7);
    const e = C.endSeason(c); coins += e.prize; divs.push(`${e.from}部${e.rank}位`); assert.ok(c.div >= 1 && c.div <= 4); assert.equal(c.teams.length, 8);
  }
  console.log('経過', divs.join(' '), '強さ', C.strength(c), '残金', coins);
  assert.ok(c.peak <= 2, '昇格できる');
  assert.deepEqual(JSON.parse(JSON.stringify(c)), c, 'そのまま保存できる');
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
