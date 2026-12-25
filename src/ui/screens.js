// メニュー画面
import { h, btn, icon, star, coin, shirt, dialog, toast, clear, add } from './dom.js';
import { audio } from '../audio/audio.js';
import { NATIONS, CLUBS, FORMATIONS, FORM_LABEL, STAT_LABEL, STYLES, overall, teamById, mainColor, luma, mix, colorDist } from '../data/teams.js';
import { startRelay, RelayJudge, ROUTES } from '../sim/relay.js';
import { LEVELS } from '../sim/match.js';
import { VENUES } from '../render/stadium.js';
import { BALLS, TRAILS } from '../render/fx.js';
import * as C from '../modes/career.js';
import * as K from '../modes/cup.js';
import { CHALLENGES, ChallengeJudge, starText, unlockedCount } from '../modes/challenge.js';
import { Tutorial } from '../modes/tutorial.js';
import { ACH, checkAch, book, starTotal, LV_RATE } from '../modes/records.js';
import { reset, persistent } from '../core/save.js';

const fg = (c) => (luma(c) > 0.55 ? '#17181c' : '#ffffff');
const put = (e, ...k) => add(e, k);
const NAT = NATIONS.map((t) => t.id), ALL = [...NAT, ...CLUBS.map((t) => t.id)];
const LV = LEVELS.map((l) => l.name || l);
const LV_NOTE = ['寄せがゆるく、狙いも甘い。操作を覚えるならここ', '攻めて、攻められる。まずはここから', '判断が速く、寄せもきつい。雑な攻めは止められる', 'すきを見せたら決められる。守りも指で合わせたい', '走っても、奪い合っても負けない。勝てたら自慢していい', '速くて、うまくて、キーパーが当たっている。1点が遠い', '人の反応を超えてくる。引き分けでも快挙'];
const styleOf = (t) => STYLES[t.style] || STYLES.all;
const VCSS = { day: 'linear-gradient(#5fb0e8,#4fa33f)', sunset: 'linear-gradient(#e8794a,#58a843)', night: 'linear-gradient(#14264a,#2f8a46)', rain: 'linear-gradient(#7b8890,#377d3b)', snow: 'linear-gradient(#aab6c4,#7f9aa3)' };
const randVenue = () => ['day', 'day', 'sunset', 'sunset', 'night', 'night', 'rain', 'snow'][(Math.random() * 8) | 0];
const teamOf = (app, id) => (id === 'me' ? app.team('me') : teamById(id));

const head = (app, title, back = 'home', arg) => h('div', { class: 'head' }, btn('rnd', icon('back'), () => app.go(back, arg), { snd: 'back', aria: '戻る' }), h('h1', { class: title.length > 7 ? 'lg' : '' }, title), h('span', { class: 'pill' }, coin(app.data.coins)));
const flat = (bg, ...kids) => h('div', { class: 'scr flat', style: { '--bg': bg, '--fg': fg(bg) } }, kids);
const seg = (opts, cur, fn) => { const w = h('div', { class: 'seg' }); for (const [v, l] of opts) w.append(btn(v === cur ? 'on' : '', l, (e) => { for (const c of w.children) c.classList.remove('on'); e.currentTarget.classList.add('on'); fn(v); })); return w; };
// 相手の強さ。右へ行くほど高くなる7本の棒から選ぶ
function ladder(cur, fn) {
  const nm = h('b'), nt = h('span'), w = h('div', { class: 'lad', role: 'group', 'aria-label': '相手の強さ' }, LV.map((l, i) => h('button', { type: 'button', 'aria-label': l, onclick: () => { audio.play('tap'); cur = i; draw(); fn(i); } }, h('i', { style: { height: 26 + i * 12.3 + '%' } }, i + 1))));
  const draw = () => { [...w.children].forEach((c, i) => { c.classList.toggle('on', i <= cur); c.classList.toggle('cur', i === cur); c.setAttribute('aria-pressed', i === cur); }); nm.textContent = LV[cur]; nt.textContent = LV_NOTE[cur]; }; draw();
  return h('div', { class: 'ladw' }, w, h('p', null, nm, nt));
}
// 世界カップとクラブの画面から、強さをその場で変える
const lvBtn = (app) => btn('btn sm sub lvb', `相手の強さ　${LV[app.data.set.level]}`, () => dialog({ title: '相手の強さ', body: ladder(app.data.set.level, (v) => (app.data.set.level = v)), actions: [{ label: '決定', snd: 'ok', fn: () => { app.save(); app.refresh(); } }] }));
// 持ち味でしぼって、チームを選ぶ
function teamPick(app, ids, cur, fn) {
  let only = null; const sty = (id) => teamOf(app, id).style || 'all', car = h('div', { class: 'car' }), have = new Set(ids.map(sty));
  const fill = () => { clear(car); for (const id of ids) if (!only || sty(id) === only) { const t = teamOf(app, id); car.append(h('button', { type: 'button', class: id === cur ? 'on' : '', onclick: (e) => { audio.play('tap'); cur = id; for (const c of car.children) c.classList.remove('on'); e.currentTarget.classList.add('on'); fn(id); } }, shirt(t.home, 44), h('span', null, t.short), h('small', null, styleOf(t).name))); } setTimeout(() => { const o = car.querySelector('.on'); if (o) car.scrollLeft = o.offsetLeft - car.firstChild.offsetLeft + 54 - car.clientWidth / 2; }, 0); };
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': '持ち味でしぼる' }, [[null, 'すべて'], ...Object.entries(STYLES).filter(([k]) => have.has(k)).map(([k, v]) => [k, v.name])].map(([k, l]) => btn(k ? '' : 'on', l, (e) => { only = k; for (const c of chips.children) c.classList.remove('on'); e.currentTarget.classList.add('on'); if (k && sty(cur) !== k) { cur = ids.find((id) => sty(id) === k); fn(cur); } fill(); }))); fill();
  return h('div', { class: 'tp' }, chips, car);
}
const news = (app) => { const a = checkAch(app.data); app.save(); a.forEach((x, i) => setTimeout(() => { toast(`実績「${x.name}」 +${x.coins}`); audio.play('coin'); }, 700 + i * 2300)); return a; };
const bars = (p, keys) => h('div', { class: 'bars' }, keys.map(([l, v]) => [h('span', null, l), h('i', null, h('u', { style: { width: v + '%' } })), h('b', null, v)]));

