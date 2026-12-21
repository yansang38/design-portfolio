"""从《品牌设计》手册的原始嵌入照片生成网站图片。需要 Python 3.11+、Pillow 和 pypdf。"""

from io import BytesIO
from pathlib import Path
from shutil import copyfileobj
from tempfile import TemporaryFile
from zipfile import ZipFile

from PIL import Image
from pypdf import PdfReader


SITE = Path(__file__).resolve().parents[1]
ARCHIVE = SITE.parent / "作品集.zip"
WORK = SITE.parent / ".work" / "anle"
MEDIA = SITE / "media"
PAGES = {19: "香薰罐", 33: "纸面字标", 20: "喷雾", 28: "包装盒", 25: "三联海报", 21: "店招"}


def export(photo, stem, width, quality):
    height = round(width * photo.height / photo.width)
    out = photo.resize((width, height), Image.Resampling.LANCZOS)
    out.save(MEDIA / f"{stem}.webp", quality=quality, method=6)


def main():
    WORK.mkdir(parents=True, exist_ok=True)
    MEDIA.mkdir(parents=True, exist_ok=True)
    with ZipFile(ARCHIVE, metadata_encoding="gbk") as bundle, TemporaryFile(dir=WORK) as pdf:
        # 只取这本手册，避免在压缩包中反复跳读大文件。
        with bundle.open("材料/品牌设计.pdf") as source:
            copyfileobj(source, pdf)
        pdf.seek(0)
        manual = PdfReader(pdf)
        for page, title in PAGES.items():
            # 六页的右侧作品均为独立 RGB 照片。直接提取原图，不包含页眉、说明和页边。
            image = manual.pages[page - 1]["/Resources"]["/XObject"]["/Im0"]
            if image["/Filter"] != "/DCTDecode" or image["/ColorSpace"] != "/DeviceRGB":
                raise ValueError(f"第 {page} 页的{title}已变更，请重新核对图像格式。")
            with Image.open(BytesIO(image.get_data())) as photo:
                export(photo, f"anle-{page}", 2400, 91)
                if page == 19:
                    export(photo, "cover-anle", 1500, 88)
                    export(photo, "tex-anle", 768, 85)


if __name__ == "__main__":
    main()
