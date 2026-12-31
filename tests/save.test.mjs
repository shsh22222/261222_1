// 自分のキーパー: 体の近くへ来た球は、指が間に合わなくても止まる。隅は指しだい
import test from 'node:test'; import assert from 'node:assert/strict';
import { newMatch } from './balance.mjs'; import { F } from '../src/sim/match.js';
// 相手が x へ打つ。hand: 指の使い方
function shoot(seed, x, y, hand, level = 1) {
  const m = newMatch({ seed, level }); for (let i = 0; i < 60; i++) m.advance(1 / 60); m.events.length = 0; const s = -m.dir(0), g = m.gkOf(0), o = m.players[10]; for (const p of m.players) if (p !== g && p !== o) { p.x = -20 + p.idx; p.z = -s * 20; p.out = true; } o.x = 9; o.z = s * (F.HL - 20); o.out = true; g.x = 0; g.z = s * (F.HL - 1); m.phase = 'play'; m.pt = 1; m.set = null; m.passTo = null; const bz = s * (F.HL - 13.5); m.owner = null; m.last = o; m.shotBy = o; m.shotAt = m.time;
  const T = 0.6; m.ball.reset(0, bz); m.ball.vx = x / T; m.ball.vz = (s * 13.5) / T; m.ball.vy = y / T + 4.9 * T; let r = null, n = 0, seen = false;
  for (let i = 0; i < 60 * 6 && !r; i++) { const S = m.special; if (S?.mode === 'save') { seen = true; n++; if (hand === 'rest' && n < 15) m.saveAim = { x: m.saveAim.x + 0.004, y: m.saveAim.y }; if (hand === 'good' && S.stage === 'fly') m.saveAim = { x: S.cross.x, y: S.cross.y }; } m.advance(1 / 60); for (const e of m.events.splice(0)) if (e.type === 'save' && e.p === g) r = 'save'; else if (e.type === 'goal') r = 'goal'; }
  return [r, seen];
}
const rate = (x, y, hand, level) => { let ok = 0, n = 0; for (let i = 1; i <= 60; i++) for (const k of [-1, 1]) { const [r] = shoot(i * 7, x * k, y, hand, level); if (r) { n++; ok += r === 'save'; } } assert.ok(n > 90, '枠に来た数 ' + n); return ok / n; };
test('正面へ来た球は、指を動かせなくても、ずれて触れていても、ほぼ止まる', () => { for (const w of ['idle', 'rest']) { const r = rate(0.8, 0.9, w); console.log('正面', w, r.toFixed(2)); assert.ok(r > 0.93); } });
test('隅へ来た球は、指で届けば止まり、何もしなければ入る', () => { const a = rate(2.9, 0.9, 'good'), b = rate(2.9, 0.9, 'rest'); console.log('隅 指', a.toFixed(2), '放置', b.toFixed(2)); assert.ok(a > 0.97); assert.ok(b < 0.3); });
test('強い相手ほど、体の近くでも任せきりにはできない', () => { const a = rate(1.4, 0.9, 'rest', 1), b = rate(1.4, 0.9, 'rest', 5); console.log('1.4m ふつう', a.toFixed(2), '怪物', b.toFixed(2)); assert.ok(a > 0.4 && a > b + 0.1); });
