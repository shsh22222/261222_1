// 1試合の進行役。エンジン・3D・音・操作をつなぐ
import { matchSt } from '../data/stat.js';
import { Match, F } from '../sim/match.js';
import { MatchView } from '../render/view.js';
import { apt, aptUp, playFx } from '../data/roles.js';
import { condUp } from '../data/traits.js';
import { SHORT, fitMark, signed } from './posui.js';
import { pickKits, mainColor, luma, FORMATIONS, STYLES } from '../data/teams.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { audio } from '../audio/audio.js';
import { h, btn, shirt, icon, clear, buzz, star, coin } from './dom.js';
import { DAN, wazaAim } from '../modes/waza.js';
import { clamp, clamp01 } from '../core/math.js';
import { SKILL } from '../sim/skill.js';

const SET_TXT = { corner: 'コーナーキック', goalkick: 'ゴールキック', throw: 'スローイン', free: '反則　続けてパス', fk: 'フリーキック' };
// 開始前に出す、技のコツ。使いこなした技は出さず、全部できたら何も出さない
const KNACK = [
  ['芯', 'シュートは、力の輪が白い帯に入った所で離す', (d) => (d.fin.core || 0) > 2], ['ぴたり', '味方のパスが届く寸前に、次のパスかシュートを押す', (d) => (d.rec.just || 0) > 7],
  ['見切り', '相手が足を出した瞬間に「かわす」', (d) => (d.rec.dodge || 0) > 2], ['技を変える', '「かわす」は、倒す向きで5つの技に変わる。同じ技は読まれる', (d) => d.fin.color || (d.fin.koma && d.fin.crotch)], ['花びら', 'シュートを押したまま上へはじくと、キーパーを越す', (d) => d.fin.petal], ['柳', 'シュートを押したまま横へはじくと、大きく曲がる', (d) => d.fin.willow], ['つばめ返し', '浮いた球を、ゴールに背を向けて待ち、シュートを押す', (d) => d.fin.swallow],
];
const aim = (d, cfg) => { const w = cfg.match?.noClock || cfg.judge ? null : wazaAim(d, cfg.level); return w ? h('p', { class: 'vsk' }, h('b', null, w.name), `${w.t}と${DAN[cfg.level + 1]}`) : ''; };
const knack = (d) => { if (!d.tut) return ''; const l = KNACK.filter((x) => !x[2]({ ...d, fin: d.fin || {} })), x = l[d.rec.match % l.length]; return x ? h('p', { class: 'vsk' }, h('b', null, x[0]), x[1]) : ''; };

export class Play {
  // cfg: {teams, level, half, venue, mode, knockout, judge, tutorial, countdown, match:{...}, onDone, onQuit, onRetry}
  constructor(app, cfg) {
    this.app = app; this.cfg = cfg; this.demo = false; const d = app.data;
    this.kits = pickKits(cfg.teams[0], cfg.teams[1]);
    this.m = new Match({ teams: cfg.teams, user: 0, level: cfg.level, halfSec: cfg.half, weather: cfg.venue === 'rain' || cfg.venue === 'snow' ? cfg.venue : null, autoSave: d.set.save === 'auto' && !cfg.tutorial, ...cfg.match });
    this.view = new MatchView(app.R, this.m, { venue: cfg.venue, kits: this.kits, ball: d.use.ball, trail: d.use.trail, accent: '#ef4123' });
    this.hud = new Hud(this); this.input = new Input(this);
    this.paused = false; this.busy = true; this.state = 'intro'; this.t = 0; this.chain = 0; this.extra = {};
    audio.music(null); audio.startCrowd(); this.wake();
    if (cfg.skipIntro) this.begin(); else this.vs();
  }
  dispose() { this.input.dispose(); this.hud.dispose(); this.view.dispose(); audio.stopCrowd(); this.panel?.remove(); try { this.lock?.release(); } catch { /* 無視 */ } }
  async wake() { try { this.lock = await navigator.wakeLock?.request('screen'); } catch { /* 非対応 */ } }

