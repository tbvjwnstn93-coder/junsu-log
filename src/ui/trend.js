import { html, useMemo, useRef, useState } from '../../vendor/preact.js';
import { agoText, durationText, longDate, shortDate, shortDateDow } from '../lib/dates.js';
import { e1rm } from '../lib/history.js';
import { EFFORT, setText } from '../lib/export-text.js';
import { competes, isTimedSet } from '../lib/workout.js';
import { num, toKg } from '../lib/units.js';
import { gymShort } from './log.js';
import { today } from './state.js';
import { cx } from './bits.js';

// 세트 한 칸 글자. 45kg × 12회, R2
export const setWords = s => (isTimedSet(s) ? [s.sec > 0 && durationText(s.sec / 60), s.km > 0 && `${num(s.km)}km`, EFFORT[s.eff]].filter(Boolean).join(', ') : setText(s)).replace(' x ', ' × ').replace(' | RIR ', ', R').replace(' | ', ', ');
export const SetChips = ({ sets }) => html`<p class="set-chips">${sets.map(s => html`<i class=${cx(!competes(s) && 'light')}>${setWords(s)}</i>`)}</p>`;

const W = 320, H = 132, X = 14, TOP = 34, BOTTOM = 28;

// 한 날의 가장 센 세트를 이은 선. 맨몸은 횟수, 보조 무게는 낮을수록 위로 그린다.
// 점을 누르거나 좌우로 밀면 그날 세트가 아래에 나온다. 위아래로 밀면 화면이 그대로 넘어간다.
export function Trend({ list, assist, tone, onOpen }) {
  const { pts, unit, best } = useMemo(() => {
    const pts = list.slice(0, 24).reverse().map(h => {
      const sets = h.sets.filter(s => competes(s) && s.r);
      if (!sets.length) return null;
      const v = sets.every(s => s.w == null) ? Math.max(...sets.map(s => s.r)) : assist ? -Math.min(...sets.map(s => toKg(s.w ?? 0, s.u))) : Math.max(...sets.map(s => e1rm(s) ?? 0));
      return { v, h };
    }).filter(Boolean);
    const hi = Math.max(...pts.map(p => p.v));
    return { pts, best: pts.findIndex(p => p.v === hi), unit: list[0].sets.every(s => s.w == null) ? '회' : 'kg' };
  }, [list, assist]);
  const [chosen, choose] = useState(null), svg = useRef(null);
  if (pts.length < 3) return null;

  const lo = Math.min(...pts.map(p => p.v)), hi = pts[best].v, span = hi - lo || 1, gap = (W - 2 * X) / (pts.length - 1);
  const xy = pts.map((p, i) => [X + i * gap, TOP + (1 - (p.v - lo) / span) * (H - TOP - BOTTOM)]);
  const at = Math.min(chosen ?? best, pts.length - 1), { v, h } = pts[at], [x, y] = xy[at];
  const what = assist ? '보조 무게' : unit === '회' ? '최고 횟수' : '추정 1RM', value = `${num(Math.abs(v), 0)}${unit}`;

  const near = e => { const r = svg.current.getBoundingClientRect(); choose(Math.max(0, Math.min(pts.length - 1, Math.round((((e.clientX - r.left) / r.width) * W - X) / gap)))); };
  const keys = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); choose(Math.max(0, Math.min(pts.length - 1, at + d))); } };

  return html`<figure class="trend" data-tone=${tone}>
    <div class="trend-plot" role="slider" tabindex="0" aria-label=${`${what}, 최근 ${pts.length}번`} aria-valuemin="1" aria-valuemax=${pts.length} aria-valuenow=${at + 1} aria-valuetext=${`${longDate(h.date)}, ${value}`} onKeyDown=${keys}
      onPointerDown=${e => { if (e.button > 0) return; near(e); }} onPointerMove=${e => { if (e.pointerType === 'mouse' || e.buttons) near(e); }}>
      <svg ref=${svg} viewBox=${`0 0 ${W} ${H}`} aria-hidden="true">
        <line x1=${x} x2=${x} y1=${TOP - 10} y2=${H - BOTTOM + 8} class="guide" />
        <path d=${`M${xy.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}`} class="line" />
        ${xy.map(([px, py], i) => (i === at ? '' : html`<rect x=${px - 5.5} y=${py - 4.5} width="11" height="9" rx="4" class=${cx('bead', i === best && 'top')} />`))}
        <rect x=${x - 8} y=${y - 7} width="16" height="14" rx="6" class="bead on" />
        ${at * gap > 40 && html`<text x=${X - 6} y=${H - 5} class="axis">${shortDate(pts[0].h.date)}</text>`}
        ${(pts.length - 1 - at) * gap > 40 && html`<text x=${W - X + 6} y=${H - 5} text-anchor="end" class="axis">${shortDate(pts.at(-1).h.date)}</text>`}
        <text x=${Math.min(W - 20, Math.max(20, x))} y=${H - 5} text-anchor="middle" class="axis now">${shortDate(h.date)}</text>
      </svg>
      <b class="trend-tip" style=${`left:clamp(34px, ${(x / W) * 100}%, calc(100% - 34px))`}>${value}</b>
    </div>
    <figcaption>${what}, 최근 ${pts.length}번. 그래프를 누르거나 좌우로 밀어 보세요.</figcaption>
    <div class="trend-day" aria-live="polite">
      <header><b>${shortDateDow(h.date)}</b><span>${agoText(h.date, today.value)}${h.gym ? `, ${gymShort(h.gym)}` : ''}${at === best ? ', 가장 셌던 날' : ''}</span><button class="link" onClick=${() => onOpen(h.date)}>이날 열기</button></header>
      <${SetChips} sets=${h.sets} />
      ${h.memo ? html`<p class="ex-memo">${h.memo}</p>` : ''}
    </div>
  </figure>`;
}
