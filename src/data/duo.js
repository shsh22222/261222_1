// かみ合う2人: 長所どうしがかみ合う組は、総合の合計に出ない力になる。出す側から受ける側への球が切られにくく、受ける側がすぐ走り出す
import { tilt } from './shape.js';
const has = (p, ...l) => l.some((t) => p.tr?.includes(t)), AT = 8;
const PASS = (p, e) => e.pas >= AT || (has(p, 'eye') && e.pas >= 4), RUN = (p, e) => p.ro !== 'CB' && (e.spd >= AT || (has(p, 'dash', 'turn') && e.spd >= 4)), WIN = (p, e) => e.def >= AT || (has(p, 'hunt', 'wall') && e.def >= 4), FIRE = (p, e) => e.sht >= AT || (has(p, 'gun', 'curl', 'long') && e.sht >= 4), DRIB = (p, e) => e.dri >= AT || (has(p, 'trick', 'drib') && e.dri >= 4);
// [出す側の条件, 受ける側の条件, 位置の条件]。出す側→受ける側
export const DUO = {
  thread: { name: '裏へ通す2人', a: '出す人', b: '走る人', t: '出す人が持つと、走る人が裏へ走り出す', ok: (p, q, e, f) => PASS(p, e) && RUN(q, f) && q.pos !== 'DF' && p.pos !== 'FW' },
  lure: { name: '引きつけて打つ2人', a: 'かわす人', b: '打つ人', t: 'かわす人が寄せられても、打つ人への球が切られにくい', ok: (p, q, e, f) => DRIB(p, e) && FIRE(q, f) && p.pos !== 'DF' && q.pos !== 'DF' },
  win: { name: '奪って出す2人', a: '奪う人', b: '出す人', t: '奪った直後の1本目がつながり、そこから攻めが始まる', ok: (p, q, e, f) => WIN(p, e) && PASS(q, f) && p.pos !== 'FW' && q.pos === 'MF' },
};
export const duos = (list) => { const e = list.map((p) => (p ? tilt(p) : null)), out = [], n = {}; for (const k in DUO) for (let i = 1; i < list.length; i++) for (let j = 1; j < list.length; j++) if (i !== j && e[i] && e[j] && (n[i + k] || 0) < 1 && !out.some((x) => x.a === i && x.b === j) && DUO[k].ok(list[i], list[j], e[i], e[j])) { n[i + k] = 1; out.push({ a: i, b: j, k }); } return out.slice(0, 3); }; // 1人が同じ種類で組めるのは1人、全部で3組まで
export const duoMap = (list) => Object.fromEntries(duos(list).map((x) => [`${x.a}-${x.b}`, x.k]));