  vs() {
    const T = this.cfg.teams, side = (i) => { const k = this.kits[i], c = mainColor(k); return h('div', { class: 'vs' + i, style: { background: c, color: luma(c) > 0.55 ? '#17181c' : '#ffffff' } }, h('div', null, shirt(k, 118, T[i].players[6].num), h('h2', null, T[i].name), h('p', null, `${STYLES[T[i].style]?.name || ''}　戦力 ${T[i].str}`))); };
    this.vsEl = h('div', { class: 'vs' }, side(1), side(0), h('div', { class: 'vsm' }, h('small', null, this.cfg.label || ''), h('b', null, '対')), knack(this.app.data) || aim(this.app.data, this.cfg), h('p', { class: 'vst' }, 'タップで開始')); this.hud.el.append(this.vsEl);
  }
  begin() { if (this.state !== 'intro') return; this.state = 'play'; this.busy = false; const e = this.vsEl; if (e) { e.classList.add('out'); setTimeout(() => e.remove(), 500); this.hud.wipe(0); } this.view.mode = 'play'; this.view.rig.cut(); this.m.start(); this.cfg.judge && this.say(this.cfg.judge.c.desc); this.cfg.tutorial?.init(this); }
  say(t) { this.hud.say(t); }

  // 画面タップで進む場面。処理したら true
  tap() {
    if (this.paused) return true;
    if (this.state === 'intro') { if (this.t > 0.5) { audio.play('ok'); this.begin(); } return true; }
    if (this.state === 'goal' && this.t > 1.2) { this.endGoal(); return true; }
    if (this.state === 'replay' && this.t > 0.5) { this.endGoal(); return true; }
    if (this.state === 'over') { return true; }
    if (this.cfg.tutorial?.tap?.()) return true;
    return this.busy;
  }
  frame(dt) {
    const m = this.m; this.t += dt;
    if (this.jump) { this.skim(); return; }
    if (this.paused) { this.view.update(0); return; }
    if (this.state === 'intro') { this.view.update(dt); if (this.t > 4.4) this.begin(); audio.crowd(0.4, dt); return; }
    this.input.update();
    if (this.state !== 'replay') m.advance(dt);
    this.drain();
    this.view.update(dt);
    if (this.state === 'goal') { const his = m.goalInfo && m.goalInfo.team !== m.user; if (this.t > (his ? 3 : 4.4)) this.app.data.set.replay && !his && this.view.clip && !this.cfg.noReplay ? this.replay() : this.endGoal(); } else if (this.state === 'replay' && this.view.mode === 'done') this.endGoal();
    this.cfg.judge && this.state === 'play' && this.judge(dt); this.cfg.tutorial && this.state !== 'over' && this.cfg.tutorial.tick(dt);
    this.hud.update(dt); audio.crowd(this.state === 'goal' ? 0.9 : m.special ? 0.35 : this.view.st.excite, dt);
    if (m.special && m.special.stage === 'aim' && (this.hb = (this.hb || 0) - dt) < 0) { this.hb = 0.8; audio.play('beat'); }
  }
  replay() { this.state = 'replay'; this.t = 0; this.view.startReplay(); this.hud.clearBig(); this.hud.el.classList.add('rp'); this.hud.wipe(0); }
  endGoal() {
    if (this.state !== 'goal' && this.state !== 'replay') return; this.hud.clearBig(); this.hud.el.classList.remove('rp'); this.state = 'play'; this.hud.wipe(0);
    if (this.cfg.judge && this.cfg.judge.done !== null) { this.state = 'play'; this.view.mode = 'play'; return; }
    if (this.cfg.tutorial?.afterGoal?.()) return;
    this.m.afterGoal(); if (this.cfg.judge?.c.setup && !this.cfg.judge.c.so && this.cfg.judge.done === null) this.cfg.judge.c.setup(this.m);
  }
  judge(dt) { const j = this.cfg.judge; j.tick(dt, this.m); if (j.note) { this.hud.popup(j.note, 'bad'); j.note = null; } if (j.done !== null && !this.jt) this.jt = 0.001; if (this.jt) { this.jt += dt; if (this.jt > 1.1) { this.finish(); } } }

