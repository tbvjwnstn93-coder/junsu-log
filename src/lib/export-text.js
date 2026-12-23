import { isDone, dayStats, isTimedSet, matchesMode, setType } from './workout.js';
import { durationText } from './dates.js';
import { logLabel } from './muscles.js';
import { num } from './units.js';
import { asDay, sessions } from './sessions.js';

export const EFFORT = { 1: '가볍게', 2: '보통', 3: '힘들게' };
const TYPE_WORD = { warmup: '워밍업', drop: '드롭', assist: '보조 받음', partial: '부분 반복' };

// 트레이닝 로그의 '운동기록 붙여넣기'가 읽는 글 형식.
// 총 세트는 실제로 적은 줄 수와 같아야 경고가 뜨지 않는다. 시간으로 적는 종목은 메모로 보낸다.
// 하루에 여러 번 했으면 회차(n)마다 따로 보낸다. 트레이닝 로그가 [2회차]를 읽어 같은 날 기록을 나눠 저장한다.
// 보낼 근력 세트가 없는 회차는 그날 마지막 근력 회차의 메모에 함께 적는다.
export function exportText(whole, catalog, n = null) {
  const all = sessions(whole), s = all.find(x => x.n === n), day = s ? asDay(whole, s) : whole;
  const lines = [`${day.date} 운동 기록`, `■ ${day.date}`, ...(s && all.length > 1 ? [`[${s.nth}회차]`] : [])];
  const stats = dayStats(day);
  const parts = s ? all.map(x => split(x.items, catalog)) : [split(day.items, catalog)];
  const mine = parts[s ? all.indexOf(s) : 0], { lifts, memo } = mine;
  if (lifts.length && mine === parts.findLast(x => x.lifts.length)) {
    for (const part of parts) if (!part.lifts.length) memo.push(...part.memo);
  }
  const total = lifts.reduce((n, row) => n + row.sets.length, 0);
  if (stats.span) lines.push(`운동시간: ${durationText(stats.span)}`);
  lines.push(`총 세트: ${total}세트`);

  for (const { it, ex, sets } of lifts) {
    lines.push('', `${ex.logName || ex.name} (${logLabel(ex.m)})`);
    sets.forEach((s, i) => lines.push(`- ${i + 1}세트: ${setText(s)}`));
    if (it.memo?.trim()) lines.push(`메모: ${ex.name} - ${oneLine(it.memo)}`);
  }
  if (day.memo?.trim()) memo.push(oneLine(day.memo));
  if (memo.length) lines.push('', `메모: ${memo.join(' / ')}`);
  return lines.join('\n');
}

// 예전 버전에서 시간과 횟수 종목을 바꾼 기록은 잘못된 이름으로 세지 않고 원래 수치를 메모로 남긴다.
function split(items, catalog) {
  const lifts = [], memo = [];
  for (const it of items) {
    const ex = catalog[it.ex];
    if (!ex) continue;
    const sets = [], check = [];
    for (const s of it.sets) if (isDone(s)) {
      if (matchesMode(s, ex)) sets.push(s);
      else check.push(isTimedSet(s) ? timeText([s], true) : setText(s));
    }
    const note = it.memo ? ` (${oneLine(it.memo)})` : '';
    if (sets.length) {
      if (ex.mode === 'time') memo.push(`${ex.name} ${timeText(sets)}${note}`);
      else lifts.push({ it, ex, sets });
    }
    if (check.length) memo.push(`[종목 확인 필요] ${oneLine(ex.name)} ${check.join(', ')}${sets.length ? '' : note}`);
  }
  return { lifts, memo };
}

function timeText(done, exact = false) {
  const sec = done.reduce((n, s) => n + (s.sec ?? 0), 0), km = done.reduce((n, s) => n + (s.km ?? 0), 0);
  const eff = EFFORT[Math.max(0, ...done.map(x => x.eff ?? 0))];
  const time = exact && sec % 60 ? `${sec}초` : sec ? durationText(sec / 60) : '';
  return [time, km ? `${num(km)}km` : '', eff].filter(Boolean).join(', ');
}

const oneLine = t => t.trim().replace(/\s*\n+\s*/g, ' / ');

export function setText(s) {
  const load = s.w == null ? '맨몸' : `${num(s.w)}${s.u === 'lb' ? 'lb' : 'kg'}`;
  const word = TYPE_WORD[setType(s)];
  return [`${load} x ${s.r ?? 0}회`, s.rir != null ? `RIR ${num(s.rir)}` : '', word ?? ''].filter(Boolean).join(' | ');
}

