import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog, day, set } from './fixtures.mjs';
import { addDays } from '../src/lib/dates.js';
import { compareSets } from '../src/lib/finish.js';
import { buildHistory, lastRecord, bests } from '../src/lib/history.js';
import { weeklySets } from '../src/lib/weekly.js';
import { newItem } from '../src/lib/workout.js';

const D = '2026-12-22', next = addDays(D, 1);

function twice() {
  const d = day(D, [
    ['row', [set(50, 10)], '오전'],
    ['row', [set(60, 10), set(65, 10, 2, { ok: 0 })], '저녁'],
  ], { gym: 'g1', runs: { 2: { gym: 'g2' } } });
  d.items[1].n = 2;
  return d;
}

test('같은 날 두 헬스장의 세트와 메모를 분리하고 그래프와 합계에는 둘 다 넣는다', () => {
  const prev = addDays(D, -1);
  const days = { [prev]: day(prev, [['row', [set(40, 10)]]], { gym: 'g2' }), [D]: twice() };
  const h = buildHistory(days);
  for (const [gym, w, memo] of [['g1', 50, '오전'], ['g2', 60, '저녁']]) {
    const last = lastRecord(h, 'row', next, gym);
    assert.deepEqual([last.date, last.gym, last.memo], [D, gym, memo]);
    assert.deepEqual(newItem(catalog.row, last.sets).sets.map(s => s.w), [w]);
    assert.equal(compareSets([set(55, 10)], last.sets).text, w === 50 ? '+5kg' : '-5kg');
  }
  assert.equal(lastRecord(h, 'row', D, 'g2').date, prev);
  assert.equal(h.row.length, 2);
  assert.equal(h.row[0].gym, null);
  assert.deepEqual(h.row[0].sets.map(s => s.w), [50, 60]);
  assert.equal(bests(h.row).top.set.w, 60);
  assert.equal(weeklySets(days, catalog, D).total, 3);
});

test('같은 헬스장은 100일까지 우선하고, 없거나 더 오래됐으면 최근 회차를 쓴다', () => {
  const recent = addDays(D, 90);
  const h = buildHistory({ [D]: twice(), [recent]: day(recent, [['row', [set(30, 10)]]]) });
  assert.equal(lastRecord(h, 'row', addDays(D, 100), 'g2').sets[0].w, 60);
  assert.equal(lastRecord(h, 'row', addDays(D, 101), 'g2').sets[0].w, 30);
  for (const gym of [null, 'g3']) assert.deepEqual(lastRecord(h, 'row', next, gym).sets.map(s => s.w), [60]);
});

test('나중에 편집한 앞 회차와 중복 종목도 각 회차 안에서만 합친다', () => {
  const d = twice();
  d.items.push({ k: 'extra', ex: 'row', sets: [set(45, 8)], memo: '추가' });
  const h = buildHistory({ [D]: d });
  assert.deepEqual(lastRecord(h, 'row', next, 'g1').sets.map(s => s.w), [50, 45]);
  assert.equal(lastRecord(h, 'row', next, 'g1').memo, '오전 / 추가');
  assert.equal(lastRecord(h, 'row', next).memo, '저녁');
});

test('잘못 교체된 예전 세트는 지난 기록에서만 제외하고 종목 정보가 없으면 보존한다', () => {
  const prev = addDays(D, -1), timed = { sec: 1200, km: 2, ok: 1 };
  const days = {
    [prev]: day(prev, [['row', [set(45, 8)]]]),
    [D]: day(D, [['row', [timed]], ['run', [set(40, 8), timed]], ['unknown', [timed]]]),
  };
  const original = structuredClone(days);
  const h = buildHistory(days, catalog);
  assert.equal(lastRecord(h, 'row', next).date, prev);
  assert.deepEqual(h.run[0].sets, [timed]);
  assert.deepEqual(h.unknown[0].sets, [timed]);
  assert.equal(buildHistory(days).row[0].date, D);
  assert.deepEqual(days, original);
});
