// 選手の特技。k は試合での効き目（書いていない項目は NONE の値）、pos は覚えられる位置
const A = ['DF', 'MF', 'FW'];
export const TRAITS = {
  gun: { name: '弾丸', note: 'シュートの球が速い', pos: A, k: { power: 1.1 } },
  curl: { name: '隅の名手', note: '狙った隅へ正確に蹴る', pos: ['MF', 'FW'], k: { sig: 0.66, edge: 0.05 } },
  long: { name: '遠め自慢', note: '20m前後からも決める', pos: A, k: { range: 4, sig: 0.85 } },
  head: { name: '空の王', note: '高い球の競り合いに強い', pos: A, k: { head: 0.2 } },
  dash: { name: '快足', note: '走るのが速い', pos: A, k: { run: 1.06, carry: 0.02 } },
  iron: { name: '鉄人', note: 'ばてにくく、不調にもならない', pos: A, k: { tire: 0.5 } },
  drib: { name: '吸いつく足', note: '体を寄せられても失わない', pos: A, k: { hold: 0.55, carry: 0.03 } },
  trick: { name: '魔術師', note: '「かわす」が決まりやすい', pos: A, k: { feint: 0.2, beatG: 1.8 } },
  eye: { name: '司令塔', note: 'パスが正確で切られにくい', pos: ['GK', ...A], k: { perr: 0.5, slip: 0.14 } },
  hunt: { name: '狩人', note: 'ボールを奪う力が強い', pos: A, k: { steal: 1.45 } },
  wall: { name: '壁', note: 'パスやシュートを体で止める', pos: ['DF', 'MF'], k: { cut: 0.16, read: 0.3 } },
  zone: { name: '一蹴の達人', note: '「一蹴」が決まりやすい', pos: ['MF', 'FW'], k: { line: 0.9, limit: 1.3 } },
  clutch: { name: '土壇場', note: '終盤、勝っていないと力が増す', pos: A, k: { clutch: 1 } },
  hand: { name: '神の手', note: '手の届く範囲が広い', pos: ['GK'], k: { gk: 7, hand: 1.1 } },
  pk: { name: 'PKの番人', note: 'PKで読みが当たりやすい', pos: ['GK'], k: { pk: 1 } },
  snap: { name: '早撃ち', note: 'ダイレクトシュートがぶれない', pos: ['MF', 'FW'], k: { snap: 1 } },
  acro: { name: '曲芸師', note: 'ボレーやオーバーヘッドが得意', pos: A, k: { acro: 1 } },
  just: { name: '呼吸の達人', note: '「ぴたり」と合わせやすい', pos: A, k: { just: 0.08 } },
  cross: { name: '折り返し職人', note: '高い球を、思った所へ落とす', pos: A, k: { cross: 1 } },
  turn: { name: '切り替え', note: '奪ってしばらく、足が速くなる', pos: A, k: { turn: 1 } },
  first: { name: '先手必勝', note: '前半の半ばまで、力が増す', pos: A, k: { first: 1 } },
  slow: { name: '尻上がり', note: '後半になると、力が増す', pos: A, k: { slow: 1 } },
  fk: { name: '止まった球の名人', note: 'フリーキックがよく決まる', pos: A, k: { fk: 1 } },
  rush: { name: '飛び出し名人', note: '近くからのシュートに強い', pos: ['GK'], k: { rush: 1 } },
  feed: { name: '遠投', note: '味方へ、速く正確に出す', pos: ['GK', 'DF'], k: { feed: 1, perr: 0.8 } },
  heel: { name: 'かかと自慢', note: '真後ろの味方へ、振り向かずに正確に出す', pos: A, k: { heel: 1 } },
  nut: { name: '股抜き名人', note: 'まっすぐ向かう「股抜き」が決まりやすい', pos: A, k: { nut: 1 } },
  spin: { name: '独楽', note: '背を向けて回る「ルーレット」が決まりやすい', pos: A, k: { spin: 1 } },
  sole: { name: '足裏使い', note: '止まって外す「引き技」が決まりやすい', pos: A, k: { sole: 1 } },
  out: { name: '外側の足', note: '逆足の側の球も、利き足の外側で正確に蹴る', pos: A, k: { out: 1 } },
  nee: { name: '針の穴', note: 'スルーパスが速く、切られにくい', pos: A, k: { nee: 1 } },
  sld: { name: 'すべり名人', note: 'タックルが遠くまで届き、起き上がりも早い', pos: A, k: { sld: 1 } },
  shld: { name: '盾', note: '相手を背にして持つと、ほとんど奪われない', pos: A, k: { shld: 1 } },
  big: { name: '大物食い', note: '格上のチームが相手だと、力が増す', pos: ['GK', ...A], k: { big: 1 } },
  again: { name: '不屈の手', note: 'はじいたあと、すぐ次の球へ動ける', pos: ['GK'], k: { again: 1 } },
  mood: { name: 'ムードメーカー', note: '先発すると、みんなが不調になりにくい', pos: ['GK', ...A], k: {} },
  idol: { name: '人気者', note: '先発すると、入場料が増える', pos: ['GK', ...A], k: {} },
  cap: { name: '兄貴分', note: '先発すると、22歳以下が早く育つ', pos: ['GK', ...A], k: {} },
};
const NONE = { power: 1, sig: 1, edge: 0, range: 0, head: 0, run: 1, carry: 0, tire: 1, hold: 1, feint: 0, beatG: 1, perr: 1, slip: 0, steal: 1, cut: 0, line: 0, limit: 1, clutch: 0, gk: 0, hand: 1, pk: 0, snap: 0, acro: 0, just: 0, cross: 0, turn: 0, first: 0, slow: 0, fk: 0, rush: 0, feed: 0, ride: 0, read: 0, zing: 1, heel: 0, nut: 0, spin: 0, sole: 0, out: 0, nee: 0, sld: 0, shld: 0, big: 0, again: 0 };
const MUL = new Set(['power', 'sig', 'run', 'tire', 'hold', 'beatG', 'perr', 'steal', 'limit', 'hand', 'zing']);
const cache = new Map();
export function traitFx(list) {
  const key = list?.length ? list.join() : ''; if (cache.has(key)) return cache.get(key);
  const r = { ...NONE }; for (const t of list || []) { const k = TRAITS[t]?.k || {}; for (const n in k) r[n] = MUL.has(n) ? r[n] * k[n] : r[n] + k[n]; }
  cache.set(key, r); return r;
}
export const canLearn = (p) => Object.keys(TRAITS).filter((t) => TRAITS[t].pos.includes(p.pos) && !p.tr?.includes(t));
// 調子: 試合ごとに変わる。up は全能力への上乗せ。不調でも少し下がるだけで、休ませる必要はない
export const COND = { 2: { name: '絶好調', up: 4 }, 1: { name: '好調', up: 2 }, 0: { name: 'ふつう', up: 0 }, '-1': { name: '不調', up: -2 } };
export const condUp = (p) => COND[p.cond ?? 0].up;
// 成長タイプ
export const GROW = {
  std: { name: 'ふつう', note: '年相応に育つ' },
  early: { name: '早熟', note: '頂点が2年早い' },
  late: { name: '晩成', note: '頂点が2年遅く、衰えるのも遅い' },
  gen: { name: '天才', note: 'いつでも早く育つ' },
};
// 性格: 名前と背番号のもとから決まり、ずっと変わらない。試合の外（育ち方、調子、絆）に効く
export const MIND = {
  hot: { name: '熱血', note: '宿敵や格上との試合で、調子が上がる' },
  cool: { name: '冷静', note: '調子の波が小さく、不調になりにくい' },
  hard: { name: '努力家', note: '控えにいても、しっかり育つ' },
  fickle: { name: '気分屋', note: '調子の波が大きい。絶好調になりやすい' },
  proud: { name: '自信家', note: '点を取るほど、早く育つ' },
  lone: { name: '一匹狼', note: '絆は育ちにくいが、ひとりで1割早く育つ' },
  clown: { name: 'お調子者', note: 'だれとでも、早く絆が育つ' },
  craft: { name: '職人', note: '特訓の期間が1節短い' },
};
const MK = Object.keys(MIND);
export const mindOf = (p) => { let h = 7; for (const ch of (p.name || '') + p.pos) h = (h * 31 + ch.codePointAt(0)) >>> 0; return MK[(h >>> 4) % MK.length]; };
