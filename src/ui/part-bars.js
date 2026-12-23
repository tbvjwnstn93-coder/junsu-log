import { html } from '../../vendor/preact.js';
import { MUSCLES, muscleOfSub, toneOf } from '../lib/muscles.js';
import { cx } from './bits.js';

// 부위마다 막대 두 개를 겹친다. 진한 것은 지금(main), 빗금은 바로 전(before). 0세트여도 전에 한 만큼이 보여서 빈 줄이 되지 않는다.
// note(m)는 오른쪽 끝에 적을 짧은 글, none은 0세트일 때 막대 안에 적을 글.
export function PartBars({ main, before, note, none = '아직 안 했어요', show = () => false }) {
  const list = MUSCLES.filter(m => m.id !== '유산소' && (main[m.id] || before[m.id] || show(m.id)));
  const top = Math.max(20, ...Object.values(main), ...Object.values(before)), wide = n => `width:${(n / top) * 100}%`;
  return html`<ul class="parts">${list.map(m => { const n = main[m.id] ?? 0, b = before[m.id] ?? 0; return html`<li key=${m.id} data-tone=${m.tone} class=${cx(!n && 'zero')}>
    <b>${m.id}</b>
    <i>${b > 0 && html`<s style=${wide(b)}></s>`}${n > 0 && html`<u style=${wide(n)}></u>`}${!n && html`<em class=${cx(b / top > 0.5 && 'over')} style=${b / top > 0.5 ? '' : `left:calc(${(b / top) * 100}% + 8px)`}>${none}</em>`}</i>
    <strong>${n}</strong><small>${note(m.id)}</small>
  </li>`; })}</ul>`;
}

// 목표 세트를 한 칸씩. live면 이번 주라서 몇 세트 남았는지도 알려 준다.
export function GoalRows({ goals, live }) {
  return html`<ul class="goals">${goals.map(g => html`<li key=${g.id} data-tone=${toneOf(muscleOfSub(g.subs[0]))} class=${g.state}>
    <div><b>${g.label}</b><span><strong>${g.n}</strong> / ${g.min}~${g.max}세트</span></div>
    <i class="blocks" aria-hidden="true">${Array.from({ length: Math.max(g.max, Math.min(g.n, g.max + 6)) }, (_, i) => html`<u class=${cx(i < g.n && 'on', i === g.min - 1 && 'goal', i >= g.max && 'extra')}></u>`)}</i>
    ${g.state !== 'under' ? html`<em>${g.state === 'in' ? '목표를 채웠어요' : '목표보다 많아요. 회복도 챙겨요'}</em>` : live ? html`<em>${g.min - g.n}세트 더</em>` : ''}
  </li>`)}</ul>`;
}
