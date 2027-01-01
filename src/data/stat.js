// 細かい能力。まとめの値（速さ、シュート、パス、ドリブル、守備、体、GK）の下に、試合の別々の場面で効く項目がある
// 中の値(12〜132)と、画面の値(〜110)は目盛りが違う。70より上はゆるやかに上がるので、99は本当の長所だけに付く。100から上は limit.js
import { ageTop, later } from './age.js';
import { clamp, hashStr, RNG } from '../core/math.js';
import { MAX } from './limit.js';
import { base, overall } from './teams.js';

export { MAX };
export const FAM = { spd: ['acc', 'top'], sht: ['fin', 'pow'], pas: ['sho', 'lon'], dri: ['tec', 'fnt'], def: ['tac', 'rea'], phy: ['bod', 'air', 'sta'], gk: ['ref', 'hnd', 'ran', 'rsh'] };
export const FAM_NAME = { spd: '速さ', sht: 'シュート', pas: 'パス', dri: 'ドリブル', def: '守備', phy: '体', gk: 'キーパー' };
// [名前, 試合での効き目]
export const SUB = {
  acc: ['加速', '出足と、ためてから飛び出す数歩が速い'], top: ['最高速', '長い距離の競走に勝つ'],
  fin: ['決定力', 'ねらった隅へ、ぶれずに打てる'], pow: ['シュート力', '球が速く、よく曲がり、遠くからでも届く'],
  sho: ['短いパス', '足元へのパスがずれず、切られにくい'], lon: ['長いパス', 'スルー、浮き球、コーナーが速く正確'],
  tec: ['球さばき', '球が足から離れず、寄せられても失わない'], fnt: ['かわし', '「かわす」と切り返しが決まる'],
  tac: ['奪う力', '寄せたときと、足を出したときに奪える'], rea: ['読み', 'パスの通り道へ早く動き、かわされにくい'],
  bod: ['体の強さ', '体を当てられても、当てても負けない'], air: ['空中戦', '競り合いと、頭のシュートに強い'], sta: ['スタミナ', '全力で走れる時間が長い'],
  ref: ['反応', '打たれた瞬間に動き出す'], hnd: ['捕球', 'はじかずに取る。はじいても近くへこぼさない'], ran: ['守備範囲', '遠い隅へ来た球の読みと、手の届く広さ'], rsh: ['飛び出し', '1対1と、横からの球に強い'],
};
export const PARENT = Object.fromEntries(Object.entries(FAM).flatMap(([f, l]) => l.map((k) => [k, f])));
export const famsOf = (p) => (p.pos === 'GK' ? ['gk', 'pas', 'spd'] : ['spd', 'sht', 'pas', 'dri', 'def', 'phy']);
export const keysOf = (p) => (p.pos === 'GK' ? ['ref', 'hnd', 'ran', 'rsh', 'sho', 'lon'] : famsOf(p).flatMap((f) => FAM[f]));
export const shown = (v) => Math.round(v <= 70 ? v : 70 + ((Math.min(MAX, v) - 70) * 29) / 45);

// まとめの値からの差。名前と体つきから決めるので、同じ選手はいつも同じ。細かい値を持たない選手（ほかのクラブ）は、これで求める
const memo = new Map();
function dev(p) {
  if (!p.name) return null; const h = p.look?.h || 1, b = p.look?.b || 1, id = `${p.name}|${p.pos}|${h.toFixed(3)}|${b}`; let o = memo.get(id); if (o) return o;
  const r = new RNG(hashStr('sub' + id)), g = (s) => r.gauss() * s, w = clamp(0.5 + (b - 1) * 5 + (h - 1) * 4, 0, 1) - 0.5, L = 11, two = (a, c, v) => { v = Math.round(clamp(v, -L, L)); o[a] = v; o[c] = -v; }; o = {};
  const mean = (l) => { const m = Object.values(l).reduce((a, x) => a + x, 0) / Object.keys(l).length; for (const k in l) o[k] = Math.round(clamp(l[k] - m, -L - 3, L + 3)); };
  two('acc', 'top', g(5) - (h - 1) * 60); two('fin', 'pow', g(6) - w * 6); two('sho', 'lon', g(5.5)); two('tec', 'fnt', g(5)); two('tac', 'rea', g(4) + w * 9);
  const P = { DF: [3, 3, -5], MF: [-2, -4, 6], FW: [0, 2, -2], GK: [0, 0, 0] }[p.pos] || [0, 0, 0]; mean({ bod: w * 22 + g(4) + P[0], air: (h - 1) * 110 + g(5) + P[1], sta: g(6) + P[2] });
  mean({ ref: g(5), hnd: g(5), ran: g(4) + (h - 1) * 60, rsh: g(6) }); if (memo.size > 4000) memo.clear(); memo.set(id, o); return o;
}
export const famVal = (p, f) => p.st[f] ?? base(p); // 「体」を持たない選手は、総合と同じ高さとみなす
export const sub = (p, k) => { if (p.st[k] != null) return p.st[k]; const v = famVal(p, PARENT[k]), r = Math.max(0, 115 - v, Math.min(5, MAX - v)); return clamp(v + clamp(dev(p)?.[k] || 0, -r, r), 8, MAX); }; // 上端の近くでは差を縮めて、平均を保つ
// 試合に出る選手の能力一式。up は調子や位置の慣れ。95より上は、試合での差をなだらかにし、115から上はさらにゆるめる
const soft = (v) => (v <= 95 ? v : v <= 115 ? 95 + (v - 95) * 0.5 : 105 + (v - 115) * 0.4);
export function matchSt(p, up = 0) { const o = {}; for (const f in FAM) if (f !== 'gk' || p.st.gk != null) { o[f] = soft(clamp(famVal(p, f) + up, 1, MAX)); for (const k of FAM[f]) o[k] = soft(clamp(sub(p, k) + up, 1, MAX)); } return o; }

