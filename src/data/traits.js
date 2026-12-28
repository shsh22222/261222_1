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
  wall: { name: '壁', note: 'パスやシュートを体で止める', pos: ['DF', 'MF'], k: { cut: 0.16 } },
  zone: { name: '一蹴の達人', note: '「一蹴」が決まりやすい', pos: ['MF', 'FW'], k: { line: 0.9, limit: 1.3 } },
  clutch: { name: '土壇場', note: '終盤、勝っていないと力が増す', pos: A, k: { clutch: 1 } },
  hand: { name: '神の手', note: '手の届く範囲が広い', pos: ['GK'], k: { gk: 7, hand: 1.1 } },
  pk: { name: 'PKの番人', note: 'PKで読みが当たりやすい', pos: ['GK'], k: { pk: 1 } },
  cap: { name: '兄貴分', note: '先発すると、22歳以下が早く育つ', pos: ['GK', ...A], k: {} },
};
const NONE = { power: 1, sig: 1, edge: 0, range: 0, head: 0, run: 1, carry: 0, tire: 1, hold: 1, feint: 0, beatG: 1, perr: 1, slip: 0, steal: 1, cut: 0, line: 0, limit: 1, clutch: 0, gk: 0, hand: 1, pk: 0 };
const MUL = new Set(['power', 'sig', 'run', 'tire', 'hold', 'beatG', 'perr', 'steal', 'limit', 'hand']);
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
  early: { name: '早熟', note: '20歳までに一気に伸びる' },
  late: { name: '晩成', note: '23歳から伸び、衰えるのも遅い' },
  gen: { name: '天才', note: 'いつでも早く育つ' },
};
