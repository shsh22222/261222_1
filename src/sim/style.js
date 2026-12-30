// チームの持ち味が試合に与える効き目。書いていない項目は NONE の値（効き目なし）
import { lerp } from '../core/math.js';
const NONE = { run: 1, tire: 1, carry: 0, perr: 1, slip: 0, passG: 1, power: 1, sig: 1, range: 0, gauge: 1, limit: 1, line: 0, feint: 0, wide: 0, dizzy: 1, beatG: 1, hold: 1, steal: 1, gk: 0, hand: 1, far: 1, bold: 0, deep: 0, through: 0, short: 0, runs: 1, press: 0 };
// run 足の速さ / tire ばてやすさ / carry 運ぶ速さ / perr パスのずれ / slip パスの切られにくさ / passG パスでたまる量
// power 球の速さ / sig シュートのずれ / range キーパーが構えるのが遅れる距離(m) / gauge 必殺のたまり方 / limit 線を描ける時間 / line 線の決まりやすさ
// feint・wide・dizzy・beatG かわす力 / hold 奪われやすさ / steal 奪う力 / gk・hand キーパー
// 以下は自動で動く相手の好み: far 遠めから打つ / bold 打ちたがり / deep 引いて守る / through 裏へ出す / short つなぐ（負なら自分で運ぶ） / runs 裏へ走る回数 / press 高い所から寄せる
const FX = {
  all: { run: 1.02, perr: 0.85, sig: 0.9, gauge: 1.12, steal: 1.12, hold: 0.9, gk: 3 },
  speed: { run: 1.1, tire: 0.6, carry: 0.03, through: 0.14, runs: 1.35 },
  pass: { perr: 0.45, slip: 0.16, passG: 2.6, short: 0.22, press: 0.25 },
  cannon: { power: 1.13, sig: 0.66, range: 4.5, far: 12, bold: 0.25 },
  dribble: { carry: 0.06, feint: 0.25, wide: 0.7, dizzy: 1.6, beatG: 2, hold: 0.5, short: -0.08 },
  zone: { gauge: 1.65, limit: 1.4, line: 0.8 },
  wall: { steal: 1.5, gk: 10, hand: 1.14, deep: 1.1, runs: 1.3 },
};
// k: 効き目の強さ（自動で動く相手は少し控えめにする）
export function styleFx(style, k = 1) {
  const f = FX[style] || {}, r = {};
  for (const n in NONE) r[n] = lerp(NONE[n], f[n] ?? NONE[n], k);
  return r;
}
