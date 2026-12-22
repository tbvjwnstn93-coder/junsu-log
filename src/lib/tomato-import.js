import { classify } from './classify.js';
import { isDateKey } from './dates.js';
import { newKey } from './workout.js';

// 토마토팜 통계 화면에서 내려받은 원본 파일(tomatofarm.rawDailyStats.v1)을 이 앱의 모양으로 바꾼다.
export const TOMATO_SCHEMA = 'tomatofarm.rawDailyStats.v1';

const MUSCLE = { chest: '가슴', back: '등', shoulder: '어깨', lower: '하체', glute: '둔근', bicep: '이두', tricep: '삼두', abs: '복근' };
// 토마토팜 기본 종목 가운데 옛 기록에 이름이 빠져 있는 것
const KNOWN = { lower_5: '핵스쿼트' };

const KST = 9 * 3600e3;
// 나중에 고친 세트는 마친 시각이 다른 날로 찍혀 있다. 그날 새벽 4시부터 다음 날 새벽 4시 사이만 믿는다.
function trustedTime(at, date) {
  const from = Date.parse(date + 'T00:00:00Z') - KST + 4 * 3600e3;
  return Number.isFinite(at) && at >= from && at < from + 864e5 ? at : null;
}

function convertSet(s, date) {
  const kg = Number(s.kg) || 0, reps = Math.round(Number(s.reps) || 0);
  if (s.done === false || !reps) return null;
  const out = { w: kg <= 1 ? null : kg, r: reps, rir: null, ok: 1 }; // 1kg는 맨몸을 뜻하던 입력
  const rir = s.rir == null || s.rir === '' ? NaN : Number(s.rir);
  if (Number.isFinite(rir) && rir >= 0 && rir <= 10) out.rir = rir;
  if (s.setType === 'warmup' || s.setType === 'drop') out.t = s.setType;
  if (Number(s.romPct) > 0 && Number(s.romPct) <= 60) out.t = 'partial';
  const at = trustedTime(s.completedAt, date);
  if (at) out.at = at;
  return out;
}

function sourceExercises(day) {
  const flat = Array.isArray(day.exercises) ? day.exercises : [];
  const fromSessions = (day.workoutSessions ?? []).flatMap(x => x?.exercises ?? []);
  const n = list => list.reduce((a, e) => a + (e?.sets?.length ?? 0), 0);
  return n(fromSessions) > n(flat) ? fromSessions : flat;
}

export function convertTomato(raw) {
  if (raw?.schema !== TOMATO_SCHEMA || !Array.isArray(raw.daily)) throw new Error('토마토팜에서 내려받은 기록 파일이 아니에요.');
  const names = {}, hint = {};
  for (const row of raw.daily) for (const e of sourceExercises(row?.raw?.day ?? {})) {
    if (!e?.exerciseId) continue;
    if (e.name?.trim()) names[e.exerciseId] = e.name.trim();
    hint[e.exerciseId] = MUSCLE[e.muscleId] ?? hint[e.exerciseId] ?? null;
  }
  const days = {}, catalog = {}, report = { days: 0, sets: 0, undone: 0, unnamed: [], from: null, to: null };
  for (const row of raw.daily) {
    if (!isDateKey(row?.date)) continue;
    const day = row.raw?.day ?? {};
    const items = [];
    for (const e of sourceExercises(day)) {
      const id = e?.exerciseId;
      if (!id) continue;
      const sets = (e.sets ?? []).map(s => convertSet(s, row.date)).filter(Boolean);
      report.undone += (e.sets?.length ?? 0) - sets.length;
      if (!sets.length) continue;
      if (!catalog[id]) {
        const name = names[id] ?? KNOWN[id] ?? `이름 없는 ${hint[id] ?? ''} 운동`.replace('  ', ' ');
        if (!names[id] && !KNOWN[id]) report.unnamed.push(name);
        catalog[id] = { id, name, ...classify(name, { muscleHint: hint[id] }), gyms: [] };
      }
      items.push({ k: newKey(), ex: id, sets, ...(e.note?.trim() ? { memo: e.note.trim() } : {}) });
      report.sets += sets.length;
    }
    const memo = String(day.memo ?? '').trim();
    if (!items.length && !memo) continue;
    days[row.date] = { date: row.date, gym: null, memo, items, src: 'tomatofarm' };
    if (items.length) { report.days++; report.from ??= row.date; report.to = row.date; }
  }
  return { days, catalog, report };
}
