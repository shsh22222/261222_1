// 世界への道: 舞台のはしご、来年の舞台選び、世界一の式典
import { h, btn, icon, toast, dialog, shirt } from './dom.js';
import { audio } from '../audio/audio.js';
import { luma, mainColor, overall } from '../data/teams.js';
import * as C from '../modes/career.js';
import { FAR, LEAGUES, isFar, leagueStr } from '../modes/far.js';
import { face } from './player.js';

const TOP = 'w', ORDER = [5, 4, 3, 2, 1, 0, -1, -2, TOP, -3], fg = (c) => (luma(c) > 0.55 ? '#17181c' : '#ffffff');
const wins = (c, d) => c.honor.filter((x) => x.t === (d === 1 ? '日本一' : `${C.DIV_NAME[d]} 優勝`)).length;
export const lgNote = (d) => { const L = LEAGUES[d]; if (!L.fin) return '降格はない。1位で「世界の頂」'; const fin = L.fin === 1 ? '優勝で世界一決定戦' : `${L.fin}位以内で世界一決定戦`; return [fin, L.up ? `${L.up}位以内で${C.DIV_NAME[d - 1]}へ` : ''].filter(Boolean).join('、'); };

// ---- はしご ----
// 手で引いた1本の線が、5部から世界一、その先の天空まで伸びていく。通った所まで黄色く塗る
const XS = [30, 60, 22, 58, 30, 64, 34, 62, 28, 52], RH = 52;
export function roadMap(c) {
  const at = ORDER.indexOf(c.rv ? c.rv.from : c.div), n = ORDER.length, iw = ORDER.indexOf(TOP), best = Math.min(c.peak, c.rv ? c.rv.from : c.div), top = best === -3 ? n - 1 : c.far.n ? iw : ORDER.indexOf(best), H = n * RH, y = (i) => H - RH / 2 - i * RH;
  const path = (k) => { let d = `M${XS[0]} ${y(0)}`; for (let i = 1; i <= k; i++) d += `C${XS[i - 1]} ${y(i - 1) - RH * 0.55} ${XS[i]} ${y(i) + RH * 0.55} ${XS[i]} ${y(i)}`; return d; };
  const dot = (i) => (i === at ? `<circle cx="${XS[i]}" cy="${y(i)}" r="13" fill="#fff" stroke="#17181c" stroke-width="3"/><path d="M${XS[i]} ${y(i) - 6}l5.700 4.100-2.200 6.700h-7l-2.200-6.700z" fill="#17181c"/>` : i === iw ? `<path d="M${XS[i] - 13} ${y(i) + 9}l-2-17 8.500 6 6.500-11 6.500 11 8.500-6-2 17z" fill="${c.far.n ? '#ffd23e' : 'none'}" stroke="${c.far.n ? '#ffd23e' : '#fff'}" stroke-width="2.500" stroke-linejoin="round"/>` : `<circle cx="${XS[i]}" cy="${y(i)}" r="7" fill="${i <= top ? '#ffd23e' : '#24406b'}" stroke="${i <= top ? '#ffd23e' : '#fff'}" stroke-width="2.500"/>`);
  const row = (i) => {
    const d = ORDER[i], end = i === iw, w = end ? c.far.n : wins(c, d), st = i === at ? 'いまここ' : w ? (end ? `${w}回` : `優勝${w}回`) : !end && isFar(d) && c.far.open >= (d === -3 ? 4 : 1 - d) ? '招待状あり' : '';
    return h('li', { class: [i === at ? 'on' : '', i > top && i !== at ? 'yet' : ''].join(' ') }, h('span', null, h('b', null, end ? '世界一決定戦' : C.DIV_NAME[d]), h('small', null, end ? '3リーグの上位8クラブ' : d === -3 ? '世界一のクラブだけが招かれる' : isFar(d) ? LEAGUES[d].area : d === 1 ? '優勝で海外への招待状' : '上位2クラブが昇格')), st ? h('em', null, st) : '');
  };
  return h('div', { class: 'road' }, h('span', { 'aria-hidden': 'true', html: `<svg width="88" height="${H}" viewBox="0 0 88 ${H}" fill="none"><path d="${path(n - 1)}" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 9"/>${top > 0 ? `<path d="${path(top)}" stroke="#ffd23e" stroke-width="5" stroke-linecap="round"/>` : ''}${Array.from({ length: n }, (_, i) => dot(i)).join('')}</svg>` }), h('ol', null, Array.from({ length: n }, (_, i) => row(n - 1 - i))));
}

