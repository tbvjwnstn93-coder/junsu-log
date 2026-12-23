import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as tick } from 'node:timers/promises';
import * as S from '../src/data/store.js';
import { listen, disconnect } from '../src/data/cloud.js';
import { door } from '../src/data/friend-door.js';
import * as F from '../src/ui/friend-link.js';
import { demo, user, today, hush, toast } from '../src/ui/state.js';
import { makeBackup, readBundle, mergePlan } from '../src/lib/bundle.js';
import { catalog, day, set } from './fixtures.mjs';

const code = 'ABCDEFGH', other = 'QRSTUVWX', date = '2099-06-08', done = date + '_done_me';
const head = { members: ['me', 'peer'], names: { me: '떡', peer: '친구' }, since: date };
const record = day(date, [['bench', [set(40, 10)]]], { runs: { 1: { end: 100 } } });
const doc = (data, metadata = {}) => ({ metadata, exists: () => !!data, data: () => data });
const news = (data = {}, metadata = {}) => ({ metadata, docs: Object.entries(data).map(([id, d]) => ({ id, data: () => d })) });
const path = (_, ...p) => p.join('/');
const linked = { code, on: 1 };
const denied = Object.assign(new Error(), { code: 'permission-denied' });
function setup(t, friend = linked) {
  user.value = { uid: 'first' };
  today.value = date;
  S.restore({ settings: { friend } });
  const calls = [], listeners = new Map();
  const fb = {
    doc: path, collection: path,
    onSnapshot(ref, opts, send, fail) {
      listeners.set(ref, { send, fail });
      return () => listeners.delete(ref);
    },
    async setDoc(ref, data) { calls.push(['set', ref, data]); },
    async deleteDoc(ref) { calls.push(['del', ref]); },
  };
  t.mock.method(door, 'open', async () => ({ fb, db: {}, uid: 'me' }));
  t.mock.method(door, 'out', async () => {});
  t.after(async () => {
    disconnect(); await F.forget(); S.resetStore(); user.value = null; demo.value = false; hush();
  });
  return { calls, fb, listeners, async watch() {
    const stop = F.watchLink();
    t.after(stop);
    await tick();
    listeners.get('boards/' + code).send(doc(head));
    return listeners.get('boards/' + code + '/news').send;
  } };
}

test('초대 또는 수락 응답이 로그아웃 뒤 도착하면 새 계정의 설정에 쓰지 않는다', async t => {
  const { fb } = setup(t, null);
  for (const request of [() => F.invite('떡'), () => F.accept(code, { name: '친구', by: 'peer' }, '떡')]) {
    const pending = Promise.withResolvers();
    fb.setDoc = () => pending.promise;
    const action = request();
    await tick();
    await F.forget();
    S.resetStore();
    user.value = { uid: 'next' };
    pending.resolve();
    await assert.rejects(action, { code: 'changed' });
    assert.equal(F.link.value, null);
    assert.equal(S.status.value.unsynced ?? 0, 0);
  }
});

test('초대 취소는 서버가 확인할 때만 설정에서 지우고 실패한 번호는 다시 취소할 수 있다', async t => {
  const { fb } = setup(t, { code, until: Date.now() + 10000 });
  fb.deleteDoc = async () => { throw denied; };
  await assert.rejects(F.cancel(), { code: 'permission-denied' });
  assert.equal(F.link.value.code, code);
  const wait = Promise.withResolvers();
  fb.deleteDoc = () => wait.promise;
  const task = F.cancel();
  await tick();
  assert.equal(F.link.value.code, code);
  wait.resolve();
  await task;
  assert.equal(F.link.value, null);
});

test('로그인이 없거나 삭제를 거절당하면 연결을 유지하고 완료라고 알리지 않는다', async t => {
  const { fb } = setup(t);
  door.open.mock.mockImplementationOnce(async () => null);
  await assert.rejects(F.leave(), { code: 'login' });
  assert.ok(F.needLogin.value);
  fb.onSnapshot = (ref, opts, cb, fail) => { fail(denied); return () => {}; };
  await assert.rejects(F.leave(), { code: 'permission-denied' });
  assert.deepEqual(F.link.value, linked);
  assert.equal(toast.value, null);
});

