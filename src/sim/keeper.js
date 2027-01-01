// ゴールキーパー
import { clamp, clamp01, lerp, hyp, segDist } from '../core/math.js';
import { F, BR } from './ball.js';
import { interceptOf } from './ai.js';
import { finishSave } from './save.js';
import { bite, leanOf, stance, tell, wide, wingStance } from './duel.js';

const go = (m, g, x, z, k) => { const ex = x - g.x, ez = z - g.z, d = hyp(ex, ez); if (d < 0.08) { g.dx = g.dz = 0; return; } const v = Math.min(m.vmax(g) * k, d * 7); g.dx = (ex / d) * v; g.dz = (ez / d) * v; };

// 遠くから打たれたか 0..1。遠い球は見る時間があるので、やさしい相手のキーパーでも落ち着いて止める
const far = (m) => (m.time - m.shotAt < 2.5 ? clamp01(((m.shotD || 0) - 15.5) / 8) : 0);
// 難易度を含めた、このキーパーの腕前 0..1
const skill = (m, g, k = 'gk') => clamp01((g.st[k] + lerp(g.team === m.user ? m.mine : m.lv(g.team).keeper, Math.max(6, m.lv(g.team).keeper), far(m)) + m.fx[g.team].gk + g.k.gk) / 100);
// 自分のチームは、決定力の高い選手のシュートほど、相手キーパーに読まれにくい（決定力72を基準にする）
const edge = (m, g) => (m.shotBy && m.shotBy.team === m.user && g.team !== m.user ? clamp((m.shotBy.st.fin - 72) * 0.008, -0.05, 0.16) + m.shotBy.k.edge + (m.shotTrick || 0) : 0) - (g.k.rush && m.time - m.shotAt < 1 && (m.shotD || 99) < 10 ? 0.1 : 0);
// 打たれた瞬間に呼ばれる。構えて読めていれば蹴ると同時に動き、読めなければ見てから動く（至近距離はこの読みで決まる）
export function keeperReact(m, g, o = null) {
  const gs = clamp01(skill(m, g, 'ref') - edge(m, g)), see = lerp(0.297, 0.167, gs) + m.lv(g.team).react * (1 - far(m)) + m.rng.range(0, 0.06);
  // 見慣れた側へ来れば早く、逆なら遅れる
  const side = o ? Math.sign(o.x - g.x) * leanOf(m, g) * gs : 0;
  g.react = { at: m.time + (m.rng.chance(clamp01((gs - 0.33) * 0.7 + side * 0.22)) ? 0.04 : see - Math.min(0, side) * 0.12) };
  if (o) tell(m, 1 - g.team, m.shotInfo?.fl === 'chip' ? 'chip' : o.x > 0 ? 'R' : 'L');
}

