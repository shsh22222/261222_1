// 画面づくりの小道具
import { audio } from '../audio/audio.js';
import { data } from '../core/save.js';

export function h(tag, p, ...kids) {
  const e = document.createElement(tag);
  for (const k in p || {}) {
    const v = p[k]; if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; // html は自作の固定SVGだけに使う
    else if (k === 'style') { if (typeof v === 'string') e.style.cssText = v; else for (const s in v) s.startsWith('--') ? e.style.setProperty(s, v[s]) : (e.style[s] = v[s]); } else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  add(e, kids); return e;
}
export function add(e, kids) { for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c.nodeType ? c : String(c)); return e; }
export const clear = (e) => { e.replaceChildren(); return e; };
// 音つきボタン
export const btn = (cls, label, fn, o = {}) => h('button', { class: cls, type: 'button', 'aria-label': o.aria, disabled: !!o.disabled, id: o.id, onclick: (ev) => { audio.unlock(); audio.play(o.snd || 'tap'); buzz(8); fn && fn(ev); } }, label);
export function buzz(ms) { if (!data().set.vib) return; try { const H = globalThis.Capacitor?.Plugins?.Haptics; if (H) H.impact({ style: ms > 40 ? 'HEAVY' : ms > 15 ? 'MEDIUM' : 'LIGHT' }); else navigator.vibrate && navigator.vibrate(ms); } catch { /* 非対応 */ } }

const P = {
  back: 'M15 4 7 12l8 8', gear: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1', pause: 'M8 5v14M16 5v14', close: 'M6 6l12 12M18 6 6 18', next: 'M9 4l8 8-8 8', lock: 'M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13z', check: 'M5 12.5 10 17.5 19.5 7', plus: 'M12 5v14M5 12h14',
};
export const icon = (n, s = 24, w = 2.6) => h('span', { class: 'ico', html: `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>` });
export const star = (on, s = 22) => h('span', { class: 'ico star' + (on ? ' on' : ''), html: `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z" fill="currentColor"/></svg>` });
export const coin = (n, cls = '') => h('span', { class: 'coin ' + cls }, h('i', { 'aria-label': 'コイン' }), n.toLocaleString('ja-JP'));

// ユニフォームの絵
let sid = 0;
export function shirt(k, size = 48, num) {
  const id = 's' + ++sid, body = 'M20 6 32 11 44 6 60 15 54 29 47 26 47 60 17 60 17 26 10 29 4 15Z', c2 = k.c2; let d = '';
  const r = (x, y, w, hh) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${c2}"/>`;
  if (k.pat === 'stripes') for (let i = 0; i < 3; i++) d += r(21 + i * 9, 0, 4.5, 64); else if (k.pat === 'pin') for (let i = 0; i < 6; i++) d += r(19 + i * 5, 0, 1.3, 64); else if (k.pat === 'hoops') for (let i = 0; i < 4; i++) d += r(0, 14 + i * 12, 64, 6); else if (k.pat === 'halves') d += r(32, 0, 32, 64); else if (k.pat === 'sash') d += `<path d="M17 16 28 9 47 50 47 60 40 60Z" fill="${c2}"/>`; else if (k.pat === 'sleeves') d += `<path d="M17 26 10 29 4 15 20 6 17 16ZM47 26 54 29 60 15 44 6 47 16Z" fill="${c2}"/>`; else if (k.pat === 'check') { for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2) d += r(i * 7.2, j * 7.2, 7.2, 7.2); } else if (k.pat === 'band') d += r(0, 27, 64, 12);
  const col = (c) => /^#[0-9a-f]{6}$/i.test(c) ? c : '#888888';
  if (![k.c1, k.c2].every((c) => col(c) === c)) return h('span');
  const n = num == null ? '' : `<text x="32" y="46" text-anchor="middle" font-family="Dela Gothic One" font-size="21" fill="${col(k.num || '#ffffff')}" stroke="${col(k.pat === 'plain' || k.pat === 'sleeves' ? k.c1 : k.num === '#ffffff' ? k.c1 : k.c2)}" stroke-width="5" stroke-linejoin="round" paint-order="stroke">${Number(num)}</text>`;
  return h('span', { class: 'shirt', html: `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><defs><clipPath id="${id}"><path d="${body}"/></clipPath></defs><g clip-path="url(#${id})"><rect width="64" height="64" fill="${k.c1}"/>${d}<path d="M17 26V60H20V20ZM47 26V60H44V20Z" fill="rgba(0,0,0,.16)"/></g><path d="M20 6 32 11 44 6" fill="none" stroke="${k.pat === 'halves' || k.pat === 'check' ? '#ffffff' : k.c2}" stroke-width="3" stroke-linejoin="round"/><path d="${body}" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="1.4" stroke-linejoin="round"/>${n}</svg>` });
}
let tt = 0;
export function toast(msg) { const r = document.getElementById('toast'); r.textContent = msg; r.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => r.classList.remove('on'), 2200); }
export function dialog({ title, body, actions, cls = '' }) {
  const prev = document.activeElement, close = () => { ov.remove(); removeEventListener('keydown', esc); prev?.focus?.(); };
  const esc = (e) => { if (e.key === 'Escape') { close(); } };
  const ov = h('div', { class: 'ov', role: 'dialog', tabindex: '-1', 'aria-modal': 'true', 'aria-label': title }, h('div', { class: 'dlg ' + cls }, h('h2', null, title), h('div', { class: 'dbody' }, body), h('div', { class: 'dact' }, actions.map((a) => btn('btn ' + (a.cls || ''), a.label, () => { close(); a.fn && a.fn(); }, { snd: a.snd })))));
  document.getElementById('app').append(ov); addEventListener('keydown', esc); ov.focus(); return close;
}
