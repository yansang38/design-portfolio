import { Scene, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial,
  Texture, WebGLRenderer, Vector2 } from 'three';

// 坐标和点击区域共用同一组曲面截面，便于滑动过程中直接打开任意项目。
const host = document.getElementById('works');
const canvas = document.getElementById('ribbon');
const floor = document.getElementById('floor');
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
const narrow = matchMedia('(max-width:760px),(max-aspect-ratio:4/5)');
const nodes = [...host.querySelectorAll('.slide')];
const names = nodes.map(a => a.getAttribute('href').split('.')[0]);
const count = nodes.length;
const clamp = (n,a=0,b=1) => Math.min(b,Math.max(a,n));
const mod = (n,b) => ((n%b)+b)%b;
const tau = Math.PI*2;
const wrap = n => mod(n+count/2,count)-count/2;
const ease = t => t*t*(3-2*t);
const hashIndex = () => names.indexOf(location.hash.slice(1));
const initial = hashIndex()>=0 ? hashIndex() : history.state?.project ?? 1;
const tracks = nodes.map((a,i) => ({
  a,i,image:a.querySelector('img'),label:a.querySelector('.name'),arrow:a.querySelector('.go'),
  other:null, alternate:0,hover:0,loaded:false
}));
let pos=initial, target=initial, viewW,viewH,unit,mobile,ratio;
let pointerX=0,pointerY=0,aimX=0,aimY=0,velocity=0,hover=-1,prior=-1;
let frame=0,last=0,down=null,snapTimer,hoverTimer,preventClick=false;
const sections=192;
const positions=Array.from({length:sections+1},()=>({}));

// 屏幕空间的波峰、波谷由整条带子共享。平移时改变每张图占据的区间。
function section(x,u,v,out) {
  if (mobile) {
    const dy = x*unit;
    const edge = dy/viewH;
    const y = viewH/2+dy;
    const depth = Math.min(1,edge*edge*4);
    const w = viewW*.898*(1-.025*depth);
    const bend = Math.sin(Math.PI*u)*(velocity*unit*.23+edge*unit*.035);
    const h = unit-Math.max(9,viewW*.028);
    const start = y-h*.5+bend;
    out.l=(viewW-w)*.5+w*u;
    out.r=out.l;
    out.top=start;out.bottom=start+h;
    out.light=1-.13*depth;
    return;
  }
  const center = .467 + pointerX*.017;
  const flat = center + (x+u-.5)*unit/viewW + (.5-u)*.007;
  const xWave = (flat-.331+pointerX*.024)*tau*1.21;
  const wave = Math.cos(xWave);
  const width = viewW;
  const px = (flat+.017*Math.sin(xWave)-.007)*width;
  const rim = ease(clamp((flat-.76)/.24));
  const z = .836+.164*wave-.115*rim;
  const h = unit*.665*z;
  const y = viewH*.5+unit*(.008*wave-.019*Math.sin(xWave)+pointerY*.033-.056*rim);
  const skew = unit*(.008+.016*wave + v*.08);
  out.l=px-skew*.5;
  out.r=px+skew*.5;
  out.top=y-h*.5;
  out.bottom=y+h*.5;
  out.light=.725+.245*wave+.027*Math.sin(xWave);
}

// 取景使用原图自己的比例。浙茶的备选图只显示茶园所在的上半幅。
function crop(im,t,alternate) {
  const aspect = im.naturalWidth/im.naturalHeight;
  const w=Math.min(1,1.65/aspect), h=Math.min(1,aspect/1.65);
  const align = t.i===2 ? (alternate ? 0 : .1) : t.i===0 && alternate ? .92 : t.i===1 && !alternate ? .16 : .47;
  return [w,h,(1-w)*.5,(1-h)*align];
}

