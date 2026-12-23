import { TripNudge } from './trip.js';
import { html, useMemo, useState } from '../../vendor/preact.js';
import { catalog, days, history, progress, records, settings, updateDay } from '../data/store.js';
import { addDays, durationText, longDate, shortDate, shortDateDow } from '../lib/dates.js';
import { EFFORT, exportText } from '../lib/export-text.js';
import { compareSets, sameRunBefore, setGap, timeTotal, topSet } from '../lib/finish.js';
import { lastRecord } from '../lib/history.js';
import { recordCount } from '../lib/records.js';
import { toneOf } from '../lib/muscles.js';
import { riceSacks, unlockedAt } from '../lib/gym.js';
import { asDay, runOf, sessions, tidyRuns } from '../lib/sessions.js';
import { num, weightText } from '../lib/units.js';
import { goalProgress, lastTrained, weeklySets } from '../lib/weekly.js';
import { dayMuscles, dayStats, hasWorkout, isDone, isTimedSet, matchesMode } from '../lib/workout.js';
import * as A from './actions.js';
import { NextGift } from './gym-tab.js';
import { goDraw } from './pair.js';
import { CARDIO_MIN, PAY, SINCE, WORK_SETS, careOf, payOf } from '../lib/gacha.js';
import { Icon } from './icons.js';
import { gymShort } from './log.js';
import { GoalRows, PartBars } from './part-bars.js';
import { closeAll, closeSheet, date, openSheet, say, tab, today } from './state.js';
import { SetChips } from './trend.js';
import { Chip, Sheet, Sticker, cx } from './bits.js';

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 아래 방법으로 한 번 더 */ }
  const el = document.createElement('textarea');
  el.value = text; el.setAttribute('readonly', ''); el.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.append(el); el.select(); el.setSelectionRange(0, text.length);
  const ok = document.execCommand('copy'); el.remove();
  return ok;
}

// 무게와 횟수는 한 덩어리로 줄이 바뀐다.
const setLine = s => (s.w == null ? `${s.r}회` : `${weightText(s.w, s.u)}\u00a0×\u00a0${s.r}`);
const timeLine = ({ sec, km }) => [sec > 0 && durationText(sec / 60), km > 0 && `${num(km)}km`].filter(Boolean).join(', ');

