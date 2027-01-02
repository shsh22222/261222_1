// クラブ経営の画面
import { SUB } from '../data/stat.js';
import { DUO, duos } from '../data/duo.js';
import { h, btn, icon, coin, shirt, dialog, toast, clear, add } from './dom.js';
import { audio } from '../audio/audio.js';
import { FORMATIONS, FORM_LABEL, STYLES, overall, teamById, mainColor, luma } from '../data/teams.js';
import { VENUES } from '../render/stadium.js';
import * as C from '../modes/career.js';
import { FAR, LEAGUES, edgeOf, isFar } from '../modes/far.js';
import { invite, lgNote, roadMap, stagePick } from './road.js';
import { LV_RATE } from '../modes/records.js';
import { LEVELS } from '../sim/match.js';
import { starById } from '../data/stars.js';
import * as W from '../modes/world.js';
import { APT_UP, LEARN_AT, PLAY, ROLES, apt, aptUp } from '../data/roles.js';
import { COND, condUp } from '../data/traits.js';
import { aceRow, face, fullName, ov2, roleLine, skillLine, statBars, traits, welcome, worldView, xpBar } from './player.js';
import { bondView, buildView, deepList, mindLine, projView, staffView, townView, typeView } from './deep.js';
import { finishById } from '../sim/finish.js';
import { offLine, questRows, questWay, skipNote, yearCard } from './quest.js';
import { FIT_NAME, SHORT, about, bestSlot, compare, fitMark, gainBadge, shortOf, signed, tag } from './posui.js';
import { HOT_SELL, dealRate, hotRole, why } from '../modes/deal.js';
import { seg, lvBtn, settle, resultPanel, titleOf, news } from './screens.js';

