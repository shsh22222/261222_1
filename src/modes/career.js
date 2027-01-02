// クラブ経営: 5部から日本一、そして世界一をめざす。リーグ7試合と全国杯、移籍、育成、契約、施設。海外は far.js
import { RNG, clamp, hashStr } from '../core/math.js';
import { LV_RATE } from './records.js';
import { LEARN_AT, ROLES, apt, aptUp, detail } from '../data/roles.js';
import { TRAITS, canLearn, condUp, mindOf } from '../data/traits.js';
import { STARS, starById } from '../data/stars.js';
import { ARCS, arcOf, quirk } from '../data/arc.js';
import { album, arcs, canAim, meetArc, meetLegends, newWorld, ready, rivalStar, tickWorld, tripCost } from './world.js';
import { FAR, LEAGUES, edgeOf, farIds, farNow, farSquad, farStr, inFinals, isFar, isFarClub, meet, moveOn, newFinals, otherChamp, shuffleFar, stages, takeFar } from './far.js';
import { FAC, FAC_MAX, LIM_MAX, addBond, coachLv, endDeep, facGate, facGrow, facHeal, facName, fanGate, fanRank, fillDeep, formLv, inProj, bonds, kitOut, matchDeep, plus, projCost, projSeats, coachPool, coachFee, coachSeats, styleLv, tidyDeep, toCoach, yearDeep } from './deep.js';
import { MAX, FAM, PARENT, STEP, famsOf, keysOf, capNow, move as moveSt, own, raise, roomOf, shown, stepOf, sync, line } from '../data/stat.js';
import { ageTop, fading, later, peakAt, ripe, ripen, rising, speed, yearly } from '../data/age.js';
import { ceil, choose, gainOf, lateBy, offerPick, played, prime, remember, roadPick } from './grow.js';
import { FORM, FORM_AT, formOf, benchRt, condLow, shape, schooled, sold, thinRole, wayCond, wayGate, wayGrow, waySell, wayUp, mainWay } from './way.js';
import { dealRate, sellRate, swapFor } from './deal.js';
import { FEATS, endQ, fillQ, liking, openQ, stepQ } from './quest.js';
import { fitAge, sprout } from './young.js';
import { CLUBS, FORMATIONS, OLD_FORM, makePlayer, overall, randomName, squadOf, STAT_KEYS, teamById } from '../data/teams.js';

export const DIV_NAME = { 1: '1部', 2: '2部', 3: '3部', 4: '4部', 5: '5部', 0: '黒潮リーグ', '-1': '太陽リーグ', '-2': '王冠リーグ', '-3': '天空リーグ' }; // 0から下は海外
export const PRIZE = { 1: [6000, 3600, 2600, 2000, 1600, 1200, 800, 600], 2: [3600, 2600, 1700, 1300, 1000, 800, 600, 400], 3: [2200, 1600, 1100, 850, 650, 500, 400, 300], 4: [1400, 1000, 700, 550, 450, 350, 300, 200], 5: [1000, 720, 520, 420, 340, 280, 230, 180], 0: [7000, 4800, 3700, 2900, 2300, 1800, 1500, 1200], '-1': [8500, 6000, 4500, 3500, 2800, 2200, 1800, 1400], '-2': [11000, 7500, 5600, 4300, 3400, 2700, 2200, 1700], '-3': [16000, 11000, 8200, 6400, 5000, 4000, 3200, 2500] };
export const LV_PRIZE = [1, 1, 1.2, 1.4, 1.7, 2, 2.5]; // 相手の強さごとの、リーグ賞金の倍率
export const SQUAD_MAX = 26;
export const HEAT_MAX = 12;
export const DAYS = 7;
export const CUP_ROUND = ['1回戦', '準々決勝', '準決勝', '決勝'];
export const CUP_AT = [1, 3, 5, 7]; // 全国杯の各回を、リーグを何節終えたところで行うか
const CUP_PAY = [0, 200, 500, 1100, 3000]; // 勝ち抜いた回数ごとの賞金
// 勝ち抜きの大会。j=全国杯 w=世界一決定戦（リーグがすべて終わったあとに続けて行う）
export const CUPS = { j: { name: '全国杯', rd: CUP_ROUND, at: CUP_AT, pay: CUP_PAY }, w: { name: '世界一決定戦', rd: CUP_ROUND.slice(1), at: [DAYS, DAYS, DAYS], pay: [0, 1500, 3000, 6000] } };
export const cupOf = (c) => CUPS[c.nc?.k || 'j'];
const BASE = { 1: 84, 2: 69.5, 3: 59.5, 4: 48.4, 5: 41.3 }; // 各部の平均的な強さ
export const GATE = { 1: 820, 2: 520, 3: 330, 4: 210, 5: 150, 0: 950, '-1': 1100, '-2': 1250, '-3': 1500 }, GRANT = { 1: 2000, 2: 1100, 3: 600, 4: 300, 5: 230, 0: 2200, '-1': 2400, '-2': 2700, '-3': 3200 };
export const FOCUS = { all: '全体', atk: '攻撃', def: '守備', run: '走力' };
const mean = (l) => l.reduce((a, p) => a + overall(p), 0) / (l.length || 1);
const r10 = (v) => Math.round(v / 10) * 10;

// ---- 選手 ----
function potOf(r, p) { const o = overall(p), a = p.age; return Math.min(96, o + (a <= 18 ? r.int(9, 24) : a <= 21 ? r.int(5, 17) : a <= 24 ? r.int(3, 11) : a <= 28 ? r.int(0, 5) : 0)); }
const grownUp = (p) => ripen(p, overall(p));
export function dress(r, p) { // 経営に使う項目を足す
  p.age ??= r.int(18, 32); if (p.pot == null) { p.pot = potOf(r, p); grownUp(p); } if (!p.star) p.look.h = Math.round(p.look.h * 1000) / 1000; return gift(p);
}
// 位置がなかったころに迎えた名手には、名鑑どおりの位置や利き足を付ける
const known = (p) => { const s = p.star && !p.ro && starById(p.star); return s ? Object.assign(p, { ro: s.ro, r2: s.r2.slice(), ft: s.ft, wf: s.wf, ps: s.ps }) : p; };
// 特技と成長タイプ。名前と能力から決めるので、前の版のセーブの選手にも同じように付く
function gift(p) {
  detail(known(p));
  if (p.tr) { p.gt ??= 'std'; return p; } const a = arcOf(p), r = new RNG(hashStr(`gift${p.name}${p.pos}${p.num}${STAT_KEYS.map((k) => p.st[k]).join()}`)), u = r.next(), v = r.next(); p.tr = a ? [...a.tr] : [];
  for (let n = u < 0.5 ? 0 : u < 0.92 ? 1 : 2; n > (a ? 1 : 0); n--) p.tr.push(r.pick(canLearn(p)));
  p.gt ??= v < 0.2 ? 'early' : v < 0.42 ? 'late' : v > 0.96 && p.pot - overall(p) > 9 ? 'gen' : 'std'; if (p.gt === 'late' && p.age > 22 && p.age < 30) p.pot = Math.min(96, p.pot + r.int(3, 8)); return p;
}
const mine = (r, p) => { dress(r, p); p.xp ??= 0; p.con ??= 2; delete p.fit; p.cond ??= 0; p.s ??= { ap: 0, g: 0, a: 0, r: 0 }; p.tot ??= { ap: 0, g: 0, a: 0 }; p.lv ??= 0; own(p); p.o0 ??= overall(p); p.log ??= []; return p; };
export const room = (p) => { const d = Math.max(ceil(p) - overall(p), rising(p) ? 1 : 0); return d >= 13 ? '特大' : d >= 7 ? '大' : d >= 3 ? '中' : d > 0 ? '小' : 'なし'; };
const peak = (v) => 1 + Math.max(0, v - 84) * 0.15; // 世界の頂点に近い選手ほど、急に高くなる
export const price = (p) => Math.max(80, r10(Math.pow(Math.max(1, overall(p) - 38), 1.95) * 1.5 * (p.age < 21 ? 1.2 : p.age > 29 ? 0.7 : 1) * (p.pot && p.age < 25 ? 1 + Math.max(0, p.pot - overall(p)) * 0.02 : 1) * (1 + (p.tr?.length || 0) * 0.06) * peak(overall(p))));
export const sellPrice = (p) => r10(price(p) * 0.4);
export const wage = (p) => Math.max(6, Math.round(Math.pow(Math.max(1, overall(p) - 38), 2.6) * 0.031 * (1 + Math.max(0, overall(p) - 84) * 0.06))); // 1年分。強い選手ほど急に高くなる
export const wages = (c) => c.squad.reduce((a, p) => a + wage(p), 0);

