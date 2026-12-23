import { hasWorkout, countsStrength, dayMuscles, isDone } from './workout.js';
import { openRun, sessions } from './sessions.js';
import { toKg } from './units.js';
import { recordCount } from './records.js';

// 떡 체육관: 운동한 날이 쌓일수록 회원이 늘어나는 작은 헬스장. 이름은 앱에서 바꾼다(설정 gymName).
// 점수나 재화 없이 '운동한 날 수' 하나로만 움직인다.

export const GYM_NAMES = [
  { name: '말랑짐', why: '말랑한 떡들이 모인 짐' },
  { name: '단단해짐', why: '말랑한 떡도 운동하면 단단해짐' },
  { name: '찰짐', why: '떡도 근육도 찰져야 제맛' },
  { name: '쑥쑥짐', why: '운동할수록 쑥쑥 커요' },
  { name: '말랑 체육관', why: '말랑한 떡들이 무거운 걸 드는 곳' },
];
export const NAME_MAX = 8;

// 쑥떡이의 성장 단계. muscle은 그림에서 어깨와 팔이 벌어지는 정도(0~1).
export const STAGES = [
  { at: 0, name: '반죽', muscle: 0 },
  { at: 1, name: '말랑 쑥떡', muscle: 0.12 },
  { at: 20, name: '쫄깃 쑥떡', muscle: 0.3 },
  { at: 60, name: '탄탄 쑥떡', muscle: 0.5 },
  { at: 120, name: '떡대', muscle: 0.7 },
  { at: 220, name: '떡심', muscle: 0.86, note: '사전에 있는 말이에요. 억세고 질긴 근육.' },
  { at: 365, name: '떡 벌어진 어깨', muscle: 1 },
];

// 회원. at번째 운동 날에 등록한다. says는 눌렀을 때 하는 말.
export const MEMBERS = [
  { id: 'injeolmi', at: 5, name: '인절미', says: ['바닥에 가루 흘린 거 저예요.', '콩고물도 단백질이에요.', '벤치는 닦고 갈게요. 진짜로요.'] },
  { id: 'kkultteok', at: 15, name: '꿀떡', says: ['겉은 말랑, 속은 꿀이에요.', '운동 끝나고 먹는 게 꿀이죠.', '반짝이는 건 기름 아니고 윤기예요.'] },
  { id: 'garae', at: 30, name: '가래떡', says: ['키는 타고난 거예요.', '스쿼트 깊이가 고민이에요.', '구부리면 부러질까 봐 스트레칭부터 해요.'] },
  { id: 'baekseolgi', at: 50, name: '백설기', says: ['저는 평생 벌크업 중이에요.', '백일 때부터 다녔어요.', '포슬포슬해 보여도 묵직해요.'] },
  { id: 'siru', at: 75, name: '시루떡', says: ['한국인은 팥심이에요.', '이사 왔다고 돌리러 왔다가 등록했어요.', '한 층씩 쌓다 보면 늘어요.'] },
  { id: 'songpyeon', at: 100, name: '송편', says: ['예쁘게 빚은 근육이에요.', '추석에만 운동하는 거 아니에요.', '속이 꽉 찬 하루네요.'] },
  { id: 'yaksik', at: 130, name: '약식', says: ['대추랑 잣까지 챙겨 먹어요.', '이름은 약이지만 간식이에요.', '윤기는 꾸준함에서 나와요.'] },
  { id: 'jeolpyeon', at: 160, name: '절편', says: ['등 무늬는 광배 갈라진 거예요.', '참기름 바르고 왔어요.', '꾹 누르는 운동이 좋아요.'] },
  { id: 'mujigae', at: 185, name: '무지개떡', says: ['층마다 다른 부위예요.', '하루 한 색씩 채우는 중이에요.', '오늘은 무슨 색 하는 날이에요?'] },
  { id: 'hobak', at: 210, name: '호박떡', says: ['붓기 빼러 왔냐고 자주 들어요.', '겨울엔 제가 제일 따뜻해요.', '노란색은 원래 색이에요. 황달 아니에요.'] },
  { id: 'gyeongdan', at: 240, name: '경단 삼총사', says: ['셋이서 한 세트예요.', '드롭세트는 우리한테 맡겨요.', '굴러서 유산소 끝냈어요.'] },
  { id: 'chapssal', at: 270, name: '찹쌀떡', says: ['그립은 자신 있어요. 착 붙어요.', '시험 보러 가는 거 아니고 운동하러 왔어요.', '바에서 손이 안 떨어져요.'] },
  { id: 'jeungpyeon', at: 300, name: '증편', says: ['발효가 중요해요. 쉬는 날도 운동이에요.', '숨구멍이 많아서 유산소가 편해요.', '술 냄새 아니에요. 원래 그래요.'] },
  { id: 'dutteop', at: 365, name: '두텁떡', says: ['궁에서 왔소.', '1년을 채우다니 대단하오.', '임금님도 스쿼트는 하셨소.'] },
];

