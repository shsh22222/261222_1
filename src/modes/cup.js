// 世界カップ: 16か国のトーナメント
import { RNG } from '../core/math.js';
import { NATIONS, teamById } from '../data/teams.js';
import { simScore } from './career.js';

export const ROUND = ['1回戦', '準々決勝', '準決勝', '決勝'];
export const CUP_PRIZE = [150, 400, 900, 1800, 4000];
export function createCup(me, seed = (Math.random() * 1e9) | 0) {
  const r = new RNG(seed); let ids;
  // 強豪が1回戦でつぶし合わないように散らす
  const s = NATIONS.map((t) => t.id).filter((i) => i !== me).sort((a, b) => teamById(b).str - teamById(a).str), top = r.shuffle(s.slice(0, 7)), low = r.shuffle(s.slice(7));
  ids = []; for (let i = 0; i < 8; i++) ids.push(...(i === 0 ? [me, low.pop()] : [top.pop(), low.pop()]));
  const pairs = []; for (let i = 0; i < 16; i += 2) pairs.push([ids[i], ids[i + 1]]);
  return { me, seed, round: 0, rounds: [r.shuffle(pairs).flat()], scores: [], out: false, champ: false };
}
export function opponent(c) { const l = c.rounds[c.round], i = l.indexOf(c.me); return l[i ^ 1]; }
export function advance(c, my, op, pens) {
  const r = new RNG(c.seed + c.round * 97), l = c.rounds[c.round], next = [], sc = [];
  for (let i = 0; i < l.length; i += 2) {
    const [a, b] = [l[i], l[i + 1]]; let x, y, p = null;
    if (a === c.me || b === c.me) { [x, y] = a === c.me ? [my, op] : [op, my]; if (pens) p = a === c.me ? pens : [pens[1], pens[0]]; } else { [x, y] = simScore(r, teamById(a).str, teamById(b).str); if (x === y) p = r.chance(0.5) ? [r.int(4, 5), 3] : [3, r.int(4, 5)]; }
    sc.push([x, y, p]); next.push(x > y || (x === y && p && p[0] > p[1]) ? a : b);
  }
  c.scores.push(sc); c.rounds.push(next);
  if (!next.includes(c.me)) c.out = true; else if (next.length === 1) c.champ = true; else c.round++;
  return c;
}
// 負けたあとの残りを最後まで進める
export function playOut(c) { const r = new RNG(c.seed + 5); let l = c.rounds[c.rounds.length - 1]; while (l.length > 1) { const n = [], sc = []; for (let i = 0; i < l.length; i += 2) { let [x, y] = simScore(r, teamById(l[i]).str, teamById(l[i + 1]).str), p = null; if (x === y) p = r.chance(0.5) ? [4, 3] : [3, 4]; sc.push([x, y, p]); n.push(x > y || (p && p[0] > p[1]) ? l[i] : l[i + 1]); } c.scores.push(sc); c.rounds.push(n); l = n; } return l[0]; }
