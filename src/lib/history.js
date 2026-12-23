import { competes, isDone, matchesMode } from './workout.js';
import { toKg } from './units.js';
import { sessions } from './sessions.js';

function append(record, part) {
  record.sets = record.sets.concat(part.sets);
  if (part.memo) record.memo = [record.memo, part.memo].filter(Boolean).join(' / ');
}

// 그래프에는 날짜마다 한 점을 찍는다. 같은 종목을 여러 회차에 했다면 자동 입력에 쓸 회차별 기록도 남긴다.
export function buildHistory(days, catalog = {}) {
  const out = {};
  for (const date of Object.keys(days).sort().reverse()) {
    if (!days[date]?.items?.length) continue;
    for (const { items, gym } of sessions(days[date])) {
      const rows = new Map();
      for (const it of items) {
        const ex = catalog[it.ex];
        const sets = it.sets.filter(s => isDone(s) && (!ex || matchesMode(s, ex)));
        if (!sets.length) continue;
        const part = { date, gym, sets, memo: it.memo ?? '' };
        if (rows.has(it.ex)) append(rows.get(it.ex), part);
        else rows.set(it.ex, part);
      }
      for (const [id, part] of rows) {
        const list = (out[id] ??= []), same = list.at(-1);
        if (same?.date !== date) { list.push(part); continue; }
        // 회차는 최신순, 하루 전체의 세트와 메모는 운동한 순서대로 둔다.
        same.runs ??= [{ ...same }];
        same.runs.unshift(part);
        if (same.gym !== gym) same.gym = null;
        append(same, part);
      }
    }
  }
  return out;
}

const NEAR_DAYS = 100 * 864e5;

// 이전 날짜의 회차 중 같은 헬스장에서 100일 안에 한 것이 있으면 우선한다.
export function lastRecord(history, exId, before, gym = null) {
  let latest = null;
  for (const h of history[exId] ?? []) {
    if (h.date >= before) continue;
    const runs = h.runs ?? [h];
    latest ??= runs[0];
    if (!gym || Date.parse(before) - Date.parse(h.date) > NEAR_DAYS) break;
    const same = runs.find(r => r.gym === gym);
    if (same) return same;
  }
  return latest;
}

// 추정 1RM(Epley). RIR을 더해 실패 지점까지의 횟수로 계산하고, 횟수가 많으면 부정확해서 20회까지만 쓴다.
export function e1rm(s) {
  if (s.w == null || !s.r) return null;
  const reps = Math.min(20, s.r + (s.rir ?? 0));
  return toKg(s.w, s.u) * (1 + reps / 30);
}

const load = (s, assist) => (s.w == null ? 0 : toKg(s.w, s.u) * (assist ? -1 : 1));

// 떡상(기록 갱신) 판정
// - 이 종목을 처음 한 날은 견줄 기록이 없으므로 떡상이 아니다.
// - 무게: 지금까지 든 가장 무거운 무게를 넘었다.
// - 횟수: 이 무게(또는 더 무거운 무게)로 한 최고 횟수를 넘었다. 최고 무게의 70%보다 가벼운 세트는 빼서 준비 세트가 걸리지 않게 한다.
// 보조 무게를 쓰는 종목은 숫자가 작을수록 센 것으로 본다.
export function judge(set, earlier, { assist = false } = {}) {
  if (!competes(set) || !set.r) return null;
  const past = earlier.filter(s => competes(s) && s.r);
  if (!past.length) return null;
  const w = load(set, assist), best = Math.max(...past.map(s => load(s, assist)));
  if (w > best + 0.3) return { kind: 'weight', from: best };
  if (!assist && best > 0 && w < best * 0.7) return null;
  const reps = Math.max(0, ...past.filter(s => load(s, assist) >= w - 0.3).map(s => s.r));
  return set.r > reps ? { kind: 'reps', from: reps } : null;
}

// 입력 중에 보여 줄 힌트: 이 무게로 지금까지 몇 회를 했고, 몇 회면 떡상인지.
// 판정(judge)과 같은 기준을 쓴다. 견줄 기록이 없거나 너무 가벼우면 null.
export function target(earlier, w, unit, { assist = false } = {}) {
  const past = earlier.filter(s => competes(s) && s.r);
  if (!past.length) return null;
  const mine = load({ w, u: unit }, assist), best = Math.max(...past.map(s => load(s, assist)));
  if (mine > best + 0.3) return { heavier: true, reps: 1, best: null };
  if (!assist && best > 0 && mine < best * 0.7) return null;
  const same = past.filter(s => Math.abs(load(s, assist) - mine) <= 0.3).map(s => s.r);
  const beat = Math.max(0, ...past.filter(s => load(s, assist) >= mine - 0.3).map(s => s.r));
  return { heavier: false, reps: beat + 1, best: same.length ? Math.max(...same) : null };
}

// 기록 보기 화면의 요약: 최고 무게 세트와 추정 1RM이 가장 높은 세트.
export function bests(list, { assist = false } = {}) {
  let top = null, power = null;
  for (const h of list) for (const s of h.sets) {
    if (!competes(s) || !s.r) continue;
    const w = load(s, assist);
    if (!top || w > top.load + 0.01 || (Math.abs(w - top.load) < 0.01 && s.r > top.set.r)) top = { load: w, set: s, date: h.date };
    const e = assist ? null : e1rm(s);
    if (e != null && (!power || e > power.value)) power = { value: e, set: s, date: h.date };
  }
  return { top, power };
}
