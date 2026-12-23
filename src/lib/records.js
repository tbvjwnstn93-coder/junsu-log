import { judge } from './history.js';
import { runOf } from './sessions.js';
import { competes, isTimedSet } from './workout.js';

// 앞 회차에 뒤늦게 추가한 종목도 그 회차에서 비교한다. 같은 회차는 화면 순서를 유지한다.
const inRunOrder = day => [...(day.items ?? [])].sort((a, b) => runOf(a) - runOf(b));
const eligible = s => competes(s) && !isTimedSet(s) && s.r;

// 입력 힌트도 완료 판정과 같은 순서로, 현재 세트 직전까지만 비교한다.
export function earlierForRecord(history, day, item, index) {
  const earlier = (history[item.ex] ?? []).filter(h => h.date < day.date).flatMap(h => h.sets.filter(eligible));
  if (!earlier.length) return [];
  for (const it of inRunOrder(day)) {
    if (it.k === item.k) {
      earlier.push(...it.sets.slice(0, index).filter(eligible));
      break;
    }
    if (it.ex === item.ex) earlier.push(...it.sets.filter(eligible));
  }
  return earlier;
}

// 모든 날의 떡상을 날짜 순서로 한 번에 찾는다. { [date]: { [itemKey]: { [세트 번호]: 판정 } } }
export function allRecords(days, catalog) {
  const past = {}, out = {};
  for (const date of Object.keys(days).sort()) {
    const today = {};
    for (const it of inRunOrder(days[date])) {
      if (catalog[it.ex]?.mode === 'time') continue;
      const assist = catalog[it.ex]?.basis === 'assist';
      const before = past[it.ex], mine = (today[it.ex] ??= []);
      it.sets.forEach((s, i) => {
        if (!eligible(s)) return;
        if (before) {
          const j = judge(s, [...before, ...mine], { assist });
          if (j) ((out[date] ??= {})[it.k] ??= {})[i] = { ...j, ex: it.ex };
        }
        mine.push(s);
      });
    }
    for (const [ex, sets] of Object.entries(today)) if (sets.length) (past[ex] ??= []).push(...sets);
  }
  return out;
}

// 세트마다 떡상 표시는 남기고, 하루(또는 선택한 회차) 합계는 종목별로 한 번만 센다.
export function recordCount(rec, items) {
  const rows = items ? items.map(it => rec?.[it.k]) : Object.values(rec ?? {});
  return new Set(rows.flatMap(row => Object.values(row ?? {})).map(hit => hit.ex)).size;
}
