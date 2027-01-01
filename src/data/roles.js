// 細かいポジション、利き足、プレースタイル
import { RNG, hashStr } from '../core/math.js';
export const ROLES = {
  GK: { name: 'ゴールキーパー', pos: ['GK'] }, CB: { name: 'センターバック', pos: ['DF'] }, SB: { name: 'サイドバック', pos: ['DF'] }, DM: { name: 'ボランチ', pos: ['MF'] },
  OM: { name: 'トップ下', pos: ['MF'] }, WG: { name: 'ウイング', pos: ['MF', 'FW'] }, AT: { name: 'アタッカー', pos: ['FW', 'MF'] }, CF: { name: 'センターフォワード', pos: ['FW'] },
};
// 本職でない位置での慣れ。2=○ 1=△ 書いていなければ0=×
const NEAR = { GK: {}, CB: { SB: 2, DM: 1 }, SB: { CB: 2, DM: 1, WG: 1 }, DM: { OM: 2, CB: 1, SB: 1, WG: 1 }, OM: { DM: 2, AT: 2, WG: 2, CF: 1 }, WG: { OM: 2, AT: 2, CF: 1, DM: 1, SB: 1 }, AT: { CF: 2, OM: 2, WG: 2, DM: 1 }, CF: { AT: 2, WG: 1, OM: 1 } };
export const APT = ['×', '△', '○', '◎'];
export const APT_UP = [-10, -5, -2, 0]; // 慣れていない位置では、全能力が下がる
// ro=本職 r2=ほかの本職 r1=試合に出て上がった段階（覚える途中）
export const apt = (p, role) => (!role || !p?.ro || p.ro === role || p.r2?.includes(role) ? 3 : Math.max(NEAR[p.ro][role] || 0, p.r1?.[role] || 0));
export const aptUp = (p, role) => APT_UP[apt(p, role)];
export const LEARN_AT = [14, 9, 4]; // その位置で、あと何試合出ると本職になるか（×・△・○）。途中で△、○と上がっていく

