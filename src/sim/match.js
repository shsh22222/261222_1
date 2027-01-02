// 試合エンジン。描画・音・UIには一切触れず、events にできごとを積むだけ。
// 座標: x=横, z=縦, y=高さ。チーム0は -z 方向（画面の上）へ攻める。
import { RNG, clamp, clamp01, lerp, hyp, invLerp, turnTo, wrapAngle, segDist, damp } from '../core/math.js';
import { Ball, F, TEAM, BR, G, groundSpeed, groundTime, loftVel, flightTime } from './ball.js';
import { FORMATIONS, overall } from '../data/teams.js';
import { thinkTeam, carrierAI, interceptOf, baseSpot } from './ai.js';
import { keeperAI, keeperReact, keeperContact, keeperOut } from './keeper.js';
import { styleFx } from './style.js';
import { condUp } from '../data/traits.js';
import { playerFx } from '../data/shape.js';
import { matchSt } from '../data/stat.js';
import { duoMap } from '../data/duo.js';
import { aptUp, curlFit, footOf, playFx } from '../data/roles.js';
import { fireRelay, relaySim, joinRelay } from './relay.js';
import { watchShot, saveReal, saveSim, finishSave } from './save.js';
import { atkInfo, finishOf, freshAtk } from './finish.js';
import { note } from './log.js';
import { studySee } from './study.js';
import { SHOW, SKILL, ballAt, bestKind, flair, kindOf } from './skill.js';
import { bait, carry, feintOdds, goUp, hides, sway, touchLen } from './dribble.js';
import { SPOTS, cornerAimed, cornerGap, crash, freshTell, whyNot } from './duel.js';

export { F, BR };
export const DT = 1 / 60;

// 難しさ: 相手AIの判断・速さ・正確さ
// jam=プレスを押して寄せたときに相手がどれだけ慌てるか speed=足 think=判断の間隔 err=ぶれ press=寄せ react=キーパーの反応の遅れ steal=奪う力 gauge=一蹴のたまり方 keeper=相手GKの補正 mine=自分のGKの補正
// lag=こちらのパスに反応するまでの秒 cut=通り道で足に当てる確率 reach=足の届く幅(m) calm=受けた直後に奪われない秒 grip=体を寄せてから奪いにかかるまでの秒
export const LEVELS = [
  { name: '入門', jam: 0.9, aid: 1, speed: 0.88, think: 0.32, err: 1.2, press: 0.26, react: 0.18, steal: 0.4, gauge: 0.6, keeper: -27, mine: 10, lag: 0.55, cut: 0.62, reach: 0.56, calm: 0.1, grip: 0.7, bold: 0.9, own: { lag: 0.26, cut: 0.78, reach: 0.76, press: 0.5, steal: 0.6 } },
  { name: 'ふつう', jam: 0.75, aid: 0.8, speed: 0.96, think: 0.23, err: 0.98, press: 0.44, react: 0.13, steal: 0.5, gauge: 1.1, keeper: -18, mine: 10, lag: 0.42, cut: 0.745, reach: 0.62, calm: 0.14, grip: 0.55, bold: 0.95, own: { lag: 0.34, cut: 0.65, reach: 0.68, press: 0.45, steal: 0.58 } },
  { name: '手ごわい', jam: 0.75, aid: 0.7, speed: 1.0, think: 0.2, err: 0.9, press: 0.72, react: 0.08, steal: 0.8, gauge: 1.1, keeper: -11, mine: 4, lag: 0.36, cut: 0.75, reach: 0.635, calm: 0.18, grip: 0.5, bold: 0.5, own: { lag: 0.32, cut: 0.7, reach: 0.7, press: 0.55, steal: 0.68 } },
  { name: '超一流', jam: 0.65, aid: 0.6, speed: 1.03, think: 0.17, err: 0.88, press: 0.92, react: 0.04, steal: 1.0, gauge: 1.02, keeper: -2, mine: 8, lag: 0.32, cut: 0.765, reach: 0.65, calm: 0.22, grip: 0.42, bold: 0.32, own: { lag: 0.29, cut: 0.74, reach: 0.73, press: 0.75, steal: 0.85 } },
  { name: '伝説', jam: 0.55, aid: 0.55, speed: 1.06, think: 0.13, err: 0.78, press: 1.1, react: 0.01, steal: 1.15, gauge: 1.1, keeper: 6, mine: 8, lag: 0.29, cut: 0.79, reach: 0.67, calm: 0.26, grip: 0.34, bold: 0.15, own: { lag: 0.3, cut: 0.72, reach: 0.72, press: 0.9, steal: 1 } },
  { name: '怪物', jam: 0.45, aid: 0.5, speed: 1.1, think: 0.1, err: 0.68, press: 1.25, react: 0, steal: 1.32, gauge: 1.2, keeper: 9, mine: 8, lag: 0.27, cut: 0.8, reach: 0.69, calm: 0.32, grip: 0.29, bold: 0.1, own: { lag: 0.3, cut: 0.72, reach: 0.72, press: 0.9, steal: 1 } },
  { name: '神', jam: 0.35, aid: 0.45, speed: 1.16, think: 0.07, err: 0.55, press: 1.45, react: 0, steal: 1.55, gauge: 1.4, keeper: 18, mine: 8, lag: 0.25, cut: 0.82, reach: 0.71, calm: 0.4, grip: 0.24, bold: 0.1, own: { lag: 0.3, cut: 0.72, reach: 0.72, press: 0.9, steal: 1 } },
];
const between = (a, b, k) => { if (!k || !b) return a; const r = { ...a }; for (const n in a) if (typeof a[n] === 'number') r[n] = lerp(a[n], b[n], k); return r; };
const EVEN = { lag: 0.36, cut: 0.62, reach: 0.68, calm: 0.42, grip: 0.3, name: '', speed: 1, think: 0.22, err: 1, press: 0.9, react: 0, steal: 1, gauge: 0.8, keeper: 0, mine: 0 };
// 残りをスキップした時の味方。上の難しさほど判断が遅れ、ぶれる。自分で操作したほうが勝てるようにする
const AUTO = [[0, 10], [0, 10], [0, 9], [0.12, 4], [0.35, -1], [0.6, -6], [0.6, -6]]; // [控えめにする度合い, 自分のキーパーの補正]

const BARE = [0.6, 2.4]; // 奪いやすさ。足元に収めているとき、球がさらされているとき
const SNAP_P = 12, SNAP_B = 4;
export const SWEET = 0.66; // 「芯」の真ん中（押した長さ 0〜1）

export class Match {
  // teams: [{name, short, form, players:[8]}, ...]
  constructor(o) {
    this.rng = new RNG(o.seed || (Math.random() * 1e9) | 0);
    this.o = o;
    this.teams = o.teams;
    this.user = o.user ?? 0; // 操作側チーム。-1 で自動対戦
    this.level = o.level ?? 1;
    this.fx = this.teams.map((t, i) => styleFx(t.style, (this.user < 0 ? 1 : i === this.user ? 1 : 0.7) * (t.deep || 1))); // 持ち味。deep は使いこんだぶんの深まり
    this.teams.forEach((t, i) => { for (const k in t.way) this.fx[i][k] = Math.max(t.way[k] < 0 ? 0.25 : 0, this.fx[i][k] + t.way[k]); }); // クラブの色（way.js）
    this.foe = between(LEVELS[this.level], LEVELS[this.level + 1], o.edge || 0); // 相手の強さ。edge は、一段上の強さへどれだけ寄せるか（海外の舞台で使う）
    this.aid = this.user >= 0 ? LEVELS[this.level].aid : 0; // 手助けの強さ。おおざっぱな向きや短い押し方でも、つながり、枠の隅へ飛ぶ
    this.mine = this.user >= 0 ? LEVELS[this.level].mine : 0; // 低難度では味方キーパーが少し上手い
    this.ours = { ...EVEN, grip: 0.18, ...LEVELS[this.level].own, ...(o.ours || {}) }; // 操作していない味方の守備。やさしい難度では任せきりにせず、攻め合いになるようにする
    this.halfSec = o.halfSec ?? 120;
    this.wet = o.weather === 'rain' ? 0.8 : o.weather === 'snow' ? 1.35 : 1;
    this.mental = this.fx.map((f, i) => (i === this.user ? 0 : -f.deep)); // -1 守備的 .. +1 攻撃的
    this.mood = [0, 0]; // 点差と残り時間で変わる相手の構え。+1 追いかける .. -1 守り切る
    this.score = [...(o.score || [0, 0])];
    this.pens = [[], []];
    this.gauge = [...(o.gauge || [0, 0])];
    this.half = o.half || 1;
    this.clock = o.clock ? o.clock * this.halfSec : 0; // この半分の経過秒
    this.time = 0; // シミュレーション内の通し時間
    this.ts = 1;
    this.phase = 'wait';
    this.pt = 0; // phase 経過
    this.events = [];
    this.ball = new Ball();
    this.owner = null;
    this.last = null; this.shotBy = null; this.shotAt = -9; // 最後に触った選手
    this.prevPass = null;
    this.passTo = null;
    this.pred = [];
    this.predTick = 0;
    this.tick = 0;
    this.acc = 0;
    this.stick = { x: 0, z: 0, m: 0, lx: 0, lz: 0, lt: -9 };
    this.held = {};
    this.queue = null; // 先行入力（ダイレクトプレー）
    this.slid = [{ v: 0, at: 0 }, { v: 0, at: 0 }]; // 続けて滑った度合い
    this.ctrl = null;
    this.ctrlT = 0;
    this.combo = [0, 0]; // 続けてつないだ本数
    this.special = null; this.trick = [0, 0]; // trick: 「かわす」を続けて使った度合い
    this.set = null;
    this.stats = [0, 1].map(() => ({ shots: 0, on: 0, pass: 0, passOk: 0, tackle: 0, foul: 0, corner: 0, poss: 0, zone: 0, save: 0 }));
    this.log = []; // 試合の記録（log.js）
    this.tell = [freshTell(), freshTell()]; // 打ち手が見せた手（duel.js）
    this.goals = []; this.worst = [0, 0]; // worst: いちばん負けていたときの点差
    this.atk = [freshAtk(), freshAtk()]; this.shotInfo = null; this.hs = 0; this.hk = 1; // hs: 一瞬だけ時間を遅くする残り秒
    this.added = 0;
    this.tm = [0, 1].map((t) => ({ runT: 0, runner: null, form: FORMATIONS[this.teams[t].form] || FORMATIONS['2-3-2'], form0: this.teams[t].form }));
    this.players = []; const mean = (t) => t.players.slice(0, TEAM).reduce((a, d) => a + overall(d), 0) / TEAM, low = [mean(this.teams[1]) - mean(this.teams[0]) >= 2, mean(this.teams[0]) - mean(this.teams[1]) >= 2]; // low: 相手のほうが格上か
    for (let t = 0; t < 2; t++) {
      this.teams[t].players.slice(0, TEAM).forEach((d, i) => {
        const slot = i === 0 ? ['GK', 0, 0.03, 'GK'] : this.tm[t].form[i - 1], up = condUp(d) + (this.teams[t].apt ? aptUp(d, slot[3]) : 0) + (this.teams[t].plus || 0) + (d.tr?.includes('big') && low[t] ? 3 : 0); // 調子、位置の慣れ、クラブの強化の分
        this.players.push({
          id: this.players.length, team: t, idx: i, d, name: d.name, num: d.num, gk: i === 0, role: slot[0], sr: slot[3], st: matchSt(d, up), k: playerFx(d), sk: bestKind(d), skl: 'step', y0: playFx(d, slot[3]), foot: 1, // k: 特技 / y0: プレースタイル / foot: いま蹴る足(1右 -1左)
          x: 0, z: 0, y: 0, vx: 0, vz: 0, h: 0, dx: 0, dz: 0, spd: 0, sprint: false,
          state: 'run', t: 0, dur: 0, cd: 0, stun: 0, en: 1, enMax: 1, phase: this.rng.next() * 6, lean: 0, v1: 0, v2: 0,
          out: !!(o.missing && o.missing[t] && o.missing[t].includes(i)), yellow: 0, feint: 0, prot: 0, think: this.rng.next() * 0.3, tx: 0, tz: 0, spotT: 0, run: 0, rk: '', cue: 0, tackleCd: 0, headCd: 0,
          s: { g: 0, a: 0, sh: 0, pa: 0, po: 0, tk: 0, sv: 0, r: 6 },
        });
      });
    }
    this.duo = this.teams.map((t) => duoMap(t.players.slice(0, TEAM))); // かみ合う2人（両チームとも）
    this.snapSize = 2 * TEAM * SNAP_P + SNAP_B;
    this.prev = new Float32Array(this.snapSize);
    this.cur = new Float32Array(this.snapSize);
    this.lineup('kick', 0);
    this.snap(this.cur); this.prev.set(this.cur);
    this.hist = []; // リプレイ用
    this.recording = true;
  }

  // ---- 共通ヘルパ ----
  dir(t) { return t === 0 ? -1 : 1; }
  lv(t) { return this.user < 0 ? EVEN : t === this.user ? this.ours : this.foe; }
  mates(p) { return this.players.filter((q) => q.team === p.team && q !== p && !q.out); }
  opps(t) { return this.players.filter((q) => q.team !== t && !q.out); }
  gkOf(t) { return this.players[t * TEAM]; }
  ev(type, o = {}) { this.events.push({ type, ...o }); note(this, type, o); studySee(this, type, o); }
  isUser(p) { return p && p.team === this.user && !this.auto; }
  nearestOpp(x, z, t, skipGk) {
    let best = null, bd = 99;
    for (const q of this.players) if (q.team !== t && !q.out && !(skipGk && q.gk) && q.stun <= 0) { const d = hyp(q.x - x, q.z - z); if (d < bd) { bd = d; best = q; } }
    return { p: best, d: bd };
  }
  // 手ごたえのある瞬間に、少しだけ時間を遅くする。試合の時計も同じだけ遅くなるので、有利不利はない
  jolt(sec, k = 0.2) { if (this.user >= 0) { this.hs = sec; this.hk = k; } }
  get pace() { return this.ts * (this.hs > 0 && !this.special ? this.hk : 1); }
  // 先手必勝と尻上がり
  phaseUp(p) { return (p.k.first && this.late < 0.25) || (p.k.slow && this.late >= 0.5); }
  bondOf(a, b) { const l = this.teams[a.team].bond; return l && a.team === b.team ? l[a.idx < b.idx ? `${a.idx}-${b.idx}` : `${b.idx}-${a.idx}`] || 0 : 0; } // 絆の深さ 0〜3
  // 土壇場: 終盤、勝っていないときに力が増す
  hot(p) { return p.k.clutch && this.late > 0.65 && this.score[p.team] <= this.score[1 - p.team]; }
  vmax(p) { return (5.6 + p.st.top * 0.021) * this.lv(p.team).speed * this.fx[p.team].run * p.k.run * (this.hot(p) ? 1.06 : 1) * (this.phaseUp(p) ? 1.04 : 1) * (this.time < (p.zip || 0) ? 1.1 : 1) * (this.wet > 1 ? 0.95 : 1); }
  addGauge(t, v) {
    if (this.special || this.noGauge) return;
    if (this.user >= 0) v *= t === this.user ? 1 + this.aid * 0.5 : this.foe.gauge; // やさしいほど必殺が早くたまる
    v *= this.fx[t].gauge;
    if (this.score[t] < this.score[1 - t]) v *= 1.25 + (t === this.user ? 0 : Math.max(0, this.mood[t]) * 0.75);
    if (this.late > 0.8 && this.score[t] <= this.score[1 - t]) v *= 1.5; // 終盤、勝っていないチームは一気にたまる
    const was = this.gauge[t];
    this.gauge[t] = clamp01(was + v);
    if (was < 1 && this.gauge[t] >= 1) this.ev('gauge', { team: t });
  }
  // 試合の進み具合 0..1
  get boxLook() { return (this.phase === 'set' && this.set?.type === 'corner') || (this.time < (this.boxT || 0) && !this.owner && this.phase === 'play'); } // 表示用: コーナーの間、ゴール前を映す
  get why() { return this.shotInfo?.t === this.shotAt ? this.shotInfo.why : null; } // 今のシュートが決まりにくかった理由
  get inHands() { return !!this.owner && this.owner.gk && !this.owner.foot; }
  get late() { return this.o.noClock ? 0 : clamp01(((Math.min(this.half, 2) - 1) * this.halfSec + this.clock) / (2 * this.halfSec)); }
  get minute() { const f = clamp(this.clock / this.halfSec, 0, 1); return Math.floor((this.half <= 2 ? (this.half - 1) * 45 + f * 45 : 90 + (this.half - 3) * 15 + f * 15)); }

  // ---- 開始・配置 ----
  start() { this.kickoff(this.o.kickTeam ?? 0); if (this.o.setup) this.o.setup(this); }
  lineup(kind, team) {
    // 全員を基本位置へ
    for (const p of this.players) {
      if (p.out) { p.x = -99; p.z = -99; continue; }
      const s = this.dir(p.team);
      if (p.gk) { p.x = 0; p.z = -s * (F.HL - 1.2); } else {
        const b = this.tm[p.team].form[p.idx - 1];
        p.x = b[1] * F.HW * 0.8;
        p.z = -s * (F.HL - 4 - b[2] * (kind === 'kick' ? 0.62 : 1) * (F.HL * (kind === 'kick' ? 1.3 : 1.6)));
        if (kind === 'kick') p.z = -s * Math.max(1.5 + (1 - b[2]) * 6, -s * p.z);
      }
      p.vx = p.vz = p.y = 0; p.state = 'run'; p.t = 0; p.stun = 0; p.cd = 0; p.h = s > 0 ? 0 : Math.PI; p.feint = 0; p.prot = 0; p.run = 0; p.pend = null;
    }
  }
  kickoff(team) {
    this.lineup('kick', team);
    const fw = this.players.filter((p) => p.team === team && !p.gk && !p.out).sort((a, b) => this.tm[team].form[b.idx - 1][2] - this.tm[team].form[a.idx - 1][2]);
    const a = fw[0], b = fw[1] || fw[0], s = this.dir(team);
    a.x = 0.2; a.z = -s * 0.7;
    b.x = 4.5; b.z = -s * 2.2;
    this.ball.reset(0, 0);
    this.owner = a; this.last = a; this.passTo = null; this.prevPass = null; this.set = null; this.special = null; this.queue = null; this.ts = 1;
    a.prot = 1.6; this.atk = [freshAtk(), freshAtk()];
    this.phase = 'kickoff'; this.pt = 0;
    this.kickTeam = team;
    this.setCtrl(this.user >= 0 ? (team === this.user ? a : this.bestDefender()) : null);
    this.ev('kickoff', { team });
  }
  go() { this.phase = 'play'; this.pt = 0; this.ev('whistle', { k: 'start' }); }