export function createClub({ name, short, kit, away, seed }) {
  const r = new RNG(seed || (Math.random() * 1e9) | 0);
  const c = { name, short, kit, away, form: '2-3-2', div: 5, season: 1, day: 0, seed: r.int(1, 1e9), squad: [], order: [], uid: 1, history: [], peak: 5 };
  const plan = [['GK', 42, 'GK'], ['DF', 41, 'CB'], ['DF', 40, 'CB'], ['MF', 43, 'DM'], ['MF', 41, 'OM'], ['FW', 46, 'CF'], ['FW', 42, 'AT'], ['MF', 41, 'OM'], ['GK', 36, 'GK'], ['DF', 37, 'SB'], ['DF', 36, 'SB'], ['MF', 38, 'WG'], ['FW', 38, 'WG']];
  const nums = { GK: [1, 21], DF: [2, 3, 4, 5], MF: [6, 8, 14, 7], FW: [10, 9, 11] }, names = new Set();
  for (const [pos, str, role] of plan) { let n; do n = randomName(r); while (names.has(n)); names.add(n); c.squad.push(detail({ ...makePlayer(r, { pos, str, name: n, num: nums[pos].shift() }), id: c.uid++, xp: 0, age: r.int(17, 24) }, role)); quirk(c.squad.at(-1)); }
  autoPick(c); upgrade(c); autoPick(c); newSeason(c, r); c.ev = null;
  return c;
}
// 位置がなかったころのセーブでは、いまの先発をその枠の本職にして、急に弱くならないようにする
const place = (c) => slotsOf(c).forEach((role, i) => { const p = byId(c, c.order[i]); if (p && !p.ro) { detail(known(p), role); if (apt(p, role) < 3 && role !== 'GK' && p.pos !== 'GK') p.r2.push(role); } });
// 前の版のセーブに、足りない項目を足す。途中のシーズンはそのまま続けられる
// あとから増えた項目。どの版のセーブでも、足りなければ初期値を入れる
function fill(c) { c.heat ??= 0; c.foe ??= null; c.ev ??= null; c.vow ??= null; c.hall ??= []; c.dream ??= {}; c.crown ??= {}; c.lvs ??= []; c.hw ??= 0; c.sold ??= []; c.far ??= { open: c.dream.first || c.honor.some((h) => h.t === '日本一') || Object.keys(c.crown).length ? 1 : 0, n: 0 }; place(c); const older = (c.season > 1 || c.day > 0) && c.squad.some((p) => !p.cap); for (const p of c.squad) mine(null, p); if (older) say(c, '選手の能力が13項目に分かれた。数字の見せ方が変わり、99は特別な長所にだけ付く。総合と強さはそのまま', 1); for (const id in c.w.sq) c.w.sq[id].forEach((p, i) => gift(detail(known(p), roleIn(id, i)))); c.scout?.forEach((p) => p && gift(p)); c.rv?.youth?.forEach(gift); for (const t of CLUBS) if (!(t.id in c.w.div)) { const r = new RNG(hashStr(`new${c.seed}-${t.id}`)); c.w.div[t.id] = 5; c.w.sq[t.id] = squadOf(t).map((p, i) => { const q = detail(dress(r, { ...p, st: { ...p.st }, look: { ...p.look } }), roleIn(t.id, i)); q.id = 'w' + c.w.uid++; return q; }); if (t.div < 5) { const d = BASE[5] + 1 - mean(c.w.sq[t.id]); for (const p of c.w.sq[t.id]) shift(p, d); } } // 5部ができる前のセーブには、新しいクラブを足す
  if (!c.far.out) { c.far.out = Object.fromEntries(FAR.map((d) => [d, farIds(d).slice(7)])); if (c.far.n && c.far.open === 3) { c.far.open = 4; say(c, '世界一のクラブだけが招かれる「天空リーグ」から、招待状が届いた', 1); } }
  if ((c.ag || 0) < 2) { const was = c.ag; if (was || c.season > 1 || c.day > 0) { // 名手と若手の基準を見直す前のセーブ: 名手は新しい基準のぶん上げ、自分の若手はそのまま。ほかのクラブの若すぎる選手は、力に合う年齢にする
      for (const p of [...c.squad, ...Object.values(c.w.sq).flat()]) { const s = p.star && starById(p.star); if (s) { const d = Math.min(s.ov - s.ov0, 97 - overall(p)); if (d > 0) moveSt(p, d); p.pot = Math.max(p.pot, s.pot, c.squad.includes(p) ? 96 : 0); } }
      for (const p of c.squad) { const d = Math.ceil(overall(p) - ageTop(p)); if (d > 0) p.pre = d; } for (const p of [...Object.values(c.w.sq).flat(), ...(c.scout || [])]) if (p && !p.star) fitAge(p);
      say(c, '名手の力の基準を引き上げた。若手は、年齢なりの力から大きく伸びるようになった', 1); } if (was) c.ag = 2; }
  if (!c.ag) { c.ag = 2; for (const p of [...c.squad, ...Object.values(c.w.sq).flat(), ...(c.scout || []), ...(c.rv?.youth || [])]) if (p) grownUp(p); if (older || c.season > 1 || c.day > 0) say(c, '選手の育ち方を見直した。26〜29歳ごろに頂点が来て、若い選手は毎年少しずつ伸びる', 1); } // 年齢なりの伸びしろ
  if (!c.cx) { c.cx = 1; for (const p of c.squad) { const s = p.star && starById(p.star); if (s && !fading(p)) p.pot = Math.max(p.pot, s.pot); } if (older || c.season > 1 || c.day > 0) say(c, `能力と総合の上限が、99から110に広がった。「限界突破」は1人5回まで。名手は${STARS.length}人に増え、選手は${SQUAD_MAX}人まで登録できる`, 1); } // 上限が99だったころのセーブ
  if (c.cx < 2) { c.cx = 2; for (const p of [...c.squad, ...Object.values(c.w.sq).flat()]) if (p.star) p.name = starById(p.star)?.name || p.name; // 名前を改めた名手がいる
    if (older || c.season > 1 || c.day > 0) say(c, `世界の名手が${STARS.length}人に増えた。一芸を持つ「異能」の選手も、各地に現れている`, 1); }
  fillDeep(c); fillQ(c); if (!c.wd) newWorld(c); for (const p of c.squad) meetArc(c, p); if (c.far.open > 3) meetLegends(c); c.wd.rep?.list.forEach((x) => x.p && detail(x.p)); return c; }
// 7人制だったころのセーブを8人制にする。陣形は名前を読み替え、並びの最後に1人ずつ足す
function eight(c) {
  if (c.order.length > 7 && !OLD_FORM[c.form]) return; const f = (k) => OLD_FORM[k] || k; c.form = f(c.form); if (c.mas?.f) c.mas.f = Object.fromEntries(Object.entries(c.mas.f).map(([k, v]) => [f(k), v]));
  if (c.q) { if (c.q.f) c.q.f = f(c.q.f); if (c.q.y) { if (c.q.y.f) c.q.y.f = f(c.q.y.f); c.q.y.seven = ''; } if (c.q.ft) c.q.ft = Object.fromEntries(Object.entries(c.q.ft).map(([k, v]) => [f(k), v])); }
  for (const id in c.w?.sq || {}) { const l = c.w.sq[id]; if (l.length !== 7) continue; const t = teamById(id), r = new RNG(hashStr(`eight${c.seed}-${id}`)), [pos, , , role] = FORMATIONS[t.form][6], used = new Set(l.map((p) => p.num)), p = makePlayer(r, { pos, str: mean(l), region: t.region || 'jp', num: 12 }); while (used.has(p.num)) p.num++; detail(p, role); p.age = r.int(20, 31); fitAge(p); dress(r, p); p.id = 'w' + c.w.uid++; l.push(p); }
}
// 自分のクラブの8人目。新しい枠が本職の選手を1人迎え、控えも含めていちばん合う人を先発に入れる
function eighth(c) {
  if (c.order.length !== 7) return c; const role = slotsOf(c)[7], r = new RNG(hashStr(`eight${c.seed}`));
  if (c.squad.length < SQUAD_MAX) { const p = makePlayer(r, { pos: ROLES[role].pos[0], str: strength(c) - 1, num: 14 }); p.age = r.int(20, 26); fitAge(p); detail(p, role); const q = join(c, dress(r, p), 3); say(c, `試合が8人制になった。新しい仲間の${q.name}（${ROLES[role].name}）が加わった`, 1); }
  const v = (p) => overall(p) + aptUp(p, role) - (p.pos === 'GK' ? 99 : 0); c.order.push(c.squad.filter((p) => !c.order.includes(p.id)).sort((a, b) => v(b) - v(a))[0].id); return c;
}
export function upgrade(c) {
  if (!c) return c; eight(c); if (c.v >= 2) return eighth(fill(c));
  const r = new RNG(hashStr('up' + c.seed));
  c.v = 2; c.money = { 5: 300, 4: 400, 3: 900, 2: 1800, 1: 3500 }[c.div]; c.trust = 50; c.fac = { st: 1, tr: 1, yt: 1 }; c.focus = 'all'; c.news = []; c.nego = {}; c.bid = null; c.sc = {}; c.nc = null; c.honor = []; c.rv = null;
  place(c); for (const p of c.squad) mine(r, p);
  const w = (c.w = { uid: 1, div: {}, sq: {} });
  for (const t of CLUBS) { w.div[t.id] = t.div; w.sq[t.id] = squadOf(t).map((p) => { const q = dress(r, fitAge({ ...p, age: r.int(18, 32), st: { ...p.st }, look: { ...p.look } })); q.id = 'w' + w.uid++; return q; }); }
  // 自分がいる部から順に、あふれた1クラブを下の部へ送る
  for (let d = c.div; d < 5; d++) { const l = CLUBS.filter((t) => w.div[t.id] === d).sort((a, b) => a.str - b.str), out = l.find((t) => d !== c.div || !c.teams?.includes(t.id)) || l[0]; w.div[out.id] = d + 1; }
  fill(c); if (c.teams) { setGoal(c); c.scout?.forEach((p) => p && dress(r, p)); }
  return eighth(c);
}
const inDiv = (c, d) => isFar(d) ? farNow(c, d) : Object.keys(c.w.div).filter((id) => c.w.div[id] === d);
export const say = (c, t, big) => { c.news.unshift({ s: c.season, d: c.day, t, big: big ? 1 : 0 }); if (c.news.length > 24) c.news.length = 24; };

// ---- チーム ----
const byId = (c, id) => c.squad.find((p) => p.id === id);
export const myTeam = (c) => ({ id: 'me', name: c.name, short: c.short, home: c.kit, away: c.away, form: c.form, style: c.style || 'all', str: Math.round(power(c)), div: c.div, region: 'jp', apt: 1, squad: c.order.map((id) => byId(c, id)), ...(c.mas ? kitOut(c) : {}) });
export const rival = (c, id) => { const t = teamById(id), sq = c.w && squadIn(c, id); return sq ? { ...t, str: Math.round(mean(sq)), div: divOf(c, id), squad: sq, players: sq } : t; };
export const divOf = (c, id) => (id === 'me' ? c.div : c.w.div[id] ?? teamById(id).div);
export function strength(c) { const l = c.order.map((id) => byId(c, id)).filter(Boolean); return l.length ? Math.round(mean(l)) : 0; }
// 調子と位置の慣れを入れた、実際の力。画面の「戦力」は、これを丸めて見せる（目標や名手の条件など、判定は strength で行う）
export const power = (c) => { const l = slotsOf(c).map((role, i) => [byId(c, c.order[i]), role]).filter((x) => x[0]); return l.reduce((a, [p, role]) => a + overall(p) + condUp(p) + aptUp(p, role), 0) / (l.length || 1) + plus(c); };
export const slotsOf = (c) => ['GK', ...FORMATIONS[c.form].map((f) => f[3])];
// 先発を自動で選ぶ（order[0]=GK, 以降は陣形の並び）。まず本職（◎か○）で埋め、足りない枠だけ△や×で補う。
// 8つの枠への置き方をすべて比べて、力の合計がいちばん高い並びにする
const PICK = [-2000, -500, -3, 0];
export function autoPick(c) {
  const slots = slotsOf(c), n = slots.length, full = (1 << n) - 1; let best = new Map([[0, { v: 0, l: null }]]);
  for (const p of c.squad) {
    const base = overall(p) + condUp(p) + liking(c, p), next = new Map(best);
    for (const [k, e] of best) for (let i = 0; i < n; i++) { if (k & (1 << i)) continue; const role = slots[i], v = e.v + base + PICK[apt(p, role)] - ((role === 'GK') !== (p.pos === 'GK') ? 900 : 0), q = k | (1 << i), o = next.get(q); if (!o || v > o.v) next.set(q, { v, l: [i, p.id, e.l] }); }
    best = next;
  }
  const out = Array(n).fill(null); for (let l = best.get(full)?.l; l; l = l[2]) out[l[0]] = l[1];
  if (out.every((x) => x != null)) c.order = out; return c;
}
// 本職（◎か○）の選手を置けていない枠の名前
export const lacking = (c) => [...new Set(slotsOf(c).filter((role, i) => apt(byId(c, c.order[i]), role) < 2))].map((k) => ROLES[k].name);
// いまの陣形で、こなせる人数が枠より少ない位置。pos を渡すと、その役割の中から探す
const short = (c, pos) => { const l = slotsOf(c); return l.find((k) => (!pos || ROLES[k].pos.includes(pos)) && c.squad.filter((p) => apt(p, k) >= 2).length < l.filter((x) => x === k).length); };
// 慣れない位置で出つづけると、×から△、○と上がり、最後に本職になる。本職は4つまで
function settleIn(c, side, ratings) {
  const out = [];
  slotsOf(c).forEach((role, i) => {
    const p = side[i], a = p && apt(p, role); if (!p || a === 3 || role === 'GK' || p.pos === 'GK' || p.r2.length >= 3) return;
    const rx = (p.rx ||= {}), step = LEARN_AT[a] - (LEARN_AT[a + 1] || 0); rx[role] = (rx[role] || 0) + (ratings?.[i] >= 7 ? 1.5 : 1); if (rx[role] < step) return;
    if (a < 2) { rx[role] -= step; (p.r1 ||= {})[role] = a + 1; return; }
    p.r2.push(role); delete rx[role]; if (!Object.keys(rx).length) delete p.rx; if (p.r1) { delete p.r1[role]; if (!Object.keys(p.r1).length) delete p.r1; }
    out.push({ name: p.name, role }); say(c, `${p.name}が${ROLES[role].name}を覚えた`, 1);
  });
  return out;
}
export function swap(c, i, id) { const j = c.order.indexOf(id); if (j >= 0) [c.order[i], c.order[j]] = [c.order[j], c.order[i]]; else c.order[i] = id; }

