// FLASH LINE — アプリ本体
import { load, data, save, saveNow } from './core/save.js';
import { Renderer, Showcase, gkKit } from './render/view.js';
import { audio } from './audio/audio.js';
import { h, dialog, btn, toast } from './ui/dom.js';
import { Play } from './ui/play.js';
import { SCREENS } from './ui/screens.js';
import { teamById, squadOf } from './data/teams.js';
import { myTeam, tidySlots, upgrade } from './modes/career.js';

export const VERSION = '3.7.0';
class App {
  constructor() { this.data = load(); tidySlots(this.data); for (const c of [this.data.club, ...this.data.rest]) upgrade(c); this.root = document.getElementById('app'); this.play = null; this.show = null; this.key = ''; this.scr = null; this.name = ''; }
  async boot() {
    const bar = document.getElementById('bar'), step = (x) => (bar.style.width = x + '%');
    try { await Promise.race([Promise.all([document.fonts.load('20px "Dela Gothic One"', 'FLASH一蹴'), document.fonts.load('700 16px "Zen Kaku Gothic New"', 'あ'), document.fonts.load('900 16px "Zen Kaku Gothic New"', 'あ')]), new Promise((r) => setTimeout(r, 4000))]); } catch { /* 標準フォントで続行 */ }
    step(45); await new Promise((r) => setTimeout(r, 30));
    try { this.R = new Renderer(document.getElementById('gl'), this.data.gfx); this.R.onLevel = (n) => { this.data.gfx = n; this.save(); }; } catch (e) { console.error(e); document.getElementById('msg').textContent = 'この端末またはブラウザでは3D表示（WebGL）を使えません。ブラウザを最新版にするか、別の端末で開いてください。'; return; }
    this.R.setQuality(this.data.set.quality); audio.setVolumes(this.vol()); step(75); await new Promise((r) => setTimeout(r, 30));
    this.go('title'); this.tick(performance.now(), true); this.R.render(0.016); step(100);
    const b = document.getElementById('boot'); setTimeout(() => { b.style.opacity = 0; b.style.pointerEvents = 'none'; setTimeout(() => b.remove(), 350); }, 180);
    addEventListener('resize', () => { this.R.resize(); this.play?.view.rig.cut(); }); addEventListener('orientationchange', () => setTimeout(() => this.R.resize(), 250));
    document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.suspend(); this.play?.pause(); saveNow(); } else { audio.resume(); this.last = 0; this.play?.wake(); } });
    addEventListener('pagehide', saveNow); addEventListener('pointerdown', () => { audio.unlock(); if (!this.play) audio.music('menu'); }, { passive: true });
    document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('dblclick', (e) => e.preventDefault());
    document.getElementById('gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.play?.pause(); this.lost = true; }); document.getElementById('gl').addEventListener('webglcontextrestored', () => { this.lost = false; });
    this.sw();
    // 描く回数: 120Hzなどの画面では2回に1回。メニューの背景や一時停止中は、さらに減らして電池と熱を抑える
    let n = 0, pv = 0, hz = 16.7; const loop = (t) => {
      requestAnimationFrame(loop); const d = t - pv; pv = t; if (d > 3 && d < 60) hz += (Math.min(d, hz * 1.5) - hz) * 0.05;
      const base = hz < 9.6 ? 2 : 1, idle = this.play ? this.play.paused : !!this.show; if (++n % (idle ? base * 2 : base)) return; this.tick(t);
    }; requestAnimationFrame(loop);
  }
  sw() { try { if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window && !window.claude && !window.Capacitor) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch { /* 埋め込み表示では使わない */ } }
  vol() { const s = this.data.set; return { sfx: s.sfx, crowd: s.crowd, music: s.music }; }
  tick(t, force) {
    if (!this.last) this.last = t; const dt = Math.min(0.066, Math.max(0, (t - this.last) / 1000)); this.last = t; if ((document.hidden || this.lost) && !force) return;
    if (this.play) { this.play.frame(dt); this.R.render(dt, !this.play.paused); } else if (this.show && !this.flat) { this.show.update(dt); this.R.render(dt, false); }
  }
  // 画面の切り替え
  go(name, arg) { this.endPlay(); this.scr?.remove(); for (const o of this.root.querySelectorAll('.ov')) o.remove(); this.name = name; this.arg = arg; this.flat = false; const el = SCREENS[name](this, arg); this.scr = el; this.flat = el.classList.contains('flat'); this.root.prepend(el); if (audio.ctx) audio.music('menu'); }
  refresh() { const s = this.scr?.querySelector('.scroll')?.scrollTop || 0; this.go(this.name, this.arg); const n = this.scr.querySelector('.scroll'); if (n) n.scrollTop = s; }
  team(id) { if (id === 'me') { const t = myTeam(this.data.club); return { ...t, players: squadOf(t) }; } const t = teamById(id); return { ...t, players: squadOf(t) }; }
  // メニューの背景に選手を立たせる
  stage(team, frame, o = {}) {
    const p = o.player || team.players.reduce((a, b) => (b.num === 10 ? b : a), team.players[6]), venue = o.venue || 'sunset', key = venue + (o.act || 'juggle') + team.id + JSON.stringify(team.home) + this.data.use.ball + (o.player ? `${p.id}-${p.num}-${p.name}` : '');
    if (this.show && this.key === key) { this.show.frame(frame); return; }
    const gk = !!o.player && p.pos === 'GK', v = { kit: gk ? gkKit([team.home, team.away], 0) : team.home, num: p.num, look: p.look, gk };
    if (this.show && this.show.o.venue === venue && this.ball === this.data.use.ball) { this.show.act = o.act || 'juggle'; this.show.setPlayer(v); } else { this.show?.dispose(); this.show = new Showcase(this.R, { venue, kits: [team.home, team.away], names: [team.short, team.short], ball: this.data.use.ball, act: o.act || 'juggle', player: v }); }
    this.ball = this.data.use.ball; this.key = key; this.show.frame(frame);
  }
  endPlay() { if (this.play) { this.play.dead = true; this.play.dispose(); this.play = null; } }
  start(cfg) {
    this.endPlay(); const cover = h('div', { class: 'cover' }, h('b', { class: 'logo' }, h('span', null, 'FLASH '), h('span', null, 'LINE'))); this.root.append(cover); audio.music(null);
    // 覆いを1回描いてから重い準備をする
    requestAnimationFrame(() => setTimeout(() => {
      this.scr?.remove(); this.scr = null; this.show?.dispose(); this.show = null; this.key = '';
      const T = cfg.teams.map((t) => (typeof t === 'string' ? this.team(t) : t));
      this.play = new Play(this, { half: this.data.set.half, level: this.data.set.level, ...cfg, teams: T, onRetry: cfg.onRetry || (cfg.retry ? () => this.start(cfg) : null) }); this.flat = false; this.last = 0; window.__play = this.play; this.R.warm(this.play.view.ch); this.R.calm();
      cover.classList.add('out'); setTimeout(() => cover.remove(), 300);
    }, 30));
  }
  quitMatch(p) {
    const c = p.cfg, out = () => (c.onQuit ? c.onQuit() : this.go('home')); if (!c.forfeit) return out();
    dialog({ title: 'やめますか？', body: 'この試合は0-3の負けになります。', actions: [{ label: 'つづける', cls: 'sub' }, { label: '負けにしてやめる', fn: () => c.forfeit() }] });
  }
  save() { save(); }
}
const app = new App(); window.__app = app; app.boot();
export { dialog, btn, toast };