function createRenderer() {
  const gl = location.protocol!=='file:' && canvas.getContext('webgl2',{
    alpha:true,antialias:true,depth:false,powerPreference:'low-power'
  });
  if (!gl) return strips();
  const renderer = new WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  const scene = new Scene(), camera = new OrthographicCamera(-1,1,1,-1,0,2);
  const tex = new WeakMap();
  function texture(im) {
    if (!tex.has(im)) {
      const item=new Texture(im);
      item.needsUpdate=true;
      item.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      tex.set(im,item);
    }
    return tex.get(im);
  }
  const vertexShader=`
    varying vec2 coord;
    varying float light;
    void main(){
      coord=vec2(uv.x,1.-uv.y);
      light=position.z;
      gl_Position=vec4(position.xy,0.,1.);
    }`;
  const fragmentShader=`
    uniform sampler2D first, second;
    uniform vec4 rectA, rectB;
    uniform vec2 size;
    uniform float radius, amount, zoom;
    varying vec2 coord;
    varying float light;
    vec2 sampleUV(vec2 c,vec4 area){
      vec2 uv = c*area.xy + area.zw;
      return vec2(uv.x, 1.-uv.y);
    }
    void main(){
      vec2 q=abs(coord-.5)*size-(size*.5-radius);
      float d=length(max(q,0.))+min(max(q.x,q.y),0.)-radius;
      float alpha=1.-smoothstep(-.9,.3,d);
      vec2 c=(coord-.5)/zoom+.5;
      vec3 a=texture2D(first,sampleUV(c,rectA)).rgb;
      vec3 b=texture2D(second,sampleUV(c,rectB)).rgb;
      vec3 col=mix(a,b,amount)*light;
      col*=1.-.63*smoothstep(.64,1.05,coord.y);
      gl_FragColor=vec4(col,alpha);
    }`;
  for (const item of tracks) {
    const geo=new PlaneGeometry(2,2,sections,1);
    const mat=new ShaderMaterial({vertexShader,fragmentShader,transparent:true,
      depthTest:false,depthWrite:false,uniforms:{
        first:{value:null},second:{value:null},rectA:{value:[1,1,0,0]},rectB:{value:[1,1,0,0]},
        size:{value:new Vector2()},radius:{value:0},amount:{value:0},zoom:{value:1}
      }});
    item.mesh=new Mesh(geo,mat);
    item.mesh.frustumCulled=false;
    scene.add(item.mesh);
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();host.classList.remove('ready')});
  canvas.addEventListener('webglcontextrestored',()=>{host.classList.add('ready');resize()});
  return {
    resize() {renderer.setPixelRatio(ratio);renderer.setSize(viewW,viewH,false)},
    begin() {for(const t of tracks) t.mesh.visible=false},
    draw(t,points,w,h) {
      const m=t.mesh;
      m.visible=true;
      const a=m.geometry.attributes.position;
      for(let i=0;i<=sections;i++) {
        const p=points[i];
        a.setXYZ(i,p.l*2/viewW-1,1-p.top*2/viewH,p.light);
        a.setXYZ(i+sections+1,p.r*2/viewW-1,1-p.bottom*2/viewH,p.light);
      }
      a.needsUpdate=true;
      const uniforms=m.material.uniforms, other=t.alternate>0?t.other:t.image;
      uniforms.first.value=texture(t.image);
      uniforms.second.value=texture(other);
      uniforms.rectA.value=crop(t.image,t,false);
      uniforms.rectB.value=crop(other,t,other!==t.image);
      uniforms.size.value.set(w,h);
      uniforms.radius.value=clamp(w*.028,10,25);
      uniforms.amount.value=t.alternate;
      uniforms.zoom.value=1+.045*t.hover;
    },
    end(){renderer.render(scene,camera)}
  };
}

