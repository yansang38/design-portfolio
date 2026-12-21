(() => {
  const all = (q, el = document) => Array.from(el.querySelectorAll(q));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const filters = all('[data-filter]');
  const cards = all('.collection .card');
  const cache = 'design-list';
  function saveList() {
    const filter = document.querySelector('[data-filter][aria-pressed=true]').dataset.filter;
    const state = { filter, y: scrollY };
    history.replaceState(state, '');
    try { sessionStorage.setItem(cache, JSON.stringify(state)); } catch {}
  }
  if (filters.length) {
    function select(category, animate) {
      const before = cards.map(card => card.getBoundingClientRect());
      filters.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === category)));
      cards.forEach(card => {
        card.getAnimations().forEach(a => a.cancel());
        card.hidden = category !== '0' && card.dataset.category !== category;
      });
      if (animate && !reduced.matches) cards.forEach((card, i) => {
        if (card.hidden) return;
        const from = before[i], to = card.getBoundingClientRect();
        const start = from.width ? {transform:'translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px)'} :
          {opacity:0,transform:'translateY(14px)'};
        card.animate([start,{opacity:1,transform:'none'}], {duration:440,easing:'cubic-bezier(.2,.75,.2,1)'});
      });
    }
    filters.forEach(b => b.addEventListener('click', () => {
      select(b.dataset.filter, true);
      saveList();
    }));
    let saved = history.state;
    if (!saved && location.search === '?return') {
      try { saved = JSON.parse(sessionStorage.getItem(cache)); } catch {}
    }
    if (saved && filters[saved.filter]) {
      select(saved.filter, false);
      scrollTo(0,saved.y);
    }
    cards.forEach(a => a.addEventListener('click',saveList));
    addEventListener('pagehide',saveList);
  }
  const listLink = document.querySelector('[data-list]');
  if (listLink) {
    try {
      if (sessionStorage.getItem(cache)) listLink.href = 'works.html?return';
    } catch {}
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