// ---- 舞台選び ----
export function stagePick(c, list, cur, pick) {
  const me = C.strength(c);
  return h('div', { class: 'stgs', role: 'radiogroup', 'aria-label': '来年の舞台' }, list.slice().sort((a, b) => a - b).map((d) => h('button', { type: 'button', class: d === cur ? 'on' : '', role: 'radio', 'aria-checked': String(d === cur), onclick: () => { audio.play('tap'); pick(d); } },
    h('b', null, isFar(d) ? C.DIV_NAME[d] : '国内の1部'), h('em', null, `平均 ${leagueStr(c, d)}`), h('small', null, isFar(d) ? `${LEAGUES[d].area}。${lgNote(d)}` : '日本一の連覇と全国杯をねらう'))), h('p', { class: 'mu sm' }, `いまの先発の総合は平均${me}。海外では、同じ「相手の強さ」でも少し手ごわくなる`));
}
// 開幕前に、国内と海外を選び直す画面
export function stageScreen(app) {
  const c = app.data.club, col = mainColor(c.kit), ok = C.canTravel(c), back = () => app.go('club'); let cur = c.div;
  const foot = h('div', { class: 'foot' }), box = h('div'), draw = () => {
    box.replaceChildren(...(ok ? [h('div', { class: 'card' }, h('h3', null, '今年の舞台'), stagePick(c, C.stages(c), cur, (d) => { cur = d; draw(); }))] : []));
    foot.replaceChildren(btn('btn', !ok || cur === c.div ? 'クラブへ戻る' : `${C.DIV_NAME[cur]}に${isFar(cur) ? '挑戦する' : '戻る'}`, () => { if (!ok || cur === c.div) return back(); C.travel(c, cur); app.save(); audio.play('win'); toast(isFar(cur) ? `${C.DIV_NAME[cur]}の1年が始まる` : '国内の1部で戦う'); back(); }, { snd: 'ok' }));
  }; draw();
  return h('div', { class: 'scr flat', style: { '--bg': col, '--fg': fg(col) } }, h('div', { class: 'head' }, btn('rnd', icon('back'), back, { snd: 'back', aria: '戻る' }), h('h1', { class: 'lg' }, '世界への道')),
    h('div', { class: 'scroll' }, h('p', { class: 'way2' }, ok ? '開幕前なら、今年戦う舞台を選べる。1年ごとに、国内へ戻ることもできる' : '今年が終わると、次に戦う舞台を選べる'), box, roadMap(c)), foot);
}
// 招待状の知らせ
export const invite = (v, c) => {
  const t = { open: ['招待状が届いた', `日本一の${c.short}を、海外リーグが待っている。黒潮、太陽、王冠の3つを渡り、世界一決定戦で頂点をめざそう`], up: [`${C.DIV_NAME[v.far.next]}から招待状`, `次の舞台は${LEAGUES[v.far.next]?.area || ''}。${LEAGUES[v.far.next]?.note || ''}`], down: [`${C.DIV_NAME[v.from]}で最下位`, v.from < 0 ? `来年は${C.DIV_NAME[v.from + 1]}で出直す。2位以内に入れば、また招かれる` : '来年は国内の1部で出直す。もう一度、日本一になれば招待状が届く'], sky: ['天空リーグから招待状', `世界一の${c.short}に、伝説のクラブが勝負を挑んできた。勝てば、だれも見たことのない頂に立つ。降格はない`] }[v.far.news];
  return t ? h('div', { class: 'inv' + (v.far.news === 'down' ? ' sad' : '') }, h('b', null, t[0]), h('p', null, t[1])) : '';
};

// ---- 世界一 ----
export function crownScreen(app, a = {}) {
  const c = app.data.club, col = mainColor(c.kit), l = c.order.map((id) => c.squad.find((p) => p.id === id)).filter(Boolean), ace = l.filter((p) => p.pos !== 'GK').reduce((x, p) => (overall(p) > overall(x) ? p : x)), w = innerWidth > innerHeight * 1.2;
  app.stage({ ...C.myTeam(c), id: 'me' }, w ? { dist: 5.6, y: 1.2, h: 0.95, a: 0.16, fov: 40, ox: 1.35 } : { dist: 7.3, y: 1.2, h: -0.5, a: 0.16, fov: 40, ox: 0 }, { player: ace, act: 'cele', venue: 'night' });
  if (!a.done) { a.done = 1; setTimeout(() => { audio.play('win'); audio.play('roar'); }, 250); }
  const s = c.history.reduce((o, x) => ({ w: o.w + x.w, d: o.d + x.d, l: o.l + x.l }), { w: 0, d: 0, l: 0 }), jp = c.dream.first || c.honor.find((x) => x.t === '日本一')?.s, y = a.season || c.season;
  const way = [[1, `${c.history[0]?.s === 1 ? c.history[0].div : 4}部から出発`], jp ? [jp, '日本一'] : null, c.far.go ? [c.far.go, '海外リーグへ'] : null, [c.far.first, '世界一'], c.far.n > 1 ? [y, `${c.far.n}度目の世界一`] : null].filter(Boolean);
  return h('div', { class: 'scr ply rvl grand crown', style: { '--c': col, '--cf': fg(col) } }, h('div', { class: 'cft', 'aria-hidden': 'true' }, Array.from({ length: 34 }, (_, i) => h('i', { style: { left: (i * 37) % 100 + '%', background: ['#ffd23e', '#ef4123', '#ffffff', col][i % 4], animationDelay: (i % 11) * 0.15 + 's', animationDuration: 2.2 + (i % 5) * 0.35 + 's' } }))),
    h('div', { class: 'stp' }, c.name), h('div', { class: 'pnm' }, h('span', null, `${y}年目　世界一決定戦 優勝`), h('h2', null, '世界一')),
    h('div', { class: 'sheet' }, h('ol', { class: 'ways' }, way.map(([n, t], i) => h('li', { class: i === way.length - 1 ? 'on' : '' }, h('small', null, `${n}年目`), h('b', null, t)))),
      h('div', { class: 'wsq' }, l.map((p) => h('span', null, face(p, 38, { kit: c.kit.c1 }), h('small', null, p.name.length > 5 ? p.name.split('・').at(-1) : p.name)))), h('p', { class: 'mu sm', style: 'text-align:center' }, `リーグ通算　${s.w}勝${s.d}分${s.l}敗`),
      h('div', { class: 'row', style: 'margin-top:12px' }, btn('btn', 'つぎへ', () => (a.next ? a.next() : app.go('club')), { snd: 'ok' }))));
}
