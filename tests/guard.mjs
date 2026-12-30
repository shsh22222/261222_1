// 守り方のちがいを測る。攻めは同じ親指のまま、守り方だけを替えて、同じ種で比べる
// 単体でも使える: node tests/guard.mjs 難易度 [hold|auto|spam|mash|think] 試合数 [腕前]
import { Match, F } from '../src/sim/match.js';
import { mk } from './balance.mjs';
import { Bot } from './bot.mjs';
import { Thumb, HANDS } from './thumb.mjs';
import { hyp, clamp } from '../src/core/math.js';

// hold: 球へ倒してプレスを押しっぱなし / auto: 何もしない / spam: 近づいたら滑りこむ / mash: 近くで足を出しつづける / think: 間合いを取って待ち、奪える合図で足を出し、離れていればパスの道へ立つ / aim: think と同じ合図で、1回だけ滑りこむ
export class Guard extends Thumb {
  constructor(m, o, way) { super(m, o); this.way = way; }
  off() { if (this.pr) { this.m.releaseBtn('press'); this.pr = false; } }
  step(dt) {
    const m = this.m, p = m.ctrl, foe = m.owner?.team === 1 && !m.owner.gk, away = m.owner?.team === 1 || (!m.owner && m.passTo?.team === 1);
    if (m.special || m.phase !== 'play' || !p || !away || this.hold) { if (this.way !== 'hold') this.off(); return super.step(dt); }
    this.wait -= dt; this.seen.push([m.owner, m.players.map((q) => [q.x, q.z])]); if (this.seen.length > 40) this.seen.shift();
    if (this.wait > 0) return;
    const o = this.o, r = this.r, s = m.dir(0), b = m.ball, was = this.seen[Math.max(0, this.seen.length - 1 - Math.round(o.lat * 60))];
    this.wait = 0.1;
    if (this.way === 'auto') { m.setStick(0, 0); return; }
    if (this.way === 'hold') { this.point(Math.atan2(b.x - p.x, b.z - s * 0.5 - p.z) + r.gauss() * 0.3); if (!this.pr) { m.press('press'); this.pr = true; } return; }
    const w = m.owner ? was[1][m.owner.id] : [b.x, b.z], d = hyp(w[0] - p.x, w[1] - p.z);
    if (this.way === 'spam') { this.point(Math.atan2(w[0] - p.x, w[1] - p.z) + r.gauss() * 0.3); if (foe && d < 2.6) this.tap('tackle', 0.05); return; }
    if (this.way === 'mash') { this.point(Math.atan2(w[0] - p.x, w[1] - p.z) + r.gauss() * 0.3); if (foe && d < 2.2) this.tap('press', 0.04); return; }
    if (!foe || d > 5) { this.point(Math.atan2(b.x + b.vx * 0.3 - p.x, b.z + b.vz * 0.3 - p.z) + r.gauss() * 0.2); if (!this.pr) { m.press('press'); this.pr = true; } return; } // 離れた球とこぼれ球は、押して追う
    // think
    const q = m.owner, cue = this.cue(q, p);
    if (cue && !this.cueAt) this.cueAt = m.time; if (!cue) this.cueAt = 0;
    if (cue && m.time - this.cueAt > o.lat * 0.5 && d < 2.2) { this.act(p, q, d, w); return; }
    this.off();
    const gx = -w[0], gz = -s * F.HL - w[1], gd = hyp(gx, gz) || 1, back = 1.7, cut = m.players.filter((k) => k.team === 1 && !k.gk && k !== q && hyp(k.x - w[0], k.z - w[1]) < 15 && (w[1] - k.z) * s > -2).sort((a, c) => a.z * s - c.z * s)[0], // いちばん前で待つ相手への道を、体半分ふさぐ
      kx = cut ? cut.x - w[0] : 0, kz = cut ? cut.z - w[1] : 0, kd = hyp(kx, kz) || 1, ux = gx / gd + (kx / kd) * 0.8, uz = gz / gd + (kz / kd) * 0.8, ud = hyp(ux, uz) || 1, tx = w[0] + q.vx * 0.3 + (ux / ud) * back, tz = w[1] + q.vz * 0.3 + (uz / ud) * back, e = hyp(tx - p.x, tz - p.z);
    if (e < 0.4) m.setStick(0, 0); else { const a = Math.atan2(tx - p.x, tz - p.z) + r.gauss() * 0.15, k = clamp(e / 1.2, 0.3, 1); m.setStick(Math.sin(a) * k, Math.cos(a) * k); }
  }
  // 目で見て分かる合図: 受けた直後、球が足から離れた、こちらに体の横を向けた
  cue(q, p) { const m = this.m; if (m.bare) return m.bare(q, p) > 0.5; const b = m.ball; return q.state === 'trap' || hyp(b.x - q.x, b.z - q.z) > 0.95; }
  act(p, q, d, w) { const m = this.m; this.point(Math.atan2(w[0] - p.x, w[1] - p.z)); if (this.way === 'aim') { this.off(); this.tap('tackle', 0.03); this.cueAt = 0; this.wait = 2.5; return; } if (!m.poke) { if (!this.pr && d < 1.9) { m.press('press'); this.pr = true; this.wait = 0.3; } } else if (d < 2) { this.off(); this.tap('press', 0.04); this.cueAt = 0; this.wait = 0.35; } }
}

