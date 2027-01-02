// クロスとヘディング: サイドの深い所のボタン、頭の高さへ送る球、合わせ方
import test from 'node:test';
import assert from 'node:assert/strict';
import { F, Match } from '../src/sim/match.js';
import { finishOf } from '../src/sim/finish.js';
import { squadOf, teamById } from '../src/data/teams.js';
import { LBL } from '../src/ui/pad.js';
const mk = (id) => { const t = teamById(id); return { ...t, players: squadOf(t) }; };
// サイドで持ち、ゴール前に味方が2人、そばに守備が1人いる場面
const scene = (seed, level = 1, free = false) => {
  const m = new Match({ teams: [mk('jpn'), mk('usa')], user: 0, level, seed, halfSec: 90 }); m.recording = false; m.start(); m.phase = 'play'; m.pt = 1; m.events.length = 0;
  const s = m.dir(0), sx = seed % 2 ? 1 : -1, at = (p, x, d) => { p.x = x; p.z = s * (F.HL - d); p.vx = p.vz = 0; }, A = m.players.filter((p) => !p.team && !p.gk), B = m.players.filter((p) => p.team && !p.gk);
  at(A[6], sx * 14, 10); at(A[5], -sx * 2, 10); at(A[4], sx * 3, 12); A.slice(0, 4).forEach((p, i) => at(p, i * 5 - 8, 34)); B.forEach((p, i) => at(p, i * 4 - 12, 30)); if (!free) at(B[0], 0, 7.5);
  const w = A[6]; m.ball.reset(w.x, w.z); m.owner = m.last = w; w.feint = -1; m.setCtrl(w); return { m, w, s, sx };
};
const cross = (o, press) => {
  const { m, w, s, sx } = o; m.setStick(-sx * 0.8, s * 0.2); m.press('through'); m.advance(1 / 60); m.releaseBtn('through'); const E = []; let hit = false;
  for (let i = 0; i < 200; i++) { m.advance(1 / 60); if (press && !hit && m.crossing && m.time - m.passAt > 0.5) { m.press('shoot'); m.releaseBtn('shoot'); hit = true; } for (const e of m.events.splice(0)) E.push({ ...e, at: m.time }); if (E.some((e) => e.type === 'goal') || (E.some((e) => e.type === 'shot') && m.time - m.shotAt > 1.3)) break; } return { E, w };
};
test('サイドの深い所でだけ、スルーのボタンがクロスになる', () => {
  const o = scene(1), { m, w, s } = o; assert.ok(m.crossBtn); assert.equal(LBL.wing.through, 'クロス'); assert.equal(LBL.air.shoot, '合わせる');
  w.x = 2; m.time += 1; assert.ok(!m.crossBtn, '中央'); w.x = 14; w.z = 0; assert.ok(!m.crossBtn, '手前'); w.z = s * (F.HL - 10); for (const p of m.players) if (!p.team && p !== w) p.z = -s * 10; m.time += 1; assert.ok(!m.crossBtn, '味方がいない');
});
test('クロスは頭の高さで届き、押さなくても頭を出す。押すとよく決まる', () => {
  let n = 0, sent = 0, head = 0, goal = [0, 0]; for (let seed = 1; seed <= 120; seed++) for (const k of [0, 1]) { const { E } = cross(scene(seed), k); n++; if (E.some((e) => e.type === 'cross')) sent++; if (E.some((e) => e.type === 'header' && !e.p.team && e.y > 1.25)) head++; if (E.some((e) => e.type === 'goal' && !e.team)) goal[k]++; }
  assert.ok(sent > n * 0.95, `クロス ${sent}/${n}`); assert.ok(head > n * 0.4, `頭 ${head}/${n}`); assert.ok(goal[1] > 12, '決まる ' + goal); assert.ok(goal[1] < 70, '決まりすぎない ' + goal); assert.ok(goal[1] >= goal[0] - 4, '押すほうがよい ' + goal);
});
test('ふつうの選手は頭で合わせ、オーバーヘッドはたまにしか出ない', () => {
  let head = 0, over = 0; for (let seed = 1; seed <= 120; seed++) for (const e of cross(scene(seed, 1, true), 1).E) if (e.type === 'header' && !e.p.team && !e.p.k.acro) e.air === 'over' ? over++ : head++;
  assert.ok(head > 40 && over < head * 0.3, `頭 ${head} 背面 ${over}`);
});
test('クロスを頭で決めると「鐘つき」、コーナーは「角矢」になる', () => {
  const b = { kind: '', way: 0, bend: 0, x: 2, y: 1, D: 8, late: 0.5, diff: 0, count: 1, passes: 1, steal: 99, air: 'head' }; assert.equal(finishOf({ ...b, via: 'wing' })[0], 'bell'); assert.equal(finishOf({ ...b, via: 'cross' })[0], 'horn');
  let n = 0; for (let seed = 1; seed < 200 && n < 3; seed++) for (const e of cross(scene(seed), 1).E) if (e.type === 'goal' && !e.team && e.kind === 'head') { n++; } assert.ok(n >= 3);
});
