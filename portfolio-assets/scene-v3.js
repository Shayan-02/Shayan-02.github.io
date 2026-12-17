(()=>{
'use strict';
const stage=document.querySelector('[data-stage]');
if(!stage)return;
const canvas=stage.querySelector('canvas'),poster=stage.querySelector('.scene-art'),toggle=stage.querySelector('[data-scene-toggle]'),label=stage.querySelector('[data-scene-label]'),reset=stage.querySelector('[data-scene-reset]'),hint=stage.querySelector('[data-scene-hint]');
const french=document.documentElement.lang==='fa',reduced=matchMedia('(prefers-reduced-motion: reduce)');
let gl,program,vertexBuffer,indexBuffer,indices=0,active=false,loading=false,renderer=null,drag=null,az=-Math.atan2(8,6),el=Math.atan2(5.76,10),tick=0;
const meshURL=new URL('core-mesh-v3.bin.gz',document.currentScript.src);
const vertexSource=`
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec3 aColor;
attribute float aEmit;
uniform mat4 uMatrix;
varying vec3 vNormal;
varying vec3 vColor;
varying float vEmit;
varying vec3 vPos;
void main(){
 vPos=aPos/4096.0;vNormal=aNormal;vColor=aColor;vEmit=aEmit;
 gl_Position=uMatrix*vec4(vPos,1.0);
}`;
const fragmentSource=`
precision mediump float;
varying vec3 vNormal;
varying vec3 vColor;
varying float vEmit;
varying vec3 vPos;
uniform vec3 uEye;
void main(){
 vec3 n=normalize(vNormal);vec3 view=normalize(uEye-vPos);
 vec3 key=normalize(vec3(-0.5,-0.75,1.3));
 vec3 rim=normalize(vec3(0.7,0.65,0.5));
 float diffuse=max(dot(n,key),0.0);
 float rimLight=max(dot(n,rim),0.0);
 float spec=pow(max(dot(n,normalize(key+view)),0.0),24.0);
 float sheen=pow(max(dot(n,normalize(rim+view)),0.0),13.0);
 float fresnel=pow(1.0-max(dot(n,view),0.0),3.0);
 vec3 base=vColor*(0.39+0.65*diffuse)+vColor*vec3(.17,.13,.36)*rimLight;
 vec3 color=base+vec3(.47,.59,.79)*spec+vec3(.24,.17,.72)*sheen+vec3(.18,.22,.38)*fresnel;
 color=mix(color,min(vec3(1.),vColor*1.35+vec3(.12)),vEmit);
 gl_FragColor=vec4(clamp(color,0.,1.),1.);
}`;
function normalize(a){let l=Math.hypot(...a)||1;return a.map(v=>v/l)}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function dot(a,b){return a.reduce((s,v,i)=>s+v*b[i],0)}
function shader(type,source){const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error('Shader compilation failed');return sh}
function schedule(){if(active&&!tick)tick=requestAnimationFrame(()=>{tick=0;draw()})}
function draw(){
 if(!active||!gl||!renderer)return;
 const dpr=Math.min(devicePixelRatio||1,1.7),w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const eyeDir=[Math.cos(el)*Math.cos(az),Math.cos(el)*Math.sin(az),Math.sin(el)];
 const right=normalize(cross([0,0,1],eyeDir)),up=normalize(cross(eyeDir,right));
 const target=[0,0,.84],size=7.25,aspect=w/h,sx=2/(size*Math.max(1,aspect)),sy=2/(size*Math.max(1,1/aspect)),sz=-.10;
 const matrix=new Float32Array([
 right[0]*sx,up[0]*sy,eyeDir[0]*sz,0,
 right[1]*sx,up[1]*sy,eyeDir[1]*sz,0,
 right[2]*sx,up[2]*sy,eyeDir[2]*sz,0,
 -dot(right,target)*sx,-dot(up,target)*sy,-dot(eyeDir,target)*sz,1
 ]);
 gl.uniformMatrix4fv(renderer.matrix,false,matrix);
 gl.uniform3fv(renderer.eye,new Float32Array(eyeDir.map((v,i)=>target[i]+v*11)));
 gl.drawElements(gl.TRIANGLES,indices,gl.UNSIGNED_SHORT,0);
}
async function initialize(){
 if(renderer)return;
 gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:false});
 if(!gl||!window.DecompressionStream)throw Error('WebGL unavailable');
 const res=await fetch(meshURL,{credentials:'same-origin'});if(!res.ok)throw Error('Model unavailable');
 const buffer=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const view=new DataView(buffer);const verts=view.getUint32(0,true);indices=view.getUint32(4,true);
 if(verts>65535||indices<3||buffer.byteLength!==8+verts*14+indices*2)throw Error('Invalid mesh');
 program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertexSource));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragmentSource));gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('WebGL link failed');
 gl.useProgram(program);
 vertexBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vertexBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(buffer,8,verts*14),gl.STATIC_DRAW);
 const attrib=(name,size,type,norm,offset)=>{const a=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,size,type,norm,14,offset)};
 attrib('aPos',3,gl.SHORT,false,0);attrib('aNormal',3,gl.BYTE,true,6);attrib('aColor',3,gl.UNSIGNED_BYTE,true,9);attrib('aEmit',1,gl.UNSIGNED_BYTE,true,12);
 indexBuffer=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(buffer,8+verts*14,indices*2),gl.STATIC_DRAW);
 gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
 renderer={matrix:gl.getUniformLocation(program,'uMatrix'),eye:gl.getUniformLocation(program,'uEye')};
 canvas.dataset.modelReady='true';
}
function restore(){active=false;canvas.hidden=true;poster.hidden=false;reset.hidden=true;hint.hidden=true;toggle.setAttribute('aria-pressed','false');label.textContent=toggle.dataset.open}
toggle.addEventListener('click',async()=>{
 if(active){restore();return}
 if(loading)return;loading=true;toggle.disabled=true;label.textContent=french?'در حال بارگذاری…':'Loading…';
 try{
  await initialize();active=true;poster.hidden=true;canvas.hidden=false;reset.hidden=false;hint.textContent=french?'برای چرخاندن مدل بکشید یا از کلیدهای جهت‌نما استفاده کنید.':'Drag to rotate, or use arrow keys.';hint.hidden=false;toggle.setAttribute('aria-pressed','true');label.textContent=toggle.dataset.close;canvas.focus({preventScroll:true});schedule();
 }catch(e){restore();hint.textContent=french?'مدل تعاملی در این مرورگر در دسترس نیست؛ تصویر سه‌بعدی نمایش داده می‌شود.':'Interactive model unavailable in this browser; the 3D render remains visible.';hint.hidden=false;}
 finally{loading=false;toggle.disabled=false}
});
function rotate(dx,dy){az+=dx;el=Math.max(.08,Math.min(1.42,el+dy));schedule()}
canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,id:e.pointerId};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;rotate((e.clientX-drag.x)*.009,(drag.y-e.clientY)*.008);drag.x=e.clientX;drag.y=e.clientY});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>drag=null);
canvas.addEventListener('keydown',e=>{const delta={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]}[e.key];if(delta){e.preventDefault();rotate(...delta)}});
reset.addEventListener('click',()=>{az=-Math.atan2(8,6);el=Math.atan2(5.76,10);schedule()});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer=null;restore();hint.textContent=french?'نمایش سه‌بعدی متوقف شد؛ تصویر ثابت در دسترس است.':'3D context lost; the render is still available.';hint.hidden=false});
if('ResizeObserver'in window)new ResizeObserver(schedule).observe(stage);else addEventListener('resize',schedule);
stage.addEventListener('pointermove',e=>{if(active||reduced.matches||e.pointerType!=='mouse')return;const r=stage.getBoundingClientRect();stage.style.setProperty('--rx',((.5-(e.clientY-r.top)/r.height)*7).toFixed(2)+'deg');stage.style.setProperty('--ry',(((e.clientX-r.left)/r.width-.5)*8).toFixed(2)+'deg')});
stage.addEventListener('pointerleave',()=>{stage.style.setProperty('--rx','0deg');stage.style.setProperty('--ry','0deg')});
})();
