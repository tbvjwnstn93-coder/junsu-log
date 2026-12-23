import { TripScreen } from './trip.js';
import { html, useMemo, useState } from '../../vendor/preact.js';
import { catalog, days, history, records, routines, settings, saveSettings, saveExercises, saveRoutine, deleteRoutine, updateDay } from '../data/store.js';
import { addDays, agoText, longDate, shortDate, shortDateDow, monthWeeks, shiftMonth, dayOf, dowIndex } from '../lib/dates.js';
import { bests } from '../lib/history.js';
import { MUSCLES, toneOf } from '../lib/muscles.js';
import { dayMuscles, dayStats, hasWorkout, newKey } from '../lib/workout.js';
import { asDay, runMeta, runOf, sessions } from '../lib/sessions.js';
import { num } from '../lib/units.js';
import { matches, rankExercises } from '../lib/search.js';
import * as A from './actions.js';
import { closeAll, closeSheet, date, goDay, openSheet, say, sheets, tab, today, user } from './state.js';
import { Icon } from './icons.js';
import { Chip, ChipRow, Field, Sheet, Sticker, SureButton, cx } from './bits.js';
import { ExerciseSheet, PickerSheet } from './picker.js';
import { gymShort } from './log.js';
import { SummarySheet } from './finish.js';
import { CardioSheet } from './cardio.js';
import { FriendSheet } from './friend.js';
import { OddsSheet, RaniSheet } from './draw-tab.js';
import { SetChips, Trend } from './trend.js';
import { weeklySets } from '../lib/weekly.js';
import { ImportSheet, GoalsSheet, GymsSheet, CatalogSheet } from './more.js';
import { RanisSheet, SignSheet } from './gym-tab.js';

const VIEWS = { trip: TripScreen, picker: PickerSheet, exercise: ExerciseSheet, load: LoadSheet, item: ItemSheet, history: HistorySheet, gym: GymSheet, jump: JumpSheet, summary: SummarySheet, memo: MemoSheet, merge: MergeSheet, routine: RoutineSheet, import: ImportSheet, goals: GoalsSheet, gyms: GymsSheet, catalog: CatalogSheet, sign: SignSheet, friend: FriendSheet, rani: RaniSheet, odds: OddsSheet, ranis: RanisSheet, cardio: CardioSheet };
export const Sheets = () => sheets.value.map(s => {
  // 다른 계정이나 연결에 이전 초대 번호, 별명, 수락 화면을 넘기지 않는다.
  const key = s.view === 'friend' ? JSON.stringify([s.id, user.value?.uid, settings.value.friend?.code]) : s.id;
  return html`<${VIEWS[s.view]} key=${key} ...${s.props} />`;
});

const dayItem = k => days.value[date.value]?.items.find(it => it.k === k);

// ── 지난 운동, 루틴 불러오기 ─────────────────────────