// ---- 試合結果 ----
function resultPanel(app, play, { title, res, lines = [], extra, actions }) {
  const g = (t) => res.goals.filter((x) => x.team === t).map((x) => h('li', null, h('span', null, x.own ? `${x.p.name}（オウンゴール）` : x.p.name), h('span', null, `${x.min}分`)));
  const T = play.m.teams; let tab = 0; const body = h('div'), sum = lines.reduce((a, l) => a + l[1], 0);
  const draw = () => { clear(body); if (tab === 0) put(body, extra || '', res.goals.length ? h('ul', { class: 'lst' }, [0, 1].flatMap((t) => g(t).map((li) => { li.style.fontWeight = t ? 700 : 900; if (t) li.style.color = '#5b5d66'; return li; }))) : '', h('ul', { class: 'lst', style: 'margin-top:8px' }, h('li', null, h('span', null, 'この試合の主役'), h('b', null, `${res.mvp.name}　${res.mvp.s.r.toFixed(1)}`)), lines.map(([n, v]) => h('li', null, h('span', null, n), h('b', null, '+' + v))), sum ? h('li', null, h('span', null, 'もらったコイン'), coin(sum)) : '')); else put(body, play.statRows()); };
  draw(); play.open(h('div', { class: 'dlg res' }, h('h2', null, title), play.scoreline(), res.pens ? h('p', null, `PK戦　${res.pens[0]} − ${res.pens[1]}`) : '', h('div', { style: 'margin-bottom:10px' }, seg([[0, '結果'], [1, 'スタッツ']], 0, (v) => { tab = v; draw(); })), h('div', { class: 'rb' }, body), h('div', { class: 'dact' }, actions)));
  play.panel.classList.add('end'); if (sum) audio.play('coin');
}
const titleOf = (r) => (r.diff > 0 ? '勝利' : r.diff === 0 ? '引き分け' : '敗戦');
function settle(app, res, level) { res.saves = res.stats[0].uSave || res.extra.save || 0; const l = book(app.data, res, level); news(app); return l; }

