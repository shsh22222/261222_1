// 「かわす」の技。倒す向きと相手の位置で、出る技が変わる。同じ技を続けるほど読まれ、違う技に変えると効く
import { clamp, hashStr, hyp, wrapAngle } from '../core/math.js';

// at 決まりやすさの土台 / rash 突っこんでくる相手への効き / wrong 足の向きの逆を突いたときの効き / run 走っている相手への効き
// sec 決まったとき相手が止まる秒 / v 動き出しの速さ / prot 決まったあと奪われない秒 / lose 読まれたとき止まる秒 / zip 抜けたあと足が速い秒 / en 使う体力
export const SKILL = {
  step: { name: 'またぎ', how: '相手の斜め前へ', at: 0.42, rash: 0.24, wrong: 1, run: 0, sec: 0.75, v: 1, prot: 0, lose: 0.35, zip: 0, en: 0.12 },
  nut: { name: '股抜き', how: '相手へまっすぐ', at: 0.35, rash: 0.36, wrong: 0.6, run: 0, sec: 1, v: 1.06, prot: 0.2, lose: 0.45, zip: 0.7, en: 0.12 },
  side: { name: 'ダブルタッチ', how: '相手の真横へ', at: 0.42, rash: 0.34, wrong: 0.9, run: 0, sec: 0.62, v: 0.95, prot: 0.3, lose: 0.32, zip: 0, en: 0.11 },
  roll: { name: 'ルーレット', how: '相手に背を向ける方へ', at: 0.5, rash: 0.16, wrong: 0.3, run: 0.1, sec: 0.55, v: 0.85, prot: 0.55, lose: 0.28, zip: 0, en: 0.16 },
  drag: { name: '引き技', how: '倒さずに', at: 0.34, rash: 0.14, wrong: 0, run: 0.37, sec: 0.72, v: 0.12, prot: 0.35, lose: 0.3, zip: 0, en: 0.08 },
};
export const KINDS = Object.keys(SKILL);
const AID = { nut: 'nut', roll: 'spin', drag: 'sole' }; // 特技が効く技

// いちばん近い相手 q への向きと、倒した向きの開きで技を選ぶ。まわりに相手がいなければ、またぎ
export function kindOf(p, q, dx, dz) {
  if (hyp(dx, dz) < 0.2) return 'drag'; if (!q) return 'step';
  const a = Math.abs(wrapAngle(Math.atan2(dx, dz) - Math.atan2(q.x - p.x, q.z - p.z)));
  return a < 0.4 ? 'nut' : a < 1.15 ? 'step' : a < 2.05 ? 'side' : 'roll';
}
// 得意技。選手ごとに1つ、名前から決まり、ずっと変わらない
const W = { DF: [5, 1, 3, 3, 4], MF: [3, 2, 3, 4, 4], FW: [4, 4, 4, 2, 2] };
export function bestKind(d) { if (d.pos === 'GK') return null; for (const k in AID) if (d.tr?.includes(AID[k])) return k; const w = W[d.pos] || W.MF; let u = hashStr('skill' + d.name + d.pos) % w.reduce((a, b) => a + b, 0); for (let i = 0; i < 5; i++) if ((u -= w[i]) < 0) return KINDS[i]; return 'step'; }
// 得意技と特技の上乗せ
export const flair = (p, k) => (p.sk === k ? 0.07 : 0) + (AID[k] && p.k[AID[k]] ? 0.13 : 0);
// 自動で動く選手の倒す向き。ふだんは a（またぎ）、ときどき得意技を出す
export function aiTurn(m, p, q, a) {
  if (p.sk === 'step' || !m.rng.chance(0.4)) return [Math.sin(a), Math.cos(a)]; if (p.sk === 'drag') return [0, 0];
  const b = Math.atan2(q.x - p.x, q.z - p.z), c = b + Math.sign(wrapAngle(a - b) || 1) * { nut: 0.1, side: 1.5, roll: 2.3 }[p.sk]; return [Math.sin(c), Math.cos(c)];
}
// 技のあいだの球の位置 [前, 横, 高さ]。u は 0→1
export function ballAt(k, u) {
  const s = Math.sin(clamp(u, 0, 1) * Math.PI), w = Math.sin(u * Math.PI * 2);
  return k === 'nut' ? [0.45 + s * 1.5, 0, 0] : k === 'side' ? [0.4, w * 0.62, 0] : k === 'roll' ? [0.36 + s * 0.05, w * 0.16, 0] : k === 'drag' ? [0.42 - s * 0.5, 0.05, 0] : k === 'lift' ? [0.6 + s * 0.4, 0, s * 0.85] : [0.42, w * 0.42, 0];
}
export const SHOW = [...KINDS, 'lift']; // 絵に渡す番号の並び
