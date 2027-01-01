// 能力の形: 同じ総合値でも、どこがとがっているかで試合での使い道が変わる。
// 位置ごとの平均からの差 e=[速さ, 決定力, パス, ドリブル, 守備] を、特技と同じ効き目(k)に直して重ねる。長所のぶんだけ短所がある
import { hashStr, RNG, clamp, clamp01 } from '../core/math.js';
import { BIAS, STAT_KEYS, overall } from './teams.js';
import { traitFx } from './traits.js';
import { MAX, PARENT, sub, famVal } from './stat.js';

const KEYS = ['spd', 'sht', 'pas', 'dri', 'def'];
// 名手1人ごとの形。同じ総合でも、上位の名手の違いはここから効く
const STAR = Object.fromEntries('ven 2 10 -10 -4 8|sol -6 11 6 0 -8|mir -8 12 0 2 -4|bri 14 -8 -4 8 -12|mar 6 4 -8 -6 10|san -10 13 -4 2 -6|tho 12 6 -8 -8 0|adu 12 -2 -10 8 -6|oko 13 6 -10 -10 4|kua -12 4 -2 -4 18|slv -4 6 -2 10 -8|rat 2 6 -10 8 -2|gal 4 -4 -4 14 -8|zic 16 -4 -10 2 -10|orl -8 10 8 2 -10|pol 2 10 -10 -6 6|por -4 12 -6 0 6|irl 8 8 -10 -4 -6|zan 10 -10 2 12 -14|alg 0 4 12 2 -12|vie 14 2 -6 -6 -6|aka 13 3 -6 -4 2|kum -14 10 -6 -8 16|haj 10 6 -8 -6 2|tan -8 2 4 12 -4|ped 4 -4 -8 15 -10|cam -14 2 13 4 -10|inc 12 -8 -2 0 4|vin 10 -8 0 -4 8|cas -14 6 14 0 -6|val -6 -8 8 13 -8|vra -6 -8 2 -6 16|hav -8 6 10 4 -12|zwi 0 -6 10 -4 4|wah -8 -8 10 10 -4|geb 8 -10 -4 -4 14|mah -6 15 2 -2 -8|sou 4 10 -6 -6 4|ara -10 12 6 -2 -4|yac 0 6 -2 12 -10|tur -10 6 12 -4 0|aus -12 -2 15 2 -12|sco 0 -6 -4 -8 16|sah 4 -4 2 13 -10|bot 2 -12 -2 -6 16|ind -6 10 4 6 -10|min -8 -4 13 2 2|tsk -6 12 6 0 -12|uta 8 -4 -2 -2 6|sab -14 -6 16 -2 0|tal -6 0 -10 -6 10|tro 6 20 -4 0 -8|eis -10 0 12 0 4|kas -14 0 6 0 12|haz 6 0 10 2 -8|fli -4 14 -4 -4 6|kan 2 0 -10 -8 9|han 12 0 -8 -4 2|car -8 0 -8 -6 12|wol -10 0 2 -4 10|dor 2 16 -6 -2 2|pet -14 0 -2 -4 14|bje -4 0 -4 -8 8|ukr -4 22 8 -4 -6|ser 4 0 -10 0 8|cap -6 0 10 -6 6|gan -12 0 -10 -6 16|kos -14 0 0 -6 12|oni 10 0 -12 0 6|hok -8 0 14 4 0|vzl 8 2 -8 8 -6|ecu 4 -4 -8 -6 14|bol -8 -2 12 8 -8|urg -2 0 4 14 -14|arg 2 12 4 6 -14|bah 10 0 8 2 -12|col -4 -2 14 -4 -2|hun -14 6 14 4 -10|rom -2 8 -4 8 -8|ice 2 10 -12 -10 12|geo 10 0 -4 14 -16|slo -6 2 12 -8 2|wal 2 -6 0 -8 14|nmk -8 14 0 4 -10|nap 4 -6 -2 2 4|fra 15 4 -8 4 -12|con -2 -8 2 -2 14|zam 6 12 -8 2 -10|tun 0 2 12 2 -8|mad 8 2 -4 10 -12|sen 14 -2 -8 -2 2|irn 6 0 -8 -4 8|uzb -6 2 14 0 -6|idn 12 0 -4 10 -14|jam 16 2 -10 2 -6|sak -4 2 8 10 -12|hay 4 6 -2 8 -12|iso -8 -2 2 0 8|leo 4 12 2 10 -16|lem -8 4 16 6 -8|led -4 -4 2 -4 12|les 16 6 -4 8 -16|lec -4 2 6 16 -14|leh -2 16 -4 0 -6|lel 6 -2 14 4 -12|catv 7 -5 8 -2 -8|sapi 2 3 -6 10 -9|kopz -4 -6 3 12 -5|amnd 3 -8 7 8 -9|stil -6 -9 3 -2 14|chuq -9 2 12 3 -5|taba -5 -7 12 5 -3|mang 2 13 -5 -8 -4|agua 11 4 -7 3 -8|cacm 8 -10 -4 -3 11|crgt -13 8 7 2 -4|vtur -11 -3 15 4 -8|krnd 2 12 -3 -6 -4|chsk 5 -9 -4 11 -2|coih 6 -4 -2 11 -12|ptln 4 -11 -4 -3 13|vlcd -12 5 7 8 -7|ptrm 3 3 4 7 -15|tane 5 -6 8 2 -7|meza -5 3 9 4 -10|roka -14 4 10 -3 6|royh -3 -7 5 -2 8|ondy 8 9 -8 -5 -4|kmen 4 -3 -2 14 -13|ardi 2 -6 -4 12 -3|dori -12 -9 4 5 13|vaha -7 -2 14 4 -8|elch -10 12 2 5 -8|tarb 7 -4 3 7 -12|ruwa 1 14 -3 -5 -7|zaaf -8 -2 8 10 -9|wadi 14 -7 5 -9 -4|nafr -12 -6 6 -3 15|okum 3 -7 4 11 -9|mwng 9 -9 -3 -4 11|kirm -4 -8 14 1 -4|mgab 4 12 -4 -7 -4|chiv -7 -3 12 6 -9|nyka 7 3 -9 -7 10|brcv 7 -4 8 4 -13|brgy 2 -8 4 9 -6|zamb -11 -5 7 -4 14|dssv 4 13 -8 -3 -6|agop 11 -3 -8 5 -2|wala -5 -9 15 3 -4|mlnj 3 12 -7 2 -10|vaco -10 -2 5 13 -6|luhe -13 -3 8 12 -4|elso 8 -5 6 2 -11|hazw 5 -6 -3 13 -9|suja 4 -8 11 3 -7|kasa 9 -4 -9 -5 12|vire 3 13 -6 -2 -9|daur -9 -5 10 8 -5|emij -8 -10 3 -3 15|elon 12 -3 -13 9 -5|sion -9 -5 14 -4 4|gabe 7 -9 5 8 -11|roni -6 -7 12 6 -4|jevo 6 8 -10 6 -9|tuhi 6 4 5 -4 -12|sara -2 -6 6 -7 10|uwam 3 -8 4 7 -4|ayak -15 2 6 12 -3|bisa -4 3 10 6 -14|kink 3 -11 -2 -4 14|jinz 2 -9 8 -6 6|muko -4 -12 6 -5 13|koto 9 11 -10 -4 -6|kase 1 -7 11 2 -9|haru 13 -5 -9 -4 6|hien 7 9 -7 2 -9'.split('|').map((l) => { const [id, ...v] = l.split(' '); return [id, v.map(Number)]; }));
export const starTilt = (id) => STAR[id];
// 上位の名手だけの技。どれも、いつもの操作の中で他の人にできないことが1つできる
export const SIG = {
  ven: { name: '全開', note: 'シュートを最後まで押しても、浮かず、ぶれない', k: { full: 1 } },
  por: { name: '空の大砲', note: '頭で合わせるシュートが、足と同じ強さで飛ぶ', k: { air: 1 } },
};
export const sigOf = (p) => (p.star ? SIG[p.star] : null);
// 体が大きいほど「強さ」、軽いほど「読み」で守る
export const bulk = (p) => clamp01(0.5 + ((p.look?.b || 1) - 1) * 5 + ((p.look?.h || 1) - 1) * 4);
export const LIM = 18;
export function tilt(p) {
  if (p.pos === 'GK') return null; const s = STAR[p.star], o = overall(p), b = BIAS[p.pos], r = {};
  KEYS.forEach((k, i) => (r[k] = clamp((s ? s[i] : p.st[k] - o - b[i]) + (p.path?.[k] || 0), -LIM, LIM))); return r;
}
// 細かい能力ごとの差。まとめの形に、その中での得意不得意を足す
export function fine(p, e = tilt(p)) { if (!e) return null; const o = { ...e, phy: p.st.phy != null ? clamp(p.st.phy - overall(p), -LIM, LIM) : 0 }, r = {}; for (const k in PARENT) if (PARENT[k] !== 'gk') r[k] = clamp(o[PARENT[k]] + sub(p, k) - famVal(p, PARENT[k]), -LIM, LIM); return r; }
const ex = (v, c) => Math.exp(v * c);
// 試合での効き目。特技の表に、形と名手だけの技を重ねる
export function playerFx(p) {
  const t = traitFx(p.tr), g = sigOf(p)?.k, e = tilt(p); if (!e && !g) return t; const r = { ...t };
  if (g) for (const n in g) r[n] = (r[n] || 0) + g[n];
  if (!e) return r; const s = fine(p, e);
  // 形の平均で、だれにも得も損もない大きさになるよう、頭の係数でそろえる
  r.run *= 1 + s.top * 0.001;
  r.hold *= 0.93 * ex(s.tec, -0.036) * ex(s.bod, -0.024); r.ride = Math.max(0, r.ride + s.tec * 0.018 + s.bod * 0.012); r.feint += s.fnt * 0.006; r.carry += s.tec * 0.0015;
  r.perr *= 0.85 * ex(e.pas, -0.045); r.slip += 0.03 + (s.sho * 0.62 + s.lon * 0.38) * 0.05; r.zing *= 1.01 + s.lon * 0.011;
  r.sig *= 0.94 * ex(s.fin, -0.02); r.range += s.pow * 0.2; r.power *= 1 + s.pow * 0.004;
  r.steal *= 0.955 * ex(s.tac * 0.9 + s.bod * 0.25, 0.055); r.cut += s.rea * 0.006; r.read = clamp(r.read - 0.03 + s.rea * 0.03, -0.4, 0.6); r.head += s.air * 0.011;
  return r;
}
// 画面に出す長所と短所。[名前, 使い方]
const GOOD = { acc: ['瞬発力', '出足で前に出る。近い所のスルーに先に着く'], top: ['快足', '裏への競走に勝つ。スルーで前へ走らせる'], fin: ['決定力', '隅へ正確に打てる。ゴール前へ送る'], pow: ['強烈な足', '少し遠くても、強く打てる'], sho: ['短いパス', '足元へのパスがずれず、切られにくい'], lon: ['長いパス', '球が速く、せまい所や裏へ通せる'], tec: ['球さばき', '寄せられても失わない'], fnt: ['かわし', '「かわす」が決まる。1対1で勝負させる'], tac: ['奪う力', '寄せれば奪える。相手の前に立たせる'], rea: ['読み', 'パスの通り道へ早く動き、先に触る'], bod: ['強さ', '体で勝つ。背負っても失わない'], air: ['空中戦', '競り合いに強い。高い球を集める'], sta: ['無尽蔵', '最後まで走れる。何度も走らせる'] };
const BAD = { acc: ['出足が遅い', '止まった所からは不利。早めに走らせる'], top: ['足が遅い', '競走は不利。足元で受けさせる'], fin: ['決定力不足', '近くまで運ぶか、味方に打たせる'], pow: ['力が弱い', '遠くからは入らない。近くで打つ'], sho: ['短いパスが苦手', '簡単な向きへ出す'], lon: ['長いパスが苦手', '長いパスは切られやすい。近くへ出す'], tec: ['足元が苦手', '寄せられる前に、早く離す'], fnt: ['かわしが苦手', '抜きに行かず、味方を使う'], tac: ['奪うのが苦手', '奪いに行くと外されやすい。味方に任せる'], rea: ['読みが苦手', '前を向かせず、近くで守る'], bod: ['当たりに弱い', '体を寄せられる前に離す'], air: ['空中戦が苦手', '低い球を足元へ'], sta: ['息切れが早い', '走りどころをしぼる'] };
export function points(p) {
  const e = fine(p); if (!e) return { good: [], bad: [] }; const l = Object.entries(e).sort((a, b) => b[1] - a[1]);
  return { good: l.filter(([, v], i) => v >= (i ? 9 : 6)).slice(0, 2).map(([k]) => GOOD[k]), bad: l.reverse().filter(([, v], i) => v <= (i ? -11 : -7)).slice(0, 2).map(([k]) => BAD[k]) };
}

