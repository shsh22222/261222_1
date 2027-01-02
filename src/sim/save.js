// 自分のゴールへ飛んでくる球を、自分の手で止める場面。
// 流れの中で枠に飛んだ球は必ずここを通すので、「触れないまま失点」が起きない。
import { clamp, clamp01, lerp, hyp, damp } from '../core/math.js';
import { F, BR } from './ball.js';

// 難しさごと: time=球が届くまでの実時間 r=グローブの大きさ mark=着弾点が見え始める時点(飛行の割合) self=体の近くに来た球を、指が間に合わなくてもキーパーが自分で止める率（遠いほど下がる）
export const SAVE = [
  { time: 1.5, r: 1.1, mark: 0.12, self: 0.96 },
  { time: 1.2, r: 0.86, mark: 0.3, self: 0.86 },
  { time: 1.12, r: 0.8, mark: 0.33, self: 0.72 },
  { time: 1.04, r: 0.73, mark: 0.37, self: 0.6 },
  { time: 0.98, r: 0.7, mark: 0.4, self: 0.53 },
  { time: 0.92, r: 0.69, mark: 0.43, self: 0.48 },
  { time: 0.86, r: 0.67, mark: 0.46, self: 0.42 },
];
const NEAR = [1.3, 0.95, 0.85, 0.75, 0.68, 0.62, 0.58]; // キーパーが必ず取る横幅
const P = [];

// ゴール線を越える場所と時刻
function crossing(m, gz, s) {
  const b = m.ball; b.predict(P, 27, m.wet);
  let px = b.x, py = b.y, pz = b.z;
  for (let i = 0; i < P.length / 3; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    if ((z - gz) * s >= 0) { const u = (gz - pz) / (z - pz || 1); return { x: lerp(px, x, u), y: lerp(py, y, u), t: (i + u) / 30 }; }
    px = x; py = y; pz = z;
  }
  return null;
}

// 毎コマ: このままだと入る球を見つけたら、止める場面に切り替える
export function watchShot(m) {
  if (m.user < 0 || m.auto || m.phase !== 'play' || m.owner || m.o.autoSave || !m.last) return;
  const s = -m.dir(m.user), gz = s * F.HL, b = m.ball, v = b.vz * s, left = (gz - b.z) * s;
  if (v < 1.5 || left <= 0.15 || left > v * 0.62 + 0.5) return;
  const g = m.gkOf(m.user), c = crossing(m, gz, s);
  if (g.out || !c || c.t > 0.6 || Math.abs(c.x) > F.GW - BR || c.y > F.GH - BR) return;
  // 体の近くの球・ゆるい球・直前に止めたばかりのときは、キーパーが必ず取る。場面の数を抑え、「触れない失点」も作らない
  const dx = c.x - g.x, sp = hyp(b.vx, b.vz), D = Math.abs(dx);
  if (g.sure) { if (Math.abs(g.sure.x - c.x) < 0.5) { g.sure.until = m.time + c.t + 0.1; if (g.state !== 'dive') g.x = damp(g.x, c.x, 5, 1 / 60); return; } g.sure = null; }
  const soon = m.time - (m.saveEnd ?? -99) < 12, back = m.last.team === m.user && m.passTo === g;
  if (hyp(dx, g.z - gz) < 6 && ((D < NEAR[m.level] && c.y < 1.9) || (sp < 9 && D < 2.6) || back || (soon && m.time - m.saveEnd > 0.7 && D < 2 && c.y < 2.1))) { g.sure = { x: c.x, dx, sp, until: m.time + c.t + 0.1 }; return; }
  beginSave(m, c, s);
}

