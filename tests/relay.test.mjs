import test from 'node:test'; import assert from 'node:assert/strict';
import { newMatch } from './balance.mjs';
import { startRelay, planRelay, ROUTES } from '../src/sim/relay.js';
const open = (seed = 3) => { const m = newMatch({ level: 2, seed }); startRelay(m, true); return m; };
const pick = (m, key) => ({ via: [...key].map((c) => ({ i: 'AB'.indexOf(c), bend: m.rng.range(-3, 3) })), end: { x: m.rng.range(-3.2, 3.2), y: m.rng.range(0.3, 2.2), bend: m.rng.range(-3, 3) } });
const fly = (m) => { const r = []; for (let i = 0; i < 500 && m.special; i++) { m.advance(1 / 60); r.push(...m.events.splice(0)); } return r; };
test('一筆書き: どの道にも空いた線があり、味方を通すほうが入りやすい', () => {
  const best = {}; for (const k of ROUTES) { const m = open(); best[k] = 0; for (let i = 0; i < 3000; i++) { const p = planRelay(m, pick(m, k)); if (!p.wall) best[k] = Math.max(best[k], p.odds); } }
  console.log(JSON.stringify(best)); assert.ok(best[''] > 0.25 && best[''] < 0.55); for (const k of ['A', 'B', 'AB', 'BA']) assert.ok(best[k] > 0.65, k);
});
test('一筆書き: 通す道によって、空く隅が入れ替わる', () => {
  const m = open(), o = (i, x) => planRelay(m, { via: [{ i, bend: 0 }], end: { x, y: 1.8, bend: 0 } }).odds;
  assert.ok(o(0, -3) > o(0, 3) + 0.4); assert.ok(o(1, 3) > o(1, -3) + 0.4);
});
test('一筆書き: 線のとおりに味方が順に触れ、赤い線だけが当たる', () => {
  let hit = 0, free = 0;
  for (let i = 0; i < 80; i++) {
    const m = open(i + 1), key = ROUTES[1 + (i % 4)], o = pick(m, key), p = planRelay(m, o); m.events.length = 0; m.fire(o); const e = fly(m), b = e.find((x) => x.type === 'block'), n = e.filter((x) => x.type === 'relay').length;
    if (p.wall) { hit++; assert.equal(b?.p, p.wall, `${i}`); } else { free++; assert.ok(!b, `${i}`); assert.equal(n, key.length); assert.ok(e.some((x) => ['goal', 'save', 'miss', 'post'].includes(x.type)), `${i}`); }
  }
  assert.ok(hit > 10 && free > 10, `${hit} ${free}`);
});
// 本物の試合の途中から一蹴を始める
const live = (seed, x, z, level = 2) => { const m = newMatch({ level, seed }); m.recording = false; for (let i = 0; i < 60 * (4 + (seed % 9)); i++) m.advance(1 / 60); m.set = null; m.special = null; m.phase = 'play'; const p = m.players[5]; p.x = x; p.z = z; p.state = 'run'; m.ball.reset(x, z); m.owner = p; m.last = p; m.setCtrl(p); m.gauge[0] = 1; m.startZone(p); for (let i = 0; i < 200 && m.special.stage !== 'aim'; i++) m.advance(1 / 60); m.events.length = 0; return m; };
const spots = [[0, -14], [-6, -9], [15, -6], [-17, -12], [-10, -24], [12, -28], [2, -26], [0, -3]];
test('試合の一筆書き: どの位置からでも味方2人を通せて、有利な道がある', () => {
  let two = 0, good = 0, n = 0;
  for (let i = 0; i < 40; i++) {
    const m = live(i + 1, ...spots[i % 8]), S = m.special; n++; two += S.mates.length === 2; let best = 0;
    for (const q of S.mates) { assert.ok(!q.gk && q !== S.shooter && Math.abs(q.x) < 22 && q.z > -34, `${i}`); for (const o of m.players) if (o.team && !o.gk) assert.ok(Math.hypot(o.x - q.x, o.z - q.z) > 0.7, `${i}`); }
    for (let k = 0; k < 150; k++) { const v = [{ i: k % S.mates.length, bend: m.rng.range(-2.5, 2.5) }], p = planRelay(m, { via: v, end: { x: m.rng.range(-3.2, 3.2), y: 1.7, bend: m.rng.range(-2, 2) } }); if (!p.wall) best = Math.max(best, p.odds); }
    good += best > 0.55;
  }
  console.log('味方2人', two, '有利な道', good, '/', n); assert.ok(two >= n * 0.95 && good >= n * 0.9);
});
test('試合の一筆書き: 決まれば得点とアシストが付き、終われば試合に戻る', () => {
  let goals = 0, back = 0;
  for (let i = 0; i < 40; i++) {
    const m = live(i + 50, ...spots[i % 8], i % 7), S = m.special, was = m.score[0], o = { via: [{ i: 0, bend: 0 }], end: { x: S.mates[0].x > 0 ? -3 : 3, y: 1.6, bend: 0 } }, mate = S.mates[0], me = S.first; m.fire(o); const e = fly(m), g = e.find((x) => x.type === 'goal');
    assert.equal(m.special, null, `${i}`);
    if (g) { goals++; assert.equal(m.score[0], was + 1); assert.equal(g.p, mate); assert.equal(g.assist, me); assert.deepEqual(g.way, [me.name, mate.name]); assert.equal(g.zone, true); } else { back++; for (let k = 0; k < 120; k++) m.advance(1 / 60); assert.ok(m.phase !== 'special' || m.special, `${i}`); }
  }
  assert.ok(goals > 5 && back > 3, `${goals} ${back}`);
});
test('試合の一筆書き: 時間切れでも勝手に蹴って進む', () => { const m = live(7, 0, -14); for (let i = 0; i < 60 * 40 && m.special; i++) m.advance(1 / 60); assert.equal(m.special, null); });
