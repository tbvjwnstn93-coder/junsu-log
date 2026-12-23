import { html, render, signal, useEffect, useSignal } from '../vendor/preact.js';
import { conflicts, days, flush, resetStore, retryPending, settings, status } from './data/store.js';
import * as cloud from './data/cloud.js';
import { openRun, sessions } from './lib/sessions.js';
import { demo, hush, minute, say, sheets, tab, tickDay, today, toast, touch, user } from './ui/state.js';
import { Icon } from './ui/icons.js';
import { Sticker, cx } from './ui/bits.js';
import { LogTab } from './ui/log.js';
import { GymTab, closeStage } from './ui/gym-tab.js';
import { clearDraw, DrawTab, PullStage, tickets } from './ui/draw-tab.js';
import { PairTickets } from './ui/pair.js';
import { FriendLink, forget } from './ui/friend-link.js';
import { CalendarTab } from './ui/calendar.js';
import { MoreTab } from './ui/more.js';
import { Sheets } from './ui/sheets.js';
import { Pad } from './ui/pad.js';
import { TimerBar } from './ui/timer.js';
import { openSheet } from './ui/state.js';

const online = signal(navigator.onLine);
const loginError = signal('');
const TABS = [['gym', '체육관', 'tteok', GymTab], ['log', '기록', 'dumbbell', LogTab], ['draw', '뽑기', 'ticket', DrawTab], ['calendar', '달력', 'calendar', CalendarTab], ['more', '더보기', 'gear', MoreTab]];

// 뽑기 화면에서는 맨 위 띠도 하늘색으로 맞춘다. 하늘이 다 올라가면 바탕색으로 돌아온다.
function paintEdge() {
  const edge = document.querySelector('.top-edge'), land = document.querySelector('.draw-tab .land');
  if (edge) edge.dataset.sky = land && land.getBoundingClientRect().bottom > edge.offsetHeight ? land.dataset.sky : '';
}
addEventListener('scroll', paintEdge, { passive: true });

function App() {
  useEffect(paintEdge);
  if (user.value === undefined) return html`<div class="splash"><${Sticker} name="hello" size=${150} /><p>준수 로그</p></div>`;
  if (!user.value) return html`<${Login} />`;
  const gymName = settings.value.gymName, tabName = (id, label) => (id === 'gym' && gymName.length <= 4 ? gymName : label); // 긴 이름은 아래 탭에 안 들어간다
  const View = TABS.find(t => t[0] === tab.value)[3];
  const waiting = !status.value.ready && !Object.keys(days.value).length;
  return html`
    <div class=${cx('app', sheets.value.length && 'under')} data-tab=${tab.value}>
      <${NetNote} />
      <main id="main">${waiting ? html`<div class="splash inner"><${Sticker} name="steam" size=${130} /><p>기록을 불러오는 중</p></div>` : html`<${View} onSignOut=${leave} />`}</main>
      ${!waiting && status.value.ready && tab.value === 'gym' && !Object.keys(days.value).length && !demo.value && html`<${FirstRun} />`}
      <${TimerBar} />
      <nav class="tabs" aria-label="화면">${TABS.map(([id, label, icon]) => html`<button key=${id} class=${cx(tab.value === id && 'on')} aria-current=${tab.value === id ? 'page' : undefined} onClick=${() => { if (tab.value === id) scrollTo({ top: 0, behavior: 'smooth' }); else { tab.value = id; scrollTo(0, 0); } }}><span><${Icon} name=${icon} size=${25} />${id === 'draw' && tab.value !== 'draw' && tickets() > 0 && html`<i class="badge">${Math.min(99, tickets())}</i>`}</span>${tabName(id, label)}</button>`)}</nav>
    </div>
    <${Pad} /><${Sheets} /><${FriendLink} /><${PairTickets} /><${PullStage} /><${Toast} />`;
}

function NetNote() {
  if (status.value.cacheError === 'other-tab') return html`<p class="net bad" role="alert">다른 탭에 미전송 기록이 있어요. 이 탭의 기록을 먼저 백업해 주세요.</p>`;
  if (status.value.cacheError) return html`<p class="net bad" role="alert">기기 저장에 실패했어요. 앱을 닫기 전에 더보기에서 백업 파일을 받아 주세요.</p>`;
  if (demo.value) return null;
  if (Object.keys(conflicts.value).length) return html`<p class="net bad" role="alert">같은 날짜에 다른 기록이 있어요. 더보기에서 비교해 주세요.</p>`;
  if (!online.value) return html`<p class="net" role="status"><${Icon} name="cloudoff" size=${18} /> 인터넷이 없어요. 이 기기에 저장해 두고, 연결되면 올릴게요.</p>`;
  if ((status.value.writeError || status.value.error) === 'permission-denied') return html`<p class="net bad" role="alert">서버가 저장을 거절했어요. Firebase의 Firestore 규칙이 게시돼 있는지 확인해 주세요.</p>`;
  if (status.value.writeError) return html`<p class="net bad" role="alert">서버에 저장하지 못했어요. 더보기에서 다시 시도할 수 있어요.</p>`;
  return null;
}

