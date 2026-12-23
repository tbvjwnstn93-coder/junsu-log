import { batch } from '../../vendor/preact.js';
import { days, catalog, history, routines, settings, updateDay, saveExercises, saveRoutine } from '../data/store.js';
import { lastRecord } from '../lib/history.js';
import { changeWeight, finishSet, isDone, matchesMode, missing, newItem, newKey, planSet } from '../lib/workout.js';
import { itemGym, nextRun, openRun, runMeta, runOf, setRun, tidyRuns } from '../lib/sessions.js';
import { active, buzz, date, minute, pad, run, say, today } from './state.js';
import { startRest, stopRest } from './timer.js';

const edit = (fn, key = date.value) => updateDay(key, d => {
  // 편집 전에는 옛 버전에서 남은 종료 시각을, 편집 후에는 마지막 완료를 푼 회차의 종료 시각을 지운다.
  if (d.runs) tidyRuns(d);
  fn(d);
  tidyRuns(d);
});
const find = (d, k) => d.items.find(it => it.k === k);
export const dayNow = () => days.value[date.value];

// 지금 적는 회차. 골라 둔 것이 있으면 그것, 없으면 하는 중인 회차. 모두 끝났으면 null.
export const runNow = () => run.value ?? openRun(dayNow(), date.value, today.value, minute.value);
// 새로 넣는 종목이 들어갈 회차. 모두 끝났으면 다음 회차가 된다.
export const fillRun = () => runNow() ?? nextRun(dayNow());
const inRun = n => it => runOf(it) === n;
const put = (d, item, n) => { if (n > 1) item.n = n; d.items.push(item); };

// 지우기나 순서 바꾸기처럼 되돌릴 일이 있는 일은, 하기 전 모습을 남겨 둔다.
function undoable(text, fn) {
  const key = date.value, before = structuredClone(days.value[key] ?? null);
  edit(fn);
  say(text, { label: '되돌리기', action: () => updateDay(key, d => { Object.assign(d, before ?? { items: [], memo: '' }); }) });
}

// 기본 종목은 처음 고를 때 내 종목으로 복사된다.
function own(ex) {
  if (catalog.value[ex.id]) return catalog.value[ex.id];
  const mine = { gyms: [], ...ex };
  delete mine.base;
  saveExercises([mine]);
  return mine;
}

// 지금 헬스장에서 쓴 기구로 기억한다. 다음에 이 헬스장을 고르면 먼저 보인다.
function learnGym(exIds) {
  const gym = runMeta(dayNow(), fillRun()).gym;
  if (gym) learn(gym, exIds);
}
function learn(gym, exIds) {
  const fresh = exIds.map(id => catalog.value[id]).filter(ex => ex && !(ex.gyms ?? []).includes(gym)).map(ex => ({ ...ex, gyms: [...(ex.gyms ?? []), gym] }));
  if (fresh.length) saveExercises(fresh);
}

export function addExercises(list, { stay = false } = {}) {
  const keys = [], n = fillRun();
  const owned = list.map(own);
  edit(d => {
    for (const ex of owned) {
      const last = lastRecord(history.value, ex.id, d.date, runMeta(d, n).gym);
      const item = newItem(ex, last?.sets);
      keys.push(item.k);
      put(d, item, n);
    }
  });
  if (!stay && keys.length) active.value = { k: keys[0], i: 0 };
  return keys;
}

