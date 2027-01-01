// 選手の3Dモデル。外部素材を使わず、形・服・顔・動きをすべてコードで作る。
import { BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute, SkinnedMesh, Bone, Skeleton, MeshLambertMaterial, CanvasTexture, SRGBColorSpace, Color, LinearMipmapLinearFilter } from '../../vendor/three.js';
import { clamp, clamp01, lerp, smooth } from '../core/math.js';
import { ACC, SKIN_TONES, HAIR_COLORS, mix, luma } from '../data/teams.js';
import { STATES } from '../sim/match.js';

const TAU = Math.PI * 2;
// ---- 骨 ----
export const B = { hips: 0, spine: 1, chest: 2, head: 3, armL: 4, foreL: 5, armR: 6, foreR: 7, thighL: 8, shinL: 9, footL: 10, thighR: 11, shinR: 12, footR: 13 };
const BONES = [
  ['hips', -1, 0, 0.86, 0], ['spine', 0, 0, 0.98, 0], ['chest', 1, 0, 1.16, 0], ['head', 2, 0, 1.45, 0],
  ['armL', 2, 0.225, 1.345, 0], ['foreL', 4, 0.262, 1.09, 0], ['armR', 2, -0.225, 1.345, 0], ['foreR', 6, -0.262, 1.09, 0],
  ['thighL', 0, 0.105, 0.84, 0], ['shinL', 8, 0.112, 0.46, 0], ['footL', 9, 0.115, 0.1, 0],
  ['thighR', 0, -0.105, 0.84, 0], ['shinR', 11, -0.112, 0.46, 0], ['footR', 12, -0.115, 0.1, 0],
];
// ---- 絵の置き場所（512x512 のアトラス） ----
const AT = 512;
const R = { torso: [0, 0, 512, 208], sleeve: [0, 208, 256, 64], shorts: [256, 208, 256, 64], sock: [0, 272, 256, 48], skin: [264, 280, 40, 32], boot: [328, 280, 40, 32], hair: [392, 280, 40, 32], glove: [456, 280, 40, 32], head: [0, 320, 384, 192], sole: [400, 330, 40, 32] };

class Builder {
  constructor(q = 1) { this.q = q; this.p = []; this.n = []; this.uv = []; this.si = []; this.sw = []; this.ix = []; }
  vert(x, y, z, u, v, w) {
    this.p.push(x, y, z); this.uv.push(u / AT, 1 - v / AT);
    const a = w.slice(0, 4); while (a.length < 4) a.push([0, 0]);
    const s = a.reduce((q, e) => q + e[1], 0) || 1;
    this.si.push(...a.map((e) => e[0])); this.sw.push(...a.map((e) => e[1] / s));
    return this.p.length / 3 - 1;
  }
  // rings: [{x,y,z,rx,rz,w,sq}]  下から上へ
  tube(rings, seg, r, o = {}) {
    seg = Math.max(5, Math.round(seg * this.q));
    const st = this.p.length / 3, off = o.u0 ?? 0;
    rings.forEach((g, i) => {
      for (let j = 0; j <= seg; j++) {
        const f = j / seg, a = (f + off) * TAU, q = g.sq || 0; let c = Math.sin(a), s = Math.cos(a);
        if (q) { c = Math.sign(c) * Math.pow(Math.abs(c), 1 - q); s = Math.sign(s) * Math.pow(Math.abs(s), 1 - q); }
        const v = o.v ? o.v(i / (rings.length - 1)) : 1 - i / (rings.length - 1);
        this.vert((g.x || 0) + c * g.rx, g.y, (g.z || 0) + s * g.rz, r[0] + 2 + f * (r[2] - 4), r[1] + 2 + v * (r[3] - 4), g.w);
      }
    });
    const W = seg + 1;
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) { const a = st + i * W + j, b = a + 1, c = a + W, d = c + 1; this.ix.push(a, b, d, a, d, c); }
    for (const [cap, top] of [[o.capTop, true], [o.capBot, false]]) if (cap) {
      const i = top ? rings.length - 1 : 0, g = rings[i], k = st + i * W;
      const c = this.vert(g.x || 0, g.y + (top ? cap : -cap), g.z || 0, r[0] + r[2] / 2, r[1] + (top ? 3 : r[3] - 3), g.w);
      for (let j = 0; j < seg; j++) top ? this.ix.push(k + j, k + j + 1, c) : this.ix.push(k + j + 1, k + j, c);
    }
  }
  // 楕円体。fn(theta, phi) で半径を変えられる
  ball(cx, cy, cz, rx, ry, rz, segU, segV, r, w, o = {}) {
    if (this.q < 1) { segU = Math.max(5, Math.round(segU * this.q)); segV = Math.max(3, Math.round(segV * this.q)); }
    const st = this.p.length / 3, t0 = o.t0 || 0, W = segU + 1;
    for (let i = 0; i <= segV; i++) for (let j = 0; j <= segU; j++) {
      const f = j / segU, ph = (f - 0.5) * TAU, tm = o.tmax ? o.tmax(ph) : Math.PI, th = t0 + (i / segV) * (tm - t0), k = o.fn ? o.fn(th, ph) : 1;
      const x = Math.sin(th) * Math.sin(ph), y = Math.cos(th), z = Math.sin(th) * Math.cos(ph);
      const fu = o.flat ? 0.5 : f, fv = o.flat ? 0.5 : th / Math.PI;
      this.vert(cx + x * rx * k, cy + y * ry * k, cz + z * rz * k, r[0] + 2 + fu * (r[2] - 4), r[1] + 2 + fv * (r[3] - 4), w);
    }
    for (let i = 0; i < segV; i++) for (let j = 0; j < segU; j++) { const a = st + i * W + j, b = a + 1, c = a + W, d = c + 1; this.ix.push(a, c, d, a, d, b); }
  }
  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.setAttribute('skinIndex', new Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.ix);
    g.computeVertexNormals();
    // 継ぎ目の法線をそろえる
    const P = this.p, N = g.attributes.normal.array, map = new Map();
    for (let i = 0; i < P.length; i += 3) { const k = `${P[i].toFixed(3)},${P[i + 1].toFixed(3)},${P[i + 2].toFixed(3)}`; const a = map.get(k); if (a) a.push(i); else map.set(k, [i]); }
    for (const a of map.values()) if (a.length > 1) { let x = 0, y = 0, z = 0; for (const i of a) { x += N[i]; y += N[i + 1]; z += N[i + 2]; } const l = Math.hypot(x, y, z) || 1; for (const i of a) { N[i] = x / l; N[i + 1] = y / l; N[i + 2] = z / l; } }
    return g;
  }
}

