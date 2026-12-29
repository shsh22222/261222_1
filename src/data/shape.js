// 能力の形: 同じ総合値でも、どこがとがっているかで試合での使い道が変わる。
// 位置ごとの平均からの差 e=[速さ, 決定力, パス, ドリブル, 守備] を、特技と同じ効き目(k)に直して重ねる。長所のぶんだけ短所がある
import { hashStr, RNG, clamp, clamp01 } from '../core/math.js';
import { BIAS, STAT_KEYS, overall } from './teams.js';
import { traitFx } from './traits.js';

const KEYS = ['spd', 'sht', 'pas', 'dri', 'def'];
// 名手1人ごとの形。能力値は99で頭打ちになるので、上位の名手の違いはここから効く
const STAR = Object.fromEntries('ven 2 10 -10 -4 8|sol -6 11 6 0 -8|mir -8 12 0 2 -4|bri 14 -8 -4 8 -12|mar 6 4 -8 -6 10|san -10 13 -4 2 -6|tho 12 6 -8 -8 0|adu 12 -2 -10 8 -6|oko 13 6 -10 -10 4|kua -12 4 -2 -4 18|slv -4 6 -2 10 -8|rat 2 6 -10 8 -2|gal 4 -4 -4 14 -8|zic 16 -4 -10 2 -10|orl -8 10 8 2 -10|pol 2 10 -10 -6 6|por -4 12 -6 0 6|irl 8 8 -10 -4 -6|zan 10 -10 2 12 -14|alg 0 4 12 2 -12|vie 14 2 -6 -6 -6|aka 13 3 -6 -4 2|kum -14 10 -6 -8 16|haj 10 6 -8 -6 2|tan -8 2 4 12 -4|ped 4 -4 -8 15 -10|cam -14 2 13 4 -10|inc 12 -8 -2 0 4|vin 10 -8 0 -4 8|cas -14 6 14 0 -6|val -6 -8 8 13 -8|vra -6 -8 2 -6 16|hav -8 6 10 4 -12|zwi 0 -6 10 -4 4|wah -8 -8 10 10 -4|geb 8 -10 -4 -4 14|mah -6 15 2 -2 -8|sou 4 10 -6 -6 4|ara -10 12 6 -2 -4|yac 0 6 -2 12 -10|tur -10 6 12 -4 0|aus -12 -2 15 2 -12|sco 0 -6 -4 -8 16|sah 4 -4 2 13 -10|bot 2 -12 -2 -6 16|ind -6 10 4 6 -10|min -8 -4 13 2 2|tsk -6 12 6 0 -12|uta 8 -4 -2 -2 6|sab -14 -6 16 -2 0|tal -6 0 -10 -6 10|tro 6 20 -4 0 -8|eis -10 0 12 0 4|kas -14 0 6 0 12|haz 6 0 10 2 -8|fli -4 14 -4 -4 6|kan 2 0 -10 -8 9|han 12 0 -8 -4 2|car -8 0 -8 -6 12|wol -10 0 2 -4 10|dor 2 16 -6 -2 2|pet -14 0 -2 -4 14|bje -4 0 -4 -8 8|ukr -4 22 8 -4 -6|ser 4 0 -10 0 8|cap -6 0 10 -6 6|gan -12 0 -10 -6 16|kos -14 0 0 -6 12|oni 10 0 -12 0 6|hok -8 0 14 4 0'.split('|').map((l) => { const [id, ...v] = l.split(' '); return [id, v.map(Number)]; }));
export const starTilt = (id) => STAR[id];
// 上位の名手だけの技。どれも、いつもの操作の中で他の人にできないことが1つできる
export const SIG = {
  ven: { name: '全開', note: 'シュートを最後まで押しても、浮かず、ぶれない', k: { full: 1 } },
  por: { name: '空の大砲', note: '浮いた球を、頭でも足でも、地上と同じ強さで打つ', k: { air: 1 } },
  adu: { name: '底なし', note: '「かわす」を続けて使っても、読まれにくくならない', k: { fresh: 1 } },
  sah: { name: 'まとめて2人', note: '「かわす」1回で、2人まで置き去りにする', k: { two: 1 } },
  cas: { name: '背中の目', note: '体の向きと逆へ出しても、ダイレクトでも、パスがぶれない', k: { back: 1 } },
  ser: { name: '鉄の門', note: 'タックルで取った球が、そのまま足元に残る', k: { keep: 1 } },
  kan: { name: '寝ない壁', note: 'タックルのあと、半分の時間で起き上がる', k: { rise: 0.45 } },
  orl: { name: '大曲がり', note: 'シュートを横へはじくと、1.6倍曲がる', k: { swerve: 1.6 } },
  gal: { name: '抜けたら独走', note: '見切りのあと、3秒のあいだ足が速い', k: { burst: 1.7 } },
  min: { name: '早めのぴたり', note: '球が届くだいぶ前に押しても「ぴたり」になる', k: { just: 0.16 } },
  tho: { name: '霧の中から', note: '25mからのシュートでも、キーパーの出足が遅れる', k: { range: 8 } },
  cam: { name: '10手先', note: '「一蹴」の線を1.6倍長く描けて、よく決まる', k: { limit: 1.6, line: 0.9 } },
  nor: { name: '氷の手', note: '指で止めるとき、手の輪がひと回り大きい', k: { hand: 1.18 } },
};
export const sigOf = (p) => (p.star ? SIG[p.star] : null);
// 体が大きいほど「強さ」、軽いほど「読み」で守る
export const bulk = (p) => clamp01(0.5 + ((p.look?.b || 1) - 1) * 5 + ((p.look?.h || 1) - 1) * 4);
export const LIM = 18;
export function tilt(p) {
  if (p.pos === 'GK') return null; const s = STAR[p.star], o = overall(p), b = BIAS[p.pos], r = {};
  KEYS.forEach((k, i) => (r[k] = clamp((s ? s[i] : p.st[k] - o - b[i]) + (p.path?.[k] || 0), -LIM, LIM))); return r;
}
const ex = (v, c) => Math.exp(v * c);
// 試合での効き目。特技の表に、形と名手だけの技を重ねる
export function playerFx(p) {
  const t = traitFx(p.tr), g = sigOf(p)?.k, e = tilt(p); if (!e && !g) return t; const r = { ...t };
  if (g) for (const n in g) r[n] = ['limit', 'hand', 'swerve'].includes(n) ? r[n] * g[n] : (r[n] || 0) + g[n];
  if (!e) return r; const w = bulk(p), d = e.def;
  // 形の平均で、だれにも得も損もない大きさになるよう、頭の係数でそろえる
  r.run *= 1 + e.spd * 0.001;
  r.hold *= 0.93 * ex(e.dri, -0.045) * ex(d * w, -0.03); r.ride = Math.max(0, r.ride + e.dri * 0.028); r.feint += e.dri * 0.006; r.carry += e.dri * 0.0015;
  r.perr *= 0.88 * ex(e.pas, -0.045); r.slip += e.pas * 0.014; r.zing *= 1 + e.pas * 0.006;
  r.sig *= 0.98 * ex(e.sht, -0.02); r.range += e.sht * 0.15; r.power *= 1 + e.sht * 0.004;
  r.steal *= 0.965 * ex(d * (0.4 + w), 0.03); r.cut += d * (1 - w) * 0.012; r.read = clamp(r.read + d * (1.5 - w) * 0.03, -0.4, 0.6); r.head += d * w * 0.012 + ((p.look?.h || 1) - 1) * 1.2;
  return r;
}
// 画面に出す長所と短所。[名前, 使い方]
const GOOD = { spd: ['快足', '裏への競走に勝つ。スルーで前へ走らせる'], sht: ['シュート', '少し遠くても、隅へ強く打てる'], pas: ['パス', '球が速く、せまい所を通しても切られにくい'], dri: ['技巧', '寄せられても失わず、「かわす」が決まる'], body: ['強さ', '体で勝つ。奪い合いと競り合いに強い'], def: ['読み', 'パスの通り道へ早く動き、先に触る'] };
const BAD = { spd: ['足が遅い', '競走は不利。足元で受けさせる'], sht: ['シュートが苦手', '近くまで運ぶか、味方に打たせる'], pas: ['パスが苦手', '長いパスは切られやすい。近くへ出す'], dri: ['足元が苦手', '寄せられる前に、早く離す'], def: ['守りが苦手', '奪いに行くと外されやすい。味方に任せる'] };
export function points(p) {
  const e = tilt(p); if (!e) return { good: [], bad: [] }; const l = KEYS.map((k) => [k, e[k]]).sort((a, b) => b[1] - a[1]);
  return { good: l.filter(([, v], i) => v >= (i ? 8 : 5)).slice(0, 2).map(([k]) => GOOD[k === 'def' && bulk(p) >= 0.5 ? 'body' : k]), bad: l.reverse().filter(([, v], i) => v <= (i ? -9 : -5)).slice(0, 2).map(([k]) => BAD[k]) };
}