// プレースタイル（27種）: 能力は変えず、球を持たないときの動き方を変える。ro に合う位置で出たときだけ働く
// 攻撃: run 裏へ走る人に選ばれやすさ / from 球よりこの距離(m)後ろからでも走り出す / in 中へ絞る(1より小)・開く(1より大) / adv 持ち場の高さ / sup 支える位置[前,内,外]の好み(負なら寄る)
// box ゴール前へ入る好み(負なら入る) / lap 外を追い越す割合 / lane 走る通り道と、持ったときの向き / keep 前へ出ない / line 最終ラインの肩に立つ / goal ゴール前で待つ / post 前で受けて味方を走らせる / cen 支えるとき真ん中を好む / hole 相手の最終ラインからこの距離(m)手前の、間で待つ / hub 自動で動く味方がパスを集める
// mv 動き出しの形 line=肩から裏へ in=外から中へ out=中から外へ late=2列目から fake=大きく誘って逆へ goal=ゴール前で動き直す short=下りて足元で受けるblind=相手の背中から swap=味方と入れ替わる far=逆の柱へ twice=止まって、もう一度（ai.js の MOVE）
// near 球へ寄る割合 / under 球よりこの距離(m)後ろにいる / eng 持ち場まで全力で走る / roam 空いた所を探して動く広さ / rise 後ろから持って上がる / 守備: back 持ち場の高さ / prs 奪いに出る好み(m) / hunt この距離(m)なら2人目でも寄せる / out キーパーの出足
export const PLAY = {
  poach: { name: '裏抜け', note: '守備の裏へ何度も飛び出す', ro: ['CF', 'AT', 'WG'], k: { mv: 'line', run: 4, line: 1, sup: [2, 3, 3] } },
  target: { name: 'くさび役', note: '前で受けて、味方が上がる時間を作る', ro: ['CF', 'AT'], k: { mv: 'short', run: 0.15, in: 0.5, post: 1, hub: 0.03, cen: 0.07, sup: [-6, 2, 4] } },
  fin: { name: '仕留め屋', note: 'ゴール前から離れず、折り返しを待つ', ro: ['CF', 'AT'], k: { mv: 'goal', run: 0.9, in: 0.5, goal: 1, box: -8, eng: 1, sup: [3, 6, 6] } },
  drop: { name: '引いて組み立て', note: '中盤へ下りて、パスをさばく', ro: ['CF', 'AT', 'OM'], k: { mv: 'short', run: 0.3, adv: -0.13, hole: 0, hub: 0.08, cen: 0.08, sup: [1, -7, -2] } },
  cut: { name: '切り込み', note: '外から中へ入り、ゴールをねらう', ro: ['WG', 'AT'], k: { mv: 'in', run: 1.6, in: 0.5, box: -3, lane: 'in' } },
  wide: { name: '縦突破', note: 'ライン際に開き、縦へ抜けて折り返す', ro: ['WG', 'SB'], k: { mv: 'out', run: 1.8, in: 1.25, lap: 0.35, lane: 'out', box: 4, sup: [0, 4, -3] } },
  maker: { name: '配球役', note: '球の近くへ寄り、パスの中心になる', ro: ['OM', 'DM', 'AT'], k: { mv: 'short', run: 0.3, near: 0.45, hub: 0.09, sup: [-3, -7, -7] } },
  late: { name: '飛び出し', note: '2列目からゴール前へ走り込む', ro: ['OM', 'DM', 'AT'], k: { mv: 'late', run: 3.5, from: 14, hole: 9, box: -7, eng: 1, sup: [2, 1, 1] } },
  anchor: { name: '守備の番人', note: '前へ出ず、守備の前に立ちつづける', ro: ['DM'], k: { run: 0, adv: -0.14, back: -0.02, box: 30, keep: 1, under: 7, cen: 0.08, sup: [8, 3, 3] } },
  hunter: { name: '刈り取り', note: '球を持った相手へ、まっ先に寄せる', ro: ['DM', 'CB'], k: { mv: 'late', prs: 3.5, back: 0.02, run: 0.7, hunt: 9 } },
  box2: { name: '往復型', note: '攻めも守りも、端から端まで走る', ro: ['DM', 'OM', 'WG'], k: { mv: 'late', run: 1.4, adv: 0.12, hole: 0, back: -0.055, box: -3, eng: 1, sup: [-2, 1, 1] } },
  regista: { name: '底からの組み立て', note: '低い位置で受けて、攻めを始める', ro: ['DM', 'CB'], k: { mv: 'short', run: 0.1, adv: -0.03, under: 4, hub: 0.09, cen: 0.05, sup: [5, -6, -3] } },
  lap: { name: '攻め上がり', note: '外を追い越して、攻めに加わる', ro: ['SB'], k: { adv: 0.1, lap: 0.8, in: 1.15, eng: 1, sup: [0, 0, -4] } },
  stay: { name: '守り優先', note: '上がらずに、裏の守りを固める', ro: ['SB', 'CB'], k: { adv: -0.09, lap: -1, box: 30, keep: 1, under: 6, sup: [6, 0, 0] } },
  step: { name: '迎え撃ち', note: '前へ出て、受ける相手から奪う', ro: ['CB', 'SB'], k: { prs: 1.6, back: 0.03 } },
  dog: { name: '前線の番犬', note: '前から追いまわし、相手に考える時間を与えない', ro: ['CF', 'AT', 'WG'], k: { mv: 'line', prs: 2.6, hunt: 7, back: 0.03, run: 0.9, eng: 1 } },
  decoy: { name: 'おとり役', note: '何度も動き出し、味方のために場所を空ける', ro: ['CF', 'AT', 'WG'], k: { mv: 'fake', run: 2.4, in: 1.15, sup: [1, 3, 5], cen: -0.03, eng: 1 } },
  inv: { name: '内へ絞る', note: '中へ入ってパスを回し、守りの厚みも作る', ro: ['SB'], k: { mv: 'short', in: 0.55, lap: -0.2, near: 0.2, hub: 0.06, cen: 0.05, sup: [1, -5, -2] } },
  ghost: { neo: 1, name: '背後の影', note: '相手の背中に隠れ、目を離したすきに前へ出る', ro: ['CF', 'AT', 'OM'], k: { mv: 'blind', run: 2.6, from: 8, box: -4, sup: [2, 3, 4] } },
  swap: { neo: 1, name: '入れ替わり', note: '味方と走る道を交差させ、守備を迷わせる', ro: ['AT', 'WG', 'OM'], k: { mv: 'swap', run: 2.6, from: 8, sup: [0, 1, 2], eng: 1 } },
  far: { neo: 1, name: '大外待ち', note: '球と逆の柱へ回りこみ、折り返しに合わせる', ro: ['WG', 'AT'], k: { mv: 'far', run: 2, in: 1.15, box: -5, sup: [3, 4, 4], eng: 1 } },
  twice: { neo: 1, name: '二段走り', note: '一度走って止まり、もう一度走って置き去りにする', ro: ['CF', 'WG', 'AT'], k: { mv: 'twice', run: 3, sup: [1, 2, 2] } },
  drift: { neo: 1, name: '漂う', note: '相手と相手の間を動きつづけ、空いた所で受ける', ro: ['OM', 'AT', 'DM'], k: { mv: 'late', run: 0.9, roam: 1, hole: 6, hub: 0.05, sup: [-2, -2, -3] } },
  rise: { neo: 1, name: '持ち上がり', note: '後ろで持つと、自分で前へ運んで数を増やす', ro: ['CB', 'DM', 'SB'], k: { mv: 'late', run: 0.8, rise: 1, adv: 0.02, sup: [1, -2, -2] } },
  sweep: { name: '飛び出すキーパー', note: '高めに立ち、裏の球へ早く出る', ro: ['GK'], k: { out: 1.35 } },
  guard: { name: '残るキーパー', note: 'ゴール前に残り、シュートに備える', ro: ['GK'], k: { out: 0.75 } },
  long: { name: '攻めの起点', note: '取ったらすぐ、前の味方をねらって出す', ro: ['GK'], k: { out: 1.05 } },
};
const NONE = { run: 1, from: 5, in: 1, adv: 0, back: 0, sup: [0, 0, 0], box: 0, lap: 0, prs: 0, lane: '', keep: 0, line: 0, goal: 0, post: 0, cen: 0, hole: 0, hub: 0, near: 0, under: 0, eng: 0, hunt: 0, out: 1, mv: '', roam: 0, rise: 0 };
// 細かいポジションごとの、もとの動き。プレースタイルはこの上に重ねる
const BASE = { CF: { mv: 'line' }, CB: { sup: [3, 0, 0] }, SB: { lap: 0.25, sup: [2, 0, 0] }, DM: { sup: [3, -1, 0], run: 0.6 }, OM: { sup: [-2, 4, 4], hole: 5.5 }, WG: { sup: [1, 2, -1] }, AT: { sup: [-2, 1, 1], hole: 3, mv: 'in' } };
const mixFx = (a, b = {}) => { const r = { ...a, ...b }; if (b.sup) r.sup = a.sup.map((v, i) => v + b.sup[i]); if (b.lap) r.lap = Math.max(0, a.lap + b.lap); return r; };
const base = Object.fromEntries(Object.keys(ROLES).map((r) => [r, mixFx(NONE, BASE[r])])), fxs = {};
for (const [k, v] of Object.entries(PLAY)) for (const r of v.ro) fxs[k + r] = mixFx(base[r], v.k);
export const playFx = (p, role) => fxs[p.ps + role] || base[role] || NONE;