// 지난 운동이나 루틴 불러오기. 무게와 횟수는 그 종목을 가장 최근에 한 기록으로 채운다.
export function loadPlan(list, { gym = null } = {}) {
  let first = null, added = 0, skipped = false;
  const n = fillRun();
  edit(d => {
    if (gym && !runMeta(d, n).gym) setRun(d, n, { gym });
    const have = new Set(d.items.filter(inRun(n)).map(it => it.ex)), here = runMeta(d, n).gym;
    for (const { ex: id, sets } of list) {
      const ex = catalog.value[id];
      if (!ex || ex.off || have.has(id)) continue;
      const last = lastRecord(history.value, id, d.date, here);
      const plan = sets?.filter(s => matchesMode(s, ex));
      if (sets?.length && plan.length < sets.length) { skipped = true; if (!plan.length) continue; }
      const item = newItem(ex, last?.sets ?? plan);
      if (plan?.length > item.sets.length) while (item.sets.length < plan.length) item.sets.push(planSet(item.sets.at(-1), ex));
      put(d, item, n);
      have.add(id); first ??= item.k; added++;
    }
  });
  if (first) active.value = { k: first, i: 0 };
  if (skipped) say('종목 확인이 필요한 세트는 빼고 불러왔어요.');
  else if (!added) say('이미 다 들어 있는 종목이에요');
}

export function removeItem(k) {
  const name = catalog.value[find(dayNow(), k)?.ex]?.name ?? '종목';
  if (active.value?.k === k) active.value = null;
  undoable(`${name}, 뺐어요`, d => { d.items = d.items.filter(it => it.k !== k); });
}
export function moveItem(k, step) {
  edit(d => {
    // 같은 회차 안에서만 자리를 바꾼다
    const i = d.items.findIndex(it => it.k === k), mine = d.items.map((it, x) => x).filter(x => runOf(d.items[x]) === runOf(d.items[i] ?? {}));
    const j = mine[mine.indexOf(i) + step];
    if (i < 0 || j === undefined) return;
    [d.items[i], d.items[j]] = [d.items[j], d.items[i]];
  });
}
export function swapExercise(k, ex) {
  // 새 종목을 목록에 넣기 전에 검사한다. 시간과 횟수는 서로 바꿔 읽을 수 없다.
  const item = dayNow()?.items.find(it => it.k === k);
  if (!item) { say('이 종목이 기록에서 사라졌어요.'); return false; }
  const target = catalog.value[ex.id] ?? ex;
  const done = item.sets.filter(isDone);
  if (done.some(s => !matchesMode(s, target))) {
    say(target.mode === 'time' ? '마친 세트가 있어요. 횟수로 적는 종목을 골라 주세요.' : '마친 세트가 있어요. 시간으로 적는 종목을 골라 주세요.');
    return false;
  }
  const mine = own(ex);
  edit(d => {
    const it = find(d, k);
    it.ex = mine.id;
    if (!done.length) {
      const last = lastRecord(history.value, mine.id, d.date, itemGym(d, it));
      it.sets = newItem(mine, last?.sets).sets;
    }
  });
  return true;
}
export const setItemMemo = (k, memo) => edit(d => { const it = find(d, k); if (memo.trim()) it.memo = memo; else delete it.memo; });
export const setRunMemo = (n, memo) => edit(d => setRun(d, n, { memo }));
export function setGym(gym, n = fillRun()) {
  edit(d => setRun(d, n, { gym }));
  if (gym) learn(gym, (dayNow()?.items ?? []).filter(it => runOf(it) === n && it.sets.some(isDone)).map(it => it.ex));
}

// 운동 마치기. 오늘 것이면 마친 시각을 남긴다. 그러면 기록 화면이 쌓은 떡으로 바뀐다.
export function finishRun(n) {
  const live = date.value === today.value;
  if (live) edit(d => setRun(d, n, { end: Date.now() }));
  batch(() => { run.value = null; active.value = null; pad.value = null; });
  stopRest(); buzz();
}

// 말랑짐에서 열면 기록 탭에서 보던 날짜와 고치던 회차를 따르지 않는다.
export function cardioTarget(fromGym = false) {
  const key = fromGym ? today.value : date.value, day = days.value[key];
  const n = (fromGym ? openRun(day, key, key, minute.value) : runNow()) ?? nextRun(day);
  return { key, n, alone: !day?.items.some(inRun(n)) };
}

