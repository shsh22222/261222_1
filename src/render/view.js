// 試合の状態を3Dに映す
import * as T from '../../vendor/three.js';
import { clamp, clamp01, lerp, lerpAngle, damp, smooth, hyp } from '../core/math.js';
import { F, SNAP_P, LEVELS } from '../sim/match.js'; import { TEAM } from '../sim/ball.js';
import { Character, stateName } from './character.js';
import { Stadium, VENUES } from './stadium.js';
import { BallView, Trail, Particles, Markers, BALLS, TRAILS } from './fx.js';
import { CameraRig } from './camera.js';
import { mainColor, luma, pickKits } from '../data/teams.js';

// 画質の段階。0が最も細かい。pr=解像度の倍率 sh=影を何コマおきに描くか
const LV = [{ pr: 2, sh: 1 }, { pr: 1.6, sh: 1 }, { pr: 1.3, sh: 2 }, { pr: 1, sh: 2 }, { pr: 0.8, sh: 3 }];
export class Renderer {
  constructor(canvas, lvl = 0) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap; this.r.shadowMap.autoUpdate = false;
    this.scene = new T.Scene(); this.rig = new CameraRig(1); this.quality = 'auto'; this.auto = clamp(lvl | 0, 0, LV.length - 1); this.calm(); this.f = 0;
    this.setLevel(this.auto);
  }
  setQuality(q) { this.quality = q; this.lock = false; this.from = null; this.setLevel(q === 'low' ? 3 : q === 'high' ? 0 : this.auto); }
  setLevel(n) { this.lvl = n; const max = this.quality === 'high' ? 3 : LV[n].pr; this.sh = LV[n].sh; this.maxPr = max; this.resize(); }
  get tier() { return this.quality === 'low' ? 'low' : this.quality === 'high' ? 'max' : 'high'; }
  calm() { this.n = -45; this.sum = 0; } // 場面が変わった直後は、速さを測らない
  resize() {
    const w = innerWidth, h = innerHeight; this.w = w; this.h = h;
    this.pr = Math.min(this.maxPr, devicePixelRatio || 1, Math.max(0.8, Math.sqrt((this.quality === 'high' ? 6e6 : 2.6e6) / (w * h)))); // 大きな画面で点の数が増えすぎないように
    this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); this.rig.resize(w / h);
  }
  // dt は実際にかかった時間。遅い状態が続いたら、画質を1段下げる
  render(dt, watch = true) {
    if (this.f++ % this.sh === 0) this.r.shadowMap.needsUpdate = true;
    this.r.render(this.scene, this.rig.cam);
    if (this.quality !== 'auto' || document.hidden || !watch) return;
    if (++this.n <= 0) return; this.sum += Math.min(0.1, dt);
    if (this.n < 40) return; const ms = (this.sum / this.n) * 1000; this.calm(); this.n = 0;
    if (this.lock) return; if (ms <= 21.5) { this.from = null; return; }
    const set = (n) => { this.auto = n; this.setLevel(n); this.onLevel?.(n); this.n = -20; };
    if (this.auto < LV.length - 1) { this.from ||= { lvl: this.auto, ms }; set(Math.min(LV.length - 1, this.auto + (ms > 40 ? 2 : 1))); }
    else if (this.from && ms > this.from.ms * 0.9) { this.lock = true; set(this.from.lvl); } // 下げても速くならない（省電力で30コマに制限されているなど）なら、元の画質へ戻す
  }
  // 初めて使う形や光の準備を、覆いが出ている間に済ませる
  warm(chars = []) {
    const off = []; this.scene.traverse((o) => { if (!o.visible) { off.push(o); o.visible = true; } });
    for (const far of [true, false]) { for (const c of chars) c.detail(far); this.r.shadowMap.needsUpdate = true; this.r.render(this.scene, this.rig.cam); }
    for (const o of off) o.visible = false;
  }
}

const S0 = () => ({ x: 0, y: 0, z: 0, h: 0, spd: 0, ph: 0, st: 'run', t: 0, lean: 0, v: 0, w: 0, out: 0, ready: false, snap: false });