test('연결 번호가 바뀌면 이전 친구의 이름, 늦은 소식과 삭제 요청을 다음 게시판에 넘기지 않는다', async t => {
  const { watch, calls } = setup(t);
  const emit = await watch();
  const data = news({ [done]: { uid: 'me', kind: 'done', date, parts: ['등'], run: false } });
  emit(data);
  assert.equal(F.view.value.name, '친구');
  S.status.value = { ready: true, online: true, friendReady: true };
  S.receiveMeta('settings', { friend: { code: other, on: 1 } });
  assert.equal(F.view.value, null);
  emit(data); F.sync();
  assert.equal(F.board.value, undefined);
  assert.deepEqual(calls, []);
});

test('운동, 설정, 종목이 모두 도착하기 전에는 이미 보낸 소식을 지우지 않는다', async t => {
  const { watch, calls } = setup(t);
  const emit = await watch();
  emit(news({ [done]: { uid: 'me', kind: 'done', date, parts: ['가슴'], run: false } }));
  const streams = {};
  listen({ doc: path, collection: path, onSnapshot(ref, opts, send) {
    streams[ref.split('/').at(-1)] = send;
    return () => {};
  } }, {}, 'first');
  const batch = (days, metadata = {}) => ({ ...news(days, metadata), docChanges: () => [] });
  streams.days(batch({ [date]: record }));
  streams.settings(doc({ friend: linked }));
  F.sync(); assert.deepEqual(calls, []);
  streams.catalog(doc({ items: {} }, { fromCache: true }));
  F.sync(); assert.deepEqual(calls, []);
  streams.catalog(doc({ items: catalog }));
  assert.equal(S.status.value.friendReady, true);
  F.sync(); assert.deepEqual(calls, []);
  streams.days(batch({}, { hasPendingWrites: true }));
  S.receiveDays([{ date, day: null }], { authoritative: true });
  F.sync(); assert.deepEqual(calls, []);
  streams.days(batch({}));
  F.sync(); F.sync();
  assert.deepEqual(calls, [['del', 'boards/' + code + '/news/' + done]]);
});

test('친구에게 마친 운동의 요약만 보낸다. 연결 해제 중에는 지운 소식을 되살리지 않는다', async t => {
  const { watch, calls, fb } = setup(t);
  const emit = await watch();
  S.restore({ days: { [date]: record }, settings: { friend: linked }, catalog });
  S.status.value = { ready: true, online: true, friendReady: true };
  emit(news());
  F.sync();
  assert.deepEqual(calls, [['set', 'boards/' + code + '/news/' + done, { uid: 'me', kind: 'done', date, parts: ['가슴'], run: false }]]);
  const wait = Promise.withResolvers();
  fb.onSnapshot = (ref, opts, cb) => { cb(ref.endsWith('/news') ? news() : doc(head)); return () => {}; };
  fb.writeBatch = () => ({ delete() {}, commit: () => wait.promise });
  const task = F.leave();
  await tick();
  emit(news()); F.sync(Date.now() + 90000);
  assert.equal(calls.length, 1);
  assert.equal(F.link.value.code, code);
  wait.resolve(); await task;
  assert.equal(F.link.value, null);
  assert.equal(S.days.value[date], record);
});

test('새 백업에는 초대 번호를 넣지 않고 예전 백업으로 덮어써도 지금 연결을 유지한다', () => {
  const original = { settings: { friend: { code, until: 1 }, rest: 60 }, days: {}, routines: {}, catalog: {} };
  const backup = makeBackup(original);
  assert.deepEqual(backup.settings, { rest: 60 });
  assert.equal(original.settings.friend.code, code);
  const current = { ...original, settings: { friend: { code: other, on: 1 } } };
  const old = readBundle({ ...backup, settings: original.settings });
  assert.deepEqual(mergePlan(current, old, { overwrite: true }).settings, { rest: 60 });
});

