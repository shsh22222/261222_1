// 音はすべてその場で合成する（音声ファイルなし）
import { clamp } from '../core/math.js';

const N = (semi) => 440 * Math.pow(2, (semi - 69) / 12); // MIDI番号 → Hz

class AudioEngine {
  constructor() { this.vol = { sfx: 0.9, crowd: 0.8, music: 0.6 }; this.ctx = null; this.level = 0; this.buf = {}; this.muted = false; }
  // 最初のタップで呼ぶ
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return;
    try { this.ctx = new C({ latencyHint: 'interactive' }); } catch { return; }
    const c = this.ctx; if (c.state === 'suspended') c.resume().catch(() => {});
    this.master = c.createGain(); const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = 0.004; lim.release.value = 0.18; this.master.connect(lim).connect(c.destination);
    this.bus = {}; for (const k of ['sfx', 'crowd', 'music']) { const g = (this.bus[k] = c.createGain()); g.connect(this.master); } this.setVolumes(this.vol);
    this.noise = noiseBuf(c, 2);
    this.prepare();
  }
  setVolumes(v) { Object.assign(this.vol, v); if (!this.bus) return; const t = this.ctx.currentTime; for (const k in this.bus) this.bus[k].gain.setTargetAtTime(Math.pow(this.vol[k], 1.6) * { sfx: 0.95, crowd: 0.8, music: 0.62 }[k], t, 0.05); }
  suspend() { this.ctx && this.ctx.state === 'running' && this.ctx.suspend().catch(() => {}); }
  resume() { this.ctx && this.ctx.state !== 'running' && this.ctx.resume().catch(() => {}); }
  async prepare() {
    try {
      this.buf.amb = await renderCrowd(6, 'murmur'); if (this.wantCrowd) this.startCrowd();
      this.buf.roar = await renderCrowd(4.2, 'roar'); this.buf.ooh = await renderCrowd(1.7, 'ooh'); this.buf.sigh = await renderCrowd(1.9, 'sigh');
      this.buf.menu = await renderMusic('menu'); if (this.wantMusic) this.music(this.wantMusic);
      this.buf.chant = await renderMusic('chant'); if (this.wantCrowd) this.startChant();
    } catch (e) { console.warn('audio', e); }
  }
  src(buf, bus, gain, o = {}) { const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.loop = !!o.loop; s.playbackRate.value = o.rate || 1; g.gain.value = gain; s.connect(g).connect(this.bus[bus]); s.start(c.currentTime + (o.at || 0), o.off || 0); return { s, g }; }

  // ---- 観客 ----
  startCrowd() {
    this.wantCrowd = true; if (!this.ctx || !this.buf.amb || this.amb) return;
    this.amb = this.src(this.buf.amb, 'crowd', 0.0001, { loop: true }); this.amb2 = this.src(this.buf.amb, 'crowd', 0.0001, { loop: true, rate: 1.31, off: 2 }); this.startChant();
  }
  startChant() { if (!this.ctx || !this.buf.chant || this.chant || !this.amb) return; this.chant = this.src(this.buf.chant, 'crowd', 0.0001, { loop: true }); }
  stopCrowd() { this.wantCrowd = false; for (const k of ['amb', 'amb2', 'chant']) if (this[k]) { const a = this[k], t = this.ctx.currentTime; a.g.gain.setTargetAtTime(0, t, 0.25); a.s.stop(t + 1.4); this[k] = null; } }
  crowd(x, dt = 0.016) { // 0..1 盛り上がり
    this.level += (x - this.level) * Math.min(1, dt * (x > this.level ? 2.4 : 0.9)); if (!this.amb || (this.ct = (this.ct || 0) + dt) < 0.1) return; this.ct = 0;
    const t = this.ctx.currentTime, l = this.level; this.amb.g.gain.setTargetAtTime(0.2 + l * 0.55, t, 0.15); this.amb2.g.gain.setTargetAtTime(0.03 + l * l * 0.6, t, 0.15); if (this.chant) this.chant.g.gain.setTargetAtTime(clamp(0.34 - Math.abs(l - 0.3) * 0.55, 0.05, 0.34), t, 0.6);
  }
  // ---- 音楽 ----
  music(name) {
    this.wantMusic = name; if (!this.ctx) return;
    if (!name) { if (this.mus) { const m = this.mus; m.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3); m.s.stop(this.ctx.currentTime + 1.6); this.mus = null; } return; }
    if (this.mus || !this.buf[name]) return; this.mus = this.src(this.buf[name], 'music', 0.9, { loop: true });
  }
  // ---- 効果音 ----
  osc(type, f0, f1, dur, g, o = {}) { const c = this.ctx, t = c.currentTime + (o.at || 0), s = c.createOscillator(), a = c.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); if (f1 !== f0) s.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + (o.sweep || dur)); a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + (o.a || 0.003)); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(a).connect(this.bus[o.bus || 'sfx']); s.start(t); s.stop(t + dur + 0.02); return { s, a }; }
  hiss(f, q, dur, g, o = {}) { const c = this.ctx, t = c.currentTime + (o.at || 0), s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; b.type = o.type || 'bandpass'; b.frequency.setValueAtTime(f, t); if (o.f1) b.frequency.exponentialRampToValueAtTime(o.f1, t + dur); b.Q.value = q; a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + (o.a || 0.002)); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(a).connect(this.bus.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.02); }
  taiko(g = 0.8, at = 0, f = 92) { this.osc('sine', f * 1.7, f * 0.62, 0.55, g, { at, sweep: 0.16 }); this.osc('triangle', f * 3, f * 1.5, 0.12, g * 0.25, { at }); this.hiss(900, 0.6, 0.06, g * 0.5, { at }); }
  clack(g = 0.4, at = 0, f = 1900) { this.osc('triangle', f, f * 0.93, 0.07, g, { at }); this.osc('sine', f * 2.63, f * 2.5, 0.045, g * 0.45, { at }); this.hiss(3200, 1.4, 0.02, g * 0.5, { at }); } // 拍子木
  whistle(at, dur, g = 0.16) { const c = this.ctx, t = c.currentTime + at, lfo = c.createOscillator(), lg = c.createGain(), a = c.createGain(); lfo.frequency.value = 27; lg.gain.value = 85; lfo.connect(lg); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + 0.02); a.gain.setValueAtTime(g, t + dur - 0.05); a.gain.linearRampToValueAtTime(0.0001, t + dur); for (const f of [2280, 2345]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f * 0.94, t); o.frequency.linearRampToValueAtTime(f, t + 0.05); lg.connect(o.frequency); o.connect(a); o.start(t); o.stop(t + dur + 0.02); } a.connect(this.bus.sfx); lfo.start(t); lfo.stop(t + dur + 0.02); this.hiss(2300, 3, dur, g * 0.35, { at, a: 0.02 }); }
  play(k, v = 0.5) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    switch (k) {
      case 'kick': this.osc('sine', 190, 62, 0.11, 0.25 + v * 0.3); this.hiss(1500, 0.8, 0.03, 0.12 + v * 0.16); break;
      case 'shot': this.osc('sine', 230, 48, 0.2, 0.75 + v * 0.25); this.hiss(1100, 0.6, 0.06, 0.5); this.hiss(700, 0.9, 0.35, 0.12 + v * 0.16, { f1: 2600, a: 0.05 }); break;
      case 'head': this.osc('sine', 260, 120, 0.09, 0.4); this.hiss(900, 0.8, 0.03, 0.2); break;
      case 'bounce': this.osc('sine', 130, 70, 0.07, clamp(v, 0.04, 0.22)); break;
      case 'trap': this.osc('sine', 170, 95, 0.06, 0.13); break;
      case 'tackle': this.hiss(420, 0.7, 0.22, 0.45, { f1: 180 }); this.osc('sine', 140, 55, 0.12, 0.45); break;
      case 'slide': this.hiss(2400, 0.7, 0.42, 0.17, { f1: 900, a: 0.03 }); break;
      case 'post': for (const [f, g, d] of [[412, 0.4, 0.9], [1043, 0.24, 0.7], [1786, 0.16, 0.5], [2710, 0.1, 0.3]]) this.osc('sine', f, f * 0.995, d, g); this.hiss(2500, 0.6, 0.04, 0.4); break;
      case 'net': this.hiss(3000, 0.5, 0.36, 0.3, { f1: 1200, a: 0.01 }); this.hiss(700, 0.7, 0.16, 0.3); break;
      case 'save': this.hiss(1300, 0.7, 0.07, 0.65); this.osc('sine', 210, 80, 0.13, 0.55); break;
      case 'link': { const n = [72, 74, 77, 79, 81, 84, 86, 89, 91, 93][Math.min(9, v)]; this.osc('triangle', N(n), N(n), 0.16, 0.05 + Math.min(6, v) * 0.008); break; } // パスがつながるほど音が上がる
      case 'just': { const n = [76, 79, 81, 84, 88][Math.min(4, v - 1)]; this.clack(0.5, 0, 2300); this.osc('triangle', N(n), N(n), 0.32, 0.2, { at: 0.01 }); this.osc('sine', N(n + 12), N(n + 12), 0.24, 0.08, { at: 0.03 }); break; }
      case 'sweet': this.taiko(1, 0, 82); this.osc('sine', 120, 38, 0.42, 0.8); this.hiss(500, 0.6, 0.5, 0.35, { f1: 3600, a: 0.02 }); break;
      case 'dodge': this.hiss(900, 0.9, 0.42, 0.35, { f1: 5600, a: 0.12 }); this.osc('sine', 320, 90, 0.4, 0.22, { a: 0.02 }); this.clack(0.5, 0.02, 2600); break;
      case 'found': [[0, 74], [0.09, 81], [0.18, 86], [0.3, 93]].forEach(([t, n]) => this.osc('triangle', N(n), N(n), 0.5, 0.16, { at: t })); this.taiko(0.7, 0, 96); break;
      case 'feint': this.hiss(1800, 1, 0.16, 0.16, { f1: 4200, a: 0.03 }); break;
      case 'zone': this.taiko(1, 0, 74); this.hiss(300, 0.8, 0.9, 0.35, { f1: 5200, a: 0.5 }); this.osc('sawtooth', 58, 116, 0.95, 0.12, { a: 0.3 }); this.clack(0.5, 0.02, 2300); break;
      case 'beat': this.osc('sine', 74, 46, 0.2, 0.7); this.osc('sine', 66, 42, 0.2, 0.45, { at: 0.19 }); break;
      case 'launch': this.taiko(1, 0, 66); this.hiss(500, 0.5, 0.9, 0.55, { f1: 3800, a: 0.02 }); this.osc('sawtooth', 220, 40, 0.5, 0.25); break;
      case 'gauge': [76, 81, 88].forEach((n, i) => this.osc('triangle', N(n), N(n), 0.3, 0.18, { at: i * 0.07 })); this.taiko(0.5, 0, 110); break;
      case 'tap': this.clack(0.26); break;
      case 'ok': this.taiko(0.6, 0, 105); this.clack(0.3, 0.01, 2100); break;
      case 'back': this.clack(0.22, 0, 1350); break;
      case 'no': this.osc('square', 150, 120, 0.14, 0.12); break;
      case 'coin': this.osc('triangle', N(88), N(88), 0.09, 0.2); this.osc('triangle', N(93), N(93), 0.3, 0.2, { at: 0.07 }); break;
      case 'star': [79, 84, 91].forEach((n, i) => this.osc('triangle', N(n), N(n), 0.35, 0.18, { at: i * 0.06 })); break;
      case 'up': [69, 73, 76, 81].forEach((n, i) => this.osc('triangle', N(n), N(n), 0.22, 0.17, { at: i * 0.05 })); break;
      case 'win': [[64, 0], [67, 0.14], [71, 0.28], [76, 0.42], [71, 0.7], [76, 0.84]].forEach(([n, t], i) => { for (const d of [0, 7, 12]) this.osc('sawtooth', N(n + d - 12), N(n + d - 12), i > 4 ? 1.1 : 0.26, 0.07, { at: t, a: 0.012, bus: 'music' }); }); [0, 0.14, 0.28, 0.42, 0.84].forEach((t) => this.taiko(0.7, t, 88)); break;
      case 'lose': [67, 64, 62, 59].forEach((n, i) => this.osc('triangle', N(n - 12), N(n - 12), 0.6, 0.2, { at: i * 0.24, bus: 'music' })); break;
      case 'whistle': if (v === 'end') { this.whistle(0, 0.32); this.whistle(0.42, 0.32); this.whistle(0.84, 1.0); } else this.whistle(0, v === 'foul' ? 0.34 : 0.55); break;
      case 'roar': if (this.buf.roar) { this.src(this.buf.roar, 'crowd', 1.35); this.src(this.buf.roar, 'crowd', 0.9, { rate: 0.9, at: 0.08 }); } this.level = 1; break;
      case 'ooh': if (this.buf.ooh) this.src(this.buf.ooh, 'crowd', 0.95, { rate: 0.95 + Math.random() * 0.12 }); break;
      case 'sigh': if (this.buf.sigh) this.src(this.buf.sigh, 'crowd', 0.9); break;
    }
  }
}
export const audio = new AudioEngine();

