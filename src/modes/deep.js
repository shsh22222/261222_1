// クラブの強化: 施設、ファン、スポンサー、コーチ、絆、型の熟練、特別特訓
import { RNG, clamp, hashStr } from '../core/math.js';
import { FORMATIONS, STYLES, makePlayer, overall } from '../data/teams.js';
import { TOP_OV } from '../data/limit.js';
import { PLAY, ROLES, apt } from '../data/roles.js';
import { canLearn, mindOf } from '../data/traits.js';
import { GATE, price, say } from './career.js';
import { fillWay, shape, wayFx, wayShop } from './way.js';

const r10 = (v) => Math.round(v / 10) * 10, byId = (c, id) => c.squad.find((p) => p.id === id);
export const starsIn = (c) => c.squad.filter((p) => p.star).length;

// ---- 施設 ----
// cost[いまのレベル] で次へ。6段目は特別な建物で、名前と効き目が変わる
export const FAC_MAX = 6;
export const FAC = {
  st: { name: 'スタジアム', top: '大屋根の大聖堂', note: '入場料が増える', cost: [0, 700, 1700, 3400, 6500, 27000], fx: (n) => `入場料 +${Math.round((facGate(n) - 1) * 100)}%` },
  tr: { name: '練習場', top: '夢の練習場', note: '選手が早く育つ', cost: [0, 600, 1500, 3200, 6000, 25000], fx: (n) => `育つ速さ +${Math.round((facGrow(n) - 1) * 100)}%${n >= 3 ? `　コーチの席 ${coachSeats({ fac: { tr: n } })}` : ''}` },
  yt: { name: '下部組織', top: '天才たちの学校', note: '毎年上がってくる若手の質がよくなる', cost: [0, 500, 1300, 2800, 5200, 22000], fx: (n) => `若手 ${n >= 6 ? 3 : n >= 3 ? 2 : 1}人　強さ +${Math.round((n - 1) * 1.6)}` },
  md: { name: '医務室', top: '湯けむりの館', note: '調子が上がりやすく、年を取っても衰えにくい', cost: [0, 400, 1000, 2200, 4300, 18000], fx: (n) => (n > 1 ? `衰え −${Math.round(facHeal(n) * 100)}%　調子 +${n - 1}` : 'まだ効き目なし') },
  an: { name: '情報室', top: '作戦司令室', note: '相手を調べて試合の戦力を上げ、型の熟練も早める', cost: [0, 450, 1100, 2400, 4700, 20000], fx: (n) => (n > 1 ? `戦力 +${facInfo(n).toFixed(1)}　熟練 +${(n - 1) * 15}%` : 'まだ効き目なし') },
  sc: { name: 'スカウト部', top: '世界の目', note: '派遣が安くなり、よい選手を見つけてくる', cost: [0, 350, 900, 2000, 3900, 16500], fx: (n) => (n > 1 ? `派遣の費用 −${(n - 1) * 8}%　見つける選手 +${n - 1}${n >= 4 ? '　1節で帰る' : ''}` : 'まだ効き目なし') },
  sh: { name: 'クラブの店', top: '一蹴横丁', note: '毎試合の売上。名手がいるほど、よく売れる', cost: [0, 350, 900, 2000, 3900, 16500], fx: (n) => (n > 1 ? `売上 入場料の${Math.round(shopRate(n) * 100)}%` : 'まだ効き目なし') },
};
export const facGate = (n) => 1 + 0.1 * (n - 1) + (n > 5 ? 0.2 : 0);
export const facGrow = (n) => 1 + 0.12 * (n - 1) + (n > 5 ? 0.2 : 0);
export const facHeal = (n) => 0.08 * (n - 1) + (n > 5 ? 0.1 : 0);
export const facInfo = (n) => 0.25 * (n - 1) + (n > 5 ? 0.35 : 0);
export const shopRate = (n) => 0.06 * (n - 1) + (n > 5 ? 0.1 : 0);
export const facName = (c, k) => (c.fac[k] >= FAC_MAX ? FAC[k].top : FAC[k].name);