const geoCache = new Map();
// far: 遠くの選手用の、面の少ない形
export function bodyGeometry(hair, gk, far, ac = 0) {
  const key = `${hair}${gk ? 'g' : ''}${far ? 'f' : ''}.${ac}`;
  if (geoCache.has(key)) return geoCache.get(key);
  const b = new Builder(far ? 0.56 : 1);
  // 胴（ユニフォーム）
  b.tube([
    { y: 0.8, rx: 0.185, rz: 0.138, w: [[B.hips, 1]] }, { y: 0.88, rx: 0.188, rz: 0.138, w: [[B.hips, 0.8], [B.spine, 0.2]] },
    { y: 0.99, rx: 0.18, rz: 0.13, w: [[B.hips, 0.3], [B.spine, 0.7]] }, { y: 1.1, rx: 0.19, rz: 0.132, w: [[B.spine, 0.6], [B.chest, 0.4]] },
    { y: 1.22, rx: 0.212, rz: 0.14, w: [[B.chest, 1]] }, { y: 1.32, rx: 0.215, rz: 0.132, w: [[B.chest, 1]] }, { y: 1.385, rx: 0.17, rz: 0.11, w: [[B.chest, 1]] }, { y: 1.42, rx: 0.092, rz: 0.085, w: [[B.chest, 1]] },
  ], 16, R.torso, { u0: -0.25 });
  // 首
  b.tube([{ y: 1.38, rx: 0.07, rz: 0.07, w: [[B.chest, 1]] }, { y: 1.5, rx: 0.068, rz: 0.068, w: [[B.head, 1]] }], 8, R.skin);
  // 腕
  for (const [sg, ua, fa] of [[1, B.armL, B.foreL], [-1, B.armR, B.foreR]]) {
    const X = (x) => x * sg;
    b.tube([
      { x: X(0.255), y: 1.12, rx: 0.079, rz: 0.082, w: [[ua, 0.85], [fa, 0.15]] }, { x: X(0.25), y: 1.2, rx: 0.081, rz: 0.084, w: [[ua, 1]] }, { x: X(0.236), y: 1.3, rx: 0.084, rz: 0.088, w: [[ua, 0.9], [B.chest, 0.1]] },
      { x: X(0.205), y: 1.372, rx: 0.068, rz: 0.078, w: [[ua, 0.6], [B.chest, 0.4]] },
    ], 10, R.sleeve, { capTop: 0.018 });
    const skin = gk ? R.sleeve : ac === 4 ? R.glove : R.skin;
    b.tube([
      { x: X(0.272), y: 0.86, rx: 0.042, rz: 0.044, w: [[fa, 1]] }, { x: X(0.268), y: 0.98, rx: 0.053, rz: 0.055, w: [[fa, 1]] }, { x: X(0.263), y: 1.07, rx: 0.054, rz: 0.056, w: [[fa, 0.65], [ua, 0.35]] },
      { x: X(0.258), y: 1.18, rx: 0.056, rz: 0.058, w: [[ua, 1]] },
    ], 8, skin);
    b.ball(X(0.274), 0.8, 0.012, gk ? 0.074 : 0.05, gk ? 0.085 : 0.066, gk ? 0.066 : 0.053, 8, 6, gk ? R.glove : R.skin, [[fa, 1]], { flat: true });
    if (ac === 3) b.tube([{ x: X(0.271), y: 0.89, rx: 0.058, rz: 0.06, w: [[fa, 1]] }, { x: X(0.269), y: 0.95, rx: 0.06, rz: 0.062, w: [[fa, 1]] }], 8, R.glove);
  }
  // 脚
  for (const [sg, th, sh, ft] of [[1, B.thighL, B.shinL, B.footL], [-1, B.thighR, B.shinR, B.footR]]) {
    const X = (x) => x * sg;
    b.tube([
      { x: X(0.118), y: 0.545, rx: 0.123, rz: 0.13, w: [[th, 1]] }, { x: X(0.112), y: 0.66, rx: 0.122, rz: 0.132, w: [[th, 1]] }, { x: X(0.1), y: 0.78, rx: 0.112, rz: 0.135, w: [[th, 0.75], [B.hips, 0.25]] },
      { x: X(0.085), y: 0.87, rx: 0.103, rz: 0.132, w: [[B.hips, 0.8], [th, 0.2]] },
    ], 12, R.shorts);
    b.tube([
      { x: X(0.112), y: 0.395, rx: 0.069, rz: 0.073, w: [[sh, 0.9], [th, 0.1]] }, { x: X(0.112), y: 0.46, rx: 0.072, rz: 0.076, w: [[sh, 0.5], [th, 0.5]] }, { x: X(0.112), y: 0.54, rx: 0.083, rz: 0.088, w: [[th, 1]] }, { x: X(0.11), y: 0.68, rx: 0.098, rz: 0.106, w: [[th, 1]] },
    ], 10, R.skin);
    b.tube([
      { x: X(0.115), y: 0.075, rx: 0.052, rz: 0.057, w: [[ft, 0.6], [sh, 0.4]] }, { x: X(0.115), y: 0.17, rx: 0.056, rz: 0.061, w: [[sh, 1]] }, { x: X(0.113), y: 0.3, rx: 0.078, rz: 0.086, z: -0.012, w: [[sh, 1]] }, { x: X(0.112), y: 0.4, rx: 0.076, rz: 0.08, w: [[sh, 0.9], [th, 0.1]] }, { x: X(0.112), y: 0.425, rx: 0.074, rz: 0.078, w: [[sh, 0.8], [th, 0.2]] },
    ], 10, R.sock);
    if (ac === 6) b.tube([{ x: X(0.112), y: 0.42, rx: 0.081, rz: 0.086, w: [[sh, 0.8], [th, 0.2]] }, { x: X(0.112), y: 0.47, rx: 0.086, rz: 0.093, w: [[sh, 0.5], [th, 0.5]] }, { x: X(0.112), y: 0.525, rx: 0.088, rz: 0.093, w: [[th, 1]] }], 10, R.glove);
    // スパイク
    b.ball(X(0.118), 0.06, 0.05, 0.066, 0.066, 0.15, 10, 7, R.boot, [[ft, 1]], { flat: true, fn: (t) => (t > 2.0 ? 0.92 : 1) });
    b.ball(X(0.118), 0.022, 0.05, 0.068, 0.026, 0.152, 10, 4, R.sole, [[ft, 1]], { flat: true });
  }
  // 頭: 少し大きめにして表情を見せる
  const hw = [[B.head, 1]], hy = 1.665;
  b.ball(0, hy, 0.012, 0.188, 0.212, 0.196, 20, 14, R.head, hw, { fn: (t, p) => { const jaw = smooth(1.75, 2.7, t); return 1 - jaw * 0.1 * (1 - Math.max(0, Math.cos(p)) * 0.55) + (Math.abs(p) < 0.3 && t > 1.5 && t < 1.95 ? 0 : 0); } });
  b.ball(0, hy - 0.022, 0.206, 0.024, 0.026, 0.026, 8, 5, R.skin, hw, { flat: true }); // 鼻
  for (const sg of [1, -1]) b.ball(sg * 0.187, hy - 0.012, 0.0, 0.024, 0.045, 0.036, 8, 5, R.skin, hw, { flat: true }); // 耳
  hairGeo(b, hair, hy, hw);
  const ring = (y0, y1, r) => b.tube([{ y: hy + y0, rx: r, rz: r + 0.007, z: 0.004, w: hw }, { y: hy + y1, rx: r - 0.006, rz: r + 0.001, z: 0.004, w: hw }], 18, R.glove);
  if (ac === 1) ring(0.07, 0.115, 0.212); else if (ac === 2) ring(0.0, 0.028, 0.207); else if (ac === 5) b.ball(0, hy - 0.018, 0.2, 0.052, 0.042, 0.036, 8, 5, R.glove, hw, { flat: true });
  const g = b.build();
  geoCache.set(key, g);
  return g;
}
function hairGeo(b, k, hy, w) {
  const cap = (front, side, back, t, fn, seg = 18, sv = 7) => b.ball(0, hy + 0.008, 0, 0.196 + t, 0.216 + t, 0.202 + t, seg, sv, R.hair, w, {
    flat: true, fn, tmax: (p) => { const c = Math.cos(p); return c > 0 ? lerp(side, front, Math.pow(c, 0.7)) : lerp(side, back, Math.pow(-c, 0.7)); },
  });
  const saw = (p, n, a) => 1 + a * (Math.abs(((p * n) / TAU) % 1) - 0.5);
  if (k === 0) cap(0.95, 1.5, 2.15, 0.02, (t, p) => 1 + 0.03 * Math.sin(p * 5) * Math.sin(t * 3)); // 短髪
  else if (k === 1) { cap(0.95, 1.45, 2.1, 0.012); for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.03 + 0.135 * Math.sqrt(i / 15), th = r * 4.6; b.ball(Math.sin(a) * r, hy + Math.cos(th) * 0.215, Math.cos(a) * r - 0.01, 0.042, 0.105, 0.042, 6, 5, R.hair, w, { flat: true, fn: (t) => (t < 1.3 ? 1 : 0.8) }); } } // 逆立ち
  else if (k === 2) { cap(1.12, 1.62, 2.25, 0.028, (t, p) => 1 + 0.09 * Math.max(0, Math.sin(p - 0.9)) * Math.sin(Math.min(t * 1.6, 3.1))); b.ball(0.06, hy + 0.13, 0.145, 0.13, 0.065, 0.075, 10, 6, R.hair, w, { flat: true }); } // 流し前髪
  else if (k === 3) cap(0.85, 1.35, 2.0, 0.004); // 坊主
  else if (k === 4) b.ball(0, hy + 0.075, -0.035, 0.272, 0.255, 0.26, 18, 9, R.hair, w, { flat: true, tmax: (p) => (Math.cos(p) > 0.25 ? 1.35 : 2.35), fn: (t, p) => 1 + 0.025 * Math.sin(p * 9) * Math.sin(t * 9) }); // アフロ
  else if (k === 5) { cap(0.86, 1.4, 2.1, 0.012); b.ball(0, hy + 0.155, -0.165, 0.075, 0.07, 0.075, 10, 7, R.hair, w, { flat: true }); } // 団子
  else if (k === 6) { cap(0.8, 1.2, 1.95, 0.003); for (let i = 0; i < 8; i++) { const a = -0.75 + i * 0.32; b.ball(0, hy + Math.cos(a) * 0.235, -Math.sin(a) * 0.215, 0.035, 0.075 - Math.abs(i - 3) * 0.004, 0.06, 8, 6, R.hair, w, { flat: true }); } } // モヒカン
  else if (k === 8) { cap(0.95, 1.4, 2.0, 0.016); for (let i = 0; i < 17; i++) { const a = 0.95 + (i / 16) * (TAU - 1.9), r = 0.2; for (let j = 0; j < 3; j++) b.ball(Math.sin(a) * (r + j * 0.006), hy + 0.07 - j * 0.085, Math.cos(a) * (r + j * 0.004), 0.027, 0.058, 0.027, 5, 4, R.hair, w, { flat: true }); } } // 編みこみ
  else if (k === 9) { cap(0.9, 1.5, 2.2, 0.014); b.ball(0, hy + 0.06, -0.225, 0.05, 0.05, 0.05, 8, 6, R.hair, w, { flat: true }); b.ball(0, hy - 0.075, -0.275, 0.05, 0.135, 0.05, 8, 7, R.hair, w, { flat: true }); } // 後ろで結ぶ
  else if (k === 10) { /* そり上げ */ }
  else if (k === 11) { cap(0.95, 1.45, 2.1, 0.012); for (let i = 0; i < 26; i++) { const a = i * 2.4, th = 0.12 + 1.5 * Math.sqrt(i / 26), q = Math.sin(th) * 0.205, z = Math.cos(a) * q - 0.012; if (z < 0.15) b.ball(Math.sin(a) * q, hy + Math.cos(th) * 0.225 + 0.01, z, 0.055, 0.05, 0.055, 6, 4, R.hair, w, { flat: true }); } } // くせ毛
  else if (k === 12) { cap(0.95, 1.4, 2.0, 0.018); for (let i = 0; i < 15; i++) { const a = 0.9 + (i / 14) * (TAU - 1.8); for (let j = 0; j < 4; j++) b.ball(Math.sin(a) * (0.205 + j * 0.008), hy + 0.05 - j * 0.09, Math.cos(a) * (0.205 + j * 0.006), 0.031, 0.062, 0.031, 5, 4, R.hair, w, { flat: true }); } } // 長い編みこみ
  else if (k === 13) { cap(1.05, 1.62, 2.5, 0.024, (t, p) => saw(p, 9, 0.09 * smooth(1.2, 2.4, t))); for (let i = 0; i < 7; i++) { const a = Math.PI - 0.9 + i * 0.3; b.ball(Math.sin(a) * 0.17, hy - 0.2, Math.cos(a) * 0.185, 0.035, 0.085, 0.03, 6, 5, R.hair, w, { flat: true }); } } // えり足の長い髪
  else if (k === 14) cap(0.74, 1.42, 2.2, 0.024, (t, p) => 1 + 0.03 * Math.sin(p * 14) * Math.sin(Math.min(t * 1.5, 3.1))); // なでつけ
  else if (k === 15) { cap(0.9, 1.42, 2.15, 0.018); b.ball(0, hy + 0.165, 0.115, 0.135, 0.085, 0.13, 12, 8, R.hair, w, { flat: true }); b.ball(0, hy + 0.215, 0.02, 0.12, 0.06, 0.15, 10, 6, R.hair, w, { flat: true }); } // リーゼント
  else if (k === 16) { cap(0.86, 1.38, 2.05, 0.008); b.tube([{ y: hy + 0.075, rx: 0.186, rz: 0.19, z: -0.01, w, sq: 0.25 }, { y: hy + 0.17, rx: 0.176, rz: 0.18, z: -0.01, w, sq: 0.3 }, { y: hy + 0.262, rx: 0.168, rz: 0.172, z: -0.01, w, sq: 0.3 }], 14, R.hair, { capTop: 0.008 }); } // 角刈り
  else if (k === 17) cap(1.3, 1.62, 2.05, 0.04, (t) => 1 + 0.05 * Math.sin(Math.min(t * 1.7, 3.1))); // 丸い前髪
  else { cap(1.02, 1.75, 2.62, 0.026, (t) => 1 + smooth(1.6, 2.6, t) * 0.12); } // 長め
}

