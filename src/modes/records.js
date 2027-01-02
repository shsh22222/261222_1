// 戦績・実績・報酬
import { FINISH, finishById } from '../sim/finish.js';
import { wazaStep } from './waza.js';
export const starTotal = (s) => Object.values(s).reduce((a, b) => a + b, 0);
const stars = (d) => starTotal(d.stars), fins = (d) => Object.keys(d.fin || {}).length;
export const FIN_PAY = [0, 50, 100, 200]; // 新しい決まり手のごほうび（珍しさ別）
export const LV_RATE = [0.7, 1, 1.4, 1.9, 2.6, 3.4, 4.5];
export const ACH = [
  ['win1', '初勝利', '試合に勝つ', 100, (d) => [d.rec.win, 1]],
  ['zone1', '一蹴の目覚め', '「一蹴」でゴールを決める', 100, (d) => [d.rec.zone, 1]],
  ['goal10', 'ストライカー', '通算10ゴール', 150, (d) => [d.rec.goal, 10]],
  ['save5', '最後の砦', '自分の手で5回セーブする', 150, (d) => [d.rec.save, 5]],
  ['head5', '空の王者', 'ヘディングで5ゴール', 200, (d) => [d.rec.head, 5]],
  ['clean5', '鉄壁', '無失点で5回勝つ', 200, (d) => [d.rec.clean, 5]],
  ['pk1', '心臓に毛が生えた', 'PK戦に勝つ', 150, (d) => [d.rec.pk, 1]],
  ['five', '五月雨ゴール', '1試合で5点取る', 200, (d) => [d.rec.best, 5]],
  ['streak5', '止まらない', '5連勝する', 300, (d) => [d.rec.maxStreak, 5]],
  ['up1', 'のぼり坂', 'クラブを3部に昇格させる', 300, (d) => [d.club && d.club.peak <= 3 ? 1 : 0, 1]],
  ['just20', '息ぴったり', '「ぴたり」を20回出す', 200, (d) => [d.rec.just || 0, 20]],
  ['dodge10', '見切りの達人', '「見切り」を10回決める', 200, (d) => [d.rec.dodge || 0, 10]],
  ['fin10', '技の見本市', '決まり手を10種類そろえる', 300, (d) => [fins(d), 10]],
  ['fin25', '技の百貨店', '決まり手を25種類そろえる', 800, (d) => [fins(d), 25]],
  ['finall', '技の神様', '決まり手をすべてそろえる', 3000, (d) => [fins(d), FINISH.length]],
  ['zone25', '線の達人', '「一蹴」で25ゴール', 400, (d) => [d.rec.zone, 25]],
  ['star24', '名場面コレクター', 'チャレンジで星を24個集める', 400, (d) => [stars(d), 24]],
  ['cup1', '世界の頂', '世界カップで優勝する', 800, (d) => [d.rec.cup, 1]],
  ['goal100', '百発百中', '通算100ゴール', 600, (d) => [d.rec.goal, 100]],
  ['lv3', '壁を越えた', '「超一流」の相手に勝つ', 500, (d) => [d.rec.lv3 || 0, 1]],
  ['title1', '日本一', 'クラブを1部で優勝させる', 1500, (d) => [d.rec.title, 1]],
  ['abroad', '海を渡る', 'クラブで海外リーグに挑戦する', 800, (d) => [d.club?.far?.go ? 1 : 0, 1]],
  ['world', '世界一', 'クラブで世界一決定戦を制する', 5000, (d) => [d.club?.far?.n || 0, 1]],
  ['sky', '雲の上の王者', 'クラブで天空リーグを制する', 5000, (d) => [d.club?.honor?.some((h) => h.t === '天空リーグ 優勝') ? 1 : 0, 1]],
  ['ncup', '下剋上', 'クラブで全国杯を制する', 1000, (d) => [d.club?.honor?.some((h) => h.t === '全国杯 優勝') ? 1 : 0, 1]],
  ['topg', '得点王の育ての親', 'クラブの選手が得点王になる', 400, (d) => [d.club?.honor?.some((h) => h.t.startsWith('得点王')) ? 1 : 0, 1]],
  ['lv4', '伝説を倒す', '「伝説」の相手に勝つ', 1000, (d) => [d.rec.lv4 || 0, 1]],
  ['lv5', '怪物退治', '「怪物」の相手に勝つ', 1500, (d) => [d.rec.lv5 || 0, 1]],
  ['lv6', '神を超えた', '「神」の相手に勝つ', 3000, (d) => [d.rec.lv6 || 0, 1]],
  ['star72', '完全制覇', 'チャレンジの星をすべて集める', 2000, (d) => [stars(d), 72]],
].map(([id, name, desc, coins, fn]) => ({ id, name, desc, coins, fn }));

// 新しく達成した実績を返し、コインを加える
export function checkAch(d) { const out = []; for (const a of ACH) { if (d.ach[a.id]) continue; const [x, y] = a.fn(d); if (x >= y) { d.ach[a.id] = 1; d.coins += a.coins; out.push(a); } } return out; }

// 試合結果を記録し、コインの内訳を返す
// 残りをスキップした試合では、コインは自分で戦った時間の分だけ。技の段と決まり手には、自分で決めた点だけを数える
export function book(d, res, level) {
  const hand = { ...res, goals: res.goals.filter((g) => !g.auto) }, up = wazaStep(d, hand, level), r = d.rec, [a, b] = res.score, my = res.goals.filter((g) => g.team === 0 && !g.own), k = LV_RATE[level] ?? 1, lines = [];
  const pay = (n, v) => { v = Math.round((v * k * (res.share ?? 1)) / 5) * 5; if (v > 0) { lines.push([n, v]); d.coins += v; } };
  r.match++; r.goal += a; r.against += b; r.zone += my.filter((g) => g.zone).length; r.head += my.filter((g) => g.kind === 'head').length; r.save += res.saves || 0; r.best = Math.max(r.best, a);
  if (res.diff > 0) { r.win++; r.streak++; r.maxStreak = Math.max(r.maxStreak, r.streak); for (let i = 3; i <= level; i++) r['lv' + i] = (r['lv' + i] || 0) + 1; if (b === 0) { r.clean++; } } else if (res.diff === 0) { r.draw++; } else { r.lose++; r.streak = 0; }
  if (res.pens && res.diff > 0) r.pk++; r.just = (r.just || 0) + (res.extra?.just || 0); r.dodge = (r.dodge || 0) + (res.extra?.dodge || 0);
  d.fin ||= {}; const nw = []; for (const g of my) if (!g.auto) for (const id of g.how || []) { if (!d.fin[id]) nw.push(id); d.fin[id] = (d.fin[id] || 0) + 1; }
  pay(res.diff > 0 ? '勝利' : res.diff === 0 ? '引き分け' : '健闘', res.diff > 0 ? 180 : res.diff === 0 ? 90 : 50);
  pay('ゴール', Math.min(a, 8) * 25); if (b === 0) pay('無失点', 50); const z = my.filter((g) => g.zone).length; if (z) pay('一蹴ゴール', Math.min(z, 5) * 20);
  if (nw.length) { const v = nw.reduce((x, id) => x + FIN_PAY[finishById(id).r], 0); lines.push([`新しい決まり手 ${nw.length}つ`, v]); d.coins += v; }
  res.waza = hand.waza; return [...lines, ...up];
}
