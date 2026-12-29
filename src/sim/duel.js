// ゴール前の読み合い。両チームのキーパーと打ち手に、同じように効く
// キーパーは1対1で「出る」か「残る」かを選ぶ。出れば角度は狭まるが、頭上と切り返しに弱い。残れば頭上には強いが、隅が空く
import { clamp, clamp01, hyp, lerp } from '../core/math.js';
import { F } from './ball.js';

// 攻める側がこの試合で見せた手。新しいものほど重い。L,R=打った側(x) chip=浮かせた cut=キーパーを切り返した
export const freshTell = () => ({ L: 0, R: 0, chip: 0, cut: 0 });
export function tell(m, t, k) { const a = m.tell[t]; if (k === 'L' || k === 'R') { a.L *= 0.72; a.R *= 0.72; a.chip *= 0.8; a.cut *= 0.88; } a[k] += 1; }
// 同じ側へ続けて打たれると、そちらへ寄って構える。-1..1（寄りは目に見える。逆の隅が空く）
export const leanOf = (m, g) => { const a = m.tell[1 - g.team]; return clamp((a.R - a.L) / (a.R + a.L + 0.8), -1, 1) * clamp01((a.R + a.L - 0.9) / 1.2); };

// 1対1の構えを選ぶ。打ち手が近づいたときに、もう一度だけ選び直す
export function stance(m, g, own, D, gs) {
  const near = D < 9 ? 1 : 0;
  if (g.duel1 !== own || m.time - (g.duelT ?? -9) > 0.6) { g.duel1 = own; g.near1 = near; g.plan = ''; }
  g.duelT = m.time;
  if (!g.plan || near > g.near1) {
    g.near1 = near; const a = m.tell[1 - g.team], rush = clamp(0.5 + (g.y0.out - 1) * 0.5 + g.k.rush * 0.2 + ((a.L + a.R) * 0.05 - a.chip * 0.26 - a.cut * 0.16) * lerp(0.5, 1, gs), 0.1, 0.88);
    if (!g.plan || m.rng.chance(0.45)) g.plan = m.rng.chance(rush) ? 'rush' : 'stay';
  }
  return g.plan === 'rush' ? clamp(D * 0.55, 1.6, 5.2) : clamp(D * 0.15, 0.9, 1.8);
}
// 出てきたキーパーの目の前で切り返すと、体を投げ出して釣られる。見慣れた手には釣られにくい
export function bite(m, g, own, d) {
  if (own.feint <= 0) { g.bit = false; return false; }
  if (g.bit || d > 3.8 || d < 0.7) return false;
  g.bit = true; const a = m.tell[own.team], ok = m.rng.chance(clamp((g.plan === 'rush' ? 0.86 : 0.12) - a.cut * 0.2 + (own.st.dri - 72) * 0.004, 0.05, 0.92)); tell(m, own.team, 'cut');
  if (!ok) return false;
  const sd = Math.sign(own.vx) || (m.rng.chance(0.5) ? 1 : -1); m.dive(g, g.x - sd * 1.5, 0.35, 0.3); g.cd = 0.5; own.prot = Math.max(own.prot, 0.6);
  m.atk[own.team].beats++; m.addGauge(own.team, 0.05); m.ev('beat', { p: own }); return true;
}
// 自動の打ち手も、キーパーの構えを見て手を選ぶ
export function pickFinish(m, p, g) {
  const s = m.dir(p.team), D = hyp(p.x, s * F.HL - p.z), out = Math.abs(g.z - s * F.HL), k = clamp01((p.st.sht - 45) / 50);
  return out > 3 && D > 6.5 && D < 14 && D - out > 3 && m.rng.chance(0.2 + k * 0.35) ? { fl: 'chip' } : {};
}
export function dodgeKeeper(m, p, g) { const d = hyp(g.x - p.x, g.z - p.z); return g.plan === 'rush' && d < 3.6 && d > 1.3 && p.feint < -0.8 && g.state === 'run' && m.time - (g.duelT ?? -9) < 0.1 && m.rng.chance(0.15 + p.st.dri / 250); }
