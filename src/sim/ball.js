// ボール物理。放物線・転がり・カーブ・ポスト・ネット。
import { clamp, hyp } from '../core/math.js';

export const TEAM = 8; // 片側の人数（キーパーを入れて）
export const F = { HW: 22, HL: 34, GW: 3.5, GH: 2.6, GD: 1.9, BOXW: 12.5, BOXL: 11, PK: 9.5 };
export const BR = 0.17; // ボール半径
export const G = 11.2; // 少し重めの重力でキビキビさせる
const MU = 2.6; // 転がり減速 m/s^2
const KG = 0.32; // 地上の速度比例抵抗
const KA = 0.2; // 空中の速度比例抵抗

export class Ball {
  constructor() { this.reset(0, 0); }
  reset(x, z, y = BR) {
    this.x = x; this.y = y; this.z = z;
    this.vx = this.vy = this.vz = 0;
    this.curl = 0; // 横方向の曲がり
    this.path = null; // 描いた線に沿って飛ぶとき
    this.inNet = 0;
    this.spin = 0;
    this.fire = false; // 必殺シュートの炎
  }
  get speed() { return hyp(this.vx, this.vz); }
  // 1ステップ進める。bounce などのイベントは cb(type, power)
  step(dt, cb, wet = 1) {
    if (this.path) {
      const p = this.path;
      p.t += dt;
      const u = clamp(p.t / p.T, 0, 1), w = 1 - u;
      const nx = w * w * p.a[0] + 2 * w * u * p.b[0] + u * u * p.c[0];
      const ny = Math.max(BR, w * w * p.a[1] + 2 * w * u * p.b[1] + u * u * p.c[1]);
      const nz = w * w * p.a[2] + 2 * w * u * p.b[2] + u * u * p.c[2];
      this.vx = (nx - this.x) / dt; this.vy = (ny - this.y) / dt; this.vz = (nz - this.z) / dt;
      this.x = nx; this.y = ny; this.z = nz;
      if (u >= 1) this.path = null;
      return;
    }
    const sp = hyp(this.vx, this.vz);
    const air = this.y > BR + 0.02 || this.vy > 0.6;
    if (air) {
      this.vy -= G * dt;
      const k = Math.exp(-KA * dt);
      this.vx *= k; this.vz *= k;
      if (this.curl && sp > 1) {
        const a = this.curl * dt * Math.min(1, sp / 14);
        const nx = -this.vz / sp, nz = this.vx / sp;
        this.vx += nx * a; this.vz += nz * a;
        this.curl *= Math.exp(-0.5 * dt);
      }
    } else if (sp > 0) {
      const ns = Math.max(0, sp - (MU * wet + KG * wet * sp) * dt);
      this.vx *= ns / sp; this.vz *= ns / sp;
      this.vy = 0; this.y = BR;
      if (this.curl) this.curl *= Math.exp(-2 * dt);
    }
    this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt;
    if (this.y < BR) {
      this.y = BR;
      if (this.vy < -1.2) {
        cb && cb('bounce', -this.vy);
        this.vy = -this.vy * 0.56;
        this.vx *= 0.86; this.vz *= 0.86;
      } else this.vy = 0;
    }
  }
  // 先の軌道（1/30秒刻み）
  predict(out, n = 90, wet = 1) {
    const b = TMP;
    b.x = this.x; b.y = this.y; b.z = this.z; b.vx = this.vx; b.vy = this.vy; b.vz = this.vz; b.curl = this.curl;
    b.path = this.path ? { ...this.path } : null;
    out.length = 0;
    for (let i = 0; i < n; i++) {
      b.step(1 / 60, null, wet); b.step(1 / 60, null, wet);
      out.push(b.x, b.y, b.z);
    }
    return out;
  }
}
const TMP = new Ball();

// 距離 d に到達速度 va で届く初速（グラウンダー）
export function groundSpeed(d, va = 6, wet = 1) {
  let v = va;
  const n = 24, h = d / n;
  for (let i = 0; i < n; i++) v += ((MU * wet + KG * wet * v) / v) * h;
  return Math.min(v, 30);
}
export function groundTime(d, v0, wet = 1) {
  let v = v0, t = 0, x = 0;
  while (x < d && v > 0.5 && t < 5) { v -= (MU * wet + KG * wet * v) / 30; x += v / 30; t += 1 / 30; }
  return t;
}
// (dx,dz) 離れた高さ ty に T 秒で落とす初速
export function loftVel(dx, dz, y0, ty, T) {
  const k = KA / (1 - Math.exp(-KA * T));
  return { vx: dx * k, vz: dz * k, vy: (ty - y0) / T + 0.5 * G * T };
}
// 初速 v で距離 d を飛ぶ時間（空気抵抗込み）
export function flightTime(d, v) { return -Math.log(Math.max(0.05, 1 - (d * KA) / v)) / KA; }
