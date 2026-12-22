import { firebaseConfig } from '../../firebase-config.js';
import { kv } from './kv.js';
import { attachBackend, attachCache, dirtyDates, receiveDays, receiveMeta, resetStore, restore, status } from './store.js';

// Firebase 연결. 기록은 users/{내 uid}/days/{날짜} 한 장씩, 종목과 설정은 users/{내 uid}/meta/ 아래 세 장에 둔다.
let fb, auth, db, stops = [];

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
  disconnect();
  const uid = auth?.currentUser?.uid;
  if (uid) await kv.del(`state:${uid}`);
  localStorage.removeItem('junsu-log:user');
  await fb.signOut(auth);
  resetStore();
}

export function disconnect() {
  for (const stop of stops) stop();
  stops = [];
}

export const lastUser = () => { try { return JSON.parse(localStorage.getItem('junsu-log:user')); } catch { return null; } };

export function openCache(uid) {
  attachCache({ save: state => kv.set(`state:${uid}`, state) });
  return kv.get(`state:${uid}`).then(restore);
}

export function makeBackend(fb, db, uid) {
  const root = ['users', uid];
  const dayRef = date => fb.doc(db, ...root, 'days', date);
  const metaRef = name => fb.doc(db, ...root, 'meta', name);
  // 바뀐 항목만 통째로 갈아 끼운다. (merge만 쓰면 항목 안에서 지운 값이 서버에 남는다.) 비운 항목은 서버에서도 지운다.
  const wrap = (name, patch) => {
    const flat = name === 'settings', at = k => (flat ? new fb.FieldPath(k) : new fb.FieldPath('items', k));
    const body = Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v == null && !flat ? fb.deleteField() : v]));
    return [flat ? body : { items: body }, { mergeFields: Object.keys(patch).map(at) }];
  };
  return {
    saveDay: (date, day) => (day ? fb.setDoc(dayRef(date), day) : fb.deleteDoc(dayRef(date))),
    saveMeta: (name, patch) => fb.setDoc(metaRef(name), ...wrap(name, patch)),
    async saveMany({ days, catalog, routines, settings }) {
      const jobs = Object.entries(days).map(([date, day]) => b => b.set(dayRef(date), day));
      for (const [name, patch] of [['catalog', catalog], ['routines', routines], ['settings', settings]]) {
        if (Object.keys(patch).length) jobs.push(b => b.set(metaRef(name), ...wrap(name, patch)));
      }
      // 인터넷이 없으면 commit이 끝나지 않고 기다린다. 그래도 모든 묶음이 기기에 먼저 적히도록 한꺼번에 건다.
      const sends = [];
      for (let i = 0; i < jobs.length; i += 400) {
        const b = fb.writeBatch(db);
        jobs.slice(i, i + 400).forEach(job => job(b));
        sends.push(b.commit());
      }
      await Promise.all(sends);
    },
  };
}

export async function connect(user) {
  disconnect();
  await boot();
  localStorage.setItem('junsu-log:user', JSON.stringify({ uid: user.uid, name: user.displayName ?? '', email: user.email ?? '' }));
  listen(fb, db, user.uid);
}

export function listen(fb, db, uid) {
  const backend = makeBackend(fb, db, uid);
  const fail = e => { status.value = { ...status.value, ready: true, error: e?.code ?? String(e) }; };
  let first = true;
  stops.push(fb.onSnapshot(fb.collection(db, 'users', uid, 'days'), { includeMetadataChanges: true }, snap => {
    // 서버에서 전체 목록을 처음 받았을 때만 '없는 날 = 지운 날'로 본다. 기기에 남은 일부 목록으로는 지우지 않는다.
    const full = first && !snap.metadata.fromCache;
    const changes = full
      ? snap.docs.map(d => ({ date: d.id, day: d.data() }))
      : snap.docChanges().map(c => ({ date: c.doc.id, day: c.type === 'removed' ? null : c.doc.data() }));
    if (full) first = false;
    if (changes.length || full) {
      const mine = dirtyDates();
      const resend = receiveDays(changes, { full });
      for (const date of resend) if (!mine.includes(date)) resendDay(backend, date);
    }
    status.value = { ...status.value, ready: true, online: !snap.metadata.fromCache, queued: snap.metadata.hasPendingWrites, error: null };
  }, fail));
  for (const name of ['catalog', 'routines', 'settings']) {
    stops.push(fb.onSnapshot(fb.doc(db, 'users', uid, 'meta', name), snap => {
      if (!snap.exists() && snap.metadata.fromCache) return; // 아직 못 받은 것일 뿐이므로 비우지 않는다
      const data = snap.data() ?? {};
      receiveMeta(name, name === 'settings' ? data : data.items);
    }, fail));
  }
  attachBackend(backend);
  stops.push(() => attachBackend(null));
}

async function resendDay(backend, date) {
  const { days } = await import('./store.js');
  const day = days.value[date];
  if (day) backend.saveDay(date, day).catch(() => {});
}