// 헬스장에 하나씩 들어오는 물건
export const GOODS = [
  { id: 'plant', at: 1, name: '화분' },
  { id: 'rug', at: 10, name: '방석' },
  { id: 'water', at: 25, name: '정수기' },
  { id: 'poster', at: 40, name: '근육 포스터' },
  { id: 'radio', at: 60, name: '라디오' },
  { id: 'trophy', at: 90, name: '떡상 트로피' },
  { id: 'sauna', at: 110, name: '찜기 사우나' },
  { id: 'neon', at: 150, name: '네온 간판' },
  { id: 'aquarium', at: 200, name: '수정과 어항' },
  { id: 'chandelier', at: 250, name: '감 샹들리에' },
  { id: 'statue', at: 330, name: '쑥떡이 동상' },
];

export const RICE_SACK_KG = 80; // 쌀 한 가마니

export function gymProgress(days, records) {
  let workouts = 0, sets = 0, volume = 0, risen = 0;
  for (const [date, day] of Object.entries(days)) {
    if (!hasWorkout(day)) continue;
    workouts++;
    risen += recordCount(records[date]);
    for (const it of day.items) for (const s of it.sets) if (countsStrength(s)) {
      sets++;
      if (s.w && s.r) volume += toKg(s.w, s.u) * s.r;
    }
  }
  const stage = STAGES.findLast(s => workouts >= s.at);
  const next = [
    ...STAGES.filter(s => s.at > workouts).map(s => ({ ...s, kind: 'stage' })),
    ...MEMBERS.filter(m => m.at > workouts).map(m => ({ ...m, kind: 'member' })),
    ...GOODS.filter(g => g.at > workouts).map(g => ({ ...g, kind: 'goods' })),
  ].sort((a, b) => a.at - b.at);
  return {
    workouts, sets, volume: Math.round(volume), risen, stage,
    members: MEMBERS.filter(m => workouts >= m.at),
    goods: GOODS.filter(g => workouts >= g.at),
    next: next[0] ?? null, upcoming: next,
  };
}

// 이번 운동으로 새로 생긴 것. 운동을 마치고 보여 준다.
export function unlockedAt(workouts) {
  return [
    ...STAGES.filter(s => s.at === workouts).map(s => ({ ...s, kind: 'stage' })),
    ...MEMBERS.filter(m => m.at === workouts).map(m => ({ ...m, kind: 'member' })),
    ...GOODS.filter(g => g.at === workouts).map(g => ({ ...g, kind: 'goods' })),
  ];
}

export const riceSacks = volume => Math.floor(volume / RICE_SACK_KG);

// 말랑짐이 지금 어떤 장면인지. 운동 전(before)이면 저마다 운동하고, 하는 중(mid)이면 쑥떡이가 지금 부위의 기구를 쓰고 모두 응원하고,
// 마친 뒤(after)면 쑥떡이가 그날 가장 많이 한 부위의 기구를 쓰고 그 자리 회원이 보조한다.
export function sceneOf(day, catalog, today, now) {
  const n = openRun(day, today, today, now), cur = sessions(day).find(s => s.n === n), partOf = it => catalog[it.ex]?.m ?? null;
  if (cur?.items.length) {
    // 마지막으로 마친 세트의 종목. 아직 한 세트도 안 했으면 첫 종목.
    let last = cur.items[0], at = -1;
    for (const it of cur.items) for (const s of it.sets) if (isDone(s) && (s.at ?? 0) >= at) { last = it; at = s.at ?? 0; }
    return { mode: 'mid', part: partOf(last) };
  }
  const top = dayMuscles(day, catalog)[0];
  return top ? { mode: 'after', part: top.m } : { mode: 'before', part: null };
}

// 응원하는 회원과 보조하는 회원을 눌렀을 때 하는 말
export const CHEERS = ['하나 더!', '자세 좋아요!', '호흡, 호흡!', '떡심은 지금 붙는 거예요.', '무게 올려도 되겠는데요?', '이번 세트까지 멋지게!', '우리 다 보고 있어요.'];
export const SPOTS = {
  가슴: '봉은 제가 받치고 있어요.', 등: '등 뒤는 제가 봐 줄게요.', 어깨: '팔꿈치 높이, 거기 딱 좋아요.', 하체: '뒤에 있으니까 더 앉아도 돼요.', 둔근: '패드 같이 밀어 줄게요.',
  이두: '반동 쓰면 다 보여요.', 삼두: '팔꿈치는 제가 잡고 있을게요.', 복근: '발은 제가 잡았어요.', 유산소: '거의 다 왔어요!',
};
