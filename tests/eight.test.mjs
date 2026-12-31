// 8人制: 陣形の形、試合に出る人数、7人制だったころのセーブの引き継ぎ
import test from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../src/modes/career.js';
import { ALL_TEAMS, FORMATIONS, FORM_LABEL, OLD_FORM, overall, squadOf, teamById } from '../src/data/teams.js';
import { apt } from '../src/data/roles.js';
import { newMatch } from './balance.mjs';
const kit = teamById('sak').home, club = (seed) => C.createClub({ name: 't', short: 't', kit, away: kit, seed });
test('8人制: 陣形は名前どおりの人数で、枠が重ならない。どのチームも8人で、背番号も重ならない', () => {
  for (const f in FORMATIONS) { const l = FORMATIONS[f], n = (k) => l.filter((x) => x[0] === k).length; assert.equal(l.length, 7); assert.equal(`${n('DF')}-${n('MF')}-${n('FW')}`, f); assert.ok(FORM_LABEL[f]);
    for (const a of l) for (const b of l) if (a !== b) assert.ok(Math.hypot((a[1] - b[1]) * 22, (a[2] - b[2]) * 68) > 8, f + a[3] + b[3]); }
  for (const t of ALL_TEAMS) { assert.ok(FORMATIONS[t.form], t.id); const l = squadOf(t); assert.equal(l.length, 8); assert.equal(new Set(l.map((p) => p.num)).size, 8, t.id); }
  const m = newMatch({ seed: 1 }); assert.equal(m.players.length, 16); assert.ok(m.gkOf(0).gk && m.gkOf(1).gk && m.players.filter((p) => p.gk).length === 2);
});
test('8人制: 7人制のころのセーブは、並びをそのままに1人加わって続けられる', () => {
  const back = Object.fromEntries(Object.entries(OLD_FORM).map(([a, b]) => [b, a]));
  for (const f of Object.keys(FORMATIONS)) for (const full of [false, true]) {
    const c = club(3); c.form = f; C.autoPick(c); for (let i = 0; i < 3; i++) C.finishMatch(c, { my: 2, op: 0 }); c.form = f; C.autoPick(c); const o = JSON.parse(JSON.stringify(c));
    if (full) while (o.squad.length < C.SQUAD_MAX) C.join(o, { ...o.squad[9], st: { ...o.squad[9].st } }, 2);
    o.form = back[f]; o.order.length = 7; o.mas.f = { [back[f]]: 9 }; for (const id in o.w.sq) o.w.sq[id].length = 7; const was = o.order.slice(), n = o.squad.length;
    const u = C.upgrade(o), w = JSON.stringify(u); C.upgrade(u); assert.equal(JSON.stringify(u), w, '2回かけても変わらない');
    assert.equal(u.form, f); assert.equal(u.mas.f[f], 9); assert.deepEqual(u.order.slice(0, 7), was); assert.equal(new Set(u.order).size, 8); assert.equal(u.squad.length, full ? n : n + 1);
    const p = u.squad.find((q) => q.id === u.order[7]); if (!full) assert.ok(apt(p, C.slotsOf(u)[7]) >= 2); for (const id in u.w.sq) { const l = u.w.sq[id]; assert.equal(l.length, 8); assert.equal(new Set(l.map((q) => q.num)).size, 8); assert.ok(Math.abs(overall(l[7]) - l.slice(0, 7).reduce((a, q) => a + overall(q), 0) / 7) < 12); }
    while (C.nextFixture(u)) C.simulate(u); C.endSeason(u); C.closeSeason(u); assert.equal(new Set(u.order).size, 8);
  }
});
