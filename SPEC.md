# 준수 로그: 지금 구조와 정한 것

다음에 고칠 때 이 문서와 코드만 보고 바로 시작할 수 있게 쓴다. 개인 기록이나 다니는 헬스장 이름은 여기 적지 않는다. (공개 저장소)

## 하는 일
- 헬스장에서 운동을 바로 적는 앱. 분석, 코치, 식단은 따로 있는 **트레이닝 로그**가 맡고, 이 앱은 하루치 기록을 글로 복사해서 넘긴다.
- 넣지 않기로 한 것: 식단 기록, 시계 연동. 자동 전송(복사 대신 API)은 아직 정하지 않았다.

## 화면
| 탭 | 파일 | 내용 |
|---|---|---|
| 기록 | `src/ui/log.js`, `pad.js`, `timer.js` | 세트 입력, 지난 기록, 쉬는 시간, 떡상(최고 기록) |
| 체육관 (이름은 설정 `gymName`, 처음 이름은 말랑짐) | `src/ui/gym-tab.js`, `src/scene/` | 운동한 날 수로 자라는 3D 헬스장, 이번 주 부위별 세트 |
| 달력 | `src/ui/calendar.js` | 그날 한 부위를 떡 층으로 보여 줌 |
| 더보기 | `src/ui/more.js` | 가져오기, 백업, 종목, 헬스장, 목표, 설정 |

아래에서 올라오는 창은 모두 `src/ui/sheets.js`가 띄운다. 뒤로 가기로 닫힌다.

## 데이터
- Firestore `users/{uid}/days/{YYYY-MM-DD}` 하루 한 장, `users/{uid}/meta/{catalog|routines|settings}`.
- 하루: `{ date, gym, memo, at, items: [{ k, ex, memo?, sets: [{ w, u?, r, rir, t?, ok, at? }] }] }`
  - `w`가 `null`이면 맨몸, 아예 없으면 아직 안 적은 것. `u: 'lb'`는 파운드일 때만. `t`는 warmup / drop / assist / partial (없으면 본세트).
- 종목: `{ id, name, m, s, brand, type, basis, unit, step, rest?, gyms, mode?, logName?, off?, mergedTo? }`
- 날짜는 새벽 4시에 넘어간다. 같은 날짜를 여러 기기에서 편집하면 `src/data/day-writer.js`가 편집 전 내용과 서버 문서를 대조한다. 바뀐 날은 자동으로 덮어쓰지 않는다. 더보기에서 두 버전을 비교한 뒤 각각 백업하거나 한쪽을 선택한다.
- 날짜별 저장과 삭제는 Firebase 로그인 토큰으로 Firestore REST의 `batchGet`과 `commit`을 호출한다. 기존 문서는 읽은 `updateTime`이 같을 때만, 새 문서는 아직 없을 때만 쓴다. 서버에 있는 것이 편집 전 내용과 달라도, 내가 보냈지만 응답을 못 받은 버전(`sent`에 표식만 남겨 둔다)이면 다른 기기의 수정이 아니므로 이어서 쓴다. 저장 대상 날짜마다 추가 문서 읽기가 발생한다. 종목, 루틴, 설정과 실시간 수신에는 기존 SDK를 쓴다.
- `src/data/store.js`가 입력 시 기기 저장을 시작한다. IndexedDB에 전체 상태를 저장하고 서버가 확인할 때까지 미전송분을 계정별 localStorage에도 임시로 둔다. 저장 실패 시 대기열을 유지한다. 실시간 알림은 저장 응답보다 늦게 올 수 있으므로, 이미 내 새 기록으로 바뀐 옛 버전이 오면 무시한다. 연결 복구나 재시작 시 다시 전송하며 기기 저장 실패는 화면에 알린다. 로그아웃 시 미전송분이 남아 있으면 해당 계정의 캐시를 보존한다.

## 규칙
- **떡상**: 그 종목의 지난날 기록이 있어야 한다. 전보다 무겁거나, 같은 무게 이상에서 전보다 많이 하면 떡상. 준비, 부분, 보조 세트는 빼고, 하루에 종목당 한 번만 센다.
- **주간 세트**: 완료한 세트만. 준비세트는 뺀다. 한 주의 시작은 기본 일요일(트레이닝 로그와 같음), 설정에서 바꿀 수 있다.
- **떡 체육관**: 재화도 점수도 없다. 운동한 날 수 하나로만 자란다(`src/lib/gym.js`).
- **내보내는 글**: `src/lib/export-text.js`. 트레이닝 로그의 가져오기가 읽는 형식이라 함부로 바꾸지 않는다.

## 고치는 법
1. `node tools/serve.mjs 8099` 켜고 `http://127.0.0.1:8099/?demo` 로 열어 본다.
2. Node.js 24에서 `npm test`. 브라우저 저장 검사는 로컬 서버의 `/tests/restart.html`을 연다.
3. 떡 그림을 바꿨으면 `python3 tools/art.py`, 화면 글에 새 글자가 생겼으면 `python3 tools/fonts.py <node_modules>`
4. 브랜치에서 작업하고, 합치는 순서는 [AGENTS.md](AGENTS.md)를 따른다. **main에 올리기 전에 꼭 `npm run release`** (버전 도장과 인터넷 없이 열 파일 목록).

`vendor/`는 npm 패키지(preact, htm, signals, firebase, three)를 esbuild로 한 파일씩 묶은 것이다. CDN을 쓰지 않아서 인터넷이 없어도 열린다.
