import { computed, html, signal, useEffect, useMemo, useRef, useState } from '../../vendor/preact.js';
import { catalog, days, progress, saveSettings, settings } from '../data/store.js';
import { kv } from '../data/kv.js';
import { addDays, shortDate } from '../lib/dates.js';
import { goalProgress, lastTrained, weeklySets } from '../lib/weekly.js';
import { CHEERS, GOODS, GYM_NAMES, MEMBERS, NAME_MAX, SPOTS, STAGES, riceSacks, sceneOf } from '../lib/gym.js';
import { dayMuscles, dayStats, isDone } from '../lib/workout.js';
import { nextRun, openRun, sessions } from '../lib/sessions.js';
import { closeSheet, goDay, minute, openSheet, run, say, today, user } from './state.js';
import { BakedRow, statWords } from './baked.js';
import { displayProgress, friendsOf, rani } from '../lib/gacha.js';
import { game } from './draw-tab.js';
import { goDraw } from './pair.js';
import { FriendCard } from './friend.js';
import { TripCard } from './trip.js';
import { view } from './friend-link.js';
import { Icon } from './icons.js';
import { Sheet, Sticker, cx } from './bits.js';
import { GoalRows, PartBars } from './part-bars.js';

const week = signal(0);            // 0은 이번 주, -1은 지난주

export function GymTab() {
  const p = progress.value;
  const name = user.value?.displayName?.trim();
  return html`<div class="gym-tab">
    <header class="gym-head"><h1><button aria-label=${`${settings.value.gymName}, 이름 바꾸기`} onClick=${() => openSheet('sign')}>${settings.value.gymName}<${Icon} name="pencil" size=${20} /></button></h1><p>${name ? `${name} 관장, ` : ''}운동 ${p.workouts}일째, 회원 ${p.members.length + 1}명</p></header>
    <${Scene} p=${p} />
    <${FriendCard} />
    <${Today} />
    <${TripCard} />
    <${Ranis} />
    <${NextGift} p=${p} />
    <${Week} />
    <${Members} p=${p} />
    <${Totals} p=${p} />
  </div>`;
}

// 장면은 앱을 켜 둔 동안 한 번만 만든다. 다른 화면에 다녀오면 멈춰 둔 것을 다시 건다.
const stage = { canvas: null, api: null, making: null, onTap: () => {}, photo: null, greeted: false };
// 지난번 모습의 사진. 3D가 준비되기 전에 먼저 보여 준다. 처음 여는 기기에는 빈 체육관 사진을 보여 준다.
const PHOTO = 'gym-photo-acorn-v1', FIRST = `assets/gym-${['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][new Date().getMonth()]}.webp`;
// 앞마당이 없는 장면에서 저장됐을 수 있는 미리보기만 지운다.
for (const key of ['gym-photo', 'gym-photo-yard']) kv.del(key).catch(() => {});
kv.get(PHOTO).then(v => { if (v) stage.photo ??= v; else new Image().src = FIRST; }).catch(() => {});

// 앱 화면에 필요한 파일을 다 받은 뒤에 3D 파일을 한꺼번에 받기 시작한다. 로그인을 확인하는 동안 준비가 된다.
// 구버전 기기에 남은 실내 전용 모듈을 다시 쓰지 않도록 미리 읽기와 실행에 같은 새 주소를 쓴다.
const gymModule = new URL('../scene/gym-yard.js', import.meta.url).href;
for (const f of ['vendor/three.js', gymModule, ...['kit', 'folk', 'yard', 'room', 'stations', 'goods', 'tteok', 'crowd'].map(n => `src/scene/${n}.js`)]) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: f }));

