# 주영의 앱 저장소 · Juyoung Apps

직접 만든 방송·업무·일상 무료 프로그램 8종을 한 곳에서 소개하고 내려받는 정적 포털 사이트입니다.
GitHub Pages(`ju78young.github.io`)에 그대로 올려 쓰는 것을 전제로 만들었습니다. 빌드 도구나 서버는 필요 없습니다.

## 폴더 구조

```
index.html        페이지 뼈대(헤더 · 히어로 · 섹션 점프 칩 · 섹션 컨테이너 · 푸터)
styles.css        화이트 바탕 + 짙은 슬레이트 타이포 + 블루 포인트, 다크 모드(라이트 기본)
app.js            데이터 로드 · 카드 렌더링 · GitHub Releases 실시간 갱신 · 다크 모드 토글
data/apps.json    정적 초기 데이터(8개 앱의 최신 버전 · 바뀐 점 · 다운로드 · 이전 버전 스냅샷)
.nojekyll         GitHub Pages에서 Jekyll 처리 없이 그대로 서빙
```

## 앱 구성

**PC · Mac 설치형 프로그램 (6종)**

| 앱 | GitHub 저장소 | 플랫폼 |
| --- | --- | --- |
| Play-Recoder — 방송 VTR 재생 · PGM/PVW 스위처 | `ju78young/Play-Recoder` | Windows, Mac |
| LiveCG Studio — 뉴스·예능 자막 · 로고 CG 송출 | `ju78young/PhotoShop` | Windows |
| 쇼츠메이커 — 9:16 쇼츠 · 16:9 가로 영상 자동 편집 | `ju78young/Shortmaker` | Windows, Mac |
| SDI Monitor — SDI 8채널 · 인터넷 온에어 출력 감시 | `ju78young/Master-Control-Room` | Windows, Mac |
| Auto-News — 보도정보 · 큐시트 · 프롬프터 통합 작성 도구 | `ju78young/Auto-News` | Windows, Android |
| 윈도우 커스텀 빌더 — Windows 11 무인 설치 패키지 제작기 | `ju78young/CUSTOM-WINDOW` | Windows |

**모바일 · 안드로이드 앱 (2종)**

| 앱 | GitHub 저장소 | 플랫폼 |
| --- | --- | --- |
| 법카 잔여계산기 — 주간 법인카드 예산 · 영수증 관리 | `ju78young/Card-remain` | Android |
| 여행비 정산기 — 여행 경비 카드·현금 정산 | `ju78young/travel-budget` | Android |

## 동작 방식

1. **첫 화면** — `data/apps.json`의 스냅샷으로 카드 8장을 즉시 그립니다. (오프라인에서도 열림)
2. **실시간 갱신** — 페이지를 열면 각 저장소의
   `https://api.github.com/repos/ju78young/<repo>/releases?per_page=8`를 브라우저에서 바로 조회해
   최신 릴리즈의 **버전 · 출시일 · 바뀐 점 · 다운로드 버튼(실제 에셋 URL · 용량) · 이전 버전 목록**을 다시 그립니다.
   - 새 릴리즈가 올라오면 사이트 파일을 다시 손대지 않아도 자동으로 반영됩니다.
   - 조회 결과는 `sessionStorage`에 10분간 캐시해 API 호출을 아낍니다. 헤더 아래 `↻` 버튼으로 강제 새로고침할 수 있습니다.
   - 스냅샷과 같은 버전이면 사람이 다듬은 "바뀐 점" 문구를 유지하고, 새 버전이면 릴리즈 노트 마크다운에서
     제목 요약·첫 문단·글머리표를 뽑아 깔끔한 목록으로 요약합니다.
3. **폴백** — GitHub API 한도(시간당 60회) · 오프라인 · 네트워크 차단 시에는 `data/apps.json` 스냅샷을 그대로 보여 주고,
   히어로 아래 상태 표시가 "내장 데이터 표시 중"으로 바뀝니다.

## 스냅샷(`data/apps.json`) 갱신하기

새 릴리즈는 실시간 API 조회로 자동 반영되므로 스냅샷 갱신은 **선택**입니다.
첫 화면·오프라인 상태에서도 최신 버전을 보여 주고 싶을 때만 아래를 다시 받아 `data/apps.json`을 갱신합니다.

```bash
for r in Play-Recoder PhotoShop Shortmaker Master-Control-Room Auto-News CUSTOM-WINDOW Card-remain travel-budget; do
  gh api "repos/ju78young/$r/releases?per_page=30" > "rel_$r.json"
done
```

받은 릴리즈 JSON에서 `tag_name`, `published_at`, `assets[].browser_download_url`, `assets[].size`를
`data/apps.json`의 `latest` · `previous` 형식에 맞춰 옮겨 적으면 됩니다.

`data/apps.json`의 앱 항목에서 자주 손보는 값:

- `name`, `tagline`, `features` — 카드에 보이는 이름·한 줄 소개·핵심 기능 3줄
- `icon` — 카드 왼쪽 아이콘 글자(`glyph`)와 색(`tone`: blue·violet·rose·teal·amber·sky·green·orange)
- `assetRules` — 릴리즈 에셋 이름을 보고 다운로드 버튼으로 분류하는 규칙
  (`role`: `primary` = 큰 버튼, `extra` = 포터블 등 작은 링크, `ignore` = 체크섬·매니페스트)
- `latest.notes` — 현재 버전의 "바뀐 점" 문구(스냅샷 버전과 같은 릴리즈일 때 그대로 사용)
- `videoUrl` · `videoId` · `videoTitle` — (선택) 앱 소개 유튜브 영상. `videoUrl`에 `https://youtu.be/<영상ID>`를 넣으면
  카드에 **소개 영상 보기 ▶** 버튼이 생기고, 누르면 카드 안에서 `youtube-nocookie.com` 16:9 플레이어로 펼쳐집니다.
  `videoId`는 `videoUrl`에서 자동으로 읽으니 없어도 되고, `videoTitle`은 플레이어 제목으로 쓰입니다.

## GitHub Pages로 배포하기 (아직 하지 않음)

1. GitHub에서 공개 저장소 `ju78young/ju78young.github.io`를 만듭니다.
2. 이 폴더의 파일 6개(`index.html`, `styles.css`, `app.js`, `data/apps.json`, `.nojekyll`, `README.md`)를
   저장소 루트에 그대로 올립니다.
3. 저장소 **Settings → Pages**에서 Source를 `Deploy from a branch` → `main` / `/(root)`로 저장합니다.
4. 잠시 뒤 `https://ju78young.github.io/`에서 열립니다. (`.nojekyll`이 있어야 `data/` 폴더가 그대로 서빙됩니다.)

## 확인한 것

- headless Chromium(Playwright) PC 1280×900 풀페이지 · 모바일 390×844 스크린샷
- 콘솔 오류 0건, 카드 8종 정상 렌더링, `이전 버전 받기` 접이식 목록 열림 동작
- GitHub API 실시간 조회 성공 시 상태 표시가 "GitHub 릴리즈 실시간 반영"으로 바뀌는지 확인
- 다크 모드 토글 · 섹션 점프 칩(`전체` / `PC · Mac` / `안드로이드`) 동작

## 라이선스 · 문의

- 후원: <https://buymeacoffee.com/ju78young>
- 블로그: <https://blog.naver.com/ju78young>
- GitHub: <https://github.com/ju78young>
- 각 앱의 오류·의견은 해당 저장소 Issues에 남겨 주세요.