  drain() {
    const m = this.m, u = m.user, H = this.hud;
    for (const e of m.events.splice(0)) {
      this.view.handle(e); this.cfg.judge?.event(e, m); this.cfg.tutorial?.event(e, m); const mine = e.p && e.p.team === u;
      switch (e.type) {
        case 'kick': this.wasSave = false; audio.play('kick', Math.min(1, e.v / 24)); break;
        case 'shot': audio.play('shot', e.power); if (mine) { const t = { over: 'オーバーヘッド！', divehead: '飛びこんだ！', volley: 'ボレー！' }[e.air] || (e.sweet ? '芯！' : e.fl === 'chip' ? 'ふわり！' : e.fl === 'curve' ? '曲げた！' : ''); if (e.sweet) { audio.play('sweet'); buzz(45); } if (t) H.popup(t, 'hot'); } if (e.D < 24) audio.play('ooh'); if (mine && e.weak && !e.sweet && !e.air && !e.fl) H.popup('逆足', 'bad'); if (!mine) this.say(`${e.p.name}、撃ってきた！`); break;
        case 'header': audio.play('head'); break;
        case 'just': if (mine) { audio.play('just', e.n); H.popup(e.n > 1 ? `ぴたり ×${e.n}` : 'ぴたり！', 'hot'); buzz(18); this.extra.just = (this.extra.just || 0) + 1; } break;
        case 'dodge': if (mine) { audio.play('dodge'); H.popup('見切り！', 'hot'); buzz(50); this.extra.dodge = (this.extra.dodge || 0) + 1; } break;
        case 'bounce': audio.play('bounce', e.v * 0.02); break;
        case 'trap': audio.play('trap'); break;
        case 'slide': audio.play('slide'); break;
        case 'tackle': case 'steal': audio.play('tackle'); if (mine) { H.popup('奪った！'); buzz(25); this.chain = 0; } else this.chain = 0; break;
        case 'intercept': if (mine) this.say(`${e.p.name}が読んでいた`); this.chain = 0; break;
        case 'passok': if (mine) { this.chain++; audio.play('link', this.chain); if (this.chain === 5 || this.chain === 10 || this.chain === 15) H.popup(`${this.chain}本つながった！`); } break;
        case 'feint': audio.play('feint'); break;
        case 'beat': if (mine) H.popup(e.sk ? `${SKILL[e.sk].name}！` : 'かわした！', e.sk === 'nut' ? 'hot' : ''); break;
        case 'heel': if (mine) H.popup('かかと！'); break;
        case 'post': audio.play('post'); audio.play('ooh'); H.popup('枠に当たった！', 'bad'); buzz(30); break;
        case 'back': if (mine) this.say('戻した球は、キーパーも手で取れない。早めに出そう'); break;
        case 'shift': if ((this.shifts = (this.shifts || 0) + 1) < 4) H.say('つないで相手がずれた。前が空く'); break;
        case 'study': H.say({ right: '相手は右を固めた。左が空く', left: '相手は左を固めた。右が空く', mid: '相手は真ん中を固めた。外が空く', far: '相手はシュートに出てくる。裏が空く', back: '相手は下がって待つ。手前から打てる' }[e.k]); break;
        case 'mood': H.popup(e.k === 'chase' ? '相手が総攻撃に出た！' : '相手が守りを固めた', e.k === 'chase' ? 'bad' : ''); break;
        case 'net': audio.play('net'); break;
        case 'save': audio.play('save'); audio.play(mine ? 'ooh' : 'sigh'); H.popup(mine ? 'ナイスセーブ！' : m.why?.save || '止められた', mine ? '' : 'bad'); this.say(`${m.teams[e.p.team].short}の${e.p.name}、${e.k === 'catch' ? 'がっちりつかむ' : 'はじき出す'}`); buzz(35); if (mine && (m.special?.mode === 'save' || this.wasSave)) this.extra.save = (this.extra.save || 0) + 1; break;
        case 'block': audio.play('tackle'); if (mine) { H.popup('体で止めた！'); buzz(25); } else if (m.user >= 0) { audio.play('sigh'); H.popup(`${e.p.num}番に当たった`, 'bad'); buzz(30); } break;
        case 'read': if (mine) H.popup('読まれた！', 'bad'); break;
        case 'miss': audio.play('sigh'); if (e.near) H.popup(mine && m.why?.miss ? `惜しい！ ${m.why.miss}` : '惜しい！', mine ? 'bad' : ''); break;
        case 'gauge': if (e.team === u) { audio.play('gauge'); H.hint('一蹴がたまった！ 相手ゴールへ近づけ', 2.6); buzz(20); } break;
        case 'whistle': audio.play('whistle', e.k); break;
        case 'out': this.chain = 0; break;
        case 'wipe': H.wipe(e.at - 0.28); break;
        case 'retry': H.wipe(0); break;
        case 'set': if (SET_TXT[e.k]) { this.say(SET_TXT[e.k]); if (e.team === u && e.k === 'corner') H.hint('スティックで落とす場所を決めて「蹴る」', 3.5); } break;
        case 'foul': H.popup(e.card === 'red' ? '一発退場' : e.card === 'yellow' ? 'イエローカード' : '反則', 'card ' + (e.card || '')); if (e.pk) this.say('ペナルティーキック！'); buzz(30); break;
        case 'off': this.say(`${e.p.name}が退場`); break;
        case 'relay': audio.play('kick', 0.9); buzz(30); this.say(`${e.p.name}から${e.to.name}へ`); break;
        case 'zone': if (e.again) { H.wipe(0); break; } audio.play('zone'); H.cutin(e.p, mine, mine ? '一蹴' : '強襲'); setTimeout(() => H.clearBig(), 900); buzz(60); break;
        case 'incoming': this.wasSave = true; if (!e.again) { H.hint('止めろ！', 1.6); audio.play('beat'); buzz(45); } break;
        case 'aim': this.wasSave = e.mode === 'save'; H.hint(m.special?.relay && m.special.mates.length ? 'ボールから味方を通してゴールへ' : e.mode === 'draw' ? 'ボールからゴールへ線を引け' : e.mode === 'save' ? '指でグローブを動かして止めろ' : '', m.special?.relay ? 0 : 8); if (m.special?.kind === 'so') H.pens(m.pens, m.special.team); break;
        case 'fire': H.hint(e.k && m.special?.mode === 'save' ? '来るぞ！' : ''); break;
        case 'launch': audio.play('launch'); buzz(50); break;
        case 'special': if (e.k === 'fk') this.say('直接ねらえる位置'); if (e.k === 'so') H.pens(m.pens, e.team); break;
        case 'pen': H.pens(m.pens, 1 - e.team); H.popup(e.scored ? '決まった！' : '外れた！', e.scored === (e.team === u) ? '' : 'bad'); audio.play(e.scored ? 'net' : 'sigh'); if (e.scored) audio.play('roar'); this.extra.pk = (this.extra.pk || 0) + (e.team === u && e.scored ? 1 : 0); break;
        case 'shootout': H.popup('PK戦'); break;
        case 'soend': H.pens(null); this.pens = m.pens.map((x) => x.reduce((a, b) => a + b, 0)); if (this.cfg.judge) { const j = this.cfg.judge; j.so = this.pens; j.soMiss = m.pens[u].filter((x) => !x).length; j.finish(e.w === u, m); } this.finish(); break;
        case 'goal': this.state = 'goal'; this.t = 0; H.goal(e, m); audio.play('roar'); audio.play('net'); this.chain = 0; if (this.fresh?.length && e.team === u) setTimeout(() => audio.play('found'), 700); if (e.team === u || u < 0) { this.say(e.way ? `${e.way.join('、')}と渡って決めた！` : `${e.p.name}、決めた！`); buzz(90); } else this.say('立て直そう'); break;
        case 'halftime': setTimeout(() => this.halftime(), 1300); break;
        case 'fulltime': this.cfg.judge ? (this.cfg.judge.timeUp(m), this.finish()) : setTimeout(() => this.fulltime(), 1300); break;
      }
    }
  }

