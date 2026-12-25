// ボール・軌跡・粒子・目印
import * as T from '../../vendor/three.js';
import { clamp, clamp01 } from '../core/math.js';

// ボールの柄と必殺シュートの軌跡（ショップで解放）
export const BALLS = [
  { id: 'classic', name: '定番', price: 0, a: '#fbfbf7', b: '#1b1c20' }, { id: 'sunset', name: '夕焼け', price: 400, a: '#ffd24a', b: '#e8451f' },
  { id: 'ocean', name: '大波', price: 600, a: '#e9f6fb', b: '#1767b0' }, { id: 'matcha', name: '抹茶', price: 800, a: '#dfe8b0', b: '#4d7a2c' },
  { id: 'sakura', name: '桜', price: 1200, a: '#fff3f5', b: '#e87a9b' }, { id: 'gold', name: '黄金', price: 3000, a: '#f6d873', b: '#a86f14' },
];
export const TRAILS = [
  { id: 'fire', name: '炎', price: 0, c: ['#fff3b0', '#ff8a1e', '#e5281b'] }, { id: 'ice', name: '氷', price: 500, c: ['#ffffff', '#8fe3ff', '#2f7fe0'] },
  { id: 'leaf', name: '疾風', price: 700, c: ['#f4ffd0', '#8edb4a', '#1f8a4a'] }, { id: 'sakura', name: '桜吹雪', price: 1000, c: ['#ffffff', '#ffb3c7', '#e3547e'] },
  { id: 'thunder', name: '雷', price: 1500, c: ['#ffffff', '#ffe95a', '#8a5cff'] }, { id: 'rainbow', name: '七色', price: 3500, c: ['#ffe14d', '#ff4d7e', '#3f8cff'] },
];

// ボールの柄は種類が少ないので使い回す（影の描画が最後の柄を握り続けるため、破棄すると再転送で漏れる）
const ballTex = new Map();
function ballTexture(design) {
    if (ballTex.has(design.id)) return ballTex.get(design.id);
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = design.a; c.fillRect(0, 0, 256, 128); c.fillStyle = design.b;
    // 正二十面体の頂点に五角形を置く
    const ph = (1 + Math.sqrt(5)) / 2, V = []; for (const a of [-1, 1]) for (const b of [-ph, ph]) V.push([0, a, b], [a, b, 0], [b, 0, a]);
    const im = c.getImageData(0, 0, 256, 128), d = im.data, col = new T.Color(design.b), rgb = [parseInt(design.b.slice(1, 3), 16), parseInt(design.b.slice(3, 5), 16), parseInt(design.b.slice(5, 7), 16)];
    for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const u = (x / 256) * Math.PI * 2, v = (y / 128) * Math.PI, p = [-Math.cos(u) * Math.sin(v), Math.cos(v), Math.sin(u) * Math.sin(v)]; let m = -1, m2 = -1; for (const q of V) { const k = (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / Math.hypot(...q); if (k > m) { m2 = m; m = k; } else if (k > m2) m2 = k; } if (m > 0.945 || (m - m2 < 0.012 && m < 0.95)) { const i = (y * 256 + x) * 4, f = m > 0.945 ? 1 : 0.35; for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * (1 - f) + rgb[k] * f; } }
    c.putImageData(im, 0, 0);
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; ballTex.set(design.id, tex); return tex;
}
export class BallView {
  constructor(scene, design) {
    this.mat = new T.MeshLambertMaterial({ map: ballTexture(design), emissive: '#333333' }); this.geo = new T.SphereGeometry(0.215, 20, 14);
    this.mesh = new T.Mesh(this.geo, this.mat); this.mesh.castShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh); this.scene = scene;
    this.q = new T.Quaternion(); this.ax = new T.Vector3(); this.p = new T.Vector3();
  }
  set(x, y, z, dt) {
    const dx = x - this.p.x, dz = z - this.p.z, d = Math.hypot(dx, dz);
    if (d > 0.001 && d < 2) { this.ax.set(dz / d, 0, -dx / d); this.q.setFromAxisAngle(this.ax, d / 0.19); this.mesh.quaternion.premultiply(this.q); }
    this.p.set(x, y, z); this.mesh.position.set(x, y + 0.045, z);
  }
  dispose() { this.scene.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); }
}