// ---- ファン ----
const CROWD = { 5: 3000, 4: 7000, 3: 15000, 2: 30000, 1: 60000, 0: 90000, '-1': 130000, '-2': 220000, '-3': 400000 };
export const FAN = [[0, '町のクラブ'], [1500, '近所の人気者'], [4000, '街の誇り'], [9000, '県の顔'], [20000, '地方の雄'], [40000, '全国区'], [80000, '国民的クラブ'], [150000, '海を越えた人気'], [300000, '世界の人気者'], [600000, '世界の宝']];
export const fanRank = (c) => FAN.filter(([n]) => (c.fans || 0) >= n).length;
export const fanName = (c) => FAN[fanRank(c) - 1][1];
export const fanGate = (c) => 1 + 0.03 * (fanRank(c) - 1);
const fanGoal = (c) => CROWD[c.div] * (0.6 + c.trust / 125) * (1 + 0.05 * Math.min(6, starsIn(c))) * (1 + 0.06 * (c.fac.sh - 1)) * (1 + Math.min(0.6, c.honor.length * 0.02));
// show: その試合で見せた決まり手の珍しさの合計
function fanStep(c, win, show) { const was = fanRank(c), d = fanGoal(c) * (shape(c, 'st', 'b') ? 1.25 : 1) - c.fans, from = c.fans; c.fans = Math.round(c.fans + d * (d > 0 ? 0.045 : 0.01) + c.fans * ((win ? 0.006 : 0) + Math.min(12, show) * 0.0015)); if (fanRank(c) > was) say(c, `ファンが${c.fans.toLocaleString('ja-JP')}人に。「${fanName(c)}」と呼ばれるようになった`, 1); return c.fans - from; }

// ---- スポンサー ----
// base と per は、入場料の目安を1とした額。いつ払われるかは on
export const SPON = {
  calm: { name: '山ねこ銀行', t: 'なにもなくても、契約金が多い', base: 2.4 },
  goal: { name: 'スパイク工房 韋駄天', t: 'リーグ戦で1点取るごとに', base: 0.8, per: 0.13, on: (m) => m.my },
  win: { name: '大漁ラーメン', t: 'リーグ戦で1勝するごとに', base: 0.8, per: 0.5, on: (m) => (m.win ? 1 : 0) },
  zero: { name: 'たぬき薬局', t: 'リーグ戦を無失点で終えるごとに', base: 0.8, per: 0.75, on: (m) => (m.op ? 0 : 1) },
  home: { name: '商店街 ひので通り', t: '下部組織の出身が2人以上、先発するごとに', base: 0.7, per: 0.45, on: (m) => (m.side.filter((p) => p?.home).length > 1 ? 1 : 0) },
  show: { name: 'カミナリ電機', t: '2点差以上で勝つごとに', base: 0.7, per: 0.75, on: (m) => (m.my - m.op > 1 ? 1 : 0) },
  big: { name: '王様の靴下', t: 'リーグ2位以内で終えると', base: 0.6, per: 4.5, end: (e) => e.rank <= 2 },
  ace: { name: '入道雲シューズ', t: '1人が1年で8点取ると', base: 0.7, per: 3.6, end: (e) => e.top >= 8 },
  star: { name: 'ほうじ茶ソーダ', t: 'リーグ戦に名手が先発するごとに（3人まで）', base: 0.6, per: 0.22, on: (m) => Math.min(3, m.side.filter((p) => p?.star).length) },
};
function newSpon(c) { const r = new RNG(hashStr(`spon${c.seed}-${c.season}`)), l = r.shuffle(Object.keys(SPON).filter((k) => k !== 'calm' && (k !== 'star' || starsIn(c)) && (k !== 'home' || c.squad.filter((p) => p.home).length > 1))).slice(0, 2); c.spon = { list: ['calm', ...l], k: null, got: 0 }; }
export const sponPay = (c, k) => ({ base: r10(GATE[c.div] * SPON[k].base), per: SPON[k].per ? r10(GATE[c.div] * SPON[k].per) : 0 });
export function pickSpon(c, k) { if (c.spon.k || !c.spon.list.includes(k)) return false; c.spon.k = k; const v = sponPay(c, k).base; c.spon.got = v; c.money += v; say(c, `${SPON[k].name}と契約。契約金${v.toLocaleString('ja-JP')}万円`); return true; }

