import test from 'node:test';
import assert from 'node:assert/strict';
import { doneNews, newCode, newsDiff, readCode, showCode, wantedNews } from '../src/lib/friend.js';

// 게시판 규칙과 두 사람이 주고받는 검사는 운동하라니(gorani-log)의 tests/friend.test.mjs에 있다. 규칙이 그쪽 Firebase에 있어서다.
const DAY = '2026-12-24';
const catalog = { sq: { m: '하체' }, row: { m: '등' }, curl: { m: '이두' }, bench: { m: '가슴' }, run: { m: '유산소' } };
const item = (ex, n = 1, more) => ({ k: ex, ex, memo: '시트 4칸', sets: Array.from({ length: n }, () => ({ w: 100, r: 5, rir: 1, ok: 1, ...more })) });

test('초대 번호는 붙여넣은 글에서도 찾고, 헷갈리는 글자는 쓰지 않는다', () => {
  const c = newCode(); assert.equal(c.length, 8); assert.doesNotMatch(c, /[ILO01]/);
  assert.equal(readCode(showCode(c)), c); assert.equal(readCode(`번호는 ${showCode(c).toLowerCase()} 이에요. 하루 안에`), c); assert.equal(readCode(`  ${c} `), c);
  for (const bad of ['', null, 'ABC', 'ABCD-EFG0', 'ABCDEFGHJ']) assert.equal(readCode(bad), null);
});

test('소식에는 날짜와 부위만 들어간다', () => {
  const n = doneNews('A', DAY, [item('sq', 4), item('row', 2), item('run'), item('curl'), item('bench')], catalog);
  assert.deepEqual(n, { uid: 'A', kind: 'done', date: DAY, parts: ['하체', '등', '이두'], run: true });
  assert.equal(doneNews('A', DAY, [item('sq', 2, { ok: 0 })], catalog), null);
});

test('기록이 바뀌면 소식도 맞춰지고, 연결하기 전 운동은 올리지 않는다', async () => {
  const over = day => day.items, days = { '2026-12-20': { items: [item('row')] }, [DAY]: { items: [item('sq')] } }, args = { days, catalog, uid: 'A', since: DAY, today: DAY, overItems: over };
  const want = wantedNews(args); assert.deepEqual(Object.keys(want), [`${DAY}_done_A`]);
  let have = {}; const go = w => { const { put, del } = newsDiff({ have, want: w, uid: 'A', since: DAY, today: DAY }); for (const n of put) have[`${n.date}_${n.kind}_A`] = n; for (const id of del) delete have[id]; return [put.length, del.length]; };
  assert.deepEqual(go(want), [1, 0]); assert.deepEqual(go(want), [0, 0]);
  days[DAY].items.push(item('row', 3)); assert.deepEqual(go(wantedNews(args)), [1, 0]); assert.deepEqual(have[`${DAY}_done_A`].parts, ['등', '하체']);
  have[`${DAY}_done_B`] = { uid: 'B', kind: 'done', date: DAY, parts: [], run: true }; have[`${DAY}_cheer_A`] = { uid: 'A', kind: 'cheer', date: DAY };
  delete days[DAY]; assert.deepEqual(go(wantedNews(args)), [0, 1]); assert.deepEqual(Object.keys(have), [`${DAY}_done_B`, `${DAY}_cheer_A`]); // 상대 소식과 응원은 그대로
});
