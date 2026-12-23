import { doneDays, goalOf, pairWeek } from './pair.js';
import { addDays } from './dates.js';
import { countsStrength, dayMuscles, isDone } from './workout.js';

// 친구와 잇기. 두 앱(준수 로그, 운동하라니)에 같은 파일이 있다. 한쪽을 고치면 다른 쪽도 같이 고친다.
// 게시판에는 날짜, 부위, 유산소를 했는지만 올린다. 무게, 횟수, 메모, 헬스장은 여기서 아예 꺼내지 않는다.

const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // 헷갈리는 I, L, O, 0, 1은 뺀다
export const CODE = 8, NICK_MAX = 8, OPEN_HOURS = 24, WINDOW = 14, KEEP = 60;
export function newCode(bytes = crypto.getRandomValues(new Uint32Array(CODE))) { return Array.from(bytes, b => ABC[b % ABC.length]).join(''); }
// 붙여넣은 글에서 번호만 꺼낸다. 'ABCD-EFGH'도, 소문자도, 앞뒤에 다른 글이 있어도 된다.
export function readCode(text) {
  const up = String(text ?? '').toUpperCase(), ok = c => c.length === CODE && [...c].every(x => ABC.includes(x));
  for (const [, a, b] of up.matchAll(/(?:^|[^A-Z0-9-])([A-Z0-9]{4})\s*-\s*([A-Z0-9]{4})(?![A-Z0-9-])/g)) {
    if (ok(a + b)) return a + b;
  }
  const bare = up.replace(/[^A-Z0-9]/g, '');
  return ok(bare) ? bare : null;
}
export const showCode = c => `${c.slice(0, 4)}-${c.slice(4)}`;

export const newsId = n => `${n.date}_${n.kind}_${n.uid}`;
export function doneNews(uid, date, items, catalog) {
  const all = dayMuscles({ items }, catalog).map(p => p.m);
  // 주간 유산소와 같이 준비로 표시한 시간도 포함한다. 근력 준비세트는 부위에 넣지 않는다.
  const run = all.includes('유산소') || items.some(it => it.sets.some(s => isDone(s) && (s.sec > 0 || s.km > 0)));
  if (!all.length && !run) return null;
  return { uid, kind: 'done', date, parts: all.filter(m => m !== '유산소').slice(0, 3), run };
}
// 최근 두 주만 새로 올린다. 그 전에는 보관 중인 내 소식만 수정하거나 지운다.
// overItems(하루, 날짜, 이미 올렸는지)는 끝난 운동의 종목만 돌려준다. 이미 올린 날은 하는 중이어도 지우지 않고 부위만 더한다.
export function wantedNews({ days, catalog, uid, since, today, overItems, have = {} }) {
  const recent = addDays(today, 1 - WINDOW), out = {};
  for (let d = addDays(today, -KEEP); d <= today; d = addDays(d, 1)) {
    if (d < since || !days[d]) continue;
    const id = `${d}_done_${uid}`, posted = !!have[id];
    if (d < recent && !posted) continue;
    const items = overItems(days[d], d, posted);
    // 다른 기기가 새 종목과 운동을 따로 저장하면 운동이 먼저 도착할 수 있다.
    if (items.some(it => !catalog[it.ex] && it.sets.some(countsStrength))) {
      if (posted) out[id] = have[id];
      continue;
    }
    const n = doneNews(uid, d, items, catalog);
    if (n) out[newsId(n)] = n;
  }
  return out;
}
const partsOf = n => Array.isArray(n.parts) ? n.parts : [];
const same = (a, b) => a.run === b.run && partsOf(a).join() === partsOf(b).join();
// 게시판에 있는 내 소식과 견주어 올릴 것과 지울 것. 인터넷이 끊겼다 이어져도 이 비교 한 번이면 맞춰진다.
export function newsDiff({ have, want, uid, since, today }) {
  const old = addDays(today, -KEEP), put = [], del = [];
  for (const [id, n] of Object.entries(want)) if (!have[id] || !same(have[id], n)) put.push(n);
  for (const [id, n] of Object.entries(have)) if (n.uid === uid && (n.date < old || (n.kind === 'done' && n.date >= since && n.date <= today && !want[id]))) del.push(id);
  return { put, del };
}
// 화면에 보여 줄 것
export function readBoard(board, uid, today) {
  if (!board) return null;
  const other = board.members.find(m => m !== uid), at = (kind, who, date = today) => board.news[`${date}_${kind}_${who}`] ?? null;
  return { other, name: board.names[other] ?? '친구', mine: board.names[uid] ?? '나', theirs: at('done', other), me: at('done', uid), cheered: !!at('cheer', other), sent: !!at('cheer', uid), before: at('done', other, addDays(today, -1)), brag: at('pull', other)?.rani ?? null, week: pairWeek(doneDays(board, uid, today), goalOf(board), today) };
}
// 받침에 따라 달라지는 조사. 한글로 끝나지 않는 별명은 받침이 없는 것으로 본다.
export const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c < 11172 && c % 28 ? a : b); };
export const partWords = n => [...partsOf(n), ...(n.run ? ['유산소'] : [])].join(', ');
