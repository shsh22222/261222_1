// フィールドプレーヤーのAI。位置取り・マーク・プレス・保持時の判断。
import { clamp, clamp01, lerp, hyp, invLerp, wrapAngle, segDist } from '../core/math.js';
import { F } from './ball.js';
import { weaveStep, weaveLoose, weaveBack, weaveLate } from './weave.js';
import { studyCover, studyLoose, studyPair, studyPress, studySpot, studyStep } from './study.js';
import { breakers, laneBias, near2, wayNow } from './tactic.js';
import { feintSide } from './dribble.js';
import { aiTurn } from './skill.js';
import { dodgeKeeper, nearOpen, pickFinish } from './duel.js';

// p がフリーのボールに追いつける最短地点
export function interceptOf(m, p) {
  if (p._it && p._it.tick === m.tick) return p._it;
  const r = p._it || (p._it = { tick: 0, t: 0, x: 0, z: 0, d: 0 });
  r.tick = m.tick;
  const b = m.ball;
  if (m.owner) { r.x = b.x; r.z = b.z; r.d = hyp(p.x - b.x, p.z - b.z); r.t = r.d / m.vmax(p); return r; }
  const v = m.vmax(p) * 1.15, P = m.pred, n = P.length / 3;
  // 相手のパスには一瞬遅れて反応する
  const lag = m.last && m.last.team !== p.team && m.passFrom ? Math.max(0, m.lv(p.team).lag * (1 - (p.k.read || 0)) - (m.time - m.passAt)) : 0;
  const wait = Math.max(0, p.stun, p.cd, lag), head = m.passKind === 'cross' && m.passFrom && m.passTo && (m.passTo === p || (p.team !== m.passTo.team && ((m.passAt * 60 + p.idx * 7) | 0) % 5 < 3 && hyp(p.x - m.passTo.x, p.z - m.passTo.z) < 3.2)); // 受け手は頭の高さで合わせる
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], t = (i + 1) / 30;
    if (y > (p.gk ? 2.3 : head ? 2.15 : 1.7) || t < wait) continue;
    const d = hyp(p.x - x, p.z - z);
    if (d - 0.55 <= v * Math.max(0, t - 0.08 - lag) || i === n - 1) { r.t = i === n - 1 ? Math.max(t, d / v) : t; r.x = x; r.z = z; r.d = d; return r; }
  }
  r.x = b.x; r.z = b.z; r.d = hyp(p.x - b.x, p.z - b.z); r.t = r.d / v + 0.2;
  return r;
}

// 陣形上の持ち場
export function baseSpot(m, p, posTeam, bx, bz, out = {}) {
  const s = m.dir(p.team), f = m.tm[p.team].form[p.idx - 1] || ['MF', 0, 0.5], att = posTeam === p.team;
  const ab = clamp01((bz * s + F.HL) / (2 * F.HL)), mn = clamp(m.mental[p.team] + m.mood[p.team], -1.6, 1.6);
  const w = wayNow(m, p.team); let a, x;
  if (att) {
    a = f[2] * 0.55 + ab * 0.52 + 0.02 + mn * 0.06 + p.y0.adv;
    a = clamp(a, { DF: 0.16, MF: 0.32, FW: 0.5 }[f[0]] + Math.min(0, p.y0.adv), { DF: 0.6 + mn * 0.06 + Math.max(0, p.y0.adv) * 1.4, MF: 0.84, FW: 0.93 }[f[0]]);
    x = f[1] * F.HW * 0.88 * (p.y0.lane === 'in' ? lerp(1.1, p.y0.in, clamp01((ab - 0.4) * 3)) : p.y0.in) + bx * 0.1; // 切り込む選手は、外で始めて、攻め込むほど中へ入る
  } else {
    a = f[2] * 0.5 + ab * 0.45 - 0.045 + mn * 0.075 + p.y0.back + w.tall * 0.1 + (f[0] === 'FW' ? w.stay * 0.13 : 0);
    a = clamp(a, { DF: 0.1, MF: 0.17, FW: 0.34 }[f[0]], { DF: 0.5 + mn * 0.05 + w.tall * 0.05, MF: 0.66, FW: 0.78 }[f[0]]);
    x = f[1] * F.HW * 0.6 * (1 - w.slim) + bx * (0.36 - w.slim * 0.3);
  }
  out.x = clamp(x, -F.HW + 1.5, F.HW - 1.5); out.z = s * (a * 2 - 1) * F.HL;
  return out;
}

function goTo(m, p, x, z, k = 1, urgent = false) {
  const ex = x - p.x, ez = z - p.z, d = hyp(ex, ez);
  if (d < 0.35) { p.dx = p.dz = 0; p.sprint = false; return; }
  const v = m.vmax(p), spr = urgent && d > 1.5 && p.en > 0.12;
  const sp = Math.min(v * k * (spr ? 1.2 : 1), d * 3.2);
  p.dx = (ex / d) * sp; p.dz = (ez / d) * sp; p.sprint = spr;
}

