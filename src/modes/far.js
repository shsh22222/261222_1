// 海外リーグと世界一決定戦: 日本一になると招待状が届く。黒潮、太陽、王冠の3リーグを渡り、世界一をめざす。世界一になると、その上の天空リーグが開く
import { move } from '../data/stat.js';
import { RNG, clamp, hashStr } from '../core/math.js';
import { fitAge } from './young.js';
import { FAR_CLUBS, FORMATIONS, STAT_KEYS, makePlayer, overall, teamById } from '../data/teams.js';
import { AREAS, STARS } from '../data/stars.js';
import { quirk } from '../data/arc.js';
import { detail } from '../data/roles.js';
import { starPlayer, stateOf, whereIs } from './world.js';
import { DIV_NAME, dress, say, simScore, standings, teamStr } from './career.js';

// 部の番号は国内からの続き: 1=1部 0=黒潮 -1=太陽 -2=王冠 -3=天空
// up=何位までに入ると次のリーグへ招かれるか / fin=何位までが世界一決定戦に出られるか / g=名手の出身の地域
export const LEAGUES = {
  0: { area: 'アジア・太平洋', up: 2, fin: 1, g: ['ap'], note: '海を渡って最初の舞台。粘りと運動量で来る' },
  '-1': { area: '南米・アフリカ', up: 2, fin: 3, g: ['sa', 'af'], note: '足わざと身体能力。名手が何人も待っている' },
  '-2': { area: '欧州', up: 0, fin: 4, g: ['eu'], note: '世界でいちばん強いクラブが集まる' },
  '-3': { area: '伝説', up: 0, fin: 0, g: ['le'], note: '世界一のクラブだけが招かれる、伝説のクラブの集まり。降格はない' },
};
export const FAR = [0, -1, -2, -3];
export const isFar = (d) => d <= 0;
// 同じ「相手の強さ」でも、舞台が上がるほど一段上へ寄る割合。決定戦は1回戦から決勝へ向けて上がる
const EDGE = { 0: 0.1, '-1': 0.2, '-2': 0.3, '-3': 0.45 }, EDGE_FIN = [0.3, 0.4, 0.5];
export const edgeOf = (c, f) => (f?.cup && c.nc.k === 'w' ? EDGE_FIN[f.rd] : EDGE[c.div] || 0);
const LAST = 8; // 最下位だけが、下のリーグへ移る
export const farIds = (d) => FAR_CLUBS.filter((t) => t.div === d).map((t) => t.id);
// いま戦っている7クラブ。ほかの3クラブは、その年は休んでいて、毎年2クラブが入れ替わる
export const farNow = (c, d) => { const o = c.far?.out?.[d] || farIds(d).slice(7); return farIds(d).filter((id) => !o.includes(id)); };
export function shuffleFar(c, r, from, st) {
  let mine = []; for (const d of FAR) {
    const o = c.far.out[d]; if (!o?.length) continue;
    const l = d === from ? st.filter((id) => id !== 'me') : farNow(c, d).map((id) => [id, teamStr(c, id) + r.gauss() * 4]).sort((a, b) => b[1] - a[1]).map((x) => x[0]), down = l.slice(-2), up = r.shuffle(o.slice()).slice(0, 2); c.far.out[d] = [...o.filter((id) => !up.includes(id)), ...down]; if (d === from) mine = up;
  } return mine;
}
export const isFarClub = (id) => !!teamById(id)?.far;
const step = (d) => 1 - d; // 招待状の段階: 1=黒潮 2=太陽 3=王冠 4=天空
const mean = (l) => l.reduce((a, p) => a + overall(p), 0) / l.length;

