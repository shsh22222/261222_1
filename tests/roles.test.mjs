// 細かい位置、利き足、位置の慣れ
import test from 'node:test'; import assert from 'node:assert/strict';
import { APT_UP, LEARN_AT, PLAY, ROLES, apt, aptUp, curlFit, detail, footOf } from '../src/data/roles.js';
import { FORMATIONS, NATIONS, CLUBS, makePlayer, overall, squadOf, teamById } from '../src/data/teams.js';
import { STARS } from '../src/data/stars.js';
import { RNG, hyp } from '../src/core/math.js';
import { Match } from '../src/sim/match.js'; import { planRelay } from '../src/sim/relay.js';
import * as C from '../src/modes/career.js'; import * as W from '../src/modes/world.js';
const kit = teamById('sak').home, club = (seed = 5) => C.createClub({ name: 'テスト', short: 'テスト', kit, away: kit, seed }), copy = (o) => JSON.parse(JSON.stringify(o));
const FIELDS = ['ro', 'r2', 'ft', 'wf', 'ps'], fits = (p) => ROLES[p.ro].pos.includes(p.pos) && PLAY[p.ps].ro.includes(p.ro) && /^[RL]$/.test(p.ft) && p.wf >= 1 && p.wf <= 4 && p.r2.length <= 3 && p.r2.every((k) => ROLES[k] && k !== p.ro);
const at = (c) => C.slotsOf(c).map((role, i) => [c.squad.find((p) => p.id === c.order[i]), role]);

test('選手の細かい項目は、同じ選手ならいつも同じで、位置と食い違わない', () => {
  const r = new RNG(7), n = {}, left = { L: 0, R: 0 }, wf = [0, 0, 0, 0, 0];
  for (let i = 0; i < 3000; i++) {
    const pos = r.pick(['GK', 'DF', 'MF', 'FW']), p = makePlayer(r, { pos, str: r.int(40, 90), name: 'n' + i, num: i % 40 }), a = detail(copy(p)), b = detail(copy(p));
    assert.deepEqual(a, b); assert.ok(fits(a), JSON.stringify(a)); assert.deepEqual(detail(copy(a)), a, 'もう一度通しても変わらない'); assert.deepEqual([a.st, a.num], [p.st, p.num], '能力は変えない');
    n[a.ro] = (n[a.ro] || 0) + 1; left[a.ft]++; wf[a.wf]++;
    for (const role in ROLES) { const q = detail(copy(p), role); assert.ok(fits(q)); if (ROLES[role].pos.includes(pos)) assert.equal(q.ro, role); }
  }
  for (const k in ROLES) assert.ok(n[k] > 120, `${k}が少なすぎる ${n[k]}`); assert.ok(left.L > 600 && left.L < 1050, '左利き ' + left.L); assert.ok(wf[1] > wf[4] && wf[2] > wf[3] && wf[4] > 100);
});
test('位置の慣れ: 本職は◎で、離れた位置ほど下がる', () => {
  assert.deepEqual([...APT_UP].sort((a, b) => a - b), APT_UP); assert.equal(APT_UP[3], 0); assert.ok(LEARN_AT[0] > LEARN_AT[1] && LEARN_AT[1] > LEARN_AT[2]);
  const p = (ro, o) => ({ ro, r2: [], ...o }); assert.equal(apt(p('CB'), 'CB'), 3); assert.equal(apt(p('CB'), 'SB'), 2); assert.equal(apt(p('CB'), 'DM'), 1); assert.equal(apt(p('CB'), 'CF'), 0); assert.equal(apt(p('CB', { r2: ['CF'] }), 'CF'), 3); assert.equal(apt(p('CB', { r1: { CF: 1 } }), 'CF'), 1);
  for (const k in ROLES) if (k !== 'GK') { assert.equal(apt(p(k), 'GK'), 0); assert.equal(apt(p('GK'), k), 0); assert.ok(Object.keys(ROLES).some((j) => j !== k && apt(p(j), k) === 2), `${k}を代わりにこなせる位置がある`); }
  assert.equal(aptUp({}, 'CB'), 0, '位置のない選手は下がらない');
});
test('国の代表と全クラブの先発は、その枠が本職', () => { for (const t of [...NATIONS, ...CLUBS]) ['GK', ...FORMATIONS[t.form].map((f) => f[3])].forEach((role, i) => { const p = squadOf(t)[i]; assert.ok(fits(p)); assert.equal(p.ro, role, t.name + p.name); }); });

