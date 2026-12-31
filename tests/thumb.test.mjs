import test from 'node:test'; import assert from 'node:assert/strict';
import { playThumb } from './thumb.mjs';
test('普通の親指でも、「ふつう」でパスがつながり、点が入り、点も取られる', () => {
  const r = playThumb(1, 'casual', 28); console.log('# 親指', JSON.stringify(r));
  assert.ok(r.rate >= 78, 'パス成功 ' + r.rate); assert.ok(r.gf >= 1.3 && r.gf <= 4, '得点 ' + r.gf); assert.ok(r.against >= 2.7, '相手のシュート ' + r.against); assert.ok(r.win > r.lose, '勝ち負け');
});