function beginSave(m, c, s) {
  const g = m.gkOf(m.user), L = SAVE[m.level], gs = clamp01((g.st.ran + m.mine + m.fx[g.team].gk + g.k.gk) / 100), again = m.time - (m.saveEnd ?? -9) < 0.7;
  const shooter = m.last.team !== m.user ? m.last : m.shotBy || m.last;
  // 遠くからの球ほど見やすく、届きやすい
  const far = clamp01((hyp(shooter.x - c.x, shooter.z - s * F.HL) - 9) / 16);
  // 立っている所のほうが球に近ければ、そこから動かさない。中央へ戻したせいで正面の球が遠くなるのを防ぐ
  const mid = clamp(g.x * 0.45, -1.3, 1.3), at = Math.abs(g.x - c.x) < Math.abs(mid - c.x) ? clamp(g.x, -2.4, 2.4) : mid, D = Math.abs(at - c.x);
  // 指が間に合わなくても、体の近くの球にはキーパーが自分で手を出す。1mなら大半、2mで2割ほど、隅は指しだい
  const auto = m.rng.chance(clamp01(L.self * (clamp(1.45 - D * 0.62, 0.05, 1) + far * 0.2) * (0.75 + gs * 0.35) * (c.y > 1.8 ? 0.8 : 1)));
  m.phase = 'special'; m.pt = 0; m.set = null; m.queue = null;
  g.x = at; g.z = s * (F.HL - 0.55); g.vx = g.vz = g.dx = g.dz = 0; g.react = null; m.setState(g, 'run'); g.h = Math.atan2(m.ball.x - g.x, m.ball.z - g.z); g.face = null;
  const aim = (m.saveAim = again && m.saveAim ? { ...m.saveAim } : { x: g.x, y: 1.05 });
  m.special = { kind: 'shot', mode: 'save', team: 1 - m.user, shooter, stage: 'cut', rt: again ? 1 : 0, ft: 0, T: Math.max(0.05, c.t), cross: { x: c.x, y: c.y }, block: 0.7, aim0: aim, slow: clamp(c.t / L.time, 0.03, 0.62), mark: L.mark * (1 - far * 0.6), gk: { user: true, r: lerp(0.84, 1.06, gs) * L.r * m.fx[g.team].hand * (1 + far * 0.3), auto } };
  m.ts = 0.03;
  for (const p of m.players) p.special = 0;
  if (!again) m.cut();
  m.ev('incoming', { p: shooter, again });
}

// 実時間: 視点が切り替わって一拍おいてから球が動き出す。止めたあとも結果を少し見せる
export function saveReal(m, S) {
  if (S.stage === 'cut' && S.rt > 0.34) { S.stage = 'fly'; S.rt = 0; m.ts = S.slow; }
  else if (S.stage === 'done' && S.rt > 0.55) { m.saveEnd = m.time; m.endSpecial(false); }
}

export function saveSim(m, S, dt) {
  for (const q of m.players) if (!q.gk) { q.dx *= 0.985; q.dz *= 0.985; }
  if (S.stage === 'done') { const g = m.gkOf(m.user); g.dx = g.dz = 0; return; }
  S.ft += dt;
  // 指を触れていないときは、キーパーが自分で手を伸ばす
  if (m.saveAim === S.aim0 && S.stage === 'fly') {
    const u = clamp01((S.ft / S.T - 0.3) / 0.45), c = S.cross, off = S.gk.auto ? 0 : (S.gk.r + 0.45) * (c.x > 0 ? -1 : 1), a = S.aim0;
    a.x = lerp(a.x, c.x + off, u * 0.2); a.y = lerp(a.y, c.y, u * 0.2);
  } else if (S.gk.auto && S.stage === 'fly' && S.ft > S.T * 0.72) { const a = m.saveAim, c = S.cross; m.saveAim = { x: lerp(a.x, c.x, 0.3), y: lerp(a.y, c.y, 0.3) }; } // 指がずれていても、最後はキーパーが自分で手を伸ばす
  m.specialKeeper(dt);
  if (S.ft > S.T + 0.3) finishSave(m);
}

export function finishSave(m) { const S = m.special; if (!S || S.stage === 'done') return; S.stage = 'done'; S.rt = 0; m.ts = 0.4; }
