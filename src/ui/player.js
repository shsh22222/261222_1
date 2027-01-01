// 選手の似顔絵、選手ページ、入団発表、海外の画面
import { peakAt, rising, stage } from '../data/age.js';
import { FAM, FAM_NAME, SUB, capNow, capOf, famsOf, keysOf, roomOf, shown, stepOf, sub } from '../data/stat.js';
import { h, btn, icon, dialog, toast, clear, add } from './dom.js';
import { audio } from '../audio/audio.js';
import { ACC, SKIN_TONES, HAIR_COLORS, overall, teamById, mainColor, luma, mix } from '../data/teams.js';
import { COND, GROW, TRAITS } from '../data/traits.js';
import { SKILL, bestKind } from '../sim/skill.js';
import { PLAY, ROLES, detail } from '../data/roles.js';
import { points, sigOf } from '../data/shape.js';
import { AREAS, STARS, starById } from '../data/stars.js';
import { ARCS, arcNick, arcOf } from '../data/arc.js';
import * as C from '../modes/career.js';
import * as W from '../modes/world.js';
import { ROAD, ceil, UP, habit, roadNote } from '../modes/grow.js';
import { farHome } from '../modes/far.js';
import { bondsOf, mindLine, projDialog } from './deep.js';
import { about, compare, gainBadge, learning, tag } from './posui.js';

const put = (e, ...k) => add(e, k), n0 = (v) => Math.round(v).toLocaleString('ja-JP'), yen = (v) => n0(v) + '万円', wide = () => innerWidth > innerHeight * 1.2;
const mu = (t) => h('p', { class: 'mu sm' }, t);
export const nickOf = (p) => (p.star ? starById(p.star)?.nick : arcNick(p));
export const fullName = (p) => (nickOf(p) ? `「${nickOf(p)}」${p.name}` : p.name);
export const trText = (p) => (p.tr || []).map((t) => TRAITS[t].name).join('・');

// 一覧の行に出す、位置・スタイル・特技の1行
export const roleLine = (p) => h('small', { class: 'rolel' }, tag(p), p.arc ? h('b', { class: 'hgd arcn' }, arcNick(p)) : points(p).good[0] ? h('b', { class: 'hgd' }, points(p).good[0][0]) : '', h('i', null, PLAY[p.ps].name), p.tr?.length ? h('em', null, trText(p)) : '');

