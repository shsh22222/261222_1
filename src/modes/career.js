// クラブ経営: 4部から日本一をめざす。リーグ7試合と全国杯、移籍、育成、契約、施設
import { RNG, clamp, hashStr } from '../core/math.js';
import { CLUBS, FORMATIONS, makePlayer, overall, randomName, squadOf, STAT_KEYS, teamById } from '../data/teams.js';

export const DIV_NAME = { 1: '1部', 2: '2部', 3: '3部', 4: '4部' };
export const PRIZE = { 1: [6000, 3600, 2600, 2000, 1600, 1200, 800, 600], 2: [3600, 2600, 1700, 1300, 1000, 800, 600, 400], 3: [2200, 1600, 1100, 850, 650, 500, 400, 300], 4: [1400, 1000, 700, 550, 450, 350, 300, 200] };
export const SQUAD_MAX = 18;
export const DAYS = 7;
export const CUP_ROUND = ['1回戦', '準々決勝', '準決勝', '決勝'];
export const CUP_AT = [1, 3, 5, 7]; // 全国杯の各回を、リーグを何節終えたところで行うか
const CUP_PAY = [0, 200, 500, 1100, 3000]; // 勝ち抜いた回数ごとの賞金
const BASE = { 1: 84, 2: 69.5, 3: 59.5, 4: 48.4 }; // 各部の平均的な強さ
const GATE = { 1: 820, 2: 520, 3: 330, 4: 210 }, GRANT = { 1: 2000, 2: 1100, 3: 600, 4: 300 };
export const FOCUS = { all: '全体', atk: '攻撃', def: '守備', run: '走力' };
export const FAC = {
  st: { name: 'スタジアム', note: '入場料が増える', cost: [0, 700, 1700, 3400, 6500] },
  tr: { name: '練習場', note: '選手が早く育つ', cost: [0, 600, 1500, 3200, 6000] },
  yt: { name: '下部組織', note: '毎年上がってくる若手の質がよくなる', cost: [0, 500, 1300, 2800, 5200] },
};
const mean = (l) => l.reduce((a, p) => a + overall(p), 0) / (l.length || 1);
const r10 = (v) => Math.round(v / 10) * 10;

// ---- 選手 ----
function potOf(r, p) { const o = overall(p), a = p.age; return Math.min(96, o + (a <= 18 ? r.int(9, 24) : a <= 21 ? r.int(5, 17) : a <= 24 ? r.int(3, 11) : a <= 28 ? r.int(0, 5) : 0)); }
function dress(r, p) { // 経営に使う項目を足す
  p.age ??= r.int(18, 32); p.pot ??= potOf(r, p); p.look.h = Math.round(p.look.h * 1000) / 1000; return p;
}
const mine = (r, p) => { dress(r, p); p.xp ??= 0; p.con ??= 2; p.fit ??= 100; p.s ??= { ap: 0, g: 0, a: 0, r: 0 }; p.tot ??= { ap: 0, g: 0, a: 0 }; return p; };
export const room = (p) => { const d = p.pot - overall(p); return d >= 13 ? '特大' : d >= 7 ? '大' : d >= 3 ? '中' : d > 0 ? '小' : 'なし'; };
export const price = (p) => Math.max(80, r10(Math.pow(Math.max(1, overall(p) - 38), 1.95) * 1.5 * (p.age < 21 ? 1.2 : p.age > 29 ? 0.7 : 1) * (p.pot && p.age < 25 ? 1 + Math.max(0, p.pot - overall(p)) * 0.02 : 1)));
export const sellPrice = (p) => r10(price(p) * 0.4);
export const wage = (p) => Math.max(6, Math.round(Math.pow(Math.max(1, overall(p) - 38), 2.6) * 0.031)); // 1年分。強い選手ほど急に高くなる
export const wages = (c) => c.squad.reduce((a, p) => a + wage(p), 0);

