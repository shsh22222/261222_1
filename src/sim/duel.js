// ゴール前の読み合い。両チームのキーパーと打ち手に、同じように効く
// キーパーは1対1で「出る」か「残る」かを選ぶ。出れば角度は狭まるが、頭上と切り返しに弱い。残れば頭上には強いが、隅が空く
import { clamp, clamp01, hyp, lerp } from '../core/math.js';
import { F } from './ball.js';

// 攻める側がこの試合で見せた手。新しいものほど重い。L,R=打った側(x) chip=浮かせた cut=キーパーを切り返した wing=サイドの深い所から折り返した
export const freshTell = () => ({ L: 0, R: 0, chip: 0, cut: 0, wing: 0, spot: [0, 0, 0, 0] });
export function tell(m, t, k) { const a = m.tell[t]; if (k === 'L' || k === 'R') { a.L *= 0.72; a.R *= 0.72; a.chip *= 0.8; a.cut *= 0.88; a.wing *= 0.85; } a[k] += 1; }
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
// サイドの深い所で持たれたとき。ニアの柱に付く(post)か、折り返しを止めに中へ出る(mid)か。付けば中が空き、出ればニアが空く
export const wide = (x, z, s) => Math.abs(x) > 5 && Math.abs(x) > (F.HL - z * s) * 0.9 && F.HL - z * s < 13;
export function wingStance(m, g, own, gs) {
  if (g.wing1 !== own || m.time - (g.wingT ?? -9) > 0.8) { const a = m.tell[1 - g.team]; g.wing1 = own; g.plan = m.rng.chance(clamp(0.35 + (a.wing * 0.2 - (a.L + a.R) * 0.1) * lerp(0.6, 1, gs), 0.12, 0.85)) ? 'mid' : 'post'; }
  g.wingT = m.time; return g.plan === 'mid' ? [0.5, 4] : [2.55, 0.55];
}
// コーナーの入り場所。0正面 1ニア 2ファー 3外。守る側は人が足りず、必ず1か所が手薄になる。よく狙われた所ほど、手薄にはしない
export const SPOTS = [[-1.5, 6.2], [2.8, 4.6], [-4.6, 7.6], [0.6, 12]];
export function cornerGap(m, t) { const w = m.tell[t].spot.map((v, i) => [0.4, 1, 1, 0.7][i] / (1 + v * 2.2)); let u = m.rng.next() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < 4; i++) { u -= w[i]; if (u < 0) return i; } return 0; }
export function cornerAimed(m, t, x, z, sx) { const s = m.dir(t), n = SPOTS.map(([a, d], i) => [hyp(x - a * sx, F.HL - z * s - d), i]).sort((a, b) => a[0] - b[0])[0][1], a = m.tell[t].spot; for (let i = 0; i < 4; i++) a[i] *= 0.7; a[n] += 1; }
// 決まらなかったときに、いちばん効いていた理由。save は止められたとき、miss は外れたとき。なければ空
export function whyNot(m, p, o) {
  const g = m.gkOf(1 - p.team), s = m.dir(p.team), body = o.over > 0.2 ? '力みすぎ' : o.press > 0.6 || o.facing > 1.4 ? '体勢が悪い' : '', zz = F.HL - p.z * s, gap = Math.abs(g.z - s * F.HL);
  const read = o.chip ? (gap < 3 ? '残られた' : '') : g.plan === 'post' && g.wing1 === p && o.x * p.x > 0 ? 'ニアを消された' : Math.sign(o.x) * leanOf(m, g) > 0.4 ? '同じ側を読まれた' : '';
  const far = o.D > 19 ? '遠い' : Math.abs(p.x) > 5 && Math.abs(p.x) > zz * 1.1 ? '角度がない' : '';
  return { save: read || body || far, miss: body || far };
}
// 打った瞬間、近くの味方2人が、はじかれそうな所（打った側と正面）へ詰める
export function crash(m, p, tx) {
  const s = m.dir(p.team), sd = Math.sign(tx) || 1, c = m.players.filter((q) => q.team === p.team && q !== p && !q.gk && !q.out && q.stun <= 0 && q.role !== 'DF' && q.en > 0.2 && F.HL - q.z * s < 20);
  for (const [x, d] of [[sd * 4, 4.5], [-sd * 1, 7.5]]) { c.sort((a, b) => hyp(a.x - x, F.HL - a.z * s - d) - hyp(b.x - x, F.HL - b.z * s - d)); const q = c.shift(); if (!q) return; q.run = 1.5; q.runX = x; q.runZ = s * (F.HL - d); q.sup = 0; q.follow = m.time + 2; }
}
// 自動の打ち手も、キーパーの構えを見て手を選ぶ
export function pickFinish(m, p, g) {
  const s = m.dir(p.team), D = hyp(p.x, s * F.HL - p.z), out = Math.abs(g.z - s * F.HL), k = clamp01((p.st.sht - 45) / 50);
  return out > 3 && D > 6.5 && D < 14 && D - out > 3 && m.rng.chance(0.2 + k * 0.35) ? { fl: 'chip' } : {};
}
export const nearOpen = (m, p, g) => g.plan === 'mid' && g.wing1 === p && m.time - g.wingT < 0.3 && Math.abs(g.z) < F.HL - 2.2 && Math.abs(p.x) < 11;
export function dodgeKeeper(m, p, g) { const d = hyp(g.x - p.x, g.z - p.z); return g.plan === 'rush' && d < 3.6 && d > 1.3 && p.feint < -0.8 && g.state === 'run' && m.time - (g.duelT ?? -9) < 0.1 && m.rng.chance(0.15 + p.st.dri / 250); }
