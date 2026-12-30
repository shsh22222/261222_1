// 戦術の測定。親指の操作役(thumb.mjs)に攻め方の癖を付けて遊ばせ、勝敗と、試合の形(守りの高さ、幅、奪う場所、点の入り方)を出す
// node tests/tac-sim.mjs 難易度 腕前 試合数 key=値,値 …   key: way(mid|right|left|far|zone|chip|beat|plain) op(相手の持ち味) of(相手の陣形) me mf(自分) mn(自分の攻め方 -1..1) adapt(0で適応なし)
import { Match, F } from '../src/sim/match.js';
import { mk } from './balance.mjs';
import { Bot } from './bot.mjs';
import { HANDS, Thumb } from './thumb.mjs';
import { hyp } from '../src/core/math.js';
import { shotValue } from '../src/sim/ai.js';
export const WAYS = { mid: {}, right: { side: 1 }, left: { side: -1 }, far: { far: 1 }, zone: { zone: 1 }, chip: { chip: 1 }, beat: { beat: 1 }, plain: { plain: 1 }, back: { back: 1 } };
// 癖つきの親指。同じ腕前のまま、持って運ぶ向きと、打ち方だけを変える
export class Fan extends Thumb {
  constructor(m, o, w) { super(m, w.zone ? { ...o, zone: 1 } : w.plain ? { ...o, zone: 0.03 } : w.far ? { ...o, shootD: 28 } : o); this.w = w; }
  tap(a, t) { super.tap(this.w.back && a === 'pass' && this.m.phase === 'play' && this.m.ctrl?.z * this.m.dir(0) > -8 ? 'through' : a, t); }
  step(dt) {
    const m = this.m, w = this.w, p = m.ctrl, s = m.dir(0), r = this.r;
    if (this.hold?.fl) { if (m.time >= this.hold.t) { m.releaseBtn(this.hold.a, this.hold.fl); this.hold = null; } return; }
    if (!m.special && !this.hold && this.wait <= dt && p && m.owner === p && !p.gk && m.phase === 'play') {
      const D = hyp(p.x, s * F.HL - p.z), z = p.z * s;
      // 端へ運び、深い所まで行ってから中へ入って打つ
      if (w.side && z > -12 && z < 19 && p.x * -s * w.side < 11 && r.chance(0.75)) { this.wait = this.o.think * r.range(0.7, 1.4); const near = m.nearestOpp(p.x, p.z, 0, true); if (!(near.d < 2.6 && r.chance(0.5))) { this.point(Math.atan2(w.side * -s * 9, s * 7)); return; } }
      if (w.chip && D < 15 && r.chance(0.6)) { this.wait = this.o.think; this.point(Math.atan2(-p.x, s * F.HL - p.z)); m.press('shoot'); this.hold = { a: 'shoot', t: m.time + 0.18, fl: { x: 0, y: -1 } }; return; }
      if (w.beat && z > -10) { const n = m.nearestOpp(p.x, p.z, 0, true); if (n.d < 2 && p.feint < -0.6 && r.chance(0.7)) { this.wait = this.o.think; this.point(Math.atan2(-p.x + Math.sign(p.x - n.p.x) * 6, s * 8)); this.tap('feint', 0.03); return; } }
    }
    super.step(dt);
  }
}

