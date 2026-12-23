import { isDone, dayStats, setType } from './workout.js';
import { durationText } from './dates.js';
import { logLabel } from './muscles.js';
import { num } from './units.js';
import { asDay, sessions } from './sessions.js';

export const EFFORT = { 1: '가볍게', 2: '보통', 3: '힘들게' };
const TYPE_WORD = { warmup: '워밍업', drop: '드롭', assist: '보조 받음', partial: '부분 반복' };

// 트레이닝 로그의 '운동기록 붙여넣기'가 읽는 글 형식.
// 총 세트는 실제로 적은 줄 수와 같아야 경고가 뜨지 않는다. 시간으로 적는 종목은 메모로 보낸다.
// 하루에 여러 번 했으면 회차(n)마다 따로 보낸다. 트레이닝 로그가 [2회차]를 읽어 같은 날 기록을 나눠 저장한다.
// 유산소만 한 회차는 세트가 없어 혼자 보낼 수 없으므로, 그날 마지막 근력 회차의 메모에 함께 적는다.
export function exportText(whole, catalog, n = null) {
  const all = sessions(whole), s = all.find(x => x.n === n), day = s ? asDay(whole, s) : whole;
  const lines = [`${day.date} 운동 기록`, `■ ${day.date}`, ...(s && all.length > 1 ? [`[${s.nth}회차]`] : [])];
  const stats = dayStats(day);
  const split = items => {
    const lifts = [], timed = [];
    for (const it of items) {
      const ex = catalog[it.ex];
      if (!ex || !it.sets.some(isDone)) continue;
      (ex.mode === 'time' ? timed : lifts).push([it, ex]);
    }
    return { lifts, timed };
  };
  const { lifts, timed } = split(day.items);
  if (s && lifts.length && s.n === all.findLast(x => split(x.items).lifts.length).n) for (const x of all) if (x.n !== s.n && !split(x.items).lifts.length) timed.push(...split(x.items).timed);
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
    const eff = EFFORT[Math.max(0, ...done.map(x => x.eff ?? 0))];
    memo.push(`${ex.name} ${[sec ? durationText(sec / 60) : '', km ? `${num(km)}km` : '', eff].filter(Boolean).join(', ')}${it.memo ? ` (${oneLine(it.memo)})` : ''}`);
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

