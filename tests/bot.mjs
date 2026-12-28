// 人間の操作をまねる簡単なボット（スティックとボタンだけを使う）
import { hyp } from '../src/core/math.js';
import { F } from '../src/sim/match.js';
export class Bot {
  constructor(m, o = {}) { this.m = m; this.skill = o.skill ?? 0.6; this.t = 0; this.wait = 0; this.pressing = null; this.save = o.save ?? 0.6; this.draw = o.draw ?? 0.7; this.r = m.rng; }
  tap(a, hold = 0) { this.m.press(a); this.pressing = { a, until: this.m.time + hold }; }
  // 人の手: 着弾点が見えてから反応が遅れ、指の速さにも限りがある
  hand(S, dt) {
    const m = this.m, r = this.r, k = this.save;
    if (S !== this.sS) { this.sS = S; this.hx = m.saveAim?.x ?? 0; this.hy = 1; this.see = 0; this.e1 = [r.gauss() * 1.5, r.gauss() * 0.6]; this.e2 = [r.gauss() * (1 - k * 0.65), r.gauss() * (0.62 - k * 0.36)]; }
    if (S.stage !== 'fly') return;
    const mark = S.mark ?? [0.12, 0.25, 0.42, 0.58, 0.7, 0.74, 0.78][m.level]; if (S.ft / S.T >= mark) this.see += dt;
    const known = this.see > 0.5 - k * 0.2, e = known ? this.e2 : this.e1, tx = S.cross.x + e[0], ty = S.cross.y + e[1], d = hyp(tx - this.hx, ty - this.hy), v = Math.min(d, (6 + k * 7) * dt);
    if (d > 0.01) { this.hx += ((tx - this.hx) / d) * v; this.hy += ((ty - this.hy) / d) * v; }
    m.saveAim = { x: this.hx, y: this.hy };
  }
  step(dt) {
    const m = this.m, u = m.user, s = m.dir(u);
    this.t += dt; this.wait -= dt;
    if (this.pressing) { if (m.time >= this.pressing.until) { m.releaseBtn(this.pressing.a); this.pressing = null; } return; }
    const S = m.special;
    if (S) {
      if (S.stage === 'aim' && S.mode === 'draw' && S.rt > 0.8) { let a = m.aiTarget(this.draw); for (let i = 0; i < 3 && m.wallOn(a); i++) a = m.aiTarget(this.draw); m.fire({ x: a.x, y: a.y, bend: a.bend }); }
      if (S.mode === 'save') this.hand(S, dt);
      return;
    }
    if (this.wait > 0) return;
    this.wait = 0.24 - this.skill * 0.12;
    const p = m.ctrl;
    if (m.phase === 'set' && m.set && m.set.ready && m.isUser(m.set.taker)) { m.setStick(this.r.range(-0.5, 0.5), s * 0.6); this.tap(m.set.type === 'corner' ? 'shoot' : 'pass', 0.05); return; }
    if (!p || m.phase !== 'play') return;
    if (m.owner === p) {
      if (p.gk) { m.setStick(this.r.range(-1, 1), s); this.tap('pass', 0.05); return; }
      if (m.canZone() && this.r.chance(0.5)) { m.press('zone'); m.releaseBtn('zone'); return; }
      const D = hyp(p.x, s * F.HL - p.z), no = m.nearestOpp(p.x, p.z, u, true);
      if (D < 17 && this.r.chance(0.5)) { const g = m.gkOf(1 - u); m.setStick((g.x > 0 ? -1 : 1) * 0.35 - p.x / 20, s); this.tap('shoot', 0.25 + this.r.next() * 0.25); return; }
      if (no.d < 2 && this.r.chance(0.25)) { m.press('feint'); m.releaseBtn('feint'); return; }
      if (no.d < 2.8 && this.r.chance(0.6)) { const q = m.mates(p).filter((q) => !q.gk && (q.z - p.z) * s > -8).map((q) => ({ q, v: m.laneSafety(p.x, p.z, q.x, q.z, u) + (q.z - p.z) * s * 0.03 })).sort((a, b) => b.v - a.v)[0]; if (q) { const dx = q.q.x - p.x, dz = q.q.z - p.z, d = hyp(dx, dz); m.setStick(dx / d, dz / d); this.tap(this.r.chance(0.2) ? 'through' : 'pass', 0.05); return; } }
      const dx = -p.x * 0.4 + (no.d < 4 ? Math.sign(p.x - no.p.x) * 6 : 0), dz = s * 10, d = hyp(dx, dz); m.setStick(dx / d, dz / d);
    } else {
      const b = m.ball, dx = b.x + b.vx * 0.3 - p.x, dz = b.z + b.vz * 0.3 - p.z - s * 0.4, d = hyp(dx, dz) || 1;
      m.setStick(dx / d, dz / d);
      if (m.owner && m.owner.team !== u && d < 2.6 && this.r.chance(0.12)) this.tap('tackle', 0.02);
    }
  }
}
