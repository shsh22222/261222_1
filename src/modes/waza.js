// 技の段: 1試合の中で技を決めると、そのときの「相手の強さ」がそのまま段になる。回数は積み上がらないので、上手になった分だけ上がる
export const DAN = ['まだ', '初段', '二段', '三段', '四段', '五段', '六段', '七段'];
const how = (res, l) => res.goals.filter((g) => g.team === 0 && !g.own && (g.how || []).some((k) => l.includes(k))).length, log = (res, k) => (res.log || []).filter((x) => x.k === k && x.z === 0).length;
export const WAZA = [
  ['core', '芯', 2, '芯でとらえて2点決める', '力の輪が白い帯に入った所で離す', (r) => how(r, ['core'])], ['just', 'ぴたり', 3, '「ぴたり」を3回出す', 'パスが届く寸前に、次のパスかシュートを押す', (r) => log(r, 'just')], ['dodge', '見切り', 2, '「見切り」を2回決める', '相手が足を出した瞬間に「かわす」', (r) => log(r, 'dodge')],
  ['flick', 'はじき', 1, 'はじいたシュートで決める', 'シュートを押したまま、上か横へはじく', (r) => how(r, ['petal', 'willow'])], ['air', '空中', 1, '空中の球を直接決める', '浮いた球を待って、シュートを押す', (r) => how(r, ['swallow', 'fish', 'bolt', 'horn', 'bell', 'helmet'])], ['line', '線', 2, '曲げるか、隅へ通すか、味方を通した「一蹴」で2点決める', '上の隅、地面すれすれ、大きな曲がりをねらう', (r) => how(r, ['pen2', 'pen3', 'moon', 'roof', 'crawl'])],
  ['link', 'つなぎ', 2, 'パスを5本以上つないで2点決める', '奪われる前に、近い味方へ', (r) => how(r, ['five', 'ten'])], ['wall', '守り', 2, '無失点で、2点差をつけて勝つ', 'プレスで追いこみ、指で止める', (r) => (r.score[1] ? 0 : Math.max(0, r.score[0]))],
].map(([id, name, n, t, tip, at]) => ({ id, name, n, t, tip, at }));
export const wazaBy = (id) => WAZA.find((w) => w.id === id);
export const danOf = (d, id) => d.wz?.dan?.[id] || 0;
export const danSum = (d) => WAZA.reduce((a, w) => a + danOf(d, w.id), 0);
// この試合でねらう技。自分で選んだ技か、まだこの強さで決めていない技を順に。全部決めた強さでは null
export function wazaAim(d, level) { const l = WAZA.filter((w) => danOf(d, w.id) <= level), a = l.find((w) => w.id === d.wz?.aim); if (a) return a; if (!l.length) return null; const m = Math.min(...l.map((w) => danOf(d, w.id))), k = l.filter((w) => danOf(d, w.id) === m); return k[d.rec.match % k.length]; }
export function setWaza(d, id) { (d.wz ||= { dan: {} }).aim = d.wz.aim === id ? null : id; }
// 試合のあと。負けた試合では上がらない。段が上がった分だけコインになる
export function wazaStep(d, res, level) {
  const z = (d.wz ||= { dan: {} }), lines = [], a = wazaAim(d, level); z.dan ||= {}; if (a) res.waza = { id: a.id, got: Math.min(a.n, a.at(res)), n: a.n };
  if (res.diff < 0) return lines; for (const w of WAZA) { const was = danOf(d, w.id); if (was > level || w.at(res) < w.n) continue; z.dan[w.id] = level + 1; let v = 0; for (let i = was + 1; i <= level + 1; i++) v += i * 30; lines.push([`「${w.name}」が${DAN[level + 1]}に`, v]); d.coins += v; if (z.aim === w.id) z.aim = null; } return lines;
}
// 「神」の上の段。勝つと次が開く
export const OVER = [['0−1から', { score: [0, 1] }], ['7人で', { missing: [[4], []] }], ['7人で0−1から', { score: [0, 1], missing: [[4], []] }]];
// 名場面の「極」: 星3つの場面を、ずっと強い相手に、3つの条件をいちどに満たして決める
export const kiwaLv = (c) => Math.min(5, c.lv + 3);
