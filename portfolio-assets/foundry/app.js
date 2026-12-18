const cfg=JSON.parse(document.querySelector('#foundry-config').textContent),fa=cfg.fa;
const t=(en,pe)=>fa?pe:en, q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)], canvas=q('#workshop'), sections=qa('[data-stage]'), tags=q('[data-scene-tags]'), tip=q('[data-tip]'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
let world=null, active=0, lite=false, reportData=null, reportKey='activity',currentRows=[],frame=0,last=0,drag=null,book=-1,localDone=new Set(),lastHover=null,started=false;
const validKey=id=>Math.max(0,Math.min(sections.length-1,Number(id)||0));
function statusSkill(s){
 const done=new Set(s.done||[]);localDone=done;
 q('[data-collected]').textContent=done.size+' / 7';
 qa('[data-skill]').forEach((b,i)=>{const isDone=done.has(i),queued=s.queued?.includes(i)||s.busy===i;b.setAttribute('aria-pressed',String(isDone));b.disabled=isDone||!!queued;b.querySelector('.chip-status').textContent=isDone?'✓':queued?'…':'+';});
 const msg=s.scattering?t('Modules are emerging from the forge…','قطعات در حال خروج از کوره هستند…'):done.size===7?t('Assembly complete. All seven modules are in place.','مونتاژ کامل شد؛ هر هفت قطعه در جای خود قرار گرفتند.'):s.busy>=0?t('Rook is collecting '+cfg.skills[s.busy]+'.','ربات در حال جمع‌آوری '+cfg.skills[s.busy]+' است.'):t('Select a module in the scene or here.','یک ماژول را در صحنه یا اینجا انتخاب کن.');
 q('[data-skill-status]').textContent=msg;canvas.dataset.collected=String(done.size);
}
function statusNetwork(i,finished){
 const label=t(['Workstation A','Workstation B','Server'],['ایستگاه A','ایستگاه B','سرور'])[i];
 qa('[data-net]').forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
 q('[data-net-status]').textContent=finished?t('Simulated packet delivered to '+label+'.','بسته شبیه‌سازی‌شده به '+label+' رسید.'):t('Routing a simulated packet to '+label+'…','در حال ارسال بسته شبیه‌سازی‌شده به '+label+'…');canvas.dataset.network=finished?'delivered':'routing';
}
function schedule(){if(!frame&&!lite&&!document.hidden)frame=requestAnimationFrame(loop)}
function loop(ts){frame=0;if(!world||lite||document.hidden){last=0;return}const dt=last?Math.min(.12,(ts-last)/1000):.016;last=ts;const moving=world.render(dt,ts);canvas.dataset.stage=String(active);updateTags();if(moving)schedule();else last=0}
function setActive(i){
 i=validKey(i);if(active!==i||!started){active=i;started=true;qa('.chapter-nav [data-station]').forEach(a=>{if(Number(a.dataset.station)===i)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
 q('[data-chapter-number]').textContent=String(i+1).padStart(2,'0')+' / '+String(sections.length).padStart(2,'0');
 q('[data-chapter-label]').textContent=cfg.names[i];
 q('[data-prev]').href='#'+cfg.ids[Math.max(0,i-1)];
 q('[data-next]').href='#'+cfg.ids[Math.min(i+1,sections.length-1)];
 q('[data-prev]').setAttribute('aria-disabled',String(i===0));q('[data-next]').setAttribute('aria-disabled',String(i===sections.length-1));
 world?.setStage(i);updateTags();schedule();
 if(i===4&&!reportData)loadReports();
 }}
function watchScroll(){const mobile=innerWidth<=880;const y=mobile&&!lite?innerHeight*.72:innerHeight*.5;let best=0,d=Infinity;for(let i=0;i<sections.length;i++){const r=sections[i].getBoundingClientRect();const dist=(y<r.top?r.top-y:y>r.bottom?y-r.bottom:0);if(dist<d){best=i;d=dist}}
 setActive(best);const max=document.documentElement.scrollHeight-innerHeight;q('[data-progress-bar]').style.width=(max>0?Math.max(0,Math.min(1,scrollY/max))*100:0)+'%';
}
function go(i){i=validKey(i);const target=sections[i];setActive(i);if(history.replaceState)history.replaceState(null,'','#'+cfg.ids[i]);const top=target.getBoundingClientRect().top+scrollY-(innerWidth<=880&&!lite?document.querySelector('.world').getBoundingClientRect().bottom:0);window.scrollTo({top:Math.max(0,top),behavior:reduced.matches?'auto':'smooth'});q('.chapter-nav').classList.remove('open');q('[data-menu]').setAttribute('aria-expanded','false');schedule()}
let scrollTimer=0;window.addEventListener('scroll',()=>{if(!scrollTimer)scrollTimer=requestAnimationFrame(()=>{scrollTimer=0;watchScroll()})},{passive:true});
window.addEventListener('resize',()=>{world?.resize();watchScroll();schedule()},{passive:true});
const legacyHashes={top:'welcome',start:'welcome',about:'teaching',expertise:'skills',learning:'teaching',credentials:'contact'};const hashStage=()=>cfg.ids.indexOf(legacyHashes[location.hash.slice(1)]||location.hash.slice(1));window.addEventListener('hashchange',()=>{const i=hashStage();if(i>=0)go(i)});
qa('[data-station]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();go(Number(a.dataset.station))}));
q('[data-prev]').addEventListener('click',e=>{e.preventDefault();go(active-1)});q('[data-next]').addEventListener('click',e=>{e.preventDefault();go(active+1)});
q('[data-menu]').addEventListener('click',()=>{const open=q('.chapter-nav').classList.toggle('open');q('[data-menu]').setAttribute('aria-expanded',String(open))});
function theme(dark){document.documentElement.dataset.theme=dark?'dark':'light';try{localStorage.setItem('foundry-theme',dark?'dark':'light')}catch{}world?.theme(dark);q('[data-theme-button]').textContent=dark?'☀':'◐';schedule()}
q('[data-theme-button]').addEventListener('click',()=>theme(document.documentElement.dataset.theme!=='dark'));theme(document.documentElement.dataset.theme!=='light');
function setLite(value,fromError=false){lite=!!value;document.body.classList.toggle('lite',lite);world?.suspend(lite);qa('[data-lite]').forEach(btn=>{btn.textContent=lite?t('3D view','نمای سه‌بعدی'):t('Text view','نسخه متنی');btn.disabled=fromError});
 if(!lite){world?.resize();if(!world&&!fromError)initWorld();schedule()}else{cancelAnimationFrame(frame);frame=0;last=0;tags.replaceChildren();if(!reportData)loadReports()}
 const id=active;requestAnimationFrame(()=>go(id));}
qa('[data-lite]').forEach(b=>b.addEventListener('click',()=>setLite(!lite)));
qa('[data-orbit]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.orbit==='reset')world?.resetView();else world?.zoomBy(b.dataset.orbit==='+'?.83:1.2);schedule()}));
function selectSkill(i){if(world&&!lite){world.selectSkill(i);schedule()}else{localDone.add(i);statusSkill({done:[...localDone],busy:-1})}}
qa('[data-skill]').forEach(b=>b.addEventListener('click',()=>selectSkill(Number(b.dataset.skill))));
q('[data-reset-skills]').addEventListener('click',()=>{if(world&&!lite){world.resetSkills();schedule()}else{localDone.clear();statusSkill({done:[],busy:-1})}});
function selectNetwork(i){if(world&&!lite){world.selectNetwork(i);schedule()}else statusNetwork(i,true)}
qa('[data-net]').forEach(b=>b.addEventListener('click',()=>selectNetwork(Number(b.dataset.net))));
function chooseBook(i){if(cfg.books[i]===undefined)return;book=i;qa('[data-book]').forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));const detail=q('[data-book-detail]'),entry=cfg.books[i];detail.replaceChildren();const desc=document.createElement('p');desc.textContent=entry.name+' — '+entry.desc;const a=document.createElement('a');a.href=entry.href;a.textContent=t('Open repository ↗','مشاهده مخزن ↗');detail.append(desc,a);world?.chooseBook(i);schedule()}
qa('[data-book]').forEach(b=>b.addEventListener('click',()=>chooseBook(Number(b.dataset.book))));
function showReport(key){reportKey=key;qa('[data-report]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.report===key)));if(!reportData?.reports?.[key])return;const d=reportData.reports[key];q('[data-report-total]').textContent=d.total;q('[data-report-date]').textContent=d.date;const rows=q('[data-report-list]');rows.replaceChildren();currentRows=d.rows||[];
 currentRows.forEach((r,i)=>{const b=document.createElement('button');b.type='button';b.className='report-row';b.dataset.row=i;let label=document.createElement('span');label.textContent=r.label;let val=document.createElement('b');val.textContent=r.value+' · '+Number(r.percent).toFixed(2)+'%';b.append(label,val);b.addEventListener('click',()=>selectBar(i));rows.append(b)});q('[data-report-selection]').textContent=t('Select a bar to see its value.','یک میله را برای نمایش مقدارش انتخاب کن.');world?.setReport(currentRows);schedule();}
function selectBar(i){const r=currentRows[i];if(!r)return;world?.chooseBar(i);qa('[data-row]').forEach((b,n)=>b.classList.toggle('is-selected',n===i));q('[data-report-selection]').textContent=r.label+' — '+r.value+' ('+Number(r.percent).toFixed(2)+'%)';schedule()}
qa('[data-report]').forEach(b=>b.addEventListener('click',()=>showReport(b.dataset.report)));
let loading=false;
async function loadReports(){if(loading||reportData)return;loading=true;try{const r=await fetch(cfg.reportURL,{cache:'no-cache'});if(!r.ok)throw Error('Missing archived reports');reportData=await r.json();let d=reportData.stats;const summary=q('[data-report-summary]');summary.textContent=t('GitHub · '+d.date+' — '+d.repositories+' repositories · '+d.stars+' stars · '+d.contributions+' contributions','گیت‌هاب · '+d.date+' — '+d.repositories+' مخزن · '+d.stars+' ستاره · '+d.contributions+' مشارکت');showReport(reportKey);
 // Read only data labels from already-public SVG reports when a newer dated report is available.
 for(const [k,d] of Object.entries(reportData.reports)){void(async()=>{try{const res=await fetch(cfg.repoBase+d.file,{mode:'cors',cache:'no-cache',signal:AbortSignal.timeout(6000)});if(!res.ok)return;const doc=new DOMParser().parseFromString(await res.text(),'image/svg+xml');const txt=[...doc.querySelectorAll('text')].map(e=>e.textContent.trim()),date=txt[1]?.match(/\b(20\d\d-\d\d-\d\d)\b/)?.[1];if(!date||date<=d.date)return;const rows=[];for(let i=4;i+3<txt.length;i++){if(/^#\d+$/.test(txt[i])&&/^\d+(?:\.\d+)?%$/.test(txt[i+3])){rows.push({label:txt[i+1],value:txt[i+2],percent:parseFloat(txt[i+3])});i+=3}}if(!rows.length)return;reportData.reports[k]={...d,date,total:txt[2].replace(/^Total:\s*/,''),rows};if(reportKey===k)showReport(k)}catch{}})()}
 }catch(e){q('[data-report-selection]').textContent=t('Reports are available directly on GitHub.','گزارش‌ها مستقیماً در گیت‌هاب قابل مشاهده‌اند.');q('[data-report-date]').textContent='';}finally{loading=false}}
function updateTags(){if(!world||lite||active!==0){if(tags.children.length)tags.replaceChildren();return;}const mobile=innerWidth<=880;if(mobile){if(tags.children.length)tags.replaceChildren();return}
 if(!tags.children.length){for(const tag of world.tagTargets){const b=document.createElement('button');b.type='button';b.className='scene-tag';b.dataset.tag=tag.id;b.textContent=cfg.names[tag.id];b.addEventListener('click',()=>go(tag.id));tags.append(b)}}
 [...tags.children].forEach((el,i)=>{const p=world.projectTag(world.tagTargets[i].pos);const side=fa?p.x<canvas.clientWidth*.68:p.x>canvas.clientWidth*.32;el.hidden=!p.visible||!side;el.style.left=p.x+'px';el.style.top=p.y+'px'})}
function onAction(a){if(!a)return;if(a.type==='contextlost'){setLite(true,true);return}if(a.type==='station'){if(a.id!==active)go(a.id);return}
 const station={skill:2,net:3,bar:4,book:5}[a.type];if(station!==undefined&&active!==station)go(station);
 if(a.type==='skill')selectSkill(a.id);else if(a.type==='net')selectNetwork(a.id);else if(a.type==='bar')selectBar(a.id);else if(a.type==='book')chooseBook(a.id);}
canvas.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType!=='touch')return;drag={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false,pointer:e.pointerId,touch:e.pointerType==='touch'};if(e.pointerType!=='touch')canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!world||lite)return;if(drag&&drag.pointer===e.pointerId){const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)drag.moved=true;if(drag.moved&&(!drag.touch||Math.abs(e.clientX-drag.x)>Math.abs(e.clientY-drag.y))){canvas.classList.add('dragging');world.orbitBy(dx,dy);schedule()}drag.lastX=e.clientX;drag.lastY=e.clientY;tip.style.display='none';return}if(e.pointerType==='touch')return;const a=world.hit(e.clientX,e.clientY);lastHover=a;if(a){canvas.classList.add('hovering');tip.textContent=a.label;tip.style.display='block';const r=canvas.getBoundingClientRect();tip.style.left=Math.min(r.width-170,Math.max(10,e.clientX-r.left+14))+'px';tip.style.top=Math.min(r.height-40,Math.max(8,e.clientY-r.top+16))+'px'}else{canvas.classList.remove('hovering');tip.style.display='none'}});
canvas.addEventListener('pointerup',e=>{if(drag&&drag.pointer===e.pointerId&&!drag.moved&&world&&!lite)onAction(world.hit(e.clientX,e.clientY));drag=null;canvas.classList.remove('dragging');if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)});
canvas.addEventListener('pointercancel',()=>{drag=null;canvas.classList.remove('dragging')});canvas.addEventListener('pointerleave',()=>{tip.style.display='none';canvas.classList.remove('hovering')});
document.addEventListener('keydown',e=>{if(e.target.matches('input, textarea, select, button, summary, a')||e.ctrlKey||e.altKey||e.metaKey)return;if(/^[1-7]$/.test(e.key)){e.preventDefault();go(Number(e.key)-1)}else if(e.key==='ArrowRight'&&e.target===canvas){e.preventDefault();world?.orbitBy(15,0);schedule()}else if(e.key==='ArrowLeft'&&e.target===canvas){e.preventDefault();world?.orbitBy(-15,0);schedule()}else if(e.key==='ArrowUp'&&e.target===canvas){e.preventDefault();world?.orbitBy(0,13);schedule()}else if(e.key==='ArrowDown'&&e.target===canvas){e.preventDefault();world?.orbitBy(0,-13);schedule()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;last=0}else schedule()});
reduced.addEventListener('change',()=>{world?.setReduced(reduced.matches);schedule()});
async function initWorld(){if(world)return;try{const {createWorld}=await import('./world.js?v=20261218b');world=createWorld({canvas,fa,names:cfg.names,reduced:reduced.matches,onAction,onSkill:statusSkill,onNetwork:statusNetwork,onReady:()=>{q('[data-world-load]').hidden=true;canvas.dataset.ready='true'}});world.theme(document.documentElement.dataset.theme!=='light');world.setStage(active);if(currentRows.length)world.setReport(currentRows);if(book>=0)world.chooseBook(book);canvas.dataset.engine='three.js-r'+world.getInfo().revision;canvas.dataset.backend=world.getInfo().backend;window.addEventListener('resize',()=>schedule());schedule();}
 catch(err){console.error('3D initialization:',err);q('[data-world-load]').textContent=t('WebGL unavailable. Showing the text version.','WebGL در دسترس نیست؛ نسخه متنی نمایش داده می‌شود.');setLite(true,true)}}
statusSkill({done:[],busy:-1});watchScroll();const initial=hashStage();if(initial>0)requestAnimationFrame(()=>go(initial));loadReports();initWorld();