// 운동을 마치고 보는 화면. 위에서부터 오늘 한 것(지난번과 비교), 하루 합계, 이번 주, 남길 것 순서다.
// n은 몇 회차인지. 하루에 여러 번 했으면 그 회차만 보여 준다.
export function SummarySheet({ n = 1 }) {
  const key = date.value, whole = days.value[key], runs = sessions(whole), one = runs.find(x => x.n === n) ?? runs.at(-1);
  const [open, setOpen] = useState(null), [text, showText] = useState(false), [name, setName] = useState(null);
  const before = useMemo(() => one && sameRunBefore(days.value, catalog.value, key, one.n), [days.value, catalog.value, key, one?.n]);
  if (!one) return null;
  const day = asDay(whole, one), many = runs.length > 1, lifted = one.items.some(it => catalog.value[it.ex]?.mode !== 'time' && it.sets.some(s => isDone(s) && !isTimedSet(s)));
  const s = dayStats(day), parts = dayMuscles(day, catalog.value), rec = records.value[key] ?? {}, isToday = key === today.value;
  const done = day.items.filter(it => it.sets.some(isDone)), risen = recordCount(rec, done);
  const nth = Object.values(days.value).filter(d => d.date <= key && hasWorkout(d)).length, gifts = isToday && one.nth === 1 ? unlockedAt(nth) : [];
  const undone = day.items.reduce((n, it) => n + it.sets.filter(x => !isDone(x)).length, 0);

  const send = async () => {
    const ok = await copyText(exportText(whole, catalog.value, one.n)), url = settings.value.logUrl;
    say(ok ? '복사했어요. 트레이닝 로그에 붙여넣으면 돼요.' : '복사하지 못했어요. 아래 글을 직접 길게 눌러 복사해 주세요.', url && ok ? { label: '열기', action: () => window.open(url, '_blank', 'noopener') } : {});
    if (!ok) showText(true);
  };

  return html`<${Sheet} full title=${`${isToday ? '오늘' : longDate(key)}${many ? ` ${one.nth}번째` : ''}${isToday || many ? ' 운동' : ''}`} foot=${lifted ? html`<button class="btn primary wide" onClick=${send}><${Icon} name="copy" /> 트레이닝 로그로 보낼 글 복사</button>` : html`<button class="btn primary wide" onClick=${() => closeSheet()}>좋아요</button>`}>
    <div class="sum">
      <h1>${risen ? `${risen}종목이 떡상했어요` : isToday ? '잘 쪄졌어요' : '이날의 운동'}</h1>
      <p class="sum-sub">${nth}번째 운동 날${done.length > 1 ? `, ${done.length}층으로 쌓았어요` : one.nth > 1 ? `, 하루에 ${one.nth}번이나 했어요` : ''}</p>
      <${Sticker} name=${risen ? 'cheer' : 'done'} size=${132} />
    </div>
    <ol class="slab">${done.map((it, i) => html`<${Layer} key=${it.k} it=${it} i=${done.length - i} day=${day} risen=${!!rec[it.k]} open=${open === it.k} onTap=${() => setOpen(open === it.k ? null : it.k)} />`)}</ol>
    ${undone > 0 && html`<p class="note-box">아직 안 한 세트가 ${undone}개 남아 있어요. 보낼 때와 집계할 때는 빠져요. <button class="link" onClick=${() => updateDay(key, d => { for (const it of d.items) if (runOf(it) === one.n) it.sets = it.sets.filter(isDone); d.items = d.items.filter(it => it.sets.length); tidyRuns(d); })}>남은 세트 지우기</button></p>`}
    ${gifts.map(g => html`<div class="gift-new" key=${g.id ?? g.name}>${g.kind === 'member' ? html`<${Sticker} name=${`member-${g.id}`} size=${72} />` : html`<${Icon} name="star" size=${26} />`}<p>${g.kind === 'member' ? html`<b>${g.name}</b> 회원이 새로 등록했어요` : g.kind === 'goods' ? html`<b>${g.name}</b>, 체육관에 새로 들어왔어요` : html`쑥떡이가 <b>${g.name}</b> 단계가 됐어요`}</p><button class="btn small" onClick=${() => { closeAll(); tab.value = 'gym'; }}>구경 가기</button></div>`)}
    <${Earned} day=${whole} />
    ${isToday && html`<${TripNudge} />`}
    <${Totals} s=${s} before=${before} gap=${setGap(day)} />
    <${ThisWeek} dayKey=${key} items=${day.items} parts=${parts} isToday=${isToday} />
    ${lifted && html`<${Where} day=${day} n=${one.n} />`}
    <label class="sum-memo"><h3>${isToday ? '오늘 한 줄' : '메모'}</h3><textarea rows="2" maxlength="2000" placeholder="몸 상태, 통증, 오늘 느낌" value=${day.memo ?? ''} onInput=${e => A.setRunMemo(one.n, e.currentTarget.value)}></textarea></label>
    <div class="sum-more">${lifted && html`<button class="btn" aria-expanded=${text} onClick=${() => showText(!text)}>${text ? '글 접기' : '보낼 글 보기'}</button>`}${lifted && name == null && html`<button class="btn" onClick=${() => setName(parts.slice(0, 2).map(x => x.m).join(', '))}><${Icon} name="star" size=${18} /> 루틴으로 저장</button>`}</div>
    ${name != null && html`<form class="row" onSubmit=${e => { e.preventDefault(); if (!name.trim()) return; A.saveAsRoutine(name, one.n); setName(null); say('루틴으로 저장했어요'); }}><input class="grow" aria-label="루틴 이름" value=${name} maxlength="40" onInput=${e => setName(e.currentTarget.value)} /><button class="btn primary" disabled=${!name.trim()}>저장</button></form>`}
    ${text && html`<pre class="export" tabindex="0">${exportText(whole, catalog.value, one.n)}</pre>`}
    ${isToday && html`<${NextGift} p=${progress.value} />`}
  <//>`;
}