export const SCREENS = {
  title(app) {
    const me = app.data.club ? app.team('me') : app.team(app.data.last.me === 'me' ? 'jpn' : app.data.last.me); app.stage(me, { dist: 5.4, y: 1.0, h: 1.42, a: 0.16, fov: 40, ox: 0 });
    const next = () => { audio.unlock(); audio.play('ok'); audio.music('menu'); if (location.hash === '#hitofude') return startRelayMode(app); app.data.tut ? app.go('home') : app.go('welcome'); };
    return h('div', { class: 'scr title', onclick: (e) => { if (!e.target.closest('button')) next(); } }, h('h1', { class: 'logo' }, '一蹴', h('small', null, '線を描け、撃ち抜け')), h('button', { class: 'btn', type: 'button', onclick: next }, 'はじめる'));
  },
  welcome(app) {
    app.stage(app.team('jpn'), { dist: 6.2, y: 1.1, h: 0.5, a: 0.16, fov: 40, ox: 0 });
    return h('div', { class: 'scr', style: 'justify-content:flex-end' }, h('div', { class: 'card', style: 'padding:20px 18px' }, h('h2', { style: 'font-size:25px;margin-bottom:8px' }, 'まずは2分だけ練習'), h('p', null, '走る、つなぐ、撃つ、奪う。そして必殺シュート「一蹴」。6つの動きを試合の中で覚えます。終わると300コインもらえます。'), h('div', { class: 'dact' }, btn('btn', '練習をはじめる', () => tutorial(app), { snd: 'ok' }), btn('btn ghost', 'あとでやる', () => { app.data.tut = true; app.save(); app.go('home'); }))));
  },
  home(app) {
    const d = app.data, c = d.club, me = c ? app.team('me') : app.team(d.last.me === 'me' ? 'jpn' : d.last.me), col = c ? mainColor(c.kit) : '#ef4123'; app.stage(me, { dist: 6.4, y: 1.1, h: 0.1, a: 0.16, fov: 40, ox: innerWidth > innerHeight * 1.2 ? 1.7 : 0 });
    const f = c && C.nextFixture(c), op = f && teamById(f.op);
    const tile = (bg, name, sub, go, art, cf = '#fff') => h('button', { class: 'tile', type: 'button', style: { background: bg, color: cf }, onclick: () => { audio.play('tap'); app.go(go); } }, h('span', { class: 'art' }, art), h('b', null, name), h('small', null, sub));
    const club = c ? h('button', { class: 'tile club', type: 'button', style: { '--c': col, '--cf': fg(col) }, onclick: () => { audio.play('tap'); app.go('club'); } }, h('span', null, h('b', null, c.name), h('small', null, `${C.DIV_NAME[c.div]}　${C.standings(c).indexOf('me') + 1}位　第${c.day + 1}節`)), h('span', { class: 'nx' }, shirt(c.kit, 46), h('em', null, '対'), shirt(op.home, 46)), h('span', { class: 'go' }, `次は ${op.short} 戦`))
      : h('button', { class: 'tile club', type: 'button', style: { '--c': col, '--cf': fg(col) }, onclick: () => { audio.play('tap'); app.go('create'); } }, h('span', null, h('b', null, '自分のクラブをつくる'), h('small', null, '4部からはじめて日本一をめざす')), h('span', { class: 'nx' }, shirt({ pat: 'sash', c1: '#ffffff', c2: '#17181c', num: '#17181c' }, 56, 10)), h('span', { class: 'go' }, 'クラブをつくる'));
    const nx = d.cup && !d.cup.out && !d.cup.champ, ink = (n, k, s = 88) => h('i', { style: 'opacity:.28;font-style:normal;font:400 88px/1 var(--d)' }, n);
    return h('div', { class: 'scr home' }, h('div', { class: 'top' }, h('h1', { class: 'logo' }, '一蹴'), h('div', null, h('span', { class: 'pill' }, coin(d.coins)), btn('rnd', icon('gear'), () => app.go('settings'), { aria: '設定' }))),
      h('div', { class: 'tiles' }, club, tile('#17181c', 'クイックマッチ', `チームと強さを選ぶ`, 'quick', ink('蹴')), tile('#1d58c9', '世界カップ', nx ? `${K.ROUND[d.cup.round]}へ進行中` : '16か国の頂点へ', 'cup', ink('杯')), tile('#1d8a54', '名場面チャレンジ', `星 ${starTotal(d.stars)}/72`, 'challenge', ink('星')), tile('#ffd23e', 'PK戦', '一発勝負の駆け引き', 'pk', ink('守'), '#17181c'),
        btn('mini', '練習', () => tutorial(app)), btn('mini', 'ショップ', () => app.go('shop')), btn('mini', '記録', () => app.go('records'))));
  },
  // ---- クイックマッチ ----
  quick: (app, o = {}) => picker(app, { title: 'チームを選ぶ', cur: app.data.last.me, next: (id) => { app.data.last.me = id; app.save(); app.go('versus', { mode: 'quick' }); }, ...o }),
  pk: (app) => picker(app, { title: 'PK戦のチーム', cur: app.data.last.me, next: (id) => { app.data.last.me = id; app.save(); app.go('versus', { mode: 'pk' }); } }),
  versus(app, { mode }) {
    const d = app.data, s = d.set, pk = mode === 'pk'; if (d.last.op === d.last.me) d.last.op = d.last.me === 'bra' ? 'arg' : 'bra'; const ids = [...ALL].filter((i) => i !== d.last.me), me = teamOf(app, d.last.me);
    const vs = h('div', { class: 'card' }), drawV = () => { const op = teamById(d.last.op), nm = (t) => h('b', null, t.short, h('small', null, styleOf(t).name)); put(clear(vs), h('div', { class: 'scl', style: 'margin:0 0 4px' }, shirt(me.home, 52), nm(me), h('strong', { style: 'font-size:24px' }, '対'), nm(op), shirt(op.home, 52)), bars(null, [['自分の戦力', me.str], ['相手の戦力', op.str]])); }; drawV();
    const tip = h('p', { class: 'tip' }), drawT = () => { const y = styleOf(teamById(d.last.op)); put(clear(tip), h('b', null, y.name), y.foe); }; drawT();
    const car = teamPick(app, ids, d.last.op, (id) => { d.last.op = id; drawV(); drawT(); });
    const ven = h('div', { class: 'venues' }, Object.entries(VENUES).map(([k, v]) => btn(d.last.venue === k ? 'on' : '', v.name, (e) => { d.last.venue = k; for (const c of ven.children) c.classList.remove('on'); e.currentTarget.classList.add('on'); }))); for (const [i, k] of Object.keys(VENUES).entries()) ven.children[i].style.background = VCSS[k];
    for (const v of ven.children) v.style.background = VCSS[Object.keys(VENUES)[[...ven.children].indexOf(v)]];
    return flat('#17181c', head(app, pk ? 'PK戦の設定' : '試合の設定', pk ? 'pk' : 'quick'), h('div', { class: 'scroll' }, vs, h('label', { class: 'f' }, '相手の強さ'), ladder(s.level, (v) => (s.level = v)), h('label', { class: 'f' }, '相手チーム'), car, tip, pk ? '' : [h('label', { class: 'f' }, '試合の長さ（前後半それぞれ）'), segD([[60, '1分'], [90, '1分半'], [120, '2分'], [180, '3分']], s.half, (v) => (s.half = v))], h('label', { class: 'f' }, '会場'), ven),
      h('div', { class: 'foot' }, btn('btn', 'キックオフ', () => { app.save(); pk ? startPk(app) : startQuick(app); }, { snd: 'ok' })));
  },
  // ---- クラブ ----
  create(app) {
    const COL = ['#ef4123', '#b3122b', '#e87a1e', '#ffd23e', '#1d8a54', '#7cc23b', '#1d58c9', '#4fb4e8', '#14274d', '#6a3fa0', '#e87a9b', '#ffffff', '#17181c'], PAT = ['plain', 'stripes', 'hoops', 'halves', 'sash', 'sleeves', 'pin', 'check', 'band'];
    const A = ['青葉', '潮風', '夕凪', '白樺', '朝霧', '緑ヶ丘', '星見', '大手町', '川向', '桜坂'], B = ['ウイングス', 'ブレイズ', 'ファルコンズ', 'ドルフィンズ', 'イレブン', 'スパークス', 'タイガース', 'ロケッツ'], pick = (a) => a[(Math.random() * a.length) | 0];
    const k = { pat: 'sash', c1: '#ef4123', c2: '#ffffff' }, inp = h('input', { type: 'text', maxlength: 12, value: pick(A) + pick(B), 'aria-label': 'クラブ名', autocomplete: 'off', enterkeyhint: 'done', onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } });
    const kit = () => { const n = colorDist(k.c1, '#ffffff') > colorDist(k.c1, '#17181c') ? '#ffffff' : '#17181c'; return { ...k, shorts: k.c2, socks: k.c1, num: n }; };
    const tm = () => ({ id: 'new', name: inp.value, short: '新クラブ', home: kit(), away: kit(), players: app.team('jpn').players }), draw = () => app.stage(tm(), { dist: 6.4, y: 1.1, h: -0.16, a: 0.16, fov: 40, ox: innerWidth > innerHeight * 1.2 ? 1.75 : 0 });
    const sw = (key) => { const w = h('div', { class: 'sw' }, COL.map((c) => { const b = btn(k[key] === c ? 'on' : '', '', (e) => { k[key] = c; for (const x of w.children) x.classList.remove('on'); e.currentTarget.classList.add('on'); pats(); draw(); }, { aria: '色 ' + c }); b.style.background = c; return b; })); return w; };
    const pw = h('div', { class: 'pats' }), pats = () => { clear(pw); for (const p of PAT) pw.append(btn(k.pat === p ? 'on' : '', shirt({ ...k, pat: p }, 31), () => { k.pat = p; pats(); draw(); }, { aria: '柄 ' + p })); }; pats(); draw();
    return h('div', { class: 'scr' }, head(app, ''), h('div', { style: 'flex:1' }), h('div', { class: 'card side mk' }, h('div', { class: 'row' }, h('div', { class: 'g' }, inp), btn('btn sm sub', '別の名前', () => { inp.value = pick(A) + pick(B); })), h('label', { class: 'f' }, '柄'), pw, h('label', { class: 'f' }, 'メインの色'), sw('c1'), h('label', { class: 'f' }, 'もう1つの色'), sw('c2')),
      h('div', { class: 'foot' }, btn('btn', 'このクラブではじめる', () => { const n = inp.value.trim().slice(0, 12); if (!n) { toast('クラブ名を入れてください'); inp.focus(); return; } if (colorDist(k.c1, k.c2) < 0.05 && k.pat !== 'plain') { toast('2つの色を変えてください'); return; } const m = mainColor(k), lt = luma(m) > 0.55; app.data.club = C.createClub({ name: n, short: n.slice(0, 5), kit: kit(), away: { pat: 'plain', c1: lt ? '#17181c' : '#f7f7f3', c2: m, shorts: lt ? '#17181c' : '#f7f7f3', socks: m, num: lt ? '#ffffff' : '#17181c' } }); app.data.last.me = 'me'; app.save(); audio.play('win'); app.go('club'); }, { snd: 'ok' })));
  },
  club(app, a = {}) {
    const d = app.data, c = d.club; if (!c) return SCREENS.create(app); const col = mainColor(c.kit), tab = a.tab || 'match', T = [['match', '試合'], ['squad', '編成'], ['train', '特訓'], ['scout', '補強']];
    const body = h('div', { class: 'scroll' }), go = (t) => app.go('club', { ...a, tab: t }), redraw = () => app.refresh();
    if (tab === 'match') {
      const f = C.nextFixture(c), op = teamById(f.op), st = C.standings(c), v = venueOf(c);
      put(body, h('div', { class: 'scl', style: 'margin:4px 0 8px' }, shirt(c.kit, 62, 10), h('b', null, c.short, h('br'), h('small', { class: 'mu' }, styleOf(c).name, h('br'), `戦力 ${C.strength(c)}`)), h('strong', { style: 'font-size:24px' }, '対'), h('b', null, op.short, h('br'), h('small', { class: 'mu' }, styleOf(op).name, h('br'), `戦力 ${op.str}`)), shirt(op.home, 62)), h('p', { class: 'mu', style: 'text-align:center;font-size:14px;margin-bottom:10px' }, `第${c.day + 1}節（全7節）　${f.home ? 'ホーム' : 'アウェー'}　${VENUES[v].name}`),
        h('div', { class: 'row', style: 'margin-bottom:18px' }, btn('btn', '試合へ', () => startClub(app), { snd: 'ok' })), h('div', { class: 'row', style: 'margin:-6px 0 18px' }, lvBtn(app)), h('h3', { style: 'font-size:18px;margin-bottom:4px' }, `${C.DIV_NAME[c.div]}　${c.season}年目`), h('p', { class: 'mu', style: 'font-size:13px' }, [c.div > 1 ? '上位2クラブが昇格' : '1位で日本一', c.div < 4 ? '下位2クラブが降格' : ''].filter(Boolean).join('、')),
        h('table', null, h('thead', null, h('tr', null, ['', 'クラブ', '勝点', '勝', '分', '負', '差'].map((x) => h('th', null, x)))), h('tbody', null, st.map((id, i) => { const t = c.table[id], q = id === 'me' ? { short: c.short, home: c.kit } : teamById(id); return h('tr', { class: [id === 'me' ? 'me' : '', c.div > 1 && i < 2 ? 'up' : '', c.div < 4 && i > 5 ? 'dn' : ''].join(' '), style: { '--c': col, '--cf': fg(col) } }, h('td', null, i + 1), h('td', null, shirt(q.home, 24), q.short), [t.p, t.w, t.d, t.l, (t.gf - t.ga > 0 ? '+' : '') + (t.gf - t.ga)].map((x) => h('td', null, x))); }))),
        c.history.length ? [h('h3', { style: 'font-size:18px;margin:20px 0 4px' }, 'これまでの歩み'), h('ul', { class: 'lst' }, c.history.slice(-8).reverse().map((x) => h('li', null, h('span', null, `${x.s}年目　${C.DIV_NAME[x.div]}`), h('b', null, `${x.rank}位　${x.w}勝${x.d}分${x.l}負`))))] : '');
    } else if (tab === 'squad') {
      const F = [['GK', 0, 0.05], ...FORMATIONS[c.form]], byId = (id) => c.squad.find((p) => p.id === id), sel = app.sel, tapP = (id) => { if (app.sel == null) app.sel = id; else if (app.sel === id) app.sel = null; else { const i = c.order.indexOf(app.sel), j = c.order.indexOf(id); if (i >= 0) C.swap(c, i, id); else if (j >= 0) C.swap(c, j, app.sel); app.sel = null; app.save(); audio.play('ok'); } redraw(); };
      put(body, seg(Object.keys(FORMATIONS).map((f) => [f, f]), c.form, (f) => { c.form = f; app.save(); redraw(); }), h('div', { class: 'row sp', style: 'margin:8px 0' }, h('span', { class: 'mu', style: 'font-size:14px' }, `${FORM_LABEL[c.form]}　戦力 ${C.strength(c)}`), btn('btn sm sub', 'おまかせ', () => { C.autoPick(c); app.sel = null; app.save(); redraw(); })),
        h('label', { class: 'f' }, 'クラブの持ち味'), h('div', { class: 'chips lt' }, Object.entries(STYLES).map(([k, v]) => btn(k === (c.style || 'all') ? 'on' : '', v.name, () => { c.style = k; app.save(); redraw(); }))), h('p', { style: 'font-size:14px;margin:2px 0 10px' }, STYLES[c.style || 'all'].play),
        h('div', { class: 'field' }, F.map(([pos, x, z], i) => { const p = byId(c.order[i]); return h('button', { type: 'button', class: sel === p.id ? 'on' : '', style: { left: 50 + x * 42 + '%', top: 91 - z * 100 + '%' }, onclick: () => { audio.play('tap'); tapP(p.id); } }, shirt(i ? c.kit : { pat: 'plain', c1: '#ffd23e', c2: '#17181c', num: '#17181c' }, 40, p.num), h('span', null, p.name), h('em', null, overall(p) + (p.pos === pos ? '' : ' ↓'))); })),
        h('p', { class: 'mu', style: 'font-size:13px' }, sel == null ? '入れ替える2人を順番に選ぶ。↓は本職ではない位置' : `${byId(sel)?.name} と入れ替える選手を選ぶ`), c.squad.filter((p) => !c.order.includes(p.id)).map((p) => playerRow(p, () => tapP(p.id), h('span', { class: 'mu' }, sel === p.id ? '選択中' : '控え'))));
    } else if (tab === 'train') {
      put(body, h('p', { class: 'mu', style: 'font-size:14px;margin-bottom:6px' }, '選手を選んで、コインで能力をのばす。試合に出ても少しずつ成長する。'), c.squad.slice().sort((x, y) => c.order.includes(y.id) - c.order.includes(x.id) || overall(y) - overall(x)).map((p) => playerRow(p, () => trainDialog(app, c, p, redraw), icon('next', 20))));
    } else {
      put(body, h('p', { class: 'mu', style: 'font-size:14px;margin-bottom:6px' }, `候補は1試合ごとに入れ替わる。いまの登録は${c.squad.length}人（最大${C.SQUAD_MAX}人）。`), c.scout.map((p, i) => (p ? playerRow(p, null, btn('btn sm', ['獲得 ', coin(C.price(p))], () => { if (c.squad.length >= C.SQUAD_MAX) return toast('登録がいっぱい。特訓の画面で選手を手放してください'); const v = C.price(p); if (d.coins < v) return toast('コインが足りません'); d.coins -= v; const q = C.sign(c, i); app.save(); audio.play('coin'); toast(`${q.name}が加入`); redraw(); }, { disabled: d.coins < C.price(p) })) : h('div', { class: 'pl mu' }, h('span'), '獲得しました'))));
    }
    return h('div', { class: 'scr flat', style: { '--bg': col, '--fg': fg(col) } }, head(app, c.name), h('div', { class: 'tabs' }, T.map(([k, l]) => btn(k === tab ? 'on' : '', l, () => { app.sel = null; go(k); }))), body);
  },
  // ---- 世界カップ ----
  cup(app) {
    const d = app.data, c = d.cup; if (!c) return picker(app, { title: '代表を選ぶ', ids: NAT, cur: NAT.includes(d.last.me) ? d.last.me : 'jpn', label: 'この国で出場する', next: (id) => { d.last.me = id; d.cup = K.createCup(id); app.save(); audio.play('win'); app.go('cup'); } });
    const me = teamById(c.me), col = mainColor(me.home), end = c.out || c.champ, side = (id) => { const t = teamById(id); return [shirt(t.home, 28), h('span', null, t.short)]; };
    return flat(col, head(app, '世界カップ'), h('div', { class: 'scroll' }, c.champ ? h('div', { class: 'card', style: 'text-align:center' }, h('h2', { style: 'font-size:30px' }, '優勝'), h('p', null, `${me.name}が世界の頂点に立った`)) : c.out ? h('div', { class: 'card', style: 'text-align:center' }, h('h2', { style: 'font-size:24px' }, `${K.ROUND[c.round]}で敗退`), h('p', null, `優勝は${teamById(c.rounds.at(-1)[0]).name}`)) : '',
      c.rounds.slice(0, 4).map((l, r) => [h('h2', { class: 'rd' }, K.ROUND[r]), h('div', { class: 'brk' }, Array.from({ length: l.length / 2 }, (_, i) => { const s = c.scores[r]?.[i], a = l[i * 2], b = l[i * 2 + 1], w = c.rounds[r + 1]?.[i]; return h('div', { class: 'tie' + (a === c.me || b === c.me ? ' mine' : '') }, h('span', { class: w && w !== a ? 'lost' : '' }, side(a)), h('b', null, s ? `${s[0]} − ${s[1]}` : '対', s?.[2] ? h('small', null, `PK ${s[2][0]}−${s[2][1]}`) : ''), h('span', { class: w && w !== b ? 'lost' : '' }, side(b).reverse())); }))]).reverse()),
      h('div', { class: 'foot' }, end ? btn('btn ink', '新しい大会に出る', () => { d.cup = null; app.save(); app.go('cup'); }) : [lvBtn(app), btn('btn ink', `${teamById(K.opponent(c)).short}戦へ`, () => startCup(app), { snd: 'ok' })]));
  },
  // ---- チャレンジ ----
  challenge(app) {
    const d = app.data, n = unlockedCount(d.stars), tot = starTotal(d.stars);
    return flat('#1d8a54', head(app, '名場面チャレンジ'), h('div', { class: 'row', style: 'margin-top:6px' }, star(true), h('b', { style: 'font:400 18px var(--d)' }, `${tot} / 72`)), h('div', { class: 'scroll' }, h('button', { class: 'ch rly', type: 'button', onclick: () => { audio.play('ok'); startRelayMode(app); } }, h('span', null, h('em', null, '練習'), h('b', null, '一筆書きゴール'), h('small', null, '1本の線で味方を通し、そのままゴールまで決める')), h('span', null, h('small', null, `見つけた道 ${d.relay.found.length} / ${ROUTES.length}`))), h('div', { class: 'chs' }, CHALLENGES.map((c, i) => { const s = d.stars[c.id] || 0; return i < n ? h('button', { class: 'ch', type: 'button', onclick: () => { audio.play('tap'); challengeDialog(app, c); } }, h('span', null, h('b', null, c.name), h('small', null, c.desc)), h('span', null, [1, 2, 3].map((k) => star(s >= k, 20)))) : h('div', { class: 'ch lk' }, h('span', null, icon('lock', 22), h('small', null, `星${(i - 5) * 2}個で解放`))); }))));
  },
  // ---- ショップ ----
  shop(app) {
    const d = app.data, item = (kind, it, art) => { const own = d.owned[kind].includes(it.id), on = d.use[kind] === it.id; return h('button', { class: 'it' + (on ? ' on' : ''), type: 'button', onclick: () => { const use = () => { d.use[kind] = it.id; app.save(); app.refresh(); }; if (own) { audio.play('ok'); use(); return; } if (d.coins < it.price) { audio.play('no'); toast(`あと${(it.price - d.coins).toLocaleString()}コイン`); return; } audio.play('tap'); dialog({ title: it.name, body: [`${it.price.toLocaleString()}コインで手に入れますか？`], actions: [{ label: '手に入れる', snd: 'coin', fn: () => { d.coins -= it.price; d.owned[kind].push(it.id); use(); } }, { label: 'やめる', cls: 'ghost', snd: 'back' }] }); } }, art, h('span', null, it.name), on ? h('em', null, '使用中') : own ? h('em', { class: 'mu' }, '持っている') : coin(it.price)); };
    return flat('#ffd23e', head(app, 'ショップ'), h('div', { class: 'scroll' }, h('p', { style: 'font-size:14px' }, 'コインは試合とチャレンジでもらえます。見た目だけが変わり、強さは変わりません。'), h('h2', { class: 'rd' }, 'ボール'), h('div', { class: 'shop' }, BALLS.map((b) => item('ball', b, ballIcon(b)))), h('h2', { class: 'rd' }, '「一蹴」の軌跡'), h('div', { class: 'shop' }, TRAILS.map((t) => item('trail', t, h('span', { class: 'tr', style: { background: `radial-gradient(circle at 72% 28%,${t.c[0]} 0 12%,transparent 13%),conic-gradient(from 215deg at 72% 28%,transparent 0 3%,${t.c[2]} 4%,${t.c[1]} 9%,${t.c[2]} 14%,transparent 15%),#17181c` } }))))));
  },
  // ---- 記録 ----
  records(app) {
    const d = app.data, r = d.rec, N = [[r.match, '試合'], [r.win, '勝利'], [r.match ? Math.round((r.win / r.match) * 100) + '%' : '−', '勝率'], [r.goal, 'ゴール'], [r.zone, '一蹴ゴール'], [r.save, '自力セーブ'], [r.maxStreak, '最多連勝'], [r.cup, '世界カップ優勝'], [r.title, '日本一']];
    return flat('#d9e4da', head(app, '記録'), h('div', { class: 'scroll' }, h('div', { class: 'card' }, h('div', { class: 'nums' }, N.map(([v, l]) => h('div', null, h('b', null, v), h('span', null, l))))), h('div', { class: 'card' }, h('h3', null, `実績　${Object.keys(d.ach).length} / ${ACH.length}`), ACH.map((a) => { const [x, y] = a.fn(d), on = d.ach[a.id]; return h('div', { class: 'ach' + (on ? ' on' : '') }, star(on, 30), h('span', null, h('b', null, a.name), h('small', null, a.desc + (on ? '' : `　${Math.min(x, y)}/${y}　報酬 ${a.coins}コイン`)))); }))));
  },
  // ---- 設定 ----
  settings(app) {
    const d = app.data, s = d.set, rng = (l, k) => { const i = h('input', { type: 'range', min: 0, max: 1, step: 0.05, 'aria-label': l, style: { '--v': s[k] * 100 + '%' }, oninput: (e) => { s[k] = +e.target.value; e.target.style.setProperty('--v', s[k] * 100 + '%'); audio.setVolumes(app.vol()); app.save(); }, onchange: () => audio.play(k === 'sfx' ? 'kick' : 'tap', 0.8) }); i.value = s[k]; return [h('label', { class: 'f' }, l), i]; };
    const sg = (l, o, k, fn) => [h('label', { class: 'f' }, l), seg(o, s[k], (v) => { s[k] = v; app.save(); fn && fn(v); })], yn = [[true, 'オン'], [false, 'オフ']];
    return flat('#d9e4da', head(app, '設定'), h('div', { class: 'scroll' }, persistent ? '' : h('div', { class: 'card', style: 'margin-bottom:10px' }, 'この画面ではデータを保存できません。閉じると記録が消えます。'),
      h('div', { class: 'card' }, h('h3', null, '音'), rng('効果音', 'sfx'), rng('歓声', 'crowd'), rng('音楽', 'music')),
      h('div', { class: 'card' }, h('h3', null, '操作'), sg('ボタンの位置', [[false, '右手側'], [true, '左手側']], 'left'), sg('ボタンの大きさ', [[0.88, '小'], [1, '中'], [1.14, '大']], 'size'), sg('相手のシュートを止める', [['hand', '自分の指で'], ['auto', 'キーパーにまかせる']], 'save'), sg('振動', yn, 'vib'), h('div', { style: 'margin-top:16px' }, btn('btn sm sub', '操作のしかたを見る', () => howTo()))),
      h('div', { class: 'card' }, h('h3', null, '試合'), h('label', { class: 'f' }, '相手の強さ'), ladder(s.level, (v) => { s.level = v; app.save(); }), sg('試合の長さ（前後半それぞれ）', [[60, '1分'], [90, '1分半'], [120, '2分'], [180, '3分']], 'half'), sg('ゴールのリプレイ', yn, 'replay'), sg('画質', [['auto', '自動'], ['low', '軽い'], ['high', '高画質']], 'quality', (q) => app.R.setQuality(q))),
      h('div', { class: 'card' }, h('h3', null, 'このゲームについて'), h('p', { style: 'font-size:14px' }, '登場するクラブと選手はすべて架空です。国名は対戦相手の呼び名として使っており、実在の代表チームや団体とは関係ありません。'), h('div', { class: 'row', style: 'margin-top:12px;flex-wrap:wrap' }, btn('btn sm sub', 'プライバシー', () => dialog({ title: 'プライバシー', body: h('p', { style: 'text-align:left;font-size:14.5px' }, '記録と設定は、この端末の中にだけ保存します。名前や位置などの個人情報は集めず、外部へも送りません。広告と課金はありません。「はじめから」を選ぶか、アプリやブラウザのデータを消すと、記録はすべて消えます。'), actions: [{ label: '閉じる', cls: 'sub' }] })), btn('btn sm sub', '権利表記', () => dialog({ title: '権利表記', body: h('p', { style: 'text-align:left;font-size:14px' }, '3D表示：three.js（MIT License、three.js authors）。書体：Dela Gothic One、Zen Kaku Gothic New（SIL Open Font License 1.1）。音と映像はすべてこのゲームのために作ったものです。'), actions: [{ label: '閉じる', cls: 'sub' }] })), btn('btn sm sub', 'はじめから', () => dialog({ title: 'データを消しますか？', body: 'クラブ、コイン、記録がすべて消えます。元には戻せません。', actions: [{ label: 'やめる', cls: 'sub' }, { label: 'すべて消す', fn: () => { app.data = reset(); audio.setVolumes(app.vol()); app.go('title'); } }] })))),
      h('p', { style: 'text-align:center;font-size:13px;margin-top:14px' }, '一蹴　バージョン 1.6.0')));
  },
};