export function keeperAI(m, g, dt) {
  const s = m.dir(g.team), gz = -s * F.HL, b = m.ball, gs = skill(m, g);
  g.face = null;
  if (m.owner === g) {
    if (m.phase !== 'play') return;
    g.holdT += dt; // 取った瞬間から数える。倒れて取ったときは、起き上がる時間も含む
    if (g.state === 'dive') return;
    g.dx = g.dz = 0; g.face = Math.atan2(0, s);
    if (!g.foot && g.state !== 'hold') { m.setState(g, 'hold'); g.upAt = m.time; }
    if (g.toss) { const f = g.toss; g.toss = null; f(); return; }
    const user = m.isUser(g), H = m.held, wait = g.holdMax || (g.holdMax = user ? 1.6 : m.rng.range(0.7, 1.2));
    if (g.foot) { // 足もとの球は、寄せられる前に蹴る。奪われての失点はない
      const near = m.nearestOpp(g.x, g.z, g.team).d < 3.2; if (g.holdT > 0.15 && (near || g.holdT > wait)) distribute(m, g, s, near);
    } else if (g.holdT > wait && m.time - g.upAt > 0.3 && !(user && g.holdT < 3 && ['pass', 'through', 'shoot'].some((k) => H[k] >= m.time - g.holdT))) distribute(m, g, s); // ボタンを押してねらっている間は待つ
    return;
  }
  g.holdT = g.holdMax = g.upAt = 0; g.foot = false; g.toss = null;
  if (g.state === 'dive' || g.state === 'fall') return;
  if (g.state === 'hold') m.setState(g, 'run');
  g.dx = g.dz = 0;
  g.face = Math.atan2(b.x - g.x, b.z - g.z);
  if (m.phase === 'set' && m.set && m.set.taker === g) return;

  // 枠に飛んでくる球を察知
  const toward = !m.owner && b.vz * -s > 7 && m.passTo !== g; // 味方の戻しには飛ばない
  if (toward) {
    const L = crossing(m, gz, -s); // ゴール線での到達点。前に出ていると、頭上を越えて枠に落ちる球を見誤るため
    if (L && Math.abs(L.x) < F.GW + 0.7 && L.y < F.GH + 0.5) {
      if (!g.react) keeperReact(m, g);
      if (m.time < g.react.at) return;
      const c = crossing(m, g.z, -s) || L, need = Math.abs(c.x - g.x);
      // 早く飛ぶと、球が来る前に落ちてしまう。時間があるうちは足を運び、高い球はゴール前まで下がる
      if (c.t > 0.42) { const back = c.y > 2 && Math.abs(g.z - gz) > 2.2; go(m, g, c.x, c.y > 2 ? gz + s * 0.5 : g.z, back ? 0.42 : 0.6); return; } // 出ていたときは、下がりながらになるので遅い
      if (need > 0.62 || c.y > 2.0 || (c.y < 0.5 && need > 0.35)) {
        // 速い球ほど、見ている時間が短いほど、来る所を読み違える
        const e = lerp(0.6, 0.2, clamp01(skill(m, g, 'ran') - edge(m, g))) * clamp((hyp(b.vx, b.vz) - 10) / 14, 0.1, 1.5) * clamp(1.3 - (m.time - m.shotAt), 0.3, 1);
        m.dive(g, c.x + m.rng.gauss() * e, c.y + m.rng.gauss() * e * 0.6, Math.max(0.1, c.t));
        g.react = null;
      } else go(m, g, c.x, g.z, 0.9);
      return;
    }
  } else g.react = null;

  const own = m.owner, inBox = (x, z) => Math.abs(x) < F.BOXW && z * -s > F.HL - F.BOXL;
  // こぼれ球に飛び出す
  // 浮いたクロスには、近くに落ちるときだけ、ときどき飛び出す
  let stay = false;
  if (!own && m.passKind === 'cross' && m.last && m.last.team !== g.team && m.passFrom && b.y > 0.9) {
    if (g.crossAt !== m.passAt) { g.crossAt = m.passAt; g.crossGo = m.rng.chance(0.22 + skill(m, g, 'rsh') * 0.38); }
    const it = interceptOf(m, g); stay = !g.crossGo || Math.abs(it.x) > 4.2 || (it.z - gz) * s > 4.4;
  }
  if (!own && !stay && m.phase === 'play') {
    const it = interceptOf(m, g);
    if (inBox(it.x, it.z)) {
      let opp = 9; for (const q of m.players) if (q.team !== g.team && !q.out) opp = Math.min(opp, interceptOf(m, q).t);
      if (it.t < opp - 0.08 + (g.y0.out - 1) * 0.3 || (it.d < 3 && it.t < opp + 0.1)) { go(m, g, it.x, it.z, 1.15); return; }
    }
  }
  if (m.passFrom && m.passFrom.team !== g.team && m.passAt !== g.sawPass) { g.sawPass = m.passAt; const f = m.passFrom, q = m.passTo; if (q && wide(f.x, f.z, -s) && Math.abs(q.x) < 7) tell(m, f.team, 'wing'); }
  if (own && own.team !== g.team && wide(b.x, b.z, -s)) { const [x, d] = wingStance(m, g, own, gs); go(m, g, Math.sign(b.x) * x, gz + s * d, 0.8); return; } // ニアを消すか、折り返しを消すか
  // 1対1で間合いを詰める
  const D = hyp(b.x, b.z - gz);
  let out = clamp(D * 0.11 * g.y0.out, 0.7, 4.2 * g.y0.out);
  if (own && own.team !== g.team && D < 15 && Math.abs(b.x) < 11) {
    let cover = false;
    for (const q of m.players) if (q.team === g.team && !q.gk && !q.out && hyp(q.x - b.x, q.z - b.z) < 2.4 && (q.z - b.z) * -s > -0.3) cover = true;
    if (!cover) out = stance(m, g, own, D, gs);
    const d = hyp(g.x - b.x, g.z - b.z);
    if (bite(m, g, own, d)) return;
    if (d < 1.35 && own.prot <= 0 && own.feint <= 0 && m.rng.chance(dt * 5 * (0.5 + skill(m, g, 'rsh')))) {
      own.stun = 0.6; own.cd = 0.8; own.pend = null; take(m, g); m.setLast(g); m.passTo = null; m.prevPass = null;
      g.s.sv++; m.stats[g.team].save++; m.ev('save', { p: g, k: 'smother' });
      return;
    }
  }
  const ux = b.x / (D || 1), uz = (b.z - gz) / (D || 1);
  const lean = own && own.team !== g.team && D < 24 ? leanOf(m, g) * gs * 0.6 : 0;
  go(m, g, clamp(ux * out * 1.05 + lean, -F.GW + 0.4, F.GW - 0.4), gz + uz * out, g.plan === 'rush' && out > 2 ? 1 : 0.75);
}

