# 주영의 홈페이지 · Juyoung

직접 만든 방송·업무·일상 무료 프로그램, 여행 영상, 블로그를 한곳에 모은 개인 홈페이지입니다.
GitHub Pages(`ju78young.github.io`) 정적 사이트이며 빌드 도구는 필요 없습니다.

## 구성

```
index.html                  홈/프로그램/영상/블로그 단일 페이지 (미니앱 소개 섹션 포함)
data/apps.json              프로그램 스냅샷(기존 데이터, 참고용)
data/videos.json            유튜브 영상 목록(자동 갱신)
data/blog.json              네이버 블로그 최근 글(자동 갱신)
scripts/update-feeds.py     유튜브·블로그 RSS 수집 스크립트
.github/workflows/          6시간마다 피드 자동 갱신
```

## 미니앱 소개 섹션

- `index.html`의 `MINI_APPS` 배열이 공개 미니앱 카드(이름·소개·찾는 법)를 그립니다. 스토어 링크는 미니앱마다 달라서 적지 않고, 스토어에 올라간 이름만 적어 검색하게 합니다.
- 미니앱 소개 영상은 `MINIAPP_SHOWCASE`에 유튜브 ID(`youtubeId`) 또는 MP4 주소(`mp4`)를 넣으면 그 카드가 재생 버튼으로 바뀝니다. 비어 있으면 '영상 준비 중' 포스터가 보입니다.

## 자동 갱신

- **프로그램**: 페이지를 열면 GitHub Releases API로 각 저장소 최신 버전·바뀐 점을 실시간 조회합니다.
- **유튜브·블로그**: 페이지를 열면 채널 RSS와 네이버 블로그 RSS를 실시간으로 읽어
  새 영상·새 글을 자동으로 합칩니다(새 영상은 제목 키워드로 자동 분류).
  `data/videos.json`, `data/blog.json`은 기본 목록이며 `scripts/update-feeds.py`로 갱신할 수 있습니다.
  RSS에 없는 기존 영상은 oEmbed로 확인해 유튜브에서 삭제·비공개된 영상은 목록에서 뺍니다.
