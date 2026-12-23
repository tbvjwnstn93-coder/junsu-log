import { html, useEffect, useMemo, useRef, useState } from '../../vendor/preact.js';
import { days, catalog, history, records, routines, settings } from '../data/store.js';
import { addDays, agoText, dow, longDate, monthOf, dayOf, shortDateDow } from '../lib/dates.js';
import { judge, lastRecord, target } from '../lib/history.js';
import { earlierForRecord } from '../lib/records.js';
import { dayMuscles, dayStats, isDone, matchesMode, SET_TYPES, setType, setTypeShort } from '../lib/workout.js';
import { asDay, nextRun, runMeta, sessions } from '../lib/sessions.js';
import { EFFORT } from '../lib/export-text.js';
import { basisShort, toneOf } from '../lib/muscles.js';
import { kgHint, num, platesPerSide, platesText, stepWeight } from '../lib/units.js';
import { lastTrained } from '../lib/weekly.js';
import * as A from './actions.js';
import { active, date, goDay, openSheet, pad, run, today, touch } from './state.js';
import { Baked, statWords } from './baked.js';
import { Icon } from './icons.js';
import { HoldButton, Sticker, cx } from './bits.js';

const gymOf = id => settings.value.gyms.find(g => g.id === id);
export const gymShort = id => gymOf(id)?.short || gymOf(id)?.name || '';

// 하루 화면. 마친 회차는 쌓은 떡으로, 지금 적는 회차는 종목 칸으로 나온다.
export function LogTab() {
  const key = date.value, day = days.value[key], list = sessions(day), cur = A.runNow();
  const fresh = cur != null && !list.some(s => s.n === cur);   // 아직 아무것도 안 넣은 회차
  const all = fresh ? [...list, { n: cur, nth: list.length + 1, items: [], ...runMeta(day, cur) }] : list, many = all.length > 1;
  return html`<div class="log">
    <${DayHead} day=${day} cur=${cur} />
    ${all.map(s => (s.n === cur ? html`<${Writing} key=${`w${s.n}`} day=${day} s=${s} many=${many} />` : html`<${Baked} key=${`${key}-${s.n}`} day=${day} s=${s} many=${many} wide=${cur == null && s === all.at(-1)} />`))}
    ${cur == null && html`<${Again} n=${nextRun(day)} />`}
  </div>`;
}

// ── 지금 적는 회차 ──
function Writing({ day, s, many }) {
  const key = date.value, isToday = key === today.value, part = useMemo(() => (day ? asDay(day, s) : null), [day, s.n]);
  if (!s.items.length) return s.n > 1 ? html`<${NewRun} s=${s} />` : html`<${EmptyDay} />${s.memo && html`<${RunMemo} s=${s} />`}`;
  const again = !!s.end || key < today.value;                  // 마친 것을 다시 펼친 것
  const end = () => { if (again) { active.value = null; pad.value = null; run.value = null; } else { A.finishRun(s.n); openSheet('summary', { n: s.n }); } };
  return html`<section class="writing">
    ${(many || again) && html`<header class="run-head"><h2>${many ? `${s.nth}번째 운동` : '운동 고치기'}</h2>${again && html`<button class="btn small" onClick=${end}>다 고쳤어요</button>`}</header>`}
    <div class="exercises">${s.items.map((it, n) => html`<${ExerciseCard} key=${it.k} it=${it} n=${n} day=${part} />`)}</div>
    <div class="log-actions">
      <button class="btn primary" onClick=${() => openSheet('picker')}><${Icon} name="plus" /> 종목 추가</button>
      <button class="btn" onClick=${() => openSheet('load')}><${Icon} name="history" size=${20} /> 불러오기</button>
      <button class="btn" onClick=${() => openSheet('cardio')}><${Icon} name="run" size=${20} /> 유산소</button>
    </div>
    <${RunMemo} s=${s} />
    ${(again || s.items.some(it => it.sets.some(isDone))) && html`<button class=${cx('btn wide finish', !again && 'primary big')} onClick=${end}>${again ? '다 고쳤어요' : isToday ? (many ? `${s.nth}번째 운동 마치기` : '운동 마치기') : '이날 운동 정리하기'}</button>`}
  </section>`;
}