// 앞마당에 놀러 온 라니. 고르기 전에는 별이 많은 라니부터 나온다.
const flatYard = signal(false);
const display = computed(() => displayProgress(days.value, today.value));
const ranis = computed(() => friendsOf(game().pulls, settings.value.acornFriends, display.value.slots));
const BACK = ['회원만 들어가는 데래요. 헉, 헉.', '안에 떡이 이렇게 많은데 참으라고요?', '저는 구경만 할게요. 마당이 편해요.', '방금 그거 유산소로 쳐 주세요.'];
// 옮긴 자리를 기억한다. 나와 있지 않은 라니의 자리는 남기지 않는다.
function moveRani(id, spot) { const old = settings.value.acornSpots ?? {}; saveSettings({ acornSpots: { ...Object.fromEntries(ranis.value.filter(k => old[k]).map(k => [k, old[k]])), [id]: spot } }); }
function Ranis() {
  const list = ranis.value, any = game().pulls.length > 0;
  return html`<button class="rani-row" onClick=${() => (any ? openSheet('ranis') : goDraw())}><span><b>${any ? '앞마당 라니' : '앞마당에 라니 부르기'}</b><small>${any ? `${list.length} / ${display.value.slots}마리, ${flatYard.value ? '사진으로 보는 중이에요' : '마당에서 끌어 옮겨 보세요'}` : '첫 뽑기로 한 마리를 불러 보세요'}</small></span>${any && html`<i>${list.map(id => html`<${Sticker} key=${id} name=${`rani-${id}`} size=${42} />`)}</i>`}<${Icon} name="right" size=${20} /></button>`;
}
export function RanisSheet() {
  const list = ranis.value, have = friendsOf(game().pulls, undefined, Infinity);
  const flip = id => { if (list.includes(id)) saveSettings({ acornFriends: list.filter(x => x !== id) }); else if (list.length < display.value.slots) saveSettings({ acornFriends: [...list, id] }); else say(`${display.value.slots}마리까지예요. 한 마리를 먼저 돌려보내 주세요.`); };
  return html`<${Sheet} title="앞마당에 부르기" sub=${`${display.value.slots}마리까지. ${flatYard.value ? '3D가 켜지면 자리를 옮길 수 있어요.' : '마당에서 끌면 자리를 옮길 수 있어요.'} ${display.value.left ? `운동 ${display.value.left}일 더 하면 한 자리 늘어요.` : '다섯 자리가 다 열렸어요.'}`} foot=${html`<button class="btn primary wide" onClick=${() => closeSheet()}>마당 보러 가기</button>`}>
    <div class="album book pick"><ul>${have.map(id => { const r = rani(id), on = list.includes(id); return html`<li key=${id} data-star=${r.star}><button class=${cx(on && 'on')} aria-pressed=${on} onClick=${() => flip(id)}><${Sticker} name=${`rani-${id}`} size=${88} /><b>${r.name}</b></button></li>`; })}</ul></div>
  <//>`;
}

function makeStage(info) {
  if (stage.making) return stage.making;
  const canvas = stage.canvas, mine = stage.making = import(gymModule)
    .then(m => m.mountGym(canvas, info, { onTap: hit => stage.onTap(hit), onMoved: moveRani, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches }))
    .then(api => { if (stage.making !== mine) { api.stop(); throw new Error('그사이 로그아웃했다'); } return (stage.api = api); });
  return mine;
}
// 로그아웃하면 다음 사람에게 앞사람의 체육관이 보이지 않게 치운다.
export function closeStage() {
  flatYard.value = false;
  stage.api?.stop(); stage.canvas?.remove();
  Object.assign(stage, { canvas: null, api: null, making: null, photo: null, greeted: false });
  kv.del(PHOTO);
}
function takePhoto() {
  try { stage.photo = stage.api.photo('#e7efdc'); kv.set(PHOTO, stage.photo).catch(() => {}); } catch { /* 사진은 없어도 된다 */ }
}

// 3D를 쓸 수 없는 동안에도 선택한 라니를 계절 사진 양쪽에 보여 준다.
const EDGES = [[14, 73], [86, 73], [25, 84], [75, 84], [12, 88]];
function YardPhoto({ ids }) {
  return html`<div class="yard-photo">
    <img src=${FIRST} alt="말랑짐 앞마당" />
    ${ids.map((id, i) => html`<img key=${id} class="yard-guest" src=${`assets/stickers/rani-${id}.webp`} alt=${rani(id).name} style=${`left:${EDGES[i][0]}%;top:${EDGES[i][1]}%`} />`)}
  </div>`;
}

