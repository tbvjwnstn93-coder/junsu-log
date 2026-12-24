import test from 'node:test';
import assert from 'node:assert/strict';
import { MATCHES, TASTES, cakeOn, findPatch, foundOf, newFinds, pack, tastePatch } from '../src/lib/tteok.js';
import { BOSS, fight, foeOf, newTrip } from '../src/lib/trip.js';
import { COST, drawTickets, readGame, validGameSettings } from '../src/lib/gacha.js';
import { MUSCLES } from '../src/lib/muscles.js';
import { makeBackup, readBundle } from '../src/lib/bundle.js';

const D = '2027-01-03', E = '2027-01-09';

test('부위마다 맛이 있고 궁합은 서로 다른 두 맛이며 겹치지 않는다', () => {
  assert.deepEqual(TASTES.map(t => t.part).sort(), MUSCLES.map(m => m.id).sort());
  assert.equal(new Set(MATCHES.map(m => [...m.of].sort().join())).size, MATCHES.length);
  for (const m of MATCHES) { assert.notEqual(m.of[0], m.of[1]); assert.deepEqual(pack(m.of).map(x => x.match).filter(Boolean), [m.id]); assert.deepEqual(pack([...m.of].reverse()).map(x => x.match).filter(Boolean), [m.id]); }
  assert.equal(pack(['등', '하체', '어깨', '가슴']).length, 4, '떡 셋과 궁합 하나');
});

test('고르지 않으면 가장 많이 한 부위, 기록에서 사라진 맛은 처음 맛으로', () => {
  assert.equal(cakeOn({}, D, ['등', '이두']).part, '등');
  assert.equal(cakeOn(tastePatch(D, '이두'), D, ['등', '이두']).part, '이두');
  assert.equal(cakeOn(tastePatch(D, '이두'), D, ['등']).part, '등');
  assert.equal(cakeOn({}, D, []), null);
});

test('떡을 안 들고 가면 싸움이 예전과 같다', () => {
  const t = newTrip(4), f = foeOf(t, true); assert.deepEqual(fight(t, [], f, []), fight(t, [], f, [], []));
  assert.equal(BOSS.name, '이불밖은 위험혜');
});

test('싸움에서 터진 새 궁합만 한 번 세고, 싸움이 먼저 끝나면 세지 않는다', () => {
  const t = newTrip(1), items = pack(['등', '어깨', '복근']), long = fight(t, [], { hp: 900, hit: 1 }, [], items);
  assert.deepEqual(newFinds({}, long.log), ['storm', 'shine']);
  assert.deepEqual(newFinds(findPatch(['storm'], D), long.log), ['shine']);
  assert.deepEqual(newFinds({}, fight(t, [], { hp: 5, hit: 1 }, [], items).log), []);
});

test('찾은 궁합마다 도토리 한 개, 교환과 백업에서도 맞는다', () => {
  const t = (n, v) => [`acorn_t_${String(n).padStart(9, '0')}_${D}`, [{ ...v, at: D }]];
  const base = Object.fromEntries([t(1, { id: 'chef' }), ...Array.from({ length: 9 }, (_, i) => t(i + 2, { nuts: 3 }))]), more = { ...base, ...findPatch(['storm', 'push', 'thud'], E) };
  assert.equal(readGame(more).nuts - readGame(base).nuts, 3); assert.equal(readGame(more).nuts, COST);
  const swap = drawTickets(readGame(more), 'exchange', 'u', E), all = { ...more, ...swap.patch, ...tastePatch(D, '등') };
  assert.equal(readGame(all).damaged, undefined); assert.equal(readGame(all).nuts, 0); assert.equal(foundOf(all).length, 3);
  assert.ok(readBundle(makeBackup({ days: {}, catalog: {}, routines: {}, settings: all })));
  assert.equal(readGame({ ...base, ...swap.patch }).damaged, true);
  assert.equal(validGameSettings({ tteok_m_none: D }), false); assert.equal(validGameSettings({ [`tteok_d_${D}`]: '발가락' }), false);
});
