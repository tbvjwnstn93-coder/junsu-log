import { html, signal, useEffect, useMemo, useRef, useState } from '../../vendor/preact.js';
import { catalog, days, progress, saveSettings, settings } from '../data/store.js';
import { addDays, shortDate } from '../lib/dates.js';
import { goalProgress, lastTrained, weeklySets } from '../lib/weekly.js';
import { MUSCLES, muscleOfSub, toneOf } from '../lib/muscles.js';
import { GOODS, GYM_NAMES, MEMBERS, NAME_MAX, STAGES, riceSacks } from '../lib/gym.js';
import { dayMuscles, isDone } from '../lib/workout.js';
import { closeSheet, openSheet, say, today, user } from './state.js';
import { Icon } from './icons.js';
import { Sheet, Sticker, cx } from './bits.js';

const week = signal(0);            // 0은 이번 주, -1은 지난주

export function GymTab() {
  const p = progress.value;
  const name = user.value?.displayName?.trim();
  return html`<div class="gym-tab">
    <header class="gym-head"><h1><button aria-label=${`${settings.value.gymName}, 이름 바꾸기`} onClick=${() => openSheet('sign')}>${settings.value.gymName}<${Icon} name="pencil" size=${20} /></button></h1><p>${name ? `${name} 관장, ` : ''}운동 ${p.workouts}일째, 회원 ${p.members.length + 1}명</p></header>
    <${Scene} p=${p} />
    <${NextGift} p=${p} />
    <${Week} />
    <${Members} p=${p} />
    <${Totals} p=${p} />
  </div>`;
}

// 오늘 마지막으로 한 부위. 쑥떡이가 그 기구 앞에 가 있다.
function todayPart() {
  const day = days.value[today.value];
  const items = (day?.items ?? []).filter(it => it.sets.some(isDone));
  const latest = items.reduce((a, it) => { const at = Math.max(0, ...it.sets.map(s => s.at ?? 0)); return !a || at >= a.at ? { at, m: catalog.value[it.ex]?.m } : a; }, null);
  return latest?.m ?? null;
}

function Scene({ p }) {
  const canvas = useRef(null), api = useRef(null);
  const [state, setState] = useState('loading'), [bubble, setBubble] = useState(null);
  const now = weeklySets(days.value, catalog.value, today.value, settings.value.weekStart);
  const latest = useRef(null); latest.current = { now, p };   // 장면은 한 번만 만들고, 말풍선은 늘 지금 기록으로 말한다
  const info = {
    stage: p.stage, members: p.members.map(m => m.id), goods: p.goods.map(g => g.id), sets: now.main, part: todayPart(),
    workouts: p.workouts, risen: p.risen, name: settings.value.gymName, hour: new Date().getHours(), month: new Date().getMonth() + 1,
  };
  useEffect(() => {
    let dead = false;
    import('../scene/gym-scene.js').then(async m => {
      if (dead) return;
      api.current = await m.mountGym(canvas.current, info, {
        onTap: hit => { if (!hit) { setBubble(null); return; } const text = lineFor(hit, latest.current.now, latest.current.p); setBubble({ ...hit, text, id: Date.now() }); },
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      });
      if (dead) api.current?.stop(); else setState('ready');
    }).catch(() => setState('flat'));
    return () => { dead = true; api.current?.stop(); api.current = null; };
  }, []);
  useEffect(() => { api.current?.update(info); }, [JSON.stringify(info)]);
  useEffect(() => { if (!bubble) return; const t = setTimeout(() => setBubble(null), 4200); return () => clearTimeout(t); }, [bubble?.id]);
  return html`<div class=${cx('scene', state)}>
    ${state === 'flat' ? html`<img src="assets/stickers/gym.webp" alt="떡 회원 단체 사진" />` : html`<canvas ref=${canvas} aria-label="떡 체육관. 회원과 기구를 누르면 말을 걸어요" role="img"></canvas>`}
    ${state === 'loading' && html`<div class="scene-wait"><${Sticker} name="steam" size=${96} /><span>문 여는 중</span></div>`}
    ${bubble && html`<div class="bubble" key=${bubble.id} style=${`left:${bubble.x}%;top:${bubble.y}%`} role="status"><b>${bubble.name}</b>${bubble.text}</div>`}
  </div>`;
}

const STATION = { 가슴: '벤치프레스', 등: '랫풀다운', 하체: '스쿼트랙', 어깨: '덤벨랙', 이두: '바벨컬 존', 삼두: '케이블', 둔근: '힙 머신', 복근: '매트', 유산소: '트레드밀' };
const pickLine = list => list[Math.floor(Math.random() * list.length)];

