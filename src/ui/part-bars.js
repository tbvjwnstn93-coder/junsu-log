import { html } from '../../vendor/preact.js';
import { MUSCLES, muscleOfSub, toneOf } from '../lib/muscles.js';
import { cx } from './bits.js';

// 부위마다 막대 두 개를 겹친다. 진한 것은 지금(main), 빗금은 바로 전(before). 0세트여도 전에 한 만큼이 보여서 빈 줄이 되지 않는다.
// note(m)는 오른쪽 끝에 적을 짧은 글, none은 0세트일 때 막대 안에 적을 글.
// cardio: [지금, 전] 유산소 합계(분). 한 적이 있으면 맨 아래 한 줄로 나온다.
export function PartBars({ main, before, note, none = '아직 안 했어요', show = () => false, cardio }) {
  const list = MUSCLES.filter(m => m.id !== '유산소' && (main[m.id] || before[m.id] || show(m.id)));
  const top = Math.max(20, ...Object.values(main), ...Object.values(before)), wide = n => `width:${(n / top) * 100}%`;
  return html`<ul class="parts">${list.map(m => { const n = main[m.id] ?? 0, b = before[m.id] ?? 0; return html`<li key=${m.id} data-tone=${m.tone} class=${cx(!n && 'zero')}>
    <b>${m.id}</b>
    <i>${b > 0 && html`<s style=${wide(b)}></s>`}${n > 0 && html`<u style=${wide(n)}></u>`}${!n && html`<em class=${cx(b / top > 0.5 && 'over')} style=${b / top > 0.5 ? '' : `left:calc(${(b / top) * 100}% + 8px)`}>${none}</em>`}</i>
    <strong>${n}</strong><small>${note(m.id)}</small>
  </li>`; })}${cardio && (cardio[0].minutes || cardio[1].minutes) ? html`<${CardioBar} now=${cardio[0]} was=${cardio[1]} none=${none} />` : ''}</ul>`;
}

// 유산소는 세트가 아니라 분으로 잰다. 막대의 끝은 두 주 가운데 많이 한 쪽(적어도 60분).
function CardioBar({ now, was, none }) {
  const top = Math.max(60, now.minutes, was.minutes), wide = n => `width:${(n / top) * 100}%`;
  return html`<li data-tone="mint" class=${cx('in-min', !now.minutes && 'zero')}>
    <b>유산소</b><i>${was.minutes > 0 && html`<s style=${wide(was.minutes)}></s>`}${now.minutes > 0 && html`<u style=${wide(now.minutes)}></u>`}${!now.minutes && html`<em class=${cx(was.minutes / top > 0.5 && 'over')} style=${was.minutes / top > 0.5 ? '' : `left:calc(${(was.minutes / top) * 100}% + 8px)`}>${none}</em>`}</i>
    <strong>${now.minutes}</strong><small>분${now.times ? `, ${now.times}번` : ''}</small>
  </li>`;
}

// 목표 세트를 한 칸씩. live면 이번 주라서 몇 세트 남았는지도 알려 준다.
export function GoalRows({ goals, live }) {
  return html`<ul class="goals">${goals.map(g => html`<li key=${g.id} data-tone=${toneOf(muscleOfSub(g.subs[0]))} class=${g.state}>
    <div><b>${g.label}</b><span><strong>${g.n}</strong> / ${g.min}~${g.max}세트</span></div>
    <i class="blocks" aria-hidden="true">${Array.from({ length: Math.max(g.max, Math.min(g.n, g.max + 6)) }, (_, i) => html`<u class=${cx(i < g.n && 'on', i === g.min - 1 && 'goal', i >= g.max && 'extra')}></u>`)}</i>
    ${g.state !== 'under' ? html`<em>${g.state === 'in' ? '목표를 채웠어요' : '목표보다 많아요. 회복도 챙겨요'}</em>` : live ? html`<em>${g.min - g.n}세트 더</em>` : ''}
  </li>`)}</ul>`;
}
