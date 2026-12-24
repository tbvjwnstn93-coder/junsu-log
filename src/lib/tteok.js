import { isDateKey } from './dates.js';

// 떡 궁합 (떡짐 전용). 운동을 마치면 그날 한 부위의 맛으로 떡이 하나 나온다. 보스에게 갈 때 세 개를 골라 순서대로 던진다.
// 무게와 세트 수는 떡의 힘과 상관없다. 이어서 던진 두 맛이 맞으면 궁합이 터지고, 한 번 찾은 궁합은 레시피 도감에 남는다.
export const PACK = 3;
export const BOSS_UP = 1.35;   // 떡을 들고 가는 만큼 보스가 단단하다
export const TASTES = [
  { part: '가슴', name: '백년초떡', text: '바로 18만큼 때려요', hit: 18 },
  { part: '등', name: '쑥떡', text: '체력을 12 채워요', heal: 12 },
  { part: '어깨', name: '단호박떡', text: '이번 바퀴에 모두 힘이 4 늘어요', up: 4 },
  { part: '하체', name: '자색고구마떡', text: '보스가 한 바퀴 쉬어요', stun: 1 },
  { part: '둔근', name: '포도떡', text: '세 바퀴 동안 7씩 아프게 해요', burn: 3 },
  { part: '이두', name: '감떡', text: '맨 앞 라니가 한 번 더 때려요', front: 1 },
  { part: '삼두', name: '대추떡', text: '다음 공격이 2.5배예요', first: 2.5 },
  { part: '복근', name: '치자떡', text: '두 바퀴 동안 절반만 맞아요', soft: 2 },
  { part: '유산소', name: '박하떡', text: '이번 바퀴에 모든 라니가 깨어나요', wake: 1 },
];
export const tasteOf = part => TASTES.find(t => t.part === part);
export const MATCHES = [
  { id: 'storm', of: ['등', '어깨'], name: '노란 콩고물 폭풍', text: '30만큼 때려요', hit: 30 },
  { id: 'push', of: ['가슴', '삼두'], name: '밀어붙이는 찰떡', text: '34만큼 때려요', hit: 34 },
  { id: 'pull', of: ['등', '이두'], name: '쭉 늘어난 인절미', text: '20만큼 때리고 체력을 10 채워요', hit: 20, heal: 10 },
  { id: 'thud', of: ['하체', '둔근'], name: '엉덩방아 떡방아', text: '38만큼 때려요', hit: 38 },
  { id: 'dash', of: ['하체', '유산소'], name: '굴러가는 경단', text: '모두 한 번씩 더 때려요', wave: 1 },
  { id: 'arm', of: ['이두', '삼두'], name: '팔씨름 가래떡', text: '32만큼 때려요', hit: 32 },
  { id: 'bloom', of: ['가슴', '어깨'], name: '꽃송편 활짝', text: '끝까지 모두 힘이 2 늘어요', keep: 2 },
  { id: 'wall', of: ['가슴', '등'], name: '앞뒤로 시루떡', text: '세 바퀴 동안 절반만 맞고 14만큼 때려요', soft: 3, hit: 14 },
  { id: 'core', of: ['복근', '둔근'], name: '흔들림 없는 백설기', text: '보스가 한 바퀴 쉬고 14만큼 때려요', stun: 1, hit: 14 },
  { id: 'cool', of: ['복근', '유산소'], name: '박하 바람 한 모금', text: '체력을 22 채워요', heal: 22 },
  { id: 'tower', of: ['하체', '등'], name: '층층이 떡탑', text: '36만큼 때려요', hit: 36 },
  { id: 'shine', of: ['어깨', '복근'], name: '꿀 바른 무지개떡', text: '이번 바퀴에 힘이 3 늘고 모두 깨어나요', up: 3, wake: 1 },
];
export const matchOf = (a, b) => MATCHES.find(m => m.of.includes(a) && m.of.includes(b) && a !== b) ?? null;
// 고른 떡을 던지는 순서대로 바퀴에 놓는다. 같은 맛을 이어 던지는 것도 괜찮지만 궁합은 아니다.
export function pack(parts) {
  const out = [];
  parts.slice(0, PACK).forEach((part, round) => {
    const { name, text, part: _, ...work } = tasteOf(part); out.push({ round, tag: part, ...work });
    const m = round > 0 && matchOf(parts[round - 1], part);
    if (m) { const { id, of, name: n, text: t, ...bonus } = m; out.push({ round, tag: part, match: id, ...bonus }); }
  });
  return out;
}

// ── 실제 기록과 잇기 ─────────────────────────────
// 남기는 것은 둘뿐이다. tteok_d_날짜: 직접 고른 맛(부위). 없으면 그날 가장 많이 한 부위. tteok_m_궁합: 처음 찾은 날짜.
export const FIND = 1;   // 새 궁합을 찾으면 받는 도토리
// parts: 그날 운동한 부위를 세트가 많은 순서로. 기록을 고쳐서 고른 부위가 없어졌으면 처음 맛으로 돌아간다.
export const cakeOn = (settings, date, parts) => { const mine = settings[`tteok_d_${date}`]; return parts.length ? { date, parts, part: parts.includes(mine) ? mine : parts[0] } : null; };
export const tastePatch = (date, part) => ({ [`tteok_d_${date}`]: part });
export const foundOf = settings => MATCHES.filter(m => isDateKey(settings[`tteok_m_${m.id}`])).map(m => m.id);
export const findDates = settings => foundOf(settings).map(id => settings[`tteok_m_${id}`]);
// 싸움에서 실제로 터진 궁합만 센다. 던지기 전에 싸움이 끝난 것은 세지 않는다.
export const newFinds = (settings, log) => { const had = foundOf(settings); return [...new Set(log.filter(e => e.match).map(e => e.match))].filter(id => !had.includes(id)); };
export const findPatch = (ids, today) => Object.fromEntries(ids.map(id => [`tteok_m_${id}`, today]));
export const validTteok = (key, v) => (key.startsWith('tteok_d_') ? isDateKey(key.slice(8)) && !!tasteOf(v) : MATCHES.some(m => key === `tteok_m_${m.id}`) && isDateKey(v));