function lineFor(hit, now, p) {
  if (hit.kind === 'station') {
    const n = now.main[hit.id] ?? 0, last = lastTrained(days.value, catalog.value, today.value)[hit.id];
    hit.name = STATION[hit.id];
    return n ? `이번 주 ${hit.id} ${n}세트` : last ? `${hit.id}, ${last.ago}일째 쉬는 중` : `${hit.id} 기록이 아직 없어요`;
  }
  if (hit.kind === 'member') { const m = MEMBERS.find(x => x.id === hit.id); hit.name = m.name; return pickLine(m.says); }
  if (hit.kind === 'goods') { const g = GOODS.find(x => x.id === hit.id); hit.name = g.name; return hit.id === 'trophy' ? `지금까지 떡상 ${p.risen}번` : hit.id === 'neon' ? '이름 옆 연필을 누르면 간판을 바꿀 수 있어요' : `${g.at}번째 운동 날에 들어왔어요`; }
  hit.name = '쑥떡이';
  return pickLine(ssukLines(now, p));
}

function ssukLines(now, p) {
  const day = days.value[today.value], parts = dayMuscles(day, catalog.value), h = new Date().getHours();
  const last = Object.entries(lastTrained(days.value, catalog.value, today.value)).filter(([m, v]) => m !== '유산소' && v.ago < 40).sort((a, b) => b[1].ago - a[1].ago)[0];
  const soft = (p.stage.name.charCodeAt(p.stage.name.length - 1) - 0xac00) % 28 === 0; // 받침이 없으면 '예요'
  const lines = [`지금 단계는 '${p.stage.name}'${p.stage.note ? `. ${p.stage.note}` : soft ? '예요.' : '이에요.'}`];
  if (parts.length) lines.push(`오늘 ${parts[0].m} ${parts[0].sets}세트. 잘 쪄지는 중이에요.`, '물 한 모금 하고 와요.');
  else if (last?.[1].ago >= 3) lines.push(`${last[0]}, ${last[1].ago}일째 쉬었어요. 슬슬 부를까요?`);
  if (h >= 22 || h < 4) lines.push('이 시간에도 왔네요. 끝나고 바로 자기예요.');
  if (p.risen) lines.push(`떡상 ${p.risen}번. 어깨가 떡 벌어지고 있어요.`);
  if (now.total >= 60) lines.push(`이번 주 ${now.total}세트. 떡심이 대단해요.`);
  return lines;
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

function NextGift({ p }) {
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
    <header><div><h2>${title} 떡 쌓기</h2><p>${shortDate(now.from)} ~ ${shortDate(now.to)}, ${now.workouts}번 ${now.total}세트</p></div><div><button class="icon-btn" aria-label="이전 주" onClick=${() => { week.value--; }}><${Icon} name="left" /></button><button class="icon-btn" aria-label="다음 주" disabled=${week.value >= 0} onClick=${() => { week.value++; }}><${Icon} name="right" /></button></div></header>
    <ul class="goals">${goals.map(g => html`<li key=${g.id} data-tone=${toneOf(muscleOfSub(g.subs[0]))} class=${g.state}>
      <div><b>${g.label}</b><span><strong>${g.n}</strong> / ${g.min}~${g.max}세트</span></div>
      <i class="blocks" aria-hidden="true">${Array.from({ length: Math.max(g.max, Math.min(g.n, g.max + 6)) }, (_, i) => html`<u class=${cx(i < g.n && 'on', i === g.min - 1 && 'goal', i >= g.max && 'extra')}></u>`)}</i>
      ${g.state !== 'under' ? html`<em>${g.state === 'in' ? '목표를 채웠어요' : '목표보다 많아요. 회복도 챙겨요'}</em>` : week.value === 0 ? html`<em>${g.min - g.n}세트 더</em>` : ''}
    </li>`)}</ul>
    <button class="link" onClick=${() => openSheet('goals')}>목표 바꾸기</button>
    <h3>부위별 세트</h3>
    <ul class="parts">${MUSCLES.filter(m => m.id !== '유산소' && (now.main[m.id] || before.main[m.id] || ago[m.id])).map(m => { const n = now.main[m.id] ?? 0, b = before.main[m.id] ?? 0, top = Math.max(24, ...Object.values(now.main), ...Object.values(before.main)); return html`<li data-tone=${m.tone}><b>${m.id}</b><i><u style=${`width:${(n / top) * 100}%`}></u>${b > 0 && html`<s style=${`left:${(b / top) * 100}%`}></s>`}</i><strong>${n}</strong><small>${b ? `지난주 ${b}` : ago[m.id] ? `${ago[m.id].ago}일 전` : ''}</small></li>`; })}</ul>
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
