// 試合中の備え。同じ攻めが続くと、守る側は立ち位置をずらして待つ。固めた分だけ、必ず別の所が空く
// 能力は変えず、選手の立つ場所と寄せ方だけが動くので、画面を見れば読める。両チームとも同じ仕組み
// 右・左 → その側へ全体で寄る（反対が空く） / 真ん中 → 中へ絞る（外が空く） / 遠くから → 前へ出る（裏が空く） / 裏へ → 下がる（手前が空き、遠くから打てる）
import { F } from './ball.js';
import { clamp, clamp01, hyp } from '../core/math.js';
export const KINDS = ['right', 'left', 'mid', 'far', 'back'];
export const freshStudy = () => ({ list: [], cur: null, kind: '', w: 0, at: 0 });
const KEEP = 5, NEED = 3; // 直近5回の攻めのうち、3回が同じ形なら備えはじめる
// 攻め1回の終わりに、どう攻めてきたかを1つ以上書きとめる
function close(st, t) {
  const c = st.cur; st.cur = null; if (!c || c.z < 6) return; const k = [], n = c.n || 1, x = c.x / n;
  k.push(x > 5.5 ? 'right' : x < -5.5 ? 'left' : 'mid'); if (c.far) k.push('far'); if (c.back) k.push('back');
  st.list.push(k); if (st.list.length > KEEP) st.list.shift();
  // いちばん多い形に備える。はっきりした癖（遠くから、裏へ）を先に見る
  let best = '', bn = NEED - 1; for (const q of ['far', 'back', 'right', 'left', 'mid']) { const m = st.list.filter((l) => l.includes(q)).length - (q === 'mid' ? 1 : 0); if (m > bn) { bn = m; best = q; } }
  if (best !== st.kind) { st.next = best; st.at = t; } else st.next = best; st.goal = best ? Math.min(1, 0.55 + 0.225 * (bn - NEED)) : 0;
}
// 毎回呼ぶ。t が守るときの備え。球を持つ相手の攻め方を見ておき、備えは数秒かけて効いてくる
export function studyStep(m, t, own, dt) {
  const st = m.tm[t].st || (m.tm[t].st = freshStudy()); if (m.o.noAdapt) return st;
  if (own && own.team !== t && !own.gk) { const s = m.dir(1 - t), z = own.z * s, c = st.cur || (st.cur = { x: 0, n: 0, z: -99, far: 0, back: 0 }); c.z = Math.max(c.z, z); if (z > 2) { c.x += own.x * -s; c.n++; } } else if (own && st.cur) close(st, m.time);
  else if (!own && st.cur && m.passKind === 'through' && m.passFrom && m.passFrom.team !== t && m.passFrom.z * m.dir(1 - t) > -6) st.cur.back = 1;
  if ((m.phase === 'goal' || m.phase === 'out') && st.cur) close(st, m.time);
  // 形を変えるときは、いったん元へ戻ってから次の備えへ移る
  const to = st.kind === st.next ? st.goal || 0 : 0; st.w += clamp(to - st.w, -dt * 0.35, dt * 0.3); if (st.w <= 0.001 && st.kind !== st.next) { st.kind = st.next || ''; st.said = 0; }
  if (st.w > 0.45 && !st.said && m.user === 1 - t) { st.said = 1; m.ev('study', { team: t, k: st.kind }); } // 相手が備えたことと、空いた所を知らせる
  return st;
}
// 攻め方の手がかり: 遠くからのシュート。裏へのパスは studyStep が見る
export function studySee(m, type, e) {
  const p = e.p; if (!p || !m.tm) return; const c = m.tm[1 - p.team]?.st?.cur; if (!c) return;
  if (type === 'shot') { if (e.D > 18 && !e.air) c.far = 1; }
}
// 備えの分だけ持ち場をずらす。s=守る側の向き、球が自陣へ近いほどはっきり
export function studySpot(st, p, s, bz) {
  const w = st.w; if (!w) return; const k = w * clamp01((16 - bz * s) / 20);
  if (st.kind === 'right' || st.kind === 'left') { const g = st.kind === 'right' ? s : -s, u = p.bx * g; if (u < 5) p.bx = (u + Math.min(6 * k, 5 - u)) * g; } // 逆側の人が、備えた側と真ん中へ寄る。逆の端はがら空き
  else if (st.kind === 'mid') p.bx *= 1 - 0.38 * k;
  else if (st.kind === 'far') { if (bz * s > -22) p.bz += s * 2.6 * k; } else if (st.kind === 'back') { if (p.role === 'DF') p.bz -= s * 4.6 * w * clamp01((26 - bz * s) / 16); }
  p.bx = clamp(p.bx, -F.HW + 1.5, F.HW - 1.5);
}
// 1人目の寄せの深さ（大きいほど体を寄せる。小さいほど間合いを空けて待つ）
export function studyPress(st, s, own, a) {
  if (!st.w) return a; const z = own.z * s, x = own.x * s, w = st.w, d = hyp(own.x, F.HL + z);
  if (st.kind === 'far') return d > 13 && d < 28 ? a + (1 - a) * 0.75 * w : a;
  if (st.kind === 'back') return z < 6 && d > 15 ? a - 0.45 * w : a;
  const sd = st.kind === 'right' ? x : st.kind === 'left' ? -x : 0; if (sd && z < 6) return Math.min(1, a + (sd > 4 ? 0.25 : sd < -4 ? -0.35 : 0) * w);
  return a;
}
// 2人目の立つ所。右か左に備えたら中への切り返しを、遠くからに備えたら球とゴールの間を、すぐ後ろでふさぐ
export function studyCover(st, s, own, cv) {
  if (!st.w) return; const x = own.x * s, sd = st.kind === 'right' ? x : st.kind === 'left' ? -x : 0, d = hyp(own.x, F.HL + own.z * s), w = st.w; if (!(sd > 4 || (st.kind === 'far' && d > 13 && d < 28))) return;
  const gx = -own.x / d, gz = (-s * F.HL - own.z) / d, r = 2.3, tx = own.x + gx * r - (sd ? Math.sign(own.x) * 1.3 : 0), tz = own.z + gz * r; cv.x += (tx - cv.x) * w; cv.z += (tz - cv.z) * w;
}
// 2人がかりで奪いに行くか。備えた側の外へ運んできたときだけ。その間、反対側は1人少ない
export const studyPair = (st, s, own, p) => { const x = own.x * s; return st.w > 0.4 && own.z * s < 4 && (st.kind === 'right' ? x : st.kind === 'left' ? -x : 0) > 7 && hyp(p.x - own.x, p.z - own.z) < 9; };
// マークの離れ具合(m)。固めていない所の相手は、離して見る
export function studyLoose(st, s, q) { if (!st.w) return 0; const x = q.x * s, w = st.w; return st.kind === 'right' ? (x < 2 ? w * 1.8 : 0) : st.kind === 'left' ? (x > -2 ? w * 1.8 : 0) : st.kind === 'mid' ? (Math.abs(x) > 8 ? w * 1.2 : 0) : st.kind === 'back' ? w * 0.9 : 0; }
