// 異能: 名手ではない、自動で作られる選手の2割ほどが持つ一芸。総合は変えずに、能力の形、体つき、特技、呼び名が変わる
import { clamp, hashStr } from '../core/math.js';
import { overall } from './teams.js';
import { MAX } from './limit.js';
import { level } from './shape.js';
import { ARCS } from './arcs.js';
export { ARCS };
const BY = new Map(ARCS.map((a) => [a.id, a])), K = ['spd', 'sht', 'pas', 'dri', 'def'], RATE = 22;
export const arcOf = (p) => (p.arc ? BY.get(p.arc) : null);
const pick = (p, s) => hashStr(`arc${s}${p.name}${p.num}${p.pos}`);
export const arcNick = (p) => { const a = arcOf(p); return a ? a.nicks[pick({ name: p.name, num: '', pos: p.pos }, 'n') % a.nicks.length] : null; };
// 作られた直後の選手にだけ使う（位置が決まったあと、年齢や伸びしろを決める前）。くじは名前から引くので、乱数の順番は変わらない
export function quirk(p, rate = RATE) {
  if (p.star || p.arc || !p.ro || pick(p, '') % 100 >= rate) return p; const l = ARCS.filter((a) => a.ro.includes(p.ro)); if (!l.length) return p;
  const a = l[pick(p, 'k') % l.length], u = (pick(p, 'b') % 100) / 100, o = overall(p); p.arc = a.id;
  if (a.h) p.look.h = Math.round((a.h[0] + (a.h[1] - a.h[0]) * u) * 1000) / 1000; if (a.b) p.look.b = Math.round((a.b[0] + (a.b[1] - a.b[0]) * u) * 100) / 100;
  if (a.tilt && p.pos !== 'GK') { K.forEach((k, i) => (p.st[k] = clamp(p.st[k] + a.tilt[i], 12, MAX))); level(p, o, K.filter((k, i) => a.tilt[i] > 3)); }
  return p;
}