// ---- 部品 ----
const segD = (...a) => { const s = seg(...a); s.style.background = 'rgba(255,255,255,.16)'; s.classList.add('dark'); return s; };
function picker(app, { title, cur, next, ids, label = 'このチームでいく' }) { // 持ち味を前に出して選ぶ
  const L = ids || [...(app.data.club ? ['me'] : []), ...ALL]; if (!L.includes(cur)) cur = L[0]; const card = h('div', { class: 'card' }), nm = h('div', { class: 'nm' });
  const draw = () => {
    const t = teamOf(app, cur), ps = (t.players || app.team(cur).players), av = (k, f = () => true) => { const q = ps.filter(f); return Math.round(q.reduce((a, p) => a + p.st[k], 0) / q.length); }, fl = (p) => p.pos !== 'GK', y = styleOf(t);
    app.stage(app.team(cur), { dist: 6.5, y: 1.1, h: 0.22, a: 0.16, fov: 40, ox: innerWidth > innerHeight * 1.2 ? 1.5 : 0 }); put(clear(nm), h('h2', null, t.name));
    put(clear(card), h('div', { class: 'sty' }, h('h3', null, y.name), h('span', { class: 'mu' }, `戦力 ${t.str}　${t.form}`)), h('p', { class: 'how' }, y.play), h('div', { class: 'b2' }, bars(null, [['攻撃', av('sht', (p) => p.pos === 'FW')], ['守備', av('def', (p) => p.pos === 'DF')]]), bars(null, [['パス', av('pas', fl)], ['速さ', av('spd', fl)]])));
  };
  const w = teamPick(app, L, cur, (id) => { cur = id; draw(); }); draw();
  return h('div', { class: 'scr pick' }, h('div', { class: 'head' }, btn('rnd', icon('back'), () => app.go('home'), { snd: 'back', aria: '戻る' }), h('h1', { style: 'color:#fff;font-size:22px;text-shadow:0 2px 0 rgba(0,0,0,.3)' }, title)), h('div', { style: 'flex:1' }), nm, w, card, h('div', { class: 'foot' }, btn('btn', label, () => next(cur), { snd: 'ok' })));
}
const best = (p) => { const e = Object.entries(p.st).filter(([k]) => (p.pos === 'GK') === (k === 'gk') || (p.pos !== 'GK' && k !== 'gk')).sort((a, b) => b[1] - a[1])[0]; return `得意 ${STAT_LABEL[e[0]]} ${e[1]}`; };
function playerRow(p, fn, right) { const kids = [h('span', { class: 'ov2' }, overall(p)), h('span', null, h('b', null, h('span', { class: 'pos ' + p.pos }, p.pos), p.name), h('small', null, `${p.age}歳　背番号${p.num}　${best(p)}`)), right || '']; return fn ? h('button', { class: 'pl', type: 'button', onclick: () => { audio.play('tap'); fn(); } }, kids) : h('div', { class: 'pl' }, kids); }
function trainDialog(app, c, p, done) {
  const d = app.data, body = h('div'), draw = () => { put(clear(body), h('div', { class: 'row sp', style: 'margin-bottom:6px' }, h('span', null, h('span', { class: 'pos ' + p.pos }, p.pos), `総合 ${overall(p)}`), coin(d.coins)), C.TRAIN_KEYS[p.pos].map((k) => { const v = p.st[k], cost = C.trainCost(p, k); return h('div', { class: 'row', style: 'padding:6px 0;border-top:1px solid var(--line)' }, h('span', { class: 'g', style: 'text-align:left' }, `${STAT_LABEL[k]}　`, h('b', { style: 'font:400 18px var(--d)' }, v)), v >= 99 ? h('b', null, '最高') : btn('btn sm', ['+2 ', coin(cost)], () => { d.coins -= cost; C.train(p, k); app.save(); audio.play('up'); draw(); }, { disabled: d.coins < cost })); })); }; draw();
  const can = !c.order.includes(p.id) && c.squad.length > 8;
  dialog({ title: p.name, body, actions: [...(can ? [{ label: `手放す（+${C.sellPrice(p)}コイン）`, cls: 'ghost', fn: () => dialog({ title: `${p.name}を手放しますか？`, body: '取り消せません。', actions: [{ label: 'やめる', cls: 'sub' }, { label: '手放す', fn: () => { d.coins += C.sellPrice(p); C.release(c, p.id); app.save(); audio.play('coin'); done(); } }] }) }] : []), { label: '閉じる', cls: 'sub', fn: done }] });
}
function howTo() { const R = [['走る', '画面の左側を指で動かす。大きく倒すと全力疾走'], ['パス', '出したい方へ倒して押す。長押しで浮き球'], ['スルー', '味方の走る先へ出す'], ['シュート', '押して力をため、離して撃つ。倒した方の隅へ飛ぶ'], ['かわす', '相手が来た瞬間に押す'], ['プレス', '守備のとき、押している間ボールを追う。相手へ向かって走るだけでも寄せる'], ['タックル', '近くで押す。遅れると反則になる'], ['止める', '相手のシュートが枠に飛ぶと時間がゆるむ。置いている指をそのまますべらせ、グローブを黄色い輪に重ねる'], ['一蹴', 'ゲージがたまり、相手ゴールに近づくと光る。押してボールからゴールへ線を描く。曲げて描けば曲がる。黄色い輪の味方を通すと、キーパーが動いて反対の隅が空く']]; dialog({ title: '操作のしかた', body: h('ul', { class: 'lst' }, R.map(([a, b]) => h('li', { style: 'display:grid;grid-template-columns:84px 1fr' }, h('b', { style: 'font-weight:900' }, a), h('span', null, b)))), actions: [{ label: '閉じる', cls: 'sub' }] }); }
const balls = {};
function ballIcon(b) { if (!balls[b.id]) { const s = 64, cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.beginPath(); g.arc(64, 64, 60, 0, 7); g.clip(); g.fillStyle = b.a; g.fillRect(0, 0, 128, 128); g.fillStyle = b.b; const pent = (x, y, r, a) => { g.beginPath(); for (let i = 0; i < 5; i++) { const t = a + (i / 5) * 6.283; g.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r); } g.fill(); }; pent(64, 64, 22, -1.57); for (let i = 0; i < 5; i++) { const t = -1.57 + (i / 5) * 6.283; pent(64 + Math.cos(t) * 57, 64 + Math.sin(t) * 57, 19, t); g.strokeStyle = b.b; g.lineWidth = 2.5; g.beginPath(); g.moveTo(64 + Math.cos(t) * 22, 64 + Math.sin(t) * 22); g.lineTo(64 + Math.cos(t) * 40, 64 + Math.sin(t) * 40); g.stroke(); } const sh = g.createRadialGradient(44, 40, 8, 64, 64, 64); sh.addColorStop(0, 'rgba(255,255,255,.5)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = sh; g.fillRect(0, 0, 128, 128); balls[b.id] = cv.toDataURL(); } const im = h('img', { width: 64, height: 64, alt: '' }); im.src = balls[b.id]; return im; }

// ---- 試合を始める ----
const venueOf = (c) => ['day', 'sunset', 'night', 'day', 'rain', 'sunset', 'night', 'snow'][(c.season * 5 + c.day * 3 + c.div) % 8];
export function tutorial(app) {
  const first = !app.data.tut, end = (done) => { app.data.tut = true; if (first && done) app.data.coins += 300; app.save(); app.go('home'); if (first && done) { audio.play('coin'); toast('300コインを手に入れた'); } };
  const t = new Tutorial(() => { audio.play('win'); dialog({ title: '練習完了', body: '準備は整いました。まずは1試合。', actions: [{ label: '試合をする', snd: 'ok', fn: () => { end(true); app.data.last = { me: 'jpn', op: 'usa', venue: 'sunset' }; startQuick(app, 0); } }, { label: 'ホームへ', cls: 'ghost', fn: () => end(true) }] }); });
  app.start({ teams: ['jpn', 'usa'], level: 0, half: 9999, venue: 'day', skipIntro: true, noReplay: true, tutorial: t, quitLabel: '練習をやめる', onQuit: () => end(false), match: { noClock: true, seed: 7 }, onDone: () => {} });
}
export function startQuick(app, lv) {
  const l = app.data.last, level = lv ?? app.data.set.level, cfg = { teams: [l.me, l.op], level, venue: l.venue, label: 'クイックマッチ', retry: true, onQuit: () => app.go('home') };
  // 勝ったら一段上、続けて負けたら一段下をすすめる
  cfg.onDone = (res, play) => { const lines = settle(app, res, level), at = (n) => () => { app.data.set.level = n; app.save(); startQuick(app); }; app.lose = res.diff < 0 ? (app.lose || 0) + 1 : 0; const up = res.diff > 0 && level < LV.length - 1, down = app.lose > 1 && level > 0, again = () => app.start(cfg), other = () => app.go('versus', { mode: 'quick' }), home = () => app.go('home');
    resultPanel(app, play, { title: titleOf(res), res, lines, actions: up || down ? [btn('btn', up ? `次は「${LV[level + 1]}」に挑む` : `「${LV[level - 1]}」で立て直す`, at(up ? level + 1 : level - 1), { snd: 'ok' }), h('div', { class: 'two' }, btn('btn sub', 'もう一度', again), btn('btn sub', '相手を変える', other)), btn('btn ghost', 'ホームへ', home)] : [btn('btn', 'もう一度', again, { snd: 'ok' }), h('div', { class: 'two' }, btn('btn sub', '相手を変える', other), btn('btn sub', 'ホームへ', home))] }); }; app.start(cfg);
}
function startPk(app) {
  const l = app.data.last, level = app.data.set.level, cfg = { teams: [l.me, l.op], level, venue: l.venue, label: 'PK戦', half: 60, retry: true, noReplay: true, onQuit: () => app.go('home'), match: { noClock: true, setup: (m) => m.startShootout() } };
  cfg.onDone = (res, play) => { const win = res.diff > 0, r = app.data.rec, pay = Math.round((win ? 90 : 30) * LV_RATE[level] / 5) * 5; if (win) r.pk++; r.save += res.extra.save || 0; app.data.coins += pay; news(app); resultPanel(app, play, { title: win ? 'PK戦に勝利' : 'PK戦で敗れた', res, lines: [['PK戦', pay]], actions: [btn('btn', 'もう一度', () => app.start(cfg), { snd: 'ok' }), btn('btn ghost', 'ホームへ', () => app.go('home'))] }); }; app.start(cfg);
}
function startCup(app) {
  const c = app.data.cup, level = app.data.set.level, rd = c.round, fin = (a, b, p) => { K.advance(c, a, b, p); if (c.out) K.playOut(c); const pr = K.CUP_PRIZE[c.champ ? 4 : c.out ? rd : 0]; let got = 0; if (c.champ) { app.data.rec.cup++; got = K.CUP_PRIZE[4]; } else if (c.out) got = pr; got = Math.round(got * LV_RATE[level] / 10) * 10; app.data.coins += got; app.save(); return got; };
  app.start({ teams: [c.me, K.opponent(c)], level, venue: ['day', 'sunset', 'night', 'night'][rd], label: K.ROUND[rd], knockout: true, forfeit: () => { fin(0, 3); app.go('cup'); }, onQuit: () => app.go('cup'), onDone: (res, play) => { const got = fin(res.score[0], res.score[1], res.pens), lines = settle(app, res, level); if (got) lines.push([c.champ ? '優勝賞金' : '大会の賞金', got]); resultPanel(app, play, { title: c.champ ? '世界の頂点' : res.diff > 0 ? `${K.ROUND[rd]}を突破` : `${K.ROUND[rd]}で敗退`, res, lines, actions: [btn('btn', c.champ || c.out ? '大会の結果へ' : '次の相手を見る', () => app.go('cup'), { snd: 'ok' })] }); } });
}
function startClub(app) {
  const c = app.data.club, f = C.nextFixture(c), level = app.data.set.level;
  const after = (out) => { if (!out.done) { app.go('club'); return; } const e = C.endSeason(c); app.data.coins += e.prize; if (e.champ) app.data.rec.title++; news(app); app.go('club'); audio.play(e.move < 0 || e.champ ? 'win' : 'up'); dialog({ title: e.champ ? '日本一' : e.move < 0 ? `${C.DIV_NAME[e.to]}へ昇格` : e.move > 0 ? `${C.DIV_NAME[e.to]}へ降格` : 'シーズン終了', body: [h('p', null, `${C.DIV_NAME[e.from]}を${e.rank}位で終えた。`), h('p', { style: 'margin-top:8px' }, '賞金 ', coin(e.prize))], actions: [{ label: `${c.season}年目へ`, snd: 'ok' }] }); };
  app.start({ teams: ['me', f.op], level, venue: venueOf(c), label: `第${c.day + 1}節`, forfeit: () => after(C.finishDay(c, 0, 3, null)), onQuit: () => app.go('club'), onDone: (res, play) => {
    const out = C.finishDay(c, res.score[0], res.score[1], res.ratings), lines = settle(app, res, level); const nm = (id) => (id === 'me' ? c.short : teamById(id).short);
    resultPanel(app, play, { title: titleOf(res), res, lines, extra: [out.ups.length ? h('ul', { class: 'lst', style: 'margin-bottom:8px' }, out.ups.map((u) => h('li', null, h('b', null, `${u.p.name}が成長`), h('span', null, Object.entries(u.got).map(([k, v]) => `${STAT_LABEL[k]}+${v}`).join(' '))))) : ''], actions: [btn('btn', '次へ', () => after(out), { snd: 'ok' })] });
  } });
}
function challengeDialog(app, c) {
  const s = app.data.stars[c.id] || 0; dialog({ title: c.name, body: [h('ul', { class: 'lst' }, [c.desc, starText(c.s2), starText(c.s3)].map((t, i) => h('li', { style: 'justify-content:flex-start' }, star(s > i, 24), t))), h('p', { class: 'mu', style: 'font-size:13.5px;margin-top:8px' }, `${teamById(c.t[0]).short} 対 ${teamById(c.t[1]).short}　${LV[c.lv]}${c.sec ? `　${c.sec}秒` : ''}`)], actions: [{ label: '挑戦する', snd: 'ok', fn: () => startChallenge(app, c) }, { label: '戻る', cls: 'ghost', snd: 'back' }] });
}
// 練習: 一筆書きゴール
export function startRelayMode(app) {
  const run = () => {
    const d = app.data.relay, j = new RelayJudge(d);
    app.start({ teams: ['jpn', 'usa'], level: 2, half: 60, venue: 'night', skipIntro: true, noReplay: true, judge: j, onRetry: run, onQuit: () => app.go('challenge'), match: { half: 2, noClock: true, setup: (m) => startRelay(m) }, onDone: (res, play) => {
      app.save(); audio.play('star'); const all = d.found.length === ROUTES.length, nm = { A: play.m.players[6].name, B: play.m.players[4].name };
      play.open(h('div', { class: 'dlg res' }, h('h2', null, '一筆で決めた！'), h('p', { class: 'way' }, j.names.join(' → ')), h('div', { class: 'rb' }, h('p', { style: 'text-align:center;font-size:14px;margin-bottom:8px' }, j.fresh ? (all ? 'すべての道を見つけた！' : '新しい道を見つけた！') : 'この道は前にも決めている'),
        h('ul', { class: 'lst' }, ROUTES.map((r) => { const on = d.found.includes(r); return h('li', { style: 'justify-content:flex-start' }, star(on, 22), on ? (r ? [...r].map((c) => nm[c]).join(' → ') + ' を通す' : '誰も通さず直接') : '？？？'); }), h('li', null, h('span', null, 'この回の挑戦'), h('b', null, `${j.tries}回`)))),
      h('div', { class: 'dact' }, btn('btn', all ? 'もう一度' : '別の道を探す', run, { snd: 'ok' }), btn('btn ghost', '一覧へ', () => app.go('challenge'))))); play.panel.classList.add('end');
    } });
  };
  run();
}
function startChallenge(app, c) {
  const cfg = { teams: c.t, level: c.lv, half: c.sec || 60, venue: c.venue, skipIntro: true, noReplay: true, retry: true, onQuit: () => app.go('challenge'), match: { half: 2, score: c.score && c.score.slice(), gauge: [c.gauge || 0, 0], missing: c.missing, setup: c.setup, noClock: c.so } };
  const run = () => { const j = new ChallengeJudge(c); app.start({ ...cfg, countdown: !c.so && !c.one && !c.pks, judge: j, onRetry: run, retry: false, onDone: (res, play) => { const d = app.data, old = d.stars[c.id] || 0, n = j.done ? j.stars : 0, add = Math.max(0, n - old), pay = add * 60; if (n > old) d.stars[c.id] = n; d.coins += pay; news(app); const i = CHALLENGES.indexOf(c), nx = CHALLENGES[i + 1], ok = nx && i + 1 < unlockedCount(d.stars); audio.play(n ? 'star' : 'no');
    play.open(h('div', { class: 'dlg res' }, h('h2', null, n ? '達成' : '失敗'), h('div', { class: 'big3' }, [1, 2, 3].map((k) => star(n >= k, 52))), h('ul', { class: 'lst' }, [c.desc, starText(c.s2), starText(c.s3)].map((t, k) => h('li', { style: 'justify-content:flex-start' }, star(n && j.got[k], 22), t)), pay ? h('li', null, h('span', null, 'もらったコイン'), coin(pay)) : ''), h('div', { class: 'dact' }, n && ok ? btn('btn', '次の名場面へ', () => startChallenge(app, nx), { snd: 'ok' }) : '', btn(n && ok ? 'btn sub' : 'btn', 'もう一度', run), btn('btn ghost', '一覧へ', () => app.go('challenge'))))); play.panel.classList.add('end'); } }); };
  run();
}
