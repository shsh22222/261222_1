// 決まり手: 点の取り方につく名前。相撲の決まり手のように、1点ごとに一番ふさわしい名前を選ぶ
// r=珍しさ 1〜3。上に書いたものほど優先して名乗る。c は atkInfo が作る「その点が生まれるまで」のまとめ
const K = (id, name, r, note, ok) => ({ id, name, r, note, ok });
export const FINISH = [
  // 時間が止まる場面
  K('pen3', '三人書き', 3, '一筆書きで、味方を2人以上通して決める', (c) => c.way >= 2),
  K('pen2', '二人書き', 2, '一筆書きで、味方を1人通して決める', (c) => c.way === 1),
  K('moon', '三日月', 2, '「一蹴」を大きく曲げて決める', (c) => c.kind === 'zone' && Math.abs(c.bend) >= 1.6),
  K('roof', '天井裏', 2, '「一蹴」をゴールの上の隅へ決める', (c) => c.kind === 'zone' && c.y > 1.95),
  K('crawl', '地走り', 2, '「一蹴」を地面すれすれに決める', (c) => c.kind === 'zone' && c.y < 0.5),
  K('line', '一文字', 1, '「一蹴」で決める', (c) => c.kind === 'zone' && !c.way),
  K('wall', '壁越え', 2, 'フリーキックを直接決める', (c) => c.kind === 'fk'),
  K('nerve', '度胸試し', 2, 'PKを、ゴールの真ん中へ決める', (c) => c.kind === 'pk' && Math.abs(c.x) < 1),
  K('eleven', '十一歩', 1, 'PKを決める', (c) => c.kind === 'pk'),
  // 空中
  K('swallow', 'つばめ返し', 3, 'オーバーヘッドで決める', (c) => c.air === 'over'),
  K('fish', '魚跳ね', 3, '飛び込みながら頭で決める', (c) => c.air === 'divehead'),
  K('bolt', '雷落とし', 2, '浮いた球をボレーで決める', (c) => c.air === 'volley'),
  K('horn', '角矢', 2, 'コーナーキックを頭で決める', (c) => c.air === 'head' && c.via === 'cross'),
  K('bell', '鐘つき', 2, 'サイドからのクロスを頭で決める', (c) => c.air === 'head' && c.via === 'wing'),
  K('helmet', '兜割り', 1, '頭で決める', (c) => c.air === 'head'),
  // 時間と点差
  K('edge', '土俵際', 3, '終了まぎわに、追いつくか勝ち越す', (c) => c.late > 0.93 && c.diff <= 0),
  K('throw', 'うっちゃり', 3, '2点差から追いつく', (c) => c.back),
  K('hat', '三度笠', 3, '1人が1試合で3点目を決める', (c) => c.count === 3),
  K('open', '開門一番', 2, '始まって10分たたないうちに決める', (c) => c.late < 0.11),
  // 蹴り方
  K('petal', '花びら', 3, 'シュートを上へはじき、キーパーの頭を越して決める', (c) => c.fl === 'chip'),
  K('mount', '山越え', 3, '24m以上離れた所から決める', (c) => c.D >= 24),
  K('willow', '柳', 2, 'シュートを横へはじき、曲げて決める', (c) => c.fl === 'curve'),
  K('post', '柱鳴らし', 2, 'ポストかバーに当ててから入れる', (c) => c.post),
  K('color', '色かえ', 3, '1回の攻めで、3つの違う技を決めてから得点する', (c) => c.skills >= 3),
  K('three', '三人抜き', 3, '続けて3人かわして決める', (c) => c.beats >= 3),
  K('two', '二枚抜き', 2, '続けて2人かわして決める', (c) => c.beats === 2),
  K('paper', '紙一重', 2, '「見切り」でかわしてから決める', (c) => c.dodge),
  K('crotch', '股くぐり', 3, '「股抜き」で抜いて、そのまま決める', (c) => c.sk === 'nut'),
  K('koma', '独楽返し', 2, '「ルーレット」でかわしてから決める', (c) => c.sk === 'roll'),
  K('sole', '足裏一枚', 2, '「引き技」で相手を外してから決める', (c) => c.sk === 'drag'),
  K('twin', '双つ足', 2, '「ダブルタッチ」でかわしてから決める', (c) => c.sk === 'side'),
  K('heelin', 'かかと渡し', 3, 'かかとのパスを受けて決める', (c) => c.heel),
  K('ten', '十本つなぎ', 3, '10本以上パスをつないで決める', (c) => c.passes >= 10),
  K('breath', '阿吽', 3, '「ぴたり」を続けて3回以上出して決める', (c) => c.justs >= 3),
  K('quick', '早業', 2, '「ぴたり」のシュートで決める', (c) => c.just),
  K('flash', '電光石火', 2, '奪ってから6秒以内に決める', (c) => c.steal < 6),
  K('ride', '一騎駆け', 3, '1人で25m以上運んで決める', (c) => c.run >= 25),
  K('gate', '門番の矢', 3, 'キーパーのパスから、そのまま決める', (c) => c.fromGk),
  K('echo', '山びこ', 2, '出して、受けなおして決める', (c) => c.oneTwo),
  K('five', '五本つなぎ', 2, '5本以上パスをつないで決める', (c) => c.passes >= 5),
  K('back', '裏街道', 1, 'スルーパスから決める', (c) => c.via === 'through'),
  K('far', '遠矢', 2, '19m以上離れた所から決める', (c) => c.D >= 19),
  K('core', '芯一発', 1, '「芯」でとらえたシュートで決める', (c) => c.sweet),
  K('rebound', 'こぼれ拾い', 1, 'はじかれた球を押しこむ', (c) => c.rebound),
  K('odd', '逆手', 2, '得意でない逆足で決める', (c) => c.weak),
  K('hill', '山が動く', 2, '守備の選手が決める', (c) => c.pos === 'DF'),
  K('flow', '受け流し', 1, 'トラップせず、そのまま打って決める', (c) => c.first),
  K('push', '押し出し', 1, '6mより近くから決める', (c) => c.D < 6),
  K('step', '寄り切り', 1, '自分で持ちこんで決める', () => true),
];
export const finishById = (id) => FINISH.find((f) => f.id === id);

