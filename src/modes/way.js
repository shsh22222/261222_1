// クラブの色: 施設の形(4段目で2つから1つ)、コーチ、スポンサー、先発の顔ぶれが同じ向きにそろうと、4つの道が深まる。
// 道は試合の動きとクラブの外の両方に効く。形は建て替えられるので、途中で方針を変えられる
import { TOP_OV } from '../data/limit.js';
import { move } from '../data/stat.js';
import { clamp } from '../core/math.js';
import { canLearn } from '../data/traits.js';
import { FAC, FAC_MAX } from './deep.js';
import { nextFixture, price, say, slotsOf } from './career.js';

const byId = (c, id) => c.squad.find((p) => p.id === id), r10 = (v) => Math.round(v / 10) * 10, first = (c) => c.order.map((id) => byId(c, id)).filter(Boolean);
export const years = (c, p) => c.season - (p.got || 0); // クラブに来てからの年数
// fx: 1段ごとの試合での効き目(style.js の項目。足す値) / t: 試合 / out: 試合の外 / need: 顔ぶれの条件 [文, 数え方, 1つ目, 2つ目]
export const WAY = {
  grow: { name: '育てて勝つ', t: (n) => `ばてにくさ+${n * 9}%　裏へ走る回数+${n * 11}%`, out: (n) => `22歳以下の育ち+${n * 10}%`, fx: { tire: -0.09, runs: 0.11 }, coach: 'yth', spon: ['home'], need: ['下部組織の出身が先発に', (c) => first(c).filter((p) => p.home).length, 2, 4] },
  star: { name: '集めて勝つ', t: (n) => `体を寄せられても失いにくさ+${n * 6}%　かわす力+${n * 5}%`, out: (n) => `迎える名手の総合+${n}　本命の心が近づく早さ+${n * 10}%`, fx: { hold: -0.06, feint: 0.02, beatG: 0.06 }, coach: 'vet', spon: ['star', 'ace', 'show'], need: ['世界の名手が先発に', (c) => first(c).filter((p) => p.star).length, 1, 3] },
  town: { name: '街と勝つ', t: (n) => `「一蹴」のたまり+${n * 4}%　線を描く時間+${n * 5}%`, out: (n) => `入場料+${n * 4}%`, fx: { gauge: 0.04, limit: 0.05 }, coach: 'men', spon: ['win', 'zero', 'home'], need: ['5年いる選手が先発に', (c) => first(c).filter((p) => years(c, p) >= 5).length, 2, 4] },
  deal: { name: '売って回す', t: (n) => `奪う力+${n * 5}%　運ぶ速さ+${n}%`, out: (n) => `売る額+${n * 3}%`, fx: { steal: 0.05, carry: 0.007 }, coach: 'tac', spon: ['calm', 'goal', 'big'], need: ['今年と去年に、相場以上で売った選手が', (c) => deals(c), 2, 5] },
};
// 施設の形。w=どの道に入るか
export const FORM = {
  st: { a: { w: 'star', name: '貴賓席', t: '名手が先発するごとに、入場料+10%（3人まで）' }, b: { w: 'town', name: '立ち見席', t: 'ホームでは「一蹴」が12%早くたまる。ファンも増えやすい' } },
  tr: { a: { w: 'grow', name: '紅白戦の原', t: '22歳以下は、控えのままでも先発なみに育つ' }, b: { w: 'deal', name: '再生工場', t: 'よそから迎えた選手は、最初の1年だけ2倍早く育つ' } },
  yt: { a: { w: 'grow', name: '一貫指導', t: '若手が、いちばん薄い位置から、持ち味に合う特技つきで上がる' }, b: { w: 'deal', name: '全国の分校', t: '若手が1人多く上がり、下部組織の出身は2割高く売れる' } },
  md: { a: { w: 'grow', name: '朝の森', t: '試合で15%ばてにくい。22歳以下は不調にならない' }, b: { w: 'town', name: '町の湯', t: '3年いる選手は、調子がぐっと上がりやすい' } },
  an: { a: { w: 'star', name: '主役の研究室', t: '先発の名手1人ごとに、体を寄せられても5%失いにくい（3人まで）' }, b: { w: 'deal', name: '値踏みの部屋', t: '相手が手放す、いちばん安い額が分かる' } },
  sc: { a: { w: 'star', name: '口説きの達人', t: '望みがかなっていなくても、本命の心が100まで動く' }, b: { w: 'deal', name: '原石の地図', t: '派遣で見つける若手の伸びしろ+5。2割安く迎えられる' } },
  sh: { a: { w: 'star', name: '名手の人形', t: '名手1人ごとの店の売上が、10%から25%に' }, b: { w: 'town', name: '町の縁日', t: '3年いる先発1人ごとに、店の売上+9%' } },
};
export const FORM_AT = 4;
const F0 = () => ({ f: {}, d: {}, s: [] });
export function fillWay(c) { c.way ??= F0(); }
export const formOf = (c, k) => (c.way && c.fac[k] >= FORM_AT ? c.way.f[k] : null);
export const shape = (c, k, x) => formOf(c, k) === x;
export const formCost = (c, k) => (formOf(c, k) ? r10(FAC[k].cost[c.fac[k] - 1] * 0.4) : 0); // 初めては無料。建て替えは有料
export function setForm(c, k, x) { const v = formCost(c, k); if (c.fac[k] < FORM_AT || !FORM[k][x] || formOf(c, k) === x || c.money < v) return false; c.money -= v; c.way.f[k] = x; say(c, `${FAC[k].name}を「${FORM[k][x].name}」の形にした`, 1); return true; }