export class MatchView {
  constructor(R, m, o) {
    this.R = R; this.m = m; this.o = o; this.rig = R.rig; this.scene = R.scene;
    this.kits = o.kits || pickKits(m.teams[0], m.teams[1]);
    this.st = new Stadium(this.scene, { venue: o.venue, kits: this.kits, names: m.teams.map((t) => t.short), quality: R.tier, seed: 11 });
    this.accent = o.accent || '#ef4123';
    this.ch = m.players.map((p) => { const k = p.gk ? gkKit(this.kits, p.team) : this.kits[p.team]; const c = new Character({ kit: k, num: p.num, look: p.d.look, gk: p.gk, scale: 1.2, size: R.tier === 'low' ? 256 : 512, boot: p.d.look.boot || ['#17181c', '#f5f5f0', '#ef4123', '#f2c22b', '#2f8fe0'][(p.num * 7 + p.team) % 5] }); this.scene.add(c.mesh); return c; });
    this.s = m.players.map(S0); this.b = { x: 0, y: 0, z: 0, f: 0, vz: 0 };
    this.trailDef = TRAILS.find((t) => t.id === o.trail) || TRAILS[0];
    this.ball = new BallView(this.scene, BALLS.find((b) => b.id === o.ball) || BALLS[0]); this.trail = new Trail(this.scene, this.trailDef); this.trailOpp = new Trail(this.scene, { c: ['#ffffff', '#c86bff', '#4b1d8f'] });
    this.p = new Particles(this.scene); this.k = new Markers(this.scene, this.accent);
    this.mode = 'intro'; this.t = 0; this.clip = null; this.rt = 0; this.slow = 0; this.draw = null; this.time = 0; this.pickT = 0;
    this.rig.cut();
  }
  dispose() { for (const c of this.ch) { this.scene.remove(c.mesh); c.dispose(); } this.st.dispose(); this.ball.dispose(); this.trail.dispose(); this.trailOpp.dispose(); this.p.dispose(); this.k.dispose(); }

  // 2つのスナップショットの間を補間
  sample(A, Bf, al, dt, snap) {
    const n = this.s.length;
    for (let i = 0; i < n; i++) {
      const k = i * SNAP_P, s = this.s[i], far = hyp(A[k] - Bf[k], A[k + 2] - Bf[k + 2]) > 3, a = far ? 1 : al;
      s.x = lerp(A[k], Bf[k], a); s.y = 0; s.z = lerp(A[k + 2], Bf[k + 2], a); s.h = lerpAngle(A[k + 3], Bf[k + 3], a); s.spd = lerp(A[k + 4], Bf[k + 4], a); s.ph = lerp(A[k + 5], Bf[k + 5], a);
      s.st = stateName(Bf[k + 6]); s.t = A[k + 6] === Bf[k + 6] && Bf[k + 7] >= A[k + 7] ? lerp(A[k + 7], Bf[k + 7], a) : Bf[k + 7]; s.lean = lerp(A[k + 8], Bf[k + 8], a); s.v = Bf[k + 9]; s.w = Bf[k + 10]; s.out = Bf[k + 11]; s.snap = snap || far;
      const c = this.ch[i]; c.mesh.visible = !s.out; if (s.out) continue;
      const j = n * SNAP_P; s.ready = i % TEAM === 0 && Math.abs(Bf[j + 2] - s.z) < 32;
      c.apply(s, dt);
    }
    const j = n * SNAP_P, far = hyp(A[j] - Bf[j], A[j + 2] - Bf[j + 2]) > 4, a = far ? 1 : al, b = this.b, oz = b.z, ox = b.x;
    b.x = lerp(A[j], Bf[j], a); b.y = lerp(A[j + 1], Bf[j + 1], a); b.z = lerp(A[j + 2], Bf[j + 2], a); b.f = Bf[j + 3];
    b.vz = dt > 0 && !far ? damp(b.vz, clamp((b.z - oz) / dt, -30, 30), 6, dt) : 0;
    if (far || hyp(b.x - ox, b.z - oz) > 5) { this.trail.clear(); this.trailOpp.clear(); }
    this.ball.set(b.x, b.y, b.z, dt);
    this.ball.mesh.scale.setScalar(this.mode === 'save' && this.m.special ? 1.5 : 1); // 止める場面では球を見つけやすく
    const opp = b.f === 2 && this.m.special && !this.m.isUser(this.m.special.shooter) || (this.oppFire && b.f === 2);
    if (b.f === 2) this.oppFire = opp;
    this.trail.update(b.x, b.y, b.z, opp ? 0 : b.f, this.rig.cam, dt); this.trailOpp.update(b.x, b.y, b.z, opp ? 2 : 0, this.rig.cam, dt);
    if (b.f === 2 && dt > 0) { const cs = opp ? ['#ffffff', '#c86bff', '#4b1d8f'] : this.trailDef.c; for (let i = 0; i < 2; i++) this.p.emit({ x: b.x, y: b.y, z: b.z, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 2, vz: (Math.random() - 0.5) * 3, g: 0, life: 0.35 + Math.random() * 0.3, s: 0.14 + Math.random() * 0.16, c: cs[(Math.random() * 3) | 0] }); }
  }

