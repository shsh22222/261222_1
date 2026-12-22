// ゲームバランスの測定。node tests/balance.mjs [shot|pass|save|match] [難易度] [回数]
import { Match, F } from '../src/sim/match.js';
import { teamById, squadOf } from '../src/data/teams.js';
import { hyp } from '../src/core/math.js';
import { Bot } from './bot.mjs';
export const mk = (id) => { const t = teamById(id); return { ...t, players: squadOf(t) }; };
export const newMatch = (o = {}) => { const m = new Match({ teams: [{ ...mk(o.me || 'jpn'), style: o.style || 'all' }, { ...mk(o.op || 'kor'), style: o.foe || 'all' }], user: 0, level: o.level ?? 1, seed: o.seed || 1, halfSec: 120, noClock: o.noClock ?? true, ...o.more }); m.recording = false; m.start(); m.phase = 'play'; m.events.length = 0; return m; };
const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '-').padStart(5);

// 誰にも邪魔されずに、距離・力加減・狙いごとに打つ。結果は goal / save / off / post
export function shotTrial({ D, ang = 0, hold = 0.35, aim = 0, level = 1, seed = 1, team = 0, idx = null, defenders = false, style }) {
  const m = newMatch({ level, seed, style }), s = m.dir(team), p = idx == null ? m.players.filter((q) => q.team === team && !q.gk).sort((a, b) => b.st.sht - a.st.sht)[0] : m.players[team * 7 + idx];
  for (const q of m.players) if (q !== p && !q.gk) { if (defenders && q.team !== team) continue; q.out = true; q.x = q.z = -99; }
  p.x = Math.sin(ang) * D; p.z = s * F.HL - s * Math.cos(ang) * D - s * 3; p.h = s > 0 ? 0 : Math.PI; m.ball.reset(p.x, p.z); m.owner = p; m.last = p; p.prot = 9;
  const g = m.gkOf(1 - team); g.x = 0; g.z = s * (F.HL - 2); m.setCtrl(team === m.user ? p : null);
  const dx = -p.x * 0.0, L = 1; let t = 0, shot = false, res = null, D0 = 0;
  while (t < 6 && !res) {
    if (team === m.user) {
      const gz = s * F.HL - m.ball.z, gx = aim * F.GW - m.ball.x, d = hyp(gx, gz); m.setStick((aim ? gx : -p.x) / (aim ? d : hyp(p.x, gz)), (gz) / (aim ? d : hyp(p.x, gz)));
      if (!shot && hyp(m.ball.x, s * F.HL - m.ball.z) <= D + hold * 6) { shot = true; m.press('shoot'); m._rel = m.time + hold; }
      if (m._rel && m.time >= m._rel) { m.releaseBtn('shoot'); m._rel = 0; }
    } else if (!shot && hyp(p.x, s * F.HL - p.z) <= D) { shot = true; m.shoot(p, hold, 0, 0, { x: aim * F.GW }); }
    m.advance(1 / 60); t += 1 / 60;
    if (m.special && m.special.mode === 'save' && o_auto) o_auto(m);
    for (const e of m.events.splice(0)) { if (e.type === 'shot') D0 = e.D; if (e.type === 'goal') res = 'goal'; else if (e.type === 'save' || e.type === 'claim') res = 'save'; else if (e.type === 'post') res = 'post'; else if (e.type === 'miss' || (e.type === 'out' && shot)) res = 'off'; }
  }
  return { res: res || 'none', D: D0, m };
}
let o_auto = null; export const setAuto = (f) => (o_auto = f);