// ---- コーチ ----
export const COACH = {
  atk: { name: '点取りの師匠', short: '点取り', note: 'フォワードが早く育つ', pos: 'FW' }, mid: { name: '中盤の設計士', short: '中盤', note: 'ミッドフィルダーが早く育つ', pos: 'MF' }, def: { name: '守りの棟梁', short: '守り', note: 'ディフェンダーが早く育つ', pos: 'DF' }, gk: { name: 'ゴールの番人', short: 'キーパー', note: 'キーパーが早く育つ', pos: 'GK' },
  yth: { name: '若手の親方', short: '若手', note: '22歳以下が早く育つ' }, vet: { name: '体の先生', short: '体', note: '調子が上がりやすく、年を取っても衰えにくい' }, tac: { name: '戦術の軍師', short: '戦術', note: '型の熟練が早く深まる' }, men: { name: '心の先生', short: '心', note: '絆が早く育ち、覚醒しやすくなる' },
};
export const coachWage = (x) => [0, 20, 45, 90, 160, 260][x.lv];
export const coachFee = (x) => r10(coachWage(x) * (x.ob ? 1 : 2.5));
export const coachSeats = (c) => 1 + (c.fac.tr >= 3 ? 1 : 0) + (c.fac.tr >= 5 ? 1 : 0);
export const coachLv = (c, k) => c.coach.reduce((a, x) => a + (x.k === k ? x.lv : 0), 0);
export function coachPool(c) {
  const r = new RNG(hashStr(`coach${c.seed}-${c.season}`)), q = { 5: 1.4, 4: 1.7, 3: 2.2, 2: 2.8, 1: 3.4 }[c.div] ?? 3.9, ks = r.shuffle(Object.keys(COACH)).slice(0, 3);
  return [...c.obs, ...ks.map((k, i) => { const m = makePlayer(r, { pos: 'MF', str: 50, region: r.pick(['jp', 'jp', 'jp', 'br', 'de', 'es', 'it', 'nl']), num: 8 }); return { id: `${c.season}.${i}`, name: m.name, look: m.look, k, lv: clamp(Math.round(q + r.gauss() * 0.8), 1, 5) }; })].filter((x) => !c.coach.some((y) => y.id === x.id) && !c.cut.includes(x.id));
}
export function hire(c, id) { const x = coachPool(c).find((q) => q.id === id), v = x && coachFee(x); if (!x || c.coach.length >= coachSeats(c) || c.money < v) return false; c.money -= v; c.coach.push(x); c.obs = c.obs.filter((q) => q.id !== id); say(c, `${x.name}を${COACH[x.k].name}として迎えた`); return true; }
export function fire(c, id) { c.coach = c.coach.filter((x) => x.id !== id); c.cut.push(id); if (c.cut.length > 8) c.cut.shift(); }
export const coachPay = (c) => c.coach.reduce((a, x) => a + coachWage(x), 0);
// 引退した選手が、コーチになって戻ってくる
export function toCoach(c, p) { const top = Math.max(overall(p), ...p.log.map((x) => x[1])), k = p.tr.includes('cap') ? 'yth' : p.tr.includes('mood') ? 'men' : p.tr.includes('eye') ? 'tac' : p.tr.includes('iron') ? 'vet' : { GK: 'gk', DF: 'def', MF: 'mid', FW: 'atk' }[p.pos]; c.obs.push({ id: 'ob' + p.id, name: p.name, look: p.look, k, lv: clamp(Math.round((top - 42) / 10), 1, 5), ob: 1 }); if (c.obs.length > 3) c.obs.shift(); }

// ---- 絆 ----
export const BOND = ['', '顔なじみ', '相棒', '以心伝心'], BOND_AT = [0, 10, 35, 80];
const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
export const bondPt = (c, a, b) => c.bond[key(a, b)] || 0;
export const bondLv = (v) => (v >= BOND_AT[3] ? 3 : v >= BOND_AT[2] ? 2 : v >= BOND_AT[1] ? 1 : 0);
const social = (p) => ({ lone: 0.5, clown: 1.5 }[mindOf(p)] || 1);
export function addBond(c, a, b, v) { if (!a || !b || a === b) return 0; const k = key(a.id, b.id), was = c.bond[k] || 0, n = Math.min(120, was + v * social(a) * social(b) * (1 + 0.15 * coachLv(c, 'men'))); c.bond[k] = Math.round(n * 10) / 10; return bondLv(n) > bondLv(was) ? bondLv(n) : 0; }
export const bonds = (c, only) => Object.entries(c.bond).map(([k, v]) => { const [a, b] = k.split('-').map((x) => byId(c, +x)); return { a, b, v, lv: bondLv(v) }; }).filter((x) => x.a && x.b && x.lv && (!only || x.a.id === only || x.b.id === only)).sort((x, y) => y.v - x.v);
function bondMap(c) { const m = {}; for (let i = 0; i < c.order.length; i++) for (let j = i + 1; j < c.order.length; j++) { const l = bondLv(bondPt(c, c.order[i], c.order[j])); if (l) m[`${i}-${j}`] = l; } return m; }
export const bondUp = (c) => Math.min(1.5, Object.values(bondMap(c)).reduce((a, b) => a + b, 0) * 0.05);

