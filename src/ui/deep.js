// クラブの強化の画面: 運営、施設、コーチ、特別特訓、絆、型の熟練
import { h, btn, coin, dialog, toast, add } from './dom.js';
import { audio } from '../audio/audio.js';
import { FORMATIONS, FORM_LABEL, STYLES, overall } from '../data/teams.js';
import * as C from '../modes/career.js';
import { MIND, mindOf } from '../data/traits.js';
import { face } from './player.js';

const put = (e, ...k) => add(e, k), n0 = (v) => Math.round(v).toLocaleString('ja-JP'), yen = (v) => n0(v) + '万円', mu = (t) => h('p', { class: 'mu sm' }, t);
const h3 = (t, r) => h('div', { class: 'row sp ch3' }, h('h3', null, t), r || '');
export const pips = (n, m = 5) => h('span', { class: 'lv', role: 'img', 'aria-label': `レベル${n}` }, Array.from({ length: m }, (_, i) => h('i', { class: (i < n ? 'on' : '') + (i > 4 ? ' top' : '') })));
const bar = (v, cls = '') => h('i', { class: 'mtr ' + cls }, h('u', { style: { width: Math.max(0, Math.min(100, v * 100)) + '%' } }));
const bits = (t) => t.split('　').map((x) => h('span', null, x)); // 途中で改行させない
const starN = (n) => h('span', { class: 'strs', 'aria-label': `腕前${n}` }, '★'.repeat(n), h('i', null, '★'.repeat(5 - n)));

