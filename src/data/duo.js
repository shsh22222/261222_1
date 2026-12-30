// かみ合う2人: 長所どうしがかみ合う組は、総合の合計に出ない力になる。出す人が持つと、走る人がすぐ走り出す
import { tilt } from './shape.js';
const has = (p, ...l) => l.some((t) => p.tr?.includes(t)), AT = 8;
const PASS = (p, e) => e.pas >= AT || (has(p, 'eye') && e.pas >= 4), RUN = (p, e) => p.ro !== 'CB' && (e.spd >= AT || (has(p, 'dash', 'turn') && e.spd >= 4));
// [出す側の条件, 受ける側の条件, 位置の条件]。出す側→受ける側
export const DUO = {
  thread: { name: '裏へ通す2人', a: '出す人', b: '走る人', t: '出す人が持つと、走る人が裏へ走り出す', ok: (p, q, e, f) => PASS(p, e) && RUN(q, f) && q.pos !== 'DF' && p.pos !== 'FW' },
};
export const duos = (list) => { const e = list.map((p) => (p ? tilt(p) : null)), out = [], n = {}; for (const k in DUO) for (let i = 1; i < list.length; i++) for (let j = 1; j < list.length; j++) if (i !== j && e[i] && e[j] && (n[i + k] || 0) < 1 && !out.some((x) => x.a === i && x.b === j) && DUO[k].ok(list[i], list[j], e[i], e[j])) { n[i + k] = 1; out.push({ a: i, b: j, k }); } return out.slice(0, 3); }; // 1人が同じ種類で組めるのは1人、全部で3組まで
export const duoMap = (list) => { const l = duos(list), o = Object.fromEntries(l.map((x) => [`${x.a}-${x.b}`, x.k])); Object.defineProperty(o, 'from', { value: new Set(l.map((x) => x.a)) }); return o; }; // from: 出す側の番目
