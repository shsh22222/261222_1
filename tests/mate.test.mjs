// 味方の動き出しとパス。倒した向きへ出ること、動き出しに時機があること、出した人と3人目が走ること、流して受けられること
import test from 'node:test'; import assert from 'node:assert/strict';
import { newMatch, mk } from './balance.mjs'; import { Bot } from './bot.mjs'; import { Match, F } from '../src/sim/match.js'; import { hyp, wrapAngle } from '../src/core/math.js';
// 相手を遠くへ置いた、決まった場面を作る
const scene = (seed = 1) => { const m = newMatch({ seed, level: 1 }); for (const q of m.players) if (q.team === 1 && !q.gk) { q.x = -20 + q.idx; q.z = 30; } return m; };
const own = (m, p, x, z) => { p.x = x; p.z = z; p.vx = p.vz = 0; m.ball.reset(x, z); m.owner = p; m.last = p; p.prot = 9; m.setCtrl(p); };

test('倒した向きに味方がいれば、もっと開いた別の味方がいても、その向きへ出す', () => {
  const m = scene(), [, a, b, c, d, e, f] = m.players, s = m.dir(0); own(m, a, 0, 10); for (const q of [d, e, f]) { q.x = 0; q.z = 32; } // 後ろに固める
  b.x = 6; b.z = 10 + s * 9; c.x = -5; c.z = 10 + s * 10; b.vx = b.vz = c.vx = c.vz = 0; const o = m.players[9]; o.x = b.x + 1.4; o.z = b.z + s; // b だけに相手がついている
  const to = (q, off) => { const g = Math.atan2(q.x - a.x, q.z - a.z) + off; return m.pickTarget(a, Math.sin(g), Math.cos(g), 'ground'); };
  for (const off of [-0.15, 0, 0.15]) { assert.equal(to(b, off), b); assert.equal(to(c, off), c); }
});
test('スルーは、止まっている味方には足元、走り出した味方には裏へ届く', () => {
  const m = scene(), [, a, b] = m.players, s = m.dir(0); own(m, a, 0, 8); b.x = 5; b.z = 8 + s * 8; const lead = (v) => { b.vx = 0; b.vz = s * v; return (m.aimPass(a, b, 'through', 0, 0).z - b.z) * s; };
  const still = lead(0), back = lead(-4), half = lead(4), full = lead(7.5); console.log('先へ出る距離 誘い中', back.toFixed(1), '静止', still.toFixed(1), '走り始め', half.toFixed(1), '全速', full.toFixed(1));
  assert.ok(still < 4 && back < 4); assert.ok(half > still + 2); assert.ok(full > half + 2);
});
test('スルーは、同じ味方でも倒した向きで、内側と外側の裏を選べる', () => {
  const m = scene(), [, a, b] = m.players, s = m.dir(0); own(m, a, 0, 8); b.x = 3; b.z = 8 + s * 9; b.vx = 0; b.vz = s * 7.5; const at = (g) => m.aimPass(a, b, 'through', Math.sin(g), Math.cos(g) * s).x; assert.ok(at(0.5) - at(0) > 3);
});
// 自動対戦で、動き出しの種類と順番を見る
test('壁パス、3人目、誘ってからの走り、逆サイドの幅が、両チームに自然に出る', () => {
  const n = {}, both = [0, 0]; let cueBack = 0, cues = 0, wide = 0, t = 0;
  for (let g = 0; g < 10; g++) {
    const m = new Match({ teams: [mk('jpn'), mk('usa')], user: -1, seed: 90 + g, halfSec: 45, kickTeam: g % 2 }), was = new Map(); m.recording = false; m.start();
    for (let i = 0; i < 60 * 240; i++) {
      m.advance(1 / 60); m.events.length = 0;
      if (m.phase === 'play') for (const p of m.players) { const on = p.run > 0; if (on && !was.get(p)) { n[p.rk] = (n[p.rk] || 0) + 1; both[p.team]++; assert.ok(Math.abs(p.runX) <= F.HW); if (p.cue > 0) { cues++; if ((p.cz - p.z) * m.dir(p.team) < 0) cueBack++; } } was.set(p, on); }
      const o = m.owner; if (m.phase === 'play' && o && !o.gk && Math.abs(o.x) > 6 && i % 30 === 0) { t++; wide += m.players.some((q) => q.team === o.team && q.x * o.x < 0 && Math.abs(q.x) > 11); }
      if (m.phase === 'goal' && m.pt > 1) m.afterGoal(); if (m.phase === 'break') { if (m.half === 1) m.nextHalf(); else break; }
    }
  }
  console.log(n, both, `逆サイドに人がいる割合 ${(wide / t).toFixed(2)}`);
  assert.ok(n.wall > 8 && n.third > 4 && n.come > 1); assert.ok(cues > 10 && cueBack > cues * 0.6); // 「二段走り」と「背後の影」のほかは、下がって誘う
  assert.ok(Math.min(...both) > Math.max(...both) * 0.5);
});
test('進む向きへ倒したまま受けると、止まって受けるより速く運び出せる', () => {
  const run = (st) => { const m = scene(3), [, a, b] = m.players, s = m.dir(0); own(m, a, 4, 14); b.x = 6; b.z = 10; b.vz = s * 6; b.h = Math.PI; m.pass(a, 0, s, 'ground', b); for (let i = 0; i < 180 && m.owner !== b; i++) { m.setStick(0, st ? s : 0); m.advance(1 / 60); } assert.equal(m.owner, b); const z = b.z; for (let i = 0; i < 18; i++) { m.setStick(0, s); m.advance(1 / 60); } return (b.z - z) * s; };
  const flow = run(true), stop = run(false); console.log('受けて0.3秒で進む距離 流す', flow.toFixed(2), '止める', stop.toFixed(2)); assert.ok(flow > stop + 0.3);
});
