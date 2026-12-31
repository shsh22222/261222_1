// チームの戦い方。持ち味は「どう戦うか」、陣形は「どこから攻めるか」を決め、選手の立ち位置と走り出しだけを変える（能力は変えない）
// どの戦い方にも、形そのものから生まれる弱点がある。両方のチームに、同じ仕組みで効く
import { hyp } from '../core/math.js';
const NONE = { tall: 0, stay: 0, quick: 0, swarm: 0, man: 0, slim: 0, early: 0, apart: 0, lane: 0 };
// tall 守る高さ(1=約7m前) / stay 前の選手が守りに戻らず残る / quick 奪った瞬間に走り出す人数 / swarm 失った直後に2人で奪い返しに行く秒数
// man 人についていく（持ち場を離れる） / slim 中へ絞って守る / early 外から早めに放りこむ / apart 持った人から離れて場所を空ける(m) / lane +なら外へ、-なら真ん中へ球を集める
const WAY = {
  all: {},
  speed: { tall: -0.45, stay: 0.7, quick: 2, slim: 0.12 }, // 自陣で待ち、奪ったら一気。前が戻らないので、中盤は数で勝てる
  pass: { tall: 0.6, swarm: 2.2, slim: 0.1 }, // 高い線と奪い返し。最初の寄せを外せば、背中が広い
  cannon: { early: 1, lane: 0.5, stay: 0.4 }, // 外から放りこみ、遠めから打つ。外の出どころを押さえれば細る
  dribble: { man: 1, apart: 3.5, lane: 0.25 }, // 1人ずつ付いてくる。動けば付いてきて、その後ろが空く
  zone: { slim: 0.3, lane: -0.6, tall: 0.15 }, // 真ん中に集まって攻守をする。外は空いている
  wall: { slim: 0.22, quick: 1, tall: -0.35 }, // 引いて固める。遠めと、左右への速い振りに弱い
};
const FORM = { '2-2-3': { stay: 0.7, lane: 0.5, tall: 0.2 }, '3-2-2': { lane: -0.6, slim: 0.12, quick: 1 }, '4-2-1': { tall: -0.4, quick: 1, slim: -0.1 } };
// 攻め方の選択（-1 守備的 / 1 攻撃的）
const MIND = { '-1': { quick: 1 }, 1: { swarm: 2.2, lane: 0.1 } };
export function wayOf(style, form, mind, k = 1) { const r = { ...NONE }; for (const [x, w] of [[WAY[style], k], [FORM[form], 1], [MIND[mind], 1]]) for (const n in x) r[n] += x[n] * w; return r; }
// いまの戦い方。陣形や攻め方を試合中に変えたら作りなおす
export function wayNow(m, t) { const tm = m.tm[t], mind = t === m.user ? Math.sign(m.mental[t]) : 0; if (tm.wform !== tm.form0 || tm.wmind !== mind) { tm.wform = tm.form0; tm.wmind = mind; tm.way = wayOf(m.teams[t].style, tm.form0, mind); } return tm.way; }
// 奪った直後に走り出す選手。前にいる順で、球より大きく後ろの人は行かない
export const breakers = (field, own, s, n) => field.filter((p) => p !== own && p.role !== 'DF' && p.run <= 0 && p.en > 0.2 && !p.y0.keep && (p.z - own.z) * s > -9).sort((a, b) => (b.z - a.z) * s).slice(0, Math.round(n));
// 自動の選手が渡す先の好み。外へ集めるか、真ん中へ集めるか
export const laneBias = (w, q) => (w.lane ? w.lane * Math.max(-0.1, Math.min(0.1, (Math.abs(q.x) - 7) * 0.018)) : 0);
export const near2 = (field, o, a, b, max) => { let r = null, d0 = max; for (const p of field) if (p !== a && p !== b) { const d = hyp(p.x - o.x, p.z - o.z); if (d < d0) { d0 = d; r = p; } } return r; };