// ---- 新しく作る選手の形 ----
// 総合は変えずに、1つか2つを伸ばし、ほかを下げる。名前と能力から決めるので、くじの順番は変わらない
const W = { DF: { def: 34, spd: 24, pas: 20, dri: 10, sht: 4 }, MF: { pas: 24, dri: 20, spd: 19, def: 18, sht: 14 }, FW: { sht: 28, spd: 27, dri: 20, def: 12, pas: 9 } };
const pickW = (r, w, no) => { const l = Object.entries(w).filter(([k]) => !no.includes(k)); let u = r.next() * l.reduce((a, x) => a + x[1], 0); for (const [k, v] of l) if ((u -= v) < 0) return k; return l[0][0]; };
export function carve(p) {
  if (p.pos === 'GK') return p; const r = new RNG(hashStr(`shape${p.name}${p.pos}${p.num}${STAT_KEYS.map((k) => p.st[k]).join()}`)); if (r.next() < 0.12) return p; // たまに、くせのない万能型
  const o = overall(p), a = pickW(r, W[p.pos], []), two = r.next() < 0.3 ? pickW(r, W[p.pos], [a]) : null, w = { ...W[p.pos] }; w.def = 14; w.pas = Math.max(16, w.pas); const x = pickW(r, w, [a, two]), y = pickW(r, w, [a, two, x]), add = (k, v) => (p.st[k] = clamp(p.st[k] + v, 12, MAX));
  if (two) { add(a, r.int(7, 10)); add(two, r.int(6, 9)); } else add(a, r.int(9, 15)); add(x, -r.int(7, 12)); add(y, -r.int(3, 7));
  return level(p, o, [a, two]);
}
// 総合が o になるまで、長所のほかをならす
export function level(p, o, keep = []) {
  const f = KEYS.filter((k) => !keep.includes(k)); for (let i = 0; i < 160 && overall(p) !== o; i++) { const d = Math.sign(o - overall(p)), k = (i < 100 ? f : KEYS)[i % (i < 100 ? f.length : 5)]; p.st[k] = clamp(p.st[k] + d, 12, MAX); } return p;
}