// ---- 新しく作る選手の形 ----
// 総合は変えずに、1つか2つを伸ばし、ほかを下げる。名前と能力から決めるので、くじの順番は変わらない
const W = { DF: { def: 34, spd: 24, pas: 20, dri: 10, sht: 4 }, MF: { pas: 24, dri: 20, spd: 19, def: 18, sht: 14 }, FW: { sht: 28, spd: 27, dri: 20, def: 12, pas: 9 } };
const pickW = (r, w, no) => { const l = Object.entries(w).filter(([k]) => !no.includes(k)); let u = r.next() * l.reduce((a, x) => a + x[1], 0); for (const [k, v] of l) if ((u -= v) < 0) return k; return l[0][0]; };
export function carve(p) {
  if (p.pos === 'GK') return p; const r = new RNG(hashStr(`shape${p.name}${p.pos}${p.num}${STAT_KEYS.map((k) => p.st[k]).join()}`)); if (r.next() < 0.12) return p; // たまに、くせのない万能型
  const o = overall(p), a = pickW(r, W[p.pos], []), two = r.next() < 0.3 ? pickW(r, W[p.pos], [a]) : null, w = { ...W[p.pos] }; w.def = 14; w.pas = Math.max(16, w.pas); const x = pickW(r, w, [a, two]), y = pickW(r, w, [a, two, x]), add = (k, v) => (p.st[k] = clamp(p.st[k] + v, 12, 99));
  if (two) { add(a, r.int(7, 10)); add(two, r.int(6, 9)); } else add(a, r.int(9, 15)); add(x, -r.int(7, 12)); add(y, -r.int(3, 7));
  return level(p, o, [a, two]);
}
// 総合が o になるまで、長所のほかをならす
export function level(p, o, keep = []) {
  const f = KEYS.filter((k) => !keep.includes(k)); for (let i = 0; i < 160 && overall(p) !== o; i++) { const d = Math.sign(o - overall(p)), k = (i < 100 ? f : KEYS)[i % (i < 100 ? f.length : 5)]; p.st[k] = clamp(p.st[k] + d, 12, 99); } return p;
}
