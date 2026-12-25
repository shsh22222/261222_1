// カメラワーク。縦画面は後方から、横画面は真横から（自動）
import * as T from '../../vendor/three.js';
import { clamp, clamp01, damp, lerp, smooth, hyp } from '../core/math.js';
import { F } from '../sim/ball.js';

export class CameraRig {
  constructor(aspect) { this.cam = new T.PerspectiveCamera(50, aspect, 0.3, 520); this.pos = new T.Vector3(0, 30, 30); this.look = new T.Vector3(); this.fov = 50; this.shake = 0; this.aspect = aspect; this.yaw = 0; this.zoom = 1; this.t = 0; this.tp = new T.Vector3(); this.tl = new T.Vector3(); this.cutNext = true; this.fx = 0; this.fz = 0; }
  resize(a) { this.aspect = a; this.cam.aspect = a; this.cam.updateProjectionMatrix(); }
  get side() { return this.aspect > 1.05; }
  kick(v) { this.shake = Math.min(1.2, this.shake + v); }
  cut() { this.cutNext = true; }
  apply(dt, rate) {
    const k = this.cutNext ? 1 : 1 - Math.exp(-rate * dt); this.cutNext = false;
    this.pos.lerp(this.tp, k); this.look.lerp(this.tl, k); this.fov += (this.tf - this.fov) * k;
    this.shake *= Math.exp(-6 * dt); this.t += dt;
    const s = this.shake * 0.35, c = this.cam; c.position.copy(this.pos); if (s > 0.002) { c.position.x += Math.sin(this.t * 61) * s; c.position.y += Math.sin(this.t * 73 + 1) * s; }
    c.fov = this.fov; c.up.set(0, 1, 0); c.lookAt(this.look); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  // 横幅 w(m) が距離 d で画面の f 割に収まる画角
  fit(w, d, f = 0.86) { return clamp((Math.atan(w / 2 / d / f / this.aspect) * 2 * 180) / Math.PI, 16, 88); }
  play(dt, b, att, spd) { // att: 攻める向き -1/1/0
    const side = this.side; this.yaw = side ? Math.PI / 2 : 0;
    if (this.cutNext) { this.fx = b.x; this.fz = b.z; }
    this.fx = damp(this.fx, b.x, 3.4, dt); this.fz = damp(this.fz, b.z + clamp((b.vz || 0) * 0.28, -4, 4), 3.2, dt);
    if (side) {
      const cx = clamp(this.fx * 0.35, -8, 8), cz = clamp(this.fz, -F.HL + 13, F.HL - 13), d = 29 / this.zoom;
      this.tl.set(cx - 1, 0, cz); this.tp.set(cx + d * 0.92, d * 0.82, cz); this.tf = clamp(34 * (1.9 / Math.max(1.5, this.aspect)), 30, 42);
    } else {
      // 下の操作ボタンに重ならないよう、ボールは画面の中央より上に置く
      const d = 34 / this.zoom, cx = clamp(this.fx * 0.86, -15, 15), cz = clamp(this.fz, -F.HL + 9, F.HL - 4);
      this.tl.set(cx, 0, cz + 0.9); this.tp.set(cx * 0.94, d * 0.86, cz + d * 0.72); this.tf = clamp(this.fit(20.5, d * 1.12, 1), 32, 62);
    }
    this.apply(dt, 9);
  }
  // 線を描く: 蹴る選手の後ろ
  draw(dt, p, b, s) {
    // ボールは画面の下、ゴールは上に必ず収める。蹴る選手は左手前に置き、線を引く道筋を空ける
    const gz = s * F.HL, dx = -b.x, dz = gz - b.z, D = hyp(dx, dz), ux = dx / D, uz = dz / D, back = clamp(4.4 + D * 0.12, 5, 7.4), o = -0.4, hgt = this.side ? 3 : 4.1, R = D + back;
    const beta = Math.atan(hgt / back), top = Math.atan((hgt - F.GH - 0.3) / R), half = Math.max((this.fit(9.2, R, 0.96) * Math.PI) / 360, (beta - top) * 0.66), pitch = beta - Math.atan(0.68 * Math.tan(half));
    this.tp.set(b.x - ux * back + uz * o, hgt, b.z - uz * back - ux * o); this.tl.set(b.x + dx + uz * o * 0.5, hgt - Math.tan(pitch) * R, b.z + dz - ux * o * 0.5); this.tf = (half * 360) / Math.PI; this.apply(dt, 5.5);
  }
  // 一筆書き: ボール・味方・ゴールが全部入り、ゴールがいちばん大きく見える向きと高さを探す
  frame(S) {
    if (S.view?.a === this.aspect) return S.view;
    const c = this.tmpc || (this.tmpc = new T.PerspectiveCamera(50, 1, 0.3, 520)), v = new T.Vector3(), gz = -F.HL, side = this.side, B = side ? { h: 13, b: 16.5, l: 5.9, lo: -0.52, hi: 0.6, w: 0.8 } : { h: 22, b: 17.5, l: 7.7, lo: -0.48, hi: 0.66, w: 0.88 }, fov = side ? 37 : clamp(this.fit(12.2, 32, 1), 30, 60);
    const P = [[S.bx, 0, S.bz], [-F.GW - 0.3, 0, gz], [F.GW + 0.3, 0, gz], [-F.GW, F.GH, gz], [F.GW, F.GH, gz]]; for (const p of S.mates) P.push([p.x - 0.7, 0, p.z], [p.x + 0.7, 1.9, p.z]);
    c.fov = fov; c.aspect = this.aspect; c.updateProjectionMatrix(); const yaw = Math.atan2(-S.bx, S.bz + F.HL), tan = Math.tan((fov * Math.PI) / 360); let best = null;
    for (const f of [0, 0.35, 0.7, 1]) {
      const y = clamp(yaw * f, -0.75, 0.75), ux = Math.sin(y), uz = -Math.cos(y); let lat = 0, l = B.l, k = 0.7, ok = false, w = 0; // ux,uz=見る向き lat=横ずれ l=見る点までの距離
      for (; k < 3.2 && !ok; k *= 1.06) for (let n = 0; n < 6 && !ok; n++) {
        const X = S.bx - uz * lat, Z = S.bz + ux * lat, H = B.h * k, b = B.b * k; c.position.set(X - ux * b, H, Z - uz * b); c.lookAt(X + ux * l, 0, Z + uz * l); c.updateMatrixWorld(); let a = 9, e = -9, lo = 9, hi = -9;
        const Q = P.map((q) => { v.set(...q).project(c); a = Math.min(a, v.x); e = Math.max(e, v.x); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); return v.x; });
        ok = a > -B.w && e < B.w && lo > B.lo && hi < B.hi; w = Q[2] - Q[1]; const R = hyp(H, b + l) * tan;
        if (ok) { if (!best || w > best.w) best = { a: this.aspect, w, k, fov, ux, uz, x: X - ux * b, y: H, z: Z - uz * b, lx: X + ux * l, lz: Z + uz * l }; } else { lat += ((a + e) / 2) * R * this.aspect * 0.8; l += ((lo + hi - B.lo - B.hi) / 2) * R * 1.2; }
      }
    }
    return (S.view = best || { a: this.aspect, w: 0, k: 2, fov, ux: 0, uz: -1, x: 0, y: B.h * 2, z: S.bz + B.b * 2, lx: 0, lz: S.bz - B.l * 2 });
  }
  relay(dt, S, b, fly) {
    const V = this.frame(S), f = fly ? clamp01((S.bz - b.z) / (F.HL + S.bz)) : 0, d = f * 7 * V.k;
    this.tp.set(V.x + V.ux * d, V.y * (1 - f * 0.27), V.z + V.uz * d); this.tl.set(lerp(V.lx, 0, f * 0.55), 0, lerp(V.lz, -F.HL + 3, f * 0.55)); this.tf = V.fov - (this.side ? f * 6 : 0); this.apply(dt, 5);
  }
  toGround(nx, ny) { const v = this.tmp || (this.tmp = new T.Vector3()); v.set(nx, ny, 0.5).unproject(this.cam).sub(this.cam.position); const t = -this.cam.position.y / v.y; return { x: this.cam.position.x + v.x * t, z: this.cam.position.z + v.z * t, ok: t > 0 }; }
  // 守る: ゴール裏からキーパー越し
  save(dt, b, s, u = 0) { const d = this.side ? 7.5 : 11.5; this.tp.set(b.x * 0.04, (this.side ? 4.1 : 5.5) - u * 0.4, s * (F.HL + d)); this.tl.set(b.x * 0.12, this.side ? 1 : 0.75, s * (F.HL - 4)); this.tf = this.side ? 46 : this.fit(8.6, d, 0.98); this.apply(dt, 7); }
  hero(dt, x, z, h, a, dist = 4.6, y = 1.5) { this.tp.set(x + Math.sin(a) * dist, y, z + Math.cos(a) * dist); this.tl.set(x, h, z); this.tf = this.side ? 38 : 50; this.apply(dt, 6); }
  free(dt, px, py, pz, lx, ly, lz, fov, rate = 8) { this.tp.set(px, py, pz); this.tl.set(lx, ly, lz); this.tf = fov; this.apply(dt, rate); }
  // 画面座標(-1..1) → ゴール面の (x,y)
  toGoal(nx, ny, z) { const v = this.tmp || (this.tmp = new T.Vector3()); v.set(nx, ny, 0.5).unproject(this.cam).sub(this.cam.position); const t = (z - this.cam.position.z) / v.z; return { x: this.cam.position.x + v.x * t, y: this.cam.position.y + v.y * t, ok: t > 0 }; }
  project(x, y, z) { const v = this.tmp2 || (this.tmp2 = new T.Vector3()); v.set(x, y, z).project(this.cam); return v; }
}
