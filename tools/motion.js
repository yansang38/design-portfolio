import { PerspectiveCamera, Scene } from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js';

// CSS3DRenderer 让相机和浏览器共用图像解码缓存，落位时保留原来的取景。
const art = [
  ['clinic',1], ['serum',1], ['anle',1.5], ['tea',4/3], ['cake',4/3],
  ['poster-5',416/901], ['poster-11',416/901], ['poster-12',416/901],
  ['poster-13',416/627], ['poster-14',416/554], ['type',640/421], ['cocon',600/556]
];
// 位置以左侧构图正方形为基准，随后是宽度、深度、三个方向的转角。
const origin = [
  [.49,.53,.47,.12,-.09,.21,.14], [.755,.24,.34,.01,.06,-.28,-.17],
  [.72,.82,.38,-.08,-.13,-.19,-.10], [.25,.22,.32,-.15,.12,.26,.22],
  [.46,.38,.21,-.32,0,-.25,.2], [.32,.53,.12,-.29,0,.35,.1],
  [.29,.54,.13,-.4,0,.25,.16], [.177,.65,.19,-.12,.06,.32,.24],
  [.62,.65,.16,-.44,0,-.2,.08], [.51,.52,.17,-.38,0,.3,-.09],
  [.49,.5,.22,-.24,.04,-.4,-.14], [.45,.4,.18,-.37,.05,.26,.09]
];
const order = [0,1,4,5,8,2,10,11,9,3,6,7];
const wall = [[1,1],[2,1],[1,2],[0,1],[2,2],[0,0],[1,0],[3,1],[3,0],[0,2],[2,0],[3,2]];
const smallWall = [[0,1],[1,1],[1,2],[0,0],[1,0],[2,0],[0,2],[2,1]];
const root = document.body;
const stage = document.querySelector('.stage');
const pin = document.querySelector('.pin');
const intro = document.querySelector('.intro');
const gallery = document.querySelector('#works');
const frames = [...gallery.querySelectorAll('.frame')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const compact = matchMedia('(max-width:740px)');
const mix = (a,b,t) => a + (b-a)*t;
const step = (a,b,p) => {
  const t = Math.max(0,Math.min(1,(p-a)/(b-a)));
  return t*t*(3-2*t);
};
const blend = (a,b,p) => a.map((v,k)=>mix(v,b[k],p));

function setup() {
  const renderer = new CSS3DRenderer({element:document.querySelector('#scene')});
  const scene = new Scene(), camera = new PerspectiveCamera(45,1,1,10000);
  const planes = art.map(([id,aspect],i) => {
    const image = new Image();
    image.alt = '';
    image.draggable = false;
    image.style.width = '768px';
    image.style.height = (768/aspect)+'px';
    const mesh = new CSS3DObject(image);
    scene.add(mesh);
    return {mesh,aspect,id};
  });
  let W,H,D,rx,small,ring,entry,targets,span,active=false, tick=0;
  function measure() {
    const enabled = !reduced.matches;
    // resize 触发时 CSS 已经重新布局。用上次的滚动区高度恢复相对位置。
    const previous = active ? span : 0;
    const offset = previous ? previous-scrollY : gallery.getBoundingClientRect().top;
    const jumped = offset<=1;
    const progress = previous ? scrollY/previous : 0;
    active = enabled;
    root.classList.toggle('flow',active);
    if (!active) {
      root.classList.remove('landed');
      intro.removeAttribute('style');
      if (jumped) scrollBy(0,gallery.getBoundingClientRect().top-offset);
      return;
    }
    W = pin.clientWidth;
    H = pin.clientHeight;
    span = stage.offsetHeight - H;
    small = compact.matches;
    D = Math.max(W*1.45,H*1.35);
    rx = Math.min(W*(small?.398:.39),H*.65);
    renderer.setSize(W,H);
    camera.aspect = W/H;
    camera.fov = 360/Math.PI*Math.atan(H/(2*D));
    camera.updateProjectionMatrix();
    const box = document.querySelector('.still').getBoundingClientRect();
    const top = pin.getBoundingClientRect().top;
    ring = order.filter(n => !small || n < 8);
    const base = gallery.getBoundingClientRect().top;
    targets = frames.map(el => {
      const b=el.getBoundingClientRect();
      return [b.x+b.width/2-W/2, H/2-(b.y-base+b.height/2),0,b.width,0,0,0,1];
    });
    entry = planes.map(({mesh,id},i) => {
      if (ring.includes(i) && !mesh.element.hasAttribute('src')) mesh.element.src = 'media/tex-'+id+'.webp';
      const [x,y,w,z,rx,ry,rz] = origin[i];
      const depth = z*box.width, k = 1-depth/D;
      return [(box.left+x*box.width-W/2)*k,(H/2-(box.top-top+y*box.height))*k,depth,
        box.width*w*k,rx,ry,rz,(i<4 || i===7)?1:0];
    });
    if (jumped && Math.abs(base-offset)>1) scrollBy(0,base-offset);
    else if (!jumped && previous && previous!==span) scrollTo(0,progress*span);
    paint(performance.now());
  }
  function paint(t) {
    if (!active) return;
    if (tick) cancelAnimationFrame(tick);
    tick=0;
    const p = Math.min(1,Math.max(0,scrollY/(span-.75)));
    root.classList.toggle('landed',p>=1);
    if (p>=1 || document.hidden) return;
    const fade=step(0,.17,p);
    intro.style.opacity=1-fade;
    intro.style.transform='translateY('+(-H*.1*fade)+'px)';
    const pivot=step(.04,.238,p)*(1-step(.48,.715,p));
    const turn=step(.18,.505,p);
    const theta=(small?.58:.435)*pivot;
    const travel=D*(1+.055*pivot);
    camera.position.set(0,Math.sin(theta)*travel,Math.cos(theta)*travel);
    camera.lookAt(0,0,0);
    const spacing=2*Math.PI/ring.length;
    const settle=step(.72,.996,p);
    root.style.setProperty('--titles',step(.933,.997,p));
    root.style.setProperty('--lift',(-(1-p)*span)+'px');
    for (let i=0; i<planes.length; i++) {
      const {mesh,aspect}=planes[i];
      const slot=ring.indexOf(i);
      mesh.visible=slot!==-1;
      if (!mesh.visible) continue;
      const a = (slot-.5)*spacing - (1-turn)*1.42;
      const yaw = Math.sin(a)*1.11;
      const rWidth = rx*Math.min(small?.64:.445,(small?.81:.49)*aspect);
      const radial = [rx*Math.sin(a),H*.012,rx*(small?.95:.78)*Math.cos(a),rWidth,0,yaw,0,1];
      const start=entry[i].slice();
      start[1]+=Math.sin(t*.00116+i*1.81)*Math.min(W,H)*.005*(1-step(0,.09,p));
      let pose=blend(start,radial,step(i<2?0:.014,.228,p));
      if (!start[7]) pose[7]=step(.055,.195,p);
      if (p>.48) {
        const [col,row]=(small?smallWall:wall)[i];
        const cell=Math.min(W/(small?3.32:4.55),H/(small?3.6:2.72));
        const x=(col-(small?1:1.5))*cell;
        const y=(1-row)*cell*(small?1.1:.89);
        const unit=cell*Math.min(.94,aspect*(small?1.04:.84));
        const grid=[x,y-H*.02,i<2?.025*D:-Math.abs(x)*.19,unit,0,-x/W*.64,0,1];
        pose=blend(pose,grid,step(.48,.711,p));
        if (p>.71) {
          if (i<5) {
            const pos=i<2?settle:step(.713,.994,p);
            pose=blend(pose,targets[i],pos);
            // 横幅先退到两张封面后方，再到下一排，避免三维平面相交。
            if (i>1) pose[2]-=Math.sin(pos*Math.PI)*D*.22;
          } else {
            const exit=step(.71+i*.003,.92+i*.003,p);
            pose[2]-=D*exit*.66;
            pose[7]=1-exit;
          }
        }
      }
      const [x,y,z,width,ax,ay,az,alpha]=pose;
      mesh.position.set(x,y,z);
      mesh.scale.setScalar(width/768);
      mesh.rotation.set(ax,ay,az,'YXZ');
      mesh.element.style.opacity=alpha;
    }
    renderer.render(scene,camera);
    if (p===0) tick=requestAnimationFrame(paint);
  }
  const queue = () => { if(active && !tick) tick=requestAnimationFrame(paint); };
  addEventListener('scroll',queue,{passive:true});
  addEventListener('resize',measure);
  addEventListener('pageshow',queue);
  document.addEventListener('visibilitychange',queue);
  reduced.addEventListener('change',measure);
  gallery.addEventListener('focusin',() => {
    if (active && scrollY < span-1) gallery.scrollIntoView();
  });
  measure();
}
if (CSS.supports('transform-style','preserve-3d') && !navigator.connection?.saveData &&
    !(navigator.hardwareConcurrency && navigator.hardwareConcurrency<3)) setup();
