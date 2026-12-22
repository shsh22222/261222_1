// 操作: タッチ（スティック＋ボタン）、キーボード、ゲームパッド
import { clamp, clamp01, hyp } from '../core/math.js';
import { F } from '../sim/match.js';
import { audio } from '../audio/audio.js';
import { buzz } from './dom.js';

const KEYS = { KeyJ: 'pass', KeyK: 'shoot', KeyL: 'through', KeyI: 'feint', Space: 'zone' };
const DEF = { pass: 'press', shoot: 'tackle', through: 'switch', feint: 'feint', zone: 'zone' }; // 守備時の意味

export class Input {
  constructor(play) {
    this.p = play; this.hud = play.hud; this.keys = new Set(); this.act = {}; this.off = []; this.stickId = null; this.sx = this.sy = 0; this.stroke = null; this.pad = {};
    const on = (t, e, f, o) => { t.addEventListener(e, f, o); this.off.push(() => t.removeEventListener(e, f, o)); };
    const L = this.hud.layer;
    on(L, 'pointerdown', (e) => this.down(e)); on(window, 'pointermove', (e) => this.move(e)); on(window, 'pointerup', (e) => this.up(e)); on(window, 'pointercancel', (e) => this.up(e));
    for (const e of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu']) on(L, e, (ev) => ev.cancelable && ev.preventDefault(), { passive: false });
    for (const [k, el] of Object.entries(this.hud.btn)) { on(el, 'pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); audio.unlock(); this.act[e.pointerId] = k; el.classList.add('hit'); this.press(k); }); }
    on(window, 'keydown', (e) => this.key(e, true)); on(window, 'keyup', (e) => this.key(e, false)); on(window, 'blur', () => this.releaseAll());
  }
  dispose() { for (const f of this.off) f(); }
  get m() { return this.p.m; }
  map(k) { return this.m.attacking || this.m.phase === 'set' ? k : DEF[k]; }
  press(k) { const a = this.map(k); this.held = this.held || {}; this.held[k] = a; if (this.p.paused || this.p.busy) return; this.m.press(a); buzz(a === 'zone' ? 40 : 8); }
  release(k) { const a = this.held?.[k]; if (!a) return; delete this.held[k]; if (!this.p.paused && !this.p.busy) this.m.releaseBtn(a); else this.m.held[a] = 0; this.hud.btn[k]?.classList.remove('hit'); }
  releaseAll() { for (const k of Object.keys(this.held || {})) this.release(k); this.keys.clear(); this.stickId = null; this.sx = this.sy = 0; this.hud.stick(null); }

  down(e) {
    audio.unlock(); if (this.p.tap()) return;
    const S = this.m.special;
    if (S && S.stage !== 'cut' && !this.p.paused) { if (S.mode === 'draw' && S.stage === 'aim') { this.stroke = { id: e.pointerId, pts: [[e.clientX, e.clientY]], t: performance.now() }; } else if (S.mode === 'save') { this.saveId = e.pointerId; this.saveTo(e); } return; }
    if (this.stickId != null) return;
    const left = this.p.app.data.set.left, w = innerWidth, x = e.clientX; if (left ? x < w * 0.42 : x > w * 0.58) return;
    this.stickId = e.pointerId; this.bx = e.clientX; this.by = e.clientY; this.sx = this.sy = 0; this.hud.stick(this.bx, this.by, 0, 0);
  }
  move(e) {
    if (this.stroke && e.pointerId === this.stroke.id) { const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const q of ev.length ? ev : [e]) this.stroke.pts.push([q.clientX, q.clientY]); this.preview(); return; }
    if (e.pointerId === this.saveId || (this.m.special?.mode === 'save' && e.pointerType === 'mouse')) { this.saveTo(e); return; }
    if (e.pointerId !== this.stickId) return;
    const R = 52; let dx = e.clientX - this.bx, dy = e.clientY - this.by; const d = hyp(dx, dy);
    if (d > R) { this.bx += dx * (1 - R / d); this.by += dy * (1 - R / d); dx *= R / d; dy *= R / d; } // 指が離れすぎたら土台がついてくる
    this.sx = dx / R; this.sy = dy / R; this.hud.stick(this.bx, this.by, dx, dy);
  }
  up(e) {
    if (this.act[e.pointerId]) { const k = this.act[e.pointerId]; delete this.act[e.pointerId]; this.release(k); return; }
    if (this.stroke && e.pointerId === this.stroke.id) { this.shootStroke(); return; }
    if (e.pointerId === this.saveId) this.saveId = null;
    if (e.pointerId === this.stickId) { this.stickId = null; this.sx = this.sy = 0; this.hud.stick(null); }
  }
  key(e, d) {
    if (e.target.closest?.('input')) return;
    const c = e.code; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(c)) e.preventDefault();
    if (d && !e.repeat) { if (c === 'Escape' || c === 'KeyP') { this.p.pause(); return; } if ((c === 'Enter' || c === 'Space' || c === 'KeyK') && this.p.tap()) return; }
    if (d) this.keys.add(c); else this.keys.delete(c);
    const k = KEYS[c]; if (!k || e.repeat) return; if (d) { this.press(k); this.hud.btn[k].classList.add('hit'); } else this.release(k);
  }
  gamepad() {
    const g = navigator.getGamepads && [...navigator.getGamepads()].find(Boolean); if (!g) return null;
    const b = { 0: 'pass', 1: 'shoot', 2: 'feint', 3: 'through', 5: 'zone', 7: 'zone' };
    for (const i in b) { const on = g.buttons[i]?.pressed; if (on && !this.pad[i]) { if (!this.p.tap()) this.press(b[i]); } else if (!on && this.pad[i]) this.release(b[i]); this.pad[i] = on; }
    if (g.buttons[9]?.pressed && !this.pad.st) this.p.pause(); this.pad.st = g.buttons[9]?.pressed;
    const x = g.axes[0] || 0, y = g.axes[1] || 0; return hyp(x, y) > 0.18 ? [x, y] : null;
  }
  // 毎フレーム: 画面のスティック方向をピッチの方向へ直して渡す
  update() {
    let x = this.sx, y = this.sy; const K = this.keys, kx = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0), ky = (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0) - (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0);
    if (kx || ky) { const l = hyp(kx, ky); x = kx / l; y = ky / l; } const gp = this.gamepad(); if (gp) [x, y] = gp;
    const a = this.p.view.rig.yaw, s = Math.sin(a), c = Math.cos(a), f = -y; this.m.setStick(c * x - s * f, -s * x - c * f);
    if (this.m.special?.mode !== 'draw') { this.stroke = null; this.p.view.draw = null; }
  }
  // ---- 線を描く ----
  goalPoint(px, py) { const rig = this.p.view.rig, S = this.m.special, s = this.m.dir(S.team); return rig.toGoal((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, s * F.HL); }
  calc() {
    const st = this.stroke, P = st.pts, a = P[0], b = P[P.length - 1], cx = b[0] - a[0], cy = b[1] - a[1], L = hyp(cx, cy); if (L < 46 || cy > -20) return null;
    const g = this.goalPoint(b[0], b[1]); if (!g.ok) return null;
    let dev = 0, len = 0; for (let i = 1; i < P.length; i++) { const q = P[i]; len += hyp(q[0] - P[i - 1][0], q[1] - P[i - 1][1]); const d = (cx * (q[1] - a[1]) - cy * (q[0] - a[0])) / L; if (Math.abs(d) > Math.abs(dev)) dev = d; }
    // 画面上のふくらみ(px)をメートルへ
    const S = this.m.special, B = this.m.ball, s = this.m.dir(S.team), rig = this.p.view.rig, mx = (B.x + g.x) / 2, mz = (B.z + s * F.HL) / 2, p0 = rig.project(mx, 0.8, mz).x, p1 = rig.project(mx + 1, 0.8, mz).x, ppm = Math.max(6, (Math.abs(p1 - p0) * innerWidth) / 2);
    const bend = clamp((dev / ppm) * 1.05, -4.2, 4.2), v = len / Math.max(60, performance.now() - st.t);
    return { x: clamp(g.x, -9, 9), y: clamp(g.y, 0.17, 5), bend: Math.abs(bend) < 0.22 ? 0 : bend, speed: clamp(0.9 + v * 0.11, 0.92, 1.14) };
  }
  preview() { const c = this.calc(); this.p.view.draw = c; this.hud.ink(this.stroke.pts); }
  shootStroke() { const c = this.calc(); this.stroke = null; this.hud.ink(null); this.p.view.draw = null; if (!c) { this.hud.hint('ボールからゴールへ、長めに引く'); return; } this.m.fire(c); buzz(60); }
  saveTo(e) { const g = this.goalPoint(e.clientX, e.clientY - (e.pointerType === 'touch' ? 46 : 0)); if (g.ok) this.m.saveAim = { x: clamp(g.x, -F.GW - 0.3, F.GW + 0.3), y: clamp(g.y, 0.2, F.GH + 0.2) }; }
}
