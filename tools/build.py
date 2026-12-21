"""从共用作品清单生成支持子路径和本地打开的独立页面。"""
from pathlib import Path
import json
from html import escape

ROOT = Path(__file__).resolve().parents[1]
def data(name):
    return json.loads((ROOT/'tools'/f'{name}.json').read_text(encoding='utf8'))

originals = data('media')
special = data('covers')
images = {}
for name, items in originals.items():
    key = items[0]['file'].split('.')[0]
    if len(items)>1 and name.endswith(('.png','.jpg')):
        key = key.rsplit('-',1)[0]
    images[key] = items
for file,(source,w,h) in special.items():
    images[file[:-5]] = [dict(file=file,width=w,height=h)]

# 顺序也决定详情页前后导航。首页只取前五项。
cats = ['全部','界面','品牌与包装','平面','字体与图标']
projects = {
    'clinic': ('诊易捷',1,'蓝白色的诊易捷手机界面阵列','挂号、问诊和购药都放在首页。常用入口配上图形和中文名称，方便不同年龄的人辨认。'),
    'serum': ('熊果苷精华包装',2,'浅绿色的 SIGEOI 精华纸盒与悬浮的白色球体','我把 SIGEOI 品牌名、品名和一滴精华放在盒子正面，把需要仔细阅读的成分和使用说明留在背面。'),
    'anle': ('ANLE 香薰',2,'硬光下的黑色香薰罐、白蜡与枯木','我把香气舒展的弧线藏进字母 A，再把这个标志放到香薰罐、包装和店招上。'),
    'tea': ('浙茶官网',1,'茶字与起伏的绿色茶田','我把茶园留给首页第一屏，再把企业信息、产品与资讯分开，让访客能顺着导航找到需要的内容。'),
    'cake': ('蛋糕三折页',3,'折起的夏日限定蛋糕宣传页','翻开折页，先看到夏日限定，再看到常年热卖的蛋糕。每款蛋糕旁边放一张分层图，方便对照口味和配料。'),
    'twg': ('护手霜包装',2,'白色的 TWG 纸盒与黑色植物剪影','我给两款 TWG 护手霜各画了一枝植物。两只盒子并排放时，靠枝叶的轮廓就能区分。'),
    'cocon': ('COCON 精华详情页',3,'白色精华瓶、花朵与米色光影','我用米色衬托白色瓶身，让花影留在画面边缘。访客先看到产品特写，再往下读配方和使用方法。'),
    'posters': ('海报设计',3,'柠檬与草莓果汁系列海报','我把切开的水果嵌进瓶身，让人隔着一段距离，也能从颜色和果肉辨认口味。'),
    'fonts': ('字体设计',4,'决胜时刻的黑白字形','我把“似水流年”里的竖画弯成水纹，四个字排在一起，笔画之间也有了起伏。'),
    'icons': ('图标设计',4,'由不同色块构成的界面图标','我把同组图标放在大小相同的方格里，逐个调整图形的留白，让它们并排时看起来一样重。')
}
ids = list(projects)
series = {
    'posters': [[11,12],[7,8,9],[1,2,10],[13,14],[5,16,17],[4,3,6,15]],
    'fonts': [[3,4],[8,9,10],[1,2],[5,6,7]],
    'icons': [[1],[2,3]]
}
poster_titles = ['平板电脑与跃出屏幕的鲸鱼','充电线与蓝色光影','音乐年度报告','五一福利活动','绿色精华与水滴','幸运转盘活动','夺金时刻','决胜赛场','喜迎奥运','护肤科技与蓝色光束','黄色柠檬汁','红色草莓汁','逃离城市夏日生活节','绿色香蕉与盆友主题','红包活动','暖阳中的植物精华','水珠中的清凉精华']
clinic_titles = ['诊易捷启动画面','产品背景与定位','用户调研、人物画像与竞品对照','应用图标','颜色与字体规范','功能结构图','主要页面线框图','首页、问诊、购药、消息和个人页面','首页功能入口与页面细节','启动与登录','登录方式与手机验证','引导页插画','验证码与账号登录','首页布局与分类入口','两组功能图标','蓝白色的诊易捷手机界面阵列']
tea_pages = ['首页','企业简介','资讯','茶与生活','联系我们']
devices = [('电脑','desktop'),('平板','tablet'),('手机','phone')]

