import { computed, signal, useEffect, useState } from '../../vendor/preact.js';
import { door } from '../data/friend-door.js';
import { openBoard, soon } from '../data/board.js';
import { catalog, days, saveSettings, settings, status } from '../data/store.js';
import { josa, newsDiff, newsId, readBoard, wantedNews } from '../lib/friend.js';
import { W } from './friend-words.js';
import { say, today, user } from './state.js';

export const link = computed(() => settings.value.friend ?? null);
const generation = signal(0);
// 로그인한 사람이나 번호가 바뀌면 이전 화면, 요청, 재시도 기록을 즉시 분리한다.
// 별명 등 다른 설정이 바뀌거나 같은 번호의 초대가 수락돼도 구독은 이어 간다.
const key = computed(() => JSON.stringify([user.value?.uid, link.value?.code, generation.value]));
const session = computed(() => {
  const [owner, code] = JSON.parse(key.value);
  return { owner, code, board: signal(undefined), login: signal(false), tried: new Map() };
});
const current = s => s === session.value && !!s.owner && door.works();
const fail = code => Object.assign(new Error(code), { code });
const check = s => { if (!current(s)) throw fail('changed'); };
export const board = computed(() => session.value.board.value);
export const needLogin = computed(() => session.value.login.value);
export const view = computed(() => {
  const s = session.value, b = board.value;
  return link.value?.on && b?.members?.includes(s.me) ? readBoard(b, s.me, today.value) : null;
});

const KEEP = `${W.prefix}:friend`;
function cache(s, b) {
  try {
    if (b) localStorage.setItem(KEEP, JSON.stringify({ owner: s.owner, code: s.code, me: s.me, board: { ...b, live: false } }));
    else localStorage.removeItem(KEEP);
  } catch { /* 기기 저장 없이도 쓸 수 있다 */ }
}
function recall(s) {
  try {
    const k = JSON.parse(localStorage.getItem(KEEP));
    if (k?.owner === s.owner && k.code === s.code && k.me === s.me && k.board?.members?.includes(s.me)) {
      s.board.value = { ...k.board, live: false };
    }
  } catch { /* 게시판에서 다시 받는다 */ }
}

async function open(s) {
  check(s);
  const d = await door.open();
  check(s);
  if (!d || (s.me && s.me !== d.uid)) {
    s.api = null; s.board.value = undefined; s.login.value = true;
    throw fail('login');
  }
  s.me = d.uid;
  return (s.api ??= openBoard(d));
}
export async function login() {
  const s = session.value;
  check(s);
  await door.signIn();
  check(s);
  generation.value++;
}
export async function forget() {
  cache(session.value, null);
  generation.value++;
  await door.out().catch(() => {});
}
function cut(s) {
  if (!current(s)) return;
  cache(s, null);
  saveSettings({ friend: null });
}
function heard(s, b) {
  if (!current(s)) return;
  if (b?.error === 'permission-denied' || (b?.members && !b.members.includes(s.me))) {
    s.board.value = undefined; s.login.value = true; s.api = null;
    return;
  }
  if (b?.error && s.board.value?.members) {
    s.board.value = { ...s.board.value, error: b.error, live: false };
    return;
  }
  // 초대 중에는 게시판이 없는 게 정상이다. 뒤늦게 수락 설정이 와도 삭제로 보지 않는다.
  s.board.value = b === null && !link.value.on ? undefined : b;
  if (b?.members && b.live) cache(s, b);
  reconcile(s, s.board.value);
}

function reconcile(s, b) {
  // 다른 기기에서 이미 새 번호로 바꿨을 수 있다. 옛 게시판이 먼저 응답해도
  // 내 설정이 확인된 뒤 같은 번호에 대해서만 삭제와 수락을 저장한다.
  if (!s.api || status.value.friendReady === false) return;
  if (b === null && link.value.on) {
    cut(s);
    say(s.leaving ? '연결을 끊었어요' : '친구와 이어진 것이 끊겼어요');
    return;
  }
  if (!b?.live || !b.members.includes(s.me)) return;
  if (!link.value.on) {
    saveSettings({ friend: { code: s.code, on: 1 } });
    s.api.cancel(s.code).catch(() => {});
    say(`${josa(readBoard(b, s.me, today.value).name, '과', '와')} 이어졌어요`);
    return;
  }
  return true;
}

