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

// プレースタイル: 能力は変えず、球を持たないときの動き方を変える。ro に合う位置で出たときだけ働く
// run 裏へ走る回数 / in 攻撃で中へ絞る(1より小)・開く(1より大) / adv 攻撃の高さ / back 守備の高さ / sup 支える位置[前,内,外]の好み(負なら寄る)
// box ゴール前へ入る好み(負なら入る) / lap 外を追い越す好み / prs 奪いに出る好み(m) / lane 走る通り道 / keep 前へ出ない / out キーパーの出足 / steer 持ったときの向き
export const PLAY = {
  poach: { name: '裏抜け', note: '守備の裏へ何度も飛び出す', ro: ['CF', 'AT', 'WG'], k: { run: 2.4, adv: 0.03, sup: [2, 3, 3] } },
  target: { name: 'くさび役', note: '前で受けて、味方が上がる時間を作る', ro: ['CF', 'AT'], k: { run: 0.35, in: 0.6, sup: [-5, 0, 2], adv: -0.02 } },
  fin: { name: '仕留め屋', note: 'ゴール前から離れず、折り返しを待つ', ro: ['CF', 'AT'], k: { run: 0.9, in: 0.5, adv: 0.04, box: -6, sup: [1, 4, 4] } },
  drop: { name: '引いて組み立て', note: '中盤へ下りて、パスをさばく', ro: ['CF', 'AT', 'OM'], k: { run: 0.45, adv: -0.1, sup: [0, -5, -1] } },
  cut: { name: '切り込み', note: '外から中へ入り、ゴールをねらう', ro: ['WG', 'AT'], k: { run: 1.3, in: 0.66, box: -3, lane: 'in', steer: 'in' } },
  wide: { name: '縦突破', note: 'ライン際に開き、縦へ抜けて折り返す', ro: ['WG', 'SB'], k: { run: 1.5, in: 1.14, lane: 'out', steer: 'out', sup: [0, 3, -3] } },
  maker: { name: '配球役', note: '球の近くへ寄り、パスの中心になる', ro: ['OM', 'DM', 'AT'], k: { run: 0.5, sup: [0, -4, -3] } },
  late: { name: '飛び出し', note: '2列目からゴール前へ走り込む', ro: ['OM', 'DM', 'AT'], k: { run: 1.9, adv: 0.03, box: -5 } },
  anchor: { name: '守備の番人', note: '前へ出ず、守備の前に立ちつづける', ro: ['DM'], k: { run: 0, adv: -0.12, back: -0.02, in: 0.6, box: 30, lap: 30, keep: 1 } },
  hunter: { name: '刈り取り', note: '球を持った相手へ、まっ先に寄せる', ro: ['DM', 'CB'], k: { prs: 2.2, back: 0.02, run: 0.7 } },
  box2: { name: '往復型', note: '攻めも守りも、端から端まで走る', ro: ['DM', 'OM', 'WG'], k: { run: 1.4, adv: 0.05, back: -0.05, box: -2 } },
  regista: { name: '底からの組み立て', note: '低い位置で受けて、攻めを始める', ro: ['DM', 'CB'], k: { run: 0.2, adv: -0.05, sup: [2, -5, -2] } },
  lap: { name: '攻め上がり', note: '外を追い越して、攻めに加わる', ro: ['SB'], k: { adv: 0.1, lap: -8, in: 1.1, run: 0.6, sup: [0, 0, -4] } },
  stay: { name: '守り優先', note: '上がらずに、裏の守りを固める', ro: ['SB', 'CB'], k: { adv: -0.07, back: -0.02, lap: 30, box: 30, keep: 1 } },
  step: { name: '迎え撃ち', note: '前へ出て、受ける相手から奪う', ro: ['CB', 'SB'], k: { prs: 1.6, back: 0.03 } },
  sweep: { name: '飛び出すキーパー', note: '高めに立ち、裏の球へ早く出る', ro: ['GK'], k: { out: 1.35 } },
  guard: { name: '残るキーパー', note: 'ゴール前に残り、シュートに備える', ro: ['GK'], k: { out: 0.75 } },
};
const NONE = { run: 1, in: 1, adv: 0, back: 0, sup: [0, 0, 0], box: 0, lap: 0, prs: 0, lane: '', keep: 0, out: 1, steer: '' };
const fxs = Object.fromEntries(Object.entries(PLAY).map(([k, v]) => [k, { ...NONE, ...v.k }]));
export const playFx = (p, role) => (p.ps && PLAY[p.ps].ro.includes(role) ? fxs[p.ps] : NONE);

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
  if (!p.ps) { const l = Object.keys(PLAY).filter((k) => PLAY[k].ro.includes(p.ro)); p.ps = l[Math.floor(u[4] * l.length)]; }
  return p;
}
// 「一蹴」で曲げる向きの得手不得手（-1〜1）。bend は進む向きの右へのふくらみ(m)。足の内側でこするので、
// 右利きは右へふくらませて左へ曲げ、左利きはその逆が得意。逆足がうまいほど、反対の向きも苦にならない
export const curlFit = (p, bend) => (!p.ft || !bend ? 0 : (p.ft === 'L') === bend < 0 ? 1 : [0, -1, -0.6, -0.1, 1][p.wf || 2]);