export function createClub({ name, short, kit, away, seed }) {
  const r = new RNG(seed || (Math.random() * 1e9) | 0);
  const c = { name, short, kit, away, form: '2-2-2', div: 4, season: 1, day: 0, seed: r.int(1, 1e9), squad: [], order: [], uid: 1, history: [], peak: 4 };
  const plan = [['GK', 47], ['DF', 46], ['DF', 45], ['MF', 47], ['MF', 45], ['FW', 50], ['FW', 46], ['GK', 41], ['DF', 41], ['MF', 42], ['FW', 42]];
  const nums = { GK: [1, 21], DF: [2, 3, 4], MF: [6, 8, 7], FW: [10, 9, 11] }, names = new Set();
  for (const [pos, str] of plan) { let n; do n = randomName(r); while (names.has(n)); names.add(n); c.squad.push({ ...makePlayer(r, { pos, str, name: n, num: nums[pos].shift() }), id: c.uid++, xp: 0, age: r.int(17, 24) }); }
  upgrade(c); autoPick(c); newSeason(c, r);
  return c;
}
// 前の版のセーブに、足りない項目を足す。途中のシーズンはそのまま続けられる
export function upgrade(c) {
  if (!c || c.v >= 2) return c;
  const r = new RNG(hashStr('up' + c.seed));
  c.v = 2; c.money = { 4: 400, 3: 900, 2: 1800, 1: 3500 }[c.div]; c.trust = 50; c.fac = { st: 1, tr: 1, yt: 1 }; c.focus = 'all'; c.news = []; c.nego = {}; c.bid = null; c.sc = {}; c.nc = null; c.honor = []; c.rv = null;
  for (const p of c.squad) mine(r, p);
  const w = (c.w = { uid: 1, div: {}, sq: {} });
  for (const t of CLUBS) { w.div[t.id] = t.div; w.sq[t.id] = squadOf(t).map((p) => { const q = dress(r, { ...p, st: { ...p.st }, look: { ...p.look } }); q.id = 'w' + w.uid++; return q; }); }
  // 自分がいる部から順に、あふれた1クラブを下の部へ送る
  for (let d = c.div; d < 4; d++) { const l = CLUBS.filter((t) => w.div[t.id] === d).sort((a, b) => a.str - b.str), out = l.find((t) => d !== c.div || !c.teams?.includes(t.id)) || l[0]; w.div[out.id] = d + 1; }
  if (c.teams) { setGoal(c); c.scout?.forEach((p) => p && dress(r, p)); }
  return c;
}
const inDiv = (c, d) => Object.keys(c.w.div).filter((id) => c.w.div[id] === d);
export const say = (c, t, big) => { c.news.unshift({ s: c.season, d: c.day, t, big: big ? 1 : 0 }); if (c.news.length > 24) c.news.length = 24; };

// ---- チーム ----
const byId = (c, id) => c.squad.find((p) => p.id === id);
export const myTeam = (c) => ({ id: 'me', name: c.name, short: c.short, home: c.kit, away: c.away, form: c.form, style: c.style || 'all', str: strength(c), div: c.div, region: 'jp', squad: c.order.map((id) => byId(c, id)) });
export const rival = (c, id) => { const t = teamById(id), sq = c.w?.sq[id]; return sq ? { ...t, str: Math.round(mean(sq)), div: c.w.div[id], squad: sq, players: sq } : t; };
export function strength(c) { const l = c.order.map((id) => byId(c, id)).filter(Boolean); return l.length ? Math.round(mean(l)) : 0; }
const power = (c) => { const l = c.order.map((id) => byId(c, id)).filter(Boolean); return l.reduce((a, p) => a + overall(p) - (100 - (p.fit ?? 100)) * 0.07, 0) / (l.length || 1); };
// 陣形の役割に合わせて先発を自動で選ぶ（order[0]=GK, 以降は陣形の並び）。疲れた選手は休ませる
export function autoPick(c) {
  const left = c.squad.slice(), take = (pos) => { const fit = (p) => overall(p) - Math.max(0, 65 - (p.fit ?? 100)) * 0.3 - (p.pos === pos ? 0 : p.pos === 'GK' || pos === 'GK' ? 60 : 8); left.sort((a, b) => fit(b) - fit(a)); return left.shift(); };
  c.order = [take('GK'), ...FORMATIONS[c.form].map(([pos]) => take(pos))].map((p) => p.id);
  return c;
}
export function swap(c, i, id) { const j = c.order.indexOf(id); if (j >= 0) [c.order[i], c.order[j]] = [c.order[j], c.order[i]]; else c.order[i] = id; }

