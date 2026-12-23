import test from 'node:test';
import assert from 'node:assert/strict';
import { asDay, isClosed, itemGym, nextRun, openRun, runMeta, runTimes, sessions, setRun, tidyRuns } from '../src/lib/sessions.js';
import { dayMuscles, dayStats, emptyDay, isBlank, isVoid } from '../src/lib/workout.js';
import { buildHistory, lastRecord } from '../src/lib/history.js';
import { allRecords, recordCount } from '../src/lib/records.js';
import { exportText } from '../src/lib/export-text.js';
import { compareSets, sameRunBefore } from '../src/lib/finish.js';
import { weeklySets } from '../src/lib/weekly.js';
import { catalog, set } from './fixtures.mjs';

const D = '2026-12-23', H = 3600e3, noon = Date.parse(`${D}T03:00:00Z`);
const at = (ms, s) => ({ ...s, at: noon + ms });
// 아침에 등과 이두 대신 벤치, 저녁에 로우와 트레드밀
const twice = () => ({
  date: D, gym: 'g1', memo: '아침 메모',
  items: [
    { k: 'a', ex: 'bench', sets: [at(0, set(60, 10)), at(10 * 6e4, set(60, 9)), at(20 * 6e4, set(60, 8))] },
    { k: 'b', ex: 'row', n: 2, sets: [at(8 * H, set(80, 10)), at(8 * H + 15 * 6e4, set(80, 9)), at(8 * H + 30 * 6e4, set(80, 8))] },
    { k: 'c', ex: 'run', n: 2, sets: [at(8 * H + 50 * 6e4, { sec: 1200, km: 2.5, eff: 3, ok: 1 })] },
  ],
  runs: { 1: { end: noon + 21 * 6e4 }, 2: { gym: 'g2', memo: '저녁 메모' } },
});

test('예전 기록(회차 없음)은 한 번 한 날로 읽힌다', () => {
  const old = { date: D, gym: 'g1', memo: '메모', items: [{ k: 'a', ex: 'bench', sets: [set(60, 10)] }] };
  assert.deepEqual(sessions(old).map(s => [s.n, s.nth, s.gym, s.memo, s.end, s.items.length]), [[1, 1, 'g1', '메모', null, 1]]);
  assert.deepEqual(sessions(undefined), []);
  assert.deepEqual(sessions(emptyDay(D)), []);
  assert.equal(nextRun(emptyDay(D)), 1); assert.equal(nextRun(old), 2);
});

test('회차마다 헬스장, 메모, 시간이 따로다', () => {
  const day = twice(), [a, b] = sessions(day);
  assert.deepEqual([a.gym, a.memo, b.gym, b.memo], ['g1', '아침 메모', 'g2', '저녁 메모']);
  assert.equal(itemGym(day, day.items[1]), 'g2');
  assert.equal(runTimes(b).to - runTimes(b).from, 50 * 6e4);
  assert.deepEqual(dayStats(asDay(day, a)), { exercises: 1, sets: 3, volume: 1620, minutes: 0, km: 0, span: 20 });
  // 하루 합계: 회차 사이 일곱 시간은 운동 시간에 넣지 않고, 유산소는 세트로 세지 않는다
  assert.deepEqual(dayStats(day), { exercises: 3, sets: 6, volume: 1620 + 2160, minutes: 20, km: 2.5, span: 70 });
  setRun(day, 1, { gym: null, memo: '바꿈' }); setRun(day, 2, { memo: '', gym: 'g1' }); setRun(day, 3, { gym: 'g2' });
  assert.deepEqual([day.gym, day.memo, day.runs[2], day.runs[3]], [null, '바꿈', { gym: 'g1' }, { gym: 'g2' }]);
  setRun(day, 3, { gym: null }); assert.equal(day.runs[3], undefined);
});

test('끝난 운동과 하는 중인 운동을 가른다', () => {
  const day = twice(), [a, b] = sessions(day), just = noon + 9 * H;
  assert.equal(isClosed(a, D, D, just), true, '마치기를 눌렀다');
  assert.equal(isClosed(b, D, D, just), false, '방금까지 했다');
  assert.equal(openRun(day, D, D, just), 2);
  assert.equal(isClosed(b, D, D, noon + 12 * H), true, '마지막 세트에서 세 시간이 지났다');
  assert.equal(openRun(day, D, D, noon + 12 * H), null);
  assert.equal(openRun(day, D, '2026-12-24', noon + 30 * H), null, '지난날은 끝난 것');
  assert.equal(openRun(undefined, D, D, just), 1);
  const plan = { date: D, gym: null, memo: '', items: [{ k: 'x', ex: 'bench', sets: [{ w: 60, r: 10, ok: 0 }] }] };
  assert.equal(openRun(plan, D, D, noon + 20 * H), 1, '짜 두기만 한 것은 시간이 지나도 열려 있다');
  assert.equal(openRun(plan, D, '2026-12-24', noon + 40 * H), 1);
  const noted = { date: D, gym: null, memo: '쉬는 날', items: [] };
  assert.equal(openRun(noted, D, D, just), 1); assert.equal(openRun(noted, D, '2026-12-24', just + 24 * H), null);
});

test('빈 회차는 남지 않고, 메모나 헬스장이 있으면 그날을 지우지 않는다', () => {
  const day = twice(); day.items = day.items.filter(it => it.k === 'a'); tidyRuns(day);
  assert.deepEqual(day.runs, { 1: { end: noon + 21 * 6e4 }, 2: { gym: 'g2', memo: '저녁 메모' } });
  setRun(day, 2, { gym: null, memo: '' }); day.items = []; tidyRuns(day);
  assert.equal(day.runs, undefined);
  assert.equal(isVoid({ date: D, gym: null, memo: '', items: [], runs: { 2: { gym: 'g2' } } }), false);
  assert.equal(isBlank({ date: D, gym: null, memo: '', items: [], runs: { 2: { memo: '저녁' } } }), false);
  assert.equal(isVoid({ date: D, gym: null, memo: '', items: [] }), true);
});

