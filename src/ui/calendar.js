import { html, signal, useMemo } from '../../vendor/preact.js';
import { catalog, days, records } from '../data/store.js';
import { longDate, shiftMonth } from '../lib/dates.js';
import { dayMuscles, dayStats, hasWorkout } from '../lib/workout.js';
import { recordCount } from '../lib/records.js';
import { MUSCLES, toneOf } from '../lib/muscles.js';
import { num } from '../lib/units.js';
import { goDay, today } from './state.js';
import { Icon } from './icons.js';
import { MonthGrid } from './sheets.js';
import { gymShort } from './log.js';
import { cx } from './bits.js';

const month = signal(null), picked = signal(null);

export function CalendarTab() {
  const [y, m] = month.value ?? [Number(today.value.slice(0, 4)), Number(today.value.slice(5, 7))];
  const move = n => { month.value = shiftMonth(y, m, n); picked.value = null; };
  const prefix = `${y}-${String(m).padStart(2, '0')}`;
  const sum = useMemo(() => {
    const list = Object.values(days.value).filter(d => d.date.startsWith(prefix) && hasWorkout(d)), parts = {};
    let sets = 0, risen = 0;
    for (const d of list) { sets += dayStats(d).sets; risen += recordCount(records.value[d.date]); for (const p of dayMuscles(d, catalog.value)) parts[p.m] = (parts[p.m] ?? 0) + p.sets; }
    return { n: list.length, sets, risen, parts };
  }, [days.value, prefix, records.value, catalog.value]);
  const isNow = today.value.startsWith(prefix);
  return html`<div class="calendar">
    <header class="cal-head big"><h1><small>${y}년</small>${m}월</h1><div>${!isNow && html`<button class="btn small" onClick=${() => { month.value = null; picked.value = null; }}>이번 달</button>`}<button class="icon-btn" aria-label="지난달" onClick=${() => move(-1)}><${Icon} name="left" /></button><button class="icon-btn" aria-label="다음 달" onClick=${() => move(1)}><${Icon} name="right" /></button></div></header>
    <${MonthGrid} y=${y} m=${m} picked=${picked.value} onPick=${key => { if (!hasWorkout(days.value[key]) && !days.value[key]) goDay(key); else picked.value = picked.value === key ? null : key; }} />
    <div class="legend">${MUSCLES.filter(x => sum.parts[x.id]).map(x => html`<span data-tone=${x.tone}><i class="dot"></i>${x.id}<b>${sum.parts[x.id]}</b></span>`)}</div>
    ${picked.value ? html`<${DayCard} date=${picked.value} />` : html`<dl class="month-sum"><div><dt>운동한 날</dt><dd>${sum.n}<small>일</small></dd></div><div><dt>세트</dt><dd>${sum.sets.toLocaleString()}</dd></div><div><dt>떡상</dt><dd>${sum.risen}<small>번</small></dd></div></dl>`}
  </div>`;
}

function DayCard({ date }) {
  const day = days.value[date], s = dayStats(day), rec = records.value[date] ?? {};
  if (!day) return null;
  return html`<section class="day-card">
    <header><div><h2>${longDate(date)}</h2><p>${[day.gym && gymShort(day.gym), s.sets && `${s.sets}세트`, s.span && `${s.span}분`].filter(Boolean).join(', ')}</p></div><button class="btn small primary" onClick=${() => goDay(date)}>기록 열기</button></header>
    <ul>${day.items.map(it => { const ex = catalog.value[it.ex], done = it.sets.filter(x => x.ok); const top = done.reduce((a, x) => ((x.w ?? 0) > (a?.w ?? -1) ? x : a), null); return html`<li key=${it.k} data-tone=${toneOf(ex?.m)}><i class="dot"></i><span>${ex?.name ?? '지워진 종목'}</span>${rec[it.k] ? html`<b class="risen">떡상</b>` : ''}<em class=${cx(!top && 'quiet')}>${top ? (top.sec !== undefined ? `${num((top.sec ?? 0) / 60, 0)}분` : `${top.w == null ? '맨몸' : num(top.w)}×${top.r}, ${done.length}세트`) : '안 함'}</em></li>`; })}</ul>
    ${day.memo && html`<p class="ex-memo">${day.memo}</p>`}
  </section>`;
}
