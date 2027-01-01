// 選手の魅力: 同じ総合でも使い道が違う、したプレーで育つ、名手が長く主役でいられる
import test from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../src/modes/career.js'; import * as W from '../src/modes/world.js'; import { RNG } from '../src/core/math.js';
import { STARS, starById } from '../src/data/stars.js'; import { TRAITS, traitFx } from '../src/data/traits.js'; import { makePlayer, overall, squadOf, teamById } from '../src/data/teams.js';
import { SIG, carve, playerFx, points, sigOf, starTilt, tilt } from '../src/data/shape.js'; import { dirOf, played } from '../src/modes/grow.js';
import { SCENES, flat, tilt as lean } from './hero-lab.mjs'; import { duoMap } from '../src/data/duo.js';
const kit = teamById('sak').home, club = (seed = 5) => C.createClub({ name: 'テスト', short: 'テスト', kit, away: kit, seed });
const rate = (s, p, n = s === '長いパス' ? 500 : 160) => { let v = 0; for (let i = 0; i < n; i++) v += SCENES[s](p, 75, 1000 + i * 7); return v / n; };

test('形: 総合を変えずに能力をとがらせ、長所のある選手には短所もある', () => {
  const r = new RNG(3); let sharp = 0, weak = 0, d = 0; for (let i = 0; i < 400; i++) { const pos = r.pick(['DF', 'MF', 'FW']), q = { name: 'n' + i, num: i % 40, pos, st: flat(r.int(42, 88), pos).st, look: { h: 1, b: 1 } }, o = overall(q); carve(q); assert.ok(Math.abs(overall(q) - o) <= 1); d += overall(q) - o; const e = points(q); if (e.good.length) { sharp++; if (e.bad.length) weak++; } }
  assert.ok(sharp > 300 && weak > sharp * 0.85, `${sharp} ${weak}`); assert.ok(Math.abs(d) < 20);
});
test('形: 同じ総合75でも、得意な場面では平らな選手にはっきり勝る', () => {
  const b = flat(75); for (const [s, u, d, need] of [['裏へ競走', ['spd'], ['pas', 'sht', 'def'], 0.15], ['かわす', ['dri'], ['def', 'spd', 'sht'], 0.1], ['中距離17m', ['sht'], ['pas', 'def', 'dri'], 0.15], ['奪う', ['def'], ['spd', 'dri'], 0.08], ['長いパス', ['pas'], ['spd', 'sht', 'def'], 0.04]]) { const p = lean(75, u, d); assert.equal(overall(p), 75); const x = rate(s, p) - rate(s, b); assert.ok(x > need, `${s} ${x.toFixed(2)}`); }
});
test('名手: 120人の形と特技がみな違い、2人だけの技は試合に効く', () => {
  const seen = new Set(); for (const s of STARS) { const p = W.starPlayer(s); assert.equal(overall(p), s.ov); if (s.pos !== 'GK') assert.ok(starTilt(s.id)); seen.add(JSON.stringify([playerFx(p), s.tr, s.ps, s.ro, s.ft])); } assert.equal(seen.size, 120);
  for (const id in SIG) { const p = W.starPlayer(starById(id)); assert.ok(starById(id).ov >= 84 && sigOf(p).note.length > 8); const a = playerFx(p), b = playerFx({ ...p, star: null }); for (const k in SIG[id].k) assert.notEqual(a[k], b[k]); }
  assert.equal(sigOf(flat(80)), null); assert.deepEqual(playerFx({ pos: 'GK', tr: ['hand'], st: {} }), traitFx(['hand']));
});
test('成長: 同じ若手が、したプレーと選んだ道で違う選手になる。伸びる速さはほぼ同じ', () => {
  const grow = (seed, act) => { const c = club(seed); let n = 0; const p = c.squad.find((q) => q.pos === 'MF' && c.order.includes(q.id)), id = p.id; p.age = 17; p.pot = 90; p.tr = []; p.gt = 'std'; for (let y = 0; y < 5; y++) { while (C.nextFixture(c)) { const i = c.order.indexOf(id), log = i < 0 ? [] : act(i), q = c.squad.find((x) => x.id === id); if (q.pick) { const t = q.pick[0]; assert.ok(C.learn(c, q, t)); if (dirOf(t)) n++; } p.pot = 90; C.finishMatch(c, { my: 1, op: 0, ratings: Array(7).fill(7), goals: { me: [], op: [] }, log }); } const q = c.squad.find((x) => x.id === id); q.con = 3; C.endSeason(c); C.closeSeason(c); c.money = 1e5; } return c.squad.find((x) => x.id === id); };
  const S = (i) => Array.from({ length: 9 }, () => ({ k: 'shot', z: 0, i })), D = (i) => Array.from({ length: 5 }, () => ({ k: 'steal', z: 0, i })); let gap = 0, ov = 0, n = 0;
  for (const seed of [5, 6, 7]) { const a = grow(seed, S), b = grow(seed, D); if (!a || !b) continue; n++; const x = tilt(a), y = tilt(b); gap += x.sht - x.def - (y.sht - y.def); ov += overall(a) - overall(b); } assert.ok(n >= 2 && gap / n > 14, `形の差 ${gap / n}`); assert.ok(Math.abs(ov / n) < 7, `総合の差 ${ov / n}`);
});
test('成長: 相手のしたことや、記録のない試合は数えない', () => { const a = played([{ k: 'steal', z: 1, i: 2 }, { k: 'goal', z: 0, i: 5, a: 3 }, { k: 'fulltime', z: 0, me: [[0, 0], [10, 5]] }]); assert.equal(a[2].def, 0); assert.ok(a[5].sht > 0 && a[3].pas > 0 && a[1].pas > 0 && a[1].spd > 0); assert.equal(played().length, 8); });
test('名手: 体が落ちはじめるのが遅く、長所は残る', () => {
  const run = (star) => { const c = club(8), p = C.join(c, { ...W.starPlayer(starById('eis')), age: 31 }, 3); if (!star) delete p.star; const d = p.st.pas; for (let y = 0; y < 4; y++) { while (C.nextFixture(c)) C.finishMatch(c, { my: 1, op: 0 }); C.endSeason(c); const q = c.squad.find((x) => x.id === p.id); if (!q) return [0, 0]; q.con = 3; C.closeSeason(c); c.money = 1e5; } const q = c.squad.find((x) => x.id === p.id); return [overall(q), q.st.pas - d]; }; const a = run(1), b = run(0); assert.ok(a[0] > b[0] && a[1] >= 0, `${a} ${b}`);
});
test('組み合わせ: 出す人と走る人をそろえると、かみ合う。相棒がいなければ何も起きない', () => { const run = lean(75, ['spd'], ['pas']), pas = lean(75, ['pas'], ['spd']), l = [flat(75, 'GK'), flat(75), flat(75), pas, flat(75), run, flat(75)]; const m = duoMap(l); assert.ok(m['3-5']); assert.equal(Object.keys(duoMap(l.map((p) => (p === run ? flat(75) : p)))).length, 0); });