  // ---- メインループ ----
  advance(real) {
    this.acc += Math.min(real, 0.1) * this.pace; if (this.hs > 0) this.hs -= real;
    let n = 0;
    while (this.acc >= DT && n++ < 8) {
      this.acc -= DT;
      this.prev.set(this.cur);
      this.step(DT, real);
      this.snap(this.cur);
      if (this.recording) { const h = this.hist.length >= 420 ? this.hist.shift() : new this.cur.constructor(this.cur.length); h.set(this.cur); this.hist.push(h); }
    }
    if (this.acc > DT) this.acc = 0;
    if (this.special) this.specialReal(real);
    this.alpha = this.acc / DT;
  }
  cut() { this.snap(this.cur); this.prev.set(this.cur); } // 瞬間移動したあと補間しない

  step(dt) {
    this.tick++; this.time += dt; this.pt += dt;
    for (let t = 0; t < 2; t++) this.trick[t] = Math.max(0, this.trick[t] - dt * 0.15);
    const b = this.ball;
    if (this.phase === 'kickoff' && this.pt > 1.1) this.go();
    if (this.phase === 'play') {
      if (!this.inHands) this.clock += dt; // キーパーが手で持っている間は、ゴールキックと同じで時計を止める
      if (this.owner) this.stats[this.owner.team].poss += dt;
      else if (this.last) this.stats[this.last.team].poss += dt * 0.5;
    }
    // 予測軌道
    if (!this.owner && (this.predTick-- <= 0 || b.path)) { b.predict(this.pred, 75, this.wet); this.predTick = 5; }

    if (this.phase === 'play' || this.phase === 'set' || this.phase === 'kickoff' || this.phase === 'out') this.think(dt);
    else if (this.phase === 'goal') this.celebrate(dt);
    else if (this.phase === 'special') this.specialSim(dt);
    else for (const p of this.players) { p.dx = p.dz = 0; }

    const held = this.stillness();
    for (const p of this.players) if (!p.out && !(held && held(p))) this.move(p, dt);
    if (!held) this.collide();
    this.stepBall(dt);
    watchShot(this);
    if (this.phase === 'set') this.stepSet(dt);
    if (this.phase === 'out' && this.pt > this.outDelay) this.beginSet();
    if (this.phase === 'so' && this.pt > 1.7) { const w = this.penWinner(); if (w >= 0) { this.phase = 'break'; this.pt = 0; this.ev('soend', { w }); } else this.nextPen(); }
    if (this.phase === 'play') { this.contest(dt); if (this.tick % 30 === 0) this.updateMood(); this.checkTime(); }
  }

  checkTime() {
    if (this.o.noClock) return;
    if (this.clock < this.halfSec) return;
    // 危険な攻撃中は笛を待つ
    const o = this.owner || this.last, s = o ? this.dir(o.team) : 0;
    const danger = o && this.ball.z * s > F.HL * 0.45;
    if (danger && this.clock < this.halfSec + 4) return;
    if (this.ball.path) return;
    this.clock = this.halfSec;
    this.phase = 'break'; this.pt = 0;
    this.ev('whistle', { k: 'end' });
    this.ev(this.half === 1 ? 'halftime' : 'fulltime', { half: this.half });
    for (const p of this.players) if (p.state === 'run') p.dx = p.dz = 0;
  }
  // 相手は、負けていれば終盤に前へ出て、勝っていれば引いて時間を使う（名場面のように途中から始まる試合では変えない）
  updateMood() {
    if (this.user < 0 || this.o.noClock || this.o.half) return;
    const t = 1 - this.user, d = this.score[t] - this.score[this.user], u = (this.half - 1 + this.clock / this.halfSec) / 2, k = [0.4, 0.45, 0.75, 0.8][this.level] ?? 0.3;
    const v = d < 0 ? Math.max(Math.min(0.4, -d * 0.2), invLerp(0.5, 0.82, u + (d < -1 ? 0.12 : 0))) : d > 0 ? -invLerp(0.55, 0.85, u + (d > 1 ? 0.1 : 0)) : 0; this.mood[t] = v * k;
    for (const g of [1, -1]) if (v * g >= 0.5 && this.moodSaid !== g) { this.moodSaid = g; this.ev('mood', { team: t, k: g > 0 ? 'chase' : 'hold' }); }
  }
  nextHalf() {
    this.half++; this.clock = 0;
    for (const p of this.players) { p.enMax = Math.min(1, p.enMax + 0.12); p.en = p.enMax; }
    this.kickoff(1 - (this.o.kickTeam ?? 0));
    this.cut();
  }

  // ---- 思考: ユーザー入力とAI ----
  think(dt) {
    if (this.user >= 0 && !this.auto) this.autoSwitch(dt);
    for (let t = 0; t < 2; t++) thinkTeam(this, t, dt);
    for (const p of this.players) {
      if (p.out) continue;
      p.think -= dt; p.cd -= dt; p.feint -= dt; p.prot -= dt; p.tackleCd -= dt; p.headCd -= dt;
      if (p.gk) keeperAI(this, p, dt);
      else if (p === this.owner && !this.isCtrl(p) && this.phase === 'play') carrierAI(this, p, dt);
    }
    if (this.ctrl && this.phase !== 'kickoff') this.userMove(dt);
    if (this.phase === 'kickoff') for (const p of this.players) p.dx = p.dz = 0;
  }
  isCtrl(p) { return this.ctrl === p && this.user >= 0; }
  // 残りをスキップする時に、自分のチームの操作をAIへ渡す。相手の強さや記録の付き方は変わらない
  goAuto() {
    if (this.auto || this.user < 0) return; const S = this.special, [k, gk] = AUTO[this.level], o = this.ours; this.auto = true; this.queue = null; this.held = {}; this.setStick(0, 0); this.stick.lt = -9; this.hs = 0; this.recording = false;
    this.ours = { ...o, think: o.think * (1 + k), err: o.err * (1 + k * 0.8), press: o.press * (1 - k * 0.3), steal: o.steal * (1 - k * 0.3), react: o.react + k * 0.08 }; this.mine = gk;
    this.setCtrl(null); if (this.set && this.set.team === this.user) this.set.wait = Math.min(this.set.wait, this.set.t + 0.8);
    if (S && S.kind !== 'shot' && (S.stage === 'cut' || S.stage === 'aim')) { S.mode = 'auto'; S.relay = null; S.think = S.rt + 0.6; } else if (S?.gk?.user && S.kind !== 'shot') S.gk.auto = this.rng.chance(0.4); // 線を引く前の場面は、そのままAIが蹴る
  }

  setCtrl(p) { if (this.auto) p = null; if (this.ctrl !== p) { this.ctrl = p; this.ctrlT = 0; if (p) this.ev('switch', { p }); } }
  bestDefender(exclude) {
    const s = this.dir(this.user);
    let best = null, bs = 1e9;
    for (const p of this.players) {
      if (p.team !== this.user || p.gk || p.out || p === exclude || p.stun > 0.3) continue;
      let c;
      if (this.owner) {
        const o = this.owner, d = hyp(p.x - o.x - o.vx * 0.3, p.z - o.z - o.vz * 0.3);
        const behind = (o.z - p.z) * s; // 正なら抜かれていない
        c = d + (behind < 0.5 ? 5 : 0);
      } else { const it = interceptOf(this, p); c = it.t * 7 + it.d * 0.2; }
      if (c < bs) { bs = c; best = p; }
    }
    this.bestCost = bs;
    return best;
  }
  autoSwitch(dt) {
    this.ctrlT += dt;
    const u = this.user;
    if (this.owner && this.owner.team === u) { if (this.ctrl !== this.owner) this.setCtrl(this.owner); return; }
    if (this.passTo && this.passTo.team === u && !this.owner) { if (this.ctrl !== this.passTo) this.setCtrl(this.passTo); return; }
    if (this.phase === 'set') return;
    const busy = this.stick.m > 0.3; // 走っている最中は、むやみに替えない
    if (this.ctrlT < (busy ? 1.05 : 0.5) && this.ctrl && !this.ctrl.out && !this.ctrl.gk) return;
    if (this.tick % 6) return;
    const b = this.bestDefender();
    if (!b || b === this.ctrl) return;
    if (!this.ctrl || this.ctrl.gk || this.ctrl.out) return this.setCtrl(b);
    // いまの選手の方が明らかに悪いときだけ替える
    const c = this.ctrl, bc = this.bestCost;
    const o = this.owner || this.ball, s = this.dir(u);
    const cd = this.owner ? hyp(c.x - o.x, c.z - o.z) + ((o.z - c.z) * s < 0.5 ? 5 : 0) : interceptOf(this, c).t * 7;
    if (cd > bc + (busy ? 7.5 : 2.5) || c.stun > 0.3) this.setCtrl(b);
  }
  switchManual() {
    const c = this.ctrl;
    const list = this.players.filter((p) => p.team === this.user && !p.gk && !p.out && p !== c).map((p) => ({ p, d: hyp(p.x - this.ball.x, p.z - this.ball.z) - (this.stick.m > 0.3 ? ((p.x - (c?.x || 0)) * this.stick.x + (p.z - (c?.z || 0)) * this.stick.z) * 0.5 : 0) })).sort((a, b) => a.d - b.d);
    if (list[0]) { this.setCtrl(list[0].p); this.ctrlT = -0.6; }
  }

  userMove(dt) {
    const p = this.ctrl, st = this.stick;
    if (!p || p.out || (p.gk && this.owner !== p)) return;
    if (p.gk) return;
    if (this.phase === 'set' && this.set && this.set.taker === p) return;
    const m = st.m;
    // パスの受け手は、指を動かしていても必ずボールを迎えに行く
    if (!this.owner && this.passTo === p && this.meet(p)) return;
    const foe = this.owner && this.owner.team !== p.team && !this.owner.gk ? this.owner : null;
    if (this.owner && this.owner.team === p.team) this.hadT = this.time;
    // 相手の持ち主へ向かって走れば、ボタンを押さなくてもプレスになる
    const fx = foe ? foe.x - p.x : 0, fz = foe ? foe.z - p.z : 0, fd = hyp(fx, fz), toward = foe && m > 0.5 && fd < 7 && fx * st.x + fz * st.z > fd * m * 0.6;
    const chaseHold = toward || (this.held.press && (!this.owner || this.owner.team !== p.team));
    if (m > 0.12 && !chaseHold) {
      const v = this.vmax(p);
      const spr = m > 0.82 && p.en > 0.03;
      const k = spr ? 1.22 : lerp(0.35, 1, clamp01((m - 0.12) / 0.6));
      p.dx = st.x * v * k; p.dz = st.z * v * k; p.sprint = spr;
      // ルーズボールは少し吸い寄せる
      if (!this.owner) {
        const it = interceptOf(this, p), ex = it.x - p.x, ez = it.z - p.z, ed = hyp(ex, ez);
        if (ed < 5 && ed > 0.2 && (ex * st.x + ez * st.z) / ed > 0.35) { const a = 0.55; p.dx = lerp(p.dx, (ex / ed) * v * k, a); p.dz = lerp(p.dz, (ez / ed) * v * k, a); }
      } else if (this.owner.team !== p.team) {
        // 守備の追い込みアシスト
        const ex = this.owner.x - p.x, ez = this.owner.z - p.z, ed = hyp(ex, ez);
        if (ed < 3.2 && ed > 0.4 && (ex * st.x + ez * st.z) / ed > 0.4) { p.dx = lerp(p.dx, (ex / ed) * v * k, 0.5); p.dz = lerp(p.dz, (ez / ed) * v * k, 0.5); }
      }
    } else if (this.owner === p) { p.dx = p.dz = 0; p.sprint = false; }
    else if (chaseHold) { this.chase(p, 1); }
    // それ以外は thinkTeam が決めた自動の動きのまま
  }
  // 受け手の動き。ふだんは一番早く触れる所（thinkTeam が決めた動き）へ。球の進む向きへ倒していて敵が遠ければ、前へ流しながら受ける
  meet(p) {
    const it = interceptOf(this, p), st = this.stick, b = this.ball, sp = hyp(b.vx, b.vz) || 1, w = clamp01((st.x * b.vx + st.z * b.vz) / sp) * st.m;
    if (it.t > 2.2 && st.m > 0.12) return false; // とても届かない球は、指のとおりに動く
    if (w < 0.3 || b.y > 1) return true;
    const t = it.t + 0.6 * w, i = Math.min(this.pred.length / 3 - 1, Math.round(t * 30)) * 3;
    for (const q of this.players) if (q.team !== p.team && !q.out && interceptOf(this, q).t < t + 0.25) return true;
    const x = this.pred[i], z = this.pred[i + 2]; if (!(Math.abs(x) < F.HW - 0.8 && Math.abs(z) < F.HL - 0.8)) return true;
    const ex = x - p.x, ez = z - p.z, d = hyp(ex, ez) || 1, v = Math.min(this.vmax(p) * 1.2, d / Math.max(0.12, t - 0.05));
    p.dx = (ex / d) * v; p.dz = (ez / d) * v; p.sprint = v > this.vmax(p) * 1.05;
    return true;
  }
  // ボール（保持者）へ寄せる
  chase(p, aggr) {
    const v = this.vmax(p), o = this.owner;
    let tx, tz, spr = true;
    if (o) {
      const s = this.dir(p.team), lead = 0.28;
      const gx = -o.x, gz = -s * F.HL - o.z, gd = hyp(gx, gz) || 1;
      const back = lerp(2.3, 0.3, aggr);
      tx = o.x + o.vx * lead + (gx / gd) * back; tz = o.z + o.vz * lead + (gz / gd) * back;
      const d = hyp(tx - p.x, tz - p.z);
      spr = d > 2 || hyp(o.vx, o.vz) > 6.3;
    } else { const it = interceptOf(this, p); tx = it.x; tz = it.z; }
    const ex = tx - p.x, ez = tz - p.z, d = hyp(ex, ez) || 1;
    const k = spr && p.en > 0.05 ? 1.2 : 0.98, sp = Math.min(v * k, d * 7);
    p.dx = (ex / d) * sp; p.dz = (ez / d) * sp; p.sprint = spr && d > 1;
  }

  // ---- 選手の移動 ----
  move(p, dt) {
    p.t += dt;
    if (p.stun > 0) p.stun -= dt;
    const st = p.state;
    let dx = p.dx, dz = p.dz, acc = lerp(13.5, 30.5, p.st.acc / 100);
    const hasBall = this.owner === p;
    if (hasBall && !p.gk) {
      const f = lerp(0.84, 0.96, p.st.tec / 100) + this.fx[p.team].carry + p.k.carry + (p.y0.rise ? 0.02 : 0);
      dx *= f; dz *= f;
      acc = 23 * carry(this, p, dx, dz, dt); { const g = goUp(this, p); dx *= g; dz *= g; }
      if (p.feint > 0) { acc = 60; dx *= 1.12; dz *= 1.12; }
    }
    acc *= sway(this, p); // 逆を突かれて足が流れている
    if (st === 'slide') {
      const u = p.t;
      if (u < 0.5) { const s = lerp(10.5, 3.5, u / 0.5); p.vx = Math.sin(p.h) * s; p.vz = Math.cos(p.h) * s; } else { p.vx *= 0.86; p.vz *= 0.86; }
      if (u > 0.95) this.setState(p, 'run');
      dx = dz = 0;
    } else if (st === 'fall') {
      p.vx *= 0.93; p.vz *= 0.93; dx = dz = 0;
      if (p.t > p.dur) this.setState(p, 'run');
    } else if (st === 'dive') {
      dx = dz = 0;
      if (p.t < p.dur) { p.vx = p.v1; p.vz = p.v2; } else { p.vx *= 0.84; p.vz *= 0.84; }
      if (p.t > p.dur + 0.75) this.setState(p, 'run');
    } else if (st === 'over' || st === 'divehead') {
      dx = dz = 0; if (st === 'divehead' && p.t < 0.32) { p.vx *= 0.99; p.vz *= 0.99; } else { p.vx *= 0.88; p.vz *= 0.88; } if (p.t > p.dur) this.setState(p, 'run');
    } else if (st === 'volley' || st === 'kick' || st === 'pass' || st === 'head' || st === 'trap' || st === 'throw') {
      if (!p.poke) { dx *= 0.55; dz *= 0.55; }
      if (p.t > p.dur) this.setState(p, 'run');
    } else if (st === 'cele' || st === 'sad') { /* 演出側で速度を決める */ } else if (st === 'hold' || st === 'throwin') { dx = dz = 0; }
    if (p.stun > 0 && st === 'run') { dx *= 0.25; dz *= 0.25; }

    const held = st === 'slide' || st === 'dive' || st === 'fall' || st === 'over' || st === 'divehead';
    if (!held) {
      const ax = dx - p.vx, az = dz - p.vz, a = hyp(ax, az), mx = acc * dt;
      if (a > mx) { p.vx += (ax / a) * mx; p.vz += (az / a) * mx; } else { p.vx = dx; p.vz = dz; }
    }
    p.x += p.vx * dt; p.z += p.vz * dt;
    const lim = this.phase === 'goal' || this.phase === 'special' ? 5 : 1.6;
    p.x = clamp(p.x, -F.HW - lim, F.HW + lim); p.z = clamp(p.z, -F.HL - (p.gk ? 0.6 : lim), F.HL + (p.gk ? 0.6 : lim));
    p.spd = hyp(p.vx, p.vz);

    // 向き
    if (!held) {
      let th = p.h;
      if (p.face != null) th = p.face;
      else if (p.spd > 0.6) th = Math.atan2(p.vx, p.vz);
      if (!hasBall && p.spd < 3.4 && st === 'run' && this.phase !== 'goal' && p.face == null) th = Math.atan2(this.ball.x - p.x, this.ball.z - p.z);
      const old = p.h;
      p.h = turnTo(p.h, th, (hasBall ? lerp(9, 15, p.st.tec / 100) + (p.feint > 0 ? 14 : 0) : 13) * dt);
      p.lean = damp(p.lean, clamp(wrapAngle(p.h - old) / dt / 12, -1, 1) * clamp01(p.spd / 6), 8, dt);
    }
    p.phase += p.spd * dt * 1.55;
    // スタミナ
    if (this.phase === 'play') {
      if (p.sprint && p.spd > 5) p.s.run = (p.s.run || 0) + dt; if (p.sprint && p.spd > 5) p.en -= dt * 0.13 * clamp(1.42 - p.st.sta / 165, 0.75, 1.25) * this.fx[p.team].tire * p.k.tire; else p.en += dt * (p.spd < 3 ? 0.13 : 0.07);
      p.enMax = Math.max(0.45, p.enMax - (dt / this.halfSec) * 0.16 * (p.spd / 6));
      p.en = clamp(p.en, 0, p.enMax);
    }
  }
  setState(p, s, dur = 0) { p.state = s; p.t = 0; p.dur = dur; }

