# ARAM Augment Helper Desktop MVP

OP.GG `무작위 총력전: 아수라장` 증강체 티어 페이지를 참고해서 챔피언별 추천 증강을 빠르게 확인하는 데스크탑 앱 MVP입니다.

## 구현된 기능

- Electron 데스크탑 앱 구조 추가
- 항상 위 창(`alwaysOnTop`) 적용
- 챔피언명 직접 입력
- 티어 필터: 전체 / 실버 / 골드 / 프리즘
- OP.GG 아수라장 페이지 요청
- 입력한 챔피언이 추천 챔피언 목록에 포함된 증강 필터링
- OP.GG 원본 페이지 바로가기
- 개발 실행 / exe 빌드 스크립트 추가

## 실행 방법

```bash
npm install
npm run dev
```

실행하면 다음 3개가 같이 켜집니다.

```text
1. Express API 서버: http://localhost:5174
2. Vite React 화면: http://localhost:5173
3. Electron 데스크탑 창
```

## exe 만들기

Windows 기준:

```bash
npm run desktop
```

빌드 결과는 `release` 폴더에 생성됩니다.

## 현재 한계

- Riot API 자동 챔피언 감지는 아직 미구현입니다.
- OP.GG HTML 구조가 바뀌면 파싱이 깨질 수 있습니다.
- 실제 배포 전에는 OP.GG 이용약관과 Riot API 정책 확인이 필요합니다.

## 다음 단계

1. Riot API 연결
2. 닉네임 저장
3. 현재 게임 중 챔피언 자동 감지
4. OP.GG 내부 JSON API 분석 후 HTML 파서 교체
5. 창 크기/투명도/접기 기능 추가
