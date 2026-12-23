import { isDateKey } from '../lib/dates.js';

// 앱에 포함된 Firebase 번들에는 runTransaction이 없다. 날짜별 문서만 REST로
// 읽고, 읽은 버전이 그대로일 때만 쓴다. 인증과 접근 규칙은 기존 계정을 따른다.
const fail = code => { throw Object.assign(new Error(code), { code }); };
const mapFields = (obj, fn) => Object.fromEntries(Object.keys(obj).sort()
  .filter(k => obj[k] !== undefined).map(k => [k, fn(obj[k])]));

// 하루 기록에 쓰는 JSON 자료형만 변환한다. 입력 전의 무게(undefined)는 생략한다.
function encode(v) {
  if (v === null) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Number.isSafeInteger(v)) return { integerValue: String(v) };
  if (Number.isFinite(v)) return { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
  if (v && Object.getPrototypeOf(v) === Object.prototype) return { mapValue: { fields: mapFields(v, encode) } };
  fail('invalid-argument');
}

function decode(v) {
  if ('nullValue' in v) return null;
  if (typeof v.booleanValue === 'boolean') return v.booleanValue;
  if (typeof v.stringValue === 'string') return v.stringValue;
  if (typeof v.integerValue === 'string' && Number.isSafeInteger(Number(v.integerValue))) return Number(v.integerValue);
  if (Number.isFinite(v.doubleValue)) return v.doubleValue;
  if (v.arrayValue) return (v.arrayValue.values ?? []).map(decode);
  if (v.mapValue) return mapFields(v.mapValue.fields ?? {}, decode);
  fail('data-loss');
}

export const sameDay = (a, b) => JSON.stringify(encode(a)) === JSON.stringify(encode(b));

export function makeDayWriter(projectId, uid, getToken, request = globalThis.fetch) {
  const root = `projects/${projectId}/databases/(default)/documents`;
  const path = date => `${root}/users/${uid}/days/${date}`;
  async function post(method, body) {
    const token = await getToken();
    if (!token) fail('unauthenticated');
    const res = await request(`https://firestore.googleapis.com/v1/${root}:${method}`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: globalThis.AbortSignal?.timeout?.(30000),
    });
    const result = await res.json();
    if (!res.ok || result?.error) fail(result?.error?.status?.toLowerCase().replaceAll('_', '-') || 'unavailable');
    return result;
  }

  return async function write(days, bases = {}) {
    const conflicts = {}, dates = Object.keys(days);
    if (!dates.every(isDateKey) || !uid || uid.includes('/')) fail('invalid-argument');
    for (let i = 0; i < dates.length; i += 100) {
      const group = dates.slice(i, i + 100), documents = group.map(path);
      const rows = await post('batchGet', { documents });
      // 응답 순서는 요청과 다를 수 있다. 누락된 응답은 '없는 날'로 해석하지 않는다.
      if (!Array.isArray(rows) || rows.length !== group.length) fail('unavailable');
      const byName = new Map(rows.map(row => [row.found?.name ?? row.missing, row]));
      const writes = [];
      for (const date of group) {
        const name = path(date), row = byName.get(name), doc = row?.found;
        if (!row || row.error || (doc ? !doc.updateTime || row.missing : row.missing !== name)) fail('unavailable');
        const remote = doc ? mapFields(doc.fields ?? {}, decode) : null;
        const target = encode(days[date]), current = JSON.stringify(encode(remote));
        if (days[date] !== null && (!target.mapValue || days[date].date !== date)) fail('invalid-argument');
        if (JSON.stringify(target) === current) continue; // 이미 반영된 전송을 재시도한 경우
        const base = bases[date];
        if (base === undefined ? doc : JSON.stringify(encode(base)) !== current) {
          conflicts[date] = remote;
          continue;
        }
        const currentDocument = doc ? { updateTime: doc.updateTime } : { exists: false };
        writes.push(days[date] === null ? { delete: name, currentDocument }
          : { update: { name, fields: target.mapValue.fields }, currentDocument });
      }
      if (writes.length) {
        const result = await post('commit', { writes });
        if (!Array.isArray(result?.writeResults) || result.writeResults.length !== writes.length) fail('unavailable');
      }
    }
    return { conflicts };
  };
}