test('집계와 떡상은 하루를 통째로 본다', () => {
  const day = twice(), days = { '2026-12-20': { date: '2026-12-20', gym: 'g2', memo: '', items: [{ k: 'p', ex: 'row', sets: [set(70, 10)] }] }, [D]: day };
  assert.deepEqual(dayMuscles(day, catalog), [{ m: '가슴', sets: 3 }, { m: '등', sets: 3 }, { m: '유산소', sets: 1 }]);
  const h = buildHistory(days);
  assert.equal(h.row[0].gym, 'g2'); assert.equal(h.bench[0].gym, 'g1');
  assert.equal(lastRecord(h, 'row', D, 'g2').date, '2026-12-20');
  assert.equal(recordCount(allRecords(days, catalog)[D]), 1);
  const w = weeklySets(days, catalog, D);
  assert.deepEqual(w.main, { 등: 4, 가슴: 3 }); assert.deepEqual(w.cardio, { times: 1, minutes: 20, km: 2.5 }); assert.equal(w.workouts, 2);
});

test('트레이닝 로그로 보내는 글은 회차마다 나뉜다', () => {
  const day = twice(), first = exportText(day, catalog, 1), second = exportText(day, catalog, 2);
  assert.match(first, /^2026-12-23 운동 기록\n■ 2026-12-23\n\[1회차\]\n운동시간: 20분\n총 세트: 3세트\n\n바벨 벤치프레스 \(가슴\)/);
  assert.match(second, /\[2회차\]\n운동시간: 50분\n총 세트: 3세트/);
  assert.match(second, /메모: 트레드밀 20분, 2\.5km, 힘들게 \/ 저녁 메모$/); assert.doesNotMatch(first, /트레드밀|저녁/);
  // 유산소만 한 회차는 혼자 보낼 수 없어서 그날 마지막 근력 회차에 함께 적힌다
  const alone = twice(); alone.items[1].n = 1; delete alone.items[1].n;
  assert.match(exportText(alone, catalog, 1), /총 세트: 6세트[\s\S]*메모: 트레드밀 20분, 2\.5km, 힘들게 \/ 아침 메모$/);
  // 한 번만 한 날은 예전과 똑같다
  const one = { ...twice(), items: [twice().items[0]], runs: undefined };
  assert.equal(exportText(one, catalog, 1), exportText(one, catalog));
  assert.doesNotMatch(exportText(one, catalog, 1), /회차/);
});

test('지난 같은 부위 운동은 회차끼리 견준다', () => {
  const day = twice(), days = { '2026-12-20': { date: '2026-12-20', gym: 'g2', memo: '', items: [{ k: 'p', ex: 'row', sets: [set(70, 10)] }] }, '2026-12-21': { date: '2026-12-21', gym: null, memo: '', items: [{ k: 'q', ex: 'run', sets: [{ sec: 900, km: 2, ok: 1 }] }] }, [D]: day };
  assert.deepEqual([sameRunBefore(days, catalog, D, 2).date, sameRunBefore(days, catalog, D, 2).stats.sets], ['2026-12-20', 1]);
  assert.equal(sameRunBefore(days, catalog, D, 1), null);
  day.items.push({ k: 'd', ex: 'bench', n: 3, sets: [set(60, 12)] });
  assert.equal(sameRunBefore(days, catalog, D, 3).date, D, '같은 날 앞 회차도 지난번이 된다');
  assert.deepEqual(compareSets([{ sec: 1200, km: 2.5, ok: 1 }], [{ sec: 600, ok: 1 }, { sec: 300, ok: 1 }]), { dir: 1, text: '+5분' });
  assert.deepEqual(compareSets([{ sec: 1200, km: 2.5, ok: 1 }], [{ sec: 1200, km: 2, ok: 1 }]), { dir: 1, text: '+0.5km' });
});

test('회차가 있는 하루도 서버에 다녀오면 그대로다', async () => {
  const { makeDayWriter, sameDay, fingerprint } = await import('../src/data/day-writer.js');
  const docs = new Map(), request = async (url, o) => {
    const body = JSON.parse(o.body);
    const out = url.endsWith(':batchGet') ? body.documents.map(n => (docs.has(n) ? { found: { name: n, fields: docs.get(n), updateTime: 't' } } : { missing: n }))
      : (body.writes.forEach(w => docs.set(w.update.name, JSON.parse(JSON.stringify(w.update.fields)))), { writeResults: body.writes.map(() => ({})) });
    return { ok: true, json: async () => out };
  };
  const write = makeDayWriter('p', 'u', async () => 't', request), day = { ...twice(), at: 1 };
  assert.deepEqual((await write({ [D]: day }, {})).conflicts, {});
  // 같은 기록을 바탕으로 이어 쓰면 충돌로 보지 않는다(키 순서가 달라도)
  const same = JSON.parse(JSON.stringify(day)); same.runs = { 2: same.runs[2], 1: same.runs[1] };
  assert.equal(sameDay(day, same), true); assert.equal(fingerprint(day), fingerprint(same));
  const next = structuredClone(day); setRun(next, 2, { end: noon + 9 * H }); next.at = 2;
  assert.deepEqual((await write({ [D]: next }, { [D]: same })).conflicts, {});
  assert.match(JSON.stringify([...docs.values()][0]), /"runs":\{"mapValue"/);
});
