// 아주 작은 IndexedDB 저장소. 앱을 열자마자 지난 화면을 그리려고 마지막 상태를 통째로 넣어 둔다.
let opening;
function open() {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('junsu-log', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return opening;
}
async function run(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', mode);
    const req = fn(tx.objectStore('kv'));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
export const kv = {
  get: key => run('readonly', s => s.get(key)).catch(() => undefined),
  set: (key, value) => run('readwrite', s => s.put(value, key)).catch(() => undefined),
  del: key => run('readwrite', s => s.delete(key)).catch(() => undefined),
};