// ---- 1年の始まり ----
export function newSeason(c, r = new RNG(c.seed + c.season * 77)) {
  const others = inDiv(c, c.div);
  c.day = 0; c.teams = ['me', ...others]; c.table = Object.fromEntries(c.teams.map((t) => [t, { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 }])); c.results = []; c.sc = {}; c.nego = {}; c.bid = null; c.rv = null;
  for (const p of c.squad) { p.fit = 100; p.s = { ap: 0, g: 0, a: 0, r: 0 }; }
  // 総当たり（円卓方式）
  const ids = r.shuffle(c.teams), n = ids.length, days = [];
  for (let d = 0; d < n - 1; d++) { const g = []; for (let i = 0; i < n / 2; i++) { const a = ids[i], b = ids[n - 1 - i]; g.push((d + i) % 2 ? [b, a] : [a, b]); } days.push(g); ids.splice(1, 0, ids.pop()); }
  c.days = days; newCup(c, r); setGoal(c); scouting(c);
  const g = r10(GRANT[c.div] * (0.5 + c.trust / 100)); c.money += g; say(c, `${c.season}年目が開幕。フロントから強化費${g.toLocaleString('ja-JP')}万円`, 1);
  aiMarket(c, r); makeBid(c, r);
  return c;
}
function setGoal(c) {
  const s = strength(c), exp = c.teams.filter((t) => t !== 'me' && teamStr(c, t) > s).length + 1, rank = clamp(exp - 1, c.div === 1 ? 1 : 2, 6), cup = { 4: 1, 3: 1, 2: 2, 1: 3 }[c.div];
  c.goal = { rank, pay: r10(PRIZE[c.div][3] * 0.6), cup: c.nc ? cup : 0, cupPay: r10(PRIZE[c.div][3] * 0.4) };
}
export const goalText = (c) => [[c.goal.rank === 1 ? 'リーグ優勝' : `リーグ${c.goal.rank}位以内`, c.goal.pay], ...(c.goal.cup ? [[`全国杯で${CUP_ROUND[c.goal.cup]}に進む`, c.goal.cupPay]] : [])];

// ---- 全国杯 ----
function newCup(c, r) {
  const d1 = inDiv(c, 1), rest = r.shuffle([...inDiv(c, 2), ...inDiv(c, 3), ...inDiv(c, 4)]), all = [...d1, ...rest].slice(0, 15), weak = all.filter((t) => c.w.div[t] >= Math.min(3, c.div)), op = r.pick(weak.length ? weak : all), left = r.shuffle(all.filter((t) => t !== op)), pairs = [[...r.shuffle(['me', op])]];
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
  if (cupOn(c) && CUP_AT[c.nc.round] <= c.day) { const l = c.nc.rounds[c.nc.round], i = l.indexOf('me'); return { cup: true, rd: c.nc.round, home: i % 2 === 0, op: l[i ^ 1] }; }
  const f = c.days[c.day]?.find((g) => g.includes('me')); return f ? { home: f[0] === 'me', op: f[0] === 'me' ? f[1] : f[0] } : null;
};
export const fixtureName = (f, c) => (f.cup ? `全国杯 ${CUP_ROUND[f.rd]}` : `第${c.day + 1}節`);
export const teamStr = (c, id) => (id === 'me' ? strength(c) : c.w?.sq[id] ? Math.round(mean(c.w.sq[id])) : teamById(id).str);
export function simScore(r, a, b) { const p = (l) => { let k = 0, x = Math.exp(-l), s = x, u = r.next(); while (u > s && k < 9) { k++; x *= l / k; s += x; } return k; }; const d = (a - b) / 14; return [p(clamp(1.45 * Math.exp(d * 0.55), 0.2, 5)), p(clamp(1.25 * Math.exp(-d * 0.55), 0.2, 5))]; }
function book(c, a, b, x, y) { const A = c.table[a], B = c.table[b]; A.gf += x; A.ga += y; B.gf += y; B.ga += x; if (x > y) { A.w++; B.l++; A.p += 3; } else if (x < y) { B.w++; A.l++; B.p += 3; } else { A.d++; B.d++; A.p++; B.p++; } }
export const standings = (c) => c.teams.slice().sort((a, b) => { const A = c.table[a], B = c.table[b]; return B.p - A.p || B.gf - B.ga - (A.gf - A.ga) || B.gf - A.gf || (a < b ? -1 : 1); });

