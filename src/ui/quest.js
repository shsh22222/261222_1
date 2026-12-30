// やり込みの画面: 今年の縛り、この先の目標、重さとクラブの記録
import { h, btn, coin, dialog, toast, icon, shirt } from './dom.js';
import { audio } from '../audio/audio.js';
import * as C from '../modes/career.js';
import { DAN, OVER, WAZA, danOf, danSum, setWaza, wazaAim, wazaBy } from '../modes/waza.js';

const n0 = (v) => Math.round(v).toLocaleString('ja-JP'), h3 = (t, r) => h('div', { class: 'row sp ch3' }, h('h3', null, t), r || '');
const TOP = { 1: '日本一', w: '世界一', '-3': '天空リーグ優勝' }, top = (s) => TOP[s] || `${C.DIV_NAME[s]}優勝`;
const heavy = (w, on) => h('b', { class: 'qsw' + (on ? ' on' : '') }, h('small', null, '重さ'), w);
const row = (k, body, right, fn) => h(fn ? 'button' : 'div', { class: 'qsr', ...(fn ? { type: 'button', onclick: () => { audio.play('tap'); fn(); } } : {}) }, h('span', { class: 'qsk' }, k), h('span', { class: 'qst' }, body), right || (fn ? icon('next', 16, 3.4) : ''));

// ---- この先の目標 ----
// 道のりの次の1段。登りきったら、縛りを重くして記録を伸ばす
const PATH = ['up4', 'first', 'far', 'world', 'sky'];
const stage = (c) => (c.div === -3 ? -3 : c.div < 0 && c.far.n ? 'w' : c.div);
function heavier(c) { const s = stage(c), b = c.q.best[s]; return { t: b ? `重さ${b.w + 1}以上で${top(s)}` : `縛りを付けて${top(s)}`, sub: b ? `いまの記録は${b.w}` : '', w: 1 }; }
export function aims(c) {
  const D = (id) => C.DREAMS.find((x) => x.id === id), open = (id) => D(id) && !c.dream[id], as = (id) => { const d = D(id), p = d.at?.(c); return { t: d.name, sub: p ? `${Math.min(...p)}/${p[1]}` : '', v: d.coins }; };
  const l = [], p = PATH.find(open); if (p) l.push(as(p)); if (c.season > 1 || c.div < 5) l.push(heavier(c));
  // 残りは、いまの舞台で手が届くものを年ごとに2つ
  const ok = { foe: 1, cup: c.div > 0, two: c.div === 1, home: c.div === 1, qyoung: c.div === 1, qpass: c.div === 1, qmany: c.div === 1, qw8: c.div === 1 && c.dream.first, far0: c.div === 0, far1: c.div === -1, far2: c.div === -2, wtwo: c.div === -2, qstar: c.div < 0 && c.div > -3, qsame: c.div < 0 && c.div > -3, whome: c.div < 0 && c.div > -3, qw12: c.far.n, sky3: c.div === -3 && c.dream.sky, qw20: c.dream.sky, qform: c.dream.first, qways: c.dream.first, mas5: 1, ob: c.season > 6, goal50: c.season > 4, bond3: 1, fac1: c.div < 2, home85: c.season > 5, lv4: c.div === 1, all: c.div === 1, run3: c.div === 1, wrun3: c.far.n };
  const rest = Object.keys(ok).filter((k) => ok[k] && open(k)); for (let i = 0; i < Math.min(2, rest.length); i++) l.push(as(rest[(c.season + i * Math.ceil(rest.length / 2)) % rest.length])); return l;
}

