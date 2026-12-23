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
