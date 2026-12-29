// 試合の記録。実況や新聞が読む形になっているか
import test from 'node:test'; import assert from 'node:assert/strict';
import { newMatch } from './balance.mjs'; import { Bot } from './bot.mjs'; import { LOG_MAX } from '../src/sim/log.js';
test('1試合の記録が残り、点の記録が実際の得点と合う', () => {
  const kinds = new Set(); for (let s = 0; s < 3; s++) {
    const m = newMatch({ seed: 40 + s, level: 1, noClock: false }), b = new Bot(m, { skill: 0.8 }); let g = 0;
    while (g++ < 60 * 900) { b.step(1 / 60); m.advance(1 / 60); m.events.length = 0; if (m.phase === 'goal' && m.pt > 1) m.afterGoal(); if (m.phase === 'break') { if (m.half === 1) m.nextHalf(); else break; } }
    const gl = m.log.filter((x) => x.k === 'goal'); assert.equal(gl.length, m.goals.length); for (const x of m.log) kinds.add(x.k);
    gl.forEach((x, i) => { assert.equal(x.z, m.goals[i].team); assert.equal(x.sc[0] + x.sc[1], i + 1); assert.ok(x.d >= 0 && x.d < 60); });
    assert.ok(m.log.length > 20 && m.log.length <= LOG_MAX, `件数 ${m.log.length}`); assert.deepEqual(JSON.parse(JSON.stringify(m.log)), m.log); assert.ok(m.log.every((x, i) => !i || x.t >= m.log[i - 1].t));
  }
  for (const k of ['shot', 'goal', 'save', 'steal', 'halftime', 'fulltime']) assert.ok(kinds.has(k), k);
});
