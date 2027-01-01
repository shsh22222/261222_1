// 海外の選手: スカウトの派遣、世界の名手、本命を口説く
import { RNG, clamp, hashStr } from '../core/math.js';
import { BIAS, STAT_KEYS, makePlayer, overall } from '../data/teams.js';
import { starTilt } from '../data/shape.js';
import { MAX } from '../data/limit.js';
import { AREAS, STARS, starById } from '../data/stars.js';
import { arcOf, quirk } from '../data/arc.js';
import { ROLES, detail } from '../data/roles.js';
import { TRAITS } from '../data/traits.js';
import { shape, shine, wayWoo } from './way.js';
import { sprout } from './young.js';
import { DIV_NAME, FAC, FAN, GATE, SQUAD_MAX, fanRank, join, price, say, strength } from './career.js';

const r10 = (v) => Math.round(v / 10) * 10;
// 名手がクラブに望むこと。かなえると早く心が動き、かなえるまでは8割で止まる
const WISH = {
  div: { t: (n) => (n > 1 ? `${DIV_NAME[n]}以上のクラブで戦いたい` : '1部で戦いたい'), ok: (c, n) => c.div <= n },
  trust: { t: (n) => `フロントの信頼が${n}以上のクラブがいい`, ok: (c, n) => Math.round(c.trust) >= n },
  ...Object.fromEntries(['st', 'tr', 'yt', 'md', 'an', 'sc', 'sh'].map((k) => [k, { t: (n) => `${FAC[k].name}がレベル${n}以上のクラブがいい`, ok: (c, n) => c.fac[k] >= n }])),
  fan: { t: (n) => `ファンが${FAN[n - 1][0].toLocaleString('ja-JP')}人以上のクラブがいい`, ok: (c, n) => fanRank(c) >= n },
  cup: { t: () => '全国杯を勝ち取ったクラブがいい', ok: (c) => c.honor.some((h) => h.t === '全国杯 優勝') },
  top: { t: (n) => (n > 1 ? `世界一に${n}度なったクラブがいい` : '世界一になったクラブがいい'), ok: (c, n) => c.honor.filter((h) => h.t === '世界一').length >= n }, sky: { t: () => '天空リーグで優勝したクラブがいい', ok: (c) => c.honor.some((h) => h.t === '天空リーグ 優勝') },
};
export const wishText = (s) => WISH[s.wish[0]].t(s.wish[1]);
export const wishOk = (c, s) => WISH[s.wish[0]].ok(c, s.wish[1]);

const st = (c, id) => (c.wd.st[id] ||= { h: 0 });
export const stateOf = (c, id) => c.wd.st[id] || { h: 0 };
// いまどこにいるか: me / クラブのid / gone（引退） / null（海外）
export function whereIs(c, id) {
  if (c.squad.some((p) => p.star === id)) return 'me'; if (stateOf(c, id).gone) return 'gone';
  for (const t in c.w.sq) if (c.w.sq[t].some((p) => p.star === id)) return t; return null;
}
export const album = (c) => STARS.filter((s) => stateOf(c, s.id).had).length;
export const found = (c) => STARS.filter((s) => stateOf(c, s.id).f).length;
// 異能の図鑑: 迎えたことのある異能の番号を1本の文字列で持つ
export const arcs = (c) => (c.wd?.arc || '').split(' ').filter(Boolean).length;
export const hadArc = (c, id) => (c.wd?.arc || '').split(' ').includes(id);
export const meetArc = (c, p) => { if (p.arc && c.wd && !hadArc(c, p.arc)) c.wd.arc = `${c.wd.arc || ''} ${p.arc}`.trim(); };