  // ---- 残りをスキップ ----
  get canSkip() { const c = this.cfg; return !c.judge && !c.tutorial && !this.m.o.noClock; }
  skip() {
    if (this.jump || this.dead || this.state === 'over') return; const m = this.m; this.jump = true; this.share = m.minute / 90; this.close(); this.input.releaseAll(); this.hud.clearBig(); this.hud.hint(''); this.hud.pens(null); this.hud.el.classList.remove('rp'); this.state = 'play'; this.view.mode = 'play'; m.events.length = 0; m.goAuto();
    if (m.phase === 'goal') m.afterGoal(); else if (m.phase === 'break') this.turn();
    this.skTime = h('p', { class: 'mu' }); this.skBox = h('div'); this.open(h('div', { class: 'dlg' }, h('h2', null, '残りを進めています'), this.skBox, this.skTime)); this.skimmed();
  }
  skimmed() { const m = this.m; clear(this.skBox).append(this.scoreline()); this.skTime.textContent = m.phase === 'so' || m.special?.kind === 'so' ? 'PK戦' : `${m.half === 1 ? '前半' : '後半'} ${m.minute}分`; }
  // 前半の終わり、同点の勝ち抜き戦、試合の終わりを進める。終わったら true
  turn() { const m = this.m; if (m.half === 1) m.nextHalf(); else if (this.cfg.knockout && m.score[0] === m.score[1] && !m.pens[0]?.length) m.startShootout(); else return true; return false; }
  // 画面を止めない分だけ、描かずに進める
  skim() {
    const m = this.m, end = performance.now() + 22; let over = false;
    while (!over && performance.now() < end) for (let i = 0; i < 30 && !over; i++) { m.advance(1 / 60); for (const e of m.events.splice(0)) if (e.type === 'soend') { this.pens = m.pens.map((x) => x.reduce((a, b) => a + b, 0)); over = true; } if (m.phase === 'goal') m.afterGoal(); else if (m.phase === 'break') over ||= this.turn(); }
    if (!over) { this.skimmed(); return; } this.jump = false; this.paused = false; this.close(); this.finish();
  }