function FirstRun() {
  return html`<section class="first"><h2>토마토팜 기록이 있나요?</h2><p>파일을 가져오면 지난 무게와 횟수가 그대로 채워지고, 떡 회원도 한꺼번에 늘어요.</p><button class="btn primary wide" onClick=${() => openSheet('import')}><${Icon} name="upload" /> 기록 가져오기</button></section>`;
}

function Toast() {
  const t = toast.value;
  return html`<div class="toast-spot" aria-live="polite">${t && html`<div class="toast" key=${t.id}><span>${t.text}</span>${t.action && html`<button onClick=${() => { t.action(); hush(); }}>${t.label}</button>`}</div>`}</div>`;
}

function Login() {
  const busy = useSignal(false);
  const go = async () => {
    loginError.value = '';
    try { await cloud.signIn(); } catch (e) {
      const code = e?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      loginError.value = code === 'auth/popup-blocked' ? '로그인 창이 막혔어요. 브라우저의 팝업 차단을 풀고 다시 눌러 주세요.'
        : code === 'auth/network-request-failed' ? '인터넷 연결을 확인하고 다시 눌러 주세요.'
        : code === 'auth/unauthorized-domain' ? 'Firebase의 승인된 도메인에 이 주소가 없어요.' : `로그인하지 못했어요. (${code || e?.message || '알 수 없는 이유'})`;
    }
  };
  return html`<div class="login">
    <${Sticker} name="hello" size=${190} />
    <h1>준수 로그</h1>
    <p>헬스장에서 바로 적는 운동 기록.<br />휴대폰과 PC가 같은 기록을 봐요.</p>
    <button class="btn primary big" disabled=${busy.value} onClick=${go}>Google로 로그인</button>
    ${loginError.value && html`<p class="note-box bad" role="alert">${loginError.value}</p>`}
    ${navigator.standalone && html`<p class="note-box">로그인 창을 닫아도 들어가지지 않으면 Safari에서 열어 주세요. 홈 화면에 다시 추가할 때 '웹 앱으로 열기'를 끄면 Safari로 열려요.</p>`}
    <button class="link" onClick=${() => startDemo()}>로그인 없이 둘러보기</button>
  </div>`;
}

// 운동하던 중에 앱이 꺼졌다 켜졌으면 첫 화면을 거치지 않고 바로 이어서 적게 한다.
function resume() {
  const key = today.value, day = days.value[key], n = openRun(day, key, key, minute.value);
  if (sessions(day).find(s => s.n === n)?.items.some(it => it.sets.some(x => x.ok))) tab.value = 'log';
}

async function startDemo(empty = false) {
  const m = await import('./data/demo.js');
  demo.value = true;
  await m.startDemo({ empty });
  sessionStorage.setItem('junsu-log:demo', '1');
  resume();
  user.value = { uid: 'demo', displayName: '' };
}

async function leave() {
  tab.value = 'gym';
  closeStage(); clearDraw();
  if (demo.value) {
    const m = await import('./data/demo.js');
    await m.endDemo();
    sessionStorage.removeItem('junsu-log:demo');
    demo.value = false; user.value = null;
    boot();
    return;
  }
  if (!await cloud.signOut()) { say('저장하지 못한 기록이 있어요. 백업 후 다시 시도해 주세요.'); return; }
  forget();
  user.value = null;
}

async function boot() {
  const ask = new URLSearchParams(location.search).get('demo');
  if (ask != null || sessionStorage.getItem('junsu-log:demo')) { await startDemo(ask === 'empty'); return; }
  // 지난번에 쓰던 사람이면 로그인 확인을 기다리지 않고 기기에 남은 기록부터 보여 준다.
  const last = cloud.lastUser();
  if (last && await cloud.openCache(last.uid)) { resume(); user.value = { uid: last.uid, displayName: last.name, email: last.email }; }
  try {
    await cloud.watchUser(async u => {
      if (demo.value) return;
      if (!u || user.value?.uid !== u.uid) {
        cloud.disconnect(); resetStore();
        if (!u) { user.value = null; return; }
        user.value = undefined;
        if (!await cloud.openCache(u.uid)) return;
      }
      user.value = { uid: u.uid, displayName: u.displayName ?? '', email: u.email ?? '' };
      await cloud.connect(u);
    });
  } catch {
    if (!last) { user.value = null; loginError.value = '로그인 준비를 못 했어요. 인터넷 연결을 확인하고 새로 고쳐 주세요.'; }
  }
}

document.documentElement.classList.toggle('touch', touch);
addEventListener('online', () => { online.value = true; retryPending(); });
addEventListener('offline', () => { online.value = false; });
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else { tickDay(); if (status.value.writeError) retryPending(); } });
setInterval(tickDay, 60e3);

// 새 버전은 뒤에서 받아 두고, 준비되면 한 번 누르게 한다. 기록 중에 화면이 멋대로 바뀌지 않는다.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const offer = w => say('새 버전이 준비됐어요', { label: '바꾸기', ms: 60e3, action: () => w.postMessage('go') });
    if (reg.waiting && had) offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && had) offer(w); }); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
  let turning = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !turning) { turning = true; flush().then(() => { if (!status.value.cacheError || !status.value.unsynced) location.reload(); else turning = false; }); } });
}

render(html`<${App} />`, document.getElementById('root'));
boot();