function LoadSheet({ m: first = null }) {
  const [m, setM] = useState(first), [open, setOpen] = useState(null), [limit, setLimit] = useState(12);
  // 하루에 두 번 한 날은 회차마다 따로 고를 수 있다. 유산소만 한 회차는 뺀다.
  const past = useMemo(() => Object.values(days.value).filter(d => d.date < date.value && hasWorkout(d)).sort((a, b) => b.date.localeCompare(a.date))
    .flatMap(d => sessions(d).reverse().map(s => ({ d: { ...asDay(d, s), n: s.n }, parts: dayMuscles(s, catalog.value).filter(p => p.m !== '유산소') }))).filter(x => x.parts.length), [days.value, date.value]);
  const list = past.filter(x => !m || (x.parts[0] && x.parts.some(p => p.m === m && p.sets >= x.parts[0].sets * 0.5)));
  const saved = m ? [] : Object.values(routines.value);
  const start = (items, gym) => { closeSheet(); A.loadPlan(items, { gym }); };
  return html`<${Sheet} full title="불러오기" sub="무게와 횟수는 그 종목을 가장 최근에 한 기록으로 채워요.">
    <${ChipRow} label="부위">${MUSCLES.filter(x => x.id !== '유산소').map(x => html`<${Chip} tone=${x.tone} on=${m === x.id} onClick=${() => { setM(m === x.id ? null : x.id); setLimit(12); }}>${x.id}<//>`)}<//>
    ${saved.length > 0 && html`<h3 class="list-title">저장한 루틴</h3><ul class="cards">${saved.map(r => html`<${Plan} key=${r.id} title=${r.name} sub=${`${r.items.length}종목`} items=${r.items} open=${open === r.id} onOpen=${() => setOpen(open === r.id ? null : r.id)} onStart=${() => start(r.items)} extra=${html`<button class="btn small" onClick=${() => openSheet('routine', { id: r.id })}>고치기</button>`} />`)}</ul>`}
    <h3 class="list-title">지난 운동</h3>
    <ul class="cards">${list.slice(0, limit).map(({ d, parts }) => html`<${Plan} key=${`${d.date}-${d.n}`} title=${parts.slice(0, 2).map(p => p.m).join(', ') || '유산소'} tone=${parts[0] && toneOf(parts[0].m)} sub=${`${shortDateDow(d.date)}, ${agoText(d.date, today.value)}${d.gym ? `, ${gymShort(d.gym)}` : ''}`} items=${d.items} open=${open === `${d.date}-${d.n}`} onOpen=${() => setOpen(open === `${d.date}-${d.n}` ? null : `${d.date}-${d.n}`)} onStart=${() => start(d.items, d.gym)} />`)}</ul>
    ${!list.length && html`<p class="quiet">${m ? `${m}을 한 날이 아직 없어요.` : '아직 지난 운동이 없어요.'}</p>`}
    ${list.length > limit && html`<button class="btn wide" onClick=${() => setLimit(limit + 20)}>더 보기</button>`}
  <//>`;
}

function Plan({ title, sub, items, open, onOpen, onStart, tone, extra }) {
  return html`<li class=${cx('plan', open && 'open')} data-tone=${tone}>
    <button class="plan-head" aria-expanded=${open} onClick=${onOpen}>${tone && html`<i class="dot big"></i>`}<span><b>${title}</b><small>${sub}</small></span><${Icon} name=${open ? 'up' : 'down'} size=${20} /></button>
    ${open ? html`<ol class="plan-list">${items.map(it => html`<li>${catalog.value[it.ex]?.name ?? '지워진 종목'}<small>${it.sets.length}세트</small></li>`)}</ol><div class="row">${extra}<button class="btn primary grow" onClick=${onStart}>이대로 시작</button></div>` : ''}
  </li>`;
}

function RoutineSheet({ id }) {
  const r = routines.value[id];
  const [name, setName] = useState(r?.name ?? ''), [items, setItems] = useState(r?.items ?? []);
  if (!r) return null;
  const move = (i, d) => { const next = [...items], j = i + d; if (j < 0 || j >= next.length) return; [next[i], next[j]] = [next[j], next[i]]; setItems(next); };
  return html`<${Sheet} title="루틴 고치기" foot=${html`<button class="btn primary wide" disabled=${!name.trim() || !items.length} onClick=${() => { saveRoutine({ ...r, name: name.trim(), items }); closeSheet(); }}>저장하기</button>`}>
    <${Field} label="이름"><input value=${name} maxlength="40" onInput=${e => setName(e.currentTarget.value)} /><//>
    <ol class="order">${items.map((it, i) => html`<li key=${it.ex}><span>${catalog.value[it.ex]?.name ?? '지워진 종목'}</span><button class="icon-btn" aria-label="위로" disabled=${!i} onClick=${() => move(i, -1)}><${Icon} name="up" size=${20} /></button><button class="icon-btn" aria-label="아래로" disabled=${i === items.length - 1} onClick=${() => move(i, 1)}><${Icon} name="down" size=${20} /></button><button class="icon-btn" aria-label="빼기" onClick=${() => setItems(items.filter((_, j) => j !== i))}><${Icon} name="close" size=${20} /></button></li>`)}</ol>
    <${SureButton} onSure=${() => { deleteRoutine(id); closeSheet(); say('루틴을 지웠어요'); }}>루틴 지우기<//>
  <//>`;
}