// 운동과 종목, 연결 설정을 모두 확인할 때까지 부분 캐시를 게시판에 적용하지 않는다.
export function sync(now = Date.now()) {
  const s = session.value, b = board.value, st = status.value, uid = s.me;
  if (!current(s) || !s.code || s.leaving || !reconcile(s, b)) return;
  if (!st.ready || !st.online || st.error || st.queued || st.unsynced || st.writeError) return;
  const args = { have: b.news, uid, since: b.since, today: today.value };
  const want = wantedNews({ ...args, days: days.value, catalog: catalog.value, overItems: (day, date, posted) => W.overItems(day, date, posted, now) });
  const { put, del } = newsDiff({ ...args, want });
  const once = (id, body, run) => {
    const t = s.tried.get(id);
    if (t && t.body === body && now - t.at < 60e3) return;
    s.tried.set(id, { body, at: now });
    run().catch(() => {});
  };
  for (const n of put) once(newsId(n), JSON.stringify(n), () => s.api.put(s.code, n));
  for (const id of del) once(id, 'del', () => s.api.del(s.code, id));
}

export async function cheer() {
  const s = session.value;
  if (!view.value || view.value.sent || s.sending || s.leaving) return;
  if (!board.value.live || !s.api) { say('인터넷이 연결되면 보낼 수 있어요'); return; }
  s.sending = true;
  try {
    await soon(s.api.put(s.code, { uid: s.me, kind: 'cheer', date: today.value }));
    if (current(s)) say(`${W.cheerOut} 보냈어요`);
  } catch { if (current(s)) say('전송을 확인하지 못했어요. 잠시 뒤에 다시 확인해 주세요.'); }
  finally { s.sending = false; }
}
// 별 넷부터 뽑으면 자랑한다. 하루 한 장이라 더 좋은 라니가 나왔을 때만 바꾼다. 못 보내도 뽑은 것은 그대로다.
export function brag(id, better) {
  const s = session.value, b = board.value, old = b?.news?.[`${today.value}_pull_${s.me}`]?.rani;
  if (!current(s) || !link.value?.on || !b?.live || !s.api || s.leaving || (old && !better(old))) return;
  s.api.put(s.code, { uid: s.me, kind: 'pull', date: today.value, rani: id }).catch(() => {});
}
export async function setGoal(n) {
  const s = session.value, b = board.value;
  if (!current(s) || !link.value?.on || !b?.live || !s.api || s.leaving) { say('인터넷이 연결되면 바꿀 수 있어요'); return; }
  try { await s.api.setGoal(s.code, b, n); } catch { if (current(s)) say('바꾸지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); }
}
// 번호가 같아도 기다리던 초대가 연결로 바뀌면 다른 요청의 결과를 버린다.
function checkUnlinked(s) {
  check(s);
  if (link.value?.on || s.board.value?.live) throw fail('changed');
}
export async function invite(name) {
  const s = session.value, a = await open(s);
  checkUnlinked(s);
  const { code, until } = await a.invite(name);
  checkUnlinked(s);
  saveSettings({ friend: { code, until } });
}
export async function cancel() {
  const s = session.value;
  if (!s.code || link.value.on) return;
  const a = await open(s);
  checkUnlinked(s);
  await a.cancel(s.code);
  if (current(s) && !link.value.on && !s.board.value?.live) cut(s);
}
export async function peek(code) {
  const s = session.value, a = await open(s);
  checkUnlinked(s);
  const host = await a.peek(code);
  checkUnlinked(s);
  return host;
}
export async function accept(code, host, name) {
  const s = session.value, a = await open(s);
  checkUnlinked(s);
  await a.accept(code, host, name, today.value);
  checkUnlinked(s);
  saveSettings({ friend: { code, on: 1 } });
}
export async function leave() {
  const s = session.value;
  if (!link.value?.on || s.leaving) return;
  s.leaving = true;
  try {
    const a = await open(s);
    check(s);
    await a.leave(s.code);
    if (current(s)) { cut(s); say('연결을 끊었어요'); }
  } finally { s.leaving = false; }
}

// 구독 해제 뒤 늦게 돌아온 응답은 새 연결을 건드리지 않는다.
export function watchLink() {
  const s = session.value;
  if (!current(s) || !s.code) return;
  let dead = false, stop;
  open(s).then(a => {
    if (dead || !current(s)) return;
    recall(s);
    stop = a.watch(s.code, b => { if (!dead) heard(s, b); });
  }).catch(e => {
    if (!dead && current(s) && !s.login.value) heard(s, { error: e?.code ?? 'offline' });
  });
  return () => { dead = true; stop?.(); };
}
export function FriendLink() {
  const [beat, setBeat] = useState(0);
  useEffect(watchLink, [session.value]);
  useEffect(() => { const t = setInterval(() => setBeat(n => n + 1), 60e3); return () => clearInterval(t); }, []);
  useEffect(() => { sync(); }, [session.value, link.value, days.value, catalog.value, board.value, today.value, status.value, beat, W.beat?.value]);
  return null;
}
