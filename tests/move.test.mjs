// プレースタイルで動きが変わることを確かめる。能力は全員同じにして、1つの枠のスタイルだけを両チームで変える
import test from 'node:test'; import assert from 'node:assert/strict';
import { Match, F } from '../src/sim/match.js'; import { FORMATIONS } from '../src/data/teams.js'; import { PARENT } from '../src/data/stat.js'; import { mk } from './balance.mjs';
const side = (id, form, i, ps) => { const t = JSON.parse(JSON.stringify(mk(id))), sl = [['GK', 0, 0, 'GK'], ...FORMATIONS[form]]; t.style = 'all'; t.form = form; t.players.forEach((p, k) => { [p.pos, , , p.ro] = sl[k]; for (const q of [...Object.keys(p.st), ...Object.keys(PARENT)]) p.st[q] = k && (q === 'gk' || PARENT[q] === 'gk') ? 20 : 62; p.ps = k === i ? ps : null; p.ft = undefined; }); return t; };
// 攻撃中の平均の高さ az、球から見て後ろにいる距離 under、裏へ走った回数 run、受けた回数 rec、守備で奪いに出ていた割合 prs、キーパーの前へ出た距離 out
function watch(form, i, ps, n = 5) {
  const r = { az: 0, a: 0, run: 0, rec: 0, prs: 0, d: 0, out: 0, wide: 0 };
  for (let g = 0; g < n; g++) {
    const m = new Match({ teams: [side('jpn', form, i, ps), side('usa', form, i, ps)], user: -1, seed: 40 + g, halfSec: 60, kickTeam: g % 2 }), was = [0, 0]; m.recording = false; m.start();
    for (let f = 0; f < 60 * 300; f++) {
      m.advance(1 / 60); for (const e of m.events.splice(0)) if (e.type === 'passok' && e.p.idx === i) r.rec++;
      if (m.phase === 'play') for (const t of [0, 1]) { const p = m.players[t * 7 + i], s = m.dir(t), o = m.owner; const dash = p.run > 0 && p.rk !== 'come'; if (dash && !was[t]) r.run++; was[t] = dash; // 足元へ寄る動きは数えない
        if (!o || o === p) continue; if (o.team === t) { r.a++; r.az += p.z * s; r.wide += Math.abs(p.x); } else { r.d++; r.prs += !!p.presser; } r.out += p.z * s + F.HL; }
      if (m.phase === 'goal' && m.pt > 1) m.afterGoal(); if (m.phase === 'break') { if (m.half === 1) m.nextHalf(); else break; }
    }
  }
  return { az: r.az / r.a, wide: r.wide / r.a, run: r.run / n / 2, rec: r.rec / n / 2, prs: r.prs / r.d, out: r.out / (r.a + r.d) };
}
test('前の選手: 裏抜けは何度も走り、引いて組み立てる選手は下りて受ける', () => {
  const a = watch('2-3-1', 6, 'poach'), b = watch('2-3-1', 6, 'drop'); console.log('裏抜け', a, '引いて組み立て', b);
  assert.ok(a.run > b.run * 1.4); assert.ok(a.az > b.az + 4); assert.ok(b.rec > a.rec * 1.4);
});
test('横の選手: 縦突破は外に、切り込みは中にいる。攻め上がりは守り優先より前にいる', () => {
  const a = watch('2-1-3', 4, 'wide'), b = watch('2-1-3', 4, 'cut'); console.log('縦突破', a, '切り込み', b); assert.ok(a.wide > b.wide + 1.5);
  const c = watch('3-2-1', 1, 'lap'), d = watch('3-2-1', 1, 'stay'); console.log('攻め上がり', c, '守り優先', d); assert.ok(c.az > d.az + 4); assert.ok(c.run > d.run + 1);
});
test('底の選手: 守備の番人は残り、刈り取りは奪いに出る。キーパーは出足が違う', () => {
  const a = watch('2-3-1', 4, 'anchor'), b = watch('2-3-1', 4, 'late'), c = watch('2-3-1', 4, 'hunter'); console.log('番人', a, '飛び出し', b, '刈り取り', c); assert.ok(b.az > a.az + 5); assert.ok(c.prs > a.prs * 1.5);
  const d = watch('2-3-1', 0, 'sweep', 3), e = watch('2-3-1', 0, 'guard', 3); console.log('キーパー', d.out, e.out); assert.ok(d.out > e.out + 1);
});