test('利き足: 外へ大きくひねるときだけ逆足になり、左右は対称', () => {
  const d = Math.PI / 180, R = { ft: 'R', wf: 1 }, L = { ft: 'L', wf: 1 };
  for (const a of [0, 20, -20, 45, 90, 135, 180, -170]) assert.ok(!footOf(R, a * d).weak, '右利きの利き足 ' + a); for (const a of [-45, -90, -120]) assert.deepEqual([footOf(R, a * d).weak, footOf(R, a * d).foot], [true, -1]);
  for (let a = -180; a <= 180; a += 5) { const r = footOf(R, a * d), l = footOf(L, -a * d); assert.deepEqual([r.weak, r.off, r.foot], [l.weak, l.off, -l.foot]); }
  const o = [1, 2, 3, 4].map((wf) => footOf({ ft: 'R', wf }, -1).off); assert.ok(o[0] > o[1] && o[1] > o[2] && o[2] > o[3]); assert.equal(o[3], 0, '両利きは乱れない'); assert.equal(footOf({}, -1).off, 0);
});
const match = () => { const m = new Match({ teams: [copy({ ...teamById('jpn'), players: squadOf(teamById('jpn')) }), copy({ ...teamById('usa'), players: squadOf(teamById('usa')) })], user: 0, level: 2, seed: 3, halfSec: 90 }); m.recording = false; m.start(); m.phase = 'play'; m.time = 5; m.events.length = 0; return m; };
test('利き足: 試合では、蹴る直前の体の向きで決まる', () => {
  // turn が正なら、ゴールは体の左側にある（右足で蹴る形）
  const kick = (ft, wf, turn, set) => { const m = match(), s = m.dir(0), p = m.players[6]; Object.assign(p, { x: 0, z: s * 12 }); p.d.ft = ft; p.d.wf = wf; m.ball.reset(0, s * 12); m.owner = p; const to = s > 0 ? 0 : Math.PI; p.h = to - turn; if (set) m.setAt = m.time; m.shoot(p, 0.5, 0, 0, { x: 0, y: 1 }); const e = m.events.find((q) => q.type === 'shot'); assert.ok(Math.abs(Math.cos(p.h - to)) > 0.95, '蹴ったあとは、ボールの向きを向く'); return [p.foot, e.weak]; };
  assert.deepEqual(kick('R', 1, 0), [1, false]); assert.deepEqual(kick('R', 1, 0.8), [1, false]); assert.deepEqual(kick('R', 1, -0.8), [-1, true]); assert.deepEqual(kick('L', 1, 0.8), [1, true]); assert.deepEqual(kick('L', 1, -0.8), [-1, false]);
  assert.deepEqual(kick('R', 3, -0.8), [-1, false], '得意なら「逆足」とは出さない'); assert.deepEqual(kick('R', 4, -0.8), [-1, false]); assert.deepEqual(kick('R', 1, -0.8, true), [1, false], '止まった球は利き足で蹴る');
});
test('一蹴: 右利きは右へふくらませて左へ曲げるのが得意で、左利きは逆', () => {
  const m = match(), s = m.dir(0); m.special = { kind: 'zone', team: 0 }; m.ball.reset(0, s * 10); const q = m.pathFor({ x: 0, y: 1, bend: 1.5 }), side = q.b[0] - (q.a[0] + q.c[0]) / 2; assert.ok(side * -s > 1, 'bend が正なら、進む向きの右へふくらむ'); // 上から見て、+z へ進むときの右は -x
  const R = (wf) => ({ ft: 'R', wf }), L = (wf) => ({ ft: 'L', wf }); assert.equal(curlFit(R(1), 1.5), 1); assert.equal(curlFit(L(1), -1.5), 1); for (const f of [R, L]) { const v = [1, 2, 3, 4].map((wf) => curlFit(f(wf), f === R ? -1.5 : 1.5)); assert.ok(v[0] < v[1] && v[1] < v[2] && v[2] < v[3] && v[3] === 1); } assert.equal(curlFit(R(1), 0), 0); assert.equal(curlFit({}, 2), 0);
  // 試合中の一筆書きでは、最後に蹴る選手の利き足に合う向きのほうが入りやすい
  const g = match(), p = g.players[6]; g.gauge[0] = 1; Object.assign(p, { x: 0, z: g.dir(0) * 12 }); g.ball.reset(p.x, p.z); g.owner = p; g.startZone(p); const S = g.special; assert.ok(S.relay);
  for (const [who, via] of [[S.first, []], [S.mates[0], [{ i: 0, bend: 0 }]]]) for (const [ft, k] of [['R', 1], ['L', -1]]) { who.d.ft = ft; who.d.wf = 1; const v = [-1.8, 0, 1.8].map((bend) => planRelay(g, { via, end: { x: 2.4, y: 1.5, bend } }).odds * 100), good = v[1 + k], bad = v[1 - k]; assert.ok(good > v[1] && v[1] > bad && good - bad < 20, `${ft} ${v.map((x) => x.toFixed(0))}`); }
});