// ---- 道の深さ ----
// 部品が2・4・6そろうごとに1段。3段まで来たら、4段目と5段目は資金で極められる
export const WAY_AT = [2, 4, 6], DEEP_COST = [30000, 90000];
export function parts(c, w) {
  const W = WAY[w], n = W.need[1](c), l = Object.entries(FORM).map(([k, o]) => { const x = o.a.w === w ? 'a' : o.b.w === w ? 'b' : null; return x && { t: `${FAC[k].name}「${o[x].name}」`, ok: formOf(c, k) === x, k }; }).filter(Boolean);
  return [...l, { coach: W.coach, ok: c.coach.some((x) => x.k === W.coach) }, { spon: W.spon, ok: W.spon.includes(c.spon?.k) }, { t: `${W.need[0]}${W.need[2]}人`, ok: n >= W.need[2], n }, { t: `${W.need[0]}${W.need[3]}人`, ok: n >= W.need[3], n }];
}
export const count = (c, w) => parts(c, w).filter((x) => x.ok).length;
const baseLv = (c, w) => WAY_AT.filter((n) => count(c, w) >= n).length;
export const wayLv = (c, w) => { if (!c.way) return 0; const b = baseLv(c, w), d = c.way.d[w] || 0; return b < 3 ? Math.max(b, d) : 3 + d; }; // 極めた段は、部品が外れても1〜2段残る
export const canDeepen = (c, w) => baseLv(c, w) >= 3 && (c.way.d[w] || 0) < DEEP_COST.length;
export const deepCost = (c, w) => DEEP_COST[c.way.d[w] || 0];
export function deepen(c, w) { const v = canDeepen(c, w) && deepCost(c, w); if (!v || c.money < v) return false; c.money -= v; c.way.d[w] = (c.way.d[w] || 0) + 1; say(c, `「${WAY[w].name}」の道を${3 + c.way.d[w]}段目まで極めた`, 1); return true; }
export const mainWay = (c) => Object.keys(WAY).map((w) => [w, wayLv(c, w), count(c, w)]).sort((a, b) => b[1] - a[1] || b[2] - a[2])[0];

