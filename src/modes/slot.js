// クラブの保存枠。率いているのは d.club で、ほかの枠は d.rest に置く（率いている枠の d.rest は null）。コイン、実績、図鑑は全部の枠で共通
import { LAW, yokeOk } from './quest.js';
export const SLOTS = 3;
const IX = [...Array(SLOTS).keys()];
export const clubAt = (d, i) => (i === d.slot ? d.club : d.rest[i]) || null;
export const freeSlot = (d) => IX.find((i) => !clubAt(d, i)) ?? -1;
export const clubCount = (d) => IX.filter((i) => clubAt(d, i)).length;
// 読みこんだ時に形を整える。前の版の「もう1つのクラブ」(alt) は、空いている枠へ移す
export function tidySlots(d) {
  if (!IX.includes(d.slot)) d.slot = 0; const r = Array.isArray(d.rest) ? d.rest : []; d.rest = IX.map((i) => r[i] || null);
  if (d.rest[d.slot]) { if (!d.club) d.club = d.rest[d.slot]; else { const i = freeSlot(d); if (i >= 0) d.rest[i] = d.rest[d.slot]; } d.rest[d.slot] = null; }
  if (d.alt) { const i = freeSlot(d); if (i >= 0) { if (i === d.slot) d.club = d.alt; else d.rest[i] = d.alt; d.alt = null; } } if (!d.alt) delete d.alt;
  if (!d.club) { const i = IX.find((i) => d.rest[i]); if (i != null) useSlot(d, i); }
  return d;
}
export function useSlot(d, i) { if (i === d.slot || !clubAt(d, i)) return false; const x = d.rest[i]; d.rest[d.slot] = d.club || null; d.rest[i] = null; d.club = x; d.slot = i; return true; }
// 家訓は毎年かならず付く縛り。どれかのクラブで日本一になると、新しいクラブに付けられる
export const lawOk = (d) => IX.some((i) => { const c = clubAt(d, i); return c && !!(c.dream.first || c.honor.some((h) => h.t === '日本一')); });
export function openSlot(d, i, club, law) {
  if (!IX.includes(i) || clubAt(d, i)) return false;
  if (LAW[law] && lawOk(d)) { club.q.law = law; club.q.on = yokeOk(club, law) ? [law] : []; if (law === 'form') club.form = club.q.f; }
  if (d.club) d.rest[d.slot] = d.club; d.rest[i] = null; d.club = club; d.slot = i; return true;
}
export function copySlot(d, i) { const c = clubAt(d, i), to = freeSlot(d); if (!c || to < 0) return -1; d.rest[to] = JSON.parse(JSON.stringify(c)); return to; }
// 率いているクラブを消したら、残っているクラブへ移る
export function dropSlot(d, i) {
  if (!clubAt(d, i)) return false; if (i !== d.slot) { d.rest[i] = null; return true; }
  d.club = null; const n = IX.find((j) => d.rest[j]); if (n != null) useSlot(d, n); else if (d.last?.me === 'me') d.last.me = 'jpn'; return true;
}
