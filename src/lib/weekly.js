import { addDays, daysBetween, dow, weekStart } from './dates.js';
import { countsStrength, dayMuscles, isDone, isTimedSet } from './workout.js';

// 주간 부위별 세트 수. 준비세트와 시간으로 적는 종목은 빼고 센다. 유산소는 cardio에 몇 번, 몇 분인지 따로 모은다.
export function weeklySets(days, catalog, anyDate, startDow = 0) {
  const from = weekStart(anyDate, startDow);
  const main = {}, sub = {}, cardio = { times: 0, minutes: 0, km: 0 };
  let total = 0, workouts = 0;
  for (let i = 0; i < 7; i++) {
    const day = days[addDays(from, i)];
    let any = false;
    for (const it of day?.items ?? []) {
      const ex = catalog[it.ex];
      if (!ex) continue;
      const done = it.sets.filter(isDone), timed = done.filter(isTimedSet);
      if (done.length) any = true;
      if (timed.length) {
        cardio.times++;
        for (const s of timed) { cardio.minutes += (s.sec ?? 0) / 60; cardio.km += s.km ?? 0; }
      }
      const n = done.filter(countsStrength).length;
      total += n;
      if (!n || ex.mode === 'time') continue;
      main[ex.m] = (main[ex.m] ?? 0) + n;
      const s = ex.s ?? ex.m;
      sub[s] = (sub[s] ?? 0) + n;
    }
    if (any) workouts++;
  }
  cardio.minutes = Math.round(cardio.minutes); cardio.km = Math.round(cardio.km * 100) / 100;
  return { from, to: addDays(from, 6), main, sub, cardio, total, workouts };
}

// 한 부위를 한 날들. 달력에서 그 부위만 골라 볼 때 쓴다. every는 평균 며칠마다 했는지.
export function partDays(days, catalog, m, from, to) {
  const dates = Object.keys(days).filter(k => k >= from && k <= to && dayMuscles(days[k], catalog).some(p => p.m === m)).sort();
  const gap = dates.length > 1 ? daysBetween(dates[0], dates.at(-1)) / (dates.length - 1) : null;
  return { dates, every: gap && Math.round(gap * 10) / 10 };
}

// 한 주에 부위마다 어느 요일에 했는지. { 가슴: ['일', '수'], ... }
export function weekDows(days, catalog, from) {
  const out = {};
  for (let i = 0; i < 7; i++) {
    const key = addDays(from, i);
    for (const { m } of dayMuscles(days[key], catalog)) (out[m] ??= []).push(dow(key));
  }
  return out;
}

// 부위마다 마지막으로 한 날. { 가슴: { date, ago }, ... }
export function lastTrained(days, catalog, today) {
  const out = {};
  for (const date of Object.keys(days).sort().reverse()) {
    if (date > today) continue;
    for (const { m } of dayMuscles(days[date], catalog)) out[m] ??= { date, ago: daysBetween(date, today) };
  }
  return out;
}

// 목표 세트. 여러 세부 부위를 묶어서 볼 수 있다(측면 + 후면 어깨처럼).
export function goalProgress(goals, sub) {
  return goals.map(g => {
    const n = g.subs.reduce((a, s) => a + (sub[s] ?? 0), 0);
    return { ...g, n, state: n < g.min ? 'under' : n > g.max ? 'over' : 'in' };
  });
}