// 次の試合の調子。前の調子を半分引きつぎ、点や助けで上がる。続けて出ても下がらない
// 性格で波の大きさが変わり、医務室と体のコーチ、ムードメーカーが底上げする
function nextCond(c, r, p, v) { const m = mindOf(p), k = m === 'cool' ? 0.45 : m === 'fickle' ? 1.35 : 0.8; p.cond = clamp(Math.round(p.cond * 0.5 + r.gauss() * k + 0.15 + (m === 'fickle' ? 0.1 : 0) + 0.05 * (c.fac.md - 1) + 0.04 * coachLv(c, 'vet') + (c.order.some((id) => byId(c, id)?.tr.includes('mood')) ? 0.2 : 0) + wayCond(c, p) + v), p.tr.includes('iron') ? 0 : condLow(c, p), 2) || 0; }
// ---- 1年の始まり ----
// again: 開幕前に舞台を選び直したとき。移籍や名手の動きは、もう一度は起こさない
export function newSeason(c, r = new RNG(c.seed + c.season * 77), again = false) {
  const others = inDiv(c, c.div); c.lvs = []; c.hw = 0; c.vow = null; c.sold = [];
  if (!c.foe) { const s = strength(c), id = others.slice().sort((a, b) => Math.abs(teamStr(c, a) - s - 1) - Math.abs(teamStr(c, b) - s - 1))[0]; c.foe = { id, w: 0, d: 0, l: 0 }; }
  c.day = 0; c.teams = ['me', ...others]; c.table = Object.fromEntries(c.teams.map((t) => [t, { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 }])); c.results = []; c.sc = {}; c.nego = {}; c.bid = null; c.rv = null;
  const cr = new RNG(hashStr(`cond${c.seed}-${c.season}`)); for (const p of c.squad) { p.cond = 0; nextCond(c, cr, p, 0); p.s = { ap: 0, g: 0, a: 0, r: 0 }; }
  // 総当たり（円卓方式）
  const ids = r.shuffle(c.teams), n = ids.length, days = [];
  for (let d = 0; d < n - 1; d++) { const g = []; for (let i = 0; i < n / 2; i++) { const a = ids[i], b = ids[n - 1 - i]; g.push((d + i) % 2 ? [b, a] : [a, b]); } days.push(g); ids.splice(1, 0, ids.pop()); }
  c.days = days; if (isFar(c.div)) { c.nc = null; c.far.go ??= c.season; } else newCup(c, r); setGoal(c); scouting(c);
  const g = grant(c); if (c.money < 0) { c.money = 0; c.trust = clamp(c.trust - 20, 0, 100); say(c, 'フロントが赤字を穴埋めした。信頼が20下がった', 1); } c.money += g; say(c, `${c.season}年目が開幕。フロントから強化費${g.toLocaleString('ja-JP')}万円`, 1);
  openQ(c, again);
  if (again) { makeBid(c, r); return c; }
  yearDeep(c); const rs = rivalStar(c, new RNG(hashStr(`rs${c.seed}-${c.season}`))); if (rs) say(c, `${nameOf(c, rs.id)}が${rs.s.c}の「${rs.s.nick}」${rs.s.name}を獲得した`, 1);
  aiMarket(c, r); makeBid(c, r);
  return c;
}
const grant = (c) => r10(GRANT[c.div] * (0.5 + c.trust / 100));
// 開幕前なら、戦う舞台を選び直せる
export const canTravel = (c) => !c.rv && c.day === 0 && !c.results.length && stages(c).length > 0;
export function travel(c, d) { if (!canTravel(c) || d === c.div || !stages(c).includes(d)) return false; c.money -= grant(c); c.news = c.news.filter((x) => !(x.s === c.season && x.t.includes('が開幕。'))); c.div = d; newSeason(c, undefined, true); return true; }
function setGoal(c) {
  const s = strength(c), exp = c.teams.filter((t) => t !== 'me' && teamStr(c, t) > s).length + 1, rank = clamp(exp - 1, c.div <= 1 ? 1 : 2, isFar(c.div) ? 5 : 4), cup = { 5: 1, 4: 1, 3: 1, 2: 2, 1: 3 }[c.div];
  c.goal = { rank, pay: r10(PRIZE[c.div][3] * 0.6), cup: c.nc && cup ? cup : 0, cupPay: r10(PRIZE[c.div][3] * 0.4) };
}
// 開幕前だけ、目標を一段高くできる。賞金は2倍、信頼の上下も大きくなる
export const canBold = (c) => c.day === 0 && !c.results.length && !c.goal.bold && (c.goal.rank > 1 || !!c.goal.cup);
export function boldGoal(c) { if (!canBold(c)) return false; const g = c.goal; if (g.rank > 1) g.rank = Math.max(1, g.rank - 2); else g.cup = 4; g.pay *= 2; g.cupPay *= 2; g.bold = 1; return true; }
export const goalText = (c) => [[c.goal.rank === 1 ? 'リーグ優勝' : `リーグ${c.goal.rank}位以内`, c.goal.pay], ...(c.goal.cup ? [[c.goal.cup === 4 ? '全国杯で優勝' : `全国杯で${CUP_ROUND[c.goal.cup]}に進む`, c.goal.cupPay]] : [])];

// ---- 全国杯 ----
function newCup(c, r) {
  const d1 = inDiv(c, 1), far = !!c.foe && c.w.div[c.foe.id] !== c.div, rest = r.shuffle([...inDiv(c, 2), ...inDiv(c, 3), ...inDiv(c, 4), ...inDiv(c, 5)]).sort((a, b) => far * ((b === c.foe.id) - (a === c.foe.id))), all = [...d1, ...rest].slice(0, 15), weak = all.filter((t) => c.w.div[t] >= (c.div > 3 ? c.div - 1 : c.div)), op = far ? c.foe.id : r.pick(weak.length ? weak : all), left = r.shuffle(all.filter((t) => t !== op)), pairs = [[...r.shuffle(['me', op])]];
  for (let i = 0; i < 14; i += 2) pairs.push([left[i], left[i + 1]]);
  c.nc = { round: 0, rounds: [r.shuffle(pairs).flat()], scores: [], out: false, champ: false };
}
const cupOn = (c) => c.nc && !c.nc.out && !c.nc.champ;
function cupStep(c, r, my, op, pens) {
  const k = c.nc, l = k.rounds.at(-1), next = [], sc = [];
  for (let i = 0; i < l.length; i += 2) {
    const [a, b] = [l[i], l[i + 1]]; let x, y, p = null;
    if (a === 'me' || b === 'me') { [x, y] = a === 'me' ? [my, op] : [op, my]; if (pens) p = a === 'me' ? pens : [pens[1], pens[0]]; } else { [x, y] = simScore(r, teamStr(c, a), teamStr(c, b)); if (x === y) p = r.chance(0.5) ? [r.int(4, 5), 3] : [3, r.int(4, 5)]; }
    sc.push([x, y, p]); next.push(x > y || (x === y && p && p[0] > p[1]) ? a : b);
  }
  k.scores.push(sc); k.rounds.push(next); return next;
}

export const cupWins = (c) => (c.nc ? (c.nc.champ ? 4 : c.nc.round) : 0);
export const nextFixture = (c) => {
  if (c.rv) return null;
  if (cupOn(c) && cupOf(c).at[c.nc.round] <= c.day) { const l = c.nc.rounds[c.nc.round], i = l.indexOf('me'); return { cup: true, rd: c.nc.round, home: i % 2 === 0, op: l[i ^ 1] }; }
  const f = c.days[c.day]?.find((g) => g.includes('me')); return f ? { home: f[0] === 'me', op: f[0] === 'me' ? f[1] : f[0] } : null;
};
export const fixtureName = (f, c, bare) => (f.cup ? `${cupOf(c).name} ${cupOf(c).rd[f.rd]}` : `${isFar(c.div) && !bare ? DIV_NAME[c.div] + ' ' : ''}第${c.day + 1}節`);
export const teamStr = (c, id) => (id === 'me' ? strength(c) : c.w?.sq[id] ? Math.round(mean(c.w.sq[id])) : c.far && isFarClub(id) ? farStr(c, id) : teamById(id).str);
export function simScore(r, a, b) { const p = (l) => { let k = 0, x = Math.exp(-l), s = x, u = r.next(); while (u > s && k < 9) { k++; x *= l / k; s += x; } return k; }; const d = (a - b) / 14; return [p(clamp(1.45 * Math.exp(d * 0.55), 0.2, 5)), p(clamp(1.25 * Math.exp(-d * 0.55), 0.2, 5))]; }
function book(c, a, b, x, y) { const A = c.table[a], B = c.table[b]; A.gf += x; A.ga += y; B.gf += y; B.ga += x; if (x > y) { A.w++; B.l++; A.p += 3; } else if (x < y) { B.w++; A.l++; B.p += 3; } else { A.d++; B.d++; A.p++; B.p++; } }
export const standings = (c) => c.teams.slice().sort((a, b) => { const A = c.table[a], B = c.table[b]; return B.p - A.p || B.gf - B.ga - (A.gf - A.ga) || B.gf - A.gf || (a < b ? -1 : 1); });

// ---- 得点王争い ----
const squadIn = (c, id) => (id === 'me' ? c.order.map((q) => byId(c, q)) : c.w.sq[id] || (isFarClub(id) ? farSquad(c, id) : null));
function tally(c, t, p, k) { if (!p) return; const o = (c.sc[p.id] ||= { n: p.name, t, g: 0, a: 0 }); o.t = t; o[k]++; }
const picker = (r, l, no) => { const w = l.map((p) => (p === no ? 0 : ({ GK: 0.02, DF: 0.8, MF: 2.4, FW: 5 }[p.pos] || 1) * p.st.sht)), s = w.reduce((a, b) => a + b, 0); let u = r.next() * s; for (let i = 0; i < l.length; i++) if ((u -= w[i]) < 0) return i; return l.length - 1; };
function invent(r, l, n) { return Array.from({ length: n }, () => { const i = picker(r, l), a = r.chance(0.6) ? picker(r, l, l[i]) : -1; return { i, a: a === i ? -1 : a }; }); }
export const scorers = (c) => Object.entries(c.sc).map(([id, o]) => ({ id, ...o })).filter((o) => o.g).sort((a, b) => b.g - a.g || b.a - a.a || (a.n < b.n ? -1 : 1));

