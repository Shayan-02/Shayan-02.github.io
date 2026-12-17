(()=>{
'use strict';
const root=document.documentElement,fa=root.lang==='fa',t=(en,faText)=>fa?faText:en;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),mobile=matchMedia('(max-width: 850px)');
const theme=document.querySelector('[data-theme-toggle]'),nav=document.querySelector('#navigation'),menu=document.querySelector('[data-menu]');
let saved;try{saved=localStorage.getItem('shayan-theme')}catch{}
function applyTheme(v){root.dataset.theme=v;const dark=v==='dark';theme.setAttribute('aria-pressed',String(dark));theme.querySelector('[data-icon]').textContent=dark?'☀':'☾';theme.setAttribute('aria-label',dark?theme.dataset.light:theme.dataset.dark);theme.title=dark?theme.dataset.light:theme.dataset.dark}
applyTheme(saved==='light'?'light':'dark');theme?.addEventListener('click',()=>{const v=root.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('shayan-theme',v)}catch{}applyTheme(v)});
function closeNav(){nav.classList.remove('open');menu.setAttribute('aria-expanded','false')}
menu?.addEventListener('click',()=>{const on=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(on))});nav?.addEventListener('click',e=>{if(e.target.closest('a'))closeNav()});addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){closeNav();menu.focus()}});mobile.addEventListener?.('change',closeNav);
const filters=[...document.querySelectorAll('[data-filter]')],repos=[...document.querySelectorAll('[data-kind]')];
filters.forEach(b=>b.addEventListener('click',()=>{const value=b.dataset.filter;repos.forEach(r=>r.hidden=value!=='all'&&!r.dataset.kind.split(' ').includes(value));filters.forEach(f=>f.setAttribute('aria-pressed',String(f===b)))}));
const stage=document.querySelector('[data-stage]'),stageCol=document.querySelector('.stage-col'),chapters=[...document.querySelectorAll('[data-chapter]')],images=[...document.querySelectorAll('[data-world-image]')],robot=stage.querySelector('[data-robot]'),shadow=stage.querySelector('[data-robot-shadow]'),light=stage.querySelector('[data-world-light]'),title=stage.querySelector('[data-scene-title]'),number=stage.querySelector('[data-chapter-number]'),status=stage.querySelector('[data-status]'),substatus=stage.querySelector('[data-substatus]'),next=stage.querySelector('[data-next]'),replay=stage.querySelector('[data-replay]'),progress=document.querySelector('[data-progress]'),navLinks=[...document.querySelectorAll('[data-nav]')],dots=[...document.querySelectorAll('[data-dot]')];
const names=[t('Arrival','ورود'),t('Learning','یادگیری'),t('Skill forge','کوره مهارت‌ها'),t('Code workshop','کارگاه کدنویسی'),t('Credentials','مدارک'),t('Launch','ساخت و ارتباط')];
const statuses=[t('Byte enters the engineering world.','بایت وارد دنیای مهندسی می‌شود.'),t('Build the foundation, one concept at a time.','پایه‌ها را مفهوم‌به‌مفهوم می‌سازیم.'),t('Turn knowledge into a toolkit.','دانش را به مجموعه ابزار تبدیل می‌کنیم.'),t('Put the toolkit to work.','ابزارها را به کار می‌گیریم.'),t('See the foundations behind the work.','پایه‌های علمی و حرفه‌ای مسیر.'),t('Build the next chapter together.','فصل بعدی را با هم بسازیم.')];
const collectionCount=document.querySelector('[data-collection-count]'),collectionProgress=document.querySelector('[data-collection-progress]'),collectionFill=document.querySelector('[data-collection-fill]'),collectionItems=[...document.querySelectorAll('[data-collection-item]')];let lastCount=-1;
const skillNames=['Python','Rust','Go','JS','C++','Dart','SQL'],colors=['#64b7ee','#ffaf79','#6cdef3','#f1d36d','#a0acff','#7acef8','#cbb8ff'];
const tiles=skillNames.map((name,i)=>{const e=document.createElement('span');e.className='skill-tile';e.textContent=name;e.style.setProperty('--tile',colors[i]);stage.querySelector('[data-tiles]').appendChild(e);return e});
const sparks=Array.from({length:18},()=>{const e=document.createElement('i');e.className='spark';stage.querySelector('[data-sparks]').appendChild(e);return e});
const assetRoot=new URL('story/',document.currentScript.src),poses=[0,1,2,3].map(i=>new URL('byte-'+i+'.webp',assetRoot).href);let lastPose=3;
const clamp=(v)=>Math.max(0,Math.min(1,v)),mix=(a,b,p)=>a+(b-a)*p,lerp=(a,b,p)=>[mix(a[0],b[0],p),mix(a[1],b[1],p)],ease=p=>p*p*(3-2*p),pct=x=>(x*100).toFixed(3)+'%';
// Identical orthographic axes and framing as the Blender stage camera.
// Coordinates live on each diorama's real floor, not in ungrounded screen space.
function project(x,y,z=0){return[.5+(.8*x+.6*y)/9.6,.5-(-.3087*x+.4116*y+.8575*(z-.7))/8]}
const start=project(-2.87,-1.30,0),end=project(2.82,-1.30,0),dock=project(2.35,-.19,0),nozzle=project(0,.82,1.52),core=project(0,.65,1.6);
const scatter=[[-2.63,-1.20],[-1.88,-1.81],[-.99,-1.16],[-.10,-1.91],[.83,-1.19],[1.55,-1.87],[2.43,-1.10]].map(([x,y])=>project(x,y,.10));
const stored=skillNames.map((_,i)=>{const d=project(2.35,.61,.41);return[d[0]+(i%2===0?-.036:.036),d[1]-.025-Math.floor(i/2)*.056]});
let current=-1,activeImage=0,frame=0,replayStart=null,replayDone=false,lastScroll=window.scrollY,resizeHeight=0,loadedScene=-1;
function ensureScene(i){if(i<0||i>=images.length)return;const img=images[i];if(!img.getAttribute('src')&&img.dataset.src)img.src=img.dataset.src}
function showScene(i){ensureScene(i);ensureScene(i+1);ensureScene(i-1);const img=images[i];const reveal=()=>{if(current!==i)return;images[activeImage]?.classList.remove('current');img.classList.add('current');activeImage=i;loadedScene=i};if(img.complete&&img.naturalWidth)reveal();else img.addEventListener('load',reveal,{once:true})}
function stageState(i){
 current=i;stage.dataset.scene=String(i);title.textContent=names[i];number.textContent=String(i+1).padStart(2,'0')+' / 06';
 [...navLinks,...dots].forEach(a=>{const ix=Number(a.dataset.nav??a.dataset.dot);if(ix===i)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');a.classList.toggle('passed',ix<i)});
 next.href='#'+chapters[i===chapters.length-1?0:i+1].id;next.textContent=i===chapters.length-1?'↑':'↓';next.setAttribute('aria-label',i===chapters.length-1?t('Back to the beginning','بازگشت به آغاز'):t('Next chapter','فصل بعدی'));
 replay.hidden=i!==2||reduced.matches;replayStart=null;replayDone=false;showScene(i)
}
function pose(i){if(i===lastPose)return;lastPose=i;robot.src=poses[i]}
function placeRobot(pos,i,walking,dir=1,p=0){pose(i);const bob=walking?Math.abs(Math.sin(p*32*pi))*.010:0;robot.style.left=pct(pos[0]);robot.style.top=pct(pos[1]-bob);robot.style.transform='translate(-50%, -100%) scaleX('+(dir>0?-1:1)+')';shadow.style.left=pct(pos[0]);shadow.style.top=pct(pos[1]);shadow.style.opacity=walking?'.9':'.75'}
function setTile(i,point,opacity,spin=0,scale=1){const e=tiles[i];e.style.left=pct(point[0]);e.style.top=pct(point[1]);e.style.opacity=String(opacity);e.style.transform='translate(-50%,-50%) rotate('+spin+'deg) scale('+scale+')';e.style.zIndex=String(5+Math.round(point[1]*100))}
function setGlow(pos,intensity,size=.25){light.style.left=pct(pos[0]);light.style.top=pct(pos[1]);light.style.width=pct(size);light.style.opacity=String(clamp(intensity))}
function particles(center,p,intensity,forge=false){sparks.forEach((s,i)=>{let a=i*2*pi/18+Math.sin(i*31.7)*.14;let f=(p*1.35+i*.047)%1;let r=(forge?.035:.065)+f*(forge?.16:.23);let x=center[0]+Math.cos(a)*r,y=center[1]+Math.sin(a)*r*.62-(forge?Math.sin(f*pi)*.085:0);s.style.left=pct(x);s.style.top=pct(y);s.style.opacity=String(clamp(intensity*(1-f)));s.style.transform='translate(-50%,-50%) scale('+(.65+(i%3)*.25)+') rotate('+a+'rad)'})}
const pi=Math.PI;
function hideParticles(){sparks.forEach(s=>s.style.opacity='0')}
function clearTiles(){tiles.forEach(e=>e.style.opacity='0');stage.dataset.collected='0'}
function caption(main,secondary){if(status.textContent!==main)status.textContent=main;if(substatus.textContent!==secondary)substatus.textContent=secondary}
function forge(p){
 let pos=start,robotPose=0,dir=1,walk=false,count=0;
 const collecting=clamp((p-.39)/.53)*7,idx=Math.min(6,Math.floor(collecting)),f=clamp(collecting-idx);
 if(p<.13){pos=lerp(start,scatter[0],ease(clamp(p/.13)));walk=true}
 else if(p<.39){pos=scatter[0];robotPose=3}
 else if(p<.92){
  const origin=idx===0?scatter[0]:dock;
  const target=scatter[idx];
  if(f<.40){pos=lerp(origin,target,ease(f/.40));robotPose=Math.floor(f*18)%2;dir=target[0]>=origin[0]?1:-1;walk=true}
  else if(f<.52){pos=target;robotPose=2;dir=1}
  else if(f<.90){pos=lerp(target,dock,ease((f-.52)/.38));robotPose=2;dir=1;walk=true}
  else {pos=dock;robotPose=2}
  count=idx+(f>=.995?1:0)
 }else{count=7;pos=lerp(dock,end,ease(clamp((p-.92)/.08)));robotPose=p>.985?3:Math.floor(p*55)%2;walk=p<.985}
 // Deterministic scroll timeline: delayed launch, ballistic arc, bounce, robot pickup, carry, deposit.
 for(let i=0;i<7;i++){
  const launch=clamp((p-(.115+i*.014))/.18);
  if(p<.115+i*.014){setTile(i,nozzle,0);continue}
  if(launch<1){const a=ease(launch),q=lerp(nozzle,scatter[i],a);q[1]-=Math.sin(pi*launch)*(.18+.018*(i%3));setTile(i,q,Math.min(1,launch*8),(1-launch)*(i%2?-125:125),.5+launch*.5);continue}
  if(p<.39){const bounce=clamp((p-(.295+i*.014))/.07);const q=[...scatter[i]];q[1]-=Math.abs(Math.sin(bounce*pi*2))*(1-bounce)*.034;setTile(i,q,1,0);continue}
  if(p>=.92||i<idx){setTile(i,stored[i],1,0,.81);continue}
  if(i>idx||f<.40){setTile(i,scatter[i],1,0);continue}
  if(f<.52){const q=lerp(scatter[i],[pos[0],pos[1]-.103],ease((f-.40)/.12));setTile(i,q,1,0,.84)}
  else if(f<.90){setTile(i,[pos[0],pos[1]-.103],1,0,.84)}
  else{setTile(i,lerp([dock[0],dock[1]-.103],stored[i],ease((f-.90)/.10)),1,0,.81)}
 }
 placeRobot(pos,walk&&robotPose!==2?Math.floor(p*62)%2:robotPose,walk,dir,p);
 stage.dataset.collected=String(count);
 if(count!==lastCount){lastCount=count;if(collectionCount)collectionCount.textContent=fa?count.toLocaleString('fa-IR')+' از ۷':count+' / 7';collectionProgress?.setAttribute('aria-valuenow',String(count));if(collectionFill)collectionFill.style.width=(count/7*100)+'%';collectionItems.forEach((item,j)=>item.classList.toggle('collected',j<count));}
 if(p<.115)caption(t('Byte approaches the forge.','بایت به کوره نزدیک می‌شود.'),t('Scroll to release the skill modules.','برای آزادشدن قطعات مهارت اسکرول کن.'));
 else if(p<.39)caption(t('Skills burst into the world.','مهارت‌ها به دنیای بایت فوران می‌کنند.'),t('Keep scrolling as the modules land.','به اسکرول ادامه بده تا قطعات فرود بیایند.'));
 else if(p<.92)caption(t('Byte collects and organizes the modules.','بایت قطعات را جمع و مرتب می‌کند.'),t(count+' / 7 modules collected',count.toLocaleString('fa-IR')+' از ۷ قطعه جمع‌آوری شد'));
 else caption(t('Toolkit assembled.','جعبه‌ابزار تکمیل شد.'),t('7 / 7 modules collected — continue to the workshop.','۷ از ۷ قطعه جمع‌آوری شد — به کارگاه برو.'));
 setGlow(nozzle,p>.10&&p<.43?Math.sin(clamp((p-.10)/.33)*pi):.10,.28);
 particles(nozzle,p, p>.10&&p<.39?Math.sin(clamp((p-.10)/.29)*pi):0,true)
}
function draw(i,p){
 if(i===2){forge(p);return}
 clearTiles();hideParticles();
 let pos,dir=i%2===0?1:-1,walk=p>.10&&p<.83,robotPose=walk?Math.floor(p*34)%2:3;
 if(i===5){pos=lerp(end,project(.7,-1.60,0),ease(clamp(p/.64)));walk=p<.64;robotPose=walk?2:3;dir=-1;setGlow(core,clamp((p-.32)/.44)*.9,.55);particles(core,p,clamp((p-.45)/.35)*.9);caption(t('The engineering core comes alive.','هسته مهندسی روشن می‌شود.'),p>.72?t('Ready for the next chapter.','آماده برای فصل بعدی.'):t('Byte connects the skills into one system.','بایت مهارت‌ها را در یک سیستم به هم متصل می‌کند.'))}
 else{
  const path=ease(clamp((p-.04)/.85));pos=lerp(dir>0?start:end,dir>0?end:start,path);
  if(i===3&&walk)robotPose=2;
  setGlow(i===0?project(-.6,.95,1.62):i===1?project(-1.78,.85,1.9):i===3?project(-1.47,1.34,1.7):project(0,1.05,1.25),.11+.18*Math.sin(p*pi),.25);
  caption(statuses[i],i===0?t('Scroll to guide Byte through the journey.','با اسکرول، بایت را در این مسیر هدایت کن.'):i===3?t('Explore the public learning repositories alongside the scene.','همراه صحنه، مخازن آموزشی را بررسی کن.'):t('Continue scrolling to discover the next chapter.','برای کشف فصل بعد به اسکرول ادامه بده.'))
 }
 placeRobot(pos,robotPose,walk,dir,p)
}
function getProgress(){
 const header=document.querySelector('.header').getBoundingClientRect().height;
 const marker=header+(mobile.matches?stageCol.getBoundingClientRect().height:0)+28;
 let ix=0;for(let i=0;i<chapters.length;i++)if(chapters[i].getBoundingClientRect().top<=marker+1)ix=i;
 const r=chapters[ix].getBoundingClientRect(),length=ix===5?Math.max(innerHeight*.3,r.height-innerHeight*.56):r.height*.88;
 return[ix,clamp((marker-r.top)/Math.max(1,length))]
}
function update(now){
 frame=0;const [i,raw]=getProgress();
 if(current!==i)stageState(i);
 const p=reduced.matches?(i===2?1:.6):replayStart!==null?clamp((now-replayStart)/10000):replayDone?1:raw;
 stage.dataset.progress=p.toFixed(3);progress.style.width=pct(clamp((i+p)/chapters.length));
 draw(i,p);
 if(replayStart!==null){if(p>=1){replayStart=null;replayDone=true;replay.disabled=false}else schedule()}
}
function schedule(){if(!frame)frame=requestAnimationFrame(update)}
function size(){if(mobile.matches){const h=Math.ceil(stageCol.getBoundingClientRect().height);if(h!==resizeHeight){resizeHeight=h;root.style.setProperty('--stage-h',h+'px')}}else{resizeHeight=0;root.style.removeProperty('--stage-h')}schedule()}
addEventListener('scroll',()=>{if(Math.abs(scrollY-lastScroll)>1){replayStart=null;replayDone=false;replay.disabled=false;lastScroll=scrollY}schedule()},{passive:true});
addEventListener('resize',size,{passive:true});mobile.addEventListener?.('change',size);reduced.addEventListener?.('change',()=>{replay.hidden=current!==2||reduced.matches;replayStart=null;replay.disabled=false;schedule()});
replay?.addEventListener('click',()=>{if(current!==2||reduced.matches)return;replayStart=performance.now();replayDone=false;replay.disabled=true;schedule()});
if('ResizeObserver'in window)new ResizeObserver(size).observe(stageCol);
poses.forEach(src=>{const image=new Image();image.src=src});
size();schedule();
// Load scenes just ahead of the user after initial visible render. No external runtime dependency.
if('requestIdleCallback'in window)requestIdleCallback(()=>ensureScene(1),{timeout:800});else setTimeout(()=>ensureScene(1),300);
})();