// ---- 名手の在籍先 ----
// まだ日本に来ていない名手は、出身の地域のリーグでプレーしている。1クラブに2人まで
const HOMES = {};
for (const d of FAR) {
  const used = {}; // 初めの40人は、もとからある7クラブの中で決める（前のセーブで、いる場所が変わらないように）
  for (const s of STARS.filter((x) => LEAGUES[d].g.includes(x.g) && x.ov0 >= (d ? 80 : 76))) {
    const ids = STARS.indexOf(s) < 40 ? farIds(d).slice(0, 7) : farIds(d), slot = (id, k) => ['GK', ...FORMATIONS[teamById(id).form].slice(0, 6).map((f) => f[k])], n = hashStr('home-' + s.id) % ids.length, order = ids.map((_, i) => ids[(i + n) % ids.length]);
    const seek = (k, want) => { for (const id of order) { const u = (used[id] ||= []); if (u.length >= 2) continue; const i = slot(id, k).findIndex((x, j) => x === want && !u.includes(j)); if (i >= 0) { u.push(i); return { id, i }; } } return null; };
    HOMES[s.id] = seek(3, s.ro) || seek(0, s.pos);
  }
}
// 名手が海外のどのクラブにいるか。日本のクラブにいる間や引退したあとは null
export const farHome = (c, id) => (HOMES[id] && !whereIs(c, id) ? HOMES[id].id : null);

// ---- 海外クラブの選手 ----
// 保存を大きくしないよう、年と種から毎回同じ顔ぶれを作る。1人の選手は9年ほど在籍し、年を重ねて入れ替わる
const SPAN = 9, CURVE = [-4, -2.5, -1, 0, 1, 1.5, 1.5, 1, 0], cache = new Map();
const LAND = Object.entries(AREAS).filter(([k]) => k !== 'jp').flatMap(([, a]) => a.r);
function member(c, t, i) {
  const [pos, , , role] = i ? FORMATIONS[t.form][i - 1] : ['GK', 0, 0, 'GK'], k = c.season + (hashStr(`far${c.seed}-${t.id}-${i}`) % SPAN), gen = Math.floor(k / SPAN), yr = k % SPAN, key = `${t.id}.${i}.${gen}`, n = (c.far.ban || []).filter((x) => x === key).length;
  const r = new RNG(hashStr(`far${c.seed}-${key}-${n}`)), [region, land] = r.chance(0.62) ? [t.region, t.country] : r.pick(LAND), p = detail(makePlayer(r, { pos, str: t.str + CURVE[yr], region, num: [[1], [2, 3, 4], [6, 8, 7], [10, 9, 11]][['GK', 'DF', 'MF', 'FW'].indexOf(pos)][i % 3] || 1 }), role);
  quirk(p); p.age = r.int(19, 22); fitAge(p, t.str + CURVE[0]); p.age += yr; p.c = land; return Object.assign(dress(r, p), { id: `f.${key}.${n}` });
}
const shift = (p, d) => move(p, d);
export function farSquad(c, id) {
  const t = teamById(id), here = STARS.filter((s) => HOMES[s.id]?.id === id && !whereIs(c, s.id)), key = [c.seed, c.season, c.heat, id, (c.far.ban || []).filter((x) => x.startsWith(id + '.')).length, ...here.map((s) => s.id)].join();
  if (cache.has(key)) return cache.get(key);
  const l = [t.form].concat(FORMATIONS[t.form]).map((_, i) => member(c, t, i)), used = new Set();
  for (const p of l) { while (used.has(p.num)) p.num = (p.num % 30) + 1; used.add(p.num); }
  for (const s of here) { const i = HOMES[s.id].i; l[i] = { ...starPlayer(s), num: l[i].num, id: `f.star.${s.id}` }; }
  // 年ごとに少し上下し、自分のクラブが勝ちつづけるほど、相手も強くなる。重圧が5から上では、相手も95の先へ行く
  const goal = Math.min(95 + Math.max(0, (c.heat || 0) - 4) * 0.75, t.str + ((hashStr(`yr${c.seed}-${c.season}-${id}`) % 100) / 100 - 0.5) * 3 + (c.heat || 0) * 0.35);
  for (let n = 0; n < 4; n++) { const d = goal - mean(l); if (Math.abs(d) < 0.3) break; for (const p of l) if (!p.star) { shift(p, d); p.pot = Math.max(p.pot, overall(p)); } }
  if (cache.size > 200) cache.clear(); cache.set(key, l); return l;
}
export const farStr = (c, id) => Math.round(mean(farSquad(c, id)));
// 海外クラブから引き抜いた選手の枠には、次の選手が入る
export function takeFar(c, p) { (c.far.ban ||= []).push(p.id.slice(2, p.id.lastIndexOf('.'))); if (c.far.ban.length > 60) c.far.ban.shift(); }