export class Trail {
  constructor(scene, trail) {
    const N = (this.N = 26); this.pts = []; this.scene = scene; this.k = 0; this.fire = 0;
    this.geo = new T.BufferGeometry(); this.pos = new Float32Array(N * 2 * 3); this.al = new Float32Array(N * 2);
    this.geo.setAttribute('position', new T.BufferAttribute(this.pos, 3)); this.geo.setAttribute('al', new T.BufferAttribute(this.al, 1));
    const sd = new Float32Array(N * 2); const ix = []; for (let i = 0; i < N; i++) { sd[i * 2] = -1; sd[i * 2 + 1] = 1; if (i < N - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } this.geo.setAttribute('sd', new T.BufferAttribute(sd, 1)); this.geo.setIndex(ix);
    const c = trail.c.map((x) => new T.Color(x));
    this.mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { a: { value: c[0] }, b: { value: c[1] }, c: { value: c[2] }, f: { value: 0 }, t: { value: 0 } }, vertexShader: 'attribute float al, sd; varying float vA, vS; void main(){ vA = al; vS = sd; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float vA, vS; uniform vec3 a,b,c; uniform float f,t; void main(){ float e = 1.-vS*vS; float n = .75+.25*sin(vA*40.-t*60.+vS*3.); vec3 k = mix(c, mix(b,a,smoothstep(.55,1.,vA*e)), smoothstep(.1,.6,vA*n)); vec3 w = vec3(1.); gl_FragColor = vec4(mix(w,k,f), mix(.42,1.,f)*vA*smoothstep(0.,.5,e)*mix(1.,n,f)); \n#include <colorspace_fragment>\n}' });
    this.mesh = new T.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; scene.add(this.mesh); this.v = new T.Vector3(); this.w = new T.Vector3();
  }
  clear() { this.pts.length = 0; }
  update(x, y, z, mode, cam, dt) { // mode 0:なし 1:速い球 2:必殺
    this.k += ((mode ? 1 : 0) - this.k) * Math.min(1, dt * (mode ? 20 : 6)); this.fire += ((mode === 2 ? 1 : 0) - this.fire) * Math.min(1, dt * (mode === 2 ? 30 : 3));
    const p = this.pts[0]; if (dt > 0 && (!p || Math.hypot(p.x - x, p.y - y, p.z - z) > 0.02)) this.pts.unshift({ x, y: y + 0.05, z }); if (this.pts.length > this.N) this.pts.length = this.N;
    this.mesh.visible = this.k > 0.03 && this.pts.length > 2; if (!this.mesh.visible) return;
    const n = this.pts.length, W = 0.2 + this.fire * 0.5;
    for (let i = 0; i < this.N; i++) { const a = this.pts[Math.min(i, n - 1)], b = this.pts[Math.min(i + 1, n - 1)], c = this.pts[Math.max(0, Math.min(i - 1, n - 1))]; this.v.set(c.x - b.x, c.y - b.y, c.z - b.z); this.w.set(cam.position.x - a.x, cam.position.y - a.y, cam.position.z - a.z).cross(this.v).normalize(); const u = i / (this.N - 1), w = W * (1 - u * 0.85) * (i < 2 ? 0.7 + i * 0.15 : 1); const j = i * 6; this.pos[j] = a.x - this.w.x * w; this.pos[j + 1] = a.y - this.w.y * w; this.pos[j + 2] = a.z - this.w.z * w; this.pos[j + 3] = a.x + this.w.x * w; this.pos[j + 4] = a.y + this.w.y * w; this.pos[j + 5] = a.z + this.w.z * w; this.al[i * 2] = this.al[i * 2 + 1] = i >= n - 1 ? 0 : (1 - u) * this.k; }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.al.needsUpdate = true; this.mat.uniforms.f.value = this.fire; this.mat.uniforms.t.value += dt;
  }
  dispose() { this.scene.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); }
}