  handle(e) {
    const b = this.b, rig = this.rig, green = VENUES[this.o.venue]?.weather === 'snow' ? '#f4f8fa' : VENUES[this.o.venue || 'day'].g1;
    switch (e.type) {
      case 'kick': this.p.grass(b.x, b.z, 3, green); break;
      case 'shot': this.p.grass(b.x, b.z, 10, green); rig.kick(0.25 + e.power * 0.35 + (e.sweet ? 0.35 : 0)); if (e.sweet) this.p.burst(b.x, b.y + 0.2, b.z, ['#ffffff', ...this.trailDef.c], 22, 7); break;
      case 'just': this.p.burst(b.x, b.y + 0.2, b.z, ['#ffffff', '#ffe95a'], 12 + Math.min(3, e.n) * 5, 5 + e.n); rig.kick(0.16); break;
      case 'dodge': { const s = this.s[e.p.id]; this.p.grass(s.x, s.z, 14, green); this.p.burst(s.x, 1, s.z, ['#ffffff', '#8fe3ff'], 16, 6); rig.kick(0.3); break; }
      case 'launch': this.p.burst(b.x, b.y, b.z, e.k === 'zone' ? this.trailDef.c : ['#ffffff'], e.k === 'zone' ? 34 : 10, 8); rig.kick(e.k === 'zone' ? 1.1 : 0.4); break;
      case 'slide': this.sl = { p: e.p, t: 0.45 }; break;
      case 'tackle': case 'steal': this.p.grass(b.x, b.z, 8, green); rig.kick(0.18); break;
      case 'post': this.p.burst(e.x, e.y, e.z, ['#ffffff', '#ffe08a'], 26, 7); rig.kick(0.9); break;
      case 'net': this.st.hitNet(e.s, e.x, e.y, e.v); break;
      case 'save': rig.kick(0.5); this.p.burst(b.x, b.y, b.z, ['#ffffff', '#d7e7f2'], 16, 5); break;
      case 'goal': this.st.setScore(this.m.score, 'ゴール!'); this.hero = null; this.clip = null; this.t = 0; this.mode = 'goal'; rig.kick(0.8); this.cheer = e.team; break;
      case 'kickoff': this.st.setScore(this.m.score); this.mode = 'play'; this.rig.cut(); this.clip = null; this.oppFire = false; break;
      case 'incoming': if (this.mode !== 'save' || !e.again) { this.mode = 'save'; this.rig.cut(); } break;
      case 'aim': this.mode = e.mode === 'save' ? 'save' : 'draw'; break;
      case 'special': this.mode = e.mode === 'save' ? 'save' : 'draw'; this.rig.cut(); this.trail.clear(); break;
      case 'zone': this.mode = e.mode === 'save' ? 'save' : 'draw'; if (this.m.special?.relay) { rig.cut(); this.trail.clear(); } break;
      case 'set': if (e.k !== 'throw') { this.rig.cut(); } this.trail.clear(); break;
    }
  }
  startReplay() { if (!this.clip || !this.clip.length) return false; this.mode = 'replay'; this.rt = 0; this.rig.cut(); this.cam2 = (Math.random() * 3) | 0; this.p.d.forEach((p) => { p.l = 0; }); return true; }

