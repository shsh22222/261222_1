// 普通の人の親指をまねた操作役。前へ倒しっぱなしで走り、相手が近づいたらとっさにパス、ゴールが見えたらチョン押しで打つ。
// 正確に操作する bot.mjs だけで測ると、実際に遊ぶ人には難しすぎる調整になる。
// 単体でも使える: node tests/thumb.mjs 難易度 [casual|better] 試合数
import { Match, F } from '../src/sim/match.js';
import { mk } from './balance.mjs';
import { Bot } from './bot.mjs';
import { planRelay } from '../src/sim/relay.js';
import { hyp } from '../src/core/math.js';

export const HANDS = {
  casual: { lat: 0.35, aimMate: 0.35, ang: 0.4, shootD: 24, tap: [0.06, 0.3], zone: 0.25, relay: 0.4, want: 0.3, think: 0.3, press: 0.35, draw: 0.9, save: 0.35, redraw: 3 },
  better: { lat: 0.28, aimMate: 0.65, ang: 0.28, shootD: 20, tap: [0.1, 0.45], zone: 0.5, relay: 0.7, want: 0.45, think: 0.25, press: 0.7, draw: 0.55, save: 0.55, redraw: 5 },
  // よく遊び込んだ人
  pro: { lat: 0.2, aimMate: 0.9, ang: 0.14, shootD: 17, tap: [0.2, 0.45], zone: 0.75, relay: 0.9, want: 0.6, think: 0.17, press: 0.9, draw: 0.3, save: 0.85, redraw: 8 },
};

export class Thumb {
  constructor(m, o) { this.m = m; this.o = o; this.r = m.rng; this.seen = []; this.wait = 0; this.hold = null; this.pr = false; }
  point(a) { this.m.setStick(Math.sin(a), Math.cos(a)); }
  tap(a, t) { this.m.press(a); this.hold = { a, t: this.m.time + t }; }
  step(dt) {
    const m = this.m, o = this.o, r = this.r, s = m.dir(0), S = m.special;
    this.wait -= dt;
    this.seen.push([m.owner, m.players.map((p) => [p.x, p.z])]); if (this.seen.length > 40) this.seen.shift();
    if (this.hold) { if (m.time >= this.hold.t) { m.releaseBtn(this.hold.a); this.hold = null; } return; }
    if (S) {
      if (this.pr) { m.releaseBtn('press'); this.pr = false; }
      if (S.stage === 'aim' && S.mode === 'draw' && S.rt > 1.1) {
        const aim = () => ({ x: r.pick([-1, 1]) * r.range(0.8, 2.6) + r.gauss() * o.draw * 0.6, y: Math.max(0.2, r.range(0.5, 1.9) + r.gauss() * o.draw * 0.4), bend: r.gauss() * 1.1 }); let a = aim();
        // 味方を通すかを決め、赤い線や「キーパーがいる側」の表示を見たら引き直す
        const n = S.mates?.length || 0, line = () => { if (!S.relay) return aim(); const via = n && r.chance(o.relay) ? [{ i: r.int(0, n - 1), bend: r.gauss() * 1.2 }] : []; if (via.length && n > 1 && r.chance(0.3)) via.push({ i: 1 - via[0].i, bend: r.gauss() * 1.2 }); return { via, end: aim() }; };
        // 指を離す前に表示を見比べられるので、試した中でいちばん良い線で蹴る
        const val = (L) => { if (!S.relay) return m.wallOn(L) ? 0 : 1; const p = planRelay(m, L); return p.wall ? 0 : p.odds; };
        let L = line(), v = val(L); for (let i = 0; i < o.redraw && v < (S.relay ? o.want : 1); i++) { const q = line(), w = val(q); if (w > v) { L = q; v = w; } }
        this.last = L; m.fire(L);
      }
      return;
    }
    if (this.wait > 0) return;
    this.wait = o.think * r.range(0.7, 1.4);
    const p = m.ctrl, was = this.seen[Math.max(0, this.seen.length - 1 - Math.round(o.lat * 60))], up = s > 0 ? 0 : Math.PI;
    if (m.phase === 'set' && m.set?.ready && m.isUser(m.set.taker)) { this.point(up); this.tap('pass', 0.1); return; }
    if (!p || m.phase !== 'play') return;
    if (m.owner !== p) {
      this.point(Math.atan2(m.ball.x - p.x, m.ball.z - s * 0.5 - p.z) + r.gauss() * 0.3);
      if (m.owner?.team === 1 && !this.pr && r.chance(o.press)) { m.press('press'); this.pr = true; }
      return;
    }
    if (this.pr) { m.releaseBtn('press'); this.pr = false; }
    if (was[0] !== p) return; // まだ気づいていない
    if (p.gk) { this.point(up + r.gauss() * 0.5); this.tap('pass', 0.1); return; }
    if (m.canZone() && r.chance(o.zone)) { this.tap('zone', 0.05); return; }
    let near = 9, nx = 0;
    for (const q of m.players) if (q.team && !q.gk) { const k = was[1][q.id], d = hyp(k[0] - p.x, k[1] - p.z); if (d < near && (k[1] - p.z) * s > -1) { near = d; nx = k[0] - p.x; } }
    const D = hyp(p.x, s * F.HL - p.z), goal = Math.atan2(-p.x * (D < 26 ? 0.9 : 0.35), s * F.HL - p.z);
    if (D < o.shootD && r.chance(0.35 + (o.shootD - D) * 0.04)) { this.point(goal + r.gauss() * 0.22); this.tap('shoot', r.range(...o.tap)); return; }
    if ((near < 4 && r.chance(0.6)) || r.chance(0.12)) {
      let a = goal + r.gauss() * 0.35;
      if (r.chance(o.aimMate)) { const q = m.mates(p).filter((q) => !q.gk && hyp(q.x - p.x, q.z - p.z) < 20).map((q) => ({ q, v: (q.z - p.z) * s * 0.08 + r.range(0, 1) })).sort((a, b) => b.v - a.v)[0]?.q; if (q) a = Math.atan2(q.x - p.x, q.z - p.z) + r.gauss() * o.ang; }
      this.point(a); this.tap(r.chance(0.15) ? 'through' : 'pass', r.range(0.06, 0.2)); return;
    }
    this.point(goal + (near < 3.5 ? Math.sign(nx || 1) * Math.sign(s) * 0.6 : 0) + r.gauss() * 0.2);
  }
}

