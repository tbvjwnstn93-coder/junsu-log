import { firebaseConfig } from '../../firebase-config.js';
import { makeDayWriter } from './day-writer.js';
import { kv, userCache } from './kv.js';
import { attachBackend, attachCache, days, flush, receiveDays, receiveMeta, resetStore, restore, status } from './store.js';

// Firebase 연결. 기록은 users/{내 uid}/days/{날짜} 한 장씩, 종목과 설정은 users/{내 uid}/meta/ 아래 세 장에 둔다.
let fb, auth, db, stops = [], session = 0;

async function boot() {
  if (fb) return fb;
  fb = await import('../../vendor/firebase.js');
  const app = fb.initializeApp(firebaseConfig);
  auth = fb.initializeAuth(app, { persistence: [fb.indexedDBLocalPersistence, fb.browserLocalPersistence], popupRedirectResolver: fb.browserPopupRedirectResolver });
  const options = { ignoreUndefinedProperties: true };
  try {
    db = fb.initializeFirestore(app, { ...options, localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) });
  } catch {
    db = fb.initializeFirestore(app, { ...options, localCache: fb.memoryLocalCache() }); // 기기 저장을 막아 둔 브라우저
  }
  return fb;
}

export async function watchUser(onUser) {
  await boot();
  return fb.onAuthStateChanged(auth, onUser);
}

export async function signIn() {
  await boot();
  await fb.signInWithPopup(auth, new fb.GoogleAuthProvider());
}

export async function signOut() {
  await flush();
  // 기기 저장까지 실패하면 로그아웃으로 화면의 마지막 기록을 지우지 않는다.
  if (status.value.unsynced && status.value.cacheError) return false;
  const uid = auth?.currentUser?.uid;
  const keep = status.value.unsynced || status.value.queued || status.value.cacheError;
  disconnect();
  try { localStorage.removeItem('junsu-log:user'); } catch {}
  await fb.signOut(auth);
  resetStore();
  if (uid && !keep) await kv.del(`state:${uid}`);
  return true;
}

export function disconnect() {
  session++;
  status.value = { ...status.value, friendReady: false };
  for (const stop of stops) stop();
  stops = [];
}

export const lastUser = () => { try { return JSON.parse(localStorage.getItem('junsu-log:user')); } catch { return null; } };

export async function openCache(uid) {
  const cache = userCache(uid), active = session;
  const state = await cache.load();
  if (active !== session) return false;
  attachCache(cache);
  restore(state);
  if (cache.readError) status.value = { ...status.value, cacheError: 'read-failed' };
  return true;
}

export function makeBackend(fb, db, uid, write) {
  const active = session;
  async function getToken() {
    const user = auth?.currentUser;
    if (user?.uid !== uid || active !== session) return null;
    const token = await user.getIdToken();
    return active === session && user === auth.currentUser ? token : null;
  }
  write ??= makeDayWriter(firebaseConfig.projectId, uid, getToken);
  const root = ['users', uid];
  const metaRef = name => fb.doc(db, ...root, 'meta', name);
  // 바뀐 항목만 통째로 갈아 끼운다. (merge만 쓰면 항목 안에서 지운 값이 서버에 남는다.) 비운 항목은 서버에서도 지운다.
  const wrap = (name, patch) => {
    const flat = name === 'settings', at = k => (flat ? new fb.FieldPath(k) : new fb.FieldPath('items', k));
    const body = Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v == null && !flat ? fb.deleteField() : v]));
    return [flat ? body : { items: body }, { mergeFields: Object.keys(patch).map(at) }];
  };
  return {
    saveDay: (date, day, base, sent) => write({ [date]: day }, { [date]: base }, { [date]: sent }),
    saveMeta: (name, patch) => fb.setDoc(metaRef(name), ...wrap(name, patch)),
    async saveMany({ days, catalog, routines, settings }, bases, sent) {
      const batch = fb.writeBatch(db);
      let hasMeta = false;
      for (const [name, patch] of Object.entries({ catalog, routines, settings })) {
        if (Object.keys(patch).length) { batch.set(metaRef(name), ...wrap(name, patch)); hasMeta = true; }
      }
      const [day, meta] = await Promise.allSettled([write(days, bases, sent), hasMeta && batch.commit()]);
      const failure = result => result.status === 'rejected' ? result.reason || 'unavailable' : null;
      return { ...day.value, dayError: failure(day), metaError: failure(meta) };
    },
  };
}

export async function connect(user) {
  disconnect();
  const active = session;
  await boot();
  if (active !== session || auth.currentUser?.uid !== user.uid) return;
  try { localStorage.setItem('junsu-log:user', JSON.stringify({ uid: user.uid, name: user.displayName ?? '', email: user.email ?? '' })); } catch {}
  listen(fb, db, user.uid);
}

export function listen(fb, db, uid) {
  const backend = makeBackend(fb, db, uid), active = session;
  // 기록을 먼저 받아도 종목과 연결 설정이 캐시라면 기존 소식을 지워서는 안 된다.
  const confirmed = new Set();
  const mark = (key, meta) => {
    if (!meta.fromCache && !meta.hasPendingWrites) confirmed.add(key); else confirmed.delete(key);
    return confirmed.size === 3;
  };
  const fail = e => {
    if (active !== session) return;
    confirmed.clear();
    status.value = { ...status.value, ready: true, friendReady: false, error: e?.code ?? String(e) };
  };
  let first = true;
  stops.push(fb.onSnapshot(fb.collection(db, 'users', uid, 'days'), { includeMetadataChanges: true }, snap => {
    if (active !== session) return;
    const { fromCache, hasPendingWrites } = snap.metadata;
    // 구버전 SDK의 로컬 쓰기나 부분 캐시를 서버의 삭제로 해석하지 않는다.
    const authoritative = !fromCache && !hasPendingWrites;
    const full = first && authoritative;
    const changes = full
      ? snap.docs.map(d => ({ date: d.id, day: d.data() }))
      : snap.docChanges().filter(c => authoritative || (first && c.type === 'added' && !days.value[c.doc.id]))
        .map(c => ({ date: c.doc.id, day: c.type === 'removed' ? null : c.doc.data() }));
    if (changes.length || full) receiveDays(changes, { full, authoritative });
    first = !authoritative;
    status.value = { ...status.value, ready: true, friendReady: mark('days', snap.metadata), online: !fromCache, queued: hasPendingWrites, error: null };
  }, fail));
  for (const name of ['catalog', 'routines', 'settings']) {
    const needed = name !== 'routines';
    stops.push(fb.onSnapshot(fb.doc(db, 'users', uid, 'meta', name), { includeMetadataChanges: needed }, snap => {
      if (active !== session) return;
      if (snap.exists() || !snap.metadata.fromCache) {
        const data = snap.data() ?? {};
        const partial = name === 'settings' && (snap.metadata.fromCache || snap.metadata.hasPendingWrites);
        receiveMeta(name, name === 'settings' ? data : data.items, { partial });
      }
      // settled: 설정을 서버에서 한 번이라도 다 받았는지. 받기 전에는 뽑은 기록이 빠져 있을 수 있어 뽑기를 열지 않는다.
      if (needed) status.value = { ...status.value, friendReady: mark(name, snap.metadata), settled: status.value.settled || (name === 'settings' && !snap.metadata.fromCache && !snap.metadata.hasPendingWrites) };
    }, fail));
  }
  attachBackend(backend);
  stops.push(() => attachBackend(null));
}
