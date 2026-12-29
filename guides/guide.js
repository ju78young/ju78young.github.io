/* 주영의 홈페이지 — 공용 가이드 스크립트 (guides/guide.js)
   1) 다크/라이트 테마 토글 (앱 포털과 같은 data-theme 속성)
      - 처음 열면 저장된 테마 → 없으면 기기 설정(prefers-color-scheme)을 따릅니다.
   2) 터미널 명령어 블록 원클릭 복사
      - 본문에 <pre class="g-code-block" data-copy> … </pre> 를 두면 오른쪽 위에 [복사] 버튼을 붙입니다.
      - data-copy 값이 있으면 그 값을, 없으면 코드 안의 글자를 복사합니다.
   3) 탭 (data-g-tabs)
      - 탭 목록(.g-tabs) 바로 뒤에 .g-tab-panels 를 두고, 그 안의 .g-tab-panel 을
        data-g-tab / data-g-tab-panel 이 같은 이름끼리 맞춰 보여 줍니다.
      - 스크립트가 없을 때는 모든 패널이 그대로 보입니다. */
(function () {
  'use strict';

  /* ---------- 1) 테마 ---------- */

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
    /* 2026-12-29 앱 포털이 방송국 다크 테마로 바뀌어 기본도 다크에서 시작합니다.
       오른쪽 위 해·달 버튼으로 라이트로 바꿀 수 있고, 그 선택은 기기에 저장됩니다. */
    saved = 'dark';
  }
  apply(saved);

  if (btn) {
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      apply(next);
      try { localStorage.setItem(KEY, next); } catch (e) {}
    });
  }

  /* ---------- 2) 명령어 복사 버튼 ---------- */

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () {
        return legacyCopy(text);
      });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function enhanceCodeBlock(pre) {
    if (pre.parentNode && pre.parentNode.classList && pre.parentNode.classList.contains('g-code-wrap')) return;
    var wrap = document.createElement('div');
    wrap.className = 'g-code-wrap';
    pre.parentNode.insertBefore(wrap, pre);
    wrap.appendChild(pre);

    var copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'g-copy';
    copyBtn.textContent = '복사';
    copyBtn.setAttribute('aria-label', '명령어 복사');
    wrap.appendChild(copyBtn);

    var timer = null;
    copyBtn.addEventListener('click', function () {
      var codeEl = pre.querySelector('code') || pre;
      var text = pre.getAttribute('data-copy');
      if (text == null || text === '') text = codeEl.textContent || '';
      text = text.replace(/^\n+/, '').replace(/\s+$/, '');
      copyText(text).then(function (ok) {
        copyBtn.textContent = ok ? '복사됨 ✓' : '복사 실패';
        copyBtn.classList.toggle('is-copied', ok);
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () {
          copyBtn.textContent = '복사';
          copyBtn.classList.remove('is-copied');
        }, 1800);
      });
    });
  }

  function initCopyButtons() {
    var blocks = document.querySelectorAll('pre.g-code-block[data-copy]');
    for (var i = 0; i < blocks.length; i++) enhanceCodeBlock(blocks[i]);
  }

  /* ---------- 3) 탭 ---------- */

  function initTabs() {
    var lists = document.querySelectorAll('[data-g-tabs]');
    for (var i = 0; i < lists.length; i++) {
      (function (list) {
        var tabs = [].slice.call(list.querySelectorAll('[data-g-tab]'));
        var panelsRoot = list.nextElementSibling;
        if (!panelsRoot || !panelsRoot.hasAttribute('data-g-tab-panels')) return;
        var panels = [].slice.call(panelsRoot.querySelectorAll('[data-g-tab-panel]'));
        if (!tabs.length || !panels.length) return;

        function select(name, focus) {
          var found = false;
          tabs.forEach(function (t) {
            var on = t.getAttribute('data-g-tab') === name;
            t.setAttribute('aria-selected', on ? 'true' : 'false');
            t.tabIndex = on ? 0 : -1;
            if (on) { found = true; if (focus) t.focus(); }
          });
          if (!found) return;
          panels.forEach(function (p) {
            p.classList.toggle('is-active', p.getAttribute('data-g-tab-panel') === name);
          });
        }

        list.classList.add('is-on');
        list.setAttribute('role', 'tablist');
        var first = tabs[0].getAttribute('data-g-tab');
        tabs.forEach(function (t) {
          if (!t.getAttribute('role')) t.setAttribute('role', 'tab');
          if (!t.getAttribute('type')) t.type = 'button';
          t.addEventListener('click', function () { select(t.getAttribute('data-g-tab'), false); });
          t.addEventListener('keydown', function (e) {
            var idx = tabs.indexOf(t);
            var next = -1;
            if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
            else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
            else if (e.key === 'Home') next = 0;
            else if (e.key === 'End') next = tabs.length - 1;
            if (next >= 0) {
              e.preventDefault();
              select(tabs[next].getAttribute('data-g-tab'), true);
            }
          });
        });
        select(first, false);
      })(lists[i]);
    }
  }

  initCopyButtons();
  initTabs();
})();