// ---- 試合のあと ----
// goals: { me:[{i,a}], op:[{i,a}] }（i, a は先発の並び順。a=-1 はアシストなし）
// level: 自分の手で戦ったときの相手の強さ（0〜6）。結果だけ見たときは渡さない
// log: 自分で操作した試合の記録（src/sim/log.js の形）。「結果だけ見る」ではない
export function finishMatch(c, { my, op, pens, ratings, goals, level, show, log, stats }) {
  const f = nextFixture(c), r = new RNG(c.seed + c.season * 1000 + c.day * 31 + (f.cup ? 500 + f.rd : 0)), money = [], pay = (n, v) => { v = Math.round(v); if (v) { money.push([n, v]); c.money += v; } };
  const side = squadIn(c, 'me'), foe = squadIn(c, f.op); goals ||= { me: invent(r, side, my), op: invent(r, foe, op) }; let out = null, fin = 0;
  for (const g of goals.me) { const p = side[g.i], a = side[g.a]; if (p) { p.s.g++; p.tot.g++; } if (a) { a.s.a++; a.tot.a++; } if (!f.cup) { tally(c, 'me', p, 'g'); tally(c, 'me', a, 'a'); } }
  if (!f.cup) for (const g of goals.op) { tally(c, f.op, foe[g.i], 'g'); tally(c, f.op, foe[g.a], 'a'); }
  side.forEach((p, i) => { if (p) { p.s.ap++; p.tot.ap++; p.s.r += ratings?.[i] ?? 6; } });
  const gate = GATE[c.div] * facGate(c.fac.st) * fanGate(c) * wayGate(c, side) * (1 + 0.12 * Math.min(2, side.filter((p) => p?.tr.includes('idol')).length)) * (0.85 + (c.trust / 100) * 0.3) * (f.home ? 1.25 : 0.75);
  const win = my > op || (pens && pens[0] > pens[1]), foeG = f.op === c.foe?.id, hand = Number.isInteger(level); let derby = null;
  if (hand && !f.cup) { c.lvs.push(level); if (win) c.hw++; }
  if (foeG) { const F = c.foe, bet = c.foe.bet ? 2 : 1; F[win ? 'w' : my === op && !f.cup ? 'd' : 'l']++; delete F.bet; pay('宿敵戦の盛り上がり', gate * 0.5 * bet); c.trust = clamp(c.trust + (win ? 3 : my === op && !f.cup ? 0 : -3) * bet, 0, 100); derby = { win, w: F.w, d: F.d, l: F.l }; say(c, `宿敵${nameOf(c, F.id)}に${win ? '勝った' : my === op && !f.cup ? '引き分けた' : '敗れた'}。通算${F.w}勝${F.d}分${F.l}敗`, 1); }
  if (f.cup) {
    const K = cupOf(c), big = c.nc.k === 'w'; const l = cupStep(c, r, my, op, pens); pay('入場料', gate * 0.6);
    if (!l.includes('me')) { c.nc.out = true; let q = l; while (q.length > 1) q = cupStep(c, r); say(c, `${K.name}は${K.rd[f.rd]}で敗退。優勝は${nameOf(c, q[0])}`); } else { pay(`${K.name}の賞金`, K.pay[f.rd + 1]); if (l.length === 1) { c.nc.champ = true; c.honor.push({ s: c.season, t: big ? '世界一' : '全国杯 優勝' }); if (big) { c.far.n++; c.far.first ??= c.season; } say(c, big ? `${c.short}が世界一になった` : '全国杯で優勝した', 1); } else { c.nc.round++; say(c, `${K.name}の${K.rd[c.nc.round]}に進んだ`, 1); } }
  } else {
    out = [];
    for (const [a, b] of c.days[c.day]) {
      let s; if (a === 'me') s = [my, op]; else if (b === 'me') s = [op, my]; else { s = simScore(r, teamStr(c, a), teamStr(c, b)); [a, b].forEach((t, k) => { const l = squadIn(c, t); for (const g of invent(r, l, s[k])) { tally(c, t, l[g.i], 'g'); tally(c, t, l[g.a], 'a'); } }); }
      book(c, a, b, s[0], s[1]); out.push([a, b, ...s]);
    }
    c.results.push(out); c.day++; pay('入場料', gate); if (win) pay('勝利ボーナス', GATE[c.div] * 0.25 * (hand ? LV_RATE[level] : 1)); pay('選手の年俸', -wages(c) / DAYS); if (isFar(c.div)) pay('海外の遠征費', -GATE[c.div] * 0.3); pay('王者の手当', -wages(c) * 0.06 * c.heat / DAYS);
    c.trust = clamp(c.trust + (win ? 1.5 : my === op ? 0 : -1), 0, 100);
    if (c.day === DAYS && inFinals(c)) { c.nc = newFinals(c); fin = standings(c).indexOf('me') + 1; say(c, `${DIV_NAME[c.div]}${standings(c).indexOf('me') + 1}位。世界一決定戦に出る`, 1); }
  }
  const quest = stepQ(c, { my, op, win, cup: f.cup, hand, side });
  const deep = matchDeep(c, { my, op, win, cup: f.cup, side, goals: goals.me, show }, pay, r);
  if (isFarClub(f.op)) meet(c, f.op);
  if (c.vow && !f.cup) { const p = byId(c, c.vow); c.vow = null; if (p) { if (side.includes(p)) { p.xp += 40; c.trust = clamp(c.trust + 2, 0, 100); say(c, `${p.name}との約束を守った`); } else { p.con = Math.min(p.con, 1); c.trust = clamp(c.trust - 4, 0, 100); say(c, `${p.name}との約束を破った。今年で契約が切れる`, 1); } } }
  const roles = settleIn(c, side, ratings), { ups, wake } = growth(c, r, ratings, goals.me, log), wd = tickWorld(c, { win, draw: my === op, cup: f.cup });
  const nf = nextFixture(c), cr = new RNG(hashStr(`cond${c.seed}-${c.season}-${c.day}-${f.cup ? f.rd : 'l'}`)); for (const p of c.squad) { const i = side.indexOf(p), n = i < 0 ? 0 : goals.me.filter((g) => g.i === i || g.a === i).length; nextCond(c, cr, p, (mindOf(p) === 'hot' && nf && (nf.op === c.foe?.id || teamStr(c, nf.op) >= strength(c) + 3) ? 0.7 : 0) + (win ? 0.1 : my === op ? 0 : -0.1) + Math.min(2, n) * 0.4 + (i >= 0 && ratings?.[i] >= 7.5 ? 0.3 : 0)); }
  if (!f.cup) { c.nego = {}; scouting(c); c.bid = null; if (c.day === 3) aiMarket(c, r); makeBid(c, r); c.ev = c.day < DAYS && !c.bid ? makeEvent(c, new RNG(hashStr(`ev${c.seed}-${c.season}-${c.day}`))) : null; }
  return { results: out, ups, wake, wd, roles, money, deep, quest, cup: f.cup ? { win, rd: f.rd, champ: c.nc.champ, k: c.nc.k || 'j' } : null, fin, derby, done: c.day >= DAYS && !cupOn(c) };
}
// ---- クラブの出来事 ----
// t=本文 / a,b=[ボタン, 結果の一言, 効き目]。n は選手名、G は入場料の目安（部ごとに変わる）
const up = (c, v) => { c.trust = clamp(c.trust + v, 0, 100); }, near = (c, v) => { const l = c.order.map((id) => byId(c, id)); l.forEach((a, i) => l.slice(i + 1).forEach((b) => addBond(c, a, b, v))); }, lift = (c, v) => { for (const p of c.squad) p.cond = clamp(p.cond + v, -1, 2) || 0; };
export const EVENTS = {
  hurt: { who: (c) => c.squad.filter((p) => c.order.includes(p.id) && p.cond < 0), t: (n) => `${n}の調子が上がらない。「もう少しで、つかめそうなんです」`, a: ['コーチを付ける', (n) => `${n}は絶好調になった`, (c, p, G) => { c.money -= r10(G * 0.4); p.cond = 2; }], b: ['本人を信じる', (n) => `${n}は遅くまで残って練習し、力をつけた`, (c, p) => { p.xp += 30; }] },
  young: { who: (c) => (c.day < DAYS - 1 ? c.squad.filter((p) => !c.order.includes(p.id) && p.age <= 21 && p.pos !== 'GK') : []), t: (n) => `控えの${n}が監督室に来た。「一度でいい、先発で使ってください」`, a: ['先発を約束する', (n) => `次の節で${n}を先発に入れよう。破ると今年で契約が切れる`, (c, p) => { c.vow = p.id; }], b: ['まだ早いと伝える', (n) => `${n}は居残り練習を始めた`, (c, p) => { p.xp += 10; up(c, -1); }] },
  raise: { who: (c) => c.squad.filter((p) => c.order.includes(p.id) && p.con === 2 && p.age < 30 && overall(p) >= strength(c) + 2), t: (n) => `主力の${n}。「もっと評価してほしい。よそからも話が来ています」`, a: ['年俸を上乗せする', (n) => `${n}の契約が1年延びた`, (c, p) => { c.money -= r10(wage(p) * 0.6); p.con = 3; }], b: ['特別扱いはしない', (n) => `ほかの選手は納得した。${n}の契約は今年まで`, (c, p) => { p.con = 1; up(c, 3); }] },
  spon: { t: () => '大きな会社から、ユニフォームを広告で埋めたいと申し出があった', a: ['受け入れる', () => '資金は増えたが、サポーターはがっかりした', (c, p, G) => { c.money += r10(G * 1.2); up(c, -6); }], b: ['地元の商店街を選ぶ', () => '金額は小さいが、街の人が喜んだ', (c, p, G) => { c.money += r10(G * 0.3); up(c, 4); }] },
  fans: { t: () => 'サポーターの声。「子どもを連れて行きたいけれど、入場料が高くて」', a: ['子どもを招待する', () => 'スタンドに歓声が戻った', (c, p, G) => { c.money -= r10(G * 0.6); up(c, 6); }], b: ['いまの料金を続ける', () => '少し不満が残った', (c) => { up(c, -3); }] },
  camp: { t: () => '山の合宿所から誘いが来た。きついが、伸びると評判だ', a: ['合宿に行く', () => '若手がぐんと力をつけた', (c, p, G) => { c.money -= r10(G * 0.4); for (const q of c.squad) if (q.age < 25) q.xp += 22; }], b: ['休みにする', () => '気分が変わり、全員の調子が上がった', (c) => lift(c, 1)] },
  foe: { on: (c) => nextFixture(c)?.op === c.foe?.id, t: (n, c) => `宿敵${nameOf(c, c.foe.id)}の監督が言った。「あのクラブに負ける気はしない」`, a: ['言い返す', () => '街じゅうが次の試合の話をしている。勝っても負けても、信頼が2倍動く', (c) => { c.foe.bet = 1; }], b: ['黙って練習する', () => '選手の目の色が変わった', (c) => { for (const id of c.order) byId(c, id).xp += 8; }] },
  shop: { on: (c) => c.fac.sh > 1, t: () => 'クラブの店から相談。「新しい品物、どちらを作りましょう」', a: ['選手そっくりの人形', () => '飛ぶように売れた', (c, p, G) => { c.money += r10(G * 1.1); }], b: ['子ども用の小さな旗', () => 'スタンドが旗で埋まり、ファンが増えた', (c) => { c.fans = Math.round(c.fans * 1.06); }] },
  tv: { who: (c) => c.squad.filter((p) => c.order.includes(p.id)), t: (n) => `テレビの取材が来た。${n}を1日追いかけたいという`, a: ['受ける', (n) => `${n}の素顔が話題になり、ファンが増えた`, (c, p) => { c.fans = Math.round(c.fans * 1.08); p.cond = Math.max(-1, p.cond - 1); }], b: ['練習に集中させる', (n) => `${n}は静かに力をつけた`, (c, p) => { p.xp += 26; }] },
  rain: { t: () => '大雨で、練習場が水びたしになった', a: ['業者を呼ぶ', () => '次の日には元どおり。予定どおりに練習できた', (c, p, G) => { c.money -= r10(G * 0.3); for (const q of c.squad) q.xp += 8; }], b: ['みんなでかき出す', () => '泥だらけで笑い合った。先発どうしの絆が深まった', (c) => near(c, 3)] },
  bus: { t: () => '遠征のバスが、山道で止まってしまった', a: ['新しいバスを買う', () => '広い座席で、全員の調子が上がった', (c, p, G) => { c.money -= r10(G * 0.7); lift(c, 1); }], b: ['電車で行く', () => '長い旅で話しこみ、先発どうしの絆が深まった', (c) => near(c, 4)] },
  mail: { t: () => '入院中の子どもから手紙が届いた。「いつか、試合を見に行きます」', a: ['ユニフォームを贈る', () => '写真つきの返事が届いた。信頼が上がった', (c, p, G) => { c.money -= r10(G * 0.1); up(c, 4); }], b: ['全員で会いに行く', () => '新聞にのり、ファンが増えた', (c) => { c.fans = Math.round(c.fans * 1.05); near(c, 1); }] },
  book: { t: () => '古本屋で、昔の名監督のノートが見つかった', a: ['買い取る', () => '読みこんで、陣形と持ち味の理解が深まった', (c, p, G) => { c.money -= r10(G * 0.8); for (const [o, k] of [[c.mas.f, c.form], [c.mas.s, c.style || 'all']]) o[k] = (o[k] || 0) + 4; }], b: ['自分たちで考える', () => '話し合いが朝まで続いた', (c) => { near(c, 2); }] },
  meal: { t: () => '食堂の料理長。「今週の献立、どうします？」', a: ['肉を山もり', () => 'フォワードとディフェンダーが力をつけた', (c) => { for (const q of c.squad) if (q.pos === 'FW' || q.pos === 'DF') q.xp += 12; }], b: ['畑の野菜を', () => '体が軽くなり、全員の調子が上がった', (c) => lift(c, 1)] },
  spat: { who: (c) => c.squad.filter((p) => c.order.includes(p.id) && ['proud', 'lone', 'hot'].includes(mindOf(p))), t: (n) => `練習中、${n}と仲間が言い合いになった`, a: ['とことん話させる', (n) => `日が暮れるころ、${n}が笑った。絆が深まった`, (c, p) => { for (const id of c.order) addBond(c, p, byId(c, id), 6); }], b: ['勝負で決めさせる', (n) => `${n}は一歩もゆずらず、力をつけた`, (c, p) => { p.xp += 28; }] },
  old: { who: (c) => c.squad.filter((p) => p.age >= 32 && p.con === 1 && p.tot.ap >= 20), t: (n) => `長く戦ってきた${n}。「来年もこのクラブで、ボールを蹴りたい」`, a: ['来年もいてほしい', (n) => `${n}の目がうるんだ。契約が1年延びた`, (c, p) => { p.con = 2; up(c, 3); }], b: ['若手に道をゆずってもらう', (n) => `${n}は若手に技を教え始めた。契約は今年まで`, (c) => { for (const q of c.squad) if (q.age <= 21) q.xp += 25; up(c, -2); }] },
};
function makeEvent(c, r) {
  if (EVENTS.foe.on(c) && r.chance(0.6)) return { k: 'foe' }; if (!r.chance(0.42)) return null;
  const l = Object.keys(EVENTS).filter((k) => k !== 'foe' && k !== c.evk && (!EVENTS[k].on || EVENTS[k].on(c)) && (!EVENTS[k].who || EVENTS[k].who(c).length)), k = r.pick(l), p = EVENTS[k].who && r.pick(EVENTS[k].who(c)); c.evk = k; return { k, id: p ? p.id : null };
}
export function eventText(c) { const e = c.ev && EVENTS[c.ev.k]; if (!e) return null; const p = c.ev.id != null ? byId(c, c.ev.id) : null; if (e.who && !p) return null; return { t: e.t(p?.name, c), a: e.a[0], b: e.b[0] }; }
export function answerEvent(c, k) { const e = c.ev && EVENTS[c.ev.k]; if (!e) return null; const p = c.ev.id != null ? byId(c, c.ev.id) : null; c.ev = null; if (e.who && !p) return null; e[k][2](c, p, GATE[c.div]); return e[k][1](p?.name); }