// ── 종목 메뉴 ────────────────────────────────────

function ItemSheet({ k }) {
  const it = dayItem(k);
  if (!it) return null;
  const list = days.value[date.value].items.filter(x => runOf(x) === runOf(it)), n = list.findIndex(x => x.k === k);
  const ex = catalog.value[it.ex];
  const Row = ({ icon, onClick, children, danger, disabled }) => html`<button class=${cx('menu-row', danger && 'danger')} disabled=${disabled} onClick=${onClick}><${Icon} name=${icon} /> ${children}</button>`;
  return html`<${Sheet} title=${ex?.name ?? '종목'}>
    <div class="menu">
      <${Row} icon="chart" onClick=${() => openSheet('history', { exId: it.ex })}>지난 기록 보기<//>
      <${Row} icon="note" onClick=${() => openSheet('memo', { k })}>${it.memo ? '메모 고치기' : '메모 쓰기'}<//>
      <${Row} icon="swap" onClick=${() => openSheet('picker', { swap: k })}>다른 종목으로 바꾸기<//>
      <${Row} icon="pencil" onClick=${() => openSheet('exercise', { id: it.ex })}>종목 정보 고치기<//>
      <div class="row"><${Row} icon="up" disabled=${n <= 0} onClick=${() => A.moveItem(k, -1)}>위로<//><${Row} icon="down" disabled=${n >= list.length - 1} onClick=${() => A.moveItem(k, 1)}>아래로<//></div>
      <p class="quiet">지금 ${list.length}종목 중 ${n + 1}번째</p>
      <${Row} icon="trash" danger onClick=${() => { closeSheet(); A.removeItem(k); }}>오늘 기록에서 빼기<//>
    </div>
  <//>`;
}

function MemoSheet({ k }) {
  const it = dayItem(k), [text, setText] = useState(it?.memo ?? '');
  if (!it) return null;
  return html`<${Sheet} title="메모" sub="다음에 이 종목을 할 때 위에 보여 줘요. 시트 높이나 그립을 적어 두면 편해요." foot=${html`<button class="btn primary wide" onClick=${() => { A.setItemMemo(k, text); closeSheet(); }}>저장하기</button>`}>
    <textarea class="big-text" rows="4" maxlength="500" value=${text} onInput=${e => setText(e.currentTarget.value)} placeholder="예: 시트 4칸, 그립 넓게"></textarea>
  <//>`;
}

// ── 종목별 기록 ───────────────────────────────────

function HistorySheet({ exId }) {
  const ex = catalog.value[exId], list = history.value[exId] ?? [];
  const [limit, setLimit] = useState(10);
  const assist = ex?.basis === 'assist', { top, power } = bests(list, { assist });
  const open = key => { closeAll(); goDay(key); };
  return html`<${Sheet} full title=${ex?.name ?? '종목'} sub=${`${list.length}번 했어요`}>
    ${!list.length ? html`<div class="none"><${Sticker} name="think" size=${112} /><p>아직 기록이 없어요. 오늘이 첫날이에요.</p></div>` : html`
      <div class="bests" data-tone=${toneOf(ex.m)}>
        ${top && html`<div><span>${assist ? '가장 적은 보조' : top.set.w == null ? '최고 횟수' : '최고 무게'}</span><b>${top.set.w == null ? `${top.set.r}회` : `${num(top.set.w)}${top.set.u ?? 'kg'}`}</b><small>${top.set.w == null ? '' : `${top.set.r}회, `}${shortDate(top.date)}</small></div>`}
        ${power && html`<div><span>추정 1RM</span><b>${num(power.value, 0)}kg</b><small>${num(power.set.w)}×${power.set.r}, ${shortDate(power.date)}</small></div>`}
      </div>
      <${Trend} list=${list} assist=${assist} tone=${toneOf(ex.m)} onOpen=${open} />
      <ul class="past">${list.slice(0, limit).map(h => { return html`<li key=${h.date}><button onClick=${() => open(h.date)}><b>${shortDateDow(h.date)}</b><span>${agoText(h.date, today.value)}${h.gym ? `, ${gymShort(h.gym)}` : ''}</span></button><${SetChips} sets=${h.sets} />${h.memo ? html`<p class="ex-memo">${h.memo}</p>` : ''}</li>`; })}</ul>
      ${list.length > limit && html`<button class="btn wide" onClick=${() => setLimit(limit + 20)}>더 보기</button>`}`}
    <button class="btn ghost" onClick=${() => openSheet('exercise', { id: exId })}><${Icon} name="pencil" size=${20} /> 종목 정보 고치기</button>
  <//>`;
}