function crossing(m, z, s) {
  const P = m.pred, n = P.length / 3, b = m.ball;
  let px = b.x, py = b.y, pz = b.z;
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], nz = P[i * 3 + 2];
    if ((pz - z) * s < 0 && (nz - z) * s >= 0) { const u = (z - pz) / (nz - pz || 1); return { x: lerp(px, x, u), y: lerp(py, y, u), t: (i + u) / 30 }; }
    px = x; py = y; pz = nz;
  }
  return null;
}

// 球を持つ。foot は味方が戻した球で、手では扱えない
function take(m, g, foot = false) { m.owner = g; g.holdT = 0; g.holdMax = 0; g.toss = null; g.foot = foot; g.upAt = m.time; }
// ボタンで出す。倒れているときは、起き上がったらすぐ出す
export function keeperOut(m, g, a, hold, d) {
  const s = m.dir(g.team), kind = a === 'shoot' || (a === 'pass' && hold > 0.32) ? 'lob' : a === 'through' ? a : 'ground'; let to = a === 'shoot' ? null : m.pickTarget(g, d.x, d.z, kind);
  if (a === 'shoot') { let bv = -9; for (const q of m.mates(g)) { const e = hyp(q.x - g.x, q.z - g.z) || 1, v = Math.min(6, m.nearestOpp(q.x, q.z, g.team).d) * 0.1 + Math.min(34, (q.z - g.z) * s) * 0.03 + ((d.x * (q.x - g.x) + d.z * (q.z - g.z)) / e) * 0.8; if (v > bv) { bv = v; to = q; } } }
  g.toss = () => send(m, g, d.x, d.z || s, kind, to);
}
function send(m, g, dx, dz, kind, to) {
  const foot = g.foot; g.foot = false; g.holdMax = 0; g.toss = null; g.state = 'run'; if (!foot) m.ball.y = 0.4;
  m.pass(g, dx, dz, kind, to);
  if (!foot) m.setState(g, 'throw', 0.35);
}

function distribute(m, g, s, hurry = false) {
  let best = null, bv = 0.3;
  for (const q of m.players) {
    if (q.team !== g.team || q === g || q.out) continue;
    const d = hyp(q.x - g.x, q.z - g.z), o = m.nearestOpp(q.x, q.z, g.team).d;
    const v = m.laneSafety(g.x, g.z, q.x, q.z, g.team) * clamp01(o / 5) + (q.z - g.z) * s * 0.006 - (d > 30 ? 0.5 : 0);
    if (v > bv) { bv = v; best = q; }
  }
  send(m, g, 0, s, !hurry && best && m.rng.chance(0.72) ? 'ground' : 'lob', best);
}

