"""生成详情图与视频索引。运行前安装 Pillow、opencv-python。"""

import json
import math
import re
import zipfile
from pathlib import Path

import cv2
from PIL import Image, ImageStat


SITE = Path(__file__).resolve().parents[1]
ARCHIVE = SITE.parent / "作品集.zip"
MEDIA = SITE / "media"
SINGLES = {
    "ui图标2": "icon-2",
    "ui毛玻璃图标1": "icon-3",
    "图标icon": "icon-1",
    "包装设计终版": "serum-flat",
    "护手霜包装": "twg",
    "护手霜包装设计 1": "twg-flat-1",
    "护手霜包装设计ai 2": "twg-flat-2",
    "网页情绪板，规范": "tea-mood",
    "网页栅格系统": "tea-grid",
    "网页流程框架": "tea-flow",
    "设计目标": "cocon-goal",
    "详情页": "cocon",
    "详情页情绪版": "cocon-mood",
}
SERIES = {
    "三折页平面图": "cake-flat",
    "三折页效果图": "cake",
    "包装效果图": "serum",
    "包装设计": "serum-study",
    "字体设计": "font",
    "平板网页低保真": "tea-tablet-wire",
    "平板网页高保真": "tea-tablet",
    "海报设计": "poster",
    "网页低保真": "tea-desktop-wire",
    "网页手机端": "tea-phone",
    "网页高保真": "tea-desktop",
    "诊易捷": "clinic",
}


def alias(source):
    stem = Path(source).stem.rstrip()
    if stem in SINGLES:
        return SINGLES[stem]
    prefix, index = re.fullmatch(r"(.+?)(\d*)", stem).groups()
    return f"{SERIES[prefix]}-{index or 1}"


def tiles(image, key):
    """优先在色差小的空白行切片，整张等比缩放后再切，避免接缝失配。"""
    w, h = image.size
    if not key.startswith(("tea-", "clinic-", "twg", "cocon")) or h <= 2850:
        yield key, image
        return
    count = math.ceil(h / 2200)
    preview = image.resize((64, h), Image.Resampling.BOX)
    y = 0
    for number in range(1, count + 1):
        end = h
        if number < count:
            target = round(h * number / count)

            def score(row):
                band = preview.crop((0, row - 2, 64, row + 2))
                return sum(ImageStat.Stat(band).stddev) + 0.02 * abs(target - row)

            end = min(range(target - 128, target + 129, 4), key=score)
        yield f"{key}-{number:02d}", image.crop((0, y, w, end))
        y = end


def item(file, image):
    return {"file": file, "width": image.width, "height": image.height}


def export_image(stream, key):
    image = Image.open(stream)
    # 白盒刀版保留透明边界，折页摄影按白色背景还原边缘。
    if image.mode == "RGBA" and not key.startswith("twg-flat"):
        if key.startswith("cake-"):
            matte = Image.new("RGB", image.size, "white")
            matte.paste(image, mask=image.getchannel("A"))
            image = matte
        else:
            assert image.getextrema()[3] == (255, 255), key
            image = image.convert("RGB")
    limit = 1600 if key.startswith("tea-tablet") else 2000
    if image.width > limit:
        image = image.resize((limit, round(image.height * limit / image.width)),
                             Image.Resampling.LANCZOS)
    quality = 88 if key.startswith(("tea-", "cake-", "serum-", "poster-")) else 91
    monochrome = key.startswith("font-") and key not in {"font-1", "font-2"}
    lossless = monochrome or key.startswith(("twg-flat", "serum-flat")) or "-wire-" in key
    output = []
    for name, tile in tiles(image, key):
        file = name + ".webp"
        tile.save(MEDIA / file, quality=quality, lossless=lossless, method=4)
        output.append(item(file, tile))
    return output


def export_video(stream):
    video = MEDIA / "clinic.mp4"
    video.write_bytes(stream.read())
    capture = cv2.VideoCapture(str(video))
    try:
        capture.set(cv2.CAP_PROP_POS_MSEC, 32000)
        ok, frame = capture.read()
        if not ok:
            raise RuntimeError("无法读取视频预览帧")
    finally:
        capture.release()
    image = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
    image.save(MEDIA / "clinic-still.webp", quality=93)
    return [item(video.name, image), item("clinic-still.webp", image)]


def main():
    MEDIA.mkdir(exist_ok=True)
    index = {}
    with zipfile.ZipFile(ARCHIVE, metadata_encoding="gbk") as archive:
        for file in archive.namelist():
            if not file.startswith("材料/") or not file.endswith((".jpg", ".png", ".mp4")):
                continue
            source = Path(file).name
            with archive.open(file) as stream:
                index[source] = (export_video(stream) if source.endswith(".mp4")
                                 else export_image(stream, alias(source)))
            print(source, len(index[source]), flush=True)
    files = [part["file"] for parts in index.values() for part in parts]
    assert len(set(files)) == len(files)
    manifest = Path(__file__).with_suffix(".json")
    manifest.write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(len(files), "files,", sum((MEDIA / f).stat().st_size for f in files), "bytes")


if __name__ == "__main__":
    main()
