// 若手の作り方: 強いクラブの若手でも、いまの力は年齢なりに抑え、才能は伸びしろに出す
import { ageTop, later } from '../data/age.js';
import { move } from '../data/stat.js';
import { overall } from '../data/teams.js';

const SOFT = 12;
// 伸びしろは80から上で開きをつける。強いクラブの若手が、みな上限にならないように
const talent = (r, v) => (v <= 80 ? v : 80 + 18 * (1 - Math.exp((80 - v) / 20)) + r.gauss() * 2.5);
// 年齢の目安に近い若手ほど、いまの力をゆるく抑える。raw は、抑える前に数えた将来の総合
export function sprout(r, p, raw) {
  const o = overall(p), l = ageTop(p), x = o - (l - SOFT); if (x > 0) move(p, Math.round(l - SOFT + SOFT * (1 - Math.exp(-x / SOFT)) + r.gauss() * 1.5 - o));
  const v = overall(p); p.pot = Math.round(Math.min(97, Math.max(talent(r, raw), v + Math.max(6, later(p))))); return p;
}
// 完成した選手は、その強さに届く年齢にする
export function fitAge(p, o = overall(p)) { while (p.age < 27 && o > ageTop({ age: p.age }) + 1) p.age++; return p; }