// ---- クラブの夢（長く遊ぶための目標） ----
const run = (c, n, t) => { for (let i = 0; i < n; i++) if (!c.honor.some((h) => h.s === c.season - i && h.t === t)) return false; return true; }, has = (c, t) => c.honor.some((h) => h.s === c.season && h.t === t);
export const DREAMS = [
  ['first', '日本一になる', (c) => has(c, '日本一'), 300], ['cup', '全国杯で優勝する', (c) => has(c, '全国杯 優勝'), 300], ['foe', '宿敵に通算5勝する', (c) => c.foe?.w >= 5, 300],
  ['goal50', '1人の選手が通算50ゴール', (c) => c.squad.some((p) => p.tot.g >= 50), 400], ['two', '日本一と全国杯の二冠', (c) => has(c, '日本一') && has(c, '全国杯 優勝'), 600], ['home', '下部組織の出身5人で日本一', (c) => has(c, '日本一') && c.order.filter((id) => byId(c, id)?.home).length >= 5, 1000],
  ['run3', '日本一を3連覇', (c) => run(c, 3, '日本一'), 1000], ['all', '7戦全勝で日本一', (c) => has(c, '日本一') && c.table.me.w === 7, 800], ['lv4', '「超一流」以上の相手だけで日本一', (c) => (c.crown[3] || c.crown[4] || c.crown[5] || c.crown[6]) > 0, 1000], ['lv7', '「神」の相手だけで日本一', (c) => c.crown[6] > 0, 5000],
  ['star1', '世界の名手を迎える', (c) => album(c) >= 1, 300], ['wake', '選手が覚醒する', (c) => c.squad.some((p) => p.woke), 300], ['star5', '世界の名手を5人迎える', (c) => album(c) >= 5, 800], ['home85', '下部組織から総合85の選手を育てる', (c) => c.squad.some((p) => p.home && overall(p) >= 85), 1000], ['star15', '世界の名手を15人迎える', (c) => album(c) >= 15, 3000], ['star40', '世界の名手を40人迎える', (c) => album(c) >= 40, 10000],
  ['up4', '4部に昇格する', (c) => c.peak <= 4, 150], ['star25', '世界の名手を25人迎える', (c) => album(c) >= 25, 5000], ['star80', '世界の名手を80人迎える', (c) => album(c) >= 80, 30000], ['star120', '世界の名手を120人迎える', (c) => album(c) >= 120, 60000], ['star200', `世界の名手${STARS.length}人をすべて迎える`, (c) => album(c) >= STARS.length, 120000], ['arc12', '異能の選手を12種類迎える', (c) => arcs(c) >= 12, 1200], ['arc30', '異能の選手を30種類迎える', (c) => arcs(c) >= 30, 12000], ['arcs', `異能の選手${ARCS.length}種類をすべて迎える`, (c) => arcs(c) >= ARCS.length, 50000], ['le1', '伝説の名手を迎える', (c) => STARS.some((s) => s.g === 'le' && c.wd.st[s.id]?.had), 8000],
  ['fan6', 'ファンが4万人を超える', (c) => fanRank(c) >= 6, 600], ['fan8', 'ファンが15万人を超える', (c) => fanRank(c) >= 8, 2000], ['fan10', 'ファンが60万人を超える', (c) => fanRank(c) >= 10, 8000],
  ['fac1', '施設を1つ、特別な建物にする', (c) => Object.values(c.fac).some((v) => v >= FAC_MAX), 1000], ['fac7', '7つの施設をすべて特別な建物にする', (c) => Object.values(c.fac).every((v) => v >= FAC_MAX), 10000],
  ['bond3', '「以心伝心」の2人が生まれる', (c) => bonds(c).some((x) => x.lv > 2), 500], ['bond10', '「以心伝心」が10組になる', (c) => bonds(c).filter((x) => x.lv > 2).length >= 10, 3000],
  ['mas5', '陣形か持ち味を1つ極める', (c) => Object.keys(FORMATIONS).some((f) => formLv(c, f) >= 5) || Object.keys(c.mas.s).some((s) => styleLv(c, s) >= 5), 1000], ['mas3', '3つの持ち味をレベル3にする', (c) => Object.keys(c.mas.s).filter((s) => styleLv(c, s) >= 3).length >= 3, 2000],
  ['ob', '引退した選手が、コーチになって戻る', (c) => c.coach.some((x) => x.ob), 600], ['coach5', '★5のコーチを3人そろえる', (c) => c.coach.filter((x) => x.lv > 4).length >= 3, 3000], ['ov95', '総合95の選手を育てる', (c) => c.squad.some((p) => overall(p) >= 95), 3000], ['ov100', '総合100の選手を育てる', (c) => c.squad.some((p) => overall(p) >= 100), 6000], ['ov110', '総合110の選手を育てる', (c) => c.squad.some((p) => overall(p) >= 110), 30000],
  ['far', '海外リーグに挑戦する', (c) => c.far.go > 0, 500], ['far0', '黒潮リーグで優勝する', (c) => has(c, '黒潮リーグ 優勝'), 800], ['far1', '太陽リーグで優勝する', (c) => has(c, '太陽リーグ 優勝'), 1200], ['far2', '王冠リーグで優勝する', (c) => has(c, '王冠リーグ 優勝'), 2000],
  ['world', '世界一になる', (c) => has(c, '世界一'), 3000], ['wtwo', '王冠リーグと世界一の二冠', (c) => has(c, '王冠リーグ 優勝') && has(c, '世界一'), 4000], ['whome', '下部組織の出身3人で世界一', (c) => has(c, '世界一') && c.order.filter((id) => byId(c, id)?.home).length >= 3, 4000], ['wrun3', '世界一を3連覇', (c) => run(c, 3, '世界一'), 6000], ['sky', '天空リーグで優勝する', (c) => has(c, '天空リーグ 優勝'), 8000], ['sky3', '天空リーグを3連覇', (c) => run(c, 3, '天空リーグ 優勝'), 15000],
  ...FEATS,
].map(([id, name, ok, coins, at]) => ({ id, name, ok, coins, at }));

// 試合をせずに、戦力から結果を出す
export function simulate(c) {
  const f = nextFixture(c), r = new RNG(hashStr(`sim${c.seed}-${c.season}-${c.day}-${f.cup ? f.rd : 'l'}-${c.order.join()}`)); const s = simScore(r, power(c) + wayUp(c) + (f.cup && isFar(c.div) ? 0 : f.home ? 1.5 : -1.5), teamStr(c, f.op) + edgeOf(c, f) * 6);
  let pens = null; if (f.cup && s[0] === s[1]) pens = r.chance(0.5) ? [r.int(4, 5), 3] : [3, r.int(4, 5)];
  const ratings = c.order.map(() => clamp(6 + (s[0] - s[1]) * 0.25 + r.gauss() * 0.5, 4.5, 8.5));
  return { ...finishMatch(c, { my: s[0], op: s[1], pens, ratings }), score: s, pens, fx: f };
}
// どのまとめを伸ばすか。「体」は毎回べつに1つ伸びる
const POOL = { GK: ['gk', 'gk', 'gk', 'pas'], DF: ['def', 'def', 'spd', 'pas'], MF: ['pas', 'pas', 'dri', 'spd', 'sht'], FW: ['sht', 'sht', 'spd', 'dri'] }, FADD = { all: [], atk: ['sht', 'dri', 'sht'], def: ['def', 'def', 'pas'], run: ['spd', 'spd', 'spd'] };
function levelUp(r, p, focus = 'all') { const w = p.pos === 'GK' ? POOL.GK : [...POOL[p.pos], ...FADD[focus]], before = overall(p), got = {}, by = []; 
  const pick = () => { let u = r.next() * w.reduce((a, f) => a + ripe(p, f), 0); for (const f of w) if ((u -= ripe(p, f)) < 0) return f; return w[0]; };
  // まとめの中では、伸びしろの残っている項目ほど選ばれやすい。上限に届いていたら、ほかのまとめへ回す
  const up = (f, v, q) => { const l = FAM[f].filter((k) => roomOf(p, k) > 0); if (!l.length) return false; let u = r.next() * l.reduce((a, k) => a + roomOf(p, k), 0), k = l.at(-1); for (const x of l) if ((u -= roomOf(p, x)) < 0) { k = x; break; } for (const [x, n] of v > 1 && l.length > 1 ? l.map((x) => [x, v]) : [[k, v * FAM[f].length]]) { const g = raise(p, x, n); if (g) { got[x] = (got[x] || 0) + g; if (q) by.push(x); } } return true; };
  for (let k = 0; k < 4; k++) { const q = k < 2 ? roadPick(r, p) : null, s = q || pick(); if (!up(s, q ? gainOf(p, q) : 1, q)) for (const f of r.shuffle([...new Set(w)])) if (up(f, 1)) break; } if (p.pos !== 'GK') up('phy', 1);
  return { p, got, by, from: before, to: overall(p) }; }