// 利き足。逆足の精度 wf は 1〜4。a は体の向きから見た蹴る方向（正が左）
// 左へは右足、右へは左足で蹴るのが自然。ただし正面から外へ30度までと、ほぼ真後ろは、体をひねって利き足で蹴れる
export const FOOT = { R: '右', L: '左' };
export const WEAK = ['', '苦手', 'ふつう', '得意', '両利き'];
const WF = [0, 0.42, 0.26, 0.14, 0]; // 逆足で蹴ったときの乱れ
export function footOf(p, a) { const strong = p.ft === 'L' ? -1 : 1, out = -a * strong, weak = out > 0.5 && out < 2.4; return { foot: weak ? -strong : strong, weak, off: weak && p.ft ? WF[p.wf || 2] : 0 }; }

const B = { GK: [-14, -30, -6, -22, -10], DF: [0, -18, -3, -9, 9], MF: [0, -3, 7, 5, -2], FW: [6, 9, -3, 6, -18] };
// 役割ごとの向き [速さ, 決定力, パス, ドリブル, 守備]。合計0で、強さではなく偏りだけを見る
const FIT = { DF: { CB: [-0.5, 0, 0, -0.3, 0.8], SB: [0.5, 0, 0, 0.3, -0.8] }, MF: { DM: [-0.2, -0.4, 0.2, -0.4, 0.8], OM: [-0.4, 0.3, 0.5, 0.2, -0.6], WG: [0.8, 0, -0.6, 0.4, -0.6] }, FW: { CF: [-0.2, 0.8, -0.1, -0.5, 0], WG: [0.6, -0.7, -0.2, 0.3, 0], AT: [-0.4, -0.1, 0.6, 0.1, -0.2] } };
const LEAN = { CB: 2, DM: 3, CF: 3, WG: -1 }; // 陣形でよく使う位置が、足りなくならないように
const KEYS = ['spd', 'sht', 'pas', 'dri', 'def'];
// 足りない項目を、名前と能力から決める。同じ選手はいつも同じ。role を渡すと、その位置を本職にする
export function detail(p, role) {
  if (p.ro && p.r2 && p.ft && p.wf && p.ps) return p;
  const r = new RNG(hashStr(`role${p.name}${p.pos}${p.num}`)), u = [0, 1, 2, 3, 4, 5].map(() => r.next());
  if (role && ROLES[role].pos.includes(p.pos)) p.ro ??= role;
  if (!p.ro) { if (p.pos === 'GK') p.ro = 'GK'; else { let bs = -1e9; for (const [k, w] of Object.entries(FIT[p.pos])) { const v = KEYS.reduce((a, s, i) => a + (p.st[s] - B[p.pos][i]) * w[i], 0) + r.gauss() * 4 + (LEAN[k] || 0); if (v > bs) { bs = v; p.ro = k; } } } }
  if (!p.r2) { const l = Object.keys(NEAR[p.ro]).filter((k) => NEAR[p.ro][k] === 2); p.r2 = l.length && u[0] < 0.4 ? [l[Math.floor(u[1] * l.length)]] : []; }
  p.ft ??= u[2] < (p.ro === 'WG' || p.ro === 'SB' ? 0.42 : 0.24) ? 'L' : 'R'; p.wf ??= u[3] < 0.25 ? 1 : u[3] < 0.68 ? 2 : u[3] < 0.93 ? 3 : 4;
  if (!p.ps) { const l = (x) => Object.keys(PLAY).filter((k) => PLAY[k].ro.includes(p.ro) && !!PLAY[k].neo === x), a = l(false), b = l(true), h = hashStr(`neo${p.name}${p.num}`) % 100; p.ps = b.length && h < 24 ? b[h % b.length] : a[Math.floor(u[4] * a.length)]; } // neo はあとから増えた型。前からいる選手の型が総入れ替えにならないように、別のくじで決める
  return p;
}
// 「一蹴」で曲げる向きの得手不得手（-1〜1）。bend は進む向きの右へのふくらみ(m)。足の内側でこするので、
// 右利きは右へふくらませて左へ曲げ、左利きはその逆が得意。逆足がうまいほど、反対の向きも苦にならない
export const curlFit = (p, bend) => (!p.ft || !bend ? 0 : (p.ft === 'L') === bend < 0 ? 1 : [0, -1, -0.6, -0.1, 1][p.wf || 2]);
