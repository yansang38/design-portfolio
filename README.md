# 设计作品

个人作品集，收录界面、品牌与包装、平面、字体与图标四类设计。

[浏览网站](https://yansang38.github.io/design-portfolio/) · [查看全部作品](https://yansang38.github.io/design-portfolio/works.html)

## 本地浏览

使用浏览器打开 `index.html`，或在仓库目录执行 `python -m http.server 4827 --bind 127.0.0.1`，访问 `http://127.0.0.1:4827/`。所有页面、视频和字体作品均可独立访问。网站通过 GitHub Pages 从 main 分支的根目录直接发布。

## 更新作品

- 修改 `tools/build.py` 中的项目清单、顺序、介绍和页面结构，再执行 `python tools/build.py`。样式在 `style.css`，分类筛选、设备选择和图片查看器在 `site.js`。
- `tools/motion.js` 使用 Three.js 的透视相机与 CSS3DRenderer。重新打包时先执行 `npm install`，再执行 `npm run motion`。日常预览无需安装依赖。
- `tools/media.json` 按原稿名列出各张详情图及切片，`tools/covers.json` 记录封面、手册照片和三维贴图的来源及尺寸。项目与原稿的对应关系见 `tools/audit.py`。
- 如需从原始素材重新导出，在仓库上一级放置原始压缩包，使用 Python 3.11 或更高版本安装 Pillow、opencv-python、pypdf 后，依次运行 `python tools/media.py`、`python tools/anle.py`、`python tools/covers.py` 和 `python tools/build.py`。公开仓库仅包含网页版素材。
- 运行 `python tools/audit.py` 核对链接、锚点、作品数量及原稿对应关系。

作品及图稿的权利归相应权利人所有。Three.js 许可见 [THREE-LICENSE.txt](THREE-LICENSE.txt)。
