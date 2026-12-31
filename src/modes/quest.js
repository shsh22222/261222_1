// やり込み: 年ごとの縛りと「重さ」の記録、縛りから生まれる夢、クラブの記録への挑戦
// 縛りは開幕前に自分で選ぶ。外れても、その縛りの重さが消えるだけで、何も失わない
// career.js から読まれるので、このファイルからは career.js を読まない
import { FORMATIONS, STYLES } from '../data/teams.js';
import { hashStr } from '../core/math.js';

const byId = (c, id) => c.squad.find((p) => p.id === id), count = (l, f) => l.filter((p) => p && f(p)).length;
const young = (p) => p.age <= 22, fresh = (c, p) => !p.home && c.season - (p.got ?? 0) <= 1;
// w=重さ / hand=全試合を自分の手で / bad(c, m)=この試合で外れたか（m がないときは、いまの先発で外れるか） / like=おまかせで優先する度合い / on=選べる条件
export const YOKE = {
  young: { name: '若い力', t: '22歳以下を5人、先発に入れる', w: 3, bad: (c, l) => count(l, young) < 5, like: (c, p) => +young(p) },
  home: { name: '生え抜き', t: '下部組織の出身を5人、先発に入れる', w: 2, bad: (c, l) => count(l, (p) => p.home) < 5, like: (c, p) => p.home || 0, on: (c) => count(c.squad, (p) => p.home) >= 5, no: '下部組織の出身が5人いると選べる' },
  new: { name: '新しい顔ぶれ', t: 'この2年に迎えた選手を4人、先発に入れる', w: 2, bad: (c, l) => count(l, (p) => fresh(c, p)) < 4, like: (c, p) => +fresh(c, p), on: (c) => c.season > 2 && count(c.squad, (p) => fresh(c, p)) >= 4, no: 'この2年に迎えた選手が4人いると選べる' },
  nostar: { name: '名手なし', t: '世界の名手を先発に入れない', w: 2, bad: (c, l) => count(l, (p) => p.star) > 0, like: (c, p) => (p.star ? -7 : 0), on: (c) => count(c.squad, (p) => p.star) >= 3, no: '名手が3人いると選べる' },
  same: { name: '不動の八人', t: '1年を、同じ8人だけで戦う', w: 1, x: 'many', bad: (c, l) => !!c.q.y.seven && c.q.y.seven !== seven(l), like: (c, p) => +(c.q.y.seven || '').split('-').includes(String(p.id)) },
  many: { name: '総力戦', t: 'リーグの先発は、1人4試合まで', w: 3, x: 'same', bad: (c, l) => count(l, (p) => (c.q.y.ap[p.id] || 0) >= 4) > 0, like: (c, p) => ((c.q.y.ap[p.id] || 0) >= 4 ? -9 : -0.12 * (c.q.y.ap[p.id] || 0)), on: (c) => c.squad.length >= 13, no: '登録が13人いると選べる' },
  form: { name: (c) => `陣形 ${c.q.f}`, t: '年ごとに決まる陣形で、1年を戦う', w: 1, bad: (c) => c.form !== c.q.f },
  style: { name: (c) => `持ち味「${STYLES[c.q.s].name}」`, t: '年ごとに決まる持ち味で、1年を戦う', w: 1, bad: (c) => (c.style || 'all') !== c.q.s },
  nobuy: { name: '補強なし', t: '選んでから1年、新しい選手を迎えない', w: 1, bad: (c) => c.uid > c.q.y.u },
  nolose: { name: '無敗', t: 'リーグと世界一決定戦で、1度も負けない', w: 4, bad: (c, l, m) => !!m && !m.win && m.my <= m.op && !(m.my === m.op && !m.cup) },
  nozone: { name: '一蹴を封じる', t: '自分の「一蹴」のゲージがたまらない', w: 4, hand: 1 },
  one: { name: '1点を追う', t: 'どの試合も、0−1から始まる', w: 4, hand: 1 },
  six: { name: '7人で戦う', t: '先発でいちばん力の低い1人が、試合に出ない', w: 4, hand: 1 },
};
export const YOKES = Object.keys(YOKE);
export const yokeName = (c, k) => (typeof YOKE[k].name === 'function' ? YOKE[k].name(c) : YOKE[k].name);
const LVW = [0, 0, 2, 4, 6, 8, 11]; // 相手の強さの重さ。4試合以上を自分の手で戦った年の、いちばん低い強さで決まる
const seven = (l) => l.map((p) => p?.id).sort((a, b) => a - b).join('-'), first = (c) => c.order.map((id) => byId(c, id));
const year = (c) => ({ u: c.uid, ap: {}, seven: '', bad: {}, f: '', s: '', n: 0 }); // bad: 外れた縛りと、その節

