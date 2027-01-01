// 育て方の分かれ道: 試合でしたプレーが、そのまま伸びる能力になる。特技を覚える節目では、2つの道から1つを選び、選んだ道は長所に、選ばなかった道は短所に寄る
import { clamp } from '../core/math.js';
import { canLearn } from '../data/traits.js';
import { tilt } from '../data/shape.js';
import { FAM, keysOf } from '../data/stat.js';

export const STAT = ['spd', 'sht', 'pas', 'dri', 'def'];
// 特技がどの道に入るか。書いていないもの（土壇場、兄貴分など）は、どの道でもない
const DIR = { gun: 'sht', curl: 'sht', long: 'sht', zone: 'sht', snap: 'sht', acro: 'sht', fk: 'sht', dash: 'spd', iron: 'spd', turn: 'spd', first: 'spd', slow: 'spd', drib: 'dri', trick: 'dri', nut: 'dri', spin: 'dri', sole: 'dri', shld: 'dri', eye: 'pas', heel: 'pas', out: 'pas', nee: 'pas', sld: 'def', just: 'pas', cross: 'pas', feed: 'pas', hunt: 'def', wall: 'def', head: 'def' };
export const dirOf = (t) => DIR[t];
export const ROAD = { spd: '走る道', sht: '決める道', pas: '出す道', dri: 'かわす道', def: '奪う道' };
const PTS = { shot: { sht: 1 }, goal: { sht: 2 }, launch: { sht: 1.5 }, beat: { dri: 2 }, dodge: { dri: 2.5 }, just: { pas: 1.5 }, steal: { def: 2 }, tackle: { def: 2 }, intercept: { def: 0.8 }, block: { def: 2 } };

// 試合の記録から、先発1人ずつの「したプレー」を能力ごとの点にする
export function played(log) {
  const o = Array.from({ length: 8 }, () => ({ spd: 0, sht: 0, pas: 0, dri: 0, def: 0 }));
  for (const x of log || []) {
    if (x.k === 'fulltime' && x.me) x.me.forEach(([po, run], i) => { if (o[i]) { o[i].pas += po * 0.45; o[i].spd += run * 0.13; } });
    if (x.z || !o[x.i] || x.own) continue; const g = PTS[x.k]; for (const k in g) o[x.i][k] += g[k]; if (x.k === 'goal' && o[x.a]) o[x.a].pas += 3;
  }
  return o;
}
// 位置ごとに、ふつうにしていてもたまる点が違うので、その分を割り引いて「いつもより多くしたこと」を見る
const USUAL = { DF: { spd: 6, sht: 1.5, pas: 2, dri: 1, def: 3.5 }, MF: { spd: 10, sht: 4.5, pas: 6, dri: 1.3, def: 4.2 }, FW: { spd: 10, sht: 4.8, pas: 9, dri: 1.3, def: 5 } }; // 1試合90秒を、ふつうの人が操作したときの平均
export function remember(p, o) {
  if (p.pos === 'GK' || !o) return; const pl = (p.pl ||= {}), u = USUAL[p.pos]; for (const k of STAT) { const v = Math.round(((pl[k] || 0) * 0.8 + o[k] / u[k]) * 10) / 10; if (v >= 0.1) pl[k] = v; else delete pl[k]; }
}
// いま、いちばん多くしているプレー
export const habit = (p, no) => STAT.filter((k) => k !== no && p.pl?.[k]).sort((a, b) => p.pl[b] - p.pl[a])[0];

// 成長1回で伸びる能力。4つのうち2つは、したプレーと選んだ道から決まる。総合に響きにくい能力は、そのぶん多く伸びる
const WT = { DF: { spd: 0.25, sht: 0.02, pas: 0.18, dri: 0.1, def: 0.45 }, MF: { spd: 0.2, sht: 0.15, pas: 0.35, dri: 0.2, def: 0.1 }, FW: { spd: 0.25, sht: 0.4, pas: 0.1, dri: 0.25, def: 0 } }, AVG = { DF: 0.33, MF: 0.25, FW: 0.32 };
export const gainOf = (p, k) => clamp(Math.round(AVG[p.pos] / Math.max(0.05, WT[p.pos][k])), 1, 3);
export function roadPick(r, p) {
  if (p.pos === 'GK') return null; const w = STAT.map((k) => (p.pl?.[k] || 0) ** 2 + Math.max(0, p.path?.[k] || 0) * 1.2), s = w.reduce((a, b) => a + b, 0); if (s < 1) return null;
  let u = r.next() * s; for (let i = 0; i < 5; i++) if ((u -= w[i]) < 0) return STAT[i]; return null;
}

// 節目で出す2つの候補。1つ目はよくしているプレーの道、2つ目は別の道
export function offerPick(c, p, r) {
  const l = canLearn(p); if (p.pos === 'GK' || !r) return (r ? r.shuffle(l) : l).slice(0, 2); const e = tilt(p), of = (k) => l.filter((t) => DIR[t] === k), first = habit(p), rank = STAT.filter((k) => of(k).length).sort((a, b) => e[b] + (p.pl?.[b] || 0) * 2 - e[a] - (p.pl?.[a] || 0) * 2);
  const a = first && of(first).length ? first : rank[0], rest = rank.filter((k) => k !== a), out = []; if (a) out.push(r.pick(of(a))); if (rest.length) out.push(r.pick(of(rest[Math.min(rest.length - 1, r.int(0, 1))]))); return out.length > 1 ? out : r.shuffle(l).slice(0, 2);
}
// 候補の1つを選ぶと、どうなるか（画面用）
export const roadNote = (p, t, all) => { const a = DIR[t], no = [...new Set(all.map((x) => DIR[x]))].filter((x) => x && x !== a); return a ? [ROAD[a], `${UP[a]}がこの先も伸びやすくなる${no.length ? `。${no.map((x) => UP[x]).join('と')}は少し苦手になる` : ''}`] : ['どの道でもない', '能力の形は変わらない']; };
export const UP = { spd: '速さ', sht: 'シュート', pas: 'パス', dri: 'ドリブル', def: '守備' };
// 選んだ道は長所へ、選ばなかった道は短所へ寄る
export const PATH = [4, -2];
// 能力の上限も、選んだ道は上がり、選ばなかった道は下がる
export function choose(p, t, all) { const a = DIR[t]; if (!a || p.pos === 'GK') return; const cap = (f, n) => { if (p.cap) for (const k of FAM[f]) p.cap[keysOf(p).indexOf(k)] += n; }; cap(a, PATH[0]); for (const x of new Set(all.map((y) => DIR[y]))) if (x && x !== a) cap(x, PATH[1]); const q = (p.path ||= {}); q[a] = (q[a] || 0) + PATH[0]; for (const x of new Set(all.filter((x) => x !== t && DIR[x] && DIR[x] !== a).map((x) => DIR[x]))) { q[x] = (q[x] || 0) + PATH[1]; if (!q[x]) delete q[x]; } }

// ---- 長く戦う名手 ----
// 名手は体が落ちはじめるのが3年遅く、引退も3年遅い。長所は、だれでも衰えにくい
export const lateBy = (p) => (p.star ? 3 : 0);

export const ceil = (p) => p.pot;
export const prime = (p) => { const e = tilt(p); if (!e) return p.star ? ['gk'] : []; return STAT.filter((k) => e[k] >= 6).sort((a, b) => e[b] - e[a]).slice(0, 2); };
