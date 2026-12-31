// 守り: 空いた瞬間に出した足は奪い、隠された球へ出した足は外される。構えれば遅らせ、道に立てば切れ、1人が寄せたら後ろが埋まる
import test from 'node:test'; import assert from 'node:assert/strict';
import { Match, F } from '../src/sim/match.js';
import { mk } from './balance.mjs';
import { guard, show } from './guard.mjs';
import { hyp } from '../src/core/math.js';
const scene = (seed, o = {}) => { const m = new Match({ teams: [mk('jpn'), mk('usa')], user: 0, level: 2, seed, halfSec: 90, noClock: true, ...o }); m.recording = false; m.start(); m.phase = 'play'; m.events.length = 0; return m; };
// 相手 q が球を持ち、自分の p が goal 側の dist m に立つ
const duel = (seed, dist = 1.3) => { const m = scene(seed), q = m.players[13], p = m.players[4]; for (const k of m.players) if (k !== p && k !== q && !k.gk) { k.x = k.team ? -18 : 18; k.z = 0; } q.x = 0; q.z = 5; q.h = 0; q.vx = q.vz = 0; p.x = 0; p.z = 5 + dist; p.h = Math.PI; p.vx = p.vz = 0; m.ball.reset(0, 5.5); m.owner = m.last = q; m.had0 = q; m.gotAt = m.time - 5; q.think = 9; m.setCtrl(p); return { m, p, q }; };
const tapPress = (m, bare) => { m.bare = () => bare; m.press('press'); for (let i = 0; i < 3; i++) m.advance(1 / 60); m.releaseBtn('press'); for (let i = 0; i < 24; i++) { m.owner?.team === 1 && (m.owner.think = 9); m.advance(1 / 60); } };
test('空いた瞬間に短く押すと奪い、収まった球へ押すと足が止まる', () => {
  let a = 0, b = 0, stun = 0; for (let i = 0; i < 60; i++) { const x = duel(i + 1); tapPress(x.m, 1); if (x.m.events.some((e) => e.type === 'steal' && e.p === x.p)) a++; const y = duel(i + 1); tapPress(y.m, 0); if (y.m.events.some((e) => e.type === 'steal' && e.p === y.p)) b++; else if (y.p.stun > 0) stun++; }
  console.log('# 奪う', a, b, '外された', stun); assert.ok(a >= 42, `空き ${a}`); assert.ok(b <= 15, `収まり ${b}`); assert.ok(stun >= 30, `止まる ${stun}`);
});
test('きれいに奪うと、倒していた向きへ運び出せる', () => {
  let n = 0; for (let i = 0; i < 20; i++) { const { m, p } = duel(i + 90); m.setStick(1, 0); m.steal(p, m.owner, true); if (m.owner !== p) continue; n++; assert.ok(p.vx > 3 && p.zip > m.time); } assert.ok(n > 14);
});
test('突っこむ相手ほどかわされやすく、構えた相手は抜きにくい', () => {
  const { m, p, q } = duel(1, 2); assert.equal(m.rash(p, q), 0); assert.ok(m.facedBy(p, q) > 0.8); p.vz = -7; assert.ok(m.rash(p, q) > 0.9); assert.ok(m.facedBy(p, q) < 0.1);
  p.vz = 0; p.z = q.z - 2; assert.equal(m.facedBy(p, q), 0); // 抜かれたあとは、待っていることにならない
});
test('蹴られた瞬間に道に立っていれば読める。押しつづけていると読めない', () => {
  const { m, p, q } = duel(3); p.x = 0; p.z = 12; m.ball.vx = 0; m.ball.vz = 14; m.owner = null; m.passFrom = q; m.passAt = m.time; m.passKind = 'ground'; assert.equal(m.reads(p), true);
  m.passAt += 1; m.held.press = 1; assert.equal(m.reads(p), false); m.held.press = 0; p.x = 6; assert.equal(m.reads(p), false);
});
test('1人が寄せると、もう1人が自分のゴールとの間を埋める', () => {
  let n = 0, ok = 0; for (let i = 0; i < 10; i++) { const m = scene(40 + i, { user: -1 }); for (let k = 0; k < 60 * 25; k++) { m.advance(1 / 60); m.events.length = 0; if (m.phase === 'goal') m.afterGoal(); const o = m.owner; if (!o || o.gk || k % 30 || m.phase !== 'play' || m.time - m.gotAt < 0.5) continue; const t = 1 - o.team, c = m.tm[t].cv?.p, s = m.dir(t); if (!c) continue; n++; if ((o.z - c.z) * s > 0 && hyp(c.x - o.x, c.z - o.z) < 9) ok++; } }
  console.log('# 後ろを埋める', ok, n); assert.ok(n > 15 && ok / n > 0.7, `${ok}/${n}`);
});
test('待って短く押す守り方が、押しっぱなしに大きくは負けず、相手も攻めてくる', () => {
  const a = guard(3, 'think', 3), b = guard(3, 'hold', 3); console.log('# 考える', show(a).slice(0, 60)); assert.ok(a.ga <= b.ga + 6, `${a.ga} ${b.ga}`); assert.ok(a.shA > 5, '相手も攻めてくる');
});
