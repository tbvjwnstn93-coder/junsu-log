import { html, useMemo, useState } from '../../vendor/preact.js';
import { catalog, days, history } from '../data/store.js';
import { classify } from '../lib/classify.js';
import { DEFAULTS } from '../lib/defaults.js';
import { EFFORT } from '../lib/export-text.js';
import { sameName } from '../lib/search.js';
import { runOf } from '../lib/sessions.js';
import { num } from '../lib/units.js';
import { newKey } from '../lib/workout.js';
import * as A from './actions.js';
import { Icon } from './icons.js';
import { closeSheet, date, goDay, say, today } from './state.js';
import { Chip, HoldButton, Sheet } from './bits.js';

const QUICK = [10, 20, 30, 40, 50, 60];

// 유산소 적기. 종류와 시간만 누르면 끝난다. 거리, 세기, 메모는 적고 싶을 때만.
export function CardioSheet() {
  const list = useMemo(() => {
    const mine = Object.values(catalog.value).filter(ex => ex.mode === 'time' && !ex.off), when = ex => history.value[ex.id]?.[0]?.date ?? '';
    return [...mine.sort((a, b) => when(b).localeCompare(when(a))), ...DEFAULTS.filter(d => d.mode === 'time' && !mine.some(ex => sameName(ex.name, d.name)))];
  }, [catalog.value]);
  const lastMin = ex => { const s = history.value[ex?.id]?.[0]?.sets; return s ? Math.round(s.reduce((a, x) => a + (x.sec ?? 0), 0) / 60) || 30 : 30; };
  const [id, setId] = useState(list[0]?.id), [name, setName] = useState(null);           // name이 있으면 직접 적는 중
  const [min, setMin] = useState(lastMin(list[0])), [km, setKm] = useState(''), [eff, setEff] = useState(null), [memo, setMemo] = useState('');
  const ex = list.find(x => x.id === id), label = name != null ? name.trim() : ex?.name;
  const cur = A.runNow(), joins = cur != null && days.value[date.value]?.items.some(it => runOf(it) === cur);
  const dist = Number(String(km).replace(',', '.')), ready = !!label && min > 0 && (km === '' || dist >= 0);
  const save = () => {
    const same = name != null && list.find(x => sameName(x.name, label));
    const pick = same || (name != null ? { id: `e_${newKey()}`, name: label, ...classify(label, { muscleHint: '유산소' }), type: 'cardio', basis: null, mode: 'time' } : ex);
    A.addCardio(pick, { sec: Math.round(min * 60), km: dist > 0 ? Math.round(dist * 100) / 100 : null, eff, memo });
    closeSheet();
    goDay(date.value);
    say(`${label} ${num(min)}분, 적었어요`);
  };
  return html`<${Sheet} title="유산소 적기" sub=${joins ? '지금 하는 운동에 이어서 적어요.' : date.value === today.value ? '따로 한 번 운동한 것으로 적어요.' : '이날 한 번 더 운동한 것으로 적어요.'} foot=${html`<button class="btn primary wide" disabled=${!ready} onClick=${save}><${Icon} name="check" /> ${label || '유산소'} ${num(min)}분 적기</button>`}>
    <div class="cardio" data-tone="mint">
      <div class="kinds" role="group" aria-label="종류">${list.map(x => html`<${Chip} key=${x.id} on=${name == null && id === x.id} onClick=${() => { setName(null); setId(x.id); setMin(lastMin(x)); }}>${x.name}<//>`)}<${Chip} on=${name != null} onClick=${() => setName(name ?? '')}><${Icon} name="plus" size=${16} /> 직접 적기<//></div>
      ${name != null && html`<input aria-label="유산소 이름" placeholder="예: 버핏 수업, 수영" maxlength="30" value=${name} onInput=${e => setName(e.currentTarget.value)} />`}
      <div class="minutes">
        <${HoldButton} cls="step" label="5분 줄이기" onStep=${() => setMin(m => Math.max(1, m > 5 ? m - 5 : m - 1))}><${Icon} name="minus" /><//>
        <label><input inputmode="numeric" aria-label="시간(분)" value=${num(min)} onFocus=${e => e.currentTarget.select()} onInput=${e => { const v = Number(e.currentTarget.value.replace(/\D/g, '')); setMin(Math.min(600, v || 0)); }} /><small>분</small></label>
        <${HoldButton} cls="step" label="5분 늘리기" onStep=${() => setMin(m => Math.min(600, m < 5 ? 5 : m + 5))}><${Icon} name="plus" /><//>
      </div>
      <div class="quick" role="group" aria-label="시간 바로 고르기">${QUICK.map(m => html`<${Chip} key=${m} on=${min === m} onClick=${() => setMin(m)}>${m}<//>`)}</div>
      <h3>얼마나 힘들었어요? <small>안 적어도 돼요</small></h3>
      <div class="quick three" role="group" aria-label="세기">${Object.entries(EFFORT).map(([v, t]) => html`<${Chip} key=${v} on=${eff === Number(v)} onClick=${() => setEff(eff === Number(v) ? null : Number(v))}>${t}<//>`)}</div>
      <div class="two"><label class="field"><span>거리 (km)</span><input inputmode="decimal" placeholder="예: 3.2" value=${km} onInput=${e => setKm(e.currentTarget.value.replace(/[^\d.,]/g, ''))} /></label><label class="field"><span>메모</span><input maxlength="100" placeholder="경사, 속도 등" value=${memo} onInput=${e => setMemo(e.currentTarget.value)} /></label></div>
    </div>
  <//>`;
}
