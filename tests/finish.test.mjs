// 手ざわり: ぴたり、芯、見切り、空中の打ち方、決まり手
import test from 'node:test';
import assert from 'node:assert/strict';
import { F, Match, STATES, SWEET } from '../src/sim/match.js';
import { FINISH, atkInfo, finishById, finishOf, freshAtk } from '../src/sim/finish.js';
import { FIN_PAY, book } from '../src/modes/records.js';
import { DEFAULTS } from '../src/core/save.js';
import { squadOf, teamById } from '../src/data/teams.js';
const mk = (id) => { const t = teamById(id); return { ...t, players: squadOf(t) }; };
const game = (seed = 1, level = 1) => { const m = new Match({ teams: [mk('jpn'), mk('usa')], user: 0, level, seed, halfSec: 90 }); m.recording = false; m.start(); m.phase = 'play'; m.pt = 1; m.events.length = 0; return m; };
const give = (m, p, x, z) => { p.x = x; p.z = z; p.vx = p.vz = 0; m.ball.reset(x, z); m.owner = p; m.last = p; p.feint = -1; m.setCtrl(p); };
const away = (m) => { for (const q of m.players) if (q.team && !q.gk) { q.x = 14; q.z = 24; } };
const run = (m, s, f) => { const E = []; for (let i = 0; i < s * 60; i++) { m.advance(1 / 60); for (const e of m.events.splice(0)) { E.push(e); if (f?.(e)) return E; } } return E; };
const base = { kind: '', way: 0, bend: 0, x: 2, y: 1, D: 12, late: 0.5, diff: 0, back: false, count: 1, pos: 'MF', post: false, beats: 0, dodge: false, passes: 1, justs: 0, steal: 99, via: '', fromGk: false, oneTwo: false, run: 0 };