// ---- 型の熟練 ----
// 同じ陣形、同じ持ち味で戦うほど深まる。陣形は戦力に、持ち味は試合中の効き目に足される
export const MASTER = [6, 16, 32, 56, 90];
export const masLv = (v) => MASTER.filter((x) => (v || 0) >= x).length;
export const formLv = (c, f = c.form) => masLv(c.mas.f[f]);
export const styleLv = (c, s = c.style || 'all') => masLv(c.mas.s[s]);
function masStep(c, win) { const v = (win ? 1.3 : 1) * (1 + 0.15 * (c.fac.an - 1)) * (1 + 0.15 * coachLv(c, 'tac')), up = []; for (const [o, k, t] of [[c.mas.f, c.form, `陣形 ${c.form}`], [c.mas.s, c.style || 'all', `持ち味「${STYLES[c.style || 'all'].name}」`]]) { const was = masLv(o[k]); o[k] = Math.round(((o[k] || 0) + v) * 10) / 10; if (masLv(o[k]) > was) { up.push([t, masLv(o[k])]); say(c, `${t}の熟練がレベル${masLv(o[k])}になった`, 1); } } return up; }

// 試合に持ちこむ力（戦力への上乗せ、持ち味の深さ、絆の組）
// 「万能」には伸ばす効き目がないので、熟練はそのまま戦力になる
export const styleUp = (c) => ((c.style || 'all') === 'all' ? 0.2 * styleLv(c) : 0);
export const plus = (c) => (c.mas ? 0.3 * formLv(c) + styleUp(c) + facInfo(c.fac.an) + bondUp(c) : 0);
export const kitOut = (c) => ({ plus: plus(c), deep: 1 + 0.05 * styleLv(c), bond: bondMap(c), way: wayFx(c) });

// ---- 特別特訓 ----
export const LIM_MAX = 5;
export const PROJ = {
  weak: { name: '逆足をみがく', note: '逆足の精度が1段上がる', ok: (p) => p.wf < 4, r: 0.18 },
  ps: { name: 'スタイルを変える', note: 'プレースタイルを選び直す', ok: () => true, r: 0.12, list: (p) => Object.keys(PLAY).filter((k) => k !== p.ps && PLAY[k].ro.includes(p.ro)).map((k) => [k, PLAY[k].name]) },
  role: { name: '新しい位置', note: '本職にする位置を1つ増やす', ok: (p) => p.pos !== 'GK' && p.r2.length < 3, r: 0.2, list: (p) => Object.keys(ROLES).filter((k) => k !== 'GK' && apt(p, k) < 3).map((k) => [k, ROLES[k].name]) },
  trait: { name: '特技の修行', note: '3つの候補から、特技を1つ覚える', ok: (p) => p.tr.length < 3 && !p.pick, r: 0.35 },
  pot: { name: '限界突破', note: '伸びしろと、全部の能力の上限が3増える。99の先、110まで届く。1人5回まで', ok: (p) => (p.lim || 0) < LIM_MAX && p.pot < TOP_OV, r: 0.5 },
};
export const projSeats = (c) => (c.fac.tr >= 4 ? 2 : 1);
export const projCost = (p, k) => Math.max(80, r10(price(p) * PROJ[k].r * (k === 'pot' ? 1 + (p.lim || 0) * 0.6 : 1)));
export const projLen = (c, p) => Math.max(1, 3 - (mindOf(p) === 'craft' ? 1 : 0) - (c.fac.tr >= FAC_MAX ? 1 : 0));
export const proj1 = (c) => c.proj.length >= projSeats(c); // もう空きがない
export const inProj = (c, id) => c.proj.find((x) => x.id === id);
export function startProj(c, p, k, x) { const v = projCost(p, k); if (c.proj.length >= projSeats(c) || inProj(c, p.id) || !PROJ[k].ok(p) || c.money < v || (PROJ[k].list && !PROJ[k].list(p).some(([q]) => q === x))) return false; c.money -= v; c.proj.push({ id: p.id, k, left: projLen(c, p), ...(x ? { x } : {}) }); return true; }
function projStep(c, r) {
  const out = []; c.proj = c.proj.filter((q) => {
    const p = byId(c, q.id); if (!p) return false; if (--q.left > 0) return true; let t = '';
    if (q.k === 'weak') { p.wf = Math.min(4, p.wf + 1); t = '逆足が上達した'; } else if (q.k === 'ps') { p.ps = q.x; t = `プレースタイルが「${PLAY[q.x].name}」になった`; } else if (q.k === 'role') { if (!p.r2.includes(q.x) && p.r2.length < 3) p.r2.push(q.x); if (p.rx) delete p.rx[q.x]; if (p.r1) delete p.r1[q.x]; t = `${ROLES[q.x].name}を本職にした`; } else if (q.k === 'pot') { p.pot = Math.min(TOP_OV, p.pot + 3); p.lim = (p.lim || 0) + 1; t = `限界を超えた。伸びしろと能力の上限が広がった`; } else if (p.tr.length < 3) { p.pick = r.shuffle(canLearn(p)).slice(0, 3); t = '特技の修行を終えた。覚える特技を選ぼう'; }
    out.push({ id: p.id, name: p.name, t }); say(c, `${p.name}の特訓が終わった。${t}`, 1); return false;
  }); return out;
}

