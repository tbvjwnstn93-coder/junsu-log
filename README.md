# 준수 로그

운동과 식단 기록 앱. GitHub Pages에서 열리고, 기록은 Firebase(junsu-log 프로젝트)에 저장됩니다.

- 주소: https://tbvjwnstn93-coder.github.io/junsu-log/
- 로그인: Google 계정. 기록은 `users/{내 uid}/` 아래에만 저장되고 본인만 읽고 씁니다.

## 처음 한 번 할 일

### 1. 보안 규칙 붙여넣기 (Firebase)
Firebase 콘솔 → Firestore Database → **규칙** 탭 → 내용을 모두 지우고 이 저장소의 `firestore.rules` 내용을 붙여넣기 → **게시**.

### 2. GitHub Pages 켜기
저장소 → Settings → Pages → Source: **Deploy from a branch**, Branch: **main** / **(root)** → Save.
1~2분 뒤 위 주소가 열립니다.

## 진행 단계 (자세한 사양은 SPEC.md)
1. [x] 구글 로그인, 저장/읽기 확인 화면
2. [ ] 운동 기록
3. [ ] 식단 기록
4. [ ] 토마토팜 기록 가져오기
5. [ ] 트레이닝 로그로 보내기
