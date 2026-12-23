import test from 'node:test';
import assert from 'node:assert/strict';
import { exportText } from '../src/lib/export-text.js';
import { catalog, day, set } from './fixtures.mjs';

const D = '2026-05-20';
const cardio = { sec: 1200, km: 4.5, eff: 2, ok: 1 };
const lift = set(55, 8, 1.5, { u: 'lb', t: 'drop' });

test('예전 종목 교체로 시간과 횟수가 뒤바뀐 세트는 실제 수치와 메모만 남긴다', () => {
  const record = day(D, [['bench', [cardio], '경사 2'], ['run', [lift], '마지막']]);
  const before = structuredClone(record);
  const text = exportText(record, catalog, 1);
  assert.match(text, /총 세트: 0세트/);
  assert.match(text, /메모: \[종목 확인 필요\] 바벨 벤치프레스 20분, 4\.5km, 보통 \(경사 2\)/);
  assert.match(text, /\[종목 확인 필요\] 트레드밀 55lb x 8회 \| RIR 1\.5 \| 드롭 \(마지막\)/);
  assert.doesNotMatch(text, /^- |맨몸 x 0회|undefined/m);
  assert.deepEqual(record, before);
});

test('한 종목에 섞인 정상 세트는 순서대로 내보내고 맞지 않는 세트만 분리한다', () => {
  const record = day(D, [
    ['bench', [set(40, 12), { sec: 45, ok: 1 }, set(50, 10), { sec: 600, ok: 0 }], '준비'],
    ['run', [lift, { sec: 900, ok: 1 }]],
  ]);
  const text = exportText(record, catalog);
  assert.match(text, /총 세트: 2세트/);
  assert.deepEqual(text.match(/^- .+$/gm), ['- 1세트: 40kg x 12회 | RIR 2', '- 2세트: 50kg x 10회 | RIR 2']);
  assert.match(text, /트레드밀 15분/);
  assert.match(text, /45초/);
  assert.equal(text.match(/종목 확인 필요/g).length, 2);
  assert.equal(text.match(/준비/g).length, 1);
  assert.doesNotMatch(text, /10분|맨몸 x 0회/);
});

test('확인할 세트만 있는 다른 회차는 마지막 정상 근력 회차에 한 번만 붙인다', () => {
  const record = day(D, [['bench', [set(50, 8)]], ['row', [set(30, 10)]], ['bench', [cardio]], ['run', [lift]]]);
  record.items.forEach((it, i) => { it.n = i + 1; });
  assert.doesNotMatch(exportText(record, catalog, 1), /종목 확인 필요/);
  const text = exportText(record, catalog, 2);
  assert.match(text, /\[2회차\]\n총 세트: 1세트/);
  assert.equal(text.match(/종목 확인 필요/g).length, 2);
  assert.match(text, /20분, 4\.5km/);
  assert.match(text, /55lb x 8회/);
  assert.equal(text.match(/^- /gm).length, 1);
});
