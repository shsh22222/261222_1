import test from 'node:test'; import assert from 'node:assert/strict';
import { newMatch } from './balance.mjs';
// 24mほどの位置から一蹴を構える。守備は動いている途中
const zone = (seed, foes) => {
  const m = newMatch({ level: 2, seed }), p = m.players[5]; p.x = -2; p.z = -14; m.ball.reset(-2, -14); m.owner = p; m.last = p; m.setCtrl(p);
  m.players.filter((q) => q.team && !q.gk).forEach((q, i) => { [q.x, q.z] = foes[i] || [12, 20]; q.vx = 4; q.vz = 3; });
  m.gauge[0] = 1; m.startZone(p); for (let i = 0; i < 200 && m.special.stage !== 'aim'; i++) m.advance(1 / 60); return m;
};
const fly = (m) => { const r = []; for (let i = 0; i < 400 && m.special; i++) { m.advance(1 / 60); r.push(...m.events.splice(0)); } return r; };
test('一蹴: 空いた線は、誰にも当たらず飛ぶ', () => {
  let n = 0;
  for (let i = 0; i < 60; i++) {
    const m = zone(i + 1, [[-1.4, -20], [-4, -22], [2.6, -21], [0.8, -27], [4, -25], [-6, -28]]), o = { x: m.rng.range(-3, 3), y: m.rng.range(0.4, 2.1), bend: m.rng.range(-3, 3) }; if (m.wallOn(o)) continue;
    n++; m.fire(o); assert.ok(!fly(m).some((e) => e.type === 'block'), `${i}`);
  }
  assert.ok(n > 15, `${n}`);
});
test('一蹴: 赤くなる線は、示された相手に必ず当たる。守備は止まっている', () => {
  let n = 0;
  for (let i = 0; i < 60; i++) {
    const m = zone(i + 1, [[0.3, -24], [-2.6, -24.5], [2, -26]]), o = { x: m.rng.range(-3, 3), y: m.rng.range(0.4, 1.2), bend: 0 }, w = m.wallOn(o); if (!w) continue;
    const at = [w.x, w.z]; n++; m.fire(o); const b = fly(m).find((e) => e.type === 'block'); assert.equal(b?.p, w); assert.ok(Math.hypot(w.x - at[0], w.z - at[1]) < 0.3);
  }
  assert.ok(n > 10, `${n}`);
});
test('かわす: 相手の足と逆へ出せば1回目は効き、続けて押すほど読まれる', () => {
  const rate = (k, other) => { let n = 0; for (let i = 0; i < 200; i++) { const m = newMatch({ level: 2, seed: i + 1 }), p = m.players[5], q = m.players[13]; for (const o of m.players) if (o !== p && o !== q) { o.x = 19; o.z = -30; } p.x = p.z = q.x = 0; q.z = -1.8; m.owner = p; p.state = 'run'; p.feint = -1; m.trick[0] = k; if (k) m.skLast = [other ? 'roll' : 'step']; q.vx = -2.4; m.feint(p, 0.7, -0.7); n += q.stun > 0; } return n / 200; };
  const a = rate(0), b = rate(1), c = rate(2); console.log('かわす成功', a, b, c); assert.ok(a > 0.6 && b < a * 0.7 && c < b); const v = rate(1, 1), w = rate(2, 1); console.log('違う技のあと', v, w); assert.ok(v > b + 0.05 && w > c + 0.05, '技を変えると読まれにくい');
});
