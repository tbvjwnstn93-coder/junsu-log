import { html, signal, useEffect } from '../../vendor/preact.js';
import { clock } from '../lib/dates.js';
import { catalog, saveExercises, settings } from '../data/store.js';
import { buzz, say } from './state.js';
import { Icon } from './icons.js';
import { cx } from './bits.js';

// 쉬는 시간 = 떡 뜸 들이는 시간. 끝나는 시각을 기억해서, 앱이 잠깐 멈춰도 시간이 틀어지지 않는다.
export const rest = signal(null);       // { end, total, from, exId }
export const now = signal(Date.now());
let ticking = null, rang = false, lock = null, audio = null;

export function startRest(sec, ex) {
  if (!sec) return;
  const t = Date.now();
  rest.value = { end: t + sec * 1000, total: sec, from: t, exId: ex?.id ?? null };
  rang = false; now.value = t;
  wakeAudio(); keepAwake();
  clearInterval(ticking);
  ticking = setInterval(tick, 250);
}
export function stopRest() { rest.value = null; clearInterval(ticking); letSleep(); }

export function nudgeRest(d) {
  const r = rest.value;
  if (!r) return;
  const total = Math.max(15, r.total + d);
  rest.value = { ...r, total, end: r.from + total * 1000 };
  rang = rest.value.end <= Date.now();
  tick();
  const ex = catalog.value[r.exId];
  if (ex) say(`이 종목은 다음부터 ${clock(total)} 쉴까요?`, { label: '기억하기', action: () => saveExercises([{ ...catalog.value[r.exId], rest: total }]) });
}

function tick() {
  now.value = Date.now();
  const r = rest.value;
  if (!r) return;
  if (!rang && now.value >= r.end) { rang = true; if (now.value - r.end < 4000) ring(); }
  if (now.value - r.end > 10 * 60e3) stopRest();
}

// 소리는 처음 손을 댄 뒤에만 낼 수 있어서, 세트를 마칠 때 미리 깨워 둔다.
function wakeAudio() {
  if (!settings.value.sound) return;
  try { audio ??= new AudioContext(); if (audio.state === 'suspended') audio.resume(); } catch { /* 소리 없는 기기 */ }
}
function ring() {
  buzz([40, 60, 40]);
  if (!settings.value.sound || !audio) return;
  // 나무 종 같은 소리 세 번
  [0, 0.16, 0.32].forEach((at, i) => {
    const t = audio.currentTime + at, osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = 'triangle'; osc.frequency.setValueAtTime([659, 784, 988][i], t);
    gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.28, t + 0.012); gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    osc.connect(gain).connect(audio.destination); osc.start(t); osc.stop(t + 0.55);
  });
}
async function keepAwake() {
  if (!settings.value.awake || lock || !navigator.wakeLock) return;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { lock = null; }
}
function letSleep() { lock?.release?.(); lock = null; }
globalThis.document?.addEventListener('visibilitychange', () => { if (!document.hidden && rest.value) { tick(); keepAwake(); } });

export function TimerBar() {
  const r = rest.value, t = now.value;
  useEffect(() => { document.documentElement.classList.toggle('resting', !!r); }, [!!r]);
  if (!r) return null;
  const left = (r.end - t) / 1000, done = left <= 0, ratio = Math.min(1, Math.max(0, 1 - left / r.total));
  return html`<aside class=${cx('timer', done && 'done')} role="timer" aria-label=${done ? '쉬는 시간이 끝났어요' : '쉬는 시간'}>
    <${Steamer} ratio=${ratio} done=${done} />
    <div class="timer-text"><strong>${done ? `+${clock(-left)}` : clock(Math.ceil(left))}</strong><span>${done ? '다 쪄졌어요. 다음 세트!' : '뜸 들이는 중'}</span></div>
    ${!done && html`<button class="mini" onClick=${() => nudgeRest(-15)} aria-label="15초 줄이기">-15</button>`}
    <button class="mini" onClick=${() => nudgeRest(done ? Math.ceil(-left) + 30 : 15)} aria-label=${done ? '30초 더 쉬기' : '15초 늘리기'}>${done ? '+30' : '+15'}</button>
    <button class="icon-btn" onClick=${stopRest} aria-label="타이머 끄기"><${Icon} name="close" /></button>
    <i class="timer-fill" style=${`transform:scaleX(${ratio})`}></i>
  </aside>`;
}

// 대나무 찜기. 다 되면 뚜껑이 열리고 쑥떡이가 고개를 내민다.
function Steamer({ ratio, done }) {
  return html`<svg class=${cx('steamer', done && 'open')} viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
    <g class="puffs" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"><path d="M20 16c-3-3 3-5 0-9" /><path d="M32 14c-3-3 3-5 0-9" /><path d="M44 16c-3-3 3-5 0-9" /></g>
    <clipPath id="above"><rect x="0" y="-12" width="64" height="46" /></clipPath><g clip-path="url(#above)"><g class="peek"><rect x="16" y="13" width="32" height="30" rx="11" fill="#6f8f52" /><g fill="#fbf5df" opacity=".75"><ellipse cx="23" cy="18.5" rx="2.4" ry="1.1" transform="rotate(24 23 18.5)" /><ellipse cx="35" cy="16.6" rx="2.2" ry="1" transform="rotate(-20 35 16.6)" /><ellipse cx="42.6" cy="21.6" rx="2.2" ry="1" transform="rotate(60 42.6 21.6)" /></g><circle cx="26" cy="24.6" r="2.3" fill="#1f2d17" /><circle cx="38" cy="24.6" r="2.3" fill="#1f2d17" /><path d="M29.4 27.8c1.6 1.7 3.6 1.7 5.2 0" stroke="#1f2d17" stroke-width="1.8" fill="none" stroke-linecap="round" /><ellipse cx="22.2" cy="28.4" rx="2.6" ry="1.7" fill="#f0a3b4" /><ellipse cx="41.8" cy="28.4" rx="2.6" ry="1.7" fill="#f0a3b4" /></g></g>
    <g class="lid"><path d="M9 32c1-9 11-14 23-14s22 5 23 14z" fill="#e2bd7c" /><path d="M14 27h36M20 22.6h24" stroke="#c79a55" stroke-width="1.6" /><rect x="28" y="13.4" width="8" height="5.4" rx="2.6" fill="#b98945" /></g>
    <rect x="8" y="32" width="48" height="19" rx="5" fill="#efd09a" /><path d="M8 38h48M8 45h48" stroke="#d3a964" stroke-width="1.8" /><path d="M20 32v19M32 32v19M44 32v19" stroke="#e0ba7c" stroke-width="1.4" />
    <rect x="6" y="50" width="52" height="6.5" rx="3.2" fill="#d2a45c" /><rect x="6" y="50" width=${52 * ratio} height="6.5" rx="3.2" fill="#e0567f" />
  </svg>`;
}
