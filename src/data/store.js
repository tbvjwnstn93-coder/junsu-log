import { signal, computed, batch } from '../../vendor/preact.js';
import { buildHistory } from '../lib/history.js';
import { allRecords } from '../lib/records.js';
import { GYM_NAMES, gymProgress } from '../lib/gym.js';
import { emptyDay, isVoid } from '../lib/workout.js';

// 화면이 보는 상태는 모두 여기 있다. 고치면 화면이 먼저 바뀌고, 저장은 뒤에서 따라간다.
export const DEFAULT_SETTINGS = {
  gyms: [], lastGym: null, rest: 120, weekStart: 0, sound: true, awake: true, logUrl: '', gymName: GYM_NAMES[0].name,
  goals: [
    { id: 'chest-up', label: '윗가슴', subs: ['윗가슴'], min: 10, max: 20 },
    { id: 'lats', label: '광배', subs: ['광배'], min: 10, max: 20 },
    { id: 'delts', label: '측면, 후면 어깨', subs: ['측면 어깨', '후면 어깨'], min: 10, max: 20 },
    { id: 'arms', label: '팔', subs: ['이두', '전완', '삼두'], min: 10, max: 20 },
    { id: 'quads', label: '대퇴사두', subs: ['대퇴사두'], min: 10, max: 20 },
    { id: 'hams', label: '햄스트링', subs: ['햄스트링'], min: 6, max: 16 },
  ],
};

export const days = signal({});
export const catalog = signal({});
export const routines = signal({});
export const saved = signal({});                      // 사용자가 바꾼 설정만
export const settings = computed(() => ({ ...DEFAULT_SETTINGS, ...saved.value }));
export const status = signal({ ready: false, online: true, queued: false, pending: 0, error: null });

export const history = computed(() => buildHistory(days.value));
export const records = computed(() => allRecords(days.value, catalog.value));
export const progress = computed(() => gymProgress(days.value, records.value));

const SAVE_DELAY = 500;

// backend: { saveDay(date, day|null), saveMeta(name, patch), saveMany({ days, catalog, routines, settings }) } 모두 Promise를 돌려준다.
let backend = null;
let cache = null;                 // 기기 안 저장: { save(state) }
const dirty = new Map();          // 아직 서버로 보내지 못한 날짜 → 타이머
let cacheTimer = null;

export const dirtyDates = () => [...dirty.keys()];

function snapshot() {
  return { days: days.value, catalog: catalog.value, routines: routines.value, settings: saved.value, dirty: dirtyDates(), waiting: structuredClone(waiting) };
}
function remember() {
  if (!cache) return;
  clearTimeout(cacheTimer);
  cacheTimer = setTimeout(() => cache?.save(snapshot()), 300);
}

function track(promise) {
  status.value = { ...status.value, pending: status.value.pending + 1 };
  const settle = error => { status.value = { ...status.value, pending: Math.max(0, status.value.pending - 1), ...(error ? { error } : {}) }; };
  return promise.then(() => settle(null), e => { settle(e?.code || String(e?.message ?? e)); });
}

function pushDay(date) {
  clearTimeout(dirty.get(date));
  if (!backend) return;           // 연결 전에는 표시만 남겨 두고, 붙을 때 보낸다
  dirty.delete(date);
  track(backend.saveDay(date, days.value[date] ?? null));
  remember();
}

// 하루 기록 고치기. fn은 복사본을 받아 마음대로 바꾼다.
export function updateDay(date, fn, { now = Date.now(), delay = SAVE_DELAY } = {}) {
  const draft = structuredClone(days.value[date] ?? emptyDay(date));
  fn(draft);
  const next = { ...days.value };
  if (isVoid(draft)) delete next[date];
  else next[date] = { ...draft, at: Math.max(now, (days.value[date]?.at ?? 0) + 1) };
  days.value = next;
  clearTimeout(dirty.get(date));
  dirty.set(date, setTimeout(() => pushDay(date), delay));
  remember();
}

// 화면을 떠날 때 미뤄 둔 저장을 바로 보낸다.
export function flush() {
  if (backend) for (const date of dirtyDates()) pushDay(date);
  if (cache) { clearTimeout(cacheTimer); return cache.save(snapshot()); }
}

const patchMap = (sig, patch) => {
  const next = { ...sig.value };
  for (const [k, v] of Object.entries(patch)) { if (v == null) delete next[k]; else next[k] = v; }
  sig.value = next;
};
function saveMeta(name, patch) {
  remember();
  if (backend) track(backend.saveMeta(name, patch));
  else (waiting[name] ??= {}, Object.assign(waiting[name], patch));
}
const waiting = {};