// ---- 試合の画面。「今年の目標」のすぐ下に並ぶ ----
export function questRows({ app, c, redraw, go }) {
  const q = c.q, keep = C.kept(c), risk = C.risk(c), f = C.nextFixture(c), a = aims(c)[0], ch = C.chase(c), out = [];
  const lv = app.data.set.level, w = wazaAim(app.data, lv); out.push(row('この試合', w ? [w.t, h('small', null, `${DAN[lv + 1]}へ`)] : 'この強さの技は、すべて決めた。一段上の相手で、次の段へ', '', () => wazaPick(app, redraw)));
  if (q.on.length) out.push(row('縛り', q.on.map((k) => h('span', { class: 'qsy' + (!keep.includes(k) ? ' off' : risk.includes(k) && C.bound(c, f) ? ' ng' : '') }, C.yokeName(c, k))), heavy(C.weight(c), 1), () => yokeInfo(app, c, redraw, go)));
  if (ch) out.push(row('記録', ch));
  out.push(row('この先', [a.t, a.sub ? h('small', null, a.sub) : ''], '', () => go('office', { sub: 'way' })));
  return [h('div', { class: 'qs' }, out), C.canYoke(c) ? btn('btn sm sub bold', q.on.length ? '縛りを選び直す' : '縛りを付けて戦う', () => pick(app, c, redraw)) : ''];
}
function yokeInfo(app, c, redraw, go) {
  const risk = C.risk(c), bad = c.q.y.bad;
  dialog({ title: '今年の縛り', cls: 'tall', body: [h('ul', { class: 'lst' }, c.q.on.map((k) => h('li', null, h('span', null, h('b', null, C.yokeName(c, k)), h('br'), C.YOKE[k].t), h('b', { class: k in bad ? 'mu' : risk.includes(k) ? 'qsng' : '' }, k in bad ? `第${bad[k]}節で外れた` : risk.includes(k) ? 'いまの編成だと外れる' : `重さ${C.YOKE[k].w}`)))), note()],
    actions: [...(C.canYoke(c) ? [{ label: '選び直す', cls: 'sub', fn: () => pick(app, c, redraw) }] : risk.length ? [{ label: '編成を直す', fn: () => go('squad') }] : []), { label: '閉じる', cls: 'sub' }] });
}
const note = () => h('p', { class: 'mu sm', style: 'margin-top:8px' }, '優勝すると、守れた縛りの重さが記録に残り、記録を伸ばした分だけコインがもらえる。守れた重さ1ごとに、リーグ賞金も5%増える。全国杯では自由に戦える。外れても、失うものはない');
// 開幕前に、縛りを選ぶ
function pick(app, c, done) {
  let on = (c.q.on.length ? c.q.on : (c.q.last || []).filter((k) => C.yokeOk(c, k))).slice(); const s = stage(c), goal = s === 'w' ? c.div : s, best = c.q.best[s]?.w, sum = h('div', { class: 'qsm' }), box = h('div', { class: 'qsl' });
  const draw = () => {
    const w = C.yokeW(on); sum.replaceChildren(heavy(w, w > 0), h('span', null, best ? `${top(s)}の記録は重さ${best}` : `${top(goal)}をめざす`, h('small', null, '「超一流」より上の強さで戦うと、さらに重くなる')));
    box.replaceChildren(...C.YOKES.map((k) => { const Y = C.YOKE[k], ok = C.yokeOk(c, k), x = on.includes(k); return h('button', { type: 'button', class: (x ? 'on' : '') + (ok ? '' : ' no'), 'aria-pressed': String(x), onclick: () => { if (!ok) { audio.play('no'); return toast(Y.no); } audio.play('tap'); on = x ? on.filter((q) => q !== k) : [...on.filter((q) => q !== Y.x), k]; draw(); } }, heavy(Y.w, x), h('span', null, h('b', null, C.yokeName(c, k)), h('small', null, ok ? Y.t + (Y.hand ? '。すべて自分の手で戦う' : '') : Y.no))); }));
  }; draw();
  dialog({ title: `${c.season}年目の縛り`, cls: 'tall qsd', body: [sum, box, note()], actions: [{ label: 'やめる', cls: 'sub' }, { label: '決める', snd: 'ok', fn: () => { C.setYoke(c, on); if (c.q.on.length) C.pickQ(c, C.autoPick); app.save(); toast(c.q.on.length ? `重さ${C.yokeW(c.q.on)}で1年を戦う` : '縛りなしで戦う'); done(); } }] });
}
// 結果だけ見ると外れる縛り
export const skipNote = (c, f) => { const l = C.bound(c, f) ? C.kept(c).filter((k) => C.YOKE[k].hand) : []; return l.length ? `縛りの「${l.map((k) => C.yokeName(c, k)).join('」「')}」は外れます。` : ''; };
export const offLine = (c, o) => (o.quest?.length ? h('p', { class: 'mu sm', style: 'margin-bottom:8px' }, `縛りの「${o.quest.map((k) => C.yokeName(c, k)).join('」「')}」が外れた`) : '');

