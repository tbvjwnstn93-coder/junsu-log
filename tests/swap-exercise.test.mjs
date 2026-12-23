import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/data/store.js';
import { exportText } from '../src/lib/export-text.js';
import { lastTrained, partDays, weeklySets } from '../src/lib/weekly.js';
import { addSet, dayNow, loadPlan, swapExercise } from '../src/ui/actions.js';
import { date, hush, toast } from '../src/ui/state.js';
import { catalog, day, set } from './fixtures.mjs';

const D = '2026-05-20';
const bike = { ...catalog.run, id: 'bike', name: '사이클' };
const timed = { sec: 1200, km: 4, eff: 2, ok: 1 };

function start(items) {
  date.value = D;
  S.restore({ days: { [D]: day(D, items) }, catalog });
  return dayNow().items[0].k;
}
test.afterEach(() => { S.resetStore(); hush(); });

test('마친 시간 기록을 횟수 종목으로 바꿔도 시간, 주간 집계와 내보낼 글을 지킨다', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const key = start([['run', [timed]], ['bench', [set(50, 8)]]]);
  const before = structuredClone(dayNow());
  assert.equal(swapExercise(key, catalog.row), false);
  assert.match(toast.value.text, /시간으로/);
  assert.deepEqual(dayNow(), before);
  assert.deepEqual(S.dirtyDates(), []);
  const week = weeklySets(S.days.value, S.catalog.value, D);
  assert.equal(week.total, 1);
  assert.equal(week.cardio.minutes, 20);
  const text = exportText(dayNow(), S.catalog.value);
  assert.match(text, /트레드밀 20분/);
  assert.doesNotMatch(text, /맨몸 x 0회|undefined/);
});

test('완료한 세트가 하나라도 있으면 새 유산소 종목으로 교체하거나 목록에 넣지 않는다', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const key = start([['bench', [{ ok: 0 }, set(50, 8)]]]);
  const before = structuredClone(dayNow());
  assert.equal(swapExercise(key, bike), false);
  assert.match(toast.value.text, /횟수로/);
  assert.deepEqual(dayNow(), before);
  assert.equal(S.catalog.value.bike, undefined);
  assert.equal(S.status.value.unsynced, 0);
  assert.match(exportText(dayNow(), S.catalog.value), /50kg x 8회/);
});

test('적는 방식이 같으면 새 종목과 기존 종목 모두 완료 기록을 이어받는다', () => {
  const key = start([['run', [timed]], ['bench', [set(50, 8)]]]);
  assert.equal(swapExercise(key, bike), true);
  assert.equal(swapExercise(dayNow().items[1].k, catalog.row), true);
  assert.deepEqual(dayNow().items, day(D, [['bike', [timed]], ['row', [set(50, 8)]]]).items);
  assert.equal(S.catalog.value.bike.name, bike.name);
});

test('완료 전에는 시간과 횟수 종목을 서로 바꾸고 새 종목에 맞는 입력칸을 만든다', () => {
  const key = start([['bench', [{ w: 50, r: 8, ok: 0 }]]]);
  assert.equal(swapExercise(key, catalog.run), true);
  assert.deepEqual(dayNow().items[0].sets, [{ sec: null, km: null, ok: 0 }]);
  assert.equal(swapExercise(key, catalog.bench), true);
  assert.equal(dayNow().items[0].sets.length, 3);
  assert.ok(dayNow().items[0].sets.every(s => s.sec === undefined && s.r === null && !s.ok));
});

test('예전 시간 세트는 원본을 보존하고 부위별 세트에서 뺀다. 맞는 종목으로 바로잡을 수 있다', () => {
  const k = start([['bench', [timed]]]);
  const days = S.days.value, before = structuredClone(dayNow());
  const week = weeklySets(days, catalog, D);
  assert.equal(week.total, 0);
  assert.deepEqual(week.cardio, { times: 1, minutes: 20, km: 4 });
  assert.equal(S.progress.value.sets, 0);
  assert.equal(S.history.value.bench, undefined);
  assert.equal(lastTrained(days, catalog, D)['가슴'], undefined);
  assert.deepEqual(partDays(days, catalog, '유산소', D, D).dates, [D]);
  assert.deepEqual(dayNow(), before);
  assert.deepEqual(S.dirtyDates(), []);
  assert.equal(swapExercise(k, catalog.run), true);
  assert.deepEqual(dayNow().items[0].sets, [timed]);
  assert.deepEqual(S.history.value.run[0].sets, [timed]);
  assert.doesNotMatch(exportText(dayNow(), S.catalog.value), /종목 확인 필요|0회|undefined/);
});

test('형식이 맞지 않는 옛 세트를 추가 세트나 불러온 루틴에 복제하지 않는다', () => {
  const k = start([['bench', [timed]]]);
  addSet(k);
  assert.deepEqual(dayNow().items[0].sets, [timed, { r: null, rir: null, ok: 0 }]);
  loadPlan([{ ex: 'run', sets: [set(50, 8)] }, { ex: 'row', sets: [timed, set(25, 10)] }]);
  assert.deepEqual(dayNow().items.map(it => it.ex), ['bench', 'row']);
  assert.deepEqual(dayNow().items[1].sets, [{ w: 25, r: 10, rir: null, ok: 0 }]);
  assert.match(toast.value.text, /종목 확인/);
});
