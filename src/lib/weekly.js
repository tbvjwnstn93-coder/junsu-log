import { addDays, daysBetween, weekStart } from './dates.js';
import { counts } from './workout.js';

// 주간 부위별 세트 수. 준비세트와 시간으로 적는 종목은 빼고 센다.
export function weeklySets(days, catalog, anyDate, startDow = 0) {
  const from = weekStart(anyDate, startDow);
  const main = {}, sub = {};
  let total = 0, workouts = 0;
  for (let i = 0; i < 7; i++) {
    const day = days[addDays(from, i)];
    let any = false;
    for (const it of day?.items ?? []) {
      const ex = catalog[it.ex];
      if (!ex) continue;
      const n = ex.mode === 'time' ? 0 : it.sets.filter(counts).length;
      if (it.sets.some(s => s.ok)) any = true;
      if (!n) continue;
      main[ex.m] = (main[ex.m] ?? 0) + n;
      const s = ex.s ?? ex.m;
      sub[s] = (sub[s] ?? 0) + n;
      total += n;
    }
    if (any) workouts++;
  }
  return { from, to: addDays(from, 6), main, sub, total, workouts };
}

// 부위마다 마지막으로 한 날. { 가슴: { date, ago }, ... }
export function lastTrained(days, catalog, today) {
  const out = {};
  for (const date of Object.keys(days).sort().reverse()) {
    if (date > today) continue;
    for (const it of days[date].items ?? []) {
      const m = catalog[it.ex]?.m;
      if (m && !out[m] && it.sets.some(counts)) out[m] = { date, ago: daysBetween(date, today) };
    }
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
