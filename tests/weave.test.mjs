// つなぐと崩れる: 大きく速く動かすほど守備が遅れ、持ちつづけると戻る。持っている人のまわりには4人が顔を出す
import test from 'node:test'; import assert from 'node:assert/strict';
import { newMatch } from './balance.mjs';
import { weaveStep } from '../src/sim/weave.js';
const chain = (n, dx, wait, hold = 0, user = 0) => {
  const m = newMatch({ seed: 1, level: 3, more: { user } }), P = m.players.filter((p) => p.team === 0 && !p.gk); m.phase = 'play'; const step = (own, sec) => { for (let i = 0; i < sec * 60; i++) { m.time += 1 / 60; weaveStep(m, 1, own, own.x, own.z, 1 / 60); } };
  let a = P[0]; a.x = -dx / 2; a.z = 0; m.prevPass = null; step(a, 0.5); for (let i = 0; i < n; i++) { const b = P[(i + 1) % 4]; b.x = -a.x; b.z = 0; m.prevPass = a; a = b; step(b, wait); } if (hold) step(a, hold); return { v: m.tm[1].wv.v, lag: Math.abs(m.tm[1].wv.x - a.x), said: m.events.filter((e) => e.type === 'shift').length };
};
test('つなぐ: 大きく速く動かすほど相手がずれる。止まって持つと数秒で立て直される', () => {
  const near = chain(4, 5, 0.6), far = chain(4, 16, 0.6), slow = chain(4, 16, 3.5), held = chain(4, 16, 0.6, 5); console.log('# ずれ', near.v.toFixed(2), far.v.toFixed(2), 'ゆっくり', slow.v.toFixed(2), '持つ', held.v.toFixed(2));
  assert.ok(far.v > 0.7 && far.v > near.v + 0.15 && slow.v < far.v - 0.3 && held.v < 0.2); assert.equal(chain(0, 16, 1).v, 0); assert.ok(chain(4, 16, 0.3).lag > 3 && held.lag < 1); assert.equal(far.said, 1);
});
test('つなぐ: 奪われたらずれは消える。相手につながれても、自分の守備のずれは小さい', () => {
  const m = newMatch({ seed: 2, level: 3 }), [a, b] = m.players.filter((p) => p.team === 0 && !p.gk), q = m.players[10]; m.phase = 'play'; a.x = -8; b.x = 8; weaveStep(m, 1, a, -8, 0, 0.1); m.prevPass = a; weaveStep(m, 1, b, 8, 0, 0.1); assert.ok(m.tm[1].wv.v > 0.3); weaveStep(m, 1, q, 0, 0, 0.1); assert.equal(m.tm[1].wv.v, 0);
  assert.ok(chain(4, 16, 0.6, 0, 1).v < chain(4, 16, 0.6).v * 0.6);
});
test('顔を出す: 味方が持つと、まわりの4人までが画面の中へ寄って受けに来る', () => {
  let n = 0, k = 0, four = 0, near = 0; for (let seed = 1; seed <= 6; seed++) { const m = newMatch({ seed, level: 1, more: { user: -1 } }); for (let i = 0; i < 60 * 40; i++) { m.advance(1 / 60); const o = m.owner; if (i % 20 || !o || o.gk || m.phase !== 'play') continue; k++; const l = m.mates(o).filter((p) => !p.gk && p.sup); n += l.length; four += l.some((p) => p.sup === 4); near += m.mates(o).filter((p) => !p.gk && Math.hypot(p.x - o.x, p.z - o.z) < 14).length; } }
  console.log('# 寄る人数', (n / k).toFixed(2), '4人目', (four / k).toFixed(2), '14m以内', (near / k).toFixed(2)); assert.ok(n / k > 2.6 && four / k > 0.3 && near / k > 3);
});
