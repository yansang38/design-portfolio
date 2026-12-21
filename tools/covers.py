"""按最终展示比例提取封面、静态首屏和三维场景共用的图像。"""
import json
from zipfile import ZipFile
from pathlib import Path
from PIL import Image, ImageOps

site = Path(__file__).resolve().parents[1]
media = site / 'media'
archive = ZipFile(site.parent / '作品集.zip', metadata_encoding='gbk')
mapping = {}

def source(name):
    im = Image.open(archive.open('材料/' + name))
    if 'A' in im.getbands():
        white = Image.new('RGB', im.size, 'white')
        white.paste(im, mask=im.getchannel('A'))
        return white
    return im.convert('RGB')

def export(im, key, name, width, quality=88):
    im.thumbnail((width, 3000), Image.Resampling.LANCZOS)
    file = key + '.webp'
    im.save(media / file, method=6, quality=quality)
    mapping[file] = [name, *im.size]

def cover(name, key, ratio=None, y=None, focus=(.5,.5), texture=True):
    im = source(name)
    if y:
        im = im.crop((0, y[0], im.width, y[1]))
    if ratio:
        w = min(1440, im.width, int(im.height * ratio))
        im = ImageOps.fit(im,(w,round(w/ratio)),centering=focus,method=Image.Resampling.LANCZOS)
    export(im, 'cover-'+key, name, 1440)
    if texture:
        export(im,'tex-'+key,name,768,85)

cover('诊易捷16.png','clinic',1)
cover('包装效果图2.jpg','serum',1)
# 手机茶园主视觉在第1560行结束。画廊保留题字，详情另用完整首图。
cover('网页手机端1.png','tea',4/3,(0,1560),(.5,.44))
cover('网页手机端1.png','tea-full',y=(0,1560),texture=False)
cover('三折页效果图.png','cake',4/3)
cover('护手霜包装.png','twg',4/3,(6,1436),texture=False)
cover('详情页.png','cocon',y=(390,1090),texture=False)
export(source('详情页.png').crop((0,390,756,1090)),'tex-cocon','详情页.png',600)
cover('字体设计3.jpg','fonts',4/3,texture=False)
cover('图标icon.png','icons',4/3,texture=False)
# 两张系列海报直接并排展示，瓶身与果片处于同一水平线。
juice = Image.new('RGB',(1500,1125))
for i, n in enumerate((11,12)):
    juice.paste(source(f'海报设计{n}.png').crop((0,260,750,1385)),(750*i,0))
export(juice,'cover-posters','海报设计11.png、海报设计12.png',1440)
for n in (5,11,12,13,14):
    name = f'海报设计{n}.' + ('jpg' if n==5 else 'png')
    export(source(name),f'tex-poster-{n}',name,416,84)
export(source('字体设计10.png'),'tex-type','字体设计10.png',640)
for n,r in [(8,.8),(4,1.4)]:
    name = f'字体设计{n}.jpg'
    im = source(name)
    export(ImageOps.fit(im,(800,round(800/r)), method=Image.Resampling.LANCZOS),f'about-{n}',name,800,94)
for n in (19,33,20,28,25,21):
    for stem in ([f'anle-{n}', 'cover-anle','tex-anle'] if n==19 else [f'anle-{n}']):
        file = f'{stem}.webp'
        mapping[file] = [f'品牌设计.pdf 第{n}页', *Image.open(media/file).size]
Path(__file__).with_suffix('.json').write_text(json.dumps(mapping,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