// 成長タイプごとの育つ速さ
const pace = (p) => (p.gt === 'gen' ? 1.35 : 1) * speed(p) * ((g) => (g <= 0 ? 0.3 : 1 + clamp((g - 2) * (p.star ? 0.06 : 0.16), 0, 1.5)))(line(p) - overall(p)); // 年齢の上限に着くと、その年はゆっくりになる。まだ遠い才能は、早く追いつく
export const needXp = (p) => 22 + Math.max(0, overall(p) - 45) * 1.3;
const LEARN = [6, 16, 30]; // 特技を覚える、成長の回数の節目
export const learnable = (p) => canLearn(p);
// 節目に来た選手へ、2つの候補から選んで覚えさせる
export function learn(c, p, t) { if (!p.pick?.includes(t)) return false; p.tr.push(t); choose(p, t, p.pick); delete p.pick; say(c, `${p.name}が特技「${TRAITS[t].name}」を覚えた`, 1); return true; }
function growth(c, r, ratings, goals, log) {
  const act = log ? played(log) : null, ups = [], cap = c.order.some((id) => byId(c, id)?.tr.includes('cap')); let wake = null;
  for (const p of c.squad) {
    const i = c.order.indexOf(p.id), rt = i < 0 ? benchRt(c, p, mindOf(p) === 'hard' ? 6.1 : 5.1) : ratings ? ratings[i] ?? 6 : 5.6, o = overall(p);
    // 覚醒: 活躍した若手が、ある日いきなり化ける。1年に1人まで、1人1回
    if (i >= 0 && !wake && c.woke !== c.season && !p.woke && p.age <= (p.gt === 'late' ? 29 : 24) && (rt >= 7.3 || goals.filter((g) => g.i === i).length >= 2) && r.chance(0.14 + (c.dry || 0) * 0.04 + 0.02 * coachLv(c, 'men'))) {
      p.woke = c.season; c.woke = c.season; c.dry = 0; const pick = canLearn(p), got = {}; { const b = { ...p.st }; moveSt(p, 5); for (const k of keysOf(p)) { const d = shown(p.st[k]) - shown(b[k]); if (d) got[k] = d; } } p.pot = Math.min(Math.max(102, p.pot), Math.max(p.pot + 5, overall(p) + 6)); // 覚醒した選手は、99の先へも行ける
     
      const t = p.tr.length < 3 && pick.length ? r.pick(pick) : null; if (t) p.tr.push(t); if (overall(p) > ageTop(p)) p.pre = (p.pre || 0) + 5; wake = { id: p.id, from: o, to: overall(p), got, tr: t }; say(c, `${p.name}が覚醒した。総合${o}から${overall(p)}へ`, 1); continue;
    }
    if (act && i >= 0) remember(p, act[i]); // 試合でしたプレーが、伸びる能力を決める
    if (o >= ceil(p)) continue;
    p.xp += Math.max(4, (rt - 4.5) * 11) * (facGrow(c.fac.tr) + 0.07 * (coachLv(c, { FW: 'atk', MF: 'mid', DF: 'def', GK: 'gk' }[p.pos]) + (p.age <= 22 ? coachLv(c, 'yth') : 0))) * (mindOf(p) === 'lone' ? 1.1 : 1) * (mindOf(p) === 'proud' ? 1 + 0.25 * Math.min(2, goals.filter((g) => g.i === i).length) : 1) * pace(p) * (cap && p.age <= 22 ? 1.25 : 1) * wayGrow(c, p);
    const need = needXp(p); if (p.xp >= need) { p.xp -= need; const u = levelUp(r, p, p.foc || c.focus); ups.push({ ...u, p: { id: p.id, name: p.name } }); p.lv++; if (LEARN.includes(p.lv) && p.tr.length < 3 && !p.pick) { const l = offerPick(c, p, r); if (l.length) { p.pick = l; ups.at(-1).pick = 1; } } }
  }
  if (c.woke !== c.season) c.dry = Math.min(8, (c.dry || 0) + (ratings ? 1 : 0.3)); return { ups, wake };
}

