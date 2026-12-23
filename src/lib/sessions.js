// 하루에 운동을 여러 번 할 수 있다. 첫 번째 운동, 두 번째 운동을 '회차'라고 부른다.
//
// 기록의 모양은 예전과 이어진다.
// - 종목(items)에 n이 없으면 1회차, 있으면 그 회차다. 종목은 회차와 상관없이 한 줄로 두어서 집계와 떡상은 바뀌지 않는다.
// - 1회차의 헬스장과 메모는 전처럼 day.gym, day.memo. 2회차부터는 day.runs[n]의 gym, memo.
// - 마친 시각은 어느 회차든 day.runs[n].end.

const isDone = s => !!s.ok;
export const runOf = it => it.n ?? 1;
const hasDone = (day, n) => day.items.some(it => runOf(it) === n && it.sets.some(isDone));

export function runMeta(day, n) {
  const r = day?.runs?.[n];
  // 이전 버전에서 마지막 완료를 푼 뒤 남은 종료 시각도 무시한다.
  return { gym: (n === 1 ? day?.gym : r?.gym) ?? null, memo: (n === 1 ? day?.memo : r?.memo) ?? '', end: r?.end && hasDone(day, n) ? r.end : null };
}

export function setRun(day, n, patch) {
  for (const [k, v] of Object.entries(patch)) {
    if (n === 1 && k !== 'end') { day[k] = v; continue; }
    const r = ((day.runs ??= {})[n] ??= {});
    if (v == null || v === '') delete r[k]; else r[k] = v;
    if (!Object.keys(r).length) delete day.runs[n];
  }
  if (day.runs && !Object.keys(day.runs).length) delete day.runs;
}

// 회차마다 하나씩. nth는 화면에 보이는 순서(앞 회차를 통째로 지웠으면 당겨진다).
export function sessions(day) {
  if (!day) return [];
  const ns = new Set(day.items.map(runOf));
  for (const n of Object.keys(day.runs ?? {})) if (day.runs[n].memo?.trim()) ns.add(Number(n));
  if (day.memo?.trim()) ns.add(1);
  return [...ns].sort((a, b) => a - b).map((n, i) => ({ n, nth: i + 1, items: day.items.filter(it => runOf(it) === n), ...runMeta(day, n) }));
}

export const nextRun = day => Math.max(0, ...sessions(day).map(s => s.n)) + 1;
export const itemGym = (day, it) => runMeta(day, runOf(it)).gym;

// 한 회차만 떼어서 하루처럼 만든다. 하루를 받는 셈법(dayStats, dayMuscles, exportText)에 그대로 넣을 수 있다.
export const asDay = (day, s) => ({ date: day.date, gym: s.gym, memo: s.memo, items: s.items });

// 시각이 찍힌 첫 세트와 마지막 세트. 없으면 null.
export function runTimes(s) {
  const at = s.items.flatMap(it => it.sets.filter(x => isDone(x) && x.at).map(x => x.at));
  return at.length ? { from: Math.min(...at), to: Math.max(...at) } : null;
}

const LEFT_OPEN = 3 * 3600e3;

// 이 회차가 끝났는지.
// 지난날은 한 세트라도 했으면 끝난 것이다. 오늘은 '운동 마치기'를 눌렀거나, 마지막 세트가 세 시간 넘게 지났으면 끝난 것으로 본다(누르는 걸 잊은 날).
export function isClosed(s, date, today, now) {
  const did = s.items.some(it => it.sets.some(isDone));
  if (date > today) return false;
  if (date < today) return did || (!s.items.length && !!s.memo.trim());
  if (s.end) return did;
  const t = runTimes(s);
  return did && !!t && now - t.to > LEFT_OPEN;
}

// 지금 적고 있는 회차 번호. 모두 끝났으면 null. 아직 아무것도 안 한 날은 1.
export function openRun(day, date, today, now) {
  const list = sessions(day);
  if (!list.length) return 1;
  return list.findLast(s => !isClosed(s, date, today, now))?.n ?? null;
}

// 마지막 완료 세트를 취소하거나 지우면 남은 계획을 같은 회차에서 계속 적는다.
export function tidyRuns(day) {
  for (const n of Object.keys(day.runs ?? {})) {
    if (day.runs[n].end && !hasDone(day, Number(n))) delete day.runs[n].end;
    if (!Object.keys(day.runs[n]).length) delete day.runs[n];
  }
  if (day.runs && !Object.keys(day.runs).length) delete day.runs;
}
