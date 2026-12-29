# 주영의 홈페이지 · Juyoung

직접 만든 방송·업무·일상 무료 프로그램, 여행 영상, 블로그를 한곳에 모은 개인 홈페이지입니다.
GitHub Pages(`ju78young.github.io`) 정적 사이트이며 빌드 도구는 필요 없습니다.

## 구성

```
index.html                  홈/프로그램/영상/블로그 단일 페이지 (미니앱 소개 섹션 포함)
assets/portal-intro.mp4     대표 소개 영상 (4대 방송 프로그램 통합, 상단 <video> 플레이어)
assets/portal-intro-thumb.jpg  대표 소개 영상 포스터 (1280×720)
guides/guide.css            가이드 페이지 공용 스타일 (앱 포털 방송국 다크 테마와 같은 색값)
guides/guide.js             가이드 페이지 공용 스크립트 (테마 토글 · 명령어 복사 버튼 · 탭)
guides/index.html           설명서 · 설치 가이드 허브 (앱 8종 + macOS + 교육·기초 3종)
guides/macos-first-run.html macOS 처음 실행 가이드 (xattr·codesign·chmod 복사 버튼)
guides/livecg-casparcg.html  LiveCG Studio + CasparCG 설치·업데이트 가이드
guides/play-recoder.html    Play-Recoder 사용 설명서
guides/shortmaker.html      쇼츠메이커 사용 설명서
guides/master-control-room.html SDI Monitor 사용 설명서
guides/auto-news.html       Auto-News 사용 설명서
guides/custom-window.html   윈도우 커스텀 빌더 사용 설명서
guides/card-remain.html     법카 잔여계산기 사용 설명서
guides/travel-budget.html   여행비 정산기 사용 설명서
guides/broadcast-basics.html  방송기술 기초 입문 (공개 입문 가이드)
guides/efp-camera-balance.html EFP 카메라 블랙·화이트 밸런스 (RCP-1500·OCP-300 기준)
guides/sony-mvs-8000.html   소니 MVS-8000 사용 매뉴얼 요약 (크로마키·DME·Shotbox)
data/apps.json              프로그램 스냅샷(기존 데이터, 참고용)
data/videos.json            유튜브 영상 목록(자동 갱신)
data/blog.json              네이버 블로그 최근 글(자동 갱신)
scripts/update-feeds.py     유튜브·블로그 RSS 수집 스크립트
.github/workflows/          6시간마다 피드 자동 갱신
```

## 가이드 페이지 (`guides/`)

- 각 가이드는 `guides/guide.css` + `guides/guide.js`만 링크하고 본문에 `g-*` 클래스(히어로 `.g-hero`, 섹션 `.g-section`, 단계 `.g-steps`, 카드 `.g-grid`, 표 `.g-table-wrap`, 체크리스트 `.g-check`, FAQ `.g-faq`, 안내상자 `.g-callout`)를 쓰면 같은 톤으로 나옵니다.
- 기본 테마는 다크(방송국 다크 테마, `index.html`과 같은 색값)이고 오른쪽 위 해·달 버튼으로 라이트로 바꿀 수 있습니다(선택은 `localStorage`에 저장).
- 홈페이지 카드에 가이드 버튼을 달려면 `index.html`의 `APPS` 항목(그리고 `data/apps.json`·`app.js` 같은 항목)에 `guide: 'guides/<파일>.html'`, `guideLabel: '📘 …'`만 넣으면 됩니다.
- 터미널 명령어에 원클릭 복사 버튼을 달려면 `<pre class="g-code-block" data-copy>`로 감싸면 `guide.js`가 [복사] 버튼을 붙입니다. 탭은 `.g-tabs[data-g-tabs]` + `.g-tab-panels[data-g-tab-panels]` 구조로 만듭니다.

## 미니앱 소개 섹션

- `index.html`의 `MINI_APPS` 배열이 공개 미니앱 카드(이름·소개·찾는 법)를 그립니다. 스토어 링크는 미니앱마다 달라서 적지 않고, 스토어에 올라간 이름만 적어 검색하게 합니다.
- 미니앱 소개 영상은 `MINIAPP_SHOWCASE`에 유튜브 ID(`youtubeId`) 또는 MP4 주소(`mp4`)를 넣으면 그 카드가 재생 버튼으로 바뀝니다. 비어 있으면 '영상 준비 중' 포스터가 보입니다.

## 자동 갱신

- **프로그램**: 페이지를 열면 GitHub Releases API로 각 저장소 최신 버전·바뀐 점을 실시간 조회합니다.
- **유튜브·블로그**: 페이지를 열면 채널 RSS와 네이버 블로그 RSS를 실시간으로 읽어
  새 영상·새 글을 자동으로 합칩니다(새 영상은 제목 키워드로 자동 분류).
  `data/videos.json`, `data/blog.json`은 기본 목록이며 `scripts/update-feeds.py`로 갱신할 수 있습니다.
  RSS에 없는 기존 영상은 oEmbed로 확인해 유튜브에서 삭제·비공개된 영상은 목록에서 뺍니다.