function shots(level, n) {
  console.log(`■ シュートが入る割合（難易度${level}、フリー、キーパーと1対1）`);
  for (const [nm, hold, aim] of [['軽く押す・狙いなし', 0.12, 0], ['ふつう・狙いなし', 0.35, 0], ['ふつう・隅ねらい', 0.35, 0.86], ['強め・隅ねらい', 0.6, 0.86], ['最大・隅ねらい', 0.8, 0.86]]) {
    let l = nm.padEnd(12, '　');
    for (const D of [7, 11, 15, 19, 23, 27, 32]) { const c = {}; for (let i = 0; i < n; i++) { const r = shotTrial({ D, ang: ((i % 5) - 2) * 0.18, hold, aim: aim * (i % 2 ? 1 : -1), level, seed: i + 1 }); c[r.res] = (c[r.res] || 0) + 1; } l += ` ${D}m${pct(c.goal || 0, n)}`; }
    console.log(l);
  }
}
// 相手が普通に守る中でのパス。人が選びそうな「開いている味方」へ、向きに誤差をつけて出す
// flick: ボタンを離すのと同時に、スティックの指も離す  again: 出したあと指を離し、すぐ前（相手ゴール）へ倒し直す
export function passTrial({ level = 1, seed = 1, kind = 'pass', err = 0.15, warm = 3, flick = false, again = false }) {
  const m = newMatch({ level, seed, noClock: true }), bot = new Bot(m, { skill: 0.6 }), r = m.rng; let t = 0;
  // 少し試合を進めて自然な配置を作り、自分が持った瞬間を待つ
  while (t < 40) { bot.step(1 / 60); m.advance(1 / 60); m.events.length = 0; t += 1 / 60; if (m.phase === 'goal' && m.pt > 1) m.afterGoal(); if (t > warm && m.phase === 'play' && m.owner && m.owner === m.ctrl && !m.owner.gk && m.owner.state === 'run' && !m.special && m.owner.z * m.dir(0) > -24) break; }
  const p = m.owner; if (!p || p.team !== 0) return null; const s = m.dir(0); m.gauge[0] = 0;
  const c = m.mates(p).filter((q) => !q.gk).map((q) => { const d = hyp(q.x - p.x, q.z - p.z); return { q, d, o: m.nearestOpp(q.x, q.z, 0).d }; }).filter((a) => a.d > 4 && a.d < 24 && a.o > 1.6).sort((a, b) => (b.o * 0.3 + (b.q.z - p.z) * s * 0.05 - b.d * 0.03) - (a.o * 0.3 + (a.q.z - p.z) * s * 0.05 - a.d * 0.03));
  if (!c.length) return null; const T = c[0], press = m.nearestOpp(p.x, p.z, 0).d, safe = m.laneSafety(p.x, p.z, T.q.x, T.q.z, 0); m.events.length = 0; m.held = {}; // ボットが押しかけたボタンは取り消す（離すと、その分のシュートやパスまで出てしまう）
  const a = Math.atan2(T.q.x - p.x, T.q.z - p.z) + r.gauss() * err; m.setStick(Math.sin(a), Math.cos(a)); m.press(kind); let rel = false, got = null, to = null, off = 9; // off: 倒した向きと、実際に渡した相手の向きの差
  t = 0; const hold = 0.06;
  while (t < 4 && !got) { t += 1 / 60; if (!rel && t > hold) { m.releaseBtn(kind); rel = true; if (flick) m.setStick(0, 0); } if (again && t > 0.2) m.setStick(0, t < 0.3 ? 0 : s); m.advance(1 / 60); if (m.passTo && !to && m.passFrom === p) { to = m.passTo; const e = Math.atan2(to.x - p.x, to.z - p.z) - a; off = Math.abs(Math.atan2(Math.sin(e), Math.cos(e))); } for (const e of m.events.splice(0)) { if (e.type === 'passok') got = 'ok'; else if (e.type === 'intercept') got = 'cut'; else if (e.type === 'out') got = 'out'; else if (e.type === 'steal' || e.type === 'tackle') got = 'steal'; else if (e.type === 'foul') got = 'foul'; } if (rel && m.owner && m.owner !== p && !got) got = m.owner.team === 0 ? 'ok' : 'cut'; if (rel && m.owner === p && t > 1.5) got = 'self'; }
  // 受けたあと1.2秒持っていられたか
  let keep = got === 'ok'; if (keep) for (let k = 0; k < 72; k++) { m.advance(1 / 60); for (const e of m.events.splice(0)) if (['steal', 'tackle', 'intercept'].includes(e.type) && e.p.team === 1) keep = false; }
  return { got: got || 'none', keep, right: to === T.q || off < 0.25, /* ほぼ同じ向きに2人いたら、どちらでも狙いどおり */ d: T.d, press, safe, o: T.o };
}
function passes(level, n) {
  console.log(`■ パスのつながり（難易度${level}）`);
  for (const [kind, err, flick, again] of [['pass', 0.1], ['pass', 0.35], ['pass', 0.1, true], ['pass', 0.1, false, true], ['through', 0.1]]) {
    const c = {}, by = {}; let k = 0, right = 0, keep = 0;
    for (let i = 0; i < n; i++) { const r = passTrial({ level, seed: i * 7 + 3, kind, err, flick, again, warm: 2 + (i % 9) }); if (!r || r.got === 'foul') continue; k++; c[r.got] = (c[r.got] || 0) + 1; right += r.right; keep += r.keep; const b = r.d < 9 ? '近' : r.d < 15 ? '中' : '遠'; (by[b] ||= [0, 0])[1]++; if (r.got === 'ok') by[b][0]++; const b2 = r.safe > 0.6 ? '道あり' : '道なし'; (by[b2] ||= [0, 0])[1]++; if (r.got === 'ok') by[b2][0]++; }
    console.log(kind === 'pass' ? 'パス　' : 'スルー', `向きの誤差${err}${flick ? '・同時に指を離す' : again ? '・出したあと前へ倒し直す' : ''}`, '成功', pct(c.ok || 0, k), 'ねらった相手へ', pct(right, k), '1.2秒後も保持', pct(keep, k), JSON.stringify(c), Object.entries(by).map(([a, b]) => a + pct(...b)).join(' '));
  }
}
// 自分の手で止める場面。グローブのずれごとの阻止率
function saves(level, n) {
  console.log(`■ 自分で止める場面（難易度${level}）`);
  for (const kind of ['zone', 'pk']) { let l = kind === 'zone' ? '一蹴' : 'PK　'; for (const off of [0, 0.3, 0.6, 0.9, 1.2, 1.6]) { let sv = 0, k = 0, T = 0, r = 0; for (let i = 0; i < n; i++) { const m = newMatch({ level, seed: i + 1, more: { gauge: [0, 1] } }), p = m.players[12]; if (kind === 'zone') { p.x = ((i % 5) - 2) * 3; p.z = m.dir(1) * (F.HL - 12 - (i % 9)); m.ball.reset(p.x, p.z); m.owner = p; m.last = p; m.startZone(p); } else m.penalty(1); let t = 0, res = null, on = false; const a = m.rng.range(0, 6.28); while (t < 9 && !res) { t += 1 / 60; const S = m.special; if (S?.stage === 'fly') { m.saveAim = { x: S.cross.x + Math.cos(a) * off, y: S.cross.y + Math.sin(a) * off }; T = S.T / m.ts; r = S.gk.r; on = Math.abs(S.cross.x) < F.GW && S.cross.y < F.GH; } m.advance(1 / 60); for (const e of m.events.splice(0)) { if (e.type === 'goal') res = 'goal'; if (e.type === 'save') res = 'save'; if (e.type === 'miss' || e.type === 'block' || e.type === 'post') res = 'x'; } } if (on && res !== 'x') { k++; if (res === 'save') sv++; } l += ''; if (i === n - 1) l += ` ずれ${off}m${pct(sv, k)}`; if (i === n - 1 && off === 0) l += `（半径${r.toFixed(2)}m 飛行${T.toFixed(2)}秒）`; } } console.log(l); }
}
// 試合全体。失点のうち、自分の手で防ぐ機会があった割合も出す
export function playMatch({ level = 1, seed = 1, skill = 0.6, me = 'jpn', op = 'kor' }) {
  const m = new Match({ teams: [mk(me), mk(op)], user: 0, level, seed, halfSec: 90, kickTeam: seed % 2 }), bot = new Bot(m, { skill, save: skill, draw: skill }); m.recording = false; m.start(); const R = { goals: [], tries: 0, scenes: 0, far: [0, 0], m }; let guard = 0, had = -9;
  while (guard++ < 60 * 700) { bot.step(1 / 60); m.advance(1 / 60); if (m.special?.mode === 'save' && m.special.stage === 'fly') had = m.time; for (const e of m.events.splice(0)) { if (e.type === 'savetry') R.tries++; if (e.type === 'incoming' && !e.again) R.scenes++; if (e.type === 'shot' && e.D > 17) R.far[e.p.team]++; if (e.type === 'goal') R.goals.push({ team: e.team, kind: e.kind, D: e.D, ctl: m.time - had < 0.5, own: e.own }); } if (m.phase === 'goal' && m.pt > 1) m.afterGoal(); if (m.phase === 'break') { if (m.half === 1) m.nextHalf(); else break; } }
  R.stuck = guard > 60 * 699; return R;
}
function matches(level, n) {
  const S = { w: [0, 0, 0], gf: 0, ga: 0, ctl: 0, tries: 0, scenes: 0, stuck: 0 }, st = {}, far = [0, 0], long = [0, 0], kinds = {};
  for (let i = 0; i < n; i++) { const r = playMatch({ level, seed: 700 + i }), m = r.m, [a, b] = m.score; S.w[a > b ? 0 : a < b ? 2 : 1]++; S.gf += a; S.ga += b; S.tries += r.tries; S.scenes += r.scenes; r.far.forEach((v, t) => (long[t] += v)); S.stuck += r.stuck; for (const g of r.goals) { const k = (g.team ? '相手' : '自分') + g.kind; kinds[k] = (kinds[k] || 0) + 1; if (g.team && g.ctl) S.ctl++; if (g.D > 17 && g.kind === 'shot') far[g.team]++; } for (const k of ['shots', 'on', 'pass', 'passOk', 'tackle', 'save', 'corner', 'foul']) (st[k] ||= [0, 0]).forEach((_, t) => (st[k][t] += m.stats[t][k])); }
  const f = (x) => (x / n).toFixed(1);
  console.log(`■ 試合（難易度${level}、${n}試合） 勝${S.w[0]} 分${S.w[1]} 負${S.w[2]}  得点${f(S.gf)} 失点${f(S.ga)}  失点のうち自分で防ぐ機会あり${pct(S.ctl, S.ga)}  セーブ操作${f(S.tries)}回/試合（流れの中${f(S.scenes)}回）  17m超の通常ゴール/シュート 自分${far[0]}/${long[0]} 相手${far[1]}/${long[1]}${S.stuck ? '  停止' + S.stuck : ''}`);
  console.log('  ' + Object.entries(st).map(([k, v]) => `${k} ${f(v[0])}/${f(v[1])}`).join('  '), `パス成功率${pct(st.passOk[0], st.pass[0])}/${pct(st.passOk[1], st.pass[1])}`, JSON.stringify(kinds));
}
if (process.argv[1]?.endsWith('balance.mjs')) { const [, , w = 'all', lv = 1, n] = process.argv; const L = +lv; if (w === 'shot' || w === 'all') shots(L, +n || 60); if (w === 'pass' || w === 'all') passes(L, +n || 150); if (w === 'save' || w === 'all') saves(L, +n || 40); if (w === 'match' || w === 'all') matches(L, +n || 20); }
