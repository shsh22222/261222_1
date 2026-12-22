// 難易度ごとの勝率: node tests/level-report.mjs 難易度 試合数 腕前 自分 相手
import { Match } from '../src/sim/match.js';
import { teamById, squadOf } from '../src/data/teams.js';
import { Bot } from './bot.mjs';
const [lv, n, sk, A, B] = [+process.argv[2], +(process.argv[3] || 10), +(process.argv[4] || 0.6), process.argv[5] || 'jpn', process.argv[6] || 'kor'];
const mk = (id) => { const t = teamById(id); return { ...t, players: squadOf(t) }; };
let w = 0, d = 0, l = 0, gf = 0, ga = 0; const ev = {}, sum = { shots: [0, 0], on: [0, 0], poss: [0, 0], zone: [0, 0], pass: [0, 0], passOk: [0, 0], tackle: [0, 0], save: [0, 0] }, gk = {}, sp = {};
for (let i = 0; i < n; i++) {
  const m = new Match({ teams: [mk(A), mk(B)], user: 0, level: lv, seed: 500 + i, halfSec: 120, kickTeam: i % 2 });
  const bot = new Bot(m, { skill: sk, save: sk, draw: sk });
  m.recording = false; m.start(); let guard = 0, last = '';
  while (guard++ < 60 * 900) {
    bot.step(1 / 60); m.advance(1 / 60);
    for (const e of m.events.splice(0)) { ev[e.type] = (ev[e.type] || 0) + 1; if (e.type === 'goal') { const k = (e.team ? 'opp-' : 'me-') + e.kind; gk[k] = (gk[k] || 0) + 1; } if (e.type === 'launch') { last = e.p.team + e.k; sp[last] = (sp[last] || 0) + 1; } }
    if (m.phase === 'goal' && m.pt > 1) m.afterGoal();
    if (m.phase === 'break') { if (m.half === 1) m.nextHalf(); else break; }
  }
  if (guard > 60 * 899) console.log('STUCK', m.phase, m.special, m.set?.type);
  const [a, b] = m.score; gf += a; ga += b; a > b ? w++ : a < b ? l++ : d++;
  for (const k in sum) for (const t of [0, 1]) sum[k][t] += m.stats[t][k];
}
console.log(`Lv${lv} 勝${w} 分${d} 負${l}  ${(gf / n).toFixed(1)}-${(ga / n).toFixed(1)} `, Object.entries(sum).map(([k, v]) => k + ' ' + v.map((x) => (x / n).toFixed(1)).join('/')).join('  '), JSON.stringify(gk), 'special', JSON.stringify(sp), 'fk/pk:', ev.special || 0, 'queue', ev.direct || 0, 'sw', (ev.switch / n).toFixed(0));