const cache = new Map();
// 名手の選手データ。総合がちょうど ov になるようにそろえる
export function starPlayer(s) {
  if (!cache.has(s.id)) {
    const r = new RNG(hashStr('star-' + s.id)), p = makePlayer(r, { pos: s.pos, str: s.ov, name: s.name, num: { GK: 1, DF: 4, MF: 8, FW: 9 }[s.pos] }), v = starTilt(s.id);
    if (v) ['spd', 'sht', 'pas', 'dri', 'def'].forEach((k, i) => { p.st[k] = clamp(s.ov + BIAS[s.pos][i] + v[i], 12, MAX); }); // 名手1人ごとの形
    for (let i = 0; i < 40 && overall(p) !== s.ov; i++) { const d = Math.sign(s.ov - overall(p)); for (const k of STAT_KEYS) if (k !== 'gk' || s.pos === 'GK') p.st[k] = clamp(p.st[k] + d, 12, MAX); }
    cache.set(s.id, { ...p, age: s.age, pot: s.pot, gt: s.gt, c: s.c, star: s.id, look: s.look, ro: s.ro, ft: s.ft, wf: s.wf, ps: s.ps });
  }
  const p = cache.get(s.id); return { ...p, st: { ...p.st }, tr: s.tr.slice(), r2: s.r2.slice() };
}
export const starFee = (s) => r10(price(starPlayer(s)) * 0.85);
// 戦力の差が大きすぎると、まだ相手にしてもらえない
export const reach = (c) => strength(c) + 18 + Math.min(6, c.honor.length);
export const canAim = (c, s) => stateOf(c, s.id).f && !stateOf(c, s.id).had && !whereIs(c, s.id) && s.ov <= reach(c);
export function setAim(c, id) { const s = starById(id); if (!s || !canAim(c, s)) return false; c.wd.aim = id; return true; }
export const dineCost = (s) => Math.max(30, r10(starFee(s) * 0.05));
export const capOf = (c, s) => (wishOk(c, s) || shape(c, 'sc', 'a') ? 100 : 80);
function warm(c, s, v) { const q = st(c, s.id), from = q.h; q.h = clamp(q.h + v * wayWoo(c) * (wishOk(c, s) ? 1.6 : 1) * clamp(1.15 - Math.max(0, s.ov - strength(c)) * 0.04, 0.5, 1.1), 0, Math.max(from, capOf(c, s))); q.h = Math.round(q.h); return { id: s.id, from, to: q.h }; }
// 食事に招く。1節に1回
export function dine(c) { const s = starById(c.wd.aim), v = s && dineCost(s); if (!s || c.wd.dined || c.money < v) return null; c.money -= v; c.wd.dined = 1; return warm(c, s, 14); }
export const ready = (c) => { const s = starById(c.wd.aim); return !!s && stateOf(c, s.id).h >= 100; };
export function signStar(c) {
  const s = starById(c.wd.aim); if (!s || !ready(c) || c.squad.length >= SQUAD_MAX || c.money < starFee(s) || whereIs(c, s.id)) return null;
  c.money -= starFee(s); const q = st(c, s.id); q.had = 1; q.h = 0; c.wd.aim = null; say(c, `「${s.nick}」${s.name}が入団した`, 1); return join(c, shine(c, starPlayer(s)), 3);
}

// ---- スカウトの派遣 ----
export const tripLen = (c) => (c.fac.sc >= 4 ? 1 : 2); // 帰ってくるまでの節
export const tripCost = (c, g) => r10(GATE[c.div] * (g === 'jp' ? 0.3 : 0.45) * (1 - 0.08 * (c.fac.sc - 1))); // 国内なら安い
// 探す位置を頼める（ask: 細かい位置。なければおまかせ）
export function sendTrip(c, g, ask = '') { const v = tripCost(c, g); if (!AREAS[g] || c.wd.trip || c.money < v) return false; c.money -= v; c.wd.trip = { g, left: tripLen(c), ...(ROLES[ask] ? { ask } : {}) }; return true; }
function report(c, g, ask) {
  const r = new RNG(hashStr(`trip${c.seed}-${c.season}-${c.day}-${g}`)), a = AREAS[g], s0 = strength(c), list = [];
  const un = STARS.filter((s) => s.g === g && !stateOf(c, s.id).f).map((s) => [s, Math.abs(s.ov - s0 - 7) + r.next() * 10 - (ask && s.ro === ask ? 12 : 0)]).sort((x, y) => x[1] - y[1]).map((x) => x[0]);
  for (let i = 0; i < 3; i++) {
    if (un.length && (i === 0 ? c.wd.n < 1 || r.chance(0.92) : i === 1 && r.chance(0.35 + 0.07 * (c.fac.sc - 1)))) { const s = un.shift(); st(c, s.id).f = 1; list.push({ star: s.id }); continue; }
    const [region, country] = r.pick(a.r), pos = ask ? r.pick(ROLES[ask].pos) : r.pick(['GK', 'DF', 'DF', 'MF', 'MF', 'FW', 'FW', 'FW']), p = quirk(detail(makePlayer(r, { pos, str: clamp(s0 + c.fac.sc + r.gauss() * 4, 38, 86), region, num: r.int(12, 40) }), ask), 45);
    p.age = r.int(16, 21); p.gt = r.pick(['std', 'std', 'std', 'early', 'late', 'gen']); sprout(r, p, overall(p) + r.int(10, 24) + (c.fac.sc > 5 ? 4 : 0) + (shape(c, 'sc', 'b') ? 5 : 0)); p.c = country;
    const can = a.tr.filter((t) => TRAITS[t].pos.includes(pos)), t = can.length ? r.pick(can) : 'hand'; p.tr = [...new Set([...(arcOf(p)?.tr || []), t])].slice(0, arcOf(p) && r.chance(0.6) ? 1 : 2); list.push({ p: detail(p) });
  }
  c.wd.n++; c.wd.rep = { g, open: 0, list: r.shuffle(list) }; say(c, `${a.name}からスカウトが帰ってきた`, 1);
}
export const foundFee = (c, p) => r10(price(p) * (shape(c, 'sc', 'b') ? 0.8 : 1));
export function signFound(c, i) { const x = c.wd.rep?.list[i]; if (!x?.p || c.squad.length >= SQUAD_MAX || c.money < foundFee(c, x.p)) return null; c.money -= foundFee(c, x.p); c.wd.rep.list[i] = { done: x.p.name }; say(c, `${x.p.c}から${x.p.name}が加入`); return join(c, x.p, 3); }