test('位置を覚える: ×からでも、△・○と上がって本職になる', () => {
  const run = (ro, role, ratings) => { const c = club(3); c.form = '2-3-2'; const i = C.slotsOf(c).indexOf(role), p = c.squad.find((q) => q.pos !== 'GK' && !c.order.includes(q.id)); p.ro = ro; p.r2 = []; const log = []; for (let k = 0; k < 40; k++) { if (!C.nextFixture(c)) { C.endSeason(c); c.rv.keep = c.squad.map((q) => q.id); C.closeSeason(c); } c.order = c.order.map((id, j) => (j === i ? p.id : id === p.id ? c.squad.find((q) => !c.order.includes(q.id)).id : id)); C.finishMatch(c, { my: 1, op: 1, ratings }); const a = apt(p, role); if (a !== log.at(-1)?.[0]) log.push([a, k + 1]); if (a === 3) break; } return [log, p, c]; };
  const [a, p, c] = run('CB', 'CF'); assert.deepEqual(a, [[0, 1], [1, 5], [2, 10], [3, 14]]); assert.ok(p.r2.includes('CF') && !p.r1 && !p.rx); assert.ok(c.news.some((n) => n.t.includes(`${p.name}がセンターフォワードを覚えた`)));
  assert.equal(run('DM', 'OM')[0].at(-1)[1], LEARN_AT[2]); assert.equal(run('WG', 'CF')[0].at(-1)[1], LEARN_AT[1]); assert.ok(run('CB', 'CF', Array(7).fill(7.5))[0].at(-1)[1] < LEARN_AT[0], '活躍すると早い');
  const d = club(4); for (let y = 0; y < 6; y++) { const forms = Object.keys(FORMATIONS); while (C.nextFixture(d)) { d.form = forms[(y + d.day) % 5]; C.autoPick(d); C.finishMatch(d, { my: 2, op: 1 }); } C.endSeason(d); C.closeSeason(d); } for (const q of d.squad) assert.ok(fits(q), '本職は4つまで'); assert.deepEqual(copy(d), d);
});
test('古いセーブ: 先発は弱くならず、読み直しても値が変わらない', () => {
  for (let seed = 1; seed < 9; seed++) for (const form in FORMATIONS) for (const v of [2, 1]) {
    const c = club(seed); C.simulate(c); if (seed % 2) c.squad.push({ ...W.starPlayer(STARS[seed]), id: c.uid++ }); c.form = form;
    const old = copy(c); for (const p of [...old.squad, ...Object.values(old.w.sq).flat(), ...old.scout]) for (const k of [...FIELDS, 'r1', 'rx']) delete p[k]; if (v === 1) { delete old.v; delete old.w; }
    // 前の版の先発。役割だけを見て選び、seed が大きいときは、本来と違う位置の選手もまぜる
    const left = old.squad.slice(); old.order = ['GK', ...FORMATIONS[form].map((f) => f[0])].map((pos, i) => { const k = left.findIndex((p) => (seed > 5 && i === 3 ? p.pos === 'DF' : p.pos === pos)); return left.splice(k < 0 ? left.findIndex((p) => p.pos !== 'GK') : k, 1)[0].id; });
    const n = C.upgrade(copy(old)); for (const [p, role] of at(n)) { assert.ok(fits(p)); assert.equal(apt(p, role), 3, `${form} ${p.name} ${p.ro}→${role}`); } assert.equal(C.lacking(n).length, 0);
    const s = n.squad.find((p) => p.star); if (s) assert.equal(s.ps, STARS[seed].ps, '名手は名鑑どおり'); for (const id in n.w.sq) n.w.sq[id].forEach((p, i) => assert.equal(p.ro, i ? FORMATIONS[teamById(id).form][i - 1][3] : 'GK'));
    assert.deepEqual(copy(n), n); assert.deepEqual(C.upgrade(copy(n)), n, '読み直しても同じ');
  }
});
test('経営: 何年たっても、相手の先発は本職がそろい、足りない位置は候補に出る', () => {
  const c = club(6); let want = 0;
  for (let y = 0; y < 12; y++) {
    while (C.nextFixture(c)) { C.finishMatch(c, { my: y % 3, op: 1 }); C.autoPick(c); if (c.bid) C.answerBid(c, true); }
    C.endSeason(c); C.closeSeason(c); let ok = 0; for (const id in c.w.sq) c.w.sq[id].forEach((p, i) => { assert.ok(fits(p)); if (apt(p, i ? FORMATIONS[teamById(id).form][i - 1][3] : 'GK') >= 2) ok++; }); assert.ok(ok >= 31 * 8 - 4, `${y}年目 ${ok}`);
  }
  for (const k of Object.keys(ROLES)) assert.ok(C.market(c, { pos: k }).length >= 8, k + 'を移籍で探せる');
  // ボランチが1人もいなくなると、次の候補の1人目はボランチ
  for (let seed = 1; seed < 9; seed++) { const d = club(seed); for (const p of d.squad) if (apt(p, 'DM') >= 2) { p.ro = 'WG'; p.r2 = []; p.ps = 'cut'; } if (d.squad.some((p) => apt(p, 'DM') >= 2)) continue; C.finishMatch(d, { my: 1, op: 0 }); if (!C.slotsOf(d).slice(0, 3).some((r) => r !== 'GK' && d.squad.filter((p) => apt(p, r) >= 2).length < 2)) { want++; assert.equal(d.scout[0].ro, 'DM'); } }
  assert.ok(want > 3); console.log('# 保存', JSON.stringify(c).length); assert.ok(JSON.stringify(c).length < 110000);
});
test('経営で作られる選手には、どの作り口でも位置や利き足が付いている', () => {
  const seen = {}, chk = (k, l) => { for (const p of l) { assert.ok(FIELDS.every((f) => p[f] != null) && fits(p), `${k} ${p.name}`); seen[k] = (seen[k] || 0) + 1; } };
  for (let seed = 1; seed < 7; seed++) {
    let c = club(seed); chk('初期', c.squad);
    for (const f in FORMATIONS) { c.form = f; C.autoPick(c); assert.equal(C.lacking(c).length, 0, f + 'を最初の登録で組める'); assert.ok(C.power(c) > C.strength(c) - 2); assert.equal(C.myTeam(c).str, Math.round(C.power(c)), '画面の戦力は power にそろう'); }
    for (let y = 0; y < 4; y++) {
      while (C.nextFixture(c)) {
        c.money = 9999; if (!c.wd.trip) W.sendTrip(c, ['sa', 'eu', 'af', 'ap'][c.day % 4]); chk('国内の候補', c.scout.filter(Boolean)); if (c.wd.rep) chk('海外の報告', c.wd.rep.list.filter((x) => x.p).map((x) => x.p));
        if (C.windowOpen(c)) { const x = C.market(c).find((q) => C.willing(c, q.p, q.club) && C.askFor(c, q.p, q.club) < 9000); if (x && c.squad.length < 17) C.offer(c, x.p.id, 9999); } C.finishMatch(c, { my: 1, op: 1 });
        // 位置を持たない前の版のセーブでも、読み直せば全部に付く
        if (c.wd.rep && seed % 2) { const o = copy(c); for (const p of [...o.squad, ...o.scout, ...o.wd.rep.list.map((x) => x.p)]) if (p) for (const k of FIELDS) delete p[k]; c = C.upgrade(o); chk('読み直した報告', c.wd.rep.list.filter((x) => x.p).map((x) => x.p)); }
      }
      C.endSeason(c); chk('下部組織', c.rv.youth); c.rv.keep = []; C.closeSeason(c); chk('登録', c.squad); chk('ほかのクラブ', Object.values(c.w.sq).flat());
    }
  }
  chk('名手', STARS.map(W.starPlayer)); assert.equal(Object.keys(seen).length, 8, JSON.stringify(seen));
});