// ---- 1年の終わり ----
const nameOf = (c, id) => (id === 'me' ? c.short : teamById(id).short);
export function endSeason(c) {
  const r = new RNG(c.seed + c.season * 131), st = standings(c), rank = st.indexOf('me') + 1, from = c.div, prize = PRIZE[from][rank - 1], champ = from === 1 && rank === 1, abroad = isFar(from), final = c.nc?.k === 'w', world = final && c.nc.champ, wins = final ? 0 : cupWins(c), top1 = champ || world || (abroad && rank === 1);
  // 目標と信頼
  const lv = c.lvs.length >= 4 ? Math.min(...c.lvs) : null, extra = r10(prize * ((LV_PRIZE[lv] ?? 1) - 1)), ask = lv == null ? 0 : c.hw / c.lvs.length >= 0.8 && lv < 6 ? 1 : c.hw / c.lvs.length <= 0.35 && lv > 0 ? -1 : 0, bold = c.goal.bold ? 1.8 : 1, goals = [{ t: goalText(c)[0][0], ok: rank <= c.goal.rank, pay: c.goal.pay }]; if (c.goal.cup) goals.push({ t: goalText(c)[1][0], ok: wins >= c.goal.cup, pay: c.goal.cupPay });
  let sum = prize + extra; goals.forEach((g, i) => { if (g.ok) sum += g.pay; c.trust = clamp(c.trust + (g.ok ? [10, 5][i] : [-13, -5][i]) * bold - (g.ok ? 0 : c.heat), 0, 100); }); if (champ || world) c.trust = 100; c.money += sum;
  // 個人賞
  const tops = scorers(c), top = tops[0], reg = c.squad.filter((p) => p.s.ap >= 3), avg = (p) => p.s.r / p.s.ap, mvp = reg.sort((a, b) => avg(b) + b.s.g * 0.12 - avg(a) - a.s.g * 0.12)[0];
  // 昇格と降格
  const ctop = c.nc ? c.nc.rounds.at(-1)[0] : null, wtop = final ? ctop : otherChamp(c), order = {}; for (const d of [1, 2, 3, 4, 5]) order[d] = d === from ? st : inDiv(c, d).map((id) => [id, mean(c.w.sq[id]) + r.gauss() * 3.5 + (id === c.foe?.id && d > from ? 8 : 0)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  const moves = []; for (const d of [2, 3, 4, 5]) for (let i = 0; i < 2; i++) { const a = order[d][i], b = order[d - 1][order[d - 1].length - 1 - i]; moves.push([a, d, d - 1], [b, d - 1, d]); }
  let move = 0; for (const [id, , to] of moves) if (id === 'me') { move = to - from; c.div = to; } else c.w.div[id] = to;
  if (rank === 1) c.honor.push({ s: c.season, t: from === 1 ? '日本一' : `${DIV_NAME[from]} 優勝` });
  if (top?.t === 'me') c.honor.push({ s: c.season, t: `得点王 ${top.n}` });
  const deep = endDeep(c, { rank, top: Math.max(0, ...c.squad.map((p) => p.s.g)) }, r); sum += deep.spon?.v || 0;
  // 自分の手で4試合以上戦った年の日本一には、いちばん低かった相手の強さが刻まれる
  const dream = []; if (champ && lv != null) c.crown[lv] = (c.crown[lv] || 0) + 1;
  const quest = endQ(c, { from, rank, world, prize, way: mainWay(c), table: c.table.me });
  for (const d of DREAMS) if (!c.dream[d.id] && d.ok(c)) { c.dream[d.id] = c.season; dream.push(d.id); }
  const heat0 = c.heat; c.heat = clamp(c.heat + (top1 ? 1 : from > 1 || rank > 3 ? -2 : -1), 0, HEAT_MAX);
  c.history.push({ s: c.season, div: from, rank, ...c.table.me, cup: c.nc && !final ? wins : null, ...(world ? { top: 1 } : {}) }); if (c.history.length > 40) c.history.shift(); if (c.honor.length > 40) c.honor.shift();
  c.peak = Math.min(c.peak, c.div);
  // 年を取る: 衰え、引退、契約切れ
  const gone = [], old = [], best = c.squad.map((p) => ({ name: p.name, d: overall(p) - (p.log.at(-1)?.[1] ?? p.o0), to: overall(p) })).sort((a, b) => b.d - a.d)[0];
  for (const p of c.squad) { p.log.push([c.season, overall(p)]); if (p.log.length > 16) p.log.shift(); p.age++; p.con--; const o = overall(p), best = prime(p), ok = r.chance(Math.min(0.65, facHeal(c.fac.md) + 0.07 * coachLv(c, 'vet')));
    for (const k of keysOf(p)) { let d = yearly(p, k); if (d < 0) { if (ok) d = Math.ceil(d / 2); if (best.includes(PARENT[k])) d = Math.max(d, -1); } p.st[k] = clamp(p.st[k] + d, 8, MAX); } sync(p); // 脚から落ち、読みは残る。医務室と調整役のコーチが半分に抑える
    if (fading(p)) p.pot = Math.min(p.pot, overall(p)); else grownUp(p); if (overall(p) < o) old.push(p.id); }
  c.squad = c.squad.filter((p) => { const q = p.age - lateBy(p), out = q >= (p.pos === 'GK' ? 39 : 36) || (q >= (p.pos === 'GK' ? 37 : 34) && r.chance(0.35)); if (out && p.star) (c.wd.st[p.star] ||= { h: 0 }).gone = 1; if (out && p.tot.ap >= 40) toCoach(c, p); if (out) gone.push({ name: p.name, age: p.age, pos: p.pos, ap: p.tot.ap, g: p.tot.g }); return !out; });
  for (const p of gone) if (p.ap >= 50) c.hall.push({ ...p, s: c.season }); c.hall.sort((a, b) => b.ap + b.g * 2 - a.ap - a.g * 2); c.hall.length = Math.min(c.hall.length, 10);
  const youth = Array.from({ length: (c.fac.yt >= 6 ? 3 : c.fac.yt >= 3 ? 2 : 1) + (shape(c, 'yt', 'b') ? 1 : 0) }, (_, i) => { const role = shape(c, 'yt', 'a') ? (i ? short(c) : thinRole(c, apt)) : null, pos = role ? ROLES[role].pos[0] : r.pick(['GK', 'DF', 'DF', 'MF', 'MF', 'FW', 'FW']), age = r.int(16, 18), p = makePlayer(r, { pos, str: (BASE[from] || BASE[1] + 1) - 9 + c.fac.yt * 1.6 + r.gauss() * 2.5, num: r.int(20, 39) }); if (role) detail(p, role); quirk(detail(p)); p.age = age; p.home = 1; sprout(r, p, overall(p) + r.int(10, 18) + c.fac.yt * 2); return shape(c, 'yt', 'a') ? schooled(c, gift(p)) : gift(p); });
  c.rv = { deep, grew: best?.d > 0 ? best : null, dream, heat: c.heat - heat0, lv, extra, ask, season: c.season, rank, from, to: c.div, move, champ, prize, sum, goals, cup: c.nc && !final ? wins : null, cupTop: final ? null : ctop, world: final ? { r: c.nc.round, champ: c.nc.champ } : null, wtop, far: moveOn(c, from, rank, world), top: tops.slice(0, 3), mvp: mvp ? { name: mvp.name, r: Math.round(avg(mvp) * 10) / 10, g: mvp.s.g, a: mvp.s.a } : null, gone, old, youth, keep: c.squad.filter((p) => p.con <= 0).map((p) => p.id), ends: c.squad.filter((p) => p.con <= 0).map((p) => p.id), join: youth.map((_, i) => i), best: order[1][0], up: moves.filter(([id, a, b]) => id !== 'me' && b < a && (b === c.div || a === from)).map((m) => m[0]) };
  c.rv.q = quest;
  for (const id of order[1].slice(0, 1)) if (id !== 'me') say(c, `1部は${nameOf(c, id)}が優勝`);
  if (c.rv.far.news) say(c, { open: '海外リーグから招待状が届いた', up: `${DIV_NAME[from - 1]}から招待状が届いた`, sky: '世界一のクラブだけが招かれる「天空リーグ」から、招待状が届いた', down: `${DIV_NAME[from]}で最下位。来年は${DIV_NAME[from + 1]}で出直す` }[c.rv.far.news], 1);
  const nw = shuffleFar(c, r, from, st); if (nw.length) say(c, `来年の${DIV_NAME[from]}に、${nw.map((id) => nameOf(c, id)).join('と')}が上がってくる`);
  c.season++; c.day = 0; ageWorld(c, r); tidyDeep(c);
  return { rank, prize, from, to: c.div, move, champ, world: !!world };
}
export const renewCost = (p) => Math.max(20, r10(wage(p) * (0.6 + Math.max(0, overall(p) - 70) * 0.05))); // 強い選手ほど、残すのに費用がかかる
// まとめの画面を閉じて、次の年を始める
export function closeSeason(c) {
  const v = c.rv, r = new RNG(c.seed + c.season * 53); if (v.far) c.div = v.far.next;
  for (const id of v.ends) { const p = byId(c, id); if (!p) continue; if (v.keep.includes(id)) { c.money -= renewCost(p); p.con = 2; } else c.squad = c.squad.filter((q) => q !== p); }
  for (const i of v.join) if (c.squad.length < SQUAD_MAX) join(c, v.youth[i], 3);
  // 人数が足りないときは、下部組織から補う
  const need = (pos, n) => { while (c.squad.filter((p) => p.pos === pos).length < n) { const p = makePlayer(r, { pos, str: (BASE[c.div] || BASE[1]) - 9, num: r.int(20, 39) }); p.age = r.int(17, 19); fitAge(p); detail(p, short(c, pos)); if (c.squad.length >= SQUAD_MAX) { const cnt = (q) => c.squad.filter((x) => x.pos === q.pos).length, out = c.squad.slice().sort((a, b) => cnt(b) - cnt(a) || overall(a) - overall(b))[0]; c.squad = c.squad.filter((q) => q !== out); } join(c, p, 2); } };
  need('GK', 1); need('DF', 3); need('MF', 3); need('FW', 2); while (c.squad.length < 10) need('MF', c.squad.filter((p) => p.pos === 'MF').length + 1);
  if (c.far.open > 3 && meetLegends(c)) say(c, '天空リーグで、伝説の名手8人の名前を知った。望みをかなえれば、心が動くかもしれない', 1);
  tidyDeep(c); c.rv = null; autoPick(c); newSeason(c); autoPick(c); return c;
}
export function join(c, p, con) { gift(p); const used = new Set(c.squad.map((q) => q.num)), q = { ...p, st: { ...p.st }, tr: p.tr.slice(), r2: p.r2.slice(), id: c.uid++, con, xp: 0, cond: 1, lv: 0, log: [], o0: overall(p), got: c.season }; delete q.s; delete q.tot; delete q.pick; delete q.wy; delete q.foc; delete q.rx; delete q.r1; delete q.pl; delete q.cap; q.num ||= 12; while (used.has(q.num)) q.num = (q.num % 98) + 1; mine(new RNG(c.seed + q.id), q); c.squad.push(q); meetArc(c, q); return q; }

// ---- ほかのクラブの1年 ----
// i 番目の枠に入る新人。その枠の位置を本職にするので、何年たっても各クラブの先発は本職がそろう
const roleIn = (id, i) => (i ? FORMATIONS[teamById(id).form][i - 1][3] : 'GK');
function rookie(c, r, id, i) { const t = teamById(id), old = c.w.sq[id][i], p = detail(makePlayer(r, { pos: old.pos, str: mean(c.w.sq[id]) - 1, region: t.region || 'jp', num: old.num }), roleIn(id, i)); quirk(p); p.age = r.int(18, 23); fitAge(p); dress(r, p); p.id = 'w' + c.w.uid++; return p; }
const shift = (p, d) => moveSt(p, d);
function ageWorld(c, r) {
  for (const id in c.w.sq) {
    const l = c.w.sq[id], t = teamById(id), d1 = c.w.div[id] === 1, usual = mean(l) * 0.55 + (BASE[c.w.div[id]] + (t.str - BASE[t.div]) * 0.6 + (d1 ? c.heat * 1.1 : 0)) * 0.45, goal = id === c.foe?.id ? clamp(usual * 0.4 + (strength(c) + 2) * 0.6, usual - 6, 95 + Math.max(0, c.heat - 4) * 0.75) : usual;
    l.forEach((p, i) => { if (p.star) { p.wy = (p.wy || 0) + 1; if (p.wy >= 3) { l[i] = rookie(c, r, id, i); say(c, `${p.name}が${nameOf(c, id)}を離れ、${starById(p.star)?.g === 'jp' ? '次の町へ旅立った' : '海外へ戻った'}`); } return; } p.age++; if (p.age > 33 && r.chance(0.4 + (p.age - 34) * 0.2)) l[i] = rookie(c, r, id, i); else if (p.age < peakAt(p) && overall(p) < p.pot) { levelUp(r, p); if (p.age < 22) levelUp(r, p); } else if (fading(p)) shift(p, -1); });
    for (let n = 0; n < 4; n++) { const d = goal - mean(l); if (n && Math.abs(d) < 0.4) break; for (const p of l) if (!p.star) shift(p, Math.min(d, Math.max(0, ageTop({ age: p.age }) + 2 - overall(p)))); } // 年齢の目安を超えるぶんは、年上の仲間が受け持つ
    for (const p of l) if (!p.star) { p.pot = Math.max(p.pot, overall(p)); grownUp(p); }
  }
}
function aiMarket(c, r) { // 力をつけた選手が、上の部のクラブに引き抜かれる
  for (let n = 0; n < 5; n++) {
    const d = r.int(2, 5), A = r.pick(inDiv(c, d)), B = r.pick(inDiv(c, d - 1)); if (!A || !B) continue;
    let j = -1; const a = c.w.sq[A].filter((p) => p.age < 29).sort((x, y) => overall(y) - overall(x)).slice(0, 3).find((p) => (j = c.w.sq[B].findIndex((q) => q.ro === p.ro && overall(q) <= overall(p) + 4)) >= 0); if (!a) continue; const i = c.w.sq[A].indexOf(a);
    const b = c.w.sq[B][j]; [a.num, b.num] = [b.num, a.num]; c.w.sq[A][i] = b; c.w.sq[B][j] = a; if (d === c.div || d - 1 === c.div) say(c, `${a.name}が${nameOf(c, A)}から${nameOf(c, B)}へ移籍`);
  }
}

// ---- 移籍 ----
export const windowOpen = (c) => !c.rv && (c.day < 2 || c.day === 3 || c.day === 4);
export const windowText = (c) => (c.day < 2 ? `移籍期間中。あと${2 - c.day}節で閉じる` : c.day === 3 || c.day === 4 ? `移籍期間中。あと${5 - c.day}節で閉じる` : c.day === 2 ? '移籍期間外。次は第3節のあと' : '移籍期間外。次は来年の開幕前');
export function market(c, { pos, div } = {}) { const l = []; const far = div != null && isFar(div); for (const id of far ? farIds(div) : Object.keys(c.w.sq)) if (far || !div || c.w.div[id] === div) for (const p of squadIn(c, id)) if ((!pos || p.pos === pos || p.ro === pos) && !(far && p.star)) l.push({ p, club: id }); return l.sort((a, b) => overall(b.p) - overall(a.p) || a.p.age - b.p.age); }
// 最初の1手が分からない人のために、いま一番効くことを1つだけ伝える
export function tip(c) {
  const at = c.order.map((id) => byId(c, id)).filter(Boolean), weak = at.slice().sort((a, b) => overall(a) - overall(b))[0], s = strength(c);
  if (c.vow && !c.order.includes(c.vow)) return { t: `${byId(c, c.vow)?.name}と、次の節で先発に入れる約束をしている`, tab: 'squad' };
  if (!c.spon.k) return { t: '今年のスポンサーが決まっていない。3社から1社を選ぼう', tab: 'office', arg: { sub: 'town' } };
  const pk = c.squad.find((p) => p.pick); if (pk) return { t: `${pk.name}が新しい特技を覚えられる。どちらかを選ぼう`, id: pk.id };
  if (c.wd.rep && !c.wd.rep.open) return { t: 'スカウトが帰ってきた。報告を開こう', to: 'report' };
  if (ready(c)) return { t: `「${starById(c.wd.aim).nick}」${starById(c.wd.aim).name}の心が決まった。入団の話をまとめよう`, tab: 'market' };
  const no = lacking(c); if (no.length) return { t: `${no[0]}をこなせる選手が先発にいない。編成を見直すか、移籍で探そう`, tab: 'squad' };
  const hot = c.squad.find((p) => p.cond === 2 && !c.order.includes(p.id) && slotsOf(c).some((role, i) => { const q = byId(c, c.order[i]); return apt(p, role) >= 2 && q && overall(q) + condUp(q) + aptUp(q, role) < overall(p) + condUp(p) + aptUp(p, role); })); if (hot) return { t: `控えの${hot.name}が絶好調。次の試合で使ってみよう`, tab: 'squad' };
  if (windowOpen(c) && c.squad.length < SQUAD_MAX && weak && market(c, { pos: weak.ro }).some((x) => overall(x.p) >= overall(weak) + 3 && willing(c, x.p, x.club) && askFor(c, x.p, x.club) <= c.money)) return { t: `いちばん弱いのは${ROLES[weak.ro].name}の${weak.name}（総合${overall(weak)}）。いまの資金で、もっと強い選手を取れる`, tab: 'market', arg: { view: 'clubs', pos: weak.ro, div: c.div } };
  if (!c.wd.aim && STARS.some((x) => canAim(c, x))) return { t: '世界の名手から、本命を1人決めよう。勝つたびに心が近づく', tab: 'market' };
  if (!c.wd.trip && c.money > tripCost(c) * 4) return { t: 'スカウトを送ろう。まだ見ぬ名手が待っている', tab: 'market' };
  const of = offerCount(c); if (of) return { t: `放出リストの選手に、${of}件のオファーが届いている`, tab: 'market', arg: { view: 'sale' } };
  const nf = Object.keys(FORM).find((k) => c.fac[k] >= FORM_AT && !formOf(c, k)); if (nf) return { t: `${FAC[nf].name}の形を選べる。「${FORM[nf].a.name}」か「${FORM[nf].b.name}」か`, tab: 'office', arg: { sub: 'build' } };
  if (c.coach.length < coachSeats(c) && coachPool(c).some((x) => coachFee(x) * 2.5 <= c.money)) return { t: `コーチの席が${coachSeats(c) - c.coach.length}つ空いている。先生を1人迎えよう`, tab: 'office', arg: { sub: 'staff' } };
  const pj = c.season > 1 && c.proj.length < projSeats(c) && at.find((p) => p.pot - overall(p) <= 1 && p.age >= peakAt(p) - 1 && p.age < peakAt(p) + 4 && !inProj(c, p.id) && (p.lim || 0) < LIM_MAX && projCost(p, 'pot') * 2.5 <= c.money); if (pj) return { t: `${pj.name}は伸びきっている。特別特訓で限界を超えさせよう`, tab: 'grow', arg: { sub: 'proj' } };
  const k = Object.keys(FAC).filter((q) => c.fac[q] < FAC_MAX && FAC[q].cost[c.fac[q]] * 2 <= c.money).sort((a, b) => FAC[a].cost[c.fac[a]] - FAC[b].cost[c.fac[b]])[0]; if (k) return { t: `資金に余裕がある。${FAC[k].name}を広げよう`, tab: 'office', arg: { sub: 'build' } };
  return null;
}
export const fame = (c) => c.honor.length;
// 海外クラブの選手は、同じかそれより上のリーグにいるクラブにしか来ない
export const willing = (c, p, club) => isFarClub(club) ? c.div <= teamById(club).div && overall(p) <= strength(c) + 6 : !c.sold.includes(p.id) && overall(p) <= strength(c) + 9 + Math.min(5, fame(c)) + Math.max(0, c.w.div[club] - c.div) * 2;
export function askFor(c, p, club) { const u = (hashStr(`ask${c.seed}-${c.season}-${p.id}`) % 1000) / 1000, best = squadIn(c, club).every((q) => overall(q) <= overall(p)); return r10(price(p) * dealRate(c, p, club) * (1.02 + u * 0.4) * (isFarClub(club) ? 1.5 : 1) * (best ? 1.2 : 1) * (p.age > 30 ? 0.85 : 1)); }
// 返事: ok=成立 / ask=この額なら / no=話にならない / will=本人が来ない
export function offer(c, id, fee) {
  let club = null, i = -1; for (const t in c.w.sq) { i = c.w.sq[t].findIndex((p) => p.id === id); if (i >= 0) { club = t; break; } } const far = !club && isFarClub(id.split('.')[1]); if (far) { club = id.split('.')[1]; i = farSquad(c, club).findIndex((p) => p.id === id && !p.star); } if (!club || i < 0) return { k: 'no' };
  const p = squadIn(c, club)[i]; if (!windowOpen(c) || c.squad.length >= SQUAD_MAX || fee > c.money || c.nego[id] === 'x') return { k: 'no' };
  if (!willing(c, p, club)) { c.nego[id] = 'x'; return { k: 'will' }; }
  const ask = askFor(c, p, club); if (fee < ask) { if (fee >= ask * 0.8) { c.nego[id] = ask; return { k: 'ask', ask }; } c.nego[id] = 'x'; return { k: 'no' }; }
  c.money -= fee; const r = new RNG(hashStr('rk' + id + c.season)); if (far) takeFar(c, p); else c.w.sq[club][i] = rookie(c, r, club, i); const q = join(c, p, 3); if (p.star) { const z = (c.wd.st[p.star] ||= { h: 0 }); z.f = z.had = 1; z.h = 0; if (c.wd.aim === p.star) c.wd.aim = null; } say(c, `${p.name}を${nameOf(c, club)}から獲得（${fee.toLocaleString('ja-JP')}万円）`, 1); return { k: 'ok', p: q };
}
// 自分の選手への買い取りの申し出
function makeBid(c, r) {
  if (!windowOpen(c) || c.squad.length < 10 || !r.chance(0.45)) return;
  const l = c.squad.filter((p) => p.pos !== 'GK' && p.con > 0 && !p.sale), p = r.pick(l), clubs = [...Object.keys(c.w.div), ...(isFar(c.div) ? farIds(c.div) : [])].filter((id) => Math.abs(teamStr(c, id) - overall(p)) < 9); if (!p || !clubs.length) return;
  c.bid = { id: p.id, club: r.pick(clubs), fee: r10(price(p) * r.range(0.85, 1.5) * waySell(c, p) * sellRate(c, p)) };
}
const canLeave = (c, p) => c.squad.length > 8 && (p.pos !== 'GK' || c.squad.filter((q) => q.pos === 'GK').length > 1);
// ---- 放出リスト ----
// 載せた選手には、移籍期間中の節ごとに1〜3クラブからオファーが来る。種と節から決まるので、載せ直しても中身は変わらない
export const canList = (c, p) => canLeave(c, p) && p.got !== c.season; // 買ってすぐ高く売ることはできない
export function setSale(c, p, on) { if (!on) { delete p.sale; return true; } if (!canList(c, p)) return false; p.sale = 1; if (c.bid?.id === p.id) c.bid = null; return true; }
export function offersFor(c, p) {
  if (!p.sale || !windowOpen(c) || !canList(c, p)) return [];
  const r = new RNG(hashStr(`sale${c.seed}-${c.season}-${c.day}-${p.id}`)), v = overall(p), room = Math.max(0, p.pot - v), gap = (id) => Math.abs(teamStr(c, id) - v);
  const all = [...Object.keys(c.w.div), ...(isFar(c.div) ? farIds(c.div) : [])].sort((a, b) => gap(a) - gap(b)), l = r.shuffle(all.slice(0, 10)); // 力の近いクラブほど欲しがる
  const n = clamp(1 + (r.chance(0.55) ? 1 : 0) + (r.chance(p.age <= 23 && room > 4 ? 0.6 : p.age > 30 ? 0.05 : 0.3) ? 1 : 0), 1, 3);
  const out = l.slice(0, n).map((club) => ({ id: p.id, club, fee: r10(price(p) * r.range(0.65, 1.08) * waySell(c, p) * sellRate(c, p)) }));
  if (r.chance(0.6)) for (const club of l.slice(n)) { const x = swapFor(c, p, club, r); if (x) { if (out.length > 2) out.pop(); out.push({ id: p.id, club, fee: x.fee, q: x.q.id }); break; } }
  return out.filter((o) => !(p.no?.d === c.season * 10 + c.day && p.no.l.includes(o.club))).sort((a, b) => worth(c, b) - worth(c, a));
}
export const swapOf = (c, o) => (o.q ? c.w.sq[o.club].find((q) => q.id === o.q) : null); // 交換で来る選手
export const worth = (c, o) => o.fee + (o.q ? price(swapOf(c, o)) : 0);
export const saleList = (c) => c.squad.filter((p) => p.sale).map((p) => ({ p, offers: offersFor(c, p) }));
export const offerCount = (c) => saleList(c).reduce((a, x) => a + x.offers.length, 0);
export function refuse(c, o) { const p = byId(c, o.id), d = c.season * 10 + c.day; if (!p) return; if (p.no?.d !== d) p.no = { d, l: [] }; p.no.l.push(o.club); }
export function acceptOffer(c, o) { const p = byId(c, o.id); return p && offersFor(c, p).some((x) => x.club === o.club && x.fee === o.fee && x.q === o.q) ? sellTo(c, o) : null; }
export function answerBid(c, yes) { const b = c.bid; c.bid = null; return yes && b ? sellTo(c, b) : null; }
function sellTo(c, b) { const p = byId(c, b.id); if (!p || !canLeave(c, p)) return null; const came = swapOf(c, b); sold(c, p, worth(c, b)); c.money += b.fee; if (came) { const i = c.w.sq[b.club].indexOf(came); c.w.sq[b.club][i] = rookie(c, new RNG(hashStr('sw' + came.id)), b.club, i); } say(c, `${p.name}が${nameOf(c, b.club)}へ移籍（${b.fee.toLocaleString('ja-JP')}万円）`, 1); drop(c, p); if (came) { join(c, came, 3); say(c, `交換で、${came.name}が${nameOf(c, b.club)}から加入`); } const s = c.w.sq[b.club]; if (!s) return p; const k = s.findIndex((q) => q.ro === p.ro), i = k >= 0 ? k : s.findIndex((q) => q.pos === p.pos); if (i >= 0) s[i] = { name: p.name, num: s[i].num, pos: p.pos, st: { ...p.st }, look: p.look, age: p.age, pot: p.pot, tr: p.tr, gt: p.gt, ro: p.ro, r2: p.r2, ft: p.ft, wf: p.wf, ps: p.ps, ...(p.c ? { c: p.c } : {}), ...(p.star ? { star: p.star } : {}), id: 'w' + c.w.uid++ }; if (i >= 0) c.sold.push(s[i].id); return p; }
function drop(c, p) { c.squad = c.squad.filter((q) => q !== p); if (c.order.includes(p.id)) autoPick(c); }
const COUNTRY = { br: 'ブラジル', es: 'スペイン', fr: 'フランス', de: 'ドイツ', it: 'イタリア', nl: 'オランダ', hr: 'クロアチア', kr: '韓国' };
function scouting(c) {
  const r = new RNG(hashStr(`sc${c.seed}-${c.season}-${c.day}`)), base = { 5: 43, 4: 50, 3: 60, 2: 70, 1: 82, 0: 84, '-1': 86, '-2': 88, '-3': 90 }[c.div] + (c.fac.sc - 1) * 0.5;
  const want = short(c); // 足りない位置があれば、1人目はその位置の選手を探してくる
  c.scout = [0, 1, 2].map((i) => { const role = i ? null : want, pos = role ? r.pick(ROLES[role].pos) : r.pick(['GK', 'DF', 'DF', 'MF', 'MF', 'FW', 'FW']), foreign = r.chance(0.22), region = foreign ? r.pick(['br', 'es', 'fr', 'de', 'it', 'nl', 'hr', 'kr']) : 'jp'; const p = makePlayer(r, { pos, str: clamp(base + r.gauss() * 4 + (i === 2 ? 5 : 0), 40, 95), region, num: r.int(12, 40) }); const q = { ...quirk(detail(p, role)), age: r.int(17, 31) }; if (q.age <= 20 && r.chance(0.6)) sprout(r, q, overall(q) + r.int(9, 22)); else fitAge(q); return dress(r, { ...q, xp: 0, ...(foreign ? { c: COUNTRY[region] } : {}) }); });
}
export function sign(c, i) { const p = c.scout[i]; if (!p || c.squad.length >= SQUAD_MAX) return null; c.scout[i] = null; return join(c, p, 3); }
// 背番号を変える（空いている番号だけ）
export const freeNums = (c, p) => { const used = new Set(c.squad.filter((q) => q !== p).map((q) => q.num)), l = []; for (let n = 1; n < 100 && l.length < 12; n++) if (!used.has(n)) l.push(n); return l; };
export function setNum(c, p, n) { if (!(n > 0 && n < 100) || c.squad.some((q) => q !== p && q.num === n)) return false; p.num = n; return true; }
export function release(c, id) { const p = byId(c, id); if (!p || c.order.includes(id) || !canLeave(c, p)) return false; c.squad = c.squad.filter((q) => q !== p); return true; }
export const canRelease = (c, p) => !c.order.includes(p.id) && canLeave(c, p);

// ---- 特訓・契約・施設 ----
export const trainCost = (p, k) => { const v = p.st[k]; return stepOf(p, k) <= 0 ? 0 : r10((40 + Math.pow(Math.max(0, v - 35), 1.72) * 0.9) * (PARENT[k] === 'phy' ? 0.5 : 0.7) * (p.pot != null && overall(p) >= p.pot ? 2 : 1) * (1 + Math.max(0, v - 84) * 0.12)); };
export function train(p, k) { return raise(p, k, STEP, capNow(p, k)); }
export function extend(c, p) { const v = renewCost(p); if (c.money < v || p.con >= 3) return false; c.money -= v; p.con = Math.min(3, p.con + 2); return true; }
export function build(c, k) { const lv = c.fac[k], v = FAC[k].cost[lv]; if (lv >= FAC_MAX || c.money < v) return false; c.money -= v; c.fac[k]++; say(c, c.fac[k] >= FAC_MAX ? `${FAC[k].name}が「${FAC[k].top}」に生まれ変わった` : `${FAC[k].name}をレベル${c.fac[k]}に広げた`, c.fac[k] >= FAC_MAX); return true; }
export { FAC, FAC_MAX, STAT_KEYS, stages };
export * from './deep.js';
export { offerPick } from './grow.js';
export * from './way.js';
export * from './quest.js';
export * from './slot.js';
