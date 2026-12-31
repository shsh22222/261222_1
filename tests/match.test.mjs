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
    const b = new Bot(m, { save: type === 'fk' ? 0 : 0.6, draw: 0.8 }); // 相手のFKは自分の手でほとんど止められるので、得点の経路も通るよう下手な手で試す
    let done = false;
    const ev = run(m, 16, b, (m) => { if (m.special || m.phase === 'set') done = true; return done && (m.phase === 'play' && !m.special && m.pt > 2.6 || m.phase === 'goal'); });
    // 蹴り終えたあと、流れの中の別のシュートを止めている最中に16秒が来ることもある（FK・PK自体は終わっている）
    assert.ok(['play', 'goal', 'out', 'set'].includes(m.phase) || m.special?.kind === 'shot', m.phase);
    if (has(ev, 'goal')) goals++;
  }
  assert.ok(goals > 0 && goals < 24, `得点 ${goals}/24`);
});
test('必殺シュート: 直接は遠い隅だけが五分。味方を通して逆をつくほど入る', () => {
  const rate = (shot) => { let g = 0; for (let i = 0; i < 60; i++) { const m = make({ seed: 100 + i }); run(m, 1.5); const p = m.players[6]; p.x = 2; p.z = -16; m.owner = p; m.phase = 'play'; for (const q of m.players) if (q.team === 1 && !q.gk) { q.x = -15 + q.idx * 2; q.z = 5; } m.gauge[0] = 1; m.startZone(p); for (let k = 0; k < 200 && m.special?.stage !== 'aim'; k++) m.advance(1 / 60); m.fire(shot(m.special)); if (has(run(m, 6, null, (m) => m.phase !== 'special'), 'goal')) g++; } return g / 60; };
  const far = rate(() => ({ x: -3, y: 1.8, bend: 0 })), near = rate(() => ({ x: 3, y: 1.8, bend: 0 })), mid = rate(() => ({ x: 0.2, y: 1.2, bend: 0 }));
  const one = rate((S) => { const i = Math.abs(S.mates[0].x) > Math.abs(S.mates[1].x) ? 0 : 1; return { via: [{ i, bend: 0 }], end: { x: -Math.sign(S.mates[i].x) * 3, y: 1.8, bend: 0 } }; });
  console.log('入る割合 遠い隅', far, '近い隅', near, '正面', mid, '味方を通して逆の隅', one);
  assert.ok(mid < 0.25 && near < far && far > 0.15 && far < 0.75 && one > far + 0.15);
});
test('守りの場面: 手が合えば止まる', () => {
  const rate = (save) => { let sv = 0; for (let i = 0; i < 120; i++) { const m = make({ seed: 300 + i }); run(m, 1); m.penalty(1); const b = new Bot(m, { save }); const ev = run(m, 8, b, (m) => m.phase !== 'special'); if (has(ev, 'save')) sv++; } return sv / 120; };
  const good = rate(1), bad = rate(0); console.log('PKを止める割合 上手い', good, '下手', bad);
  assert.ok(good > 0.55 && bad < 0.45 && good > bad + 0.2);
});
// 流れの中のシュート: 相手 q が (x,z) から (tx,ty) へ撃つ。hand(m) で手を動かす
const openShot = (i, hand, o = {}) => {
  const m = make({ seed: 900 + i, ...o }); run(m, 1); const q = m.players[9 + (i % 5)]; for (const p of m.players) if (p !== q && !p.gk) { p.x = -20; p.z = -20; }
  q.x = ((i % 7) - 3) * 2; q.z = F.HL - 9 - (i % 5) * 2; m.phase = 'play'; m.set = null; m.pt = 1; m.ball.reset(q.x, q.z); m.owner = q; m.last = q; m.gkOf(0).x = 0; m.gkOf(0).z = F.HL - 1.5;
  m.shoot(q, 0.55, 0, 0, { x: (i % 2 ? 1 : -1) * (1 + (i % 4) * 0.55), y: 0.4 + (i % 3) * 0.6 }); const ev = [];
  for (let t = 0; t < 6 && !has(ev, 'goal') && !has(ev, 'save') && !has(ev, 'miss') && !has(ev, 'post'); t += 1 / 60) { if (m.special) hand?.(m, m.special); m.advance(1 / 60); ev.push(...m.events.splice(0)); }
  return { m, ev };
};
test('流れの中のシュートも、手が合えば必ず止まる', () => {
  // 相手の枠内率を現実的に下げたので（難易度2のフリーで 8割強→7割）、場面の数を保てるよう撃つ本数を増やしている
  let n = 0; for (let i = 0; i < 60; i++) { const { ev } = openShot(i, (m, S) => { m.saveAim = { x: S.cross.x + 0.4, y: S.cross.y }; }); if (has(ev, 'incoming')) { n++; assert.ok(has(ev, 'save') && !has(ev, 'goal'), `seed ${i}`); } } assert.ok(n > 25, `場面 ${n}`);
});
test('流れの中の失点には、必ず自分で止める機会がある', () => {
  let goals = 0; for (let i = 0; i < 90; i++) { const { ev } = openShot(i, (m, S) => { m.saveAim = { x: S.cross.x > 0 ? -3 : 3, y: 1 }; }); if (has(ev, 'goal')) { goals++; assert.ok(has(ev, 'savetry')); } } assert.ok(goals > 20, `失点 ${goals}`);
});
test('止める場面のあとも試合が続く', () => {
  for (let i = 0; i < 20; i++) { const { m, ev } = openShot(i, (m, S) => { m.saveAim = { x: S.cross.x + (i % 3) * 0.4, y: S.cross.y }; }); if (!has(ev, 'save')) continue; run(m, 3); assert.ok(!m.special || m.special.kind !== 'shot' || m.special.stage !== 'done'); assert.equal(m.ts, m.special ? m.ts : 1); }
});
test('任せたやさしい球を、キーパーが取りこぼさない', () => {
  let n = 0; for (let i = 0; i < 80; i++) {
    const m = make({ seed: 700 + i, level: i % 5 }); run(m, 1); const q = m.players[9 + (i % 5)], g = m.gkOf(0); for (const p of m.players) if (p !== q && !p.gk) { p.x = -20; p.z = -20; }
    q.x = ((i % 7) - 3) * 1.5; q.z = F.HL - 8 - (i % 6) * 2; m.phase = 'play'; m.set = null; m.pt = 1; m.ball.reset(q.x, q.z); m.owner = q; m.last = q; g.x = q.x * 0.1; g.z = F.HL - 1; m.shoot(q, 0.3 + (i % 5) * 0.12, 0, 0, { x: g.x + ((i % 3) - 1) * 0.5, y: 0.4 + (i % 4) * 0.4 });
    const ev = run(m, 4, null, (m, ev) => has(ev, 'goal') || has(ev, 'save') || has(ev, 'miss')); if (has(ev, 'incoming')) continue; if (has(ev, 'save')) n++; assert.ok(!has(ev, 'goal'), `seed ${i}`);
  } assert.ok(n > 15, `取った数 ${n}`);
});
test('まかせる設定なら、止める場面は出ない', () => {
  for (let i = 0; i < 10; i++) { const { ev } = openShot(i, null, { autoSave: true }); assert.ok(!has(ev, 'incoming')); }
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

// 味方のキーパーに球を持たせる。back: 味方が戻した球
const give = (m, back) => {
  run(m, 2); const g = m.gkOf(0), s = m.dir(0), d = m.players[2]; m.phase = 'play'; m.owner = null; m.passTo = null; g.state = 'run'; g.cd = 0;
  for (const p of m.players) if (p.team === 1) { p.x = -18; p.z = s * 20; }
  g.x = 0; g.z = -s * (F.HL - 3); m.ball.reset(0, g.z + s * 2); m.ball.vz = -s * 7; m.last = back ? d : m.players[10]; m.passFrom = back ? d : null; m.passTo = back ? g : null; m.passAt = m.time;
  run(m, 2, null, () => m.owner === g); assert.equal(m.owner, g); return g;
};
test('キーパーが手で持つ間は時計が止まり、長く持たない', () => {
  const m = make({ seed: 3 }), g = give(m, false), c = m.clock, t = m.time; assert.equal(m.inHands, true);
  run(m, 5, null, () => m.owner !== g); assert.ok(m.time - t < 2, `${m.time - t}`); assert.ok(m.clock - c < 0.05);
});
test('キーパーが持ったら、ボタンですぐ出せる。取る前から押していたボタンでは出ない', () => {
  for (const a of ['pass', 'through', 'shoot']) {
    const m = make({ seed: 4 }); m.press(a); const g = give(m, false); m.releaseBtn(a); run(m, 0.2); assert.equal(m.owner, g);
    const t = m.time; m.press(a); run(m, 0.05); m.releaseBtn(a); run(m, 1, null, () => m.owner !== g); assert.ok(m.time - t < 0.3, `${a} ${m.time - t}`);
  }
});
test('味方が戻した球は手で取れず、時計も進み、寄せられたら蹴る', () => {
  const m = make({ seed: 5 }), g = give(m, true), c = m.clock, t = m.time; assert.equal(g.foot, true); assert.equal(m.inHands, false);
  const q = m.players[10]; q.x = g.x + 2; q.z = g.z + m.dir(0) * 2; run(m, 3, null, () => m.owner !== g);
  assert.notEqual(m.owner?.team, 1); assert.ok(m.time - t < 0.6, `${m.time - t}`); assert.ok(m.clock - c > 0.1);
});