const KEY = ['me', 'mate', 'slide', 'cutMe', 'cutMate', 'keeper', 'out', 'foul', 'miss', 'goal'];
export function guard(level, way, n, hand = 'better', seed = 9000, o = {}) {
  const X = { n, win: 0, draw: 0, lose: 0, gf: 0, ga: 0, sh: 0, shA: 0, defT: 0, spells: 0, long: 0, beaten: 0, beatShot: 0, beatGoal: 0, wins: 0, winShot: 0, winGoal: 0, winLost: 0, pass: 0, passOk: 0 }; for (const k of KEY) X[k] = 0;
  for (let i = 0; i < n; i++) {
    const m = new Match({ teams: [{ ...mk(o.me || 'jpn'), style: 'all' }, { ...mk(o.op || 'usa'), style: 'all' }], user: 0, level, seed: seed + i * 13, halfSec: 90, kickTeam: i % 2 }); m.recording = false;
    const b = new Guard(m, HANDS[hand], way), hb = new Bot(m, { save: HANDS[hand].save }); m.start();
    let since = -1, won = -9, beat = -9, wf = false, bf = false, bg = false;
    const end = (k) => { if (since >= 0) { X[k]++; X.spells++; X.defT += m.time - since; if (m.time - since > 12) X.long++; since = -1; } };
    for (let g = 0; g < 60 * 900; g++) {
      if (m.special?.mode === 'save') hb.hand(m.special, 1 / 60); else b.step(1 / 60);
      const c0 = m.ctrl; m.advance(1 / 60);
      if (since < 0 && m.phase === 'play' && m.owner?.team === 1 && !m.owner.gk) since = m.time;
      for (const e of m.events.splice(0)) {
        const t = e.p?.team, me = e.p === c0;
        if (!t && e.p && ['steal', 'tackle', 'intercept'].includes(e.type)) { end(e.type === 'steal' ? (me ? 'me' : 'mate') : e.type === 'tackle' ? 'slide' : e.p.gk ? 'keeper' : me ? 'cutMe' : 'cutMate'); X.wins++; won = m.time; wf = false; }
        if (t === 1 && ['steal', 'tackle', 'intercept'].includes(e.type) && m.time - won < 4) { X.winLost++; won = -9; }
        if (e.type === 'shot' || e.type === 'zone') { if (!t) { X.sh++; if (m.time - won < 8 && !wf) { wf = true; X.winShot++; } } else { X.shA++; if (m.time - beat < 6 && !bf) { bf = true; X.beatShot++; } } }
        if (e.type === 'save' && !t) end('keeper'); if (e.type === 'miss') end('miss'); if (e.type === 'out') end('out'); if (e.type === 'foul') end('foul');
        if (e.type === 'goal') { if (!e.team) { if (m.time - won < 9) X.winGoal++; } else { end('goal'); if (m.time - beat < 8 && !bg) { bg = true; X.beatGoal++; } } }
        if ((e.type === 'beat' && t === 1) || (e.type === 'dodge' && t === 1)) { X.beaten++; beat = m.time; bf = bg = false; }
      }
      if (since >= 0 && m.owner?.team === 0) end('keeper');
      if (m.phase === 'goal' && m.pt > 1) m.afterGoal();
      if (m.phase === 'break') { if (m.half === 1) m.nextHalf(); else break; }
    }
    const [a, c] = m.score; X[a > c ? 'win' : a < c ? 'lose' : 'draw']++; X.gf += a; X.ga += c; X.pass += m.stats[1].pass; X.passOk += m.stats[1].passOk;
  }
  return X;
}
export function show(X) {
  const n = X.n, f = (v) => (v / n).toFixed(1), pc = (a, b) => Math.round((100 * a) / Math.max(1, b)) + '%';
  return `${X.win}勝${X.draw}分${X.lose}敗 得${(X.gf / n).toFixed(2)} 失${(X.ga / n).toFixed(2)} 打${f(X.sh)} 被${f(X.shA)} | 守${(X.defT / n).toFixed(0)}秒 ${f(X.spells)}回 1回${(X.defT / X.spells).toFixed(1)}秒 長${f(X.long)} | 終わり方 自分${f(X.me)} 味方${f(X.mate)} 滑${f(X.slide)} 読み自${f(X.cutMe)} 読み味${f(X.cutMate)} GK${f(X.keeper)} 外${f(X.out)} 反則${f(X.foul)} 外れ${f(X.miss)} 失点${f(X.goal)} | 抜かれ${f(X.beaten)} →打${pc(X.beatShot, X.beaten)} →失${pc(X.beatGoal, X.beaten)} | 奪${f(X.wins)} →8秒で打${pc(X.winShot, X.wins)} 得${pc(X.winGoal, X.wins)} すぐ失う${pc(X.winLost, X.wins)} | 相パス${pc(X.passOk, X.pass)}`;
}
if (process.argv[1]?.endsWith('guard.mjs')) { const [, , lv = 1, way = 'hold', n = 12, hand = 'better'] = process.argv; for (const w of way.split(',')) console.log(`Lv${lv} ${w}`.padEnd(10), show(guard(+lv, w, +n, hand))); }