// ── 헬스장, 날짜 ──────────────────────────────────

// 같은 요일에 자주 간 헬스장을 먼저 보여 준다.
function usual(key) {
  const n = {};
  for (let w = 1; w <= 8; w++) { const g = days.value[addDays(key, -7 * w)]?.gym; if (g) n[g] = (n[g] ?? 0) + 1; }
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

function GymSheet() {
  const cur = runMeta(days.value[date.value], A.fillRun()).gym, guess = usual(date.value);
  const [name, setName] = useState('');
  const list = [...settings.value.gyms].filter(g => !g.off).sort((a, b) => (b.id === guess) - (a.id === guess));
  const pick = id => { A.setGym(id); closeSheet(); };
  return html`<${Sheet} title="어디서 운동해요?" sub="고르면 이 헬스장 기구와 기록을 먼저 보여 줘요.">
    <ul class="cards">${list.map(g => html`<li key=${g.id}><button class=${cx('gym-row', cur === g.id && 'on')} onClick=${() => pick(cur === g.id ? null : g.id)}><${Icon} name="pin" /> <span><b>${g.name}</b>${g.id === guess ? html`<small>${'일월화수목금토'[dowIndex(date.value)]}요일에 자주 가요</small>` : ''}</span>${cur === g.id && html`<${Icon} name="check" />`}</button></li>`)}</ul>
    <form class="row" onSubmit=${e => { e.preventDefault(); if (!name.trim()) return; const g = { id: `g_${newKey()}`, name: name.trim() }; saveSettings({ gyms: [...settings.value.gyms, g] }); pick(g.id); }}><input class="grow" aria-label="새 헬스장 이름" placeholder="새 헬스장 이름" maxlength="30" value=${name} onInput=${e => setName(e.currentTarget.value)} /><button class="btn" disabled=${!name.trim()}>추가</button></form>
  <//>`;
}

function JumpSheet() {
  const [[y, m], set] = useState([Number(date.value.slice(0, 4)), Number(date.value.slice(5, 7))]);
  return html`<${Sheet} title="날짜 고르기">
    <div class="cal-head"><button class="icon-btn" aria-label="지난달" onClick=${() => set(shiftMonth(y, m, -1))}><${Icon} name="left" /></button><strong>${y}년 ${m}월</strong><button class="icon-btn" aria-label="다음 달" onClick=${() => set(shiftMonth(y, m, 1))}><${Icon} name="right" /></button></div>
    <${MonthGrid} y=${y} m=${m} picked=${date.value} onPick=${key => { closeSheet(); goDay(key); }} />
  <//>`;
}

// 하루 = 떡 한 덩이. 그날 한 부위가 세트 수만큼 층으로 쌓이고, 층마다 부위 이름이 적힌다.
// week = { picked, onPick }을 주면 줄 끝에 그 주의 세트 수가 버튼으로 나온다. focus를 주면 그 부위를 한 날만 또렷하다.
export function MonthGrid({ y, m, picked, onPick, week, focus }) {
  const start = settings.value.weekStart, weeks = monthWeeks(y, m, start);
  return html`<div class=${cx('month', week && 'with-week')} role="grid" aria-label=${`${y}년 ${m}월`}>
    <div class="dow" role="row">${Array.from({ length: 7 }, (_, i) => '일월화수목금토'[(i + start) % 7]).map(d => html`<span role="columnheader">${d}</span>`)}${week && html`<span role="columnheader">주 합계</span>`}</div>
    ${weeks.map(w => { const from = w[0].key, sum = week && weeklySets(days.value, catalog.value, from, start); return html`<div class=${cx('week', week && week.picked === from && 'picked', from > today.value && 'later')} role="row">${w.map(({ key, inMonth }) => {
      const all = dayMuscles(days.value[key], catalog.value), cardio = !all.length && hasWorkout(days.value[key]);
      const parts = cardio ? [{ m: '유산소' }] : all.slice(0, 3), risen = records.value[key];
      return html`<button role="gridcell" class=${cx('day', !inMonth && 'out', key === today.value && 'today', key === picked && 'picked', key > today.value && 'future', focus && !all.some(p => p.m === focus) && 'dim')} aria-label=${`${longDate(key)}${all.length ? `, ${all.map(p => p.m === '유산소' ? `유산소 ${dayStats(days.value[key]).minutes}분` : `${p.m} ${p.sets}세트`).join(', ')}` : ''}`} onClick=${() => onPick(key)}>
        <span>${dayOf(key)}</span>
        ${parts.length ? html`<i class="cake" data-n=${parts.length}>${parts.map(p => html`<u data-tone=${toneOf(p.m)} class=${cx(p.m.length > 2 && 'long', focus && p.m !== focus && 'faint')}>${p.m}</u>`)}</i>` : html`<i class="crumb"></i>`}
        ${risen && html`<b class="rise-dot"></b>`}
      </button>`;
    })}${week && (sum.total ? html`<button class="week-btn" aria-pressed=${week.picked === from} aria-label=${`${shortDate(sum.from)}부터 한 주, ${sum.total}세트. 부위별로 보기`} onClick=${() => week.onPick(from)}><b>${sum.total}</b><small>세트</small></button>` : html`<span class="week-btn none"></span>`)}</div>`; })}
  </div>`;
}

// ── 종목 합치기 ───────────────────────────────────

function MergeSheet({ id }) {
  const [q, setQ] = useState(''), [to, setTo] = useState(null);
  const ex = catalog.value[id], n = (history.value[id] ?? []).length;
  const list = rankExercises(Object.values(catalog.value).filter(x => x.id !== id && !x.off && x.m === ex.m && matches(x, q)), history.value, null).slice(0, 40);
  const go = () => {
    const hit = Object.values(days.value).filter(d => d.items.some(it => it.ex === id));
    for (const d of hit) updateDay(d.date, x => { for (const it of x.items) if (it.ex === id) it.ex = to; }, { delay: 0 });
    for (const r of Object.values(routines.value)) if (r.items.some(it => it.ex === id)) saveRoutine({ ...r, items: r.items.map(it => (it.ex === id ? { ...it, ex: to } : it)) });
    saveExercises([{ ...ex, off: 1, mergedTo: to }, { ...catalog.value[to], gyms: [...new Set([...(catalog.value[to].gyms ?? []), ...(ex.gyms ?? [])])] }]);
    say(`${hit.length}일의 기록을 옮겼어요`); closeAll();
  };
  return html`<${Sheet} full title="종목 합치기" sub=${`${ex.name} 기록 ${n}번을 다른 종목으로 옮기고, 이 이름은 목록에서 숨겨요.`} foot=${to && html`<${SureButton} cls="btn primary wide" ask="되돌릴 수 없어요. 한 번 더 누르면 합쳐요" onSure=${go}>${catalog.value[to].name}, 여기로 합치기<//>`}>
    <div class="search"><${Icon} name="search" size=${20} /><input type="search" aria-label="합칠 종목 검색" placeholder="합칠 종목 찾기" value=${q} onInput=${e => setQ(e.currentTarget.value)} /></div>
    <ul class="ex-list">${list.map(x => html`<li class=${cx('ex-row', to === x.id && 'has')} data-tone=${toneOf(x.m)}><button class="ex-pick" onClick=${() => setTo(x.id)}><i class="dot big"></i><span><b>${x.name}</b><small>${(history.value[x.id] ?? []).length}번 기록</small></span>${to === x.id && html`<${Icon} name="check" />`}</button></li>`)}</ul>
  <//>`;
}
