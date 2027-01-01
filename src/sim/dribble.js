// 球を持つ選手の1対1。相手の足の向き（重心）の逆を突く、ためてから一気に出る、足をさらさせて飛びこませる
import { clamp, clamp01, hyp, invLerp, lerp, wrapAngle } from '../core/math.js';

import { SKILL } from './skill.js';
const STEP = SKILL.step;
const hidden = (p) => p.feint > 0 || p.stun > 0;
// q の重心が、(dx,dz) と逆の側へ流れている度合い -1〜1。+なら逆を突ける、-なら待ちかまえている側へ行くことになる
export function wrong(q, p, dx, dz) {
  const x = q.x - p.x, z = q.z - p.z, d = hyp(x, z) || 1, l = (dx * z - dz * x) / d, v = (q.vx * z - q.vz * x) / d;
  return Math.abs(l) < 0.2 ? 0 : clamp((-v * Math.sign(l)) / 3.2, -1, 1) * clamp01(Math.abs(l) * 1.6);
}
// 足が出ない間。踏みこんだ足と逆へ動かれた選手は、体が流れて向きを変えられない
export const sway = (m, q) => (q.swayT > m.time ? 0.2 : 1);
// 続けて同じ相手をだますほど、効かなくなる
const fool = (m, q, sec) => { const n = Math.max(0, (q.fool || 0) - (m.time - (q.foolAt ?? -99)) * 0.3); q.fool = n + 1; q.foolAt = m.time; q.swayT = m.time + sec / (1 + n * 0.8); return n; };

// 毎コマ、球を持つ選手の動きを整える。w=[行きたい速さx, z]。返すのは加速の倍率
export function carry(m, p, dx, dz, dt) {
  const want = hyp(dx, dz), v = p.spd, V = m.vmax(p), dri = (p.st.acc * 0.7 + p.st.tec * 0.3) / 100; let a = lerp(0.72, 1.2, dri); const own = m.user < 0 || m.isUser(p) ? 1 : 0.45; // 相手の揺さぶりは控えめに。何もできずに置き去りにはされない
  // 切り返し: スピードに乗って70度より大きく向きを変えた瞬間。追ってくる相手の足が、もとの向きへ流れる
  if (v > 3.6 && want > 2.5 && m.time > (p.cutT || 0) && p.vx * dx + p.vz * dz < 0.34 * v * want) {
    p.cutT = m.time + (m.isCtrl(p) ? 0.55 : 1.5); p.cutAt = m.time; // 自動の選手は、向きを細かく直すので間を空ける
    const ux = dx / want, uz = dz / want;
    for (const q of m.players) {
      if (q.team === p.team || q.gk || q.out || q.state !== 'run' || hidden(q)) continue; const x = q.x - p.x, z = q.z - p.z, d = hyp(x, z); if (d > 3.6) continue;
      const w = Math.max(wrong(q, p, ux, uz), invLerp(0.2, 0.9, -(q.vx * ux + q.vz * uz) / Math.max(4.5, hyp(q.vx, q.vz))) * 0.9); // 逆へ流れている、または、こちらの新しい向きと逆へ走っている
      if (w > 0.35) fool(m, q, own * (0.14 + 0.34 * w) * clamp(1 + (p.st.fnt - q.st.rea) / 110, 0.55, 1.5));
    }
  }
  if (m.time - (p.cutAt ?? -9) < 0.3) a *= lerp(1, 1.5, dri);
  // ため: ゆっくり運んでから全力に切り替えると、最初の数歩だけ一気に出る
  if (v < V * 0.92 && want < V * 0.94) p.coil = Math.min(0.5, (p.coil || 0) + dt);
  else if (p.coil > 0.28 && want > V && p.en > 0.12) {
    p.coil = 0; p.goT = m.time + 0.75; p.en -= 0.05;
    for (const q of m.players) if (q.team !== p.team && !q.gk && !q.out && q.state === 'run' && !hidden(q)) { const x = q.x - p.x, z = q.z - p.z, d = hyp(x, z); if (d < 3.4 && (x * dx + z * dz) / (d * want) < 0.86) fool(m, q, own * 0.34 * clamp(1 + (p.st.acc - q.st.acc) / 60, 0.5, 1.6)); } // まっすぐ正面へ出ても、相手の体にぶつかるだけ
  } else p.coil = Math.max(0, (p.coil || 0) - dt * 2);
  if (m.time < (p.goT || 0)) a *= 1.7;
  return a;
}
export const goUp = (m, p) => (m.time < (p.goT || 0) ? 1.05 + p.st.acc * 0.0011 : 1);
// 走る球の離れ方(m)。うまい選手は細かく触り、苦手な選手は前へ流れて空きやすい
export const touchLen = (p) => lerp(0.68, 0.28, p.st.tec / 100);

// 「かわす」が決まる見込み 0〜1。相手の足の向きと逆なら決まり、同じ側なら読まれる。止まって待つ相手には決まりにくい
export function feintOdds(m, p, q, d, dx, dz, up, K = STEP) {
  const w = hyp(dx, dz) > 0.2 ? wrong(q, p, dx, dz) : 0;
  return clamp(K.at + w * (w > 0 ? 0.42 : 0.36) * K.wrong + m.rash(q, p) * K.rash + clamp01((hyp(q.vx, q.vz) - 1.5) / 4.5) * K.run * (1 - m.rash(q, p) * 0.6) + up + (p.st.fnt - q.st.rea) / 150 + (1.6 - d) * 0.1, 0.06, 0.96);
}
// 自動で動く選手が、かわす向きを選ぶ。うまいほど、相手の足の向きを見ている
export function feintSide(m, p, q) { const a = Math.atan2(q.x - p.x, q.z - p.z), s = m.rng.chance(0.5) ? 1 : -1, see = m.rng.chance((p.st.fnt / 130) * (m.user < 0 || m.isUser(p) ? 1 : 0.1)), w = wrong(q, p, Math.sin(a + s * 0.9), Math.cos(a + s * 0.9)); return a + (see && w < 0 ? -s : s) * 0.9; }

// 体で隠す: 相手と球のあいだに体が入っている
export const hides = (o, q, b) => { const x = b.x - o.x, z = b.z - o.z, u = q.x - o.x, w = q.z - o.z; return x * u + z * w < -0.15 * hyp(x, z) * hyp(u, w); };
// 誘い: 自動で寄せる選手は、球が足から離れるのを見ると踏みこんで足を出す。踏みこみが見えてから球を足元へ引けば空振りし、置いていける
export function bait(m, o, bare, dt) {
  if (bare < 0.55) return;
  for (const p of m.players) {
    if (p.team === o.team || !p.presser || p.gk || p.poke || p.stun > 0 || p.tackleCd > 0 || p.swayT > m.time || p.state !== 'run' || m.isUser(p)) continue; // 自分の味方は、勝手に飛びこんで抜かれない
    const x = m.ball.x - p.x, z = m.ball.z - p.z, d = hyp(x, z), lv = m.lv(p.team); if (d < 0.8 || d > 2 || ((o.vx - p.vx) * -x + (o.vz - p.vz) * -z) / d > 5.5 || hides(o, p, m.ball) || !m.rng.chance(dt * 3.5 * lv.steal)) continue;
    const w = 0.24 + lv.lag * 0.25; p.poke = { t: -w, b: 0, w }; m.setState(p, 'pass', w + 0.24); p.foot = 1; p.face = null; return;
  }
}