const spot = {};
// 縦へ行くか中へ入るか。プレースタイルになければ、ウイングは利き足で決まる（右利きは、右なら縦、左なら中）
const laneOf = (p, s) => p.y0.lane || (p.sr === 'WG' && p.d.ft ? ((p.d.ft === 'R') === (p.x * s < 0) ? 'out' : 'in') : '');
// 攻撃の持ち場を、プレースタイルで動かす。line は相手の最終ライン
function taste(p, s, bx, bz, line, o) {
  const y = p.y0, b = bz * s; let z = o.z * s;
  if (y.hole && !y.line && !y.goal) z = Math.min(line - y.hole, Math.max(z, b + 13));
  if (y.near) { o.x = lerp(o.x, bx, y.near); z = lerp(z, b, y.near); }
  if (y.under) z = Math.min(z, Math.max(b - y.under, 9 - F.HL));
  if (y.line) z = Math.max(z, Math.min(F.HL - 8, line - 0.3));
  if (y.goal && b > 0) { o.x = clamp(-bx * 0.2, -4, 4); z = Math.max(z, Math.min(F.HL - 7, Math.max(line + (b > 10 ? 1.5 : 0), b + 2))); }
  if (y.post) z = Math.min(z, line - 2.5);
  o.z = z * s;
}
// 持っている選手のそばで、パスが通る場所を探す。sup=1 は前、2 は内側の横か斜め後ろ、3 は反対の横
const SUP = [null, [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05], [1.15, 1.5, 1.85, 2.2, 2.5], [1.25, 1.6, 1.95, 2.3], [2.35, 2.65, 2.95, -2.95], [0.55, 0.85, 1.15, -0.6, -0.9]]; // 5番目は4人目で、もう一方の斜め前。 4番目は、タッチライン際で外側がないときの真後ろの逃げ道
function support(m, p, o, ox, oz, s, field) {
  const way = wayNow(m, p.team); let best = -99, bx = p.x, bz = p.z; const side = (p.sup === 3 ? 1 : -1) * (Math.sign(ox) || 1);
  const at = (x, z, k) => {
    let near = 9; for (const q of field) if (q !== p && q !== o) near = Math.min(near, hyp((q.tx ?? q.x) - x, (q.tz ?? q.z) - z));
    const d = hyp(x - ox, z - oz), sc = m.laneSafety(ox, oz, x, z, p.team) * 2.6 + Math.min(5, m.nearestOpp(x, z, p.team).d) * 0.22 + (z - oz) * s * 0.02 - hyp(x - p.x, z - p.z) * 0.08 - (near < 6 ? (6 - near) * 0.3 : 0) - (d < 6.5 + way.apart ? (6.5 + way.apart - d) * 0.45 : d > 13 ? (d - 13) * 0.15 : 0) - Math.abs(x) * p.y0.cen - Math.max(0, Math.abs(x - ox) - 8.5) * 0.25 + k;
    if (sc > best) { best = sc; bx = x; bz = z; }
  };
  if (p.supOf === o.id) at(p.tx, p.tz, 0.2); // 今の行き先で足りていれば変えない
  for (const a of SUP[p.sup === 3 && Math.abs(ox) > F.HW - 9 ? 4 : p.sup === 4 ? 5 : p.sup]) for (const r of p.sup === 4 ? [8.5, 11, 14] : p.sup === 1 ? [8.5, 11, 13.5] : [6.5, 9, 12]) { const x = ox + Math.sin(a) * r * side, z = oz + Math.cos(a) * r * s; if (Math.abs(x) < F.HW - 1.2 && Math.abs(z) < F.HL - 3) at(x, z, 0); }
  p.tx = bx; p.tz = bz; p.supOf = o.id;
}
// 走る先を選ぶ。球から見て道が通っていて、守備の間が空いている所。want はその動き出しが向かいたい横のずれ
function freeLane(m, p, s, want = 0, b = m.ball) {
  let best = p.x, bs = -99; const z = Math.min(F.HL - 6, p.z * s + 9) * s;
  for (const k of [0, -4, 4, -8, 8]) {
    const x = clamp(p.x + k, -F.HW + 3, F.HW - 3); let near = 6; for (const q of m.players) if (q.team !== p.team && !q.out && !q.gk) near = Math.min(near, hyp(q.x + q.vx * 0.35 - x, q.z + q.vz * 0.35 - z), segDist(q.x + q.vx * 0.25, q.z + q.vz * 0.25, p.x, p.z, x, z).d + 1.5); // 走る道の途中に立っている相手も避ける
    const v = near + m.laneSafety(b.x, b.z, x, z, p.team) * 3 - Math.abs(k - want) * 0.14 + m.rng.range(0, 1); if (v > bs) { bs = v; best = x; }
  }
  return best;
}
// 動き出しの形。まず cue 秒だけ逆へ誘って守備をずらし（まだ足元でしか受けられない）、dur 秒で一気に走る。走りきったら折り返して、裏の選択肢は消える
// back 誘うとき下がる距離 / side 誘うとき、走る先と逆へずれる距離 / to 走る向き in=中へ out=外へ gap=空いている方 / go 横へ動く幅
const MOVE = {
  line: { cue: 0.4, back: 2, side: 1.2, to: 'gap', go: 3, dur: 1.5 }, // 肩から抜ける: 一度下がって、最終ラインの間を縦に
  in: { cue: 0.3, back: 0.4, side: 2, to: 'in', go: 8, dur: 1.6 }, // 外に開いてから、斜めに中へ
  out: { cue: 0.3, back: 0.6, side: 1.4, to: 'out', go: 8, dur: 1.6 }, // 中に絞ってから、斜めに外へ
  late: { cue: 0, back: 0, side: 0, to: 'gap', go: 0, dur: 2 }, // 2列目から、止まらずに追い抜く
  fake: { cue: 0.6, back: 3, side: 3, to: 'gap', go: 7, dur: 1.3 }, // 大きく誘って、逆を取る
  goal: { cue: 0.3, back: 1.4, side: 0.8, to: 'in', go: 4, dur: 1.4 }, // ゴール前で小さく動き直す
  blind: { cue: 0.45, back: 0, side: 0, to: 'gap', go: 3, dur: 1.5 }, // 近い相手の背中（球から見て裏）に入ってから、前へ出る
  swap: { cue: 0, back: 0, side: 0, to: 'gap', go: 6, dur: 1.7 }, // 前の味方と、走る道を入れ替える
  far: { cue: 0.15, back: 0.5, side: 0, to: 'gap', go: 0, dur: 1.9 }, // 球と逆の柱へ
  twice: { cue: 0.5, back: -3, side: 0, to: 'gap', go: 5, dur: 1.5 }, // 前へ走って一度止まり、もう一度走る
};
function startRun(m, p, s, line, soon, o) {
  const mv = MOVE[p.y0.mv === 'short' ? 'line' : p.y0.mv || (p.sr === 'WG' ? laneOf(p, s) : '')] || MOVE.late, side = Math.sign(p.x) || 1, late = p.z * s < line - 9, dir = mv.to === 'in' ? -side : mv.to === 'out' ? side : 0;
  p.rk = p.y0.mv || 'late'; p.sup = 0; p.runZ = null; p.runX = freeLane(m, p, s, dir * mv.go, o); p.want = dir * mv.go; const w = Math.sign(p.runX - p.x) || -side;
  p.cue = late || soon ? 0 : mv.cue; p.cx = clamp(p.x - w * mv.side, -F.HW + 1.5, F.HW - 1.5); p.cz = p.z - s * mv.back; p.run = p.cue + mv.dur * m.rng.range(0.9, 1.15) + (late ? 0.5 : 0);
  const k = p.y0.mv, b = o || m.ball;
  if (k === 'blind' && p.cue) { const q = m.nearestOpp(p.x, p.z, p.team).p; if (q && hyp(q.x - p.x, q.z - p.z) < 6) { const x = q.x - b.x, z = q.z - b.z, d = hyp(x, z) || 1; p.cx = clamp(q.x + (x / d) * 1.3, -F.HW + 1.5, F.HW - 1.5); p.cz = s * Math.min(Math.max(line, p.z * s) - 0.2, (q.z + (z / d) * 1.3) * s); } }
  else if (k === 'far' && p.z * s > -4) { p.want = -(Math.sign(b.x) || 1) * 4.5 - p.x; p.runX = -(Math.sign(b.x) || 1) * 4.5; }
  else if (k === 'swap') { let q = null, bd = 15; for (const c of m.players) { if (c.team !== p.team || c === p || c === o || c.gk || c.out || c.run > 0 || c.role === 'DF' || c.y0.keep || c.en < 0.25) continue; const d = Math.abs(c.x - p.x) + Math.abs(c.z - p.z) * 0.6; if (Math.abs(c.x - p.x) > 3 && d < bd) { bd = d; q = c; } } if (q) { const x = p.x; p.runX = q.x; q.runX = x; q.runZ = null; q.cue = 0; q.sup = 0; q.rk = 'swap'; q.run = p.run * 0.9; q.want = 0; } }
}
// 足元へ寄って受ける。守備を連れ出して、裏へ走る味方の道を空ける
function comeShort(m, c, r, own, s) {
  let best = null, bd = 99; for (const p of c) { if (p === r || p.rk === 'come') continue; const d = hyp(p.x - own.x, p.z - own.z); if (d < 9 || d > 21 || (p.z - own.z) * s < 3) continue; const w = d - (p.y0.mv === 'short' ? 12 : 0) + p.y0.run * 2; if (w < bd) { bd = w; best = p; } }
  if (!best || !m.rng.chance(best.y0.mv === 'short' ? 0.85 : 0.3)) return;
  const d = hyp(best.x - own.x, best.z - own.z), k = 7 / d; best.run = 0.95; best.cue = 0; best.rk = 'come'; best.sup = 0; best.runX = lerp(own.x, best.x, k); best.runZ = lerp(own.z, best.z, k) + s;
}
// 裏へ走る選手を、プレースタイルの走りたがり具合で選ぶ
function pickRun(m, c, own) { const y = (p) => p.y0.run * (m.duo[p.team][`${own.idx}-${p.idx}`] ? 4 : 1), w = c.reduce((a, p) => a + y(p), 0); let u = m.rng.next() * w; for (const p of c) { u -= y(p); if (u < 0) return p; } return null; }
// 外を追い越す。any なら誰でも、そうでなければサイドバックなど追い越す役の選手だけが、決まった割合で出ていく
function lap(m, field, own, s, any) {
  const sd = Math.sign(own.x); let best = null, bd = any ? 15 : 18;
  for (const p of field) { if (p === own || p.run > 0 || p.en < 0.35 || p.y0.keep || (p.z - own.z) * s > 1 || !(any || p.y0.lap)) continue; const d = hyp(p.x - own.x, p.z - own.z) + (Math.sign(p.x) === sd ? 0 : 5); if (d < bd) { bd = d; best = p; } }
  if (!best || !(any || m.rng.chance(best.y0.lap))) return false;
  best.run = any ? 2 : 2.5; best.rk = 'lap'; best.cue = 0; best.sup = 0; best.runX = sd * (F.HW - 2.5); best.runZ = null; return true;
}
export function thinkTeam(m, t, dt) {
  const tm = m.tm[t], s = m.dir(t), b = m.ball, own = m.owner, lv = m.lv(t);
  const pos = own ? own.team : m.passTo ? m.passTo.team : m.set ? m.set.team : m.phase === 'out' ? m.next.team : m.last ? m.last.team : 0;
  const att = pos === t;
  const bx = own ? own.x : b.x + clamp(b.vx * 0.4, -5, 5), bz = own ? own.z : b.z + clamp(b.vz * 0.4, -7, 7);
  const field = m.players.filter((p) => p.team === t && !p.gk && !p.out);
  const live = m.phase === 'play', way = wayNow(m, t), st = studyStep(m, t, own, dt); // st: 相手の攻め方の癖と、それへの備え

  // ルーズボールへの一番手
  let chaser = null, second = null;
  if (live && !own) {
    let c1 = 1e9, c2 = 1e9;
    for (const p of field) { if (p.cd > 0.2) continue; const it = interceptOf(m, p); const c = it.t + it.d * 0.01; if (c < c1) { c2 = c1; second = chaser; c1 = c; chaser = p; } else if (c < c2) { c2 = c; second = p; } }
    if (m.passTo && m.passTo.team === t && !m.passTo.gk && m.passTo.cd <= 0) chaser = m.passTo;
  }

  if (att) {
    // 相手の最終ライン（キーパー除く）
    let line = -99;
    for (const q of m.players) if (q.team !== t && !q.gk && !q.out) line = Math.max(line, q.z * s);
    // 裏への飛び出し。奪った直後はすぐに走り出し、空いている縦の通り道を選ぶ
    if (tm.had !== t) { tm.had = t; tm.brk = way.quick; tm.brkAt = m.time; if (t === m.user || m.fx[t].runs > 1 || m.mood[t] > 0.3) tm.runT = Math.min(tm.runT, 0.35); }
    if (own !== tm.own) { tm.own = own; if (own?.y0.post || (own?.team === t && m.duo[t].from.has(own.idx))) tm.runT = Math.min(tm.runT, 0.2); } // くさびに入るか、かみ合う相手のいる人が持ったら、まわりがすぐに走り出す
    if (tm.brk > 0 && own && own.team === t && !own.gk && live) { for (const p of breakers(field, own, s, tm.brk)) startRun(m, p, s, line, true, own); tm.brk = 0; tm.runT = 1.2; } // 奪った瞬間に、決まった人数が同時に走り出す
    tm.runT -= dt;
    if (own && own.team === t && tm.runT <= 0 && live && bz * s > -14) {
      // 外を追い越す: サイドで持ったら、後ろの味方が外側を駆け上がる
      const wide = Math.abs(own.x) > 7;
      if (!(wide && lap(m, field, own, s))) {
        const c = field.filter((p) => p !== own && p.role !== 'DF' && p.run <= 0 && p.en > 0.2 && (p.z - own.z) * s > -p.y0.from - own.y0.post * 6);
        const r = c.length ? pickRun(m, c, own) : null;
        if (r) { startRun(m, r, s, line); comeShort(m, c, r, own, s); } else if (wide) lap(m, field, own, s, true);
      }
      tm.runT = m.rng.range(1.0, 2.6) / (m.fx[t].runs + Math.max(0, m.mood[t]) * 0.6 + Math.max(0, m.mood[1 - t]) * 0.8); // 相手が前がかりなら、空いた裏へ何度も走る
    }
    // サイドの深い所で持ったら、手前・奥・少し下がった所の3か所へ入る
    if (own && live && Math.abs(own.x) > 9 && own.z * s > F.HL - 17) {
      const sd = Math.sign(own.x), c = field.filter((p) => p !== own && (p.role !== 'DF' || p.z * s > F.HL - 18) && p.box !== own);
      for (const [x, z] of [[sd * 1.8, 5], [-sd * 4.2, 6.5], [-sd * 0.5, 12.5]]) {
        if (field.some((p) => p.box === own && p.runX === x)) continue;
        c.sort((a, b) => hyp(a.x - x, a.z - s * (F.HL - z)) + a.y0.box - hyp(b.x - x, b.z - s * (F.HL - z)) - b.y0.box);
        const p = c[0]; if (!p || hyp(p.x - x, p.z - s * (F.HL - z)) > 19) break;
        c.shift(); p.box = own; p.rk = 'box'; p.cue = 0; p.run = 2.2; p.runX = x; p.runZ = s * (F.HL - z); p.sup = 0;
      }
    } else for (const p of field) if (p.box) { p.box = null; if (p.runZ != null) { p.run = 0; p.runZ = null; } }
    // 持っている選手（パスの途中なら受ける場所）のまわりに、前・内・外のひし形でパスコースを作る
    const o = own || m.passTo, ot = own || (o ? interceptOf(m, o) : null), ox = o ? ot.x + (ot.vx || 0) * 0.7 : 0, oz = o ? ot.z + (ot.vz || 0) * 0.7 : 0;
    tm.supT = (tm.supT || 0) - dt;
    if (o && (tm.supT <= 0 || tm.supO !== o)) {
      tm.supT = 0.5; tm.supO = o; const c = field.filter((p) => p !== o && p.run <= 0 && !(p.y0.goal && oz * s > 6)), old = new Map(field.map((p) => [p, p.sup])), side = Math.sign(ox) || 1;
      for (const p of field) p.sup = 0;
      const wide = Math.abs(ox) > F.HW - 9;
      for (const k of [1, 2, 3, 4]) {
        const sx = ox + (k === 1 ? 0 : k === 4 ? -side * 7 : k === 2 ? -side * 7.5 : wide ? -side * 2 : side * 7.5), sz = oz + (k === 1 ? 9 : k === 4 ? 8 : k === 3 && wide ? -8 : -1) * s; let best = null, bd = 1e9;
        for (const p of c) { if (p.sup) continue; const d = hyp(p.x - sx, p.z - sz) - (old.get(p) === k ? 2 : 0) + ((k === 1 || k === 4) && p.role === 'DF' ? 2 : 0) + ((k === 1 || k === 4) && p.y0.mv !== 'short' ? Math.max(0, 5 - (p.z - oz) * s) * 0.8 : 0) + (k === 4 && p.y0.line ? 8 : 0) + p.y0.sup[k === 4 ? 0 : k - 1]; if (d < bd) { bd = d; best = p; } }
        if (best && bd < (k === 4 ? 27 : 20)) { best.sup = k; if (old.get(best) !== k) best.spotT = 0; }
      }
      // 幅を取る: 球と逆のタッチライン際に、いつも1人が開いて待つ。寄せられたら、大きく振れる
      tm.wide = null; let wd = 26; if (oz * s > -20) for (const p of c) { if (p.sup || p.y0.keep || p.y0.goal || p.y0.post || p.sr === 'CB') continue; const d = hyp(p.x + side * (F.HW - 2.5), p.z - oz) + (p.y0.lane === 'in' ? 12 : p.y0.lane === 'out' || p.sr === 'WG' || p.sr === 'SB' ? 0 : 5); if (d < wd) { wd = d; tm.wide = p; } }
    }
    // 出したら動く: 蹴った瞬間に、寄せてきた相手の裏へ抜ける（壁パスの受け手になる）。引きつけてから出すほど、相手は振り向くぶん遅れる。疲れているときは走らない
    const pp = own ? m.prevPass : m.passFrom, to = own || m.passTo;
    if (live && pp && to && pp !== to && pp.team === t && to.team === t && !pp.gk && tm.gone !== m.passAt) {
      const d = hyp(pp.x - to.x, pp.z - to.z), up = (to.z - pp.z) * s; tm.gone = m.passAt;
      if (d < (up > -3 ? 15 : 7) && pp.run <= 0 && pp.en > 0.5 && !pp.y0.keep && pp.y0.run > 0.4 && (pp.role !== 'DF' || bz * s > -4)) { pp.rk = 'wall'; pp.cue = 0; pp.sup = 0; pp.runZ = null; pp.run = 1.3 + (own ? 0 : 0.3); pp.runX = freeLane(m, pp, s, (Math.sign(pp.x - to.x) || 1) * 3, to); }
      // 3人目: 縦の球が前の味方へ入る間に、出した人でも受ける人でもない選手が、後ろから追い抜きはじめる。落としても、そのまま裏へ出してもよい
      if (up > 5 && to.role !== 'DF' && !to.gk && m.rng.chance(to.y0.post ? 0.9 : 0.6)) {
        const c = field.filter((p) => p !== pp && p !== to && p.run <= 0 && p.en > 0.3 && !p.y0.keep && (p.role !== 'DF' || p.y0.lap) && (p.z - to.z) * s < 2 && (p.z - to.z) * s > -15 && hyp(p.x - to.x, p.z - to.z) < 17), q = c.length ? pickRun(m, c, to) : null;
        if (q) { startRun(m, q, s, line, true, to); q.rk = 'third'; }
      }
    }
    for (const p of field) {
      if (p === own) continue;
      p.presser = false;
      p.run -= dt;
      if (p === chaser) { m.chase(p, 1); if (interceptOf(m, p).d < 2.5) p.sprint = false; continue; } // 守る側と同じ勢いで球へ寄る（手前で緩めると先に触られる）
      if (p.run > 0 && live) {
        if (p.cue > 0) { p.cue -= dt; goTo(m, p, p.cx, p.cz, 0.85, false); if (p.cue <= 0) p.runX = p.y0.mv === 'far' ? clamp(p.x + p.want, -F.HW + 3, F.HW - 3) : freeLane(m, p, s, p.want); continue; } // 走り出す瞬間に、守備のずれを見て道を決める
        const tz = p.runZ ?? Math.min(F.HL - 5, Math.max(line, bz * s) + 7) * s;
        goTo(m, p, p.runX ?? p.x, tz, 1, true);
        // 抜けきったのに球が来なければ、折り返して戻る。裏で待ちつづけない
        if (p.runZ == null && p.z * s > Math.max(line, bz * s) + 3) p.run = Math.min(p.run, 0.15);
        if (p.run <= dt && p.runZ == null && p.z * s > line) { p.run = 0; p.spotT = 0.9; p.supOf = -1; p.tx = clamp(p.x + (Math.sign(p.x) || 1) * 2.5, -F.HW + 2, F.HW - 2); p.tz = (line - 1) * s; }
        continue;
      }
      // 受けやすい場所を探す
      p.spotT -= dt;
      if (p.sup && o) {
        if (p.spotT <= 0 || p.supOf !== o.id) { p.spotT = m.rng.range(0.25, 0.4); support(m, p, o, ox, oz, s, field); }
        const d = hyp(p.tx - p.x, p.tz - p.z); goTo(m, p, p.tx, p.tz, d > 2 ? 1 : 0.7, p.en > 0.45 && (d > 7 || (d > 2 && (p.sup === 1 || p.sup === 4) && hyp(p.x - ox, p.z - oz) < 7))); // 体力は、受けてから走る分を残しておく
        continue;
      }
      if (p === tm.wide && o && p.spotT <= 0.3) { p.supOf = -1; p.tx = -(Math.sign(ox) || 1) * (F.HW - 2.5); p.tz = clamp(oz * s + 5, -F.HL + 12, Math.max(-F.HL + 12, line - 1)) * s; const d = hyp(p.tx - p.x, p.tz - p.z); goTo(m, p, p.tx, p.tz, d > 3 ? 1 : 0.7, d > 9 && p.en > 0.45); continue; }
      if (p.spotT <= 0) {
        p.spotT = m.rng.range(0.4, 0.7) * (p.y0.roam ? 0.7 : 1); p.supOf = -1;
        baseSpot(m, p, t, bx, bz, spot); taste(p, s, bx, bz, line, spot);
        let best = -99; const cap = bz * s < F.HL - 16 ? Math.max(line + 1, bz * s) : F.HL - 3; // 最終ラインの裏で棒立ちにならない
        for (let i = 0; i < 9; i++) {
          const a = (i / 8) * 6.283, r = i === 0 ? 0 : (p.y0.roam ? 7.5 : 5.2) * (i % 2 ? 1 : 0.6);
          const x = clamp(spot.x + Math.cos(a) * r, -F.HW + 1.5, F.HW - 1.5), z = clamp((spot.z + Math.sin(a) * r) * s, -F.HL + 3, cap) * s;
          const o = m.nearestOpp(x, z, t).d;
          let near = 9;
          for (const q of field) if (q !== p) near = Math.min(near, hyp((q.tx ?? q.x) - x, (q.tz ?? q.z) - z));
          const db = hyp(x - bx, z - bz);
          const sc = Math.min(o, 6) * 0.3 + m.laneSafety(bx, bz, x, z, t) * 1.1 + z * s * 0.03 - (near < 7 ? (7 - near) * 0.3 : 0) - (db < 8 ? (8 - db) * 0.25 : 0) - (i ? 0.15 : 0);
          if (sc > best) { best = sc; p.tx = x; p.tz = z; }
        }
      }
      const far = hyp(p.tx - p.x, p.tz - p.z); goTo(m, p, p.tx, p.tz, far > 5 ? 1 : 0.7, p.y0.eng > 0 && far > 7 && p.en > 0.4);
    }
    return;
  }

  // ---- 守備 ----
  if (tm.had === t) { tm.lostAt = m.time; tm.lostUp = bz * s > -8; } tm.had = 1 - t; // lostUp: 自分のゴール前でなければ、その場で奪い返しに行ける
  const lost = m.time - (tm.lostAt ?? -9), late = lost < Math.min(0.5, lv.lag * 1.8), swarm = way.swarm && lost < way.swarm && tm.lostUp && own && !own.gk && live; // 奪われた直後は、攻めの勢いのまま一瞬戻れない。奪った側の好機になる
  const mood = m.mood[t];
  const mine = t === m.user, user = mine && !m.auto; // user: 指で動かしているチーム
  const goalX = 0, goalZ = -s * F.HL, wv = weaveStep(m, t, own, bx, bz, dt); // wv: つながれて遅れている度合い
  // 一番近い選手がボールへ
  const rest = (p) => way.stay > 0.5 && p.role === 'FW' && bz * s < 0 && !(user && m.isCtrl(p)); // 前に残る役。自陣へ攻めこまれても戻らず、奪った後の出口になる。その分、後ろは1人か2人少ない
  let presser = null, pc = 1e9;
  if (own && (!own.gk || own.foot)) {
    for (const p of field) {
      if (p.stun > 0.2) continue;
      const beaten = (own.z - p.z) * s < 0 ? 4 : 0;
      const c = hyp(p.x - own.x, p.z - own.z) + beaten - (p.presser ? 1.2 : 0) - p.y0.prs + (rest(p) ? 7 : 0);
      if (c < pc) { pc = c; presser = p; }
    }
  } else presser = chaser;
  for (const p of field) p.presser = p === presser;
  const taken = new Set();
  const marks = [];
  for (const p of field) {
    if (p === presser) continue;
    baseSpot(m, p, 1 - t, wv.x, wv.z, spot);
    p.bx = spot.x; p.bz = spot.z; studySpot(st, p, s, bz);
  }
  // 1人が寄せたら、もう1人がその後ろの、空いた側を埋める。残りがゴールに近い相手から順につかまえる
  let cover = null; const cv = m.tm[t].cv || (m.tm[t].cv = { x: 0, z: 0, p: null });
  if (own && !own.gk && presser && live) {
    const gx = -own.x, gz = goalZ - own.z, gd = hyp(gx, gz) || 1, back = Math.min(5 + weaveBack(wv), gd * 0.4), open = clamp((own.x - presser.x) * 0.6, -1.6, 1.6);
    cv.x = own.x + (gx / gd) * back + open; cv.z = own.z + (gz / gd) * back; studyCover(st, s, own, cv); let bd = 11;
    for (const p of field) { if (p === presser || (user && m.isCtrl(p)) || rest(p)) continue; const d = hyp(p.x - cv.x, p.z - cv.z) - (cv.p === p ? 1.5 : 0) + ((own.z - p.z) * s < 0 ? 4 : 0); if (d < bd) { bd = d; cover = p; } }
    if (cover) taken.add(cover);
  }
  cv.p = cover;
  // マーク相手を割り当てる（ゴールに近い相手から）
  const threats = m.players.filter((q) => q.team !== t && !q.gk && !q.out && q !== own && q.z * s < 6 + way.tall * 12).sort((a, c) => a.z * s - c.z * s);
  for (const q of threats) {
    let best = null, bd = 9.5 + way.man * 5;
    for (const p of field) { if (p === presser || taken.has(p) || (rest(p) && q.z * s < 0)) continue; const d = hyp(p.bx - q.x, p.bz - q.z) * 0.6 + hyp(p.x - q.x, p.z - q.z) * 0.4; if (d < bd) { bd = d; best = p; } }
    if (best) { taken.add(best); marks.push([best, q]); }
  }
  for (const p of field) {
    if (p.wall > m.time) { p.dx = p.dz = 0; continue; }
    if (p.follow > m.time && !own && live && m.time - (m.parryAt?.[t] ?? -9) < 1.3) { m.chase(p, 1); continue; } // シュートに詰めた選手は、こぼれ球へ走りきる
    if (p === presser) {
      if (!live) { guardSet(m, p, bx, bz, t); continue; }
      if (own) {
        const aggr = user ? (m.isCtrl(p) ? 0.35 : 0.3) : clamp01(lv.press * (own.z * s < -4 ? 0.85 : 0.35 + m.fx[t].press + Math.max(0, mood) * 0.5)); // 追いかけるときは高い所から寄せる
        m.chase(p, studyPress(st, s, own, aggr)); if (!m.isCtrl(p) && weaveLate(wv, m.time)) { p.dx *= 0.4; p.dz *= 0.4; p.sprint = false; } // 振られた直後は、寄せの1歩目が遅れる
        // AIのスライディング
        if (!m.isCtrl(p) && own.prot <= 0 && p.tackleCd <= 0) {
          const d = hyp(p.x - own.x, p.z - own.z), inBox = Math.abs(p.x) < F.BOXW && p.z * s < -F.HL + F.BOXL;
          const behind = Math.cos(p.h - own.h) > 0.5;
          if (d > 1.1 && d < 2.6 && own.spd > 4.5 && m.rng.chance(dt * 0.9 * lv.press * (inBox ? 0.25 : 1) * (behind ? 0.3 : 1) * (user ? 0.3 : 1))) m.slide(p);
        }
      } else m.chase(p, 1);
      continue;
    }
    // 上級の相手は、受け手より先に触れると見たら、近い選手も迷わずパスを奪いに出る
    if (!own && live && lv.lag < 0.3 && m.passTo && m.passTo.team !== t && interceptOf(m, p).t < interceptOf(m, m.passTo).t) { m.chase(p, 1); continue; }
    if (late && own && live && !m.isCtrl(p) && p !== cover && (own.z - p.z) * s < 12) { p.sprint = false; continue; }
    const mk = marks.find((x) => x[0] === p);
    let x = p.bx, z = p.bz, urgent = false;
    if (mk) {
      const q = mk[1], gx = goalX - q.x, gz = goalZ - q.z, gd = hyp(gx, gz) || 1;
      const tight = (q.z * s < -12 ? 1.1 : 2.2) + (mine ? 0 : m.aid * 1.1 + Math.max(0, mood) * 1.2) + (st.w ? studyLoose(st, s, q) : 0) + weaveLoose(wv); // やさしい相手ほど、離れてついてくる
      const mx = q.x + (gx / gd) * tight + q.vx * 0.25 + (bx - q.x) * 0.06, mz = q.z + (gz / gd) * tight + q.vz * 0.25 + (bz - q.z) * 0.06;
      const w = clamp01(1.15 - hyp(q.x - p.bx, q.z - p.bz) / (13 + way.man * 14));
      x = lerp(x, mx, w); z = lerp(z, mz, w);
      urgent = q.spd > 6 || hyp(x - p.x, z - p.z) > 5;
    }
    // 第2プレス（ユーザーが押している間は味方も寄せる）
    if (user && m.held.press && own && live && !m.isCtrl(p) && p !== cover && p === nearestExcept(field, own, m.ctrl, cover) && hyp(p.x - own.x, p.z - own.z) < 14) { m.chase(p, 0.7); continue; }
    if (swarm && !late && p === near2(field, own, presser, cover, 13) && !m.isCtrl(p)) { m.chase(p, 0.55); continue; } // 失った直後は、3人目まで前へ出て奪い返す。外されると、その後ろが空く
    // 刈り取り役は、1人目でなくても近ければ寄せる
    if (p.y0.hunt && own && !own.gk && live && hyp(p.x - own.x, p.z - own.z) < p.y0.hunt) { m.chase(p, 0.5); continue; }
    // 負けている終盤は、2人目も奪いに来る
    if (mood > 0.4 && own && !own.gk && live && p === nearestExcept(field, own, presser) && hyp(p.x - own.x, p.z - own.z) < 11) { m.chase(p, 0.5 * mood); continue; }
    if (p === cover && live && st.w && studyPair(st, s, own, p)) { m.chase(p, 0.45); continue; }
    if (p === cover) { x = cv.x; z = cv.z; urgent = hyp(x - p.x, z - p.z) > 2.5; }
    // 抜かれたら全力で戻る
    if ((bz - p.z) * s < -2 && live) urgent = true;
    goTo(m, p, x, z, 1, urgent);
    if (!live) guardSet(m, p, bx, bz, t, true);
  }
}
function nearestExcept(field, o, ex, ex2) {
  let b = null, bd = 99;
  for (const p of field) if (p !== ex && p !== ex2) { const d = hyp(p.x - o.x, p.z - o.z); if (d < bd) { bd = d; b = p; } }
  return b;
}
// 相手のセットプレー中は近寄りすぎない
function guardSet(m, p, bx, bz, t, only) {
  const d = hyp(p.x - bx, p.z - bz);
  if (!only) goTo(m, p, p.bx ?? p.x, p.bz ?? p.z, 0.8);
  if (d < 3.6) { p.dx = ((p.x - bx) / (d || 1)) * 4; p.dz = ((p.z - bz) / (d || 1)) * 4; }
}

