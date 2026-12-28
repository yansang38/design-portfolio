(() => {
  const all = (q, el = document) => Array.from(el.querySelectorAll(q));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const about = document.getElementById('about');
  const query = new URLSearchParams(location.search);
  // 详情仍使用独立链接。下一页从被选中的作品位置展开。
  document.addEventListener('click',e=>{
    if(e.defaultPrevented || reduced.matches || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
    const link=e.target.closest('.slide,.card,.edges a,.end a:not([data-list])');
    if(!link)return;
    const bounds=link.getBoundingClientRect();
    const side=link.closest('.detail');
    const x=side?(link.matches('.prev,.end a:first-child')?-.65:.65):(bounds.left+bounds.width/2)/innerWidth-.5;
    const y=side?0:(bounds.top+bounds.height/2)/innerHeight-.5;
    const size=side ? .85 : Math.max(.46,Math.min(.93,bounds.width/innerWidth));
    try {sessionStorage.setItem('opening',JSON.stringify({url:link.href,x,y,size,time:Date.now()}))} catch {}
  });
  if (about) {
    const toggle = document.querySelector('.controls .info');
    let dispose;
    function present() {
      if (about.open) return;
      about.showModal();
      toggle.setAttribute('aria-expanded','true');
      dispose = window.profileGlass?.(about.querySelector('canvas'));
    }
    toggle.onclick = present;
    about.querySelector('button').onclick = () => about.close();
    about.addEventListener('click', e => {
      if (e.target === about) about.close();
    });
    about.addEventListener('close', () => {
      toggle.setAttribute('aria-expanded','false');
      dispose?.();
      if (location.hash === '#about') history.replaceState(history.state, '', location.pathname + location.search);
    });
    if (location.hash === '#about') present();
    addEventListener('hashchange',() => {
      if (location.hash === '#about') present();
      else if (about.open) about.close();
    });
  }
  const share = document.getElementById('share');
  if (share) {
    const copy = document.getElementById('copy');
    const field = copy.querySelector('input');
    let timer;
    copy.querySelector('button').onclick = () => copy.close();
    share.setAttribute('aria-live','polite');
    share.setAttribute('aria-label','分享作品集');
    share.onclick = async () => {
      const url = location.protocol === 'file:' ? 'https://yansang38.github.io/design-portfolio/' : new URL('./', location.href).href;
      try {
        await navigator.clipboard.writeText(url);
        clearTimeout(timer);
        share.textContent = '链接已复制';
        timer = setTimeout(() => share.textContent = '分享',1900);
      } catch {
        field.value = url;
        copy.showModal();
        field.select();
      }
    };
  }

  // 项目索引按排版的实际换行决定分隔点，整行项目名始终可点击。
  const collection = document.querySelector('.collection');
  if (collection) {
    const filters = all('[data-filter]');
    const list = all('.card',collection);
    const menu = document.getElementById('categories');
    const toggle = document.getElementById('filter');
    const preview = document.querySelector('.preview');
    const mouse = matchMedia('(hover:hover) and (pointer:fine)');
    function separators() {
      let y = -1;
      for (const card of list) {
        if (card.hidden) continue;
        const row = card.offsetTop;
        card.classList.toggle('line-start', row !== y);
        y = row;
      }
    }
    function expand(open) {
      menu.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? '关闭' : (filters.find(b => b.ariaPressed==='true' && b.dataset.filter!=='0')?.textContent || '分类');
    }
    function select(category, animate) {
      const old = list.map(el => el.getBoundingClientRect());
      filters.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === category)));
      const params = category === '0' ? '' : '&category='+category;
      list.forEach(card => {
        card.getAnimations().forEach(a => a.cancel());
        card.hidden = category !== '0' && card.dataset.category !== category;
        card.href = card.getAttribute('href').split('?')[0]+'?from=all'+params;
      });
      separators();
      expand(false);
      if (animate) {
        history.replaceState(null, '', category === '0' ? 'works.html' : 'works.html?category='+category);
        if (!reduced.matches) list.forEach((card,i) => {
          if (card.hidden) return;
          const from=old[i], to=card.getBoundingClientRect();
          const frame=from.width ? { transform:'translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px)' } :
            { opacity:0, transform:'translateY(12px)' };
          card.animate([frame,{opacity:1,transform:'none'}],{duration:450,easing:'cubic-bezier(.2,.8,.16,1)'});
        });
      }
    }
    filters.forEach(button => button.onclick = () => { select(button.dataset.filter,true);toggle.focus() });
    toggle.onclick = () => {expand(menu.hidden); if (!menu.hidden) menu.querySelector('[aria-pressed="true"]').focus()};
    document.addEventListener('click',e => {
      if (!menu.hidden && !menu.contains(e.target) && e.target!==toggle) expand(false);
    });
    document.addEventListener('keydown',e => {
      if (e.key==='Escape' && !menu.hidden) {expand(false);toggle.focus()}
    });
    const initial=query.get('category');
    select(filters.some(b => b.dataset.filter===initial) ? initial : '0',false);
    new ResizeObserver(separators).observe(collection);
    document.fonts.ready.then(separators);
    list.forEach(card => {
      const im = new Image();
      im.alt = '';
      card.addEventListener('pointerenter',e => {
        if (!mouse.matches || !menu.hidden || reduced.matches) return;
        im.src = card.dataset.src;
        preview.replaceChildren(im);
        preview.classList.add('on');
        im.animate([{transform:'scale(1.12)'},{transform:'none'}],{duration:470,easing:'ease-out'});
      });
      card.addEventListener('pointermove', e => {
        if (!preview.classList.contains('on')) return;
        const w=preview.offsetWidth,h=preview.offsetHeight;
        const x=Math.max(8,Math.min(innerWidth-w-8,e.clientX-w*.5));
        const y=e.clientY>innerHeight*.52 ? e.clientY-h-32 : e.clientY+32;
        preview.style.transform='translate3d('+x+'px,'+y+'px,0)';
      });
      card.addEventListener('pointerleave',()=>preview.classList.remove('on'));
    });
    addEventListener('pagehide',()=>preview.classList.remove('on'));
  }

  const panel = document.querySelector('.project');
  if (panel) {
    try {
      const origin=JSON.parse(sessionStorage.getItem('opening'));
      sessionStorage.removeItem('opening');
      if(origin && origin.url===location.href && Date.now()-origin.time<10000){
        panel.style.setProperty('--from-x',origin.x*100+'vw');
        panel.style.setProperty('--from-y',origin.y*100+'dvh');
        panel.style.setProperty('--from-size',String(origin.size));
        panel.style.setProperty('--tilt',-origin.x*28+'deg');
      }
    } catch {}
    const port = panel.querySelector('.scrollport');
    const close = panel.querySelector('.dismiss');
    const next = document.querySelector('.next');
    const prev = document.querySelector('.prev');
    const slug = location.pathname.split('/').pop().replace('.html','');
    const category=/^[1-4]$/.test(query.get('category')) ? query.get('category') : '';
    const indexURL = 'works.html'+(category?'?category='+category:'');
    const fromAll=query.get('from')==='all';
    const featured=['clinic','anle','tea','serum','cake'];
    close.href = fromAll || !featured.includes(slug) ? indexURL : 'index.html#'+slug;
    close.addEventListener('click', e => {
      if(reduced.matches || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !panel.animate)return;
      e.preventDefault();
      if(panel.classList.contains('closing'))return;
      panel.classList.add('closing');
      const out=panel.animate([{opacity:1,transform:'none'},{opacity:.2,transform:'scale(.78)'}],
        {duration:205,easing:'cubic-bezier(.45,0,.85,.5)',fill:'forwards'});
      out.onfinish=()=>location.assign(close.href);
      addEventListener('pagehide',()=>{out.cancel();panel.classList.remove('closing')},{once:true});
    });
    all('[data-list]').forEach(a => a.href=indexURL);
    if (fromAll) all('.edges a,.end a:not([data-list])').forEach(a=>a.href+='?from=all'+(category?'&category='+category:''));
    const setProgress = () => {
      const range = port.scrollHeight - port.clientHeight;
      panel.style.setProperty('--angle', (range>0?port.scrollTop/range:1)+'turn');
    };
    port.addEventListener('scroll',setProgress,{passive:true});
    new ResizeObserver(setProgress).observe(port.querySelector('.case'));
    document.addEventListener('keydown',e => {
      if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || document.querySelector('dialog[open]') || e.target.closest('video')) return;
      if (e.key==='Escape') close.click();
      if (e.key==='ArrowLeft') prev.click();
      if (e.key==='ArrowRight') next.click();
    });
    let down;
    port.addEventListener('touchstart',e => {
      down = e.touches.length===1 && !e.target.closest('video') ? e.touches[0] : null;
    }, {passive:true});
    port.addEventListener('touchend',e => {
      if (!down || e.touches.length) return;
      const dx=e.changedTouches[0].clientX-down.clientX, dy=e.changedTouches[0].clientY-down.clientY;
      down=null;
      if (Math.abs(dx)>74 && Math.abs(dx)>Math.abs(dy)*2) (dx<0?next:prev).click();
    },{passive:true});
  }
  all('.comparison').forEach(group => {
    const buttons = all('.switch button',group);
    const screens = all('.device',group);
    const select = index => {
      buttons.forEach((b,i) => b.setAttribute('aria-pressed', String(index === i)));
      screens.forEach((panel,i) => panel.hidden = index !== i);
    };
    select(0);
    buttons.forEach((b,i) => b.addEventListener('click', () => select(i)));
  });

  const viewer = document.getElementById('viewer');
  if (!viewer) return;
  const scroll = viewer.querySelector('.view-scroll');
  const picture = document.getElementById('picture');
  const size = document.getElementById('size');
  const directions = all('[data-dir]',viewer);
  let slides, index, ratio, start;
  function fit() {
    picture.style.setProperty('--fit', scroll.clientHeight * ratio + 'px');
  }
  function zoom(large) {
    picture.classList.toggle('enlarged',large);
    size.textContent = large ? '适应屏幕' : '放大';
    scroll.scrollTo((scroll.scrollWidth - scroll.clientWidth)/2, 0);
  }
  function show(i) {
    index = (i + slides.length) % slides.length;
    const source = slides[index];
    const imgs = all('img',source);
    picture.replaceChildren(...imgs.map(im => {
      const item = im.cloneNode();
      item.loading = 'eager';
      return item;
    }));
    const width = Number(imgs[0].getAttribute('width'));
    ratio = width / imgs.reduce((sum,im) => sum + Number(im.getAttribute('height')),0);
    picture.classList.toggle('white',!!source.closest('.white'));
    picture.style.setProperty('--actual',width+'px');
    fit();
    zoom(false);
    directions.forEach(b => b.hidden = slides.length===1);
  }
  all('.zoom').forEach(button => button.addEventListener('click',() => {
    slides = all('.zoom').filter(b => b.getClientRects().length > 0);
    viewer.showModal();
    show(slides.indexOf(button));
    document.getElementById('close').focus();
  }));
  directions.forEach(b => b.addEventListener('click',() => show(index + Number(b.dataset.dir))));
  document.getElementById('close').onclick = () => viewer.close();
  picture.onclick = size.onclick = () => zoom(!picture.classList.contains('enlarged'));
  viewer.addEventListener('keydown',e => {
    if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
      e.preventDefault();
      show(index + (e.key==='ArrowLeft' ? -1 : 1));
    }
  });
  scroll.addEventListener('touchstart', e => {
    start = e.touches.length === 1 && !picture.classList.contains('enlarged') ? e.touches[0] : null;
  },{passive:true});
  scroll.addEventListener('touchend', e => {
    if (!start || e.touches.length) return;
    const dx=e.changedTouches[0].clientX-start.clientX, dy=e.changedTouches[0].clientY-start.clientY;
    if (Math.abs(dx)>56 && Math.abs(dx)>Math.abs(dy)*1.5) show(index + (dx<0 ? 1 : -1));
    start = null;
  });
  addEventListener('resize',() => { if (viewer.open) fit(); });
})();