// ---- 流れに組みこむ ----
export function fillDeep(c) {
  for (const k in FAC) c.fac[k] ??= 1; c.fans ??= Math.round(CROWD[c.div] * (c.season > 1 ? 0.7 : 0.35)); c.coach ??= []; c.obs ??= []; c.cut ??= []; c.bond ??= {}; c.proj ??= []; c.mas ??= { f: {}, s: {} }; if (!c.spon) newSpon(c); fillWay(c);
}
export function yearDeep(c) { newSpon(c); }
// 試合のあと: 入場料のあとの収入、絆、熟練、特訓、ファン。m={my,op,win,cup,side,goals,show}
export function matchDeep(c, m, pay, r) {
  const o = { bond: [], mas: masStep(c, m.win), proj: [], fans: 0 }, note = (a, b, l) => { if (l) { o.bond.push([a.name, b.name, l]); say(c, `${a.name}と${b.name}が「${BOND[l]}」になった`, l > 1); } };
  if (!m.cup) {
    if (!c.spon.k) pickSpon(c, 'calm'); const s = SPON[c.spon.k], n = s.on ? s.on(m) : 0; if (n) { const v = sponPay(c, c.spon.k).per * n; pay(`${s.name}の広告料`, v); c.spon.got += v; }
    if (c.fac.sh > 1) pay('クラブの店の売上', GATE[c.div] * shopRate(c.fac.sh) * wayShop(c, starsIn(c))); if (c.coach.length) pay('コーチの年俸', -coachPay(c) / 7); o.proj = projStep(c, r);
  }
  const l = m.side.filter(Boolean); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) note(l[i], l[j], addBond(c, l[i], l[j], m.win ? 1.2 : 0.9)); for (const g of m.goals) { const a = m.side[g.i], b = m.side[g.a]; if (a && b) note(b, a, addBond(c, a, b, 3)); }
  o.fans = fanStep(c, m.win, m.show || 0); return o;
}
// 1年の終わり: 成果のごほうび、コーチの成長、いなくなった選手の絆の片付け
export function endDeep(c, e, r) {
  const o = { spon: null, coach: [] }, s = SPON[c.spon.k]; if (s?.end?.(e)) { const v = sponPay(c, c.spon.k).per; c.money += v; c.spon.got += v; o.spon = { name: s.name, v }; }
  for (const x of c.coach) if (x.lv < 5 && r.chance(0.3)) { x.lv++; o.coach.push([x.name, x.lv]); say(c, `コーチの${x.name}が★${x.lv}になった`); } return o;
}
export function tidyDeep(c) { const ids = new Set(c.squad.map((p) => p.id)); for (const k in c.bond) if (k.split('-').some((x) => !ids.has(+x))) delete c.bond[k]; c.proj = c.proj.filter((q) => ids.has(q.id)); }
