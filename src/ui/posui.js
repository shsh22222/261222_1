// 位置・慣れ・利き足・プレースタイルの見せ方
import { h } from './dom.js';
import { overall } from '../data/teams.js';
import { APT, FOOT, LEARN_AT, PLAY, ROLES, WEAK, apt, aptUp } from '../data/roles.js';
import { points } from '../data/shape.js';
import { arcNick, arcOf } from '../data/arc.js';
import { slotsOf } from '../modes/career.js';

// 画面に出す短い名前。DM・OM・AT は日本では通じにくい（ATは追加時間とも読める）ので、言いなれた呼び名にする
export const SHORT = { GK: 'GK', CB: 'CB', SB: 'SB', DM: 'ボランチ', OM: 'トップ下', WG: 'ウイング', AT: 'アタッカー', CF: 'CF' };
const GRP = { GK: 'GK', CB: 'DF', SB: 'DF', DM: 'MF', OM: 'MF', WG: 'FW', AT: 'FW', CF: 'FW' };
export const tag = (p, role = p.ro || p.pos) => h('span', { class: 'pos ' + (GRP[role] || role), 'aria-label': ROLES[role]?.name }, SHORT[role] || role);
export const FIT_NAME = ['初めて', '不慣れ', 'こなせる', '本職'];
const FIT_D = ['M6 6l12 12M18 6 6 18', 'M12 5 20 19H4Z', 'M12 4.500a7.500 7.500 0 1 0 0 15 7.500 7.500 0 0 0 0-15Z', 'M12 2.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19ZM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7Z'];
// ◎○△× の印。文字だと書体で大きさがばらつくので、線で描く
export const fitMark = (a, s = 14) => h('i', { class: 'fitmark', role: 'img', 'aria-label': FIT_NAME[a], html: `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${a === 3 ? 3 : 3.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${FIT_D[a]}"/></svg>` });
export const signed = (v) => (v > 0 ? '+' + v : v < 0 ? '−' + -v : '±0');

// ---- 位置の地図 ----
const ZONE = { CF: [[34, 4, 32, 15]], AT: [[34, 21, 32, 15]], WG: [[4, 4, 28, 32], [68, 4, 28, 32]], OM: [[4, 38, 92, 13]], DM: [[4, 53, 92, 13]], SB: [[4, 68, 28, 16]].concat([[68, 68, 28, 16]]), CB: [[34, 68, 32, 16]], GK: [[34, 86, 32, 11]] };
export const roleMap = (p) => h('div', { class: 'rolemap', role: 'img', 'aria-label': Object.keys(ROLES).map((k) => `${ROLES[k].name}${APT[apt(p, k)]}`).join(' ') }, Object.entries(ZONE).flatMap(([k, l]) => { const a = apt(p, k); return l.map(([x, y, w, ht]) => h('i', { class: 'fit' + a, style: { left: x + '%', top: y + '%', width: w + '%', height: ht + '%' } }, a ? fitMark(a, 13) : '')); }));
const fitRow = (p, a) => { const l = Object.keys(ROLES).filter((k) => apt(p, k) === a); return l.length ? h('p', { class: 'fitrow' }, h('span', { class: 'fitchip fit' + a }, fitMark(a, 12)), h('span', null, l.map((k, i) => [h('span', null, ROLES[k].name + (i < l.length - 1 ? '・' : '')), h('wbr')]))) : ''; };

