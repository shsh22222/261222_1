// クラブの保存枠: 3つが混ざらず、前の版のセーブも引き継ぐ
import test from 'node:test'; import assert from 'node:assert/strict';
import * as C from '../src/modes/career.js'; import { teamById } from '../src/data/teams.js';
const kit = teamById('sak').home, make = (n, seed) => C.createClub({ name: n, short: n.slice(0, 5), kit, away: kit, seed }), fresh = () => C.tidySlots({ club: null, last: { me: 'jpn' } }), play = (c, n = 3) => { for (let i = 0; i < n; i++) C.finishMatch(c, { my: 1, op: 0 }); }, J = JSON.stringify, names = (d) => [0, 1, 2].map((i) => C.clubAt(d, i)?.name || null);
test('3つのクラブを別々に進めても混ざらず、切り替えて戻ると元のまま', () => {
  const d = fresh(); ['あ', 'い', 'う'].forEach((n, i) => { assert.equal(C.freeSlot(d), i); assert.ok(C.openSlot(d, i, make(n, i + 1))); play(d.club, i + 1); }); assert.deepEqual(names(d), ['あ', 'い', 'う']); assert.equal(C.freeSlot(d), -1); assert.equal(C.clubCount(d), 3); assert.ok(!C.openSlot(d, 1, make('え', 9)), '使っている枠には作れない'); assert.ok(!C.openSlot(d, 3, make('え', 9)));
  const was = J(C.clubAt(d, 0)), u = J(d.club); assert.ok(C.useSlot(d, 1)); play(d.club); assert.ok(C.useSlot(d, 0)); assert.equal(J(d.club), was); assert.equal(J(C.clubAt(d, 2)), u); assert.ok(!C.useSlot(d, 0)); assert.equal(d.rest[d.slot], null);
  const e = C.tidySlots(JSON.parse(J(d))); assert.equal(J(e), J(d), '保存して読み直しても同じ');
});
test('コピーは別のクラブになり、片方を進めても、もう片方は変わらない', () => {
  const d = fresh(); C.openSlot(d, 0, make('あ', 1)); play(d.club); assert.equal(C.copySlot(d, 1), -1); assert.equal(C.copySlot(d, 0), 1); assert.equal(d.slot, 0); const was = J(C.clubAt(d, 1)); assert.equal(was, J(d.club)); play(d.club); assert.equal(J(C.clubAt(d, 1)), was); assert.notEqual(J(d.club), was); assert.equal(C.copySlot(d, 1), 2); assert.equal(C.copySlot(d, 0), -1, '空きがない');
});
test('消す: その枠だけが空く。率いているクラブを消すと残りへ移り、最後の1つなら何もない状態に戻る', () => {
  const d = fresh(); ['あ', 'い', 'う'].forEach((n, i) => C.openSlot(d, i, make(n, i + 1))); d.last.me = 'me'; assert.ok(C.dropSlot(d, 0)); assert.deepEqual(names(d), [null, 'い', 'う']); assert.equal(d.club.name, 'う'); assert.ok(C.dropSlot(d, 2)); assert.equal(d.club.name, 'い'); assert.equal(d.slot, 1); assert.equal(d.last.me, 'me'); assert.ok(!C.dropSlot(d, 2)); assert.ok(C.dropSlot(d, 1)); assert.equal(d.club, null); assert.equal(d.last.me, 'jpn'); assert.equal(C.clubCount(d), 0);
  C.openSlot(d, C.freeSlot(d), make('え', 4)); assert.equal(C.clubCount(d), 1); assert.ok(d.club);
});
test('前の版のセーブ: いまのクラブはデータ1に、もう1つのクラブはデータ2に入る。壊れた値でもクラブをなくさない', () => {
  const a = make('あ', 1), b = make('い', 2), c = make('う', 3), d = C.tidySlots({ club: a, alt: b, last: {} }); assert.deepEqual(names(d), ['あ', 'い', null]); assert.equal(d.club, a); assert.ok(!('alt' in d)); assert.deepEqual(names(C.tidySlots({ club: a, alt: null, last: {} })), ['あ', null, null]);
  for (const x of [{ club: a, slot: 9, rest: 'x' }, { club: a, slot: 0, rest: [b, null, c] }, { club: null, slot: 0, rest: [null, b, c] }, { club: null, slot: 1, rest: [a, b, c], alt: null }, { club: a, slot: 2, rest: [b], alt: c }]) { const n = [x.club, x.alt, ...(Array.isArray(x.rest) ? x.rest : [])].filter(Boolean).length, t = C.tidySlots({ last: {}, ...x }); assert.equal(C.clubCount(t), n); assert.ok(t.club); assert.equal(t.rest[t.slot], null); }
  const full = C.tidySlots({ club: a, slot: 0, rest: [null, b, c], alt: make('え', 4), last: {} }); assert.equal(C.clubCount(full), 3); assert.equal(full.alt.name, 'え', '入りきらない分も消さない');
});
