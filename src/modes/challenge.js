// 名場面チャレンジ: 短い状況からの一発勝負。星3つを目指す。
import { F } from '../sim/match.js'; import { TEAM } from '../sim/ball.js';

const near = (m, t, x, z, i = 5) => { const p = m.players[t * TEAM + i]; p.x = x; p.z = z; p.vx = p.vz = 0; m.ball.reset(x, z); m.owner = p; m.last = p; m.phase = 'play'; m.pt = 0; p.prot = 0.8; if (m.isUser(p)) m.setCtrl(p); m.cut(); return p; };
const put = (m, t, i, x, z) => { const p = m.players[t * TEAM + i]; p.x = x; p.z = z; p.vx = p.vz = 0; };
const restart = (type, x, z) => (m) => { m.toOut(type, 0, x, z, 0.05); };

// goal: 達成条件  s2,s3: 追加の星  sec: 制限時間（実時間に近い秒）
export const CHALLENGES = [
  { id: 'c01', name: '最初の一蹴り', t: ['jpn', 'usa'], lv: 0, sec: 40, venue: 'day', desc: 'ゴールを1点決める', goal: { n: 1 }, s2: { t: 25 }, s3: { t: 14 }, setup: (m) => near(m, 0, 0, -8) },
  { id: 'c02', name: '線を描け', t: ['jpn', 'kor'], lv: 0, sec: 35, venue: 'sunset', desc: '必殺シュート「一蹴」で決める', goal: { n: 1, how: 'zone' }, s2: { t: 22 }, s3: { corner: 1 }, gauge: 1, setup: (m) => near(m, 0, 3, -14) },
  { id: 'c03', name: '壁を越えて', t: ['ita', 'cro'], lv: 1, sec: 30, venue: 'day', desc: 'フリーキックを直接決める', goal: { n: 1, how: 'fk' }, s2: { corner: 1 }, s3: { top: 1.7 }, setup: restart('fk', -5, -13), one: true },
  { id: 'c04', name: '背番号10の仕事', t: ['bra', 'mex'], lv: 1, sec: 60, venue: 'day', desc: 'パスを3本つないでから決める', goal: { n: 1, pass: 3 }, s2: { t: 40 }, s3: { t: 28 }, setup: (m) => near(m, 0, 8, 2, 3) },
  { id: 'c05', name: '12ヤードの勇気', t: ['eng', 'ger'], lv: 1, sec: 25, venue: 'night', desc: 'PKを決める', goal: { n: 1, how: 'pk' }, s2: { corner: 1 }, s3: { top: 1.8 }, setup: (m) => m.penalty(0), one: true },
  { id: 'c06', name: '守護神', t: ['cro', 'arg'], lv: 1, sec: 25, venue: 'night', desc: '相手のPKを止める', goal: { save: 1 }, s2: { near: 0.6 }, s3: { near: 0.35 }, setup: (m) => m.penalty(1), one: true },
  { id: 'c07', name: '空中戦', t: ['ger', 'eng'], lv: 1, sec: 60, venue: 'rain', desc: 'ヘディングで決める', goal: { n: 1, how: 'head' }, s2: { t: 40 }, s3: { t: 18 }, setup: restart('corner', F.HW - 0.3, -F.HL + 0.3), again: 'corner' },
  { id: 'c08', name: '残り30秒', t: ['jpn', 'esp'], lv: 1, sec: 30, venue: 'night', score: [0, 1], desc: '0-1から同点に追いつく', goal: { n: 1 }, s2: { t: 22 }, s3: { t: 14 }, gauge: 0.6, setup: (m) => near(m, 0, -6, -4, 4) },
  { id: 'c09', name: '逃げ切れ', t: ['mar', 'por'], lv: 2, sec: 35, venue: 'sunset', score: [1, 0], desc: '35秒間、失点しない', goal: { hold: 1 }, s2: { steal: 2 }, s3: { extra: 1 }, setup: (m) => near(m, 1, 0, 2) },
  { id: 'c10', name: '電光石火', t: ['fra', 'bel'], lv: 1, sec: 15, venue: 'day', desc: '15秒以内に決める', goal: { n: 1 }, s2: { t: 10 }, s3: { t: 6 }, gauge: 0.7, setup: (m) => { near(m, 0, 6, -14, 6); } },
  { id: 'c11', name: '雪の日の一撃', t: ['cro', 'ned'], lv: 1, sec: 50, venue: 'snow', desc: '20m以上離れた所から決める', goal: { n: 1, dist: 20 }, s2: { t: 30 }, s3: { dist: 25 }, gauge: 1, setup: (m) => near(m, 0, 4, 2) },
  { id: 'c12', name: 'ひとり少なくても', t: ['kor', 'ita'], lv: 1, sec: 75, venue: 'rain', missing: [[4], []], desc: '7人で1点を奪う', goal: { n: 1 }, s2: { clean: 1 }, s3: { t: 35 }, gauge: 0.5, setup: (m) => near(m, 0, 0, 0, 3) },
  { id: 'c13', name: '曲げて落とす', t: ['por', 'fra'], lv: 1, sec: 30, venue: 'sunset', desc: '曲げた「一蹴」で決める', goal: { n: 1, how: 'zone', bend: 1 }, s2: { bend: 1.8 }, s3: { corner: 1 }, gauge: 1, setup: (m) => near(m, 0, -9, -19) },
  { id: 'c14', name: '連続セーブ', t: ['jpn', 'bra'], lv: 1, sec: 60, venue: 'night', desc: 'PKを2本止める（3本中）', goal: { save: 2, of: 3 }, s2: { near: 0.6 }, s3: { save: 3 }, setup: (m) => m.penalty(1), pks: 3 },
  { id: 'c15', name: '二点差をひっくり返せ', t: ['ned', 'ger'], lv: 1, sec: 180, venue: 'day', score: [0, 2], desc: '0-2から3点取って逆転', goal: { n: 3 }, s2: { clean: 1 }, s3: { t: 125 }, gauge: 1 },
  { id: 'c16', name: '抜け、抜け、抜け', t: ['arg', 'eng'], lv: 1, sec: 60, venue: 'day', desc: 'フェイントで2人かわして決める', goal: { n: 1, beat: 2 }, s2: { beat: 3 }, s3: { t: 35 }, setup: (m) => near(m, 0, 13, 5, 6) },
  { id: 'c17', name: 'ダイレクト', t: ['esp', 'ita'], lv: 0, sec: 60, venue: 'sunset', desc: 'トラップせずダイレクトで決める', goal: { n: 1, how: 'direct' }, s2: { t: 32 }, s3: { t: 16 }, setup: (m) => { near(m, 0, -14, -20, 3); put(m, 0, 5, 1, -22); put(m, 0, 6, 6, -18); } },
  { id: 'c18', name: '小さな町の大番狂わせ', t: ['iso', 'hao'], lv: 1, sec: 120, venue: 'sunset', desc: '日本一のクラブに勝つ', goal: { win: 1 }, s2: { clean: 1 }, s3: { diff: 2 } },
  { id: 'c19', name: '全員守備', t: ['kor', 'bra'], lv: 3, sec: 60, venue: 'rain', score: [1, 0], missing: [[5], []], desc: '7人で60秒、守り切る', goal: { hold: 1 }, s2: { steal: 3 }, s3: { extra: 1 }, setup: (m) => near(m, 1, 0, 0) },
  { id: 'c20', name: 'ハットトリック', t: ['bra', 'usa'], lv: 0, sec: 180, venue: 'day', desc: '同じ選手で3点取る', goal: { hat: 3 }, s2: { t: 130 }, s3: { clean: 1 }, gauge: 1 },
  { id: 'c21', name: 'PK戦の鬼', t: ['ger', 'arg'], lv: 2, sec: 0, venue: 'night', desc: 'PK戦に勝つ', goal: { so: 1 }, s2: { sodiff: 2 }, s3: { perfect: 1 }, setup: (m) => m.startShootout(), so: true },
  { id: 'c22', name: '終了間際の一振り', t: ['mex', 'fra'], lv: 2, sec: 12, venue: 'night', score: [1, 1], desc: '残り12秒で決勝点を奪う', goal: { n: 1 }, s2: { t: 9 }, s3: { corner: 1 }, gauge: 1, setup: (m) => near(m, 0, 2, 0) },
  { id: 'c23', name: '伝説への扉', t: ['jpn', 'bra'], lv: 3, sec: 150, venue: 'night', desc: '超一流の王者に勝つ', goal: { win: 1 }, s2: { diff: 2 }, s3: { clean: 1 } },
  { id: 'c24', name: '一蹴入魂', t: ['jpn', 'arg'], lv: 4, sec: 150, venue: 'sunset', desc: '伝説級の相手に「一蹴」で決めて勝つ', goal: { win: 1, zone: 1 }, s2: { diff: 2 }, s3: { clean: 1 } },
];
export const unlockedCount = (stars) => { const s = Object.values(stars).reduce((a, b) => a + b, 0); return Math.min(CHALLENGES.length, 6 + Math.floor(s / 2) * 1); };
export function starText(s) {
  const k = Object.keys(s)[0], v = s[k];
  return { t: `${v}秒以内に決める`, dist: `${v}m以上の距離から`, corner: 'ポスト際の隅に決める', top: 'ゴール上段に決める', near: v < 0.5 ? 'ど真ん中でつかむ' : '余裕をもって止める', steal: `ボールを${v}回奪う`, extra: '追加点を取る', clean: '失点しない', bend: `${v}m以上曲げる`, save: `${v}本すべて止める`, beat: `${v}人かわす`, diff: `${v}点差をつける`, sodiff: '2点差をつける', perfect: '全員が決める' }[k];
}
// 試合のできごとを見て達成を判定する
export class ChallengeJudge {
  constructor(c) { this.c = c; this.k = { n: 0, pass: 0, beat: 0, steal: 0, save: 0, near: 9, against: 0, zone: 0, pk: 0, by: {}, best: {} }; this.done = null; this.t = 0; }
  event(e, m) {
    const k = this.k, g = this.c.goal; if (this.done !== null) return;
    if (e.type === 'passok' && e.p.team === 0) k.pass++;
    if ((e.type === 'steal' || e.type === 'intercept' || e.type === 'tackle') && e.p.team === 0) k.steal++;
    if ((e.type === 'steal' || e.type === 'intercept' || e.type === 'tackle') && e.p.team === 1) { k.pass = 0; k.beat = 0; }
    if (e.type === 'beat' && e.p.team === 0) k.beat++;
    if (e.type === 'direct') this.dir = { p: e.p, t: m.time };
    if (e.type === 'launch') this.bend = Math.abs(e.bend);
    if (e.type === 'savetry') k.near = Math.min(k.near, e.d / e.r);
    if (e.type === 'save' && e.p.team === 0) { k.save++; if (g.save) this.pkOver = true; }
    if (e.type === 'post' && g.save) this.pkOver = true;
    if (e.type === 'miss' && (g.save || this.c.one)) this.pkOver = true;
    if ((e.type === 'save' && e.p.team === 1 || e.type === 'block') && this.c.one) this.pkOver = true;
    if (e.type === 'goal') {
      if (e.team === 1) { k.against++; k.pass = 0; if (g.save) { this.pkOver = false; this.pkEnd(m); } if (g.hold && m.score[1] >= m.score[0]) this.finish(false); return; }
      if (e.zone) k.zone++;
      const direct = this.dir && this.dir.p === e.p && m.time - this.dir.t < 2.4;
      const ok = !e.own && (!g.how || (g.how === 'direct' ? direct : e.kind === g.how)) && (!g.pass || k.pass >= g.pass) && (!g.dist || e.D >= g.dist) && (!g.beat || k.beat >= g.beat) && (!g.bend || (e.zone && this.bend >= g.bend));
      if (ok) { k.n++; const id = e.p.id; k.by[id] = (k.by[id] || 0) + 1; k.best = { D: e.D, x: Math.abs(e.x), y: e.y, t: this.t, bend: this.bend || 0, beat: k.beat }; } else this.note = '条件を満たしていません'; k.pass = 0; k.beat = 0;
      if (g.n && k.n >= g.n && (!this.c.score || m.score[0] >= m.score[1])) this.finish(true, m);
      if (g.hat && Math.max(0, ...Object.values(k.by)) >= g.hat) this.finish(true, m);
    }
  }
  tick(dt, m) {
    if (this.done !== null) return;
    if (m.phase === 'play' || (m.phase === 'special' && m.special?.stage === 'fly')) this.t += dt * m.ts;
    const g = this.c.goal;
    // コーナーの場面は、相手に渡ったらもう一度けり直す
    if (this.c.again) { this.lost = m.phase === 'play' && m.owner && m.owner.team === 1 ? (this.lost || 0) + dt : 0; if (this.lost > 0.5 || (m.phase === 'play' && m.pt > 6.5) || (m.phase === 'set' && m.set && m.set.type !== this.c.again)) { this.lost = 0; m.set = null; this.c.setup(m); m.ev('retry'); return; } }
    if (this.pkOver && (m.phase === 'play' || m.phase === 'goal' || m.phase === 'out') && m.pt > 0.7) {
      this.pkOver = false; if (g.save) { if (this.pkEnd(m)) { m.goalInfo = null; m.penalty(1); m.ev('retry'); } } else { this.k.pk++; this.finish(false, m); }
    }
  }
  // PKを1本数える。続きがあれば true
  pkEnd(m) { const k = this.k, n = this.c.goal.save, of = this.c.pks || 1; k.pk++; if (k.pk >= of || k.save >= of || k.save + of - k.pk < n) { this.finish(k.save >= n, m); return false; } return true; }
  timeUp(m) { if (this.done !== null) return; const g = this.c.goal, d = m.score[0] - m.score[1]; this.finish(g.hold ? d > 0 : g.win ? d > 0 && (!g.zone || this.k.zone > 0) : false, m); }
  finish(ok, m) {
    this.done = ok; this.stars = 0; if (!ok) return; const k = this.k, b = k.best, d = m ? m.score[0] - m.score[1] : 0;
    const test = (s) => { const q = Object.keys(s)[0], v = s[q]; return { t: () => b.t <= v, dist: () => b.D >= v, corner: () => b.x > F.GW - 1, top: () => b.y >= v, near: () => k.near <= v, steal: () => k.steal >= v, extra: () => d >= 2, clean: () => k.against === 0, bend: () => b.bend >= v, save: () => k.save >= v, beat: () => b.beat >= v, diff: () => d >= v, sodiff: () => this.so && Math.abs(this.so[0] - this.so[1]) >= 2, perfect: () => this.so && this.soMiss === 0 }[q](); };
    this.got = [true, test(this.c.s2), test(this.c.s3)]; this.stars = this.got.filter(Boolean).length;
  }
}
