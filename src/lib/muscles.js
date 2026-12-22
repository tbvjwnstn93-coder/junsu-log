// 부위 분류. log는 트레이닝 로그가 읽는 부위 이름이다.
// 트레이닝 로그 목록에 없는 이름을 괄호로 보내면 종목 이름이 갈라지므로 둔근은 하체, 복근은 복부로 보낸다.
export const MUSCLES = [
  { id: '가슴', subs: ['윗가슴', '중간 가슴', '아랫가슴'], log: '가슴', tone: 'pink', taste: '백년초' },
  { id: '등', subs: ['광배', '중부등', '승모', '기립근'], log: '등', tone: 'green', taste: '쑥' },
  { id: '어깨', subs: ['전면 어깨', '측면 어깨', '후면 어깨'], log: '어깨', tone: 'yellow', taste: '단호박' },
  { id: '하체', subs: ['대퇴사두', '햄스트링', '내전근', '종아리'], log: '하체', tone: 'purple', taste: '자색고구마' },
  { id: '둔근', subs: ['둔근', '중둔근'], log: '하체', tone: 'lilac', taste: '포도' },
  { id: '이두', subs: ['이두', '전완'], log: '이두', tone: 'orange', taste: '감' },
  { id: '삼두', subs: ['삼두'], log: '삼두', tone: 'red', taste: '대추' },
  { id: '복근', subs: ['복근', '옆구리'], log: '복부', tone: 'blue', taste: '치자' },
  { id: '유산소', subs: ['유산소', '수업'], log: '전신', tone: 'mint', taste: '박하' },
];

const BY_ID = new Map(MUSCLES.map(m => [m.id, m]));
export const muscle = id => BY_ID.get(id) ?? MUSCLES[8];
export const toneOf = id => muscle(id).tone;
export const logLabel = id => muscle(id).log;
export const muscleOfSub = sub => MUSCLES.find(m => m.subs.includes(sub))?.id ?? null;

// 기구 종류
export const TYPES = [
  { id: 'plate', label: '원판 머신' },
  { id: 'pin', label: '핀 머신' },
  { id: 'cable', label: '케이블' },
  { id: 'barbell', label: '바벨' },
  { id: 'dumbbell', label: '덤벨' },
  { id: 'smith', label: '스미스' },
  { id: 'body', label: '맨몸' },
  { id: 'cardio', label: '유산소' },
];
export const typeLabel = id => TYPES.find(t => t.id === id)?.label ?? '';

// 적은 숫자가 무엇을 뜻하는지. 트레이닝 로그의 '중량 기준'과 같은 구분이다.
export const BASES = [
  { id: 'stack', label: '기구 표시값', short: '표시값' },
  { id: 'plates', label: '원판 합계', short: '원판 합계' },
  { id: 'side', label: '한쪽 원판', short: '한쪽' },
  { id: 'bar', label: '바 포함 전체', short: '바 포함' },
  { id: 'db', label: '덤벨 한 개', short: '한 개' },
  { id: 'assist', label: '보조 무게', short: '보조 무게' },
  { id: 'body', label: '맨몸 / 체중', short: '체중' },
];
export const basisLabel = id => BASES.find(b => b.id === id)?.label ?? '';
export const basisShort = id => BASES.find(b => b.id === id)?.short ?? '';