test('초대는 서버가 확인한 뒤에 수락으로 전환하고, 같은 연결은 설정 변경 후에도 응원을 한 번만 보낸다', async t => {
  const { watch, calls, fb } = setup(t, { code, until: Date.now() + 3600e3 });
  const emit = await watch();
  S.status.value = { ready: true, online: true, friendReady: true };
  emit(news({}, { fromCache: true }));
  assert.equal(F.link.value.on, undefined);
  assert.deepEqual(calls, []);
  emit(news());
  assert.deepEqual(F.link.value, linked);
  S.saveSettings({ rest: 90 });
  assert.equal(F.view.value.name, '친구');
  assert.deepEqual(calls, [['del', 'invites/' + code]]);
  const sent = { uid: 'me', kind: 'cheer', date };
  const wait = Promise.withResolvers();
  fb.setDoc = (key, value) => { calls.push(['set', key, value]); return wait.promise; };
  const first = F.cheer();
  await F.cheer();
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1], ['set', 'boards/' + code + '/news/' + date + '_cheer_me', sent]);
  wait.resolve(); await first;
  emit(news({ [date + '_cheer_me']: sent }));
  await F.cheer();
  assert.equal(calls.length, 2);
});

test('데모에서는 로그인이나 게시판을 열지 않고, 실시간 연결이 사라지면 이전 응답을 무시한다', async t => {
  const { watch, calls } = setup(t);
  demo.value = true;
  assert.equal(F.watchLink(), undefined);
  await assert.rejects(F.invite('떡'), { code: 'changed' });
  assert.equal(door.open.mock.callCount(), 0);
  demo.value = false;
  const emit = await watch();
  emit(news());
  assert.ok(F.view.value);
  user.value = null;
  emit(news());
  await F.cheer();
  assert.equal(F.view.value, null);
  assert.deepEqual(calls, []);
});

test('기기에 남은 옛 게시판의 삭제가 서버의 새 연결을 덮어쓰지 않는다', async t => {
  const { watch, listeners } = setup(t);
  await watch();
  listeners.get('boards/' + code).send(doc(null));
  F.sync();
  assert.deepEqual(F.link.value, linked);
  assert.equal(S.status.value.unsynced, 0);
  const next = { code: other, on: 1 };
  S.receiveMeta('settings', { friend: next });
  S.status.value = { ready: true, online: true, friendReady: true };
  F.sync();
  assert.deepEqual(F.link.value, next);
  assert.equal(toast.value, null);
});

test('같은 번호의 삭제는 내 설정 확인 후 게시판 알림이 다시 오지 않아도 반영한다', async t => {
  const { watch, listeners } = setup(t);
  const emit = await watch();
  emit(news());
  listeners.get('boards/' + code).send(doc(null));
  assert.equal(F.view.value, null);
  assert.equal(S.status.value.unsynced, 0);
  S.receiveMeta('settings', { friend: linked });
  S.status.value = { ready: true, online: true, friendReady: true };
  F.sync();
  assert.equal(F.link.value, null);
  assert.equal(S.status.value.unsynced, 1);
});

test('옛 초대가 수락돼도 내 설정을 확인하기 전에는 연결을 저장하거나 번호를 지우지 않는다', async t => {
  const { watch, calls } = setup(t, { code, until: Date.now() + 60000 });
  const emit = await watch();
  emit(news());
  F.sync();
  assert.deepEqual(calls, []);
  assert.equal(F.link.value.on, undefined);
  S.receiveMeta('settings', { friend: null });
  S.status.value = { ready: true, online: true, friendReady: true };
  F.sync();
  assert.deepEqual(calls, []);
  assert.equal(F.link.value, null);
});

test('아직 수락 전이라 비어 있던 게시판으로 다른 기기의 수락을 취소하지 않는다', async t => {
  const { listeners, calls } = setup(t, { code, until: Date.now() + 60000 });
  t.after(F.watchLink());
  await tick();
  const send = listeners.get('boards/' + code).send;
  send(doc(null));
  S.receiveMeta('settings', { friend: linked });
  S.status.value = { ready: true, online: true, friendReady: true };
  F.sync();
  assert.deepEqual(F.link.value, linked);
  send(doc(head));
  listeners.get('boards/' + code + '/news').send(news());
  assert.equal(F.view.value.name, '친구');
  assert.deepEqual(calls, []);
});

