import * as T from './vendor/three.module.min.js';
import { SoftwareRenderer } from './software.js?v=20261218b';

const W=0xeee7d6,INK=0x272721,CHAR=0x3c3b35,METAL=0x68665c,ORANGE=0xf08b39,AGED=0x9b7856,PAPER=0xe6d7b6,STEEL=0x91938d,BLACK=0x1e201e;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), lerp=(a,b,t)=>a+(b-a)*t, ease=t=>t*t*(3-2*t);
const palette=[0xeb813b,0xb6a08b,0x6d9187,0xc0ad76,0x8795a0,0x917a70,0xd3c0a0,0x957653,0x70827a,0x9ca49a];
const labels=['Python','Rust','Go','JavaScript','C++','Dart','SQL'];
const chipColors=[0xcfb569,0xcc6c34,0x7daba5,0xd4ac51,0x7394a7,0x7c9fa1,0xa48c71];
export function createWorld({canvas,fa,names,onAction,onSkill,onNetwork,onReady,reduced=false}){
 let renderer;try { const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'}); if(gl)renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:false,powerPreference:'high-performance'}); } catch{} if(!renderer)renderer=new SoftwareRenderer(canvas);
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65)); renderer.outputColorSpace=T.SRGBColorSpace; renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.15;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene();scene.background=new T.Color(0x282824);scene.fog=new T.Fog(0x282824,45,95);
 const camera=new T.PerspectiveCamera(39,1,.1,150);
 let dark=true,active=0,orbit=0,elevOffset=0,zoom=1,viewChanged=true,suspended=false,w=1,h=1,mobile=false;
 const hemisphere=new T.HemisphereLight(0xffeed9,0x676661,2.2);scene.add(hemisphere);
 const ambient=new T.AmbientLight(0xffffff,.25);scene.add(ambient);
 const key=new T.DirectionalLight(0xffe6c6,3.8);key.position.set(-11,24,17);key.castShadow=true;key.shadow.mapSize.set(window.innerWidth<=880?1024:2048,window.innerWidth<=880?1024:2048);key.shadow.camera.left=-17;key.shadow.camera.right=17;key.shadow.camera.top=20;key.shadow.camera.bottom=-20;key.shadow.camera.near=1;key.shadow.camera.far=60;key.shadow.normalBias=.035;key.shadow.bias=-.0002;key.shadow.radius=3;scene.add(key);
 const fill=new T.DirectionalLight(0xc8d4e0,1.25);fill.position.set(13,10,-10);scene.add(fill);
 let floorMat;const matCache=new Map(),geoCache=new Map(),interactive=[],tagTargets=[],actionRoots=[];
 const mat=(color,rough=.72,metal=.08,extra={})=>{const key=[color,rough,metal,JSON.stringify(extra)].join('|');if(!matCache.has(key))matCache.set(key,new T.MeshStandardMaterial({color,roughness:rough,metalness:metal,...extra}));return matCache.get(key)};
 const group=(parent,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g};
 const geom=(key,fn)=>{if(!geoCache.has(key))geoCache.set(key,fn());return geoCache.get(key)};
 function mesh(parent,g,m,x=0,y=0,z=0,shadow=true){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o}
 function roundedGeo(w,h,d,r){const key='r'+[w,h,d,r];return geom(key,()=>{r=Math.min(r,w/3,h/3,d/3);const x=-w/2+r,y=-h/2+r,ww=w-2*r,hh=h-2*r;const s=new T.Shape();s.moveTo(x,y);s.lineTo(x+ww,y);s.lineTo(x+ww,y+hh);s.lineTo(x,y+hh);s.closePath();const g=new T.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelSegments:2,steps:1,curveSegments:2});g.translate(0,0,-(d-2*r)/2);g.computeVertexNormals();return g})}
 const box=(p,x,y,z,w,h,d,m,r=0,cast=true)=>mesh(p,r>0?roundedGeo(w,h,d,r):geom('b'+[w,h,d],()=>new T.BoxGeometry(w,h,d)),typeof m==='number'?mat(m):m,x,y,z,cast);
 const cyl=(p,x,y,z,r,h,m,r2=r,n=16,cast=true)=>mesh(p,geom('c'+[r,r2,h,n],()=>new T.CylinderGeometry(r2,r,h,n)),typeof m==='number'?mat(m):m,x,y,z,cast);
 const sphere=(p,x,y,z,r,m,cast=true)=>mesh(p,geom('s'+r,()=>new T.SphereGeometry(r,16,12)),typeof m==='number'?mat(m):m,x,y,z,cast);
 function pipe(p,pts,r,m,segments=32){const curve=new T.CatmullRomCurve3(pts.map(a=>v(...a)));const tube=mesh(p,new T.TubeGeometry(curve,segments,r,7,false),typeof m==='number'?mat(m):m,0,0,0,false);return {curve,tube}}
 function lineBetween(p,a,b,r,m){const aa=v(...a),bb=v(...b),dir=bb.clone().sub(aa);const o=cyl(p,...aa.clone().add(bb).multiplyScalar(.5).toArray(),r,dir.length(),m,r,12,false);o.quaternion.setFromUnitVectors(v(0,1,0),dir.normalize());return o}
 function makeTexture(width,height,draw){const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d');draw(ctx,width,height);const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tx}
 function badge(p,text,x,y,z,w,h,{bg='#282824',fg='#eee7d6',accent='#f08b39',sub='',horizontal=false,vertical=false,size=75,align='center'}={}){
   const tx=makeTexture(1024,Math.max(128,Math.round(1024*h/w)),(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.strokeStyle=accent;c.lineWidth=7;c.beginPath();c.moveTo(20,18);c.lineTo(20,H-18);c.stroke();c.fillStyle=fg;c.textAlign=align;c.textBaseline='middle';c.font='700 '+Math.min(size,H*.6)+'px Arial';const cx=align==='left'?50:W/2;c.fillText(text,cx,sub?H*.37:H*.51,W-80);if(sub){c.font='500 '+Math.min(33,H*.24)+'px Arial';c.fillStyle=accent;c.fillText(sub,cx,H*.72,W-80)}});
   const o=mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx,side:T.DoubleSide}),x,y,z,false);if(horizontal)o.rotation.x=-Math.PI/2;if(vertical)o.rotation.y=Math.PI/2;return o
 }
 function screen(p,x,y,z,w,h,kind='code'){
  const tx=makeTexture(1024,640,(c,W,H)=>{c.fillStyle='#242824';c.fillRect(0,0,W,H);c.fillStyle='#373a32';c.fillRect(0,0,W,55);c.fillStyle='#f08b39';c.beginPath();c.arc(29,28,8,0,7);c.fill();c.fillStyle='#eadfc8';c.font='25px monospace';c.fillText(kind==='network'?'NETWORK / SIMULATOR':kind==='contact'?'CONNECT / CHANNELS':kind==='reports'?'ACTIVITY / CONSOLE':'WORKSPACE / EDITOR',55,36);
  c.fillStyle='#a8a899';c.font='22px monospace';if(kind==='network'){const pts=[[150,215],[500,130],[865,215],[500,480]];c.strokeStyle='#bd8c55';c.lineWidth=6;pts.forEach(([x,y])=>{c.beginPath();c.moveTo(500,310);c.lineTo(x,y);c.stroke()});pts.forEach(([x,y],i)=>{c.fillStyle=i===3?'#d78546':'#697565';c.fillRect(x-70,y-40,140,80);c.fillStyle='#f3eadb';c.fillText(['A','SWITCH','B','SERVER'][i],x-40,y+8)});c.fillStyle='#d78546';c.fillRect(425,265,150,90)}else if(kind==='contact'){c.font='bold 45px monospace';c.fillStyle='#f1d4ae';c.fillText('HELLO, WORLD.',60,200);c.font='28px monospace';['GitHub  / Shayan-02','LinkedIn / shahbazea','Telegram / @shahbazea'].forEach((a,i)=>c.fillText(a,65,300+i*57))}else if(kind==='reports'){c.strokeStyle='#77776b';for(let i=0;i<5;i++){c.beginPath();c.moveTo(80,125+i*87);c.lineTo(950,125+i*87);c.stroke()}[.45,.8,.58,.67,.91,.72].forEach((n,i)=>{c.fillStyle=i%2?'#b49e7c':'#db8442';c.fillRect(140+i*135,490-n*340,65,n*340)});c.fillStyle='#e7d4af';c.fillText('SAVED REPORTS',70,560)}else{const lines=['const curiosity = true;','function build(idea) {','  const plan = learn(idea);','  return create(plan);','}','// study  /  practice  /  share','for (const skill of skills) {','  workshop.assemble(skill);','}'];lines.forEach((s,i)=>{c.fillStyle='#6b7366';c.fillText(String(i+1).padStart(2,'0'),35,115+i*50);c.fillStyle=i===5?'#909884':i===1||i===6?'#f0a45f':'#e5dcc3';c.fillText(s,105,115+i*50)})}});
  box(p,x,y,z-.045,w+.17,h+.17,.20,CHAR,.045);const o=mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx}),x,y,z+.065,false);box(p,x+w*.44,y-h*.52,z+.075,.07,.025,.02,ORANGE,.008,false);return o}
 function bolt(p,x,y,z,r=.035){let o=cyl(p,x,y,z,r,.025,STEEL,r,6,false);return o}
 function pick(root,action){root.userData.action=action;interactive.push(root);actionRoots.push(root);return root}
 function contactShadow(p,x,z,w,d){const t=makeTexture(128,128,(c,W,H)=>{const g=c.createRadialGradient(W/2,H/2,1,W/2,H/2,W/2);g.addColorStop(0,'rgba(0,0,0,.33)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,W,H)});const o=mesh(p,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}),x,.025,z,false);o.rotation.x=-Math.PI/2;return o}
 const base=group(scene);
 // Ground, architectural plinth and concrete slabs.
 floorMat=mat(0x4c4940,.97,.03);const groundMat=new T.MeshStandardMaterial({color:0x282824,roughness:1});const ground=mesh(scene,new T.PlaneGeometry(200,200),groundMat,0,-.52,0,false);ground.rotation.x=-Math.PI/2;
 box(base,0,-.235,0,23.5,.44,15.7,0x383630,.12);box(base,0,-.015,0,23.2,.10,15.4,floorMat,.04);
 box(base,0,-.27,7.77,22.95,.11,.08,ORANGE,.012,false);box(base,11.67,-.27,0,.08,.11,15.4,ORANGE,.012,false);
 for(let i=0;i<3;i++){for(let j=0;j<2;j++){const x=(i-1)*7.5,z=j?4:-4;box(base,x,.045,z,7.12,.10,6.65,mat(j?0x777268:0x716c62,.96),.04,false);box(base,x,.104,z+(j?3.14:-3.14),6.86,.015,.07,0xa19a87,.008,false);for(let n=0;n<3;n++)box(base,x-2.37+n*2.37,.102,z,.015,.005,6.45,0x5d594f,0,false)}}
 // Main aisle and crossing lines / hazard stripes.
 box(base,0,.075,0,22.4,.035,1.20,0x34362f,.02,false);
 for(let ix=-10;ix<=10;ix++)box(base,ix,.102,0,.49,.012,.055,0xc4a36f,0,false);
 for(let x of [-3.75,3.75]){box(base,x,.075,0,.30,.03,14.4,0x403f35,.02,false);for(let z=-6;z<7;z+=.55)box(base,x,.103,z,.16,.012,.26,(Math.round(z*4)%2===0)?0xaa773f:0x363830,0,false)}
 // Back wall, side end posts, high windows, pipes and shelves.
 const wall=group(base,0,0,-7.47);
 for(let j=0;j<7;j++){const x=-9.9+j*3.3;box(wall,x,.25,0,3.3,.5,.21,0x39372f,.025);box(wall,x,1.73,0,3.3,2.49,.20,0x57534a,.035)}
 for(let k=0;k<7;k++){const x=-9.75+k*3.25;box(wall,x,1.94,.13,2.88,1.56,.095,0x242922,.035);box(wall,x,1.94,.187,2.68,1.38,.025,0x99978c,0);box(wall,x,1.94,.206,2.56,1.28,.018,mat(0x8c9391,.38,.2),0,false);box(wall,x,1.94,.23,.055,1.28,.04,CHAR,0,false);box(wall,x,1.94,.23,2.56,.04,.04,CHAR,0,false);box(wall,x,1.17,.23,2.89,.12,.23,AGED,.012);box(wall,x-1.6,1.74,.07,.11,2.4,.25,CHAR,.01)}
 for(let x of [-11.4,11.4]){box(base,x,1.52,-6.9,.26,3.0,.34,CHAR,.045);box(base,x,.16,-6.9,.58,.28,.62,0x9c6a3e,.04);box(base,x,.25,1.3,.13,.5,10.5,0x454239,.035);box(base,x,.54,1.3,.24,.08,10.4,METAL,.02)}
 pipe(base,[[-11.15,2.8,-7.25],[-7,2.8,-7.25],[0,2.8,-7.25],[7,2.8,-7.25],[11.12,2.8,-7.25]],.075,ORANGE,24);
 for(let x=-10;x<11;x+=2.5)box(base,x,2.81,-7.23,.14,.18,.20,STEEL,.015,false);
 // Threshold at the front of the building.
 for(let x of [-9,-6,-3,0,3,6,9]){box(base,x,.045,7.53,2.25,.04,.13,0x8d7a59,.01,false);box(base,x,.079,7.55,.62,.025,.055,ORANGE,.005,false)}
 const stations=[null,group(base,-7.5,.10,-4),group(base,0,.10,-4),group(base,7.5,.10,-4),group(base,-7.5,.10,4),group(base,0,.10,4),group(base,7.5,.10,4)];
 function zonePlate(g,num,name,front=false){const zz=front?2.75:2.75;badge(g,String(num).padStart(2,'0')+'  /  '+name,0,.125,zz,3.7,.45,{bg:'#655e50',fg:'#f5e8ce',accent:'#f2a14e',horizontal:true,size:57});for(let x of [-3.25,3.25])box(g,x,.125,2.96,.14,.04,.4,ORANGE,.006,false)}
 // A distinctive physical workstation frame, front panel and legs.
 function workbench(p,x,z,w=4.8,d=1.75,h=1.25,{top=0x9a7958,body=CHAR,drawers=false}={}){
   const g=group(p,x,0,z);box(g,0,h-.08,0,w,.17,d,top,.06);
   box(g,0,h-.21,0,w-.06,.13,d-.08,body,.02);
   for(let xx of [-w/2+.24,w/2-.24])for(let zz of [-d/2+.18,d/2-.18]){box(g,xx,(h-.25)/2,zz,.17,h-.25,.17,body,.025);box(g,xx,.04,zz,.30,.08,.30,BLACK,.035)}
   box(g,0,.30,-d/2+.21,w-.30,.1,.14,body,.008);box(g,0,.44,-d/2+.22,w-.44,.1,.10,METAL,.008,false);
   if(drawers){box(g,w*.31,.68,0,.88,.92,d-.18,body,.04);for(let i=0;i<3;i++){box(g,w*.31,.40+i*.30,d/2-.08,.80,.25,.07,0x6f6b60,.02);box(g,w*.31,.43+i*.30,d/2-.02,.35,.035,.075,STEEL,.01)}}
   return g
 }
 function chair(p,x,z){const g=group(p,x,0,z);cyl(g,0,.28,0,.11,.52,STEEL,.10);for(let n=0;n<5;n++){const a=n*Math.PI*2/5;lineBetween(g,[0,.15,0],[Math.cos(a)*.47,.10,Math.sin(a)*.47],.055,CHAR);const wheel=cyl(g,Math.cos(a)*.48,.08,Math.sin(a)*.48,.09,.08,BLACK);wheel.rotation.z=Math.PI/2}box(g,0,.64,0,.84,.16,.75,0x3a3933,.06);lineBetween(g,[0,.61,-.3],[0,1.14,-.38],.06,STEEL);box(g,0,1.13,-.39,.76,.62,.15,0x4d4a3f,.055);return g}
 function book(p,x,y,z,w,h,d,color,txt){let g=group(p,x,y,z);box(g,0,0,0,w,h,d,mat(color,.86,.04),.025);box(g,0,0,d*.12,w*.83,h*.87,d*.75,PAPER,.015,false);box(g,0,0,d*.46,w,h*.99,.045,color,.012,false);if(txt)badge(g,txt,0,0,d*.50+.027,w*.79,Math.min(h*.70,.39),{bg:'#39372f',fg:'#f7e9d1',accent:'#d58a48',size:64});return g}
 function monitor(p,x,y,z,w=1.32,h=.86,k='code'){const g=group(p,x,y,z);screen(g,0,h*.53,0,w,h,k);box(g,0,.23,-.13,.14,.43,.13,CHAR,.018);box(g,0,.047,-.035,.74,.08,.42,CHAR,.026);return g}
 // 02. teaching bay — annotated chalkboard, teacher's desk, equipment and books.
 const teach=stations[1];zonePlate(teach,2,'TEACHING');
 const chalk=group(teach,-.70,0,-2.47);
 box(chalk,0,2.12,0,4.52,2.15,.22,AGED,.055);box(chalk,0,2.12,.135,4.28,1.90,.06,0x3a463d,.025);
 const boardTex=makeTexture(1200,530,(c,W,H)=>{c.fillStyle='#3b483e';c.fillRect(0,0,W,H);c.fillStyle='#f0ead4';c.font='bold 52px monospace';c.fillText('BUILD TO LEARN',45, eighty());function eighty(){return 80}c.strokeStyle='#a4aea0';c.lineWidth=4;c.beginPath();c.moveTo(45,105);c.lineTo(1120,105);c.stroke();c.font='32px monospace';c.fillText('1. Understand the problem',52,187);c.fillText('2. Design a solution',52,248);c.fillText('3. Test. Improve. Explain.',52,309);c.strokeStyle='#e4b46e';c.strokeRect(730,170,370,190);c.fillStyle='#e4b46e';c.font='28px monospace';c.fillText('INPUT → OUTPUT',755,245);c.fillText('practice()',755,302);c.fillStyle='#c8c3ad';c.font='24px monospace';c.fillText('M.Sc. / SOFTWARE ENGINEERING',52,465)});
 mesh(chalk,new T.PlaneGeometry(4.21,1.84),new T.MeshBasicMaterial({map:boardTex}),0,2.12,.172,false);
 box(chalk,0,1.04,.23,4.42,.09,.36,AGED,.018);box(chalk,-1.7,1.105,.27,.25,.035,.065,PAPER,.009,false);box(chalk,-1.35,1.105,.28,.17,.035,.065,ORANGE,.009,false);
 for(let x of [-2,2])box(chalk,x,.92,0,.14,1.83,.14,CHAR,.018);
 const desk=workbench(teach,-.35,-.18,4.75,1.62,1.22,{drawers:true});monitor(desk,-.86,1.23,-.23,1.65,1.04,'code');monitor(desk,.87,1.23,-.23,1.1,.77,'code');
 box(desk,-.48,1.26,.43,1.39,.055,.45,CHAR,.025);for(let i=0;i<13;i++)for(let j=0;j<4;j++)box(desk,-1.10+i*.1,1.296,.29+j*.095,.068,.018,.065,STEEL,.003,false);
 box(desk,1.27,1.27,.42,.20,.11,.34,CHAR,.04);const mug=cyl(desk,-1.92,1.41,.48,.12,.30,ORANGE,.12,18);cyl(desk,-1.92,1.56,.48,.10,.01,0x382a1e,.1,18,false);
 for(let i=0;i<3;i++){const b=book(desk,1.68,1.31+i*.115,.18,.68,.10,.45,[0xb76036,0x7c8b80,0xa99a76][i],'');b.rotation.y=.13-i*.07}
 const tutorChair=chair(teach,-.6,1.72);tutorChair.rotation.y=Math.PI;
 const stand=group(teach,2.6,0,-1.88);
 box(stand,0,1,0,.75,2,.75,CHAR,.05);for(let i=0;i<4;i++){box(stand,0,.25+i*.49,.395,.69,.36,.045,0x7d776a,.02);box(stand,0,.25+i*.49,.43,.26,.045,.06,STEEL,.012)}
 pick(teach,{type:'station',id:1,label:fa?'میز آموزش':'Teaching desk'});
 tagTargets.push({pos:v(-7.5,3.9,-4.8),id:1});
 // 03. Skill forge, mechanical staging bench and seven independently movable modules.
 const skill=stations[2];zonePlate(skill,3,'MODULE BENCH');
 const bench=workbench(skill,.25,-1.15,5.75,1.88,1.18,{top:0x7e7765,body:0x383b35,drawers:false});
 box(bench,0,1.22,-.14,5.24,.15,1.53,CHAR,.035);
 box(bench,0,1.32,-.61,5.14,.18,.28,AGED,.025);
 const slotPositions=[],tokens=[],scatter=[],home=[];const txPattern=makeTexture(256,256,(c,W,H)=>{c.fillStyle='#4b4c42';c.fillRect(0,0,W,H);c.strokeStyle='#5e6354';c.lineWidth=2;for(let i=0;i<256;i+=32){c.beginPath();c.moveTo(i,0);c.lineTo(i,256);c.stroke();c.beginPath();c.moveTo(0,i);c.lineTo(256,i);c.stroke()}});const trayMat=mat(0x636858,.75,.1,{map:txPattern});
 for(let i=0;i<7;i++){const x=-2.35+i*.78;box(bench,x,1.307,.06,.69,.062,.78,trayMat,.02);box(bench,x,1.339,.06,.53,.025,.62,BLACK,.012,false);for(let z of [-.32,.44])box(bench,x,1.366,z,.68,.038,.045,ORANGE,.004,false);badge(bench,String(i+1).padStart(2,'0'),x,1.344,.67,.41,.13,{bg:'#4a4b41',fg:'#d2cdbd',accent:'#ce9851',horizontal:true,size:70});slotPositions.push(v(x+.25,1.52+.10,-1.15+.06-4))}
 const machine=group(skill,-2.45,0,-2.18);
 box(machine,0,.14,0,1.48,.27,1.32,CHAR,.045);box(machine,0,1.12,0,1.34,1.72,1.26,0x5b6255,.07);
 box(machine,0,1.58,.65,.95,.56,.05,BLACK,.02);box(machine,0,1.78,.69,.91,.12,.07,ORANGE,.02);box(machine,0,1.22,.68,.93,.12,.07,AGED,.02);
 badge(machine,'MODULES',0,2.06,.693,1.15,.24,{bg:'#30362d',accent:'#f2a056',size:74});
 for(let j=0;j<3;j++){cyl(machine,-.36+j*.36,.76,.69,.055,.04,j===1?ORANGE:STEEL).rotation.x=Math.PI/2;box(machine,-.36+j*.36,.53,.69,.18,.02,.025,0xb6b8a4,.005,false)}
 const conduit=pipe(skill,[[-2.45,1.32,-1.54],[-2.45,1.32,-.55],[-2.32,1.05,.10]],.14,0x8d806b,16);
 const skillAnchor=v(0,0,-4),scatterRel=[[-2.62,.24,.98],[-1.28,.24,1.97],[-.12,.24,.70],[1.22,.24,1.81],[2.65,.24,.92],[-.45,.24,2.64],[2.42,.24,2.40]];
 function makeChip(i){const g=group(scene);const c=chipColors[i];box(g,0,0,0,.62,.24,.64,mat(c,.65,.15),.055);box(g,0,.133,0,.51,.035,.52,0x3e4037,.02);badge(g,labels[i],0,.153,0,.49,.45,{bg:'#3e4037',fg:'#f4e7d0',accent:'#f3a156',horizontal:true,size:labels[i].length>5?170:270});
 for(let n=0;n<5;n++)for(const side of [-1,1])box(g,side*.34,-.037,-.23+n*.115,.09,.045,.045,mat(0xd0b27a,.37,.45),.006,false);return pick(g,{type:'skill',id:i,label:labels[i]})}
 for(let i=0;i<7;i++){const g=makeChip(i);g.position.copy(v(-2.45,1.70,-5.54));g.visible=false;tokens.push(g);scatter.push(v(scatterRel[i][0],scatterRel[i][1]+.10,scatterRel[i][2]-4));home.push(v(-2.45,1.65+i*.04,-5.54))}
 pick(skill,{type:'station',id:2,label:fa?'میز مهارت‌ها':'Skill bench'});
 tagTargets.push({pos:v(0,3.4,-5.0),id:2});
 // 04. Infrastructure zone: real geometry, ports, cables and a simulated switch.
 const net=stations[3];zonePlate(net,4,'IT / NETWORK');
 const racks=[];
 for(let i=0;i<2;i++){const x=-1.77+i*1.52;const rack=group(net,x,0,-1.79);racks.push(rack);box(rack,0,1.48,0,1.29,2.92,1.34,0x383d37,.065);box(rack,0,1.48,.70,1.18,2.77,.06,BLACK,.035);for(let u=0;u<8;u++){const yy=.28+u*.323;box(rack,0,yy,.755,1.08,.27,.11,u%2?0x666a5f:0x51564d,.025);for(let s=0;s<8;s++)box(rack,-.40+s*.115,yy,.822,.095,.075,.035,BLACK,.006,false);box(rack,.47,yy+.063,.82,.055,.05,.024,u%3===0?ORANGE:0x879785,.006,false)}
  for(const x2 of [-.55,.55])box(rack,x2,1.48,.827,.07,2.69,.06,STEEL,.01);badge(rack,i?'NODE 02':'NODE 01',0,2.87,.787,.92,.17,{bg:'#30362e',accent:'#ed9951',size:85});}
 const sw=group(net,.20,0,.17);box(sw,0,.19,0,1.83,.28,.85,0x596257,.055);box(sw,0,.38,0,1.68,.095,.77,0x64695e,.015);for(let j=0;j<8;j++){box(sw,-.68+j*.194,.20,.45,.13,.11,.055,BLACK,.008,false);box(sw,-.68+j*.194,.277,.45,.054,.025,.03,j<3?ORANGE:STEEL,.004,false)}badge(sw,'SWITCH',0,.434,0,1.42,.44,{bg:'#596257',horizontal:true,size:88});
 const router=group(net,2.25,0,-1.74);box(router,0,.16,0,1.30,.26,.79,0x7d8171,.045);for(let x of [-.48,.48])lineBetween(router,[x,.28,-.30],[x,.94,-.44],.035,CHAR);for(let i=0;i<4;i++)box(router,-.3+i*.2,.25,.41,.1,.035,.025,ORANGE,.003,false);badge(router,'ROUTER',0,.298,0,.92,.27,{bg:'#55594f',horizontal:true,size:80});
 const netA=group(net,-2.39,0,1.64),netB=group(net,2.35,0,1.64),dest=[netA,netB,racks[1]],netPaths=[];
 function tinyTerminal(p,l){box(p,0,.21,0,1.2,.32,.82,CHAR,.06);screen(p,0,.81,.19,.86,.53,'network');box(p,0,.41,.49,.85,.045,.29,STEEL,.015);badge(p,l,0,.395,-.28,.87,.23,{bg:'#3a3b33',horizontal:true,size:82})}tinyTerminal(netA,'A');tinyTerminal(netB,'B');
 const paths=[[[.22,.32,.62],[-.46,.14,1.02],[-1.52,.14,1.67],[-2.39,.33,1.64]],[[.22,.32,.62],[1.12,.14,1.02],[2.35,.14,1.28],[2.35,.33,1.64]],[[.18,.32,-.27],[.18,.14,-.66],[-.25,.14,-1.05],[-.25,.42,-1.79],[-.25,1.43,-1.12]]];
 paths.forEach((a,i)=>{const {curve,tube}=pipe(net,a,.043,0xbf8650,30);netPaths.push({curve,tube,base:0xbf8650});pick(dest[i],{type:'net',id:i,label:fa?['ایستگاه A','ایستگاه B','سرور'][i]:['Workstation A','Workstation B','Server'][i]})});
 pipe(net,[[.20,.30,-.24],[1.23,.14,-.61],[2.25,.14,-.99],[2.25,.23,-1.48]],.045,0x9f9b83,24);
 const packet=sphere(net,0,.4,0,.11,mat(0xf4af56,.36,.05,{emissive:0xd36823,emissiveIntensity:.3}),false);packet.visible=false;
 pick(net,{type:'station',id:3,label:fa?'آزمایش شبکه':'Network lab'});tagTargets.push({pos:v(7.5,3.8,-5.0),id:3});
 // 05. The measuring instrument, with individually selectable volumetric bars.
 const reports=stations[4];zonePlate(reports,5,'ACTIVITY');
 const reportBench=workbench(reports,0,-1.07,5.75,1.78,1.07,{top:0x827665,body:CHAR});
 const chart=group(reportBench,0,1.13,.04);box(chart,0,.04,0,5.42,.12,1.46,0x30372f,.035);box(chart,0,.10,-.62,5.36,.06,.05,ORANGE,.005,false);
 for(let i=0;i<11;i++){let x=-2.42+i*.484;box(chart,x,.113,0,.016,.005,1.15,0x858476,0,false)}
 const barItems=[];
 for(let i=0;i<10;i++){let g=group(chart,-2.18+i*.485,.12,-.06);const b=box(g,0,.5,0,.32,1,.49,mat(palette[i],.7,.11),.025);b.position.y=.5;const foot=box(g,0,.042,0,.44,.075,.64,0x5a5c4f,.02);const index=badge(g,String(i+1),0,.085,.38,.30,.18,{bg:'#454a40',horizontal:true,size:90});pick(g,{type:'bar',id:i,label:'Report '+(i+1)});barItems.push({g,b,foot,index,height:0,target:0,visible:true})}
 const reportBoard=group(reports,0,0,-2.53);box(reportBoard,0,2.32,0,4.65,1.95,.13,AGED,.04);screen(reportBoard,0,2.32,.12,4.42,1.73,'reports');
 const panel=group(reports,2.78,0,1.14);box(panel,0,.42,0,.60,.84,.69,CHAR,.04);box(panel,0,.88,.03,.69,.13,.70,AGED,.02);for(let i=0;i<3;i++)cyl(panel,0,.96,-.17+i*.17,.045,.035,i===1?ORANGE:STEEL);
 const reportChair=chair(reports,-.6,1.50);reportChair.rotation.y=Math.PI;pick(reports,{type:'station',id:4,label:fa?'کنسول فعالیت':'Activity console'});tagTargets.push({pos:v(-7.5,3.9,3.0),id:4});
 // 06. Archive of public learning repositories. Physical file volumes are the navigation.
 const archive=stations[5];zonePlate(archive,6,'OPEN CODE');
 const cabinet=group(archive,0,0,-1.55);
 box(cabinet,0,1.29,0,5.38,2.54,.18,0x635b4b,.045);
 for(let y of [.13,1.05,2.03,2.59])box(cabinet,0,y,.42,5.48,.15,.98,AGED,.035);
 for(let x of [-2.67,2.67])box(cabinet,x,1.35,.42,.18,2.64,.98,AGED,.04);
 for(let i=0;i<5;i++){const x=-2.05+i*1.03;const col=[0x9d6946,0x64796f,0xb18b55,0x8b8777,0x6d8290][i];const binder=group(cabinet,x,1.54,.45);box(binder,0,0,0,.78,.85,.73,col,.04);box(binder,0,0,.38,.71,.78,.06,mat(col,.8),.025);box(binder,0,.08,.42,.61,.41,.016,PAPER,.012,false);badge(binder,['PYTHON','PY / MINI','WEB','JS','C++'][i],0,.08,.438,.58,.35,{bg:'#d8cbb2',fg:'#37382f',accent:'#99552f',size:80});cyl(binder,0,-.28,.437,.048,.025,CHAR,.048,12,false).rotation.x=Math.PI/2;pick(binder,{type:'book',id:i,label:['Python Exercises','Python Mini Projects','Mini Web Projects','JavaScript Projects','C++ Learning'][i]});}
 for(let j=0;j<4;j++){const g=group(cabinet,-1.95+j*1.28,.57,.45);box(g,0,0,0,1.13,.70,.78,0x5b5e52,.035);box(g,0,0,.415,1.05,.60,.055,0x8d8068,.027);box(g,0,.12,.46,.32,.07,.055,STEEL,.011)}
 const reader=workbench(archive,.0,1.27,3.6,1.08,.92,{top:0x9a7958,body:CHAR});
 const paper=box(reader,-.45,.999,0,.87,.025,.68,PAPER,.012,false);paper.rotation.y=.08;badge(reader,'OPEN LEARNING',-.45,1.015,0,.76,.53,{bg:'#e2d4b8',fg:'#4d493b',accent:'#b86e39',horizontal:true,size:60,sub:'EXERCISES / EXAMPLES'});
 const b1=book(reader,.81,1.03,-.05,.62,.13,.53,0x6d8276,'');b1.rotation.y=-.12;
 pick(archive,{type:'station',id:5,label:fa?'آرشیو کدها':'Code archive'});tagTargets.push({pos:v(0,3.5,2.7),id:5});
 // 07. Communications desk and exit station.
 const contact=stations[6];zonePlate(contact,7,'CONNECT');
 const conDesk=workbench(contact,-.2,-1.10,4.85,1.70,1.20,{top:0x967555,body:CHAR,drawers:true});const conScreen=monitor(conDesk,-.28,1.20,-.26,1.7,1.12,'contact');pick(conScreen,{type:'station',id:6,label:fa?'راه‌های ارتباطی':'Contact'});
 box(conDesk,-.15,1.242,.41,1.01,.058,.36,CHAR,.022);for(let i=0;i<10;i++)for(let j=0;j<3;j++)box(conDesk,-.57+i*.093,1.275,.30+j*.09,.065,.016,.060,STEEL,.005,false);
 const mail=group(conDesk,1.1,1.29,.35);box(mail,0,0,0,1.18,.11,.83,PAPER,.016);badge(mail,'RESUME',0,.065,0,1.04,.64,{bg:'#e4d7b9',fg:'#393a30',accent:'#b76b3d',sub:'EDUCATION / IT',horizontal:true,size:76});pick(mail,{type:'station',id:6,label:fa?'مدارک و رزومه':'Credentials'});
 const lamp=group(conDesk,-1.89,1.21,.02);cyl(lamp,0,.065,0,.32,.1,CHAR);lineBetween(lamp,[0,.12,0],[0,.77,0],.047,STEEL);lineBetween(lamp,[0,.77,0],[.30,1.03,.12],.052,STEEL);const shade=cyl(lamp,.31,1.03,.12,.32,.21,ORANGE,.16,24);shade.rotation.z=.14;const light=cyl(lamp,.32,.91,.12,.19,.025,mat(0xeed6aa,.5,0,{emissive:0xd4a263,emissiveIntensity:.35}),.19,20,false);
 const conChair=chair(contact,-.4,1.55);conChair.rotation.y=Math.PI;
 const sign=group(contact,2.55,0,-2.18);box(sign,0,1.28,0,1.18,2.52,.23,CHAR,.045);badge(sign,'SS / 02',0,1.88,.125,1.08,.66,{bg:'#343a32',fg:'#f0dfc0',accent:'#e2924f',size:100});for(let i=0;i<3;i++)badge(sign,['GITHUB','LINKEDIN','TELEGRAM'][i],0,1.18-i*.40,.125,1.06,.30,{bg:'#625e50',fg:'#f3e5c8',accent:'#e2924f',size:64});
 pick(contact,{type:'station',id:6,label:fa?'میز ارتباط':'Communication desk'});tagTargets.push({pos:v(7.5,3.45,3.2),id:6});
 // Add small practical details: plant pots, crates, cable drums and floor blocks.
 function plant(p,x,z){const g=group(p,x,0,z);cyl(g,0,.22,0,.19,.43,0x88664f,.28,16);cyl(g,0,.437,0,.25,.035,0x4c4230,.25,18,false);for(let i=0;i<6;i++){const a=i*2.399;const stem=v(Math.cos(a)*.26,.85+(i%3)*.1,Math.sin(a)*.26);lineBetween(g,[0,.43,0],stem.toArray(),.025,0x6f7651);const leaf=sphere(g,stem.x,stem.y,stem.z,.15,0x7c8960,false);leaf.scale.set(1.6,.38,.75);leaf.rotation.z=Math.sin(a)*.7}}
 plant(teach,-2.95,1.9);plant(contact,2.74,2.00);plant(archive,-2.9,-2.4);
 function crate(p,x,z){const g=group(p,x,0,z);box(g,0,.29,0,.77,.58,.70,0x8d7355,.035);for(let k=0;k<3;k++)box(g,-.24+k*.24,.29,.357,.06,.55,.06,0xc0a37a,.007,false);box(g,0,.59,0,.82,.07,.75,AGED,.025)}
 crate(skill,2.85,-2.45);crate(net,2.84,.30);crate(contact,-2.83,-2.45);
 // Rook: a mobile assembly rover, with articulated mast, wheels and gripper.
 const robot=group(scene,0,.1,1.0);const robotBody=group(robot);
 box(robotBody,0,.20,0,.93,.29,.70,mat(0x45483f,.8,.12),.065);
 for(const x of [-.48,.48])for(const z of [-.23,.23]){let wheel=cyl(robotBody,x,.135,z,.145,.12,BLACK,.145,18);wheel.rotation.z=Math.PI/2;let hub=cyl(robotBody,x+(x>0?.068:-.068),.135,z,.091,.022,METAL,.091,14);hub.rotation.z=Math.PI/2}
 box(robotBody,0,.46,0,.77,.38,.61,ORANGE,.055);box(robotBody,0,.60,0,.63,.1,.54,0x6d6a5a,.025);
 cyl(robotBody,0,.74,0,.12,.24,STEEL);const head=group(robotBody,0,.98,0);box(head,0,0,0,.58,.36,.45,W,.055);box(head,0,.018,.239,.49,.23,.06,BLACK,.025);
 for(let x of [-.12,.12])box(head,x,.027,.275,.09,.08,.025,mat(0xe2c18a,.5,.05,{emissive:0xc78742,emissiveIntensity:.3}),.015,false);
 badge(robotBody,'ROOK',0,.455,.320,.57,.20,{bg:'#e7944d',fg:'#302e25',accent:'#765533',size:90});
 const arm=group(robotBody,.33,.68,0);const armUpper=lineBetween(arm,[0,0,0],[.30,.40,.05],.078,STEEL);sphere(arm,.30,.40,.05,.105,CHAR);const fore=group(arm,.30,.40,.05);const forearm=lineBetween(fore,[0,0,0],[.27,-.28,.20],.065,ORANGE);sphere(fore,.27,-.28,.20,.077,METAL);for(let s of [-1,1])lineBetween(fore,[.27,-.28,.20+s*.07],[.30,-.40,.23+s*.09],.037,CHAR);
 contactShadow(robot,0,0,1.5,1.35);
 // Batch the static architecture by material and interaction owner. This preserves
 // per-object picking and leaves every animated part independent, while reducing draw calls.
 function batchStatic(){
   base.updateMatrixWorld(true);
   const dynamic=new Set([packet,...barItems.map(b=>b.g),...cabinet.children.filter(g=>g.userData.action?.type==='book')]);
   const batches=new Map();
   function walk(c,owner){if(dynamic.has(c))return;const next=c.userData.action?c:owner;if(c.isMesh&&c.geometry.attributes.position&&!Array.isArray(c.material)&&!c.material.transparent){
     const key=next.uuid+'|'+c.material.uuid+'|'+c.castShadow;
     if(!batches.has(key))batches.set(key,{owner:next,material:c.material,cast:c.castShadow,meshes:[]});
     batches.get(key).meshes.push(c);return
   }[...c.children].forEach(ch=>walk(ch,next))}
   walk(base,base);
   for(const batch of batches.values()){if(batch.meshes.length<3)continue;
     const inverse=batch.owner.matrixWorld.clone().invert();let count=0;const gs=batch.meshes.map(o=>{let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(inverse.clone().multiply(o.matrixWorld));count+=g.attributes.position.count;return g});
     const p=new Float32Array(count*3),n=new Float32Array(count*3),u=new Float32Array(count*2);let idx=0;
     for(const g of gs){const a=g.attributes.position,b=g.attributes.normal,c=g.attributes.uv;p.set(a.array,idx*3);if(b)n.set(b.array,idx*3);if(c)u.set(c.array,idx*2);idx+=a.count;g.dispose()}
     const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(p,3));geometry.setAttribute('normal',new T.BufferAttribute(n,3));geometry.setAttribute('uv',new T.BufferAttribute(u,2));geometry.computeBoundingSphere();geometry.computeBoundingBox();
     batch.meshes.forEach(o=>o.removeFromParent());const composed=new T.Mesh(geometry,batch.material);composed.castShadow=batch.cast;composed.receiveShadow=true;batch.owner.add(composed);
   }
 }
 if(!renderer.isSoftwareRenderer)batchStatic();
 // Runtime scene controls.
 const focus=[v(0,.35,0),v(-7.5,.97,-4),v(0,.85,-4),v(7.5,1.05,-4),v(-7.5,1.45,4),v(0,1.35,4),v(7.5,1.1,4)];
 const distance=[36.5,11.8,12.0,11.7,12.0,11.5,11.4],theta=[.57,.57,.40,.47,.52,.45,.53],elev=[.70,.58,.76,.65,.58,.55,.57];
 const robotDest=[v(-.2,.1,.1),v(-7.5,.1,-1.5),v(.25,.1,-1.45),v(7.5,.1,-1.3),v(-7.5,.1,6.5),v(0,.1,6.50),v(7.5,.1,6.45)];
 let currentTarget=focus[0].clone(),currentDist=distance[0],currentTheta=theta[0],currentElev=elev[0],robotGoal=robotDest[0].clone(),robotRoute=[],robotDir=0,animTime=0,first=true,
 scatterTime=-1,hasScatter=false,skillDone=new Set(),skillQueue=[],job=null,netJob=null,selectedBar=-1,selectedBook=-1;
 function travelTo(s){
   robotRoute=[];
   const target=robotDest[s].clone(),from=robot.position.clone();
   // Exit through the central aisle. Front bays use the side lane to avoid furniture.
   const lane=x=>x<-3.7?-3.75:x>3.7?3.75:3.75;
   if(from.z>2.5){robotRoute.push(v(from.x,.1,7.05),v(lane(from.x),.1,7.05),v(lane(from.x),.1,0));}
   else robotRoute.push(v(from.x,.1,0));
   if(target.z>2.5){robotRoute.push(v(lane(target.x),.1,0),v(lane(target.x),.1,7.05),v(target.x,.1,7.05));}
   else robotRoute.push(v(target.x,.1,0));
   robotRoute.push(target);robotGoal.copy(robotRoute.shift())
 }
 function setStage(s){if(s===active)return;active=s;orbit=0;elevOffset=0;zoom=1;if(!job)travelTo(s);if(s===2&&!hasScatter)resetSkills();viewChanged=true}
 function resetSkills(){skillDone.clear();skillQueue=[];job=null;robotRoute=[];hasScatter=true;scatterTime=0;tokens.forEach((g,i)=>{g.visible=true;g.position.copy(home[i]);g.rotation.set(0,0,0)});onSkill({done:[],busy:-1,scattering:true});viewChanged=true}
 function selectSkill(i){if(i<0||i>6||skillDone.has(i)||skillQueue.includes(i)||job?.id===i)return;if(!hasScatter)resetSkills();skillQueue.push(i);onSkill({done:[...skillDone],busy:job?.id??i,queued:skillQueue.slice(),scattering:scatterTime>=0});viewChanged=true}
 function selectNetwork(i){if(!netPaths[i])return;netJob={i,t:0};packet.visible=true;onNetwork(i,false);viewChanged=true}
 function setReport(rows){barItems.forEach((it,i)=>{const row=rows[i];it.g.visible=!!row;it.target=row?Math.max(.055,Number(row.percent)*.022):0;it.g.userData.action.label=row?row.label:'Report';it.b.material=mat(palette[i%palette.length],.7,.11);it.foot.material=mat(0x5a5c4f)});selectedBar=-1;viewChanged=true}
 function chooseBar(i){selectedBar=i;barItems.forEach((it,n)=>{it.b.material=mat(n===i?0xeeb26e:palette[n%palette.length],.7,.11)});viewChanged=true}
 function chooseBook(i){if(selectedBook===i)return;const binders=cabinet.children.filter(g=>g.userData.action?.type==='book');binders.forEach((b,j)=>{b.position.z=j===i?.83:.45;b.rotation.y=j===i?-.12:0});selectedBook=i;viewChanged=true}
 function theme(isDark){dark=isDark;const c=isDark?0x282824:0xdcd6c7;scene.background.setHex(c);scene.fog.color.setHex(c);groundMat.color.setHex(c);hemisphere.intensity=isDark?2.2:2.5;key.intensity=isDark?3.8:3.1;fill.intensity=isDark?1.25:1.55;renderer.toneMappingExposure=isDark?1.15:1.04;viewChanged=true}
 function resize(){const rect=canvas.getBoundingClientRect();w=Math.max(1,rect.width);h=Math.max(1,rect.height);mobile=window.innerWidth<=880;renderer.setSize(w,h,false);camera.aspect=w/h;camera.clearViewOffset();if(!mobile){const offset=(fa?1:-1)*w*.17;camera.setViewOffset(w,h,offset,0,w,h)}camera.updateProjectionMatrix();viewChanged=true}
 function zoomBy(n){zoom=clamp(zoom*n,.62,1.48);viewChanged=true}
 function resetView(){orbit=0;elevOffset=0;zoom=1;viewChanged=true}
 function orbitBy(dx,dy){orbit=clamp(orbit+dx*.008,-1.1,1.1);elevOffset=clamp(elevOffset+dy*.004,-.22,.28);viewChanged=true}
 const ray=new T.Raycaster(),ndc=new T.Vector2();
 function resolveObject(o){while(o){if(o.userData.action)return o.userData.action;o=o.parent}return null}
 function hit(x,y){const r=canvas.getBoundingClientRect();if(x<r.left||x>r.right||y<r.top||y>r.bottom)return null;ndc.set((x-r.left)/r.width*2-1,-((y-r.top)/r.height*2-1));ray.setFromCamera(ndc,camera);
 // Intersect scene once so hidden objects and objects behind walls cannot be selected.
 const hits=ray.intersectObjects(scene.children,true);
 for(const h of hits){const o=h.object;if(!o.visible||o.material?.transparent||o.material?.opacity===0)continue;let cur=o;let visible=true;while(cur){if(!cur.visible){visible=false;break}cur=cur.parent}if(!visible)continue;const a=resolveObject(o);if(a)return a; // walk through unselectable floor/trim only
 if(h.distance<camera.position.length()+30)return null}
 return null}
 function projectTag(pos){let p=pos.clone().project(camera);return {x:(p.x*.5+.5)*w,y:(-.5*p.y+.5)*h,visible:p.z<1&&p.z>-1&&p.x>-1&&p.x<1&&p.y>-1&&p.y<1}}
 function tickSkills(dt){if(scatterTime>=0){scatterTime+=dt;let all=true;tokens.forEach((g,i)=>{const t=clamp((scatterTime-i*.065)/.92,0,1);if(t<1)all=false;const f=ease(t);g.position.copy(home[i]).lerp(scatter[i],f);g.position.y+=Math.sin(t*Math.PI)*(1.12+(i%3)*.24);g.rotation.set(Math.sin(t*Math.PI)*(.5+i*.05),(i-3)*.20+Math.sin(t*Math.PI)*2.8,Math.sin(t*Math.PI)*1.8)});if(all){scatterTime=-1;onSkill({done:[...skillDone],busy:skillQueue[0]??-1,scattering:false});}}
 if(scatterTime>=0)return;
 if(!job&&skillQueue.length){robotRoute=[];const i=skillQueue.shift();job={id:i,phase:0,t:0,from:robot.position.clone(),tokenFrom:tokens[i].position.clone()};onSkill({done:[...skillDone],busy:i,queued:skillQueue.slice(),scattering:false})}
 if(!job)return;
 const i=job.id,g=tokens[i],s=scatter[i],d=slotPositions[i],jp=job.phase;
 job.t+=dt;
 if(jp===0){const target=s.clone().add(v(0,0,.55));target.y=.1;robotGoal.copy(target);if(robot.position.distanceTo(target)<.09||job.t>2.7){job.phase=1;job.t=0;job.tokenFrom=g.position.clone()}}
 else if(jp===1){const t=clamp(job.t/.38,0,1);g.position.copy(job.tokenFrom).lerp(robot.position.clone().add(v(.31,.78,.04)),ease(t));arm.rotation.z=-Math.sin(t*Math.PI)*.82;if(t===1){job.phase=2;job.t=0}}
 else if(jp===2){const target=d.clone().add(v(0,0,1.15));target.y=.1;robotGoal.copy(target);g.position.copy(robot.position).add(v(.31,.82,.04));g.rotation.set(0,robot.rotation.y*.25,0);arm.rotation.z=.08;if(robot.position.distanceTo(target)<.10||job.t>3.1){job.phase=3;job.t=0;job.tokenFrom=g.position.clone()}}
 else if(jp===3){const t=clamp(job.t/.48,0,1);g.position.copy(job.tokenFrom).lerp(d,ease(t));g.position.y+=Math.sin(t*Math.PI)*.35;g.rotation.set(0,lerp(g.rotation.y,0,t),0);arm.rotation.z=Math.sin(t*Math.PI)*.35;if(t===1){g.position.copy(d);g.rotation.set(0,0,0);skillDone.add(i);job=null;arm.rotation.z=0;onSkill({done:[...skillDone],busy:-1,queued:skillQueue.slice(),scattering:false});if(!skillQueue.length)travelTo(active)}}
 }
 function render(dt,now){if(suspended)return false;animTime+=dt;const m=reduced?1:1-Math.exp(-dt*5.7),tar=focus[active],dist=distance[active]*zoom*(mobile?(active===0?1.42:1.15):1);
 currentTarget.lerp(tar,m);currentDist=lerp(currentDist,dist,m);currentTheta=lerp(currentTheta,theta[active]+orbit,m);currentElev=lerp(currentElev,elev[active]+elevOffset,m);
 const e=currentElev,a=currentTheta;camera.position.copy(currentTarget).add(v(Math.sin(a)*Math.cos(e)*currentDist,Math.sin(e)*currentDist,Math.cos(a)*Math.cos(e)*currentDist));camera.lookAt(currentTarget);camera.updateMatrixWorld();
 tickSkills(dt);
 if(netJob){netJob.t+=dt;const t=clamp(netJob.t/1.1,0,1);packet.position.copy(netPaths[netJob.i].curve.getPointAt(t));packet.visible=true;packet.scale.setScalar(1+Math.sin(t*Math.PI*4)*.1);if(t===1){onNetwork(netJob.i,true);packet.visible=false;netJob=null}}
 const dir=robotGoal.clone().sub(robot.position);if(dir.length()>.025){const step=Math.min(dir.length(),dt*(reduced?30:6.7));robot.position.addScaledVector(dir.normalize(),step);robot.rotation.y=T.MathUtils.lerp(robot.rotation.y,Math.atan2(dir.x,dir.z),Math.min(1,dt*11));}else if(!job){if(robotRoute.length)robotGoal.copy(robotRoute.shift());head.rotation.y=reduced?0:Math.sin(animTime*.8)*.16;}
 barItems.forEach(it=>{it.height=lerp(it.height,it.target,reduced?1:1-Math.exp(-dt*7));it.b.scale.y=Math.max(.035,it.height);it.b.position.y=it.height*.5+.045;});
 const cameraStill=currentTarget.distanceTo(tar)<.02&&Math.abs(currentDist-dist)<.03&&Math.abs(currentTheta-(theta[active]+orbit))<.003;
 renderer.render(scene,camera);if(first){first=false;onReady?.()}return !cameraStill||!!job||skillQueue.length>0||scatterTime>=0||!!netJob||dir.length()>.04||robotRoute.length>0||barItems.some(it=>Math.abs(it.height-it.target)>.01)
 }
 resize();const ro=new ResizeObserver(resize);ro.observe(canvas);
 const api={setStage,resetSkills,selectSkill,selectNetwork,setReport,chooseBar,chooseBook,theme,resize,hit,projectTag,tagTargets,render,zoomBy,resetView,orbitBy,suspend:v=>{suspended=v;viewChanged=true},getInfo:()=>({revision:T.REVISION,backend:renderer.isSoftwareRenderer?'software':'webgl2',objects:scene.children.length,triangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls,stage:active,tokens:tokens.filter(x=>x.visible).length,collected:skillDone.size}),setReduced:x=>{reduced=x}};
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();suspended=true;onAction?.({type:'contextlost'})});
 return api;
}
