// 一筆書き: 1本の線で味方を順に通し、最後にゴールへ決める。誰も通さず直接ねらってもいい
import { F, TEAM, BR } from './ball.js';
import { clamp, clamp01, hyp } from '../core/math.js';
import { curlFit } from '../data/roles.js';

// 攻める向きは -z。mates は線を通せる味方、foes は守備
export const SCENE = { ball: [-2.6, -15.5], mates: [[4.7, -21.5], [-4.5, -25.5]], foes: [[0.4, -21], [-3.9, -20.6], [0.6, -25.2], [3.4, -27.2], [-9.5, -21], [9.5, -19]] };
export const ROUTES = ['', 'A', 'B', 'AB', 'BA'];

const cover = (x) => clamp(x * 0.48, -1.9, 1.9), stand = (x) => clamp(x * 0.3, -1.8, 1.8); // キーパーが立つ位置。ボールのある側へ寄る
const RUN = 4.6; // キーパーが横へ動く速さ
const BENDS = [0, -2.2, 2.2];

// 試合中の一筆書き。近くの味方2人が、線を通しやすい所へ走り込む
export function joinRelay(m, S) {
  const foes = m.players.filter((q) => q.team !== S.team && !q.gk && !q.out), gl = -F.HL, D = hyp(S.bx, gl - S.bz), g = m.gkOf(1), C = [];
  const open = (a, x, z) => BENDS.some((k) => !m.wallPath(pass(a, x, z, k))), shot = (x, z, tx) => BENDS.some((k) => !m.wallPath(m.pathFor({ x: tx, y: 1.5, bend: k }, tx, 1.5, { x, y: BR, z })));
  for (let x = -11; x <= 11; x += 2) for (let d = 7; d <= 22; d += 2.5) {
    const z = gl + d, r = hyp(x - S.bx, z - S.bz), side = Math.abs((x - S.bx) * (gl - S.bz) + (z - S.bz) * S.bx) / D; // ゴールへまっすぐ引く線からの離れ
    if (r < 5 || r > 19 || side < 2.8 || z > S.bz + 4) continue;
    const near = Math.min(9, ...foes.map((q) => hyp(q.x - x, q.z - z)));
    C.push({ x, z, v: (near < 1.6 ? 1.5 : 0) + (Math.abs(x) < 3 ? 1.2 : Math.abs(x) * 0.07) + clamp(d - 14, 0, 9) * 0.25 + side * 0.1 + (open([S.bx, S.bz], x, z) ? 0 : 6) + (shot(x, z, -Math.sign(x) * 2.8) ? 0 : 6) });
  }
  const M = m.players.filter((q) => q.team === S.team && !q.gk && !q.out && q !== S.shooter), P = [];
  for (const p of M) P.push(...C.map((c) => ({ p, x: c.x, z: c.z, v: c.v + hyp(p.x - c.x, p.z - c.z) * 0.3 })).sort((a, b) => a.v - b.v).slice(0, 30));
  const top = P.sort((a, b) => a.v - b.v); let best = null;
  for (const a of top) for (const b of top) { if (a.p === b.p || a.x >= b.x) continue; const w = b.x - a.x, v = a.v + b.v + (w < 6 ? 4 : 0) + (hyp(w, a.z - b.z) < 5 ? 9 : 0) + (Math.abs(a.z - b.z) < 2 ? 0.6 : 0); if (!best || v < best.v) best = { v, l: [a, b] }; }
  S.first = S.shooter; S.relay = true; S.mates = [];
  for (const { p, x, z } of best ? best.l : top.slice(0, 1)) {
    Object.assign(p, { x, z, vx: 0, vz: 0, dx: 0, dz: 0, state: 'run', t: 0, stun: 0, face: null, h: Math.atan2(S.bx - x, S.bz - z) }); S.mates.push(p);
    for (const q of foes) { const r = hyp(q.x - x, q.z - z) || 0.1; if (r < 1.6) { q.x = x + ((q.x - x) / r) * 1.6; q.z = z + ((q.z - z) / r) * 1.6; } }
  }
  Object.assign(g, { x: stand(S.bx), z: gl + 0.7, vx: 0, vz: 0, dx: 0, dz: 0, state: 'run', t: 0, h: 0, face: 0 });
  const e = 0.73 - clamp01((g.st.ref + m.lv(1).keeper + m.fx[1].gk + g.k.gk) / 100); S.ease = e * (e > 0 ? 9 : 4.5) + m.fx[0].line + S.shooter.k.line; // キーパーの力と、チームの持ち味
}

