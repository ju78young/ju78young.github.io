#!/usr/bin/env python3
"""유튜브 채널 RSS + 네이버 블로그 RSS를 읽어 data/videos.json, data/blog.json 갱신."""
import json, os, re, sys, urllib.error, urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
YT_FEED = "https://www.youtube.com/feeds/videos.xml?channel_id=UCKfU_boyOgeUMVu_WwEQ81g"
BLOG_FEED = "https://rss.blog.naver.com/ju78young.xml"
OEMBED_URL = "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={vid}&format=json"

CAT_RULES = [
    ("누룽지", ["누룽지", "말티푸"]),
    ("마카오·홍콩", ["마카오", "홍콩", "댄싱 워터", "런더너"]),
    ("대만", ["대만", "타이베이", "타이완"]),
    ("다낭", ["다낭", "베트남", "호이안"]),
    ("국내", ["대구", "부산", "울산", "정관", "등산", "나들이", "서문시장", "수성못", "7번국도", "동해선"]),
]

def classify(title):
    for cat, keys in CAT_RULES:
        if any(k in title for k in keys):
            return cat
    return "기타"

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()

def load(path, default):
    try:
        with open(os.path.join(ROOT, path), encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default

def save(path, data):
    with open(os.path.join(ROOT, path), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")

def video_available(vid):
    """유튜브에서 삭제·비공개된 영상인지 oEmbed로 확인한다.
    삭제(404)·비공개(401/403)는 False, 네트워크 오류처럼 확인이 안 될 때는 True(유지)."""
    try:
        req = urllib.request.Request(OEMBED_URL.format(vid=vid), headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status == 200
    except urllib.error.HTTPError as e:
        return e.code not in (401, 403, 404)
    except Exception:
        return True

def update_videos():
    data = load("data/videos.json", {"videos": []})
    known = {v["id"]: v for v in data["videos"]}
    root = ET.fromstring(fetch(YT_FEED))
    ns = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015"}
    fresh = []
    for e in root.findall("a:entry", ns):
        vid = e.findtext("yt:videoId", namespaces=ns)
        title = e.findtext("a:title", namespaces=ns) or ""
        if not vid:
            continue
        if vid in known:
            fresh.append(known.pop(vid))
        else:
            fresh.append({"id": vid, "title": title, "cat": classify(title)})
    # RSS는 최근 15개만 주므로, 기존 영상은 뒤에 유지하되 유튜브에서 사라진 영상은 뺀다
    kept, dropped = [], []
    for vid, v in known.items():
        if video_available(vid):
            kept.append(v)
        else:
            dropped.append(vid)
    if dropped:
        print("videos dropped (deleted/unavailable): " + ", ".join(dropped))
    videos = fresh + kept
    save("data/videos.json", {"videos": videos})
    print(f"videos: {len(videos)}")

def update_blog():
    known = {p["url"]: p for p in load("data/blog.json", {"posts": []})["posts"]}
    root = ET.fromstring(fetch(BLOG_FEED))
    posts = []
    for item in root.iter("item"):
        title = (item.findtext("title") or "").strip()
        link = (item.findtext("link") or "").strip()
        link = re.sub(r"\?.*$", "", link)
        cat = (item.findtext("category") or "").strip()
        date = ""
        pub = item.findtext("pubDate")
        if pub:
            try:
                date = parsedate_to_datetime(pub).strftime("%Y-%m-%d")
            except Exception:
                pass
        if title and link:
            if link in known:
                posts.append(known[link])
            else:
                title = title.replace("\xa0", " ")
                if len(title) > 70:
                    title = title[:70].rstrip() + "…"
                posts.append({"title": title, "cat": cat.replace("\xa0", " "), "date": date, "url": link})
    if posts:
        save("data/blog.json", {"posts": posts[:10]})
    print(f"posts: {len(posts)}")

if __name__ == "__main__":
    ok = True
    for fn in (update_videos, update_blog):
        try:
            fn()
        except Exception as ex:
            ok = False
            print(f"{fn.__name__} failed: {ex}", file=sys.stderr)
    sys.exit(0 if ok else 1)