// 입력창에 안내한 날짜와 회차에 저장한다. 유산소만 한 회차는 바로 마친다.
export function addCardio(ex, { sec, km = null, eff = null, memo = '' }, { key, n, alone } = cardioTarget()) {
  const mine = own(ex), live = key === today.value;
  edit(d => {
    put(d, { k: newKey(), ex: mine.id, sets: [{ sec, km, ok: 1, ...(eff ? { eff } : {}), ...(live ? { at: Date.now() } : {}) }], ...(memo.trim() ? { memo: memo.trim() } : {}) }, n);
    if (alone && live) setRun(d, n, { end: Date.now() });
  }, key);
  batch(() => { if (alone) run.value = null; active.value = null; pad.value = null; });
  buzz();
  return { n, alone };
}

export function addSet(k) {
  let i = 0;
  edit(d => {
    const it = find(d, k), ex = catalog.value[it.ex];
    it.sets.push(planSet(it.sets.findLast(s => matchesMode(s, ex)), ex));
    i = it.sets.length - 1;
  });
  active.value = { k, i };
}
export function removeSet(k, i) {
  undoable(`${i + 1}세트를 지웠어요`, d => { find(d, k)?.sets.splice(i, 1); });
  active.value = null;
}

export const patchSet = (k, i, patch) => edit(d => { Object.assign(find(d, k).sets[i], patch); });
export const setWeight = (k, i, w) => edit(d => changeWeight(find(d, k).sets, i, w));
export function setUnit(k, i, unit) {
  edit(d => {
    const { sets } = find(d, k);
    const targets = isDone(sets[i]) ? [sets[i]] : sets.slice(i).filter(s => !isDone(s));
    for (const s of targets) { if (unit === 'lb') s.u = 'lb'; else delete s.u; }
  });
  const ex = catalog.value[find(dayNow(), k).ex];
  if (ex && ex.unit !== unit) saveExercises([{ ...ex, unit }]);
}
export function setKind(k, i, t) {
  edit(d => { const s = find(d, k).sets[i]; if (t === 'work') delete s.t; else s.t = t; });
}

let lastFinish = 0;
// 세트 마치기. 못 채운 칸이 있으면 그 칸 이름을 돌려주고 아무것도 하지 않는다.
export function complete(k, i, rir) {
  const it = find(dayNow(), k), ex = catalog.value[it.ex];
  if (!matchesMode(it.sets[i], ex)) { say('기록에 맞는 종목으로 바꿔 주세요.'); return 'mode'; }
  const lack = missing(it.sets[i], ex);
  if (lack) return lack;
  const again = isDone(it.sets[i]), live = date.value === today.value, now = Date.now();
  let next = -1;
  edit(d => { next = finishSet(find(d, k).sets, i, { rir, at: !again && live ? now : undefined }); });
  pad.value = null;
  buzz();
  if (again) { active.value = next >= 0 ? { k, i: next } : null; return null; }
  active.value = next >= 0 ? { k, i: next } : null;
  learnGym([it.ex]);
  // 잇달아 여러 세트를 적는 건 끝나고 몰아 적는 것이므로 타이머를 켜지 않는다.
  if (live) {
    if (now - lastFinish > 20e3) startRest(ex.rest ?? settings.value.rest, ex);
    else stopRest();
    lastFinish = now;
  }
  return null;
}
export function reopen(k, i) {
  edit(d => { const s = find(d, k).sets[i]; s.ok = 0; delete s.at; });
}

export function saveAsRoutine(name, n) {
  const d = dayNow();
  const id = `r_${newKey()}`;
  saveRoutine({ id, name: name.trim(), items: d.items.filter(inRun(n)).map(it => ({ ex: it.ex, sets: it.sets.map(({ w, r, t, u, sec, km }) => JSON.parse(JSON.stringify({ w, r, t, u, sec, km }))) })) });
  return id;
}
export { routines, batch };
