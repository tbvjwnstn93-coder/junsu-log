import test from 'node:test';
import assert from 'node:assert/strict';
import { openBoard } from '../src/data/board.js';

const code = 'ABCDEFGH', board = 'boards/' + code, news = board + '/news', invite = 'invites/' + code;
const cached = { fromCache: true }, pending = { hasPendingWrites: true };
const doc = (data, metadata = {}) => ({ metadata, exists: () => data != null, data: () => data });
const feed = (ids, metadata = {}) => ({ metadata, docs: ids.map(id => ({ id, data: () => ({ id }) })) });
const path = (_, ...parts) => parts.join('/');
const head = { members: ['A', 'B'], names: { A: '떡', B: '당근' }, since: '2099-01-01' };

// 초대 번호와 게시판을 모의 구독한다. 각 알림의 도착 순서와 서버 확인 여부를 직접 바꿀 수 있다.
function mockBoard(onRead) {
  const subs = new Map(), ref = path => subs.get(path);
  const fb = {
    doc: path, collection: path,
    onSnapshot(key, options, receive, fail) {
      assert.equal(options.includeMetadataChanges, true);
      subs.set(key, { receive, fail });
      onRead?.(key, receive, fail);
      return () => subs.delete(key);
    },
  };
  return { api: openBoard({ fb, db: {}, uid: 'B' }, () => 1), fb, subs, ref };
}

test('초대 번호를 확인할 때 캐시와 쓰기 중인 응답은 건너뛰고 서버 응답 뒤 구독을 끝낸다', async () => {
  const { api, subs, ref } = mockBoard();
  const result = api.peek(code), send = ref(invite).receive;
  send(doc(null, cached));
  send(doc(null, pending));
  send(doc({ by: 'A', name: '떡', until: new Date(500) }));
  assert.deepEqual(await result, { by: 'A', name: '떡' });
  assert.equal(subs.size, 0);
});

test('초대 번호 읽기에 실패하거나 시간이 초과되어도 구독을 끝낸다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { api, subs, ref } = mockBoard();
  const failed = api.peek(code);
  ref(invite).fail({ code: 'permission-denied' });
  await assert.rejects(failed, { code: 'permission-denied' });
  assert.equal(subs.size, 0);
  const timeout = api.peek(code);
  t.mock.timers.tick(12000);
  await assert.rejects(timeout, { code: 'offline' });
  assert.equal(subs.size, 0);
});

test('게시판과 소식이 모두 서버에서 확인되어야 동기화하고, 삭제도 확정된 경우에만 알린다', () => {
  const { api, subs, ref } = mockBoard(), seen = [];
  const stop = api.watch(code, data => seen.push(data));
  const send = ref(board).receive, last = () => seen.at(-1);
  send(doc(head, pending));
  assert.equal(subs.has(news), false);
  send(doc(head, cached));
  const original = ref(news).receive;
  original(feed(['a']));
  assert.equal(last().live, false);
  send(doc(head)); assert.equal(last().live, true);
  original(feed([], pending)); assert.equal(last().live, false);
  assert.deepEqual(Object.keys(last().news), ['a']);
  original(feed(['a'], cached)); assert.equal(last().live, false);
  original(feed(['a'])); assert.equal(last().live, true);
  send(doc(null, pending)); assert.equal(last().live, false);
  original(feed([])); assert.equal(last().live, false);
  send(doc(null, cached)); assert.ok(!seen.includes(null));
  send(doc(head)); assert.equal(last().live, true);
  send(doc(null)); assert.equal(last(), null);
  assert.equal(subs.has(news), false);
  send(doc(head)); ref(news).receive(feed(['b']));
  original(feed(['a'])); assert.deepEqual(Object.keys(last().news), ['b']);
  stop(); assert.equal(subs.size, 0);
});

test('여러 묶음 중간에 끊기면 게시판을 유지하고 재시도할 때 서버에 남은 소식과 새 소식을 모두 지운다', async () => {
  const ids = new Set(Array.from({ length: 60 }, (_, i) => String(i)));
  let connected = true, calls = 0;
  const { api, fb, subs } = mockBoard((key, receive) => {
    if (key === board) return receive(doc(connected ? head : null));
    assert.equal(key, news);
    receive(feed([], cached)); receive(feed([], pending)); receive(feed([...ids]));
  });
  fb.writeBatch = () => {
    const deletes = [];
    return { delete(key) { deletes.push(key); }, async commit() {
      calls++;
      if (calls === 2) throw Object.assign(new Error(), { code: 'unavailable' });
      assert.ok(deletes.filter(k => k !== board).length <= 20);
      for (const key of deletes) {
        if (key === board) { assert.equal(ids.size, 0); connected = false; }
        else assert.ok(ids.delete(key.slice(news.length + 1)));
      }
      if (calls === 3) ids.add('late');
    } };
  };
  await assert.rejects(api.leave(code, ['0']), { code: 'unavailable' }); // 예전 호출자가 넘긴 불완전한 목록
  assert.equal(connected, true); assert.equal(ids.size, 40);
  await api.leave(code);
  assert.equal(connected, false); assert.equal(ids.size, 0);
  const before = calls;
  await api.leave(code);
  assert.equal(calls, before); assert.equal(subs.size, 0);
});

test('서버 소식을 읽지 못하면 게시판 삭제를 시도하지 않는다', async () => {
  const { api, fb, subs } = mockBoard((key, receive, fail) => key === board ? receive(doc(head)) : fail({ code: 'permission-denied' }));
  fb.writeBatch = () => assert.fail('삭제 시도');
  await assert.rejects(api.leave(code, []), { code: 'permission-denied' });
  assert.equal(subs.size, 0);
});
