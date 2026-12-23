import { demo } from '../ui/state.js';

// 소식 게시판은 친구 앱(운동하라니)의 Firebase에 있다. 내 기록이 있는 Firebase와 섞이지 않게 'friend'라는 이름으로 따로 연다.
// 이 창구로는 게시판만 읽고 쓴다. firebaseConfig는 공개해도 되는 값이다.
const config = {
  apiKey: 'AIzaSyBNTPEa0ks76M9cJHytDx0b84YKGiSb-JM',
  authDomain: 'gorani-log.firebaseapp.com',
  projectId: 'gorani-log',
  storageBucket: 'gorani-log.firebasestorage.app',
  messagingSenderId: '986891401141',
  appId: '1:986891401141:web:2c99ef7cca710bdceecbfc',
};
let opening = null;
async function start() {
  const fb = await import('../../vendor/firebase.js'), app = fb.initializeApp(config, 'friend');
  const auth = fb.initializeAuth(app, { persistence: [fb.indexedDBLocalPersistence, fb.browserLocalPersistence], popupRedirectResolver: fb.browserPopupRedirectResolver });
  const db = fb.initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: fb.memoryLocalCache() });
  await new Promise((ok, no) => { const stop = fb.onAuthStateChanged(auth, () => { ok(); queueMicrotask(() => stop()); }, no); });
  return { fb, auth, db };
}
const boot = () => (opening ??= start().catch(e => { opening = null; throw e; }));
export const door = {
  works: () => !demo.value,
  async open() { const { fb, auth, db } = await boot(); return auth.currentUser ? { fb, db, uid: auth.currentUser.uid } : null; },
  async signIn() { const { fb, auth } = await boot(); await fb.signInWithPopup(auth, new fb.GoogleAuthProvider()); },
  async out() { if (opening) { const { fb, auth } = await opening; await fb.signOut(auth); } },
};