def img(item, alt='', eager=False, extra=''):
    return (f'<img src="media/{item["file"]}" width="{item["width"]}" height="{item["height"]}" '
            f'alt="{escape(alt)}" loading="{"eager" if eager else "lazy"}" decoding="async" {extra}>')

def photo(key, alt, first=False, cls=''):
    parts=images[key]
    content=''.join(img(part,alt if i==0 else '',first and i==0) for i,part in enumerate(parts))
    return f'<button class="zoom {cls}" aria-label="放大{alt}" type="button">{content}</button>'

def card(key):
    title,cat,alt,_=projects[key]
    content=img(images['cover-'+key][0],alt,ids.index(key)<2)
    return f'<a class="card {key}" data-category="{cat}" href="{key}.html"><span class="frame">{content}</span><span class="caption">{title}</span></a>'

def render(key,body):
    home=key=='index'
    detail=key in projects
    ref='' if home else 'index.html'
    title=(projects[key][0]+' · ' if detail else '全部作品 · ' if not home else '')+'设计作品'
    description=projects[key][3] if detail else '我做界面，也做品牌与包装。这里收录了诊易捷、浙茶官网、ANLE 香薰等设计作品。'
    share='cover-'+(key if detail else 'clinic')+'.webp'
    js='<script defer src="motion.js"></script>' if home else ''
    lightbox="""<dialog id="viewer" aria-label="作品大图">
    <div class="view-bar"><button data-dir="-1">上一张</button><button id="size">放大</button><button data-dir="1">下一张</button><button id="close">关闭</button></div>
    <div class="view-scroll"><div id="picture"></div></div>
    </dialog>""" if detail else ''
    page=f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#000000">
<title>{title}</title>
<meta name="description" content="{description}">
<meta property="og:type" content="website">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:image" content="media/{share}">
<link rel="icon" href="media/tex-type.webp">
<link rel="stylesheet" href="style.css">
<script defer src="site.js"></script>
{js}
</head>
<body id="top" class="{'home' if home else 'detail' if detail else 'archive'}">
<a href="#main" class="skip">跳到主要内容</a>
<nav class="nav" aria-label="主导航"><a href="{ref}#top">首页</a><div><a href="{ref}#works">作品</a><a href="{ref}#about">关于</a></div></nav>
<main id="main">
{body}
</main>
{lightbox}
</body>
</html>
"""
    (ROOT/(key+'.html')).write_text(page,encoding='utf-8')

def home():
    still=''.join(img(images['tex-'+key][0],'',True,f'class="sheet s{i}"') for i,key in enumerate(ids[:4]+['poster-12']))
    cards=''.join(card(k) for k in ids[:5])
    return f"""
<section class="stage" aria-label="设计作品">
  <div class="pin">
    <div class="intro"><h1>设计作品</h1><p>我做界面，也做品牌与包装。</p></div>
    <div class="still" aria-hidden="true">{still}</div>
    <div id="scene" aria-hidden="true"></div>
  </div>
</section>
<section id="works" class="grid selected" tabindex="-1" aria-label="精选作品">{cards}</section>
<div class="see-all"><a href="works.html">全部作品 ↗</a></div>
<section id="about" class="split" tabindex="-1">
  <h2>关于我</h2>
  <div class="bio"><p>我做界面和视觉设计。做诊易捷时，我会想，第一次用它的人，能不能一眼找到挂号入口。</p>
  <p>做包装时，我把同样的问题放到纸盒上。拿起盒子，第一眼看见什么，翻到背面，又能读到什么。</p>
  <div class="glyphs">{img(images['about-8'][0],'纵向排列的黑色字形')}{img(images['about-4'][0],'似水流年的横向字形')}</div></div>
</section>
<footer><a href="#top">回到顶部</a></footer>"""

def archive():
    buttons=''.join(f'<button data-filter="{i}" aria-pressed="{str(i==0).lower()}">{c}</button>' for i,c in enumerate(cats))
    return f"""<header class="split listing"><h1>全部作品</h1><div class="filters" role="group" aria-label="按分类筛选">{buttons}</div></header>