// 不支持 WebGL 或本地文件预览时，使用相同曲线的二维分片。
function strips() {
  const ctx=canvas.getContext('2d');
  function source(t,im) {
    if (t.original===im) return t.bitmap;
    const c=document.createElement('canvas');
    c.width=1320;c.height=800;
    const g=c.getContext('2d');
    const [w,h,x,y]=crop(im,t,im!==t.image);
    g.beginPath();g.roundRect(0,0,c.width,c.height,34);g.clip();
    g.drawImage(im,x*im.naturalWidth,y*im.naturalHeight,w*im.naturalWidth,h*im.naturalHeight,0,0,c.width,c.height);
    const shade=g.createLinearGradient(0,490,0,800);
    shade.addColorStop(0,'#0000');shade.addColorStop(1,'#000a');
    g.fillStyle=shade;g.fillRect(0,0,c.width,c.height);
    t.original=im;t.bitmap=c;
    return c;
  }
  return {
    resize(){canvas.width=viewW*ratio;canvas.height=viewH*ratio;ctx.setTransform(ratio,0,0,ratio,0,0)},
    begin(){ctx.clearRect(0,0,viewW,viewH)},
    draw(t,points){
      const bitmap=source(t,t.alternate>.5?t.other:t.image);
      for(let i=0;i<sections;i++) {
        const p=points[i], next=points[i+1];
        const dx=(next.l-p.l+next.r-p.r)*.5,dy=(next.top-p.top+next.bottom-p.bottom)*.5;
        const overlap=1+1.5/(ratio*dx), span=bitmap.width/sections;
        ctx.setTransform(dx*ratio,dy*ratio,(p.r-p.l)*ratio,(p.bottom-p.top)*ratio,p.l*ratio,p.top*ratio);
        ctx.drawImage(bitmap,i*span,0,span*overlap,bitmap.height,0,0,overlap,1);
      }
      ctx.setTransform(ratio,0,0,ratio,0,0);
    },
    end(){
      // 所有分片合成后统一着色，避免在分片重叠处反复叠加透明度。
      if(mobile)return;
      const shade=ctx.createLinearGradient(0,0,viewW,0);
      for(let i=0;i<=24;i++) {
        const x=i/24, a=(x-.331+pointerX*.024)*tau*1.21;
        shade.addColorStop(x,'rgba(0,0,0,'+(.275-.245*Math.cos(a)-.027*Math.sin(a))+')');
      }
      ctx.globalCompositeOperation='source-atop';
      ctx.fillStyle=shade;ctx.fillRect(0,0,viewW,viewH);
      ctx.globalCompositeOperation='source-over';
    }
  };
}

const floorCtx=floor.getContext('2d');
function drawGrid() {
  if (mobile) return;
  const ctx=floorCtx,w=viewW,h=viewH;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  const horizon=h*.502+pointerY*h*.012;
  const vanish=w*(.53+pointerX*.03);
  const angle=.105+pointerX*.03, cs=Math.cos(angle),sn=Math.sin(angle);
  const offset=mod(pos*.81,1);
  const near=h*.525,far=h*.06;
  const grad=ctx.createLinearGradient(0,horizon+far,0,horizon+near);
  grad.addColorStop(0,'#090909');grad.addColorStop(.4,'#303030');grad.addColorStop(1,'#0c0c0c');
  ctx.lineWidth=Math.max(1.15,w/790);ctx.strokeStyle=grad;
  ctx.beginPath();
  for(let i=-44;i<=44;i++){
    const x=d=>vanish+.4*((i-offset)*d-1.74*h*sn)/cs;
    ctx.moveTo(x(far),horizon+far);ctx.lineTo(x(near),horizon+near);
  }
  for(let i=2;i<36;i++){
    const y=x=>horizon+(1.74*h*cs-(x-vanish)*sn/.4)/i;
    ctx.moveTo(0,y(0));ctx.lineTo(w,y(w));
  }
  ctx.stroke();
}

function positionLink(t,points) {
  const a=t.a;
  const p=points[0], q=points[sections], mid=points[sections/2];
  const x=Math.min(p.r,p.l), y=Math.min(...points.map(p=>p.top));
  const w=Math.max(q.r,q.l)-x,h=Math.max(...points.map(p=>p.bottom))-y;
  const region=[];
  for (let i=0;i<=sections;i+=12) region.push((points[i].l-x).toFixed(1)+'px '+(points[i].top-y).toFixed(1)+'px');
  for (let i=sections;i>=0;i-=12) region.push((points[i].r-x).toFixed(1)+'px '+(points[i].bottom-y).toFixed(1)+'px');
  a.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;clip-path:polygon('+region.join(',')+')';
  const place=(el,index,atRight)=>{
    const edge=points[index], height=edge.bottom-edge.top;
    const next=points[index+1];
    const angle=clamp(Math.atan2(next.bottom-edge.bottom,next.r-edge.r),-.20,.20);
    const scale=mobile?1:clamp(height/(unit*.63),.74,1.1);
    const X=edge.r-x, Y=edge.bottom-y-Math.max(height*.068,mobile ? 21 : 14);
    el.style.transform='translate('+X+'px,calc('+Y+'px - 50%)) rotate('+angle+'rad) scale('+scale+')'+(atRight?' translateX(-50%)':'');
  };
  place(t.label,6,false);
  place(t.arrow,180,true);
  return [w,mid.bottom-mid.top];
}

