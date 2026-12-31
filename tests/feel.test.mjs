// 球を持つ側の1対1: 重心の逆を突くと抜け、同じ側へ行くと読まれる。切り返し、ため、能力の形の違い
import test from 'node:test'; import assert from 'node:assert/strict';
import { F } from '../src/sim/match.js';
import { newMatch } from './balance.mjs';
import { hyp } from '../src/core/math.js';
import { touchLen } from '../src/sim/dribble.js';
// 自分の p が球を持ち、相手 q が前に立つ。ほかは外す。攻める向きは -z
export const face = (seed, o = {}) => {
  const m = newMatch({ level: o.level ?? 3, seed }), p = m.players[5], q = m.players[11]; m.noGauge = true;
  for (const k of m.players) if (k !== p && k !== q) { k.out = true; k.x = k.z = -99; }
  p.st = { ...p.st, tec: 65, fnt: 65, bod: 65, acc: 65, top: 65, ...o.p }; q.st = { ...q.st, tac: 65, rea: 65, bod: 65, acc: 65, top: 65 }; Object.assign(p, { x: 0, z: 12, vx: 0, vz: 0, h: Math.PI, prot: 0, feint: -3 }); Object.assign(q, { x: 0, z: 12 - (o.d ?? 2), vx: 0, vz: 0, h: 0 });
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
  const dist = (spd, slow) => { const { m, p, q } = face(5, { p: { acc: spd } }); q.out = true; q.x = q.z = -99; run(m, 0, -(slow ? 0.55 : 0.98), 0.7); const z = p.z, v = p.spd; run(m, 0, -1, 0.7); return z - p.z; };
  const V = (spd) => dist(spd, true) / dist(spd, false); console.log('# ため', V(40).toFixed(3), V(90).toFixed(3)); assert.ok(V(90) > 1.0 && V(90) > V(40)); assert.ok(touchLen({ st: { tec: 90 } }) < touchLen({ st: { tec: 45 } }) - 0.1);
});
// 相手が踏みこみ始めた所から。hide: 踏みこみを見て、球を足元へ引く / turn: 体を入れて隠す
const lunge = (seed, act) => { const { m, p, q } = face(seed, { d: 1.7 }); let b = 1; m.bare = () => b; q.poke = { t: -0.3, b: 0, w: 0.3 }; m.setState(q, 'pass', 0.54); if (act === 'turn') { p.h = 0; m.ball.reset(0, 12.6); }
  let r = ''; run(m, 0, act === 'turn' ? 0.4 : 0, 0.75, (t) => { if (t > 0.17 && act === 'hide') b = 0; if (t > 0.17 && t < 0.2 && act === 'feint') { m.setStick(1, 0); m.press('feint'); } for (const e of m.events.splice(0)) if (['steal', 'dodge'].includes(e.type) || (e.type === 'beat' && !r)) r ||= e.type; }); return r; };
test('踏みこみが見えてから球を引く、体で隠す、かわすと、足を出した相手が置いていかれる。何もしなければ奪われる', () => {
  const c = {}; for (const k of ['none', 'hide', 'turn', 'feint']) { c[k] = {}; for (let i = 0; i < 40; i++) { const r = lunge(i + 1, k) || 'なし'; c[k][r] = (c[k][r] || 0) + 1; } } console.log('# 踏みこみ', JSON.stringify(c));
  assert.ok(c.none.steal > 28); assert.ok((c.hide.steal || 0) < 10 && c.hide.beat > 25); assert.ok((c.turn.steal || 0) < 18); assert.ok(c.feint.dodge > 30);
});
test('続けて滑るとかわされて起き上がりも遅れ、空いた球を1回で狙うときれいに奪える', () => {
  const slide = (n, bare, seed) => { const { m, p, q } = face(seed, { d: 1.9 }); m.setCtrl(null); m.bare = () => bare; m.slid[1] = { v: n, at: m.time }; m.slide(q); for (let i = 0; i < 40; i++) { m.advance(1 / 60); for (const e of m.events.splice(0)) if (e.p === q && e.type === 'tackle') return 1; } return 0; };
  const r = [0, 0]; for (let i = 0; i < 150; i++) { r[0] += slide(0, 1, i + 1); r[1] += slide(2, 1, i + 1); } console.log('# 滑る 1回目', r[0], '連打', r[1]); assert.ok(r[0] > 117 && r[1] < 45, r.join());
});
