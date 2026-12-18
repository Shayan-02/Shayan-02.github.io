'use strict';
(()=>{
const root=document.documentElement,fa=root.lang==='fa',reduced=matchMedia('(prefers-reduced-motion: reduce)'),q=(s)=>document.querySelector(s),qa=(s)=>[...document.querySelectorAll(s)],clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t);return t*t*(3-2*t)},mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const theme=q('button[data-theme]'),themeIcon=q('[data-theme-icon]');
function updateTheme(){const dark=root.dataset.theme==='dark';theme.setAttribute('aria-pressed',String(dark));theme.setAttribute('aria-label',fa?(dark?'تغییر به پوسته روشن':'تغییر به پوسته تیره'):(dark?'Switch to light theme':'Switch to dark theme'));themeIcon.textContent=dark?'☀':'◐';q('meta[name=theme-color]').content=dark?'#171916':'#efeee9';}
theme.addEventListener('click',()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('shayan-theme',root.dataset.theme)}catch{}updateTheme()});updateTheme();
const menu=q('[data-menu]'),nav=q('#nav');menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));nav.classList.toggle('open',open)});nav.addEventListener('click',e=>{if(e.target.closest('a')){menu.setAttribute('aria-expanded','false');nav.classList.remove('open')}});document.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.setAttribute('aria-expanded','false');nav.classList.remove('open')}});
qa('[data-filter]').forEach(btn=>btn.addEventListener('click',()=>{const kind=btn.dataset.filter;qa('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));qa('[data-repo]').forEach(r=>r.hidden=kind!=='all'&&r.dataset.repo!==kind)}));
const hero=q('.hero-object');if(!reduced.matches&&matchMedia('(pointer:fine)').matches){hero.addEventListener('pointermove',e=>{const r=hero.getBoundingClientRect();hero.style.setProperty('--mx',((e.clientX-r.left)/r.width-.5)*8+'px');hero.style.setProperty('--my',((e.clientY-r.top)/r.height-.5)*8+'px')});hero.addEventListener('pointerleave',()=>{hero.style.setProperty('--mx','0px');hero.style.setProperty('--my','0px')})}
const canvas=q('[data-assembly]'),ctx=canvas.getContext('2d'),section=q('[data-assembly-scroll]'),sticky=q('.assembly-sticky'),range=q('[data-timeline]'),replay=q('[data-replay]'),countEl=q('[data-count]'),status=q('[data-stage-text]'),tags=qa('[data-lang-index]');
const names=['Python','Rust','Go','JS','C++','Dart','SQL'], colors=['#b9bfba','#f45e35','#97c8d1','#e9c66c','#bcc1c8','#a6c4df','#d4c6a9'];
const drops=[[-3.4,-1.7],[-2.65,-2.62],[-1.42,-2.83],[-.35,-2.52],[.85,-2.5],[1.9,-2.0],[3.1,-1.43]];
const slots=[[-1.92,1.58],[-.75,1.58],[.42,1.58],[1.59,1.58],[-1.30,2.7],[-.13,2.7],[1.04,2.7]];
let W=0,H=0,dpr=1,manual=null,run=0,frame=0,lastY=scrollY,lastCount=-1,lastMode=-1;
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),norm=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)};
const view=norm([5.7,-9.6,8.0]),right=norm([9.6,5.7,0]),up=norm([-view[2]*right[1],view[2]*right[0],Math.hypot(view[0],view[1])]); // upward orthographic vector (cross(view,right))
let scale=1,faces=[],labels=[],strokes=[];
function proj(v){return [W*.5+dot(v,right)*scale,H*.52-dot(v,up)*scale,dot(v,view)]}
function shade(hex,k){const v=parseInt(hex.slice(1),16);return 'rgb('+[v>>16,(v>>8)&255,v&255].map(n=>Math.round(clamp(n*k,0,255))).join(',')+')'}
function poly(vertices,fill,edge='#151917',line=.7){const p=vertices.map(proj);faces.push({p,fill,edge,line,z:p.reduce((s,a)=>s+a[2],0)/p.length})}
function cuboid(x,y,z,w,l,h,col,rot=0,label=''){const c=Math.cos(rot),s=Math.sin(rot);const verts=[[-w/2,-l/2,0],[w/2,-l/2,0],[w/2,l/2,0],[-w/2,l/2,0],[-w/2,-l/2,h],[w/2,-l/2,h],[w/2,l/2,h],[-w/2,l/2,h]].map(v=>[x+v[0]*c-v[1]*s,y+v[0]*s+v[1]*c,z+v[2]]);for(const [idx,k,n] of [[[0,1,5,4],.69,[0,-1,0]],[[1,2,6,5],.83,[1,0,0]],[[2,3,7,6],.55,[0,1,0]],[[3,0,4,7],.75,[-1,0,0]],[[4,5,6,7],1.07,[0,0,1]]]){const n2=[n[0]*c-n[1]*s,n[0]*s+n[1]*c,n[2]];if(dot(n2,view)>0)poly(idx.map(i=>verts[i]),shade(col,k));}if(label){const p=proj([x,y,z+h+.015]);labels.push({p,label,color:'#1a211e',size:Math.min(16,scale*.19)})}}
function stroke3(a,b,c,width=1){const p=proj(a),r=proj(b);strokes.push({p,r,c,width,z:(p[2]+r[2])/2})}
function floorLine(a,b,c='#303b34',width=1){const p=proj(a),r=proj(b);ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(r[0],r[1]);ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke()}
function drawPolygon(p,fill,stroke,width){ctx.beginPath();p.forEach((v,i)=>i?ctx.lineTo(v[0],v[1]):ctx.moveTo(v[0],v[1]));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function collector(t){const pivot=[0,-.8];if(t<.28)return {xy:pivot,carry:-1,done:0,reach:0};const n=clamp((t-.28)/.68)*7,i=Math.min(6,Math.floor(n)),u=n-i,origin=i===0?pivot:slots[i-1],dest=slots[i],drop=drops[i];if(n>=7)return {xy:slots[6],carry:-1,done:7,reach:0};if(u<.36)return {xy:mix(origin,drop,smooth(u/.36)),carry:-1,done:i,reach:smooth((u-.22)/.14)};if(u<.44)return {xy:drop,carry:i,done:i,reach:1-smooth((u-.36)/.08)};if(u<.86)return {xy:mix(drop,dest,smooth((u-.44)/.42)),carry:i,done:i,reach:0};if(u<.94)return {xy:dest,carry:i,done:i,reach:smooth((u-.86)/.08)};return {xy:dest,carry:-1,done:i+1,reach:1-smooth((u-.94)/.06)}}
function paint(){const draw=[...faces.map(f=>({...f,type:0})),...strokes.map(f=>({...f,type:1}))].sort((a,b)=>a.z-b.z);for(const a of draw){if(a.type===0)drawPolygon(a.p,a.fill,a.edge,a.line);else{ctx.beginPath();ctx.moveTo(a.p[0],a.p[1]);ctx.lineTo(a.r[0],a.r[1]);ctx.strokeStyle=a.c;ctx.lineWidth=a.width;ctx.lineCap='round';ctx.stroke()}}faces=[];strokes=[];}
function render(t){
 if(!ctx||!W||!H)return; t=clamp(t);faces=[];labels=[];strokes=[];ctx.setTransform(dpr,0,0,dpr,0,0);ctx.direction='ltr';ctx.clearRect(0,0,W,H);ctx.fillStyle='#111614';ctx.fillRect(0,0,W,H);scale=Math.min(W/9.3,H/6.85);
 // Ground plane and precise fine grid, visible as an architectural model.
 const base=[[-4.45,-3.18,-.21],[4.45,-3.18,-.21],[4.45,3.54,-.21],[-4.45,3.54,-.21]].map(proj);drawPolygon(base,'#1c2620','#636f62',1);
 for(let x=-4;x<=4;x+=.5)floorLine([x,-3.15,-.20],[x,3.52,-.20],'#344339',.65);
 for(let y=-3;y<=3.5;y+=.5)floorLine([-4.4,y,-.20],[4.4,y,-.20],'#344339',.65);
 // The receiving base, routed conductive traces, and socket slots.
 cuboid(.0,2.05,-.18,5.25,2.65,.18,'#5e7163');cuboid(.0,2.05,0,5.07,2.46,.10,'#243b2b');paint();
 for(let i=0;i<7;i++){const [x,y]=slots[i];cuboid(x,y,.10,1.07,.79,.055,'#b4b8aa');for(let j=0;j<4;j++)cuboid(x-.34+j*.23,y-.45,.10,.08,.15,.035,'#c7a773')}
 paint();
 // Release mechanism: orange aperture, conductor bars and rails.
 cuboid(0,-.15,-.16,1.55,1.4,.15,'#55665d');cuboid(0,-.15,0,1.35,1.20,.20,'#df542d');cuboid(0,-.15,.20,1.05,.9,.085,'#19241f');
 for(const [x,y] of [[-.61,-.7],[.61,-.7],[-.61,.4],[.61,.4]])cuboid(x,y,.19,.15,.15,.15,'#a8b7a9');
 paint();
 const robot=collector(t);
 for(let i=0;i<7;i++){
  const start=[0,-.11,.36+i*.14],end=[...drops[i],-.16];let xyz=start,angle=0;
  if(t<.28){const k=clamp((t-.025-i*.012)/.215);xyz=mix(start,end,smooth(k));xyz[2]+=Math.sin(Math.PI*k)*(1.55+i*.12);angle=Math.sin(Math.PI*k)*(i%2?.6:-.6)}
  else if(i<robot.done)xyz=[...slots[i],.16];
  else if(i===robot.carry)xyz=[robot.xy[0],robot.xy[1],lerp(.83,.19,robot.reach)];
  else xyz=end;
  cuboid(...xyz,.93,.64,.19,colors[i],angle,names[i]);
 }
 // Mobile orange gantry. Its gripping head is driven by the same collection state.
 const [rx,ry]=robot.xy;const behind=[rx-.42,ry+.51];
 cuboid(behind[0],behind[1],-.18,.66,.68,.22,'#363d36');
 for(const dx of [-.32,.32])cuboid(behind[0]+dx,behind[1],-.15,.17,.55,.18,'#899482');
 cuboid(behind[0],behind[1],.04,.49,.5,.18,'#e95c34');
 cuboid(behind[0],behind[1],.22,.25,.25,.81,'#e95c34');
 cuboid(behind[0],behind[1],1.03,.29,.29,.19,'#9bada0');
 const armY=ry,armX=rx;stroke3([behind[0],behind[1],1.15],[armX,armY,1.15],'#f27242',Math.max(3,scale*.11));stroke3([armX,armY,1.15],[armX,armY,lerp(1.02,.52,robot.reach)],'#b9c9b8',Math.max(2,scale*.06));
 const gz=lerp(1.03,.52,robot.reach);cuboid(armX,armY,gz,.34,.25,.11,'#ed5f36');for(const dx of [-.19,.19])cuboid(armX+dx,armY,gz-.15,.10,.21,.17,'#b9c9b8');
 // Render actual orthographic 3D mesh faces in depth order, plus the gripper.
 paint();
 labels.sort((a,b)=>a.p[2]-b.p[2]);for(const l of labels){ctx.font='700 '+Math.max(9,l.size)+'px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=l.color;ctx.fillText(l.label,l.p[0],l.p[1])}
 // Small view indicators, never layered over the geometry.
 ctx.font='10px monospace';ctx.fillStyle='#a5b2a1';ctx.textAlign='left';ctx.textBaseline='top';ctx.fillText('X / Y / Z',12,12);ctx.textAlign='right';ctx.fillText('ASSEMBLY  '+String(Math.round(t*100)).padStart(3,'0')+'%',W-12,12);
 const done=robot.done;canvas.dataset.progress=t.toFixed(3);canvas.dataset.collected=String(done);
 if(lastCount!==done){countEl.textContent=done+' / 7';tags.forEach((tag,i)=>tag.classList.toggle('collected',i<done));lastCount=done}
 const mode=t<.02?0:t<.28?1:done<7?2:3;
 if(mode!==lastMode){status.textContent=(fa?['برای رها شدن ماژول‌ها اسکرول کن.','ماژول‌ها به سمت سطح کار پرتاب می‌شوند.','بازوی رباتیک قطعات را جمع‌آوری و نصب می‌کند.','مونتاژ کامل شد؛ هفت ماژول آماده‌اند.']:['Scroll to release the modules.','The language modules separate and land.','The robotic collector installs each module.','Assembly complete. All seven modules are installed.'])[mode];lastMode=mode}
}
function progressFromScroll(){const rect=section.getBoundingClientRect(),top=parseFloat(getComputedStyle(sticky).top)||80;return clamp((top-rect.top)/Math.max(1,rect.height-sticky.offsetHeight))}
function draw(){frame=0;const max=Math.max(1,document.documentElement.scrollHeight-innerHeight);q('.page-progress span').style.transform='scaleX('+clamp(scrollY/max)+')';const nr=q('.narrative').getBoundingClientRect(), rp=clamp((innerHeight*.45-nr.top)/Math.max(1,nr.height));q('[data-rail-fill]').style.height=rp*100+'%';q('[data-tracer]').style.top=rp*100+'%';
 let active='';for(const id of ['about','expertise','library','contact']){if(q('#'+id).getBoundingClientRect().top<innerHeight*.5)active=id}qa('.nav a').forEach(a=>{if(a.hash==='#'+active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
 const t=manual??(reduced.matches?1:progressFromScroll());if(ctx){render(t);range.value=String(Math.round(t*100));range.setAttribute('aria-valuetext',Math.round(t*100)+'%')}}
function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
function resize(){const r=canvas.getBoundingClientRect();W=r.width;H=r.height;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.round(W*dpr));canvas.height=Math.max(1,Math.round(H*dpr));schedule()}
function stop(){if(run){cancelAnimationFrame(run);run=0;replay.disabled=false}}
range.addEventListener('input',()=>{stop();manual=Number(range.value)/100;schedule()});replay.addEventListener('click',()=>{stop();if(reduced.matches){manual=1;schedule();return}replay.disabled=true;const start=performance.now();const tick=now=>{manual=clamp((now-start)/10500);schedule();if(manual<1)run=requestAnimationFrame(tick);else{run=0;replay.disabled=false}};run=requestAnimationFrame(tick)});
for(const event of ['wheel','touchstart'])window.addEventListener(event,e=>{if(!e.target.closest?.('[data-timeline],[data-replay]')){manual=null;stop();schedule()}},{passive:true});
window.addEventListener('scroll',()=>{if(Math.abs(scrollY-lastY)>2){if(!range.matches(':focus')&&!replay.matches(':focus')){manual=null;stop()}lastY=scrollY}schedule()},{passive:true});window.addEventListener('resize',schedule);if(ctx){q('.canvas-wrap').classList.add('ready');new ResizeObserver(resize).observe(canvas);resize()}else{range.disabled=true;replay.disabled=true;countEl.textContent='7 / 7';status.textContent=fa?'هفت زبان برنامه‌نویسی':'Seven programming languages'}reduced.addEventListener('change',()=>{manual=null;stop();schedule()});schedule();
})();
