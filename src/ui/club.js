// クラブ経営の画面
import { h, btn, icon, coin, shirt, dialog, toast, clear, add } from './dom.js';
import { audio } from '../audio/audio.js';
import { FORMATIONS, FORM_LABEL, STAT_LABEL, STYLES, overall, teamById, mainColor, luma } from '../data/teams.js';
import { VENUES } from '../render/stadium.js';
import * as C from '../modes/career.js';
import { LV_RATE } from '../modes/records.js';
import { LEVELS } from '../sim/match.js';
import { starById } from '../data/stars.js';
import * as W from '../modes/world.js';
import { APT, PLAY, ROLES, apt, aptUp } from '../data/roles.js';
import { COND } from '../data/traits.js';
import { about, face, fullName, statBars, tag, trText, traits, welcome, worldView, xpBar } from './player.js';
import { seg, lvBtn, settle, resultPanel, titleOf, news } from './screens.js';

const put = (e, ...k) => add(e, k), fg = (c) => (luma(c) > 0.55 ? '#17181c' : '#ffffff');
const n0 = (v) => Math.round(v).toLocaleString('ja-JP');
export const yen = (v) => n0(v) + '万円';
const sty = (t) => (STYLES[t.style] || STYLES.all).name;
const nm = (c, id) => (id === 'me' ? c.short : teamById(id).short);
const venueOf = (c, f) => ['day', 'sunset', 'night', 'day', 'rain', 'sunset', 'night', 'snow'][(c.season * 5 + c.day * 3 + c.div + (f?.cup ? 2 : 0)) % 8];
const h3 = (t, r) => h('div', { class: 'row sp ch3' }, h('h3', null, t), r || '');
const mu = (t) => h('p', { class: 'mu sm' }, t);
const FIT = (p) => h('i', { class: 'cnd c' + p.cond, role: 'img', 'aria-label': COND[p.cond].name, html: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V4M4.500 11.500 12 4l7.500 7.500"/></svg>' });
const row = (p, sub, fn, right) => { const kids = [h('span', { class: 'ov2' }, overall(p)), face(p, 40), h('span', null, h('b', null, tag(p), p.name), h('small', null, sub), h('small', { class: 'tr1' }, h('i', null, PLAY[p.ps].name), trText(p))), right || '']; return fn ? h('button', { class: 'pl f5', type: 'button', onclick: () => { audio.play('tap'); fn(); } }, kids) : h('div', { class: 'pl f5' }, kids); };
const act = (list, ok = '閉じる', fn) => [...list, { label: ok, cls: 'sub', fn }];

export function clubScreen(app, a = {}) {
  const c = app.data.club, col = mainColor(c.kit); if (c.rv) return review(app, c, col);
  const tab = a.tab || 'match', T = [['match', '試合'], ['squad', '編成'], ['market', '移籍'], ['grow', '育成'], ['office', 'クラブ']];
  const body = h('div', { class: 'scroll' }), X = { app, c, col, body, a, redraw: () => app.refresh(), go: (t, o) => app.go('club', { ...a, ...o, tab: t }) };
  ({ match: tabMatch, squad: tabSquad, market: tabMarket, grow: tabGrow, office: tabOffice })[tab](X);
  return h('div', { class: 'scr flat club5', style: { '--bg': col, '--fg': fg(col) } },
    h('div', { class: 'head' }, btn('rnd', icon('back'), () => app.go('home'), { snd: 'back', aria: '戻る' }), h('h1', { class: 'lg' }, c.name), h('span', { class: 'pill yen' + (c.money < 0 ? ' red' : '') }, yen(c.money))),
    h('div', { class: 'tabs' }, T.map(([k, l]) => btn(k === tab ? 'on' : '', [l, (k === 'match' && (c.bid || c.ev)) || (k === 'market' && ((c.wd.rep && !c.wd.rep.open) || W.ready(c))) || (k === 'grow' && c.squad.some((p) => p.pick)) ? h('i', { class: 'dot' }) : ''], () => { app.sel = null; X.go(k); }))), body);
}

// ---- 試合 ----
function tabMatch({ app, c, col, body, redraw, go }) {
  const f = C.nextFixture(c), op = C.rival(c, f.op), st = C.standings(c), tip = C.tip(c), ev = C.eventText(c), foe = c.foe?.id === f.op, rate = LV_RATE[app.data.set.level];
  put(body, h('p', { class: 'fx' + (f.cup ? ' cup' : '') }, C.fixtureName(f, c), h('small', null, `${f.home ? 'ホーム' : 'アウェー'}　${VENUES[venueOf(c, f)].name}`)),
    foe ? h('p', { class: 'warn' }, `宿敵との一戦　${c.foe.w + c.foe.d + c.foe.l ? `通算${c.foe.w}勝${c.foe.d}分${c.foe.l}敗` : '初めての対戦'}`, c.foe.bet ? h('span', { style: 'display:block' }, '言い返した。信頼が2倍動く') : '') : '',
    h('div', { class: 'scl', style: 'margin:4px 0 10px' }, shirt(c.kit, 60, 10), h('b', null, c.short, h('br'), h('small', { class: 'mu' }, sty(c), h('br'), `戦力 ${C.strength(c)}`)), h('strong', { style: 'font-size:24px' }, '対'), h('b', null, op.short, h('br'), h('small', { class: 'mu' }, `${C.DIV_NAME[op.div]}　${sty(op)}`, h('br'), `戦力 ${op.str}`)), shirt(op.home, 60)),
    tip ? h('button', { class: 'pl tip', type: 'button', onclick: () => { audio.play('tap'); tip.id ? app.go('player', { id: tip.id, back: { tab: 'match' } }) : tip.to ? app.go(tip.to) : go(tip.tab, tip.arg || { view: 'world' }); } }, h('span', { class: 'mu sm' }, '次の一手'), h('span', null, tip.t), h('b', null, '見る')) : '',
    h('div', { class: 'row' }, btn('btn', '試合へ', () => startClub(app), { snd: 'ok' })), h('div', { class: 'two', style: 'margin-top:8px' }, btn('btn sm sub', '結果だけ見る', () => skip(app)), lvBtn(app)), h('p', { class: 'mu sm', style: 'margin:10px 0' }, `この強さで勝つと、ボーナス×${rate}。リーグ賞金は×${C.LV_PRIZE[Math.min(app.data.set.level, ...c.lvs)]}（今年いちばん低い強さで決まる）`));
  const hot = c.squad.filter((p) => p.cond === 2); if (hot.length) put(body, h('p', { class: 'hotl' }, FIT(hot[0]), h('b', null, '絶好調'), hot.map((p) => p.name).join('、')));
  if (c.wd.aim) { const s = starById(c.wd.aim), q = W.stateOf(c, s.id).h; put(body, h('button', { class: 'aimm', type: 'button', onclick: () => { audio.play('tap'); go('market', { view: 'world' }); } }, face(W.starPlayer(s), 44), h('span', null, h('small', { class: 'mu' }, `本命「${s.nick}」`), h('b', null, s.name), h('i', { class: 'mtr hot' }, h('u', { style: { width: q + '%' } }))), h('strong', null, q))); }
  if (ev) put(body, h('div', { class: 'bid' }, h('b', null, 'クラブの出来事'), h('p', null, ev.t), h('div', { class: 'two' }, ...['b', 'a'].map((k) => btn('btn sm' + (k === 'b' ? ' sub' : ''), ev[k], () => { const t = C.answerEvent(c, k); app.save(); audio.play('ok'); if (t) toast(t); redraw(); })))));
  if (c.bid) { const p = c.squad.find((q) => q.id === c.bid.id); if (p) put(body, h('div', { class: 'bid' }, h('b', null, `${teamById(c.bid.club).short}から移籍の申し出`), h('p', null, `${p.name}（総合${overall(p)}・${p.age}歳）を${yen(c.bid.fee)}でほしい。相場は${yen(C.price(p))}`), h('div', { class: 'two' }, btn('btn sm sub', '断る', () => { C.answerBid(c, false); app.save(); redraw(); }), btn('btn sm', '売る', () => { const q = C.answerBid(c, true); app.save(); audio.play(q ? 'coin' : 'no'); toast(q ? `${q.name}を送り出した` : '人数が足りず、出せなかった'); redraw(); })))); }
  put(body, h3('今年の目標', h('span', { class: 'mu sm' }, `フロントの信頼 ${Math.round(c.trust)}`)), h('ul', { class: 'lst' }, C.goalText(c).map(([t, v]) => h('li', null, h('b', null, t), h('span', null, `達成で${yen(v)}`)))), C.canBold(c) ? btn('btn sm sub bold', '強気の目標にする（賞金2倍）', () => dialog({ title: '強気の目標にしますか？', body: '目標が一段きびしくなり、達成の賞金は2倍になります。フロントの信頼も、達成すれば大きく上がり、届かなければ大きく下がります。', actions: [{ label: 'やめる', cls: 'sub' }, { label: '約束する', snd: 'ok', fn: () => { C.boldGoal(c); app.save(); redraw(); } }] })) : '',
    h3(`${C.DIV_NAME[c.div]}　${c.season}年目`, h('span', { class: 'mu sm' }, `${Math.min(c.day, C.DAYS)}/${C.DAYS}節`)), mu([c.div > 1 ? '上位2クラブが昇格' : '1位で日本一', c.div < 4 ? '下位2クラブが降格' : ''].filter(Boolean).join('、')),
    h('table', null, h('thead', null, h('tr', null, ['', 'クラブ', '勝点', '勝', '分', '負', '差'].map((x) => h('th', null, x)))), h('tbody', null, st.map((id, i) => { const t = c.table[id], q = id === 'me' ? { short: c.short, home: c.kit } : teamById(id); return h('tr', { class: [id === 'me' ? 'me' : '', c.div > 1 && i < 2 ? 'up' : '', c.div < 4 && i > 5 ? 'dn' : ''].join(' '), style: { '--c': col, '--cf': fg(col) } }, h('td', null, i + 1), h('td', null, shirt(q.home, 24), q.short), [t.p, t.w, t.d, t.l, (t.gf - t.ga > 0 ? '+' : '') + (t.gf - t.ga)].map((x) => h('td', null, x))); }))));
  if (c.nc) { const k = c.nc; put(body, h3('全国杯', btn('btn sm sub', '組み合わせ', () => bracket(c))), mu(k.champ ? '優勝！' : k.out ? `${C.CUP_ROUND[k.round]}で敗退。優勝は${nm(c, k.rounds.at(-1)[0])}` : `${C.CUP_ROUND[k.round]}に進出中。${C.CUP_AT[k.round] > c.day ? `第${C.CUP_AT[k.round]}節のあとに行う` : '次の試合がこれ'}`)); }
  const s = C.scorers(c).slice(0, 5); if (s.length) put(body, h3('得点ランキング'), h('ul', { class: 'lst' }, s.map((o, i) => h('li', { class: o.t === 'me' ? 'mine' : '' }, h('span', null, `${i + 1}　${o.n}　`, h('small', { class: 'mu' }, nm(c, o.t))), h('b', null, `${o.g}点`)))));
  if (c.news.length) put(body, h3('ニュース'), h('ul', { class: 'lst nw' }, c.news.slice(0, 8).map((x) => h('li', { class: x.big ? 'nb' : '' }, h('span', null, x.t), h('small', { class: 'mu' }, `${x.s}年目`)))));
}
function bracket(c) {
  const k = c.nc, side = (id) => { const t = id === 'me' ? { short: c.short, home: c.kit } : teamById(id); return [shirt(t.home, 24), h('span', null, t.short)]; };
  dialog({ title: '全国杯', cls: 'tall', body: k.rounds.filter((l) => l.length > 1).map((l, r) => [h('h3', { style: 'margin:10px 0 6px' }, C.CUP_ROUND[r]), h('div', { class: 'brk' }, Array.from({ length: l.length / 2 }, (_, i) => { const s = k.scores[r]?.[i], a = l[i * 2], b = l[i * 2 + 1], w = k.rounds[r + 1]?.[i]; return h('div', { class: 'tie' + (a === 'me' || b === 'me' ? ' mine' : '') }, h('span', { class: w && w !== a ? 'lost' : '' }, side(a)), h('b', null, s ? `${s[0]} − ${s[1]}` : '対', s?.[2] ? h('small', null, `PK ${s[2][0]}−${s[2][1]}`) : ''), h('span', { class: w && w !== b ? 'lost' : '' }, side(b).reverse())); }))]).reverse(), actions: act([]) });
}

// ---- 編成 ----
function tabSquad({ app, c, body, redraw }) {
  const F = [['GK', 0, 0.05, 'GK'], ...FORMATIONS[c.form]], byId = (id) => c.squad.find((p) => p.id === id), sel = app.sel;
  const tapP = (id) => { if (app.sel == null) app.sel = id; else if (app.sel === id) app.sel = null; else { const i = c.order.indexOf(app.sel), j = c.order.indexOf(id); if (i >= 0) C.swap(c, i, id); else if (j >= 0) C.swap(c, j, app.sel); app.sel = null; app.save(); audio.play('ok'); } redraw(); };
  put(body, seg(Object.keys(FORMATIONS).map((f) => [f, f]), c.form, (f) => { c.form = f; app.save(); redraw(); }), h('div', { class: 'row sp', style: 'margin:8px 0' }, h('span', { class: 'mu', style: 'font-size:14px' }, `${FORM_LABEL[c.form]}　戦力 ${Math.round(C.power(c))}`), btn('btn sm sub', 'おまかせ', () => { C.autoPick(c); app.sel = null; app.save(); const no = C.lacking(c); toast(no.length ? `${no.join('と')}をこなせる選手が足りない` : '全員を、力を出せる位置に置いた'); redraw(); })),
    h('label', { class: 'f' }, 'クラブの持ち味'), h('div', { class: 'chips lt' }, Object.entries(STYLES).map(([k, v]) => btn(k === (c.style || 'all') ? 'on' : '', v.name, () => { c.style = k; app.save(); redraw(); }))), h('p', { style: 'font-size:14px;margin:2px 0 10px' }, STYLES[c.style || 'all'].play),
    h('div', { class: 'field' }, F.map(([, x, z, role], i) => { const p = byId(c.order[i]), who = sel == null ? p : byId(sel), a = apt(who, role), v = overall(who) + aptUp(who, role); return h('button', { type: 'button', class: sel === p.id ? 'on' : '', style: { left: 50 + x * 42 + '%', top: 91 - z * 100 + '%' }, onclick: () => { audio.play('tap'); tapP(p.id); } }, shirt(i ? c.kit : { pat: 'plain', c1: '#ffd23e', c2: '#17181c', num: '#17181c' }, 40, p.num), h('span', null, p.name), h('em', { class: 'a' + a }, tag(p, role), v, h('u', null, APT[a]), sel == null ? FIT(p) : '')); })),
    mu(sel == null ? '入れ替える2人を順番に選ぶ。◎本職　○こなせる −2　△不慣れ −5　×初めて −10。矢印は調子' : `${byId(sel)?.name}（${ROLES[byId(sel)?.ro]?.name}）を置いたときの力を、各位置に出している。入れ替える相手を選ぶ`),
    c.squad.filter((p) => !c.order.includes(p.id)).sort((x, y) => overall(y) - overall(x)).map((p) => row(p, `${p.age}歳　背番号${p.num}`, () => tapP(p.id), h('span', { class: 'rt' }, h('span', { class: 'cnl' }, COND[p.cond].name, FIT(p)), h('small', { class: 'mu' }, sel === p.id ? '選択中' : '控え')))));
}

// ---- 移籍 ----
function tabMarket({ app, c, body, a, redraw, go }) {
  const view = a.view || 'world', full = c.squad.length >= C.SQUAD_MAX;
  put(body, seg([['world', '海外'], ['scout', '国内の候補'], ['clubs', 'ほかのクラブ']], view, (v) => go('market', { view: v })), view === 'world' ? '' : h('p', { class: 'mu sm', style: 'margin:8px 0' }, `登録 ${c.squad.length}/${C.SQUAD_MAX}人　${view === 'scout' ? '候補は1節ごとに入れ替わる。いつでも獲得できる' : C.windowText(c)}`));
  if (view === 'world') return worldView({ app, c, body, redraw });
  if (view === 'scout') { put(body, c.scout.map((p, i) => (p ? row(p, `${p.age}歳　伸びしろ${C.room(p)}　年俸${n0(C.wage(p))}万`, () => scoutDialog(app, c, i, redraw), h('b', { class: 'pr' }, yen(C.price(p)))) : h('div', { class: 'pl f5 mu' }, h('span'), h('span'), '獲得した')))); return; }
  const pos = a.pos || '', div = a.div ?? c.div, L = C.market(c, { pos, div }).slice(0, 40), open = C.windowOpen(c);
  put(body, h('div', { class: 'chips lt rf' }, [['', '全員'], ...Object.keys(ROLES).map((k) => [k, k])].map(([k, l]) => btn(k === pos ? 'on' : '', l, () => go('market', { pos: k }), { aria: ROLES[k]?.name || '全員' }))), h('div', { style: 'height:6px' }), seg([1, 2, 3, 4].map((d) => [d, C.DIV_NAME[d]]), div, (v) => go('market', { div: v })),
    full ? h('p', { class: 'warn' }, '登録がいっぱい。育成の画面で選手を手放そう') : '',
    h('div', { style: 'margin-top:6px' }, L.map(({ p, club }) => { const x = c.nego[p.id], ok = C.willing(c, p, club); return row(p, `${teamById(club).short}　${p.age}歳　伸びしろ${C.room(p)}`, () => buyDialog(app, c, p, club, redraw), h('span', { class: 'rt' }, h('b', { class: 'pr' }, yen(C.price(p))), h('small', { class: 'mu' }, x === 'x' ? '交渉決裂' : x ? `${n0(x)}万で合意` : !ok ? '来てくれない' : open ? '' : '期間外'))); })));
}
function scoutDialog(app, c, i, done) {
  const p = c.scout[i], v = C.price(p);
  dialog({ title: p.name, body: [h('p', { class: 'mu sm' }, `総合${overall(p)}　${p.age}歳　伸びしろ${C.room(p)}　年俸${yen(C.wage(p))}`), about(p), traits(p, true), statBars(p)], actions: act([{ label: `${yen(v)}で獲得`, snd: 'ok', fn: () => { if (c.squad.length >= C.SQUAD_MAX) { toast('登録がいっぱい'); return; } if (c.money < v) { audio.play('no'); toast(`あと${yen(v - c.money)}足りない`); return; } c.money -= v; const q = C.sign(c, i); C.say(c, `${q.name}が加入`); audio.play('coin'); welcome(app, q, { tab: 'market', view: 'scout' }); } }], 'やめる') });
}
function buyDialog(app, c, p, club, done) {
  const t = teamById(club), v = C.price(p), x = c.nego[p.id], can = C.windowOpen(c) && x !== 'x' && c.squad.length < C.SQUAD_MAX, fees = typeof x === 'number' ? [[x, '合意した額']] : [[v, '控えめ'], [Math.round(v * 0.125) * 10, '上乗せ'], [Math.ceil(v * 0.171) * 10, '満額で即決']];
  const bid = (fee) => { if (c.money < fee) { audio.play('no'); toast(`あと${yen(fee - c.money)}足りない`); return; } const o = C.offer(c, p.id, fee); app.save();
    if (o.k === 'ok') { news(app); welcome(app, o.p, { ...app.arg, tab: 'market', view: 'clubs' }); } else if (o.k === 'ask') { audio.play('up'); done(); buyDialog(app, c, p, club, done); toast(`${t.short}「${yen(o.ask)}なら手放す」`); } else { audio.play('no'); toast(o.k === 'will' ? `${p.name}「もっと上のクラブで戦いたい」` : `${t.short}「話にならない」`); done(); } };
  dialog({ title: fullName(p), body: [h('p', { class: 'mu sm' }, `${t.name}（${C.DIV_NAME[c.w.div[club]]}）`), h('p', { style: 'margin:4px 0 8px;font-weight:700' }, `総合${overall(p)}　${p.age}歳　伸びしろ${C.room(p)}　年俸${yen(C.wage(p))}`), about(p), traits(p, true), statBars(p),
    h('p', { class: 'mu sm', style: 'margin-top:10px' }, x === 'x' ? 'この節の交渉は終わった。次の節にまた話せる' : !C.windowOpen(c) ? C.windowText(c) : typeof x === 'number' ? 'この額を出せば、すぐに移籍が決まる' : C.willing(c, p, club) ? '控えめだと2回に1回は決裂し、この節はもう話せない。上乗せなら、ほぼ条件を出してくれる' : c.sold.includes(p.id) ? '送り出したばかりの選手は、今年は戻ってこない' : 'まだ来てくれそうにない。先発の戦力を上げるか、上の部へ行こう')],
    actions: act(can ? fees.map(([f, l], i) => ({ label: `${l}　${yen(f)}`, cls: i === fees.length - 1 ? '' : 'sub', fn: () => bid(f) })) : [], 'やめる') });
}

// ---- 育成 ----
function tabGrow({ app, c, body, redraw }) {
  put(body, h('label', { class: 'f', style: 'margin-top:0' }, '練習の重点'), seg(Object.entries(C.FOCUS), c.focus, (v) => { c.focus = v; app.save(); }), h('p', { class: 'mu sm', style: 'margin:8px 0 4px' }, '試合に出るほど早く育ち、成長を重ねると特技を覚える。選手を押すと、成長の記録と特訓へ'),
    c.squad.slice().sort((x, y) => c.order.includes(y.id) - c.order.includes(x.id) || overall(y) - overall(x)).map((p) => row(p, `${p.age}歳　伸びしろ${C.room(p)}　契約${p.con <= 1 ? '今年まで' : `あと${p.con}年`}`, () => app.go('player', { id: p.id, back: { tab: 'grow' } }), h('span', { class: 'rt' }, p.pick ? h('b', { class: 'new' }, '特技を選ぶ') : h('b', { style: 'font-size:14px' }, `${p.s.g}点 ${p.s.a}助`), xpBar(p) || h('small', { class: 'mu' }, '伸びきった'), h('small', { class: 'mu' }, c.order.includes(p.id) ? '先発' : '控え')))));
}

// ---- クラブ ----
function tabOffice({ app, c, body, redraw }) {
  const d = app.data, w = C.wages(c), give = (n) => { if (d.coins < n || n <= 0) return; d.coins -= n; c.money += n; app.save(); audio.play('coin'); toast(`${yen(n)}を資金に入れた`); redraw(); };
  put(body, h('div', { class: 'nums' }, [[n0(c.money) + '万', '資金'], [n0(w) + '万', '年俸の合計'], [Math.round(c.trust), 'フロントの信頼']].map(([v, l]) => h('div', null, h('b', { style: 'font-size:clamp(15px,5vw,21px)' }, v), h('span', null, l)))),
    c.money < 0 ? h('p', { class: 'warn' }, '資金が赤字。獲得も特訓もできない。来年の開幕までに戻せないと、フロントの信頼が20下がる') : '',
    h3('コインを資金に入れる', coin(d.coins)), mu('ほかのモードで集めたコインも使える。1コインが1万円になる'), h('div', { class: 'two' }, btn('btn sm sub', '100コイン', () => give(100), { disabled: d.coins < 100 }), btn('btn sm sub', '1000コイン', () => give(1000), { disabled: d.coins < 1000 })),
    h3('施設'), Object.entries(C.FAC).map(([k, f]) => { const lv = c.fac[k], cost = f.cost[lv]; return h('div', { class: 'fac' }, h('span', null, h('b', null, f.name), h('small', { class: 'mu' }, f.note)), h('span', { class: 'lv', 'aria-label': `レベル${lv}` }, [1, 2, 3, 4, 5].map((i) => h('i', { class: i <= lv ? 'on' : '' }))), lv >= 5 ? h('b', null, '最大') : btn('btn sm', `${n0(cost)}万`, () => { if (C.build(c, k)) { app.save(); audio.play('up'); toast(`${f.name}がレベル${c.fac[k]}になった`); redraw(); } }, { disabled: c.money < cost })); }),
    h3('クラブの夢', h('span', { class: 'mu sm' }, `かなえるとコイン　${Object.keys(c.dream).length}/${C.DREAMS.length}`)), h('ul', { class: 'lst' }, C.DREAMS.map((x) => h('li', { class: c.dream[x.id] ? 'mine' : '' }, h('span', null, x.name), h('b', null, c.dream[x.id] ? `${c.dream[x.id]}年目に達成` : `${n0(x.coins)}枚`)))),
    c.heat ? [h3(`王者の重圧 ${c.heat}/8`), mu(`日本一になるほど上がる。1部のライバルが強くなり、年俸とは別に手当が${c.heat * 6}%かかる。優勝を逃すと下がる`)] : '',
    c.hall.length ? [h3('クラブの殿堂'), h('ul', { class: 'lst' }, c.hall.map((p) => h('li', null, h('b', null, `${p.name}（${p.pos}）`), h('span', null, `${p.ap}試合${p.g}点　${p.s}年目に引退`))))] : '',
    h3('栄光'), c.honor.length ? h('ul', { class: 'lst' }, c.honor.slice().reverse().map((x) => h('li', null, h('b', null, x.t), h('span', null, `${x.s}年目`)))) : mu('まだない。最初のタイトルを取ろう'),
    c.history.length ? [h3('これまでの歩み'), h('ul', { class: 'lst' }, c.history.slice(-12).reverse().map((x) => h('li', null, h('span', null, `${x.s}年目　${C.DIV_NAME[x.div]}`), h('b', null, `${x.rank}位　${x.w}勝${x.d}分${x.l}負`))))] : '');
}

// ---- 1年のまとめ ----
function review(app, c, col) {
  const v = c.rv, tog = (list, id) => { const i = list.indexOf(id); if (i >= 0) list.splice(i, 1); else list.push(id); app.save(); app.refresh(); };
  const cost = v.keep.reduce((a, id) => a + C.renewCost(c.squad.find((p) => p.id === id)), 0), left = c.squad.length - v.ends.length + v.keep.length, title = v.champ ? '日本一' : v.move < 0 ? `${C.DIV_NAME[v.to]}へ昇格` : v.move > 0 ? `${C.DIV_NAME[v.to]}へ降格` : `${v.season}年目のまとめ`;
  const pick = (on, p, sub, fn) => row(p, sub, fn, h('span', { class: 'tg' + (on ? ' on' : '') }, on ? '残す' : '別れる'));
  return h('div', { class: 'scr flat rv', style: { '--bg': col, '--fg': fg(col) } }, h('div', { class: 'head' }, btn('rnd', icon('back'), () => app.go('home'), { snd: 'back', aria: '戻る' }), h('h1', { class: 'lg' }, `${v.season}年目 終了`), h('span', { class: 'pill yen' }, yen(c.money))), h('div', { class: 'scroll' },
    h('div', { class: 'card hero' }, h('h2', null, title), h('p', null, `${C.DIV_NAME[v.from]} ${v.rank}位`, v.cup != null ? `　全国杯 ${v.cup === 4 ? '優勝' : `${C.CUP_ROUND[v.cup]}敗退`}` : '')),
    h('div', { class: 'card' }, h('h3', null, 'お金と目標'), h('ul', { class: 'lst' }, h('li', null, h('span', null, `${v.rank}位の賞金`), h('b', null, '+' + yen(v.prize))), v.extra ? h('li', null, h('span', null, `相手の強さ「${LEVELS[v.lv].name}」の上乗せ`), h('b', null, '+' + yen(v.extra))) : '', v.goals.map((g) => h('li', null, h('span', null, `目標「${g.t}」`), h('b', { class: g.ok ? '' : 'mu' }, g.ok ? '+' + yen(g.pay) : '届かず'))), h('li', null, h('span', null, 'フロントの信頼'), h('b', null, Math.round(c.trust))))),
    h('div', { class: 'card' }, h('h3', null, '表彰'), h('ul', { class: 'lst' }, v.top[0] ? h('li', { class: v.top[0].t === 'me' ? 'mine' : '' }, h('span', null, '得点王'), h('b', null, `${v.top[0].n}（${nm(c, v.top[0].t)}）${v.top[0].g}点`)) : '', v.mvp ? h('li', null, h('span', null, 'チームの最優秀選手'), h('b', null, `${v.mvp.name}　平均${v.mvp.r.toFixed(1)}`)) : '', h('li', null, h('span', null, '1部の優勝'), h('b', null, nm(c, v.best))), v.cupTop ? h('li', null, h('span', null, '全国杯の優勝'), h('b', null, nm(c, v.cupTop))) : '')),
    v.grew ? h('div', { class: 'card' }, h('h3', null, '今年いちばん伸びた選手'), h('p', { class: 'grw' }, v.grew.name, h('b', null, `${v.grew.to - v.grew.d} → ${v.grew.to}`))) : '',
    v.dream?.length ? h('div', { class: 'card' }, h('h3', null, 'クラブの夢をかなえた'), h('ul', { class: 'lst' }, v.dream.map((id) => { const x = C.DREAMS.find((q) => q.id === id); return h('li', null, h('b', null, x.name), h('span', null, `+${n0(x.coins)}コイン`)); }))) : '',
    v.ask ? h('div', { class: 'card' }, h('h3', null, '来年の相手の強さ'), mu(v.ask > 0 ? `今年は圧倒した。「${LEVELS[v.lv + 1].name}」に上げると、リーグ賞金が×${C.LV_PRIZE[v.lv + 1]}になる` : `苦しい1年だった。「${LEVELS[v.lv - 1].name}」に下げてもいい`), seg([[v.lv, LEVELS[v.lv].name], [v.lv + v.ask, LEVELS[v.lv + v.ask].name]], app.data.set.level, (x) => { app.data.set.level = x; app.save(); })) : '',
    v.heat > 0 ? h('div', { class: 'card' }, h('h3', null, '追われる立場'), h('p', null, `王者の重圧が${c.heat}に上がった。1部のライバルは、打倒${c.short}で強くなってくる`)) : '',
    v.gone.length ? h('div', { class: 'card' }, h('h3', null, '引退'), h('ul', { class: 'lst' }, v.gone.map((p) => h('li', null, h('b', null, p.name), h('span', null, `${p.age}歳　${p.ap}試合${p.g}点`))))) : '',
    v.ends.length ? h('div', { class: 'card' }, h('h3', null, '契約が切れる選手'), mu('押すと、残すか別れるかを切り替える。残すと2年延びる'), v.ends.map((id) => { const p = c.squad.find((q) => q.id === id); return pick(v.keep.includes(id), p, `${p.age}歳　伸びしろ${C.room(p)}　延長${n0(C.renewCost(p))}万`, () => tog(v.keep, id)); }), h('p', { style: 'text-align:right;font-weight:700;margin-top:6px' }, `延長の合計 ${yen(cost)}`)) : '',
    h('div', { class: 'card' }, h('h3', null, '下部組織から上がる若手'), v.youth.map((p, i) => pick(v.join.includes(i), p, `${p.age}歳　伸びしろ${C.room(p)}`, () => tog(v.join, i)))),
    v.up.length ? h('div', { class: 'card' }, h('h3', null, '昇格するほかのクラブ'), h('p', null, v.up.map((id) => nm(c, id)).join('、'))) : ''),
    h('div', { class: 'foot' }, btn('btn', `${c.season}年目へ`, () => { const over = left + v.join.length - C.SQUAD_MAX; const next = () => { C.closeSeason(c); app.save(); audio.play('win'); app.go('club'); }; over > 0 ? dialog({ title: '登録がいっぱい', body: `あと${over}人、別れる選手を選ぶか、若手を見送ってください。`, actions: [{ label: '選びなおす', cls: 'sub' }] }) : cost > c.money ? dialog({ title: '資金が足りません', body: `延長すると${yen(cost - c.money)}の赤字になります。このまま進みますか？`, actions: [{ label: '選びなおす', cls: 'sub' }, { label: '赤字で進む', fn: next }] }) : next(); }, { snd: 'ok' })));
}

// ---- 試合を始める ----
const moneyList = (l) => h('ul', { class: 'lst', style: 'margin-top:8px' }, l.map(([n, v]) => h('li', null, h('span', null, n), h('b', { class: v < 0 ? 'neg' : '' }, (v > 0 ? '+' : '−') + yen(Math.abs(v))))), h('li', null, h('span', null, 'クラブの収支'), h('b', null, ((s) => (s < 0 ? '−' : '+') + yen(Math.abs(s)))(l.reduce((a, x) => a + x[1], 0)))));
const upList = (ups, roles = []) => (ups.length + roles.length ? h('ul', { class: 'lst', style: 'margin-bottom:8px' }, roles.map((x) => h('li', null, h('b', null, x.name), h('span', { class: 'upn' }, `${ROLES[x.role].name}を覚えた`))), ups.map((u) => h('li', null, h('b', null, `${u.p.name}　`, h('span', { class: u.to > u.from ? 'upn' : 'mu' }, u.to > u.from ? `${u.from} → ${u.to}` : u.to)), h('span', null, u.pick ? '新しい特技を選べる' : Object.entries(u.got).map(([k, v]) => `${STAT_LABEL[k]}+${v}`).join(' '))))) : '');
function after(app, out) { const c = app.data.club; if (out.done) { const e = C.endSeason(c); if (e.champ) app.data.rec.title++; for (const id of c.rv.dream) app.data.coins += C.DREAMS.find((x) => x.id === id).coins; audio.play(e.move < 0 || e.champ ? 'win' : 'up'); } app.save(); news(app); const go = () => app.go(out.wd.rep && !out.done ? 'report' : 'club'); out.wake && c.squad.some((p) => p.id === out.wake.id) ? app.go('reveal', { id: out.wake.id, kind: 'wake', wake: out.wake, next: go }) : go(); }
const aimLine = (o) => { const a = o.wd.aim; if (!a || a.to === a.from) return ''; const s = starById(a.id); return h('div', { class: 'aimm in' }, face(W.starPlayer(s), 40), h('span', null, h('small', { class: 'mu' }, a.to >= 100 ? '心は決まった' : '本命の気持ち'), h('b', null, s.name), h('i', { class: 'mtr hot' }, h('u', { style: { width: a.to + '%' } }))), h('strong', null, `+${a.to - a.from}`)); };
const derbyLine = (c, o) => (o.derby ? h('p', { style: 'font-weight:700;margin-bottom:8px' }, `宿敵${nm(c, c.foe.id)}との通算　${o.derby.w}勝${o.derby.d}分${o.derby.l}敗`) : '');
function cupTitle(out) { return out.cup.champ ? '全国杯 優勝' : out.cup.win ? `${C.CUP_ROUND[out.cup.rd]}を突破` : `${C.CUP_ROUND[out.cup.rd]}で敗退`; }
export function startClub(app) {
  const c = app.data.club, f = C.nextFixture(c), level = app.data.set.level, me = app.team('me'), op = C.rival(c, f.op); let out = null;
  app.start({ teams: [me, op], level, venue: venueOf(c, f), label: C.fixtureName(f, c), knockout: f.cup, forfeit: () => after(app, C.finishMatch(c, { my: 0, op: 3, level })), onQuit: () => app.go('club'), onDone: (res, play) => {
    const G = (t) => res.goals.filter((g) => g.team === t).map((g) => ({ i: g.own ? -1 : g.p.idx, a: g.assist ? g.assist.idx : -1 }));
    out = C.finishMatch(c, { my: res.score[0], op: res.score[1], pens: res.pens, ratings: res.ratings, level, goals: { me: G(0), op: G(1) } }); const lines = settle(app, res, level); app.save();
    resultPanel(app, play, { title: out.cup ? cupTitle(out) : titleOf(res), res, lines, extra: [derbyLine(c, out), aimLine(out), upList(out.ups, out.roles), moneyList(out.money)], actions: [btn('btn', '次へ', () => after(app, out), { snd: 'ok' })] });
  } });
}
function skip(app) {
  const c = app.data.club, f = C.nextFixture(c), op = teamById(f.op);
  dialog({ title: '結果だけ見る', body: `${op.short}戦を、いまの戦力と調子で決めます。コインはもらえません。`, actions: [{ label: 'やめる', cls: 'sub' }, { label: '結果を見る', snd: 'ok', fn: () => {
    const o = C.simulate(c), [a, b] = o.score; app.save(); audio.play(a > b ? 'win' : 'ok');
    dialog({ title: o.cup ? cupTitle(o) : titleOf({ diff: a - b }), body: [h('div', { class: 'scl' }, shirt(c.kit, 46), h('strong', { style: 'font-size:34px' }, `${a} − ${b}`), shirt(op.home, 46)), o.pens ? h('p', null, `PK戦　${o.pens[0]} − ${o.pens[1]}`) : '', derbyLine(c, o), aimLine(o), upList(o.ups, o.roles), moneyList(o.money)], actions: [{ label: '次へ', snd: 'ok', fn: () => after(app, o) }] });
  } }] });
}
