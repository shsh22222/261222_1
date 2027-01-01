// 上限110、名手120人と伝説の名手、かわすの5つの技、新しい走り方
import test from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../src/modes/career.js'; import * as W from '../src/modes/world.js';
import { MAX, TOP_OV } from '../src/data/limit.js'; import { PLAY } from '../src/data/roles.js'; import { STARS, starById } from '../src/data/stars.js';
import { capOf, keysOf, matchSt, move, shown, stepOf, sub } from '../src/data/stat.js'; import { overall, teamById } from '../src/data/teams.js';
import { farHome, farSquad, farStr } from '../src/modes/far.js'; import { KINDS, SHOW, SKILL, ballAt, bestKind, flair, kindOf } from '../src/sim/skill.js';
import { FINISH, atkInfo, finishOf, freshAtk } from '../src/sim/finish.js'; import { Match, F } from '../src/sim/match.js'; import { mk, newMatch } from './balance.mjs'; import { LIM_MAX, PROJ } from '../src/modes/deep.js';
const kit = teamById('sak').home, club = (seed = 5) => C.createClub({ name: 'テスト', short: 'テスト', kit, away: kit, seed });

test('上限: 総合も能力も110まで。99の先も、試合で差になる', () => {
  assert.equal(TOP_OV, 110); assert.equal(shown(MAX), 110); const p = { ...W.starPlayer(starById('ven')) }; move(p, 60); assert.equal(overall(p), 110); for (const k of keysOf(p)) assert.ok(shown(sub(p, k)) <= 110);
  const a = W.starPlayer(starById('ven')), b = W.starPlayer(starById('ven')); move(a, 2); move(b, 12); const x = matchSt(a), y = matchSt(b); assert.ok(overall(b) > 99 && y.top > x.top + 2 && y.top < x.top + 12);
});
test('上限: 限界突破を5回重ねると99を越え、110で止まる。自然に育つだけでは届かない', () => {
  const c = club(3), p = c.squad.find((q) => q.pos === 'FW'); p.pot = 97; p.age = 27; assert.ok(LIM_MAX === 5); for (let i = 0; i < 5; i++) { c.money = 1e7; assert.ok(C.startProj(c, p, 'pot'), `${i + 1}回目`); while (c.proj.length) C.finishMatch(c, { my: 1, op: 0 }), c.day >= 7 && (c.day = 0); } assert.equal(p.pot, 110); assert.equal(PROJ.pot.ok(p), false);
  for (const k of keysOf(p)) for (let g = 0; g < 80 && stepOf(p, k) > 0; g++) C.train(p, k); assert.ok(overall(p) > 99 && overall(p) <= 110, '総合 ' + overall(p)); for (const k of keysOf(p)) assert.ok(p.st[k] <= capOf(p, k)); const v = keysOf(p).map((k) => shown(p.st[k])); assert.ok(Math.max(...v) - Math.min(...v) > 12, '得意と苦手は残る');
});
test('上限: 王者でいつづけると、海外の相手も99に近づき、越えていく', () => { const c = club(2), at = (h) => { c.heat = h; return ['l5', 'l6', 'l7'].reduce((a, id) => a + farStr(c, id), 0) / 3; }; const a = at(0), b = at(12); assert.ok(a <= 96 && b > a + 3, `${a} ${b}`); });
test('伝説の名手: 8人とも天空リーグのクラブにいて、天空リーグが開くと名前が分かり、望みは世界の頂点', () => {
  const l = STARS.filter((s) => s.g === 'le'), c = club(4); assert.equal(l.length, 8); for (const s of l) { assert.ok(s.ov >= 100 && s.pot <= 110 && teamById(farHome(c, s.id)).div === -3, s.name); assert.ok(farSquad(c, farHome(c, s.id)).some((p) => p.star === s.id)); assert.equal(W.wishOk(c, s), false); assert.ok(!W.stateOf(c, s.id).f); }
  assert.equal(W.meetLegends(c), 8); assert.equal(W.meetLegends(c), 0); c.honor.push({ s: 1, t: '世界一' }, { s: 2, t: '世界一' }, { s: 2, t: '天空リーグ 優勝' }); for (const s of l) assert.ok(W.wishOk(c, s), W.wishText(s));
});
test('前の版のセーブ: 選手はそのままで、名手の伸びしろだけが新しい上限まで広がり、便りは1度だけ', () => {
  const c = club(6); C.finishMatch(c, { my: 1, op: 0 }); const p = C.join(c, W.starPlayer(starById('zan')), 3); p.pot = 97; delete c.cx; const v = c.squad.map(overall), n = C.upgrade(JSON.parse(JSON.stringify(c))); assert.deepEqual(n.squad.map(overall), v); assert.equal(n.squad.at(-1).pot, starById('zan').pot); assert.ok(starById('zan').pot > 97);
  const hit = (x) => x.news.filter((e) => e.t.includes('110に広がった')).length; assert.equal(hit(n), 1); assert.equal(hit(C.upgrade(JSON.parse(JSON.stringify(n)))), 1);
});
test('かわす: 倒す向きで5つの技に分かれ、球は体から離れすぎない', () => {
  const p = { x: 0, z: 0 }, q = { x: 0, z: 1.5 }, at = (a) => kindOf(p, q, Math.sin(a), Math.cos(a)); assert.deepEqual([at(0), at(0.8), at(-0.8), at(1.6), at(3)], ['nut', 'step', 'step', 'side', 'roll']); assert.equal(kindOf(p, q, 0, 0), 'drag'); assert.equal(kindOf(p, null, 0, 1), 'step');
  for (const k of SHOW) for (let u = 0; u <= 1; u += 0.1) { const b = ballAt(k, u); assert.ok(Math.hypot(b[0], b[1]) < 2.1 && b[2] >= 0); } for (const k of KINDS) assert.ok(SKILL[k].name && SKILL[k].how);
});
test('かわす: 技ごとに効く場面が違い、得意技は決まりやすい', () => {
  const rate = (k, set, sk) => { let n = 0; const ang = { nut: 0, step: 0.8, side: 1.6, roll: 2.6 }; for (let i = 0; i < 300; i++) { const m = newMatch({ level: 2, seed: i + 1 }), a = m.players[5], b = m.players[13]; for (const o of m.players) if (o !== a && o !== b) { o.x = 19; o.z = -30; } a.x = a.z = b.x = 0; b.z = -1.6; b.vx = b.vz = 0; a.st.fnt = b.st.rea = 75; a.k = { ...a.k, feint: 0 }; m.owner = a; a.state = 'run'; a.feint = -1; a.sk = sk; set(b); const t = Math.PI + ang[k]; m.feint(a, k === 'drag' ? 0 : Math.sin(t), k === 'drag' ? 0 : Math.cos(t)); assert.equal(a.skl, k); n += b.stun > 0; } return n / 300; };
  const still = () => {}, rush = (b) => (b.vz = 6), cross = (b) => (b.vx = 5); const T = Object.fromEntries(KINDS.map((k) => [k, [rate(k, still), rate(k, rush), rate(k, cross)]])); console.log('止まる/突っこむ/横へ走る', JSON.stringify(T));
  assert.ok(T.nut[1] > T.nut[0] + 0.15, '股抜きは突っこむ相手に'); assert.ok(T.drag[2] > T.drag[0] + 0.15, '引き技は走る相手に'); assert.ok(T.roll[0] >= Math.max(T.nut[0], T.drag[0]), '止まる相手にはルーレット'); assert.ok(rate('step', still, 'step') > T.step[0]);
  const names = mk('jpn').players.filter((p) => p.pos !== 'GK').map(bestKind); assert.ok(names.every((k) => SKILL[k]) && bestKind({ pos: 'GK' }) === null); assert.equal(bestKind({ name: 'x', pos: 'MF', tr: ['spin'] }), 'roll'); assert.ok(flair({ sk: 'roll', k: { spin: 1 } }, 'roll') > 0.1);
});
test('かかと: 球さばきのうまい選手だけが、向きを変えずに真後ろへ出せる', () => {
  const go = (tec, heel) => { const m = newMatch({ level: 2, seed: 3 }), a = m.players[5], b = m.players[6]; a.x = 0; a.z = 0; a.h = Math.PI; b.x = 0; b.z = 9; m.owner = a; a.st.tec = tec; a.k = { ...a.k, heel }; m.events.length = 0; m.pass(a, 0, 1, 'ground', b); return [m.events.some((e) => e.type === 'heel'), Math.abs(Math.cos(a.h) + 1) < 0.1, m.ball.vz > 3]; }; assert.deepEqual(go(95, 0), [true, true, true]); assert.deepEqual(go(60, 1), [true, true, true]); assert.deepEqual(go(60, 0), [false, false, true]);
});
test('走り方: 新しい6つの型が、試合の中で実際に出る', () => {
  const seen = {}, neo = Object.keys(PLAY).filter((k) => PLAY[k].neo); assert.equal(neo.length, 6); for (let g = 0; g < 4; g++) { const m = new Match({ teams: [mk('jpn'), mk('usa')], user: -1, seed: 20 + g, halfSec: 40 }), was = new Map(); m.recording = false; m.start(); m.players.filter((p) => p.team === 0 && !p.gk && p.role !== 'DF').forEach((p, i) => (p.y0 = { ...p.y0, run: 2, mv: ['blind', 'swap', 'far', 'twice'][(i + g) % 4] }));
    for (let i = 0; i < 60 * 200; i++) { m.advance(1 / 60); m.events.length = 0; for (const p of m.players) { const r = p.run > 0 ? p.rk : ''; if (r && r !== was.get(p)) seen[r] = (seen[r] || 0) + 1; was.set(p, r); assert.ok(Number.isFinite(p.x) && Math.abs(p.runX || 0) <= F.HW); } if (m.phase === 'goal' && m.pt > 1) m.afterGoal(); if (m.phase === 'break') { if (m.half === 1) m.nextHalf(); else break; } } }
  console.log('走り方', JSON.stringify(seen)); for (const k of ['blind', 'swap', 'far', 'twice']) assert.ok(seen[k] > 5, k);
});
test('決まり手: 技で抜いて決めると、その技の名前が付く', () => {
  const c = (o) => ({ kind: '', bend: 0, x: 2, y: 1, D: 12, late: 0.5, diff: 1, count: 1, pos: 'FW', beats: 1, passes: 1, justs: 0, steal: 99, run: 0, ...o }); assert.equal(finishOf(c({ sk: 'nut' }))[0], 'crotch'); assert.equal(finishOf(c({ sk: 'roll' }))[0], 'koma'); assert.equal(finishOf(c({ sk: 'drag' }))[0], 'sole'); assert.equal(finishOf(c({ sk: 'side' }))[0], 'twin'); assert.equal(finishOf(c({ sk: 'nut', skills: 3 }))[0], 'color'); assert.equal(finishOf(c({ heel: true }))[0], 'heelin'); assert.equal(FINISH.length, 48); assert.ok(freshAtk() && atkInfo);
});
