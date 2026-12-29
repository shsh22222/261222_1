// ゴール前: キーパーとの読み合い、折り返し、コーナーの選び方
import test from 'node:test';
import assert from 'node:assert/strict';
import { F } from '../src/sim/match.js';
import { hyp } from '../src/core/math.js';
import { leanOf, tell } from '../src/sim/duel.js';
import { newMatch } from './balance.mjs';
const N = 60, clear = (m, ...k) => { for (const q of m.players) if (!q.gk && !k.includes(q)) { q.out = true; q.x = q.z = -99; } };
const end = (m, max = 200) => { for (let k = 0; k < max; k++) { m.advance(1 / 60); for (const e of m.events.splice(0)) if (['goal', 'save', 'claim', 'miss', 'post', 'out'].includes(e.type)) return e.type; } return ''; };
const put = (m, p, x, D) => { p.x = x; p.z = m.dir(p.team) * (F.HL - D); p.h = m.dir(p.team) > 0 ? 0 : Math.PI; m.ball.reset(p.x, p.z); m.owner = m.last = p; p.feint = -1; if (p.team === m.user) m.setCtrl(p); };

test('浮かせる球: 出てきたキーパーの頭は越え、残ったキーパーには取られる。両チームに同じように効く', () => {
  const rate = (team, out) => { let g = 0; for (let i = 0; i < N; i++) { const m = newMatch({ level: 3, seed: i + 1, more: { autoSave: true } }), p = m.players[team * 7 + 5], k = m.gkOf(1 - team); clear(m, p); put(m, p, ((i % 5) - 2) * 0.8, 11); k.x = p.x * 0.3; k.z = m.dir(team) * (F.HL - out); m.shoot(p, 0.4, 0, m.dir(team), { fl: 'chip' }); if (end(m) === 'goal') g++; } return g / N; };
  for (const t of [0, 1]) { const a = rate(t, 5), b = rate(t, 1.4); console.log(`# 浮かせる team${t} 出た${a} 残った${b}`); assert.ok(a > 0.6 && b < 0.2); }
});
test('同じ側ばかり打つと、キーパーがそちらへ寄る。逆へ打てば戻る', () => {
  const m = newMatch({ level: 3 }), g = m.gkOf(1); assert.equal(leanOf(m, g), 0); tell(m, 0, 'R'); assert.ok(leanOf(m, g) < 0.2); tell(m, 0, 'R'); tell(m, 0, 'R'); const a = leanOf(m, g); assert.ok(a > 0.6); tell(m, 0, 'L'); tell(m, 0, 'L'); assert.ok(leanOf(m, g) < a * 0.5); assert.equal(leanOf(m, m.gkOf(0)), 0);
});
test('1対1: キーパーは出る時と残る時があり、浮かせる球を見せると残りやすい', () => {
  const rush = (chips) => { let r = 0; for (let i = 0; i < 80; i++) { const m = newMatch({ level: 3, seed: i + 1 }), p = m.players[5]; clear(m, p); put(m, p, 0, 13); for (let k = 0; k < chips; k++) tell(m, 0, 'chip'); m.setStick(0, -1); for (let k = 0; k < 20; k++) m.advance(1 / 60); if (m.gkOf(1).plan === 'rush') r++; } return r / 80; };
  const a = rush(0), b = rush(2); console.log('# 出る割合', a, '浮かせたあと', b); assert.ok(a > 0.3 && a < 0.75 && b < a - 0.15);
});
test('1対1: 出てきたキーパーは切り返しに釣られる。同じ手を重ねると釣られにくい', () => {
  const rate = (cuts) => { let r = 0; for (let i = 0; i < N; i++) { const m = newMatch({ level: 3, seed: i + 1 }), p = m.players[5], g = m.gkOf(1); clear(m, p); put(m, p, 0, 8); g.x = 0; g.z = -F.HL + 4.8; g.plan = 'rush'; g.duel1 = p; g.near1 = 1; g.duelT = m.time; for (let k = 0; k < cuts; k++) tell(m, 0, 'cut'); m.setStick(0.7, -0.7); m.press('feint'); for (let k = 0; k < 12; k++) m.advance(1 / 60); if (g.state === 'dive') r++; } return r / N; };
  const a = rate(0), b = rate(3); console.log('# 釣られる割合', a, '3回目のあと', b); assert.ok(a > 0.6 && b < a - 0.2);
});
