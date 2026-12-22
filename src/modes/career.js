// クラブモード: 4部から日本一を目指す
import { RNG, clamp, hashStr } from '../core/math.js';
import { CLUBS, FORMATIONS, makePlayer, overall, randomName, STAT_KEYS, teamById } from '../data/teams.js';

export const DIV_NAME = { 1: '1部', 2: '2部', 3: '3部', 4: '4部' };
export const PRIZE = { 1: [6000, 3600, 2600, 2000, 1600, 1200, 800, 600], 2: [3600, 2600, 1700, 1300, 1000, 800, 600, 400], 3: [2200, 1600, 1100, 850, 650, 500, 400, 300], 4: [1400, 1000, 700, 550, 450, 350, 300, 200] };
export const SQUAD_MAX = 14;

export function createClub({ name, short, kit, away, seed }) {
  const r = new RNG(seed || (Math.random() * 1e9) | 0);
  const c = { name, short, kit, away, form: '2-2-2', div: 4, season: 1, day: 0, seed: r.int(1, 1e9), squad: [], order: [], uid: 1, history: [], peak: 4 };
  const plan = [['GK', 47], ['DF', 46], ['DF', 45], ['MF', 47], ['MF', 45], ['FW', 50], ['FW', 46], ['GK', 41], ['DF', 41], ['MF', 42], ['FW', 42]];
  const nums = { GK: [1, 21], DF: [2, 3, 4], MF: [6, 8, 7], FW: [10, 9, 11] }, names = new Set();
  for (const [pos, str] of plan) { let n; do n = randomName(r); while (names.has(n)); names.add(n); c.squad.push({ ...makePlayer(r, { pos, str, name: n, num: nums[pos].shift() }), id: c.uid++, xp: 0, age: r.int(17, 24) }); }
  autoPick(c); newSeason(c, r);
  return c;
}
export const myTeam = (c) => ({ id: 'me', name: c.name, short: c.short, home: c.kit, away: c.away, form: c.form, style: c.style || 'all', str: strength(c), div: c.div, region: 'jp', squad: c.order.map((id) => c.squad.find((p) => p.id === id)) });
export function strength(c) { const l = c.order.map((id) => c.squad.find((p) => p.id === id)).filter(Boolean); return l.length ? Math.round(l.reduce((a, p) => a + overall(p), 0) / l.length) : 0; }
// 陣形の役割に合わせて先発を自動で選ぶ（order[0]=GK, 以降は陣形の並び）
export function autoPick(c) {
  const left = c.squad.slice(), take = (pos) => { const fit = (p) => overall(p) - (p.pos === pos ? 0 : p.pos === 'GK' || pos === 'GK' ? 60 : 8); left.sort((a, b) => fit(b) - fit(a)); return left.shift(); };
  c.order = [take('GK'), ...FORMATIONS[c.form].map(([pos]) => take(pos))].map((p) => p.id);
  return c;
}
export function swap(c, i, id) { const j = c.order.indexOf(id); if (j >= 0) [c.order[i], c.order[j]] = [c.order[j], c.order[i]]; else c.order[i] = id; }

export function newSeason(c, r = new RNG(c.seed + c.season * 77)) {
  const others = CLUBS.filter((t) => t.div === c.div).sort((a, b) => b.str - a.str).slice(0, 7).map((t) => t.id);
  c.day = 0; c.teams = ['me', ...others]; c.table = Object.fromEntries(c.teams.map((t) => [t, { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 }])); c.results = [];
  // 総当たり（円卓方式）
  const ids = r.shuffle(c.teams), n = ids.length, days = [];
  for (let d = 0; d < n - 1; d++) { const g = []; for (let i = 0; i < n / 2; i++) { const a = ids[i], b = ids[n - 1 - i]; g.push((d + i) % 2 ? [b, a] : [a, b]); } days.push(g); ids.splice(1, 0, ids.pop()); }
  c.days = days; c.scout = null; scouting(c);
  return c;
}
export const nextFixture = (c) => { const f = c.days[c.day]?.find((g) => g.includes('me')); return f ? { home: f[0] === 'me', op: f[0] === 'me' ? f[1] : f[0] } : null; };
export const teamStr = (c, id) => (id === 'me' ? strength(c) : teamById(id).str);
export function simScore(r, a, b) { const p = (l) => { let k = 0, x = Math.exp(-l), s = x, u = r.next(); while (u > s && k < 9) { k++; x *= l / k; s += x; } return k; }; const d = (a - b) / 14; return [p(clamp(1.45 * Math.exp(d * 0.55), 0.2, 5)), p(clamp(1.25 * Math.exp(-d * 0.55), 0.2, 5))]; }
function book(c, a, b, x, y) { const A = c.table[a], B = c.table[b]; A.gf += x; A.ga += y; B.gf += y; B.ga += x; if (x > y) { A.w++; B.l++; A.p += 3; } else if (x < y) { B.w++; A.l++; B.p += 3; } else { A.d++; B.d++; A.p++; B.p++; } }
export const standings = (c) => c.teams.slice().sort((a, b) => { const A = c.table[a], B = c.table[b]; return B.p - A.p || B.gf - B.ga - (A.gf - A.ga) || B.gf - A.gf || (a < b ? -1 : 1); });

