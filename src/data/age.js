import { TOP_OV, USUAL } from './limit.js';
// 年齢と育ち方: 10代は大きく、20代半ばはゆっくり伸び、27歳ごろに頂点へ着く。30代は脚から先に落ち、読みとパスはしばらく伸びる
// 頂点に着く年齢のずれ。キーパーは遅い。名手は、着く年はふつうと同じで、そのあと2年長くもつ
const rise = (p) => ({ early: -2, late: 2 }[p.gt] || 0) + (p.pos === 'GK' ? 3 : 0), off = (p) => rise(p) + (p.star ? 2 : 0);
export const peakAt = (p) => 27 + rise(p);
// その年齢で出せる力の目安（16歳から）。若いのに完成している選手を作らないための線。天才と名手は上、晩成は下。pre は、線ができる前から強かった選手のぶん
const TOP = [60, 64, 68, 72, 76, 80, 83, 86, 89, 92, 95];
export const ageTop = (p) => (p.age >= 27 ? TOP_OV : TOP[Math.max(0, p.age - 16)] + ({ gen: 5, early: 3, late: -2 }[p.gt] || 0) + (p.star ? 5 : 0) + (p.pre || 0));
const at = (p) => (p.age ?? 27) - off(p); // ふつうの選手なら何歳にあたるか
// 頂点までに残しておく伸びしろ。この分は、年を重ねないと出てこない
export const later = (p) => { const d = peakAt(p) - (p.age ?? 99); return d <= 0 ? 0 : Math.min(12, 0.3 * d ** 1.6); };
// 頂点の前の選手には、年齢なりの伸びしろを必ず残す。1年に1度だけ呼ぶ
export const ripen = (p, ov) => { if (p.pot != null) p.pot = Math.max(p.pot, Math.min(USUAL, ov + Math.round(later(p)))); return p; };
// 伸びしろに着いても、年が明ければまた伸びる年ごろか
export const rising = (p) => p.age < peakAt(p) - 2;
// 試合で育つ速さ
export const speed = (p) => { const a = at(p); return a < 19 ? 1.15 : a < 22 ? 1.05 : a < 25 ? 0.95 : a < 28 ? 0.75 : a < 31 ? 0.4 : 0.15; };
// その年ごろに伸びやすいまとめ
export const ripe = (p, f) => { const a = at(p); return a < 21 ? { spd: 1.7, dri: 1.5, pas: 0.7, def: 0.8 }[f] || 1 : a < 25 ? 1 : { spd: 0.35, dri: 0.8, pas: 1.6, def: 1.5, sht: 1.2 }[f] || 1; };
export const stage = (p) => { const a = at(p); return a < 21 ? ['育ちざかり', '速さとドリブルが伸びやすい'] : a < 25 ? ['伸びざかり', 'どの能力も伸びる'] : a < 27 ? ['仕上がりの時期', '読みとパスが伸びやすい'] : a < 31 ? ['全盛期', '力がいちばん出る'] : a < 34 ? ['円熟期', '脚は少しずつ落ちるが、読みとパスは残る'] : ['ベテラン', '経験で支える']; };
// 1年の終わりに、能力ごとに上がる分と下がる分
const LEG = ['acc', 'top', 'sta', 'ran', 'rsh'], HEAD = ['rea', 'sho', 'lon', 'hnd'], BODY = ['bod', 'air'];
export function yearly(p, k) {
  const a = at(p); if (HEAD.includes(k)) return a >= 28 && a < 33 ? 1 : a >= 36 ? -2 : a >= 34 ? -1 : 0;
  if (LEG.includes(k)) return -(a < 29 ? 0 : a < 31 ? 1 : a < 33 ? 2 : a < 35 ? 3 : 4); if (BODY.includes(k)) return -(a < 33 ? 0 : a < 35 ? 1 : 2); return -(a < 32 ? 0 : a < 34 ? 1 : 2);
}
export const fading = (p) => at(p) >= 31;
