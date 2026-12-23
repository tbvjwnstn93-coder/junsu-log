import test from 'node:test';
import assert from 'node:assert/strict';
import * as store from '../src/data/store.js';
import { dayStats } from '../src/lib/workout.js';
import { weeklySets } from '../src/lib/weekly.js';
import { openRun, runMeta, sessions } from '../src/lib/sessions.js';
import { addCardio, cardioTarget, complete, finishRun, removeSet, reopen, runNow } from '../src/ui/actions.js';
import { active, date, hush, minute, run, today } from '../src/ui/state.js';
import { catalog, day, set } from './fixtures.mjs';

const now = '2026-06-10', prev = '2026-06-09';
const plan = () => ({ w: 55, r: 9, ok: 0 });
const closed = date => day(date, [['bench', [set(55, 10), plan()]]], { gym: 'g1', memo: '메모', runs: { 1: { end: 123 } } });
const start = days => {
  today.value = date.value = now;
  minute.value = Date.now();
  run.value = active.value = null;
  store.restore({ days, catalog, settings: { rest: 0 } });
};
test.afterEach(() => { store.resetStore(); hush(); });

test('어제 운동을 고치다가 말랑짐에서 유산소를 넣으면 오늘에만 저장한다', () => {
  start({ [prev]: closed(prev) });
  date.value = prev;
  run.value = 1;
  const target = cardioTarget(true);
  assert.deepEqual(target, { key: now, n: 1, alone: true });
  assert.equal(date.value, prev, '창만 열었다 닫으면 보고 있던 날짜와 회차를 유지한다');
  assert.equal(run.value, 1);
  addCardio(catalog.run, { sec: 1200 }, target);
  assert.deepEqual(store.days.value[prev], closed(prev));
  assert.deepEqual(store.dirtyDates(), [now]);
  const d = store.days.value[now];
  assert.equal(dayStats(d).minutes, 20);
  assert.equal(openRun(d, now, now, Date.now()), null);
  assert.ok(d.items[0].sets[0].at);
});

test('말랑짐은 고치던 회차를 무시하고 오늘 진행 중인 회차에 넣는다', () => {
  start({ [now]: closed(now) });
  run.value = 1;
  const target = cardioTarget(true);
  assert.deepEqual(target, { key: now, n: 2, alone: true });
  const d = closed(now);
  d.items.push({ k: 'other', ex: 'row', n: 2, sets: [plan()] });
  store.restore({ days: { [now]: d }, catalog });
  addCardio(catalog.run, { sec: 600 }, cardioTarget(true));
  const [a, b] = sessions(store.days.value[now]);
  assert.equal(a.items.length, 1);
  assert.equal(a.end, 123);
  assert.deepEqual(b.items.map(it => it.ex), ['row', 'run']);
  assert.equal(b.end, null);
});

test('기록 탭에서 직접 더한 유산소는 과거 날짜와 선택한 회차를 따른다', () => {
  start({ [prev]: closed(prev) });
  date.value = prev;
  assert.deepEqual(cardioTarget(), { key: prev, n: 2, alone: true });
  run.value = 1;
  addCardio(catalog.run, { sec: 900 });
  assert.equal(store.days.value[now], undefined);
  const [s] = sessions(store.days.value[prev]);
  assert.equal(s.items.length, 2);
  assert.equal(s.items[1].sets[0].at, undefined);
  assert.equal(dayStats(s).minutes, 15);
});

test('유산소는 분과 운동한 날 수만 늘리고 근력 세트에는 더하지 않는다', () => {
  const d = closed(prev);
  d.items[0].sets.push(set(20, 5, 2, { t: 'warmup' }));
  start({ [prev]: d });
  addCardio(catalog.run, { sec: 1200 });
  const week = weeklySets(store.days.value, catalog, now);
  assert.equal(dayStats(store.days.value[now]).sets, 0);
  assert.equal(week.cardio.minutes, 20);
  assert.equal(week.total, 1);
  assert.equal(store.progress.value.sets, week.total);
  assert.equal(store.progress.value.workouts, 2);
  assert.equal(store.progress.value.volume, 550);
});

for (const [name, undo] of [['취소', reopen], ['삭제', removeSet]]) {
  test('마지막 완료 세트 ' + name + ' 후 다시 열어도 같은 회차에서 이어서 적는다', () => {
    const d = closed(now), k = d.items[0].k;
    start({ [now]: d });
    run.value = 1;
    undo(k, 0);
    run.value = null;
    const saved = structuredClone(store.days.value);
    assert.equal(saved[now].runs, undefined);
    store.resetStore();
    start(saved);
    assert.equal(runNow(), 1);
    assert.deepEqual(runMeta(saved[now], 1), { gym: 'g1', memo: '메모', end: null });
    assert.deepEqual(saved[now].items[0].sets.at(-1), plan());
    assert.equal(complete(k, 0, 2), null);
    assert.equal(runNow(), 1);
    finishRun(1);
    assert.equal(runNow(), null);
    assert.equal(sessions(store.days.value[now]).length, 1);
  });
}

test('옛 버전에서 닫힌 미완료 회차를 복구하고 다른 회차의 종료 시각과 메모는 보존한다', () => {
  const d = closed(now);
  d.items.push({ k: 'other', ex: 'row', n: 2, sets: [plan(), plan()] });
  d.runs[2] = { end: 456, memo: '저녁', gym: 'g2' };
  start({ [now]: d });
  assert.equal(runNow(), 2);
  assert.equal(runMeta(d, 2).end, null);
  complete('other', 0, 1);
  assert.equal(runNow(), 2);
  assert.equal(store.days.value[now].runs[1].end, 123);
  assert.deepEqual(store.days.value[now].runs[2], { memo: '저녁', gym: 'g2' });
});

test('옛 버전에서 종료 시각만 남은 회차에 유산소를 먼저 넣어도 근력 운동을 이어 쓸 수 있다', () => {
  const d = closed(now);
  d.items[0].sets = [plan()];
  start({ [now]: d });
  const target = cardioTarget(true);
  assert.deepEqual(target, { key: now, n: 1, alone: false });
  addCardio(catalog.run, { sec: 1200 }, target);
  assert.equal(runNow(), 1);
  assert.equal(runMeta(store.days.value[now], 1).end, null);
  assert.equal(complete(d.items[0].k, 0, 2), null);
  assert.equal(dayStats(store.days.value[now]).sets, 1);
});