let renderer;
function resize(){
  viewW=host.clientWidth;viewH=host.clientHeight;
  mobile=narrow.matches;
  unit=mobile ? Math.max(viewW*.576,viewH*.214) : Math.max(viewW*.273,Math.min(viewW*.43,viewH*.835));
  ratio=Math.min(2,devicePixelRatio,2750/Math.max(viewW,viewH));
  floor.width=Math.round(viewW*ratio);floor.height=Math.round(viewH*ratio);
  renderer.resize();
  queue();
}
function render(now) {
  frame=0;
  if (document.hidden || !renderer || document.querySelector('dialog[open]')) return;
  const dt=clamp((now-last)*.001,.001,.06);last=now;
  const smooth=(from,to,k=11)=>reduced.matches || Math.abs(to-from)<.00015 ? to : from+(to-from)*(1-Math.exp(-dt*k));
  const before=pos;
  pos=smooth(pos,target,down?28:10);
  velocity=smooth(velocity,clamp((pos-before)/dt*.10,-1,1),10);
  pointerX=smooth(pointerX,aimX,6);pointerY=smooth(pointerY,aimY,6);
  drawGrid();
  let running=pos!==target || Math.abs(velocity)>.00015 || pointerX!==aimX || pointerY!==aimY;
  renderer.begin();
  for(const t of tracks){
    const x=wrap(t.i-pos);
    const cover=t.i===hover && !reduced.matches;
    t.hover=smooth(t.hover,cover?1:0,6);
    t.alternate=smooth(t.alternate,cover&&t.loaded?1:0,4);
    if (t.hover%1!==0 || t.alternate%1!==0) running=true;
    const off=Math.abs(x) > ((mobile?viewH:viewW)*.5/unit+.75);
    if (off || !t.image.naturalWidth) {
      t.a.style.cssText='left:-9999px;top:0;width:1px;height:1px';
      continue;
    }
    for(let j=0;j<=sections;j++) section(x,j/sections,velocity,positions[j]);
    const [w,h]=positionLink(t,positions);
    renderer.draw(t,positions,w,h);
  }
  renderer.end();
  const current=mod(Math.round(pos),count);
  if (prior!==current){
    if(prior>=0) nodes[prior].removeAttribute('aria-current');
    nodes[current].setAttribute('aria-current','true');
    document.getElementById('current').textContent=tracks[current].label.textContent;
    prior=current;
  }
  if(running)queue();
}
function queue(){if(!frame)frame=requestAnimationFrame(render)}
function focusCard(i) {
  clearTimeout(snapTimer);
  target+=wrap(i-target);
  queue();
}
function snap(delay){
  clearTimeout(snapTimer);
  snapTimer=setTimeout(()=>focusCard(Math.round(target)),delay);
}
function selectHover(i){
  if(hover===i)return;
  hover=i;
  clearTimeout(hoverTimer);
  queue();
  if(i<0 || mobile || reduced.matches || navigator.connection?.saveData)return;
  const t=tracks[i];
  hoverTimer=setTimeout(async()=>{
    if(!t.other) {
      t.other=new Image();
      t.other.src=t.a.dataset.src;
    }
    try {
      await t.other.decode();
      if(hover===i) {t.loaded=true;queue()}
    } catch { t.other=null }
  },720);
}
function bind() {
  host.addEventListener('wheel', e=>{
    if(e.ctrlKey || e.metaKey)return;
    e.preventDefault();
    if(down)return;
    const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
    selectHover(-1);
    const pixels=delta*(e.deltaMode===1?24:e.deltaMode===2?viewH:1);
    target+=clamp(pixels/Math.max(175,unit*.68),-2.5,2.5);
    // 鼠标的一格也能翻到相邻作品，触控板按连续位移计算。
    if(Math.abs(pixels)>=80 && Math.abs(target-Math.round(pos))<.5)
      target=Math.round(pos)+Math.sign(pixels)*.56;
    snap(175);
    queue();
  },{passive:false});
  host.addEventListener('pointerdown', e=>{
    if(!e.isPrimary || e.button!==0)return;
    clearTimeout(snapTimer);
    preventClick=false;
    const along=mobile?e.clientY:e.clientX;
    down={id:e.pointerId,along,start:pos,base:along,time:e.timeStamp,speed:0};
    target=pos;
    selectHover(-1);
  });
  addEventListener('pointermove',e=>{
    if(down && down.id===e.pointerId) {
      const along=mobile?e.clientY:e.clientX;
      const dx=down.along-along;
      if(!preventClick && Math.abs(dx)<5)return;
      if(!preventClick){
        host.classList.add('moving');
        host.setPointerCapture(e.pointerId);
        preventClick=true;
      }
      const dt=Math.max(8,e.timeStamp-down.time);
      down.speed=(down.base-along)/dt;
      down.base=along;down.time=e.timeStamp;
      target=down.start+dx/unit;
      queue();return;
    }
    if(mobile || reduced.matches || e.pointerType!=='mouse')return;
    aimX=e.clientX/viewW*2-1;
    aimY=e.clientY/viewH*2-1;
    const a=e.target.closest('.slide');
    selectHover(a?nodes.indexOf(a):-1);
    queue();
  });
  function release(e){
    if(!down || down.id!==e.pointerId)return;
    const fling=preventClick && e.timeStamp-down.time<90 ? clamp(down.speed*170/unit,-1.35,1.35) : 0;
    const moved=target-down.start;
    target=Math.round(target+fling);
    if(Math.abs(moved)>.22 && Math.abs(target-down.start)<.12)target+=Math.sign(moved);
    down=null;
    host.classList.remove('moving');
    queue();
  }
  addEventListener('pointerup',release);
  addEventListener('pointercancel',release);
  host.addEventListener('dragstart',e=>e.preventDefault());
  host.addEventListener('click', e=>{
    if(preventClick && e.detail>0){e.preventDefault();return}
    const link=e.target.closest('a');
    if(link) history.replaceState({project:nodes.indexOf(link)},'');
  },true);
  nodes.forEach((a,i)=>a.addEventListener('focus',()=>{
    if(a.matches(':focus-visible'))focusCard(i);
  }));
  addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]') || e.altKey || e.metaKey || e.ctrlKey)return;
    const k=e.key;
    if(k==='Enter' && document.activeElement===document.body){nodes[mod(Math.round(target),count)].click();return}
    const direction=['ArrowRight','ArrowDown','PageDown'].includes(k)?1:['ArrowLeft','ArrowUp','PageUp'].includes(k)?-1:0;
    if(!direction && k!=='Home' && k!=='End')return;
    e.preventDefault();selectHover(-1);
    const i=mod(k==='Home'?0:k==='End'?count-1:Math.round(target)+direction,count);
    focusCard(i);
    if(nodes.includes(document.activeElement))nodes[i].focus({preventScroll:true});
  });
  addEventListener('resize',resize);
  addEventListener('hashchange',()=>{if(hashIndex()>=0)focusCard(hashIndex())});
  document.addEventListener('visibilitychange',queue);
  addEventListener('pageshow',()=>{if(history.state?.project!=null)focusCard(history.state.project);queue()});
  document.getElementById('about').addEventListener('close',queue);
  document.getElementById('copy').addEventListener('close',queue);
  reduced.addEventListener('change',()=>{aimX=aimY=0;selectHover(-1);queue()});
}
function start(){
  if(nodes.some(a=>!a.querySelector('img').naturalWidth))return;
  renderer=createRenderer();
  resize();
  bind();
  host.classList.add('ready');
  if(!reduced.matches && hashIndex()<0 && !history.state)pos+=.47;
  queue();
}
if (tracks.every(t=>t.image.naturalWidth)) start();
else Promise.all(tracks.map(t=>t.image.decode())).then(start,()=>{});