// ---- 自分のクラブの選手 ----
// 細かい値を実際に持たせ、伸びの上限を決める。上限は総合の伸びしろからの差で持つので、伸びしろが広がれば上限も上がる
export const top = (p) => p.pot ?? overall(p);
export const capOf = (p, k) => clamp(top(p) + (p.cap?.[keysOf(p).indexOf(k)] ?? 3), 12, MAX);
// 特訓で伸ばせるのは、いまの年齢の上限まで。頂点の年齢に近づくほど上がる
export const line = (p) => Math.min(top(p) - later(p), ageTop(p) + 4); // いまの年齢で届く総合
export const capNow = (p, k) => Math.min(capOf(p, k), Math.round(capOf(p, k) - top(p) + line(p)));
export const roomOf = (p, k) => Math.max(0, capOf(p, k) - p.st[k]);
const MORE = [8, 7, 5, 4, 3, 2, 2, 1, 1, 0, 0, -1, -2], MORE_GK = [7, 5, 3, 2, 1, 0]; // 長所ほど上限が高く、短所はほとんど伸びない
export function own(p) {
  const l = keysOf(p); if (p.st.sho == null) { const n = {}; for (const f of famsOf(p)) for (const k of FAM[f]) n[k] = Math.round(sub(p, k)); if (p.pos !== 'GK') p.st.phy = Math.round(base(p) * 10) / 10; Object.assign(p.st, n); sync(p); }
  if (!p.cap) { const o = overall(p), T = LEAN[p.pos], s = l.slice().sort((a, b) => p.st[b] - T[PARENT[b]] - (p.st[a] - T[PARENT[a]])); p.cap = []; s.forEach((k, i) => (p.cap[l.indexOf(k)] = Math.round(p.st[k] - o + (p.pos === 'GK' ? MORE_GK : MORE)[i]))); }
  return p;
}
const LEAN = { GK: { gk: 6, pas: -6, spd: -14 }, DF: { spd: 0, sht: -9, pas: -3, dri: -9, def: 9, phy: 0 }, MF: { spd: 0, sht: -3, pas: 7, dri: 5, def: -2, phy: 0 }, FW: { spd: 6, sht: 9, pas: -3, dri: 6, def: -9, phy: 0 } };
// まとめの値を、細かい値の平均に合わせる
export function sync(p) { for (const f of famsOf(p)) p.st[f] = Math.round((FAM[f].reduce((a, k) => a + p.st[k], 0) / FAM[f].length) * 10) / 10; return p; }
// 1つを n だけ伸ばす。上限で止まる。返すのは画面の値で増えた分
export function raise(p, k, n, cap = capOf(p, k)) { const a = p.st[k]; p.st[k] = Math.min(Math.max(a, cap), a + n); sync(p); return shown(p.st[k]) - shown(a); }
// まとめて上げ下げする。f は 'all' か、まとめの名前
export function move(p, d, f = 'all') { if (p.st.sho == null) { for (const k in FAM) if ((f === 'all' || f === k) && p.st[k] != null) p.st[k] = clamp(Math.round(p.st[k] + d), 12, MAX); return p; } for (const g of famsOf(p)) if (f === 'all' || f === g) for (const k of FAM[g]) p.st[k] = clamp(Math.round(p.st[k] + d), 8, MAX); if (f === 'all') for (const k in FAM) if (!famsOf(p).includes(k) && p.st[k] != null) p.st[k] = clamp(Math.round(p.st[k] + d), 12, MAX); return sync(p); }
// 特訓: 1回で画面の値がおよそ2上がる
export const STEP = 3;
export const stepOf = (p, k) => Math.max(0, shown(Math.min(capNow(p, k), p.st[k] + STEP)) - shown(p.st[k]));
