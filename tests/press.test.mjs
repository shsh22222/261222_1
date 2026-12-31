// 押しつづける守りの手ごたえと、力の低いクラブでもパスがつながること
import test from 'node:test'; import assert from 'node:assert/strict';
import { mk, newMatch } from './balance.mjs'; import { HANDS, Thumb } from './thumb.mjs'; import { Bot } from './bot.mjs'; import { Match } from '../src/sim/match.js'; import * as C from '../src/modes/career.js'; import { teamById } from '../src/data/teams.js';
const run = (teams, n, hold = true, level = 1) => {
  const r = { pass: 0, ok: 0, tk: 0 };
  for (let i = 0; i < n; i++) {
    const m = new Match({ teams: teams(i), user: 0, level, seed: 700 + i * 7, halfSec: 60, kickTeam: i % 2 }), b = new Thumb(m, HANDS.casual), hb = new Bot(m, { save: 0.35 }); m.recording = false; if (!hold) { const p = m.press.bind(m); m.press = (a) => { if (a !== 'press') p(a); }; } m.start();
    for (let g = 0; g < 60 * 500; g++) { if (m.special?.mode === 'save') hb.hand(m.special, 1 / 60); else b.step(1 / 60); m.advance(1 / 60); m.events.length = 0; if (m.phase === 'goal' && m.pt > 1) m.afterGoal(); if (m.phase === 'break') { if (m.half === 1) m.nextHalf(); else break; } }
    r.pass += m.stats[0].pass; r.ok += m.stats[0].passOk ?? m.stats[0].ok ?? 0; r.tk += m.stats[0].tackle / n;
  }
  r.rate = r.ok / r.pass; return r;
};
const kit = teamById('sak').home, club = (i) => { const c = C.createClub({ name: 't', short: 't', kit, away: kit, seed: 13 + (i % 4) * 13 }); C.autoPick(c); const me = C.myTeam(c); me.players = me.squad; return [me, C.rival(c, C.nextFixture(c).op)]; };
const jpn = () => [mk('jpn'), mk('usa')];
// 相手の足元に寄せた場面
const near = (level = 1) => { const m = newMatch({ seed: 3, level }), o = m.players[11], c = m.players[5]; o.x = 0; o.z = 0; c.x = 0; c.z = 1.5; m.ball.reset(0, 0.4); m.owner = m.last = o; m.setCtrl(c); return { m, o, c }; };

test('作ったばかりのクラブでも、大ざっぱな操作でパスの8割がつながる', () => { const r = run(club, 10); console.log('1年目のクラブ パス', Math.round(r.rate * 100) + '%', '奪取', r.tk.toFixed(1)); assert.ok(r.rate > 0.8); });
test('プレスを押しつづけると、押さないより明らかに多く奪える', () => { const a = run(jpn, 10), b = run(jpn, 10, false); console.log('奪取 押しつづける', a.tk.toFixed(1), '押さない', b.tk.toFixed(1)); assert.ok(a.tk > b.tk * 1.5 && a.tk > 3.5); });
test('圧は、押しつづけて近くにいるときだけかかり、離すと消える。強い相手ほど効きにくい', () => {
  const { m, o, c } = near(); for (let i = 0; i < 30; i++) m.squeeze(1 / 60); assert.equal(m.jam(o), 0);
  m.held.press = 1; for (let i = 0; i < 30; i++) m.squeeze(1 / 60); const a = m.jam(o); assert.ok(a > 0.6); assert.equal(m.jam(m.players[12]), 0);
  const g = near(6); g.m.held.press = 1; for (let i = 0; i < 30; i++) g.m.squeeze(1 / 60); assert.ok(g.m.jam(g.o) < a * 0.5);
  c.z = 6; for (let i = 0; i < 30; i++) m.squeeze(1 / 60); assert.equal(m.jam(o), 0);
});
