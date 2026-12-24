import { html } from '../../vendor/preact.js';
import { MATCHES, PACK, tasteOf } from '../lib/tteok.js';
import { toneOf } from '../lib/muscles.js';
import { cx } from './bits.js';
import { TASTE_COLOR } from './tteok-fx.js';

// 떡 한 조각. 맛의 색으로 그린다. b를 주면 두 맛을 겹친 궁합 떡이 된다.
export function Cake({ part, b, size = 64, dark }) {
  const c = dark ? '#cfd8c4' : TASTE_COLOR[part], d = dark ? '#bfcab2' : b ? TASTE_COLOR[b] : c;
  return html`<svg class="tteok" width=${size} height=${size} viewBox="0 0 80 80" aria-hidden="true"><ellipse cx="40" cy="67" rx="31" ry="7" fill="#21321a" opacity=".12" />
    <path d="M9 34v21q0 9 31 11 31-2 31-11V34z" fill=${d} /><path d="M9 34v21q0 9 31 11 31-2 31-11V34z" fill="#21321a" opacity=".16" />
    <path d="M9 34v9q0 9 31 11 31-2 31-11v-9z" fill=${c} /><path d="M9 34v9q0 9 31 11 31-2 31-11v-9z" fill="#21321a" opacity=".05" />
    <ellipse cx="40" cy="33" rx="31" ry="14" fill=${c} /><ellipse cx="40" cy="31.5" rx="27" ry="11" fill="#fff" opacity=${dark ? 0.2 : 0.3} />
    ${dark ? html`<text x="40" y="39" text-anchor="middle" font-size="22" font-weight="800" fill="#6d7c60">?</text>` : [[26, 29, 20], [40, 25, -15], [54, 31, 30], [34, 37, -30], [49, 38, 8]].map(([x, y, r]) => html`<ellipse cx=${x} cy=${y} rx="3.6" ry="1.7" transform=${`rotate(${r} ${x} ${y})`} fill="#fffdf3" />`)}</svg>`;
}

// 보자기에 떡 세 개를 순서대로 싼다. cakes: [{ key, part, day }], picked: key 목록
export function Bundle({ cakes, picked, onPick }) {
  const slots = Array.from({ length: PACK }, (_, i) => cakes.find(c => c.key === picked[i]));
  return html`<div class="bundle"><ol>${slots.map((c, i) => html`<li key=${i} class=${cx(c && 'full')} data-tone=${c && toneOf(c.part)}><small>${i + 1}번째</small>${c ? html`<button aria-label=${`${tasteOf(c.part).name} 빼기`} onClick=${() => onPick(c.key)}><${Cake} part=${c.part} size=${66} /></button><b>${tasteOf(c.part).name}</b>` : html`<i></i><b>비었어요</b>`}</li>`)}</ol></div>
  <ul class="cakes">${cakes.map(c => { const n = picked.indexOf(c.key) + 1, t = tasteOf(c.part); return html`<li key=${c.key}><button class=${cx(n && 'on')} data-tone=${toneOf(c.part)} aria-pressed=${!!n} onClick=${() => onPick(c.key)}><${Cake} part=${c.part} size=${58} /><span><b>${t.name}</b>${t.text}<small>${c.day}, ${c.part} 운동</small></span>${n > 0 && html`<em>${n}</em>`}</button></li>`; })}</ul>`;
}

// 날마다 찐 떡의 맛 고르기
export function Tastes({ cakes, onTaste }) {
  return html`<ul class="tastes">${cakes.map(c => html`<li key=${c.key}><b>${c.day.slice(0, 1)}</b><div role="group" aria-label=${`${c.day} 떡의 맛`}>${c.parts.map(p => html`<button key=${p} data-tone=${toneOf(p)} aria-pressed=${p === c.part} onClick=${() => onTaste(c.date, p)}>${tasteOf(p).name}<small>${p}</small></button>`)}</div></li>`)}</ul>`;
}

// 레시피 도감. 찾기 전에는 한쪽 맛만 귀띔한다.
export function Recipes({ found }) {
  return html`<section class="recipes"><header><h2>떡 궁합 도감</h2><p>${MATCHES.length}가지 중 ${found.length}가지</p></header><ul>${MATCHES.map(m => { const ok = found.includes(m.id), [a, b] = m.of; return html`<li key=${m.id} class=${cx(!ok && 'dark')}>
    <div>${ok ? html`<${Cake} part=${a} b=${b} size=${70} />` : html`<${Cake} dark size=${70} />`}</div><b>${ok ? m.name : '아직 몰라요'}</b><small>${ok ? `${tasteOf(a).name} + ${tasteOf(b).name}` : `${tasteOf(a).name} + ?`}</small>${ok && html`<small class="what">${m.text}</small>`}</li>`; })}</ul></section>`;
}
