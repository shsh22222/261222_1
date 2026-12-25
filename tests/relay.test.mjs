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
