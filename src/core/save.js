// セーブデータ。localStorage が使えない環境でも落ちずに遊べる。
const KEY = 'isshu.save.v1';
export const DEFAULTS = () => ({
  v: 1, coins: 300, tut: false, gfx: 0,
  set: { sfx: 0.9, crowd: 0.8, music: 0.55, vib: true, quality: 'auto', left: false, size: 1, lay: 'std', high: 1, level: 1, half: 90, replay: true, save: 'hand' },
  owned: { ball: ['classic'], trail: ['fire'] }, use: { ball: 'classic', trail: 'fire' },
  stars: {}, ach: {}, last: { me: 'jpn', op: 'usa', venue: 'day' },
  rec: { match: 0, win: 0, draw: 0, lose: 0, goal: 0, against: 0, zone: 0, head: 0, clean: 0, save: 0, best: 0, streak: 0, maxStreak: 0, title: 0, cup: 0, pk: 0, just: 0, dodge: 0 },
  fin: {}, // 決まり手図鑑: 名前ごとの回数
  relay: { tries: 0, goals: 0, found: [] },
  club: null, cup: null,
  slot: 0, rest: [null, null, null], // クラブの保存枠。率いているのは club で、ほかの枠は rest に置く（modes/slot.js）
});
let mem = null, timer = 0;
export let persistent = true;
function merge(base, x) { if (!x || typeof x !== 'object') return base; for (const k in x) { if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && x[k] && typeof x[k] === 'object') merge(base[k], x[k]); else if (x[k] !== undefined && (!(k in base) || base[k] === null || typeof x[k] === typeof base[k])) base[k] = x[k]; } return base; }
export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); localStorage.setItem(KEY + '.t', '1'); localStorage.removeItem(KEY + '.t'); } catch { persistent = false; }
  let d = null; try { d = raw && JSON.parse(raw); } catch { d = null; }
  mem = merge(DEFAULTS(), d);
  if (!(mem.coins >= 0)) mem.coins = 0;
  return mem;
}
export const data = () => mem || load();
export function saveNow() { clearTimeout(timer); timer = 0; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { persistent = false; } }
export function save() { if (!timer) timer = setTimeout(saveNow, 250); }
export function reset() { mem = DEFAULTS(); saveNow(); return mem; }