// 1回の攻めのあいだに起きたこと。球を失うと最初から
export const freshAtk = () => ({ passes: 0, justs: 0, beats: 0, dodge: false, steal: -99, via: '', fromGk: false, ids: [], times: [], z0: null, x0: null });
export function atkInfo(m, g, S) {
  const a = m.atk[g.team], q = !S && m.shotInfo && m.shotBy === g.p ? m.shotInfo : {}, t = m.time, i = a.ids.length;
  return {
    kind: S ? S.kind : '', way: S?.plan?.key ? S.plan.legs.filter((l) => l.to).length : 0, bend: S?.shot?.bend || 0, x: g.x, y: g.y, D: g.D, late: m.late,
    diff: m.score[g.team] - 1 - m.score[1 - g.team], back: m.score[0] === m.score[1] && m.worst[g.team] <= -2, count: g.p.s.g, pos: g.p.role, post: !S && t - (m.postAt ?? -9) < 1.4,
    air: q.air, fl: q.fl, sweet: q.sweet, just: q.just, first: q.first, weak: q.weak, run: q.run || 0, rebound: !!q.t && q.t - (m.parryAt?.[g.team] ?? -9) < 2.5,
    beats: a.beats, dodge: a.dodge, passes: a.passes, justs: a.justs, sk: a.sk || '', skills: a.sks?.size || 0, heel: !!g.assist && !!a.heel, steal: q.t ? q.t - a.steal : 99, via: g.assist ? a.via : '', fromGk: a.fromGk && !!g.assist,
    oneTwo: i >= 2 && a.ids[i - 1] === g.p.id && a.ids[i - 3] === g.p.id && t - a.times[i - 3] < 7,
  };
}
// 当てはまる決まり手を、名乗る順に返す。「寄り切り」は、ほかに何もないときだけ
export function finishOf(c) { const l = FINISH.filter((f) => f.ok(c)); return (l.length > 1 ? l.filter((f) => f.id !== 'step') : l).map((f) => f.id); }
