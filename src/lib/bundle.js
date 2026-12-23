import { convertTomato, TOMATO_SCHEMA } from './tomato-import.js';
import { hasWorkout, isBlank } from './workout.js';

export const BACKUP_SCHEMA = 'junsu-log.backup.v1';

export function makeBackup({ days, catalog, settings, routines }, now = new Date()) {
  // 초대 번호는 복원할 운동 설정에 포함하지 않는다.
  const { friend, ...prefs } = settings ?? {};
  return { schema: BACKUP_SCHEMA, exportedAt: now.toISOString(), days, catalog, settings: prefs, routines };
}

// 백업 파일과 토마토팜 원본 파일을 모두 읽는다.
export function readBundle(json) {
  if (json?.schema === TOMATO_SCHEMA) {
    const { days, catalog, report } = convertTomato(json);
    return { from: 'tomatofarm', days, catalog, settings: {}, routines: {}, report };
  }
  if (json?.schema === BACKUP_SCHEMA && json.days && json.catalog) {
    const dates = Object.keys(json.days).filter(d => hasWorkout(json.days[d])).sort();
    const sets = dates.reduce((n, d) => n + json.days[d].items.reduce((a, it) => a + it.sets.filter(s => s.ok).length, 0), 0);
    return {
      from: 'backup', days: json.days, catalog: json.catalog, settings: json.settings ?? {}, routines: json.routines ?? {},
      report: { days: dates.length, sets, undone: 0, unnamed: [], from: dates[0] ?? null, to: dates.at(-1) ?? null },
    };
  }
  throw new Error('읽을 수 없는 파일이에요. 토마토팜 기록 파일이나 이 앱의 백업 파일을 골라 주세요.');
}

// 지금 기록에 합친다. 이미 기록이 있는 날과 내가 고친 종목은 건드리지 않는다.
export function mergePlan(current, bundle, { overwrite = false } = {}) {
  const days = {}, skipped = [];
  for (const [date, day] of Object.entries(bundle.days)) {
    if (!overwrite && !isBlank(current.days[date])) { skipped.push(date); continue; }
    days[date] = day;
  }
  const catalog = {};
  for (const [id, ex] of Object.entries(bundle.catalog)) if (overwrite || !current.catalog[id]) catalog[id] = ex;
  const routines = {};
  for (const [id, r] of Object.entries(bundle.routines ?? {})) if (overwrite || !current.routines[id]) routines[id] = r;

  const settings = {};
  const inGyms = bundle.settings?.gyms ?? [], myGyms = current.settings.gyms ?? [];
  const newGyms = inGyms.filter(g => !myGyms.some(x => x.id === g.id));
  if (newGyms.length) settings.gyms = [...myGyms, ...newGyms];
  for (const [k, v] of Object.entries(bundle.settings ?? {})) if (k !== 'gyms' && k !== 'friend' && (overwrite || current.settings[k] === undefined)) settings[k] = v;
  return { days, catalog, routines, settings, skipped };
}
