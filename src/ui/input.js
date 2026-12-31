// 操作: タッチ（スティック＋ボタン）、キーボード、ゲームパッド
import { clamp, clamp01, hyp } from '../core/math.js';
import { F } from '../sim/match.js';
import { planRelay } from '../sim/relay.js';
import { audio } from '../audio/audio.js';
import { buzz } from './dom.js';
import { nearBtn } from './pad.js';

const KEYS = { KeyJ: 'pass', KeyK: 'shoot', KeyL: 'through', KeyI: 'feint', Space: 'zone' };
const DEF = { pass: 'press', shoot: 'tackle', through: 'switch', feint: 'feint', zone: 'zone' }; // 守備時の意味

export class Input {
  constructor(play) {
    this.p = play; this.hud = play.hud; this.keys = new Set(); this.act = {}; this.off = []; this.stickId = null; this.sx = this.sy = 0; this.stroke = null; this.pad = {};
    const on = (t, e, f, o) => { t.addEventListener(e, f, o); this.off.push(() => t.removeEventListener(e, f, o)); };
    const L = this.hud.layer;
    this.at = {}; this.gp = {}; // 指ごとの今の位置と、グローブを動かし始めた基準
    on(window, 'pointerdown', (e) => { this.at[e.pointerId] = [e.clientX, e.clientY]; }, true);
    on(L, 'pointerdown', (e) => this.down(e)); on(window, 'pointermove', (e) => this.move(e)); on(window, 'pointerup', (e) => this.up(e)); on(window, 'pointercancel', (e) => this.up(e));
    for (const e of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu']) on(L, e, (ev) => ev.cancelable && ev.preventDefault(), { passive: false });
    for (const [k, el] of Object.entries(this.hud.btn)) on(el, 'pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); this.hit(nearBtn(this.hud.btn, e.clientX, e.clientY) || k, e); }); // ブラウザが隣のボタンへ吸い寄せることがあるので、座標から選び直す
    on(window, 'keydown', (e) => this.key(e, true)); on(window, 'keyup', (e) => this.key(e, false)); on(window, 'blur', () => this.releaseAll());
  }
  dispose() { for (const f of this.off) f(); }
  get m() { return this.p.m; }
  map(k) { return this.m.attacking || this.m.phase === 'set' ? k : DEF[k]; }
  press(k) { const a = this.map(k); this.held = this.held || {}; this.held[k] = a; if (this.p.paused || this.p.busy) return; this.m.press(a); buzz(a === 'zone' ? 40 : 8); }
  release(k, fl = null) { const a = this.held?.[k]; if (!a) return; delete this.held[k]; if (!this.p.paused && !this.p.busy) this.m.releaseBtn(a, fl); else this.m.held[a] = 0; this.hud.btn[k]?.classList.remove('hit'); }
  hit(k, e) { audio.unlock(); this.act[e.pointerId] = { k, x: e.clientX, y: e.clientY }; this.hud.btn[k].classList.add('hit'); this.press(k); }
  releaseAll() { for (const k of Object.keys(this.held || {})) this.release(k); this.keys.clear(); this.stickId = null; this.sx = this.sy = 0; this.hud.stick(null); }

  down(e) {
    audio.unlock(); if (this.p.tap()) return;
    const S = this.m.special;
    if (S && S.stage !== 'cut' && !this.p.paused) { if (S.mode === 'draw' && S.stage === 'aim') { this.stroke = { id: e.pointerId, pts: [[e.clientX, e.clientY]], t: performance.now() }; } else if (S.mode === 'save') this.grab(e); return; }
    if (S && S.kind === 'shot') { this.grab(e); return; }
    const w = innerWidth, x = this.p.app.data.set.left ? w - e.clientX : e.clientX, k = this.hud.c.show ? nearBtn(this.hud.btn, e.clientX, e.clientY, x > w * 0.5) : null; // x: スティック側の端からの距離
    if (k) { this.hit(k, e); return; } // ボタンのすき間や外側に触れても、いちばん近いボタンを押したことにする
    if (this.stickId != null || x > w * 0.58) return;
    this.stickId = e.pointerId; this.bx = e.clientX; this.by = e.clientY; this.sx = this.sy = 0; this.hud.stick(this.bx, this.by, 0, 0);
  }
  move(e) {
    if (this.stroke && e.pointerId === this.stroke.id) { const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const q of ev.length ? ev : [e]) this.stroke.pts.push([q.clientX, q.clientY]); this.stroke.dirty = true; return; }
    if (this.at[e.pointerId]) this.at[e.pointerId] = [e.clientX, e.clientY];
    if (this.m.special?.mode === 'save') { if (this.gp[e.pointerId]) this.glove(e); else if (e.pointerType === 'mouse') this.saveTo(e); return; }
    if (e.pointerId !== this.stickId) return;
    const R = 52; let dx = e.clientX - this.bx, dy = e.clientY - this.by; const d = hyp(dx, dy);
    if (d > R) { this.bx += dx * (1 - R / d); this.by += dy * (1 - R / d); dx *= R / d; dy *= R / d; } // 指が離れすぎたら土台がついてくる
    this.sx = dx / R; this.sy = dy / R; this.hud.stick(this.bx, this.by, dx, dy);
  }
  up(e) {
    delete this.at[e.pointerId];
    if (this.act[e.pointerId]) { const { k, x, y } = this.act[e.pointerId], dx = e.clientX - x, dy = e.clientY - y, d = hyp(dx, dy); delete this.act[e.pointerId]; this.release(k, d > 30 && e.type === 'pointerup' ? { x: dx / d, y: dy / d } : null); return; } // ボタンの上で指をはじくと、蹴り方が変わる
    if (this.stroke && e.pointerId === this.stroke.id) { this.shootStroke(); return; }
    delete this.gp[e.pointerId];
    if (e.pointerId === this.stickId) { this.stickId = null; this.sx = this.sy = 0; this.hud.stick(null); }
  }
  key(e, d) {
    if (e.target.closest?.('input')) return;
    const c = e.code; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(c)) e.preventDefault();
    if (d && !e.repeat) { if (c === 'Escape' || c === 'KeyP') { this.p.pause(); return; } if ((c === 'Enter' || c === 'Space' || c === 'KeyK') && this.p.tap()) return; }
    if (d) this.keys.add(c); else this.keys.delete(c);
    const k = KEYS[c]; if (!k || e.repeat) return; if (d) { this.press(k); this.hud.btn[k].classList.add('hit'); } else this.release(k, e.shiftKey ? { x: 0, y: -1 } : null); // Shiftを押しながら離すと、上へはじいたのと同じ
  }
  gamepad() {
    const g = navigator.getGamepads && [...navigator.getGamepads()].find(Boolean); if (!g) return null;
    const b = { 0: 'pass', 1: 'shoot', 2: 'feint', 3: 'through', 5: 'zone', 7: 'zone' };
    for (const i in b) { const on = g.buttons[i]?.pressed; if (on && !this.pad[i]) { if (!this.p.tap()) this.press(b[i]); } else if (!on && this.pad[i]) this.release(b[i], g.buttons[4]?.pressed ? { x: 0, y: -1 } : null); this.pad[i] = on; }
    if (g.buttons[9]?.pressed && !this.pad.st) this.p.pause(); this.pad.st = g.buttons[9]?.pressed;
    const x = g.axes[0] || 0, y = g.axes[1] || 0; return hyp(x, y) > 0.18 ? [x, y] : null;
  }
  // 毎フレーム: 画面のスティック方向をピッチの方向へ直して渡す
  update() {
    let x = this.sx, y = this.sy; const K = this.keys, kx = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0), ky = (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0) - (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0);
    if (kx || ky) { const l = hyp(kx, ky); x = kx / l; y = ky / l; } const gp = this.gamepad(); if (gp) [x, y] = gp;
    const a = this.p.view.rig.yaw, s = Math.sin(a), c = Math.cos(a), f = -y; this.m.setStick(c * x - s * f, -s * x - c * f);
    if (this.m.special?.mode !== 'draw') { this.stroke = null; this.p.view.draw = null; }
    if (this.stroke?.dirty) { this.stroke.dirty = false; this.preview(); } // 線の計算は1コマに1回
    this.hands(x, y, gp);
  }
  // ---- 線を描く ----
  goalPoint(px, py) { const rig = this.p.view.rig, S = this.m.special, s = this.m.dir(S.team); return rig.toGoal((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, s * F.HL); }
  calc() {
    if (this.m.special.relay) return this.calcRelay();
    const st = this.stroke, P = st.pts, a = P[0], b = P[P.length - 1], cx = b[0] - a[0], cy = b[1] - a[1], L = hyp(cx, cy); if (L < 46 || cy > -20) return null;
    const g = this.goalPoint(b[0], b[1]); if (!g.ok) return null;
    let dev = 0, len = 0; for (let i = 1; i < P.length; i++) { const q = P[i]; len += hyp(q[0] - P[i - 1][0], q[1] - P[i - 1][1]); const d = (cx * (q[1] - a[1]) - cy * (q[0] - a[0])) / L; if (Math.abs(d) > Math.abs(dev)) dev = d; }
    // 画面上のふくらみ(px)をメートルへ
    const S = this.m.special, B = this.m.ball, s = this.m.dir(S.team), rig = this.p.view.rig, mx = (B.x + g.x) / 2, mz = (B.z + s * F.HL) / 2, p0 = rig.project(mx, 0.8, mz).x, p1 = rig.project(mx + 1, 0.8, mz).x, ppm = Math.max(6, (Math.abs(p1 - p0) * innerWidth) / 2);
    const bend = clamp((dev / ppm) * 1.05, -4.2, 4.2), v = len / Math.max(60, performance.now() - st.t);
    return { x: clamp(g.x, -9, 9), y: clamp(g.y, 0.17, 5), bend: Math.abs(bend) < 0.22 ? 0 : bend, speed: clamp(0.9 + v * 0.11, 0.92, 1.14) };
  }
  // 一筆書き: 線が触れた味方を順に拾い、間のふくらみを足ごとに読む
  calcRelay() {
    const S = this.m.special, rig = this.p.view.rig, W = innerWidth, H = innerHeight, raw = this.stroke.pts, P = [raw[0]];
    for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], b = raw[i], n = Math.max(1, Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / 5)); for (let k = 1; k <= n; k++) P.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
    const px = (x, y, z) => { const v = rig.project(x, y, z); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H]; }, last = P.length - 1;
    const via = S.mates.map((p, i) => { const f = px(p.x, 0, p.z), t = px(p.x, 1.6, p.z); let d = 1e9, n = 0; P.forEach((q, j) => { const e = hyp(q[0] - (f[0] + t[0]) / 2, q[1] - clamp(q[1], t[1], f[1])); if (e < d) { d = e; n = j; } }); return { i, n, d, p }; }).filter((v) => v.d < 26 && v.n > 3).sort((a, b) => a.n - b.n);
    const g = this.goalPoint(...P[last]), end = g.ok && g.y > -0.3 && Math.abs(g.x) < 8 ? { x: g.x, y: clamp(g.y, 0.2, 5), bend: 0 } : null;
    if (end) { const m = 16 / Math.max(4, Math.abs(px(F.GW, 1, -F.HL)[0] - px(-F.GW, 1, -F.HL)[0]) / (F.GW * 2)); if (Math.abs(end.x) < F.GW + m) end.x = clamp(end.x, -F.GW + 0.3, F.GW - 0.3); if (end.y < F.GH + m) end.y = Math.min(end.y, F.GH - 0.3); } // 枠のすぐ外で離した指は、枠の内へ寄せる
    let a = { n: 0, x: S.bx, z: S.bz };
    for (const v of via) { // 地面の上でのふくらみ(m)
      const gr = (j) => rig.toGround((P[j][0] / W) * 2 - 1, 1 - (P[j][1] / H) * 2), x = v.p.x, z = v.p.z - 0.45, s = gr(a.n), t = gr(v.n), D = hyp(t.x - s.x, t.z - s.z) || 1, nx = -(t.z - s.z) / D, nz = (t.x - s.x) / D; let dev = 0;
      for (let j = a.n; j <= v.n; j += 2) { const q = gr(j), e = q.ok ? (q.x - s.x) * nx + (q.z - s.z) * nz : 0; if (Math.abs(e) > Math.abs(dev)) dev = e; }
      v.bend = Math.abs(dev) < 0.35 ? 0 : clamp(dev, -4.5, 4.5); a = { n: v.n, x, z };
    }
    if (end) { // 最後のシュートは空中なので、画面上のふくらみから読む
      const s = P[a.n], b = P[last], cx = b[0] - s[0], cy = b[1] - s[1], L = hyp(cx, cy) || 1, mz = (a.z - F.HL) / 2, ppm = Math.max(6, Math.abs(px((a.x + g.x) / 2 + 1, 0.8, mz)[0] - px((a.x + g.x) / 2, 0.8, mz)[0])); let dev = 0;
      for (let j = a.n; j <= last; j++) { const d = (cx * (P[j][1] - s[1]) - cy * (P[j][0] - s[0])) / L; if (Math.abs(d) > Math.abs(dev)) dev = d; }
      const bend = dev / ppm; end.bend = Math.abs(bend) < 0.3 ? 0 : clamp(bend, -4.2, 4.2);
    }
    return { via: via.map(({ i, bend }) => ({ i, bend })), end };
  }
  previewRelay() {
    const S = this.m.special, o = this.calcRelay(), st = this.stroke, plan = planRelay(this.m, o), w = plan.wall; this.p.view.draw = { o, plan }; this.hud.ink(st.pts, !!w);
    if (o.via.length > (st.nv || 0)) { buzz(25); audio.play('trap'); } st.nv = o.via.length;
    const t = w ? `${w.num}番がふさいでいる。線をずらせ` : !o.end ? (o.via.length ? 'そのままゴールへ。もう1人通してもいい' : (S.mates.length ? '黄色い輪の味方を通せる' : 'そのままゴールへ')) : plan.odds > 0.55 ? 'キーパーの逆をついた！ 指を離せ' : plan.odds > 0.28 ? '入るかは五分五分' : 'キーパーがいる側。反対の隅へ';
    if (t !== st.hint) { st.hint = t; this.hud.hint(t, 0); }
  }
  preview() {
    if (this.m.special?.relay) return this.previewRelay();
    const c = this.calc(), st = this.stroke, w = c ? (c.wall = this.m.wallOn(c)) : null; this.p.view.draw = c; this.hud.ink(st.pts, !!w);
    if (w !== (st.wall || null)) { st.wall = w; this.hud.hint(w ? `${w.num}番がふさいでいる。線をずらせ` : 'そのまま指を離せ', 0); if (w) buzz(15); }
  }
  shootStroke() { const c = this.calc(); this.stroke = null; this.hud.ink(null); this.p.view.draw = null; if (c?.via && !c.end) { this.hud.hint('ゴールまで一筆でつなげ', 0); return; } if (!c) { this.hud.hint('ボールからゴールへ、長めに引く'); return; } this.m.fire(c); buzz(60); }
  // 止める場面: ゴールに触れたらそこへ。それ以外（スティックやボタンに置いたままの指も）は、動かした分だけグローブが動く
  grab(e) {
    const S = this.m.special, g = this.goalPoint(e.clientX, e.clientY - (e.pointerType === 'touch' ? 46 : 0)), near = g.ok && Math.abs(g.x) < F.GW + 0.6 && g.y > -0.2 && g.y < F.GH + 0.6;
    if (near && S.stage !== 'cut') { this.gp[e.pointerId] = { abs: 1 }; this.saveTo(e); } else this.rebase(e.pointerId, e.clientX, e.clientY);
  }
  rebase(id, x, y) { const a = this.m.saveAim || { x: 0, y: 1 }; this.gp[id] = { x, y, ax: a.x, ay: a.y }; }
  glove(e) {
    const q = this.gp[e.pointerId]; if (q.abs) return this.saveTo(e); if (this.m.special.stage === 'cut') { q.x = e.clientX; q.y = e.clientY; return; } // 走っていた指の勢いでは動かさない。球が飛び始めてから
    const dx = e.clientX - q.x, dy = e.clientY - q.y; if (!q.go && hyp(dx, dy) < 4) return; if (!q.go) { q.go = 1; const n = this.m.saveAim; if (n) { q.ax = n.x; q.ay = n.y; } } // 置いただけの指の揺れは無視
    this.setHands(q.ax + dx * 0.062, q.ay - dy * 0.034);
    const a = this.m.saveAim; q.ax = a.x; q.ay = a.y; q.x = e.clientX; q.y = e.clientY; // 端で余った動きをため込まない
  }
  setHands(x, y) { this.m.saveAim = { x: clamp(x, -F.GW - 0.1, F.GW + 0.1), y: clamp(y, 0.25, F.GH) }; }
  // キーボードとゲームパッド、場面が始まった瞬間に置かれている指の引き継ぎ
  hands(x, y, gp) {
    const S = this.m.special, now = performance.now(), dt = Math.min(0.05, (now - (this.ht || now)) / 1000); this.ht = now;
    if (S?.mode !== 'save') { this.sS = null; return; }
    if (S !== this.sS) { this.sS = S; this.gp = {}; for (const id in this.at) this.rebase(id, ...this.at[id]); this.stale = !!(this.keys.size || (gp && hyp(x, y) > 0.2)); }
    if (this.stale) { if (x || y) return; this.stale = false; } // 走っていたキーは、一度離すまで無視する
    if (S.stage === 'done') return; const a = this.m.saveAim || { x: 0, y: 1 };
    if (gp) this.setHands(x * (F.GW + 0.2), 1.1 - y * 1.5);
    else if (this.keys.size && (x || y)) this.setHands(a.x + x * 9 * dt, a.y - y * 5 * dt);
  }
  saveTo(e) { const g = this.goalPoint(e.clientX, e.clientY - (e.pointerType === 'touch' ? 46 : 0)); if (g.ok) this.m.saveAim = { x: clamp(g.x, -F.GW - 0.3, F.GW + 0.3), y: clamp(g.y, 0.2, F.GH + 0.2) }; }
}
