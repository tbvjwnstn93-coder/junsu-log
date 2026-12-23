import { newCode, newsId, OPEN_HOURS } from '../lib/friend.js';

// 소식 게시판을 읽고 쓴다. 두 앱에 같은 파일이 있고, 자료는 운동하라니 쪽 Firebase에 있다.
// invites/{번호}: { by, name, until } / boards/{번호}: { members, names, since } / boards/{번호}/news/{날짜_종류_uid}
const WAIT = 12e3;
const confirmed = s => !s.metadata.fromCache && !s.metadata.hasPendingWrites;
const fail = code => Object.assign(new Error(code), { code });
export const soon = (promise, ms = WAIT) => { let t; return Promise.race([promise, new Promise((_, no) => { t = setTimeout(() => no(fail('offline')), ms); })]).finally(() => clearTimeout(t)); };

export function openBoard({ fb, db, uid }, now = () => Date.now()) {
  const invite = c => fb.doc(db, 'invites', c), board = c => fb.doc(db, 'boards', c), news = (c, id) => fb.doc(db, 'boards', c, 'news', id);
  const feed = c => fb.collection(db, 'boards', c, 'news');
  // 한 번만 읽을 때도 서버 확인을 기다리고, 오류나 시간 초과 때도 구독을 끝낸다.
  const once = async ref => {
    let stop;
    try {
      return await soon(new Promise((ok, no) => {
        stop = fb.onSnapshot(ref, { includeMetadataChanges: true }, s => { if (confirmed(s)) ok(s); }, no);
      }));
    } finally { stop?.(); }
  };
  const time = u => (u?.toMillis ? u.toMillis() : Number(u));
  return {
    async invite(name) {
      const code = newCode(), until = now() + OPEN_HOURS * 3600e3;
      await soon(fb.setDoc(invite(code), { by: uid, name, until: new Date(until) }));
      return { code, until };
    },
    cancel: code => soon(fb.deleteDoc(invite(code))),
    // 번호를 넣었을 때: 누가 불렀는지 보여 주기만 한다.
    async peek(code) {
      const snap = await once(invite(code));
      if (!snap.exists()) throw fail('no-invite');
      const d = snap.data();
      if (time(d.until) <= now()) throw fail('expired');
      if (d.by === uid) throw fail('mine');
      return { by: d.by, name: d.name };
    },
    async accept(code, host, name, since) { await soon(fb.setDoc(board(code), { members: [host.by, uid], names: { [host.by]: host.name, [uid]: name }, since })); },
    // 게시판이 생기거나 바뀔 때마다 알린다. 없으면 null, 못 읽으면 { error }.
    watch(code, tell) {
      let stopNews = null, dead = false, head = null, list = null, generation = 0;
      let headLive = false, newsLive = false;
      const send = () => { if (!dead && head && list) tell({ ...head, news: list, live: headLive && newsLive }); };
      const shut = () => { generation++; stopNews?.(); stopNews = null; list = null; newsLive = false; };
      const error = e => {
        if (dead) return;
        newsLive = false; send();
        tell({ error: e?.code ?? 'unknown' });
      };
      const stopHead = fb.onSnapshot(board(code), { includeMetadataChanges: true }, s => {
        if (dead) return;
        headLive = confirmed(s);
        // 기기에서 먼저 보인 삭제는 서버가 거절할 수도 있다.
        if (s.metadata.hasPendingWrites || (!headLive && !s.exists())) { send(); return; }
        if (!s.exists()) { shut(); head = null; tell(null); return; }
        head = s.data();
        if (stopNews) { send(); return; }
        const current = generation;
        stopNews = fb.onSnapshot(feed(code), { includeMetadataChanges: true }, q => {
          if (dead || generation !== current) return;
          newsLive = confirmed(q);
          if (!q.metadata.hasPendingWrites) list = Object.fromEntries(q.docs.map(d => [d.id, d.data()]));
          send();
        }, e => { if (generation === current) error(e); });
      }, e => { headLive = false; error(e); shut(); });
      return () => { dead = true; shut(); stopHead(); };
    },
    // 다른 기기가 먼저 바꾼 별명이 예전 값으로 돌아가지 않도록 목표만 쓴다.
    setGoal: (code, _board, goal) => soon(fb.setDoc(board(code), { goal }, { mergeFields: ['goal'] })),
    put: (code, n) => fb.setDoc(news(code, newsId(n)), n),
    // 다른 기기가 그사이 삭제했다면 늦게 도착한 수정으로 소식을 다시 만들지 않는다.
    updateDone(code, n) {
      const batch = fb.writeBatch(db);
      batch.update(news(code, newsId(n)), n);
      return batch.commit();
    },
    del: (code, id) => fb.deleteDoc(news(code, id)),
    // 끊기 전에 서버의 전체 목록을 다시 읽는다. 중간에 실패하면 게시판을 남겨 다시 시도할 수 있게 한다.
    async leave(code) {
      if (!(await once(board(code))).exists()) return;
      const readIds = async () => (await once(feed(code))).docs.map(d => d.id);
      const remove = async (ids, last) => {
        const b = fb.writeBatch(db);
        for (const id of ids) b.delete(news(code, id));
        if (last) b.delete(board(code));
        await soon(b.commit());
      };
      let left = await readIds();
      while (left.length > 20) {
        const before = left.length;
        while (left.length > 20) await remove(left.splice(0, 20), false);
        left = await readIds(); // 삭제하는 사이에 들어온 소식도 함께 치운다.
        if (left.length >= before) throw fail('unavailable');
      }
      await remove(left, true);
    },
  };
}