// 紙吹雪・芝・火花
export class Particles {
  constructor(scene, n = 420) {
    this.n = n; this.i = 0; this.scene = scene; this.d = Array.from({ length: n }, () => ({ l: 0 }));
    this.geo = new T.PlaneGeometry(1, 1); this.mat = new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: true }); this.mesh = new T.InstancedMesh(this.geo, this.mat, n); this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.m = new T.Matrix4(); this.e = new T.Euler(); this.q = new T.Quaternion(); this.s = new T.Vector3(); this.p = new T.Vector3(); this.c = new T.Color(); for (let i = 0; i < n; i++) { this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); this.mesh.setColorAt(i, this.c); } scene.add(this.mesh);
  }
  emit(o) { const p = this.d[this.i]; Object.assign(p, { l: o.life, L: o.life, x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, g: o.g ?? 9, s: o.s || 0.1, dr: o.dr || 0, r: Math.random() * 6, w: (Math.random() - 0.5) * 14, f: o.f || 0 }); this.c.set(o.c); this.mesh.setColorAt(this.i, this.c); this.mesh.instanceColor.needsUpdate = true; this.i = (this.i + 1) % this.n; }
  grass(x, z, n = 8, c = '#6bb84c') { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 2.4; this.emit({ x, y: 0.1, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 1.5 + Math.random() * 2.6, life: 0.45 + Math.random() * 0.3, s: 0.07 + Math.random() * 0.08, c }); } }
  burst(x, y, z, cs, n = 22, v = 6) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, b = Math.random() * 3 - 1.2, k = v * (0.4 + Math.random() * 0.6); this.emit({ x, y, z, vx: Math.cos(a) * k, vz: Math.sin(a) * k, vy: b * k * 0.5 + 2, life: 0.4 + Math.random() * 0.35, s: 0.1 + Math.random() * 0.12, c: cs[i % cs.length] }); } }
  confetti(x, y, z, cs, n = 6, sp = 14) { for (let i = 0; i < n; i++) this.emit({ x: x + (Math.random() - 0.5) * sp, y: y + Math.random() * 4, z: z + (Math.random() - 0.5) * sp, vx: (Math.random() - 0.5) * 2, vz: (Math.random() - 0.5) * 2, vy: -Math.random(), g: 1.3, dr: 1.2, life: 3 + Math.random() * 1.5, s: 0.16 + Math.random() * 0.12, c: cs[(Math.random() * cs.length) | 0], f: 1 }); }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.n; i++) { const p = this.d[i]; if (p.l <= 0) { if (p.l !== -9) { this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); p.l = -9; any = true; } continue; } any = true; p.l -= dt; p.vy -= p.g * dt; if (p.dr) { const k = Math.exp(-p.dr * dt); p.vx *= k; p.vz *= k; p.vy = Math.max(p.vy, -2.2); } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.03) { p.y = 0.03; p.vx = p.vz = 0; p.w = 0; } p.r += p.w * dt; const s = p.s * (p.f ? 1 : clamp01((p.l / p.L) * 2)); this.e.set(p.r, p.r * 0.7, p.r * 0.4); this.q.setFromEuler(this.e); this.m.compose(this.p.set(p.x, p.y, p.z), this.q, this.s.set(s, s, s)); this.mesh.setMatrixAt(i, this.m); }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.mesh); this.mesh.dispose(); this.geo.dispose(); this.mat.dispose(); }
}