// ボールとキーパーの接触。触ったら true
export function keeperContact(m, ox, oy, oz) {
  const b = m.ball, S = m.special;
  for (let t = 0; t < 2; t++) {
    const g = m.gkOf(t);
    const s = m.dir(t), gs = skill(m, g, 'hnd'), sure = !S && g.sure && t === m.user;
    // やさしい球は任されたキーパーが必ず取る（取りこぼしによる「触れない失点」を作らない）
    if (sure) {
      if (m.time > g.sure.until) g.sure = null;
      else if ((g.z - b.z) * -s <= 0.1 && (g.z - oz) * -s > -1 && (-s * F.HL - b.z) * -s > -0.6) { const c = g.sure; g.sure = null; b.z = g.z + s * 0.2; b.y = Math.max(BR, b.y); g.x = lerp(g.x, b.x, 0.6); save(m, g, c.sp < 21 || Math.abs(c.dx) < 0.6, s, c.dx, 14); return true; }
    }
    if (g.cd > 0 && !S) { continue; }
    if (S && (S.team === t)) continue;
    // ユーザーの手で止める場面。球がゴール線を越える瞬間に決める。直前に一度でも輪に重なっていれば止まる
    if (S && S.gk && S.gk.user) {
      if (S.gk.checked) return false;
      const a = m.saveAim || { x: 0, y: 1 }, c = S.cross, left = (-s * F.HL - b.z) * -s, d = hyp(a.x - c.x, (a.y - c.y) * 0.9);
      if (S.ft >= S.T * 0.9 || left < 0.6) { S.gk.best = Math.min(S.gk.best ?? 9, d); const e = segDist(c.x, c.y, g.x, 0.95, clamp(a.x, g.x - 0.9, g.x + 0.9), clamp(a.y, 0.4, 1.7)).d; if (e < 0.36 && S.kind === 'shot') S.gk.body = true; } // body: 手には当たらなくても、体の幅に来た球（流れの中だけ。PKと強襲は指しだい）
      if (left > 0.06) return false;
      S.gk.checked = true;
      const k = S.gk.auto || S.gk.body ? Math.min(S.gk.best, S.gk.r * 0.8) : S.gk.best; S.off = k - S.gk.r;
      m.ev('savetry', { d: k, r: S.gk.r });
      if (k < S.gk.r && Math.abs(c.x) < F.GW + 0.2 && c.y < F.GH + 0.2) { b.x = c.x; b.y = c.y; b.z = -s * (F.HL - 0.25); save(m, g, k < S.gk.r * (m.level < 2 ? 0.55 : 0.42), s, c.x - g.x, 26); return true; }
      return false;
    }
    // 相手キーパーの特別な場面。止めるかどうかは蹴った瞬間に決めてある
    if (S && S.gk && S.gk.ok != null) {
      if (S.gk.checked || S.ft < S.T * 0.86) return false;
      S.gk.checked = true;
      const c = S.cross;
      if (S.gk.ok && Math.abs(c.x) < F.GW + 0.1 && c.y < F.GH + 0.1) { b.x = c.x; b.y = c.y; save(m, g, m.rng.chance(0.45 - Math.abs(c.x) * 0.1), s, c.x - g.x, 26); return true; }
      return false;
    }
    if (m.last === g && m.time - (g.relAt || -9) < 0.4) continue;
    const dive = g.state === 'dive' && g.t < g.dur + 0.35;
    const { d, t: u } = segDist(g.x, g.z, ox, oz, b.x, b.z);
    if (d > 2.4) continue;
    const y = lerp(oy, b.y, u), x = lerp(ox, b.x, u), sp = hyp(b.vx, b.vz);
    if (y > 2.75) continue;
    let hit = false, off = 0;
    if (dive) {
      if (d > 1.6) continue;
      // 胴体から手先までの線分との距離（横x高さ）
      const k = clamp01(g.t / Math.max(0.12, g.dur)), hx = g.x + g.v3 * 1.05 * k, hy = lerp(1.1, g.v4, k), bx0 = g.x - g.v3 * 0.2, by0 = lerp(0.9, 0.45 + g.v4 * 0.25, k);
      const L = segDist(x, y, bx0, by0, hx, hy);
      const R = 0.3 + skill(m, g, 'ran') * 0.13;
      const dz = Math.abs(lerp(oz, b.z, u) - g.z);
      if (L.d < R && dz < 0.9) { hit = true; off = L.d / R + L.t * 0.5; }
      else if (Math.abs(x - g.x) < 0.42 && y < 1.75 && dz < 0.7) { hit = true; off = 0.5; }
    } else {
      const R = m.owner ? 0 : 0.62;
      if (d < R && y < 2.35) { hit = true; off = d / R * 0.6 + (y > 1.9 ? 0.3 : 0); }
    }
    if (!hit) continue;
    // 味方がねらって戻した球は、手で取れない。足で受けて、時計も止まらない
    if (!S && m.passTo === g && m.last && m.last.team === t && m.last !== g) {
      take(m, g, true); if (dive) m.setState(g, 'run');
      m.setLast(g); m.passTo = null; m.passFrom = null; m.prevPass = null; m.ev('back', { p: g }); if (m.isUser(g)) m.setCtrl(g); if (m.isUser(g) && m.queue && m.queue.t > m.time) { const q = m.queue; m.queue = null; keeperOut(m, g, q.k, 0, q); } // 来る前に押しておくと、すぐ出す
      return true;
    }
    // 反応が間に合わない至近弾はすり抜けることもある
    if (!sure && sp > 14 && !dive && m.time - m.shotAt < 0.5 && m.rng.chance(clamp01((sp - 14) / 40) * (1.1 - gs))) { g.cd = 0.4; continue; }
    if (!sure && sp > 17 && m.last && m.last.team !== t && m.rng.chance((0.05 + (1 - gs) * 0.15) * clamp01((sp - 16) / 8) * (m.time - m.shotAt < 0.7 ? 1 : 0.3))) { g.cd = 0.4; b.vx *= 0.7; b.vz *= 0.7; m.predTick = 0; continue; } // 弾いたが入る
    save(m, g, m.rng.chance(clamp(1.32 - sp / 26 - off * 0.32 + gs * 0.25, 0.04, 1)), s, x - g.x, sp);
    return true;
  }
  return false;
}

