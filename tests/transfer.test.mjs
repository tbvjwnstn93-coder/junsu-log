import test from 'node:test';
import assert from 'node:assert/strict';
import { exportText } from '../src/lib/export-text.js';
import { convertTomato } from '../src/lib/tomato-import.js';
import { makeBackup, readBundle, mergePlan } from '../src/lib/bundle.js';
import { catalog, set, day } from './fixtures.mjs';

test('트레이닝 로그로 보내는 글', () => {
  const d = day('2026-12-23', [
    ['bench', [set(40, 12, null, { t: 'warmup' }), set(80, 10, 1.5), { w: 80, r: 10, ok: 0 }], '그립 넓게\n팔꿈치 45도'],
    ['fly', [set(80, 12, 2, { u: 'lb' })]],
    ['legraise', [set(null, 20, 0)]],
    ['abd', [set(45, 15, null, { t: 'partial' })]],
    ['run', [{ sec: 1800, km: 5.2, ok: 1 }], '경사 3'],
  ], { memo: '어깨 살짝 뻐근' });
  assert.equal(exportText(d, catalog), [
    '2026-12-23 운동 기록', '■ 2026-12-23', '총 세트: 5세트', '',
    '바벨 벤치프레스 (가슴)', '- 1세트: 40kg x 12회 | 워밍업', '- 2세트: 80kg x 10회 | RIR 1.5', '메모: 바벨 벤치프레스 - 그립 넓게 / 팔꿈치 45도', '',
    '다이나믹 체스트플라이 (가슴)', '- 1세트: 80lb x 12회 | RIR 2', '',
    '행잉 레그레이즈 (복부)', '- 1세트: 맨몸 x 20회 | RIR 0', '',
    '힙 어브덕션 (하체)', '- 1세트: 45kg x 15회 | 부분 반복', '',
    '메모: 트레드밀 30분, 5.2km (경사 3) / 어깨 살짝 뻐근',
  ].join('\n'));
  const renamed = { ...catalog, bench: { ...catalog.bench, name: '벤치', logName: '바벨 벤치프레스' } };
  assert.match(exportText(d, renamed), /바벨 벤치프레스 \(가슴\)/, '이름을 바꿔도 트레이닝 로그에는 원래 이름으로 간다');
});

const kst = (date, h) => Date.parse(`${date}T00:00:00Z`) - 9 * 3600e3 + h * 3600e3;
const tomato = {
  schema: 'tomatofarm.rawDailyStats.v1',
  daily: [
    { date: '2026-12-01', raw: { day: { exercises: [
      { exerciseId: 'x1', muscleId: 'chest', sets: [{ kg: 60, reps: 10, rir: 2, done: true, setType: 'main', romPct: 100, completedAt: kst('2026-12-01', 22) }] },
      { exerciseId: 'x2', name: '행잉 레그 레이즈', muscleId: 'abs', sets: [{ kg: 1, reps: 15, rir: 0, done: true, setType: 'main' }] },
    ] } } },
    { date: '2026-12-02', raw: { day: { memo: '쉬는 날', exercises: [] } } },
    { date: '2026-12-03', raw: { day: { exercises: [
      { exerciseId: 'x1', name: '해머 체스트 프레스', muscleId: 'chest', note: '시트 4', sets: [
        { kg: 40, reps: 12, rir: null, rpe: 8, done: true, setType: 'warmup', completedAt: kst('2026-12-09', 22) },
        { kg: 80, reps: 10, rir: 1.5, done: true, setType: 'main', romPct: 50, completedAt: kst('2026-12-03', 25) },
        { kg: 80, reps: 10, done: false }, { kg: 80, reps: 0, done: true },
      ] },
      { exerciseId: 'x9', muscleId: 'back', sets: [{ kg: 50, reps: 10, done: true }] },
    ] } } },
  ],
};