// 操作中の選手などの目印
export class Markers {
  constructor(scene, color) {
    this.g = new T.Group(); this.scene = scene; scene.add(this.g); this.res = [];
    const ring = (r0, r1, c, o = 0.95) => { const g = new T.RingGeometry(r0, r1, 40); g.rotateX(-Math.PI / 2); const m = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); const q = new T.Mesh(g, m); q.renderOrder = 1; q.visible = false; this.g.add(q); this.res.push(g, m); return q; };
    this.me = ring(0.62, 0.8, '#ffffff'); this.me2 = ring(0.8, 0.9, color); this.next = ring(0.66, 0.92, '#ffd23e', 0.95); this.land = ring(0.7, 0.95, '#ffffff', 0.9); this.rec = ring(0.55, 0.72, color, 0.9);
    const ag = new T.ConeGeometry(0.24, 0.4, 4); ag.rotateX(Math.PI); const am = new T.MeshBasicMaterial({ color }); this.arrow = new T.Mesh(ag, am); this.arrow.visible = false; this.g.add(this.arrow); this.res.push(ag, am);
    // 描いた線をふさいでいる相手
    this.wall = ring(0.5, 0.85, '#ff3b1f', 1); const wm = new T.MeshBasicMaterial({ color: '#ff3b1f', depthTest: false, transparent: true }), wg = ag.clone(); this.wallA = new T.Mesh(wg, wm); this.wallA.renderOrder = 9; this.wallA.visible = false; this.g.add(this.wallA); this.res.push(wg, wm); this.pc = [new T.Color(color), new T.Color('#ff1e00')];
    // ゴール面の照準
    const tg = new T.RingGeometry(0.2, 0.3, 28), tm = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, side: T.DoubleSide, depthTest: false }); this.aim = new T.Mesh(tg, tm); this.aim.renderOrder = 9; this.aim.visible = false; this.g.add(this.aim); this.res.push(tg, tm);
    // 球が来る場所。自分のゴールは裏から見るので両面で描き、グローブより手前に出す
    const flat = (geo, c, o, n) => { const mt = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: T.DoubleSide, depthTest: false, depthWrite: false }), q = new T.Mesh(geo, mt); q.renderOrder = n; this.res.push(geo, mt); return q; };
    this.hit = new T.Group(); this.hitRing = flat(new T.RingGeometry(0.8, 1, 36), '#ffd23e', 1, 12); this.hitDot = flat(new T.CircleGeometry(0.17, 24), '#ffd23e', 1, 12); this.hit.add(this.hitRing, flat(new T.CircleGeometry(0.22, 24), '#17181c', 0.55, 11), this.hitDot); this.hit.visible = false; this.g.add(this.hit);
    // セーブ用のグローブ。照準の輪の中に両手を並べる
    const cap = (x, y0, y1, r) => { const c = new T.Shape(); c.moveTo(x - r, y0); c.lineTo(x - r, y1); c.absarc(x, y1, r, Math.PI, 0, true); c.lineTo(x + r, y0); c.closePath(); return c; }, hand = (m) => [cap(m * 0.055, -0.07, 0.075, 0.019), cap(m * 0.095, -0.07, 0.095, 0.019), cap(m * 0.135, -0.07, 0.085, 0.019), cap(m * 0.172, -0.07, 0.055, 0.016), cap(m * 0.112, -0.09, -0.02, 0.074)];
    const gg = new T.ShapeGeometry([...hand(-1), ...hand(1)], 6), gm = new T.MeshBasicMaterial({ color: '#ffffff', side: T.DoubleSide, depthTest: false, transparent: true }), cg = new T.ShapeGeometry([-1, 1].map((m) => { const c = new T.Shape(); c.moveTo(m * 0.112 - 0.074, -0.128); c.lineTo(m * 0.112 + 0.074, -0.128); c.lineTo(m * 0.112 + 0.074, -0.088); c.lineTo(m * 0.112 - 0.074, -0.088); c.closePath(); return c; })), cm = new T.MeshBasicMaterial({ color: '#ef4123', side: T.DoubleSide, depthTest: false, transparent: true });
    this.gloves = new T.Group(); const g1 = new T.Mesh(gg, gm), g2 = new T.Mesh(cg, cm); g1.renderOrder = 9; g2.renderOrder = 10; this.gloves.add(g1, g2); this.gloves.visible = false; this.aim.add(this.gloves); this.res.push(gg, gm, cg, cm);
    // 描いた線の予測軌道
    const N = (this.pn = 40), pg = new T.BufferGeometry(); this.pp = new Float32Array(N * 6); pg.setAttribute('position', new T.BufferAttribute(this.pp, 3)); const u = new Float32Array(N * 2), ix = []; for (let i = 0; i < N; i++) { u[i * 2] = u[i * 2 + 1] = i / (N - 1); if (i < N - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } pg.setAttribute('u', new T.BufferAttribute(u, 1)); pg.setIndex(ix);
    const pm = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, uniforms: { c: { value: new T.Color(color) }, t: { value: 0 } }, vertexShader: 'attribute float u; varying float v; void main(){ v = u; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; uniform vec3 c; uniform float t; void main(){ float d = smoothstep(.3,.42, fract(v*22. - t*3.)); gl_FragColor = vec4(mix(c, vec3(1.), .55), d*(.35+.65*v)); \n#include <colorspace_fragment>\n}' });
    this.paths = [0, 1, 2].map((i) => { const g = i ? pg.clone() : pg, q = new T.Mesh(g, pm); q.frustumCulled = false; q.renderOrder = 8; q.visible = false; this.g.add(q); this.res.push(g); return q; }); this.res.push(pm); // 2本目からは一筆書き用
    this.mates = [0, 1].map(() => ring(0.7, 0.98, '#ffd23e', 1)); this.mateD = [0, 1].map(() => ring(0.02, 0.7, '#ffffff', 0.55)); this.gkm = ring(0.62, 0.9, '#ffffff', 0.95); this.a = new T.Vector3(); this.b = new T.Vector3();
  }
  place(m, x, z, y = 0.03) { m.visible = true; m.position.set(x, y, z); }
  setPath(a, b, c, cam, dt, bad, n = 0) {
    const path = this.paths[n]; path.material.uniforms.c.value.copy(this.pc[bad ? 1 : 0]);
    const N = this.pn, P = path.geometry.attributes.position.array; let px = a[0], py = a[1], pz = a[2];
    for (let i = 0; i < N; i++) { const u = i / (N - 1), w = 1 - u, x = w * w * a[0] + 2 * w * u * b[0] + u * u * c[0], y = w * w * a[1] + 2 * w * u * b[1] + u * u * c[1], z = w * w * a[2] + 2 * w * u * b[2] + u * u * c[2]; this.a.set(x - px, y - py, z - pz); if (i === 0) this.a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); this.b.set(cam.position.x - x, cam.position.y - y, cam.position.z - z); const D = this.b.length(); this.b.cross(this.a).normalize().multiplyScalar(0.0045 * D + 0.02); P[i * 6] = x - this.b.x; P[i * 6 + 1] = y - this.b.y; P[i * 6 + 2] = z - this.b.z; P[i * 6 + 3] = x + this.b.x; P[i * 6 + 4] = y + this.b.y; P[i * 6 + 5] = z + this.b.z; px = x; py = y; pz = z; }
    path.geometry.attributes.position.needsUpdate = true; path.material.uniforms.t.value += dt; path.visible = true;
  }
  hideAll() { for (const c of this.g.children) c.visible = false; }
  dispose() { this.scene.remove(this.g); for (const r of this.res) r.dispose(); }
}