// ---- 服と顔の絵 ----
function pattern(c, k, x, y, w, h, part) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = k.c1; c.fillRect(x, y, w, h);
  c.fillStyle = k.c2;
  const half = w / 2;
  if (part === 'sleeve') {
    if (k.pat === 'sleeves') c.fillRect(x, y, w, h);
    else if (k.pat === 'hoops') { for (let i = 0; i < 2; i++) c.fillRect(x, y + h * (0.18 + i * 0.5), w, h * 0.25); } else c.fillRect(x, y + h * 0.82, w, h * 0.18);
  } else if (k.pat === 'stripes') { for (let i = 0; i < 12; i++) if (i % 2) c.fillRect(x + (i * w) / 12, y, w / 12, h); } else if (k.pat === 'pin') { c.globalAlpha = 0.85; for (let i = 0; i < 20; i++) c.fillRect(x + ((i + 0.5) * w) / 20 - 2, y, 4, h); } else if (k.pat === 'hoops') { for (let i = 0; i < 6; i++) if (i % 2) c.fillRect(x, y + h * 0.1 + (i * h) / 6.5, w, h / 6.5); } else if (k.pat === 'halves') { c.fillRect(x + half * 0.5, y, half, h); } else if (k.pat === 'sash') {
    for (const o of [0, half]) { c.beginPath(); c.moveTo(x + o + half * 0.02, y + h * 0.05); c.lineTo(x + o + half * 0.3, y + h * 0.05); c.lineTo(x + o + half * 0.98, y + h * 0.82); c.lineTo(x + o + half * 0.7, y + h * 0.82); c.fill(); }
  } else if (k.pat === 'check') { const n = 16, s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) c.fillRect(x + i * s, y + j * s, s, s); } else if (k.pat === 'band') c.fillRect(x, y + h * 0.36, w, h * 0.24);
  c.restore();
}
export function kitTexture(kit, o) {
  const S = o.size || 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d'); c.scale(S / AT, S / AT);
  const look = o.look, skin = SKIN_TONES[look.skin], dark = mix(skin, '#5a2a1a', 0.28);
  // 胴
  let [x, y, w, h] = R.torso;
  pattern(c, kit, x, y, w, h, 'torso');
  c.fillStyle = kit.pat === 'plain' || kit.pat === 'pin' ? kit.c2 : luma(kit.c1) > 0.5 ? mix(kit.c1, '#000000', 0.45) : mix(kit.c1, '#ffffff', 0.6);
  c.fillRect(x, y, w, 9); // えり
  c.fillRect(x, y + h - 7, w, 7);
  // 側面の陰
  const g = c.createLinearGradient(x, 0, x + w, 0);
  for (let i = 0; i < 2; i++) { const o0 = i * 0.5; g.addColorStop(o0, 'rgba(0,0,0,.2)'); g.addColorStop(o0 + 0.1, 'rgba(0,0,0,0)'); g.addColorStop(o0 + 0.4, 'rgba(0,0,0,0)'); g.addColorStop(Math.min(1, o0 + 0.4999), 'rgba(0,0,0,.2)'); }
  c.fillStyle = g; c.fillRect(x, y, w, h);
  const ink = kit.num || (luma(kit.pat === 'halves' || kit.pat === 'stripes' ? mix(kit.c1, kit.c2, 0.5) : kit.c1) > 0.55 ? '#17181c' : '#ffffff');
  const edge = luma(ink) > 0.5 ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.75)';
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const text = (t, px, py, fs, sx = 1) => { c.save(); c.translate(px, py); c.scale(sx, 1); c.font = `900 ${fs}px "Dela Gothic One", sans-serif`; c.lineWidth = fs * 0.12; c.strokeStyle = edge; c.strokeText(t, 0, 0); c.fillStyle = ink; c.fillText(t, 0, 0); c.restore(); };
  text(String(o.num), 384, y + 112, 104, 0.8); // 背番号
  if (o.label) text(o.label, 384, y + 40, 26, 0.9);
  text(String(o.num), 160, y + 70, 34, 0.9);
  c.beginPath(); c.fillStyle = ink; c.arc(97, y + 62, 11, 0, TAU); c.fill(); c.fillStyle = kit.c2; c.beginPath(); c.arc(97, y + 62, 7, 0, TAU); c.fill(); // エンブレム
  // 袖・パンツ・ソックス
  pattern(c, kit, ...R.sleeve, 'sleeve');
  [x, y, w, h] = R.shorts; c.fillStyle = kit.shorts; c.fillRect(x, y, w, h); c.fillStyle = kit.shorts === kit.c1 ? kit.c2 : kit.c1; c.fillRect(x + w * 0.2, y, w * 0.09, h); c.fillRect(x + w * 0.71, y, w * 0.09, h);
  [x, y, w, h] = R.sock; c.fillStyle = kit.socks; c.fillRect(x, y, w, h); c.fillStyle = kit.socks === kit.c1 ? kit.c2 : kit.c1; c.fillRect(x, y + 5, w, 7);
  const flat = (r, col) => { c.fillStyle = col; c.fillRect(r[0] - 6, r[1] - 6, r[2] + 12, r[3] + 12); };
  flat(R.skin, skin); flat(R.boot, o.boot || '#17181c'); flat(R.hair, HAIR_COLORS[look.hc]); flat(R.glove, o.gk || !look.ac ? o.glove || '#f2f2ee' : ACC[look.acc || 0]); flat(R.sole, '#e9e6dc');
  // 顔: 正面は中央
  [x, y, w, h] = R.head;
  c.fillStyle = skin; c.fillRect(x, y, w, h);
  const cx = x + w / 2, ey = y + h * 0.515, hair = HAIR_COLORS[look.hc];
  if (look.hair === 3 || look.hair === 6 || look.hair === 16) { c.fillStyle = mix(skin, hair, 0.72); c.fillRect(x, y, w, h * 0.27); c.fillRect(x, y, w * 0.24, h * 0.6); c.fillRect(x + w * 0.76, y, w * 0.24, h * 0.6); }
  // ほお・影
  c.fillStyle = 'rgba(214,84,60,.13)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(cx + s * 36, ey + 25, 13, 9, 0, 0, TAU); c.fill(); }
  if (look.beard === 2) { c.strokeStyle = mix(skin, hair, 0.8); c.lineCap = 'round'; c.lineWidth = 7; c.beginPath(); c.moveTo(cx - 17, ey + 31); c.quadraticCurveTo(cx, ey + 23, cx + 17, ey + 31); c.stroke(); } else if (look.beard) { c.fillStyle = mix(skin, hair, 0.5); c.beginPath(); c.moveTo(cx - 52, ey + 12); c.quadraticCurveTo(cx - 44, ey + 72, cx, ey + 76); c.quadraticCurveTo(cx + 44, ey + 72, cx + 52, ey + 12); c.quadraticCurveTo(cx + 34, ey + 34, cx, ey + 32); c.quadraticCurveTo(cx - 34, ey + 34, cx - 52, ey + 12); c.fill(); }
  const br = look.brow;
  for (const s of [-1, 1]) {
    const px = cx + s * 24;
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(px, ey, 10.5, 9.5, 0, 0, TAU); c.fill();
    c.fillStyle = '#20140f'; c.beginPath(); c.ellipse(px - s * 1.5, ey + 0.5, 6.4, 8.2, 0, 0, TAU); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(px - s * 1.5 + 2, ey - 3, 2, 0, TAU); c.fill();
    c.strokeStyle = mix(hair, '#1a120e', 0.45); c.lineCap = 'round'; c.lineWidth = [6, 7.5, 5, 8][br];
    c.beginPath(); c.moveTo(px - s * 11, ey - 13 + [2, 4, 0, 3][br]); c.lineTo(px + s * 12, ey - 16 + [-1, -4, 1, -1][br]); c.stroke();
  }
  if (look.ac === 2) { c.strokeStyle = ACC[look.acc || 0]; c.lineWidth = 5; for (const s of [-1, 1]) { c.fillStyle = 'rgba(150,205,235,.28)'; c.beginPath(); c.ellipse(cx + s * 24, ey, 18, 15, 0, 0, TAU); c.fill(); c.stroke(); } c.beginPath(); c.moveTo(cx - 6, ey - 2); c.lineTo(cx + 6, ey - 2); c.moveTo(cx - 42, ey - 2); c.lineTo(cx - 90, ey - 2); c.moveTo(cx + 42, ey - 2); c.lineTo(cx + 90, ey - 2); c.stroke(); }
  if (look.ac === 5) { c.strokeStyle = ACC[look.acc || 0]; c.lineWidth = 6; c.beginPath(); c.moveTo(cx - 88, ey + 2); c.lineTo(cx - 10, ey + 12); c.lineTo(cx + 10, ey + 12); c.lineTo(cx + 88, ey + 2); c.stroke(); }
  c.strokeStyle = mix(dark, '#3a1510', 0.5); c.lineWidth = 4; c.beginPath();
  if (look.mouth === 0) { c.moveTo(cx - 11, ey + 37); c.quadraticCurveTo(cx, ey + 43, cx + 11, ey + 37); c.stroke(); } else if (look.mouth === 1) { c.moveTo(cx - 10, ey + 39); c.lineTo(cx + 11, ey + 38); c.stroke(); } else { c.fillStyle = '#ffffff'; c.moveTo(cx - 12, ey + 35); c.quadraticCurveTo(cx, ey + 49, cx + 12, ey + 35); c.closePath(); c.fill(); c.stroke(); }
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 2; t.minFilter = LinearMipmapLinearFilter;
  return t;
}