// ── 모두 마친 뒤: 한 번 더 ──
function Again({ n }) {
  const start = () => { run.value = n; };
  if (date.value !== today.value) return html`<button class="btn ghost" onClick=${start}><${Icon} name="plus" size=${20} /> 이날 운동 더 넣기</button>`;
  return html`<section class="again"><h2>또 운동하나요?</h2><div><button class="btn grow" onClick=${start}><${Icon} name="plus" /> 한 번 더 기록하기</button><button class="btn" onClick=${() => openSheet('cardio')}><${Icon} name="run" size=${20} /> 유산소</button></div></section>`;
}

// 두 번째부터의 시작 화면. 앞에 마친 떡이 보이므로 짧게.
function NewRun({ s }) {
  return html`<section class="new-run"><header class="run-head"><h2>${s.nth}번째 운동</h2><button class="btn small" onClick=${() => { run.value = null; }}>안 할래요</button></header><${Starts} /></section>`;
}

function DayHead({ day, cur }) {
  const key = date.value, isToday = key === today.value, s = dayStats(day), gym = cur != null && gymOf(runMeta(day, cur).gym);
  return html`<header class="day-head">
    <div class="day-row">
      <button class="day-title" onClick=${() => openSheet('jump')} aria-label=${`${longDate(key)}, 날짜 고르기`}><strong>${monthOf(key)}월 ${dayOf(key)}일</strong><span>${isToday ? '오늘' : agoText(key, today.value)}, ${dow(key)}요일</span></button>
      <div class="day-nav">
        ${!isToday && html`<button class="btn small" onClick=${() => goDay(today.value)}>오늘</button>`}
        <button class="icon-btn" aria-label="하루 전" onClick=${() => goDay(addDays(key, -1))}><${Icon} name="left" /></button>
        <button class="icon-btn" aria-label="다음 날" disabled=${key >= addDays(today.value, 7)} onClick=${() => goDay(addDays(key, 1))}><${Icon} name="right" /></button>
      </div>
    </div>
    ${(cur != null || s.exercises > 0) && html`<div class="day-meta">
      ${cur != null && html`<button class=${cx('gym', !gym && 'unset')} onClick=${() => openSheet('gym')}><${Icon} name="pin" size=${18} /> ${gym?.name ?? '헬스장 고르기'}</button>`}
      ${s.exercises > 0 && html`<p>${statWords(s)}</p>`}
    </div>`}
  </header>`;
}

// 빈 날: 무엇을 할지 고르는 일을 가장 짧게.
function EmptyDay() {
  const when = Math.sign(date.value.localeCompare(today.value));
  return html`<section class="empty">
    <${Sticker} name=${when < 0 ? 'rest' : 'hello'} size=${148} />
    <h1>${when < 0 ? '이날은 쉬었어요' : when > 0 ? '미리 짜 둘까요?' : '오늘은 어디를 빚을까요?'}</h1>
    <${Starts} />
  </section>`;
}

