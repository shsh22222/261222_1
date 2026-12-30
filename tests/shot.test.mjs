// ゴール前: キーパーとの読み合い、折り返し、コーナーの選び方
import test from 'node:test';
import assert from 'node:assert/strict';
import { F } from '../src/sim/match.js';
import { hyp } from '../src/core/math.js';
import { SPOTS, leanOf, tell, wingStance } from '../src/sim/duel.js';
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
test('サイドの深い所: ニアに付かれたら折り返し、中へ出られたらニア。読みが合うほど入る', () => {
  const rate = (plan, act) => { let r = 0; for (let i = 0; i < N; i++) {
    const m = newMatch({ level: 3, seed: i + 1 }), sg = i % 2 ? 1 : -1, a = m.players[4], p = m.players[5], g = m.gkOf(1); clear(m, a, p); put(m, a, sg * 8.5, 6); a.prot = 9; const hold = () => { p.x = -sg * 0.5; p.z = 8 - F.HL; }; hold(); g.wing1 = a; g.wingT = 1e9; g.plan = plan;
    for (let k = 0; k < 40; k++) { m.setStick(0, 0); m.advance(1 / 60); hold(); a.x = sg * 8.5; } m.events.length = 0;
    if (act === 'near') m.shoot(a, 0.5, 0, 0, { x: sg * 2.9 }); else { m.pass(a, 0, 0, 'ground', p); m.queue = { k: 'shoot', power: 0.4, t: m.time + 3, at: m.time, x: 0, z: -1 }; m.setCtrl(p); m.setStick(0, -1); } if (end(m) === 'goal') r++; } return r / N; };
  const v = [rate('post', 'near'), rate('mid', 'near'), rate('post', 'cut'), rate('mid', 'cut')]; console.log('# ニアへ 付く/出る', v[0], v[1], '折り返し 付く/出る', v[2], v[3]); assert.ok(v[1] > v[0] + 0.3 && v[2] > v[3] + 0.15);
});
test('折り返しを続けると、キーパーが中へ出てくるようになる', () => {
  const mid = (n) => { let r = 0; for (let i = 0; i < 100; i++) { const m = newMatch({ level: 3, seed: i + 1 }); for (let k = 0; k < n; k++) tell(m, 0, 'wing'); wingStance(m, m.gkOf(1), m.players[4], 0.7); if (m.gkOf(1).plan === 'mid') r++; } return r; }; assert.ok(mid(3) > mid(0) + 20);
});
test('こぼれ球: 打つと、近くの味方が詰めに走る。両チームとも', () => {
  for (const t of [0, 1]) { const m = newMatch({ level: 3, more: { autoSave: true } }), a = m.players[t * 7 + 5], b = m.players[t * 7 + 4]; put(m, a, 0, 14); b.x = 6; b.z = m.dir(t) * (F.HL - 14); b.role = 'MF'; m.shoot(a, 0.5, 0, 0, { x: 2.5 }); const d0 = F.HL - b.z * m.dir(t); for (let i = 0; i < 36; i++) m.advance(1 / 60); assert.ok(F.HL - b.z * m.dir(t) < d0 - 1.5, `team${t} ${d0} ${F.HL - b.z * m.dir(t)}`); }
});
test('コーナー: 手薄な所が見えていて、そこへ蹴るほど点になる。続けてねらうと、手薄でなくなる', () => {
  const go = (z, free) => { let r = 0, n = 0; for (let i = 0; n < 70; i++) { const m = newMatch({ level: 3, seed: i + 1 }), s = -1, sx = i % 2 ? 1 : -1; for (let k = 0; k < 40; k++) m.advance(1 / 60); m.phase = 'play'; m.toOut('corner', 0, sx * 21.7, s * 33.7, 0.1); while (!(m.phase === 'set' && m.set?.ready)) m.advance(1 / 60); const G = m.set.gap; if ((G === z) !== free) continue; n++;
    m.set.aim = { x: SPOTS[z][0] * sx, z: s * (F.HL - SPOTS[z][1]) }; m.setStick(0, 0); m.advance(0.05); assert.equal(m.set.free, free, `見た目 ${z} ${G}`); m.takeSet('lob'); m.events.length = 0;
    for (let k = 0; k < 330; k++) { const p = m.ctrl; if (p && m.passTo === p && !m.queue && hyp(m.ball.x - p.x, m.ball.z - p.z) < 5) { m.setStick(-p.x / 9, s); m.press('shoot'); m.releaseBtn('shoot'); } m.advance(1 / 60); if (m.events.splice(0).some((e) => e.type === 'goal' && e.team === 0)) { r++; break; } } } return r / n; };
  const v = [go(1, true), go(1, false), go(2, true), go(2, false)]; console.log('# ニア 手薄/ふつう', v[0].toFixed(2), v[1].toFixed(2), 'ファー', v[2].toFixed(2), v[3].toFixed(2)); assert.ok(v[0] + v[2] > v[1] + v[3] + 0.1);
  const near = (n) => { let r = 0; for (let i = 0; i < 100; i++) { const m = newMatch({ level: 3, seed: i + 1 }); m.tell[0].spot[1] = n; m.phase = 'play'; m.toOut('corner', 0, 21.7, -33.7, 0.1); while (m.phase !== 'set') m.advance(1 / 60); if (m.set.gap === 1) r++; } return r; }; assert.ok(near(2) < near(0) - 10);
});
test('決まらなかった理由: 体勢、角度、読みが、そのとおりに出る', () => {
  const why = (f) => { const m = newMatch({ level: 3, seed: 5 }), p = m.players[5], g = m.gkOf(1); clear(m, p); put(m, p, 0, 12); g.x = 0; g.z = 5 - F.HL; const o = f(m, p, g) || {}; m.shoot(p, o.pw ?? 0.5, 0, 0, { x: o.x ?? 2.5, fl: o.fl }); return m.why; };
  assert.equal(why(() => {}).save, ''); assert.equal(why((m, p) => { p.h = 0; }).miss, '体勢が悪い'); assert.equal(why((m, p) => put(m, p, 10, 5)).miss, '角度がない'); assert.equal(why((m, p, g) => { g.z = 1 - F.HL; return { fl: 'chip' }; }).save, '残られた'); assert.equal(why((m) => { for (let i = 0; i < 4; i++) tell(m, 0, 'R'); }).save, '同じ側を読まれた'); assert.equal(why(() => ({ pw: 1 })).miss, '力みすぎ');
});
test('こぼれ球: ゴール前のこぼれ球へ「シュート」を押すと、滑らずに、来た球をそのまま打つ', () => {
  let shots = 0, slid = 0;
  for (let i = 0; i < 20; i++) {
    const m = newMatch({ seed: 70 + i, level: 2 }), P = m.players[5], g = m.players[7]; m.phase = 'play'; m.set = null; m.owner = null; m.setCtrl(P);
    for (const q of m.players) if (q !== P && q !== g) { q.x = -14; q.z = 10; } P.x = 1; P.z = -F.HL + 9; P.vx = P.vz = 0; g.x = -2; g.z = -F.HL + 1;
    m.last = g; m.passTo = null; m.shotBy = null; m.shotT = 0; m.shotAt = m.time - 0.4; m.ball.reset(0.5, -F.HL + 4); m.ball.vx = 0.6; m.ball.vz = 6; const n = m.stats[0].shots;
    assert.ok(m.attacking); m.press('shoot'); for (let k = 0; k < 5; k++) m.advance(1 / 60); m.releaseBtn('shoot');
    for (let k = 0; k < 60; k++) { m.advance(1 / 60); if (P.state === 'slide') slid++; if (m.stats[0].shots > n) { shots++; break; } }
  }
  assert.equal(slid, 0); assert.ok(shots >= 14, `${shots}/20`);
});