  update(dt) {
    const m = this.m, rig = this.rig, k = this.k; this.time += dt;
    const sdt = dt * m.pace;
    k.hideAll();
    if (this.mode === 'replay') return this.replay(dt);
    this.sample(m.prev, m.cur, clamp01(m.alpha ?? 1), sdt || dt, false);
    const b = this.b, S = m.special;
    if (this.sl) { this.sl.t -= sdt; const s = this.s[this.sl.p.id]; if (this.sl.t > 0 && Math.random() < 0.6) this.p.grass(s.x, s.z, 2, VENUES[this.o.venue || 'day'].g1); else if (this.sl.t <= 0) this.sl = null; }

    // 必殺シュートやPKが終わったら、通常のカメラと操作に戻す
    if (!S && (this.mode === 'draw' || this.mode === 'save') && (m.phase === 'play' || m.phase === 'set' || m.phase === 'out')) { if (this.mode === 'save') rig.cut(); this.mode = 'play'; }
    if (this.mode === 'goal') {
      this.t += dt;
      const h = m.cele?.hero, s = h && this.s[h.id];
      if (!this.clip && m.pt > 0.85) this.clip = m.hist.slice(-Math.min(m.hist.length, 250)).map((a) => a.slice());
      if (this.t < 0.9 || !s) { this.keepCam(dt, b); } else {
        const a = 0.35 + (this.t - 0.9) * 0.22; rig.hero(dt, s.x, s.z, rig.side ? 2.05 : 1.55, a, lerp(8, 5.4, smooth(0.9, 3, this.t)), 2.0);
      }
      const cs = [mainColor(this.kits[m.goalInfo.team]), this.kits[m.goalInfo.team].c2, '#ffffff', this.accent];
      if (Math.random() < dt * 26 && (m.user < 0 || m.goalInfo.team === m.user)) this.p.confetti(s ? s.x : 0, 6, s ? s.z : 0, cs, 5, 13);
    } else if (S?.relay) { rig.relay(dt, S, b, S.stage === 'fly'); if (S.stage === 'aim') this.relayMarks(dt, S);
    } else if (S && this.mode === 'draw') {
      rig.draw(dt, S.shooter, S.stage === 'fly' ? { x: S.ox, z: S.oz } : ((S.ox = b.x), (S.oz = b.z), b), m.dir(S.team));
      if (this.draw && S.stage === 'aim') { const q = m.pathFor(this.draw); const w = this.draw.wall; k.setPath(q.a, q.b, q.c, rig.cam, dt, !!w); if (w) { const z = 1.25 + Math.sin(this.time * 12) * 0.15; k.place(k.wall, w.x, w.z, 0.05); k.wall.scale.setScalar(z); k.place(k.wallA, w.x, w.z, 2.35 + Math.sin(this.time * 9) * 0.08); k.wallA.scale.setScalar(1.3); } k.gloves.visible = false; k.aim.visible = true; k.aim.position.set(this.draw.x, this.draw.y, m.dir(S.team) * F.HL); k.aim.scale.setScalar(1.3 + Math.sin(this.time * 9) * 0.12); k.aim.rotation.set(0, 0, 0); k.aim.material.color.set(!w && Math.abs(this.draw.x) < F.GW && this.draw.y < F.GH ? '#ffffff' : '#ff5a3c'); }
    } else if (S && this.mode === 'save') {
      const s = m.dir(S.team); rig.save(dt, S.kind === 'shot' ? { x: S.cross.x * 0.4 } : S.stage === 'fly' ? { x: S.ox || 0 } : ((S.ox = b.x), b), s, S.stage === 'fly' ? clamp01(S.ft / S.T) : 0);
      if (S.stage !== 'cut' || S.kind === 'shot') {
        const a = m.saveAim || { x: 0, y: 1 }; k.aim.visible = true; k.aim.position.set(a.x, a.y, s * (F.HL + 0.05)); k.aim.scale.setScalar(((S.gk && S.gk.r) || 0.9) / 0.3); k.aim.rotation.set(0, 0, 0); k.gloves.visible = true; k.aim.material.color.set('#ffffff');
        if (S.stage === 'fly') { const u = S.ft / S.T, from = S.mark ?? [0.12, 0.25, 0.42, 0.58, 0.7, 0.74, 0.78][m.level]; if (u > from && u < 1) { const q = clamp01((u - from) / Math.max(0.05, 1 - from)), hot = S.gk && hyp(a.x - S.cross.x, (a.y - S.cross.y) * 0.9) < S.gk.r; k.hit.visible = true; k.hit.position.set(S.cross.x, S.cross.y, s * (F.HL + 0.06)); k.hitRing.scale.setScalar(0.28 + (1 - q) * 0.8); const c = hot ? '#5dff8a' : '#ffd23e'; k.hitRing.material.color.set(c); k.hitDot.material.color.set(c); } }
      }
    } else if (this.mode === 'intro') {
      this.t += dt; const u = clamp01(this.t / 3.4), e = u * u * (3 - 2 * u);
      const a = lerp(2.5, 0.1, e), d = lerp(58, 30, e); rig.free(dt, Math.sin(a) * d, lerp(7, 24, e), Math.cos(a) * d * 1.05, 0, lerp(7, 0, e), 0, rig.side ? 44 : 62, 30);
    } else if (this.mode === 'end') {
      this.t += dt; const h = this.hero ? this.s[this.hero.id] : { x: 0, z: 0 }; rig.side ? rig.hero(dt, h.x + 1.7, h.z, 0.95, 0.3 + this.t * 0.1, 5.6, 1.9) : rig.hero(dt, h.x, h.z, -0.75, 0.3 + this.t * 0.1, 9.4, 1.5);
      if (this.cheer != null && Math.random() < dt * 22) { const kt = this.kits[this.cheer]; this.p.confetti(h.x, 6, h.z, [mainColor(kt), kt.c2, '#ffffff', '#f2c22b'], 6, 16); }
    } else if (!S && (this.mode === 'draw' || this.mode === 'save')) rig.apply(dt, 4); // PK戦の合間は、結果を見せたままにする
    else this.playCam(dt, b, m);

    if (this.mode === 'play') this.marks(dt, m, b);
    // 観客の熱
    const dz = Math.abs(b.z), hot = this.mode === 'goal' ? 1 : this.mode === 'end' ? 0.9 : clamp01((dz - 14) / 18) * 0.62 + 0.16;
    this.st.excite = S ? 0.8 : hot;
    this.finish(dt, sdt, b);
  }
  // 主役を写す場面では、カメラとの間に立つ選手を隠す
  clearView(h) {
    const c = this.rig.cam.position; for (const p of this.m.players) { const s = this.s[p.id], q = this.ch[p.id]; if (!q) continue; let hide = false; if (h && p !== h) { const t = this.s[h.id], vx = t.x - c.x, vz = t.z - c.z, L = hyp(vx, vz) || 1, a = ((s.x - c.x) * vx + (s.z - c.z) * vz) / L, d = Math.abs((s.x - c.x) * vz - (s.z - c.z) * vx) / L; hide = a > -1 && a < L + 0.4 && d < 1.7; } if (h || q.hid) { q.hid = hide; if (!s.out) q.mesh.visible = !hide; } }
  }
  // 線を描く場面では、カメラのすぐ前に入り込んだ選手を隠す
  // 一筆書き: 通せる味方、予定の道筋、キーパーがどこへ寄るか
  relayMarks(dt, S) {
    const k = this.k, d = this.draw, P = d?.plan, used = d ? d.o.via.map((v) => v.i) : [], w = P?.wall, puls = Math.sin(this.time * 7);
    S.mates.forEach((p, i) => { const on = used.includes(i); k.place(k.mates[i], p.x, p.z, 0.04); k.mates[i].scale.setScalar(on ? 1.25 : 1.05 + puls * 0.1); if (on) k.place(k.mateD[i], p.x, p.z, 0.035); });
    if (!P) return;
    P.legs.forEach((l, i) => k.setPath(l.q.a, l.q.b, l.q.c, this.rig.cam, i ? 0 : dt, !!w, i));
    if (w) { k.place(k.wall, w.x, w.z, 0.05); k.wall.scale.setScalar(1.25 + puls * 0.15); k.place(k.wallA, w.x, w.z, 2.35 + puls * 0.08); k.wallA.scale.setScalar(1.3); }
    if (used.length) { k.place(k.gkm, P.kx, -F.HL + 0.7, 0.05); }
    if (d.o.end) { const e = d.o.end; k.gloves.visible = false; k.aim.visible = true; k.aim.position.set(e.x, e.y, -F.HL); k.aim.scale.setScalar(1.5 + puls * 0.12); k.aim.rotation.set(0, 0, 0); k.aim.material.color.set(w || Math.abs(e.x) > F.GW || e.y > F.GH || P.odds < 0.28 ? '#ff5a3c' : P.odds > 0.55 ? '#ffffff' : '#ffd23e'); }
  }
  // 小さく映る選手は軽い形にする
  detail() { const c = this.rig.cam, k = Math.tan((c.fov * Math.PI) / 360) * Math.min(1, 844 / this.R.h + 0.2); for (let i = 0; i < this.ch.length; i++) { const s = this.s[i]; this.ch[i].detail(Math.hypot(s.x - c.position.x, c.position.y - 1, s.z - c.position.z) * k > 6.5); } }
  clearNear(keep) {
    const c = this.rig.cam.position; for (const p of this.m.players) { const q = this.ch[p.id], s = this.s[p.id]; if (!q || s.out || p === keep) continue; const hide = hyp(s.x - c.x, s.z - c.z) < 4.2; if (hide || q.hid) { q.hid = hide; q.mesh.visible = !hide; } }
  }
  finish(dt, sdt, b) { this.detail(); this.clearView(this.mode === 'goal' && this.t > 0.9 ? this.m.cele?.hero : this.mode === 'end' ? this.hero : null); if (this.mode === 'draw' && this.m.special) this.clearNear(this.m.special.shooter); this.p.update(this.mode === 'draw' || this.mode === 'save' ? Math.max(sdt, dt * 0.35) : dt); this.st.update(dt, { x: this.mode === 'goal' || this.mode === 'end' ? this.rig.look.x : clamp(b.x, -20, 20), z: this.mode === 'goal' || this.mode === 'end' ? this.rig.look.z : this.rig.look.z }); this.nearSide(); }
  // 手前のスタンドがカメラを遮るときは消す
  nearSide() { const p = this.rig.cam.position, s = this.st.sides; const near = p.z > F.HL + 5.5 && p.y < 34, far = p.z < -F.HL - 5.5; s.near.visible = !near; s.far.visible = !far; s.right.visible = !(p.x > F.HW + 6 && p.y < 34); s.left.visible = !(p.x < -F.HW - 6 && p.y < 34); for (const q of this.st.nearBoards) q.visible = !(p.z > F.HL + 4 && p.y < 6); }
  keepCam(dt, b) { const s = this.m.goalInfo ? Math.sign(b.z) : -1; if (this.m.goalInfo.late != null || this.m.goalInfo.zone || this.m.goalInfo.kind === 'pk' || this.m.goalInfo.kind === 'fk') { this.rig.apply(dt, 1); } else this.playCam(dt, b, this.m); }
  playCam(dt, b, m) { this.rig.zoom = damp(this.rig.zoom, Math.abs(b.z) > 20 ? 1.1 : 1, 1.4, dt); this.rig.play(dt, m.boxLook ? { x: b.x > 0 ? 1.6 : -1.6, z: Math.sign(b.z) * (F.HL - 7) } : b, 0); } // コーナーは、球が届くまでゴール前を映す（どこが空いているかを見て選べる）
  marks(dt, m, b) {
    const k = this.k, c = m.ctrl; if (m.user < 0) return;
    if (c && !c.out && m.phase !== 'goal') {
      const s = this.s[c.id]; k.place(k.me, s.x, s.z); k.place(k.me2, s.x, s.z); const q = 1 + Math.max(0, 0.25 - m.ctrlT) * 2.4; k.me.scale.setScalar(q); k.me2.scale.setScalar(q);
      k.arrow.visible = true; k.arrow.position.set(s.x, 2.95 + Math.sin(this.time * 5) * 0.08, s.z); k.arrow.rotation.y = this.time * 2;
    }
    if (m.phase === 'play' && m.owner === c && c && !c.gk) {
      this.pickT -= dt; if (this.pickT <= 0) { this.pickT = 0.04; this.pick = m.nextTarget(); }
      if (this.pick && !this.pick.out) { const s = this.s[this.pick.id]; k.place(k.next, s.x, s.z); }
      const ch = m.charge(); if (ch > 0) { const s = m.dir(c.team); k.gloves.visible = false; k.aim.visible = true; k.aim.position.set(m.shotAim(c, m.stick.x, m.stick.z), m.shotRise(Math.max(0.18, ch), F.HL - c.z * s), s * F.HL); k.aim.rotation.set(this.rig.side ? 0 : -0.5, this.rig.side ? Math.PI / 3 : 0, 0); k.aim.scale.setScalar(2); k.aim.material.color.set(ch > 0.88 ? '#ff5a3c' : '#ffffff'); }
    } else this.pick = null;
    // 守り: 間合いにいる相手の足元が空いたら、球のまわりに輪が出て、空くほどはっきりする。短く押す合図
    const o = m.owner; if (m.phase === 'play' && c && o && o.team !== c.team && !o.gk && hyp(c.x - b.x, c.z - b.z) < 3 && o.prot <= 0) { const w = m.bare(o); if (w > 0.45) { k.place(k.rec, b.x, b.z); k.rec.scale.setScalar(w > 0.6 ? 0.85 : 0.62); k.rec.material.color.set(w > 0.6 ? '#ffd23e' : '#ffffff'); } else if (m.sq > 0.15 && o === m.sqO) { const s = this.s[o.id]; k.place(k.rec, s.x, s.z); k.rec.scale.setScalar(1.7 - 0.75 * m.sq); k.rec.material.color.set('#ff7a3c'); } } // 圧がかかると、相手の足元で橙の輪が締まっていく
    if (m.phase === 'set' && m.set?.type === 'corner' && m.isUser(m.set.taker) && m.set.aim) { k.place(k.land, m.set.aim.x, m.set.aim.z); k.land.rotation.set(0, 0, 0); k.land.scale.setScalar(1 + Math.sin(this.time * 6) * 0.1); k.land.material.color.set(m.set.free ? '#f2c22b' : '#ffffff'); }
    else if (!m.owner && b.y > 1.4 && m.pred.length && m.phase === 'play') { const P = m.pred; for (let i = 0; i < P.length; i += 3) if (P[i + 1] < 0.35) { k.place(k.land, P[i], P[i + 2]); k.land.rotation.set(0, 0, 0); k.land.scale.setScalar(clamp(0.45 + b.y * 0.16, 0.5, 1.3)); k.land.material.color.set('#ffffff'); k.land.material.depthTest = true; break; } }
  }
  replay(dt) {
    const c = this.clip, m = this.m, g = m.goalInfo, s = m.dir(g.team), n = c.length;
    const u = this.rt / n, near = this.rt > n - 105 && this.rt < n - 38; this.rt += dt * 60 * (near ? 0.42 : 0.95);
    if (this.rt >= n - 1) { this.mode = 'done'; return; }
    const i = Math.floor(this.rt), al = this.rt - i; this.sample(c[i], c[Math.min(n - 1, i + 1)], al, dt * (near ? 0.42 : 0.95), i < 1);
    const b = this.b, rig = this.rig, w = rig.side ? 38 : 50, up = rig.side ? 0 : 1.7; // 縦持ちでは少し見下ろし、空と客席を減らす
    if (this.cam2 === 0) rig.free(dt, clamp(b.x * 0.5, -5, 5) + 4.6, 2.4 + up, s * (F.HL + 6.5), b.x, 1 - up, b.z, w * 0.8, 9);
    else if (this.cam2 === 1) rig.free(dt, b.x + 9.5, 2.6 + up, b.z - s * 5.5, b.x, 0.9 - up, b.z + s * 3, w * 0.86, 6);
    else rig.free(dt, b.x * 0.8 + 1.4, 3.3 + up, b.z - s * 9, b.x * 0.75, 1 - up, b.z + s * 8, w * 0.86, 7);
    this.st.excite = 0.5; this.finish(dt, dt, b);
    // ネットが揺れる瞬間を再現
    if (!this.rnet && Math.abs(b.z) > F.HL + 1.2) { this.rnet = true; this.st.hitNet(s, b.x, b.y, 14); } if (Math.abs(b.z) < F.HL) this.rnet = false;
  }
  // 頭上の画面座標（名札用）
  headOf(p) { const s = this.s[p.id], v = this.rig.project(s.x, 2.75, s.z); return { x: (v.x * 0.5 + 0.5) * this.R.w, y: (-v.y * 0.5 + 0.5) * this.R.h, ok: v.z < 1 }; }
}
export function gkKit(kits, t) {
  const pool = ['#1f9e6b', '#f2b21b', '#e2558a', '#2b2d33', '#37a6d8'], used = [mainColor(kits[0]), mainColor(kits[1])];
  const d = (a, b) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16); return Math.abs((p >> 16) - (q >> 16)) + Math.abs(((p >> 8) & 255) - ((q >> 8) & 255)) + Math.abs((p & 255) - (q & 255)); };
  const list = pool.slice().sort((a, b) => Math.min(...used.map((u) => d(b, u))) - Math.min(...used.map((u) => d(a, u)))); const c = list[t];
  return { pat: 'sleeves', c1: c, c2: c === '#2b2d33' ? '#4a4d57' : '#2b2d33', shorts: '#2b2d33', socks: c, num: luma(c) > 0.55 ? '#17181c' : '#ffffff' };
}