// ---- クラブの街 ----
// 施設を広げるほど建物が育つ。6段目で、それぞれ特別な姿になる
export function townArt(c) {
  const f = c.fac, G = 112, K = '#17181c', Y = '#ffd23e', R = (x, y, w, hh, c, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${c}" rx="${r}"/>`, P = (d, c, x = '') => `<path d="${d}" fill="${c}" ${x}/>`, O = (x, y, r, c, a = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${a}/>`, line = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  const an = (x, n) => { const t = 18 + n * 9, y = G - t; let s = R(x - 9, y, 18, t, '#2f4a86') + (n > 5 ? line(`M${x} ${y}v-13`, K, 2) + O(x, y - 15, 4, Y) + line(`M${x - 9} ${y - 22}q9 -9 18 0`, Y, 2) : line(`M${x} ${y}v-8`, K, 2)); for (let i = 0; i < n + 1; i++) s += R(x - 6, y + 5 + i * 9, 5, 4, i % 2 ? '#ffe9a3' : '#8fb0ee') + R(x + 1, y + 5 + i * 9, 5, 4, i % 3 ? '#8fb0ee' : '#ffe9a3'); return s; };
  const yt = (x, n) => { const t = 14 + n * 3.4, w = 28 + n * 2.4, y = G - t; let s = R(x - w / 2, y, w, t, '#f4ecd8') + P(`M${x - w / 2 - 3} ${y}L${x} ${y - 13}L${x + w / 2 + 3} ${y}Z`, n > 5 ? Y : '#c8442f') + O(x, y - 4, 3.6, '#fff', `stroke="${K}" stroke-width="1.2"`) + R(x - 3, G - 9, 6, 9, '#7a4a2a'); for (let i = 0; i < Math.min(4, n); i++) s += R(x - w / 2 + 3 + (i % 2) * (w - 12), y + 4 + (i >> 1) * 8, 6, 5, '#8cc7e8'); return s + (n > 5 ? P(`M${x} ${y - 27}l2.300 5 5.400.6-4 3.700 1.100 5.400-4.800-2.700-4.800 2.700 1.100-5.400-4-3.700 5.400-.6z`, Y) : ''); };
  const st = (x, n) => { const w = 38 + n * 6, t = 16 + n * 4.6, y = G - t; let s = P(`M${x - w / 2} ${y}Q${x} ${y - 8} ${x + w / 2} ${y}L${x + w / 2 - 6} ${G}H${x - w / 2 + 6}Z`, '#e9ebe6') + P(`M${x - w / 2} ${y}Q${x} ${y - 8} ${x + w / 2} ${y}Q${x} ${y + 9} ${x - w / 2} ${y}Z`, '#3f9a43'); for (let i = 0; i < 3 + n; i++) { const u = x - w / 2 + 9 + (i * (w - 18)) / (2 + n); s += line(`M${u} ${y + 9}V${G - 2}`, c.kit.c1, 2.6); } if (n > 2) for (const k of [-1, 1]) s += line(`M${x + (k * w) / 2} ${y}v${-8 - n * 2}`, K, 2) + R(x + (k * w) / 2 - 4, y - 12 - n * 2, 8, 5, '#fff4b8', 1); return s + (n > 5 ? P(`M${x - w / 2 - 4} ${y + 1}Q${x} ${y - 46} ${x + w / 2 + 4} ${y + 1}Q${x} ${y - 24} ${x - w / 2 - 4} ${y + 1}Z`, '#fff') + O(x, y - 24, 4, Y) : ''); };
  const tr = (x, n) => { const w = 26 + n * 2.6; let s = P(`M${x - w / 2} ${G}l5 -11h${w - 10}l5 11z`, '#54b04b') + line(`M${x} ${G - 11}V${G}`, '#dff5d6', 1.2) + line(`M${x - 6} ${G - 11}v-9h12v9`, '#fff', 2); for (let i = 0; i < n - 1 && i < 4; i++) s += P(`M${x - w / 2 + 6 + i * 6} ${G - 2}l2.200 -6 2.200 6z`, '#ff8a2b'); return s + (n > 5 ? `<path d="M${x - w / 2 - 2} ${G}Q${x} ${G - 62} ${x + w / 2 + 2} ${G}Z" fill="#bfe6ff" fill-opacity=".42" stroke="#fff" stroke-width="1.800"/>` : ''); };
  const md = (x, n) => { const w = 26 + n * 2, t = 11 + n * 2.4, y = G - t; let s = R(x + w / 2 - 8, y - 14 - n * 2.4, 5, 22 + n * 2.4, '#a6523c') + R(x - w / 2, y, w, t, '#fff8ea') + P(`M${x - w / 2 - 4} ${y}Q${x} ${y - 7} ${x} ${y - 13}Q${x} ${y - 7} ${x + w / 2 + 4} ${y}Z`, '#2e5a5a') + R(x - 7, G - 10, 14, 6, '#2456a8') + `<path d="M${x - 3} ${G - 5}q1.500-1.500 0-3M${x} ${G - 5}q1.500-1.500 0-3M${x + 3} ${G - 5}q1.500-1.500 0-3" stroke="#fff" fill="none"/>`; for (let i = 0; i < n; i++) s += O(x + w / 2 - 5 + (i % 2 ? 3 : -2) - i, y - 20 - n * 2.4 - i * 5, 2.6 + i * 0.7, '#fff', 'fill-opacity=".75"'); return s + (n > 5 ? O(x, y - 15, 3, Y) : ''); };
  const sh = (x, n) => { const w = 25, fl = Math.min(3, 1 + (n >> 1)), y = G - fl * 14; let s = ''; for (let i = 0; i < fl; i++) { const q = G - (i + 1) * 14; s += R(x - w / 2, q, w, 14, i % 2 ? '#ffe0a8' : '#ffd08a') + Array.from({ length: 5 }, (_, j) => R(x - w / 2 - 1 + j * 5.4, q, 5.4, 5, j % 2 ? '#fff' : '#d1477a')).join('') + R(x - 8, q + 7, 6, 5, '#7fc3e6') + R(x + 2, q + 7, 6, 5, '#7fc3e6'); } return s + (n > 5 ? line(`M${x - 13} ${y}q13 -16 26 0`, '#c8302a', 3) + O(x, y - 9, 4.5, '#ff4b34') + O(x - 9, y - 4, 3, Y) + O(x + 9, y - 4, 3, Y) : ''); };
  const sc = (x, n) => { const r = 6 + n * 1.5, y = G - r - 9; return line(`M${x} ${G}v-9M${x - 7} ${G}h14`, K, 2.6) + O(x, y, r, n > 5 ? '#ffb01f' : '#2f8fd0') + P(`M${x - r * 0.6} ${y - r * 0.4}q${r * 0.5} ${-r * 0.5} ${r} 0q${-r * 0.2} ${r * 0.6} ${-r * 0.7} ${r * 0.5}zM${x} ${y + r * 0.3}q${r * 0.6} 0 ${r * 0.4} ${r * 0.5}z`, '#eaf7dc') + (n > 3 ? `<ellipse cx="${x}" cy="${y}" rx="${r + 5}" ry="${r * 0.4}" fill="none" stroke="#fff" stroke-width="1.600" transform="rotate(-18 ${x} ${y})"/>` + P(`M${x + r + 1} ${y - r * 0.6}l7-2-4 6z`, '#fff') : ''); };
  return h('div', { class: 'town', role: 'img', 'aria-label': `施設の合計レベル${Object.values(f).reduce((a, b) => a + b, 0)}`, html: `<svg viewBox="0 0 360 124" aria-hidden="true"><defs><linearGradient id="tsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fa9e0"/><stop offset="1" stop-color="#d6efff"/></linearGradient></defs><rect width="360" height="124" fill="url(#tsky)"/><circle cx="318" cy="22" r="10" fill="#fff3b0"/><path d="M0 92Q60 58 128 88T250 80T360 86V124H0Z" fill="#8cc98a"/><rect y="${G}" width="360" height="12" fill="#5a9a4e"/><rect y="${G + 4}" width="360" height="8" fill="#6d6f78"/>${an(20, f.an)}${yt(63, f.yt)}${st(138, f.st)}${tr(211, f.tr)}${md(259, f.md)}${sh(301, f.sh)}${sc(337, f.sc)}</svg>` });
}

// ---- 運営 ----
export function townView({ app, c, body, redraw }) {
  const d = app.data, r = C.fanRank(c), lo = C.FAN[r - 1][0], nx = C.FAN[r], give = (n) => { if (d.coins < n || n <= 0) return; d.coins -= n; c.money += n; app.save(); audio.play('coin'); toast(`${yen(n)}を資金に入れた`); redraw(); };
  put(body, h('div', { class: 'nums' }, [[n0(c.money) + '万', '資金'], [n0(C.wages(c) + C.coachPay(c)) + '万', '1年の人件費'], [Math.round(c.trust), 'フロントの信頼']].map(([v, l]) => h('div', null, h('b', { style: 'font-size:clamp(15px,5vw,21px)' }, v), h('span', null, l)))),
    c.money < 0 ? h('p', { class: 'warn' }, '資金が赤字。獲得も特訓もできない。来年の開幕までに戻せないと、フロントの信頼が20下がる') : '',
    h3('今年のスポンサー'), sponsor(app, c, redraw),
    h3('ファン'), h('div', { class: 'fans' }, h('p', null, h('b', null, n0(c.fans)), '人', h('em', null, C.fanName(c))), bar(nx ? (c.fans - lo) / (nx[0] - lo) : 1), h('small', null, `入場料 +${Math.round((C.fanGate(c) - 1) * 100)}%${nx ? `　${n0(nx[0])}人で「${nx[1]}」` : ''}`)), mu('勝つこと、珍しい決まり手、名手の加入、クラブの店で増える'),
    h3('コインを資金に入れる', coin(d.coins)), mu('ほかのモードで集めたコインも使える。1コインが1万円になる'), h('div', { class: 'two' }, btn('btn sm sub', '100コイン', () => give(100), { disabled: d.coins < 100 }), btn('btn sm sub', '1000コイン', () => give(1000), { disabled: d.coins < 1000 })));
}
function sponsor(app, c, redraw) {
  const card = (k, on) => { const s = C.SPON[k], v = C.sponPay(c, k); return h(on ? 'div' : 'button', { class: 'spon' + (on ? ' on' : ''), ...(on ? {} : { type: 'button', onclick: () => { audio.play('tap'); dialog({ title: s.name, body: [h('p', null, `契約金${yen(v.base)}を、いますぐ受け取る。`), v.per ? h('p', null, `${s.t}、${yen(v.per)}が入る。`) : '', h('p', { class: 'mu sm' }, '1年間は変えられない')], actions: [{ label: 'やめる', cls: 'sub' }, { label: '契約する', snd: 'ok', fn: () => { if (C.pickSpon(c, k)) { app.save(); audio.play('coin'); toast(`${s.name}と契約した`); redraw(); } } }] }); } }) }, h('b', null, s.name), h('span', null, v.per ? `${s.t} ${yen(v.per)}` : s.t), h('em', null, on ? `受け取った額 ${yen(c.spon.got)}` : `契約金 ${yen(v.base)}`)); };
  return c.spon.k ? card(c.spon.k, 1) : [mu('1社を選ぶ。選ばないままリーグ戦に出ると、契約金の多い会社に決まる'), h('div', { class: 'spons' }, c.spon.list.map((k) => card(k)))];
}

// ---- クラブの色 ----
const partText = (x) => (x.coach ? `コーチ「${C.COACH[x.coach].name}」` : x.spon ? `スポンサー ${x.spon.map((k) => C.SPON[k].name).join('・')}` : x.t);
// 道の中身: そろえる部品と、いまと次の効き目。4段目からは資金で極める
function wayDialog(app, c, w, done) {
  const W = C.WAY[w], lv = C.wayLv(c, w), l = C.parts(c, w), n = C.count(c, w), next = C.WAY_AT[lv], can = C.canDeepen(c, w), v = can ? C.deepCost(c, w) : 0, fx = (n) => [h('span', null, W.t(n)), h('span', null, W.out(n))];
  dialog({ title: W.name, cls: 'tall', body: [h('div', { class: 'cwl' }, h('p', null, h('small', null, lv ? `いま ${lv}段` : 'まだ深まっていない'), lv ? fx(lv) : ''), lv < 5 ? h('p', { class: 'nx' }, h('small', null, `${lv + 1}段になると`), fx(lv + 1)) : ''),
    h('p', { class: 'mu sm' }, can ? '条件はそろった。ここからは資金で極める。極めた分は、方針を変えても1〜2段残る' : lv >= 5 ? 'これ以上ないところまで極めた' : lv >= 3 ? '' : `あと${next - n}つそろうと${lv + 1}段。いまは${n}つ`), h('ul', { class: 'cwp' }, l.map((x) => h('li', { class: x.ok ? 'on' : '' }, partText(x))))],
    actions: [{ label: '閉じる', cls: 'sub' }, ...(can ? [{ label: `${lv + 1}段へ　${yen(v)}`, snd: 'ok', fn: () => { if (C.deepen(c, w)) { app.save(); audio.play('win'); toast(`「${W.name}」を${lv + 1}段目まで極めた`); done(); } else { audio.play('no'); toast(`あと${yen(v - c.money)}足りない`); } } }] : [])] });
}
const wayBox = (app, c, redraw) => h('div', { class: 'cw' }, h3('クラブの色', h('span', { class: 'mu sm' }, '施設の形、コーチ、スポンサー、先発がそろうと深まる')), Object.entries(C.WAY).map(([w, W]) => { const lv = C.wayLv(c, w), n = C.count(c, w); return h('button', { type: 'button', class: 'cwr w-' + w + (lv ? ' on' : ''), onclick: () => { audio.play('tap'); wayDialog(app, c, w, redraw); } }, h('b', null, W.name), pips(lv), h('small', null, lv ? W.t(lv) : `条件 ${n}/2`)); }));
// 施設の形: 2つから1つ。どちらの道に入るかと、いまの深さを並べて見せる
function formDialog(app, c, k, done) {
  const now = C.formOf(c, k), v = C.formCost(c, k), close = dialog({ title: `${C.FAC[k].name}の形`, cls: 'tall', body: [h('p', { class: 'mu sm' }, now ? `建て替えの費用は${yen(v)}` : '1つを選ぶ。あとから、費用をかけて建て替えられる'), h('div', { class: 'stylist' }, Object.entries(C.FORM[k]).map(([x, f]) => h('button', { type: 'button', class: x === now ? 'on' : '', onclick: () => { if (x === now) return close(); if (C.setForm(c, k, x)) { app.save(); audio.play('ok'); toast(`${C.FAC[k].name}を「${f.name}」にした`); close(); done(); } else { audio.play('no'); toast(`あと${yen(v - c.money)}足りない`); } } }, h('b', null, f.name), h('span', null, f.t), h('small', { class: 'cwt w-' + f.w }, `${C.WAY[f.w].name}　条件 ${C.count(c, f.w)}つ`))))], actions: [{ label: now ? 'やめる' : 'あとで選ぶ', cls: 'sub' }] });
}

const formLine = (app, c, k, redraw) => { const x = C.formOf(c, k), f = x && C.FORM[k][x]; return h('button', { type: 'button', class: 'cwf' + (f ? ' w-' + f.w : ' raw'), onclick: () => { audio.play('tap'); formDialog(app, c, k, redraw); } }, h('span', null, h('b', null, f ? f.name : '形を選ぶ'), h('small', null, f ? f.t : `「${C.FORM[k].a.name}」か「${C.FORM[k].b.name}」`)), h('em', null, f ? '変える' : '無料')); };

// ---- 施設 ----
export function buildView({ app, c, body, redraw }) {
  put(body, townArt(c), wayBox(app, c, redraw), h('div', { class: 'facs' }, Object.entries(C.FAC).map(([k, f]) => {
    const lv = c.fac[k], cost = f.cost[lv], end = lv >= C.FAC_MAX, last = lv === C.FAC_MAX - 1;
    return h('div', { class: 'fac2' + (end ? ' max' : '') }, h('div', null, h('b', null, C.facName(c, k)), pips(lv, C.FAC_MAX)), h('p', null, f.note), h('p', { class: 'fxl' }, h('span', null, bits(f.fx(lv))), end ? '' : [h('i', null, '→'), h('b', null, bits(f.fx(lv + 1)))]),
      end ? h('em', null, '完成') : btn('btn sm', [last ? h('small', null, "最後の段") : '', `${n0(cost)}万`], () => { const go = () => { if (C.build(c, k)) { app.save(); audio.play(last ? 'win' : 'up'); if (last) audio.play('roar'); toast(last ? `「${f.top}」が完成した` : `${f.name}がレベル${c.fac[k]}になった`); redraw(); if (c.fac[k] === C.FORM_AT) formDialog(app, c, k, redraw); } }; last ? dialog({ title: f.top, body: `${f.name}を、世界に1つの建物に生まれ変わらせます。費用は${yen(cost)}です。`, actions: [{ label: 'やめる', cls: 'sub' }, { label: '建てる', fn: go }] }) : go(); }, { disabled: c.money < cost }), lv === C.FORM_AT - 1 ? h('p', { class: 'cwn' }, '次の段で、形を選べる') : lv >= C.FORM_AT ? formLine(app, c, k, redraw) : '');
  })));
}

// ---- コーチ ----
export function staffView({ app, c, body, redraw }) {
  const seats = C.coachSeats(c), full = c.coach.length >= seats, line = (x, right) => h('div', { class: 'cch' }, face({ look: x.look, pos: 'MF' }, 46, { bg: '#d9dcd4' }), h('span', null, h('small', null, C.COACH[x.k].name, starN(x.lv)), h('b', null, x.name), h('small', null, C.COACH[x.k].note), h('small', { class: 'mu' }, `年俸${yen(C.coachWage(x))}${x.ob ? '　クラブの元選手' : ''}`)), right);
  put(body, h3('いまのコーチ', h('span', { class: 'mu sm' }, `${c.coach.length}/${seats}人`)), c.coach.map((x) => line(x, btn('btn sm sub', '別れる', () => dialog({ title: `${x.name}と別れますか？`, body: '今年はもう呼び戻せません。', actions: [{ label: 'やめる', cls: 'sub' }, { label: '別れる', fn: () => { C.fire(c, x.id); app.save(); redraw(); } }] })))), c.coach.length ? '' : mu('まだいない。下の候補から迎えよう'), seats < 3 ? mu(`練習場をレベル${seats < 2 ? 3 : 5}にすると、席が増える`) : '',
    h3('今年の候補'), C.coachPool(c).map((x) => { const v = C.coachFee(x); return line(x, btn('btn sm', `${n0(v)}万`, () => { if (C.hire(c, x.id)) { app.save(); audio.play('coin'); toast(`${x.name}を迎えた`); redraw(); } }, { disabled: full || c.money < v, aria: `${x.name}を${yen(v)}で迎える` })); }), mu('コーチは毎年、腕を上げることがある。長く活躍した選手は、引退したあとコーチの候補になる'));
}

// ---- 特別特訓 ----
export function projDialog(app, c, p, k, done) {
  const J = C.PROJ[k], v = C.projCost(p, k), len = C.projLen(c, p), start = (x) => { if (c.money < v) { audio.play('no'); return toast(`あと${yen(v - c.money)}足りない`); } if (C.startProj(c, p, k, x)) { app.save(); audio.play('ok'); toast(`${p.name}が特別特訓を始めた`); done(); } };
  if (C.proj1(c)) { audio.play('no'); return toast(`特別特訓は、同時に${C.projSeats(c)}人まで`); }
  const t = `リーグ戦${len}試合で終わる。費用は${yen(v)}。そのあいだも試合に出られる`;
  if (!J.list) return dialog({ title: `${p.name}「${J.name}」`, body: `${J.note}。${t}。`, actions: [{ label: 'やめる', cls: 'sub' }, { label: '始める', snd: 'ok', fn: () => start() }] });
  const close = dialog({ title: J.name, cls: 'tall', body: [h('p', { class: 'mu sm' }, t), h('div', { class: 'stylist' }, J.list(p).map(([x, l]) => h('button', { type: 'button', onclick: () => { close(); start(x); } }, h('b', null, l))))], actions: [{ label: 'やめる', cls: 'sub' }] });
}
export function projView({ app, c, body, redraw }) {
  const by = (id) => c.squad.find((p) => p.id === id), ps = (q) => by(q.id);
  put(body, h3('取り組み中', h('span', { class: 'mu sm' }, `${c.proj.length}/${C.projSeats(c)}人`)), c.proj.filter(ps).map((q) => h('div', { class: 'cch' }, face(ps(q), 46), h('span', null, h('small', null, C.PROJ[q.k].name), h('b', null, ps(q).name), bar(1 - q.left / 3)), h('strong', null, `あと${q.left}試合`))), c.proj.length ? '' : mu('いまは、だれもしていない'), c.fac.tr < 4 ? mu('練習場をレベル4にすると、同時に2人が取り組める') : '',
    h3('特別特訓の種類'), Object.entries(C.PROJ).map(([k, J]) => { const l = c.squad.filter((p) => J.ok(p) && !C.inProj(c, p.id) && (!J.list || J.list(p).length)); return h('div', { class: 'fac2' }, h('div', null, h('b', null, J.name)), h('p', null, J.note), btn('btn sm sub', '選手を選ぶ', () => { const close = dialog({ title: J.name, cls: 'tall', body: l.sort((a, b) => c.order.includes(b.id) - c.order.includes(a.id) || overall(b) - overall(a)).map((p) => h('button', { class: 'pl f5', type: 'button', onclick: () => { close(); projDialog(app, c, p, k, redraw); } }, h('span', { class: overall(p) > 99 ? 'ov2 o100' : 'ov2' }, overall(p)), face(p, 40), h('span', null, h('b', null, p.name), h('small', null, k === 'pot' ? `伸びしろ${C.room(p)}　${p.lim || 0}/3回` : `${p.age}歳`)), h('b', { class: 'pr' }, `${n0(C.projCost(p, k))}万`))), actions: [{ label: 'やめる', cls: 'sub' }] }); }, { disabled: !l.length || C.proj1(c) })); }));
}

// ---- 絆 ----
const bondRow = (x) => { const a = C.BOND_AT, top = x.lv > 2; return h('div', { class: 'bnd b' + x.lv }, h('span', { class: 'two2' }, face(x.a, 40), face(x.b, 40)), h('span', null, h('b', null, `${x.a.name}と${x.b.name}`), top ? h('small', null, 'これ以上ない2人') : bar((x.v - a[x.lv]) / (a[x.lv + 1] - a[x.lv]), 'hot')), h('em', null, C.BOND[x.lv])); };
export function bondView({ c, body }) {
  const l = C.bonds(c); put(body, h('p', { class: 'mu sm', style: 'margin:8px 0' }, 'いっしょに先発するほど深まり、得点と助けの2人は一気に近づく。深まった2人のパスは、正確で奪われにくくなる'), l.length ? l.slice(0, 24).map(bondRow) : mu('まだいない。同じ顔ぶれで試合を重ねよう'));
}
export const bondsOf = (c, p) => { const l = C.bonds(c, p.id).slice(0, 3); return l.length ? [h('h3', null, '絆'), l.map(bondRow)] : ''; };

// ---- 型の熟練 ----
export function typeView({ c, body }) {
  const m = C.masLv, row = (n, sub, v, on) => { const lv = m(v), a = [0, ...C.MASTER]; return h('div', { class: 'typ' + (on ? ' on' : '') }, h('span', null, h('b', null, n), h('small', null, sub)), h('span', null, pips(lv), lv < 5 ? bar(((v || 0) - a[lv]) / (a[lv + 1] - a[lv]), 'xp') : h('small', null, '極めた'))); };
  const f = 0.3 * C.formLv(c), i = C.facInfo(c.fac.an), b = C.bondUp(c);
  put(body, h('div', { class: 'plusb' }, h('span', null, '試合での上乗せ'), h('b', null, `+${C.plus(c).toFixed(1)}`), h('small', null, `陣形 ${f.toFixed(1)}　${C.styleUp(c) ? `持ち味 ${C.styleUp(c).toFixed(1)}　` : ''}情報室 ${i.toFixed(1)}　絆 ${b.toFixed(1)}`)), mu('同じ型で戦うほど深まる。変えても、いままでの分はなくならない'),
    h3('陣形', h('span', { class: 'mu sm' }, 'レベルごとに戦力+0.3')), Object.keys(FORMATIONS).map((k) => row(k, FORM_LABEL[k], c.mas.f[k], k === c.form)),
    h3('持ち味', h('span', { class: 'mu sm' }, 'レベルごとに効き目+5%（万能は戦力+0.2）')), Object.entries(STYLES).map(([k, v]) => row(v.name, v.play, c.mas.s[k], k === (c.style || 'all'))));
}

// ---- 試合のあと ----
export const deepList = (d) => { const l = [...d.bond.map(([a, b, n]) => [`${a}と${b}`, `「${C.BOND[n]}」になった`]), ...d.mas.map(([t, n]) => [t, `熟練レベル${n}`]), ...d.proj.map((x) => [x.name, x.t])]; return [l.length ? h('ul', { class: 'lst', style: 'margin-bottom:8px' }, l.map(([a, b]) => h('li', null, h('b', null, a), h('span', { class: 'upn' }, b)))) : '', d.fans ? h('p', { class: 'sm fanl' }, `ファン ${d.fans > 0 ? '+' : '−'}${n0(Math.abs(d.fans))}人`) : '']; };
export const mindLine = (p) => { const m = MIND[mindOf(p)]; return h('p', { class: 'mind' }, h('b', null, m.name), m.note); };