// ---- 1人分 ----
const NB = BONES.length, PL = NB * 3 + 4; // 最後の4つ: 高さ, 全身回転x, z, y
export class Character {
  constructor(o) {
    this.o = o;
    const bones = BONES.map(([, p, x, y, z]) => { const b = new Bone(); const q = p < 0 ? null : BONES[p]; b.position.set(x - (q ? q[2] : 0), y - (q ? q[3] : 0), z - (q ? q[4] : 0)); return b; });
    BONES.forEach(([, p], i) => { if (p >= 0) bones[p].add(bones[i]); });
    this.bones = bones;
    this.tex = kitTexture(o.kit, o);
    this.mat = new MeshLambertMaterial({ map: this.tex });
    rim(this.mat);
    this.mesh = new SkinnedMesh(bodyGeometry(o.look.hair, o.gk, false, o.look.ac), this.mat);
    bones[B.head].scale.setScalar(1.13);
    this.mesh.add(bones[0]);
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new Skeleton(bones));
    this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    this.scale = (o.scale || 1) * (o.look.h || 1);
    this.mesh.scale.set(this.scale * (o.look.b || 1), this.scale, this.scale * (o.look.b || 1));
    this.cur = new Float32Array(PL); this.tgt = new Float32Array(PL);
    this.lastState = -1; this.seed = Math.random() * 10; this.time = 0;
    this.pose(this.tgt, { st: 'run', t: 0, spd: 0, ph: 0, lean: 0, v: 0, w: 0 }); this.cur.set(this.tgt);
  }
  // 画面に小さく映るときは軽い形に替える
  detail(far) { if (far !== this.far) { this.far = far; this.mesh.geometry = bodyGeometry(this.o.look.hair, this.o.gk, far, this.o.look.ac); } }
  dispose() { this.tex.dispose(); this.mat.dispose(); this.mesh.skeleton.dispose(); }
  // s: {x,y,z,h,spd,ph,st(状態名),t,lean,v,w,ready}
  apply(s, dt) {
    this.time += dt;
    this.tgt.fill(0);
    const rate = this.pose(this.tgt, s);
    const k = dt <= 0 ? 0 : s.snap ? 1 : 1 - Math.exp(-rate * dt), c = this.cur, t = this.tgt;
    const Y = NB * 3 + 3, dy = t[Y] - c[Y]; if (Math.abs(dy) > Math.PI) c[Y] += Math.sign(dy) * TAU; // 1回転したあと、逆回りに戻さない
    for (let i = 0; i < PL; i++) c[i] += (t[i] - c[i]) * k;
    for (let i = 0; i < NB; i++) this.bones[i].rotation.set(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]);
    const o = NB * 3;
    this.bones[0].position.y = BONES[0][3] + c[o];
    this.bones[0].rotation.x += c[o + 1]; this.bones[0].rotation.z += c[o + 2]; this.bones[0].rotation.y += c[o + 3];
    this.mesh.position.set(s.x, s.y || 0, s.z); this.mesh.rotation.y = s.h;
  }
  pose(a, s) {
    const set = (b, x, y = 0, z = 0) => { a[b * 3] = x; a[b * 3 + 1] = y; a[b * 3 + 2] = z; };
    const O = NB * 3, st = s.st, t = s.t, T = this.time + this.seed;
    let rate = 18;
    const amp = clamp01(s.spd / 7.6), ph = s.ph;
    // 走り・立ちを土台にする
    const sn = Math.sin(ph), cs = Math.cos(ph), idle = 1 - smooth(0.02, 0.25, amp), br = Math.sin(T * 1.9);
    const k = 0.35 + amp * 0.65, m = amp > 0.03 ? k : 0;
    set(B.thighL, -sn * 1.02 * m - 0.14 * amp - idle * 0.1, 0, 0.05 + idle * 0.07); set(B.thighR, sn * 1.02 * m - 0.14 * amp - idle * 0.1, 0, -0.05 - idle * 0.07);
    set(B.shinL, m * (0.22 + 1.5 * Math.max(0, cs)) + idle * 0.2); set(B.shinR, m * (0.22 + 1.5 * Math.max(0, -cs)) + idle * 0.2);
    set(B.footL, -0.1 * idle + m * 0.35 * Math.max(0, cs)); set(B.footR, -0.1 * idle + m * 0.35 * Math.max(0, -cs));
    set(B.armL, sn * 1.0 * m + 0.1 * idle, 0, 0.2 + idle * 0.03 * br); set(B.armR, -sn * 1.0 * m + 0.1 * idle, 0, -0.2 - idle * 0.03 * br);
    set(B.foreL, -(1.35 * amp + 0.32)); set(B.foreR, -(1.35 * amp + 0.32));
    set(B.spine, 0.06 + amp * 0.2, 0, -s.lean * 0.12); set(B.chest, 0.04 + amp * 0.07 + idle * br * 0.018, sn * 0.24 * m, -s.lean * 0.1); set(B.head, -0.05 - amp * 0.17, -sn * 0.15 * m, s.lean * 0.1);
    a[B.hips * 3 + 1] = -sn * 0.13 * m;
    a[O] = -0.025 - idle * 0.012 * (1 + br) + Math.abs(cs) * 0.06 * m - amp * 0.03; a[O + 1] = 0; a[O + 2] = -s.lean * 0.34; a[O + 3] = 0;

    if (s.ready && st === 'run' && amp < 0.55) { // キーパーの構え
      set(B.thighL, -0.65, 0, 0.26); set(B.thighR, -0.65, 0, -0.26); set(B.shinL, 0.95); set(B.shinR, 0.95); set(B.footL, -0.3); set(B.footR, -0.3);
      set(B.armL, -0.55, 0, 0.62); set(B.armR, -0.55, 0, -0.62); set(B.foreL, -0.75); set(B.foreR, -0.75); set(B.spine, 0.34); set(B.head, -0.3);
      a[O] = -0.135 + Math.sin(T * 7) * 0.015;
    }
    if (st === 'run' && s.v >= 10) { // 「かわす」の技ごとの体の動き（番号は sim/skill.js の SHOW の並び）
      const k2 = Math.floor(s.v / 10), u = clamp01(1 - (s.v % 10) / 0.45), f = Math.sin(u * Math.PI), w = Math.sin(u * TAU); rate = 30;
      if (k2 === 1) { set(B.thighR, -0.75 * f, 0, -0.55 * w); set(B.shinR, 0.5 * f); set(B.thighL, 0.15, 0, -0.5 * w); a[O + 2] = -0.24 * w; set(B.armL, 0.3, 0, 0.9 + 0.3 * w); set(B.armR, 0.3, 0, -0.9 + 0.3 * w); set(B.spine, 0.28, 0.3 * w, -0.2 * w); a[O] = -0.07 * f; } // 足を球の外へ回す
      else if (k2 === 2) { set(B.thighR, -0.95 * f, 0, -0.05); set(B.shinR, 0.15); set(B.footR, 0.4 * f); set(B.thighL, 0.5 * f); set(B.spine, 0.42 * f + 0.1); set(B.head, -0.3 * f); set(B.armL, -0.9 * f, 0, 0.5); set(B.armR, 0.9 * f, 0, -0.5); a[O] = -0.06 * f; } // つま先で前へ通す
      else if (k2 === 3) { set(B.thighR, -0.35, 0, -0.7 * Math.max(0, w)); set(B.thighL, -0.35, 0, 0.7 * Math.max(0, -w)); set(B.shinL, 0.6); set(B.shinR, 0.6); a[O + 2] = 0.34 * w; set(B.armL, 0.1, 0, 1.15); set(B.armR, 0.1, 0, -1.15); a[O] = -0.1 * f; } // 左右の足で続けて触る
      else if (k2 === 4) { a[O + 3] = u * TAU; set(B.armL, 0.2, 0, 1.25 * f + 0.2); set(B.armR, 0.2, 0, -1.25 * f - 0.2); set(B.thighR, -0.6 * f, 0, -0.1); set(B.shinR, 0.8 * f); set(B.head, 0.1, 0.5 * f); a[O] = -0.06 * f; rate = 60; } // 体ごと1回転
      else if (k2 === 5) { set(B.thighR, -0.8 * f); set(B.shinR, 1.15 * f); set(B.footR, -0.35 * f); set(B.thighL, -0.2); set(B.shinL, 0.45); set(B.spine, -0.16 * f); set(B.armL, 0.35, 0, 0.85); set(B.armR, 0.35, 0, -0.85); a[O] = -0.08 * f; } // 足裏で引く
      else { a[O] = 0.46 * f; set(B.thighL, -1.1 * f, 0, 0.12); set(B.thighR, -0.9 * f, 0, -0.12); set(B.shinL, 1.3 * f); set(B.shinR, 1.5 * f); set(B.armL, -0.5 * f, 0, 1.2 * f + 0.2); set(B.armR, -0.5 * f, 0, -1.2 * f - 0.2); } // 滑ってきた足を跳び越す
    }
    if (st === 'pass' && Math.abs(s.v) === 2) { // かかと: 体は前を向いたまま、足を後ろへ振る
      const u = t / (s.w || 0.3), f = u < 0.5 ? 1 : 1 - smooth(0.5, 1, u), R = s.v > 0; set(R ? B.thighR : B.thighL, 0.75 * f); set(R ? B.shinR : B.shinL, 1.25 * f); set(R ? B.footR : B.footL, -0.3 * f); set(B.spine, 0.3 * f); set(B.head, 0, (R ? -0.6 : 0.6) * f); set(B.armL, 0.2, 0, 0.8 * f + 0.2); set(B.armR, 0.2, 0, -0.8 * f - 0.2); rate = 32;
    } else if (st === 'kick' || st === 'pass') {
      // g: 蹴る足。左足で蹴るときは左右を入れ替える
      const big = st === 'kick' ? 1 : 0.62, u = t / (s.w || 0.4), f = u < 0.45 ? 1 : 1 - smooth(0.45, 1, u), g = s.v === -1 ? -1 : 1, [kT, kS, kF, kA, kE, oT, oS, oA, oE] = g > 0 ? [B.thighR, B.shinR, B.footR, B.armR, B.foreR, B.thighL, B.shinL, B.armL, B.foreL] : [B.thighL, B.shinL, B.footL, B.armL, B.foreL, B.thighR, B.shinR, B.armR, B.foreR];
      set(kT, -1.35 * big * f, 0, 0.12 * f * g); set(kS, 0.12); set(kF, 0.5 * f);
      set(oT, 0.28 * big * f); set(oS, 0.35);
      set(oA, -0.9 * big * f, 0, (0.9 * big * f + 0.2) * g); set(kA, 0.95 * big * f, 0, (-0.65 * big * f - 0.2) * g); set(oE, -0.4); set(kE, -0.5);
      set(B.spine, -0.18 * big * f, 0.3 * big * f * g); set(B.chest, 0, 0.35 * big * f * g); set(B.head, 0.12, -0.35 * big * f * g);
      a[O] = 0.03 * f; rate = 34;
    } else if (st === 'trap') {
      set(B.thighR, -0.75, 0, -0.1); set(B.shinR, 0.6); set(B.armL, 0.1, 0, 0.75); set(B.armR, 0.1, 0, -0.75); set(B.spine, 0.12); rate = 26;
    } else if (st === 'head') {
      const u = clamp01(t / (s.w || 0.45)), up = Math.sin(Math.min(1, u * 1.15) * Math.PI);
      a[O] = up * 0.52; set(B.thighL, -0.35, 0, 0.1); set(B.thighR, 0.35, 0, -0.1); set(B.shinL, 0.9 * up); set(B.shinR, 1.2 * up);
      set(B.armL, -0.7, 0, 1.1); set(B.armR, -0.7, 0, -1.1); set(B.foreL, -0.8); set(B.foreR, -0.8);
      const n = u < 0.35 ? -0.3 : 0.55; set(B.spine, n * 0.7); set(B.head, n); rate = 28;
    } else if (st === 'volley') { // 体を横に倒し、足を高く振りぬく
      const u = t / (s.w || 0.45), f = u < 0.5 ? 1 : 1 - smooth(0.5, 1, u), g = s.v === -1 ? -1 : 1, R = g > 0, kT = R ? B.thighR : B.thighL, kS = R ? B.shinR : B.shinL, kF = R ? B.footR : B.footL, oT = R ? B.thighL : B.thighR, oS = R ? B.shinL : B.shinR;
      set(kT, -1.75 * f, 0, -0.75 * f * g); set(kS, 0.1); set(kF, 0.55 * f); set(oT, 0.12 * f); set(oS, 0.3); set(R ? B.armL : B.armR, -0.7 * f, 0, (1.5 * f + 0.2) * g); set(R ? B.armR : B.armL, 0.9 * f, 0, (-1.1 * f - 0.2) * g); set(B.foreL, -0.3); set(B.foreR, -0.3);
      set(B.spine, -0.3 * f, 0.4 * f * g, 0.25 * f * g); set(B.head, 0.2 * f, -0.3 * f * g); a[O + 2] = 0.42 * f * g; a[O] = 0.1 * f; rate = 36;
    } else if (st === 'over') { // 背を向けて跳び、頭の上の球を蹴る
      const d = s.w || 0.85, u = clamp01(t / d), up = Math.sin(clamp01(u / 0.62) * Math.PI), dn = smooth(0.78, 1, u), b = smooth(0, 0.16, u) * (1 - dn), g = s.v === -1 ? -1 : 1, R = g > 0, kT = R ? B.thighR : B.thighL, kS = R ? B.shinR : B.shinL, oT = R ? B.thighL : B.thighR, oS = R ? B.shinL : B.shinR, f = u < 0.42 ? 1 : 1 - smooth(0.42, 0.7, u);
      a[O] = up * 0.78 - 0.84 * smooth(0.55, 0.72, u) * (1 - dn); a[O + 1] = -1.62 * b; set(kT, -2.1 * f); set(kS, 0.12); set(oT, -0.75 * b + 0.5 * f); set(oS, 1.5 * f + 0.4 * b); set(B.armL, 0.3 * b, 0, 1.5 * b + 0.2); set(B.armR, 0.3 * b, 0, -1.5 * b - 0.2); set(B.foreL, -0.4); set(B.foreR, -0.4); set(B.spine, 0.25 * b); set(B.head, 0.35 * b); rate = 40;
    } else if (st === 'divehead') { // 体ごと前へ飛びこむ
      const d = s.w || 0.95, u = clamp01(t / d), g = smooth(0.72, 1, u), l = 1 - g, fl = Math.sin(clamp01(u / 0.45) * Math.PI);
      a[O] = (-0.62 + fl * 0.62) * l; a[O + 1] = 1.34 * l * smooth(0, 0.12, u); set(B.armL, -2.3 * l, 0, 0.7 * l + 0.1); set(B.armR, -2.3 * l, 0, -0.7 * l - 0.1); set(B.foreL, -0.5); set(B.foreR, -0.5); set(B.thighL, 0.25 * l); set(B.thighR, 0.05); set(B.shinL, 0.25); set(B.shinR, 0.85 * l); set(B.head, -0.75 * l); set(B.spine, -0.12 * l); rate = 34;
    } else if (st === 'slide') {
      const g = smooth(0.62, 0.95, t);
      a[O] = lerp(-0.66, -0.05, g); a[O + 1] = lerp(-1.02, 0, g); a[O + 2] = lerp(0.25, 0, g);
      set(B.thighR, lerp(-0.45, 0, g), 0, -0.1); set(B.shinR, 0.04); set(B.footR, 0.3); set(B.thighL, lerp(-1.05, -0.3, g), 0, 0.35); set(B.shinL, lerp(1.75, 0.5, g));
      set(B.armL, 0.9 * (1 - g), 0, 1.0 * (1 - g) + 0.2); set(B.armR, 0.7 * (1 - g), 0, -1.15 * (1 - g) - 0.2); set(B.foreL, -0.3); set(B.foreR, -0.3); set(B.spine, 0.5 * (1 - g)); set(B.head, 0.45 * (1 - g)); rate = 26;
    } else if (st === 'fall') {
      const d = s.w || 0.8, g = smooth(d - 0.35, d, t), l = 1 - g;
      a[O] = -0.7 * l; a[O + 1] = 1.42 * l; set(B.armL, -2.2 * l, 0, 0.5); set(B.armR, -2.4 * l, 0, -0.5); set(B.foreL, -0.4); set(B.foreR, -0.4); set(B.thighL, 0.1); set(B.thighR, 0.05); set(B.shinL, 0.35 * l); set(B.shinR, 0.7 * l); set(B.head, -0.5 * l); rate = 15;
    } else if (st === 'dive') {
      const d = 0.55, u = clamp01(t / d), g = smooth(d + 0.2, d + 0.75, t), sd = Math.cos(s.h) * s.v, k2 = Math.abs(sd), sg = Math.sign(sd) || 1, hy = clamp(s.w, 0.1, 2.6);
      const tilt = lerp(0.35, 1.5, k2) * (1 - g) * Math.min(1, t * 9 + 0.2), fly = Math.sin(Math.min(1, u) * Math.PI);
      a[O + 2] = -sg * tilt;
      a[O] = (1 - g) * (lerp(0, -0.62, Math.max(u, 0.15) * k2) + fly * clamp(hy - 0.35, 0, 1.5) * 0.62 + (k2 < 0.3 ? (hy > 1.6 ? 0.35 * fly : hy < 0.7 ? -0.45 : 0) : 0));
      const up = (1 - g) * lerp(1.2, 2.9, clamp01(k2 * 1.4 + (hy > 1.5 ? 0.6 : 0)));
      set(B.armL, -up * 0.5, 0, up * (sg > 0 ? 1 : 0.86)); set(B.armR, -up * 0.5, 0, -up * (sg > 0 ? 0.86 : 1)); set(B.foreL, -0.12); set(B.foreR, -0.12);
      set(B.thighL, sg > 0 ? -0.25 : -0.9 * fly, 0, 0.12); set(B.thighR, sg > 0 ? -0.9 * fly : -0.25, 0, -0.12); set(B.shinL, sg > 0 ? 0.3 : 1.1 * fly); set(B.shinR, sg > 0 ? 1.1 * fly : 0.3); set(B.head, 0, 0, sg * 0.25); set(B.spine, 0); rate = 24;
    } else if (st === 'hold') {
      set(B.armL, -0.95, 0, -0.12); set(B.armR, -0.95, 0, 0.12); set(B.foreL, -0.75); set(B.foreR, -0.75); set(B.spine, 0.05);
    } else if (st === 'throwin') {
      set(B.armL, -2.75, 0, 0.14); set(B.armR, -2.75, 0, -0.14); set(B.foreL, -0.7); set(B.foreR, -0.7); set(B.spine, -0.18); set(B.head, 0.05);
    } else if (st === 'throw') {
      const u = clamp01(t / 0.22); set(B.armL, lerp(-3, -1.1, u), 0, 0.1); set(B.armR, lerp(-3, -1.1, u), 0, -0.1); set(B.foreL, -0.25); set(B.foreR, -0.25); set(B.spine, 0.35); rate = 30;
    } else if (st === 'juggle') { // リフティング
      const n = Math.floor(t / 0.62), u = (t / 0.62) % 1, k3 = Math.max(0, Math.cos(u * TAU)), R0 = n % 2 === 0, L1 = R0 ? B.thighR : B.thighL, S1 = R0 ? B.shinR : B.shinL, F1 = R0 ? B.footR : B.footL;
      set(L1, -0.95 * k3 - 0.05, 0, (R0 ? -0.08 : 0.08)); set(S1, 0.62 * k3 + 0.1); set(F1, -0.2 * k3); set(B.armL, 0.1, 0, 0.62 + 0.1 * k3); set(B.armR, 0.1, 0, -0.62 - 0.1 * k3); set(B.foreL, -0.75); set(B.foreR, -0.75); set(B.spine, 0.08); set(B.head, 0.32); a[O] = -0.03 - 0.02 * k3; a[O + 2] = (R0 ? 1 : -1) * 0.03; rate = 22;
    } else if (st === 'pose') { // 腰に手を当てて立つ
      set(B.armL, 0.15, 0, 0.62); set(B.armR, 0.15, 0, -0.62); set(B.foreL, -0.4, 0, -1.55); set(B.foreR, -0.4, 0, 1.55); set(B.thighL, 0, 0, 0.16); set(B.thighR, 0, 0, -0.16); set(B.shinL, 0.02); set(B.shinR, 0.02); set(B.head, -0.08, Math.sin(T * 0.8) * 0.12); rate = 10;
    } else if (st === 'cele') this.cele(a, set, O, s, t, T);
    else if (st === 'sad') {
      if (s.v === 0) { set(B.armL, -2.35, 0, -0.35); set(B.armR, -2.35, 0, 0.35); set(B.foreL, -1.9); set(B.foreR, -1.9); set(B.head, 0.25); set(B.spine, 0.12); } else if (s.v === 1) { set(B.thighL, -0.75, 0, 0.15); set(B.thighR, -0.75, 0, -0.15); set(B.shinL, 0.85); set(B.shinR, 0.85); set(B.armL, -0.95, 0, 0.12); set(B.armR, -0.95, 0, -0.12); set(B.foreL, -0.2); set(B.foreR, -0.2); set(B.spine, 0.6); set(B.head, 0.3); a[O] = -0.13; } else { set(B.head, 0.6); set(B.spine, 0.16); set(B.armL, 0, 0, 0.08); set(B.armR, 0, 0, -0.08); set(B.foreL, -0.1); set(B.foreR, -0.1); }
      rate = 9;
    }
    if (st === 'run' && s.v > 0) { // フェイント: またぎ
      const u = 1 - s.v / 0.45, q = Math.sin(u * TAU);
      a[O + 2] += q * 0.36; a[O + 3] += Math.sin(u * Math.PI) * 0.5 * Math.sign(q || 1); set(B.thighR, -0.9 * Math.max(0, q), 0, -0.55 * Math.max(0, q)); set(B.thighL, -0.9 * Math.max(0, -q), 0, 0.55 * Math.max(0, -q)); set(B.armL, 0.2, 0, 0.9); set(B.armR, 0.2, 0, -0.9); a[O] -= 0.08; rate = 30;
    }
    return rate;
  }
  cele(a, set, O, s, t, T) {
    const v = s.v, bob = Math.abs(Math.sin(T * 7));
    if (v === 10) { set(B.armL, 0, 0, 1.5 + Math.sin(T * 5) * 0.15); set(B.armR, 0, 0, -1.5 + Math.sin(T * 5) * 0.15); set(B.foreL, -0.05); set(B.foreR, -0.05); set(B.head, -0.3); return; } // 両手を広げて走る
    if (v === 11) { set(B.armL, -2.7, 0, 0.35); set(B.armR, -2.7, 0, -0.35); set(B.foreL, -0.3); set(B.foreR, -0.3); return; }
    if (v === 0) { // ひざ滑り
      a[O] = -0.42; a[O + 1] = -0.2; set(B.thighL, -0.35, 0, 0.24); set(B.thighR, -0.35, 0, -0.24); set(B.shinL, 1.95); set(B.shinR, 1.95); set(B.footL, 0.7); set(B.footR, 0.7); set(B.armL, -0.6, 0, 1.9 + bob * 0.2); set(B.armR, -0.6, 0, -1.9 - bob * 0.2); set(B.foreL, -0.5); set(B.foreR, -0.5); set(B.spine, -0.25); set(B.head, -0.35);
    } else if (v === 1) { // こぶしを突き上げて跳ねる
      a[O] = bob * 0.34; set(B.armR, -2.95 + bob * 0.4, 0, -0.1); set(B.foreR, -0.35 - (1 - bob) * 0.9); set(B.armL, 0.2, 0, 0.3); set(B.foreL, -1.6); set(B.shinL, 0.9 * bob); set(B.shinR, 0.7 * bob); set(B.head, -0.25);
    } else if (v === 2) { // 両手を上げて跳ねる
      a[O] = bob * 0.26; set(B.armL, -2.6, 0, 0.4 + bob * 0.2); set(B.armR, -2.6, 0, -0.4 - bob * 0.2); set(B.foreL, -0.3); set(B.foreR, -0.3); set(B.shinL, 0.8 * bob); set(B.shinR, 0.8 * bob); set(B.head, -0.2);
    } else if (v === 3) { // 宙返り
      const u = (t % 1.9) / 0.75; if (u < 1) { a[O] = Math.sin(u * Math.PI) * 1.05; a[O + 1] = -u * TAU; set(B.thighL, -1.7); set(B.thighR, -1.7); set(B.shinL, 1.9); set(B.shinR, 1.9); set(B.armL, -1.2, 0, 0.3); set(B.armR, -1.2, 0, -0.3); this.cur[O + 1] = a[O + 1]; } else { this.cur[O + 1] = 0; set(B.armL, 0, 0, 2.5); set(B.armR, 0, 0, -2.5); set(B.head, -0.2); }
    } else if (v === 5) { // 四股をふむ
      const u = (t % 1.7) / 1.7, sd = Math.floor(t / 1.7) % 2 ? 1 : -1, k = Math.sin(clamp01(u / 0.62) * Math.PI), up = sd > 0 ? B.thighL : B.thighR, us = sd > 0 ? B.shinL : B.shinR;
      set(B.thighL, -0.95, 0, 0.75); set(B.thighR, -0.95, 0, -0.75); set(B.shinL, 1.35); set(B.shinR, 1.35); set(B.armL, -0.7, 0, 0.3); set(B.armR, -0.7, 0, -0.3); set(B.foreL, -0.3); set(B.foreR, -0.3); set(B.spine, 0.3); set(B.head, -0.25); a[O] = -0.26 + k * 0.2;
      set(up, -0.95 + 0.75 * k, 0, sd * (0.75 + 0.75 * k)); set(us, 1.35 - 1.2 * k); a[O + 2] = -sd * 0.42 * k;
    } else if (v === 6) { // 弓を引く
      const u = (t % 1.8) / 1.8, k = u < 0.6 ? smooth(0, 0.6, u) : 1 - smooth(0.6, 0.68, u); set(B.armL, -1.5, 0.35, 0.5); set(B.foreL, -0.05); set(B.armR, -1.45, 0, -0.55 - k * 0.75); set(B.foreR, -0.5 - k * 1.7); set(B.chest, 0, -0.5); set(B.head, -0.12, 0.45); set(B.thighL, -0.35, 0, 0.3); set(B.thighR, 0.3, 0, -0.25); set(B.shinL, 0.35); set(B.shinR, 0.2); a[O] = -0.06;
    } else if (v === 7) { // 太鼓を打つ
      const q = t * 7.4, l = Math.max(0, Math.sin(q)), r = Math.max(0, -Math.sin(q)); set(B.armL, -1.2 - l * 1.4, 0, 0.35); set(B.armR, -1.2 - r * 1.4, 0, -0.35); set(B.foreL, -0.6); set(B.foreR, -0.6); set(B.thighL, -0.45, 0, 0.42); set(B.thighR, -0.45, 0, -0.42); set(B.shinL, 0.75); set(B.shinR, 0.75); set(B.spine, 0.22); set(B.head, -0.2, 0, Math.sin(q) * 0.12); a[O] = -0.1 + Math.abs(Math.sin(q)) * 0.03;
    } else if (v === 8) { // 空に一筆書き
      const q = t * 3.1; set(B.armR, -2.1 + Math.sin(q) * 0.7, 0, -0.35 + Math.cos(q * 0.5) * 0.9); set(B.foreR, -0.15); set(B.armL, 0.15, 0, 0.62); set(B.foreL, -0.4, 0, -1.55); set(B.head, -0.35 + Math.sin(q) * 0.12, Math.cos(q * 0.5) * -0.4); set(B.thighL, 0, 0, 0.16); set(B.thighR, 0, 0, -0.16); a[O + 3] = Math.cos(q * 0.5) * -0.25;
    } else { // 仁王立ちで腕組み
      set(B.armL, -0.75, 0.2, -0.35); set(B.armR, -0.75, -0.2, 0.35); set(B.foreL, -1.7, 0, -0.4); set(B.foreR, -1.7, 0, 0.4); set(B.thighL, 0, 0, 0.24); set(B.thighR, 0, 0, -0.24); set(B.shinL, 0); set(B.shinR, 0); set(B.head, -0.18, Math.sin(T * 1.3) * 0.3); a[O] = -0.02;
    }
  }
}
// 縁に光を足して背景から浮かせる
export function rim(mat, power = 0.55) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = { value: power };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRim; varying vec3 vRimN; varying vec3 vRimV;')
      .replace('#include <opaque_fragment>', 'float rr = pow(1.0 - clamp(dot(normalize(vRimN), normalize(vRimV)), 0.0, 1.0), 2.6); outgoingLight += diffuseColor.rgb * rr * uRim * (0.45 + 0.55 * clamp(normalize(vRimN).y + 0.4, 0.0, 1.0)) + vec3(rr * uRim * 0.12);\n#include <opaque_fragment>');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRimN; varying vec3 vRimV;').replace('#include <project_vertex>', '#include <project_vertex>\nvRimN = normalize(transformedNormal); vRimV = -mvPosition.xyz;');
  };
  return mat;
}
export const stateName = (i) => STATES[i | 0] || 'run';