// 試合のあとに進める。口説きの進みと、スカウトの帰国を返す
export function tickWorld(c, { win, draw, cup }) {
  const o = { aim: null, rep: null }, s = starById(c.wd.aim); c.wd.dined = 0;
  if (s) { if (whereIs(c, s.id)) c.wd.aim = null; else o.aim = warm(c, s, win ? 10 : draw ? 4 : 1); }
  if (!cup && c.wd.trip && --c.wd.trip.left <= 0) { const { g, ask } = c.wd.trip; c.wd.trip = null; report(c, g, ask); o.rep = g; }
  return o;
}
// 最初から、手の届きそうな名手のうわさを3人ぶん知っている。1人は、いますぐ来てくれそうな人にする
export function newWorld(c) {
  c.wd = { trip: null, rep: null, st: {}, aim: null, dined: 0, n: 0 }; const s0 = strength(c), r = new RNG(hashStr(`wd${c.seed}`)), used = new Set(), know = (s) => { if (!s) return; used.add(s.g); Object.assign(st(c, s.id), { f: 1, h: 45 }); };
  know(r.pick(STARS.filter((s) => s.ov >= s0 && s.ov <= s0 + 17 && wishOk(c, s)).slice(0, 4)));
  for (const [s] of STARS.map((s) => [s, Math.abs(s.ov - s0 - 11) + r.next() * 5]).sort((a, b) => a[1] - b[1])) if (used.size < 3 && !used.has(s.g)) know(s);
}
// 天空リーグに招かれると、そこで戦う伝説の名手の顔と名前が分かる
export const meetLegends = (c) => { let n = 0; for (const s of STARS) if (s.g === 'le' && !stateOf(c, s.id).f) { st(c, s.id).f = 1; n++; } return n; };
// 開幕前、1部のクラブが海外から名手を連れてくることがある。3年で海外へ戻る
export function rivalStar(c, r) {
  let n = 0; for (const id in c.w.sq) for (const p of c.w.sq[id]) if (p.star) n++; if (c.season < 2 || n >= 3 || !r.chance(0.65)) return;
  const l = STARS.filter((s) => s.ov0 >= 76 && s.g !== 'le' && s.id !== c.wd.aim && !whereIs(c, s.id)), clubs = Object.keys(c.w.div).filter((id) => c.w.div[id] === 1 && !c.w.sq[id].some((p) => p.star)); if (!l.length || !clubs.length) return;
  const s = r.pick(l), id = r.pick(clubs), sq = c.w.sq[id], i = sq.map((p, k) => [p, k]).filter(([p]) => p.pos === s.pos).sort((a, b) => (b[0].ro === s.ro) - (a[0].ro === s.ro) || overall(a[0]) - overall(b[0]))[0]?.[1]; if (i == null) return;
  sq[i] = { ...starPlayer(s), num: sq[i].num, id: 'w' + c.w.uid++ }; st(c, s.id).f = 1; return { s, id };
}
