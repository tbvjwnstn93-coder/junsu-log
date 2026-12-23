import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBackup, mergePlan, readBundle } from '../src/lib/bundle.js';
import { drawTickets, readGame, SINCE } from '../src/lib/gacha.js';
import { day, set } from './fixtures.mjs';

// 마지막 한 장만 달라서 각각 28개, 30개를 모은 기록이다. 30개를 모은 쪽에서 한 번 교환했다.
const draws = last => Object.fromEntries(Array.from({ length: 11 }, (_, i) => [
  'acorn_t_' + String(i + 1).padStart(9, '0') + '_' + SINCE,
  [{ at: SINCE, ...(i === 0 ? { id: 'chef' } : { nuts: i === 10 ? last : 3 }) }],
]));
const short = draws(1), full = draws(3);
const exchanged = { ...full, ...drawTickets(readGame(full), 'exchange', 'test', SINCE).patch };
const state = settings => ({ days: { [SINCE]: day(SINCE, [['row', [set(1, 1)]]]) }, catalog: {}, routines: {}, settings });
const file = settings => readBundle(makeBackup(state(settings)));

test('두 백업을 합쳐 교환에 쓴 도토리가 모자라면 기본 가져오기와 덮어쓰기 모두 저장 전에 멈춘다', () => {
  for (const [mine, incoming, overwrite] of [[short, exchanged, false], [exchanged, short, true]]) {
    const current = state(mine), before = structuredClone(current);
    const plan = mergePlan(current, file(incoming), { overwrite });
    assert.match(plan.error, /도토리/);
    assert.equal(plan.settings, undefined);
    assert.equal(plan.days, undefined);
    assert.deepEqual(current, before);
  }
});

test('설정을 받기 전에는 뽑기와 교환을 합치지 않고 운동과 일반 설정은 가져올 수 있다', () => {
  const current = { ...state({}), days: {} };
  for (const overwrite of [false, true]) {
    const options = { settingsReady: false, overwrite };
    assert.match(mergePlan(current, file(short), options).error, /불러오/);
    assert.match(mergePlan(state(full), file(exchanged), options).error, /불러오/);
    for (const reward of [{ ['pair_d_' + SINCE]: 1 }, { acornOpeningWeek: 1 }, { pull_old: [{ id: 'chef' }] }]) {
      assert.match(mergePlan(current, file(reward), options).error, /불러오/);
    }
    const plain = file({ rest: 90 });
    const plan = mergePlan(current, plain, options);
    assert.deepEqual(plan.settings, plain.settings);
    assert.deepEqual(plan.days, plain.days);
  }
});

test('정상 교환은 한 번만 반영하고 미리보기 뒤 바뀐 기록으로 다시 검사한다', () => {
  const backup = file(exchanged), current = state(full);
  const plan = mergePlan(current, backup);
  assert.equal(Object.keys(plan.settings).length, 1);
  assert.deepEqual(readGame({ ...full, ...plan.settings }), readGame(exchanged));
  assert.deepEqual(mergePlan(state(exchanged), backup).settings, {});
  current.settings = short;
  assert.match(mergePlan(current, backup).error, /도토리/);
  assert.deepEqual(mergePlan(current, backup, { overwrite: true }).settings, exchanged);
});
