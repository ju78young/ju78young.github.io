/* 주영의 홈페이지 — 공용 가이드 스크립트 (guides/guide.js)
   - 다크/라이트 테마 토글 (앱 포털과 같은 data-theme 속성)
   - 처음 열면 저장된 테마 → 없으면 기기 설정(prefers-color-scheme)을 따릅니다. */
(function () {
  'use strict';

  var KEY = 'juyoung-apps-theme';
  var root = document.documentElement;
  var btn = document.getElementById('guideTheme');

  function apply(theme) {
    root.setAttribute('data-theme', theme);
    if (btn) {
      btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
      btn.setAttribute('aria-label', theme === 'dark' ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기');
    }
  }

  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  if (saved !== 'dark' && saved !== 'light') {
    saved = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  }
  apply(saved);

  if (btn) {
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      apply(next);
      try { localStorage.setItem(KEY, next); } catch (e) {}
    });
  }
})();
