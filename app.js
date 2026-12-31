/* 주영의 앱 저장소 — Juyoung Apps portal
   - data/apps.json: 정적 초기 데이터(스냅샷)
   - GitHub REST API(https://api.github.com/repos/ju78young/<repo>/releases?per_page=8)를 실시간 조회해
     새 릴리즈가 올라오면 버전·바뀐 점·다운로드 버튼·이전 버전 목록을 자동 갱신
   - API 한도/오프라인/열리지 않으면 내장 스냅샷으로 폴백 */
(function () {
  'use strict';

  var THEME_KEY = 'juyoung-apps-theme';
  var CACHE_KEY = 'juyoung-apps-releases-v1';
  var CACHE_TTL = 10 * 60 * 1000; // 10분
  var PER_PAGE = 8;

  var state = {
    data: null,
    liveApplied: 0,
    lastLiveAt: null,
    refreshing: false
  };

  /* ---------- small helpers ---------- */

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function safeUrl(u) {
    if (typeof u !== 'string' || !u) return '#';
    try {
      var url = new URL(u, location.href);
      if (url.protocol !== 'https:') return '#';
      var host = url.hostname;
      if (host === 'github.com' || host === 'api.github.com' ||
          host === 'objects.githubusercontent.com' || host === 'release-assets.githubusercontent.com') {
        return url.href;
      }
      return '#';
    } catch (e) {
      return '#';
    }
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function kstDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var k = new Date(d.getTime() + 9 * 3600 * 1000);
    return k.getUTCFullYear() + '-' + pad2(k.getUTCMonth() + 1) + '-' + pad2(k.getUTCDate());
  }

  function kstHHMM(ms) {
    var k = new Date(ms + 9 * 3600 * 1000);
    return pad2(k.getUTCHours()) + ':' + pad2(k.getUTCMinutes());
  }

  function stripV(tag) {
    return String(tag || '').replace(/^[vV]/, '');
  }

  function sizeLabel(bytes) {
    var mb = Number(bytes) / 1048576;
    var s;
    if (mb >= 10) {
      s = Math.abs(mb - Math.round(mb)) < 0.08 ? String(Math.round(mb)) : mb.toFixed(1);
    } else if (mb >= 1) {
      s = mb.toFixed(1);
    } else {
      s = mb.toFixed(2);
    }
    return '약 ' + s + 'MB';
  }

  /* ---------- icons ---------- */

  var ICON_WINDOWS = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3 5.5l7.5-1v7H3zM11.5 4.4L21 3v8.5h-9.5zM3 12.5h7.5v7L3 18.5zM11.5 12.5H21V21l-9.5-1.4z"/></svg>';
  var ICON_APPLE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.8-3-.8-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.8zM14.1 5.8c.6-.8 1.1-1.9 1-3-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.9 1 .1 2.1-.5 2.7-1.3z"/></svg>';
  var ICON_ANDROID = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6.3 10.2a5.9 5.9 0 0 1 2.2-3.5l-1-1.8a.4.4 0 0 1 .7-.4l1 1.8a6.3 6.3 0 0 1 5.6 0l1-1.8a.4.4 0 0 1 .7.4l-1 1.8a5.9 5.9 0 0 1 2.2 3.5H6.3Zm3-1.9a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm5.4 0a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5ZM6 11.5h12V17a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-5.5Zm-1.9.5a1 1 0 0 1 1 1v3.4a1 1 0 0 1-2 0V13a1 1 0 0 1 1-1Zm15.8 0a1 1 0 0 1 1 1v3.4a1 1 0 0 1-2 0V13a1 1 0 0 1 1-1Z"/></svg>';

  function platformIcon(icon) {
    if (icon === 'windows') return ICON_WINDOWS;
    if (icon === 'apple' || icon === 'mac') return ICON_APPLE;
    if (icon === 'android') return ICON_ANDROID;
    return '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-.9 13.4V11h1.8v5.4h-1.8Zm0-7.1V7.5h1.8v1.8h-1.8Z"/></svg>';
  }

  /* ---------- asset classification (same rules as data/apps.json → assetRules) ---------- */

  var PLATFORM_ORDER = { windows: 0, mac: 1, android: 2, other: 3 };

  function buildDownloads(app, assets) {
    var primary = {};
    var primaryList = [];
    var extras = [];
    var rules = app.assetRules || [];
    (assets || []).forEach(function (a) {
      var name = a && a.name ? a.name : '';
      if (!name) return;
      var rule = null;
      for (var i = 0; i < rules.length; i++) {
        try {
          if (new RegExp(rules[i].pattern, 'i').test(name)) { rule = rules[i]; break; }
        } catch (e) { /* ignore bad pattern */ }
      }
      var role;
      if (rule) {
        role = rule.role || 'extra';
      } else if (/(\.json|\.sha256|\.txt|\.sig|\.blockmap)$/i.test(name) || /sha256|manifest/i.test(name)) {
        return;
      } else {
        role = 'extra';
      }
      if (role === 'ignore') return;
      var item = {
        fileName: name,
        url: a.browser_download_url,
        sizeMB: Math.round(Number(a.size || 0) / 104857.6) / 10,
        sizeLabel: sizeLabel(a.size || 0)
      };
      if (role === 'primary') {
        var plat = (rule && rule.platform) || 'other';
        if (primary[plat]) {
          extras.push({ label: (rule && rule.label) || name, url: item.url, sizeLabel: item.sizeLabel, fileName: name, platform: plat });
          return;
        }
        var d = {
          platform: plat,
          label: (rule && rule.label) || '다운로드',
          icon: (rule && rule.icon) || plat,
          url: item.url,
          fileName: item.fileName,
          sizeMB: item.sizeMB,
          sizeLabel: item.sizeLabel,
          note: ((rule && rule.note) || '').replace('{size}', item.sizeLabel),
          extras: []
        };
        primary[plat] = d;
        primaryList.push(d);
      } else {
        extras.push({
          label: (rule && rule.label) || name,
          url: item.url,
          sizeLabel: item.sizeLabel,
          fileName: name,
          platform: (rule && rule.platform) || ''
        });
      }
    });
    primaryList.sort(function (a, b) {
      var ra = PLATFORM_ORDER.hasOwnProperty(a.platform) ? PLATFORM_ORDER[a.platform] : 99;
      var rb = PLATFORM_ORDER.hasOwnProperty(b.platform) ? PLATFORM_ORDER[b.platform] : 99;
      return ra - rb;
    });
    extras.forEach(function (ex) {
      var target = null;
      for (var i = 0; i < primaryList.length; i++) {
        if (primaryList[i].platform === ex.platform) { target = primaryList[i]; break; }
      }
      if (!target) target = primaryList[0];
      if (target) target.extras.push({ label: ex.label, url: ex.url, sizeLabel: ex.sizeLabel, fileName: ex.fileName });
    });
    return primaryList;
  }

  function buildPrevious(app, releases, excludeTag, limit) {
    limit = limit || 6;
    var prev = [];
    var rules = app.assetRules || [];
    for (var i = 0; i < releases.length && prev.length < limit; i++) {
      var r = releases[i];
      if (!r || r.draft || r.prerelease) continue;
      if (r.tag_name === excludeTag) continue;
      var version = stripV(r.tag_name);
      var chips = [];
      var seen = {};
      var assets = r.assets || [];
      assets.forEach(function (a) {
        for (var j = 0; j < rules.length; j++) {
          var rule = rules[j];
          if (rule.role === 'primary' && !seen[rule.platform]) {
            try {
              if (new RegExp(rule.pattern, 'i').test(a.name)) {
                var base = rule.platform === 'windows' ? 'Windows' : rule.platform === 'mac' ? 'Mac' : rule.platform === 'android' ? 'Android' : rule.platform;
                chips.push({ label: base + ' ' + version, url: a.browser_download_url, platform: rule.platform });
                seen[rule.platform] = true;
                return;
              }
            } catch (e) { /* ignore */ }
          }
        }
      });
      if (!chips.length) {
        for (var k = 0; k < assets.length; k++) {
          var low = String(assets[k].name || '').toLowerCase();
          if (/\.exe$/.test(low)) { chips.push({ label: 'Windows ' + version, url: assets[k].browser_download_url, platform: 'windows' }); break; }
          if (/\.dmg$/.test(low)) { chips.push({ label: 'Mac ' + version, url: assets[k].browser_download_url, platform: 'mac' }); break; }
          if (/\.apk$/.test(low)) { chips.push({ label: 'Android ' + version, url: assets[k].browser_download_url, platform: 'android' }); break; }
        }
      }
      if (!chips.length) {
        for (var z = 0; z < assets.length; z++) {
          if (/\.zip$/i.test(String(assets[z].name || ''))) {
            chips.push({ label: 'ZIP ' + version, url: assets[z].browser_download_url, platform: 'other' });
            break;
          }
        }
      }
      if (!chips.length) {
        chips.push({ label: version + ' 릴리즈 페이지', url: r.html_url, platform: 'release' });
      }
      chips.sort(function (a, b) {
        var ra = PLATFORM_ORDER.hasOwnProperty(a.platform) ? PLATFORM_ORDER[a.platform] : 9;
        var rb = PLATFORM_ORDER.hasOwnProperty(b.platform) ? PLATFORM_ORDER[b.platform] : 9;
        return ra - rb;
      });
      prev.push({
        tag: r.tag_name,
        version: version,
        publishedAt: kstDate(r.published_at),
        htmlUrl: r.html_url,
        chips: chips
      });
    }
    return prev;
  }

  /* ---------- release-note summarizer for newly published releases ---------- */

  var SENSITIVE_RE = /(\bUBC\b|울산방송|전산실|사내망|내부망|\b\d{1,3}(?:\.\d{1,3}){3}\b|[\w.+-]+@[\w-]+\.[\w.]{2,}|01\d-\d{3,4}-\d{4})/;
  var SKIP_BULLET_RE = /^(시험|테스트|검사|실기\s*확인|확인된\s*문제|원인|수정|참고|버전\s*\d|버전\s*표기|server\.py|화면\s*흐름\s*검사|단위\s*테스트|JUnit|pytest)/i;

  function cleanInline(s) {
    return String(s || '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]+>/g, '')
      .replace(/`([^`]*)`/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,·]|$)/g, '$1$2')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function clipText(text, max) {
    if (text.length <= max) return text;
    var cut = text.slice(0, max);
    var m = cut.match(/.*[.!?。](\s|$)/);
    if (m && m[0].trim().length >= max * 0.45) return m[0].trim();
    var sp = cut.lastIndexOf(' ');
    var body = sp > max * 0.6 ? cut.slice(0, sp) : cut;
    return body.replace(/[\s,·:;—–\-]+$/, '') + '…';
  }

  function summarizeRelease(body) {
    var out = [];
    function push(t, max) {
      var s = String(t || '').trim();
      if (!s || s.length < 4) return;
      if (SENSITIVE_RE.test(s)) return;
      if (out.indexOf(s) !== -1) return;
      if (out.length >= 4) return;
      out.push(clipText(s, max || 96));
    }

    var raw = String(body || '').replace(/\r/g, '');
    if (!raw.trim()) return ['바뀐 점은 릴리즈 노트에서 확인할 수 있어요.'];

    var lines = raw.split('\n');

    // 1) 제목 요약 — 첫 머리글에 " — 부제"가 있으면 부제를 쓴다
    var titleSummary = null;
    for (var i = 0; i < lines.length && i < 8; i++) {
      var hm = lines[i].trim().match(/^(#{1,3})\s+(.+)$/);
      if (!hm) continue;
      var t = cleanInline(hm[2]);
      var parts = t.split(/\s+[—–-]\s+/);
      if (parts.length >= 2) {
        var sub = parts.slice(1).join(' — ').trim();
        sub = sub.replace(/\s*\(\d{4}[-./]\d{1,2}[-./]\d{1,2}\)\s*$/, '').trim();
        if (sub.length >= 6) { titleSummary = sub; break; }
      }
      if (hm[1].length <= 2) break;
    }
    if (titleSummary) {
      push(titleSummary, 96);
    } else {
      // 머리글 바로 뒤 첫 문단의 첫 문장
      var start = 0;
      for (var j = 0; j < lines.length; j++) {
        if (/^#{1,3}\s+/.test(lines[j].trim())) { start = j + 1; break; }
      }
      var buf = [];
      for (var k = start; k < lines.length; k++) {
        var l = lines[k].trim();
        if (!l) { if (buf.length) break; continue; }
        if (/^(#{1,6}\s|[-*+]\s|\d+\.\s|>|\||```)/.test(l)) break;
        buf.push(l);
      }
      if (buf.length) {
        var p = cleanInline(buf.join(' '));
        var sent = p.match(/^.+?(?:[.!?。](\s|$))/);
        push(sent ? sent[0].trim() : p, 110);
      }
    }

    // 2) 최상위 글머리표 (들여쓴 이어 줄은 합친다)
    var bullets = [];
    var inCode = false;
    for (var a = 0; a < lines.length; a++) {
      var line = lines[a];
      if (/^\s*```/.test(line)) { inCode = !inCode; continue; }
      if (inCode) continue;
      var bm = line.match(/^[-*+]\s+(.+)$/);
      if (!bm) continue;
      var text = bm[1];
      var b = a + 1;
      while (b < lines.length) {
        var nx = lines[b];
        if (!nx.trim()) break;
        if (/^\s{2,}\S/.test(nx) && !/^\s{2,}[-*+]\s+/.test(nx) && !/^\s{2,}#/.test(nx)) {
          text += ' ' + nx.trim();
          b++;
        } else {
          break;
        }
      }
      a = b - 1;
      var bt = cleanInline(text);
      if (!bt) continue;
      if (SKIP_BULLET_RE.test(bt)) continue;
      if (/(테스트|검사)/.test(bt) && /(통과|passed|test_)/i.test(bt)) continue;
      bullets.push(bt);
    }
    for (var c = 0; c < bullets.length && out.length < 4; c++) push(bullets[c], 96);

    if (!out.length) return ['바뀐 점은 릴리즈 노트에서 확인할 수 있어요.'];
    return out;
  }

  function latestFromReleases(app, releases) {
    var clean = (releases || []).filter(function (r) { return r && !r.draft && !r.prerelease; });
    if (!clean.length) return null;
    var top = clean[0];
    var downloads = buildDownloads(app, top.assets);
    var dlTag = top.tag_name;
    if (!downloads.length) {
      for (var i = 1; i < clean.length; i++) {
        var d = buildDownloads(app, clean[i].assets);
        if (d.length) { downloads = d; dlTag = clean[i].tag_name; break; }
      }
    }
    var sameAsSnapshot = app._snapshot && top.tag_name === app._snapshot.tag;
    var notes;
    if (sameAsSnapshot && app._snapshot.notes && app._snapshot.notes.length) {
      notes = app._snapshot.notes.slice();
    } else {
      notes = summarizeRelease(top.body);
    }
    return {
      tag: top.tag_name,
      version: stripV(top.tag_name),
      publishedAt: kstDate(top.published_at),
      htmlUrl: top.html_url,
      notes: notes,
      notesCurated: !!sameAsSnapshot,
      downloads: downloads,
      downloadsFromTag: downloads.length && dlTag !== top.tag_name ? stripV(dlTag) : null,
      previous: buildPrevious(app, clean, downloads.length ? dlTag : top.tag_name, 6)
    };
  }

  /* ---------- rendering ---------- */

  function downloadsHtml(app, downloads) {
    if (!downloads || !downloads.length) {
      return '<p class="prev-empty">내려받을 파일이 아직 없어요. <a class="link-release" href="' + esc(safeUrl(app.latest.htmlUrl)) + '" target="_blank" rel="noopener">릴리즈 페이지에서 확인하기 ↗</a></p>';
    }
    return downloads.map(function (d, idx) {
      var extra = '';
      if (d.extras && d.extras.length) {
        extra = '<p class="dl-extras">' + d.extras.map(function (x) {
          return '<a href="' + esc(safeUrl(x.url)) + '" target="_blank" rel="noopener" title="' + esc(x.fileName || '') + '">' +
            esc(x.label) + ' <span>' + esc(x.sizeLabel) + '</span></a>';
        }).join('<span class="sep" aria-hidden="true">·</span>') + '</p>';
      }
      return '<li class="dl-item">' +
        '<a class="dl-btn ' + (idx === 0 ? 'dl-btn--solid' : 'dl-btn--outline') + '" href="' + esc(safeUrl(d.url)) +
        '" target="_blank" rel="noopener" aria-label="' + esc(app.name) + ' ' + esc(d.label) + ' 내려받기">' +
        platformIcon(d.icon) +
        '<span class="dl-label">' + esc(d.label) + '</span>' +
        '<span class="dl-arrow" aria-hidden="true">↓</span></a>' +
        '<p class="dl-note">' + esc(d.note) + '</p>' + extra + '</li>';
    }).join('');
  }

  function previousHtml(app, previous) {
    if (!previous || !previous.length) {
      return '<p class="prev-empty">이전 버전 내역이 없어요.</p>';
    }
    var chips = previous.map(function (p) {
      return p.chips.map(function (c) {
        return '<li><a class="prev-chip" href="' + esc(safeUrl(c.url)) + '" target="_blank" rel="noopener" title="' +
          esc(p.tag) + ' · ' + esc(p.publishedAt) + '">' + esc(c.label) + '</a></li>';
      }).join('');
    }).join('');
    return '<details class="prev" id="prev-' + esc(app.id) + '">' +
      '<summary>이전 버전 받기</summary>' +
      '<ul class="prev-list">' + chips + '</ul>' +
      '<p class="prev-note">이전 버전은 고친 점이 빠져 있어요. 꼭 필요할 때만 받으세요.</p>' +
      '</details>';
  }

  /* ---------- app intro video (data/apps.json 의 videoUrl / videoId) ---------- */

  var YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

  function youtubeId(app) {
    var id = app && typeof app.videoId === 'string' ? app.videoId.trim() : '';
    if (YT_ID_RE.test(id)) return id;
    var u = app && typeof app.videoUrl === 'string' ? app.videoUrl.trim() : '';
    var m = u.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/);
    return m ? m[1] : '';
  }

  function appVideoHtml(app) {
    var id = youtubeId(app);
    if (!id) return '';
    var boxId = 'video-box-' + app.id;
    var title = (typeof app.videoTitle === 'string' && app.videoTitle.trim()) || (app.name + ' 소개 영상');
    return '<div class="app-video" data-video-id="' + esc(id) + '">' +
      '<div class="app-video-bar">' +
        '<button type="button" class="video-toggle" aria-expanded="false" aria-controls="' + esc(boxId) + '" data-video-title="' + esc(title) + '">' +
          '<span class="video-toggle-play" aria-hidden="true">▶</span>' +
          '<span class="video-toggle-label">소개 영상 보기</span>' +
        '</button>' +
        '<a class="video-ext" href="https://youtu.be/' + esc(id) + '" target="_blank" rel="noopener noreferrer">YouTube에서 열기 ↗</a>' +
      '</div>' +
      '<div class="video-box" id="' + esc(boxId) + '" hidden></div>' +
    '</div>';
  }

  function setupAppVideos() {
    document.addEventListener('click', function (e) {
      var target = e.target;
      if (!target || !target.closest) return;
      var btn = target.closest('.video-toggle');
      if (!btn) return;
      var wrap = btn.closest('.app-video');
      var box = document.getElementById(btn.getAttribute('aria-controls') || '');
      var id = wrap ? wrap.getAttribute('data-video-id') : '';
      if (!wrap || !box || !YT_ID_RE.test(id || '')) return;
      var open = btn.getAttribute('aria-expanded') === 'true';
      if (open) {
        btn.setAttribute('aria-expanded', 'false');
        box.hidden = true;
        box.innerHTML = '';
        wrap.classList.remove('is-open');
      } else {
        var title = btn.getAttribute('data-video-title') || '소개 영상';
        box.innerHTML = '<div class="video-frame"><iframe src="https://www.youtube-nocookie.com/embed/' + id +
          '?autoplay=1&amp;rel=0" title="' + esc(title) + '" loading="lazy" ' +
          'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
          'referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>';
        box.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
        wrap.classList.add('is-open');
      }
    });
  }

  function cardHtml(app) {
    var latest = app.latest;
    var videoHtml = appVideoHtml(app);
    var platformBadges = (app.platforms || []).map(function (p) {
      return '<span class="badge badge-platform">' + esc(p.label) + '</span>';
    }).join('');
    var features = (app.features || []).map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('');
    var notes = (latest.notes || []).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('');
    var fromNote = latest.downloadsFromTag
      ? '<p class="dl-note">최신 릴리즈(' + esc(latest.version) + ')에는 파일이 없어 ' + esc(latest.downloadsFromTag) + ' 파일을 올려 둬요.</p>'
      : '';
    return '<article class="card" id="app-' + esc(app.id) + '" data-app="' + esc(app.id) + '" data-repo="' + esc(app.repo) +
      '" data-tag="' + esc(latest.tag) + '" data-source="' + (app._live ? 'live' : 'snapshot') + '" aria-labelledby="title-' + esc(app.id) + '">' +
      '<header class="card-head">' +
        '<div class="app-icon' + (app.icon && app.icon.img ? ' has-icon' : '') + ' tone-' + esc(app.icon && app.icon.tone || 'blue') + '" aria-hidden="true">' + (app.icon && app.icon.img ? '<img src="' + esc(app.icon.img) + '" alt="" width="192" height="192" loading="lazy" decoding="async">' : esc(app.icon && app.icon.glyph || '')) + '</div>' +
        '<div class="card-head-text">' +
          '<h3 class="card-title" id="title-' + esc(app.id) + '"><span class="app-name">' + esc(app.name) + '</span>' + platformBadges +
            '<span class="badge badge-free">' + esc(app.badge || '무료') + '</span></h3>' +
          '<p class="tagline">' + esc(app.tagline) + '</p>' +
        '</div>' +
        '<a class="repo-tag" href="' + esc(safeUrl(app.repoUrl)) + '" target="_blank" rel="noopener" aria-label="' + esc(app.repo) + ' GitHub 저장소">' + esc(app.repo) + ' ↗</a>' +
      '</header>' +
      '<div class="card-body">' +
        '<div class="col-main">' +
          '<ul class="features">' + features + '</ul>' +
          videoHtml +
          '<div class="version-box">' +
            '<p class="version-line">' +
              '<span class="version-label">최신 버전</span>' +
              '<span class="version-num">' + esc(latest.version) + '</span>' +
              '<span class="version-date">' + esc(latest.publishedAt) + ' 출시</span>' +
            '</p>' +
            '<p class="notes-label">바뀐 점</p>' +
            '<ul class="notes">' + notes + '</ul>' +
          '</div>' +
        '</div>' +
        '<div class="col-side">' +
          fromNote +
          '<ul class="downloads" aria-label="' + esc(app.name) + ' 내려받기">' + downloadsHtml(app, latest.downloads) + '</ul>' +
          previousHtml(app, latest.previous) +
          '<p class="card-links">' +
            (app.guide ? '<a class="link-guide" href="' + esc(app.guide) + '">' + esc(app.guideLabel || '📘 설치 가이드') + ' →</a>' : '') +
            '<a class="link-feedback" href="' + esc(safeUrl(app.issuesUrl)) + '" target="_blank" rel="noopener">의견 · 오류 남기기 →</a>' +
            '<a class="link-release" href="' + esc(safeUrl(app.repoUrl)) + '" target="_blank" rel="noopener">GitHub 저장소 ↗</a>' +
            '<a class="link-release" href="' + esc(safeUrl(latest.htmlUrl)) + '" target="_blank" rel="noopener">릴리즈 노트 ↗</a>' +
          '</p>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function renderAll(preserveOpen) {
    if (!state.data) return;
    var openIds = [];
    if (preserveOpen) {
      Array.prototype.forEach.call(document.querySelectorAll('details.prev[open]'), function (d) {
        if (d.id) openIds.push(d.id);
      });
    }
    var sections = state.data.sections || [];
    var apps = state.data.apps || [];
    // 섹션 제목·부제를 데이터 기준으로 맞춘다 (index.html 기본값과 같은 내용)
    sections.forEach(function (sec) {
      var listEl = document.getElementById('list-' + sec.id);
      if (!listEl) return;
      var items = apps.filter(function (a) { return a.section === sec.id; });
      listEl.innerHTML = items.length ? items.map(cardHtml).join('') : '<p class="loading-box">준비된 앱이 없어요.</p>';
      var sectionEl = document.getElementById(sec.id);
      if (sectionEl) {
        var titleEl = sectionEl.querySelector('.group-title');
        var subEl = sectionEl.querySelector('.group-sub');
        if (titleEl) titleEl.innerHTML = '<span class="group-bar" aria-hidden="true"></span>' + esc(sec.title);
        if (subEl) subEl.textContent = sec.sub || '';
      }
    });
    openIds.forEach(function (id) {
      var d = document.getElementById(id);
      if (d) d.open = true;
    });
  }

  function renderFatal() {
    ['list-desktop', 'list-mobile'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.innerHTML = '<div class="error-box">앱 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.' +
          '<br><button type="button" onclick="location.reload()">다시 불러오기</button></div>';
      }
    });
    setStatus('snapshot', '앱 목록을 불러오지 못했어요');
  }

  function setStatus(kind, text) {
    var box = document.getElementById('syncStatus');
    var txt = document.getElementById('syncText');
    if (!box || !txt) return;
    box.setAttribute('data-state', kind);
    if (text) { txt.textContent = text; return; }
    if (kind === 'live') {
      var total = state.data && state.data.apps ? state.data.apps.length : 8;
      var when = state.lastLiveAt ? kstHHMM(state.lastLiveAt) + ' 기준' : '';
      txt.textContent = 'GitHub 릴리즈 실시간 반영 · ' + state.liveApplied + '/' + total + '개 저장소' + (when ? ' · ' + when : '');
    } else if (kind === 'snapshot') {
      var gen = state.data && state.data.generatedAt ? String(state.data.generatedAt).slice(0, 10) : '';
      txt.textContent = '내장 데이터 표시 중' + (gen ? ' (' + gen + ' 기준)' : '') + ' · GitHub에 연결하지 못했어요';
    }
  }

  /* ---------- live refresh (GitHub REST API) ---------- */

  function trimRelease(r) {
    return {
      tag_name: r.tag_name,
      name: r.name,
      html_url: r.html_url,
      published_at: r.published_at,
      draft: !!r.draft,
      prerelease: !!r.prerelease,
      body: String(r.body || '').slice(0, 6000),
      assets: (r.assets || []).map(function (a) {
        return { name: a.name, size: a.size, browser_download_url: a.browser_download_url };
      })
    };
  }

  function readCache() {
    try {
      var raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (!obj || !obj.ts || !obj.byRepo) return null;
      if (Date.now() - obj.ts > CACHE_TTL) return null;
      return obj;
    } catch (e) { return null; }
  }

  function writeCache(obj) {
    try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(obj)); } catch (e) { /* storage full or blocked */ }
  }

  function applyLiveReleases(byRepo, ts) {
    if (!state.data) return 0;
    var applied = 0;
    state.data.apps.forEach(function (app) {
      var rels = byRepo[app.repo];
      if (!rels || !Array.isArray(rels) || !rels.length) return;
      try {
        var live = latestFromReleases(app, rels);
        if (!live) return;
        app.latest = live;
        app._live = true;
        applied++;
      } catch (e) { /* skip this repo, keep snapshot */ }
    });
    if (applied > 0) {
      state.liveApplied = applied;
      state.lastLiveAt = ts || Date.now();
      renderAll(true);
    }
    return applied;
  }

  function refreshFromGitHub(force) {
    if (!state.data || state.refreshing) return Promise.resolve();
    state.refreshing = true;
    var btn = document.getElementById('syncRefresh');
    if (btn) btn.classList.add('is-spinning');

    if (!force) {
      var cached = readCache();
      if (cached && cached.byRepo) {
        var applied0 = applyLiveReleases(cached.byRepo, cached.ts);
        if (applied0 > 0) {
          setStatus('live');
          state.refreshing = false;
          if (btn) btn.classList.remove('is-spinning');
          return Promise.resolve();
        }
      }
    }

    setStatus('loading', force ? 'GitHub 릴리즈를 다시 확인하는 중…' : 'GitHub 릴리즈 확인 중…');
    var base = state.data.apiBase || 'https://api.github.com/repos/ju78young';
    var jobs = state.data.apps.map(function (app) {
      var url = base + '/' + encodeURIComponent(app.repo) + '/releases?per_page=' + PER_PAGE;
      return fetch(url, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' })
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .then(function (json) {
          if (!Array.isArray(json)) throw new Error('bad payload');
          return { repo: app.repo, releases: json.map(trimRelease) };
        });
    });

    return Promise.allSettled(jobs).then(function (results) {
      var byRepo = {};
      var ok = 0;
      results.forEach(function (r) {
        if (r.status === 'fulfilled' && r.value) {
          byRepo[r.value.repo] = r.value.releases;
          ok++;
        }
      });
      if (ok > 0) {
        var ts = Date.now();
        writeCache({ ts: ts, byRepo: byRepo });
        var applied = applyLiveReleases(byRepo, ts);
        if (applied > 0) setStatus('live');
        else setStatus('snapshot');
      } else {
        setStatus('snapshot');
      }
      state.refreshing = false;
      if (btn) btn.classList.remove('is-spinning');
    });
  }

  /* ---------- theme ---------- */

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    var btn = document.getElementById('themeToggle');
    if (btn) {
      var dark = theme === 'dark';
      btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
      btn.setAttribute('aria-label', dark ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기');
      btn.title = dark ? '라이트 모드' : '다크 모드';
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0b1120' : '#ffffff');
  }

  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) { saved = null; }
    applyTheme(saved === 'dark' ? 'dark' : 'light');
    var btn = document.getElementById('themeToggle');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
    });
  }

  /* ---------- section jump chips ---------- */

  function setupJumpChips() {
    var chips = Array.prototype.slice.call(document.querySelectorAll('.jump-chips .chip'));
    var byTarget = {};
    chips.forEach(function (c) { byTarget[c.getAttribute('data-target')] = c; });
    function setActive(target) {
      chips.forEach(function (c) { c.classList.toggle('is-active', c.getAttribute('data-target') === target); });
    }
    chips.forEach(function (c) {
      c.addEventListener('click', function () { setActive(c.getAttribute('data-target')); });
    });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var t = en.target.id;
          if (byTarget[t]) setActive(t);
          else if (byTarget.apps) setActive('apps');
        });
      }, { rootMargin: '-70px 0px -62% 0px', threshold: 0 });
      ['apps', 'desktop', 'mobile'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) io.observe(el);
      });
    }
  }

  /* ---------- boot ---------- */

  function init() {
    initTheme();
    setupJumpChips();
    setupAppVideos();
    var refreshBtn = document.getElementById('syncRefresh');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', function () { refreshFromGitHub(true); });
    }

    fetch('data/apps.json', { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!data || !Array.isArray(data.apps)) throw new Error('bad data');
        state.data = data;
        state.data.apps.forEach(function (app) {
          app._snapshot = {
            tag: app.latest && app.latest.tag,
            notes: app.latest && Array.isArray(app.latest.notes) ? app.latest.notes.slice() : []
          };
          app._live = false;
        });
        renderAll(false);

        var cached = readCache();
        if (cached && cached.byRepo) {
          var applied = applyLiveReleases(cached.byRepo, cached.ts);
          if (applied > 0) {
            setStatus('live');
            return;
          }
        }
        setStatus('loading', 'GitHub 릴리즈 확인 중…');
        refreshFromGitHub(false);
      })
      .catch(function () {
        renderFatal();
      });
  }

  // 테스트·디버그용 (읽기 전용 상태)
  window.__portal = state;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
