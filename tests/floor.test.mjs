import test from 'node:test';
import assert from 'node:assert/strict';
import { NEAR, SIDE, WALL, covers, floorSpots, isInside, settle } from '../src/lib/floor.js';
import { YARD_BUSY } from '../src/scene/yard.js';

const inYard = ([x, z]) => Math.max(x, z) >= WALL - 0.02 && Math.abs(x - z) / Math.SQRT2 <= SIDE + 0.02 && (x + z) / Math.SQRT2 <= NEAR + 0.02;
test('라니는 어디에 놓아도 앞마당에 서고, 나무와 눈사람을 비킨다', () => {
  for (let x = -9; x <= 9; x += 0.75) for (let z = -9; z <= 9; z += 0.75) {
    const at = settle([x, z], YARD_BUSY); assert.ok(inYard(at), `${x},${z} → ${at}`); assert.equal(isInside(...at), false);
    for (const [a, b, r] of YARD_BUSY) assert.ok(Math.hypot(at[0] - a, at[1] - b) >= r - 0.02);
  }
});
test('다섯 마리가 서로 가리지 않고, 옮겨 둔 라니의 자리를 먼저 지킨다', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  for (const moved of [{}, { e: settle([5, -2.4], YARD_BUSY) }, { a: 'x', b: [6, -1], c: [6, -1] }]) {
    const s = floorSpots(ids, moved, YARD_BUSY), v = ids.map(id => s[id]);
    for (let i = 0; i < 5; i++) { assert.ok(inYard(v[i])); for (let j = 0; j < i; j++) assert.ok(!covers(v[i], v[j]), `${ids[i]} ${ids[j]}`); }
    if (moved.e) assert.deepEqual(s.e, moved.e);
  }
});
