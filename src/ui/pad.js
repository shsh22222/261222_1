// 親指側のボタン。並べ方と、触れた所からどのボタンかを決める規則。試合と「ボタンの調整」の両方で使う
import { h, buzz, clear } from './dom.js';
import { audio } from '../audio/audio.js';

export const LBL = { atk: { pass: 'パス', shoot: 'シュート', through: 'スルー', feint: 'かわす' }, def: { pass: 'プレス', shoot: 'タックル', through: '切替', feint: '' }, wing: { pass: 'パス', shoot: 'シュート', through: 'クロス', feint: 'かわす' }, air: { pass: '落とす', shoot: '合わせる', through: '', feint: '' }, throw: { pass: '投げる', shoot: '', through: '', feint: '' }, corner: { pass: '短く', shoot: '蹴る', through: '', feint: '' }, kick: { pass: 'パス', shoot: '大きく', through: '', feint: '' }, gk: { pass: 'パス', shoot: '大きく', through: '', feint: '' } };
export const LAYS = [['std', '標準'], ['arc', '弧'], ['dia', 'ひし形']];
export const HIGH = [[0, '低め'], [1, 'ふつう'], [2, '高め']];
const B = (k) => h('button', { class: 'pb pb-' + k, type: 'button' }, h('span', null, ''));
export function makePad(set) {
  const b = { pass: B('pass'), shoot: B('shoot'), through: B('through'), feint: B('feint'), zone: h('button', { class: 'zb', type: 'button', 'aria-label': '必殺シュート 一蹴' }, h('i'), h('b', null, '一蹴')) };
  return { b, el: h('div', { class: `pad l-${LAYS.some(([k]) => k === set.lay) ? set.lay : 'std'} h${set.high ?? 1}` }, b.feint, b.through, b.pass, b.shoot, b.zone) };
}
export function setMode(el, b, x) { for (const k of ['pass', 'shoot', 'through', 'feint']) { const t = LBL[x][k]; b[k].firstChild.textContent = t; b[k].classList.toggle('none', !t); b[k].setAttribute('aria-label', t); } el.dataset.m = x; }
// 触れた所にいちばん近いボタン。ボタンの縁からの距離で比べるので、すき間や外側に触れても反応する。
// 使えない「一蹴」は、真上に触れたときだけ選ぶ（近くのボタンの邪魔をしない）。スティック側へはみ出す所では、外側の受けを小さくする
export function nearBtn(b, x, y, wide = true) {
  let best = null, e = wide ? 36 : 10;
  for (const k in b) { const q = b[k]; if (q.classList.contains('none')) continue; const r = q.getBoundingClientRect(), d = Math.hypot(x - r.x - r.width / 2, y - r.y - r.height / 2) - r.width / 2; if (d < e && !(k === 'zone' && d > 0 && !q.classList.contains('go'))) { e = d; best = k; } }
  return best;
}

// ---- ボタンの調整: 本番と同じ所に出し、その場で押して確かめる ----
export function padScreen(app, head, seg) {
  const s = app.data.set, box = h('div', { class: 'padtry' }), note = h('p', { class: 'padnote' }), ops = h('div', { class: 'card' }); let m = 'atk', P = null, T = null;
  const say = (t) => { note.textContent = t; };
  const draw = () => {
    P = makePad(s); setMode(P.el, P.b, m); P.b.zone.classList.add('full', 'go'); P.b.zone.style.setProperty('--g', 1); T = null; say('好きな所を押して、届きやすさを確かめよう');
    clear(box).append(h('div', { class: 'hud' + (s.left ? ' left' : ''), style: { '--k': s.size } }, P.el));
  };
  const names = () => Object.keys(P.b).filter((k) => !P.b[k].classList.contains('none')), label = (k) => (k === 'zone' ? '一蹴' : LBL[m][k]);
  const next = () => { const L = names().filter((k) => k !== T.k); T.k = L[Math.floor(Math.random() * L.length)]; T.at = performance.now(); for (const k in P.b) P.b[k].classList.toggle('aim', k === T.k); say(`「${label(T.k)}」を押す　あと${10 - T.n}回`); };
  const end = () => { for (const k in P.b) P.b[k].classList.remove('aim'); const t = (T.ms / 10 / 1000).toFixed(2); say(`10回中${T.ok}回 正しく押せた　平均 ${t}秒`); T = null; audio.play('up'); };
  box.addEventListener('pointerdown', (e) => {
    e.preventDefault(); audio.unlock(); const W = innerWidth, x = s.left ? W - e.clientX : e.clientX, k = nearBtn(P.b, e.clientX, e.clientY, x > W * 0.5);
    if (!k) { if (!T) say('ここはスティックの場所'); return; } const q = P.b[k]; q.classList.add('hit'); setTimeout(() => q.classList.remove('hit'), 130); buzz(8); audio.play('tap');
    if (!T) { say(`「${label(k)}」`); return; } if (k === T.k) T.ok++; T.ms += performance.now() - T.at; T.n++; T.n >= 10 ? end() : next();
  });
  for (const t of ['touchstart', 'contextmenu']) box.addEventListener(t, (e) => e.cancelable && e.preventDefault(), { passive: false });
  const sg = (l, o, k) => h('div', { class: 'padrow' }, h('b', null, l), seg(o, s[k] ?? (k === 'lay' ? 'std' : 1), (v) => { s[k] = v; app.save(); draw(); }));
  const go = h('button', { class: 'btn sm', type: 'button', onclick: () => { T = { n: 0, ok: 0, ms: 0, k: null }; next(); } }, 'ためす');
  ops.append(sg('並べ方', LAYS, 'lay'), sg('大きさ', [[0.88, '小'], [1, '中'], [1.14, '大']], 'size'), sg('高さ', HIGH, 'high'), h('div', { class: 'padrow' }, seg([['atk', '攻め'], ['def', '守り']], m, (v) => { m = v; draw(); }), go));
  draw();
  return h('div', { class: 'scr flat padscr' + (s.left ? ' lft' : ''), style: { '--bg': '#3f9140' } }, box, head(app, 'ボタンの調整', 'settings'), ops, note);
}
