import { html, useEffect, useState } from '../../vendor/preact.js';
import { catalog, records } from '../data/store.js';
import { durationText } from '../lib/dates.js';
import { toneOf } from '../lib/muscles.js';
import { recordCount } from '../lib/records.js';
import { asDay, runTimes } from '../lib/sessions.js';
import { dayMuscles, dayStats, isDone, spanOf } from '../lib/workout.js';
import { Layer } from './finish.js';
import { Icon } from './icons.js';
import { gymShort } from './log.js';
import { openSheet, run, today } from './state.js';
import { Sticker, cx } from './bits.js';

// 26세트, 1시간 10분, 유산소 30분
export const statWords = s => [s.sets && `${s.sets}세트`, s.span && durationText(s.span), s.minutes && `유산소 ${durationText(s.minutes)}`].filter(Boolean).join(', ');

const hhmm = t => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
// 몇 시부터 몇 시까지. 나중에 따로 고친 세트의 시각은 빼고 잰다(spanOf).
export function timeWords(s) {
  const t = runTimes(s), span = spanOf(s.items.flatMap(it => it.sets.filter(x => isDone(x) && x.at).map(x => x.at)));
  if (span) return `${hhmm(span.from)}~${hhmm(span.to)}`;
  return t && t.to - t.from < 10 * 6e4 ? hhmm(t.to) : '';
}

// 달력에 나오는 것과 같은 작은 떡
export const MiniCake = ({ parts }) => html`<i class="cake mini" data-n=${Math.min(3, parts.length)} aria-hidden="true">${parts.slice(0, 3).map(p => html`<u data-tone=${toneOf(p.m)} class=${cx(p.m.length > 2 && 'long')}>${p.m}</u>`)}</i>`;

// 한 줄로 접은 운동 한 번
export function BakedRow({ day, s, title, onClick, icon = 'down' }) {
  const part = asDay(day, s), stats = dayStats(part), parts = dayMuscles(part, catalog.value);
  return html`<button class="baked-row" onClick=${onClick}><${MiniCake} parts=${parts} /><span><b>${title}</b><small>${[timeWords(s), gymShort(s.gym)].filter(Boolean).join(', ')}</small><small>${statWords(stats)}</small></span><${Icon} name=${icon} size=${20} /></button>`;
}

// 마친 운동 한 번. 기록 화면에서 종목 칸 대신 나온다. wide면 펼친 채로 시작한다.
export function Baked({ day, s, many, wide }) {
  const [open, setOpen] = useState(wide), [layer, setLayer] = useState(null);
  useEffect(() => setOpen(wide), [wide]);
  const isToday = day.date === today.value, done = s.items.filter(it => it.sets.some(isDone));
  // 다른 회차가 열려 있어도 미완료 세트만 남은 회차로 돌아갈 수 있다.
  if (!done.length && s.items.length) return html`<button class="btn wide" onClick=${() => { run.value = s.n; }}>${s.nth}번째 운동 이어서 기록하기</button>`;
  if (!done.length) return s.memo ? html`<p class="ex-memo">${s.memo}</p>` : null;
  const part = asDay(day, s), stats = dayStats(part), rec = records.value[day.date] ?? {}, risen = recordCount(rec, done);
  const title = many ? `${s.nth}번째 운동` : isToday ? '오늘 운동, 잘 쪄졌어요' : '이날의 운동';
  if (!open) return html`<${BakedRow} day=${day} s=${s} title=${title} onClick=${() => setOpen(true)} />`;
  return html`<section class=${cx('baked', isToday && 'fresh')}>
    <header><div><h2>${title}</h2><p>${[timeWords(s), gymShort(s.gym), risen && `떡상 ${risen}`].filter(Boolean).join(', ') || statWords(stats)}</p></div>${many && html`<button class="icon-btn" aria-label=${`${title} 접기`} onClick=${() => setOpen(false)}><${Icon} name="up" /></button>`}</header>
    ${isToday && wide && html`<${Sticker} name=${risen ? 'cheer' : 'done'} size=${118} />`}
    <ol class="slab">${done.map((it, i) => html`<${Layer} key=${it.k} it=${it} i=${done.length - i} day=${part} risen=${!!rec[it.k]} open=${layer === it.k} onTap=${() => setLayer(layer === it.k ? null : it.k)} />`)}</ol>
    ${s.memo && html`<p class="ex-memo">${s.memo}</p>`}
    <div class="baked-foot"><button class="btn" onClick=${() => openSheet('summary', { n: s.n })}><${Icon} name="chart" size=${20} /> 마무리 보기</button><button class="btn" onClick=${() => { run.value = s.n; }}><${Icon} name="pencil" size=${20} /> 고치기</button></div>
  </section>`;
}
