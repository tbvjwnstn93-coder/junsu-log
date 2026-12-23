import { competes, dayMuscles, dayStats, isDone } from './workout.js';
import { e1rm } from './history.js';
import { num, toKg } from './units.js';
import { sessions } from './sessions.js';

// 운동을 마치고 보여 줄 비교. 화면은 src/ui/finish.js.

// 그날 가장 센 세트. 가장 무거운 세트, 무게가 같으면 횟수가 많은 쪽. 보조 무게는 적을수록 세다. 시간 종목은 가장 오래 한 것.
export function topSet(sets, { assist = false } = {}) {
  const done = (sets ?? []).filter(isDone), list = done.some(competes) ? done.filter(competes) : done;
  const kg = s => (s.w == null ? 0 : toKg(s.w, s.u) * (assist ? -1 : 1));
  return list.reduce((a, s) => {
    if (!a) return s;
    if (s.sec !== undefined) return (s.sec ?? 0) > (a.sec ?? 0) ? s : a;
    const d = kg(s) - kg(a);
    return d > 0.01 || (Math.abs(d) <= 0.01 && (s.r ?? 0) > (a.r ?? 0)) ? s : a;
  }, null);
}

const sign = n => (n > 0 ? '+' : '-');

// 지난번보다 얼마나 달라졌는지 한마디로. dir은 1 늘었다, 0 그대로, -1 줄었다.
// 무게 → 횟수 → 세트 수 순서로 견준다. 무게를 낮췄어도 횟수가 많이 늘어 추정 1RM이 오르면 늘어난 것으로 본다.
export function compareSets(now, before, { assist = false } = {}) {
  const a = topSet(now, { assist }), b = topSet(before, { assist });
  if (!a || !b) return null;
  if (a.sec !== undefined || b.sec !== undefined) { // 유산소는 모두 더한 시간, 같으면 거리
    const x = timeTotal(now), y = timeTotal(before), d = Math.round((x.sec - y.sec) / 60), k = Math.round((x.km - y.km) * 10) / 10;
    return d ? { dir: Math.sign(d), text: `${sign(d)}${Math.abs(d)}분` } : k && x.km && y.km ? { dir: Math.sign(k), text: `${sign(k)}${num(Math.abs(k), 1)}km` } : { dir: 0, text: '그대로' };
  }
  const same = (a.u ?? 'kg') === (b.u ?? 'kg'), unit = same ? a.u ?? 'kg' : 'kg';
  const dw = same ? (a.w ?? 0) - (b.w ?? 0) : toKg(a.w, a.u) - toKg(b.w, b.u), dr = (a.r ?? 0) - (b.r ?? 0);
  if (Math.abs(dw) > 0.3) {
    const up = assist ? dw < 0 : dw > 0;
    if (!up && !assist && dr > 0 && (e1rm(a) ?? 0) > (e1rm(b) ?? 0) * 1.01) return { dir: 1, text: `+${dr}회` };
    return { dir: up ? 1 : -1, text: `${sign(dw)}${num(Math.abs(dw), 1)}${unit}` };
  }
  if (dr) return { dir: Math.sign(dr), text: `${sign(dr)}${Math.abs(dr)}회` };
  const ds = now.filter(isDone).length - before.filter(isDone).length;
  return ds > 0 ? { dir: 1, text: `+${ds}세트` } : { dir: 0, text: '그대로' };
}

export function timeTotal(sets) {
  const done = (sets ?? []).filter(isDone), sum = k => done.reduce((a, s) => a + (s[k] ?? 0), 0);
  return { sec: sum('sec'), km: Math.round(sum('km') * 100) / 100, eff: Math.max(0, ...done.map(s => s.eff ?? 0)) };
}

// 가장 많이 한 부위가 같은 바로 전 운동(회차). '지난 등 운동'과 견줄 때 쓴다.
export function sameRunBefore(days, catalog, key, n = 1) {
  const now = sessions(days[key]).find(s => s.n === n), m = now && dayMuscles(now, catalog)[0]?.m;
  if (!m) return null;
  for (const date of Object.keys(days).filter(k => k <= key).sort().reverse()) {
    const s = sessions(days[date]).findLast(x => (date < key || x.n < n) && dayMuscles(x, catalog)[0]?.m === m);
    if (s) return { m, date, stats: dayStats(s) };
  }
  return null;
}

// 세트를 마친 시각 사이의 가운데값(초). 20초가 안 되거나 10분이 넘는 틈은 몰아 적었거나 자리를 비운 것이라 뺀다.
export function setGap(day) {
  const at = (day?.items ?? []).flatMap(it => it.sets.filter(s => isDone(s) && s.at).map(s => s.at)).sort((a, b) => a - b);
  const gaps = at.slice(1).map((t, i) => (t - at[i]) / 1000).filter(g => g >= 20 && g <= 600).sort((a, b) => a - b);
  return gaps.length >= 5 ? Math.round(gaps[Math.floor(gaps.length / 2)]) : null;
}