function Scene({ p }) {
  const box = useRef(null);
  const [state, setState] = useState(stage.api ? 'ready' : 'loading'), [bubble, setBubble] = useState(null), [photo, setPhoto] = useState(stage.api ? null : stage.photo ?? FIRST);
  const now = weeklySets(days.value, catalog.value, today.value, settings.value.weekStart);
  const info = {
    stage: p.stage, members: p.members.map(m => m.id), goods: p.goods.map(g => g.id), sets: now.main, ...sceneOf(days.value[today.value], catalog.value, today.value, minute.value),
    workouts: p.workouts, risen: p.risen, guest: !!view.value?.theirs, ranis: ranis.value, spots: settings.value.acornSpots ?? {}, name: settings.value.gymName, hour: new Date().getHours(), month: new Date().getMonth() + 1,
  };
  const latest = useRef(null); latest.current = { now, p, info };   // 말풍선은 늘 지금 기록으로 말한다
  useEffect(() => {
    let gone = false, timer;
    stage.onTap = hit => { if (!hit) { setBubble(null); return; } const text = lineFor(hit, latest.current); setBubble({ ...hit, text, id: Date.now() }); };
    if (!stage.canvas) { stage.canvas = document.createElement('canvas'); stage.canvas.setAttribute('role', 'img'); stage.canvas.setAttribute('aria-label', '떡 체육관. 회원과 기구를 누르면 말을 걸어요'); }
    const canvas = stage.canvas;
    box.current.prepend(canvas);
    const lost = () => {
      clearTimeout(timer);
      flatYard.value = true;
      stage.api?.pause(); setBubble(null); setState('flat');
    };
    const restored = () => {
      if (gone || !stage.api) return;
      flatYard.value = false;
      stage.api.update(latest.current.info); stage.api.play(); setState('ready');
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    if (!stage.photo) kv.get(PHOTO).then(v => { if (v && !gone && !stage.api) setPhoto(stage.photo = v); }).catch(() => {});
    makeStage(info).then(api => {
      if (gone) return;
      if (api.contextLost()) { lost(); return; }
      flatYard.value = false;
      api.update(latest.current.info); api.play(); setState('ready');
      setTimeout(() => { if (!gone) setPhoto(null); }, 500);           // 3D가 다 떠오를 때까지 사진을 뒤에 깔아 둔다
      if (stage.greeted) return;
      stage.greeted = true;
      timer = setTimeout(() => {
        if (gone) return;
        if (latest.current.info.mode !== 'mid') setBubble(b => b ?? { ...api.head(), name: '쑥떡이', text: greeting(), id: Date.now() });   // 운동하는 중에는 응원 팻말을 가리지 않는다
        timer = setTimeout(() => { if (!gone) takePhoto(); }, 2600);
      }, 900);
    }).catch(() => { if (!gone) lost(); });
    const hide = () => { if (document.hidden && stage.api && !flatYard.value) takePhoto(); };
    document.addEventListener('visibilitychange', hide);
    return () => {
      gone = true;
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', hide);
      if (stage.api) { if (!stage.photo && !flatYard.value) takePhoto(); stage.api.pause(); }
      canvas.remove();
    };
  }, []);
  useEffect(() => { if (!flatYard.value) stage.api?.update(info); }, [JSON.stringify(info)]);
  useEffect(() => { if (!bubble) return; const t = setTimeout(() => setBubble(null), 4200); return () => clearTimeout(t); }, [bubble?.id]);
  return html`<div class=${cx('scene', state)}><div class="scene-spot" ref=${box}></div>
    ${state === 'flat' ? html`<${YardPhoto} ids=${info.ranis} />` : photo && html`<img class="scene-photo" src=${photo} alt="" />`}
    ${state === 'flat' && html`<span class="scene-wait" role="status">3D 대신 미리보기</span>`}
    ${state === 'loading' && photo === FIRST && html`<span class="scene-wait" role="status">떡들이 들어오는 중</span>`}
    ${bubble && html`<div class="bubble" key=${bubble.id} style=${`left:${bubble.x}%;top:${bubble.y}%`} role="status"><b>${bubble.name}</b>${bubble.text}</div>`}
  </div>`;
}

// 앱을 열면 쑥떡이가 먼저 한마디 한다.
function greeting() {
  const key = today.value, s = dayStats(days.value[key]);
  if (s.exercises) return `오늘 ${statWords(s)}. 잘 쪄졌어요!`;
  const last = Object.entries(lastTrained(days.value, catalog.value, key)).filter(([m, v]) => m !== '유산소' && v.ago < 40).sort((a, b) => b[1].ago - a[1].ago)[0];
  return last?.[1].ago >= 3 ? `${last[0]}, ${last[1].ago}일째 쉬었어요.\n오늘 어때요?` : '오늘은 어디를 빚을까요?';
}

const STATION = { 가슴: '벤치프레스', 등: '랫풀다운', 하체: '스쿼트랙', 어깨: '덤벨랙', 이두: '바벨컬 존', 삼두: '케이블', 둔근: '힙 머신', 복근: '매트', 유산소: '트레드밀' };
const pickLine = list => list[Math.floor(Math.random() * list.length)];

const GUEST = ['운동 끝나고 들렀어요. 수건은 제 거예요.', '여기 떡은 먹으면 안 된다면서요?', '뿔은 없어요. 그래서 문을 잘 지나가요.', '밭에도 놀러 와요. 배추가 잘 자랐어요.'];
function lineFor(hit, { now, p, info }) {
  if (hit.kind === 'station') {
    const n = now.main[hit.id] ?? 0, last = lastTrained(days.value, catalog.value, today.value)[hit.id];
    hit.name = STATION[hit.id];
    if (hit.id === '유산소' && now.cardio.minutes) return `이번 주 유산소 ${now.cardio.minutes}분`;
    return n ? `이번 주 ${hit.id} ${n}세트` : last ? `${hit.id}, ${last.ago}일째 쉬는 중` : `${hit.id} 기록이 아직 없어요`;
  }
  if (hit.kind === 'rani') { const r = rani(hit.id); hit.name = r.name; return r.says; }
  if (hit.kind === 'back') { hit.name = rani(hit.id).name; return pickLine(BACK); }
  if (hit.kind === 'guest') { hit.name = `${view.value?.name ?? '친구'}네 고라니`; return pickLine(GUEST); }
  if (hit.kind === 'member') { const m = MEMBERS.find(x => x.id === hit.id); hit.name = m.name; return hit.role === 'cheer' ? pickLine(CHEERS) : hit.role === 'aid' ? SPOTS[info.part] : pickLine(m.says); }
  if (hit.kind === 'goods') { const g = GOODS.find(x => x.id === hit.id); hit.name = g.name; return hit.id === 'trophy' ? `지금까지 떡상 ${p.risen}번` : hit.id === 'neon' ? '이름 옆 연필을 누르면 간판을 바꿀 수 있어요' : `${g.at}번째 운동 날에 들어왔어요`; }
  hit.name = '쑥떡이';
  return pickLine(ssukLines(now, p, info.mode));
}

function ssukLines(now, p, mode) {
  const day = days.value[today.value], parts = dayMuscles(day, catalog.value), h = new Date().getHours();
  const last = Object.entries(lastTrained(days.value, catalog.value, today.value)).filter(([m, v]) => m !== '유산소' && v.ago < 40).sort((a, b) => b[1].ago - a[1].ago)[0];
  const soft = (p.stage.name.charCodeAt(p.stage.name.length - 1) - 0xac00) % 28 === 0; // 받침이 없으면 '예요'
  const lines = [`지금 단계는 '${p.stage.name}'${p.stage.note ? `. ${p.stage.note}` : soft ? '예요.' : '이에요.'}`];
  if (parts.length && mode === 'after') lines.push(`오늘은 ${parts[0].m} 운동을 제일 많이 했어요. ${parts[0].m === '유산소' ? '개운해요.' : `${parts[0].sets}세트예요.`}`, '한 세트만 더 하고 갈게요.');
  else if (parts[0]?.m === '유산소') lines.push(`오늘 유산소 ${dayStats(day).minutes}분. 잘 쪄지는 중이에요.`);
  else if (parts.length) lines.push(`오늘 ${parts[0].m} ${parts[0].sets}세트. 잘 쪄지는 중이에요.`, '물 한 모금 하고 와요.');
  else if (last?.[1].ago >= 3) lines.push(`${last[0]}, ${last[1].ago}일째 쉬었어요. 슬슬 부를까요?`);
  if (h >= 22 || h < 4) lines.push('이 시간에도 왔네요. 끝나고 바로 자기예요.');
  if (p.risen) lines.push(`떡상 ${p.risen}번. 어깨가 떡 벌어지고 있어요.`);
  if (now.total >= 60) lines.push(`이번 주 ${now.total}세트. 떡심이 대단해요.`);
  return lines;
}

// 앱을 열면 바로 보이는 자리: 오늘 마친 운동과 '기록하기'
function Today() {
  const key = today.value, day = days.value[key], list = sessions(day), open = openRun(day, key, key, minute.value);
  const cur = list.find(s => s.n === open && s.items.length), done = list.filter(s => s.n !== open && s.items.some(it => it.sets.some(isDone)));
  const go = n => { goDay(key); if (n) run.value = n; scrollTo(0, 0); };
  const rested = Object.entries(lastTrained(days.value, catalog.value, key)).filter(([m, v]) => m !== '유산소' && v.ago >= 2 && v.ago <= 60).sort((a, b) => b[1].ago - a[1].ago).slice(0, 3);
  const parts = cur ? dayMuscles(cur, catalog.value).map(p => p.m).filter(m => m !== '유산소').slice(0, 2).join(', ') : '';
  return html`<section class="today">
    ${done.map(s => html`<${BakedRow} key=${s.n} day=${day} s=${s} icon="right" title=${list.length > 1 ? `${s.nth}번째 운동` : '오늘 운동, 잘 쪄졌어요'} onClick=${() => go()} />`)}
    <div class="start-main"><button class=${cx('btn big grow', (cur || !done.length) && 'primary')} onClick=${() => go(!cur && done.length ? nextRun(day) : null)}><${Icon} name=${cur ? 'dumbbell' : 'plus'} /> ${cur ? '이어서 기록하기' : done.length ? '한 번 더 기록하기' : '기록하기'}</button><button class="btn big" onClick=${() => openSheet('cardio', { fromGym: true })}><${Icon} name="run" /> 유산소</button></div>
    <p>${cur ? `지금 ${[parts, statWords(dayStats(cur))].filter(Boolean).join(' ') || '종목을 고르는 중'}` : !done.length && rested.length ? `오래 쉰 부위: ${rested.map(([m, v]) => `${m} ${v.ago}일`).join(', ')}` : ''}</p>
  </section>`;
}

// 간판 바꾸기. 추천 이름을 고르거나 직접 짓는다.
export function SignSheet() {
  const [name, setName] = useState(settings.value.gymName), v = name.trim();
  const hang = e => { e?.preventDefault(); if (!v) return; saveSettings({ gymName: v }); closeSheet(); say('간판을 새로 걸었어요'); };
  return html`<${Sheet} title="간판 바꾸기" foot=${html`<button class="btn primary wide" disabled=${!v} onClick=${hang}>이 이름으로 걸기</button>`}>
    <div class="sign" aria-hidden="true"><b style=${`--n:${Math.max(3, v.length)}`}>${v || '이름'}</b></div>
    <form onSubmit=${hang}><input aria-label="체육관 이름" value=${name} maxlength=${NAME_MAX} placeholder="직접 짓기" onInput=${e => setName(e.currentTarget.value)} /></form>
    <ul class="cards">${GYM_NAMES.map(n => html`<li><button class=${cx('gym-row', v === n.name && 'on')} aria-pressed=${v === n.name} onClick=${() => setName(n.name)}><span>${n.name}<small>${n.why}</small></span>${v === n.name && html`<${Icon} name="check" size=${20} />`}</button></li>`)}</ul>
  <//>`;
}

export function NextGift({ p }) {
  if (!p.next) return null;
  const from = [...STAGES, ...MEMBERS, ...GOODS].map(x => x.at).filter(a => a <= p.workouts).sort((a, b) => b - a)[0] ?? 0;
  const left = p.next.at - p.workouts, ratio = (p.workouts - from) / (p.next.at - from);
  const what = p.next.kind === 'member' ? `${p.next.name} 회원 등록` : p.next.kind === 'goods' ? `${p.next.name} 들어오는 날` : `쑥떡이가 '${p.next.name}' 되는 날`;
  return html`<section class="gift"><div><b>${what}</b><span>${left}번 더 운동하면 만나요</span></div><i class="gift-bar"><u style=${`width:${Math.max(4, ratio * 100)}%`}></u></i></section>`;
}

function Week() {
  const s = settings.value, anchor = addDays(today.value, week.value * 7);
  const now = useMemo(() => weeklySets(days.value, catalog.value, anchor, s.weekStart), [days.value, catalog.value, anchor, s.weekStart]);
  const before = useMemo(() => weeklySets(days.value, catalog.value, addDays(anchor, -7), s.weekStart), [days.value, catalog.value, anchor, s.weekStart]);
  const goals = goalProgress(s.goals, now.sub), ago = lastTrained(days.value, catalog.value, today.value);
  const title = week.value === 0 ? '이번 주' : week.value === -1 ? '지난주' : `${-week.value}주 전`;
  return html`<section class="week-box">
    <header><div><h2>${title} 떡 쌓기</h2><p>${shortDate(now.from)} ~ ${shortDate(now.to)}, ${now.workouts}일 ${now.total}세트</p></div><div><button class="icon-btn" aria-label="이전 주" onClick=${() => { week.value--; }}><${Icon} name="left" /></button><button class="icon-btn" aria-label="다음 주" disabled=${week.value >= 0} onClick=${() => { week.value++; }}><${Icon} name="right" /></button></div></header>
    <${GoalRows} goals=${goals} live=${week.value === 0} />
    <button class="link" onClick=${() => openSheet('goals')}>목표 바꾸기</button>
    <div class="bars-head"><h3>부위별 세트</h3><p><i class="key"></i>${title}<i class="key was"></i>${week.value === 0 ? '지난주' : '그 전 주'}</p></div>
    <${PartBars} main=${now.main} before=${before.main} cardio=${[now.cardio, before.cardio]} show=${m => !!ago[m]} none=${week.value === 0 ? '이번 주는 아직이에요' : '안 했어요'}
      note=${m => (before.main[m] ? `${week.value === 0 ? '지난주' : '전주'} ${before.main[m]}` : ago[m] ? `${ago[m].ago}일 전` : '')} />
  </section>`;
}

function Members({ p }) {
  const have = new Set(p.members.map(m => m.id));
  return html`<section class="members"><h2>회원 명부</h2><ul>
    <li><${Sticker} name="member-ssuk" size=${76} alt="" /><b>쑥떡이</b><small>${p.stage.name}</small></li>
    ${MEMBERS.map(m => html`<li key=${m.id} class=${cx(!have.has(m.id) && 'locked')}><${Sticker} name=${`member-${m.id}`} size=${76} alt="" /><b>${have.has(m.id) ? m.name : '???'}</b><small>${have.has(m.id) ? `${m.at}일째 등록` : `${m.at}일째`}</small></li>`)}
  </ul></section>`;
}

function Totals({ p }) {
  if (!p.sets) return null;
  const sacks = riceSacks(p.volume);
  return html`<section class="totals"><h2>지금까지</h2><p>${p.workouts}일 동안 <b>${p.sets.toLocaleString()}세트</b>, 모두 <b>${Math.round(p.volume / 1000).toLocaleString()}톤</b>을 들었어요. 쌀로 치면 <b>${sacks.toLocaleString()}가마니</b>예요.</p></section>`;
}