test('決まり手: 名前も条件の説明も重ならず、どんな点にも必ず1つは付く', () => {
  assert.ok(FINISH.length >= 40); for (const k of ['id', 'name', 'note']) assert.equal(new Set(FINISH.map((f) => f[k])).size, FINISH.length, k); assert.deepEqual(finishOf(base), ['step']);
  const c = (o) => finishOf({ ...base, ...o }); assert.equal(c({ kind: 'zone' })[0], 'line'); assert.equal(c({ kind: 'zone', way: 2 })[0], 'pen3'); assert.equal(c({ kind: 'pk', x: 0 })[0], 'nerve'); assert.equal(c({ air: 'over' })[0], 'swallow'); assert.equal(c({ air: 'head', via: 'cross' })[0], 'horn'); assert.equal(c({ late: 0.97, diff: 0 })[0], 'edge'); assert.ok(!c({ late: 0.97, diff: 2 }).includes('edge')); assert.deepEqual(c({ D: 25, sweet: true }), ['mount', 'far', 'core']); assert.ok(!c({ just: true }).includes('step')); assert.equal(FIN_PAY.length, 4);
});
test('決まり手: 図鑑に数が残り、初めての手だけコインになる', () => {
  const d = DEFAULTS(), res = { score: [2, 0], diff: 2, extra: { just: 3, dodge: 1 }, goals: [{ team: 0, how: ['quick', 'five'] }, { team: 0, how: ['quick'] }, { team: 1, how: ['step'] }] }, l = book(d, res, 1); assert.deepEqual(d.fin, { quick: 2, five: 1 }); assert.equal(l.find((x) => x[0].includes('決まり手'))[1], FIN_PAY[finishById('quick').r] + FIN_PAY[finishById('five').r]); assert.equal(d.rec.just, 3); assert.ok(!book(d, res, 1).some((x) => x[0].includes('決まり手')));
});
test('ぴたり: 届く寸前に押すと決まり、早すぎると普通のダイレクトになる', () => {
  let hit = 0, early = 0, n = 0; for (let seed = 1; seed < 30; seed++) for (const wait of [0.08, 0.45]) {
    const m = game(seed); away(m); const a = m.players[4], b = m.players[5]; give(m, a, 0, 8); b.x = 0.5; b.z = -4; m.pass(a, 0, -1, 'ground', b); let done = false, E = []; const T = m.time + 3;
    while (m.time < T && !done) { const d = Math.hypot(m.ball.x - b.x, m.ball.z - b.z), v = Math.hypot(m.ball.vx, m.ball.vz); if (m.last === a && !m.owner && !m.queue && !m.did && (d - 1) / Math.max(1, v) < wait) { m.setCtrl(b); m.setStick(0, -1); m.press('pass'); m.releaseBtn('pass'); m.did = 1; } m.advance(1 / 60); for (const e of m.events.splice(0)) { E.push(e.type); if (e.type === 'direct') done = true; } }
    if (!done) continue; n++; if (E.includes('just')) wait < 0.1 ? hit++ : early++;
  } assert.ok(n > 24, 'ダイレクト ' + n); assert.ok(hit > 15, 'ぴたり ' + hit); assert.ok(early < 4, '早押し ' + early);
});
test('芯: 帯の中で離すと、同じ場所からでも決まりやすく、ふかさない', () => {
  const rate = (sweet) => { let g = 0, on = 0; for (let seed = 1; seed <= 160; seed++) { const m = game(seed, 2); away(m); const p = m.players[5]; give(m, p, 3, -F.HL + 15); m.shoot(p, SWEET, 1, -1, { sweet }); for (const e of run(m, 2, (e) => ['goal', 'miss', 'save', 'post', 'block'].includes(e.type))) { if (e.type === 'goal') g++; if (e.type === 'goal' || e.type === 'save') on++; } } return [g, on]; }, a = rate(true), b = rate(false); console.log('# 芯', a.join(), '普通', b.join(), '/160'); assert.ok(a[0] > b[0] + 5 && a[1] >= b[1]);
});
test('はじく: 上は浮いて、横は曲がる。ためた力から選べる', () => {
  for (const [fl, ck] of [[{ x: 0, y: -1 }, 'chip'], [{ x: 1, y: 0 }, 'curve'], [{ x: -1, y: 0 }, 'curve'], [null, undefined]]) { const m = game(3); away(m); give(m, m.players[5], 0, -F.HL + 14); m.press('shoot'); run(m, 0.3); m.releaseBtn('shoot', fl); let top = 0, bow = 0; const E = run(m, 0.2, (e) => e.type === 'shot'), s = E.find((e) => e.type === 'shot'); assert.equal(s.fl, ck); const x0 = m.ball.x; for (let i = 0; i < 45; i++) { m.advance(1 / 60); top = Math.max(top, m.ball.y); if (i < 14) bow = m.ball.x - x0; } if (ck === 'chip') assert.ok(top > 2.6, '高さ ' + top); if (!ck) assert.ok(top < 2.6); assert.ok(Number.isFinite(bow)); }
});
test('見切り: 滑ってくる相手を、その瞬間に押すと必ずかわす', () => {
  let ok = 0; for (let seed = 1; seed <= 20; seed++) { const m = game(seed, 3); away(m); const p = m.players[5], q = m.players[10]; give(m, p, 0, 0); q.x = 0; q.z = -2; q.h = 0; m.setState(q, 'slide', 0.95); q.vz = 7; q.vx = 0; m.press('feint'); const E = m.events.splice(0).map((e) => e.type); assert.ok(E.includes('dodge')); assert.ok(m.hs > 0 && m.pace < 1); run(m, 0.5); if (m.owner?.team === 0) ok++; assert.equal(m.atk[0].dodge, true); } assert.ok(ok >= 18, '奪われなかった ' + ok);
  const m = game(1, 3); away(m); give(m, m.players[5], 0, 0); m.press('feint'); assert.ok(!m.events.some((e) => e.type === 'dodge'), '相手がいなければ出ない');
});
test('空中: 低い球はボレー、背を向けていればオーバーヘッド、高い球は頭。動きは最後まで描ける', () => {
  const m = game(2), p = m.players[5]; p.x = 0; p.z = -20; p.spd = 0; p.h = Math.PI; assert.equal(m.airKind(p, 0.8), 'volley'); assert.equal(m.airKind(p, 1.6), 'head'); p.h = 0; assert.equal(m.airKind(p, 1.6), 'over'); for (const k of ['volley', 'over', 'divehead']) { assert.ok(STATES.includes(k)); away(m); give(m, p, 0, -20); m.owner = null; m.ball.reset(10, 10); m.airPose(p, k); assert.equal(p.state, k); run(m, 1.2); assert.notEqual(p.state, k); }
});
test('決まり手: 自動で30試合すると、相手も含めた全部の点に名前が付く', () => {
  let n = 0; const seen = new Set(); for (let seed = 1; seed <= 12; seed++) { const m = new Match({ teams: [mk('bra'), mk('fra')], user: -1, level: 2, seed, halfSec: 60 }); m.recording = false; m.start(); for (let k = 0; k < 60 * 260 && m.phase !== 'end'; k++) { m.advance(1 / 60); let t = 0; for (const e of m.events.splice(0)) { if (e.type === 'goal') { n++; if (!e.own) { assert.ok(e.how.length >= 1); e.how.forEach((h) => { assert.ok(finishById(h)); seen.add(h); }); } } if (e.type === 'halftime') m.nextHalf(); if (e.type === 'fulltime') t = 1; } if (t) break; if (m.phase === 'goal' && m.pt > 1) m.afterGoal(); } }
  console.log('# 点', n, '決まり手', seen.size, [...seen].map((h) => finishById(h).name).join(' ')); assert.ok(n > 8 && seen.size >= 5); assert.ok(freshAtk().ids.length === 0 && typeof atkInfo === 'function');
});