// ---- 舞台を選ぶ ----
// 次の年に戦える舞台。1部にいて招待状を持っていれば、開いている海外リーグも選べる
export const stages = (c, div = c.div) => (div > 1 || !c.far.open ? [] : [1, ...FAR.filter((d) => step(d) <= c.far.open)]);
// 1年の終わり: 招待状の動きと、来年の舞台の初めの案を決める
export function moveOn(c, from, rank, world) {
  const f = c.far, was = f.open; let next = c.div, news = null;
  if ((world || f.n) && was === 3 && from === -2 && rank < LAST) { f.open = 4; next = -3; news = 'sky'; }
  else if (isFar(from)) {
    if (rank <= LEAGUES[from].up && step(from) + 1 > was) { f.open = step(from) + 1; next = from - 1; news = 'up'; }
    else if (rank >= LAST && LEAGUES[from].fin) { if (was < 4) f.open = step(from) - 1; next = from + 1; news = 'down'; }
  } else if (from === 1 && rank === 1 && !was) { f.open = 1; next = 0; news = 'open'; }
  return { next, news, list: stages(c) };
}
export const stageName = (d) => DIV_NAME[d];
// リーグ全体の強さの目安
export const leagueStr = (c, d) => { const l = isFar(d) ? farNow(c, d) : Object.keys(c.w.div).filter((id) => c.w.div[id] === d); return Math.round(l.reduce((a, id) => a + teamStr(c, id), 0) / l.length); };

// ---- 世界一決定戦 ----
// 3リーグの上位8クラブ（黒潮1、太陽3、王冠4）。自分のリーグは実際の順位、ほかは戦力とその年の運で決める
function field(c, r) {
  return FAR.filter((d) => LEAGUES[d].fin).flatMap((d) => { const n = LEAGUES[d].fin; return (d === c.div ? standings(c) : farNow(c, d).map((id) => [id, teamStr(c, id) + r.gauss() * 2]).sort((a, b) => b[1] - a[1]).map((x) => x[0])).slice(0, n).map((id) => [id, d]); });
}
// 1回戦は、王冠リーグとほかのリーグが当たるように組む
function draw(c, r) {
  const f = field(c, r); let l = f; for (let k = 0; k < 40; k++) { l = r.shuffle(f.slice()); if ([0, 2, 4, 6].every((i) => l[i][1] !== l[i + 1][1])) break; }
  return l.map((x) => x[0]);
}
export const inFinals = (c) => isFar(c.div) && standings(c).indexOf('me') < LEAGUES[c.div].fin;
export function newFinals(c) { return { k: 'w', round: 0, rounds: [draw(c, new RNG(hashStr(`wf${c.seed}-${c.season}`)))], scores: [], out: false, champ: false }; }
// 自分が出ない年の世界一
export function otherChamp(c) {
  const r = new RNG(hashStr(`wf${c.seed}-${c.season}`)); let l = draw(c, r).filter((id) => id !== 'me');
  while (l.length > 1) { const n = []; for (let i = 0; i < l.length; i += 2) { if (l[i + 1] == null) { n.push(l[i]); continue; } const [x, y] = simScore(r, teamStr(c, l[i]), teamStr(c, l[i + 1])); n.push(x > y || (x === y && r.chance(0.5)) ? l[i] : l[i + 1]); } l = n; } return l[0];
}
// 対戦した相手の名手を覚える
export function meet(c, id) { for (const p of farSquad(c, id)) if (p.star && !stateOf(c, p.star).f) { (c.wd.st[p.star] ||= { h: 0 }).f = 1; say(c, `${teamById(id).short}の${p.name}と戦った。名鑑に載った`, 1); } }