// 地面をはうパスの軌道。k は横のふくらみ(m)
function pass(a, x, z, k) { const dx = x - a[0], dz = z - a[1], D = hyp(dx, dz); return { a: [a[0], BR, a[1]], b: [(a[0] + x) / 2 - (dz / D) * k * 2, BR, (a[1] + z) / 2 + (dx / D) * k * 2], c: [x, BR, z] }; }

export function startRelay(m, again) {
  const P = (t, i, x, z) => { const p = m.players[t * TEAM + i]; p.x = x; p.z = z; p.vx = p.vz = p.dx = p.dz = 0; p.state = 'run'; p.t = 0; p.stun = 0; p.face = null; p.h = Math.atan2(m.ball.x - x, m.ball.z - z); return p; };
  const [bx, bz] = SCENE.ball, b = m.ball; b.reset(bx, bz); m.set = null; m.owner = null; m.queue = null; m.passTo = null;
  const me = P(0, 5, bx + 1.15, bz + 1.2); me.h = Math.PI;
  const mates = SCENE.mates.map(([x, z], i) => P(0, [6, 4][i], x, z));
  [[-7, 2], [0, 5], [7, 2]].forEach(([x, z], i) => P(0, i + 1, x, z)); P(0, 0, 0, F.HL - 3);
  SCENE.foes.forEach(([x, z], i) => P(1, i + 1, x, z));
  const g = P(1, 0, stand(bx), -F.HL + 0.7); g.h = 0;
  m.phase = 'special'; m.pt = 0; m.ts = 0.05; m.setCtrl(null);
  m.special = { kind: 'zone', relay: true, mode: 'draw', team: 0, shooter: me, first: me, mates, stage: again ? 'aim' : 'cut', rt: 0, limit: Infinity, bx, bz, block: 0, wall: null };
  m.cut(); m.ev('zone', { p: me, team: 0, mode: 'draw', again });
  if (again) m.ev('aim', { mode: 'draw', k: 'zone' });
}

// o: { via: [{ i, bend }], end: { x, y, bend } | null } → 足ごとの軌道、ふさぐ相手、キーパーの位置、入る見込み
export function planRelay(m, o) {
  const S = m.special, legs = []; let from = [S.bx, S.bz], kx = stand(S.bx), wall = null;
  const leg = (q, T, to) => { const w = m.wallPath(q); legs.push({ q, T, to, wall: w }); wall = wall || w; };
  for (const v of o.via) {
    const p = S.mates[v.i], x = p.x, z = p.z - 0.45, D = hyp(x - from[0], z - from[1]);
    const T = (D * (1 + Math.abs(v.bend) * 0.03)) / 19;
    leg(pass(from, x, z, v.bend), T, p);
    const c = cover(x); kx += clamp(c - kx, -RUN * T, RUN * T); from = [x, z];
  }
  let odds = 0, D = 0;
  if (o.end) {
    const e = o.end, p = o.via.length ? S.mates[o.via.at(-1).i] : S.first; D = hyp(e.x - from[0], F.HL + from[1]);
    const curl = S.ease == null ? 0 : clamp01(Math.abs(e.bend || 0) / 1.8) * curlFit(p.d, e.bend) * 0.35; // 試合中だけ、最後に蹴る選手の利き足に合う曲げ方が得になる
    leg(m.pathFor(e, e.x, Math.max(BR + 0.02, e.y), { x: from[0], y: BR, z: from[1] }), Math.max(0.3, D / 31), null);
    odds = 1 / (1 + Math.exp(5.2 - (S.ease || 0) - Math.abs(e.x - kx) * 1.2 - clamp01(e.y / 2.4) * 0.5 - [0, 1, 1.4][o.via.length] - curl + clamp(D - 9, 0, 14) * 0.06));
  }
  return { legs, wall, kx, odds, D, key: o.via.map((v) => 'AB'[v.i]).join('') };
}

