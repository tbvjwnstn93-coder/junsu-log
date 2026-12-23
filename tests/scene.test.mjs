import test from 'node:test';
import assert from 'node:assert/strict';
import { MEMBERS, SPOTS, STAGES, sceneOf } from '../src/lib/gym.js';
import { T as Three } from '../src/scene/kit.js';
import { placeGuest, updateSsuk } from '../src/scene/gym-scene.js';
import { makeGoods } from '../src/scene/goods.js';
import { HALF } from '../src/scene/room.js';
import { CROWD } from '../src/scene/crowd.js';
import { PARTS, PLACE } from '../src/scene/stations.js';

const T = '2026-05-20', HOUR = 3600e3, NOW = Date.parse('2026-05-20T19:00:00+09:00');
const catalog = { squat: { m: '하체' }, bench: { m: '가슴' }, fly: { m: '가슴' }, curl: { m: '이두' }, run: { m: '유산소', mode: 'time' } };
const set = (at, more) => ({ w: 60, r: 10, ok: 1, at, ...more }), plan = () => ({ w: 60, r: 10, ok: 0 });
const item = (ex, sets, n) => ({ k: ex + (n ?? ''), ex, sets, ...(n ? { n } : {}) });
const day = (items, more) => ({ date: T, gym: null, memo: '', items, ...more });
const scene = (d, now = NOW) => sceneOf(d, catalog, T, now);

test('기구에서 성장한 쑥떡이가 다른 기구로 이동해도 예전 모델이 남지 않는다', () => {
  const room = new Three.Scene(), rack = new Three.Group(), lat = new Three.Group();
  const old = { look: STAGES[1].name, g: new Three.Group(), sh: new Three.Group() };
  room.add(rack, lat, old.sh);
  rack.add(old.g);
  const grown = updateSsuk(room, old, STAGES[2]);
  lat.add(grown.g);
  assert.equal(old.g.parent, null);
  assert.equal(rack.children.length, 0);
  assert.equal(grown.g.parent, lat);
  assert.equal(grown.sh, old.sh);
  assert.equal(grown.sh.parent, room);
  assert.equal(updateSsuk(room, grown, STAGES[2]), grown);
  assert.equal(lat.children.length, 1);
});

test('놀러 온 친구는 동상, 기구, 응원하는 회원과 겹치지 않고 그림자와 함께 움직인다', () => {
  const g = new Three.Group(), sh = new Three.Group(), visitor = { g, sh };
  const statue = makeGoods('statue'), base = statue.group.position;
  for (const mode of ['before', 'mid', 'after']) for (const part of PARTS) {
    for (let n = 0; n <= MEMBERS.length; n++) {
      placeGuest(visitor, { guest: true, mode, part, members: MEMBERS.slice(0, n) });
      const { x, z } = g.position;
      assert.ok(g.visible && sh.visible);
      assert.deepEqual([sh.position.x, sh.position.z], [x, z]);
      assert.ok(Math.max(Math.abs(x), Math.abs(z)) + 0.5 < HALF);
      assert.ok(Math.abs(x - base.x) > statue.hit[0] / 2 + 0.5 || Math.abs(z - base.z) > statue.hit[2] / 2 + 0.5);
      for (const p of Object.values(PLACE)) assert.ok(Math.hypot(x - p.x, z - p.z) > 1.5);
      if (mode === 'mid') for (const [a, b] of CROWD[part].slice(0, n)) {
        assert.ok(Math.hypot(x - a, z - b) > 1.3, `${part} 응원 자리와 겹침`);
      }
    }
  }
  placeGuest(visitor, { guest: false, mode: 'after' });
  assert.equal(g.visible, false);
  assert.equal(sh.visible, false);
});

test('운동 전에는 아무도 자리를 옮기지 않는다', () => {
  assert.deepEqual(scene(undefined), { mode: 'before', part: null });
  assert.deepEqual(scene(day([])), { mode: 'before', part: null });
});

test('종목을 고르면 첫 종목의 기구로 가고, 그다음부터는 마지막에 마친 세트를 따라간다', () => {
  assert.deepEqual(scene(day([item('squat', [plan()]), item('bench', [plan()])])), { mode: 'mid', part: '하체' });
  assert.deepEqual(scene(day([item('squat', [set(NOW - 40 * 60e3), set(NOW - 36 * 60e3)]), item('bench', [set(NOW - 20 * 60e3), plan()]), item('curl', [plan()])])), { mode: 'mid', part: '가슴' });
  // 적은 순서와 한 순서가 달라도 시각을 따른다
  assert.deepEqual(scene(day([item('curl', [set(NOW - 5 * 60e3), plan()]), item('bench', [set(NOW - 20 * 60e3), plan()])])), { mode: 'mid', part: '이두' });
});

test('마친 뒤에는 그날 세트가 가장 많은 부위. 워밍업은 세지 않는다', () => {
  const items = [item('squat', [set(NOW - 90 * 60e3, { t: 'warmup' }), set(NOW - 88 * 60e3, { t: 'warmup' }), set(NOW - 85 * 60e3)]), item('bench', [set(NOW - 60 * 60e3)]), item('fly', [set(NOW - 50 * 60e3)])];
  assert.deepEqual(scene(day(items, { runs: { 1: { end: NOW - 40 * 60e3 } } })), { mode: 'after', part: '가슴' });
  // 마치기를 잊었어도 세 시간이 지나면 끝난 것으로 본다
  assert.equal(scene(day(items), NOW + HOUR).mode, 'mid');
  assert.deepEqual(scene(day(items), NOW + 3 * HOUR), { mode: 'after', part: '가슴' });
});

test('유산소만 한 날은 트레드밀, 두 번 한 날은 하고 있는 운동을 먼저 본다', () => {
  const run = item('run', [{ sec: 1800, ok: 1, at: NOW - 10 * 60e3 }]);
  assert.deepEqual(scene(day([run], { runs: { 1: { end: NOW - 9 * 60e3 } } })), { mode: 'after', part: '유산소' });
  const first = [item('bench', [set(NOW - 8 * HOUR), set(NOW - 8 * HOUR)])], closed = { 1: { end: NOW - 8 * HOUR } };
  assert.deepEqual(scene(day([...first, item('curl', [set(NOW - 60e3), plan()], 2)], { runs: closed })), { mode: 'mid', part: '이두' });
  assert.deepEqual(scene(day([...first, item('curl', [set(NOW - 60e3)], 2)], { runs: { ...closed, 2: { end: NOW } } })), { mode: 'after', part: '가슴' });
});

test('응원 자리와 보조할 때 하는 말이 부위마다 있고, 회원 모두가 겹치지 않고 선다', () => {
  for (const part of PARTS) {
    assert.ok(SPOTS[part], `${part} 보조 말`);
    const spots = CROWD[part]; assert.ok(spots.length >= MEMBERS.length, `${part} 자리 수`);
    spots.forEach(([x, z], i) => {
      assert.ok(Math.abs(x) < 4 && Math.abs(z) < 4, `${part} ${i}번째 자리가 벽 밖`);
      assert.ok(Math.hypot(x - PLACE[part].x, z - PLACE[part].z) > 0.7, `${part} ${i}번째 자리가 쑥떡이와 겹침`);
      for (let j = 0; j < i; j++) assert.ok(Math.hypot(x - spots[j][0], z - spots[j][1]) >= 0.7, `${part} ${i}, ${j}번째 자리가 겹침`);
    });
  }
});