// ---- 試合への効き目 ----
// 持ち味の効き目に足す値。match.js の fx に重ねる
export function wayFx(c) {
  const o = {}, add = (k, v) => { o[k] = Math.round(((o[k] || 0) + v) * 1000) / 1000; }, s = Math.min(3, first(c).filter((p) => p.star).length);
  for (const w in WAY) { const n = wayLv(c, w); if (n) for (const k in WAY[w].fx) add(k, WAY[w].fx[k] * n); }
  if (shape(c, 'md', 'a')) add('tire', -0.15); if (shape(c, 'an', 'a') && s) add('hold', -0.05 * s); if (shape(c, 'st', 'b') && nextFixture(c)?.home) add('gauge', 0.12);
  return o;
}
export const wayUp = (c) => 0.35 * Object.keys(WAY).reduce((a, w) => a + wayLv(c, w), 0); // 結果だけ見るときの、動きの効き目の目安

// ---- 試合の外への効き目 ----
export const wayGate = (c, side) => (1 + 0.04 * wayLv(c, 'town')) * (shape(c, 'st', 'a') ? 1 + 0.1 * Math.min(3, side.filter((p) => p?.star).length) : 1);
export const wayShop = (c, stars) => (1 + (shape(c, 'sh', 'a') ? 0.25 : 0.1) * Math.min(5, stars)) * (shape(c, 'sh', 'b') ? 1 + 0.09 * first(c).filter((p) => years(c, p) >= 3).length : 1);
export const wayGrow = (c, p) => (p.age <= 22 ? 1 + 0.1 * wayLv(c, 'grow') : 1) * (shape(c, 'tr', 'b') && p.got === c.season && !p.home ? 2 : 1);
export const benchRt = (c, p, rt) => (shape(c, 'tr', 'a') && p.age <= 22 ? Math.max(rt, 6.6) : rt);
export const wayCond = (c, p) => (shape(c, 'md', 'b') && years(c, p) >= 3 ? 0.3 : 0);
export const condLow = (c, p) => (shape(c, 'md', 'a') && p.age <= 22 ? 0 : -1);
export const waySell = (c, p) => (1 + 0.03 * wayLv(c, 'deal')) * (shape(c, 'yt', 'b') && p.home ? 1.2 : 1);
export const wayWoo = (c) => 1 + 0.1 * wayLv(c, 'star');
// 集める道が深いほど、名手は本来より強くなって来る
export function shine(c, p) { const n = wayLv(c, 'star'); move(p, n); p.pot = Math.min(TOP_OV, p.pot + n); return p; }
export const deals = (c) => (c.way?.s || []).reduce((a, [s, n]) => a + (s >= c.season - 1 ? n : 0), 0);
export function sold(c, p, fee) { if (!c.way || fee < price(p)) return; const l = c.way.s, x = l.find((q) => q[0] === c.season); if (x) x[1]++; else l.push([c.season, 1]); if (l.length > 2) l.shift(); }
// 一貫指導: 陣形でいちばん薄い位置の若手に、持ち味に合う特技を付ける
const FIT = { speed: 'dash', pass: 'eye', cannon: 'gun', dribble: 'drib', zone: 'zone', wall: 'hunt', all: 'iron' };
export const thinRole = (c, apt) => { const l = slotsOf(c), n = (r) => c.squad.filter((p) => apt(p, r) >= 2 && p.age < 30).reduce((a, p) => a + 1, 0) / l.filter((x) => x === r).length; return [...new Set(l)].sort((a, b) => n(a) - n(b))[0]; };
export function schooled(c, p) { const t = p.pos === 'GK' ? 'hand' : FIT[c.style || 'all'], l = canLearn(p); if (!p.tr.includes(t) && l.length) { const x = l.includes(t) ? t : 'iron'; if (!p.tr.includes(x)) p.tr = [x, ...p.tr].slice(0, 3); } return p; }