// 시작하는 네 가지 길: 종목 고르기, 유산소, 저장한 루틴, 지난번 그대로
function Starts() {
  const last = lastTrained(days.value, catalog.value, date.value), here = new Set(dayMuscles(days.value[date.value], catalog.value).map(p => p.m));
  const fresh = Object.entries(last).filter(([m, v]) => m !== '유산소' && v.ago <= 60 && !here.has(m)).sort((a, b) => b[1].ago - a[1].ago), saved = Object.values(routines.value);
  return html`<div class="start-main"><button class="btn primary big" onClick=${() => openSheet('picker')}><${Icon} name="plus" /> 종목 고르기</button><button class="btn big" onClick=${() => openSheet('cardio')}><${Icon} name="run" /> 유산소</button></div>
    ${saved.length > 0 && html`<div class="starts"><h2>저장한 루틴</h2><div class="start-list">${saved.map(r => html`<button class="start" key=${r.id} onClick=${() => A.loadPlan(r.items)}><b>${r.name}</b><span>${r.items.length}종목</span></button>`)}</div></div>`}
    ${fresh.length > 0 && html`<div class="starts"><h2>지난번 그대로 시작하기</h2><div class="start-list">${fresh.map(([m, v]) => html`<button class="start" key=${m} data-tone=${toneOf(m)} onClick=${() => openSheet('load', { m })}><i class="dot"></i><b>${m}</b><span>${agoText(v.date, date.value)}</span></button>`)}</div></div>`}`;
}

function RunMemo({ s }) {
  const ref = useRef(null);
  const fit = () => { const el = ref.current; if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; } };
  useEffect(fit, [s.memo, date.value]);
  return html`<label class="day-memo"><span>메모</span><textarea ref=${ref} rows="1" maxlength="2000" placeholder="몸 상태, 통증, 오늘 느낌" value=${s.memo} onInput=${e => { A.setRunMemo(s.n, e.currentTarget.value); fit(); }}></textarea></label>`;
}

// ── 종목 한 칸 ──────────────────────────────────

function ExerciseCard({ it, n, day }) {
  const ex = catalog.value[it.ex] ?? { id: it.ex, name: '지워진 종목', m: '유산소' };
  const last = useMemo(() => lastRecord(history.value, it.ex, day.date, day.gym), [history.value, it.ex, day.date, day.gym]);
  const on = active.value?.k === it.k ? active.value.i : null;
  const rec = records.value[day.date]?.[it.k];
  const left = it.sets.filter(s => !isDone(s)).length;
  const card = useRef(null);
  return html`<section class=${cx('ex', on != null && 'on', !left && it.sets.length > 0 && 'done')} data-tone=${toneOf(ex.m)} ref=${card} id=${`ex-${it.k}`}>
    <header class="ex-head">
      <button class="ex-name" onClick=${() => openSheet('history', { exId: it.ex })}><h2>${ex.name}</h2><p>${[ex.s ?? ex.m, basisShort(ex.basis)].filter(Boolean).join(', ')}</p></button>
      <button class="icon-btn" aria-label=${`${ex.name} 더 보기`} onClick=${() => openSheet('item', { k: it.k })}><${Icon} name="more" /></button>
    </header>
    ${it.sets.some(s => !matchesMode(s, ex)) && html`<p class="note-box">종목과 기록 방식이 달라요. ‘더 보기’에서 실제로 한 종목으로 바꿔 주세요.</p>`}
    <p class="ex-last">${last ? html`지난번 <b>${agoText(last.date, day.date)}</b>, ${shortDateDow(last.date)}${last.gym && last.gym !== day.gym ? `, ${gymShort(last.gym)}` : ''}` : '처음 하는 종목이에요'}</p>
    ${last?.memo && html`<p class="ex-tip"><${Icon} name="note" size=${16} /> ${last.memo}</p>`}
    ${it.memo && html`<p class="ex-memo" onClick=${() => openSheet('memo', { k: it.k })}>${it.memo}</p>`}
    <ol class="tray" style=${`--n:${Math.min(5, Math.max(4, it.sets.length + 1))}`}>
      ${it.sets.map((s, i) => html`<${Piece} key=${i} s=${s} i=${i} ex=${ex} prev=${last?.sets[i]} on=${on === i} rec=${rec?.[i]} onTap=${() => { active.value = on === i ? null : { k: it.k, i }; pad.value = null; }} />`)}
      <li><button class="piece add" aria-label=${`${ex.name} 세트 추가`} onClick=${() => A.addSet(it.k)}><${Icon} name="plus" /></button></li>
    </ol>
    ${on != null && it.sets[on] && html`<${SetPanel} it=${it} i=${on} ex=${ex} day=${day} card=${card} />`}
    ${on == null && !left && it.sets.length > 0 && html`<${NextUp} day=${day} n=${n} />`}
  </section>`;
}

