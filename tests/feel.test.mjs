// 球を持つ側の1対1: 重心の逆を突くと抜け、同じ側へ行くと読まれる。切り返し、ため、能力の形の違い
import test from 'node:test'; import assert from 'node:assert/strict';
import { F } from '../src/sim/match.js';
import { newMatch } from './balance.mjs';
import { hyp } from '../src/core/math.js';
import { touchLen } from '../src/sim/dribble.js';
// 自分の p が球を持ち、相手 q が前に立つ。ほかは外す。攻める向きは -z
export const face = (seed, o = {}) => {
  const m = newMatch({ level: o.level ?? 3, seed }), p = m.players[5], q = m.players[10]; m.noGauge = true;
  for (const k of m.players) if (k !== p && k !== q) { k.out = true; k.x = k.z = -99; }
  p.st = { ...p.st, dri: 65, spd: 65, ...o.p }; q.st = { ...q.st, def: 65, spd: 65 }; Object.assign(p, { x: 0, z: 12, vx: 0, vz: 0, h: Math.PI, prot: 0, feint: -3 }); Object.assign(q, { x: 0, z: 12 - (o.d ?? 2), vx: 0, vz: 0, h: 0 });
  m.ball.reset(0, 11.5); m.owner = m.last = m.had0 = p; m.gotAt = m.time - 5; m.setCtrl(p); return { m, p, q };
};
const run = (m, x, z, sec, f) => { for (let i = 0; i < sec * 60; i++) { m.setStick(x, z); m.advance(1 / 60); f?.(i / 60); } };
test('「かわす」は、相手の足の向きと逆なら決まり、同じ側なら読まれる', () => {
  const r = [0, 0]; for (let i = 0; i < 80; i++) for (const k of [0, 1]) { const { m, q } = face(i + 1); q.vx = 3.5; m.setStick(k ? 0.9 : -0.9, -0.4); m.press('feint'); if (m.events.some((e) => e.type === 'beat')) r[k]++; }
  console.log('# 逆', r[0], '同じ側', r[1]); assert.ok(r[0] > 58 && r[1] < 24, r.join());
});
test('切り返すと、追ってきた相手の足が流れる。止まって待つ相手は流れない', () => {
  const gap = (vx) => { const { m, p, q } = face(4, { d: 2.6 }); p.prot = 1; p.vx = p.spd = 6; q.vx = q.spd = vx; m.setStick(-1, -0.3); m.advance(1 / 60); m.advance(1 / 60); return q.swayT > m.time; };
  assert.equal(gap(6), true); assert.equal(gap(0), false);
});
test('ためてから出ると速く、足の速い選手ほど一気に出る。球の扱いで、触る細かさが変わる', () => {
  const dist = (spd, slow) => { const { m, p, q } = face(5, { p: { spd } }); q.out = true; q.x = q.z = -99; run(m, 0, -(slow ? 0.55 : 0.98), 0.7); const z = p.z, v = p.spd; run(m, 0, -1, 0.7); return z - p.z; };
  const V = (spd) => dist(spd, true) / dist(spd, false); console.log('# ため', V(40).toFixed(3), V(90).toFixed(3)); assert.ok(V(90) > 1.0 && V(90) > V(40)); assert.ok(touchLen({ st: { dri: 90 } }) < touchLen({ st: { dri: 45 } }) - 0.1);
});