test('수락 확인이 먼저 와도 같은 초대의 설정이 확인되면 한 번만 연결한다', async t => {
  const { watch, calls } = setup(t, { code, until: Date.now() + 60000 });
  const emit = await watch();
  emit(news()); F.sync();
  assert.equal(F.link.value.on, undefined);
  S.status.value = { ready: true, online: true, friendReady: true };
  F.sync(); F.sync();
  assert.deepEqual(F.link.value, linked);
  assert.deepEqual(calls, [['del', 'invites/' + code]]);
});

test('기존 초대가 연결로 바뀌면 늦게 끝난 새 초대나 다른 번호 수락으로 덮지 않는다', async t => {
  const { fb } = setup(t, { code, until: 1 });
  for (const run of [() => F.invite('떡'), () => F.accept(other, { by: 'peer', name: '친구' }, '떡')]) {
    S.receiveMeta('settings', { friend: { code, until: 1 } });
    const pending = Promise.withResolvers();
    fb.setDoc = () => pending.promise;
    const task = run();
    await tick();
    S.receiveMeta('settings', { friend: linked });
    pending.resolve();
    await assert.rejects(task, { code: 'changed' });
    assert.deepEqual(F.link.value, linked);
    assert.equal(S.status.value.unsynced, 0);
  }
});

test('서버 확인 전 임시 설정으로 뽑기를 열거나 기존 추첨 기록을 지우지 않는다', t => {
  setup(t);
  const streams = {};
  listen({ doc: path, collection: path, onSnapshot(ref, opts, send) {
    streams[ref.split('/').at(-1)] = send;
    return () => {};
  } }, {}, 'first');
  const key = 'pull_v2_000000001_2026-12-24', pull = [{ id: 'fox', at: '2026-12-24' }];
  streams.settings(doc({ rest: 60 }, { fromCache: false, hasPendingWrites: true }));
  assert.ok(!S.status.value.settled);
  streams.settings(doc({ [key]: pull }));
  assert.equal(S.status.value.settled, true);
  streams.settings(doc({ rest: 90 }, { fromCache: true }));
  assert.deepEqual(S.saved.value[key], pull);
  streams.settings(doc({ rest: 90 }, { hasPendingWrites: true }));
  assert.deepEqual(S.saved.value[key], pull);
  streams.settings(doc({ rest: 90 }));
  assert.equal(S.saved.value[key], undefined);
});

const ready = { ready: true, online: true, friendReady: true };
test('저장 대기, 충돌, 미확인 게시판에서는 내 운동 소식도 지우지 않는다', async t => {
  const { watch, calls } = setup(t);
  const emit = await watch();
  const mine = { [done]: { uid: 'me', kind: 'done', date, parts: ['등'], run: false } };
  S.status.value = ready;
  emit(news(mine, { fromCache: true }));
  F.sync();
  emit(news(mine));
  for (const patch of [{ pending: 1 }, { unsynced: 1 }, { queued: true }, { writeError: 'offline' }, { friendReady: false }, { online: false }]) {
    S.status.value = { ...ready, ...patch };
    F.sync();
  }
  S.status.value = ready;
  S.conflicts.value = { [date]: null };
  F.sync();
  assert.deepEqual(calls, []);
  assert.equal(F.canSync(), false);
  S.conflicts.value = {};
  assert.equal(F.canSync(), true);
  assert.equal(F.boardUid(), 'me'); // 본계정 first와 게시판 계정 me는 다르다.
  F.sync();
  assert.deepEqual(calls, [['del', 'boards/' + code + '/news/' + done]]);
});

