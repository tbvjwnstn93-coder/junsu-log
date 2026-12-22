import { isDone, dayStats, setType } from './workout.js';
import { durationText } from './dates.js';
import { logLabel } from './muscles.js';
import { num } from './units.js';

const TYPE_WORD = { warmup: '워밍업', drop: '드롭', assist: '보조 받음', partial: '부분 반복' };

// 트레이닝 로그의 '운동기록 붙여넣기'가 읽는 글 형식.
// 총 세트는 실제로 적은 줄 수와 같아야 경고가 뜨지 않는다. 시간으로 적는 종목은 메모로 보낸다.
export function exportText(day, catalog) {
  const lines = [`${day.date} 운동 기록`, `■ ${day.date}`];
  const stats = dayStats(day);
  const lifts = [], timed = [];
  for (const it of day.items) {
    const ex = catalog[it.ex];
    if (!ex || !it.sets.some(isDone)) continue;
    (ex.mode === 'time' ? timed : lifts).push([it, ex]);
  }
  const total = lifts.reduce((n, [it]) => n + it.sets.filter(isDone).length, 0);
  if (stats.span) lines.push(`운동시간: ${durationText(stats.span)}`);
  lines.push(`총 세트: ${total}세트`);

  for (const [it, ex] of lifts) {
    lines.push('', `${ex.logName || ex.name} (${logLabel(ex.m)})`);
    it.sets.filter(isDone).forEach((s, i) => lines.push(`- ${i + 1}세트: ${setText(s)}`));
    if (it.memo?.trim()) lines.push(`메모: ${ex.name} - ${oneLine(it.memo)}`);
  }
  const memo = [];
  for (const [it, ex] of timed) {
    const done = it.sets.filter(isDone);
    const sec = done.reduce((n, s) => n + (s.sec ?? 0), 0), km = done.reduce((n, s) => n + (s.km ?? 0), 0);
    memo.push(`${ex.name} ${[sec ? durationText(sec / 60) : '', km ? `${num(km)}km` : ''].filter(Boolean).join(', ')}${it.memo ? ` (${oneLine(it.memo)})` : ''}`);
  }
  if (day.memo?.trim()) memo.push(oneLine(day.memo));
  if (memo.length) lines.push('', `메모: ${memo.join(' / ')}`);
  return lines.join('\n');
}

const oneLine = t => t.trim().replace(/\s*\n+\s*/g, ' / ');

export function setText(s) {
  const load = s.w == null ? '맨몸' : `${num(s.w)}${s.u === 'lb' ? 'lb' : 'kg'}`;
  const word = TYPE_WORD[setType(s)];
  return [`${load} x ${s.r ?? 0}회`, s.rir != null ? `RIR ${num(s.rir)}` : '', word ?? ''].filter(Boolean).join(' | ');
}

