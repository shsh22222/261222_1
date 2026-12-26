// ピッチ・ゴール・観客席・空・天候
import * as T from '../../vendor/three.js';
import { RNG, clamp, lerp } from '../core/math.js';
import { F } from '../sim/ball.js';
import { SKIN_TONES, mix, mainColor } from '../data/teams.js';

// 時間帯と天気
export const VENUES = {
  day: { name: '昼', sky: ['#2f86d6', '#8fcbef', '#e4f3f4'], sun: '#fff4dc', sunI: 2.5, sunDir: [14, 26, 12], hemi: ['#dcefff', '#55803c', 1.55], g1: '#4fa33f', g2: '#459538', fog: '#bfe0ee', crowd: 1, stand: '#c9ced1', flood: 0 },
  sunset: { name: '夕暮れ', sky: ['#3b3f86', '#e8794a', '#ffd083'], sun: '#ffc27d', sunI: 3.4, sunDir: [-20, 17, 9], hemi: ['#ffe3d6', '#6c7f45', 1.95], g1: '#58a843', g2: '#4b9a3a', fog: '#f0a873', crowd: 0.92, stand: '#b08c84', flood: 0.55 },
  night: { name: 'ナイター', sky: ['#070d1f', '#14264a', '#2f4a78'], sun: '#eef6ff', sunI: 2.5, sunDir: [10, 30, 10], hemi: ['#b9d2ff', '#33582c', 1.15], g1: '#3f9a46', g2: '#348a3d', fog: '#22365c', crowd: 0.62, stand: '#4b5a78', flood: 1 },
  rain: { name: '雨', sky: ['#56636e', '#8a98a1', '#b4bfc3'], sun: '#e6eef2', sunI: 1.35, sunDir: [8, 28, 8], hemi: ['#d3dde2', '#48663c', 1.75], g1: '#3f8a42', g2: '#377d3b', fog: '#9aa8ae', crowd: 0.75, stand: '#8b959a', flood: 0.9, weather: 'rain' },
  snow: { name: '雪', sky: ['#8794a6', '#bfcad4', '#e6ecef'], sun: '#ffffff', sunI: 1.5, sunDir: [10, 24, 10], hemi: ['#eef4fa', '#a4b0b8', 1.75], g1: '#dfe8ea', g2: '#d0dde1', fog: '#d3dde3', crowd: 0.85, stand: '#aab4bd', flood: 0.6, weather: 'snow', line: '#2c62c9' },
};
const ADS = ['大漁ラーメン', 'ムササビ運輸', 'アクアゴン 水分補給', '商店街 ひので通り', 'カミナリ電機', '山ねこ銀行', 'たぬき薬局', 'スパイク工房 韋駄天', '銭湯 富士見湯', 'おにぎり まる福', 'ほうじ茶ソーダ', '月面タクシー'];

export class Stadium {
  constructor(scene, o) {
    this.g = new T.Group(); scene.add(this.g); this.scene = scene;
    this.v = VENUES[o.venue] || VENUES.day; this.o = o; this.t = 0; this.excite = 0.2; this.hi = o.quality !== 'low';
    this.disposables = [];
    this.uni = { uT: { value: 0 }, uEx: { value: 0.2 }, uDim: { value: this.v.crowd } };
    this.lights(); this.sky(); this.pitch(); this.goals(); this.boards(); this.stands(); this.screen(); this.weather();
    // 動かない物は、毎コマの位置計算を省く
    this.g.updateMatrixWorld(true); this.g.traverse((x) => { if (x !== this.sun && x !== this.sun.target && !this.flags.includes(x)) x.matrixAutoUpdate = false; });
  }
  keep(x) { this.disposables.push(x); return x; }
  add(geo, mat, parent = this.g) { const m = new T.Mesh(this.keep(geo), this.keep(mat)); parent.add(m); return m; }