// n試合遊ばせて、1試合あたりの成績を返す
// o.me / o.op: 持ち味を差し替える（jpn 対 usa のまま比べられるように）
export function playThumb(level, hand, n, seed = 4000, o = {}) {
  const X = { win: 0, draw: 0, lose: 0, gf: 0, ga: 0, shots: 0, against: 0, zones: 0, zg: 0, way: 0, beats: 0, pass: 0, passOk: 0 };
  for (let i = 0; i < n; i++) {
    const m = new Match({ teams: [{ ...mk('jpn'), style: o.me || 'all' }, { ...mk('usa'), style: o.op || 'all' }], user: 0, level, seed: seed + i * 11, halfSec: 90, kickTeam: i % 2 }); m.recording = false;
    const b = new Thumb(m, HANDS[hand]), hb = new Bot(m, { save: HANDS[hand].save }); m.start();
    let from = null, at = 0;
    for (let g = 0; g < 60 * 900; g++) {
      if (m.special?.mode === 'save') hb.hand(m.special, 1 / 60); else b.step(1 / 60);
      m.advance(1 / 60);
      for (const e of m.events.splice(0)) {
        if (e.type === 'zone' && !e.team) X.zones++; if (e.type === 'goal' && e.zone && !e.team) { X.zg++; if (e.way) X.way++; } if (e.type === 'beat' && !e.p.team) X.beats++;
        if (e.type === 'kick' && e.p.team === 0 && e.p === m.passFrom) { if (from) X.pass++; from = e.p; at = m.time; }
      }
      if (from) { const w = m.owner; if (w && w !== from) { X.pass++; if (w.team === 0) X.passOk++; from = null; } else if (m.phase === 'out') { X.pass++; from = null; } else if (m.phase !== 'play' || m.time - at > 4) from = null; }
      if (m.phase === 'goal' && m.pt > 1) m.afterGoal();
      if (m.phase === 'break') { if (m.half === 1) m.nextHalf(); else break; }
    }
    const [a, c] = m.score; X[a > c ? 'win' : a < c ? 'lose' : 'draw']++; X.gf += a; X.ga += c; X.shots += m.stats[0].shots; X.against += m.stats[1].shots;
  }
  for (const k of ['gf', 'ga', 'shots', 'against', 'zones', 'zg', 'way', 'beats']) X[k] = +(X[k] / n).toFixed(2);
  X.rate = Math.round((100 * X.passOk) / X.pass);
  return X;
}
if (process.argv[1]?.endsWith('thumb.mjs')) { const [, , lv = 1, hand = 'casual', n = 12, me, op] = process.argv, r = playThumb(+lv, hand, +n, 4000, { me, op }); console.log(`難易度${lv} ${hand} ${me || ''}${op ? '対' + op : ''}`.padEnd(24), `${r.win}勝${r.draw}分${r.lose}敗 得${r.gf} 失${r.ga} 打${r.shots} 相打${r.against} 一蹴${r.zones}(決${r.zg} うち味方経由${r.way}) かわす${r.beats} パス${r.rate}%`); }
