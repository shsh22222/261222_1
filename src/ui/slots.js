// クラブデータの画面: 3つの枠の切り替え、新しく始める、コピー、消す
import { h, btn, dialog, shirt, toast } from './dom.js';
import { audio } from '../audio/audio.js';
import * as C from '../modes/career.js';
const LAWS = { home: '下部組織の出身を5人使う年を重ねる', nostar: '世界の名手に頼らずに頂点をめざす', nobuy: 'よそから選手を迎えず、育てて勝つ', form: '毎年変わる陣形で戦う' };
const no = (i) => `データ${i + 1}`;
function begin(app, slot) {
  const go = (law) => app.go('create', { slot, law }); if (!C.lawOk(app.data)) return go();
  const close = dialog({ title: '新しいクラブの家訓', cls: 'tall', body: h('div', { class: 'stylist' }, [['', '家訓なし'], ...Object.entries(C.LAW)].map(([k, n]) => h('button', { type: 'button', onclick: () => { audio.play('tap'); close(); go(k); } }, h('b', null, n), h('span', null, LAWS[k] || '自由に戦う')))), actions: [{ label: 'やめる', cls: 'sub' }] });
}
const won = (c) => { const n = c.honor.filter((x) => x.t === '日本一').length, w = c.far?.n || 0; return [n && `日本一${n}回`, w && `世界一${w}回`, C.LAW[c.q?.law] && `家訓「${C.LAW[c.q.law]}」`].filter(Boolean).join('　'); };
export function slotsScreen(app, head) {
  const d = app.data, full = C.freeSlot(d) < 0, play = (i) => { if (C.useSlot(d, i)) { app.sel = null; app.save(); toast(`${d.club.name}を率いる`); } app.go('club'); };
  const card = (i) => {
    const c = C.clubAt(d, i), on = i === d.slot;
    if (!c) return h('div', { class: 'card slt' }, h('em', null, no(i)), h('p', { class: 'mu' }, 'まだクラブがない'), h('div', { class: 'sla' }, btn('btn sm', '新しく始める', () => begin(app, i), { snd: 'ok' })));
    return h('div', { class: 'card slt' + (on ? ' on' : '') }, h('em', null, no(i), on ? h('i', null, '率いている') : ''), h('div', { class: 'slb' }, shirt(c.kit, 50), h('span', null, h('b', null, c.name), h('small', null, `${c.season}年目　${C.DIV_NAME[c.div]}　${c.rv ? '1年のまとめ' : `${C.standings(c).indexOf('me') + 1}位`}`), won(c) ? h('small', null, won(c)) : '')),
      h('div', { class: 'sla' }, btn('btn sm', on ? 'つづける' : '切り替える', () => play(i), { snd: 'ok' }), full ? '' : btn('btn sm sub', 'コピー', () => { const t = C.copySlot(d, i); app.save(); app.refresh(); toast(`${no(t)}にコピーした`); }),
        btn('btn sm sub', '消す', () => dialog({ title: `${no(i)}を消しますか？`, body: `「${c.name}」の${c.season}年目までの記録が消えます。元には戻せません。ほかのクラブとコインは残ります。`, actions: [{ label: 'やめる', cls: 'sub' }, { label: '消す', fn: () => { C.dropSlot(d, i); app.sel = null; app.save(); app.refresh(); toast(`${no(i)}を消した`); } }] }))));
  };
  return h('div', { class: 'scr flat', style: { '--bg': '#d9e4da', '--fg': '#17181c' } }, head(app, 'クラブデータ'), h('div', { class: 'scroll' }, h('p', { class: 'mu sm', style: 'margin:0 0 10px' }, 'クラブを3つまで保存できる。コインと実績と図鑑は共通'), [...Array(C.SLOTS).keys()].map(card)));
}
