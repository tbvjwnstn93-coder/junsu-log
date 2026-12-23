import test from 'node:test';
import assert from 'node:assert/strict';
import { BACK, FRONT, covers, floorSpots, isOff, settle } from '../src/lib/floor.js';

test('라니는 기구와 회원을 비켜 빈 바닥에 서고 서로 겹치지 않는다', () => {
  const busy = [[0, 0, 1.2, 0.8], [2, 2, 1]];
  assert.deepEqual(settle([3.9, -3], busy), [3.9, -3]);
  for (let x = -5; x <= 5; x += 0.5) for (let z = -5; z <= 5; z += 0.5) {
    const [a, b] = settle([x, z], busy); assert.ok(a >= BACK && a <= FRONT && b >= BACK && b <= FRONT);
    assert.ok(!(Math.abs(a) < 1.2 && Math.abs(b) < 0.8)); assert.ok(Math.hypot(a - 2, b - 2) >= 1);
  }
  const s = Object.values(floorSpots(['a', 'b', 'c'], { a: [1, 3.5], b: [1, 3.5], c: 'x' }, busy));
  for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) assert.ok(!covers(s[i], s[j]));
  assert.equal(isOff(-5, 0), false, '벽 쪽으로는 떨어지지 않는다'); assert.equal(isOff(5, 0), true);
});