function save(m, g, caught, s, dx, sp) {
  const b = m.ball, S = m.special, shot = m.last && m.last.team !== g.team && (S || (sp > 9 && m.time - m.shotAt < 2.5));
  b.path = null; b.curl = 0; b.fire = false;
  const from = m.last;
  if (shot) { g.s.sv++; m.stats[g.team].save++; if (!S || S.kind !== 'so') m.addGauge(g.team, 0.06); }
  if (!caught && shot) (m.parryAt ||= [-9, -9])[1 - g.team] = m.time;
  if (caught) {
    b.vx = b.vy = b.vz = 0; take(m, g); m.setLast(g); m.passTo = null; m.passFrom = null; m.prevPass = null;
    if (m.isUser(g) && !S) m.setCtrl(g);
  } else {
    // 弾くときはゴールから遠い外側へ。自分のゴールや正面の相手には返さない
    const ax = Math.abs(b.x), sd = ax > 0.6 ? Math.sign(b.x) : Math.sign(dx) || (m.rng.chance(0.5) ? 1 : -1), left = Math.max(0.3, Math.abs(-s * F.HL - b.z));
    let vx = m.rng.range(5, 9), vz = s * m.rng.range(2.5, 8);
    if (ax > F.GW * 0.5 && m.rng.chance(0.6)) {
      // ポストの外へ逃がしてコーナーに。間に合わない角度なら前へ弾く
      const w = m.rng.range(3, 6), need = ((F.GW + 0.6 - ax) * w) / left;
      if (ax > 2.8) { b.x = sd * Math.max(ax, F.GW + 0.35); vz = -s * w; } else if (need < 11) { vx = Math.max(vx, need); vz = -s * w; }
    }
    b.vx = sd * vx; b.vy = m.rng.range(1.5, 4.5); b.vz = vz;
    m.setLast(g); g.cd = g.k.again ? 0.12 : 0.5; m.predTick = 0; m.passTo = null; m.passFrom = null; m.prevPass = null; m.noTouch = 0.12;
  }
  m.shotBy = null;
  if (shot) m.ev('save', { p: g, k: caught ? 'catch' : 'parry', from, sp });
  else m.ev('claim', { p: g });
  if (S) S.mode === 'save' && S.kind !== 'so' ? finishSave(m) : m.endSpecial(false);
}
