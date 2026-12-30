// 戦術の試験: 持ち味と陣形で形が変わるか
import test from 'node:test'; import assert from 'node:assert/strict';
import { Match, F } from '../src/sim/match.js'; import { mk } from './balance.mjs';
import { thinkTeam } from '../src/sim/ai.js'; import { hyp } from '../src/core/math.js';
// 球を1か所に置きつづけ、守る側がどこへ落ち着くかを見る
export function shape({ style = 'all', form = '2-2-2', mn = 0, bx = 0, bz = 4, prep, sec = 5 } = {}) {
  const m = new Match({ teams: [{ ...mk('jpn'), style: 'all' }, { ...mk('usa'), style, form }], user: 0, level: 3, seed: 5, halfSec: 90 }); m.recording = false; m.start(); m.phase = 'play'; m.mental[1] = mn - m.fx[1].deep; prep?.(m);
  const o = m.players[4]; for (let i = 0; i < sec * 60; i++) { o.x = bx; o.z = bz * m.dir(0); o.vx = o.vz = 0; o.prot = 9; m.ball.reset(o.x, o.z); m.owner = o; m.last = o; m.time += 1 / 60; m.tick++; thinkTeam(m, 1, 1 / 60); for (const p of m.players) if (p.team) { p.x += p.dx / 60; p.z += p.dz / 60; p.vx = p.dx; p.vz = p.dz; } }
  const d = m.players.filter((p) => p.team && !p.gk), H = d.map((p) => p.z * m.dir(1) + F.HL); return { m, d, all: H.reduce((a, b) => a + b, 0) / 6, top: Math.max(...H), line: Math.min(...H), x: d.reduce((a, p) => a + p.x * m.dir(1), 0) / 6, wide: Math.max(...d.map((p) => p.x)) - Math.min(...d.map((p) => p.x)), near: d.filter((p) => hyp(p.x - o.x, p.z - o.z) < 6).length };
}
test('持ち味ごとに、守りの高さと幅がはっきり違う', () => {
  const at = (style, o) => shape({ style, ...o }), hi = { bz: -14 }, pass = at('pass', hi), wall = at('wall', hi), all = at('all', hi); console.log('球が相手陣', pass.all.toFixed(1), all.all.toFixed(1), wall.all.toFixed(1));
  assert.ok(pass.all > all.all + 1 && all.all > wall.all + 1); assert.ok(at('speed').top > at('all').top + 0.8, '韋駄天は前の選手が残る');
});
import { studyStep, freshStudy } from '../src/sim/study.js'; import { wayOf } from '../src/sim/tactic.js';
const ready = (kind) => (m) => { m.o.noAdapt = true; m.tm[1].st = { ...freshStudy(), kind, w: 1 }; };
test('備えは立ち位置で見て分かり、固めた分だけ別の所が空く', () => {
  const far = (r) => Math.min(...r.d.map((p) => p.x * r.m.dir(1))), at = (kind, o) => shape({ prep: ready(kind), ...o });
  const a = at('', { bz: 4 }), R = at('right', { bz: 4 }), L = at('left', { bz: 4 }); assert.ok(R.x > a.x + 0.8 && L.x < a.x - 0.8, `寄り ${L.x} ${a.x} ${R.x}`); assert.ok(far(R) > far(a) + 1, '反対の端が空く');
  assert.ok(at('mid', { bz: 4 }).wide < a.wide - 1.5, '真ん中へ絞ると外が空く'); assert.ok(at('back', { bz: 4 }).line < a.line - 1.5, '裏に備えると下がる');
});
test('同じ攻めを3回続けると備えはじめ、攻めを変えると解ける。片方だけの仕組みではない', () => {
  for (const t of [0, 1]) {
    const m = { tm: [{}, {}], o: {}, time: 0, phase: 'play', dir: (k) => (k ? 1 : -1) }, a = { team: 1 - t, x: 0, z: 0 }, b = { team: t, x: 0, z: 0 }, s = m.dir(1 - t);
    const run = (x, n) => { for (let i = 0; i < n; i++) { a.x = x * -s; a.z = 15 * s; for (let k = 0; k < 120; k++) studyStep(m, t, a, 1 / 60); for (let k = 0; k < 240; k++) studyStep(m, t, b, 1 / 60); } return m.tm[t].st; };
    assert.equal(run(12, 2).w, 0); let st = run(12, 2); assert.equal(st.kind, 'right'); assert.ok(st.w > 0.4); st = run(-12, 5); assert.equal(st.kind, 'left');
  }
});
test('自分の攻め方と陣形を変えると、守る高さと戦い方が変わる', () => {
  const h = [-1, 0, 1].map((mn) => shape({ mn, bz: -14 }).all); console.log('攻め方と守る高さ', h.map((x) => x.toFixed(1)).join(' ')); assert.ok(h[0] < h[1] - 1.5 && h[1] < h[2] - 1.5);
  assert.ok(wayOf('all', '2-3-1', -1).quick > 0 && wayOf('all', '2-3-1', 1).swarm > 0); assert.ok(wayOf('all', '2-1-3', 0).stay > wayOf('all', '3-2-1', 0).stay); for (const v of Object.values(wayOf('all', '2-3-1', 0))) assert.equal(v, 0);
});
