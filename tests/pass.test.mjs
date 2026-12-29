// パスの手ざわりを守るテスト。数値の全体像は node tests/balance.mjs pass で見る
import test from 'node:test';
import assert from 'node:assert/strict';
import { newMatch, passTrial } from './balance.mjs';
import { Bot } from './bot.mjs';
const rate = (o, n = 120) => { let k = 0, ok = 0, right = 0; for (let i = 0; i < n; i++) { const r = passTrial({ level: 1, seed: i * 7 + 3, err: 0.1, warm: 2 + (i % 9), ...o }); if (!r || r.got === 'foul') continue; k++; ok += r.got === 'ok'; right += r.right; } return { ok: ok / k, right: right / k }; };

test('足元の輪が出ている味方に、そのままパスが渡る', () => {
  let n = 0;
  for (let i = 0; i < 90; i++) {
    const m = newMatch({ level: 1, seed: i + 1 }), b = new Bot(m, { skill: 0.6 }); for (let t = 0; t < 900 && !(t > 200 + i * 5 && m.phase === 'play' && m.owner && m.owner === m.ctrl && !m.owner.gk && !m.owner.pend); t++) { b.step(1 / 60); m.advance(1 / 60); m.events.length = 0; }
    const p = m.owner; if (!p || p !== m.ctrl || m.phase !== 'play') continue;
    m.held = {}; p.prot = 1; const a = i * 0.7, kind = i % 2 ? 'pass' : 'through'; m.setStick(Math.sin(a), Math.cos(a)); m.press(kind); m.advance(1 / 60); const ring = m.nextTarget(); m.releaseBtn(kind); if (i % 3 === 0) m.setStick(0, 0);
    for (let k = 0; k < 6 && m.passFrom !== p; k++) m.advance(1 / 60);
    if (m.passFrom !== p || !ring) continue; n++; // 輪が出ていないときは、蹴る瞬間に見つかった味方へ出す
    assert.equal(m.passTo, ring, `seed ${i}`);
  }
  assert.ok(n > 30, `場面 ${n}`);
});
test('指を離すのが同時でも、出したあと倒し直しても、パスは同じようにつながる', () => {
  const a = rate({}), b = rate({ flick: true }), c = rate({ again: true }); console.log('成功率 ふつう', a.ok.toFixed(2), '同時に離す', b.ok.toFixed(2), '倒し直す', c.ok.toFixed(2));
  assert.ok(a.ok > 0.8 && a.right > 0.92); assert.ok(b.ok > a.ok - 0.07 && b.right > a.right - 0.05); assert.ok(c.ok > a.ok - 0.07);
});
test('むずかしいほどパスは通りにくい', () => { const n = 360, e = rate({ kind: 'through' }, n).ok + rate({}, n).ok, h = rate({ level: 3, kind: 'through' }, n).ok + rate({ level: 3 }, n).ok; assert.ok(h < e + 0.05, `ふつう ${e} 超一流 ${h}`); });
