import test from 'node:test'; import assert from 'node:assert/strict';
import { shotTrial, newMatch } from './balance.mjs';
import { ALL_TEAMS, STYLES } from '../src/data/teams.js';
import { LEVELS } from '../src/sim/match.js'; import { SAVE } from '../src/sim/save.js'; import { LV_RATE } from '../src/modes/records.js';
const goals = (style, D, n = 70) => { let g = 0; for (let i = 0; i < n; i++) g += shotTrial({ D, hold: 0.35, aim: i % 2 ? 0.8 : -0.8, level: 2, seed: i * 5 + 1, style }).res === 'goal'; return g / n; };
test('どのチームにも持ち味があり、代表16か国で7種類すべてから選べる', () => {
  for (const t of ALL_TEAMS) assert.ok(STYLES[t.style], t.id);
  assert.equal(new Set(ALL_TEAMS.filter((t) => t.nation).map((t) => t.style)).size, Object.keys(STYLES).length);
});
test('大砲は20m前後から入りやすいが、どこからでも入るわけではない', () => {
  const a = goals('all', 21), b = goals('cannon', 21), c = goals('cannon', 32); console.log(`21m 万能 ${a.toFixed(2)} 大砲 ${b.toFixed(2)} / 32m 大砲 ${c.toFixed(2)}`);
  assert.ok(b > a + 0.12, '20m前後'); assert.ok(c < 0.1, '32m');
});
test('韋駄天は速く、つなぎと必殺は一蹴が早くたまり、かわし屋は抜きやすく奪われにくく、鉄壁は奪いやすい', () => {
  const M = Object.fromEntries(Object.keys(STYLES).map((k) => [k, newMatch({ style: k, level: 2 })])), v = (k) => M[k].vmax(M[k].players[6]);
  for (const k in M) if (k !== 'speed') assert.ok(v('speed') > v(k) * 1.05, k);
  const fill = (k) => { const m = M[k]; m.gauge[0] = 0; m.addGauge(0, 0.1); return m.gauge[0]; }; assert.ok(fill('zone') > fill('all') * 1.3);
  assert.ok(M.pass.fx[0].passG > 2);
  const feint = (k) => { let n = 0; for (let i = 0; i < 80; i++) { const m = newMatch({ style: k, level: 2, seed: i + 1 }), p = m.players[5], q = m.players[12]; for (const o of m.players) if (o !== p && o !== q) { o.x = 19; o.z = -30; } p.x = 0; p.z = 0; q.x = 0; q.z = -1.8; m.owner = p; p.state = 'run'; p.feint = -1; m.feint(p, 0, -1); n += q.stun > 0; } return n / 80; };
  console.log('かわす成功 万能', feint('all'), 'かわし屋', feint('dribble')); assert.ok(feint('dribble') > feint('all') + 0.12);
  assert.ok(M.dribble.fx[0].hold < 0.6 && M.wall.fx[0].steal > 1.3);
});
test('強さは7段階で、上ほど速く、判断が早く、キーパーが強く、報酬も多い', () => {
  assert.equal(LEVELS.length, 7); assert.equal(SAVE.length, 7); assert.equal(LV_RATE.length, 7);
  for (let i = 1; i < 7; i++) { const a = LEVELS[i - 1], b = LEVELS[i]; assert.ok(b.speed > a.speed && b.think < a.think && b.press > a.press && b.keeper > a.keeper && b.aid <= a.aid && LV_RATE[i] > LV_RATE[i - 1], b.name); }
  assert.ok(LEVELS[6].aid >= 0.4, '強い相手でも操作の手助けは残す');
});