test('15일 전 운동 소식은 늦은 수정이 도착하기 전에 다른 기기가 삭제해도 살아나지 않는다', async t => {
  const { watch, calls, fb } = setup(t);
  const emit = await watch(), wait = Promise.withResolvers(), ref = 'boards/' + code + '/news/' + done;
  const cards = new Map([[ref, { uid: 'me', kind: 'done', date, parts: ['등'], run: false }]]);
  fb.writeBatch = () => {
    let key, value;
    return {
      update(k, v) { key = k; value = v; },
      async commit() {
        calls.push(['update', key, value]);
        await wait.promise;
        if (!cards.has(key)) throw new Error('not-found');
        cards.set(key, value);
      },
    };
  };
  S.restore({ settings: { friend: linked }, catalog, days: { [date]: record } });
  S.status.value = ready;
  today.value = '2099-06-23';
  emit(news({ [done]: cards.get(ref) }));
  F.sync();
  cards.delete(ref);
  wait.resolve(); await tick();
  assert.deepEqual(calls, [['update', ref, { uid: 'me', kind: 'done', date, parts: ['가슴'], run: false }]]);
  assert.equal(cards.size, 0);
  emit(news()); F.sync(Date.now() + 90000);
  assert.equal(calls.length, 1);
});

const announce = id => F.brag(id, old => id === 'space' && old === 'kick');
test('게시판이 열리기 전에 뽑은 라니는 저장이 끝나면 가장 좋은 한 마리만 알린다', async t => {
  const { watch, calls } = setup(t);
  S.status.value = ready;
  announce('kick');
  const emit = await watch();
  emit(news({}, { fromCache: true }));
  announce('space'); announce('kick');
  S.status.value = { ...ready, pending: 1 };
  emit(news()); F.sync();
  assert.deepEqual(calls, []);
  S.status.value = ready;
  F.sync(); await tick();
  emit(news()); F.sync(); announce('kick');
  assert.deepEqual(calls, [['set', 'boards/' + code + '/news/' + date + '_pull_me', { uid: 'me', kind: 'pull', date, rani: 'space' }]]);
});

test('먼저 보낸 별 넷의 전송이 끝나야 다음 별 다섯을 보내고 전송 거절 뒤 반복하지 않는다', async t => {
  const { watch, calls, fb } = setup(t);
  const emit = await watch(), wait = Promise.withResolvers();
  S.status.value = ready;
  emit(news());
  fb.setDoc = (_, data) => {
    calls.push(data.rani);
    if (data.rani === 'kick') return wait.promise;
    throw denied;
  };
  announce('kick'); announce('space');
  assert.deepEqual(calls, ['kick']);
  wait.resolve(); await tick();
  emit(news()); F.sync();
  assert.deepEqual(calls, ['kick', 'space']);
});

for (const change of ['날짜', '계정', '연결 번호']) test(change + ' 변경 뒤에는 대기하던 뽑기 소식을 보내지 않는다', async t => {
  const { watch, calls } = setup(t);
  const emit = await watch();
  S.status.value = ready;
  announce('space');
  if (change === '날짜') today.value = '2099-06-09';
  if (change === '계정') user.value = { uid: 'next' };
  if (change === '연결 번호') S.receiveMeta('settings', { friend: { code: other, on: 1 } });
  emit(news()); F.sync();
  assert.deepEqual(calls, []);
});

test('본계정은 그대로여도 게시판 로그인 계정이 바뀌면 소식과 대기하던 라니를 보내지 않는다', async t => {
  const { watch, calls, fb } = setup(t);
  const auth = { currentUser: { uid: 'me' } };
  door.open.mock.mockImplementationOnce(async () => ({ fb, db: {}, auth, uid: 'me' }));
  const emit = await watch();
  S.status.value = ready;
  announce('space');
  auth.currentUser = { uid: 'peer' };
  emit(news({ [done]: { uid: 'me', kind: 'done', date, parts: ['등'], run: false } }));
  F.sync();
  assert.equal(F.canSync(), false);
  assert.equal(F.view.value, null);
  assert.ok(F.needLogin.value);
  assert.deepEqual(calls, []);
});

test('한 주 목표는 동기화가 끝나면 목표만 바꾸고 새 별명은 덮어쓰지 않는다', async t => {
  const { watch, calls, fb } = setup(t);
  const emit = await watch();
  fb.setDoc = async (...args) => calls.push(args);
  emit(news());
  S.status.value = { ...ready, pending: 1 };
  await F.setGoal(8);
  assert.deepEqual(calls, []);
  S.status.value = ready;
  await F.setGoal(8);
  assert.deepEqual(calls, [['boards/' + code, { goal: 8 }, { mergeFields: ['goal'] }]]);
});