// 다 한 종목 아래에는 다음에 할 종목을 바로 이어 준다.
function NextUp({ day, n }) {
  const next = day.items.slice(n + 1).find(x => x.sets.some(s => !isDone(s)));
  if (!next || active.value || day.items.slice(0, n).some(x => x.sets.some(s => !isDone(s)))) return null;
  // 방금 마친 종목에만 붙인다. 마친 칸마다 같은 말이 나오면 눈에 안 들어온다.
  const at = x => Math.max(0, ...x.sets.map(s => s.at ?? 0)), ended = day.items.filter(x => x.sets.every(isDone));
  if (day.items[n] !== ended.reduce((a, x) => (at(x) >= at(a) ? x : a))) return null;
  const i = next.sets.findIndex(s => !isDone(s));
  return html`<button class="next-up" onClick=${() => { active.value = { k: next.k, i }; document.getElementById(`ex-${next.k}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }}>다음: ${catalog.value[next.ex]?.name}</button>`;
}

const load = s => (s.sec !== undefined ? (s.sec ? `${num(s.sec / 60, 1)}분` : '') : s.w === undefined ? '' : s.w === null ? '맨몸' : num(s.w));
const reps = s => (s.sec !== undefined ? (s.km ? `${num(s.km)}km` : '') : s.r ? `${s.r}회` : '');

function Piece({ s, i, ex, prev, on, rec, onTap }) {
  const done = isDone(s), kind = setType(s);
  const words = `${i + 1}세트, ${load(s) || '무게 없음'}${typeof s.w === 'number' ? (s.u ?? 'kg') : ''} ${reps(s)}${s.rir != null ? `, RIR ${num(s.rir)}` : ''}${done ? ', 완료' : ''}${rec ? ', 떡상' : ''}`;
  return html`<li><button class=${cx('piece', done ? 'cooked' : 'dough', on && 'on', kind !== 'work' && kind)} aria-label=${words} aria-pressed=${on} onClick=${onTap}>
    <span class="load">${load(s) || '무게'}${typeof s.w === 'number' && html`<small>${s.u ?? 'kg'}</small>`}</span>
    <span class="reps">${reps(s) || (s.sec === undefined ? '횟수' : done ? EFFORT[s.eff] ?? '' : '시간')}${done && s.rir != null && html`<em>R${num(s.rir)}</em>`}</span>
    <span class="was">${prev ? `${load(prev)}${reps(prev) ? (prev.sec !== undefined ? ` ${reps(prev)}` : `×${prev.r}`) : ''}` : kind === 'work' ? '' : ' '}</span>
    ${kind !== 'work' && html`<b class="kind">${setTypeShort(s)}</b>`}
    ${rec && html`<b class="risen">떡상</b>`}
  </button></li>`;
}

// ── 지금 적는 세트 ───────────────────────────────

const RIRS = [0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5];

function SetPanel({ it, i, ex, day, card }) {
  const s = it.sets[i], done = isDone(s), assist = ex.basis === 'assist';
  const [kinds, showKinds] = useState(false), [lack, setLack] = useState(null);
  useEffect(() => { setLack(null); showKinds(false); }, [i, it.k]);
  const whole = days.value[day.date] ?? day;
  const earlier = useMemo(() => earlierForRecord(history.value, whole, it, i), [history.value, whole, it, i]);
  const time = ex.mode === 'time';

  const finish = rir => {
    const l = A.complete(it.k, i, rir);
    if (!l) return;
    setLack(l); setTimeout(() => setLack(null), 600);
    if (l === 'w' || l === 'r') openPad(l);
  };
  const openPad = kind => {
    if (!touch) { card.current?.querySelector(`[data-cell=${kind}] input`)?.focus(); return; }
    pad.value = { kind, k: it.k, i };
    requestAnimationFrame(() => card.current?.querySelector('.panel')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  };
  const step = dir => A.setWeight(it.k, i, stepWeight(s.w ?? 0, dir, ex.step ?? 2.5, s.u) || (ex.basis === 'body' ? null : 0));

  return html`<div class="panel">
    <div class="panel-top">
      <b>${i + 1}세트${done ? ' 고치기' : ''}</b>
      <button class="kind-btn" aria-expanded=${kinds} onClick=${() => showKinds(!kinds)}>${SET_TYPES.find(x => x.id === setType(s)).label} <${Icon} name="down" size=${16} /></button>
      <span class="grow"></span>
      ${it.sets.length > 1 && html`<button class="icon-btn" aria-label=${`${i + 1}세트 지우기`} onClick=${() => A.removeSet(it.k, i)}><${Icon} name="trash" size=${20} /></button>`}
    </div>
    ${kinds && html`<div class="kinds" role="group" aria-label="세트 종류">${SET_TYPES.map(t => html`<button class=${cx('chip', setType(s) === t.id && 'on')} onClick=${() => { A.setKind(it.k, i, t.id); showKinds(false); }}>${t.label}</button>`)}</div>`}
    ${!matchesMode(s, ex) ? html`<button class="btn wide" onClick=${() => openSheet('item', { k: it.k })}>종목 확인하기</button>` : time ? html`<${TimeCells} s=${s} it=${it} i=${i} lack=${lack} />` : html`
      <div class="cells">
        <${Cell} label=${assist ? '보조 무게' : '무게'} kind="w" value=${s.w} unit=${s.u ?? 'kg'} text=${s.w === null || (s.w === 0 && ex.basis === 'body') ? '맨몸' : null} shake=${lack === 'w'} onOpen=${() => openPad('w')} onType=${v => A.setWeight(it.k, i, v)} onStep=${step} stepText=${num(ex.step ?? 2.5)} />
        <${Cell} label="횟수" kind="r" value=${s.r} unit="회" shake=${lack === 'r'} onOpen=${() => openPad('r')} onType=${v => A.patchSet(it.k, i, { r: v == null ? null : Math.round(v) })} onStep=${d => A.patchSet(it.k, i, { r: Math.max(1, (s.r ?? 0) + d) })} stepText="1" />
      </div>
      <${Hint} s=${s} ex=${ex} earlier=${earlier} assist=${assist} />
      <div class="rir">
        <p><span id=${`rir-${it.k}`}>${done ? '더 할 수 있던 횟수 (RIR)' : '몇 개 더 할 수 있었어요?'}</span>${!done && html`<small>누르면 세트 완료</small>`}</p>
        <div class="rir-keys" role="group" aria-labelledby=${`rir-${it.k}`}>${RIRS.map(v => html`<button class=${cx(done && s.rir === v && 'on')} aria-label=${`RIR ${v}`} onClick=${() => finish(v)}>${v}</button>`)}</div>
      </div>`}
    <div class="panel-foot">
      ${done
        ? html`<button class="btn small" onClick=${() => A.reopen(it.k, i)}>안 한 세트로</button><button class="btn small primary" onClick=${() => { active.value = null; pad.value = null; }}>닫기</button>`
        : !matchesMode(s, ex) ? null : time ? html`<button class="btn primary wide" onClick=${() => finish(null)}><${Icon} name="check" /> 완료</button>`
        : html`<button class="btn small" onClick=${() => finish(null)}><${Icon} name="check" size=${18} /> RIR 없이 완료</button>`}
    </div>
  </div>`;
}

// 무게 / 횟수 칸. 손가락이면 숫자판, 마우스면 바로 입력.
function Cell({ label, kind, value, unit, text, shake, onOpen, onType, onStep, stepText }) {
  const shown = text ?? (value == null ? '' : num(value));
  return html`<div class=${cx('cell', shake && 'shake')} data-cell=${kind}>
    <span class="cell-label">${label}</span>
    <div class="cell-box">
      <${HoldButton} cls="step" label=${`${label} ${stepText} 줄이기`} onStep=${() => onStep(-1)}><${Icon} name="minus" /><//>
      ${touch
        ? html`<button class=${cx('cell-value', pad.value?.kind === kind && 'typing')} onClick=${onOpen} aria-label=${`${label} ${shown || '비어 있음'} 고치기`}><b>${shown || '?'}</b>${!text && html`<small>${unit}</small>`}</button>`
        : html`<label class="cell-value"><input inputmode="decimal" aria-label=${label} placeholder="?" value=${shown} onFocus=${e => e.currentTarget.select()} onChange=${e => { const v = e.currentTarget.value.trim(); onType(v === '' ? (kind === 'w' ? undefined : null) : v === '맨몸' ? null : Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : value); }} onKeyDown=${e => { if (e.key === 'Enter') { e.currentTarget.blur(); if (kind === 'w') e.currentTarget.closest('.cells').querySelector('[data-cell=r] input')?.focus(); } }} />${!text && html`<small>${unit}</small>`}</label>`}
      <${HoldButton} cls="step" label=${`${label} ${stepText} 늘리기`} onStep=${() => onStep(1)}><${Icon} name="plus" /><//>
    </div>
  </div>`;
}

function Hint({ s, ex, earlier, assist }) {
  const parts = [];
  if (s.w !== undefined && setType(s) === 'work') {
    const now = s.r ? judge({ ...s, ok: 1 }, earlier, { assist }) : null;
    const t = earlier.length ? target(earlier, s.w, s.u, { assist }) : null;
    if (now) parts.push(html`<b class="go">${isDone(s) ? '떡상!' : '이대로 하면 떡상이에요'}</b>`);
    else if (t && !t.heavier) parts.push(html`<span>${t.best ? `이 무게 최고 ${t.best}회, ` : ''}${t.reps}회면 떡상</span>`);
  }
  const bar = ex.basis === 'bar' && ex.type === 'barbell' && !/이지바|ez/i.test(ex.name) ? (ex.bar ?? 20) : 0;
  if (typeof s.w === 'number' && s.w > bar && (s.u ?? 'kg') === 'kg' && (ex.basis === 'plates' || bar)) {
    const p = platesPerSide(s.w, bar);
    if (p.plates.length && p.plates.length <= 6 && !p.rest) parts.push(html`<span>한쪽 ${platesText(p)}</span>`);
  }
  if (s.u === 'lb') parts.push(html`<span>${kgHint(s.w, 'lb')}</span>`);
  return parts.length ? html`<p class="hint">${parts}</p>` : null;
}

function TimeCells({ s, it, i, lack }) {
  const min = s.sec == null ? null : s.sec / 60;
  const setMin = v => A.patchSet(it.k, i, { sec: v == null ? null : Math.max(0, Math.round(v * 60)) });
  const setKm = v => A.patchSet(it.k, i, { km: v == null ? null : Math.max(0, Math.round(v * 100) / 100) });
  return html`<div class="cells">
    <${Cell} label="시간" kind="m" value=${min} unit="분" shake=${lack === 'sec'} onOpen=${() => { pad.value = { kind: 'm', k: it.k, i }; }} onType=${setMin} onStep=${d => setMin(Math.max(1, (min ?? 0) + d * ((min ?? 0) >= 10 || d > 0 ? 5 : 1)))} stepText="5" />
    <${Cell} label="거리" kind="km" value=${s.km} unit="km" onOpen=${() => { pad.value = { kind: 'km', k: it.k, i }; }} onType=${setKm} onStep=${d => setKm(Math.max(0, (s.km ?? 0) + d * 0.5))} stepText="0.5" />
  </div>`;
}

