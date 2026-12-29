// 移籍の駆け引き: 相手クラブの事情、年に2回変わる人気の位置、値切り、選手どうしの交換
// どれも種と年と移籍期間から決まるので、保存はしない
import { RNG, clamp, hashStr } from '../core/math.js';
import { overall } from '../data/teams.js';
import { ROLES } from '../data/roles.js';
import { price, rival, standings, willing } from './career.js';

const r10 = (v) => Math.round(v / 10) * 10, half = (c) => (c.day < 3 ? 0 : 1), roll = (c, k) => (hashStr(`${k}${c.seed}-${c.season}-${half(c)}`) % 1000) / 1000;
// m=値段の倍率。ok=その選手に当てはまるか。good: 1 買い時 / 0 渋い
export const PLIGHT = {
  debt: { name: '資金難', note: '今月のうちに現金がほしい。全員が安い', m: 0.82, good: 1, ok: () => true },
  renew: { name: '世代交代', note: '29歳以上は、安くても送り出したい', m: 0.65, good: 1, ok: (p) => p.age >= 29 },
  glutF: { name: '前がだぶつき', note: 'フォワードを減らしたい', m: 0.8, good: 1, ok: (p) => p.pos === 'FW' },
  glutM: { name: '中盤がだぶつき', note: 'ミッドフィルダーを減らしたい', m: 0.8, good: 1, ok: (p) => p.pos === 'MF' },
  glutD: { name: '後ろがだぶつき', note: 'ディフェンダーを減らしたい', m: 0.8, good: 1, ok: (p) => p.pos === 'DF' },
  chase: { name: '優勝争い', note: '主力は手放したくない。次の期間なら、変わるかもしれない', m: 1.35, good: 0, ok: () => true },
};
export function plight(c, id) {
  const st = c.teams?.includes(id) && c.day >= 3 ? standings(c).filter((x) => x !== 'me').indexOf(id) : -1; if (st === 0) return 'chase';
  const u = roll(c, 'pl' + id); return u < 0.12 ? 'debt' : u < 0.25 ? 'renew' : u < 0.31 ? 'glutF' : u < 0.37 ? 'glutM' : u < 0.43 ? 'glutD' : u > 0.9 ? 'chase' : null;
}
export const plightOf = (c, p, club) => { const k = plight(c, club); return k && PLIGHT[k].ok(p) ? k : null; };
const lastYear = (c, p) => hashStr(`con${c.seed}-${c.season}-${p.id}`) % 9 === 0; // 相手のクラブとの契約が、今年で切れる
// いま、どのクラブも欲しがっている位置。買うと高く、売っても高い
export const hotRole = (c) => { const l = Object.keys(ROLES).filter((k) => k !== 'GK'); return l[Math.floor(roll(c, 'hot') * l.length)]; };
export const HOT_BUY = 1.15, HOT_SELL = 1.2;
export const why = (c, p, club) => { const k = plightOf(c, p, club), l = []; if (k) l.push({ t: PLIGHT[k].name, note: PLIGHT[k].note, good: PLIGHT[k].good }); if (lastYear(c, p)) l.push({ t: '契約切れ間近', note: '今年で契約が切れるので、安く話がまとまる', good: 1 }); if (p.ro === hotRole(c)) l.push({ t: '人気の位置', note: `いまは${ROLES[p.ro].name}を欲しがるクラブが多く、値が上がっている`, good: 0 }); return l; };
export const dealRate = (c, p, club) => { const k = plightOf(c, p, club); return (k ? PLIGHT[k].m : 1) * (lastYear(c, p) ? 0.8 : 1) * (p.ro === hotRole(c) ? HOT_BUY : 1); };
// 同じ年に売るほど、買い手の予算が減って安くなる
export const glut = (c) => Math.max(0.4, 1 - 0.07 * c.sold.length);
export const sellRate = (c, p) => (p.ro === hotRole(c) ? HOT_SELL : 1) * glut(c);

// 放出リストのオファーのうち1つが、選手との交換になる。同じ位置で、年齢か力のちがう1人が来る
export function swapFor(c, p, club, r) {
  if (!c.w.sq[club]) return null;
  const v = overall(p), l = rival(c, club).squad.filter((q) => q.ro === p.ro && !q.star && !c.sold.includes(q.id) && Math.abs(overall(q) - v) <= 9 && Math.abs(q.age - p.age) >= 2 && willing(c, q, club)); if (!l.length) return null;
  const q = r.pick(l), fee = r10(price(p) * r.range(0.95, 1.2) - price(q)); return fee < 0 ? null : { q, fee: clamp(fee, 0, 1e6) };
}