// ── 이날 기록으로 받은 뽑기권 ──
function Earned({ day }) {
  if (day.date !== today.value || day.date < SINCE) return null;
  const c = careOf(day), n = payOf(c);
  const more = [!c.workout && `준비세트 빼고 ${Math.max(1, WORK_SETS - c.sets)}세트 더 하면 ${PAY.workout}장`, !c.cardio && `유산소 ${CARDIO_MIN}분이면 1장`].filter(Boolean).join(', ');
  return html`<button class="rani-row earned" onClick=${() => { closeAll(); goDraw(); }}><${Icon} name="ticket" size=${28} /><span><b>${n ? `오늘 뽑기권 ${n}장 받았어요` : '오늘 받은 뽑기권은 아직 없어요'}</b><small>${more || '오늘 받을 수 있는 건 다 받았어요'}</small></span><${Icon} name="right" size=${20} /></button>`;
}

// ── 오늘 쌓은 떡: 한 종목이 한 층. 기록 화면도 같이 쓴다 ──
export function Layer({ it, i, day, risen, open, onTap }) {
  const ex = catalog.value[it.ex] ?? { id: it.ex, name: '지워진 종목', m: '유산소' }, how = { assist: ex.basis === 'assist' };
  const sets = it.sets.filter(isDone), mismatch = sets.some(s => !matchesMode(s, ex));
  const last = mismatch ? null : lastRecord(history.value, it.ex, day.date, day.gym);
  const time = isTimedSet(sets[0]), top = topSet(sets, how), was = topSet(last?.sets, how), diff = compareSets(sets, last?.sets, how);
  const eff = time && EFFORT[timeTotal(sets).eff];
  const current = mismatch && sets.length > 1 ? '기록 보기' : time ? timeLine(timeTotal(sets)) : setLine(top);
  const prior = was && (time ? timeLine(timeTotal(last.sets)) : setLine(was));
  return html`<li data-tone=${toneOf(ex.m)} class=${cx(open && 'open')} style=${`--i:${i}`}>
    <button aria-expanded=${open} onClick=${onTap}>
      <span><b>${ex.name}</b><small>${risen && html`<i class="risen">떡상</i>`}${mismatch ? '종목 확인 필요' : [!time && `${sets.length}세트`, eff, prior ? `지난번 ${prior}` : '처음 해 봤어요'].filter(Boolean).join(', ')}</small></span>
      <em>${current}${diff && html`<small class=${['down', 'same', 'up'][diff.dir + 1]}>${diff.text}</small>`}</em>
    </button>
    ${open && html`<div class="layer-more">
      ${mismatch && html`<p class="ex-memo">종목과 기록 방식이 달라요. 고치기에서 실제로 한 종목을 골라 주세요.</p>`}
      ${it.memo && html`<p class="ex-memo">${it.memo}</p>`}
      <h4>${day.date === today.value ? '오늘' : shortDate(day.date)}</h4><${SetChips} sets=${sets} />
      ${last && html`<h4>지난번 ${shortDateDow(last.date)}${last.gym ? `, ${gymShort(last.gym)}` : ''}</h4><${SetChips} sets=${last.sets} />`}
      <button class="link" onClick=${() => openSheet('history', { exId: it.ex })}>기록 그래프 보기</button>
    </div>`}
  </li>`;
}