// ---- 得点王争い ----
const squadIn = (c, id) => (id === 'me' ? c.order.map((q) => byId(c, q)) : c.w.sq[id]);
function tally(c, t, p, k) { if (!p) return; const o = (c.sc[p.id] ||= { n: p.name, t, g: 0, a: 0 }); o.t = t; o[k]++; }
const picker = (r, l, no) => { const w = l.map((p) => (p === no ? 0 : ({ GK: 0.02, DF: 0.8, MF: 2.4, FW: 5 }[p.pos] || 1) * p.st.sht)), s = w.reduce((a, b) => a + b, 0); let u = r.next() * s; for (let i = 0; i < l.length; i++) if ((u -= w[i]) < 0) return i; return l.length - 1; };
function invent(r, l, n) { return Array.from({ length: n }, () => { const i = picker(r, l), a = r.chance(0.6) ? picker(r, l, l[i]) : -1; return { i, a: a === i ? -1 : a }; }); }
export const scorers = (c) => Object.entries(c.sc).map(([id, o]) => ({ id, ...o })).filter((o) => o.g).sort((a, b) => b.g - a.g || b.a - a.a || (a.n < b.n ? -1 : 1));

// ---- 試合のあと ----
// goals: { me:[{i,a}], op:[{i,a}] }（i, a は先発の並び順。a=-1 はアシストなし）
export function finishMatch(c, { my, op, pens, ratings, goals }) {
  const f = nextFixture(c), r = new RNG(c.seed + c.season * 1000 + c.day * 31 + (f.cup ? 500 + f.rd : 0)), money = [], pay = (n, v) => { v = Math.round(v); if (v) { money.push([n, v]); c.money += v; } };
  const side = squadIn(c, 'me'), foe = squadIn(c, f.op); goals ||= { me: invent(r, side, my), op: invent(r, foe, op) }; let out = null;
  for (const g of goals.me) { const p = side[g.i], a = side[g.a]; if (p) { p.s.g++; p.tot.g++; } if (a) { a.s.a++; a.tot.a++; } if (!f.cup) { tally(c, 'me', p, 'g'); tally(c, 'me', a, 'a'); } }
  if (!f.cup) for (const g of goals.op) { tally(c, f.op, foe[g.i], 'g'); tally(c, f.op, foe[g.a], 'a'); }
  side.forEach((p, i) => { if (p) { p.s.ap++; p.tot.ap++; p.s.r += ratings?.[i] ?? 6; } });
  const gate = GATE[c.div] * (1 + 0.1 * (c.fac.st - 1)) * (0.85 + (c.trust / 100) * 0.3) * (f.home ? 1.25 : 0.75);
  const win = my > op || (pens && pens[0] > pens[1]);
  if (f.cup) {
    const l = cupStep(c, r, my, op, pens); pay('入場料', gate * 0.6);
    if (!l.includes('me')) { c.nc.out = true; let q = l; while (q.length > 1) q = cupStep(c, r); say(c, `全国杯は${CUP_ROUND[f.rd]}で敗退。優勝は${nameOf(c, q[0])}`); } else { pay('全国杯の賞金', CUP_PAY[f.rd + 1]); if (l.length === 1) { c.nc.champ = true; c.honor.push({ s: c.season, t: '全国杯 優勝' }); say(c, '全国杯で優勝した', 1); } else { c.nc.round++; say(c, `全国杯の${CUP_ROUND[c.nc.round]}に進んだ`, 1); } }
  } else {
    out = [];
    for (const [a, b] of c.days[c.day]) {
      let s; if (a === 'me') s = [my, op]; else if (b === 'me') s = [op, my]; else { s = simScore(r, teamStr(c, a), teamStr(c, b)); [a, b].forEach((t, k) => { const l = squadIn(c, t); for (const g of invent(r, l, s[k])) { tally(c, t, l[g.i], 'g'); tally(c, t, l[g.a], 'a'); } }); }
      book(c, a, b, s[0], s[1]); out.push([a, b, ...s]);
    }
    c.results.push(out); c.day++; pay('入場料', gate); if (win) pay('勝利ボーナス', GATE[c.div] * 0.25); pay('選手の年俸', -wages(c) / DAYS);
    c.trust = clamp(c.trust + (win ? 1.5 : my === op ? 0 : -1), 0, 100);
  }
  const ups = growth(c, r, ratings);
  for (const p of c.squad) p.fit = clamp(p.fit + (c.order.includes(p.id) ? -(p.age > 29 ? 15 : 11) : 22) + (!f.cup && c.day === 3 ? 25 : 0), 0, 100);
  if (!f.cup) { c.nego = {}; scouting(c); c.bid = null; if (c.day === 3) aiMarket(c, r); makeBid(c, r); }
  return { results: out, ups, money, cup: f.cup ? { win, rd: f.rd, champ: c.nc.champ } : null, done: c.day >= DAYS && !cupOn(c) };
}
// 試合をせずに、戦力から結果を出す
export function simulate(c) {
  const f = nextFixture(c), r = new RNG(hashStr(`sim${c.seed}-${c.season}-${c.day}-${f.cup ? f.rd : 'l'}-${c.order.join()}`)); const s = simScore(r, power(c) + (f.home ? 1.5 : -1.5), teamStr(c, f.op));
  let pens = null; if (f.cup && s[0] === s[1]) pens = r.chance(0.5) ? [r.int(4, 5), 3] : [3, r.int(4, 5)];
  const ratings = c.order.map(() => clamp(6 + (s[0] - s[1]) * 0.25 + r.gauss() * 0.5, 4.5, 8.5));
  return { ...finishMatch(c, { my: s[0], op: s[1], pens, ratings }), score: s, pens, fx: f };
}
const POOL = { GK: ['gk', 'gk', 'gk', 'pas'], DF: ['def', 'def', 'spd', 'pas'], MF: ['pas', 'pas', 'dri', 'spd', 'sht'], FW: ['sht', 'sht', 'spd', 'dri'] }, FADD = { all: [], atk: ['sht', 'dri', 'sht'], def: ['def', 'def', 'pas'], run: ['spd', 'spd', 'spd'] };
function levelUp(r, p, focus = 'all') { const w = p.pos === 'GK' ? POOL.GK : [...POOL[p.pos], ...FADD[focus]], before = overall(p), got = {}; for (let k = 0; k < 4; k++) { const s = r.pick(w); if (p.st[s] < 99) { p.st[s]++; got[s] = (got[s] || 0) + 1; } } return { p, got, from: before, to: overall(p) }; }
function growth(c, r, ratings) {
  const ups = [];
  for (const p of c.squad) {
    const i = c.order.indexOf(p.id), rt = i < 0 ? 5.1 : ratings ? ratings[i] ?? 6 : 5.6, o = overall(p); if (o >= p.pot) continue;
    p.xp += Math.max(4, (rt - 4.5) * 11) * (p.age < 20 ? 1.45 : p.age < 24 ? 1.15 : p.age < 29 ? 0.85 : 0.5) * (1 + 0.12 * (c.fac.tr - 1));
    const need = 22 + Math.max(0, o - 45) * 1.3; if (p.xp >= need) { p.xp -= need; ups.push(levelUp(r, p, c.focus)); }
  }
  return ups;
}

