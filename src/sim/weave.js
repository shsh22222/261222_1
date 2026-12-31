// つなぐと崩れる。球が人から人へ動くたびに、守る側の横への移動が1歩ずつ遅れ、間が空いていく
// 能力は変えず、持ち場や寄せの遅れと、マークの離れ具合だけで表す。近くでの行き来ではあまり増えず、止まって持てば数秒で立て直される
import { F } from './ball.js';
import { clamp, hyp } from '../core/math.js';
const W = { add: 0.04, far: 0.72, half: 6, lag: 1.2, loose: 3, back: 3, wait: 0.8, user: 0.35 };
export function weaveStep(m, t, own, bx, bz, dt) {
  const w = m.tm[t].wv || (m.tm[t].wv = { v: 0, x: bx, z: bz, own: null, at: 0, px: 0, pz: 0, n: 0, said: 0 });
  if (own && own.team === t || m.phase !== 'play') { w.v = 0; w.own = null; w.n = 0; w.said = 0; w.x = bx; w.z = bz; return w; }
  if (own && own !== w.own) {
    if (w.own && !own.gk && m.prevPass === w.own) { const d = Math.abs(own.x - w.px) + Math.abs(own.z - w.pz) * 0.5, q = clamp(1.5 - (m.time - w.at) / 5, 0.3, 1); w.n++; w.v = Math.min(t === m.user ? 0.5 : 1, w.v + (W.add + Math.min(1, d / 16) ** 1.5 * W.far) * q * (t === m.user ? W.user : 1)); } // 大きく、速く動かすほどずれる
    w.own = own; w.at = m.time; w.px = own.x; w.pz = own.z;
  }
  w.v = Math.max(0, w.v - (dt / W.half) * (own && m.time - w.at > 1.6 ? 1.8 : 1) * 0.6);
  const k = Math.min(1, dt / (0.03 + W.lag * w.v)); w.x += (bx - w.x) * k; w.z += (bz - w.z) * k; // 守備全体が見ている球の場所。遅れるほど、動いた先が空く
  if (w.v > 0.55 && !w.said && m.user === 1 - t) { w.said = 1; m.ev('shift', { team: t }); }
  return w;
}
// マークの離れ具合(m)、2人目の下がりすぎ(m)、球を受けた直後に1人目の寄せが遅れているか
export const weaveLoose = (w) => w.v * W.loose;
export const weaveBack = (w) => w.v * W.back;
export const weaveLate = (w, now) => w.own && now - w.at < w.v * W.wait;