test('토마토팜 기록 가져오기', () => {
  const { days, catalog: cat, report } = convertTomato(tomato);
  assert.deepEqual([report.days, report.sets, report.undone, report.from, report.to], [2, 5, 2, '2026-12-01', '2026-12-03']);
  assert.equal(cat.x1.name, '해머 체스트 프레스', '이름이 빠진 옛 기록은 같은 번호의 이름으로 채운다');
  assert.equal(cat.x1.brand, 'hammer'); assert.equal(cat.x1.m, '가슴');
  assert.equal(cat.x9.name, '이름 없는 등 운동'); assert.deepEqual(report.unnamed, ['이름 없는 등 운동']);
  assert.deepEqual(days['2026-12-01'].items[1].sets[0], { w: null, r: 15, rir: 0, ok: 1 }, '1kg는 맨몸');
  assert.equal(days['2026-12-02'].memo, '쉬는 날');
  const [warm, partial] = days['2026-12-03'].items[0].sets;
  assert.deepEqual(warm, { w: 40, r: 12, rir: null, ok: 1, t: 'warmup' }, '다른 날 찍힌 시각은 버린다');
  assert.equal(partial.t, 'partial'); assert.equal(partial.at, kst('2026-12-03', 25), '자정을 넘긴 세트는 그날 기록이다');
  assert.equal(days['2026-12-03'].items[0].memo, '시트 4');
  assert.throws(() => convertTomato({ schema: 'x' }));
});

test('백업을 다시 읽으면 그대로다', () => {
  const state = { days: { '2026-12-01': day('2026-12-01', [['bench', [set(60, 10)]]]) }, catalog, settings: { rest: 120, gyms: [{ id: 'g1', name: '가' }] }, routines: { r1: { id: 'r1', name: '가슴' } } };
  const back = readBundle(JSON.parse(JSON.stringify(makeBackup(state))));
  assert.deepEqual(back.days, state.days); assert.deepEqual(back.catalog, catalog);
  assert.equal(back.report.sets, 1);
  assert.throws(() => readBundle({ schema: '?' }));
});

test('가져올 때 이미 있는 날과 내가 고친 종목은 지킨다', () => {
  const mine = day('2026-12-03', [['bench', [set(100, 1)]]]);
  const current = { days: { '2026-12-03': mine, '2026-12-01': { date: '2026-12-01', gym: null, memo: '', items: [] } }, catalog: { x1: { id: 'x1', name: '내가 바꾼 이름' } }, routines: {}, settings: { gyms: [{ id: 'g1', name: '가' }], rest: 90 } };
  const bundle = { ...readBundle(tomato), settings: { gyms: [{ id: 'g1', name: '나' }, { id: 'g2', name: '다' }], rest: 120, sound: true } };
  const plan = mergePlan(current, bundle);
  assert.deepEqual(plan.skipped, ['2026-12-03']);
  assert.deepEqual(Object.keys(plan.days).sort(), ['2026-12-01', '2026-12-02']);
  assert.equal(plan.catalog.x1, undefined); assert.ok(plan.catalog.x2);
  assert.deepEqual(plan.settings, { gyms: [{ id: 'g1', name: '가' }, { id: 'g2', name: '다' }], sound: true });
  assert.equal(Object.keys(mergePlan(current, bundle, { overwrite: true }).days).length, 3);
});

test('백업에 누락된 뽑기 번호가 있으면 저장 전에 거절한다', () => {
  const settings = { 'pull_v2_000000002_2026-12-24': [{ id: 'fox', at: '2026-12-24' }] };
  assert.throws(() => readBundle(makeBackup({ days: {}, catalog: {}, routines: {}, settings })), /뽑기/);
});

test('덮어쓰기를 선택하지 않으면 같은 번호의 기존 라니를 유지하고 새 번호만 복원한다', () => {
  const current = { days: {}, catalog: {}, routines: {}, settings: { 'pull_v2_000000001_2026-12-24': [{ id: 'fox', at: '2026-12-24' }] } };
  const settings = { 'pull_v2_000000001_2026-12-23': [{ id: 'king', at: '2026-12-23' }], 'pull_v2_000000002_2026-12-24': [{ id: 'run', at: '2026-12-24' }] };
  const incoming = readBundle(makeBackup({ ...current, settings }));
  assert.deepEqual(mergePlan(current, incoming).settings, { 'pull_v2_000000002_2026-12-24': settings['pull_v2_000000002_2026-12-24'] });
});