function noiseBuf(c, sec) { const b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
const Offline = () => globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
const render = (c) => new Promise((ok, ng) => { c.oncomplete = (e) => ok(e.renderedBuffer); const p = c.startRendering(); if (p && p.then) p.then(ok, ng); });

// 大勢の声: ずらしたのこぎり波を母音のフォルマントに通す
export async function renderCrowd(sec, kind) {
  const sr = 24000, loop = kind === 'murmur', c = new (Offline())(2, sr * (sec + (loop ? 1 : 0)), sr), out = c.createGain(); out.connect(c.destination);
  const nz = c.createBufferSource(); nz.buffer = noiseBuf(c, 2); nz.loop = true;
  const env = c.createGain(); env.connect(out); const T = sec;
  const form = { murmur: [[420, 2, 1], [980, 2.5, 0.55], [2300, 3, 0.16]], roar: [[720, 2.2, 1], [1180, 3, 0.75], [2600, 3, 0.34]], ooh: [[370, 4, 1], [820, 4, 0.6], [2350, 4, 0.08]], sigh: [[560, 3, 1], [900, 3, 0.6], [2400, 4, 0.12]] }[kind];
  const vin = c.createGain(); for (const [f, q, g] of form) { const b = c.createBiquadFilter(), a = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.value = g; vin.connect(b).connect(a).connect(env); }
  const nf = c.createBiquadFilter(), ng = c.createGain(); nf.type = 'bandpass'; nf.frequency.value = kind === 'roar' ? 1500 : 800; nf.Q.value = 0.5; ng.gain.value = { murmur: 0.22, roar: 0.4, ooh: 0.1, sigh: 0.12 }[kind]; nz.connect(nf).connect(ng).connect(env); nz.start();
  const n = loop ? 46 : 42;
  for (let i = 0; i < n; i++) {
    const o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null, base = Math.random() < 0.7 ? 105 + Math.random() * 105 : 210 + Math.random() * 130; o.type = 'sawtooth'; g.gain.value = 0;
    if (loop) { let t = Math.random() * 0.5; while (t < T + 1) { const d = 0.1 + Math.random() * 0.28, f = base * (0.85 + Math.random() * 0.4); o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (0.85 + Math.random() * 0.3), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + d * 0.3); g.gain.linearRampToValueAtTime(0, t + d); t += d + Math.random() * 0.5; } } else {
      const t0 = Math.random() * (kind === 'roar' ? 0.22 : 0.12), k = kind === 'roar' ? 1.75 : 1.25; o.frequency.setValueAtTime(base * (kind === 'roar' ? 1.1 : k), t0);
      if (kind === 'roar') { o.frequency.linearRampToValueAtTime(base * (k + Math.random() * 0.5), t0 + 0.4); for (let t = 0.6; t < T; t += 0.4) o.frequency.linearRampToValueAtTime(base * (k + Math.random() * 0.45 - t * 0.09), t); } else o.frequency.linearRampToValueAtTime(base * (kind === 'ooh' ? 1.0 : 0.72), T);
      g.gain.linearRampToValueAtTime(0.055, t0 + 0.18); g.gain.setValueAtTime(0.055, T * 0.45); g.gain.linearRampToValueAtTime(0, T * (0.8 + Math.random() * 0.2));
    }
    o.connect(g); if (p) { p.pan.value = Math.random() * 1.6 - 0.8; g.connect(p).connect(vin); } else g.connect(vin); o.start();
  }
  if (!loop) { env.gain.setValueAtTime(0, 0); env.gain.linearRampToValueAtTime(1, kind === 'roar' ? 0.16 : 0.1); env.gain.setValueAtTime(1, T * 0.4); env.gain.linearRampToValueAtTime(0, T); }
  return norm(loop ? seam(await render(c), T) : await render(c), kind === 'murmur' ? 0.35 : 0.6);
}
// ループの継ぎ目を重ねて消す
function seam(b, T) { const sr = b.sampleRate, L = (T * sr) | 0, X = b.length - L, o = new AudioBuffer({ length: L, numberOfChannels: b.numberOfChannels, sampleRate: sr }); for (let ch = 0; ch < b.numberOfChannels; ch++) { const s = b.getChannelData(ch), d = o.getChannelData(ch); for (let i = 0; i < L; i++) { const u = i < X ? i / X : 1; d[i] = i < X ? s[i] * Math.sqrt(u) + s[L + i] * Math.sqrt(1 - u) : s[i]; } } return o; }
function norm(b, peak) { let m = 0; for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); } if (m > 0) for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= peak / m; } return b; }