<section class="grid collection" aria-label="所有项目">{''.join(card(k) for k in ids)}</section>
<footer><a href="#top">回到顶部</a></footer>"""

def fold(label,content,opened=False):
    return '<details'+(' open' if opened else '')+'><summary>'+label+'</summary><div class="stack">'+content+'</div></details>'

def tea_set(n,wire=False):
    label=tea_pages[n-1]
    btns,panels='', ''
    for i,(name,slug) in enumerate(devices[:2 if wire else 3]):
        btns+=f'<button type="button" aria-pressed="{str(i==0).lower()}">{name}</button>'
        key='tea-'+slug+('-wire' if wire else '')+'-'+str(n)
        panels+='<div class="device '+slug+'">'+photo(key,f'{label}{name}版'+('线框稿' if wire else '设计稿'))+'</div>'
    return f'<section class="comparison"><div class="switch"><h2>{label}</h2><div role="group" aria-label="切换{label}画面宽度">{btns}</div></div>{panels}</section>'

def row(k,nums,eager):
    pieces=''
    for n in nums:
        key=k[:-1]+'-'+str(n)
        alt=poster_titles[n-1] if k=='posters' else ['彩色应用图标','界面功能图标','半透明质感图标'][n-1] if k=='icons' else '字体设计第'+str(n)+'幅'
        pieces+=photo(key,alt,eager)
    return f'<div class="row {k} count-{len(nums)}">{pieces}</div>'

def detail(key):
    title,cat,alt,copy=projects[key]
    title=' '.join(f'<span>{word}</span>' for word in title.split())
    heading=f'<header class="split statement"><h1>{title}</h1><p>{copy}</p></header>'
    if key in series:
        rows=series[key]
        lead=row(key,rows[0],True)
        rest=''.join(row(key,ns,False) for ns in rows[1:])
    elif key=='clinic':
        def clinic(n):
            return photo(f'clinic-{n}',clinic_titles[n-1],n==16)
        lead=clinic(16)
        video,still=images['clinic']
        film=f'<video controls playsinline preload="none" width="{video["width"]}" height="{video["height"]}" poster="media/{still["file"]}" src="media/{video["file"]}" aria-label="诊易捷界面动效演示"></video>'
        rest=clinic(8)+film+''.join(clinic(n) for n in [3,6,7,9,14])+fold('更多原稿',''.join(clinic(n) for n in [1,2,4,5,10,11,12,13,15]))
    elif key=='tea':
        lead=photo('cover-tea-full',alt,True,'tea-hero')
        rest=tea_set(1)+fold('其他页面',''.join(tea_set(n) for n in range(2,6)))
        rest+=fold('设计过程',photo('tea-flow','网页流程框架')+photo('tea-grid','网页栅格系统')+photo('tea-mood','情绪板与设计规范')+''.join(tea_set(n,True) for n in range(1,6)))
    elif key=='anle':
        lead=photo('anle-19',alt,True)
        rest=''.join(photo(f'anle-{n}','ANLE '+label) for n,label in [(33,'纸面字标'),(20,'喷雾瓶'),(28,'米白色包装盒'),(25,'三联海报'),(21,'店铺招牌')])
    elif key=='serum':
        lead=photo('serum-2',alt,True)
        rest=photo('serum-3','成组排列的精华盒')+photo('serum-4','精华纸盒正反面')+photo('serum-flat','精华纸盒展开稿',False,'narrow')
        rest+=fold('设计过程',photo('serum-1','精华纸盒效果图')+''.join(photo(f'serum-study-{n}',f'包装设计过程第{n}幅') for n in range(1,5)))
    elif key=='twg':
        lead=photo('cover-twg',alt,True)
        rest=photo('twg','植物图案与护手霜包装设计稿',False,'reading')+'<div class="row white">'+photo('twg-flat-1','第一款植物图案展开稿')+photo('twg-flat-2','第二款植物图案展开稿')+'</div>'
    elif key=='cake':
        lead=photo('cake-1',alt,True)
        rest=photo('cake-2','打开的折页')+photo('cake-flat-1','折页外页')+photo('cake-flat-2','折页内页')
    elif key=='cocon':
        lead=photo('cover-cocon',alt,True,'cocon-hero')
        rest=photo('cocon','精华详情页完整长图',False,'narrow')+fold('设计过程',photo('cocon-mood','精华详情页情绪板')+photo('cocon-goal','精华详情页设计目标'))
    i=ids.index(key)
    nav=f'<nav class="end" aria-label="浏览其他作品"><a href="{ids[i-1]}.html">上一个作品</a><a href="works.html" data-list>全部作品</a><a href="{ids[(i+1)%len(ids)]}.html">下一个作品</a></nav>'
    return f'<article class="project {key}"><div class="lead">{lead}</div>{heading}<div class="stack">{rest}</div></article>{nav}'

render('index',home())
render('works',archive())
for key in projects:
    render(key,detail(key))