const put = (e, ...k) => add(e, k), fg = (c) => (luma(c) > 0.55 ? '#17181c' : '#ffffff');
const n0 = (v) => Math.round(v).toLocaleString('ja-JP');
export const yen = (v) => n0(v) + '万円';
const sty = (t) => (STYLES[t.style] || STYLES.all).name;
const nm = (c, id) => (id === 'me' ? c.short : teamById(id).short);
// 海外は、その土地らしい時間と天気。決定戦は必ずナイター
const SKY = { 0: ['sunset', 'rain', 'day', 'night'], '-1': ['day', 'sunset', 'day', 'night'], '-2': ['night', 'snow', 'rain', 'sunset'], '-3': ['night', 'sunset', 'snow', 'night'] };
const venueOf = (c, f) => isFar(c.div) ? (f?.cup ? 'night' : SKY[c.div][(c.season * 3 + c.day) % 4]) : ['day', 'sunset', 'night', 'day', 'rain', 'sunset', 'night', 'snow'][(c.season * 5 + c.day * 3 + c.div + (f?.cup ? 2 : 0)) % 8];
const h3 = (t, r) => h('div', { class: 'row sp ch3' }, h('h3', null, t), r || '');
const mu = (t) => h('p', { class: 'mu sm' }, t);
const FIT = (p) => h('i', { class: 'cnd c' + p.cond, role: 'img', 'aria-label': COND[p.cond].name, html: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V4M4.500 11.500 12 4l7.500 7.500"/></svg>' });
const row = (p, sub, fn, right) => { const kids = [ov2(p), face(p, 40), h('span', null, h('b', null, p.name), roleLine(p), h('small', null, sub)), right || '']; return fn ? h('button', { class: 'pl f5', type: 'button', onclick: () => { audio.play('tap'); fn(); } }, kids) : h('div', { class: 'pl f5' }, kids); };
const act = (list, ok = '閉じる', fn) => [...list, { label: ok, cls: 'sub', fn }];

export function clubScreen(app, a = {}) {
  const c = app.data.club, col = mainColor(c.kit); if (c.rv) return review(app, c, col);
  const tab = a.tab || 'match', T = [['match', '試合'], ['squad', '編成'], ['market', '移籍'], ['grow', '育成'], ['office', 'クラブ']];
  const body = h('div', { class: 'scroll' }), X = { app, c, col, body, a, redraw: () => app.refresh(), go: (t, o) => app.go('club', { ...a, ...o, tab: t }) };
  ({ match: tabMatch, squad: tabSquad, market: tabMarket, grow: tabGrow, office: tabOffice })[tab](X);
  return h('div', { class: 'scr flat club5', style: { '--bg': col, '--fg': fg(col) } },
    h('div', { class: 'head' }, btn('rnd', icon('back'), () => app.go('home'), { snd: 'back', aria: '戻る' }), h('h1', { class: 'lg' }, c.name), h('span', { class: 'pill yen' + (c.money < 0 ? ' red' : '') }, yen(c.money))),
    h('div', { class: 'tabs' }, T.map(([k, l]) => btn(k === tab ? 'on' : '', [l, (k === 'match' && (c.bid || c.ev)) || (k === 'market' && ((c.wd.rep && !c.wd.rep.open) || W.ready(c) || C.offerCount(c))) || (k === 'grow' && c.squad.some((p) => p.pick)) || (k === 'office' && !c.spon.k) || (k === 'squad' && C.lacking(c).length && !shortOf(c).length) ? h('i', { class: 'dot' }) : ''], () => { app.sel = null; X.go(k); }))), body);
}

// ---- 試合 ----
function tabMatch({ app, c, col, body, redraw, go }) {
  const f = C.nextFixture(c), op = C.rival(c, f.op), st = C.standings(c), tip = C.tip(c), ev = C.eventText(c), foe = c.foe?.id === f.op, rate = LV_RATE[app.data.set.level];
  put(body, h('p', { class: 'fx' + (f.cup ? ' cup' : '') }, C.fixtureName(f, c), h('small', null, `${f.cup && isFar(c.div) ? '中立地' : f.home ? 'ホーム' : 'アウェー'}　${VENUES[venueOf(c, f)].name}`)),
    foe ? h('p', { class: 'warn' }, `宿敵との一戦　${c.foe.w + c.foe.d + c.foe.l ? `通算${c.foe.w}勝${c.foe.d}分${c.foe.l}敗` : '初めての対戦'}`, c.foe.bet ? h('span', { style: 'display:block' }, '言い返した。信頼が2倍動く') : '') : '',
    h('div', { class: 'scl', style: 'margin:4px 0 10px' }, shirt(c.kit, 60, 10), h('b', null, c.short, h('br'), h('small', { class: 'mu' }, sty(c), h('br'), C.mainWay(c)[1] ? [`${C.WAY[C.mainWay(c)[0]].name}${C.mainWay(c)[1]}段`, h('br')] : '', `戦力 ${Math.round(C.power(c))}`)), h('strong', { style: 'font-size:24px' }, '対'), h('b', null, op.short, h('br'), h('small', { class: 'mu' }, h('span', { class: 'nw1' }, isFar(op.div) && !f.cup ? op.country : C.DIV_NAME[op.div]), '　', h('span', { class: 'nw1' }, sty(op)), h('br'), `戦力 ${op.str}`)), shirt(op.home, 60)),
    tip ? h('button', { class: 'pl tip', type: 'button', onclick: () => { audio.play('tap'); tip.id ? app.go('player', { id: tip.id, back: { tab: 'match' } }) : tip.to ? app.go(tip.to) : go(tip.tab, tip.arg || { view: 'world' }); } }, h('span', { class: 'mu sm' }, '次の一手'), h('span', null, tip.t), h('b', null, '見る')) : '',
    h('div', { class: 'row' }, btn('btn', '試合へ', () => startClub(app), { snd: 'ok' })), h('div', { class: 'two', style: 'margin-top:8px' }, btn('btn sm sub', '結果だけ見る', () => skip(app)), lvBtn(app)), h('p', { class: 'mu sm', style: 'margin:10px 0' }, `この強さで勝つと、ボーナス×${rate}。リーグ賞金は×${C.LV_PRIZE[Math.min(app.data.set.level, ...c.lvs)]}（今年いちばん低い強さで決まる）${isFar(c.div) ? '。海外の相手は、同じ強さでも少し手ごわい' : ''}`), aceRow(op.players, `${op.short}の要注意`, op.home.c1));
  const hot = c.squad.filter((p) => p.cond === 2); if (hot.length) put(body, h('p', { class: 'hotl' }, FIT(hot[0]), h('b', null, '絶好調'), hot.map((p) => p.name).join('、')));
  if (c.wd.aim) { const s = starById(c.wd.aim), q = W.stateOf(c, s.id).h; put(body, h('button', { class: 'aimm', type: 'button', onclick: () => { audio.play('tap'); go('market', { view: 'world' }); } }, face(W.starPlayer(s), 44), h('span', null, h('small', { class: 'mu' }, `本命「${s.nick}」`), h('b', null, s.name), h('i', { class: 'mtr hot' }, h('u', { style: { width: q + '%' } }))), h('strong', null, q))); }
  if (c.far.open && c.div === 1) { const now = C.canTravel(c); put(body, h('button', { class: 'door', type: 'button', onclick: () => { audio.play('tap'); app.go('stage'); } }, h('span', null, h('b', null, '海外リーグへの招待状'), h('small', null, now ? '開幕前なら、今年から挑戦できる' : '今年が終わると、挑戦できる')), h('em', null, now ? '挑戦する' : '見る'))); }
  if (ev) put(body, h('div', { class: 'bid' }, h('b', null, 'クラブの出来事'), h('p', null, ev.t), h('div', { class: 'two' }, ...['b', 'a'].map((k) => btn('btn sm' + (k === 'b' ? ' sub' : ''), ev[k], () => { const t = C.answerEvent(c, k); app.save(); audio.play('ok'); if (t) toast(t); redraw(); })))));
  if (c.bid) { const p = c.squad.find((q) => q.id === c.bid.id); if (p) put(body, h('div', { class: 'bid' }, h('b', null, `${teamById(c.bid.club).short}から移籍の申し出`), h('p', null, `${p.name}（総合${overall(p)}・${p.age}歳）を${yen(c.bid.fee)}でほしい。相場は${yen(C.price(p))}`), h('div', { class: 'two' }, btn('btn sm sub', '断る', () => { C.answerBid(c, false); app.save(); redraw(); }), btn('btn sm', '売る', () => { const q = C.answerBid(c, true); app.save(); audio.play(q ? 'coin' : 'no'); toast(q ? `${q.name}を送り出した` : '人数が足りず、出せなかった'); redraw(); })))); }
  put(body, h3('今年の目標', h('span', { class: 'mu sm' }, `フロントの信頼 ${Math.round(c.trust)}`)), h('ul', { class: 'lst' }, C.goalText(c).map(([t, v]) => h('li', null, h('b', null, t), h('span', null, `達成で${yen(v)}`)))), C.canBold(c) ? btn('btn sm sub bold', '強気の目標にする（賞金2倍）', () => dialog({ title: '強気の目標にしますか？', body: '目標が一段きびしくなり、達成の賞金は2倍になります。フロントの信頼も、達成すれば大きく上がり、届かなければ大きく下がります。', actions: [{ label: 'やめる', cls: 'sub' }, { label: '約束する', snd: 'ok', fn: () => { C.boldGoal(c); app.save(); redraw(); } }] })) : '',
    questRows({ app, c, redraw, go }),
    h3(`${C.DIV_NAME[c.div]}　${c.season}年目`, h('span', { class: 'mu sm' }, `${Math.min(c.day, C.DAYS)}/${C.DAYS}節`)), mu(isFar(c.div) ? lgNote(c.div) + (LEAGUES[c.div].fin ? `、8位は${c.div ? C.DIV_NAME[c.div + 1] : '国内の1部'}へ` : '') : [c.div > 1 ? '上位2クラブが昇格' : '1位で日本一', c.div < 5 ? '下位2クラブが降格' : ''].filter(Boolean).join('、')),
    h('table', null, h('thead', null, h('tr', null, ['', 'クラブ', '勝点', '勝', '分', '負', '差'].map((x) => h('th', null, x)))), h('tbody', null, st.map((id, i) => { const t = c.table[id], q = id === 'me' ? { short: c.short, home: c.kit } : teamById(id); return h('tr', { class: [id === 'me' ? 'me' : '', i < (isFar(c.div) ? LEAGUES[c.div].fin || 1 : c.div > 1 ? 2 : 0) ? 'up' : '', c.div < 5 && i > (isFar(c.div) ? (LEAGUES[c.div].fin ? 6 : 9) : 5) ? 'dn' : ''].join(' '), style: { '--c': col, '--cf': fg(col) } }, h('td', null, i + 1), h('td', null, shirt(q.home, 24), q.short), [t.p, t.w, t.d, t.l, (t.gf - t.ga > 0 ? '+' : '') + (t.gf - t.ga)].map((x) => h('td', null, x))); }))));
  if (isFar(c.div) && LEAGUES[c.div].fin && !c.nc) put(body, h3('世界一決定戦', btn('btn sm sub', '世界への道', () => app.go('stage'))), mu('黒潮の優勝、太陽の3位以内、王冠の4位以内。8クラブが、リーグのあとに勝ち抜きで戦う'));
  if (c.nc) { const k = c.nc, K = C.cupOf(c); put(body, h3(K.name, btn('btn sm sub', '組み合わせ', () => bracket(c))), mu(k.champ ? '優勝！' : k.out ? `${K.rd[k.round]}で敗退。優勝は${nm(c, k.rounds.at(-1)[0])}` : `${K.rd[k.round]}に進出中。${K.at[k.round] > c.day ? `第${K.at[k.round]}節のあとに行う` : '次の試合がこれ'}`)); }
  const s = C.scorers(c).slice(0, 5); if (s.length) put(body, h3('得点ランキング'), h('ul', { class: 'lst' }, s.map((o, i) => h('li', { class: o.t === 'me' ? 'mine' : '' }, h('span', null, `${i + 1}　${o.n}　`, h('small', { class: 'mu' }, nm(c, o.t))), h('b', null, `${o.g}点`)))));
  if (c.news.length) put(body, h3('ニュース'), h('ul', { class: 'lst nw' }, c.news.slice(0, 8).map((x) => h('li', { class: x.big ? 'nb' : '' }, h('span', null, x.t), h('small', { class: 'mu' }, `${x.s}年目`)))));
}
function bracket(c) {
  const k = c.nc, side = (id) => { const t = id === 'me' ? { short: c.short, home: c.kit } : teamById(id); return [shirt(t.home, 24), h('span', null, t.short)]; };
  dialog({ title: C.cupOf(c).name, cls: 'tall', body: k.rounds.filter((l) => l.length > 1).map((l, r) => [h('h3', { style: 'margin:10px 0 6px' }, C.cupOf(c).rd[r]), h('div', { class: 'brk' }, Array.from({ length: l.length / 2 }, (_, i) => { const s = k.scores[r]?.[i], a = l[i * 2], b = l[i * 2 + 1], w = k.rounds[r + 1]?.[i]; return h('div', { class: 'tie' + (a === 'me' || b === 'me' ? ' mine' : '') }, h('span', { class: w && w !== a ? 'lost' : '' }, side(a)), h('b', null, s ? `${s[0]} − ${s[1]}` : '対', s?.[2] ? h('small', null, `PK ${s[2][0]}−${s[2][1]}`) : ''), h('span', { class: w && w !== b ? 'lost' : '' }, side(b).reverse())); }))]).reverse(), actions: act([]) });
}

// ---- 編成 ----
const CX = (a, b) => (a === 'GK') !== (b === 'GK'); // キーパーとほかの位置は入れ替えられない
const short = (p) => (p.name.length > 6 ? p.name.split('・').at(-1) : p.name);
// 同じ列のカードが重ならないよう、横の間隔を空ける。入りきらなければ少し縮める。返すのは [役割, 左からの%, 縦, 縮尺]
function spread(form, W) {
  const cw = innerHeight <= 560 && innerWidth > innerHeight ? 100 : innerWidth <= 350 ? 82 : 84, o = form.map(([pos, x, z]) => [pos, 50 + x * 44, z, 1]);
  for (const pos of ['DF', 'MF', 'FW']) { const l = o.filter((q) => q[0] === pos).sort((a, b) => a[1] - b[1]), k = Math.min(1, W / (l.length * cw)), g = ((cw * k) / W) * 100; for (const q of l) q[3] = k;
    for (let t = 0; t < 40; t++) { for (let i = 1; i < l.length; i++) { const d = g - (l[i][1] - l[i - 1][1]); if (d > 0) { l[i][1] += d / 2; l[i - 1][1] -= d / 2; } } for (const q of l) q[1] = Math.max(g / 2, Math.min(100 - g / 2, q[1])); } }
  return o;
}
const ROWY = { GK: [88, 0.05], DF: [63, 0.22], MF: [38, 0.47], FW: [13.5, 0.73] };
function tabSquad({ app, c, body, go }) {
  const byId = (id) => c.squad.find((p) => p.id === id), val = (p, role) => overall(p) + condUp(p) + aptUp(p, role);
  if (!byId(app.sel)) app.sel = null; let moved = null;
  const box = h('div', { class: 'sqd' }), top = h('div', { class: 'sqtop' }), pitch = h('div', { class: 'sqpitch', html: '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"><path vector-effect="non-scaling-stroke" d="M2 2H98V98H2ZM2 50H98M27 2V15H73V2M27 98V85H73V98"/><ellipse vector-effect="non-scaling-stroke" cx="50" cy="50" rx="13" ry="12"/></g><g class="bline"></g></svg>' }), info = h('div', { class: 'sqinfo' }), bench = h('div', { class: 'sqbench', role: 'group', 'aria-label': '控え' }), more = h('div', { class: 'sqmore' });
  // 1人ぶんの札。帯の色と印が慣れ、大きい数字が力（選んでいる間は、入れ替えたときの増減）
  const card = (p, { role, label, a, n, up, cls = '', style }) => h('button', { type: 'button', class: `sqcard ${a == null ? '' : 'fit' + a} ${cls}`, 'data-pid': p.id, style, 'aria-pressed': app.sel === p.id, onclick: () => tap(p) },
    h('span', { class: 'sqrole' }, label || SHORT[role], a == null ? '' : fitMark(a, 13), up ? h('small', { class: 'squp', 'aria-label': `入れると${up}強くなる` }, `+${up}`) : ''), h('span', { class: 'sqmid' }, face(p, 34, { kit: c.kit.c1 }), p.cond && (app.sel == null || app.sel === p.id) ? FIT(p) : '', n), h('span', { class: 'sqname' }, short(p)));
  // 大きい数字は、いつも本来の総合。今日の調子と位置による増減は、下に小さく分けて出す
  const num = (p, role) => { const d = condUp(p) + (role ? aptUp(p, role) : 0); return h('b', { class: overall(p) > 99 ? 'o3' : '' }, overall(p), d ? h('small', { class: d > 0 ? 'sqplus' : '', 'aria-label': `今日は${signed(d)}` }, signed(d)) : ''); }, diff = (d, p) => h('b', { class: 'sqdiff ' + (d > 0 ? 'sqplus' : d < 0 ? 'sqminus' : '') }, signed(d), h('small', { class: 'sqov' }, h('i', null, '総合'), overall(p)));
  const tap = (p) => {
    audio.play('tap'); const id = p.id, slots = C.slotsOf(c), i = c.order.indexOf(app.sel), j = c.order.indexOf(id);
    if (app.sel == null) app.sel = id; else if (app.sel === id) app.sel = null; else if (i < 0 && j < 0) app.sel = id;
    else { const s = byId(app.sel), si = i < 0 ? null : slots[i], sj = j < 0 ? null : slots[j];
      if ((sj && CX(sj, s.pos)) || (si && CX(si, p.pos))) { audio.play('no'); toast('キーパーと代われるのは、キーパーだけ'); return; }
      const old = C.power(c); if (i >= 0) C.swap(c, i, id); else C.swap(c, j, app.sel); const d = Math.round((C.power(c) - old) * slots.length);
      moved = { ids: [id, app.sel], d }; app.sel = null; app.save(); audio.play(d > 0 ? 'up' : 'ok'); }
    draw(true);
  };
  const draw = (anim) => {
    const old = anim && new Map([...box.querySelectorAll('[data-pid]')].map((e) => [e.dataset.pid, e.getBoundingClientRect()])), slots = C.slotsOf(c), form = spread([['GK', 0, 0.05], ...FORMATIONS[c.form]], pitch.clientWidth || innerWidth - 32), s = app.sel == null ? null : byId(app.sel), si = s ? c.order.indexOf(s.id) : -1, bad = c.order.filter((id, i) => apt(byId(id), slots[i]) < 2).length;
    const rest = c.squad.filter((p) => !c.order.includes(p.id)), srole = si < 0 ? null : slots[si];
    // 控えのうち、入れると強くなる人
    const gain = (p) => Math.max(0, ...slots.map((r, i) => (CX(r, p.pos) || apt(p, r) < 2 ? 0 : val(p, r) - val(byId(c.order[i]), r)))), hot = new Map(s ? [] : rest.map((p) => [p, gain(p)]).filter((x) => x[1] > 1));
    put(clear(top), h('div', { class: 'seg formseg' }, Object.keys(FORMATIONS).map((f) => btn(f === c.form ? 'on' : '', [f, h('small', null, FORM_LABEL[f]), C.formLv(c, f) ? h('i', { class: 'mlv', 'aria-label': `熟練${C.formLv(c, f)}` }, '●'.repeat(C.formLv(c, f))) : ''], () => { c.form = f; app.save(); draw(true); }))),
      h('div', { class: 'sqstat' }, h('span', null, h('small', null, '戦力'), h('b', { class: moved?.d > 0 ? 'bump' : '' }, C.power(c).toFixed(1))), s ? h('span', { class: 'sqwarn ask' }, '数字は、入れ替えたときの増減') : h('span', { class: 'sqwarn' + (bad ? ' ng' : '') }, bad ? [fitMark(1, 14), `${bad}人が不慣れな位置`] : [fitMark(3, 14), '全員が力を出せる位置']), btn('btn sm sub', 'おまかせ', () => { C.pickQ(c, C.autoPick); app.sel = null; app.save(); const no = C.lacking(c); toast(no.length ? `${no.join('と')}をこなせる選手が足りない` : '全員を、力を出せる位置に置いた'); draw(true); })));
    pitch.querySelectorAll('button').forEach((e) => e.remove());
    form.forEach(([pos, x, z, k], i) => {
      const p = byId(c.order[i]), role = slots[i], [y, m] = ROWY[pos], style = { left: x + '%', top: y - (z - m) * (innerHeight < 700 ? 12 : 45) + '%', ...(k < 1 ? { zoom: k } : {}) }, a0 = apt(p, role);
      if (!s || s === p) { pitch.append(card(p, { role, a: a0, n: num(p, role), style, cls: s ? 'on' : moved?.ids.includes(p.id) ? 'hit' : '' })); return; }
      if (CX(role, s.pos) || (srole && CX(srole, p.pos))) { pitch.append(card(p, { role, n: h('b', { class: 'sqno' }, '不可'), style, cls: 'no' })); return; }
      const a = apt(s, role); pitch.append(card(p, { role, a, n: diff(val(s, role) - val(p, role) + (srole ? val(p, srole) - val(s, srole) : 0), p), style, cls: a > 1 ? 'can' : 'dim' }));
    });
    // 絆で結ばれた2人を線でつなぐ。太いほど深い
    const at = form.map(([pos, x, z]) => [x, ROWY[pos][0] - (z - ROWY[pos][1]) * (innerHeight < 700 ? 12 : 45)]); let bl = ''; for (let i = 0; i < form.length; i++) for (let j = i + 1; j < form.length; j++) { const v = C.bondLv(C.bondPt(c, c.order[i], c.order[j])); if (v) bl += `<path vector-effect="non-scaling-stroke" d="M${at[i][0]} ${at[i][1]}L${at[j][0]} ${at[j][1]}" class="b${v}"/>`; } const du = duos(c.order.map(byId)); for (const x of du) bl += `<path vector-effect="non-scaling-stroke" d="M${at[x.a][0]} ${at[x.a][1]}L${at[x.b][0]} ${at[x.b][1]}" class="bd"/>`; pitch.querySelector('.bline').innerHTML = bl;
    // 選んだ選手の内訳。慣れない位置なら、あと何試合で覚えるかも出す
    const left = (p, r) => { const a = r ? apt(p, r) : 3; return a > 2 || p.pos === 'GK' || p.r2.length > 2 ? '' : h('p', { class: 'sqlearn' }, `あと${Math.ceil(LEARN_AT[a] - (p.rx?.[r] || 0))}試合で、この位置を覚える`); };
    const eq = (l, v) => (v ? h('span', null, l, h('b', null, signed(v))) : '');
    put(clear(info), s ? h('button', { type: 'button', class: 'sqwho', 'aria-label': `${s.name}のページへ`, onclick: () => { audio.play('tap'); app.go('player', { id: s.id, back: { tab: 'squad' } }); } }, face(s, 46, { kit: c.kit.c1 }), h('div', null, h('p', null, h('b', null, short(s)), tag(s), srole && !PLAY[s.ps].ro.includes(srole) ? h('small', { class: 'off' }, `${PLAY[s.ps].name}は出ない`) : h('small', null, PLAY[s.ps].name)), h('p', { class: 'sqeq' }, h('span', null, '総合', h('b', null, overall(s))), eq('調子', condUp(s)), srole ? eq('位置', aptUp(s, srole)) : '', condUp(s) || (srole && aptUp(s, srole)) ? h('span', { class: 'sum' }, 'いま', h('b', null, val(s, srole))) : ''), left(s, srole)), icon('next', 20, 3.4))
      : [h('div', { class: 'fitkey' }, [3, 2, 1, 0].map((a) => h('span', { class: 'fitchip fit' + a }, fitMark(a, 13), FIT_NAME[a], APT_UP[a] ? h('span', null, signed(APT_UP[a])) : ''))), h('p', { class: 'mu sm' }, '大きい数字は総合、小さい数字は今日の調子と位置の分', h('br'), hot.size ? '黄色い数字の控えは、入れるとその分だけ強くなる' : '選手を押すと、置ける場所が光り、入れ替えたときの増減が出る'), duoList(du, (i) => short(byId(c.order[i])))]);
    const bv = (p) => (CX(srole, p.pos) ? -99 : val(p, srole)), list = srole ? rest.sort((x, y) => bv(y) - bv(x)) : rest.sort((x, y) => (hot.get(y) || 0) - (hot.get(x) || 0) || val(y) - val(x)), sx = bench.scrollLeft;
    put(clear(bench), h('span', { class: 'sqlab' }, srole ? '合う順' : '控え'), list.map((p) => (!srole ? card(p, { label: SHORT[p.ro], n: num(p), up: hot.get(p), cls: s === p ? 'on' : moved?.ids.includes(p.id) ? 'hit' : hot.has(p) ? 'hot' : '' }) : CX(srole, p.pos) ? card(p, { label: SHORT[p.ro], n: h('b', { class: 'sqno' }, '不可'), cls: 'no' }) : card(p, { role: srole, a: apt(p, srole), n: diff(val(p, srole) - val(s, srole), p), cls: apt(p, srole) > 1 ? 'can' : 'dim' }))));
    bench.scrollLeft = srole ? 0 : sx; const st = STYLES[c.style || 'all'];
    put(clear(more), h('button', { class: 'styb', type: 'button', onclick: () => { audio.play('tap'); pickStyle(app, c, () => draw()); } }, h('span', null, h('small', null, 'クラブの持ち味'), h('b', null, st.name, C.styleLv(c) ? h('i', { class: 'mlv' }, '●'.repeat(C.styleLv(c))) : ''), h('small', null, st.play)), h('em', null, '変える')));
    if (old && !matchMedia('(prefers-reduced-motion:reduce)').matches) for (const e of box.querySelectorAll('[data-pid]')) { const a = old.get(e.dataset.pid), b = e.getBoundingClientRect(); if (a && (Math.abs(a.x - b.x) > 2 || Math.abs(a.y - b.y) > 2)) e.animate([{ translate: `${a.x + a.width / 2 - b.x - b.width / 2}px ${a.y + a.height / 2 - b.y - b.height / 2}px`, zIndex: 5 }, { translate: '0 0', zIndex: 5 }], { duration: 300, easing: 'cubic-bezier(.2,.9,.3,1)' }); }
    moved = null; if (anim && srole) { const r = bench.getBoundingClientRect(), q = body.getBoundingClientRect(); if (r.bottom > q.bottom - 8) body.scrollBy({ top: r.bottom - q.bottom + 14, behavior: 'smooth' }); }
  };
  put(box, top, pitch, info, bench, more); put(body, box); draw();
}
// 先発の中の、かみ合う2人。黄色い線でも結ぶ
const duoList = (l, nm) => h('ul', { class: 'hdu' }, l.length ? l.map((x) => h('li', null, h('b', null, `${nm(x.a)} → ${nm(x.b)}`), h('span', null, `${DUO[x.k].name}。${DUO[x.k].t}`))) : h('li', null, h('span', null, 'パスが長所の人と、快足の人を先発にそろえると、出す人が持ったときに走り出しが増える')));
// クラブの持ち味を、説明を読みくらべて選ぶ
function pickStyle(app, c, done) {
  const close = dialog({ title: 'クラブの持ち味', cls: 'tall', body: h('div', { class: 'stylist' }, Object.entries(STYLES).map(([k, v]) => h('button', { type: 'button', class: k === (c.style || 'all') ? 'on' : '', onclick: () => { c.style = k; app.save(); audio.play('ok'); close(); done(); } }, h('b', null, v.name), h('span', null, v.play)))), actions: act([]) });
}

// ---- 移籍 ----
function tabMarket({ app, c, body, a, redraw, go }) {
  const view = a.view || 'world', full = c.squad.length >= C.SQUAD_MAX;
  put(body, seg([['world', '世界'], ['scout', '国内'], ['clubs', '他クラブ'], ['sale', ['放出', C.offerCount(c) ? h('i', { class: 'offn' }, C.offerCount(c)) : '']]], view, (v) => go('market', { view: v })), view === 'world' || view === 'sale' ? '' : h('p', { class: 'mu sm', style: 'margin:8px 0' }, `登録 ${c.squad.length}/${C.SQUAD_MAX}人　${view === 'scout' ? '候補は1節ごとに入れ替わる。いつでも獲得できる' : C.windowText(c)}`));
  if (view === 'world') return worldView({ app, c, body, redraw });
  if (view === 'sale') return saleView({ app, c, body, redraw });
  const no = shortOf(c); if (no.length) put(body, h('p', { class: 'warn' }, `${no.map((k) => ROLES[k].name).join('と')}をこなせる選手が足りない`));
  if (view === 'scout') { put(body, c.scout.map((p, i) => (p ? row(p, `${p.age}歳　伸びしろ${C.room(p)}　年俸${n0(C.wage(p))}万`, () => scoutDialog(app, c, i, redraw), h('span', { class: 'rt' }, h('b', { class: 'pr' }, yen(C.price(p))), gainBadge(c, p))) : h('div', { class: 'pl f5 mu' }, h('span'), h('span'), '獲得した')))); return; }
  const pos = a.pos || '', div = a.div ?? c.div, up = pos === 'up', gn = (p) => bestSlot(c, p)?.d || 0, L = (pos === 'good' ? C.market(c, { div }).filter((x) => C.willing(c, x.p, x.club) && why(c, x.p, x.club).some((q) => q.good)).sort((x, y) => dealRate(c, x.p, x.club) - dealRate(c, y.p, y.club) || overall(y.p) - overall(x.p)) : up ? C.market(c, { div }).filter((x) => gn(x.p) > 0 && C.willing(c, x.p, x.club)).sort((x, y) => gn(y.p) - gn(x.p)) : C.market(c, { pos, div })).slice(0, 40), open = C.windowOpen(c);
  put(body, h('div', { class: 'chips lt rf' }, [['', '全員'], ['up', '補強になる'], ['good', '買い時'], ...Object.keys(ROLES).sort((x, y) => no.includes(y) - no.includes(x)).map((k) => [k, no.includes(k) ? [SHORT[k], h('i', { class: 'lackdot' }, '不足')] : SHORT[k]])].map(([k, l]) => btn(k === pos ? 'on' : '', l, () => go('market', { pos: k }), { aria: ROLES[k] ? ROLES[k].name + (no.includes(k) ? '（不足）' : '') : undefined }))), h('div', { style: 'height:6px' }), seg([...FAR.filter((d) => d >= c.div).reverse(), 1, 2, 3, ...(isFar(c.div) ? [] : [4, 5])].map((d) => [d, C.DIV_NAME[d].replace('リーグ', '')]), div, (v) => go('market', { div: v })),
    full ? h('p', { class: 'warn' }, '登録がいっぱい。「放出」で送り出す選手を選ぼう') : '',
    up && !L.length ? mu('ここには、いまの先発より強く、来てくれる選手がいない') : pos === 'good' && !L.length ? mu('ここには、いま安く手放すクラブがない。次の期間には変わる') : '', h('div', { style: 'margin-top:6px' }, L.map(({ p, club }) => { const x = c.nego[p.id], ok = C.willing(c, p, club); return row(p, `${teamById(club).short}　${p.age}歳　伸びしろ${C.room(p)}`, () => buyDialog(app, c, p, club, redraw), h('span', { class: 'rt' }, h('b', { class: 'pr' }, yen(C.price(p) * dealRate(c, p, club))), why(c, p, club).map((q) => h('small', { class: q.good ? 'dlg1' : 'dlg0' }, q.t)), h('small', { class: 'mu' }, x === 'x' ? '交渉決裂' : x ? `${n0(x)}万で合意` : !ok ? '来てくれない' : open ? '' : '期間外'), ok ? gainBadge(c, p) : '')); })));
}
// 放出リスト。載せた選手に来たオファーを見比べて、売り先を決める
function saleView({ app, c, body, redraw }) {
  const L = C.saleList(c), open = C.windowOpen(c), rest = c.squad.filter((p) => !p.sale).sort((x, y) => c.order.includes(x.id) - c.order.includes(y.id) || overall(x) - overall(y));
  put(body, h('p', { class: 'mu sm', style: 'margin:8px 0' }, `登録 ${c.squad.length}/${C.SQUAD_MAX}人　${C.windowText(c)}`), mu(open ? 'オファーは1節ごとに入れ替わる。待てば、もっと高い額が来ることもある' : '載せておくと、次の移籍期間にオファーが届く'), h('p', { class: 'dlh' }, h('b', null, `いま人気の位置は${ROLES[hotRole(c)].name}`), `売る額が${Math.round((HOT_SELL - 1) * 100)}%上がる。人気は、次の移籍期間に変わる`));
  put(body, h3('放出リスト', h('span', { class: 'mu sm' }, `${L.length}人`)), L.length ? L.map(({ p, offers }) => h('div', { class: 'sale' }, row(p, `${p.age}歳　相場${yen(C.price(p))}`, null, h('span', { class: 'rt' }, btn('btn sm sub', '外す', () => { C.setSale(c, p, false); app.save(); redraw(); }))),
    offers.map((o) => { const q = C.swapOf(c, o); return h('div', { class: 'offr' }, shirt(teamById(o.club).home, 28), h('span', null, h('b', null, teamById(o.club).short), h('small', { class: 'mu' }, C.DIV_NAME[C.divOf(c, o.club)])), h('strong', { class: C.worth(c, o) >= C.price(p) ? 'hi' : '' }, q ? `選手と${yen(o.fee)}` : yen(o.fee)), q ? h('div', { class: 'dls' }, row(q, `${q.age}歳　伸びしろ${C.room(q)}　相場${yen(C.price(q))}`)) : '',
      btn('btn sm sub', '断る', () => { C.refuse(c, o); app.save(); redraw(); }), btn('btn sm', '売る', () => dialog({ title: `${p.name}を${teamById(o.club).short}へ`, body: `${q ? `${q.name}（総合${overall(q)}・${q.age}歳）と${yen(o.fee)}を受け取って` : `${yen(o.fee)}で`}送り出します。${c.order.includes(p.id) ? '先発の選手なので、編成は組み直しになります。' : ''}${p.star ? '一度手放した名手は、もう口説けません。' : ''}今年は買い戻せません。`, actions: [{ label: 'やめる', cls: 'sub' }, { label: q ? '交換する' : '売る', fn: () => { const ok = C.acceptOffer(c, o); app.save(); audio.play(ok ? 'coin' : 'no'); toast(ok ? `${ok.name}を送り出した` : '人数が足りず、出せなかった'); redraw(); } }] }))); }),
    offers.length ? '' : h('p', { class: 'mu sm' }, !open ? '移籍期間になると届く' : !C.canList(c, p) ? '人数が足りないので、いまは出せない' : 'この節のオファーは、すべて断った。次の節にまた届く'))) : mu('まだいない。下から選手を選んで載せよう'),
    h3('リストに載せる'), rest.map((p) => { const ok = C.canList(c, p); return row(p, `${c.order.includes(p.id) ? '先発' : '控え'}　${p.age}歳　相場${yen(C.price(p))}${p.ro === hotRole(c) ? '　人気の位置' : ''}`, null, h('span', { class: 'rt' }, ok ? btn('btn sm sub', '載せる', () => { C.setSale(c, p, true); app.save(); const n = C.offersFor(c, p).length; audio.play(n ? 'up' : 'ok'); toast(n ? `${p.name}に${n}件のオファーが届いた` : `${p.name}を放出リストに載せた`); redraw(); }) : h('small', { class: 'mu' }, p.got === c.season ? '加入した年は出せない' : '人数が足りない'))); }));
}
function scoutDialog(app, c, i, done) {
  const p = c.scout[i], v = C.price(p);
  dialog({ title: p.name, body: [h('p', { class: 'mu sm metal' }, `総合${overall(p)}　${p.age}歳　伸びしろ${C.room(p)}　年俸${yen(C.wage(p))}`), compare(c, p), about(p), mindLine(p), skillLine(p), traits(p, true), statBars(p)], actions: act([{ label: `${yen(v)}で獲得`, snd: 'ok', fn: () => { if (c.squad.length >= C.SQUAD_MAX) { toast('登録がいっぱい'); return; } if (c.money < v) { audio.play('no'); toast(`あと${yen(v - c.money)}足りない`); return; } c.money -= v; const q = C.sign(c, i); C.say(c, `${q.name}が加入`); audio.play('coin'); welcome(app, q, { tab: 'market', view: 'scout' }); } }], 'やめる') });
}
function buyDialog(app, c, p, club, done) {
  const t = teamById(club), v = Math.round(C.price(p) * dealRate(c, p, club) / 10) * 10, ys = why(c, p, club), x = c.nego[p.id], can = C.windowOpen(c) && x !== 'x' && c.squad.length < C.SQUAD_MAX, fees = typeof x === 'number' ? [[x, '合意した額']] : C.shape(c, 'an', 'b') ? [[C.askFor(c, p, club), '相手の下限']] : [[v, '控えめ'], [Math.round(v * 0.125) * 10, '上乗せ'], [Math.ceil(v * 0.171) * 10, '満額で即決']];
  const bid = (fee) => { if (c.money < fee) { audio.play('no'); toast(`あと${yen(fee - c.money)}足りない`); return; } const o = C.offer(c, p.id, fee); app.save();
    if (o.k === 'ok') { news(app); welcome(app, o.p, { ...app.arg, tab: 'market', view: 'clubs' }); } else if (o.k === 'ask') { audio.play('up'); done(); buyDialog(app, c, p, club, done); toast(`${t.short}「${yen(o.ask)}なら手放す」`); } else { audio.play('no'); toast(o.k === 'will' ? `${p.name}「もっと上のクラブで戦いたい」` : `${t.short}「話にならない」`); done(); } };
  dialog({ title: fullName(p), body: [h('p', { class: 'mu sm' }, `${t.name}（${C.DIV_NAME[C.divOf(c, club)]}）`), h('p', { class: 'metal', style: 'margin:4px 0 8px;font-weight:700' }, `総合${overall(p)}　${p.age}歳　伸びしろ${C.room(p)}　年俸${yen(C.wage(p))}`), ys.length ? h('ul', { class: 'dlw' }, ys.map((q) => h('li', { class: q.good ? 'g' : '' }, h('b', null, q.t), q.note))) : '', compare(c, p), about(p), mindLine(p), skillLine(p), traits(p, true), statBars(p),
    h('p', { class: 'mu sm', style: 'margin-top:10px' }, x === 'x' ? 'この節の交渉は終わった。次の節にまた話せる' : !C.windowOpen(c) ? C.windowText(c) : typeof x === 'number' ? 'この額を出せば、すぐに移籍が決まる' : C.willing(c, p, club) ? C.shape(c, 'an', 'b') ? '値踏みの部屋が、相手の下限を見ぬいた。この額で決まる' : '控えめだと2回に1回は決裂し、この節はもう話せない。上乗せなら、ほぼ条件を出してくれる' : c.sold.includes(p.id) ? '送り出したばかりの選手は、今年は戻ってこない' : t.far ? 'まだ来てくれそうにない。先発の戦力を上げるか、上のリーグへ行こう' : 'まだ来てくれそうにない。先発の戦力を上げるか、上の部へ行こう')],
    actions: act(can ? fees.map(([f, l], i) => ({ label: `${l}　${yen(f)}`, cls: i === fees.length - 1 ? '' : 'sub', fn: () => bid(f) })) : [], 'やめる') });
}

// ---- 育成 ----
function tabGrow(X) {
  const { app, c, body, a, go } = X, V = { proj: projView, bond: bondView, type: typeView }, sub = V[a.sub] ? a.sub : 'men'; put(body, seg([['men', '選手'], ['proj', '特別特訓'], ['bond', '絆'], ['type', '型']], sub, (v) => go('grow', { sub: v })), h('div', { style: 'height:10px' })); if (V[sub]) return V[sub](X);
  put(body, h('label', { class: 'f', style: 'margin-top:0' }, '練習の重点'), seg(Object.entries(C.FOCUS), c.focus, (v) => { c.focus = v; app.save(); }), h('p', { class: 'mu sm', style: 'margin:8px 0 4px' }, '試合に出るほど早く育ち、成長を重ねると特技を覚える。選手を押すと、成長の記録と特訓へ'),
    c.squad.slice().sort((x, y) => c.order.includes(y.id) - c.order.includes(x.id) || overall(y) - overall(x)).map((p) => row(p, `${p.age}歳　伸びしろ${C.room(p)}　契約${p.con <= 1 ? '今年まで' : `あと${p.con}年`}`, () => app.go('player', { id: p.id, back: { tab: 'grow' } }), h('span', { class: 'rt' }, p.pick ? h('b', { class: 'pickb' }, '特技を選ぶ') : h('b', { style: 'font-size:14px' }, `${p.s.g}点 ${p.s.a}助`), xpBar(p) || h('small', { class: 'mu' }, '伸びきった'), h('small', { class: 'mu' }, c.order.includes(p.id) ? '先発' : '控え')))));
}

// ---- クラブ ----
function tabOffice(X) {
  const { c, body, a, go } = X, V = { town: townView, build: buildView, staff: staffView, way: wayView }, sub = V[a.sub] ? a.sub : 'town';
  put(body, seg([['town', ['運営', c.spon.k ? '' : h('i', { class: 'lackdot' }, '！')]], ['build', '施設'], ['staff', 'コーチ'], ['way', '歩み']], sub, (v) => go('office', { sub: v })), h('div', { style: 'height:10px' })); V[sub](X);
}
function wayView({ app, c, body }) {
  put(body, h3('世界への道'), roadMap(c),
    questWay(c),
    c.heat ? [h3(`王者の重圧 ${c.heat}/${C.HEAT_MAX}`), mu(`日本一や世界一になるほど上がる。国内の1部と海外のライバルが強くなり、年俸とは別に手当が${c.heat * 6}%かかる。優勝を逃すと下がる`)] : '',
    c.hall.length ? [h3('クラブの殿堂'), h('ul', { class: 'lst' }, c.hall.map((p) => h('li', null, h('b', null, `${p.name}（${p.pos}）`), h('span', null, `${p.ap}試合${p.g}点　${p.s}年目に引退`))))] : '',
    h3('栄光'), c.honor.length ? h('ul', { class: 'lst' }, c.honor.slice().reverse().map((x) => h('li', null, h('b', null, x.t), h('span', null, `${x.s}年目`)))) : mu('まだない。最初のタイトルを取ろう'),
    c.history.length ? [h3('これまでの歩み'), h('ul', { class: 'lst' }, c.history.slice(-12).reverse().map((x) => h('li', null, h('span', null, `${x.s}年目　${C.DIV_NAME[x.div]}`), h('b', null, `${x.rank}位　${x.w}勝${x.d}分${x.l}負`))))] : '',
    h3('クラブデータ'), mu(`いまはデータ${app.data.slot + 1}。クラブは${C.SLOTS}つまで保存できる`), btn('btn sm sub', '切り替える・新しく始める', () => app.go('slots')));
}

// ---- 1年のまとめ ----
function review(app, c, col) {
  const v = c.rv, tog = (list, id) => { const i = list.indexOf(id); if (i >= 0) list.splice(i, 1); else list.push(id); app.save(); app.refresh(); };
  const cost = v.keep.reduce((a, id) => a + C.renewCost(c.squad.find((p) => p.id === id)), 0), left = c.squad.length - v.ends.length + v.keep.length, abroad = isFar(v.from), title = v.world?.champ ? '世界一' : v.champ ? '日本一' : abroad && v.rank === 1 ? `${C.DIV_NAME[v.from]} 優勝` : v.move < 0 ? `${C.DIV_NAME[v.to]}へ昇格` : v.move > 0 ? `${C.DIV_NAME[v.to]}へ降格` : `${v.season}年目のまとめ`;
  const pick = (on, p, sub, fn) => row(p, sub, fn, h('span', { class: 'tg' + (on ? ' on' : '') }, on ? '残す' : '別れる'));
  return h('div', { class: 'scr flat rv', style: { '--bg': col, '--fg': fg(col) } }, h('div', { class: 'head' }, btn('rnd', icon('back'), () => app.go('home'), { snd: 'back', aria: '戻る' }), h('h1', { class: 'lg' }, `${v.season}年目 終了`), h('span', { class: 'pill yen' }, yen(c.money))), h('div', { class: 'scroll' },
    h('div', { class: 'card hero' }, h('h2', null, title), h('p', null, `${C.DIV_NAME[v.from]} ${v.rank}位`, v.cup != null ? `　全国杯 ${v.cup === 4 ? '優勝' : `${C.CUP_ROUND[v.cup]}敗退`}` : '', v.world ? `　世界一決定戦 ${v.world.champ ? '優勝' : `${C.CUPS.w.rd[v.world.r]}敗退`}` : abroad && LEAGUES[v.from].fin ? '　世界一決定戦には届かず' : '')),
    v.far?.list.length || v.far?.news ? h('div', { class: 'card' }, invite(v, c), v.far.list.length ? [h('h3', null, '来年の舞台'), stagePick(c, v.far.list, v.far.next, (d) => { v.far.next = d; app.save(); app.refresh(); })] : '') : '',
    h('div', { class: 'card' }, h('h3', null, 'お金と目標'), h('ul', { class: 'lst' }, h('li', null, h('span', null, `${v.rank}位の賞金`), h('b', null, '+' + yen(v.prize))), v.extra ? h('li', null, h('span', null, `相手の強さ「${LEVELS[v.lv].name}」の上乗せ`), h('b', null, '+' + yen(v.extra))) : '', v.goals.map((g) => h('li', null, h('span', null, `目標「${g.t}」`), h('b', { class: g.ok ? '' : 'mu' }, g.ok ? '+' + yen(g.pay) : '届かず'))), v.deep?.spon ? h('li', null, h('span', null, `${v.deep.spon.name}の成果報酬`), h('b', null, '+' + yen(v.deep.spon.v))) : '', h('li', null, h('span', null, 'フロントの信頼'), h('b', null, Math.round(c.trust))), (v.deep?.coach || []).map(([n, l]) => h('li', null, h('span', null, `コーチの${n}`), h('b', null, `★${l}に成長`))))),
    h('div', { class: 'card' }, h('h3', null, '表彰'), h('ul', { class: 'lst' }, v.top[0] ? h('li', { class: v.top[0].t === 'me' ? 'mine' : '' }, h('span', null, '得点王'), h('b', null, `${v.top[0].n}（${nm(c, v.top[0].t)}）${v.top[0].g}点`)) : '', v.mvp ? h('li', null, h('span', null, 'チームの最優秀選手'), h('b', null, `${v.mvp.name}　平均${v.mvp.r.toFixed(1)}`)) : '', h('li', null, h('span', null, '1部の優勝'), h('b', null, nm(c, v.best))), v.wtop ? h('li', { class: v.wtop === 'me' ? 'mine' : '' }, h('span', null, '今年の世界一'), h('b', null, nm(c, v.wtop))) : '', v.cupTop ? h('li', null, h('span', null, '全国杯の優勝'), h('b', null, nm(c, v.cupTop))) : '')),
    yearCard(c, v),
    v.grew ? h('div', { class: 'card' }, h('h3', null, '今年いちばん伸びた選手'), h('p', { class: 'grw' }, v.grew.name, h('b', null, `${v.grew.to - v.grew.d} → ${v.grew.to}`))) : '',
    v.dream?.length ? h('div', { class: 'card' }, h('h3', null, 'クラブの夢をかなえた'), h('ul', { class: 'lst' }, v.dream.map((id) => { const x = C.DREAMS.find((q) => q.id === id); return h('li', null, h('b', null, x.name), h('span', null, `+${n0(x.coins)}コイン`)); }))) : '',
    v.ask ? h('div', { class: 'card' }, h('h3', null, '来年の相手の強さ'), mu(v.ask > 0 ? `今年は圧倒した。「${LEVELS[v.lv + 1].name}」に上げると、リーグ賞金が×${C.LV_PRIZE[v.lv + 1]}になる` : `苦しい1年だった。「${LEVELS[v.lv - 1].name}」に下げてもいい`), seg([[v.lv, LEVELS[v.lv].name], [v.lv + v.ask, LEVELS[v.lv + v.ask].name]], app.data.set.level, (x) => { app.data.set.level = x; app.save(); })) : '',
    v.heat > 0 ? h('div', { class: 'card' }, h('h3', null, '追われる立場'), h('p', null, `王者の重圧が${c.heat}に上がった。${abroad ? '海外' : '1部'}のライバルは、打倒${c.short}で強くなってくる`)) : '',
    v.gone.length ? h('div', { class: 'card' }, h('h3', null, '引退'), h('ul', { class: 'lst' }, v.gone.map((p) => h('li', null, h('b', null, p.name), h('span', null, `${p.age}歳　${p.ap}試合${p.g}点`))))) : '',
    v.ends.length ? h('div', { class: 'card' }, h('h3', null, '契約が切れる選手'), mu('押すと、残すか別れるかを切り替える。残すと2年延びる'), v.ends.map((id) => { const p = c.squad.find((q) => q.id === id); return pick(v.keep.includes(id), p, `${p.age}歳　伸びしろ${C.room(p)}　延長${n0(C.renewCost(p))}万`, () => tog(v.keep, id)); }), h('p', { style: 'text-align:right;font-weight:700;margin-top:6px' }, `延長の合計 ${yen(cost)}`)) : '',
    h('div', { class: 'card' }, h('h3', null, '下部組織から上がる若手'), v.youth.map((p, i) => pick(v.join.includes(i), p, `${p.age}歳　伸びしろ${C.room(p)}`, () => tog(v.join, i)))),
    v.up.length ? h('div', { class: 'card' }, h('h3', null, '昇格するほかのクラブ'), h('p', null, v.up.map((id) => nm(c, id)).join('、'))) : ''),
    h('div', { class: 'foot' }, btn('btn', `${c.season}年目へ${v.far && (abroad || isFar(v.far.next)) ? `（${C.DIV_NAME[v.far.next]}）` : ''}`, () => { const over = left + v.join.length - C.SQUAD_MAX; const next = () => { C.closeSeason(c); app.save(); audio.play('win'); app.go('club'); }; over > 0 ? dialog({ title: '登録がいっぱい', body: `あと${over}人、別れる選手を選ぶか、若手を見送ってください。`, actions: [{ label: '選びなおす', cls: 'sub' }] }) : cost > c.money ? dialog({ title: '資金が足りません', body: `延長すると${yen(cost - c.money)}の赤字になります。このまま進みますか？`, actions: [{ label: '選びなおす', cls: 'sub' }, { label: '赤字で進む', fn: next }] }) : next(); }, { snd: 'ok' })));
}

// ---- 試合を始める ----
const moneyList = (l) => h('ul', { class: 'lst', style: 'margin-top:8px' }, l.map(([n, v]) => h('li', null, h('span', null, n), h('b', { class: v < 0 ? 'neg' : '' }, (v > 0 ? '+' : '−') + yen(Math.abs(v))))), h('li', null, h('span', null, 'クラブの収支'), h('b', null, ((s) => (s < 0 ? '−' : '+') + yen(Math.abs(s)))(l.reduce((a, x) => a + x[1], 0)))));
export const upList = (ups, roles = []) => (ups.length + roles.length ? h('ul', { class: 'lst', style: 'margin-bottom:8px' }, roles.map((x) => h('li', null, h('b', null, x.name), h('span', { class: 'upn' }, `${ROLES[x.role].name}を覚えた`))), ups.map((u) => h('li', null, h('b', null, `${u.p.name}　`, h('span', { class: u.to > u.from ? 'upn' : 'mu' }, u.to > u.from ? `${u.from} → ${u.to}` : u.to)), h('span', null, u.pick ? '新しい特技を選べる' : Object.entries(u.got).map(([k, v]) => h('i', { class: u.by?.includes(k) ? 'hgd' : 'hgn' }, `${SUB[k][0]}+${v}`))))), ups.some((u) => !u.pick && u.by?.length) ? h('li', { class: 'mu' }, h('span', null, '黄色は、試合でしたプレーから伸びた能力')) : '') : '');
function after(app, out) { const c = app.data.club; let crown = null; if (out.done) { const e = C.endSeason(c); if (e.champ) app.data.rec.title++; crown = e.world && e; app.data.coins += c.rv.q.coins; for (const id of c.rv.dream) app.data.coins += C.DREAMS.find((x) => x.id === id).coins; audio.play(e.move < 0 || e.champ || (isFar(e.from) && e.rank === 1) ? 'win' : 'up'); } app.save(); news(app); const home = () => app.go(out.wd.rep && !out.done ? 'report' : 'club'), go = crown ? () => app.go('crown', { season: c.rv.season, next: home }) : home; out.wake && c.squad.some((p) => p.id === out.wake.id) ? app.go('reveal', { id: out.wake.id, kind: 'wake', wake: out.wake, next: go }) : go(); }
const aimLine = (o) => { const a = o.wd.aim; if (!a || a.to === a.from) return ''; const s = starById(a.id); return h('div', { class: 'aimm in' }, face(W.starPlayer(s), 40), h('span', null, h('small', { class: 'mu' }, a.to >= 100 ? '心は決まった' : '本命の気持ち'), h('b', null, s.name), h('i', { class: 'mtr hot' }, h('u', { style: { width: a.to + '%' } }))), h('strong', null, `+${a.to - a.from}`)); };
const derbyLine = (c, o) => (o.derby ? h('p', { style: 'font-weight:700;margin-bottom:8px' }, `宿敵${nm(c, c.foe.id)}との通算　${o.derby.w}勝${o.derby.d}分${o.derby.l}敗`) : '');
const finLine = (c, o) => (o.fin ? h('p', { class: 'warn', style: 'margin:0 0 8px' }, `${C.DIV_NAME[c.div]}を${o.fin === 1 ? '優勝した' : `${o.fin}位で終えた`}。次は世界一決定戦だ`) : '');
function cupTitle(out) { const K = C.CUPS[out.cup.k], r = K.rd[out.cup.rd]; return out.cup.champ ? (out.cup.k === 'w' ? '世界一' : `${K.name} 優勝`) : out.cup.win ? `${r}を突破` : `${r}で敗退`; }
export function startClub(app) {
  const c = app.data.club, f = C.nextFixture(c), level = app.data.set.level, me = app.team('me'), op = C.rival(c, f.op); let out = null;
  app.start({ teams: [me, op], level, venue: venueOf(c, f), label: C.fixtureName(f, c), knockout: f.cup, match: { edge: edgeOf(c, f), ...C.yokeMatch(c, f, overall) }, forfeit: () => after(app, C.finishMatch(c, { my: 0, op: 3, level })), onQuit: () => app.go('club'), onDone: (res, play) => {
    const G = (t) => res.goals.filter((g) => g.team === t).map((g) => ({ i: g.own ? -1 : g.p.idx, a: g.assist ? g.assist.idx : -1 }));
    out = C.finishMatch(c, { my: res.score[0], op: res.score[1], pens: res.pens, ratings: res.ratings, level, log: res.log, stats: res.stats, goals: { me: G(0), op: G(1) }, show: res.goals.reduce((a, g) => a + (g.team || g.own ? 0 : Math.max(0, ...(g.how || []).map((k) => finishById(k)?.r || 0))), 0) }); const lines = settle(app, res, level); app.save();
    resultPanel(app, play, { title: out.cup ? cupTitle(out) : titleOf(res), res, lines, extra: [finLine(c, out), offLine(c, out), derbyLine(c, out), aimLine(out), deepList(out.deep), upList(out.ups, out.roles), moneyList(out.money)], actions: [btn('btn', '次へ', () => after(app, out), { snd: 'ok' })] });
  } });
}
function skip(app) {
  const c = app.data.club, f = C.nextFixture(c), op = teamById(f.op);
  dialog({ title: '結果だけ見る', body: `${op.short}戦を、いまの戦力と調子で決めます。コインはもらえません。${skipNote(c, f)}`, actions: [{ label: 'やめる', cls: 'sub' }, { label: '結果を見る', snd: 'ok', fn: () => {
    const o = C.simulate(c), [a, b] = o.score; app.save(); audio.play(a > b ? 'win' : 'ok');
    dialog({ title: o.cup ? cupTitle(o) : titleOf({ diff: a - b }), body: [h('div', { class: 'scl' }, shirt(c.kit, 46), h('strong', { style: 'font-size:34px' }, `${a} − ${b}`), shirt(op.home, 46)), o.pens ? h('p', null, `PK戦　${o.pens[0]} − ${o.pens[1]}`) : '', finLine(c, o), offLine(c, o), derbyLine(c, o), aimLine(o), deepList(o.deep), upList(o.ups, o.roles), moneyList(o.money)], actions: [{ label: '次へ', snd: 'ok', fn: () => after(app, o) }] });
  } }] });
}