  collide() {
    const ps = this.players;
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j];
      if (a.out || b.out || a.state === 'slide' || b.state === 'slide' || a.state === 'fall' || b.state === 'fall') continue;
      const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz, R = 0.72;
      if (d2 > R * R || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), o = (R - d) * 0.5, ka = this.owner === a ? 0.35 : this.owner === b ? 0.65 : 0.5;
      a.x -= (dx / d) * o * 2 * ka; a.z -= (dz / d) * o * 2 * ka; b.x += (dx / d) * o * 2 * (1 - ka); b.z += (dz / d) * o * 2 * (1 - ka);
    }
  }

  // ---- ボール ----
  stepBall(dt) {
    const b = this.ball, o = this.owner;
    if (o) {
      if (o.state === 'dive') { b.x = o.x + (o.v3 || 0) * 0.9; b.z = o.z + this.dir(o.team) * 0.3; b.y = damp(b.y, 0.3, 8, dt); b.vx = b.vy = b.vz = 0; return; }
      if (o.state === 'hold' || o.state === 'throwin') {
        const up = o.state === 'throwin';
        b.x = o.x + Math.sin(o.h) * (up ? 0.05 : 0.42); b.z = o.z + Math.cos(o.h) * (up ? 0.05 : 0.42); b.y = up ? 2.15 : 1.12; b.vx = b.vy = b.vz = 0;
        return;
      }
      // 足元のボール。走る歩調に合わせて前後させる
      const r = clamp01(o.spd / 8), tap = Math.max(0, Math.sin(o.phase * 1.0));
      let ahead = 0.5 + r * (0.32 + tap * touchLen(o)), side = 0.13;
      let up = 0; if (o.feint > 0) [ahead, side, up] = ballAt(o.skl, 1 - o.feint / 0.45);
      const tx = o.x + Math.sin(o.h) * ahead + Math.cos(o.h) * side, tz = o.z + Math.cos(o.h) * ahead - Math.sin(o.h) * side;
      const nx = damp(b.x + o.vx * dt, tx, 16, dt), nz = damp(b.z + o.vz * dt, tz, 16, dt);
      b.vx = (nx - b.x) / dt; b.vz = (nz - b.z) / dt; b.x = nx; b.z = nz;
      b.y = damp(b.y, BR + up, 14, dt); b.vy = 0; b.path = null;
      if (o.pend) { o.pend.t -= dt; if (o.pend.t <= 0) { const f = o.pend.fn; o.pend = null; f(); } }
      if (this.phase === 'play' && this.owner === o) this.checkOut();
      return;
    }
    const ox = b.x, oy = b.y, oz = b.z;
    b.step(dt, (k, v) => this.ev('bounce', { v }), this.wet);
    if (b.inNet) return this.netPhysics(dt);
    // ゴール線を越える1コマにキーパーがいることもあるので、先に触れたかを見る
    if ((this.phase === 'play' || this.phase === 'special') && keeperContact(this, ox, oy, oz)) return;
    // ゴール枠
    for (const s of [-1, 1]) {
      const gz = s * F.HL;
      if ((oz - gz) * s < 0 && (b.z - gz) * s >= 0) {
        const u = (gz - oz) / (b.z - oz), cx = lerp(ox, b.x, u), cy = lerp(oy, b.y, u);
        if (Math.abs(cx) < F.GW + BR && cy < F.GH + BR) {
          if (Math.abs(cx) > F.GW - BR || cy > F.GH - BR) {
            // ポスト・バー
            b.path = null;
            const pw = hyp(b.vx, b.vz);
            b.x = cx; b.y = cy; b.z = gz - s * 0.25;
            const side = Math.abs(cx) > F.GW - BR;
            b.vz *= -0.5; if (side) b.vx = -Math.sign(cx) * (Math.abs(b.vx) * 0.6 + pw * 0.12); else b.vy = (cy > F.GH ? 1 : -1) * (2 + pw * 0.12);
            this.predTick = 0;
            if (this.last?.team !== this.gkOf(s === this.dir(0) ? 1 : 0).team) this.postAt = this.time;
            this.ev('post', { x: cx, y: cy, z: gz, v: pw });
            this.noTouch = 0.05;
            if (this.special?.kind === 'shot') finishSave(this);
            return;
          }
          if (this.phase === 'play' || this.phase === 'special') { this.goal(s, cx, cy); return; }
        }
      }
    }
    if (this.phase !== 'play' && this.phase !== 'special') return;
    if (this.touch(ox, oy, oz, dt)) return;
    if (this.phase === 'play') this.checkOut();
  }
  netPhysics(dt) {
    const b = this.ball, s = b.inNet, back = F.HL + F.GD - 0.15;
    if (b.z * s > back - (b.y / F.GH) * 0.7) { b.z = s * (back - (b.y / F.GH) * 0.7); if (Math.abs(b.vz) > 4) this.ev('net', { x: b.x, y: b.y, z: b.z, s, v: hyp(b.vx, b.vz) }); b.vz *= -0.08; b.vx *= 0.3; b.vy *= 0.4; }
    if (Math.abs(b.x) > F.GW - 0.2) { b.x = Math.sign(b.x) * (F.GW - 0.2); b.vx *= -0.1; b.vz *= 0.4; }
    if (b.y > F.GH - 0.15) { b.y = F.GH - 0.15; b.vy = Math.min(0, b.vy); }
    if (b.z * s < F.HL + 0.3) { b.z = s * (F.HL + 0.3); b.vz = Math.abs(b.vz) * s * 0.3; }
    b.vx *= Math.exp(-1.6 * dt); b.vz *= Math.exp(-1.6 * dt);
  }

  // 自分が線を描くシュートの間は、蹴る人と（飛んだあとの）キーパーのほかは動かない
  stillness() {
    const S = this.special, C = this.phase === 'set' && this.set?.type === 'corner' ? this.set : null;
    if (C) return (p) => p !== C.taker; // コーナーは、蹴るまで持ち場を動かない（どこが空いているかを見て選べる）
    if (!S || S.mode !== 'draw') return null;
    const g = S.stage === 'fly' || S.stage === 'done' ? this.gkOf(1 - S.team) : null;
    return (p) => p !== S.shooter && p !== g;
  }
  // 描いた線をふさいでいる相手。いなければ null
  wallOn(o) { return this.wallPath(this.pathFor(o)); }
  wallPath(q) {
    // 線の近くにいる相手だけを、先に選り分けてから細かく調べる
    const S = this.special, { a, b, c } = q, x0 = Math.min(a[0], b[0], c[0]) - 0.45, x1 = Math.max(a[0], b[0], c[0]) + 0.45, z0 = Math.min(a[2], b[2], c[2]) - 0.45, z1 = Math.max(a[2], b[2], c[2]) + 0.45;
    const N = this.players.filter((p) => p.team !== S.team && !p.gk && !p.out && p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1); if (!N.length) return null;
    for (let i = 1; i < 60; i++) {
      const t = i / 60, u = 1 - t, A = u * u, B = 2 * u * t, C = t * t;
      if (A * a[1] + B * b[1] + C * c[1] > 1.85) continue;
      const x = A * a[0] + B * b[0] + C * c[0], z = A * a[2] + B * b[2] + C * c[2];
      for (const p of N) { const dx = p.x - x, dz = p.z - z; if (dx * dx + dz * dz < 0.2025) return p; }
    }
    return null;
  }

  // フリーのボールに触る
  touch(ox, oy, oz, dt) {
    const b = this.ball;
    // 自分が描いた線は、描いたときに赤く示した相手にだけ当たる
    if (this.special?.wall !== undefined) {
      const w = this.special.wall;
      if (!w || segDist(w.x, w.z, ox, oz, b.x, b.z).d > 0.62) return false;
      this.deflect(w, 0.35); this.ev('block', { p: w, line: true }); this.endSpecial(false); return true;
    }
    if (this.noTouch > 0) { this.noTouch -= dt; return false; }
    const sp = hyp(b.vx, b.vz), from = this.passFrom, age = this.time - this.passAt;
    let best = null, bd = 9;
    for (const p of this.players) {
      if (p.out || p.gk || p.cd > 0 || p.state === 'slide' || p.state === 'fall' || p.state === 'over' || p.state === 'divehead') continue;
      // 蹴られてから反応するまでは、球の正面に体がある相手だけに当たる（横に密着していただけ、すれ違っただけでは奪えない）
      if (from && p.team !== from.team && age < this.lv(p.team).lag && !this.reads(p)) { const rx = p.x - ox, rz = p.z - oz; if (rx * b.vx + rz * b.vz < 0.3 * sp || Math.abs(rx * b.vz - rz * b.vx) > 0.38 * sp) continue; }
      let { d } = segDist(p.x, p.z, ox, oz, b.x, b.z);
      if (from && p.team !== from.team && this.isUser(from)) d += this.aid * 0.32; // 手助け: 足元の取り合いは受け手が優先
      if (d < 1.15 && d < bd) { bd = d; best = p; }
    }
    if (!best) return false;
    const p = best;
    if (this.special) {
      // 線のシュートは、体の正面に来たときだけ弾かれる
      if (p.team === this.special.team || bd > 0.42 || b.y > 1.85 || p.special) return false;
      if (this.rng.chance(this.special.block ?? 0.75)) { this.deflect(p, 0.35); this.ev('block', { p }); this.endSpecial(false); return true; }
      p.special = 1;
      return false;
    }
    const lv = this.lv(p.team), q = this.queue && this.isCtrl(p) && this.queue.t > this.time ? this.queue : null;
    if (p.wall > this.time && b.y > 1.75) return false;
    // 空中戦
    if (b.y > 1.25) {
      if (b.y > 2.55 || bd > 0.95 || p.headCd > 0 || (b.vy > 2 && sp > 14)) return false; // 蹴られた直後の上がる球は触れない
      // 頭で打たれた直後の球は、ほぼ正面にいないとはね返せない
      if (this.shotBy && this.last === this.shotBy && p.team !== this.shotT && this.time - this.shotAt < 0.9) { if (bd > 0.4 || p.cd > 0) return false; if (!this.rng.chance(lv.cut * 0.6)) { p.cd = 0.4; return false; } this.deflect(p, 0.35); this.ev('block', { p }); return true; }
      if (b.y < 1.75 && !q && !this.wantHeader(p)) { if (bd < 0.6 && sp < 17) { this.control(p); return true; } return false; }
      if (!q && !this.wantHeader(p)) return false;
      p.headCd = 0.4;
      const rivals = this.players.filter((r) => r.team !== p.team && !r.out && !r.gk && hyp(r.x - b.x, r.z - b.z) < 1.3);
      const up = this.queue && this.queue.t > this.time ? this.ctrl : null; // 合わせるボタンを押した選手は競り合いに強い
      const pw = 0.86 - rivals.length * 0.22 + (p.st.air - 64) * 0.007 + (p.st.bod - 64) * 0.001 + p.k.head + (q ? 0.1 : 0) - (up && up !== p && rivals.includes(up) ? 0.25 : 0);
      if (!this.rng.chance(pw)) return false;
      this.header(p, q);
      return true;
    }
    if (q && bd < 1.05) { this.queue = null; this.firstTime(p, q); return true; }
    const ease = Math.max(0.1, (from && this.isUser(from) && p.team !== from.team ? 1 - this.aid * 0.32 : 1) - (from ? this.fx[from.team].slip + (this.isUser(from) ? from.k.slip * (from.k.slip < 0 ? this.passWeak ?? 0.08 : 0.8) : from.k.slip) + (this.passSure || 0) : 0)), cut = Math.min(0.97, lv.cut + (lv.cut < 1 ? p.k.cut : 0)); // 手助け: 味方のパスは切られにくい。苦手な選手でも、足元への短いパスは見た目どおりに通る。長いパスには差が残る
    if (bd > (this.passTo === p || this.last === p ? 0.95 : this.last?.team === p.team ? 0.86 : lv.reach * (ease * 0.4 + 0.6) + (this.reads(p) ? 0.2 : 0))) return false;
    if (from && p.team !== from.team && age < lv.lag && !this.reads(p) && !this.rng.chance(cut * ease)) { p.cd = 0.3; return false; } // 反応する前の足元は、抜けることもある（股抜き）
    // 速い球は、受ける準備がないと体に当たって弾む
    const expect = this.passTo === p || this.last?.team === p.team;
    if (sp > (expect ? 23 : 15.5)) {
      if (bd > 0.5) return false;
      if (this.last && this.last.team === p.team && sp > 18) return false; // 味方のシュートは避ける
      // 相手のシュートに体で当たれるのは、ほぼ正面だけ。反応する前の至近距離では、横や股の間を抜けることも多い
      const shotAge = this.shotBy && this.last === this.shotBy ? this.time - this.shotAt : 9;
      if (shotAge < 1.4 && (bd > 0.38 || !this.rng.chance(cut * (shotAge < 0.25 ? 0.55 : 0.85) * (this.isUser(this.shotBy) ? 1 - this.aid * 0.45 : 1)))) { p.cd = 0.3; return false; }
      this.deflect(p, 0.35);
      this.ev('block', { p });
      return true;
    }
    if (!expect && sp > 8 && !this.rng.chance(cut * ease)) {
      // 足先に当たってこぼれる
      if (this.rng.chance(0.5)) this.deflect(p, 0.45);
      p.cd = 0.3; return true;
    }
    this.control(p);
    return true;
  }
  wantHeader(p) {
    const s = this.dir(p.team);
    if (this.isCtrl(p) && this.user >= 0 && p.z * s > 0) return p.z * s > F.HL - 13 && (this.queue || (this.passKind === 'cross' && this.passTo === p)); // 攻撃時は自分で押す。クロスだけは、押さなくても頭を出す（押したほうが強く正確）
    return p.z * s > F.HL - 12 || p.z * s < -F.HL + 15;
  }
  deflect(p, keep) {
    const b = this.ball, sp = hyp(b.vx, b.vz), a = Math.atan2(b.x - p.x, b.z - p.z) + this.rng.gauss() * 0.6;
    b.path = null; b.curl = 0;
    b.vx = Math.sin(a) * sp * keep + b.vx * 0.12; b.vz = Math.cos(a) * sp * keep + b.vz * 0.12; b.vy = this.rng.range(1, 4.5);
    this.setLast(p); p.cd = 0.35; this.predTick = 0; this.passTo = null;
  }
  setLast(p) { if (this.last && this.last.team !== p.team) { this.combo = [0, 0]; this.atk = [freshAtk(), freshAtk()]; } this.last = p; }
  control(p) {
    const b = this.ball, prev = this.last;
    this.owner = p; b.path = null; b.curl = 0; p.x0 = p.x; p.z0 = p.z;
    p.en = Math.min(p.enMax, p.en + 0.04);
    p.prot = Math.max(p.prot, 0.1);
    if (prev && prev !== p) {
      if (prev.team === p.team && this.passFrom === prev) {
        p.prot = Math.max(p.prot, this.lv(p.team).calm + (this.isUser(p) ? this.aid * 0.35 : 0)); // 通ったパスは、最初のひと触りを落ち着いてできる
        this.stats[p.team].passOk++; prev.s.po++;
        this.prevPass = prev; this.linked(prev, p);
        const n = (this.combo[p.team] = this.combo[p.team] + 1);
        this.addGauge(p.team, 0.022 * this.fx[p.team].passG * Math.min(2, 0.55 + n * 0.15)); // 続けてつなぐほど、よくたまる
        this.ev('passok', { p, from: prev });
      } else if (prev.team !== p.team) { this.prevPass = null; this.addGauge(p.team, 0.035); p.s.tk += 0.5; this.ev('intercept', { p }); }
    }
    this.passFrom = null; this.passTo = null;
    this.setLast(p); if (prev && prev.team !== p.team) this.won(p);
    if (hyp(b.vx, b.vz) > 6 || b.y > 0.6) { if (this.flow(p)) { this.setState(p, 'run'); } else this.setState(p, 'trap', 0.18); }
    this.ev('trap', { p });
    p.think = Math.max(p.think, this.lv(p.team).think * 0.8 + 0.1);
    if (this.isUser(p)) this.setCtrl(p);
  }
  // 最初のひと触り。進む向きへ倒したまま受けると、止まらずに流して運び出せる（前に相手がいれば、そこへ突っこむことになる）。指を止めて受ければ、足元に収める
  flow(p) {
    if (this.ball.y > 0.6 || p.spd < 2.5) return false; const s = this.dir(p.team), me = this.isCtrl(p), a = me ? Math.atan2(this.stick.x, this.stick.z) : Math.atan2(-p.x * 0.3, s * F.HL - p.z);
    if (me ? this.stick.m < 0.5 : p.z * s > F.HL - 9) return false; if (Math.abs(wrapAngle(a - p.h)) > 1.1) return false; if (me) return true;
    for (const q of this.players) if (q.team !== p.team && !q.out && !q.gk) { const x = q.x - p.x, z = q.z - p.z, d = hyp(x, z); if (d < 8 && x * Math.sin(a) + z * Math.cos(a) > 0) return false; } // 自動で動く選手は、前が空いているときだけ
    return true;
  }
  // つながったパスと、奪った瞬間を覚えておく（決まり手と、特技「切り替え」に使う）
  linked(a, b) { const k = this.atk[b.team]; k.passes++; k.via = this.passKind === 'cross' && this.passAt !== this.cornerAt ? 'wing' : this.passKind; k.heel = this.passHeel; k.fromGk = a.gk; if (!k.ids.length) { k.ids.push(a.id); k.times.push(this.time); } k.ids.push(b.id); k.times.push(this.time); }
  won(p) { this.atk[p.team].steal = this.time; if (p.k.turn) p.zip = this.time + 3; }
  release(p, vx, vy, vz, curl = 0) {
    const b = this.ball;
    b.vx = vx; b.vy = vy; b.vz = vz; b.curl = curl; b.path = null;
    this.owner = null; p.cd = 0.38; p.pend = null;
    this.setLast(p); this.predTick = 0;
  }

  // ---- パス ----
  pressure(p) { return 1 - invLerp(0.8, 3.2, this.nearestOpp(p.x, p.z, p.team).d); }
  laneSafety(x0, z0, x1, z1, team, v = 13) {
    let safe = 1;
    const L = hyp(x1 - x0, z1 - z0);
    for (const q of this.players) {
      if (q.team === team || q.out || q.stun > 0.4) continue;
      // 球が横を通るころ、相手がどこにいるか
      const k = clamp(((q.x - x0) * (x1 - x0) + (q.z - z0) * (z1 - z0)) / (L || 1) / v, 0, 0.3), { d, t } = segDist(q.x + q.vx * k, q.z + q.vz * k, x0, z0, x1, z1);
      if (t < 0.02) continue;
      const cover = 0.8 + Math.max(0, (t * L) / v - 0.3) * 6.2;
      safe = Math.min(safe, clamp01((d - cover + 0.9) / 2.4));
    }
    return safe;
  }
  // 出す相手を選ぶ。向きが第一で、同じくらいの向きなら、開いていて道のある前の味方を優先する
  pickTarget(p, dx, dz, kind, wide = 0) {
    let best = null, bs = 1e9;
    const s = this.dir(p.team), th = kind === 'through';
    const has = hyp(dx, dz) > 0.15, a = has ? Math.atan2(dx, dz) : p.h, aid = this.isUser(p) ? this.aid : 0;
    // 見えている位置と、走っていく先のどちらへ倒しても、その味方をねらったとみなす
    const off = (m) => Math.min(Math.abs(wrapAngle(Math.atan2(m.x - p.x, m.z - p.z) - a)), Math.abs(wrapAngle(Math.atan2(m.x + m.vx * 0.45 - p.x, m.z + m.vz * 0.45 + (th ? s * 4 : 0) - p.z) - a)));
    let near = 9; if (has) for (const m of this.players) if (m.team === p.team && m !== p && !m.out && !m.gk && hyp(m.x - p.x, m.z - p.z) > 3) near = Math.min(near, off(m)); // 倒した向きにいちばん近い味方。そこから外れた味方は選びにくくして、「そっちじゃない」をなくす
    for (const m of this.players) {
      if (m.team !== p.team || m === p || m.out) continue;
      const lx = m.x + m.vx * 0.45, lz = m.z + m.vz * 0.45, d = hyp(m.x - p.x, m.z - p.z), f = clamp((m.z - p.z) * s, -8, 10);
      const ad = off(m);
      if (ad > (wide || (has ? 1.15 + aid * 0.2 : 1.6)) || d < 2) continue;
      let safe = this.laneSafety(p.x, p.z, lx, lz, p.team);
      if (aid && kind !== 'lob') safe = lerp(safe, clamp01(this.passMargin(p, m, lx, lz, groundSpeed(d, th ? 5 : 8, this.wet)).m / 0.3 + 0.25), aid); // 本当に通るかまで見て選ぶ
      const open = Math.min(7, this.nearestOpp(m.x, m.z, p.team).d);
      const c = ad * ad * (has ? 3.9 - aid * 1.7 : 0.6) + ad * (0.5 + aid * 0.8) + (1 - safe) * (kind === 'lob' ? 0.1 : 0.4 + aid * 0.9) * (has ? clamp01((ad - 0.12) / 0.3) * 0.75 + 0.25 : 1) + (7 - open) * 0.22 + Math.max(0, d - 18) * 0.05 + Math.max(0, 5 - d) * 0.5 + (m.gk ? 1.8 : 0) - f * (th ? 0.05 : 0.04) - (th && m.run > 0 && !(m.cue > 0) && m.rk !== 'come' ? 0.3 : 0) + (near < 0.4 ? Math.max(0, ad - near - 0.08) * 2.4 : 0);
      if (c < bs) { bs = c; best = m; }
    }
    return best || !aid || wide ? best : this.pickTarget(p, dx, dz, kind, 2.5); // 倒した先に誰もいなければ、近い向きの味方を探す
  }
  // (x,z) へ初速 v0 で転がしたとき、相手が触れるより何秒早く受け手に届くか。相手の動きの見積もりは interceptOf と同じ
  passMargin(p, m, x, z, v0) {
    const b = this.ball, L = hyp(x - b.x, z - b.z) || 1, ux = (x - b.x) / L, uz = (z - b.z) / L, vm = this.vmax(m) * 1.15, mu = 2.6 * this.wet, kg = 0.32 * this.wet;
    let v = v0, r = 0, worst = 9;
    for (let i = 1; i <= 30; i++) {
      v -= (mu + kg * v) * 0.08; if (v < 1.5) return { m: -1, t: 9 }; r += v * 0.08;
      const t = i * 0.08, px = b.x + ux * r, pz = b.z + uz * r;
      for (const q of this.players) if (q.team !== p.team && !q.out && q.stun <= 0) {
        const qx = q.x - b.x, qz = q.z - b.z; if (r < 2 && qx * ux + qz * uz < 0) continue; // 蹴る瞬間に横や後ろにいる相手
        const lv = this.lv(q.team), k = Math.min(t, lv.lag), d = hyp(q.x + q.vx * k - px, q.z + q.vz * k - pz); // 反応するまでは今の勢いのまま動く
        worst = Math.min(worst, t < lv.lag ? (d < 0.45 ? -0.3 : 9) : (d - lv.reach) / (this.vmax(q) * 1.15) + 0.08 + lv.lag - t);
      }
      const ex = px - m.x, ez = pz - m.z, e = hyp(ex, ez) || 1, turn = 0.16 * (1 - (m.vx * ex + m.vz * ez) / e / vm); // 止まっている、逆へ走っている受け手は出足が遅れる
      if (e - 0.6 <= vm * Math.max(0, t - 0.1 - turn)) return { m: worst, t };
      if (Math.abs(px) > F.HW - 0.5 || Math.abs(pz) > F.HL - 0.5) return { m: -1, t: 9 };
    }
    return { m: -1, t: 9 };
  }
  // 出す場所と速さを決める。まず走っている先へ素直に出し、危ないときだけ、敵から遠い側へ少しずらすか強くする
  aimPass(p, m, kind, dx, dz) {
    const b = this.ball, s = this.dir(p.team), th = kind === 'through', C = [];
    let x = m.x, z = m.z;
    for (let i = 0; i < 3; i++) { const d = hyp(x - b.x, z - b.z), T = groundTime(d, groundSpeed(d, 8, this.wet), this.wet), lead = Math.min(0.95, T) * 0.85; x = m.x + m.vx * lead; z = m.z + m.vz * lead; }
    const D = hyp(x - b.x, z - b.z) || 1, nx = -(z - b.z) / D, nz = (x - b.x) / D;
    // ずらせる幅。相手チームは難しさ（正確さ）に応じて狭くなる
    const k = this.isUser(p) ? 1 : clamp01(1.9 - this.lv(p.team).err * 0.9);
    if (th) C.push([m.x + m.vx * 0.4, m.z + m.vz * 0.4 + s * 0.8, 8, 0.16]); // 走り出す前や、裏が消えたあとのスルーは、足元に届く
    // 走っている勢いのぶんだけ、先の場所へ出せる。止まっている味方、誘っている味方へは足元、一気に走り出した味方へは裏へ
    const far = th ? 3 + Math.max(0, m.vz * s) * 1.4 + Math.abs(m.vx) * 0.4 : 0;
    if (th) for (const run of [2.5, 4, 6.5, 9, 12].filter((v) => v <= far)) for (const lat of [0, -2.5, 2.5]) C.push([m.x + m.vx * 0.5 + lat + (hyp(dx, dz) > 0.2 ? dx * 1.5 : 0) - Math.sign(m.x) * 0.6, m.z + m.vz * 0.4 + s * run, 4.5, Math.abs(lat) * 0.02 - run * 0.035], [m.x + m.vx * 0.5 + lat, m.z + m.vz * 0.4 + s * run, 7, 0.05 + Math.abs(lat) * 0.02 - run * 0.035]);
    else for (const va of k > 0.5 ? [7.5, 10.5] : [7.5]) for (const o of k > 0.1 ? [0, 0.7, -0.7, 1.4, -1.4] : [0]) for (const g of [1, 0.4]) C.push([lerp(m.x, x, g) + nx * o * k, lerp(m.z, z, g) + nz * o * k, va, Math.abs(o) * 0.05 + (va > 8 ? 0.05 : 0) + (1 - g) * 0.06]);
    // スルーは、倒した向きの延長線上に、走り込める場所があればそこへ出す。同じ味方でも、内側と外側のどちらの裏へ出すかを選べる
    if (th && hyp(dx, dz) > 0.2) for (let r = 8; r <= 24; r += 2.5) { const L = hyp(dx, dz), px = b.x + (dx / L) * r, pz = b.z + (dz / L) * r, up = (pz - m.z) * s, e = hyp(px - m.x, pz - m.z); if (up > 1 && e < far + 1 && Math.abs(px) < F.HW - 1.5 && Math.abs(pz) < F.HL - 2) C.push([px, pz, 5, -0.14 - Math.min(up, 11) * 0.035]); }
    let best = null, bs = -99;
    for (const [cx, cz, va, pen] of C) {
      const tx = clamp(cx, -F.HW + 1.2, F.HW - 1.2), tz = clamp(cz, -F.HL + 1.5, F.HL - 1.5), v0 = groundSpeed(hyp(tx - b.x, tz - b.z), va, this.wet), r = this.passMargin(p, m, tx, tz, v0), sc = Math.min(r.m, 0.45) - pen - (th ? 0 : r.t * 0.05);
      if (sc > bs) { bs = sc; best = { x: tx, z: tz, v: v0, m: r.m }; }
    }
    return best;
  }
  // サイドの深い所から、ゴール前の味方への浮き球は「クロス」になる。足元ではなく、頭で合わせる高さへ送る
  wing(p) { return !p.gk && Math.abs(p.x) > 7.5 && p.z * this.dir(p.team) > F.HL - 18; }
  inFront(p, m) { const s = this.dir(p.team), d = F.HL - m.z * s; return !m.gk && Math.abs(m.x) < 8 && d < 16 && d > 1.5; }
  // クロスの相手。倒した向きより、ゴール前で空いている味方を優先する。外や後ろへ倒したときは、ふつうの浮き球
  crossTo(p, dx, dz, force = false) {
    const s = this.dir(p.team), has = hyp(dx, dz) > 0.15; if (!this.wing(p) || (!force && has && (dx * -Math.sign(p.x) < -0.35 || dz * s < -0.75))) return null; let best = null, bs = -9;
    for (const m of this.players) { if (m.team !== p.team || m === p || m.out || m.stun > 0.3 || !this.inFront(p, m) || hyp(m.x - p.x, m.z - p.z) < 5) continue;
      const off = has ? Math.abs(wrapAngle(Math.atan2(m.x - p.x, m.z - p.z) - Math.atan2(dx, dz))) : 0, v = Math.min(4, this.nearestOpp(m.x, m.z, p.team).d) * 0.3 + (m.st.air - 60) * 0.012 - off * 0.8 - Math.abs(F.HL - m.z * s - 7) * 0.06; if (v > bs) { bs = v; best = m; } }
    return best;
  }
  // サイドの深い所では「スルー」のボタンが「クロス」になる。表示と働きがずれないよう、消えるときは少し待つ
  get crossBtn() { const p = this.owner; if (!p || this.phase !== 'play' || this.special || !this.isUser(p) || !this.wing(p) || Math.abs(p.x) < 9 || p.z * this.dir(p.team) < F.HL - 16) return false; if (this.crossTo(p, 0, 0)) this.crossT = this.time + 0.4; return this.time < (this.crossT || 0); }
  get crossing() { return this.phase === 'play' && !this.owner && !this.special && this.passKind === 'cross' && !!this.passFrom && this.isUser(this.passFrom) && this.passTo === this.ctrl; }
  // kind: ground | through | lob
  pass(p, dx, dz, kind = 'ground', to = null, first = false, pin = false) {
    const b = this.ball, s = this.dir(p.team), lv = this.lv(p.team);
    const m = to || (kind === 'lob' && this.isUser(p) && this.crossTo(p, dx, dz)) || this.pickTarget(p, dx, dz, kind);
    let tx, tz, v0 = 0, q0 = null;
    if (m && kind !== 'lob') {
      q0 = this.aimPass(p, m, kind, dx, dz);
      // 手助け: 地面の道が塞がれているときは、相手の頭を越して届ける
      if (this.isUser(p) && this.aid > 0.3 && !first && q0.m < 0.04 && hyp(m.x - p.x, m.z - p.z) > 5 && this.nearestOpp(m.x, m.z, p.team).d > 2.8) kind = 'lob';
    }
    if (m && kind === 'lob') {
      // 走っている先へ出す
      tx = m.x; tz = m.z;
      for (let i = 0; i < 3; i++) { const lead = Math.min(0.95, 0.55 + hyp(tx - b.x, tz - b.z) * 0.038) * 0.92; tx = m.x + m.vx * lead; tz = m.z + m.vz * lead; }
      this.cross = !first && this.wing(p) && this.inFront(p, m); if (this.cross) { tx = clamp(tx, -6.5, 6.5); tz = s * (F.HL - clamp(F.HL - tz * s, 4.2, 10)); }
    } else if (m) { tx = q0.x; tz = q0.z; v0 = q0.v; } else {
      const a = hyp(dx, dz) > 0.15 ? Math.atan2(dx, dz) : p.h, d = kind === 'ground' ? 13 : 20;
      tx = b.x + Math.sin(a) * d; tz = b.z + Math.cos(a) * d;
    }
    tx = clamp(tx, -F.HW + 1.2, F.HW - 1.2); tz = clamp(tz, -F.HL + 1.5, F.HL - 1.5);
    let ex = tx - b.x, ez = tz - b.z;
    const d = Math.max(1, hyp(ex, ez));
    const user = this.isUser(p) && this.user >= 0, facing = Math.abs(wrapAngle(Math.atan2(ex, ez) - p.h)), heel = !p.gk && kind !== 'lob' && facing > 2.3 && d < 16 && this.time !== this.setAt && (p.k.heel || p.st.tec >= 84); // heel: 球さばきのうまい選手は、真後ろへかかとで出せる。体の向きを変えないので、相手は反応が遅れる
    const err = this.rng.gauss() * lerp(0.115, 0.02, (kind === 'lob' || kind === 'through' || d > 17 ? p.st.lon : p.st.sho) / 100) * (1 + this.pressure(p) * 0.9) * (heel ? (p.k.heel ? 0.85 : 1.25) : 1 + Math.max(0, facing - 1.2) * 0.7) * (first ? 1.35 : 1) * (0.94 + this.kickFoot(p, ex, ez) * 0.8) * (user ? 0.7 - this.aid * 0.4 : lv.err * (1 + 2.6 * this.jam(p))) * this.fx[p.team].perr * p.k.perr * (kind === 'lob' && p.k.cross ? 0.55 : 1) * (pin ? 0.3 : 1) * (m ? 1 - this.bondOf(p, m) * 0.12 : 1); // 密着されたとき、体の向きと逆へ出すときは乱れる
    const c = Math.cos(err), sn = Math.sin(err);
    [ex, ez] = [ex * c - ez * sn, ex * sn + ez * c];
    if (kind === 'lob') {
      const T = clamp(0.55 + d * 0.036, 0.7, 1.75) * (this.cross ? 0.95 : 1);
      const v = loftVel(ex, ez, b.y, this.cross ? 1.9 : 0.5, T);
      this.release(p, v.vx, v.vy, v.vz, 0);
    } else {
      const v = (v0 || groundSpeed(d, kind === 'through' ? 5 : 8, this.wet)) * (1 + this.rng.gauss() * 0.03 * lv.err) * (pin ? 1.07 : 1) * (p.k.feed ? (p.gk ? 1.12 : 1.06) : 1) * (p.k.nee && kind === 'through' ? 1.06 : 1) * (p.k.zing || 1);
      this.release(p, (ex / d) * v, d > 18 ? 1.4 : 0.2, (ez / d) * v, 0);
    }
    const cross = this.cross; this.cross = false; if (cross) { kind = 'cross'; this.boxT = this.time + 1.6; this.ev('cross', { p, to: m }); }
    this.setState(p, 'pass', 0.3);
    if (heel) { p.foot *= 2; this.ev('heel', { p }); } else p.h = Math.atan2(ex, ez);
    this.stats[p.team].pass++; p.s.pa++;
    this.passFrom = p; this.passTo = m; this.passAt = this.time; this.passKind = kind; this.passWeak = kind !== 'ground' || d > 17 ? 0.3 : 0.08; this.passHeel = heel; this.passSure = (pin ? 0.22 : 0) + (m ? this.bondOf(p, m) * 0.05 : 0) + (heel ? 0.1 : 0) + (p.k.nee && kind === 'through' ? 0.1 : 0); // ぴたりと合わせた球と、絆のある2人の球は切られにくい
    this.ev('kick', { p, k: kind, v: hyp(this.ball.vx, this.ball.vz) });
    if (this.isUser(p) && m) this.setCtrl(m);
  }

  // どちらの足で蹴るかを、蹴る直前の体の向きから決める（体がボールの向きへ回る前に呼ぶ）。返すのは逆足の乱れで、利き足なら0。
  // 止まった球とキーパーは、いつでも利き足で蹴れる
  kickFoot(p, ex, ez) { const f = footOf(p.d, p.gk || this.time === this.setAt ? 0 : wrapAngle(Math.atan2(ex, ez) - p.h)); p.foot = f.foot; return f.off * (p.k.out ? 0.25 : 1); }
  // ---- シュート ----
  // power 0..1, (ax,az) は狙う方向（ユーザーのスティック）
  shotAim(p, ax, az) {
    const s = this.dir(p.team), gz = s * F.HL, b = this.ball, g = this.gkOf(1 - p.team);
    const at = hyp(ax, az) > 0.25 && az * s > 0.12;
    if (!at && Math.abs(ax) > 0.3) return Math.sign(ax) * (F.GW - 0.5);
    // ボールから見てキーパーに隠れている所 kx。そこを狙っていたら、体の脇を抜ける所まで寄せる
    const r = clamp((g.z - b.z) / (gz - b.z || s), 0.35, 1), kx = clamp(b.x + (g.x - b.x) / r, -F.GW, F.GW);
    const x = at ? b.x + (ax * (gz - b.z)) / az : kx, off = x - kx;
    const side = Math.abs(off) > 0.3 ? Math.sign(off) : Math.abs(kx) > 0.15 ? -Math.sign(kx) : p.x > 0 ? -1 : 1;
    const px = clamp(x + ((side * 0.56) / r) * (1 - clamp01(Math.abs(off) / 2)), -F.GW + 0.45, F.GW - 0.45), aid = this.isUser(p) ? this.aid : 0;
    // 手助け: 倒した側の、キーパーから遠い隅へ寄せる
    return lerp(px, (Math.abs(px - kx) > 0.05 ? Math.sign(px - kx) : side) * (F.GW - 0.62), aid * 0.75);
  }
  // 押した長さで決まる高さ。力みすぎ（赤い所）はバーの上へ浮きやすい
  shotRise(power, D) { return lerp(0.35, 2.0, smoothPow(power)) + clamp01((power - 0.88) / 0.12) * (0.3 + D * 0.02); }
  shoot(p, power, ax, az, o = {}) {
    const s = this.dir(p.team), gz = s * F.HL, b = this.ball, lv = this.lv(p.team), user = this.isUser(p);
    let tx = o.x ?? this.shotAim(p, ax, az);
    const D = Math.max(1.5, hyp(tx - b.x, gz - b.z));
    if (user) power = Math.max(power, clamp(0.34 + D * 0.02, 0.3, 0.74) * Math.min(1, this.aid * 1.25) * (1 - clamp01((D - 20) / 6) * 0.35)); // 手助け: チョン押しでも、距離に見合った強さで打つ
    const sweet = !!o.sweet, chip = o.fl === 'chip' && D > 5, bend = o.fl === 'curve' ? o.fx : 0; if (sweet) power = clamp(power, 0.5, 0.78); // 芯でとらえた球は、力みもふかしもない
    let ty = o.y ?? (chip ? 1.2 : this.shotRise(p.k.full ? Math.min(power, 0.86) : power, D));
    const wk = o.mul ? 0 : this.kickFoot(p, tx - b.x, gz - b.z); // 逆足で打つと、ずれが大きく、球も少し遅い（頭で打つときは関係ない）
    const fx = this.fx[p.team], v = (14.1 + power * 13 + p.st.pow * 0.075) * (o.mul || 1) * fx.power * p.k.power * (1 - wk * 0.12) * (sweet ? 1.07 : 1) * (o.pin ? 1.06 : 1) * (bend ? 0.94 : 1);
    const over = p.k.full ? 0 : clamp01((power - 0.88) / 0.12); // 力みすぎ。大きくぶれる
    const facing = Math.abs(wrapAngle(Math.atan2(tx - b.x, gz - b.z) - p.h));
    const sig = fx.sig * p.k.sig * (o.mul ? 1 : 0.94 + wk) * (this.hot(p) ? 0.7 : 1) * (this.phaseUp(p) ? 0.85 : 1) * (sweet ? 0.7 : 1) * (o.pin ? 0.6 : 1) * (chip ? 1.6 : 1) * lerp(2.1, 0.55, p.st.fin / 100) * (0.4 + D * 0.018 + D * D * 0.0052) * (1 + over * 1.1) * (1 + this.pressure(p) * (user ? 0.8 - this.aid * 0.65 : 0.8)) * (1 + Math.max(0, facing - 0.7) * (user ? 0.6 - this.aid * 0.4 : 0.6)) * (o.first ? (p.k.acro && o.air && o.air !== 'head' ? 0.75 : p.k.snap ? 0.95 : 1.3) : 1) * (user ? 0.66 - this.aid * 0.2 : Math.max(lv.err, lv.err ** 1.4)); // 易しい相手ほど枠を外す
    tx += (this.rng.gauss() * sig) / Math.max(0.4, Math.abs(gz - b.z) / D); ty = Math.max(BR, ty + this.rng.gauss() * sig * 0.38);
    const T = chip ? clamp(0.8 + D * 0.05, 1, 1.8) : flightTime(D, Math.max(v, D * 0.35)) * (o.arc || 1), curl = o.curl ?? (bend ? bend * -s * (6.5 + p.st.pow * 0.04) : clamp((tx - b.x) * -0.12, -1.6, 1.6) * (0.4 + p.st.pow / 160));
    // カーブで流れる分を先に引いておく
    const w = loftVel(tx - b.x, gz - b.z, b.y, ty, T), hv = hyp(w.vx, w.vz) || 1;
    const off = curl * 0.5 * T * T * 0.9, nx = -w.vz / hv, nz = w.vx / hv;
    const k = off / T;
    this.release(p, w.vx - nx * k, w.vy, w.vz - nz * k, curl);
    this.setState(p, 'kick', 0.42);
    p.h = Math.atan2(w.vx, w.vz);
    this.passFrom = null; this.passTo = null;
    this.stats[p.team].shots++; p.s.sh++;
    this.shotBy = p; this.shotT = p.team; this.shotAt = this.time; this.shotD = D - fx.range - p.k.range; this.shotTrick = (sweet ? 0.04 : 0) + (bend ? 0.07 : 0) + (chip ? 0.05 : 0); // 読まれにくさ
    this.shotInfo = { t: this.time, first: !!o.first, just: !!o.pin, sweet, weak: wk > 0.2, fl: o.fl, air: o.air || '', run: o.first ? 0 : hyp(p.x - (p.x0 ?? p.x), p.z - (p.z0 ?? p.z)), why: user ? whyNot(this, p, { x: tx, D, chip, over, press: this.pressure(p), facing: o.mul ? 0 : facing }) : null };
    const on = Math.abs(tx) < F.GW && ty < F.GH;
    if (on) { this.stats[p.team].on++; this.addGauge(p.team, 0.07); }
    if (sweet) { this.addGauge(p.team, 0.05); this.jolt(0.09, 0.12); }
    this.ev('shot', { p, power, v, D, on, weak: wk > 0.2, sweet, fl: o.fl, air: o.air }); // weak: 「逆足」と出すのは、苦手・ふつうの選手だけ
    keeperReact(this, this.gkOf(1 - p.team), { x: tx, y: ty, T, v });
    crash(this, p, tx);
    if (user) this.setCtrl(p);
  }
  firstTime(p, q) {
    const b = this.ball, y = b.y, pin = this.pin(p, q), air = q.k === 'shoot' && y > 0.55 ? this.airKind(p, y) : '';
    this.passCredit(p);
    this.owner = p; this.setLast(p);
    if (q.k === 'shoot') { this.shoot(p, clamp(q.power ?? 0.55, 0.3, 0.85), this.stick.x, this.stick.z, { first: true, pin, air, fl: q.fl, fx: q.fx }); if (air) this.airPose(p, air); } else { const a = this.stick.m > 0.15 ? this.stick : q; this.pass(p, a.x, a.z, q.k === 'through' ? 'through' : 'ground', null, true, pin); }
    this.ev('direct', { p, k: q.k, y });
    this.addGauge(p.team, 0.04);
  }
  // ぴたり: 球が届く瞬間に合わせて押した。遅いほど（届く寸前ほど）よく、早く押したものは普通のダイレクトになる
  pin(p, q) {
    if (!this.isUser(p) || !(this.time - q.at < 0.17 + this.aid * 0.03 + p.k.just)) return false;
    const a = this.atk[p.team], n = ++a.justs; this.addGauge(p.team, 0.05 + Math.min(3, n) * 0.02); this.jolt(q.k === 'shoot' ? 0.1 : 0.06, 0.15); this.ev('just', { p, k: q.k, n }); return true;
  }
  // 浮いた球の打ち方。低く飛びこむ、背を向けて跳ぶ、足で叩く、頭で合わせる
  airKind(p, y) {
    const s = this.dir(p.team), away = Math.abs(wrapAngle(Math.atan2(-p.x, s * F.HL - p.z) - p.h));
    if (y > 1.05 && y < 2.3 && (p.k.acro ? away > 1.2 : away > 2.2 && p.st.tec >= 78 && this.rng.chance(0.35))) return 'over'; // 背を向けて跳ぶのは、得意な選手と、うまい選手がたまに
    if (y > 1.25) return 'head';
    return p.spd > 5 && away < 1.1 && this.passKind !== 'ground' && this.rng.chance(0.45) ? 'divehead' : 'volley';
  }
  airPose(p, k) { this.setState(p, k, { over: 0.85, divehead: 0.95, volley: 0.45, head: 0.45 }[k]); if (k === 'divehead') { const s = this.dir(p.team), a = Math.atan2(-p.x * 0.4, s * F.HL - p.z); p.h = a; p.vx = Math.sin(a) * 6; p.vz = Math.cos(a) * 6; } else if (k === 'over') p.h = Math.atan2(p.x, this.dir(p.team) * -F.HL + p.z); }
  passCredit(p) {
    const prev = this.passFrom;
    p.x0 = p.x; p.z0 = p.z;
    if (prev && prev.team === p.team && prev !== p) { this.stats[p.team].passOk++; prev.s.po++; this.prevPass = prev; this.linked(prev, p); }
    else if (this.last && this.last.team !== p.team) this.prevPass = null;
    this.passFrom = null;
  }
  header(p, q) {
    const s = this.dir(p.team), b = this.ball;
    this.passCredit(p);
    this.owner = p; this.setLast(p);
    this.queue = null; let air = 'head';
    const own = p.z * s < 0;
    if (!own && (!q || q.k === 'shoot')) {
      const tx = this.isCtrl(p) && this.stick.m > 0.2 ? this.shotAim(p, this.stick.x, this.stick.z) : this.rng.pick([-1, 1]) * (F.GW - 0.8); air = this.airKind(p, b.y); const pin = q ? this.pin(p, q) : false, good = p.k.acro && air !== 'head';
      this.shoot(p, 0.4, 0, 0, { x: tx + this.rng.gauss() * lerp(1.25, 0.5, (air === 'head' ? p.st.air + 5 : p.st.fin) / 100) * (1 - p.k.head * 1.5) * (pin ? 0.6 : 1) * (good ? 0.7 : 1), y: this.rng.range(0.25, q ? 2.1 : 2.4), mul: p.k.air && air === 'head' ? 1 : (air === 'over' ? 0.8 : q ? 0.78 : 0.7) * (good ? 1.1 : 1), first: true, curl: 0, pin, air });
    } else if (!own || (q && q.k !== 'shoot')) {
      const a = this.isCtrl(p) ? this.aimDir() : { x: 0, z: s };
      this.pass(p, a.x, a.z, 'ground', null, true);
    } else {
      const a = Math.atan2(this.rng.range(-0.9, 0.9) + Math.sign(p.x) * 0.5, s), v = this.rng.range(11, 15);
      this.release(p, Math.sin(a) * v, 5.5, Math.cos(a) * v);
      this.passTo = null;
    }
    this.airPose(p, air);
    this.ev('header', { p, y: b.y, air });
  }

  // ---- 奪い合い ----
  contest(dt) {
    const o = this.owner, b = this.ball;
    // スライディングの当たり
    for (const p of this.players) if (p.state === 'slide' && p.t < 0.55 && !p.hit) this.slideHit(p);
    if (o !== this.had0) { this.had0 = o; this.gotAt = this.time; } this.squeeze(dt);
    for (const p of this.players) if (p.poke) this.pokeStep(p, dt);
    if (!o || o !== this.owner || o.gk || o.prot > 0 || o.feint > 0) return;
    const bare = this.bare(o); bait(this, o, bare, dt);
    for (const p of this.players) {
      if (p.team === o.team || p.out || p.gk || p.stun > 0 || p.swayT > this.time || p.state !== 'run' || p.tackleCd > 0) continue;
      const d = hyp(p.x - b.x, p.z - b.z), lv = this.lv(p.team);
      // 触れる距離に入った瞬間には奪えない。体を寄せ続けるほど奪いやすくなるので、持つ側は気づいてから逃げられる
      const jam = this.isCtrl(p) ? this.jam(o) : 0; if (d > 0.92 + jam * 0.28) { p.duel = Math.max(0, (p.duel || 0) - dt * 2); continue; }
      p.duel = Math.min(1, (p.duel || 0) + (dt / lv.grip) * (1 + jam));
      const press = this.isCtrl(p) ? (this.held.press ? 2.1 : this.stick.m < 0.12 ? 1 + this.aid : 1) : p.presser ? 0.9 : 0.45;
      // 指を離して構えているときは、やさしい難度ほど自然に足が出る（任せていて勝手に失点しないように）
      const back = Math.cos(p.h - o.h) > 0.55 ? 0.45 : 1; // 後ろからは奪いにくい
      const gap = (p.st.tac - o.st.tec) / 90 + (p.st.bod - o.st.bod) / 130; // 圧がかかっていれば、格上からでも奪える
      const rate = 2.1 * press * back * lerp(0.55, 1.5, clamp01(0.5 + gap * (jam && gap < 0 ? 0.5 : 1))) * (1 + jam * 0.25) * (o.sprint ? 1.25 : 1) * lv.steal * p.duel * lerp(BARE[0], BARE[1], bare) * this.fx[p.team].steal * p.k.steal * this.fx[o.team].hold * o.k.hold * (p.poke ? 0 : 1) * (o.k.shld && hides(o, p, b) ? 0.4 : 1); // 踏みこんでいる間は、出す足に賭けている（dribble.js の bait）
      if (this.rng.chance(rate * dt)) { this.steal(p, o, bare > 0.6); return; }
    }
  }
  // 圧: プレスを押しつづけて近くまで寄せると、0.4秒ほどで相手が慌てる。判断が遅れ、パスが乱れ、足も届きやすくなる
  squeeze(dt) {
    const o = this.owner, p = this.ctrl, on = this.user >= 0 && this.phase === 'play' && o && !o.gk && o.team !== this.user && p && !p.out && p.stun <= 0 && this.held.press && hyp(p.x - o.x, p.z - o.z) < 2.7;
    if (o !== this.sqO) { this.sqO = o; this.sq = 0; } this.sq = on ? Math.min(1, (this.sq || 0) + dt / 0.4) : Math.max(0, (this.sq || 0) - dt / 0.35);
  }
  // 持っている相手 o が慌てている度合い 0〜1。奪う力のある選手ほど強くかかり、球さばきのうまい相手ほど落ち着いている
  jam(o) { return o && o === this.sqO && this.sq ? this.sq * (this.foe.jam || 0) * clamp(1 + ((this.ctrl?.st.tac ?? 60) - o.st.tec) / 120, 0.75, 1.3) : 0; }
  // 足元がどれだけ空いているか 0〜1。走って球が足から離れた、受けたばかり、向きを変えている途中。どれも見て分かる
  bare(o) {
    if (o.feint > 0) return 0;
    const b = this.ball, turn = o.spd > 2 && (o.dx || o.dz) ? invLerp(1.1, 1.9, Math.abs(wrapAngle(Math.atan2(o.dx, o.dz) - o.h))) : 0;
    return clamp01(Math.max(invLerp(0.88, 1.06, hyp(b.x - o.x, b.z - o.z)), turn, this.time - this.gotAt < 0.22 ? 0.8 : 0));
  }
  // 飛びこみの勢い 0〜1。全力で突っこむほど、切り返されると止まれない。止まって構えた相手は抜きにくい
  rash(q, o) { const x = o.x - q.x, z = o.z - q.z, d = hyp(x, z) || 1; return invLerp(2, 6.5, (q.vx * x + q.vz * z) / d); }
  // 読み: 蹴られた瞬間に、もうその道に立っていたか、道へ走りこんでいた。反応の遅れは指の遅れだけになる（操作している選手だけ。自動の選手は lag で反応する）
  reads(p) {
    const f = this.passFrom; if (!f || !this.isCtrl(p) || f.team === p.team || this.held.press) return false; // 押しつづけて球だけを追っている間は、道が見えていない
    if (p.readAt !== this.passAt) { const b = this.ball, v = hyp(b.vx, b.vz) || 1, x = p.x - b.x, z = p.z - b.z, side = (x * b.vz - z * b.vx) / v, off = Math.abs(side), shut = -Math.sign(side) * (p.vx * b.vz - p.vz * b.vx) / v; p.readAt = this.passAt; p.readOk = this.passKind !== 'lob' && x * b.vx + z * b.vz > 0 && (off < 0.6 || (off < 2.8 && shut > 3 && -(p.vx * x + p.vz * z) < 0.7 * p.spd * hyp(x, z))); }
    return p.readOk;
  }
  // 構えて待たれている度合い 0〜1。自分のゴールとの間に立ち、近い間合いで止まっている相手
  facedBy(q, o) { const s = this.dir(o.team), x = q.x - o.x, z = (q.z - o.z) * s, d = hyp(x, z); return z > 0.2 && Math.abs(x) < z * 2 + 0.6 && d < 4.5 ? (1 - this.rash(q, o)) * clamp01((4.5 - d) / 1.2) : 0; }
  // 足を出す（プレスを短く押す）。空いた瞬間に合えばきれいに奪え、隠された球へ出すと足が止まって抜かれる
  poke(p) {
    const o = this.owner; if (!o || o.team === p.team || o.gk || p.state !== 'run' || p.stun > 0 || p.tackleCd > 0 || p.poke || hyp(p.x - this.ball.x, p.z - this.ball.z) > 2.2) return false;
    p.poke = { t: 0, b: 0 }; this.setState(p, 'pass', 0.24); p.foot = 1; return true;
  }
  pokeStep(p, dt) {
    const k = p.poke, o = this.owner, b = this.ball; k.t += dt; if (k.t < 0 && o && o.team !== p.team && p.stun <= 0) { if (k.t > -0.1) k.b = Math.max(k.b, this.bare(o)); return; } // 自動の選手は、足を出す前に踏みこむのが見える
    if (!o || o.team === p.team || o.gk) { p.poke = null; if (o !== p) { p.stun = 0.3; p.tackleCd = 0.6; } return; } // 先にはたかれた
    const L = k.w ? 0.1 : 0.05, ex = b.x + b.vx * L - p.x, ez = b.z + b.vz * L - p.z, d = hyp(ex, ez) || 1, v = Math.min(this.vmax(p) * 1.25, d * 14);
    p.vx = (ex / d) * v; p.vz = (ez / d) * v; k.b = Math.max(k.b, this.bare(o)); if (hides(o, p, b)) k.b *= 0.35;
    if (d < 0.8 && k.t > 0.06 && o.prot <= 0 && o.feint <= 0 && (k.b > 0.6 || k.t > 0.14)) {
      p.poke = null; const back = Math.cos(p.h - o.h) > 0.55 && hyp(p.x - o.x, p.z - o.z) < d ? 0.5 : 1; // 体の後ろからでは届かない
      if (this.rng.chance(clamp((lerp(0.05, 0.94, k.b) + (p.st.tac - o.st.tec) / 260 + (p.st.bod - o.st.bod) / 420) * back * this.fx[p.team].steal ** 0.3, 0.04, 0.97))) this.steal(p, o, k.b > 0.6); else this.lunged(p, o, k.w);
    } else if (k.t > 0.24) { p.poke = null; this.lunged(p, o, k.w); }
  }
  // きれいに奪った: 倒していた向きへそのまま運び出し、少しのあいだ足が速い。奪われた選手は逆を向いたまま置いていかれる
  burst(p, o) {
    const s = this.dir(p.team), c = this.isCtrl(p) && this.stick.m > 0.3, x = c ? this.stick.x : p.x < o.x ? -0.35 : 0.35, z = c ? this.stick.z : s, v = this.vmax(p);
    p.vx = x * v; p.vz = z * v; p.zip = this.time + 1.4; p.prot = 0.7; o.stun = 0.75;
    if (this.isUser(p)) this.jolt(0.12, 0.3);
  }
  lunged(p, o, lured = 0) { if (lured) { this.atk[o.team].beats++; this.addGauge(o.team, 0.04 * this.fx[o.team].beatG); this.ev('beat', { p: o, from: p }); } p.stun = 0.55; p.tackleCd = 0.9; p.duel = 0; o.prot = Math.max(o.prot, 0.25); if (!this.isCtrl(o)) o.think = Math.min(o.think, 0.05); }
  steal(p, o, clean = false) {
    const b = this.ball; p.poke = null;
    this.stats[p.team].tackle++; p.s.tk++;
    this.addGauge(p.team, p.z * this.dir(p.team) > 0 ? 0.1 : 0.06); // 相手の陣地で奪うと大きくたまる
    o.stun = 0.45; o.cd = 0.6; o.pend = null;
    p.tackleCd = 0.5;
    this.prevPass = null; this.passFrom = null; const got = () => this.won(p);
    if (this.rng.chance(clean ? 0.94 : 0.62)) {
      this.owner = p; this.setLast(p); got(); p.prot = 0.55; if (clean) this.burst(p, o); p.x0 = p.x; p.z0 = p.z; this.passTo = null;
      if (this.isUser(p)) this.setCtrl(p);
    } else {
      this.owner = null; this.setLast(p); got();
      const a = p.h + this.rng.range(-0.9, 0.9), v = this.rng.range(4, 7);
      b.vx = Math.sin(a) * v; b.vz = Math.cos(a) * v; b.vy = 1; this.predTick = 0; p.cd = 0.12;
    }
    this.ev('steal', { p, from: o, clean });
  }
  slide(p) {
    if (p.state !== 'run' || p.stun > 0 || p.tackleCd > 0 || p === this.owner) return false;
    const o = this.owner, b = this.ball;
    // 相手の少し先へ滑り込む
    let a = p.h;
    const tx = b.x + (o ? o.vx : b.vx) * 0.22, tz = b.z + (o ? o.vz : b.vz) * 0.22, d = hyp(tx - p.x, tz - p.z);
    if (d < 5.5) a = Math.atan2(tx - p.x, tz - p.z);
    else if (this.isCtrl(p) && this.stick.m > 0.2) a = Math.atan2(this.stick.x, this.stick.z);
    p.h = a; p.hit = false; p.tackleCd = 1.3; const n = this.slid[p.team], w = n.v = Math.max(0, n.v - (this.time - n.at) / 5); n.at = this.time; n.v = Math.min(3, w + 1); p.wild = clamp01(w); // wild: 続けて滑るほど、相手に読まれる
    this.setState(p, 'slide');
    this.ev('slide', { p });
    return true;
  }
  slideHit(p) {
    const b = this.ball, o = this.owner, fx = p.x + Math.sin(p.h) * 0.75, fz = p.z + Math.cos(p.h) * 0.75;
    const db = hyp(b.x - fx, b.z - fz);
    if (db < (p.k.sld ? 1.05 : 0.85) && b.y < 0.8) {
      if (o && o.team === p.team) return;
      p.hit = true; let neat = false;
      if (o) {
        if (o.gk || o.prot > 0.9) return;
        // フェイントでかわされた
        if (o.feint > 0) { this.beaten(o, p); return; }
        if (o.k.ride > 0 && this.rng.chance(Math.min(0.55, o.k.ride))) { this.beaten(o, p); return; } // 技巧の選手は、足を出されても引いて残す
        const fromBack = Math.cos(p.h - o.h) > 0.5;
        if (!fromBack && this.rng.chance(Math.max(clamp(0.6 + (o.st.fnt - p.st.tac) / 200, 0.3, 0.8) * (1 - this.bare(o)), p.wild * 0.8))) { this.beaten(o, p); return; } // 足元に収まった球へ滑ると、ひょいとかわされる
        if (fromBack && this.rng.chance(p.wild * 0.6)) { this.beaten(o, p); return; }
        if (fromBack && this.rng.chance(0.4)) { this.foul(p, o); return; }
        this.stats[p.team].tackle++; p.s.tk++; neat = !fromBack && p.wild < 0.3 && this.bare(o) > 0.5; // 空いた球を1回で狙った: 球を近くに残し、すぐ起き上がる
        this.addGauge(p.team, 0.08);
        o.stun = 0.5; o.cd = 0.7; o.pend = null;
        if (this.rng.chance(0.5)) this.setState(o, 'fall', 0.8);
      }
      this.owner = null; this.prevPass = null; this.passTo = null; this.passFrom = null; this.setLast(p); this.won(p);
      const a = p.h + this.rng.range(-0.5, 0.5), v = neat ? 3.2 : this.rng.range(5, 9);
      b.vx = Math.sin(a) * v; b.vz = Math.cos(a) * v; b.vy = neat ? 0 : 1.2; b.path = null; this.predTick = 0; p.cd = neat ? 0.1 : 0.5; if (neat) { p.t = Math.max(p.t, 0.8); o.stun = 0.9; if (this.isUser(p)) this.jolt(0.1, 0.3); }
      this.ev('tackle', { p, from: o });
      return;
    }
    for (const q of this.players) {
      if (q.team === p.team || q.out || q.gk || q.state === 'fall' || q.state === 'slide') continue;
      if (hyp(q.x - fx, q.z - fz) < 0.5) {
        p.hit = true;
        if (q.feint > 0) { this.beaten(q, p); return; }
        if (q === o && this.rng.chance(p.wild * 0.75)) { this.beaten(q, p); return; } // 何度も滑る相手は、跳んでかわす
        if (q === o && this.rng.chance(Math.cos(p.h - q.h) > 0.3 ? 0.85 : 0.45)) this.foul(p, q);
        else { this.setState(q, 'fall', 0.7); if (q === o) { this.owner = null; b.vx = q.vx * 0.6; b.vz = q.vz * 0.6; q.cd = 0.8; this.predTick = 0; } }
        return;
      }
    }
  }
  beaten(o, p) { p.stun = p.state === 'slide' ? (p.k.sld ? 0.75 : 1.1) + (p.wild || 0) * 0.5 : 0.9; this.atk[o.team].beats++; this.addGauge(o.team, 0.1 * this.fx[o.team].beatG); this.ev('beat', { p: o, from: p }); }
  feint(p, dx, dz) {
    if (this.owner !== p || p.feint > -0.55 || p.state !== 'run') return false;
    const fx = this.fx[p.team], near = this.players.filter((q) => q.team !== p.team && !q.out && !q.gk && q.stun <= 0).map((q) => ({ q, d: hyp(q.x - p.x, q.z - p.z) })).filter((e) => e.d < 2.3 + fx.wide).sort((a, c) => a.d - c.d).slice(0, fx.wide > 0.3 ? 2 : 1); // 抜けるのは一番近い相手（かわし屋は2人まで）
    const kd = kindOf(p, near[0]?.q, dx, dz), K = SKILL[kd], same = this.skLast?.[p.team] === kd, fresh = 1 / (1 + (this.trick[p.team] * (same ? 1 : 0.65)) ** 2 * 0.9); (this.skLast ||= [])[p.team] = kd; p.skl = kd; // 続けて使うほど読まれる。違う技に変えれば、読まれにくい
    this.trick[p.team] = Math.min(3, this.trick[p.team] + 1);
    p.feint = lerp(0.12, 0.45, fresh); p.en = Math.max(0, p.en - K.en * (1 - fx.wide * 0.6));
    if (kd === 'drag') { p.vx *= K.v; p.vz *= K.v; p.coil = Math.max(p.coil || 0, 0.3); } else { const v = this.vmax(p) * lerp(0.75, 1.15, fresh) * K.v; p.vx = dx * v; p.vz = dz * v; }
    this.ev('feint', { p });
    // 見切り: 相手が奪いに来る、その瞬間に押した。必ずかわし、少しのあいだ足が速くなる
    const cut = this.isUser(p) ? this.players.find((q) => { if (q.team === p.team || q.out || q.gk || q.stun > 0) return false; const x = p.x - q.x, z = p.z - q.z, d = hyp(x, z); return q.poke ? d < 2.4 : q.state === 'slide' ? q.t < 0.42 && d < 2.7 && (x * Math.sin(q.h) + z * Math.cos(q.h)) / (d || 1) > 0.6 : d < 1.35 && (q.duel || 0) > 0.4; }) : null;
    if (cut) { cut.stun = 1.15; cut.duel = 0; cut.poke = null; if (cut.state === 'slide') cut.hit = true; p.feint = 0.45; if (cut.state === 'slide') p.skl = 'lift'; p.zip = this.time + 1.3; p.prot = Math.max(p.prot, 0.5); const k = this.atk[p.team]; k.beats++; k.dodge = true; this.trick[p.team] = Math.max(0, this.trick[p.team] - 1); this.addGauge(p.team, 0.12 * fx.beatG * p.k.beatG); this.jolt(0.34, 0.32); this.ev('dodge', { p, from: cut }); return true; }
    let hit = false;
    for (const { q, d } of near) if (this.rng.chance(feintOdds(this, p, q, d, dx, dz, fx.feint + p.k.feint + flair(p, kd) + (this.isUser(p) ? this.aid * 0.12 : 0), K) * fresh)) { q.stun = K.sec * fx.dizzy; hit = true; this.atk[p.team].beats++; }
    if (hit) { const k = this.atk[p.team]; k.sk = kd; (k.sks ||= new Set()).add(kd); if (K.prot) p.prot = Math.max(p.prot, K.prot); if (K.zip) p.zip = Math.max(p.zip || 0, this.time + K.zip); this.addGauge(p.team, 0.05 * fx.beatG * p.k.beatG * fresh); this.ev('beat', { p, sk: kd }); }
    else if (near.length) { const q = near[0].q; p.feint = 0; p.vx *= 0.5; p.vz *= 0.5; p.stun = K.lose; q.duel = 1; q.tackleCd = 0; this.ev('read', { p, from: q }); } // 読まれると足が止まり、足元が空く
    return true;
  }

  foul(p, o) {
    this.stats[p.team].foul++;
    this.setState(o, 'fall', 1.6);
    const s = this.dir(o.team);
    const inBox = Math.abs(o.x) < F.BOXW && o.z * s > F.HL - F.BOXL;
    let card = null;
    const r = this.rng.next();
    if (r < 0.012) card = 'red'; else if (r < 0.3 || inBox) card = 'yellow';
    if (card === 'yellow' && p.yellow++) card = 'red';
    this.ev('foul', { p, on: o, card, pk: inBox, x: o.x, z: o.z });
    this.ev('whistle', { k: 'foul' });
    if (card === 'red') this.sendOff = p;
    const D = hyp(o.x, s * F.HL - o.z);
    this.owner = null;
    this.toOut(inBox ? 'pk' : D < 25 && Math.abs(o.x) < 17 ? 'fk' : 'free', o.team, clamp(o.x, -F.HW + 1, F.HW - 1), clamp(o.z, -F.HL + 2, F.HL - 2), 1.7);
  }

  // ---- 外に出た・再開 ----
  checkOut() {
    const b = this.ball, R = BR;
    if (Math.abs(b.x) > F.HW + R) {
      const t = 1 - (this.owner || this.last).team;
      this.owner = null;
      return this.toOut('throw', t, Math.sign(b.x) * F.HW, clamp(b.z, -F.HL + 1, F.HL - 1), 0.35);
    }
    if (Math.abs(b.z) > F.HL + R) {
      const s = Math.sign(b.z), def = this.dir(0) === s ? 1 : 0; // その側のゴールを守るチーム
      const lt = (this.owner || this.last).team;
      this.owner = null;
      if (this.shotBy && this.time - this.shotAt < 2 && lt === this.shotBy.team) this.ev('miss', { p: this.shotBy, near: Math.abs(b.x) < F.GW + 1.6 && b.y < F.GH + 1.6 });
      if (lt === def) { this.stats[1 - def].corner++; this.toOut('corner', 1 - def, (Math.sign(b.x) || 1) * (F.HW - 0.3), s * (F.HL - 0.3), 1.0); }
      else this.toOut('goalkick', def, 0, s * (F.HL - 5), 1.0);
    }
  }
  toOut(type, team, x, z, delay) {
    this.combo = [0, 0]; this.atk = [freshAtk(), freshAtk()]; this.phase = 'out'; this.pt = 0; this.outDelay = delay; this.queue = null; this.shotBy = null;
    this.next = { type, team, x, z };
    if (type === 'throw' || type === 'corner' || type === 'goalkick') this.ev('out', { k: type, team });
    if (type !== 'throw') this.ev('wipe', { at: delay });
  }
  beginSet() {
    const { type, team, x, z } = this.next, b = this.ball, s = this.dir(team);
    if (this.sendOff) { const p = this.sendOff; p.out = true; p.x = p.z = -99; this.ev('off', { p }); this.sendOff = null; if (this.ctrl === p) this.ctrl = null; }
    for (const p of this.players) { if (p.state !== 'run' && type !== 'throw') this.setState(p, 'run'); p.stun = 0; p.pend = null; p.face = null; p.cd = 0; }
    b.reset(x, z); this.owner = null; this.passTo = null; this.passFrom = null; this.prevPass = null; this.predTick = 0;
    this.phase = 'set'; this.pt = 0;
    if (type === 'pk') return this.penalty(team);
    if (type === 'fk' && this.user >= 0 && !this.auto && team === this.user) return this.freekick(team, x, z);
    const field = this.players.filter((p) => p.team === team && !p.out && !p.gk);
    let taker;
    if (type === 'goalkick') { taker = this.gkOf(team); taker.x = x; taker.z = z - s * 0.7; } else {
      taker = field.sort((a, c) => hyp(a.x - x, a.z - z) - hyp(c.x - x, c.z - z))[0];
    }
    this.set = { type, team, taker, ready: false, wait: this.isUser(taker) ? 5 : this.rng.range(0.6, 1.1), x, z, t: 0 };
    if (type === 'corner') this.placeCorner(team, taker, x, z);
    else if (type === 'fk' || type === 'free' || type === 'goalkick') {
      if (type !== 'goalkick') { taker.x = x; taker.z = z - s * 0.7; }
      for (const q of this.players) if (!q.out && !q.gk && q !== taker) {
        const sp = baseSpot(this, q, team, x, z); q.x = sp.x; q.z = sp.z;
        const d = hyp(q.x - x, q.z - z); if (q.team !== team && d < 6) { const a = Math.atan2(q.x - x || 0.1, q.z - z || s); q.x = clamp(x + Math.sin(a) * 6.2, -F.HW + 1, F.HW - 1); q.z = clamp(z + Math.cos(a) * 6.2, -F.HL + 1, F.HL - 1); }
        q.vx = q.vz = 0;
      }
      if (type === 'fk') this.wall(1 - team, x, z);
      const g = this.gkOf(1 - team); g.x = 0; g.z = s * (F.HL - 1);
      this.cut(); this.set.ready = true;
    }
    if (type !== 'throw') { taker.vx = taker.vz = 0; taker.h = Math.atan2(-Math.sign(x) * (type === 'corner' ? 1 : 0), s); this.owner = null; }
    if (this.isUser(taker)) this.setCtrl(taker);
    this.ev('set', { k: type, team, taker });
  }
  wall(t, x, z) {
    const s = this.dir(1 - t), gx = -x, gz = s * F.HL - z, d = hyp(gx, gz), ux = gx / d, uz = gz / d;
    const w = this.players.filter((p) => p.team === t && !p.gk && !p.out).sort((a, b) => hyp(a.x - x, a.z - z) - hyp(b.x - x, b.z - z)).slice(0, 3);
    w.forEach((p, i) => { p.x = x + ux * 6 - uz * (i - 1) * 0.62; p.z = z + uz * 6 + ux * (i - 1) * 0.62; p.vx = p.vz = 0; p.h = Math.atan2(-ux, -uz); p.wall = this.time + 3; });
  }
  placeCorner(team, taker, x, z) {
    const s = this.dir(team), sx = Math.sign(x), gz = s * F.HL;
    taker.x = x + sx * 0.5; taker.z = z + s * 0.4;
    const atk = this.players.filter((p) => p.team === team && !p.gk && !p.out && p !== taker).sort((a, b) => (b.st.sht * 0.6 + b.st.air) - (a.st.sht * 0.6 + a.st.air));
    const spots = [...SPOTS.map(([a, d]) => [a * sx, d]), [0, 30]], gap = (this.set.gap = cornerGap(this, team)), more = [3, 0, 3, 0][gap]; // gap: 手薄な所。そこの係は more の所へ寄っている
    atk.forEach((p, i) => { const q = spots[i] || [0, 24]; p.x = q[0] + this.rng.range(-0.6, 0.6); p.z = gz - s * q[1]; p.vx = p.vz = 0; });
    const def = this.players.filter((p) => p.team !== team && !p.gk && !p.out);
    def.forEach((p, i) => { const a = atk[i]; if (a && i < 4) { const c = i === gap ? atk[more] || a : a; if (i === gap) this.set.off = p; p.x = i === gap ? lerp(a.x, c.x, 0.72) : a.x + this.rng.range(-0.5, 0.5); p.z = i === gap ? lerp(a.z, c.z, 0.72) + s * 0.6 : a.z + s * 0.85; } else { p.x = sx * (i > 4 ? 5 : gap === 1 ? 0.3 : 3.4); p.z = gz - s * (i > 4 ? 24 : gap === 1 ? 5.2 : 3); } p.vx = p.vz = 0; });
    const g = this.gkOf(1 - team); g.x = -sx * 0.5; g.z = gz - s * 0.8;
    const o = this.gkOf(team); o.x = 0; o.z = -gz + s * 4;
    this.cut(); this.set.ready = true;
    this.set.aim = { x: -sx * 1.2, z: gz - s * 6.5 };
  }
  stepSet(dt) {
    const S = this.set, b = this.ball;
    if (!S) return;
    S.t += dt;
    const p = S.taker;
    if (S.type === 'throw') {
      b.x = S.x; b.z = S.z; b.y = BR; b.vx = b.vz = 0;
      if (!S.ready) {
        // 走ってボールを拾いに行く
        const tx = S.x + Math.sign(S.x) * 0.45, d = hyp(tx - p.x, S.z - p.z), v = Math.min(11, d / dt);
        p.vx = ((tx - p.x) / (d || 1)) * v; p.vz = ((S.z - p.z) / (d || 1)) * v; p.dx = p.vx; p.dz = p.vz;
        if (d < 0.6 || S.t > 1.7) { p.x = tx; p.z = S.z; p.vx = p.vz = p.dx = p.dz = 0; S.ready = true; S.t = 0; p.state = 'throwin'; p.t = 0; this.owner = p; p.face = -Math.sign(S.x) * Math.PI / 2; this.ev('setready', { k: 'throw', team: S.team }); }
        return;
      }
    } else { b.x = S.x; b.z = S.z; b.y = BR; b.vx = b.vy = b.vz = 0; p.dx = p.dz = 0; p.vx = p.vz = 0; }
    if (S.type === 'corner' && this.isUser(p)) {
      const s = this.dir(S.team);
      S.aim.x = clamp(S.aim.x + this.stick.x * dt * 9, -9, 9); S.aim.z = clamp(S.aim.z + this.stick.z * dt * 9, Math.min(s * F.HL - s * 2.5, s * F.HL - s * 15), Math.max(s * F.HL - s * 2.5, s * F.HL - s * 15));
      const q = this.mates(p).filter((q) => !q.gk).sort((a, c) => hyp(a.x - S.aim.x, a.z - S.aim.z) - hyp(c.x - S.aim.x, c.z - S.aim.z))[0]; S.free = q && hyp(q.x - S.aim.x, q.z - S.aim.z) < 2.6 && this.nearestOpp(q.x, q.z, p.team, true).d > 1.7; // ねらった所の味方が空いているか（輪の色）
    }
    if (S.ready && S.t > S.wait) this.takeSet(this.isUser(p) ? 'lob' : 'auto');
  }
  takeSet(kind) {
    const S = this.set;
    if (!S || !S.ready) return;
    const p = S.taker, s = this.dir(S.team), user = this.isUser(p);
    this.set = null; this.phase = 'play'; this.pt = 0; p.face = null; this.setAt = this.time;
    this.owner = p; this.setLast(p); p.state = 'run';
    const { x: dx, z: dz } = user ? this.aimDir(this.time - 0.1) : { x: 0, z: 0 };
    if (S.type === 'throw') {
      const has = hyp(dx, dz) > 0.2;
      let best = null, bs = -99;
      for (const m of this.mates(p)) {
        if (m.gk) continue;
        const d = hyp(m.x - p.x, m.z - p.z); if (d > 17 || d < 2) continue;
        const o = Math.min(5, this.nearestOpp(m.x, m.z, p.team).d);
        const sc = o * (has ? 0.12 : 0.6) + (m.z - p.z) * s * 0.06 - Math.abs(d - 8) * 0.05 + (has ? 3 * ((m.x - p.x) * dx + (m.z - p.z) * dz) / d : 0) + this.laneSafety(p.x, p.z, m.x, m.z, p.team, 11);
        if (sc > bs) { bs = sc; best = m; }
      }
      const m = best, tx = m ? m.x + m.vx * 0.4 : p.x - Math.sign(p.x) * 6, tz = m ? m.z + m.vz * 0.4 : p.z + s * 3;
      const d = hyp(tx - p.x, tz - p.z), v = loftVel(tx - p.x, tz - p.z, 2, 0.5, 0.45 + d * 0.035);
      this.ball.y = 2;
      this.release(p, v.vx, v.vy, v.vz); this.setState(p, 'throw', 0.35); p.cd = 0.8;
      this.passTo = m; this.passFrom = p; this.passAt = this.time; this.passKind = 'throw'; this.passSure = 0;
      this.stats[p.team].pass++; p.s.pa++;
      if (user && m) this.setCtrl(m);
      this.ev('throw', { p });
      return;
    }
    if (S.type === 'corner') {
      if (kind === 'ground') { this.pass(p, dx, dz || s, 'ground'); return; }
      const sx = Math.sign(S.x), g = SPOTS[S.gap ?? 0], see = !user && this.rng.chance(0.12 + p.st.lon / 450), aim = user ? S.aim : see ? { x: g[0] * sx, z: s * (F.HL - g[1]) } : { x: this.rng.range(-3.5, 3.5), z: s * (F.HL - this.rng.range(4, 8)) }; cornerAimed(this, p.team, aim.x, aim.z, sx);
      const b = this.ball, e = lerp(2.4, 0.6, p.st.lon / 100) * (user ? 0.7 : 1);
      const tx = aim.x + this.rng.gauss() * e * 0.6, tz = aim.z + this.rng.gauss() * e * 0.5, d = hyp(tx - b.x, tz - b.z), T = 0.66 + d * 0.0245;
      const v = loftVel(tx - b.x, tz - b.z, b.y, F.HL - tz * s > 10 ? 0.5 : 1.85, T); // 外で待つ味方へは、足もとに落とす
      this.release(p, v.vx, v.vy, v.vz, Math.sign(b.x) * s * 1.2); this.boxT = this.time + T;
      for (const q of this.players) if (q.team !== p.team && !q.gk && hyp(q.x - tx, q.z - tz) > 2.3) q.wall = this.time + T * (q === S.off ? 0.6 : 0.35); // 自分の相手に付いているので、離れた所へはすぐに出られない
      this.setState(p, 'kick', 0.4); p.cd = 1; p.foot = p.d.ft === 'L' ? -1 : 1;
      const atk = this.players.filter((q) => q.team === p.team && !q.gk && !q.out && q !== p).sort((a, c) => hyp(a.x - tx, a.z - tz) - hyp(c.x - tx, c.z - tz));
      this.passTo = atk[0]; this.passFrom = p; this.passAt = this.time; this.passKind = F.HL - tz * s > 10 ? 'lob' : 'cross'; this.cornerAt = this.time; this.passSure = 0;
      this.stats[p.team].pass++; p.s.pa++;
      if (user) this.setCtrl(atk[0]);
      this.ev('kick', { p, k: 'cross', v: 20 });
      return;
    }
    if (S.type === 'fk' && !user) {
      // 相手の直接フリーキック
      const side = this.rng.pick([-1, 1]), b = this.ball, gz = s * (F.HL + 0.35), tx = side * this.rng.range(1.6, 3.4), ty = this.rng.range(1.2, 2.7);
      this.shoot(p, 0.6, 0, 0, { x: tx, y: ty });
      const D = hyp(tx - b.x, gz - b.z), bend = this.rng.range(1.5, 3) * Math.sign(b.x || 1) * s;
      b.reset(S.x, S.z);
      b.path = { a: [b.x, b.y, b.z], b: [(b.x + tx) / 2 - ((gz - b.z) / D) * bend, ty / 2 + D * 0.15, (b.z + gz) / 2 + ((tx - b.x) / D) * bend], c: [tx, ty, gz], t: 0, T: D / 20 };
      this.predTick = 0;
      return;
    }
    if (S.type === 'goalkick') {
      if (kind === 'auto') kind = this.rng.chance(0.55) ? 'ground' : 'lob';
      const cand = this.mates(p).map((m) => ({ m, v: Math.min(6, this.nearestOpp(m.x, m.z, p.team).d) * 0.4 + this.laneSafety(p.x, p.z, m.x, m.z, p.team) * (kind === 'lob' ? 0.4 : 3) - Math.abs(hyp(m.x - p.x, m.z - p.z) - (kind === 'lob' ? 30 : 13)) * 0.08 })).sort((a, c) => c.v - a.v);
      this.pass(p, dx, dz || s, kind === 'ground' ? 'ground' : 'lob', user && hyp(dx, dz) > 0.2 ? null : cand[0]?.m);
      return;
    }
    if (kind === 'auto') { p.think = 0; p.prot = 1; return; }
    this.pass(p, dx, dz, kind);
  }

  // ---- 得点 ----
  goal(s, x, y) {
    const t = s === this.dir(0) ? 0 : 1; // 得点したチーム
    const b = this.ball, sv = this.special?.kind === 'shot' ? this.special : null, sp = sv ? null : this.special; // sv: 自分の手で止められなかった
    b.inNet = s; b.path = null; b.curl = 0;
    b.vx *= 0.55; b.vz *= 0.55; b.vy *= 0.5;
    if (sp && sp.kind === 'so') { this.endSpecial(true); return; }
    let sc = this.last, own = sc.team !== t;
    if (own && this.shotBy && this.shotBy.team === t && this.time - this.shotAt < 2.5) { sc = this.shotBy; own = false; }
    if (sp) { sc = sp.shooter; own = false; }
    this.score[t]++;
    const assist = !own && this.prevPass && this.prevPass !== sc && this.prevPass.team === t && !(sp && sp.kind !== 'zone') ? this.prevPass : null;
    if (!own) sc.s.g++; if (assist) assist.s.a++;
    const D = hyp(sc.x, s * F.HL - sc.z);
    const g = { team: t, p: sc, own, assist, auto: !!this.auto, min: this.minute + 1, zone: sp?.kind === 'zone', way: sp?.plan && sp.plan.key ? [sp.first, ...sp.plan.legs.map((l) => l.to).filter(Boolean)].map((p) => p.name) : null, kind: sp ? sp.kind : sc.state === 'head' ? 'head' : 'shot', D, x, y, half: this.half, clock: this.clock, late: sv?.off };
    this.jolt(0.24, 0.3); this.goals.push(g); this.worst = this.worst.map((v, i) => Math.min(v, this.score[i] - this.score[1 - i])); g.how = own ? [] : finishOf(atkInfo(this, g, sp)); g.pair = assist ? this.bondOf(assist, sc) : 0;
    this.gauge[1 - t] = clamp01(this.gauge[1 - t] + 0.25);
    this.special = null; this.ts = 1;
    this.phase = 'goal'; this.pt = 0; this.owner = null; this.goalInfo = g;
    this.cele = { hero: own ? this.players.find((p) => p.team === t && !p.gk && !p.out) : sc, kind: this.rng.int(0, 8), cx: (sc.x >= 0 ? 1 : -1) * (F.HW - 4), cz: s * (F.HL - 4) };
    for (const p of this.players) p.pend = null;
    this.ev('goal', g);
  }
  celebrate(dt) {
    const c = this.cele, h = c.hero, t = this.goalInfo.team;
    for (const p of this.players) {
      if (p.out) continue;
      if (p.state === 'slide' || p.state === 'fall' || p.state === 'dive' || ((p.state === 'over' || p.state === 'divehead') && p.t < p.dur)) { p.dx = p.dz = 0; continue; }
      if (this.pt < 0.45) { p.dx *= 0.95; p.dz *= 0.95; continue; }
      if (p.team !== t) { if (p.state !== 'sad') this.setState(p, 'sad'); p.dx *= 0.9; p.dz *= 0.9; p.v1 = p.id % 3; continue; }
      if (p.gk) { if (p.state !== 'cele') { this.setState(p, 'cele'); p.v1 = 1; } p.dx = p.dz = 0; continue; }
      const run = p === h ? 1.9 : 2.6;
      const tx = p === h ? c.cx : h.x + Math.sin(p.id * 2.1) * 1.7, tz = p === h ? c.cz : h.z + Math.cos(p.id * 2.1) * 1.7;
      const d = hyp(tx - p.x, tz - p.z);
      if (this.pt < 0.45 + run && d > 0.8) {
        if (p.state !== 'cele') { this.setState(p, 'cele'); } p.v1 = p === h ? 10 : 11; // 走りながら喜ぶ
        const v = Math.min(p === h ? 6.6 : 7.6, d * 3); p.dx = ((tx - p.x) / d) * v; p.dz = ((tz - p.z) / d) * v; p.face = null;
      } else { if (p.v1 >= 10) { this.setState(p, 'cele'); p.v1 = p === h ? c.kind : p.id % 3 === 0 ? 1 : 2; } p.dx *= 0.85; p.dz *= 0.85; p.face = p === h ? 0 : Math.atan2(h.x - p.x, h.z - p.z); }
    }
  }
  afterGoal() { for (const p of this.players) p.face = null; this.kickoff(1 - this.goalInfo.team); this.cut(); }

  // ---- 一蹴 / FK / PK（時間が止まり、線を描く・手で止める） ----
  canZone() {
    const p = this.owner, t = this.user;
    if (t < 0 || !p || p.team !== t || p.gk || this.phase !== 'play' || this.gauge[t] < 1 || p.pend) return false;
    const s = this.dir(t);
    return hyp(p.x, s * F.HL - p.z) < 28 && p.z * s > 1;
  }
  startZone(p) {
    const t = p.team, user = t === this.user;
    this.gauge[t] = 0; this.stats[t].zone++;
    this.phase = 'special'; this.pt = 0;
    p.vx *= 0.3; p.vz *= 0.3;
    this.special = { kind: 'zone', mode: this.auto ? 'auto' : user ? 'draw' : 'save', team: t, shooter: p, stage: 'cut', rt: 0, limit: (user ? 10 : 6) * this.fx[t].limit * p.k.limit, block: 0.7 };
    this.ts = 0.05;
    const b = this.ball, dx = -p.x, dz = this.dir(t) * F.HL - p.z, D = hyp(dx, dz) || 1, ux = dx / D, uz = dz / D, S = this.special;
    p.h = Math.atan2(ux, uz); S.bx = clamp(p.x + ux * 0.9, -F.HW + 0.5, F.HW - 0.5); S.bz = p.z + uz * 0.9;
    b.x = S.bx; b.z = S.bz; b.y = BR; p.x = S.bx - ux * 1.35 + uz * 0.6; p.z = S.bz - uz * 1.35 - ux * 0.6;
    // 目の前の相手は半歩ずらし、線を引ける道を見せる
    for (const q of this.players) {
      if (q === p || q.out || q.gk) continue;
      const ax = (q.x - S.bx) * ux + (q.z - S.bz) * uz, lat = (q.x - S.bx) * uz - (q.z - S.bz) * ux, w = 1.7 - clamp01((ax - 4) / 5) * 0.7;
      if (ax > -3 && ax < 9 && Math.abs(lat) < w) { const k = (lat >= 0 ? w : -w) - lat; q.x += uz * k; q.z -= ux * k; }
    }
    if (user && !this.auto) joinRelay(this, S);
    this.cut();
    this.ev('zone', { p, team: t, mode: this.special.mode });
  }
  freekick(team, x, z) {
    const s = this.dir(team);
    const p = this.players.filter((q) => q.team === team && !q.gk && !q.out).sort((a, b) => b.st.fin - a.st.fin)[0];
    for (const q of this.players) if (!q.out && !q.gk) { const sp = baseSpot(this, q, team, x, z); q.x = sp.x; q.z = sp.z; q.vx = q.vz = 0; q.dx = q.dz = 0; const d = hyp(q.x - x, q.z - z); if (d < 4) q.x += (q.x >= x ? 1 : -1) * 5; }
    const D = hyp(x, s * F.HL - z), ux = -x / D, uz = (s * F.HL - z) / D;
    p.x = x - ux * 1.5 - uz * 0.5 * s; p.z = z - uz * 1.5; p.h = Math.atan2(ux, uz);
    this.wall(1 - team, x, z);
    const g = this.gkOf(1 - team); g.x = x > 0 ? -0.6 : 0.6; g.z = s * (F.HL - 0.7); g.vx = g.vz = 0;
    this.phase = 'special'; this.pt = 0; this.owner = null;
    this.special = { kind: 'fk', mode: 'draw', team, shooter: p, stage: 'cut', rt: 0, limit: 12, block: 1 };
    this.setCtrl(this.isUser(p) ? p : null);
    this.cut(); this.ev('special', { k: 'fk', p, team, mode: 'draw' });
  }
  penalty(team, so = false, shooter = null) {
    const s = this.dir(team), z = s * (F.HL - F.PK), b = this.ball;
    const p = shooter || this.players.filter((q) => q.team === team && !q.gk && !q.out).sort((a, c) => c.st.fin - a.st.fin)[0];
    b.reset(0, z); this.owner = null;
    let i = 0;
    for (const q of this.players) if (!q.out && !q.gk && q !== p) {
      q.vx = q.vz = q.dx = q.dz = 0; q.state = 'run'; q.face = null;
      if (so) { q.x = (q.team === 0 ? -1 : 1) * (2 + (i % 6) * 0.95); q.z = 0; q.h = s > 0 ? 0 : Math.PI; } else { q.x = -9 + i * 1.75; q.z = s * (F.HL - F.BOXL - 1.5 - (i % 2) * 1.3); q.h = s > 0 ? 0 : Math.PI; }
      i++;
    }
    p.x = 0.75 * s; p.z = z - s * 2.1; p.vx = p.vz = p.dx = p.dz = 0; p.state = 'run'; p.h = Math.atan2(-0.35 * s, s); p.face = null;
    const g = this.gkOf(1 - team), g2 = this.gkOf(team);
    g.x = 0; g.z = s * (F.HL - 0.35); g.vx = g.vz = g.dx = g.dz = 0; g.state = 'run'; g.h = s > 0 ? Math.PI : 0; g.face = g.h;
    g2.vx = g2.vz = g2.dx = g2.dz = 0; g2.state = 'run'; if (so) { g2.x = F.BOXW + 2; g2.z = s * (F.HL - 3); } else { g2.x = 0; g2.z = -s * (F.HL - 3); }
    this.phase = 'special'; this.pt = 0;
    const user = this.user < 0 || this.auto ? null : team === this.user;
    this.special = { kind: so ? 'so' : 'pk', mode: user === null ? 'auto' : user ? 'draw' : 'save', team, shooter: p, stage: 'cut', rt: 0, limit: 12, block: 0 };
    this.cut(); this.setCtrl(null);
    this.ev('special', { k: so ? 'so' : 'pk', p, team, mode: this.special.mode });
  }
  // 実時間で進む部分（カットイン・制限時間・相手の狙い）
  specialReal(real) {
    const S = this.special;
    S.rt += real;
    if (S.kind === 'shot') return saveReal(this, S);
    if (S.stage === 'done') { if (S.rt > 0.55) this.endSpecial(false); return; }
    if (S.stage === 'cut' && S.rt > (S.kind === 'zone' ? 0.85 : 0.7)) {
      S.stage = 'aim'; S.rt = 0; this.ev('aim', { mode: S.mode, k: S.kind });
      if (S.mode !== 'draw') S.think = this.rng.range(0.7, 1.4);
    } else if (S.stage === 'aim') {
      if (S.mode !== 'draw') { if (S.rt > S.think) this.aiSpecialShot(); }
      else if (S.rt > S.limit) { let a; for (let i = 0; i < 6; i++) { a = this.aiTarget(0.4); if (!this.wallOn(a)) break; } this.fire(a); }
    }
  }
  aiTarget(skill) {
    const r = this.rng, side = r.pick([-1, 1]);
    return { x: side * lerp(r.range(0.4, 2.4), r.range(2.2, 3.05), skill), y: r.range(0.35, lerp(1.4, 2.25, skill)), bend: r.range(-1, 1) * lerp(0.5, 2.4, skill), speed: 1 };
  }
  aiSpecialShot() {
    const S = this.special, sk = clamp01((S.shooter.st.fin - 40) / 55) * 0.6 + (this.user < 0 ? 0.3 : Math.min(0.4, this.level * 0.1));
    const a = this.aiTarget(clamp01(sk));
    if (this.rng.chance(0.06)) a.y += 1.2;
    this.fire(a);
  }
  // 線を描き終えたときに呼ぶ。x,y=ゴール面の到達点 bend=横の膨らみ(m) lift=縦の膨らみ
  fire(o) {
    const S = this.special;
    if (!S || S.stage !== 'aim') return;
    if (S.relay) return fireRelay(this, o.via ? o : { via: [], end: o });
    S.stage = 'run'; S.shot = o; S.rt = 0;
    if (S.mode === 'draw') S.wall = this.wallOn(o);
    this.ts = S.kind === 'zone' ? 0.6 : 1;
    this.pt = 0;
    S.runT = S.kind === 'zone' ? 0.2 : 0.42;
    this.ev('fire', { p: S.shooter, k: S.kind });
  }
  specialSim(dt) {
    const S = this.special, b = this.ball, s = this.dir(S.team), p = S.shooter;
    if (S.kind === 'shot') return saveSim(this, S, dt);
    if (S.stage === 'done') return;
    const held = this.stillness();
    for (const q of this.players) if (held) { if (held(q)) q.vx = q.vz = q.dx = q.dz = 0; } else if (q !== p) { if (S.kind === 'zone' && S.stage !== 'fly') { q.dx *= 0.98; q.dz *= 0.98; } else if (S.stage !== 'fly') q.dx = q.dz = 0; }
    if (S.stage === 'cut' || S.stage === 'aim') {
      p.dx = p.dz = 0;
      if (S.kind === 'zone') { this.owner = null; b.x = S.bx; b.z = S.bz; b.y = BR; }
      b.vx = b.vz = b.vy = 0;
      return;
    }
    if (S.relay && relaySim(this, S, dt)) return;
    if (S.stage === 'run') {
      const d = hyp(b.x - p.x, b.z - p.z);
      b.vx = b.vz = b.vy = 0;
      if (this.pt < S.runT) { if (d > 0.75) { const v = S.kind === 'zone' ? 5 : 4.4; p.vx = ((b.x - p.x) / d) * v; p.vz = ((b.z - p.z) / d) * v; p.dx = p.vx; p.dz = p.vz; } return; }
      this.launch();
      return;
    }
    // 飛行中
    p.dx *= 0.9; p.dz *= 0.9;
    S.ft += dt;
    if (S.gk) this.specialKeeper(dt);
    const over = (b.z - s * F.HL) * s > 0.3;
    if (!b.path && (over || S.ft > S.T + 0.5)) {
      if (b.inNet) return;
      this.ev('miss', { p, near: Math.abs(b.x) < F.GW + 1.4 && b.y < F.GH + 1.5 });
      this.endSpecial(false);
    }
  }
  // 描いた線に対応する3D軌道（予測線の表示と実際の球筋で同じ式を使う）
  pathFor(o, tx = o.x, ty = Math.max(BR + 0.02, o.y), b = this.ball) {
    const S = this.special, s = this.dir(S.team), gz = s * (F.HL + 0.35), D = hyp(o.x - b.x, gz - b.z);
    const ux = (o.x - b.x) / D, uz = (gz - b.z) / D, k = (o.bend || 0) * 2; // 横の膨らみは進行方向の右を正とする
    const lift = o.lift ?? (S.kind === 'fk' ? 1.6 + D * 0.11 : 0.4 + D * 0.055);
    return { a: [b.x, b.y, b.z], b: [(b.x + tx) / 2 - uz * k, Math.max(BR, (b.y + ty) / 2 + lift), (b.z + gz) / 2 + ux * k], c: [tx, ty, gz], ux, uz };
  }
  launch() {
    const S = this.special, b = this.ball, s = this.dir(S.team), p = S.shooter, o = S.shot;
    const gz = s * (F.HL + 0.35), D = hyp(o.x - b.x, gz - b.z);
    const sk = p.st.fin / 100, e = lerp(0.55, 0.1, sk) * (S.mode === 'draw' ? 0.6 : 1);
    const tx = o.x + this.rng.gauss() * e * 0.5, ty = Math.max(BR + 0.02, o.y + this.rng.gauss() * e * 0.35);
    const v = (S.kind === 'zone' ? 27 + sk * 7 : S.kind === 'fk' ? 21 + sk * 4 : 20 + sk * 4) * (o.speed || 1);
    const T = Math.max(0.3, (D * (1 + Math.min(0.25, Math.abs(o.bend || 0) * 0.02))) / v);
    const q = this.pathFor(o, tx, ty), ux = q.ux, uz = q.uz, bx = -uz * (o.bend || 0) * 2;
    b.path = { a: q.a, b: q.b, c: q.c, t: 0, T };
    b.fire = S.kind === 'zone';
    S.stage = 'fly'; S.ft = 0; S.T = T; S.cross = { x: tx, y: ty };
    this.setLast(p); p.cd = 0.8; this.predTick = 0; this.owner = null;
    this.setState(p, 'kick', 0.5); p.h = Math.atan2(ux, uz); p.foot = p.d.ft === 'L' ? -1 : 1;
    this.shotBy = p; this.shotAt = this.time;
    const on = Math.abs(tx) < F.GW && ty < F.GH;
    if (S.kind !== 'so') { this.stats[p.team].shots++; p.s.sh++; if (on) this.stats[p.team].on++; }
    for (const q of this.players) q.special = 0;
    if (S.kind === 'zone') this.ts = S.mode === 'save' ? 0.42 : 0.62; else this.ts = S.mode === 'save' ? (S.kind === 'so' ? 0.5 : 0.5) : 0.8;
    // キーパー
    const g = this.gkOf(1 - p.team), gs = clamp01((g.st.ref + this.lv(g.team).keeper + this.fx[g.team].gk + g.k.gk) / 100);
    if (S.mode === 'save') {
      S.gk = { user: true, r: lerp(0.62, 1.02, gs) * [1.2, 1, 0.88, 0.82, 0.77, 0.74, 0.71][this.level] * this.fx[g.team].hand * g.k.hand * (g.k.pk && S.kind !== 'zone' ? 1.18 : 1) * (S.kind === 'zone' ? 1 : 0.88) };
    } else {
      // 止められるかは、狙った所の難しさ・距離・曲がり・キーパーの力で決める。近くて隅ほど入り、遠くて甘いほど止まる
      const r = this.rng, bend = clamp01(Math.abs(o.bend || 0) / 1.8), pen = S.kind === 'pk' || S.kind === 'so', sd = Math.sign(tx) || 1;
      const q = clamp01((Math.abs(tx) - 0.4) / 2.9) * 0.75 + clamp01((ty - 0.3) / 2) * 0.25;
      let ok, ex = tx, ey = ty;
      if (pen) { // 先に飛ぶ側を決める。読みが当たっても、隅なら届かない
        const go = r.chance(0.26) ? 0 : r.chance(0.5 + gs * 0.14 + g.k.pk * 0.14) ? sd : -sd, mid = Math.abs(tx) < 1;
        ok = go === 0 ? mid || r.chance(0.12) : go === sd && !mid && r.chance(clamp(1.3 - q * 1.35, 0.05, 0.95));
        if (!ok) { ex = go === 0 ? 0 : go * r.range(1.7, 2.7); if (go === sd) ex = tx - sd * r.range(0.9, 1.3); ey = r.range(0.4, 1.5); }
      } else {
        const z = -1.2 + q * 5.6 - clamp((D - 9) / 22, 0, 1.2) * 3.5 + bend * (0.66 + curlFit(p.d, o.bend) * 0.26) - (gs - 0.78) * 4 + this.fx[p.team].line + p.k.line + (S.kind === 'fk' ? p.k.fk * 1.1 : 0);
        ok = !r.chance(1 / (1 + Math.exp(-z)));
        if (!ok) { ex = r.chance(0.25 + bend * 0.45) ? tx + bx * 0.9 - sd * r.range(0.8, 1.8) : tx - sd * r.range(1.1, 1.6); ey = ty + r.gauss() * 0.3; }
      }
      S.gk = { at: (pen ? 0.02 : lerp(0.27, 0.13, gs)) + Math.max(0, this.lv(g.team).react), ex, ey, gs, ok, done: false };
    }
    this.ev('launch', { p, k: S.kind, on, T, bend: o.bend || 0 });
  }
  specialKeeper(dt) {
    const S = this.special, g = this.gkOf(1 - S.team), K = S.gk, s = this.dir(S.team);
    if (K.user) {
      // 体は手についていく。飛んだあとも、指の動きに合わせて腕を伸ばし直す
      const a = this.saveAim || { x: 0, y: 1 }, left = S.T - S.ft, x = clamp(a.x, -F.GW, F.GW), y = clamp(a.y, 0.1, F.GH);
      if (!K.dived && left < Math.max(0.08, 0.4 * this.ts)) { K.dived = true; this.dive(g, x, y, Math.max(0.05, left), true); K.ax = a.x; K.ay = a.y; }
      else if (K.dived && left > 0) { const dx = x - g.x, sg = Math.sign(dx) || 1; g.v3 = clamp(Math.abs(dx) / 2.2, 0.12, 1) * sg; g.v4 = y; g.vx = g.v1 = clamp((Math.abs(dx) - 0.95) / Math.max(0.05, left), 0, 14) * sg; }
      if (!K.dived) { g.dx = clamp((a.x * 0.45 - g.x) * 6, -4, 4); g.dz = 0; }
      return;
    }
    if (!K.done && S.ft >= K.at) { K.done = true; if (Math.abs(K.ex - g.x) < 0.6 && K.ey < 2.1) return; this.dive(g, clamp(K.ex, -F.GW - 0.2, F.GW + 0.2), clamp(K.ey, 0.1, F.GH), Math.max(0.16, S.T - S.ft), K.ok); }
  }
  dive(g, x, y, T, force) {
    const dx = x - g.x, gs = g.st.ran / 100, lean = clamp(Math.abs(dx) / 2.2, 0.12, 1);
    const need = Math.max(0, Math.abs(dx) - lean * 1.05) / Math.max(0.12, T); // 体を倒して届かない分は横へ跳ぶ
    const sg = Math.sign(dx) || 1, vm = Math.max(1.5, (force ? 14 : lerp(4.6, 7.4, gs)) - (force ? 0 : Math.max(0, -sg * g.vx) * 0.6)); // 横へ動いている逆を突かれると、跳べない
    g.v1 = sg * Math.min(vm, need); g.v2 = 0;
    this.setState(g, 'dive', clamp(T + 0.1, 0.18, 0.6));
    g.v3 = lean * sg; g.v4 = y; // 見た目: 横倒し量と手の高さ
    g.vx = g.v1; g.vz = 0;
    this.ev('dive', { p: g });
  }
  endSpecial(scored) {
    const S = this.special; this.ts = 1; this.special = null; this.ball.fire = false;
    for (const p of this.players) p.face = null;
    if (S.kind === 'so') { this.phase = 'so'; this.pt = 0; this.pens[S.team].push(scored ? 1 : 0); this.ev('pen', { team: S.team, scored, p: S.shooter }); return; }
    if (this.phase === 'special') { this.phase = 'play'; this.pt = 0; if (this.user >= 0) this.setCtrl(this.bestDefender()); }
  }

  // ---- PK戦 ----
  startShootout() { this.pens = [[], []]; this.soTurn = 0; this.phase = 'so'; this.pt = 0; this.ev('shootout'); }
  nextPen() {
    const t = this.pens[0].length <= this.pens[1].length ? 0 : 1;
    const order = this.players.filter((p) => p.team === t && !p.gk && !p.out).sort((a, b) => b.st.fin - a.st.fin);
    this.saveAim = { x: 0, y: 1 };
    this.penalty(t, true, order[this.pens[t].length % order.length]);
  }
  penWinner() {
    const [a, b] = this.pens, sa = a.reduce((x, y) => x + y, 0), sb = b.reduce((x, y) => x + y, 0), n = 5;
    if (a.length <= n && b.length <= n) {
      if (sa > sb + (n - b.length)) return 0;
      if (sb > sa + (n - a.length)) return 1;
      if (a.length === n && b.length === n && sa !== sb) return sa > sb ? 0 : 1;
      return -1;
    }
    return a.length === b.length && sa !== sb ? (sa > sb ? 0 : 1) : -1;
  }

  // ---- ユーザー操作 ----
  setStick(x, z) {
    const m = Math.min(1, hyp(x, z)), st = this.stick;
    st.m = m; if (m > 0.02) { st.x = x / hyp(x, z); st.z = z / hyp(x, z); } else { st.x = st.z = 0; }
    if (m > 0.2) { st.lx = st.x; st.lz = st.z; st.lt = this.time; }
  }
  // パスの向き。親指はボタンとほぼ同時に離れるので、直前（押し始めからは0.3秒前まで）に倒していた向きも使う
  aimDir(t0 = this.time) { const st = this.stick; return st.m > 0.15 ? { x: st.x, z: st.z } : st.lt >= t0 - 0.3 ? { x: st.lx, z: st.lz } : { x: 0, z: 0 }; }
  // 今パスを出したら誰に渡るか（足元の輪の表示と、実際のパスの両方で使う）
  nextTarget(k) { const h = this.held, a = this.aimDir(h.through || h.pass || this.time); const X = h.through && this.heldX; k ||= X ? 'lob' : h.through ? 'through' : h.pass && this.time - h.pass > 0.32 ? 'lob' : 'ground'; return this.owner ? (k === 'lob' && this.crossTo(this.owner, a.x, a.z, X)) || this.pickTarget(this.owner, a.x, a.z, k) : null; }
  // 自分のシュートのこぼれ球が、相手ゴール前で転がっている間。ボタンは攻撃のまま（「シュート」が滑りこみに化けない）
  get rebound() { const u = this.user; return u >= 0 && this.phase === 'play' && !this.owner && this.shotT === u && this.time - this.shotAt < 3 && this.ball.z * this.dir(u) > F.HL - 16 && (!this.passTo || this.passTo.team === u); }
  // 攻撃側か（ボタン表示の切り替えに使う）
  get attacking() {
    const u = this.user; if (this.rebound) return true;
    if (this.owner) return this.owner.team === u;
    if (this.set) return this.set.team === u;
    if (this.passTo) return this.passTo.team === u;
    return this.last ? this.last.team === u && this.phase === 'play' && this.shotBy == null : true;
  }
  press(a) {
    if (this.auto) return;
    this.held[a] = this.time; if (a === 'through') this.heldX = this.crossBtn;
    if (this.phase === 'set' && this.set && this.isUser(this.set.taker)) return;
    if (this.phase !== 'play') return;
    const p = this.ctrl;
    if (a === 'zone') { if (this.canZone()) this.startZone(this.owner); return; }
    if (!p) return;
    if (this.owner === p) { if (a === 'feint') this.feint(p, this.stick.x, this.stick.z); return; }
    if (a === 'tackle') { if (this.time - (this.hadT ?? -9) > 0.35) this.slide(p); } // 奪われた直後の「シュート」が滑り込みに化けないように
    else if (a === 'switch') this.switchManual();
  }
  // fl: ボタンの上で指をはじいた向き。shoot は上=ふわりと浮かす 横=曲げる、pass は上=浮き球
  releaseBtn(a, fl = null) {
    const t0 = this.held[a]; this.held[a] = 0;
    if (!t0 && t0 !== 0) return;
    const hold = this.time - t0;
    if (this.phase === 'set' && this.set && this.isUser(this.set.taker)) { if (a === 'pass') this.takeSet('ground'); else if (a === 'through' || a === 'shoot') this.takeSet('lob'); return; }
    if (this.phase !== 'play') return;
    const o = this.owner; if (a === 'press' && hold < 0.22 && this.ctrl) this.poke(this.ctrl); // 短く押すと足を出し、押しつづけると寄せる
    if (o?.gk && this.isUser(o)) { if (a !== 'zone' && a !== 'feint' && t0 >= this.time - o.holdT) keeperOut(this, o, a, hold, this.aimDir(t0)); return; } // 取る前から押していたボタンでは出さない
    const p = this.ctrl;
    if (!p) return;
    const power = clamp(hold / 0.75, 0, 1);
    if (this.owner === p) {
      if (p.pend) return;
      if (a === 'shoot') { const f = fl && (fl.y < -0.5 ? { fl: 'chip' } : Math.abs(fl.x) > 0.5 ? { fl: 'curve', fx: Math.sign(fl.x) } : null), sweet = !f && Math.abs(power - SWEET) < this.sweetW(p); p.pend = { t: 0.07, fn: () => this.shoot(p, Math.max(0.18, power), this.stick.x, this.stick.z, { sweet, ...f }) }; }
      else if (a === 'pass' || a === 'through') { const X = a === 'through' && this.heldX, k = X ? 'lob' : a === 'through' ? a : hold > 0.32 || fl?.y < -0.5 ? 'lob' : 'ground', d = this.aimDir(t0), to = (k === 'lob' && this.crossTo(p, d.x, d.z, X)) || this.pickTarget(p, d.x, d.z, k); p.pend = { t: 0.03, fn: () => this.pass(p, d.x, d.z, k, to) }; } // 向きと相手は離した瞬間に決める
      return;
    }
    // ボールが来る前に押しておくとダイレクト
    if (!this.owner && (a === 'shoot' || a === 'pass' || a === 'through') && (this.passTo === p || this.rebound)) { const d = this.aimDir(t0); this.queue = { k: a, power, t: this.time + 1.1, at: this.time, x: d.x, z: d.z, ...(a === 'shoot' && fl && Math.abs(fl.x) > 0.5 ? { fl: 'curve', fx: Math.sign(fl.x) } : {}) }; }
  }
  // 芯の幅。やさしい難度ほど広い
  sweetW() { return 0.055 + this.aid * 0.03; }
  charge() { const t = this.held.shoot; return t && this.owner && this.ctrl === this.owner && this.phase === 'play' ? clamp((this.time - t) / 0.75, 0, 1) : 0; }

  // ---- 記録 ----
  snap(a) {
    let k = 0;
    for (const p of this.players) {
      a[k] = p.x; a[k + 1] = p.y; a[k + 2] = p.z; a[k + 3] = p.h; a[k + 4] = p.spd; a[k + 5] = p.phase;
      a[k + 6] = STATE_ID[p.state]; a[k + 7] = p.t; a[k + 8] = p.lean; a[k + 9] = p.state === 'dive' ? p.v3 : p.state === 'cele' || p.state === 'sad' ? p.v1 : p.state === 'kick' || p.state === 'pass' || p.state === 'volley' || p.state === 'over' ? p.foot : p.feint > 0 ? p.feint + 10 * (1 + SHOW.indexOf(p.skl)) : p.feint; a[k + 10] = p.state === 'dive' ? p.v4 : p.dur; a[k + 11] = p.out ? 1 : 0;
      k += SNAP_P;
    }
    const b = this.ball;
    a[k] = b.x; a[k + 1] = b.y; a[k + 2] = b.z; a[k + 3] = b.fire ? 2 : hyp(b.vx, b.vz) > 17 || (this.shotInfo?.sweet && this.time - this.shotAt < 1.2 && !this.owner) ? 1 : 0;
  }
  // 選手採点
  ratings() {
    for (const p of this.players) {
      const s = p.s, w = this.score[p.team] - this.score[1 - p.team];
      s.r = clamp(6 + s.g * 1.1 + s.a * 0.7 + s.tk * 0.14 + s.po * 0.035 - (s.pa - s.po) * 0.05 + s.sv * 0.35 + (s.sh - s.g) * 0.03 + clamp(w, -2, 2) * 0.2 - p.yellow * 0.4 - (p.gk ? this.score[1 - p.team] * 0.2 : 0), 3.5, 10);
    }
    return this.players.slice().sort((a, b) => b.s.r - a.s.r);
  }
}
const smoothPow = (p) => Math.pow(clamp01(p), 1.25);
export const STATES = ['run', 'kick', 'pass', 'head', 'trap', 'slide', 'fall', 'dive', 'hold', 'throwin', 'throw', 'cele', 'sad', 'volley', 'over', 'divehead'];
const STATE_ID = Object.fromEntries(STATES.map((s, i) => [s, i]));
export { SNAP_P, SNAP_B };
