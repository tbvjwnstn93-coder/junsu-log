import test from 'node:test';
import assert from 'node:assert/strict';
import { startDemo } from '../src/data/demo.js';
import { kv } from '../src/data/kv.js';
import { days, catalog, settings, resetStore } from '../src/data/store.js';

test('운동이 없는 데모를 다시 열어도 종목과 설정을 예시 데이터로 교체하지 않는다', async t => {
  t.after(resetStore);
  const saved = { days: {}, catalog: { sample: { id: 'sample' } }, settings: { rest: 90 } };
  t.mock.method(kv, 'get', async key => { assert.equal(key, 'state:demo'); return saved; });
  t.mock.method(kv, 'set', async () => {});
  for (const empty of [true, false]) {
    await startDemo({ empty });
    assert.equal(settings.value.rest, 90);
    assert.deepEqual(catalog.value, saved.catalog);
    assert.deepEqual(days.value, {});
  }
});

test('둘러보기 종료 시 다시 데모를 여는 주소 옵션만 지운다', async t => {
  const { endDemo } = await import('../src/data/demo.js');
  const deleted = [];
  t.mock.method(kv, 'del', async key => deleted.push(key));
  const url = new URL('https://example.org/log/?lang=ko&demo=empty#test');
  const history = { state: { depth: 0 }, replaceState(state, title, target) {
    assert.equal(state, this.state);
    url.href = target;
  } };
  await endDemo(url.href, history);
  assert.deepEqual(deleted, ['state:demo']);
  assert.equal(url.href, 'https://example.org/log/?lang=ko#test');
});

test('바꾸기나 탭 종료로 저장을 마쳐도 손대지 않은 데모가 다른 탭의 완료 세트를 덮지 않는다', async t => {
  t.after(resetStore);
  const { flush, updateDay } = await import('../src/data/store.js');
  const date = '2099-02-03';
  const record = ok => ({ date, items: [{ k: 'item', ex: 'sample', sets: [{ w: 10, r: 3, ok }] }] });
  let disk = { days: { [date]: record(0) } };
  t.mock.method(kv, 'get', async () => structuredClone(disk));
  t.mock.method(kv, 'set', async (key, data) => { disk = structuredClone(data); });
  await startDemo();
  disk.days[date] = record(1);
  await flush();
  assert.deepEqual(disk.days[date], record(1));
  await startDemo();
  updateDay(date, d => { d.memo = '수정'; });
  await flush();
  assert.equal(disk.days[date].memo, '수정');
  disk.days[date].memo = '다른 탭';
  await flush();
  assert.equal(disk.days[date].memo, '다른 탭');
});

test('데모 읽기 실패 때 예시로 덮지 않고 쓰기 실패 뒤에는 같은 설정도 재시도한다', async t => {
  t.after(resetStore);
  const { flush, saveSettings, status } = await import('../src/data/store.js');
  const get = t.mock.method(kv, 'get', async () => null);
  get.mock.mockImplementationOnce(async () => { throw new Error('read-failed'); });
  const set = t.mock.method(kv, 'set', async () => {});
  await startDemo();
  await flush();
  assert.equal(set.mock.callCount(), 0);
  assert.equal(status.value.cacheError, 'read-failed');
  await startDemo({ empty: true });
  set.mock.mockImplementation(async () => { throw new Error('write-failed'); });
  saveSettings({ rest: 90 });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(status.value.cacheError, 'write-failed');
  set.mock.mockImplementation(async () => {});
  await flush();
  assert.equal(status.value.cacheError, null);
  assert.equal(set.mock.calls.at(-1).arguments[1].settings.rest, 90);
});
