// 選手の違いの測定。同じ総合値で、能力の形や特技だけが違う選手を同じ場面に置いて比べる
// node tests/hero-lab.mjs types|traits|stars [回数] [総合]
import { Match, F } from '../src/sim/match.js';
import { STAT_KEYS, overall, squadOf, teamById } from '../src/data/teams.js';
import { TRAITS } from '../src/data/traits.js';
import { hyp } from '../src/core/math.js';

const flat = (ov, pos = 'MF', name = '') => { const b = { GK: [-14, -30, -6, -22, -10, 6], DF: [0, -18, -3, -9, 9, -50], MF: [0, -3, 7, 5, -2, -50], FW: [6, 9, -3, 6, -18, -50] }[pos], st = {}; STAT_KEYS.forEach((k, i) => (st[k] = Math.max(12, Math.min(99, ov + b[i])))); return { name, num: 1, pos, st, look: { h: 1, b: 1 }, tr: [], ro: { GK: 'GK', DF: 'CB', MF: 'OM', FW: 'CF' }[pos], r2: [], ft: 'R', wf: 3, ps: { GK: 'guard', DF: 'step', MF: 'late', FW: 'poach' }[pos] }; };
// 相手はいつも、同じ総合の平らな選手
function scene(p, ov, seed, keep, more = {}) {
  const mk = (me) => ({ name: 'a', short: 'a', form: '2-3-2', style: 'all', players: ['GK', 'DF', 'DF', 'MF', 'MF', 'FW', 'FW', 'MF'].map((x, i) => (me && i === 6 ? p : flat(ov, x))) });
  const m = new Match({ teams: [mk(1), mk(0)], user: 0, level: 3, seed, halfSec: 120, noClock: true, ...more }); m.recording = false; m.start(); m.phase = 'play'; m.events.length = 0;
  const P = m.players[6]; for (const q of m.players) if (q !== P && !keep.includes(q.id)) { q.out = true; q.x = q.z = -99; } P.prot = 0; m.setCtrl(P); return [m, P];
}
const put = (q, x, z, h) => { q.x = x; q.z = z; q.vx = q.vz = 0; q.h = h; q.prot = 0; };
const give = (m, p) => { m.owner = m.last = p; m.ball.reset(p.x, p.z); m.passTo = null; if (p.team === 0) m.setCtrl(p); };
const run = (m, sec, f) => { for (let t = 0; t < sec; t += 1 / 60) { m.advance(1 / 60); const r = f(m.events.splice(0), t); if (r != null) return r; } return 0; };
// どれも 0〜1 を返す
export const SCENES = {
  裏へ競走: (p, ov, s) => { const [m, P] = scene(p, ov, s, [9]), d = m.players[9]; put(P, 0, 0, Math.PI); put(d, 1.6, ((s % 8) - 3) * 0.3, Math.PI); m.ball.reset(0, -5); m.ball.vz = -12.5; m.owner = null; m.last = P; m.setStick(0, -1); return run(m, 5, () => (m.owner ? +(m.owner === P) : null)); },
  独走: (p, ov, s) => { const [m, P] = scene(p, ov, s, [9, 10]); put(P, 0, 8, Math.PI); give(m, P); put(m.players[9], 1.4, 9.6 + (s % 5) * 0.5, Math.PI); put(m.players[10], -3, 11 + (s % 3), Math.PI); m.setStick(0, -1); return run(m, 6, () => (m.owner !== P ? 0 : P.z < -16 ? 1 : null)); },
  囲まれて持つ: (p, ov, s) => { const [m, P] = scene(p, ov, s, [9, 10]); put(P, 0, 0, Math.PI); give(m, P); put(m.players[9], 1.8, 0.8, 0); put(m.players[10], -1.5, -1.8, 0); let a = s; return run(m, 4.2, (e, t) => { m.setStick(Math.sin(a + t * 1.6) * 0.75, Math.cos(a + t * 1.6) * 0.75); return m.owner !== P ? 0 : t > 4.1 ? 1 : null; }); },
  かわす: (p, ov, s) => { const [m, P] = scene(p, ov, s, [9]); put(P, 0, 0, Math.PI); give(m, P); P.feint = -1; put(m.players[9], 0.4, -1.7, 0); m.setStick(-0.7, -0.7); m.press('feint'); m.releaseBtn('feint'); return run(m, 0.6, (e) => (e.some((x) => x.type === 'beat' || x.type === 'dodge') ? 1 : e.some((x) => x.type === 'read') ? 0 : null)); },
  決定機11m: (p, ov, s) => shot(p, ov, s, 11), 中距離17m: (p, ov, s) => shot(p, ov, s, 17), 遠め22m: (p, ov, s) => shot(p, ov, s, 22),
  長いパス: (p, ov, s) => { const [m, P] = scene(p, ov, s, [5, 9, 10]), q = m.players[5]; put(P, 0, 4, Math.PI); give(m, P); P.prot = 9; put(q, 3 + (s % 3), -13, 0); put(m.players[9], q.x + (s % 2 ? 2.2 : -2.2) * (1 + (s % 5) * 0.12), -11, 0); put(m.players[10], 1.6, 5.5, 0); const d = hyp(q.x, 17); m.setStick(q.x / d, -17 / d); m.press('pass'); m.releaseBtn('pass'); return run(m, 4, () => (m.owner && m.owner !== P ? +(m.owner === q) : null)); },
  奪う: (p, ov, s) => { const [m, P] = scene(p, ov, s, [13]), o = m.players[13]; give(m, o); put(o, 0, -6, 0); give(m, o); m.owner = o; m.setCtrl(P); put(P, (s % 3) - 1, 2, Math.PI); m.time = Math.max(m.time, 1); m.press("press"); return run(m, 4, () => (m.owner === P || (m.last === P && !m.owner) ? 1 : o.z > 16 ? 0 : null)); },
  パスを切る: (p, ov, s) => { const [m, P] = scene(p, ov, s, [13, 14]), a = m.players[13], b = m.players[14]; put(a, -9, 0, 1.57); put(b, 9, 1, 0); put(P, 1 + (s % 3), 3 + (s % 5) * 0.8, 3.14); a.prot = 9; give(m, a); m.setCtrl(P); m.pass(a, 1, 0, 'ground', b); return run(m, 3, (e) => (m.owner === P || m.last === P ? 1 : m.owner === b ? 0 : null)); },
競り合い: (p, ov, s) => { const [m, P] = scene(p, ov, s, [9], { user: -1 }), d = m.players[9]; put(P, 0.3, -24, 1.57); put(d, 0.3, -24.5, 1.57); m.ball.reset(9, -24.2); m.ball.y = 0.3; m.ball.vx = -9; m.ball.vy = 6.65; m.owner = null; m.last = m.players[5]; m.passTo = P; m.passFrom = m.players[5]; m.passKind = 'cross'; m.passAt = m.time; return run(m, 2.5, (e) => { const x = e.find((x) => x.type === 'header' || x.type === 'direct'); return x ? +(x.p === P) : m.owner ? +(m.owner === P) : null; }); },
};
function shot(p, ov, s, D) { const [m, P] = scene(p, ov, s, [8]), a = ((s % 5) - 2) * 0.16; put(P, Math.sin(a) * D, -F.HL + Math.cos(a) * D, Math.PI); give(m, P); P.prot = 9; const g = m.players[8]; put(g, 0, -F.HL + 2, 0); m.setStick((s % 2 ? 0.2 : -0.2) - P.x / 20, -1); m.press('shoot'); let r = 0; return run(m, 5, (e, t) => { if (t > 0.35 && !r) { r = 1; m.releaseBtn('shoot'); } for (const x of e) { if (x.type === 'goal') return 1; if (['save', 'claim', 'miss', 'out', 'post'].includes(x.type)) return 0; } return null; }); }
export function measure(p, ov, n) { const o = {}; for (const k in SCENES) { let v = 0; for (let i = 0; i < n; i++) v += SCENES[k](p, ov, 1000 + i * 7); o[k] = Math.round((v / n) * 100); } return o; }
// 総合を保ったまま、ある能力を伸ばし、ほかを下げる
export function tilt(ov, up, down, d = 14, pos = 'MF') { const p = flat(ov, pos); for (const k of up) p.st[k] = Math.min(99, p.st[k] + d); let i = 0; while (overall(p) > ov && i++ < 200) { const k = down[i % down.length]; p.st[k] = Math.max(12, p.st[k] - 1); } return p; }
// 6人全員に付けて、付けていない同じチームと自動で戦わせる。1試合あたりの得失点差を返す
export function duel(dress, n, ov = 75, seed = 1) {
  let d = 0; for (let i = 0; i < n; i++) {
    const mk = (me) => ({ name: 'a', short: 'a', form: '2-3-2', style: 'all', players: ['GK', 'DF', 'DF', 'MF', 'MF', 'FW', 'FW', 'MF'].map((x, j) => { const p = flat(ov, x); p.ro = ['GK', 'CB', 'CB', 'DM', 'OM', 'AT', 'CF', 'OM'][j]; return me && j ? dress(p, j) : p; }) });
    const sd = i % 2, m = new Match({ teams: sd ? [mk(0), mk(1)] : [mk(1), mk(0)], user: -1, level: 3, seed: seed + i * 13, halfSec: 90, kickTeam: (i >> 1) % 2 }); m.recording = false; m.start();
    for (let g = 0; g < 60 * 600; g++) { m.advance(1 / 60); m.events.length = 0; if (m.phase === 'goal' && m.pt > 1) m.afterGoal(); if (m.phase === 'break') { if (m.half === 1) m.nextHalf(); else break; } }
    d += m.score[sd] - m.score[1 - sd];
  } return d / n;
}
export { flat };
if (process.argv[1]?.endsWith('hero-lab.mjs')) {
  const [, , mode = 'types', n = 100, ov = 75] = process.argv, line = (t, o, b) => console.log(t.padEnd(9, '　'), Object.entries(o).map(([k, v]) => String(b ? (v - b[k] > 0 ? '+' : '') + (v - b[k]) : v).padStart(5)).join(''));
  console.log('　'.repeat(9), Object.keys(SCENES).map((k) => k.slice(0, 5)).join(' ')); const b = measure(flat(+ov), +ov, +n); line('平ら', b);
  if (mode === 'duel') for (const t of process.argv.slice(5)) { const d = duel((p) => { p.tr = [t]; return p; }, +n, +ov); console.log(TRAITS[t].name, d.toFixed(2)); }
  const KIND = { spd: ['spd'], dri: ['dri'], def: ['def'], pas: ['pas'], sht: ['sht'] };
  if (mode === 'kinds') for (const t of process.argv.slice(5)) console.log(t, duel((p) => { const q = tilt(+ov, KIND[t], ['spd', 'sht', 'pas', 'dri', 'def'].filter((k) => k !== t), 10, p.pos); return { ...p, st: q.st }; }, +n, +ov).toFixed(2));
  if (mode === 'types') for (const [t, u, d] of [['快足', ['spd'], ['pas', 'sht', 'def']], ['技巧', ['dri'], ['def', 'spd', 'sht']], ['強さ', ['def'], ['spd', 'dri']], ['パス', ['pas'], ['spd', 'sht', 'def']], ['シュート', ['sht'], ['pas', 'def', 'dri']]]) line(t, measure(tilt(+ov, u, d), +ov, +n), b);
  if (mode === 'traits') for (const t in TRAITS) if (TRAITS[t].pos.includes('MF') || TRAITS[t].pos.includes('FW')) { const p = flat(+ov); p.tr = [t]; line(TRAITS[t].name, measure(p, +ov, +n), b); }
}
