// AI同士を大量に戦わせてバランスを見る: node tests/sim-report.mjs [試合数] [team] [team]
import { Match } from '../src/sim/match.js';
import { teamById, squadOf } from '../src/data/teams.js';
const n = +process.argv[2] || 20, A = process.argv[3] || 'jpn', B = process.argv[4] || 'kor';
const mk = (id) => { const t = teamById(id); return { ...t, players: squadOf(t) }; };
const S = { goals: [0, 0], shots: 0, on: 0, pass: 0, ok: 0, tackle: 0, foul: 0, corner: 0, save: 0, w: [0, 0, 0] };
const evs = {}, kinds = {}; let maxStill = 0, setT = 0, T = 0, dist = [];
const t0 = performance.now();
for (let i = 0; i < n; i++) {
  const m = new Match({ teams: [mk(A), mk(B)], user: -1, seed: 100 + i, halfSec: 120, kickTeam: i % 2 });
  m.recording = false; m.start();
  let still = 0, lx = 0, lz = 0, guard = 0;
  for (;;) {
    m.step(1 / 60); T++;
    if (m.special) m.specialReal(1 / 60);
    for (const e of m.events.splice(0)) { evs[e.type] = (evs[e.type] || 0) + 1; if (e.type === 'goal') { const k = e.kind + (e.own ? '-own' : ''); kinds[k] = (kinds[k] || 0) + 1; dist.push(e.D); } }
    if (Math.abs(m.ball.x - lx) + Math.abs(m.ball.z - lz) < 0.02) still++; else { maxStill = Math.max(maxStill, still); still = 0; } lx = m.ball.x; lz = m.ball.z;
    if (m.phase === 'out' || m.phase === 'set') setT++;
    if (m.phase === 'goal' && m.pt > 3) m.afterGoal();
    if (m.phase === 'break') { if (m.half === 1) m.nextHalf(); else break; }
    for (const p of m.players) if (!Number.isFinite(p.x + p.z + p.h)) throw new Error('NaN player ' + m.time);
    if (!Number.isFinite(m.ball.x + m.ball.y + m.ball.z)) throw new Error('NaN ball ' + m.time);
    if (guard++ > 60 * 900) { console.log('STUCK', m.phase, m.clock, m.owner?.name, m.set); break; }
  }
  S.goals[0] += m.score[0]; S.goals[1] += m.score[1]; S.w[m.score[0] > m.score[1] ? 0 : m.score[0] < m.score[1] ? 2 : 1]++;
  for (const s of m.stats) { S.shots += s.shots; S.on += s.on; S.pass += s.pass; S.ok += s.passOk; S.tackle += s.tackle; S.foul += s.foul; S.corner += s.corner; S.save += s.save; }
}
const f = (x) => (x / n).toFixed(1);
console.log(`${n}試合 ${((performance.now() - t0) / T * 1000).toFixed(1)}us/step  得点 ${f(S.goals[0])}-${f(S.goals[1])} 勝分敗 ${S.w}  シュート ${f(S.shots)} 枠内 ${f(S.on)} 決定率 ${((S.goals[0] + S.goals[1]) / S.shots * 100).toFixed(0)}%  パス ${f(S.pass)} 成功率 ${(S.ok / S.pass * 100).toFixed(0)}%  奪取 ${f(S.tackle)} 反則 ${f(S.foul)} CK ${f(S.corner)} セーブ ${f(S.save)}  最長静止 ${(maxStill / 60).toFixed(1)}s 停止割合 ${(setT / T * 100).toFixed(0)}%`);
console.log(Object.entries(evs).map(([k, v]) => k + ':' + f(v)).join(' '), kinds, '平均得点距離', (dist.reduce((a, b) => a + b, 0) / dist.length).toFixed(1));