// タイトル・チーム選択などで選手を見せる舞台
export class Showcase {
  constructor(R, o) {
    this.R = R; this.rig = R.rig; this.scene = R.scene; this.o = o; this.t = 0; this.time = 0;
    this.st = new Stadium(this.scene, { venue: o.venue || 'sunset', kits: o.kits, names: o.names || ['FLASH', 'LINE'], quality: R.tier }); this.st.excite = 0.35; this.st.board.visible = this.st.boardF.visible = false;
    this.ball = new BallView(this.scene, BALLS.find((b) => b.id === o.ball) || BALLS[0]); this.p = new Particles(this.scene, 120);
    this.act = o.act || 'juggle'; this.view = { x: 0, dist: 5.2, y: 1.35, h: 1.25, a: 0.12, fov: 40, ox: 0 }; this.setPlayer(o.player); this.rig.cut();
  }
  setPlayer(p) { if (this.c) { this.scene.remove(this.c.mesh); this.c.dispose(); } this.c = new Character({ kit: p.kit, num: p.num, look: p.look, gk: p.gk, scale: 1.05, size: 512, boot: p.look.boot || '#f5f5f0', label: p.label }); this.scene.add(this.c.mesh); this.t = 0; this.snap = 2; }
  frame(v) { Object.assign(this.view, v); this.rig.cut(); }
  update(dt) {
    this.t += dt; this.time += dt; const v = this.view, H = -0.0, s = { x: 0, y: 0, z: 0, h: v.a + 0.1, spd: 0, ph: 0, st: this.act, t: this.t, lean: 0, v: this.act === 'cele' ? 11 : 0, w: 0, ready: false, snap: this.snap-- > 0 };
    this.c.apply(s, dt);
    if (this.act === 'juggle') { const n = Math.floor(this.t / 0.62), u = (this.t / 0.62) % 1, sd = n % 2 === 0 ? -1 : 1, nx = lerp(sd * 0.13, -sd * 0.13, u), y = 0.62 + 4 * 0.55 * u * (1 - u), z = 0.44, h = s.h; this.ball.set(Math.cos(h) * nx + Math.sin(h) * z, y - 0.05, -Math.sin(h) * nx + Math.cos(h) * z, dt); } else this.ball.set(0.62, 0.19, 0.42, dt);
    const a = v.a + Math.sin(this.time * 0.25) * 0.07, d = v.dist; const cx = Math.sin(a) * d, cz = Math.cos(a) * d, rx = Math.cos(a), rz = -Math.sin(a);
    this.rig.free(dt, cx + rx * v.ox, v.y, cz + rz * v.ox, rx * v.ox, v.h, rz * v.ox, v.fov, 6);
    this.p.update(dt); this.st.update(dt, { x: 0, z: 0 });
  }
  dispose() { this.scene.remove(this.c.mesh); this.c.dispose(); this.st.dispose(); this.ball.dispose(); this.p.dispose(); }
}