export function fireRelay(m, o) { const S = m.special; S.stage = 'run'; S.shot = o; S.rt = 0; S.plan = planRelay(m, o); S.leg = -1; m.ts = 0.75; m.pt = 0; m.ev('fire', { p: S.shooter, k: 'zone' }); }

function kick(m, S) {
  const L = S.plan.legs, i = ++S.leg, g = L[i], p = i ? L[i - 1].to : S.first, b = m.ball, last = i === L.length - 1, o = S.shot.end;
  S.stage = 'fly'; S.shooter = p; S.ft = 0; S.T = g.T; S.wall = g.wall; m.setLast(p); m.setState(p, 'kick', 0.42); p.foot = p.d.ft === 'L' ? -1 : 1; p.h = Math.atan2(g.q.b[0] - g.q.a[0], g.q.b[2] - g.q.a[2]);
  b.path = { ...g.q, t: 0, T: g.T }; b.fire = true; m.predTick = 0; m.ts = last ? 0.55 : 0.7; if (i) { m.prevPass = S.from; S.from.s.po++; m.stats[0].passOk++; m.ev('passok', { p, from: S.from }); } S.from = p;
  if (!last) { m.stats[0].pass++; S.gk = { ok: false, checked: true, done: true }; m.ev('relay', { p, to: g.to, n: i + 1 }); return; }
  const on = Math.abs(o.x) < F.GW && o.y < F.GH, ok = !m.rng.chance(S.plan.odds), k = S.plan.kx;
  m.shotBy = p; m.shotAt = m.time; m.stats[0].shots++; p.s.sh++; if (on) m.stats[0].on++; S.cross = { x: o.x, y: o.y };
  S.gk = { at: 0.1, ex: ok ? o.x : k + (o.x - k) * 0.45, ey: o.y, gs: 0.8, ok, done: false };
  m.ev('launch', { p, k: 'zone', on, T: g.T, bend: o.bend || 0 });
}

// 最後のシュートが飛び始めたら false を返し、あとは普通の一蹴と同じ処理に任せる
export function relaySim(m, S, dt) {
  if (S.stage === 'run') { if (m.pt > 0.16) kick(m, S); return true; }
  if (S.stage !== 'fly' || S.leg === S.plan.legs.length - 1) return false;
  const g = m.gkOf(1), c = cover(S.plan.legs[S.leg].to.x); S.ft += dt;
  g.dx = g.dz = g.vx = g.vz = 0; g.x += clamp(c - g.x, -RUN * dt, RUN * dt);
  if (S.ft >= S.T) kick(m, S);
  return true;
}

// 失敗したらすぐ引き直し。決まったら、通した道を記録する
export class RelayJudge {
  constructor(d) { this.c = { desc: '線で味方を通して、ゴールまで一筆で決めろ' }; this.d = d; this.done = null; this.w = 0; this.tries = 0; }
  event(e, m) {
    if (this.done !== null) return;
    if (e.type === 'fire') { this.tries++; this.d.tries++; const S = m.special; this.key = S.plan.key; this.odds = S.plan.odds; this.names = [S.first, ...S.plan.legs.map((l) => l.to).filter(Boolean)].map((p) => p.name); }
    if (e.type === 'goal' && e.team === 0) { this.done = true; this.fresh = !this.d.found.includes(this.key); if (this.fresh) this.d.found.push(this.key); this.d.goals++; }
    if (['save', 'miss', 'post', 'block'].includes(e.type) && !this.w) { this.w = 1.4; m.special = null; m.ts = 1; m.phase = 'wait'; m.pt = 0; if (e.type === 'save' && this.odds < 0.3) this.note = this.key ? '逆の隅が空く！' : '味方を通せ！'; }
  }
  tick(dt, m) { if (this.w > 0 && this.done === null && (this.w -= dt) <= 0) { this.w = 0; startRelay(m, true); } }
  timeUp() {} finish() {}
}
