// はじめての練習: 1つずつ体で覚える
import { F } from '../sim/match.js';
import { audio } from '../audio/audio.js';
import { hyp } from '../core/math.js';

const STEPS = [
  { t: '左手で走る', s: '画面の左側に触れて動かす。大きく倒すと全力疾走。光る輪へ3回走ろう', n: 3 },
  { t: 'パス', s: '出したい味方の方へ倒して「パス」。3本通そう。長押しで浮き球になる', n: 3 },
  { t: 'シュート', s: '「シュート」を押して力をため、離すと蹴る。倒した方向の隅へ飛ぶ。1点決めよう', n: 1 },
  { t: 'ボールを奪う', s: '相手へ向かって走ると体を寄せる。「プレス」を押しつづけると追い、橙の輪が締まるほど相手が慌てる。黄色い輪が出たら短く押すと足を出す。1回奪おう', n: 1 },
  { t: '必殺シュート「一蹴」', s: '光る「一蹴」を押すと時間が止まる。ボールから味方を通し、ゴールまで1本の線を描こう', n: 1 },
  { t: 'ゴールを守る', s: 'シュートが枠に飛ぶと時間がゆるむ。指をすべらせ、グローブを黄色い輪に重ねよう', n: 1 },
];
export class Tutorial {
  constructor(done) { this.i = -1; this.done = done; this.k = 0; this.w = 0; }
  init(p) { this.p = p; const m = (this.m = p.m), gk = m.gkOf(1); m.noGauge = true; gk.st = { ...gk.st, gk: 1, ref: 1, hnd: 1, ran: 1, rsh: 1, spd: 20, acc: 20, top: 20 }; // 練習のキーパーは甘め
    for (const q of m.players) if (q.team === 1 && !q.gk && q.idx > 2) { q.out = true; q.x = q.z = -99; } this.next(); }
  next() {
    this.i++; this.k = 0; this.w = 0; if (this.i >= STEPS.length) { this.p.hud.coach(null); this.done(); return; }
    this.p.hud.wipe(0); this.setup(); this.show(); audio.play('up');
  }
  show() { const s = STEPS[this.i]; this.p.hud.coach(`${this.i + 1}/${STEPS.length}　${s.t}`, s.s, this.k / s.n); }
  setup() {
    const m = this.m, i = this.i; this.shot = 0; this.redo = 0; this.lost = 0; m.special = null; m.ts = 1; m.set = null; m.kickoff(0); m.phase = 'play'; m.pt = 1; m.gauge[0] = 0; const d = m.players.filter((q) => q.team === 1 && !q.gk && !q.out), me = m.players[5];
    d.forEach((q, j) => { q.x = j ? 14 : -14; q.z = -26; }); const give = (p, x, z) => { p.x = x; p.z = z; p.vx = p.vz = 0; m.ball.reset(x, z); m.owner = p; m.last = p; if (p.team === 0) m.setCtrl(p); };
    this.freeze = i < 2; if (i === 0) { give(me, 0, 12); this.mark(); } if (i === 1) give(me, 0, 8); if (i === 2) { give(me, 2, -19); d.forEach((q) => { q.z = 10; }); } if (i === 3) { give(d[0], 0, 0); d[0].prot = 0.8; me.x = 1; me.z = 8; m.setCtrl(me); } if (i === 4) { give(me, 3, -13); m.gauge[0] = 1; } if (i === 5) { const q = d[0]; m.players.forEach((o) => { if (o.team === 0 && !o.gk) o.z = -8; }); give(q, m.rng.range(-4, 4), 19); q.prot = 9; q.h = 0; me.x = 6; me.z = 8; m.setCtrl(me); this.kick = this.tried ? 1.1 : 2; this.tried = 1; this.idle = 0; m.saveEnd = -99; m.saveAim = null; m.gkOf(0).x = 0; m.gkOf(0).z = F.HL - 1.2; }
    m.cut(); this.p.view.mode = 'play'; this.p.view.rig.cut();
  }
  mark() { const s = [[-9, 4], [10, -6], [0, -18]][this.k] || [0, 0]; this.tx = s[0]; this.tz = s[1]; }
  hit() { this.k++; audio.play('star'); this.show(); if (this.k >= STEPS[this.i].n) { this.w = 1.3; this.p.hud.popup('できた！'); } }
  event(e, m) {
    if (this.w || this.i < 0) return; const i = this.i;
    if (i === 1 && e.type === 'passok' && e.p.team === 0) this.hit();
    if (i === 2 && e.type === 'goal' && e.team === 0) this.hit();
    if (i === 3 && (e.type === 'steal' || e.type === 'tackle' || e.type === 'intercept') && e.p.team === 0) this.hit();
    if (i === 4 && e.type === 'goal' && e.team === 0) this.hit();
    if (i === 4 && e.type === 'launch') this.shot = 0.001;
    if (i === 5) { if (e.type === 'save' && e.p.team === 0) this.hit(); else if (e.type === 'goal' || e.type === 'miss' || e.type === 'post' || e.type === 'block') this.redo = 1.6; }
    if (i === 2 && e.type === 'miss') this.redo = 1;
  }
  afterGoal() { if (this.w) { this.w = 0.01; } else this.setup(); this.redo = 0; return true; }
  tick(dt) {
    const m = this.m, v = this.p.view; if (this.i < 0 || this.i >= STEPS.length || this.p.state === 'goal' || this.p.state === 'replay') return;
    if (this.w) { this.w -= dt; if (this.w <= 0) this.next(); return; }
    if (this.redo > 0 && (this.redo -= dt) <= 0) { this.setup(); return; }
    // 撃ったあと決まらなければ、同じ場面をもう一度
    if (this.shot && !m.special && (this.shot += dt) > 1.3) { this.setup(); return; }
    if (this.i === 5 && m.special?.gk) m.special.gk.auto = false; // 練習では自分の指で止める
    // ゴールを守る: 相手は立ち止まって構え、必ず枠の中へ打つ
    if (this.i === 5 && this.kick > 0) {
      const q = m.owner; for (const o of m.players) if (!o.gk) { o.dx = o.dz = o.vx = o.vz = 0; o.think = 1; }
      if ((this.kick -= dt) <= 0) { if (q?.team !== 1) this.setup(); else { m.rng.gauss = () => 0; m.shoot(q, 0.4, 0, 0, { x: m.rng.pick([-1, 1]) * m.rng.range(1.7, 2.5), y: m.rng.range(0.6, 1.5), curl: 0 }); delete m.rng.gauss; } }
    }
    if (this.i === 5 && !m.special && !this.redo && this.kick <= 0 && m.phase === 'play' && (this.idle = (this.idle || 0) + dt) > 2.5) { this.idle = 0; this.setup(); return; }
    m.gauge[1] = 0; if (this.i !== 4) m.gauge[0] = 0; else if (!m.special && m.phase === 'play') m.gauge[0] = 1;
    if (this.i === 0) { v.k.place(v.k.land, this.tx, this.tz); v.k.land.rotation.set(0, 0, 0); v.k.land.scale.setScalar(2 + Math.sin(performance.now() / 150) * 0.15); v.k.land.material.color.set('#ffd23e'); if (m.ctrl && hyp(m.ctrl.x - this.tx, m.ctrl.z - this.tz) < 2.2) { this.hit(); this.mark(); } }
    // ボールを失ったり外に出たらやり直し
    if (this.i !== 3 && this.i !== 5 && ((m.owner && m.owner.team === 1) || m.phase === 'out' || m.phase === 'set')) { this.lost = (this.lost || 0) + dt; if (this.lost > 0.7) { this.lost = 0; this.setup(); } } else this.lost = 0;
    if (this.i === 3 && (m.phase === 'out' || m.phase === 'set' || (m.owner && m.owner.gk))) this.setup();
    if (this.i < 2) for (const q of m.players) if (q.team === 1) { q.dx = q.dz = 0; q.vx *= 0.8; q.vz *= 0.8; }
  }
}
