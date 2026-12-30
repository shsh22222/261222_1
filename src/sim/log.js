// 試合の記録。実況・新聞・選手の代名詞・敵将の研究は、どれもこの記録から生まれる
// 1件 = { k, t:分, h:前後半, z:起こした側 0自分 1相手, i:選手の番目, x,d:場所(横, ゴールまでの距離。攻める側から見て右が+), sc:その時の点 [自分,相手], … }。数字と文字だけなので、そのまま保存できる
import { F } from './ball.js';
const at = (m, p) => ({ i: p.idx, x: +(p.x * -m.dir(p.team)).toFixed(1) + 0, d: Math.round(Math.hypot(p.x, p.z - m.dir(p.team) * F.HL)) });
const NOTE = {
  shot: (m, e) => ({ z: e.p.team, ...at(m, e.p), pw: +e.power.toFixed(2), on: e.on ? 1 : 0, sweet: e.sweet ? 1 : 0, fl: e.fl || '', air: e.air || '', weak: e.weak ? 1 : 0 }),
  goal: (m, e) => ({ z: e.team, ...at(m, e.p), own: e.own ? 1 : 0, a: e.assist ? e.assist.idx : -1, how: (e.how || []).slice(0, 4), gx: +((e.x || 0) * -m.dir(e.team)).toFixed(1) + 0, gy: +(e.y || 0).toFixed(1), pair: e.pair || 0, sp: m.special?.kind || '' }),
  save: (m, e) => ({ z: e.p.team, i: e.p.idx, how: e.k, by: [...m.log].reverse().find((x) => (x.k === 'shot' || x.k === 'launch') && x.z !== e.p.team)?.i ?? -1 }),
  miss: (m, e) => (e.p ? { z: e.p.team, i: e.p.idx, near: e.near ? 1 : 0 } : null),
  post: (m) => (m.shotBy ? { z: m.shotBy.team, i: m.shotBy.idx } : null),
  block: (m, e) => ({ z: e.p.team, i: e.p.idx }),
  steal: (m, e) => ({ z: e.p.team, ...at(m, e.p) }), tackle: (m, e) => ({ z: e.p.team, ...at(m, e.p) }), intercept: (m, e) => ({ z: e.p.team, ...at(m, e.p) }),
  beat: (m, e) => ({ z: e.p.team, ...at(m, e.p) }), dodge: (m, e) => ({ z: e.p.team, ...at(m, e.p) }), just: (m, e) => ({ z: e.p.team, i: e.p.idx, n: e.n }),
  foul: (m, e) => ({ z: e.p.team, i: e.p.idx, on: e.on.idx, card: e.card || '', pk: e.pk ? 1 : 0 }), off: (m, e) => ({ z: e.p.team, i: e.p.idx }),
  launch: (m, e) => ({ z: e.p.team, i: e.p.idx, how: e.k, on: e.on ? 1 : 0, bend: +(e.bend || 0).toFixed(1) }), // 一蹴・FK・PKで線を描いて蹴った
  mood: (m, e) => ({ z: e.team, how: e.k }), pen: (m, e) => ({ z: e.team, i: e.p?.idx ?? -1, on: e.scored ? 1 : 0 }), halftime: () => ({ z: 0 }), fulltime: (m) => ({ z: 0, ...(m.user >= 0 ? { me: m.players.filter((p) => p.team === m.user).map((p) => [p.s.po, Math.round(p.s.run || 0)]) } : {}) }), // me: 1人ずつの[通したパス, 全力で走った秒]
};
export const LOG_MAX = 400;
export function note(m, type, e) { const f = NOTE[type]; if (!f || m.log.length >= LOG_MAX) return; const o = f(m, e); for (const q in o) if (o[q] === 0) o[q] = 0; if (o) m.log.push({ k: type, t: m.minute, h: m.half, ...o, sc: m.score.slice() }); }
