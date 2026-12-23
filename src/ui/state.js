import { signal, batch } from '../../vendor/preact.js';
import { todayKey } from '../lib/dates.js';

export const today = signal(todayKey());
export const tab = signal('gym');            // 첫 화면은 떡 체육관. 운동하던 중이면 app.js가 기록으로 바꾼다
export const date = signal(todayKey());
export const active = signal(null);        // 지금 적는 세트 { k: 종목 줄, i: 세트 번호 }
export const run = signal(null);           // 골라서 적는 회차. null이면 알아서(하는 중인 회차, 없으면 끝난 화면)
export const minute = signal(Date.now());  // 1분마다 바뀐다. 오래 둔 운동을 끝난 것으로 볼 때 쓴다
export const pad = signal(null);           // 숫자판 { kind: 'w'|'r', k, i }
export const user = signal(undefined);     // undefined 확인 중, null 로그인 안 함
export const demo = signal(false);

// 손가락으로 쓰는 기기에서는 숫자판을, 마우스가 있으면 입력칸을 쓴다.
export const touch = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;

// ── 열린 창 ─────────────────────────────────────
export const sheets = signal([]);
let seq = 0, silent = 0;

export function openSheet(view, props = {}) {
  sheets.value = [...sheets.value, { id: ++seq, view, props }];
  history.pushState({ depth: sheets.value.length }, '');
}
export function closeSheet(n = 1) {
  const count = Math.min(n, sheets.value.length);
  if (!count) return;
  sheets.value = sheets.value.slice(0, -count);
  silent++;
  history.go(-count);
}
export const closeAll = () => closeSheet(sheets.value.length);
// 창이 열린 채 앱을 다시 켜면 열린 창이 없는 상태에서 다시 센다. 그대로 두면 다음 뒤로 가기가 한 번 먹히지 않는다.
if (globalThis.history?.state?.depth) history.replaceState({ ...history.state, depth: 0 }, '');
// 뒤로 가기(휴대폰 제스처, 브라우저 버튼)로도 창이 닫힌다.
globalThis.addEventListener?.('popstate', e => {
  if (silent) { silent--; return; }
  const depth = e.state?.depth ?? 0;
  if (depth < sheets.value.length) sheets.value = sheets.value.slice(0, depth);
});

// ── 짧은 알림 ────────────────────────────────────
export const toast = signal(null);
let toastTimer;
export function say(text, { action, label, ms = 3200, tone } = {}) {
  clearTimeout(toastTimer);
  toast.value = { id: ++seq, text, action, label, tone };
  toastTimer = setTimeout(() => { toast.value = null; }, action ? Math.max(ms, 5200) : ms);
}
export const hush = () => { clearTimeout(toastTimer); toast.value = null; };

export function goDay(key) {
  batch(() => { date.value = key; run.value = null; active.value = null; pad.value = null; tab.value = 'log'; });
}

// 자정이 아니라 새벽 4시에 날이 바뀐다. 앱을 켜 둔 채 날이 바뀌면 화면도 새날로 옮긴다.
export function tickDay() {
  minute.value = Date.now();
  const now = todayKey();
  if (now === today.value) return;
  const wasToday = date.value === today.value;
  today.value = now;
  if (wasToday && !sheets.value.length) { date.value = now; run.value = null; active.value = null; }
}

// ── 손맛 ────────────────────────────────────────
let hapticSwitch;
export function buzz(ms = 12) {
  if (navigator.vibrate) { navigator.vibrate(ms); return; }
  // 아이폰은 진동 기능이 없어서, 스위치를 켤 때 나는 톡 하는 느낌을 빌린다(지원하는 버전에서만).
  try {
    if (!hapticSwitch) {
      const label = document.createElement('label');
      label.setAttribute('aria-hidden', 'true');
      label.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none';
      label.innerHTML = '<input type="checkbox" switch tabindex="-1">';
      document.body.append(label);
      hapticSwitch = label;
    }
    hapticSwitch.click();
  } catch { /* 없어도 되는 기능 */ }
}