export function playFan(level, hand, n, c = {}, seed = 7000) {
  const X = { w: 0, d: 0, l: 0, gf: 0, ga: 0, xg: 0, xa: 0, sh: 0, sa: 0, st: [{}, {}], tn: 0 }, S = [0, 1].map(() => ({ line: 0, block: 0, wide: 0, n: 0, win: 0, wn: 0, pass: 0, poss: 0, side: 0, own: 0, far: 0, head: 0, fast: 0, up: 0, un: 0 }));
  for (let i = 0; i < n; i++) {
    const tm = (id, st, f) => { const t = mk(id); return { ...t, style: st || 'all', form: f || t.form }; };
    const m = new Match({ teams: [tm('jpn', c.me, c.mf), tm(c.id || 'usa', c.op, c.of)], user: 0, level, seed: seed + i * 13, halfSec: 90, kickTeam: i % 2, ...(c.adapt === '0' ? { noAdapt: true } : {}) }); m.recording = false; m.mental[0] = +(c.mn || 0); if (c.force) m.tm[1].st = { list: [], kind: c.force, w: 0.9 };
    const H = HANDS[hand], w = c.way || 'mid', b = new Fan(m, H, WAYS[w === 'mix' ? ['mid', 'right', 'left', 'far', 'zone', 'chip', 'beat'][i % 7] : w]), hb = new Bot(m, { save: H.save }); m.start();
    let ot = -1, at = -99;
    for (let g = 0; g < 60 * 900; g++) {
      if (m.special?.mode === 'save') hb.hand(m.special, 1 / 60); else b.step(1 / 60);
      m.advance(1 / 60);
      if (g % 30 === 0) { X.tn++; for (const t of [0, 1]) { const q = m.tm[t].st; if (q?.w > 0.3) X.st[t][q.kind] = (X.st[t][q.kind] || 0) + 1; } }
      const o = m.owner; if (o && o.team !== ot) { ot = o.team; at = m.time; S[ot].poss++; }
      if (o && m.phase === 'play' && g % 6 === 0) {
        const D = S[1 - o.team], A = S[o.team], sd = m.dir(1 - o.team), L = m.players.filter((p) => p.team !== o.team && !p.gk && !p.out).map((p) => p.z * sd + F.HL).sort((a, b) => a - b), a = m.players.filter((p) => p.team === o.team && !p.gk && !p.out);
        A.own++; if (Math.abs(o.x) > 9) A.side++;
        if (o.z * -sd < -6) { D.hi = (D.hi || 0) + L.reduce((x, y) => x + y, 0) / L.length; D.hn = (D.hn || 0) + 1; }
        if (o.z * -sd > 0) { D.line += L[0]; D.block += L.reduce((x, y) => x + y, 0) / L.length; D.n++; A.up += a.filter((p) => (p.z - o.z) * -sd > 0).length; A.un++; A.wide += Math.max(...a.map((p) => p.x)) - Math.min(...a.map((p) => p.x)); }
      }
      for (const e of m.events.splice(0)) {
        const t = e.p?.team;
        if (e.type === 'shot') { X[t ? 'xa' : 'xg'] += shotValue(m, e.p); X[t ? 'sa' : 'sh']++; if (e.D > 17) S[t].far++; if (e.air) S[t].head++; if (m.time - at < 8 && m.atk[t].steal > m.time - 9) S[t].fast++; }
        if (e.type === 'steal' || e.type === 'intercept' || e.type === 'tackle') { S[t].win += e.p.z * m.dir(t) + F.HL; S[t].wn++; }
        if (e.type === 'passok') S[t].pass++;
      }
      if (m.phase === 'goal' && m.pt > 1) m.afterGoal();
      if (m.phase === 'break') { if (m.half === 1) m.nextHalf(); else break; }
    }
    const [a, d] = m.score; X[a > d ? 'w' : a < d ? 'l' : 'd']++; X.gf += a; X.ga += d;
  }
  for (const k of ['gf', 'ga', 'xg', 'xa', 'sh', 'sa']) X[k] /= n; X.pts = (X.w * 3 + X.d) / n;
  X.s = S.map((q, t) => ({ 前守: q.hi / q.hn, 最終線: q.line / q.n, 全体: q.block / q.n, 奪う高さ: q.win / q.wn, 持率: (100 * q.own) / (S[0].own + S[1].own), 端: (100 * q.side) / q.own, 幅: q.wide / q.un, 前の人数: q.up / q.un, 続くパス: q.pass / q.poss, 遠射: (100 * q.far) / (n * (t ? X.sa : X.sh)), 空中: (100 * q.head) / (n * (t ? X.sa : X.sh)), 速攻: (100 * q.fast) / (n * (t ? X.sa : X.sh)) }));
  return X;
}
if (process.argv[1]?.endsWith('tac-sim.mjs')) {
  const [, , lv = 2, hand = 'better', n = 20, ...kv] = process.argv; let L = [{}];
  for (const x of kv) { const [k, v] = x.split('='); L = L.flatMap((c) => v.split(',').map((y) => ({ ...c, [k]: y }))); }
  for (const c of L) { const r = playFan(+lv, hand, +n, c), f = (s) => Object.entries(s).map(([k, v]) => k + v.toFixed(k === '前の人数' || k === '続くパス' ? 1 : 0)).join(' '); console.log(`強さ${lv} ${JSON.stringify(c).replace(/["{}]/g, '')}`.padEnd(30), `${r.w}-${r.d}-${r.l} 点${r.pts.toFixed(2)} 得失${r.gf.toFixed(2)}/${r.ga.toFixed(2)} 好機${r.xg.toFixed(2)}/${r.xa.toFixed(2)} 打${r.sh.toFixed(1)}/${r.sa.toFixed(1)} 相手の備え ${Object.entries(r.st[1]).map(([k, v]) => k + Math.round((100 * v) / r.tn)).join(' ')}\n   自 ${f(r.s[0])}\n   敵 ${f(r.s[1])}`); }
}
