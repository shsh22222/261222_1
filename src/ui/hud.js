// 試合中の表示
import { starById } from '../data/stars.js';
import { finishById } from '../sim/finish.js';
import { h, clear, icon, shirt, btn } from './dom.js';
import { F, SWEET } from '../sim/match.js';
import { mainColor, luma } from '../data/teams.js';
import { clamp, clamp01, hyp } from '../core/math.js';

const LBL = { atk: { pass: 'パス', shoot: 'シュート', through: 'スルー', feint: 'かわす' }, def: { pass: 'プレス', shoot: 'タックル', through: '切替', feint: '' }, throw: { pass: '投げる', shoot: '', through: '', feint: '' }, corner: { pass: '短く', shoot: '蹴る', through: '', feint: '' }, kick: { pass: 'パス', shoot: '大きく', through: '', feint: '' }, gk: { pass: 'パス', shoot: '大きく', through: '', feint: '' } };
export class Hud {
  constructor(play) {
    this.p = play; const { m, app } = play, kits = play.kits, set = app.data.set;
    this.col = kits.map(mainColor); this.fg = this.col.map((c) => (luma(c) > 0.55 ? '#17181c' : '#ffffff'));
    const B = (k) => h('button', { class: 'pb pb-' + k, type: 'button' }, h('span', null, ''));
    this.btn = { pass: B('pass'), shoot: B('shoot'), through: B('through'), feint: B('feint'), zone: h('button', { class: 'zb', type: 'button', 'aria-label': '必殺シュート 一蹴' }, h('i'), h('b', null, '一蹴')) };
    this.btn.shoot.append(h('i')); const w = m.sweetW(); this.btn.shoot.style.setProperty('--sa', SWEET - w); this.btn.shoot.style.setProperty('--sb', SWEET + w); // 芯の範囲を、力の輪の上に示す
    this.layer = h('div', { class: 'touch' }); this.knob = h('i'); this.base = h('div', { class: 'stick' }, this.knob); this.cv = h('canvas', { class: 'pen' });
    this.sc = [0, 1].map(() => h('b', null, '0')); this.clk = h('span', { class: 'clk' }, "0'"); this.radar = h('canvas', { class: 'radar', width: 92, height: 142 });
    const tm = (i) => h('div', { class: 'st', style: { background: this.col[i], color: this.fg[i] } }, h('span', null, m.teams[i].short));
    this.bar = h('div', { class: 'sb' }, tm(0), h('div', { class: 'sc' }, this.sc[0], h('u', null, '−'), this.sc[1]), tm(1), this.clk);
    this.line = h('p', { class: 'live', 'aria-live': 'off' }); this.pop = h('div', { class: 'pop' }); this.big = h('div', { class: 'big' }); this.hin = h('div', { class: 'hint' }); this.tag = h('div', { class: 'tag' }); this.en = h('i'); this.tag2 = h('span'); this.tag.append(this.tag2, h('em', null, this.en));
    this.ptn = h('b'); this.pta = h('i'); this.pt = h('div', { class: 'pto' }, this.pta, this.ptn);
    this.tb = h('div', { class: 'tbar' }, h('i')); this.wip = h('div', { class: 'wipe' }, h('i'), h('i'), h('i')); this.so = h('div', { class: 'sorow' }); this.coachEl = h('div', { class: 'coach' });
    this.pauseB = btn('pz', icon('pause', 26, 4), () => play.pause(), { aria: '一時停止' });
    this.pad = h('div', { class: 'pad' }, this.btn.feint, this.btn.through, this.btn.pass, this.btn.shoot, this.btn.zone);
    this.el = h('div', { class: 'hud' + (set.left ? ' left' : '') + (play.cfg.tutorial ? ' tut' : ''), style: { '--k': set.size, '--c0': this.col[0], '--c0f': this.fg[0], '--c1': this.col[1], '--c1f': this.fg[1] } }, this.layer, this.cv, this.pt, this.tag, this.base, this.radar, this.bar, this.line, this.pad, this.pop, this.hin, this.tb, this.so, this.coachEl, this.pauseB, this.big, this.wip);
    app.root.append(this.el); this.mode = ''; this.c = {}; this.stick(null); if (matchMedia('(hover:hover) and (pointer:fine)').matches) { for (const [k, t] of [['pass', 'J'], ['shoot', 'K'], ['through', 'L'], ['feint', 'I'], ['zone', '␣']]) this.btn[k].append(h('kbd', null, t === '␣' ? 'Space' : t)); }
  }
  dispose() { this.el.remove(); }
  set(k, v, f) { if (this.c[k] !== v) { this.c[k] = v; f(v); } }
  stick(x, y, dx, dy) { const b = this.base; if (x == null) { b.classList.remove('on'); b.style.transform = ''; this.knob.style.transform = ''; return; } b.classList.add('on'); b.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; this.knob.style.transform = `translate(${dx}px,${dy}px)`; }
  ink(pts, bad) { const c = this.cv, d = Math.min(2, devicePixelRatio || 1); if (c.width !== innerWidth * d) { c.width = innerWidth * d; c.height = innerHeight * d; } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); if (!pts || pts.length < 2) return; g.lineCap = g.lineJoin = 'round'; for (const [w, s] of bad ? [[20, 'rgba(255,59,31,.28)'], [9, 'rgba(255,72,44,.98)']] : [[20, 'rgba(255,255,255,.22)'], [9, 'rgba(255,255,255,.95)']]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); } }
  hint(t, sec = 2.4) { this.hin.textContent = t || ''; this.hin.classList.toggle('on', !!t); clearTimeout(this.ht); if (t && sec) this.ht = setTimeout(() => this.hin.classList.remove('on'), sec * 1000); }
  popup(t, cls = '') { this.pop.className = 'pop'; void this.pop.offsetWidth; this.pop.textContent = t; this.pop.className = 'pop on ' + cls; }
  say(t) { this.line.textContent = t; this.line.classList.remove('on'); void this.line.offsetWidth; this.line.classList.add('on'); }
  wipe(t = 0) { clearTimeout(this.wt); this.wt = setTimeout(() => { this.wip.classList.remove('on'); void this.wip.offsetWidth; this.wip.classList.add('on'); }, Math.max(0, t) * 1000); }
  goal(g, m) {
    const mine = g.team === m.user || m.user < 0, how = g.own ? 'オウンゴール' : g.way ? '一筆書きゴール' : { zone: '一蹴シュート', head: 'ヘディング', fk: '直接フリーキック', pk: 'PK' }[g.kind] || (g.D > 20 ? `${Math.round(g.D)}m弾` : ''), near = !mine && g.late != null && g.late < 1 ? `あと${Math.max(0.1, g.late).toFixed(1)}mで届いた` : ''; clear(this.big); this.big.className = 'big on goal ' + (mine ? 'mine' : 'their'); this.big.style.setProperty('--c', this.col[g.team]); this.big.style.setProperty('--cf', this.fg[g.team]);
    this.big.append(h('div', { class: 'gw' }, h('strong', null, mine ? 'ゴール' : '失点')), h('div', { class: 'gn' }, h('span', { class: 'gnum' }, g.p.num), h('span', null, h('b', null, g.p.name), h('small', null, [`${g.min}分`, how, near || (g.assist ? `${g.pair ? '絆の' : ''}アシスト ${g.assist.name}` : '')].filter(Boolean).join('　')))));
    if (mine && g.how?.length && !this.p.cfg.tutorial) { const F = g.how.map(finishById), d = this.p.app.data.fin, seen = (this.p.seen ||= new Set()); this.p.fresh = F.filter((f) => !d[f.id] && !seen.has(f.id)); F.forEach((f) => seen.add(f.id)); this.big.append(h('div', { class: 'kmr r' + F[0].r }, h('small', null, '決まり手'), h('strong', null, F[0].name), F.length > 1 ? h('span', null, F.slice(1, 4).map((f) => f.name).join('・')) : '', this.p.fresh.length ? h('em', null, `新しい決まり手${this.p.fresh.length > 1 ? ` ${this.p.fresh.length}つ` : ''}`) : '')); }
  }
  cutin(p, mine, label = '一蹴') { clear(this.big); this.big.className = 'big on cut ' + (mine ? 'mine' : 'their'); this.big.style.setProperty('--c', this.col[p.team]); this.big.style.setProperty('--cf', this.fg[p.team]); this.big.append(h('div', { class: 'cb' }, h('strong', null, label), p.d?.star ? h('em', null, starById(p.d.star).nick) : '', h('span', null, `${p.num}　${p.name}`))); }
  clearBig() { this.big.className = 'big'; clear(this.big); }
  coach(t, sub, prog) { clear(this.coachEl); this.coachEl.classList.toggle('on', !!t); if (t) this.coachEl.append(h('b', null, t), h('p', null, sub || ''), prog != null ? h('em', null, h('i', { style: { width: prog * 100 + '%' } })) : ''); }
  pens(p, turn) { this.so.classList.toggle('on', !!p); if (!p) return; clear(this.so); for (const t of [0, 1]) this.so.append(h('div', { class: turn === t ? 'now' : '' }, h('span', { style: { background: this.col[t], color: this.fg[t] } }, this.p.m.teams[t].short), Array.from({ length: Math.max(5, p[t].length, p[1 - t].length) }, (_, i) => h('i', { class: p[t][i] == null ? '' : p[t][i] ? 'ok' : 'ng' })))); }

  update(dt) {
    const m = this.p.m, v = this.p.view, S = m.special, play = v.mode === 'play', b = this.btn;
    this.set('s0', m.score[0], (x) => (this.sc[0].textContent = x)); this.set('s1', m.score[1], (x) => (this.sc[1].textContent = x));
    const J = this.p.cfg.countdown; this.set('clk', J ? `残り ${Math.max(0, Math.ceil(m.halfSec - m.clock))}` : m.o.noClock ? '' : `${m.half === 1 ? '前半' : '後半'} ${m.minute}分`, (x) => (this.clk.textContent = x));
    const sm = m.phase === 'set' && m.set && m.isUser(m.set.taker) ? (m.set.type === 'throw' ? 'throw' : m.set.type === 'corner' ? 'corner' : 'kick') : m.owner?.gk && m.isUser(m.owner) ? 'gk' : m.attacking ? 'atk' : 'def';
    const show = play && !this.p.demo && ['play', 'set', 'kickoff', 'out'].includes(m.phase);
    this.set('mode', sm, (x) => { for (const k of ['pass', 'shoot', 'through', 'feint']) { const t = LBL[x][k]; b[k].firstChild.textContent = t; b[k].classList.toggle('none', !t); b[k].setAttribute('aria-label', t); } this.pad.dataset.m = x; });
    this.set('show', show, (x) => this.el.classList.toggle('noctl', !x)); this.set('sp', S ? S.mode : '', (x) => (this.el.dataset.sp = x));
    const o = m.owner, inr = !!o && o === m.ctrl && !o.gk && m.phase === 'play' && hyp(o.x * 1.25, F.HL - o.z * m.dir(o.team)) < 17; this.set('inr', inr, (x) => b.shoot.classList.toggle('near', x)); // ねらえる距離に入ったらシュートを光らせる
    const ch = m.charge(); this.set('ch', Math.round(ch * 50), () => { b.shoot.style.setProperty('--p', ch); b.shoot.classList.toggle('over', ch > 0.88); b.shoot.classList.toggle('chg', ch > 0); b.shoot.classList.toggle('core', Math.abs(ch - SWEET) < m.sweetW()); });
    if (m.user >= 0) { const g = m.gauge[m.user]; this.set('g', Math.round(g * 40), () => b.zone.style.setProperty('--g', g)); this.set('zr', g >= 1 ? (m.canZone() ? 2 : 1) : 0, (x) => { b.zone.classList.toggle('full', x > 0); b.zone.classList.toggle('go', x === 2); }); }
    // 名札とスタミナ
    const c = m.ctrl, on = show && c && !c.out; if (on) { const q = v.headOf(c); this.tag.style.transform = `translate(${q.x}px,${q.y}px) translate(-50%,-135%)`; this.set('tag', c.id, () => (this.tag2.textContent = c.name)); this.set('en', Math.round(c.en * 30), () => { this.en.style.width = c.en * 100 + '%'; this.en.style.background = c.en < 0.25 ? '#ff5a3c' : '#ffffff'; }); } this.set('tagon', on, (x) => this.tag.classList.toggle('on', x));
    // パスの相手が画面の外にいるときは、端に背番号と向きを出す
    const t = show && v.pick && !v.pick.out ? v.pick : null; let off = false;
    if (t) { const q = v.headOf(t), W = innerWidth, H = innerHeight; if (!q.ok) { q.x = W - q.x; q.y = H + 60; } const wide = W > H, low = wide && q.y > H * 0.45, x = clamp(q.x, low ? 170 : 30, W - (low ? 260 : 30)), y = clamp(q.y, wide ? 60 : 96, wide ? H - 36 : H * 0.66); off = q.x < -6 || q.x > W + 6 || q.y < 40 || q.y > H; if (off) { this.pt.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; this.pta.style.transform = `rotate(${Math.atan2(q.y - y, q.x - x) || 0}rad)`; this.set('ptn', t.num, (n) => (this.ptn.textContent = n)); } }
    this.set('pto', off, (x) => this.pt.classList.toggle('on', x));
    // 線を描く残り時間
    const tl = S && S.mode === 'draw' && S.stage === 'aim' && S.limit < 99 ? 1 - S.rt / S.limit : 0; this.tb.classList.toggle('on', tl > 0); if (tl > 0) this.tb.firstChild.style.transform = `scaleX(${clamp01(tl)})`;
    if ((this.rt = (this.rt || 0) + dt) > 0.08 && show) { this.rt = 0; this.drawRadar(m); }
  }
  drawRadar(m) { const g = this.radar.getContext('2d'), W = 92, H = 142, X = (x) => (x / F.HW) * 40 + 46, Y = (z) => (z / F.HL) * 65 + 71; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(12,20,14,.5)'; g.beginPath(); g.roundRect ? g.roundRect(0, 0, W, H, 10) : g.rect(0, 0, W, H); g.fill(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2; g.strokeRect(6, 6, 80, 130); g.beginPath(); g.moveTo(6, 71); g.lineTo(86, 71); g.stroke(); for (const p of m.players) { if (p.out) continue; g.fillStyle = this.col[p.team]; g.strokeStyle = '#fff'; g.lineWidth = p === m.ctrl ? 4 : 1.5; g.beginPath(); g.arc(X(p.x), Y(p.z), 5, 0, 7); g.stroke(); g.fill(); } g.fillStyle = '#fff'; g.strokeStyle = '#17181c'; g.lineWidth = 2; g.beginPath(); g.arc(X(m.ball.x), Y(m.ball.z), 4, 0, 7); g.fill(); g.stroke(); }
}