  lights() {
    const v = this.v, o = this.o;
    this.hemi = new T.HemisphereLight(v.hemi[0], v.hemi[1], v.hemi[2]); this.g.add(this.hemi);
    const d = (this.sun = new T.DirectionalLight(v.sun, v.sunI)); d.castShadow = true;
    d.shadow.mapSize.setScalar(o.quality === 'max' ? 2048 : 1024); const c = d.shadow.camera; c.left = c.bottom = -26; c.right = c.top = 26; c.near = 1; c.far = 90; d.shadow.bias = -0.0008; d.shadow.normalBias = 0.03; d.shadow.radius = 2;
    this.sunDir = new T.Vector3(...v.sunDir).normalize();
    this.g.add(d, d.target);
    this.scene.fog = new T.Fog(v.fog, 90, 260);
  }
  focus(x, z) { // 影をカメラの注目点に寄せる
    const q = 26 / 1024; x = Math.round(x / q) * q; z = Math.round(z / q) * q;
    this.sun.target.position.set(x, 0, z); this.sun.position.set(x + this.sunDir.x * 45, this.sunDir.y * 45, z + this.sunDir.z * 45);
  }
  sky() {
    const [a, b, c] = this.v.sky.map((x) => new T.Color(x));
    const m = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: a }, b: { value: b }, c: { value: c }, s: { value: this.sunDir }, sc: { value: new T.Color(this.v.sun) }, si: { value: this.v.weather || this.v === VENUES.night ? 0 : 1 }, st: { value: this.v === VENUES.night ? 1 : 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 a,b,c,s,sc; uniform float si,st;
        float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
        void main(){ vec3 n = normalize(d); float y = clamp(n.y,0.,1.);
          vec3 col = mix(c,b,smoothstep(0.,.22,y)); col = mix(col,a,smoothstep(.16,.75,y));
          float k = max(dot(n, normalize(vec3(s.x,max(s.y*.55,.16),s.z))),0.); col += sc*si*(smoothstep(.9965,.998,k)*.9 + pow(k,28.)*.28);
          vec2 g = floor(vec2(atan(n.x,n.z)*70., n.y*90.)); col += st*step(.988,h(g))*smoothstep(.15,.5,y)*.65;
          gl_FragColor = vec4(col,1.);
          #include <colorspace_fragment>
        }`,
    });
    const s = this.add(new T.SphereGeometry(240, 24, 14), m); s.renderOrder = 30; s.frustumCulled = false; this.skyMesh = s; // 最後に描き、隠れる所は塗らない
    // 遠くの山並みと街
    const r = new RNG(5), pts = [], idx = [], N = 96;
    for (let i = 0; i <= N; i++) { const an = (i / N) * Math.PI * 2, base = 10 + 7 * Math.sin(an * 3) + 4 * Math.sin(an * 7 + 1) + r.range(0, 3), fuji = Math.max(0, 1 - Math.abs(an - Math.PI * 1.06) / 0.34); const h = Math.max(base, 12 + Math.pow(fuji, 1.5) * 46); pts.push(Math.sin(an) * 215, -4, Math.cos(an) * 215, Math.sin(an) * 215, h, Math.cos(an) * 215); if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.setIndex(idx);
    this.add(g, new T.MeshBasicMaterial({ color: mix(this.v.sky[2], this.v.sky[0], 0.45), side: T.DoubleSide, fog: false })).frustumCulled = false;
    // 雲
    if (!this.v.weather && this.v !== VENUES.night) {
      const cm = this.keep(new T.MeshBasicMaterial({ color: mix(this.v.sky[2], '#ffffff', this.v === VENUES.day ? 0.85 : 0.25), fog: false }));
      const cg = this.keep(new T.SphereGeometry(1, 8, 5)), im = new T.InstancedMesh(cg, cm, 60), M = new T.Matrix4(); let k = 0;
      for (let i = 0; i < 10; i++) { const an = r.range(0, 6.28), y = r.range(45, 88), R = 185; for (let j = 0; j < 6; j++) { const w = r.range(5, 11) * (1 - Math.abs(j - 2.5) * 0.2); M.makeScale(w * 1.5, w * 0.55, w); M.setPosition(Math.sin(an) * R + (j - 2.5) * 8 * Math.cos(an), y + r.range(-1, 1), Math.cos(an) * R - (j - 2.5) * 8 * Math.sin(an)); im.setMatrixAt(k++, M); } }
      im.frustumCulled = false; this.g.add(im); this.keep(im);
    }
  }
  pitch() {
    const v = this.v, X = F.HW + 5.5, Z = F.HL + 6.5;
    // 芝の細かい模様
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), r = new RNG(9);
    c.fillStyle = '#f2f2f2'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) { const l = r.int(196, 255); c.strokeStyle = `rgba(${l},${l},${l - 8},.55)`; const x = r.range(0, 256), y = r.range(0, 256); c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r.range(-2, 2), y - r.range(3, 8)); c.stroke(); }
    const tex = this.keep(new T.CanvasTexture(cv)); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const pos = [], col = [], uv = [], nor = [], idx = [], quad = (x0, z0, x1, z1, cc, y = 0) => { const i = pos.length / 3; pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1); for (let k = 0; k < 4; k++) { col.push(cc.r, cc.g, cc.b); nor.push(0, 1, 0); } uv.push(x0 / 5, z0 / 5, x1 / 5, z0 / 5, x1 / 5, z1 / 5, x0 / 5, z1 / 5); idx.push(i, i + 2, i + 1, i, i + 3, i + 2); };
    const c1 = new T.Color(v.g1), c2 = new T.Color(v.g2), n = 12, step = (F.HL * 2) / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const cc = (i % 2 ? c1 : c2).clone(); if (j % 2) cc.offsetHSL(0, 0, 0.012); const x0 = -F.HW + j * F.HW * 0.5; quad(x0, -F.HL + i * step, x0 + F.HW * 0.5, -F.HL + (i + 1) * step, cc); }
    const edge = new T.Color(mix(v.g2, '#1d3a22', v.weather === 'snow' ? 0.1 : 0.22));
    const E = Z + 9; // ゴール裏のカメラの足元まで芝を敷く
    quad(-X, -E, -F.HW, E, edge); quad(F.HW, -E, X, E, edge); quad(-F.HW, -E, F.HW, -F.HL, edge); quad(-F.HW, F.HL, F.HW, E, edge);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = this.add(g, new T.MeshLambertMaterial({ map: tex, vertexColors: true })); m.receiveShadow = true;
    // 外側の地面
    const o = this.add(new T.PlaneGeometry(320, 320), new T.MeshLambertMaterial({ color: mix(v.g2, '#1d3a22', v.weather === 'snow' ? 0.12 : 0.22) })); o.rotation.x = -Math.PI / 2; o.position.y = -0.06; o.renderOrder = 20; m.renderOrder = 10; // 手前の物から順に描いて、二重塗りを避ける
    this.lines();
  }
  lines() {
    const pos = [], idx = [], w = 0.075, y = 0.018;
    const strip = (pts, closed) => { const n = pts.length, st = pos.length / 3; for (let i = 0; i < n; i++) { const a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz); dx /= l; dz /= l; pos.push(pts[i][0] - dz * w, y, pts[i][1] + dx * w, pts[i][0] + dz * w, y, pts[i][1] - dx * w); if (i < n - 1 || closed) { const p = st + i * 2, q = st + ((i + 1) % n) * 2; idx.push(p, q, p + 1, p + 1, q, q + 1); } } };
    const box = (x0, z0, x1, z1) => { strip([[x0 - w, z0], [x1 + w, z0]]); strip([[x1, z0], [x1, z1]]); strip([[x1 + w, z1], [x0 - w, z1]]); strip([[x0, z1], [x0, z0]]); };
    const arc = (cx, cz, r, a0, a1, n = 40) => { const p = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); p.push([cx + Math.sin(a) * r, cz + Math.cos(a) * r]); } strip(p); };
    const dot = (x, z, r) => { const c = pos.length / 3; pos.push(x, y, z); for (let i = 0; i <= 16; i++) pos.push(x + Math.sin((i / 16) * 6.2832) * r, y, z + Math.cos((i / 16) * 6.2832) * r); for (let i = 1; i <= 16; i++) idx.push(c, c + i, c + i + 1); };
    box(-F.HW, -F.HL, F.HW, F.HL); strip([[-F.HW, 0], [F.HW, 0]]); arc(0, 0, 6.5, 0, Math.PI * 2, 64); dot(0, 0, 0.22);
    for (const s of [-1, 1]) {
      box(-F.BOXW, s * F.HL, F.BOXW, s * (F.HL - F.BOXL)); box(-6, s * F.HL, 6, s * (F.HL - 4)); dot(0, s * (F.HL - F.PK), 0.2);
      const dz = F.BOXL - F.PK, a = Math.acos(dz / 6); arc(0, s * (F.HL - F.PK), 6, s > 0 ? Math.PI - a : -a, s > 0 ? Math.PI + a : a, 20);
      for (const x of [-1, 1]) { const b = Math.atan2(-x, -s); arc(x * F.HW, s * F.HL, 1, b - Math.PI / 4, b + Math.PI / 4, 10); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
    const m = this.add(g, new T.MeshLambertMaterial({ color: this.v.line || '#fbfbf4', emissive: this.v.line || '#fbfbf4', emissiveIntensity: 0.18, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true;
    // コーナーフラッグ
    const pole = this.keep(new T.CylinderGeometry(0.03, 0.03, 1.5, 6)), pm = this.keep(new T.MeshLambertMaterial({ color: '#f5f5f0' })), fm = this.keep(new T.MeshLambertMaterial({ color: '#ef4123', side: T.DoubleSide })), fg = this.keep(new T.PlaneGeometry(0.5, 0.34)); fg.translate(0.25, 0, 0);
    this.flags = [];
    for (const x of [-1, 1]) for (const z of [-1, 1]) { const a = new T.Mesh(pole, pm); a.position.set(x * F.HW, 0.75, z * F.HL); a.castShadow = true; const b = new T.Mesh(fg, fm); b.position.set(x * F.HW, 1.32, z * F.HL); this.flags.push(b); this.g.add(a, b); }
  }
  goals() {
    const pm = this.keep(new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#777777' }));
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(0, 0, 64, 64);
    const nt = this.keep(new T.CanvasTexture(cv)); nt.wrapS = nt.wrapT = T.RepeatWrapping; nt.anisotropy = 4;
    this.nets = [];
    for (const s of [-1, 1]) {
      const G = new T.Group(); G.position.z = s * F.HL; this.g.add(G);
      const bar = (h, x, y, z, rx, rz, r = 0.085) => { const m = new T.Mesh(this.keep(new T.CylinderGeometry(r, r, h, 10)), pm); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; G.add(m); };
      const gd = F.GD * s;
      bar(F.GH + 0.08, -F.GW - 0.08, F.GH / 2, 0, 0, 0); bar(F.GH + 0.08, F.GW + 0.08, F.GH / 2, 0, 0, 0); bar(F.GW * 2 + 0.32, 0, F.GH + 0.08, 0, 0, Math.PI / 2);
      for (const x of [-1, 1]) { const L = Math.hypot(F.GH, F.GD * 0.65); const m = new T.Mesh(this.keep(new T.CylinderGeometry(0.03, 0.03, L, 6)), pm); m.position.set(x * (F.GW + 0.08), F.GH / 2, gd * 0.67); m.rotation.x = -s * Math.atan2(F.GD * 0.65, F.GH) * 1; G.add(m); }
      const u = { hit: { value: new T.Vector4(0, 0, 0, 0) }, map: { value: nt } };
      const mat = this.keep(new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: u,
        vertexShader: 'uniform vec4 hit; attribute vec3 pushDir; varying vec2 vU; void main(){ vU = uv; vec3 p = position; float d = distance(p, hit.xyz); p += pushDir * hit.w * exp(-d*d*0.9); gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.); }',
        fragmentShader: 'uniform sampler2D map; varying vec2 vU; void main(){ float a = texture2D(map, vU).a; gl_FragColor = vec4(vec3(1.), a*.62); }',
      }));
      const P = [], U = [], D = [], I = [];
      const patch = (fn, nx, ny, su, sv, dir) => { const st = P.length / 3; for (let i = 0; i <= ny; i++) for (let j = 0; j <= nx; j++) { const p = fn(j / nx, i / ny); P.push(...p); U.push((j / nx) * su, (i / ny) * sv); D.push(...dir); } for (let i = 0; i < ny; i++) for (let j = 0; j < nx; j++) { const a = st + i * (nx + 1) + j; I.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } };
      const back = (v) => gd * (1 - v * 0.35);
      patch((a, b) => [lerp(-F.GW, F.GW, a), b * F.GH, back(b)], 18, 8, 26, 10, [0, 0, s]);
      patch((a, b) => [lerp(-F.GW, F.GW, a), F.GH, b * back(1)], 18, 4, 26, 5, [0, 1, 0]);
      for (const x of [-1, 1]) patch((a, b) => [x * F.GW, b * F.GH, a * back(b)], 5, 8, 7, 10, [x, 0, 0]);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('pushDir', new T.Float32BufferAttribute(D, 3)); g.setIndex(I);
      const n = new T.Mesh(this.keep(g), mat); n.frustumCulled = false; n.renderOrder = 3; G.add(n);
      this.nets.push({ s, u, k: 0, v: 0, mesh: n });
    }
  }
  hitNet(s, x, y, v) { const n = this.nets.find((q) => q.s === s); n.u.hit.value.set(x, y, s * F.GD * 0.85, 0); n.k = 0; n.v = clamp(v * 0.9, 3, 16); }
  boards() {
    const W = 2048, H = 64, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
    const [k0, k1] = this.o.kits, pal = [['#ef4123', '#ffffff'], ['#ffffff', '#17181c'], [mainColor(k0), null], ['#17181c', '#ffffff'], [mainColor(k1), null]];
    const r = new RNG(this.o.seed || 3), ads = r.shuffle(ADS); let x = 0, i = 0; c.textBaseline = 'middle'; c.font = '900 40px "Dela Gothic One", sans-serif';
    while (x < W) { const t = ads[i % ads.length], w = Math.max(230, c.measureText(t).width + 70), p = pal[i % pal.length]; c.fillStyle = p[0]; c.fillRect(x, 0, w + 1, H); c.fillStyle = p[1] || (lum(p[0]) > 0.55 ? '#17181c' : '#ffffff'); c.fillText(t, x + 35, H / 2 + 2); x += w; i++; }
    const t = this.keep(new T.CanvasTexture(cv)); t.wrapS = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; this.adTex = t;
    const m = this.keep(new T.MeshBasicMaterial({ map: t, color: new T.Color().setScalar(this.v === VENUES.night ? 0.95 : 0.88) })), back = this.keep(new T.MeshLambertMaterial({ color: '#2b2f36' }));
    const mk = (len, x, z, ry) => { const g = this.keep(new T.PlaneGeometry(len, 0.95)); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * (len / 30)); const b = new T.Mesh(g, m); b.position.set(x, 0.5, z); b.rotation.y = ry; const k = new T.Mesh(this.keep(new T.BoxGeometry(len, 1, 0.16)), back); k.position.set(x - Math.sin(ry) * 0.1, 0.48, z - Math.cos(ry) * 0.1); k.rotation.y = ry; k.castShadow = true; this.g.add(b, k); return [b, k]; };
    const X = F.HW + 4.2, Z = F.HL + 5;
    mk(X * 2, 0, -Z, 0); this.nearBoards = mk(X * 2, 0, Z, Math.PI); mk(Z * 2, -X, 0, Math.PI / 2); mk(Z * 2, X, 0, -Math.PI / 2);
  }
  stands() {
    const v = this.v, r = new RNG(this.o.seed || 11), rows = this.hi ? 13 : 9, sp = this.hi ? 0.84 : 1.2;
    const [k0, k1] = this.o.kits, home = [mainColor(k0), k0.c2, mainColor(k0)], away = [mainColor(k1), k1.c2, mainColor(k1)], neutral = ['#e9e6de', '#3b4252', '#c9574a', '#d6b25a', '#6f8fae', '#8a8f98'];
    const X = F.HW + 7.2, Z = F.HL + 8, dep = 1.15, rise = 0.72;
    const conc = this.keep(new T.MeshLambertMaterial({ color: v.stand, side: T.DoubleSide })), wall = this.keep(new T.MeshLambertMaterial({ color: mix(v.stand, '#20262e', 0.55) }));
    this.sides = {};
    const list = [['far', 0, -Z, 0, X * 2 + 6], ['near', 0, Z, Math.PI, X * 2 + 6], ['left', -X, 0, Math.PI / 2, Z * 2 + 6], ['right', X, 0, -Math.PI / 2, Z * 2 + 6]];
    const qg = new T.PlaneGeometry(0.98, 1.42); qg.translate(0, 0.7, 0);
    const mat = this.keep(new T.ShaderMaterial({
      uniforms: { ...this.uni, fogC: { value: new T.Color(v.fog) } },
      vertexShader: `attribute vec4 iPos; attribute vec3 iCol; attribute vec3 iSkin; uniform float uT, uEx; varying vec2 vU; varying vec3 vC, vS; varying float vA, vF;
        void main(){ vU = uv; vC = iCol; vS = iSkin; float s = iPos.w; float act = step(fract(s*7.3), .25 + uEx*.8); float b = abs(sin(uT*(4.+fract(s*3.)*3.) + s*20.)); vA = act*step(.35,uEx)*step(.4, fract(s*5.1)); vec3 p = position; p.y += b*act*uEx*.42; p.x += sin(uT*1.3+s*9.)*.03;
          vec4 w = modelMatrix * vec4(p + iPos.xyz, 1.); vec4 mv = viewMatrix * w; vF = smoothstep(70., 230., -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec2 vU; varying vec3 vC, vS; varying float vA, vF; uniform float uDim; uniform vec3 fogC;
        void main(){ vec2 p = vec2((vU.x-.5)*.86, vU.y*1.25); float head = length((p-vec2(0.,.86))*vec2(1.,.92)) - .155; vec2 q = abs(p-vec2(0.,.34)) - vec2(.2,.36); float body = length(max(q,0.)) - .08; vec2 a = vec2(abs(p.x), p.y); float arm = mix(1., max(abs(a.x-.29 - (a.y-.8)*.12) - .055, abs(a.y-.86)-.32), vA);
          if (min(min(head,body),arm) > 0.) discard; vec3 c = head < 0. ? vS : (arm < 0. && body > 0. ? mix(vC,vS,step(.95,a.y)) : vC*(.82+.25*vU.y)); if (head < 0. && p.y > .91) c = vS*.28; c *= uDim; gl_FragColor = vec4(mix(c, fogC, vF*.8),1.);
          #include <colorspace_fragment>
        }`,
    }));
    for (const [name, x, z, ry, len] of list) {
      const G = new T.Group(); G.position.set(x, 0, z); G.rotation.y = ry; this.g.add(G); this.sides[name] = G;
      // 段
      const P = [], I = [], half = len / 2, H0 = 1.5;
      for (let i = 0; i < rows; i++) { const y = H0 + i * rise * (13 / rows), zz = -i * dep * (13 / rows), d = dep * (13 / rows), h = rise * (13 / rows), k = P.length / 3; const e = half + i * 0.5; P.push(-e, y - h, zz, e, y - h, zz, e, y, zz, -e, y, zz, e, y, zz - d, -e, y, zz - d); I.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 3, k + 2, k + 4, k + 3, k + 4, k + 5); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); const ng = g.toNonIndexed(); ng.computeVertexNormals(); g.dispose();
      G.add(new T.Mesh(this.keep(ng), conc));
      const top = H0 + rise * 13, deep = dep * 13;
      const fw = new T.Mesh(this.keep(new T.BoxGeometry(len, 1.6, 0.3)), wall); fw.position.set(0, 0.7, 0.2); G.add(fw);
      if (name !== 'near') {
        const bw = new T.Mesh(this.keep(new T.BoxGeometry(len + 13, 6, 0.5)), wall); bw.position.set(0, top + 1.6, -deep - 0.5); G.add(bw);
        const roof = new T.Mesh(this.keep(new T.BoxGeometry(len + 13, 0.45, 10)), this.keep(new T.MeshLambertMaterial({ color: mix(mainColor(k0), '#f4f1ea', 0.15) }))); roof.position.set(0, top + 5.6, -deep + 4); roof.rotation.x = 0.1; G.add(roof);
        const under = new T.Mesh(this.keep(new T.BoxGeometry(len + 13, 0.5, 0.35)), this.keep(new T.MeshBasicMaterial({ color: v.flood > 0.5 ? '#fff8df' : '#f4f1ea' }))); under.position.set(0, top + 5.05, -deep + 8.9); G.add(under);
        const pg = this.keep(new T.CylinderGeometry(0.16, 0.16, 6.6, 6)); for (let i = -4; i <= 4; i++) { const p = new T.Mesh(pg, wall); p.position.set((i / 4) * (half - 2), top + 2.2, -deep + 1); G.add(p); }
      }
      // 観客
      const n = Math.floor(len / sp), ip = [], ic = [], is = [], col = new T.Color();
      for (let i = 0; i < rows; i++) for (let j = 0; j < n + Math.floor(i * 0.8); j++) {
        if (r.next() < 0.06) continue;
        const w = n + Math.floor(i * 0.8), px = ((j + 0.5) / w - 0.5) * (len + i) + r.range(-0.14, 0.14);
        if (Math.abs(((px + 200) % 13) - 6.5) < 0.5) continue; // 通路
        ip.push(px, H0 + i * rise * (13 / rows) - 0.08, -(i + 0.45) * dep * (13 / rows), r.next());
        // 奥はホーム、手前はアウェイ応援席
        const pool = name === 'far' || name === 'near' ? (r.chance(0.2) ? neutral : name === 'far' ? home : away) : r.chance(0.45) ? (r.chance(px * (name === 'left' ? 1 : -1) > 0 ? 0.75 : 0.25) ? home : away) : neutral;
        col.set(r.pick(pool)); col.offsetHSL(0, 0, r.range(-0.05, 0.05)); ic.push(col.r, col.g, col.b); col.set(r.pick(SKIN_TONES)); is.push(col.r, col.g, col.b);
      }
      const ig = new T.InstancedBufferGeometry(); ig.index = qg.index; ig.setAttribute('position', qg.attributes.position); ig.setAttribute('uv', qg.attributes.uv);
      ig.setAttribute('iPos', new T.InstancedBufferAttribute(new Float32Array(ip), 4)); ig.setAttribute('iCol', new T.InstancedBufferAttribute(new Float32Array(ic), 3)); ig.setAttribute('iSkin', new T.InstancedBufferAttribute(new Float32Array(is), 3)); ig.instanceCount = ip.length / 4;
      const cm = new T.Mesh(this.keep(ig), mat); cm.frustumCulled = false; G.add(cm);
      // 応援の横断幕
      if (name === 'far' || name === 'near') this.banner(G, name === 'far' ? this.o.names[0] : this.o.names[1], name === 'far' ? k0 : k1);
    }
    // 照明塔
    if (v.flood > 0) {
      const tm = this.keep(new T.MeshLambertMaterial({ color: '#6d7683' })), lm = this.keep(new T.MeshBasicMaterial({ color: '#fffbe8', fog: false })), pg = this.keep(new T.CylinderGeometry(0.4, 0.7, 30, 8)), hg = this.keep(new T.BoxGeometry(9, 5, 0.8)), bg = this.keep(new T.CircleGeometry(0.62, 12));
      const gm = this.keep(glow(v.flood));
      for (const x of [-1, 1]) for (const z of [-1, 1]) { const G = new T.Group(); G.position.set(x * (X + 17), 0, z * (Z + 13)); const p = new T.Mesh(pg, tm); p.position.y = 15; const h = new T.Mesh(hg, tm); h.position.y = 31; h.rotation.order = 'YXZ'; h.rotation.y = Math.atan2(-x, -z); h.rotation.x = 0.35; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const b = new T.Mesh(bg, lm); b.position.set((i - 1.5) * 2.1, (j - 0.5) * 2.2, 0.45); h.add(b); } const f = new T.Mesh(this.keep(new T.PlaneGeometry(26, 26)), gm); f.position.z = 1.4; h.add(f); G.add(p, h); this.g.add(G); }
    }
  }
  banner(G, name, k) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 96; const c = cv.getContext('2d'), a = mainColor(k), ink = lum(a) > 0.55 ? '#17181c' : '#ffffff'; c.fillStyle = a; c.fillRect(0, 0, 1024, 96); c.fillStyle = k.c2; c.fillRect(0, 0, 1024, 8); c.fillRect(0, 88, 1024, 8); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 58px "Dela Gothic One", sans-serif'; c.fillText(`${name}  一蹴入魂`, 512, 51, 980);
    const t = this.keep(new T.CanvasTexture(cv)); t.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(this.keep(new T.PlaneGeometry(17, 1.5)), this.keep(new T.MeshLambertMaterial({ map: t }))); m.position.set(0, 0.95, 0.42); G.add(m);
  }
  screen() {
    const cv = (this.scv = document.createElement('canvas')); cv.width = 512; cv.height = 224; this.stex = this.keep(new T.CanvasTexture(cv)); this.stex.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(this.keep(new T.PlaneGeometry(17, 7.4)), this.keep(new T.MeshBasicMaterial({ map: this.stex, fog: false }))), f = new T.Mesh(this.keep(new T.BoxGeometry(18, 8.4, 0.8)), this.keep(new T.MeshLambertMaterial({ color: '#20242b' })));
    m.position.set(0, 21.5, -F.HL - 20.4); f.position.set(0, 21.5, -F.HL - 21); this.g.add(m, f); this.board = m; this.boardF = f; this.setScore([0, 0]);
  }
  setScore(s, msg) {
    const c = this.scv.getContext('2d'), [k0, k1] = this.o.kits; c.fillStyle = '#0d0f13'; c.fillRect(0, 0, 512, 224); c.textAlign = 'center'; c.textBaseline = 'middle';
    if (msg) { c.fillStyle = '#ef4123'; c.fillRect(0, 0, 512, 224); c.fillStyle = '#fff'; c.font = '900 96px "Dela Gothic One", sans-serif'; c.fillText(msg, 256, 118, 480); } else {
      for (const [i, k] of [[0, k0], [1, k1]]) { c.fillStyle = mainColor(k); c.fillRect(i * 256, 0, 256, 62); c.fillStyle = lum(mainColor(k)) > 0.55 ? '#17181c' : '#fff'; c.font = '900 34px "Dela Gothic One", sans-serif'; c.fillText(this.o.names[i], 128 + i * 256, 33, 236); c.fillStyle = '#fff'; c.font = '900 124px "Dela Gothic One", sans-serif'; c.fillText(String(s[i]), 128 + i * 256, 148); }
      c.fillStyle = '#ef4123'; c.fillRect(248, 132, 16, 16);
    }
    this.stex.needsUpdate = true;
  }
  weather() {
    const w = this.v.weather; if (!w) return;
    const n = this.hi ? (w === 'rain' ? 900 : 700) : 350, r = new RNG(4), p = new Float32Array(n * 6);
    const a = new Float32Array(n * 2), L = 60;
    for (let i = 0; i < n; i++) { const x = r.range(-L / 2, L / 2), y = r.range(0, 30), z = r.range(-L / 2, L / 2); p.set([x, y, z, x, y, z], i * 6); a[i * 2] = 0; a[i * 2 + 1] = 1; }
    if (w === 'rain') {
      // 雨粒は細い四角で描く
      const g = new T.InstancedBufferGeometry(), q = this.keep(new T.PlaneGeometry(0.035, 1.15)); g.index = q.index; g.setAttribute('position', q.attributes.position); const off = new Float32Array(n * 3); for (let i = 0; i < n; i++) off.set([p[i * 6], p[i * 6 + 1], p[i * 6 + 2]], i * 3); g.setAttribute('off', new T.InstancedBufferAttribute(off, 3)); g.instanceCount = n; this.keep(g);
      this.wm = new T.Mesh(g, this.keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: this.uni.uT, c: { value: new T.Vector3() } }, vertexShader: 'attribute vec3 off; uniform float t; uniform vec3 c; varying float a; void main(){ vec3 o = off; o.y = mod(o.y - t*26., 30.); o.x = mod(o.x - c.x + 30., 60.) - 30. + c.x; o.z = mod(o.z - c.z + 30., 60.) - 30. + c.z; vec4 m = viewMatrix * vec4(o,1.); m.xy += position.xy; a = smoothstep(2., 8., -m.z); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(.86,.93,.98,.34*a); }' })));
    } else {
      const g = new T.InstancedBufferGeometry(), q = this.keep(new T.CircleGeometry(0.075, 6)); g.index = q.index; g.setAttribute('position', q.attributes.position); const off = new Float32Array(n * 3); for (let i = 0; i < n; i++) off.set([p[i * 6], p[i * 6 + 1], p[i * 6 + 2]], i * 3); g.setAttribute('off', new T.InstancedBufferAttribute(off, 3)); g.instanceCount = n; this.keep(g);
      this.wm = new T.Mesh(g, this.keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: this.uni.uT, c: { value: new T.Vector3() } }, vertexShader: 'attribute vec3 off; uniform float t; uniform vec3 c; varying float a; void main(){ vec3 o = off; o.y = mod(o.y - t*2.6, 30.); o.x += sin(t*.9+off.z)*1.2; o.x = mod(o.x - c.x + 30., 60.) - 30. + c.x; o.z = mod(o.z - c.z + 30., 60.) - 30. + c.z; vec4 m = viewMatrix * vec4(o,1.); m.xy += position.xy; a = smoothstep(2., 8., -m.z); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(1.,1.,1.,.9*a); }' })));
    }
    this.wm.frustumCulled = false; this.wm.renderOrder = 6; this.g.add(this.wm);
  }
  update(dt, focus) {
    this.t += dt; this.uni.uT.value = this.t; this.uni.uEx.value += (this.excite - this.uni.uEx.value) * Math.min(1, dt * 3);
    this.adTex.offset.x = (this.t * 0.02) % 1;
    for (const f of this.flags) f.rotation.y = 0.5 + Math.sin(this.t * 3 + f.position.x) * 0.35;
    for (const n of this.nets) { n.v += (-n.k * 130 - n.v * 7) * dt; n.k += n.v * dt; n.u.hit.value.w = clamp(n.k, -0.5, 1.4); }
    if (this.wm) this.wm.material.uniforms.c.value.set(focus.x, 0, focus.z);
    this.focus(focus.x, focus.z);
  }
  dispose() { this.scene.remove(this.g); this.g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); for (const d of this.disposables) d.dispose && d.dispose(); this.sun.dispose(); this.scene.fog = null; }
}
function glow(k) { return new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){ u = uv-.5; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; void main(){ float d = length(u)*2.; gl_FragColor = vec4(vec3(1.,.96,.84)*pow(max(0.,1.-d),2.6)*${(0.55 * k).toFixed(2)},1.); }` }); }
const lum = (h) => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