// ---- 技の段 ----
const dans = (n) => h('span', { class: 'qsn' + (n ? ' on' : '') }, DAN[n]);
export const wazaList = (d, cur, fn) => h('div', { class: 'qsl' }, WAZA.map((w) => h(fn ? 'button' : 'div', { ...(fn ? { type: 'button', onclick: () => fn(w.id) } : {}), class: w.id === cur ? 'on' : '' }, dans(danOf(d, w.id)), h('span', null, h('b', null, w.name), h('small', null, w.t, h('br'), w.tip)))));
function wazaPick(app, redraw) {
  const d = app.data, lv = d.set.level; const close = dialog({ title: '技の段', cls: 'tall', body: [h('p', { class: 'mu sm', style: 'margin-bottom:8px' }, `1試合の中で決めて、負けずに終えると、相手の強さが段になる。いまの強さなら${DAN[lv + 1]}。押した技が、次の試合のねらいになる`), wazaList(d, wazaAim(d, lv)?.id, (id) => { if (danOf(d, id) > lv) { audio.play('no'); return toast(`${DAN[lv + 1]}は決めた。上の段は、もっと強い相手から`); } audio.play('ok'); d.wz ||= { dan: {} }; d.wz.aim = id; app.save(); close(); redraw(); })], actions: [{ label: '閉じる', cls: 'sub' }] });
}
export const wazaCard = (d) => h('div', { class: 'card' }, h('div', { class: 'row sp' }, h('h3', null, '技の段'), h('b', null, `合わせて${danSum(d)}段`)), wazaList(d));
export const wazaLine = (res) => { const w = res.waza && wazaBy(res.waza.id); return w ? h('p', { class: 'sm qsz' }, `ねらいの技「${w.name}」　${res.waza.got >= w.n ? (res.diff < 0 ? 'できた。負けると段にはならない' : 'できた') : `${res.waza.got}/${w.n}`}`) : ''; };
// 「神」の上の段を選ぶ
export const overPick = (app) => { const n = app.data.rec.over || 0; return app.data.rec.lv6 && app.data.set.level === 6 ? h('div', { class: 'qso' }, h('b', null, '「神」の上の段'), h('div', null, [['そのまま'], ...OVER].slice(0, n + 2).map(([t], i) => btn((app.over || 0) === i ? 'on' : '', t, (e) => { app.over = i; for (const x of e.currentTarget.parentNode.children) x.classList.remove('on'); e.currentTarget.classList.add('on'); })))) : ''; };

// ---- 1年のまとめ ----
export function yearCard(c, v) {
  const q = v.q; if (!q || !(q.k.length || q.lost.length || q.top.length || q.rec.length)) return ''; const nm = (l) => l.map((k) => C.yokeName({ ...c, q: { ...c.q, f: q.f || c.q.f, s: q.s || c.q.s } }, k)).join('、');
  return h('div', { class: 'card' }, h('h3', null, q.k.length || q.top.length ? '縛りと記録' : 'クラブの記録'), h('ul', { class: 'lst' }, q.k.length ? h('li', null, h('span', null, `守りとおした縛り　${nm(q.k)}`), h('b', null, `重さ${C.yokeW(q.k)}`)) : '', q.add ? h('li', null, h('span', null, '縛りの賞金'), h('b', null, `+${n0(q.add)}万円`)) : '',
    q.top.map((s) => h('li', { class: 'mine' }, h('span', null, `新記録　${top(s)}`), h('b', null, `重さ${q.w}`))), q.coins ? h('li', null, h('span', null, 'もらったコイン'), coin(q.coins)) : '', q.lost.length ? h('li', null, h('span', { class: 'mu' }, `外れた縛り　${nm(q.lost)}`), '') : '',
    q.rec.map(([k, a, b]) => h('li', null, h('span', null, `クラブ新記録　${C.REC[k][0]}`), h('b', null, `${b} → ${a}`)))));
}

