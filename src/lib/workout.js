import { toKg } from './units.js';
import { runOf } from './sessions.js';

// 하루 기록의 모양
// { date, gym, memo, items: [{ k, ex, n, memo, sets: [{ w, u, r, rir, t, ok, at, sec, km, eff }] }], runs }
// w: 무게(null은 맨몸, 아예 없으면 아직 안 적은 것), u: 'lb'일 때만, r: 횟수, rir: 더 할 수 있던 횟수, t: 세트 종류, ok: 마친 세트, at: 마친 시각
// 시간으로 적는 종목(유산소, 수업)은 sec, km를 쓴다. eff는 세기(1 가볍게, 2 보통, 3 힘들게).
// n과 runs는 하루에 여러 번 운동한 날에만 있다(sessions.js).

export const SET_TYPES = [
  { id: 'work', label: '본세트' },
  { id: 'warmup', label: '준비세트', short: '준비' },
  { id: 'drop', label: '드롭세트', short: '드롭' },
  { id: 'assist', label: '보조 받음', short: '보조' },
  { id: 'partial', label: '부분 반복', short: '부분' },
];
export const setType = s => s.t ?? 'work';
export const setTypeShort = s => SET_TYPES.find(x => x.id === setType(s))?.short ?? '';

let seq = 0;
export const newKey = () => `${Date.now().toString(36)}${(seq++ % 1296).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export const emptyDay = date => ({ date, gym: null, memo: '', items: [] });

export const isDone = s => !!s.ok;
export const counts = s => isDone(s) && setType(s) !== 'warmup';      // 주간 세트에 넣는 세트
// 구버전에서 종목 이름만 바뀐 기록은 값의 형식을 따른다. 원래 종목은 추측하지 않는다.
export const isTimedSet = s => s.sec !== undefined || s.km != null;
export const matchesMode = (s, ex) => isTimedSet(s) === (ex?.mode === 'time');
export const countsStrength = s => counts(s) && !isTimedSet(s);
const setMuscle = (s, ex) => isTimedSet(s) ? '유산소' : ex?.mode === 'time' ? null : ex?.m;
export const competes = s => isDone(s) && ['work', 'drop'].includes(setType(s)); // 기록 비교에 쓰는 세트

export const doneSets = day => (day?.items ?? []).flatMap(it => it.sets.filter(isDone));
export const hasWorkout = day => (day?.items ?? []).some(it => it.sets.some(isDone));
export const isBlank = day => !day || (!day.items.length && !day.memo?.trim() && !Object.values(day.runs ?? {}).some(r => r.memo?.trim()));
// 헬스장만 고르고 아직 아무것도 안 적은 날은 남겨 둔다. 정말 아무것도 없을 때만 지운다.
export const isVoid = day => isBlank(day) && !day?.gym && !Object.values(day?.runs ?? {}).some(r => r.gym);

// 오늘 요약: 종목, 세트(유산소는 빼고), 볼륨(kg), 유산소 분과 거리, 걸린 시간(분)
export function dayStats(day) {
  let sets = 0, volume = 0, exercises = 0, minutes = 0, km = 0;
  const at = {};
  for (const it of day?.items ?? []) {
    const done = it.sets.filter(isDone);
    if (done.length) exercises++;
    for (const s of done) {
      if (s.sec) minutes += s.sec / 60;
      if (s.km) km += s.km;
      if (countsStrength(s)) sets++;
      if (s.w && s.r) volume += toKg(s.w, s.u) * s.r;
      if (s.at) (at[runOf(it)] ??= []).push(s.at);
    }
  }
  // 회차 사이에 비는 시간은 운동 시간이 아니다. 회차마다 재서 더한다.
  const spans = Object.values(at).map(spanMinutes).filter(Boolean);
  return { exercises, sets, volume: Math.round(volume), minutes: Math.round(minutes), km: Math.round(km * 100) / 100, span: spans.length ? spans.reduce((a, b) => a + b, 0) : null };
}

// 세트를 마친 시각들로 운동 시간을 잰다.
// 45분 넘게 비면 다른 때 고친 것으로 보고 떼어 내고, 세트가 가장 많이 모인 덩어리만 쓴다.
// 한꺼번에 몰아 적은 날(10분 미만)은 시간으로 치지 않는다.
export const spanMinutes = at => spanOf(at)?.min ?? null;
export function spanOf(at) {
  if (at.length < 3) return null;
  const sorted = [...at].sort((a, b) => a - b);
  let best = [], cur = [sorted[0]];
  for (const t of sorted.slice(1)) {
    if (t - cur[cur.length - 1] <= 45 * 60e3) cur.push(t);
    else { if (cur.length > best.length) best = cur; cur = [t]; }
  }
  if (cur.length > best.length) best = cur;
  const from = best[0], to = best[best.length - 1], min = Math.round((to - from) / 60e3);
  return best.length >= at.length / 2 && to - from >= 10 * 60e3 ? { from, to, min } : null;
}

// 그날 운동한 부위를 세트 수가 많은 순서로.
export function dayMuscles(day, catalog) {
  const n = new Map();
  for (const it of day?.items ?? []) {
    for (const s of it.sets) {
      const m = setMuscle(s, catalog[it.ex]);
      if (m && counts(s)) n.set(m, (n.get(m) ?? 0) + 1);
    }
  }
  return [...n].sort((a, b) => b[1] - a[1]).map(([m, sets]) => ({ m, sets }));
}

// 지난번 세트를 그대로 채워 둔 새 세트. RIR은 그날 느낌이라 비워 둔다.
export function planSet(prev, ex = {}) {
  if (!prev) return ex.mode === 'time' ? { sec: null, km: null, ok: 0 } : { ...(ex.basis === 'body' ? { w: null } : {}), r: null, rir: null, ...(ex.unit === 'lb' ? { u: 'lb' } : {}), ok: 0 };
  if (isTimedSet(prev)) return { sec: prev.sec ?? null, km: prev.km ?? null, ok: 0 };
  return {
    ...(prev.w === undefined ? {} : { w: prev.w }), r: prev.r ?? null, rir: null, ok: 0,
    ...(prev.u === 'lb' ? { u: 'lb' } : {}),
    ...(prev.t && prev.t !== 'work' ? { t: prev.t } : {}),
  };
}

export function newItem(ex, lastSets) {
  const blank = ex.mode === 'time' ? [null] : [null, null, null];
  const sets = (lastSets?.length ? lastSets : blank).map(s => planSet(s, ex));
  return { k: newKey(), ex: ex.id, sets };
}

// 아직 비어 있어서 마칠 수 없는 칸. 없으면 null.
export function missing(s, ex) {
  if (ex?.mode === 'time') return s.sec > 0 || s.km > 0 ? null : 'sec';
  if (s.w === undefined) return 'w';
  return s.r > 0 ? null : 'r';
}

// 무게를 바꾸면, 같은 무게로 계획해 둔 뒤 세트도 함께 바꾼다. 이미 마친 세트는 그대로 둔다.
export function changeWeight(sets, i, w) {
  const before = sets[i].w, kind = setType(sets[i]);
  sets[i].w = w;
  if (isDone(sets[i])) return;
  for (const s of sets.slice(i + 1)) if (!isDone(s) && s.w === before && setType(s) === kind) s.w = w;
}

// 세트를 마친다. 뒤에 비어 있는 세트는 방금 한 것으로 채운다. 다음에 할 세트 번호를 돌려준다(없으면 -1).
export function finishSet(sets, i, { rir = null, at } = {}) {
  const s = sets[i];
  Object.assign(s, { ok: 1 }, s.sec !== undefined ? {} : { rir }, at ? { at } : {});
  for (const n of sets.slice(i + 1)) if (!isDone(n) && setType(n) === setType(s)) {
    if (n.w === undefined && s.w !== undefined) n.w = s.w;
    if (n.r === null) n.r = s.r;
  }
  const next = sets.findIndex((n, j) => j > i && !isDone(n));
  return next >= 0 ? next : sets.findIndex(n => !isDone(n));
}