const value = (x, z, s) => { const D = hyp(x * 0.8, F.HL - z * s); return Math.exp(-D / 26); };

// シュートの入りそうな度合い
export function shotValue(m, p) {
  const s = m.dir(p.team), D = hyp(p.x, F.HL - p.z * s);
  if (D > 27 || p.z * s < 2) return 0;
  const a = Math.abs(Math.atan2(F.GW - p.x, F.HL - p.z * s) - Math.atan2(-F.GW - p.x, F.HL - p.z * s));
  let v = clamp01(1.22 - D / 23) * clamp01(a / 0.42);
  for (const q of m.players) {
    if (q.team === p.team || q.gk || q.out) continue;
    const { d, t } = segDist(q.x, q.z, p.x, p.z, 0, s * F.HL);
    if (t > 0.03 && t < 0.9 && d < 0.95) v *= 0.42; // 道をふさがれている
  }
  return v;
}

export function carrierAI(m, p, dt) {
  const s = m.dir(p.team), lv = m.lv(p.team), r = m.rng, fx = m.fx[p.team], W = wayNow(m, p.team), mood = m.mood[p.team], up = Math.max(0, mood), hold = Math.max(0, -mood);
  if (p.state !== 'run' && p.state !== 'trap') { p.dx = p.dz = 0; return; }
  if (p.pend) return;
  const no = m.nearestOpp(p.x, p.z, p.team, true), press = no.d;
  // 前で構えて待たれると、はたく先を探しながら足元で持ち、ときどき大きく押し出して抜きにくる。突っこんでくる相手には、さっとはたく
  const faced = no.p ? m.facedBy(no.p, p) : 0;
  const jam = m.jam(p);
  if (p.think <= 0) {
    if (jam > 0 && p.jamN !== m.gotAt && r.chance(0.75 * jam)) { p.jamN = m.gotAt; p.think = r.range(0.35, 0.6); steer(m, p, s); return; } // 慌てて出しどころを見失う。持つたびに1度だけ
    if (faced > 0.4 && m.time > (p.pushT || 0) + 0.45) p.pushT = r.chance(0.4) ? m.time + r.range(0.45, 0.7) : p.pushT;
    p.think = lv.think * (1 - up * 0.25) * r.range(0.7, 1.3) + (press > 2.5 ? 0.12 : 0);
    p.holdT = (p.holdT || 0) + 1;
    const D = hyp(p.x, F.HL - p.z * s);
    // 必殺
    if ((p.team !== m.user || m.auto) && m.user >= 0 && m.gauge[p.team] >= 1 && D < 25 && D > 9 && p.z * s > 8 && press > (fx.gauge > 1.2 ? 0.7 : 1) && r.chance(0.3 * fx.gauge)) { m.startZone(p); return; }
    const sv = shotValue(m, p) * r.range(0.8, 1.2) * (1 + (lv.bold || 0) + fx.bold + up * 0.3 - hold * 0.2); // bold: 打ちたがり
    let bestV = 0.42 + 0.42 * clamp01((press - 0.9) / 3.2) + (p.z * s) * 0.004, act = 'drib', arg = null, kind = 'ground';
    // 前が空いていれば運ぶ
    let ahead = 9;
    for (const q of m.players) if (q.team !== p.team && !q.out && !q.gk) { const dx = q.x - p.x, dz = (q.z - p.z) * s; if (dz > -0.5 && Math.abs(dx) < 2.2 + dz * 0.25) ahead = Math.min(ahead, hyp(dx, dz)); }
    bestV += (p.y0.rise && p.z * s < 4 && ahead > 4 ? 0.2 : 0) + faced * 0.3 * Math.min(1, lv.press) + clamp01((ahead - 2) / 7) * 0.28 - fx.short - hold * 0.12;
    // 遠い・寄せられているときは無理に打たず、もう一歩運ぶか味方を使う。前が空いた決定力のある選手だけ、たまに遠くから狙う
    const wait = D < 9 ? -0.12 : (D - 12) * 0.025 + (press < 1.6 ? 0.1 : 0), far = D > 17 && press > 2.4 && sv > 0.05 && r.chance(0.06 * (fx.far + up * 4) * clamp01((p.st.sht - 55) / 30));
    if (far || (sv > 0.27 + r.range(0, 0.22) + wait && sv * 1.7 > bestV * 0.85)) {
      const g = m.gkOf(1 - p.team);
      let side = g.x > p.x * 0.3 + 0.2 ? -1 : g.x < p.x * 0.3 - 0.2 ? 1 : r.pick([-1, 1]);
      if (r.chance(0.25)) side = -side;
      const pw = clamp(0.32 + D / 38 + r.range(-0.1, 0.12), 0.2, 0.86);
      p.pend = { t: 0.08, fn: () => m.shoot(p, pw, 0, 0, { x: side * (F.GW - r.range(0.5, 1.2)), curl: undefined, ...pickFinish(m, p, g) }) };
      return;
    }
    const v0 = value(p.x, p.z, s), ahead1 = 1 + up * 0.4 - hold * 0.6, nz = 0.15 * lv.err * lv.err; // やさしい相手ほど、塞がれた味方へ出してしまう
    for (const q of m.players) {
      if (q.team !== p.team || q === p || q.out) continue;
      const lx = q.x + q.vx * 0.6, lz = q.z + q.vz * 0.6, d = hyp(lx - p.x, lz - p.z);
      if (d < 4 || d > 36) continue;
      const open = clamp01((m.nearestOpp(lx, lz, p.team).d - 0.8) / 4.5), adv = (value(lx, lz, s) - v0) * 2.2 * ahead1;
      const safe = m.laneSafety(p.x, p.z, lx, lz, p.team);
      const back = q.gk ? -0.45 : q.y0.hub;
      let v = safe * (0.4 + 0.3 * open + adv) - (1 - safe) * 0.85 + back + laneBias(W, q) - Math.max(0, d - 20) * 0.02 + (1 - clamp01(press / 3)) * 0.2 * safe;
      // 走り込みへのスルーパス
      if (q.run > 0.25 && !q.box && !(q.cue > 0) && q.rk !== 'come' && (q.z - p.z) * s > 0 && d < 24) { const tz = lz + s * 6, sf = m.laneSafety(p.x, p.z, lx, tz, p.team); const vt = sf * (0.62 + adv + 0.2 + fx.through) - (1 - sf) * 0.4; if (vt > v) { v = vt; if (v * r.range(1 - nz, 1 + nz) > bestV) { bestV = v; act = 'pass'; arg = q; kind = 'through'; } continue; } }
      if (d > 16 && safe < 0.4 && open > 0.85) { const vl = 0.16 + open * 0.22 + adv * 0.42; if (vl > v) { v = vl; if (v * r.range(1 - nz, 1 + nz) > bestV) { bestV = v; act = 'pass'; arg = q; kind = 'lob'; } continue; } }
      if (v * r.range(1 - nz, 1 + nz) > bestV) { bestV = v; act = 'pass'; arg = q; kind = 'ground'; }
    }
    // サイドの深い所: キーパーが折り返しを消しに出ていれば、空いたニアへ打つ
    if (nearOpen(m, p, m.gkOf(1 - p.team)) && r.chance(0.55)) { p.pend = { t: 0.08, fn: () => m.shoot(p, 0.45, 0, 0, { x: Math.sign(p.x) * (F.GW - r.range(0.5, 1)) }) }; return; }
    // サイド深くからのクロス
    if (Math.abs(p.x) > 9 && p.z * s > F.HL - 13 - W.early * 7) {
      const c = m.players.filter((q) => q.team === p.team && !q.gk && q !== p && !q.out && Math.abs(q.x) < 7 && q.z * s > F.HL - 14 - W.early * 2);
      const way = laneOf(p, s); if (c.length && r.chance(way === 'out' ? 0.75 : way === 'in' ? 0.4 : 0.55)) { act = 'pass'; arg = r.pick(c); kind = m.laneSafety(p.x, p.z, arg.x, arg.z, p.team) > 0.55 ? 'ground' : 'lob'; if (kind === 'lob') m.cross = true; }
    }
    // 自陣で囲まれたら蹴り出す
    if (p.z * s < -F.HL + 14 && press < 1.6 && act === 'drib') { act = 'pass'; kind = 'lob'; arg = null; }
    if (act === 'pass') { const q = arg; p.pend = { t: 0.05, fn: () => { if (kind === 'lob' && q && m.cross !== false && Math.abs(p.x) > 9 && p.z * s > F.HL - 13) m.cross = true; m.pass(p, q ? 0 : -Math.sign(p.x) * 0.3, q ? 0 : s, kind, q); } }; return; }
    if (dodgeKeeper(m, p, m.gkOf(1 - p.team))) { const a = p.h + (r.chance(0.5) ? 0.8 : -0.8); m.feint(p, Math.sin(a), Math.cos(a)); } // 出てきたキーパーを切り返す
    // かわす
    if (press < 2 && no.p && (no.p.z - p.z) * s > -0.3 && p.feint < -0.8 && r.chance(0.02 + p.st.fnt / 350 + fx.feint + m.rash(no.p, p) * 0.3)) { const [x, z] = aiTurn(m, p, no.p, feintSide(m, p, no.p)); m.feint(p, x, z); }
    steer(m, p, s);
  }
  const v = m.vmax(p) * (faced > 0.4 && m.time > (p.pushT || 0) ? 0.72 : press < 3 || p.sprintT ? 1.15 : 1);
  p.dx = Math.sin(p.dirA ?? 0) * v; p.dz = Math.cos(p.dirA ?? 0) * v; p.sprint = v > m.vmax(p) * 1.05 && p.en > 0.15;
}
function steer(m, p, s) {
  const st = laneOf(p, s), tx = clamp(p.x * (st === 'in' ? (p.z * s > 4 ? 0.2 : 0.7) : st === 'out' ? (p.z * s > F.HL - 11 ? 0.3 : 1.05) : p.z * s > F.HL - 16 ? 0.2 : 0.75), -16, 16), base = Math.atan2(tx - p.x, s * F.HL - p.z);
  let best = 1e9, ba = base;
  for (let i = -6; i <= 6; i++) {
    const a = base + i * 0.3, sx = Math.sin(a), sz = Math.cos(a);
    let c = Math.abs(i) * 0.075 + Math.abs(wrapAngle(a - p.h)) * 0.1;
    for (const q of m.players) {
      if (q.team === p.team || q.out) continue;
      const dx = q.x + q.vx * 0.3 - p.x, dz = q.z + q.vz * 0.3 - p.z, d = hyp(dx, dz);
      if (d > 7.5) continue;
      const w = wrapAngle(Math.atan2(dx, dz) - a);
      c += (1 - d / 7.5) * Math.exp(-(w * w) / 0.32) * 1.35;
    }
    const ex = p.x + sx * 4, ez = p.z + sz * 4;
    if (Math.abs(ex) > F.HW - 1) c += (Math.abs(ex) - F.HW + 1) * 0.5;
    if (Math.abs(ez) > F.HL - 1) c += (Math.abs(ez) - F.HL + 1) * 0.6;
    if (c < best) { best = c; ba = a; }
  }
  p.dirA = ba;
}
