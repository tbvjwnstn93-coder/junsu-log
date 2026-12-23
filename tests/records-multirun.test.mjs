import test from 'node:test';
import assert from 'node:assert/strict';
import { gymProgress } from '../src/lib/gym.js';
import { buildHistory, judge, target } from '../src/lib/history.js';
import { allRecords, earlierForRecord, recordCount } from '../src/lib/records.js';
import { catalog, day, set } from './fixtures.mjs';

const prev = '2026-06-13', now = '2026-06-14', next = '2026-06-15';

test('같은 날 같은 종목이 여러 회차에서 갱신돼도 종목당 한 번 세고 세트 표시는 모두 남긴다', () => {
  const d = day(now, [
    ['row', [set(50, 10), set(55, 10)]],
    ['row', [set(60, 10)]],
    ['row', [set(65, 10)]],
    ['bench', [set(45, 8)]],
  ]);
  d.items[2].n = d.items[3].n = 2;
  const days = {
    [prev]: day(prev, [['row', [set(40, 10)]], ['bench', [set(40, 8)]]]),
    [now]: d,
    [next]: day(next, [['row', [set(70, 10)]]]),
  };
  const records = allRecords(days, catalog), rec = records[now];
  assert.deepEqual(d.items.map(it => Object.keys(rec[it.k])), [['0', '1'], ['0'], ['0'], ['0']]);
  assert.equal(recordCount(records[prev]), 0);
  assert.equal(recordCount(rec, d.items.slice(0, 2)), 1);
  assert.equal(recordCount(rec, d.items.slice(2)), 2);
  assert.equal(recordCount(rec), 2);
  assert.equal(gymProgress(days, records).risen, 3);
});

test('입력 힌트는 앞 회차까지 포함하고 현재 세트와 뒤의 기록은 빼서 완료 판정과 일치한다', () => {
  const d = day(now, [
    ['row', [set(50, 10), set(50, 11), set(80, 12)]],
    ['row', [set(60, 10), set(90, 1, 2, { ok: 0 })]],
    ['bench', [set(120, 3)]],
  ]);
  const it = d.items[0];
  it.n = 2; // 1회차에 나중에 종목을 추가해 저장 순서가 뒤집혔다.
  const days = {
    [prev]: day(prev, [['row', [set(40, 10)]]]),
    [now]: d,
    [next]: day(next, [['row', [set(100, 15)]]]),
  };
  const history = buildHistory(days), rec = allRecords(days, catalog)[now];
  const first = earlierForRecord(history, d, it, 0);
  assert.deepEqual(first.map(s => s.w), [40, 60]);
  assert.equal(judge(it.sets[0], first), null);
  assert.equal(rec[it.k][0], undefined);
  assert.equal(target(first, 50, 'kg').reps, 11);
  const second = earlierForRecord(history, d, it, 1);
  assert.deepEqual(second.map(s => s.w), [40, 60, 50]);
  assert.equal(judge(it.sets[1], second).kind, 'reps');
  assert.equal(rec[it.k][1].kind, 'reps');
  assert.equal(d.items[0], it);
});

test('지난날 비교할 본세트가 없으면 두 번째 회차에도 떡상 예고와 판정이 없다', () => {
  const d = day(now, [['row', [set(20, 8)]], ['row', [set(25, 8)]]]);
  d.items[1].n = 2;
  const days = { [now]: d };
  for (const prior of [[], ['warmup', 'assist', 'partial']]) {
    days[prev] = day(prev, [['row', prior.map(t => set(15, 8, 2, { t }))]]);
    assert.deepEqual(earlierForRecord(buildHistory(days), d, d.items[1], 0), []);
    assert.equal(allRecords(days, catalog)[now], undefined);
  }
});