  // ---- パネル ----
  open(el) { this.panel?.remove(); this.busy = true; this.panel = h('div', { class: 'ov pn' }, el); this.app.root.append(this.panel); }
  close() { this.panel?.remove(); this.panel = null; this.busy = false; }
  pause() {
    if (this.paused || this.busy || this.state === 'over') return; this.paused = true; this.input.releaseAll(); audio.play('tap'); audio.crowd(0.05, 1);
    const back = () => { this.close(); this.paused = false; };
    this.open(h('div', { class: 'dlg' }, h('h2', null, '一時停止'), this.cfg.judge ? h('p', { class: 'mu' }, this.cfg.judge.c.desc) : this.scoreline(), this.cfg.tutorial || this.cfg.judge ? '' : this.tactics(), h('div', { class: 'dact' }, btn('btn', 'つづける', back, { snd: 'ok' }), this.canSkip ? btn('btn sub', '残りをスキップ', () => this.skip()) : '', this.cfg.onRetry ? btn('btn sub', 'はじめから', () => this.cfg.onRetry()) : '', btn('btn ghost', this.cfg.onQuit ? this.cfg.quitLabel || 'やめて戻る' : '戻る', () => this.app.quitMatch(this)))));
    this.busy = true;
  }
  scoreline() { const m = this.m, nm = (t) => { const s = m.teams[t].short; return h('b', { style: { fontSize: s.length > 5 ? '12px' : s.length > 3 ? '14px' : '16px', whiteSpace: 'nowrap', letterSpacing: s.length > 3 ? '-.04em' : 0 } }, s); }; return h('div', { class: 'scl' }, shirt(this.kits[0], 42), nm(0), h('strong', null, `${m.score[0]} − ${m.score[1]}`), nm(1), shirt(this.kits[1], 42)); }
  tactics() {
    const m = this.m, seg = (opts, cur, fn) => { const w = h('div', { class: 'seg' }); opts.forEach(([v, l]) => w.append(btn(v === cur ? 'on' : '', l, (e) => { for (const c of w.children) c.classList.remove('on'); e.currentTarget.classList.add('on'); fn(v); }))); return w; };
    const box = h('div', { class: 'tacmap' }), map = (on) => { clear(box).append(this.formMap()); box.classList.toggle('on', !!on); if (on) box.scrollIntoView({ block: 'nearest' }); }; map();
    return h('div', { class: 'tac' }, h('label', null, '攻め方'), seg([[-1, '守備的'], [0, 'ふつう'], [1, '攻撃的']], m.mental[0], (v) => (m.mental[0] = v)), h('label', null, '陣形'), seg(Object.keys(FORMATIONS).map((f) => [f, f]), m.tm[0].form0, (f) => { this.reform(f); map(true); }), box);
  }
  // 陣形を変える。クラブの試合では、位置の慣れも新しい位置で付けなおす
  reform(f) {
    const m = this.m; m.tm[0].form = FORMATIONS[f]; m.tm[0].form0 = f;
    for (const p of m.players) if (p.team === 0 && !p.gk) { [p.role, , , p.sr] = FORMATIONS[f][p.idx - 1]; p.y0 = playFx(p.d, p.sr); if (m.teams[0].apt) { p.st = matchSt(p.d, condUp(p.d) + aptUp(p.d, p.sr) + (m.teams[0].plus || 0)); } }
  }
  // だれがどこに入るかの図。クラブの試合では、慣れも色で出す
  formMap() {
    const m = this.m, L = m.players.filter((p) => p.team === 0 && !p.gk), fit = !!m.teams[0].apt;
    return h('div', { class: 'tacrows' }, ['FW', 'MF', 'DF'].map((r) => h('div', null, L.filter((p) => p.role === r).sort((a, b) => m.tm[0].form[a.idx - 1][1] - m.tm[0].form[b.idx - 1][1]).map((p) => { const a = apt(p.d, p.sr); return h('span', { class: 'taccard' + (fit ? ' fit' + a : '') + (p.out ? ' out' : '') }, h('i', null, SHORT[p.sr], fit ? fitMark(a, 12) : ''), h('b', null, p.name.split('・').at(-1), fit && a < 3 ? h('em', null, signed(aptUp(p.d, p.sr))) : '')); }))));
  }
  statRows() {
    const [a, b] = this.m.stats, ps = a.poss + b.poss || 1, pc = (x) => Math.round((x.passOk / Math.max(1, x.pass)) * 100), R = [['支配率', Math.round((a.poss / ps) * 100), 100 - Math.round((a.poss / ps) * 100), '%'], ['シュート', a.shots, b.shots], ['枠内', a.on, b.on], ['パス成功', pc(a), pc(b), '%'], ['奪取', a.tackle, b.tackle], ['セーブ', a.save, b.save]];
    return h('div', { class: 'stats', style: { '--c0': this.hud.col[0], '--c1': this.hud.col[1] } }, R.map(([n, x, y, s = '']) => h('div', null, h('b', null, x + s), h('span', null, n), h('b', null, y + s), h('i', null, h('u', { style: { width: (100 * x) / Math.max(1, x + y) + '%' } })))));
  }
  halftime() { if (this.dead || this.jump || this.m.phase !== 'break') return; this.open(h('div', { class: 'dlg' }, h('h2', null, 'ハーフタイム'), this.scoreline(), this.statRows(), this.tactics(), h('div', { class: 'dact' }, btn('btn', '後半へ', () => { this.close(); this.hud.wipe(0); this.m.nextHalf(); this.view.mode = 'play'; }, { snd: 'ok' }), this.canSkip ? btn('btn sub', '後半をスキップ', () => this.skip()) : ''))); }
  fulltime() { if (this.dead || this.jump) return; const m = this.m; if (this.cfg.knockout && m.score[0] === m.score[1]) { this.hud.wipe(0); setTimeout(() => { if (this.dead) return; m.startShootout(); }, 280); return; } this.finish(); }
  finish() {
    if (this.state === 'over') return; this.state = 'over'; this.busy = true; const m = this.m, rs = m.ratings(), diff = m.score[0] - m.score[1] || (this.pens ? this.pens[0] - this.pens[1] : 0), j = this.cfg.judge, win = j ? j.done : diff > 0;
    this.hud.clearBig(); this.hud.el.classList.add('noctl', 'ended'); this.hud.stick(null); this.hud.coach(null);
    m.special = null; m.ts = 1; m.phase = 'end'; m.owner = null; for (const p of m.players) { p.dx = p.dz = 0; p.face = null; }
    const hero = (win ? rs.find((p) => p.team === 0 && !p.out) : rs.find((p) => p.team === 0 && !p.out)) || m.players[1]; this.view.hero = hero; this.view.mode = 'end'; this.view.t = 0; this.view.cheer = win ? 0 : null; hero.x = 0; hero.z = -4; hero.vx = hero.vz = 0; m.setState(hero, win ? 'cele' : 'sad'); hero.v1 = win ? (hero.num % 2 ? 1 : 2) : 0; hero.h = hero.face = 0.35;
    for (const p of m.players) if (p !== hero && Math.hypot(p.x - hero.x, p.z - hero.z) < 5) p.x += p.x >= 0 ? 7 : -7; m.cut(); this.view.rig.cut();
    audio.play(win ? 'win' : 'lose'); if (win) audio.play('roar');
    const res = { score: m.score.slice(), pens: this.pens, win, diff, goals: m.goals, log: m.log, stats: m.stats, ratings: m.players.filter((p) => p.team === 0).sort((a, b) => a.idx - b.idx).map((p) => p.s.r), mvp: rs[0], judge: j, extra: this.extra, share: this.share ?? 1, my: m.players.filter((p) => p.team === 0) };
    setTimeout(() => { if (!this.dead) this.cfg.onDone(res, this); }, 1500);
  }
}
