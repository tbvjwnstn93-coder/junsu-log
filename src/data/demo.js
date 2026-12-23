import { DEFAULTS } from '../lib/defaults.js';
import { addDays, dowIndex, todayKey } from '../lib/dates.js';
import { kv } from './kv.js';
import { applyMany, attachBackend, attachCache, catalog, days, routines, saved, resetStore, restore, status } from './store.js';

// 로그인 없이 둘러보기. 지어낸 기록으로 채우고, 이 기기 안에만 저장한다.
const PLAN = {
  1: [['바벨 벤치프레스', 60, 10], ['인클라인 덤벨 벤치프레스', 24, 10], ['케이블 크로스오버', 15, 15], ['케이블 푸쉬다운', 25, 12]],
  2: [['풀업', null, 8], ['바벨로우', 60, 10], ['랫풀다운', 50, 12], ['바벨컬', 25, 10]],
  4: [['바벨 스쿼트', 80, 8], ['레그프레스', 160, 12], ['시티드 레그컬', 40, 12], ['카프레이즈', 60, 15]],
  5: [['바벨 오버헤드프레스', 35, 8], ['사레레', 8, 15], ['페이스풀', 20, 15], ['행잉 레그레이즈', null, 12]],
};

export function sampleDays(until, weeks = 10) {
  const out = {};
  for (let i = weeks * 7; i >= 1; i--) {
    const date = addDays(until, -i), plan = PLAN[dowIndex(date)];
    if (!plan) continue;
    const grown = Math.floor((weeks * 7 - i) / 14), t0 = Date.parse(`${date}T11:00:00Z`);
    out[date] = { date, gym: 'demo1', memo: '', items: plan.map(([name, w, r], n) => ({ k: `${date}${n}`, ex: `d_${name.replace(/\s+/g, '')}`, sets: [0, 1, 2].map(s => ({ w: w == null ? null : w + grown * 2.5, r: r - (s === 2 ? 1 : 0) + (i % 3 === 0 ? 1 : 0), rir: [2, 2, 1][s], ok: 1, at: t0 + (n * 3 + s) * 170e3 })) })) };
  }
  return out;
}

export async function startDemo({ empty = false } = {}) {
  resetStore();
  let readError;
  const old = await kv.get('state:demo').catch(e => { readError = e; });
  if (old) restore(old);
  // 업데이트와 탭 종료 때도 flush가 불린다. 편집하지 않은 탭의 옛 화면을 다시 쓰지 않는다.
  // 데모에는 서버 전송이 없으므로 실제로 바뀐 기록과 설정만 저장한다.
  let last = { days: days.value, catalog: catalog.value, routines: routines.value, settings: saved.value }, pending;
  attachCache({ save(s) {
    if (readError) throw readError;
    const next = { days: s.days, catalog: s.catalog, routines: s.routines, settings: s.settings };
    if (last && Object.keys(next).every(k => next[k] === last[k])) return pending;
    last = next;
    pending = kv.set('state:demo', next).catch(e => {
      if (last === next) last = null;
      throw e;
    });
    return pending;
  } });
  attachBackend({ saveDay: async () => {}, saveMeta: async () => {}, saveMany: async () => {} });
  if (!old && !empty) {
    const names = new Set(Object.values(PLAN).flat().map(x => `d_${x[0].replace(/\s+/g, '')}`));
    applyMany({ days: sampleDays(todayKey()), catalog: Object.fromEntries(DEFAULTS.filter(e => names.has(e.id)).map(({ base, ...e }) => [e.id, { ...e, gyms: ['demo1'], step: e.type === 'dumbbell' ? 2 : 5 }])), settings: { gyms: [{ id: 'demo1', name: '동네 헬스장' }] } });
  }
  status.value = { ...status.value, ready: true };
}
export async function endDemo(href = location.href, nav = history) {
  // boot가 주소의 demo 옵션을 보고 곧바로 다시 들어가지 않게 한다.
  const url = new URL(href);
  if (url.searchParams.has('demo')) {
    url.searchParams.delete('demo');
    nav.replaceState(nav.state, '', url.href);
  }
  await kv.del('state:demo');
  resetStore();
}