// ---- プレースタイルの図 ----
// 上が攻める向き。me=本人 mv=走る道[始点,曲がり,終点] ps=パスの線 op=相手 mt=味方 gd=守る範囲
export const ART = {
  poach: { me: [22, 30], mv: [[22, 30, 26, 18, 25, 7]], op: [[13, 17], [36, 17]] }, target: { me: [24, 13], op: [[24, 6]], ps: [[10, 38, 24, 13], [24, 13, 39, 27]], mt: [[10, 38], [39, 27]] },
  fin: { me: [24, 10], ps: [[5, 18, 24, 10], [43, 18, 24, 10]], mt: [[5, 18], [43, 18]] }, drop: { me: [24, 12], mv: [[24, 12, 24, 22, 24, 33]], op: [[14, 9], [34, 9]] },
  cut: { me: [42, 31], mv: [[42, 31, 41, 13, 26, 11]], op: [[33, 25]] }, wide: { me: [42, 40], mv: [[42, 40, 42, 24, 42, 10]], ps: [[42, 8, 25, 11]], op: [[33, 26]] },
  maker: { me: [24, 26], ps: [[24, 26, 9, 14], [24, 26, 39, 14], [24, 26, 10, 38], [24, 26, 38, 38]], mt: [[9, 14], [39, 14], [10, 38], [38, 38]] }, late: { me: [20, 39], mv: [[20, 39, 20, 22, 26, 10]], mt: [[12, 15], [38, 15]] },
  anchor: { me: [24, 31], gd: [24, 31, 15], mt: [[14, 41], [34, 41]] }, hunter: { me: [12, 36], mv: [[12, 36, 20, 32, 29, 23]], op: [[34, 18]] }, box2: { me: [24, 24], mv: [[24, 20, 24, 14, 24, 5], [24, 28, 24, 34, 24, 43]] },
  regista: { me: [24, 38], ps: [[24, 38, 7, 20], [24, 38, 24, 10], [24, 38, 41, 20]], mt: [[7, 20], [24, 10], [41, 20]] }, lap: { me: [37, 42], mv: [[37, 42, 48, 28, 40, 9]], mt: [[32, 23]] }, stay: { me: [24, 38], gd: [24, 38, 15], op: [[24, 12]] },
  step: { me: [24, 38], mv: [[24, 38, 24, 32, 24, 24]], op: [[24, 16]] }, sweep: { me: [24, 43], mv: [[24, 43, 24, 34, 24, 23]], op: [[33, 14]] }, guard: { me: [24, 42], gd: [24, 42, 12], ps: [[24, 12, 24, 28]], op: [[24, 12]] },
  dog: { me: [24, 25], mv: [[21, 24, 14, 20, 11, 11], [27, 24, 34, 20, 37, 11]], op: [[10, 7], [38, 7]] }, decoy: { me: [22, 26], mv: [[22, 26, 14, 20, 8, 9]], op: [[13, 17], [34, 14]], ps: [[30, 40, 27, 14]], mt: [[30, 40]] },
  ghost: { me: [18, 20], mv: [[18, 16, 22, 8, 31, 9]], op: [[22, 25]], ps: [[24, 42, 31, 12]], mt: [[24, 42]] }, swap: { me: [14, 30], mv: [[14, 30, 18, 18, 36, 10], [34, 30, 30, 18, 12, 10]], mt: [[34, 30]], op: [[24, 24]] },
  far: { me: [9, 30], mv: [[9, 30, 8, 14, 18, 7]], ps: [[43, 14, 21, 6]], mt: [[43, 14]], op: [[28, 12]] }, twice: { me: [24, 41], mv: [[24, 41, 24, 34, 24, 28], [24, 23, 24, 14, 28, 6]], op: [[33, 24]] },
  drift: { me: [24, 26], mv: [[20, 25, 13, 25, 9, 18], [28, 25, 35, 25, 39, 18]], op: [[14, 11], [34, 11], [14, 37], [34, 37]] }, rise: { me: [24, 42], mv: [[24, 42, 20, 30, 24, 17]], op: [[32, 22]], mt: [[9, 20], [39, 15]] },
  inv: { me: [41, 38], mv: [[41, 38, 38, 28, 27, 26]], ps: [[25, 24, 14, 11]], mt: [[14, 11], [9, 34]] }, long: { me: [24, 43], ps: [[24, 43, 10, 9], [24, 43, 38, 9]], mt: [[10, 9], [38, 9]] },
};
const head = ([, , cx, cy, x, y]) => { const a = Math.atan2(y - cy, x - cx), f = (d) => `${(x + Math.cos(a + d) * 7.5).toFixed(1)} ${(y + Math.sin(a + d) * 7.5).toFixed(1)}`; return `M${f(2.5)}L${x} ${y}L${f(-2.5)}`; };
export function styleArt(k, s = 48) {
  const a = ART[k] || { me: [24, 24] }, dot = (c, r) => ([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  return h('span', { class: 'styleart', 'aria-hidden': 'true', html: `<svg width="${s}" height="${s}" viewBox="0 0 48 48"><rect width="48" height="48" rx="9" fill="#1f6b3a"/><path d="M0 24H48M13 0V9H35V0M13 48V39H35V48" stroke="#fff" stroke-opacity=".28" stroke-width="1.3" fill="none"/>${a.gd ? `<path d="M${a.gd[0] - a.gd[2]} ${a.gd[1]}A${a.gd[2]} ${a.gd[2]} 0 0 1 ${a.gd[0] + a.gd[2]} ${a.gd[1]}" fill="#ffd23e" fill-opacity=".34" stroke="#ffd23e" stroke-width="2"/>` : ''}${(a.ps || []).map((p) => `<path d="M${p[0]} ${p[1]}L${p[2]} ${p[3]}" stroke="#fff" stroke-width="1.8" stroke-dasharray="3 2.6"/>`).join('')}${(a.op || []).map(dot('#8fa39a', 3.2)).join('')}${(a.mt || []).map(dot('#fff', 3)).join('')}${(a.mv || []).map((m) => `<path d="M${m[0]} ${m[1]}Q${m[2]} ${m[3]} ${m[4]} ${m[5]}${head(m)}" stroke="#ffd23e" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}<circle cx="${a.me[0]}" cy="${a.me[1]}" r="4.600" fill="#ef4123" stroke="#fff" stroke-width="1.800"/></svg>` });
}

// ---- 利き足の図 ----
const SOLE = 'M10 1C16 1 19.500 6 19 13C18.600 18 16.500 20 16.500 25C16.500 33 14.500 39 10 39C5.500 39 4 34 4.500 28C5 22 2 18 2 12C2 5 5 1 10 1Z';
let gid = 0;
// 足あと2つ。利き足は全部、逆足は正確さのぶんだけ色がつく
export function feet(p, s = 38) {
  const one = (side) => { const v = side === p.ft || p.wf === 4 ? 1 : [0, 0.22, 0.45, 0.72][p.wf || 2], id = 'ft' + ++gid; return `<g transform="${side === 'L' ? 'translate(21 0) scale(-1 1)' : 'translate(25 0)'}"><defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="${v}" stop-color="#ef4123"/><stop offset="${v}" stop-color="#d6d8d2"/></linearGradient></defs><path d="${SOLE}" fill="url(#${id})"/></g>`; };
  return h('span', { class: 'feetart', 'aria-hidden': 'true', html: `<svg width="${(s * 46) / 40}" height="${s}" viewBox="0 0 46 40">${one('L')}${one('R')}</svg>` });
}
export const footLine = (p) => (p.wf === 4 ? `${FOOT[p.ft]}利き　両足で蹴れる` : `${FOOT[p.ft]}利き　逆足は${WEAK[p.wf]}`);

// 位置の地図・スタイル・利き足を1つにまとめた札。full は△まで出す
// 長所と短所。同じ総合でも、ここが違えば使い道が変わる
export const pointList = (p) => { const e = points(p), l = [...e.good.map((x) => ['g', x]), ...e.bad.map((x) => ['b', x])]; return p.pos === 'GK' ? '' : h('ul', { class: 'hpt' }, l.length ? l.map(([k, [n, t]]) => h('li', { class: k }, h('b', null, n), h('span', null, t))) : h('li', null, h('b', null, '万能'), h('span', null, 'とがった所はないが、どこに置いても困らない'))); };
// 異能の一言
export const arcLine = (p) => { const a = arcOf(p); return a ? h('p', { class: 'arcl' }, h('b', null, `異能「${arcNick(p)}」`), a.t) : ''; };
export const about = (p, full) => { const y = PLAY[p.ps]; return [arcLine(p), pointList(p), h('div', { class: 'abouts' + (full ? ' full' : '') }, roleMap(p), h('div', { class: 'aboutr' }, h('div', null, fitRow(p, 3), fitRow(p, 2), full ? fitRow(p, 1) : ''), h('div', { class: 'aboutl' }, styleArt(p.ps), h('span', null, h('b', null, y.name), h('small', null, y.note), full && p.ro !== 'GK' ? h('small', { class: 'playat' }, `${y.ro.map((k) => SHORT[k]).join('・')}で効く`) : '')), p.ro === 'GK' ? '' : h('div', { class: 'aboutl' }, feet(p), h('span', null, h('b', null, FOOT[p.ft] + '利き'), h('small', null, p.wf === 4 ? '両足とも正確' : `逆足は${WEAK[p.wf]}`), full && p.ro === 'WG' && !y.k.lane ? h('small', null, `右では${p.ft === 'R' ? '縦へ' : '中へ'}、左では${p.ft === 'R' ? '中へ' : '縦へ'}行く`) : ''))))]; };
// 覚えかけの位置。近いものから2つ
export const learning = (p) => Object.entries(p.rx || {}).filter(([k]) => apt(p, k) < 3).map(([k, n]) => [k, n, LEARN_AT[apt(p, k)]]).sort((a, b) => b[1] / b[2] - a[1] / a[2]).slice(0, 2).map(([k, n, m]) => h('div', { class: 'learnrow' }, h('span', null, ROLES[k].name), h('i', { class: 'mtr xp' }, h('u', { style: { width: (n / m) * 100 + '%' } })), h('b', null, `あと${Math.ceil(m - n)}試合`)));

// ---- いまの先発とくらべる（調子は入れない） ----
// どの枠に入れると一番効くか。role=枠 cur=いまの先発 d=力の差。合う枠がなければ null
export function bestSlot(c, p) {
  let o = null; slotsOf(c).forEach((role, i) => { const cur = c.squad.find((q) => q.id === c.order[i]); if (!cur || cur === p || apt(p, role) < 2 || (role === 'GK') !== (p.pos === 'GK')) return; const v = overall(p) + aptUp(p, role), w = overall(cur) + aptUp(cur, role); if (!o || v - w > o.d) o = { role, cur, v, w, d: v - w }; }); return o;
}
// こなせる選手の数が、陣形の枠より少ない位置
export const shortOf = (c) => { const l = slotsOf(c); return [...new Set(l)].filter((r) => c.squad.filter((p) => apt(p, r) >= 2).length < l.filter((x) => x === r).length); };
const lacks = (c, p) => shortOf(c).some((r) => apt(p, r) >= 2);
export const gainBadge = (c, p) => { const o = bestSlot(c, p); return [lacks(c, p) ? h('span', { class: 'gainb lack' }, '足りない位置') : '', o && o.d > 0 ? h('span', { class: 'gainb' }, `いまより +${o.d}`) : '']; };
export function compare(c, p) {
  const o = bestSlot(c, p); if (!o) return h('p', { class: 'cmpbox none' }, `いまの陣形（${c.form}）には、合う位置がない`);
  return h('div', { class: 'cmpbox' + (o.d > 0 ? ' up' : '') }, h('span', null, h('small', null, `${ROLES[o.role].name}の先発${lacks(c, p) ? '（足りない位置）' : ''}`), h('b', null, `${o.cur.name} ${o.w}`, h('i', null, '→'), `${p.name.split('・').at(-1)} ${o.v}`)), h('strong', null, signed(o.d)));
}