export function saveExercises(list) {
  const patch = Object.fromEntries(list.map(ex => [ex.id, ex]));
  patchMap(catalog, patch);
  saveMeta('catalog', patch);
}
export function saveRoutine(r) { patchMap(routines, { [r.id]: r }); saveMeta('routines', { [r.id]: r }); }
export function deleteRoutine(id) { patchMap(routines, { [id]: null }); saveMeta('routines', { [id]: null }); }
export function saveSettings(patch) { saved.value = { ...saved.value, ...patch }; saveMeta('settings', patch); }

// 가져오기: 한꺼번에 많이 쓴다.
export function applyMany({ days: d = {}, catalog: c = {}, routines: r = {}, settings: s = {} }, now = Date.now()) {
  const stamped = Object.fromEntries(Object.entries(d).map(([date, day]) => [date, { ...day, at: day.at ?? now }]));
  batch(() => {
    days.value = { ...days.value, ...stamped };
    catalog.value = { ...catalog.value, ...c };
    routines.value = { ...routines.value, ...r };
    saved.value = { ...saved.value, ...s };
  });
  remember();
  if (backend) return track(backend.saveMany({ days: stamped, catalog: c, routines: r, settings: s }));
  for (const date of Object.keys(stamped)) dirty.set(date, 0);
  for (const [name, patch] of [['catalog', c], ['routines', r], ['settings', s]]) if (Object.keys(patch).length) Object.assign(waiting[name] ??= {}, patch);
}

// ── 서버(또는 기기)에서 온 값 받기 ─────────────────────────────

// changes: [{ date, day|null }], full이면 전체 목록이라 여기 없는 날은 다른 기기에서 지운 것이다.
export function receiveDays(changes, { full = false } = {}) {
  const next = { ...days.value };
  const resend = [];
  const seen = new Set();
  for (const { date, day } of changes) {
    seen.add(date);
    const mine = next[date];
    if (dirty.has(date)) { resend.push(date); continue; }                    // 지금 고치는 중인 날은 내 것이 우선
    if (!day) { delete next[date]; continue; }
    if (mine && (mine.at ?? 0) > (day.at ?? 0)) { resend.push(date); continue; } // 내 것이 더 새것이면 다시 올린다
    if (mine && mine.at && mine.at === day.at) continue;                         // 방금 내가 올린 것이 돌아온 것
    next[date] = day;
  }
  if (full) for (const date of Object.keys(next)) if (!seen.has(date) && !dirty.has(date)) delete next[date];
  days.value = next;
  remember();
  return resend;
}

export function receiveMeta(name, data) {
  const value = data ?? {};
  if (name === 'catalog') catalog.value = { ...value, ...(waiting.catalog ?? {}) };
  if (name === 'routines') routines.value = { ...value, ...(waiting.routines ?? {}) };
  if (name === 'settings') saved.value = { ...value, ...(waiting.settings ?? {}) };
  remember();
}

// ── 연결 ─────────────────────────────────────────────

export function attachBackend(b) {
  backend = b;
  if (!b) return;
  for (const [name, patch] of Object.entries(waiting)) {
    delete waiting[name];
    if (Object.keys(patch).length) track(b.saveMeta(name, patch));
  }
  for (const date of dirtyDates()) pushDay(date);
}
export function attachCache(c) { cache = c; }

// 앱을 열자마자 기기에 남아 있던 지난 상태를 그린다. 못 올린 날은 다시 올릴 목록에 넣는다.
export function restore(state) {
  if (!state) return;
  batch(() => {
    days.value = state.days ?? {};
    catalog.value = state.catalog ?? {};
    routines.value = state.routines ?? {};
    saved.value = state.settings ?? {};
  });
  for (const date of state.dirty ?? []) if (!dirty.has(date)) dirty.set(date, 0);
  for (const [name, patch] of Object.entries(state.waiting ?? {})) waiting[name] = { ...patch, ...(waiting[name] ?? {}) };
}

export function resetStore() {
  backend = null; cache = null;
  clearTimeout(cacheTimer);
  for (const t of dirty.values()) clearTimeout(t);
  dirty.clear();
  for (const k of Object.keys(waiting)) delete waiting[k];
  batch(() => { days.value = {}; catalog.value = {}; routines.value = {}; saved.value = {}; status.value = { ready: false, online: true, queued: false, pending: 0, error: null }; });
}
