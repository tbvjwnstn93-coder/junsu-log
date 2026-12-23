import test from 'node:test';
import assert from 'node:assert/strict';
import { W } from '../src/ui/friend-words.js';
import { today } from '../src/ui/state.js';
import { doneNews, newCode, newsDiff, partWords, readCode, showCode, wantedNews } from '../src/lib/friend.js';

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

test('초대 문구는 통째로 읽고 긴 번호의 일부는 잘라 읽지 않는다', () => {
  const code = 'ABCD2345';
  assert.equal(readCode(`${W.inviteText}\n초대 번호 ${showCode(code)}\n하루 안에 한 번만 쓸 수 있어요.`), code);
  assert.equal(readCode('초대 번호 abcd - 2345입니다.'), code);
  for (const text of ['XABCD-2345', 'ABCD-23456', '초대 번호 ABCD-2345Z', 'abcd-2345-6']) assert.equal(readCode(text), null);
});

test('최근 14일만 새로 올리고 14~60일 전에는 이미 게시한 내 운동만 수정하거나 내린다', () => {
  const today = '2026-06-15', since = '2026-04-01', uid = 'A';
  const fresh = '2026-06-02', prior = '2026-06-01', old = '2026-04-16', expired = '2026-04-15';
  const news = (date, who = uid) => ({ uid: who, kind: 'done', date, parts: ['가슴'], run: false });
  const have = {
    [`${prior}_done_A`]: news(prior), [`${old}_done_A`]: news(old), [`${expired}_done_A`]: news(expired),
    '2026-05-30_done_B': news('2026-05-30', 'B'), '2026-05-31_cheer_A': { uid, date: '2026-05-31', kind: 'cheer' },
  };
  const days = Object.fromEntries([fresh, prior, old, expired, '2026-05-30', '2026-05-31'].map(date => [date, { items: [item('row')] }]));
  const args = { days, catalog, uid, since, today, overItems: d => d.items, have };
  const update = () => newsDiff({ ...args, want: wantedNews(args) });
  assert.deepEqual(update().put.map(x => x.date).sort(), [old, prior, fresh]);
  assert.deepEqual(update().del, [`${expired}_done_A`]);
  delete days[prior]; delete days[old];
  assert.deepEqual(update().del.sort(), [expired, old, prior].map(date => `${date}_done_A`));
});

test('준비로 마친 유산소도 표시하되 미완료 시간과 준비 근력 세트는 보내지 않는다', () => {
  const cardio = { ex: 'run', sets: [{ t: 'warmup', ok: 1, sec: 600 }] }, warm = item('sq', 1, { t: 'warmup' });
  assert.deepEqual(doneNews('A', DAY, [warm, cardio], catalog), { uid: 'A', kind: 'done', date: DAY, parts: [], run: true });
  assert.deepEqual(doneNews('A', DAY, [item('row'), cardio], catalog).parts, ['등']);
  cardio.sets[0].ok = 0;
  assert.equal(doneNews('A', DAY, [warm, cardio], catalog), null);
});

test('부위가 생략된 유산소 소식도 읽고 대조할 수 있다', () => {
  const id = `${DAY}_done_A`, n = { uid: 'A', kind: 'done', date: DAY, run: true };
  assert.equal(partWords(n), '유산소');
  const args = { uid: 'A', today: DAY, since: DAY, have: { [id]: n }, want: { [id]: { ...n, parts: [] } } };
  assert.deepEqual(newsDiff(args), { put: [], del: [] });
});

test('첫 마감 전에는 기다리고 게시한 날의 추가 운동과 마지막 완료 취소를 반영한다', t => {
  const before = today.value, now = Date.parse(DAY + 'T10:00:00Z');
  t.after(() => { today.value = before; });
  today.value = DAY;
  const d = { items: [item('bench', 1, { at: now })] };
  const args = { days: { [DAY]: d }, catalog, uid: 'A', since: DAY, today: DAY, have: {} };
  const wanted = at => wantedNews({ ...args, overItems: (day, key, posted) => W.overItems(day, key, posted, at) });
  const id = `${DAY}_done_A`;
  assert.deepEqual(wanted(now), {});
  assert.equal(wanted(now + 3 * 3600e3 + 1)[id].parts[0], '가슴');
  d.runs = { 1: { end: now } };
  d.items.push({ ...item('row', 1, { at: now }), n: 2 });
  args.have = wanted(now);
  assert.deepEqual(args.have[id].parts, ['가슴']);
  assert.deepEqual(wanted(now)[id].parts, ['가슴', '등']);
  for (const it of d.items) it.sets[0].ok = 0;
  assert.deepEqual(newsDiff({ ...args, want: wanted(now) }), { put: [], del: [id] });
});

test('새 근력 종목이 기록보다 늦게 도착하면 그날의 소식을 부분 수정하거나 지우지 않는다', () => {
  const id = DAY + '_done_A', have = { [id]: { uid: 'A', kind: 'done', date: DAY, parts: ['가슴'], run: false } };
  const args = { uid: 'A', today: DAY, since: DAY, days: { [DAY]: { items: [item('row'), item('new')] } }, catalog, have, overItems: d => d.items };
  assert.deepEqual(newsDiff({ ...args, want: wantedNews(args) }), { put: [], del: [] });
  assert.deepEqual(wantedNews({ ...args, have: {} }), {});
  const want = wantedNews({ ...args, catalog: { ...catalog, new: { m: '어깨' } } });
  assert.deepEqual(newsDiff({ ...args, want }).put[0].parts, ['등', '어깨']);
});

test('가져온 종목의 임의 문자열은 친구에게 보내지 않는다', () => {
  const imported = { ...catalog, other: { m: 'unmapped' } };
  assert.equal(doneNews('A', DAY, [item('other')], imported), null);
  assert.deepEqual(doneNews('A', DAY, [item('other'), item('row')], imported).parts, ['등']);
});

test('잘못된 시작일, 다른 사람의 문서와 재등록할 수 없는 오래된 소식은 건드리지 않는다', () => {
  const old = '2026-12-09', id = old + '_done_A';
  const note = doneNews('A', old, [item('row')], catalog);
  const args = { uid: 'A', today: DAY, since: '2026-11-01', want: { [id]: note }, have: {} };
  const empty = { put: [], del: [] };
  assert.deepEqual(newsDiff(args), empty);
  assert.deepEqual(newsDiff({ ...args, have: { [id]: { ...note, uid: 'B', parts: [] } } }), empty);
  for (const since of [null, '2026-12-32', '2026-12-25']) {
    assert.deepEqual(newsDiff({ ...args, since, have: args.want, want: {} }), empty);
  }
});
