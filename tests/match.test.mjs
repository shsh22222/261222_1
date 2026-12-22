// node --test tests/  ルールと特別な場面が最後まで進むことを確かめる
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, F } from '../src/sim/match.js';
import { teamById, squadOf, pickKits, ALL_TEAMS, mainColor, colorDist, FORMATIONS } from '../src/data/teams.js';
import { Bot } from './bot.mjs';
const mk = (id, form) => { const t = teamById(id); return { ...t, form: form || t.form, players: squadOf(t) }; };
const make = (o = {}) => { const m = new Match({ teams: [mk('jpn'), mk('kor')], user: 0, level: 2, seed: 7, halfSec: 60, ...o }); m.recording = false; m.start(); return m; };
const run = (m, sec, bot, stop) => { const ev = []; for (let i = 0; i < sec * 60; i++) { bot && bot.step(1 / 60); m.advance(1 / 60); ev.push(...m.events.splice(0)); if (stop && stop(m, ev)) break; } return ev; };
const has = (ev, t, f = () => true) => ev.some((e) => e.type === t && f(e));

for (const [type, x, z] of [['throw', 22, -5], ['corner', 21.7, -33.7], ['goalkick', 0, -29], ['free', 5, 8]]) for (const team of [0, 1]) {
  test(`セットプレー ${type} team${team} が再開される`, () => {
    const m = make(); run(m, 2);
    const s = team ? -1 : 1;
    m.toOut(type, team, x, type === 'goalkick' ? -z * s : z * s, 0.3);
    const ev = run(m, 12, null, (m) => m.phase === 'play');
    assert.equal(m.phase, 'play'); assert.ok(has(ev, 'set'));
  });
}
for (const team of [0, 1]) for (const type of ['fk', 'pk']) test(`${type} team${team} が完結する`, () => {
  let goals = 0;
  for (let i = 0; i < 24; i++) {
    const m = make({ seed: 20 + i }); run(m, 2);
    m.toOut(type, team, type === 'pk' ? 0 : 6, (team ? 1 : -1) * (type === 'pk' ? F.HL - F.PK : 14), 0.3);
    const b = new Bot(m, { save: 0.6, draw: 0.8 });
    let done = false;
    const ev = run(m, 16, b, (m) => { if (m.special || m.phase === 'set') done = true; return done && (m.phase === 'play' && !m.special && m.pt > 2.6 || m.phase === 'goal'); });
    assert.ok(['play', 'goal', 'out', 'set'].includes(m.phase), m.phase);
    if (has(ev, 'goal')) goals++;
  }
  assert.ok(goals > 0 && goals < 24, `得点 ${goals}/24`);
});
test('必殺シュート: 四隅は入りやすく正面は止められる', () => {
  const rate = (x, y, bend) => { let g = 0; for (let i = 0; i < 60; i++) { const m = make({ seed: 100 + i }); run(m, 1.5); const p = m.players[6]; p.x = 2; p.z = -16; m.owner = p; m.phase = 'play'; for (const q of m.players) if (q.team === 1 && !q.gk) { q.x = -15 + q.idx * 2; q.z = 5; } m.gkOf(1).x = 0; m.gkOf(1).z = -33; m.gauge[0] = 1; m.startZone(p); for (let k = 0; k < 200 && m.special?.stage !== 'aim'; k++) m.advance(1 / 60); m.fire({ x, y, bend }); if (has(run(m, 4, null, (m) => m.phase !== 'special'), 'goal')) g++; } return g / 60; };
  const corner = rate(3, 2.2, 0), curve = rate(2.9, 1.8, 2.2), mid = rate(0.2, 1.2, 0);
  console.log('入る割合 隅', corner, '曲げて隅', curve, '正面', mid);
  assert.ok(corner > 0.5 && curve >= corner - 0.05 && mid < 0.35);
});
test('守りの場面: 手が合えば止まる', () => {
  const rate = (save) => { let sv = 0; for (let i = 0; i < 40; i++) { const m = make({ seed: 300 + i }); run(m, 1); m.penalty(1); const b = new Bot(m, { save }); const ev = run(m, 8, b, (m) => m.phase !== 'special'); if (has(ev, 'save')) sv++; } return sv / 40; };
  const good = rate(1), bad = rate(0); console.log('止める割合 上手い', good, '下手', bad);
  assert.ok(good > 0.85 && bad < 0.45);
});
test('PK戦が決着する', () => {
  for (let i = 0; i < 6; i++) { const m = make({ seed: i + 1 }); m.phase = 'break'; m.startShootout(); const b = new Bot(m, {}); const ev = run(m, 240, b, (m, ev) => has(ev, 'soend')); assert.ok(has(ev, 'soend')); assert.ok(m.penWinner() >= 0); }
});
test('同じシードなら同じ試合になる', () => {
  const play = () => { const m = make({ user: -1, seed: 5 }); run(m, 40); return [m.ball.x, m.ball.z, ...m.score]; };
  assert.deepEqual(play(), play());
});
test('どの陣形でも走り切り、選手が場外へ消えない', () => {
  for (const f of Object.keys(FORMATIONS)) { const m = new Match({ teams: [mk('iso', f), mk('nek', f)], user: -1, seed: 3, halfSec: 40 }); m.start(); run(m, 45, null, (m) => m.phase === 'break'); for (const p of m.players) assert.ok(Math.abs(p.x) < 28 && Math.abs(p.z) < 40); }
});
test('全対戦カードでユニフォームが見分けられる', () => {
  for (const a of ALL_TEAMS) for (const b of ALL_TEAMS) if (a !== b) { const [x, y] = pickKits(a, b); assert.ok(colorDist(mainColor(x), mainColor(y)) > 130, a.name + ' ' + b.name); }
});