export function fillQ(c) { const q = (c.q ??= {}); q.on ??= []; q.best ??= {}; q.ways ??= {}; q.ft ??= {}; q.rec ??= { cur: 0 }; if (!q.y) { q.y = year(c); if (c.day || c.results?.length) for (const k of YOKES) q.y.bad[k] = 0; } if (!q.f) turn(c); } // 途中の年から始めたセーブは、次の年から
// その年の陣形と持ち味。使い慣れたものは外して、毎年ちがうものにする
function turn(c) {
  const top = (o, cur) => Object.keys(o).sort((a, b) => o[b] - o[a])[0] || cur, h = (k) => hashStr(`q${c.seed}-${c.season}-${k}`);
  const F = Object.keys(FORMATIONS).filter((f) => f !== top(c.mas?.f || {}, c.form) && f !== c.q.f), S = Object.keys(STYLES).filter((s) => s !== 'all' && s !== top(c.mas?.s || {}, c.style || 'all') && s !== c.q.s);
  c.q.f = F[h('f') % F.length]; c.q.s = S[h('s') % S.length];
}
export function openQ(c, again) { fillQ(c); c.q.y = year(c); if (!again) { turn(c); c.q.on = law(c); suit(c); } }
const law = (c) => (c.q.law && yokeOk(c, c.q.law) ? [c.q.law] : []), suit = (c) => { if (c.q.on.includes('form')) c.form = c.q.f; if (c.q.on.includes('style')) c.style = c.q.s; };
export const canYoke = (c) => !c.rv && c.season > 1 && c.day === 0 && !c.results.length;
export const yokeOk = (c, k) => !YOKE[k].on || YOKE[k].on(c);
export function setYoke(c, l) { if (!canYoke(c)) return false; l = [...law(c), ...l]; if (l.includes('nobuy') && c.q.law !== 'nobuy') c.q.y.u = c.uid; c.q.on = YOKES.filter((k) => l.includes(k) && yokeOk(c, k) && !l.some((x) => YOKE[k].x === x && YOKES.indexOf(x) < YOKES.indexOf(k))); c.q.last = c.q.on.slice(); suit(c); return true; }
export const kept = (c) => c.q.on.filter((k) => !(k in c.q.y.bad));
export const yokeW = (l) => l.reduce((a, k) => a + YOKE[k].w, 0);
export const levelW = (c) => (c.lvs.length >= 4 ? LVW[Math.min(...c.lvs)] : 0);
export const weight = (c) => yokeW(kept(c)) + levelW(c);
// 縛りが効くのは、リーグ戦と世界一決定戦。全国杯は自由に戦える
export const bound = (c, f) => !!f && (!f.cup || c.nc?.k === 'w');
// いまの先発や型のままだと外れる縛り
export const risk = (c) => { const l = first(c); return kept(c).filter((k) => YOKE[k].bad?.(c, l)); };
// 縛りを守るおまかせ。守れるまで、対象の選手を少しずつ優先する
export function pickQ(c, auto) { for (const v of [0, 2, 4, 7, 12, 25, 60, 200]) { c.q.l = v; auto(c); if (!risk(c).some((k) => YOKE[k].like)) break; } delete c.q.l; return c; }
export const liking = (c, p) => (c.q?.l ? c.q.l * kept(c).reduce((a, k) => a + (YOKE[k].like?.(c, p) || 0), 0) : 0);
// 試合に持ちこむ縛り
export function yokeMatch(c, f, power) {
  if (!bound(c, f)) return {}; const k = kept(c), o = {}; if (k.includes('one')) o.score = [0, 1];
  if (k.includes('six')) { const l = first(c).map((p, i) => [i, power(p)]).slice(1).sort((a, b) => a[1] - b[1]); o.missing = [[l[0][0]], []]; }
  if (k.includes('nozone')) o.setup = (m) => { const g = m.addGauge.bind(m); m.addGauge = (t, v) => { if (t !== 0) g(t, v); }; }; return o;
}
// 試合のあと。m={my,op,win,cup,hand,side}。選んでいない縛りも裏で数え、あとで夢の条件に使う
export function stepQ(c, m) {
  const q = c.q, y = q.y, out = [], r = q.rec; if (!m.cup) { r.cur = m.my >= m.op ? r.cur + 1 : 0; if (r.cur > (r.run?.[0] || 0)) r.run = [r.cur, c.season]; }
  if (m.cup && c.nc?.k !== 'w') return out;
  for (const k of YOKES) { if (k in y.bad) continue; const Y = YOKE[k]; if (Y.hand ? !m.hand || !q.on.includes(k) : Y.bad(c, m.side, m)) { y.bad[k] = c.day; if (q.on.includes(k)) out.push(k); } }
  y.seven ||= seven(m.side); if (!y.n++) { y.f = c.form; y.s = c.style || 'all'; } if (!m.cup) for (const p of m.side) if (p) y.ap[p.id] = (y.ap[p.id] || 0) + 1;
  if (y.f !== c.form) y.f = ''; if (y.s !== (c.style || 'all')) y.s = ''; return out;
}
// ---- 1年の終わり ----
const RATE = { 5: 0.5, 4: 0.5, 3: 0.7, 2: 1, 1: 2, 0: 2, '-1': 2.5, '-2': 3, '-3': 5, w: 5 };
export const PRIZE_UP = 0.05; // 守りとおした縛りの重さ1ごとの、リーグ賞金の上乗せ
export function endQ(c, { from, rank, world, prize, way, table }) {
  const q = c.q, k = kept(c), w = weight(c), ok = (x) => !(x in q.y.bad), won = [...(rank === 1 ? [from] : []), ...(world ? ['w'] : [])], o = { k, w, lost: q.on.filter((x) => !k.includes(x)), f: q.f, s: q.s, add: Math.round((prize * PRIZE_UP * yokeW(k)) / 10) * 10, coins: 0, top: [], rec: [] };
  for (const s of won) if (w > (q.best[s]?.w || 0)) { o.coins += Math.round((w - (q.best[s]?.w || 0)) * 100 * RATE[s]); q.best[s] = { w, k, s: c.season }; o.top.push(s); }
  c.money += o.add;
  // クラブの記録
  const rec = (id, v, low) => { const b = q.rec[id]; if (b && (low ? v >= b[0] : v <= b[0])) return; q.rec[id] = [v, c.season]; if (b) o.rec.push([id, v, b[0]]); };
  if (from < 2) { rec('pts', table.p); rec('gf', table.gf); rec('ga', table.ga, 1); }
  // 夢の条件に使う、この年のまとめ
  const big = from === 1 && rank === 1, ti = [big, world, from === -3 && rank === 1]; if (big || world) q.ways[way[0]] = Math.max(q.ways[way[0]] || 0, way[1]);
  if (q.y.f) ti.forEach((v, i) => { if (v) q.ft[q.y.f] = (q.ft[q.y.f] || 0) | (1 << i); });
  q.e = { big, world: !!world, ok: YOKES.filter(ok), s: q.y.s }; return o;
}
export const REC = { run: ['負けなし', '試合'], pts: ['1年の勝点', ''], gf: ['1年の得点', ''], ga: ['1年の失点', ''] };
// 手の届く所にあるクラブの記録。次の試合や、残りの節で並べるか越せるときだけ
export function chase(c) {
  const r = c.q.rec, t = c.table?.me; if (r.run?.[0] >= 6 && r.cur >= 4 && r.cur < r.run[0] && r.run[0] - r.cur <= 2) return `あと${r.run[0] - r.cur + 1}試合負けなければ、クラブ記録の${r.run[0]}試合を越える`; if (r.run?.[0] >= 8 && r.cur === r.run[0]) return `${r.cur}試合負けなし。クラブ記録を伸ばしている`;
  if (!t || c.div > 1 || c.day < 4) return ''; const left = 7 - c.day; if (r.pts && r.pts[0] < 21 && t.p <= r.pts[0] && t.p + left * 3 > r.pts[0]) return `あと${Math.ceil((r.pts[0] + 1 - t.p) / 3)}勝で、1年の勝点${r.pts[0]}の記録を越える`; if (r.ga && t.ga < r.ga[0]) return `失点${t.ga}。あと${r.ga[0] - 1 - t.ga}点までなら、1年の最少記録`; return '';
}
// ---- 縛りから生まれる夢 ----
const e = (c, k) => c.q.e?.ok.includes(k), best = (c, s) => c.q.best[s]?.w || 0, forms = (c) => Math.max(0, ...Object.values(c.q.ft).map((v) => (v & 1) + ((v >> 1) & 1) + ((v >> 2) & 1)));
export const FEATS = [
  ['qyoung', '先発の5人が22歳以下のまま日本一', (c) => c.q.e?.big && e(c, 'young'), 1500], ['qpass', '持ち味「つなぎ」だけで、無敗の日本一', (c) => c.q.e?.big && e(c, 'nolose') && c.q.e.s === 'pass', 1500], ['qmany', '1人4試合までの総力戦で日本一', (c) => c.q.e?.big && e(c, 'many'), 1500],
  ['qstar', '名手を先発に入れずに世界一', (c) => c.q.e?.world && e(c, 'nostar'), 4000], ['qsame', '同じ8人だけで世界一', (c) => c.q.e?.world && e(c, 'same'), 3000], ['qform', '1つの陣形で、日本一と世界一と天空リーグを制する', (c) => forms(c) >= 3, 5000, (c) => [forms(c), 3]],
  ['qways', '4つの道それぞれを2段以上にして、日本一か世界一', (c) => ways(c) >= 4, 8000, (c) => [ways(c), 4]], ['qw8', '重さ8で日本一', (c) => best(c, 1) >= 8, 2000, (c) => [best(c, 1), 8]], ['qw12', '重さ12で世界一', (c) => best(c, 'w') >= 12, 6000, (c) => [best(c, 'w'), 12]], ['qw20', '重さ20で天空リーグ優勝', (c) => best(c, -3) >= 20, 15000, (c) => [best(c, -3), 20]],
];
const ways = (c) => Object.values(c.q.ways).filter((v) => v >= 2).length;

// ---- もう1つのクラブ ----
// 日本一になると、違う方針で2つ目を始められる。家訓は毎年かならず付く縛りで、賞金の上乗せと記録に数える
export const LAW = { home: '生え抜きの家', nostar: '名もなき家', nobuy: '買わない家', form: '流れる家' };
export const lawOk = (d) => !d.alt && !!d.club && !d.club.rv && !!(d.club.dream.first || d.club.honor.some((h) => h.t === '日本一'));
export function newAlt(d, club, law) { if (!lawOk(d)) return false; if (LAW[law]) { club.q.law = law; club.q.on = yokeOk(club, law) ? [law] : []; if (law === 'form') club.form = club.q.f; } d.alt = d.club; d.club = club; return true; }
export function swapClub(d) { if (!d.alt || !d.club) return false; [d.club, d.alt] = [d.alt, d.club]; return true; }