// ---- 1年の終わり ----
const nameOf = (c, id) => (id === 'me' ? c.short : teamById(id).short);
export function endSeason(c) {
  const r = new RNG(c.seed + c.season * 131), st = standings(c), rank = st.indexOf('me') + 1, from = c.div, prize = PRIZE[from][rank - 1], champ = from === 1 && rank === 1, wins = cupWins(c);
  // 目標と信頼
  const goals = [{ t: goalText(c)[0][0], ok: rank <= c.goal.rank, pay: c.goal.pay }]; if (c.goal.cup) goals.push({ t: goalText(c)[1][0], ok: wins >= c.goal.cup, pay: c.goal.cupPay });
  let sum = prize; goals.forEach((g, i) => { if (g.ok) sum += g.pay; c.trust = clamp(c.trust + (g.ok ? [14, 7][i] : [-14, -4][i]), 0, 100); }); if (champ) c.trust = 100; c.money += sum;
  // 個人賞
  const tops = scorers(c), top = tops[0], reg = c.squad.filter((p) => p.s.ap >= 3), avg = (p) => p.s.r / p.s.ap, mvp = reg.sort((a, b) => avg(b) + b.s.g * 0.12 - avg(a) - a.s.g * 0.12)[0];
  // 昇格と降格
  const order = {}; for (const d of [1, 2, 3, 4]) order[d] = d === from ? st : inDiv(c, d).map((id) => [id, mean(c.w.sq[id]) + r.gauss() * 3.5]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  const moves = []; for (const d of [2, 3, 4]) for (let i = 0; i < 2; i++) { const a = order[d][i], b = order[d - 1][order[d - 1].length - 1 - i]; moves.push([a, d, d - 1], [b, d - 1, d]); }
  let move = 0; for (const [id, , to] of moves) if (id === 'me') { move = to - from; c.div = to; } else c.w.div[id] = to;
  if (rank === 1) c.honor.push({ s: c.season, t: from === 1 ? '日本一' : `${DIV_NAME[from]} 優勝` });
  if (top?.t === 'me') c.honor.push({ s: c.season, t: `得点王 ${top.n}` });
  c.history.push({ s: c.season, div: from, rank, ...c.table.me, cup: c.nc ? wins : null }); if (c.history.length > 40) c.history.shift(); if (c.honor.length > 40) c.honor.shift();
  c.peak = Math.min(c.peak, c.div);
  // 年を取る: 衰え、引退、契約切れ
  const gone = [], old = [];
  for (const p of c.squad) { p.age++; p.con--; const lim = p.pos === 'GK' ? 34 : 31; if (p.age >= lim) { const n = p.age - lim + 1; const b = overall(p); p.st.spd = Math.max(20, p.st.spd - Math.min(5, 1 + n)); for (const k of STAT_KEYS) if (k !== 'spd') p.st[k] = Math.max(12, p.st[k] - (n > 2 ? 2 : 1)); p.pot = Math.min(p.pot, overall(p)); if (overall(p) < b) old.push(p.id); } }
  c.squad = c.squad.filter((p) => { const out = p.age >= (p.pos === 'GK' ? 39 : 36) || (p.age >= (p.pos === 'GK' ? 37 : 34) && r.chance(0.35)); if (out) gone.push({ name: p.name, age: p.age, pos: p.pos, ap: p.tot.ap, g: p.tot.g }); return !out; });
  const youth = Array.from({ length: c.fac.yt >= 3 ? 2 : 1 }, () => { const pos = r.pick(['GK', 'DF', 'DF', 'MF', 'MF', 'FW', 'FW']), age = r.int(16, 18), p = makePlayer(r, { pos, str: BASE[from] - 9 + c.fac.yt * 1.6 + r.gauss() * 2.5, num: r.int(20, 39) }); p.age = age; p.pot = Math.min(97, overall(p) + r.int(10, 18) + c.fac.yt * 2); return p; });
  c.rv = { season: c.season, rank, from, to: c.div, move, champ, prize, sum, goals, cup: c.nc ? wins : null, cupTop: c.nc ? c.nc.rounds.at(-1)[0] : null, top: tops.slice(0, 3), mvp: mvp ? { name: mvp.name, r: Math.round(avg(mvp) * 10) / 10, g: mvp.s.g, a: mvp.s.a } : null, gone, old, youth, keep: c.squad.filter((p) => p.con <= 0).map((p) => p.id), ends: c.squad.filter((p) => p.con <= 0).map((p) => p.id), join: youth.map((_, i) => i), best: order[1][0], up: moves.filter(([id, a, b]) => id !== 'me' && b < a && (b === c.div || a === from)).map((m) => m[0]) };
  for (const id of order[1].slice(0, 1)) if (id !== 'me') say(c, `1部は${nameOf(c, id)}が優勝`);
  c.season++; c.day = 0; ageWorld(c, r);
  return { rank, prize, from, to: c.div, move, champ };
}
export const renewCost = (p) => Math.max(20, r10(wage(p) * 0.6));
// まとめの画面を閉じて、次の年を始める
export function closeSeason(c) {
  const v = c.rv, r = new RNG(c.seed + c.season * 53);
  for (const id of v.ends) { const p = byId(c, id); if (!p) continue; if (v.keep.includes(id)) { c.money -= renewCost(p); p.con = 2; } else c.squad = c.squad.filter((q) => q !== p); }
  for (const i of v.join) if (c.squad.length < SQUAD_MAX) join(c, v.youth[i], 3);
  // 人数が足りないときは、下部組織から補う
  const need = (pos, n) => { while (c.squad.filter((p) => p.pos === pos).length < n) { const p = makePlayer(r, { pos, str: BASE[c.div] - 9, num: r.int(20, 39) }); p.age = r.int(17, 19); if (c.squad.length >= SQUAD_MAX) { const cnt = (q) => c.squad.filter((x) => x.pos === q.pos).length, out = c.squad.slice().sort((a, b) => cnt(b) - cnt(a) || overall(a) - overall(b))[0]; c.squad = c.squad.filter((q) => q !== out); } join(c, p, 2); } };
  need('GK', 1); need('DF', 2); need('MF', 2); need('FW', 2); while (c.squad.length < 9) need('MF', c.squad.filter((p) => p.pos === 'MF').length + 1);
  c.rv = null; for (const p of c.squad) p.fit = 100; autoPick(c); newSeason(c); return c;
}
function join(c, p, con) { const used = new Set(c.squad.map((q) => q.num)), q = { ...p, id: c.uid++, con, xp: 0, fit: 100 }; delete q.s; delete q.tot; q.num ||= 12; while (used.has(q.num)) q.num = (q.num % 98) + 1; mine(new RNG(c.seed + q.id), q); c.squad.push(q); return q; }

// ---- ほかのクラブの1年 ----
function rookie(c, r, id, old) { const t = teamById(id), p = makePlayer(r, { pos: old.pos, str: mean(c.w.sq[id]) - 1, region: t.region || 'jp', num: old.num }); p.age = r.int(18, 23); dress(r, p); p.id = 'w' + c.w.uid++; return p; }
const shift = (p, d) => { for (const k of STAT_KEYS) p.st[k] = clamp(Math.round(p.st[k] + d), 12, 99); };
function ageWorld(c, r) {
  for (const id in c.w.sq) {
    const l = c.w.sq[id], t = teamById(id), goal = mean(l) * 0.55 + (BASE[c.w.div[id]] + (t.str - BASE[t.div]) * 0.6) * 0.45;
    l.forEach((p, i) => { p.age++; if (p.age > 33 && r.chance(0.4 + (p.age - 34) * 0.2)) l[i] = rookie(c, r, id, p); else if (p.age < 25 && overall(p) < p.pot) { levelUp(r, p); if (p.age < 22) levelUp(r, p); } else if (p.age > 30) shift(p, -1); });
    const d = goal - mean(l); for (const p of l) { shift(p, d); p.pot = Math.max(p.pot, overall(p)); }
  }
}
function aiMarket(c, r) { // 力をつけた選手が、上の部のクラブに引き抜かれる
  for (let n = 0; n < 4; n++) {
    const d = r.int(2, 4), A = r.pick(inDiv(c, d)), B = r.pick(inDiv(c, d - 1)); if (!A || !B) continue;
    const a = c.w.sq[A].filter((p) => p.age < 29).sort((x, y) => overall(y) - overall(x))[0]; if (!a) continue; const i = c.w.sq[A].indexOf(a), j = c.w.sq[B].findIndex((q) => q.pos === a.pos && overall(q) <= overall(a) + 4); if (j < 0) continue;
    const b = c.w.sq[B][j]; [a.num, b.num] = [b.num, a.num]; c.w.sq[A][i] = b; c.w.sq[B][j] = a; if (d === c.div || d - 1 === c.div) say(c, `${a.name}が${nameOf(c, A)}から${nameOf(c, B)}へ移籍`);
  }
}

// ---- 移籍 ----
export const windowOpen = (c) => !c.rv && (c.day < 2 || c.day === 3 || c.day === 4);
export const windowText = (c) => (c.day < 2 ? `移籍期間中。あと${2 - c.day}節で閉じる` : c.day === 3 || c.day === 4 ? `移籍期間中。あと${5 - c.day}節で閉じる` : c.day === 2 ? '移籍期間外。次は第3節のあと' : '移籍期間外。次は来年の開幕前');
export function market(c, { pos, div } = {}) { const l = []; for (const id in c.w.sq) if (!div || c.w.div[id] === div) for (const p of c.w.sq[id]) if (!pos || p.pos === pos) l.push({ p, club: id }); return l.sort((a, b) => overall(b.p) - overall(a.p) || a.p.age - b.p.age); }
export const fame = (c) => c.honor.length;
export const willing = (c, p, club) => overall(p) <= strength(c) + 9 + Math.min(5, fame(c)) + Math.max(0, c.w.div[club] - c.div) * 2;
export function askFor(c, p, club) { const u = (hashStr(`ask${c.seed}-${c.season}-${p.id}`) % 1000) / 1000, best = c.w.sq[club].every((q) => overall(q) <= overall(p)); return r10(price(p) * (1.02 + u * 0.4) * (best ? 1.2 : 1) * (p.age > 30 ? 0.85 : 1)); }
// 返事: ok=成立 / ask=この額なら / no=話にならない / will=本人が来ない
export function offer(c, id, fee) {
  let club = null, i = -1; for (const t in c.w.sq) { i = c.w.sq[t].findIndex((p) => p.id === id); if (i >= 0) { club = t; break; } } if (!club) return { k: 'no' };
  const p = c.w.sq[club][i]; if (!windowOpen(c) || c.squad.length >= SQUAD_MAX || fee > c.money || c.nego[id] === 'x') return { k: 'no' };
  if (!willing(c, p, club)) { c.nego[id] = 'x'; return { k: 'will' }; }
  const ask = askFor(c, p, club); if (fee < ask) { if (fee >= ask * 0.8) { c.nego[id] = ask; return { k: 'ask', ask }; } c.nego[id] = 'x'; return { k: 'no' }; }
  c.money -= fee; const r = new RNG(hashStr('rk' + id + c.season)); c.w.sq[club][i] = rookie(c, r, club, p); const q = join(c, p, 3); say(c, `${p.name}を${nameOf(c, club)}から獲得（${fee.toLocaleString('ja-JP')}万円）`, 1); return { k: 'ok', p: q };
}
// 自分の選手への買い取りの申し出
function makeBid(c, r) {
  if (!windowOpen(c) || c.squad.length < 10 || !r.chance(0.45)) return;
  const l = c.squad.filter((p) => p.pos !== 'GK' && p.con > 0), p = r.pick(l), clubs = Object.keys(c.w.div).filter((id) => Math.abs(teamStr(c, id) - overall(p)) < 9); if (!p || !clubs.length) return;
  c.bid = { id: p.id, club: r.pick(clubs), fee: r10(price(p) * r.range(0.85, 1.5)) };
}
const canLeave = (c, p) => c.squad.length > 8 && (p.pos !== 'GK' || c.squad.filter((q) => q.pos === 'GK').length > 1);
export function answerBid(c, yes) { const b = c.bid; c.bid = null; if (!yes || !b) return null; const p = byId(c, b.id); if (!p || !canLeave(c, p)) return null; c.money += b.fee; say(c, `${p.name}が${nameOf(c, b.club)}へ移籍（${b.fee.toLocaleString('ja-JP')}万円）`, 1); drop(c, p); const s = c.w.sq[b.club], i = s.findIndex((q) => q.pos === p.pos); if (i >= 0) s[i] = { name: p.name, num: s[i].num, pos: p.pos, st: { ...p.st }, look: p.look, age: p.age, pot: p.pot, id: 'w' + c.w.uid++ }; return p; }
function drop(c, p) { c.squad = c.squad.filter((q) => q !== p); if (c.order.includes(p.id)) autoPick(c); }
function scouting(c) {
  const r = new RNG(hashStr(`sc${c.seed}-${c.season}-${c.day}`)), base = { 4: 50, 3: 60, 2: 70, 1: 82 }[c.div];
  c.scout = [0, 1, 2].map((i) => { const pos = r.pick(['GK', 'DF', 'DF', 'MF', 'MF', 'FW', 'FW']), foreign = r.chance(0.22), region = foreign ? r.pick(['br', 'es', 'fr', 'de', 'it', 'nl', 'hr', 'kr']) : 'jp'; const p = makePlayer(r, { pos, str: clamp(base + r.gauss() * 4 + (i === 2 ? 5 : 0), 40, 95), region, num: r.int(12, 40) }); return dress(r, { ...p, age: r.int(17, 31), xp: 0 }); });
}
export function sign(c, i) { const p = c.scout[i]; if (!p || c.squad.length >= SQUAD_MAX) return null; c.scout[i] = null; return join(c, p, 3); }
export function release(c, id) { const p = byId(c, id); if (!p || c.order.includes(id) || !canLeave(c, p)) return false; c.squad = c.squad.filter((q) => q !== p); return true; }
export const canRelease = (c, p) => !c.order.includes(p.id) && canLeave(c, p);

// ---- 特訓・契約・施設 ----
export const trainCost = (p, k) => { const v = p.st[k]; return v >= 99 ? 0 : r10((40 + Math.pow(Math.max(0, v - 35), 1.72) * 0.9) * (p.pot != null && overall(p) >= p.pot ? 2 : 1)); };
export function train(p, k) { p.st[k] = Math.min(99, p.st[k] + 2); }
export const TRAIN_KEYS = { GK: ['gk', 'pas', 'spd'], DF: ['def', 'spd', 'pas', 'dri'], MF: ['pas', 'dri', 'spd', 'sht', 'def'], FW: ['sht', 'spd', 'dri', 'pas'] };
export function extend(c, p) { const v = renewCost(p); if (c.money < v || p.con >= 3) return false; c.money -= v; p.con = Math.min(3, p.con + 2); return true; }
export function build(c, k) { const lv = c.fac[k], v = FAC[k].cost[lv]; if (lv >= 5 || c.money < v) return false; c.money -= v; c.fac[k]++; say(c, `${FAC[k].name}をレベル${c.fac[k]}に広げた`); return true; }
export { STAT_KEYS };