// 自分の試合結果を反映し、その節の他の試合も進める
export function finishDay(c, my, op, ratings) {
  const r = new RNG(c.seed + c.season * 1000 + c.day * 31), fx = nextFixture(c), out = [];
  for (const [a, b] of c.days[c.day]) { let s; if (a === 'me') s = [my, op]; else if (b === 'me') s = [op, my]; else s = simScore(r, teamStr(c, a), teamStr(c, b)); book(c, a, b, s[0], s[1]); out.push([a, b, ...s]); }
  c.results.push(out); c.day++;
  const ups = growth(c, r, ratings, fx);
  scouting(c);
  return { results: out, ups, done: c.day >= c.days.length };
}
function growth(c, r, ratings) {
  const ups = [];
  c.order.forEach((id, i) => {
    const p = c.squad.find((q) => q.id === id); if (!p) return;
    const rt = ratings ? ratings[i] ?? 6 : 6.2, cap = p.age < 21 ? 92 : p.age < 26 ? 88 : 82;
    p.xp += Math.max(4, (rt - 4.5) * 11) * (p.age < 20 ? 1.35 : p.age < 24 ? 1.1 : 0.85);
    const need = 24 + Math.max(0, overall(p) - 45) * 1.7;
    if (p.xp >= need && overall(p) < cap) { p.xp -= need; const before = overall(p), w = { GK: ['gk', 'gk', 'gk', 'pas'], DF: ['def', 'def', 'spd', 'pas'], MF: ['pas', 'pas', 'dri', 'spd', 'sht'], FW: ['sht', 'sht', 'spd', 'dri'] }[p.pos]; const got = {}; for (let k = 0; k < 4; k++) { const s = r.pick(w); if (p.st[s] < 99) { p.st[s]++; got[s] = (got[s] || 0) + 1; } } ups.push({ p, got, from: before, to: overall(p) }); }
  });
  return ups;
}
export function endSeason(c) {
  const rank = standings(c).indexOf('me') + 1, from = c.div, prize = PRIZE[c.div][rank - 1];
  let move = 0; if (rank <= 2 && c.div > 1) move = -1; else if (rank >= 7 && c.div < 4) move = 1;
  const champ = c.div === 1 && rank === 1;
  c.history.push({ s: c.season, div: from, rank, ...c.table.me }); if (c.history.length > 30) c.history.shift();
  c.div += move; c.peak = Math.min(c.peak, c.div); c.season++; for (const p of c.squad) p.age++;
  newSeason(c);
  return { rank, prize, from, to: c.div, move, champ };
}
// ---- 特訓・補強 ----
export const trainCost = (p, k) => { const v = p.st[k]; return v >= 99 ? 0 : Math.round((40 + Math.pow(Math.max(0, v - 35), 1.72) * 0.9) / 10) * 10; };
export function train(p, k) { p.st[k] = Math.min(99, p.st[k] + 2); }
export const TRAIN_KEYS = { GK: ['gk', 'pas', 'spd'], DF: ['def', 'spd', 'pas', 'dri'], MF: ['pas', 'dri', 'spd', 'sht', 'def'], FW: ['sht', 'spd', 'dri', 'pas'] };
export const price = (p) => Math.max(80, Math.round((Math.pow(Math.max(1, overall(p) - 38), 1.95) * 1.5 * (p.age < 21 ? 1.2 : p.age > 29 ? 0.7 : 1)) / 10) * 10);
export const sellPrice = (p) => Math.round((price(p) * 0.4) / 10) * 10;
function scouting(c) {
  const r = new RNG(hashStr(`sc${c.seed}-${c.season}-${c.day}`)), base = { 4: 50, 3: 60, 2: 70, 1: 82 }[c.div];
  c.scout = [0, 1, 2].map((i) => { const pos = r.pick(['GK', 'DF', 'DF', 'MF', 'MF', 'FW', 'FW']), foreign = r.chance(0.22), region = foreign ? r.pick(['br', 'es', 'fr', 'de', 'it', 'nl', 'hr', 'kr']) : 'jp'; const p = makePlayer(r, { pos, str: clamp(base + r.gauss() * 4 + (i === 2 ? 5 : 0), 40, 95), region, num: r.int(12, 40) }); return { ...p, age: r.int(17, 31), xp: 0 }; });
}
export function sign(c, i) { const p = c.scout[i]; if (!p || c.squad.length >= SQUAD_MAX) return null; const used = new Set(c.squad.map((q) => q.num)); while (used.has(p.num)) p.num = (p.num % 98) + 1; c.scout[i] = null; const q = { ...p, id: c.uid++ }; c.squad.push(q); return q; }
export function release(c, id) { if (c.order.includes(id) || c.squad.length <= 8) return false; c.squad = c.squad.filter((p) => p.id !== id); return true; }
export { STAT_KEYS };