// 曲: menu=メニューBGM(16小節) chant=応援の太鼓と歌(8小節)
export async function renderMusic(name) {
  const sr = 32000, bpm = name === 'menu' ? 128 : 116, q = 60 / bpm, bars = name === 'menu' ? 16 : 8, L = bars * 4 * q, tail = 2.2, evs = []; // 2小節ずつ小分けに合成して重ねる（一度に作るより数倍速い）
  let c, out, nb, vb, T0 = 0;
  const tone = (...a) => evs.push([a[2], () => tone_(...a)]), noise = (...a) => evs.push([a[0], () => noise_(...a)]);
  const tone_ = (type, f, t, d, g, o = {}) => { t -= T0; const s = c.createOscillator(), a = c.createGain(); s.type = type; s.frequency.setValueAtTime(f * (o.bend || 1), t); if (o.bend) s.frequency.exponentialRampToValueAtTime(f, t + (o.bt || 0.05)); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + (o.a || 0.005)); a.gain.exponentialRampToValueAtTime(Math.max(0.0005, g * (o.s ?? 0.001)), t + d); a.gain.linearRampToValueAtTime(0, t + d + 0.03); let n = s; if (o.lp) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.setValueAtTime(o.lp, t); b.frequency.exponentialRampToValueAtTime(Math.max(80, o.lp * (o.lpe || 0.3)), t + d); b.Q.value = o.q || 1; n.connect(b); n = b; } if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = o.pan; n.connect(p); n = p; } n.connect(a).connect(out); s.start(t); s.stop(t + d + 0.05); };
  const noise_ = (t, d, g, f, type = 'highpass', Q = 0.7) => { t -= T0; const s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = nb; b.type = type; b.frequency.value = f; b.Q.value = Q; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0005, t + d); s.connect(b).connect(a).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02); };
  const taiko = (t, g, f = 84) => { tone('sine', f * 0.7, t, 0.5, g, { bend: 2.4, bt: 0.09 }); noise(t, 0.05, g * 0.4, 700, 'bandpass'); };
  const clap = (t, g) => { for (const d of [0, 0.011, 0.024]) noise(t + d, 0.1, g, 1500, 'bandpass', 1.1); };
  if (name === 'menu') {
    const ch = [[40, [64, 67, 71]], [36, [60, 64, 67]], [43, [62, 67, 71]], [38, [62, 66, 69]]]; // Em C G D
    const A = [[0, 76, 1], [1.5, 79, 0.5], [2, 81, 1], [3, 83, 1], [4, 81, 0.5], [4.5, 79, 1], [6, 76, 1.5], [8, 79, 1], [9.5, 76, 0.5], [10, 74, 1], [11, 76, 2], [14, 74, 0.5], [14.5, 76, 0.5], [15, 79, 0.5], [15.5, 81, 0.5], [16, 83, 1], [17.5, 81, 0.5], [18, 79, 1], [19, 81, 1.5], [20.5, 79, 0.5], [21, 76, 2], [24, 78, 1], [25.5, 76, 0.5], [26, 74, 1], [27, 78, 1], [28, 81, 1.5], [30, 78, 0.5], [30.5, 76, 0.5], [31, 74, 0.5]];
    for (let b = 0; b < bars; b++) {
      const t0 = b * 4 * q, [bs, tri] = ch[(b >> 1) % 4], sec = b >= 8;
      for (let i = 0; i < 8; i++) { const t = t0 + i * q * 0.5; tone('sawtooth', N(bs + (i === 7 && b % 2 ? 12 : 0)), t, q * 0.44, 0.2, { lp: 620, lpe: 0.35, q: 3 }); tone('sine', N(bs), t, q * 0.4, 0.16); }
      for (let i = 0; i < 4; i++) { taiko(t0 + i * q, i % 2 ? 0.3 : 0.52, 78); if (i % 2) clap(t0 + i * q, 0.2); }
      for (let i = 0; i < 8; i++) noise(t0 + (i + 0.5) * q * 0.5 - q * 0.25 + q * 0.25, 0.045, i % 2 ? 0.09 : 0.05, 7500);
      for (const i of sec ? [0, 1.5, 2.5, 3] : [0, 1.5, 3]) for (const [k, n] of tri.entries()) for (const d of [-0.06, 0.06]) tone('sawtooth', N(n + d), t0 + i * q, q * 0.42, 0.045, { lp: 2600, lpe: 0.4, pan: (k - 1) * 0.5 });
      if (b % 4 === 3) [2.5, 2.75, 3, 3.25, 3.5, 3.75].forEach((i, k) => taiko(t0 + i * q, 0.2 + k * 0.05, 120 - k * 6));
      if (b % 8 === 0) noise(t0, 1.1, 0.16, 5200);
    }
    for (const rep of [0, 1]) for (const [p, n, d] of A) { const t = (rep * 32 + p) * q; tone('triangle', N(n), t, d * q * 0.95, 0.2, { a: 0.004, s: 0.12, bend: 1.03, bt: 0.03 }); tone('square', N(n), t, 0.09, 0.05, { lp: 5000 }); if (rep) { tone('sawtooth', N(n - 12), t, d * q * 0.9, 0.07, { lp: 2200, s: 0.3 }); tone('sawtooth', N(n + 0.08), t, d * q * 0.9, 0.05, { lp: 3400, s: 0.3, pan: 0.4 }); } }
  } else {
    // ドン ドン ドドドン + 手拍子 + 「オーオー」
    const pat = [0, 1, 2, 2.5, 3], mel = [[0, 57, 1.5], [1.5, 60, 0.5], [2, 62, 2], [4, 62, 1], [5, 60, 1], [6, 57, 2], [8, 55, 1.5], [9.5, 57, 0.5], [10, 60, 2], [12, 57, 4]];
    for (let b = 0; b < bars; b++) for (const p of pat) { const t = (b * 4 + p) * q; taiko(t, 0.42, 70); if (p > 0) for (let i = 0; i < 7; i++) noise(t + Math.random() * 0.035, 0.07, 0.05, 1200 + Math.random() * 900, 'bandpass', 1.4); }
    for (const r of [0, 1]) for (const [p, n, d] of mel) for (let i = 0; i < 16; i++) evs.push([(r * 16 + p) * q, () => { const s = c.createOscillator(), a = c.createGain(), t = (r * 16 + p) * q + Math.random() * 0.07 - T0, f = N(n - (i % 3 === 0 ? 12 : 0) + (Math.random() - 0.5) * 0.6); s.type = 'sawtooth'; s.frequency.setValueAtTime(f * 0.96, t); s.frequency.linearRampToValueAtTime(f, t + 0.09); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.05, t + 0.08); a.gain.setValueAtTime(0.05, t + d * q * 0.8); a.gain.linearRampToValueAtTime(0, t + d * q); s.connect(a).connect(vb); s.start(t); s.stop(t + d * q + 0.02); }]);
  }
  const n = Math.round(L * sr), o = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr }), step = 8 * q;
  for (T0 = 0; T0 < L - 0.01; T0 += step) {
    c = new (Offline())(2, Math.ceil(sr * (step + tail)), sr); out = c.createGain(); out.connect(c.destination); nb = noiseBuf(c, 1);
    vb = c.createGain(); for (const [f, Q, g] of [[480, 4, 1], [840, 5, 0.6], [2400, 5, 0.08]]) { const b = c.createBiquadFilter(), a = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = Q; a.gain.value = g; vb.connect(b).connect(a).connect(out); }
    for (const [t, f] of evs) if (t >= T0 - 1e-6 && t < T0 + step - 1e-6) f();
    const r = await render(c), at = Math.round(T0 * sr);
    for (let k = 0; k < 2; k++) { const s = r.getChannelData(k), d = o.getChannelData(k); for (let i = 0; i < s.length; i++) d[(at + i) % n] += s[i]; } // 余韻は次の区間（最後は頭）へ
  }
  return norm(o, 0.72);
}