// ── 하루 합계: 같은 부위를 한 지난날과 나란히 ──
function Totals({ s, before, gap }) {
  const b = before?.stats, sacks = riceSacks(s.volume);
  const cells = [
    ['세트', s.sets, '', b?.sets],
    ['든 무게', s.volume, 'kg', b?.volume],
    ['시간', Math.max(s.span ?? 0, s.minutes), '분', b && Math.max(b.span ?? 0, b.minutes)],
    ['거리', s.km, 'km', b?.km],
  ].filter(([, v]) => v > 0);
  if (!cells.length) return null;
  const rest = gap && Math.round(gap / 10) * 10, min = Math.floor(rest / 60), sec = rest % 60;
  const words = [sacks > 1 && `쌀 ${sacks.toLocaleString()}가마니만큼 들었어요.`, rest && `세트 사이는 보통 ${[min && `${min}분`, sec && `${sec}초`].filter(Boolean).join(' ')}${sec ? '였어요' : '이었어요'}.`].filter(Boolean);
  return html`<section class="sum-box"><h3>${before ? `지난 ${before.m} 운동(${shortDate(before.date)})과 비교` : '모두 더하면'}</h3>
    <dl>${cells.map(([name, v, unit, was]) => html`<div><dt>${name}</dt><dd>${v.toLocaleString()}<small>${unit}</small></dd>${before && html`<dd class="was">${was > 0 ? `지난번 ${was.toLocaleString()}${unit}` : ''}</dd>`}</div>`)}</dl>
    ${words.map(w => html`<p>${w}</p>`)}
  </section>`;
}

// ── 이번 주: 오늘 한 부위가 얼마나 찼는지, 오래 쉰 부위는 어디인지 ──
function ThisWeek({ dayKey, items, parts, isToday }) {
  const { weekStart, goals } = settings.value;
  const now = weeklySets(days.value, catalog.value, dayKey, weekStart), last = weeklySets(days.value, catalog.value, addDays(dayKey, -7), weekStart);
  const mine = Object.fromEntries(parts.filter(p => p.m !== '유산소').map(p => [p.m, p.sets])), only = from => Object.fromEntries(Object.keys(mine).map(m => [m, from[m] ?? 0]));
  const subs = new Set(items.filter(it => it.sets.some(s => isDone(s) && matchesMode(s, catalog.value[it.ex]))).map(it => catalog.value[it.ex]?.s ?? catalog.value[it.ex]?.m));
  const touched = goalProgress(goals, now.sub).filter(g => g.subs.some(x => subs.has(x)));
  const rested = isToday ? Object.entries(lastTrained(days.value, catalog.value, dayKey)).filter(([m, v]) => m !== '유산소' && !mine[m] && v.ago >= 2 && v.ago <= 60).sort((a, b) => b[1].ago - a[1].ago).slice(0, 3) : [];
  const ran = parts.some(p => p.m === '유산소');
  if (!Object.keys(mine).length && !ran) return null;
  return html`<section class="sum-box"><div class="bars-head"><h3>${isToday ? '이번 주 여기까지' : '그 주 합계'}</h3><p><i class="key"></i>${isToday ? '이번 주' : '그 주'}<i class="key was"></i>${isToday ? '지난주' : '전주'}</p></div>
    <${PartBars} main=${only(now.main)} before=${only(last.main)} cardio=${ran ? [now.cardio, last.cardio] : null} note=${m => `${isToday ? '오늘' : '이날'} +${mine[m]}`} />
    ${touched.length > 0 && html`<${GoalRows} goals=${touched} live=${isToday} />`}
    ${rested.length > 0 && html`<p class="rested"><b>오래 쉰 부위</b>${rested.map(([m, v]) => html`<span data-tone=${toneOf(m)}><i class="dot"></i>${m} ${v.ago}일째</span>`)}</p>`}
  </section>`;
}

// ── 헬스장을 안 골랐으면 여기서 한 번에 ──
function Where({ day, n }) {
  const list = settings.value.gyms.filter(g => !g.off);
  if (day.gym || !list.length) return null;
  return html`<section class="sum-box"><h3>어디서 했어요?</h3><div class="wheres" role="group" aria-label="헬스장 고르기">${list.map(g => html`<${Chip} key=${g.id} onClick=${() => { A.setGym(g.id, n); say(`${g.short || g.name}, 적어 뒀어요`); }}>${g.short || g.name}<//>`)}</div><p>적어 두면 다음에 같은 헬스장 기록부터 보여 줘요.</p></section>`;
}