// ---- 歩み ----
export function questWay(c) {
  const D = C.DREAMS, A = aims(c), done = D.filter((x) => c.dream[x.id]), rest = D.filter((x) => !c.dream[x.id]), li = (x) => h('li', { class: c.dream[x.id] ? 'mine' : '' }, h('span', null, x.name), h('b', null, c.dream[x.id] ? `${c.dream[x.id]}年目に達成` : `${n0(x.coins)}枚`)), fold = (t, l) => (l.length ? h('details', { class: 'qsf' }, h('summary', null, t), h('ul', { class: 'lst' }, l.map(li))) : '');
  const B = Object.entries(c.q.best).sort((a, b) => order(a[0]) - order(b[0])), R = Object.entries(C.REC).filter(([k]) => c.q.rec[k]);
  return [h3('次にねらう', h('span', { class: 'mu sm' }, `かなえた夢 ${done.length}/${D.length}`)), h('ul', { class: 'lst' }, A.map((x) => h('li', null, h('span', null, x.t, x.sub ? h('small', { class: 'mu', style: 'display:block' }, x.sub) : ''), x.v ? coin(x.v) : heavy('＋')))), fold('まだかなえていない夢', rest), fold('かなえた夢', done),
    B.length ? [h3('重さの記録'), h('ul', { class: 'lst' }, B.map(([s, x]) => h('li', null, h('span', null, h('b', null, top(s)), h('small', { class: 'mu', style: 'display:block' }, `${x.s}年目　${x.k.map((k) => (typeof C.YOKE[k].name === 'string' ? C.YOKE[k].name : { form: '年の陣形', style: '年の持ち味' }[k])).join('、') || '相手の強さだけ'}`)), heavy(x.w, 1))))] : '',
    R.length ? [h3('クラブの記録'), h('ul', { class: 'lst' }, R.map(([k, [t, u]]) => h('li', null, h('span', null, t), h('b', null, `${c.q.rec[k][0]}${u}`, h('small', { class: 'mu' }, `　${c.q.rec[k][1]}年目`)))))] : ''];
}
const order = (s) => (s === 'w' ? -2.5 : +s);

// ---- もう1つのクラブ ----
export function altView(app) {
  const d = app.data, x = d.alt; if (!x && !C.lawOk(d)) return ''; const lawName = (c) => (C.LAW[c.q?.law] ? `　家訓「${C.LAW[c.q.law]}」` : '');
  if (x) return [h3('もう1つのクラブ'), h('div', { class: 'qsa' }, shirt(x.kit, 46), h('span', null, h('b', null, x.name), h('small', null, `${x.season}年目　${C.DIV_NAME[x.div]}${lawName(x)}`)), btn('btn sm', '率いる', () => { C.swapClub(d); app.sel = null; app.save(); app.go('club'); toast(`${d.club.name}を率いる`); }, { snd: 'ok' }))];
  const go = (law) => app.go('create', { law }), T = { home: '下部組織の出身を5人使う年を重ねる', nostar: '世界の名手に頼らずに頂点をめざす', nobuy: 'よそから選手を迎えず、育てて勝つ', form: '毎年変わる陣形で戦う' };
  return [h3('もう1つのクラブ'), h('p', { class: 'mu sm' }, 'いまのクラブはそのまま残り、いつでも戻れる。家訓を決めると、その縛りが毎年かならず付く'), btn('btn sm sub', '5部から、違う方針で始める', () => { const close = dialog({ title: '新しいクラブの家訓', cls: 'tall', body: h('div', { class: 'stylist' }, [...Object.entries(C.LAW), ['', '家訓なし']].map(([k, n]) => h('button', { type: 'button', onclick: () => { audio.play('tap'); close(); go(k); } }, h('b', null, n), h('span', null, T[k] || '自由に戦う')))), actions: [{ label: 'やめる', cls: 'sub' }] }); })];
}
