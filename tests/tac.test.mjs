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
