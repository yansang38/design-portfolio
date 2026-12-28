"""在构建后运行 python tools/audit.py，验收静态页面、相对链接与作品素材。"""

import json
import posixpath
import sys
from functools import cache
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


SITE = Path(__file__).resolve().parents[1]
FEATURED = ["clinic", "anle", "tea", "serum", "cake"]
SERIES = {"posters": 17, "fonts": 10, "icons": 3}
PROJECTS = [*FEATURED, "twg", "cocon", *SERIES]
VOID = set("area base br col embed hr img input link meta param source track wbr".split())
SOURCES = {
    "clinic": ("诊易捷",),
    "serum": ("包装",),
    "tea": ("网页", "平板网页"),
    "cake": ("三折页",),
    "twg": ("护手霜",),
    "cocon": ("详情页", "设计目标"),
    "posters": ("海报设计",),
    "fonts": ("字体设计",),
    "icons": ("图标", "ui"),
}


@cache
def children(directory):
    # Windows 默认不区分大小写，部署到 GitHub Pages 前逐层核对真实拼写。
    return {entry.name for entry in directory.iterdir()} if directory.is_dir() else set()


def exists(path):
    current = SITE
    for name in path.split("/"):
        if name not in children(current):
            return False
        current = current / name
    return current.is_file() and current.stat().st_size > 0


class Page(HTMLParser):
    def __init__(self, name, errors):
        super().__init__()
        self.name = name
        self.errors = errors
        self.stack = []
        self.ids = set()
        self.fragments = []
        self.featured = []
        self.cards = []
        self.images = []
        self.zoom = []
        self.first_slice = False
        self.video = []
        self.posters = []

    def error(self, text):
        self.errors.append(f"{self.name} 第 {self.getpos()[0]} 行，{text}")

    def local(self, ref):
        if not ref:
            self.error("本地链接或资源地址为空")
            return None
        url = urlsplit(ref)
        if url.scheme or url.netloc:
            return None
        path = unquote(url.path)
        if path.startswith("/") or "\\" in path:
            self.error(f"请使用相对路径 {ref}")
            return None
        if path.endswith("/"):
            path += "index.html"
        target = posixpath.normpath(path) if path else self.name
        if not exists(target):
            self.error(f"文件不存在、为空或大小写不符 {ref}")
        if url.fragment and target.endswith(".html"):
            self.fragments.append((target, unquote(url.fragment)))
        return target

    def handle_starttag(self, tag, attrs):
        attrs = {key: (value or "").strip() for key, value in attrs}
        classes = set(attrs.get("class", "").split())
        anchor = attrs.get("id")
        if anchor:
            if anchor in self.ids:
                self.error(f"重复的锚点 #{anchor}")
            self.ids.add(anchor)
        flags = self.stack[-1][1].copy() if self.stack else set()
        flags.update(classes & {"card", "zoom"})
        if "zoom" in classes:
            self.first_slice = True
        if anchor == "works":
            flags.add("#works")
        if tag == "video":
            flags.add("video")
        if tag not in VOID:
            self.stack.append((tag, flags))

        refs = {key: self.local(attrs[key]) for key in ("src", "href", "poster", "data-src")
                if key in attrs}
        if tag == "meta" and attrs.get("property") == "og:image":
            self.local(attrs.get("content"))
        for candidate in attrs.get("srcset", "").split(","):
            if candidate.strip():
                self.local(candidate.split()[0])
        src = refs.get("src") or refs.get("data-src")
        if tag == "a":
            href = refs.get("href")
            if "#works" in flags and href != "works.html":
                self.featured.append(href)
            if "card" in flags:
                self.cards.append(href)
        if tag == "img":
            if "alt" not in attrs:
                self.error(f"图片缺少 alt 属性 {src}")
            if "zoom" in flags:
                # 同一作品的后续切片应允许空替代文字，避免读屏器重复朗读。
                if self.first_slice and not attrs.get("alt"):
                    self.error(f"可放大的作品缺少说明 {src}")
                self.first_slice = False
                self.zoom.append(src)
            if src:
                self.images.append(src)
        if tag == "video":
            if "controls" not in attrs or not refs.get("poster"):
                self.error("视频应提供 controls 与 poster")
            self.posters.append(refs.get("poster"))
        if "video" in flags and tag in ("video", "source") and src:
            self.video.append(src)

    def handle_endtag(self, tag):
        for i in reversed(range(len(self.stack))):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break


def check_media(pages, errors):
    media = json.loads(Path(__file__).with_name("media.json").read_text(encoding="utf-8"))
    if len(media) != 94:
        errors.append(f"原稿清单应有 94 项，实际 {len(media)} 项")
    for source, parts in media.items():
        project = next((key for key, prefixes in SOURCES.items() if source.startswith(prefixes)), None)
        if not project or not parts:
            errors.append(f"缺少项目映射或资源 {source}")
            continue
        page = pages[project + ".html"]
        files = ["media/" + part["file"] for part in parts]
        if source.endswith(".mp4"):
            if page.video != files[:1] or page.posters != files[1:]:
                errors.append(f"{page.name} 视频或预览图引用有误")
            continue
        images = page.zoom if project in SERIES else page.images
        missing = [file for file in files if file not in images]
        if missing:
            errors.append(f"{page.name} 缺少 {source} 的 {', '.join(missing)}")
        elif len(parts) > 1:
            start = images.index(files[0])
            if images[start:start + len(parts)] != files:
                errors.append(f"{page.name} 的 {source} 切片顺序不连续")
    for number in (19, 33, 20, 28, 25, 21):
        if f"media/anle-{number}.webp" not in pages["anle.html"].images:
            errors.append(f"anle.html 缺少品牌手册第 {number} 页作品")


def main():
    errors = []
    pages = {}
    for key in ["index", "works", *PROJECTS]:
        name = key + ".html"
        if not exists(name):
            errors.append(f"尚未生成 {name}")
            continue
        page = pages[name] = Page(name, errors)
        page.feed((SITE / name).read_text(encoding="utf-8"))
        page.close()
    for page in pages.values():
        for target, fragment in page.fragments:
            if target not in pages or fragment not in pages[target].ids:
                errors.append(f"{page.name} 指向无效锚点 {target}#{fragment}")
    if len(pages) == len(PROJECTS) + 2:
        if pages["index.html"].featured != [name + ".html" for name in FEATURED]:
            errors.append("首页 #works 的五个精选链接数量、项目或顺序有误")
        cards = pages["works.html"].cards
        if len(cards) != len(PROJECTS) or set(cards) != {p + ".html" for p in PROJECTS}:
            errors.append("全部作品的 .card 应一一链接十个不同的项目")
        for project, count in SERIES.items():
            page = pages[project + ".html"]
            if len(page.zoom) != count:
                errors.append(f"{page.name} 的 .zoom 内应有 {count} 张图，实际 {len(page.zoom)} 张")
        check_media(pages, errors)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print("验收通过。12 页，首页精选 5 项，全部作品 10 项，海报 17 张、字体 10 张、图标 3 张。")
    print("相对链接、锚点、图片替代文字、原稿与切片、品牌手册选图、视频及预览均已核对。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