// ---- 似顔絵 ----
const HEX = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#888888');
export function face(p, size = 40, o = {}) {
  const l = p.look, sk = SKIN_TONES[l.skin], hc = HAIR_COLORS[l.hc], dk = mix(sk, '#5a2a1a', 0.35), bg = HEX(o.bg || { GK: '#e9c46a', DF: '#9dbbe8', MF: '#9ed6b5', FW: '#f3a896' }[p.pos]), kit = HEX(o.kit || '#ffffff'), k = l.hair, w = 14.5 * (l.b || 1) ** 0.6;
  const cap = (y, d = 0) => `<path d="M${32 - w - 1} ${y}Q${31 - w} 10 32 ${10 - d}Q${33 + w} 10 ${33 + w} ${y}Q${32 + w - 2} ${y - 9} 32 ${y - 9}Q${32 - w + 2} ${y - 9} ${32 - w - 1} ${y}Z" fill="${hc}"/>`;
  const back = k === 4 ? `<circle cx="32" cy="23" r="21" fill="${hc}"/>` : k === 7 ? `<path d="M${30 - w} 24Q${30 - w} 8 32 8Q${34 + w} 8 ${34 + w} 24L${35 + w} 45Q32 52 ${29 - w} 45Z" fill="${hc}"/>` : k === 8 ? `<path d="M${30 - w} 22Q32 4 ${34 + w} 22L${35 + w} 42H${29 - w}Z" fill="${hc}"/>` + [0, 1, 2].map((i) => `<path d="M${29 - w} ${27 + i * 6}h${2 * w + 6}" stroke="${mix(hc, '#ffffff', 0.18)}" stroke-width="1.4"/>`).join('') : k === 9 ? `<path d="M40 12Q56 14 50 38Q46 26 38 18Z" fill="${hc}"/>` : k === 5 ? `<circle cx="32" cy="8.5" r="6" fill="${hc}"/>` : k === 12 ? `<path d="M${30 - w} 20Q32 4 ${34 + w} 20L${37 + w} 50H${27 - w}Z" fill="${hc}"/>` + [0, 1, 2, 3].map((i) => `<path d="M${28 - w} ${25 + i * 7}h${2 * w + 8}" stroke="${mix(hc, '#ffffff', 0.18)}" stroke-width="1.4"/>`).join('') : k === 13 ? `<path d="M${29 - w} 24Q32 4 ${35 + w} 24L${37 + w} 50L${31 + w} 44L${26 + w} 52H${38 - w}L${33 - w} 44L${27 - w} 50Z" fill="${hc}"/>` : '';
  const top = { 0: cap(27), 1: cap(27) + `<path d="M18 17l3-9 4 5 4-8 4 7 5-7 3 8 5-4 1 9Z" fill="${hc}"/>`, 2: cap(28, 1) + `<path d="M20 22Q30 25 46 15Q38 9 26 11Q19 14 20 22Z" fill="${hc}"/>`, 3: `<path d="M${32 - w} 24Q${32 - w} 12 32 12Q${32 + w} 12 ${32 + w} 24Q32 15 ${32 - w} 24Z" fill="${mix(sk, hc, 0.7)}"/>`, 4: cap(24, 3), 5: cap(25), 6: `<path d="M27.5 20Q26 3 32 3Q38 3 36.500 20Q32 17 27.500 20Z" fill="${hc}"/>`, 7: cap(30, 1), 8: cap(25), 9: cap(24), 10: '',
    11: cap(26) + [[19, 18], [24, 12], [31, 10], [38, 11], [44, 17], [28, 16], [36, 16]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${hc}"/>`).join(''), 12: cap(25), 13: cap(28, 1) + `<path d="M20 20L25 27L28 19L32 27L36 19L40 27L44 20Z" fill="${hc}"/>`, 14: cap(22) + `<path d="M24 17Q30 9 42 12M21 20Q28 13 40 15" stroke="${mix(hc, '#ffffff', 0.25)}" stroke-width="1.2" fill="none"/>`, 15: cap(24) + `<path d="M18 20Q14 4 34 5Q50 6 45 19Q34 13 18 20Z" fill="${hc}"/>`, 16: `<path d="M${31 - w} 25L${31.5 - w} 8Q32 5.500 ${32.5 + w} 8L${33 + w} 25Q${31 + w} 17 32 17Q${33 - w} 17 ${31 - w} 25Z" fill="${hc}"/>`, 17: `<path d="M${30 - w} 31Q${29 - w} 8 32 8Q${35 + w} 8 ${34 + w} 31L${31 + w} 25H${33 - w}Z" fill="${hc}"/>` }[k] || '';
  const by = [22.5, 22, 23, 22][l.brow], eb = [1.8, 2.4, 1.5, 2.8][l.brow], tilt = [0.6, 1.8, 0, 1.4][l.brow];
  const beard = l.beard === 2 ? `<path d="M25.500 38.500Q32 34.500 38.500 38.500" stroke="${hc}" stroke-width="3" fill="none" stroke-linecap="round"/>` : l.beard ? `<path d="M${32.5 - w} 31Q${34 - w} 49 32 49Q${30 + w} 49 ${31.5 + w} 31Q${28 + w} 37 32 36.500Q${36 - w} 37 ${32.5 - w} 31Z" fill="${mix(sk, hc, 0.62)}"/>` : '';
  const mouth = l.mouth === 0 ? '<path d="M28 40.500Q32 43 36 40.500" fill="none"/>' : l.mouth === 1 ? '<path d="M28 41H36" fill="none"/>' : '<path d="M27.500 39.500Q32 45 36.500 39.500Z" fill="#fff"/>';
  const eye = (x, s) => `<ellipse cx="${x}" cy="29" rx="3.300" ry="3.100" fill="#fff"/><circle cx="${x}" cy="29.200" r="2" fill="#20140f"/><path d="M${x - 4 * s} ${by + tilt * 0.2}L${x + 4 * s} ${by + tilt}" stroke="${mix(hc, '#1a120e', 0.4)}" stroke-width="${eb}" stroke-linecap="round" transform="translate(0 ${-tilt * 0.4})"/>`;
  const svg = () => o.hide ? `<circle cx="32" cy="32" r="32" fill="#c9cbc8"/><g fill="#8f928f"><path d="M10 64Q12 48 32 48Q52 48 54 64Z"/><ellipse cx="32" cy="28" rx="15" ry="18"/></g><text x="32" y="38" text-anchor="middle" font-family="Dela Gothic One" font-size="24" fill="#fff">?</text>`
    : `<circle cx="32" cy="32" r="32" fill="${bg}"/>${back}<path d="M${26 - w} 64Q${27 - w} 50 26 48.500H38Q${37 + w} 50 ${38 + w} 64Z" fill="${kit}"/><path d="M26 40H38V49Q32 54 26 49Z" fill="${dk}"/><circle cx="${32 - w}" cy="30" r="3" fill="${sk}"/><circle cx="${32 + w}" cy="30" r="3" fill="${sk}"/><path d="M${32 - w} 25Q${32 - w} 11 32 11Q${32 + w} 11 ${32 + w} 25Q${32 + w} 47 32 47Q${32 - w} 47 ${32 - w} 25Z" fill="${sk}"/>${beard}${eye(26, 1)}${eye(38, -1)}<path d="M31 33Q32 35 33.500 34" stroke="${dk}" stroke-width="1.500" fill="none" stroke-linecap="round"/><g stroke="#7a2c20" stroke-width="1.800" stroke-linecap="round">${mouth}</g>${top}${gear}`;
  // 小物
  const ac = ACC[l.acc || 0], gear = l.ac === 1 ? `<path d="M${31 - w} 21Q32 15.500 ${33 + w} 21L${33 + w} 25Q32 19.500 ${31 - w} 25Z" fill="${ac}"/>` : l.ac === 2 ? `<g stroke="${ac}" stroke-width="2" fill="rgba(150,205,235,.3)"><circle cx="26" cy="29" r="5"/><circle cx="38" cy="29" r="5"/><path d="M31 28.500H33M21 28L${32 - w} 26.500M43 28L${32 + w} 26.500"/></g>` : l.ac === 5 ? `<path d="M${32 - w} 30L29 33L32 30.500L35 33L${32 + w} 30" stroke="${ac}" stroke-width="2.200" fill="none"/>` : '';
  const id = 'fc' + ++fid; return h('span', { class: 'fce' + (p.star ? ' nst' : ''), style: { width: size + 'px', height: size + 'px' }, html: `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><defs><clipPath id="${id}"><circle cx="32" cy="32" r="32"/></clipPath></defs><g clip-path="url(#${id})">${svg()}</g></svg>` });
}
let fid = 0;
// 注目の選手。いちばん総合の高い、キーパー以外の1人
export const aceOf = (l) => l.filter((p) => p.pos !== 'GK').reduce((a, p) => (overall(p) > overall(a) ? p : a));
export const aceRow = (l, label, kit) => { const p = aceOf(l); return h('div', { class: 'acerow' }, face(p, 42, { kit }), h('span', null, h('small', null, label), h('b', null, p.name), h('span', { class: 'rolel' }, tag(p), h('i', null, PLAY[p.ps].name))), h('strong', null, overall(p))); };
export const traits = (p, note) => (p.tr?.length ? h('div', { class: note ? 'trs note' : 'trs' }, note && sigOf(p) ? h('span', { class: 'hsig' }, h('b', null, sigOf(p).name), sigOf(p).note + '（この選手だけ）') : '', p.tr.map((t) => h('span', null, h('b', null, TRAITS[t].name), note ? TRAITS[t].note : ''))) : '');
// 能力の一覧。まとめごとに1行。pick を渡すと押して選べる（自分のクラブの選手は、伸びの上限も線で見せる）
const grade = (v) => (v >= 100 ? 6 : v >= 90 ? 5 : v >= 80 ? 4 : v >= 70 ? 3 : v >= 55 ? 2 : 1);
export const statGrid = (p, sel, pick) => h('div', { class: 'stg' }, famsOf(p).filter((f) => p.pos !== 'GK' || f !== 'spd').map((f) => h('div', { class: 'stf' }, h('small', null, FAM_NAME[f]), h('div', { class: 'stc' }, FAM[f].map((k) => { const v = shown(sub(p, k)), c = pick && shown(capOf(p, k)), in1 = [h('span', null, SUB[k][0]), h('b', { class: 'g' + grade(v) }, v), pick ? h('i', null, h('u', { class: 'mx', style: { width: c / 1.1 + '%' } }), h('u', { style: { width: v / 1.1 + '%' } })) : '']; return pick ? h('button', { type: 'button', class: 'st1' + (k === sel ? ' on' : ''), 'aria-label': `${SUB[k][0]} ${v} 上限${c}`, onclick: () => pick(k) }, in1) : h('div', { class: 'st1' }, in1); })))));
const pov = (v) => h('b', { class: v > 99 ? 'pov o3' : 'pov' }, v);
export const ov2 = (p) => h('span', { class: overall(p) > 99 ? 'ov2 o100' : 'ov2' }, overall(p));
export const skillLine = (p) => { const k = bestKind(p); return k ? h('p', { class: 'mind' }, h('b', null, `得意技　${SKILL[k].name}`), `${SKILL[k].how}${k === 'drag' ? '' : '倒して'}「かわす」を押すと出る。この選手は、ほかの技より決まりやすい`) : ''; };
export const statBars = (p) => statGrid(p);
const meter = (v, cls = '') => h('i', { class: 'mtr ' + cls }, h('u', { style: { width: Math.max(0, Math.min(100, v)) + '%' } }));
export const xpBar = (p) => (overall(p) >= ceil(p) ? '' : meter((p.xp / C.needXp(p)) * 100, 'xp'));

// これまでの総合の線グラフ
function graph(p) {
  const l = [[p.got ?? 0, p.o0], ...p.log.map(([s, v]) => [s + 1, v])]; if (overall(p) !== l.at(-1)[1] || l.length < 2) l.push([0, overall(p)]); const v = l.map((x) => x[1]), lo = Math.min(...v) - 2, hi = Math.max(...v, lo + 8) + 1, W0 = 300, H = 74;
  const pt = v.map((y, i) => [12 + (i / (v.length - 1)) * (W0 - 24), H - 8 - ((y - lo) / (hi - lo)) * (H - 26)]), d = pt.map((q, i) => (i ? 'L' : 'M') + q.map((x) => x.toFixed(1)).join(' ')).join('');
  return h('div', { class: 'grf', html: `<svg viewBox="0 0 ${W0} ${H}" role="img" aria-label="総合の移り変わり"><path d="${d}L${pt.at(-1)[0]} ${H}L12 ${H}Z" fill="#fde0d6"/><path d="${d}" fill="none" stroke="#ef4123" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${pt.map((q) => `<circle cx="${q[0]}" cy="${q[1]}" r="3.500" fill="#ef4123"/>`).join('')}<text x="12" y="${pt[0][1] - 8}" font-size="13">${v[0]}</text><text x="${W0 - 12}" y="${pt.at(-1)[1] - 8}" font-size="17" text-anchor="end">${v.at(-1)}</text></svg>` });
}

// ---- 選手ページ ----
// 押した能力の説明と特訓
const trainBox = (app, c, p, k, draw) => { const v = shown(p.st[k]), cap = shown(capOf(p, k)), lim = shown(capNow(p, k)), n = stepOf(p, k), cost = C.trainCost(p, k), full = overall(p) >= ceil(p); return h('div', { class: 'trn' }, h('div', null, h('b', null, SUB[k][0]), h('small', null, SUB[k][1]), h('small', { class: 'mu' }, n > 0 ? `${v}。${lim < cap ? `いまの年齢では${lim}、` : ''}${peakAt(p) > p.age ? `${peakAt(p)}歳ごろに` : ''}${cap}まで伸びる${full ? '。伸びしろを使い切ったので費用2倍' : ''}` : v < cap && p.age < peakAt(p) ? `${v}。今年の特訓はここまで。${peakAt(p)}歳ごろに${cap}まで伸びる` : `${v}で上限。「限界突破」か覚醒で、上限が110まで上がっていく`)), n > 0 ? btn('btn sm', [h('small', null, `特訓で+${n}`), `${n0(cost)}万`], () => { c.money -= cost; C.train(p, k); app.save(); audio.play('up'); draw(); }, { disabled: c.money < cost }) : h('b', { class: 'sm' }, v < cap && p.age < peakAt(p) ? 'また来年' : '上限')); };
const learnBox = (p) => { const l = learning(p); return l.length ? h('div', { class: 'learnbox' }, h('small', { class: 'mu' }, '覚えかけの位置'), l) : ''; };
const frame = (app, p, act) => { const t = C.myTeam(app.data.club), w = wide(); app.stage({ ...t, id: 'me' }, w ? { dist: 5.6, y: 1.2, h: 0.95, a: 0.16, fov: 40, ox: 1.35 } : { dist: 7.3, y: 1.2, h: -0.62, a: 0.16, fov: 40, ox: 0 }, { player: p, act, venue: act === 'pose' ? 'sunset' : 'night' }); };
export function playerScreen(app, a) {
  const c = app.data.club, p = c.squad.find((q) => q.id === a.id); if (!p) return h('div', { class: 'scr' });
  frame(app, p, 'pose'); const s = starById(p.star), sheet = h('div', { class: 'sheet scroll' }), money = h('span', { class: 'pill yen' }); let sel = keysOf(p).reduce((a, k) => (roomOf(p, k) > roomOf(p, a) ? k : a)); const draw = () => {
    money.textContent = yen(c.money); const o = overall(p), full = o >= ceil(p), first = c.order.includes(p.id), nums = C.freeNums(c, p);
    put(clear(sheet), h('div', { class: 'ptop' }, pov(o), h('div', null, h('p', null, tag(p), `${p.age}歳`, p.c ? `　${p.c}` : p.home ? '　下部組織の出身' : ''), h('p', { class: 'mu sm' }, `${first ? '先発' : '控え'}　${stage(p)[0]}　伸びしろ${C.room(p)}　${COND[p.cond].name === 'ふつう' ? '調子はふつう' : COND[p.cond].name}`))),
      p.pick ? h('div', { class: 'bid' }, h('b', null, '新しい特技を覚えられる'), h('p', null, '道を1つ選ぶ。選んだ道が長所になっていく。特技は3つまで'), p.pick.map((t) => h('button', { class: 'pkt', type: 'button', onclick: () => { C.learn(c, p, t); app.save(); audio.play('zone'); toast(`「${TRAITS[t].name}」を覚えた`); draw(); } }, h('b', null, TRAITS[t].name, h('i', { class: 'hrd' }, roadNote(p, t, p.pick)[0])), h('span', null, TRAITS[t].note), h('span', { class: 'mu' }, roadNote(p, t, p.pick)[1])))) : '',
      statGrid(p, sel, (k) => { sel = k; audio.play('tap'); draw(); }), trainBox(app, c, p, sel, draw), about(p, true), mindLine(p), skillLine(p), learnBox(p), s ? h('p', { class: 'tale' }, s.t) : '',
      h('h3', null, '特技'), p.tr.length ? traits(p, true) : mu('まだない。試合に出て成長を重ねると覚える'),
      h('h3', null, '成長'), graph(p), h('p', { class: 'sm', style: 'font-weight:700' }, h('b', null, GROW[p.gt].name), `　${GROW[p.gt].note}`, p.woke ? `　${p.woke}年目に覚醒` : ''), h('p', { class: 'sm' }, h('b', null, stage(p)[0]), `　${stage(p)[1]}。${p.age < peakAt(p) ? `頂点は${peakAt(p)}歳ごろ` : ''}`), full ? mu(rising(p) ? '今年の成長はここまで。年が明けると、また伸びる' : '力は出来上がった。限界突破でさらに伸びる') : h('div', { class: 'xpr' }, h('span', { class: 'mu sm' }, '次の成長まで'), xpBar(p)), p.pos !== 'GK' && !full && habit(p) ? h('p', { class: 'sm hhb' }, '試合でいちばん多いのは', h('b', { class: 'hgd' }, ROAD[habit(p)].slice(0, -2) + 'プレー'), `。${UP[habit(p)]}が伸びやすい`) : '',
      p.pos === 'GK' ? '' : [h('label', { class: 'f' }, 'この選手の練習'), h('div', { class: 'seg' }, [['', '全体と同じ'], ['atk', '攻撃'], ['def', '守備'], ['run', '走力']].map(([k, l]) => btn((p.foc || '') === k ? 'on' : '', l, () => { if (k) p.foc = k; else delete p.foc; app.save(); draw(); })))],
      h('h3', null, '特別特訓'), C.inProj(c, p.id) ? h('p', { class: 'warn' }, `「${C.PROJ[C.inProj(c, p.id).k].name}」に取り組み中。あと${C.inProj(c, p.id).left}試合`) : h('div', { class: 'pjs' }, Object.entries(C.PROJ).filter(([, J]) => J.ok(p) && (!J.list || J.list(p).length)).map(([k, J]) => h('button', { type: 'button', onclick: () => { audio.play('tap'); projDialog(app, c, p, k, draw); } }, h('b', null, J.name), h('small', null, J.note), h('em', null, `${n0(C.projCost(p, k))}万`)))),
      bondsOf(c, p), h('h3', null, '契約と記録'), h('ul', { class: 'lst' }, h('li', null, h('span', null, `契約　${p.con <= 1 ? '今年まで' : `あと${p.con}年`}　年俸${yen(C.wage(p))}`), p.con >= 3 ? h('b', { class: 'mu' }, '最長') : btn('btn sm sub', `延長　${n0(C.renewCost(p))}万`, () => { if (C.extend(c, p)) { app.save(); audio.play('ok'); draw(); } }, { disabled: c.money < C.renewCost(p) })), h('li', null, h('span', null, '今年'), h('b', null, `${p.s.ap}試合　${p.s.g}点　${p.s.a}助`)), h('li', null, h('span', null, '通算'), h('b', null, `${p.tot.ap}試合　${p.tot.g}点　${p.tot.a}助`))),
      h('h3', null, '背番号'), numPick(nums, p.num, (n) => { if (C.setNum(c, p, n)) { app.save(); frame(app, p, 'pose'); draw(); } }),
      p.sale || C.canList(c, p) ? [h('h3', null, '放出'), mu(p.sale ? (C.offersFor(c, p).length ? `${C.offersFor(c, p).length}件のオファーが届いている` : C.windowOpen(c) ? 'この節のオファーは、もうない。次の節にまた届く' : '次の移籍期間にオファーが届く') : 'リストに載せると、移籍期間中にほかのクラブからオファーが届く'), h('div', { class: p.sale ? 'two' : 'row', style: 'margin:8px 0' }, btn('btn sm sub', p.sale ? 'リストから外す' : '放出リストに載せる', () => { C.setSale(c, p, !p.sale); app.save(); audio.play('ok'); const n = C.offersFor(c, p).length; if (n) toast(`${n}件のオファーが届いた`); draw(); }), p.sale ? btn('btn sm', 'オファーを見る', () => app.go('club', { tab: 'market', view: 'sale' })) : '')] : '',
      C.canRelease(c, p) ? btn('btn ghost', `すぐに手放す（+${yen(C.sellPrice(p))}）`, () => dialog({ title: `${p.name}を手放しますか？`, body: (s ? '一度手放した名手は、もう口説けません。' : '取り消せません。') + '放出リストに載せてオファーを待つと、もっと高く売れます。', actions: [{ label: 'やめる', cls: 'sub' }, { label: '手放す', fn: () => { if (C.release(c, p.id)) { c.money += C.sellPrice(p); app.save(); audio.play('coin'); app.go('club', a.back); } } }] })) : '');
  }; draw();
  return h('div', { class: 'scr ply' }, h('div', { class: 'head' }, btn('rnd', icon('back'), () => app.go('club', a.back), { snd: 'back', aria: '戻る' }), h('span', { style: 'flex:1' }), money), h('div', { class: 'pnm' }, nickOf(p) ? h('span', null, nickOf(p)) : '', h('h2', null, p.name)), sheet);
}
const numPick = (nums, cur, fn) => h('div', { class: 'nmp' }, [...new Set([cur, ...nums])].map((n) => btn(n === cur ? 'on' : '', n, () => fn(n))));

// ---- 入団発表と覚醒 ----
// a: { id, kind: 'join' | 'wake', wake, back }
export function revealScreen(app, a) {
  const c = app.data.club, p = c.squad.find((q) => q.id === a.id), next = () => (a.next ? a.next() : app.go('club', a.back)); if (!p) { setTimeout(next, 0); return h('div', { class: 'scr' }); }
  const w = a.kind === 'wake' ? a.wake : null, s = starById(p.star), big = !!s || !!w, col = mainColor(c.kit); frame(app, p, big ? 'cele' : 'pose');
  const ov = pov(w ? w.from : overall(p)), nums = h('div'), dn = () => put(clear(nums), numPick(C.freeNums(c, p), p.num, (n) => { if (C.setNum(c, p, n)) { app.save(); frame(app, p, big ? 'cele' : 'pose'); dn(); } })); if (!w) dn();
  if (!a.done) { a.done = 1; setTimeout(() => { audio.play(big ? 'win' : 'up'); if (big) audio.play('roar'); }, 250); }
  if (w) { let v = w.from; const t = setInterval(() => { if (v >= w.to || !ov.isConnected) { clearInterval(t); return; } ov.textContent = ++v; audio.play('tap'); }, 130); setTimeout(() => { if (v === w.from && !ov.isConnected) clearInterval(t); }, 900); }
  return h('div', { class: 'scr ply rvl' + (big ? ' grand' : ''), style: { '--c': col, '--cf': luma(col) > 0.55 ? '#17181c' : '#ffffff' } }, big ? h('div', { class: 'cft', 'aria-hidden': 'true' }, Array.from({ length: 26 }, (_, i) => h('i', { style: { left: (i * 37) % 100 + '%', background: ['#ffd23e', '#ef4123', '#ffffff', col][i % 4], animationDelay: (i % 9) * 0.17 + 's', animationDuration: 2.2 + (i % 5) * 0.35 + 's' } }))) : '',
    h('div', { class: 'stp' }, w ? '覚醒' : '入団発表'), h('div', { class: 'pnm' }, nickOf(p) ? h('span', null, nickOf(p)) : '', h('h2', null, p.name)),
    h('div', { class: 'sheet' }, h('div', { class: 'ptop' }, ov, h('div', null, h('p', null, tag(p), `${p.age}歳`, p.c ? `　${p.c}` : ''), h('p', { class: 'mu sm' }, w ? '伸びしろも大きく広がった' : `伸びしろ${C.room(p)}　${GROW[p.gt].name}`))),
      s && !w ? h('p', { class: 'tale' }, s.t) : '', w ? [h('div', { class: 'gain' }, Object.entries(w.got).map(([k, v]) => h('span', null, SUB[k][0], h('b', null, `+${v}`)))), w.tr ? h('div', { class: 'trs note' }, h('span', null, h('b', null, TRAITS[w.tr].name), `を覚えた。${TRAITS[w.tr].note}`)) : ''] : [about(p), traits(p, true), h('label', { class: 'f' }, '背番号を渡す'), nums],
      h('div', { class: 'row', style: 'margin-top:12px' }, btn('btn', w ? 'つぎへ' : 'クラブに迎える', () => { app.save(); next(); }, { snd: 'ok' }))));
}
export const welcome = (app, p, back) => { app.save(); app.go('reveal', { id: p.id, kind: 'join', back }); };

// ---- 海外 ----
const place = (c, s) => { const w = W.whereIs(c, s.id), q = W.stateOf(c, s.id); return w === 'me' ? '在籍中' : w === 'gone' ? '引退' : w ? `${teamById(w).short}に在籍` : q.had ? (s.g === 'jp' ? '次の町へ旅立った' : '海外へ旅立った') : c.wd.aim === s.id ? '本命' : s.ov > W.reach(c) ? 'まだ格が違う' : ''; };
export function starDialog(app, id, back) {
  const c = app.data.club, s = starById(id), p = W.starPlayer(s), w = W.whereIs(c, id), h0 = W.stateOf(c, id).h, own = c.squad.find((q) => q.star === id);
  const acts = [{ label: '閉じる', cls: 'sub' }]; if (own) acts.unshift({ label: '選手ページへ', fn: () => app.go('player', { id: own.id, back }) }); else if (W.canAim(c, s) && c.wd.aim !== id) acts.unshift({ label: '本命にする', snd: 'ok', fn: () => { W.setAim(c, id); app.save(); toast(`${s.name}を口説きはじめた`); app.go('club', { tab: 'market', view: 'world' }); } });
  dialog({ title: s.name, cls: 'tall', body: [h('div', { class: 'sdg' }, face(p, 92), h('div', null, h('b', { class: 'nick' }, s.nick), h('p', null, tag(s), `${s.c}　${s.age}歳`), h('p', null, pov(s.ov), h('small', { class: 'mu' }, `　伸びしろ${C.room(p)}`)))), own ? '' : compare(c, p), about(p), mindLine(p), skillLine(p), traits(p, true), h('p', { class: 'tale' }, s.t), h('ul', { class: 'lst', style: 'margin-top:10px' }, h('li', null, h('span', null, '望み'), h('b', { class: W.wishOk(c, s) ? 'yes' : '' }, `${W.wishText(s)}${W.wishOk(c, s) ? '（かなっている）' : ''}`)), h('li', null, h('span', null, '迎える費用'), h('b', null, yen(W.starFee(s)))), farHome(c, id) ? h('li', null, h('span', null, 'いまのクラブ'), h('b', null, `${teamById(farHome(c, id)).short}（${C.DIV_NAME[teamById(farHome(c, id)).div]}）`)) : '', w || W.stateOf(c, id).had || h0 ? h('li', null, h('span', null, 'いま'), h('b', null, w || (!h0 && W.stateOf(c, id).had) ? place(c, s) : `気持ち ${h0}/100`)) : ''), !w && !W.stateOf(c, id).had && s.ov > W.reach(c) ? mu(`話を聞いてもらうには、先発の戦力があと${s.ov - W.reach(c)}必要`) : ''], actions: acts });
}
export function worldView({ app, c, body, redraw }) {
  const d = c.wd, s = starById(d.aim), back = { tab: 'market', view: 'world' };
  if (d.rep && !d.rep.open) put(body, h('button', { class: 'rpt', type: 'button', onclick: () => { audio.play('ok'); app.go('report'); } }, h('b', null, `${AREAS[d.rep.g].name}から帰国`), h('span', null, 'スカウトが3人の報告書を持ち帰った'), h('em', null, '報告を開く')));
  // 本命
  put(body, h('h3', { class: 'h3w' }, '本命'));
  if (s) {
    const q = W.stateOf(c, s.id), ok = W.wishOk(c, s), rd = W.ready(c), fee = W.starFee(s), v = W.dineCost(s);
    put(body, h('div', { class: 'aim' }, h('button', { type: 'button', class: 'aimh', onclick: () => { audio.play('tap'); starDialog(app, s.id, back); } }, face(W.starPlayer(s), 64), h('span', null, h('small', null, s.nick), h('b', null, s.name), h('small', { class: 'mu' }, `${s.c}　総合${s.ov}`), h('small', { class: 'rolel' }, tag(s), PLAY[s.ps].name), h('small', null, gainBadge(c, W.starPlayer(s))))), h('div', { class: 'hrt' }, meter(q.h, 'hot'), h('b', null, q.h)), h('p', { class: 'sm' + (ok ? ' yes' : '') }, rd ? '心は決まった。あとは迎えるだけ' : ok ? `望みがかなっている。勝つたびに早く近づく` : `望み「${W.wishText(s)}」。${W.capOf(c, s) > 80 ? '「口説きの達人」がいるので、かなわなくても心は動く' : 'かなうまでは80で止まる'}`),
      rd ? btn('btn', `${yen(fee)}で迎える`, () => { if (c.squad.length >= C.SQUAD_MAX) return toast('登録がいっぱい。だれかを手放そう'); if (c.money < fee) { audio.play('no'); return toast(`あと${yen(fee - c.money)}足りない`); } const p = W.signStar(c); if (p) welcome(app, p, back); }) : btn('btn sm sub', d.dined ? '次の試合のあと、また招ける' : `食事に招く　${n0(v)}万`, () => { const o = W.dine(c); if (o) { app.save(); audio.play('up'); toast(`気持ちが${o.from}から${o.to}になった`); redraw(); } }, { disabled: d.dined || c.money < v || q.h >= W.capOf(c, s) })));
  } else put(body, mu('下の「世界の名手」から1人選ぶと、勝つたびに心が近づき、100になると入団してくれる'));
  // 派遣
  put(body, h('h3', { class: 'h3w' }, 'スカウトの派遣'), d.trip ? h('p', { class: 'warn' }, `${AREAS[d.trip.g].name}で${d.trip.ask ? ROLES[d.trip.ask].name : '選手'}を探している。あと${d.trip.left}節で帰国`) : [h('p', { class: 'mu sm' }, '探してほしい位置'), h('div', { class: 'chips lt rf askp' }, [['', 'おまかせ'], ...Object.keys(ROLES).map((k) => [k, ROLES[k].name])].map(([k, t]) => btn(F.ask === k ? 'on' : '', t, (e) => { F.ask = k; for (const q of e.currentTarget.parentNode.children) q.classList.toggle('on', q === e.currentTarget); }))), h('div', { class: 'ars' }, Object.entries(AREAS).map(([g, x]) => { const n = STARS.filter((q) => q.g === g), f = n.filter((q) => W.stateOf(c, q.id).f).length; return h('button', { type: 'button', disabled: c.money < W.tripCost(c, g), onclick: () => { if (W.sendTrip(c, g, F.ask)) { app.save(); audio.play('ok'); toast(`${x.name}へスカウトを送った`); redraw(); } } }, h('b', null, x.name), h('span', null, x.note), h('small', null, `名手 ${f}/${n.length}人　${n0(W.tripCost(c, g))}万円`)); })), mu(`${W.tripLen(c)}節後に3人の報告が届く`)],
    d.rep?.open ? [h('h3', { class: 'h3w' }, `${AREAS[d.rep.g].name}の報告`), d.rep.list.map((x, i) => foundRow(app, c, x, i, back))] : '');
  // 図鑑。200人いるので、地域と位置と状態でしぼれる
  const st = (x) => W.stateOf(c, x.id), ST = { f: (x) => st(x).f, had: (x) => st(x).had, no: (x) => !st(x).f, can: (x) => W.canAim(c, x) }, hit = (x) => (!F.s || ST[F.s](x)) && (!F.g || x.g === F.g) && (!F.r || (st(x).f && x.ro === F.r)), set = (k) => (v) => { F[k] = v; F.n = 36; audio.play('tap'); draw(); }, box = h('div');
  const chip = (k, o) => h('div', { class: 'chips lt rf' }, o.map(([v, t]) => btn((F[k] || '') === v ? 'on' : '', t, () => set(k)(v))));
  const draw = () => { const q = STARS.filter(hit).sort((a, b) => !!st(b).f - !!st(a).f || a.ov - b.ov); put(clear(box), chip('s', [['', '全員'], ['can', '口説ける'], ['f', '会った'], ['had', '迎えた'], ['no', 'まだ']]), chip('g', [['', '全地域'], ...Object.entries(AREAS).map(([g, x]) => [g, x.name]), ['le', '伝説']]), chip('r', [['', '全位置'], ...Object.keys(ROLES).map((k) => [k, ROLES[k].name])]), h('p', { class: 'mu sm', style: 'margin:4px 0 8px' }, `${q.length}人${F.r ? '（会った名手だけ）' : ''}`), h('div', { class: 'alb' }, q.slice(0, F.n).map((x) => { const v = st(x); return v.f ? h('button', { type: 'button', class: v.had ? 'had' : '', onclick: () => { audio.play('tap'); starDialog(app, x.id, back); } }, face(W.starPlayer(x), 56, v.had ? { kit: c.kit.c1 } : {}), h('b', null, x.ov), h('span', null, x.nick), tag(x), h('small', null, place(c, x))) : h('div', null, face({ look: x.look, pos: x.pos }, 56, { hide: 1 }), h('span', null, '？？？'), h('small', null, AREAS[x.g]?.name || '天空リーグ')); })), q.length > F.n ? btn('btn sm sub more', `あと${q.length - F.n}人を見る`, () => { F.n += 60; draw(); }) : ''); };
  put(body, h('h3', { class: 'h3w' }, '世界の名手', h('small', { class: 'mu' }, `会った${W.found(c)}　迎えた${W.album(c)}　全${STARS.length}人`)), box); draw();
  put(body, h('h3', { class: 'h3w' }, '異能', h('small', { class: 'mu' }, `迎えた${W.arcs(c)}　全${ARCS.length}種類`)), mu('一芸を持つ選手。国内のスカウト、海外の報告、下部組織、ほかのクラブにいる'), h('div', { class: 'arcb' }, ARCS.map((a) => { const on = W.hadArc(c, a.id); return h('div', { class: on ? 'had' : '' }, h('b', null, on ? a.nicks[0] : '？？？'), h('small', null, a.ro.map((k) => ROLES[k].name).join('・')), on ? h('span', null, a.t) : ''); })));
}
const F = { s: '', g: '', r: '', n: 36, ask: '' };
function foundRow(app, c, x, i, back) {
  if (x.done) return h('div', { class: 'pl f5 mu' }, h('span'), h('span'), `${x.done}は入団した`);
  const p = x.star ? W.starPlayer(starById(x.star)) : detail(x.p); return h('button', { class: 'pl f5', type: 'button', onclick: () => { audio.play('tap'); x.star ? starDialog(app, x.star, back) : foundDialog(app, c, i, back); } }, ov2(p), face(p, 40), h('span', null, h('b', null, p.name), roleLine(p), h('small', null, `${p.c}　${p.age}歳`)), h('span', { class: 'rt' }, h('b', { class: 'pr' }, x.star ? '名手' : yen(W.foundFee(c, p))), gainBadge(c, p)));
}
function foundDialog(app, c, i, back) {
  const p = detail(c.wd.rep.list[i].p), v = W.foundFee(c, p); dialog({ title: p.name, body: [h('div', { class: 'sdg' }, face(p, 84), h('div', null, h('p', null, tag(p), `${p.c}　${p.age}歳`), h('p', null, pov(overall(p)), h('small', { class: 'mu' }, `　伸びしろ${C.room(p)}　${GROW[p.gt].name}`)))), compare(c, p), about(p), mindLine(p), skillLine(p), traits(p, true), statBars(p)], actions: [{ label: `${yen(v)}で迎える`, snd: 'ok', fn: () => { if (c.squad.length >= C.SQUAD_MAX) return toast('登録がいっぱい'); if (c.money < v) { audio.play('no'); return toast(`あと${yen(v - c.money)}足りない`); } const q = W.signFound(c, i); if (q) welcome(app, q, back); } }, { label: 'やめる', cls: 'sub' }] });
}
// スカウトの報告: 伏せた3枚を自分でめくる
export function reportScreen(app) {
  const c = app.data.club, R = c.wd.rep, back = { tab: 'market', view: 'world' }; if (!R) { setTimeout(() => app.go('club', back), 0); return h('div', { class: 'scr flat' }); }
  let left = R.list.length; const foot = h('div', { class: 'foot' }), hint = h('p', { class: 'rph' }, 'カードを押してめくる');
  const end = () => { R.open = 1; app.save(); hint.textContent = R.list.some((x) => x.star) ? '世界の名手を見つけた。本命に選べる' : '気に入った選手は、いつでも迎えられる'; put(clear(foot), btn('btn', '移籍の画面へ', () => app.go('club', back), { snd: 'ok' })); };
  const card = (x, i) => { const p = x.star ? W.starPlayer(starById(x.star)) : x.p; if (!p) return ''; detail(p); const e = h('button', { type: 'button', class: 'rpc' + (x.star ? ' star' : ''), 'aria-label': `報告${i + 1}`, onclick: () => { if (!e.classList.contains('on')) { e.classList.add('on'); audio.play(x.star ? 'win' : 'up'); if (x.star) audio.play('roar'); if (--left === 0) setTimeout(end, 500); } else if (left === 0) x.star ? starDialog(app, x.star, back) : foundDialog(app, c, i, back); } },
    h('span', { class: 'bk' }, h('b', null, i + 1), h('small', null, AREAS[R.g].name)), h('span', { class: 'fr' }, face(p, 74), h('span', null, h('em', null, nickOf(p) || `${p.c}の新星`), h('b', null, p.name), h('small', { class: 'rolel' }, tag(p), PLAY[p.ps].name), h('small', null, `${p.age}歳`, h('span', { class: 'rptr' }, `　${trText(p)}`))), h('strong', null, overall(p), gainBadge(c, p)))); return e; };
  if (R.open) end(); return h('div', { class: 'scr flat rps', style: { '--bg': '#1c2a5e', '--fg': '#ffffff' } }, h('div', { class: 'head' }, h('h1', { class: 'lg' }, `${AREAS[R.g].name}からの報告`)), hint, h('div', { class: 'rpl' }, R.list.map(card)), foot);
}
